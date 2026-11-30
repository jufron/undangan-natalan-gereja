import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "./firebase.ts";
import {
  formatSeatLabel,
  GuestTier,
  isSeatAllowedForTier,
  parseSeatId,
} from "../utils/seats.ts";
import {
  appendCachedOccupiedSeats,
  clearCheckedNoRsvp,
  loadCachedOccupiedSeats,
  saveCachedOccupiedSeats,
} from "../utils/storage.js";

const ALLOWED_SOURCES = new Set(["Teman", "Keluarga", "Gereja", "Media Sosial"]);
const MAX_GUESTS = 3;

export class AuthRequiredError extends Error {
  constructor(
    message = "Silakan masuk dengan akun Google terlebih dahulu sebelum mengirim konfirmasi."
  ) {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export class AlreadyRegisteredError extends Error {
  existingRecord: RsvpRecord;

  constructor(existingRecord: RsvpRecord) {
    super(
      "Akun Google ini sudah pernah mendaftar sebelumnya. Data undangan dan nomor kursi Anda akan dipulihkan."
    );
    this.name = "AlreadyRegisteredError";
    this.existingRecord = existingRecord;
  }
}

export class DuplicatePhoneError extends Error {
  constructor(
    message = "Nomor HP ini sudah terdaftar pada undangan lain. Pengisian ganda tidak diperbolehkan."
  ) {
    super(message);
    this.name = "DuplicatePhoneError";
  }
}

export class SeatOccupiedError extends Error {
  occupiedSeatIds: string[];

  constructor(occupiedSeatIds: string[]) {
    const labels = occupiedSeatIds.map((id) => formatSeatLabel(id)).join(", ");
    super(
      `Maaf, kursi ${labels} baru saja dipesan tamu lain. Silakan pilih kursi lain yang masih tersedia.`
    );
    this.name = "SeatOccupiedError";
    this.occupiedSeatIds = occupiedSeatIds;
  }
}

export function normalizeIndonesianPhone(rawPhone: string): string {
  const cleaned = String(rawPhone || "").trim();
  if (cleaned.startsWith("+62")) {
    return cleaned;
  }
  if (cleaned.startsWith("62")) {
    return `+${cleaned}`;
  }
  if (cleaned.startsWith("08")) {
    return `+62${cleaned.slice(1)}`;
  }
  return cleaned;
}

export async function hashCanonicalPhone(canonicalPhone: string): Promise<string> {
  const data = new TextEncoder().encode(canonicalPhone);
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface SubmitRsvpPayload {
  namaLengkap: string;
  nomorHp: string;
  alamat: string;
  sumberUndangan: string;
  jumlahPeserta: number;
  namaPendamping?: string[];
  kategoriTamu: GuestTier;
  kursiIds: string[];
  honeypot?: string;
}

export interface RsvpRecord {
  id: string;
  uid: string;
  googleEmail: string;
  namaLengkap: string;
  nomorHp: string;
  nomorHpKanonik: string;
  alamat: string;
  sumberUndangan: string;
  jumlahPeserta: number;
  namaPendamping: string[];
  kategoriTamu: GuestTier;
  kursiIds: string[];
  kursiLabels: string[];
  createdAt: string;
}

function sanitizeAndValidatePayload(payload: SubmitRsvpPayload) {
  if (String(payload.honeypot || "").trim() !== "") {
    throw new Error("Permintaan tidak valid.");
  }

  const namaLengkap = String(payload.namaLengkap || "").trim().slice(0, 120);
  const nomorHp = String(payload.nomorHp || "").trim().slice(0, 16);
  const alamat = String(payload.alamat || "").trim().slice(0, 500);
  const sumberUndangan = String(payload.sumberUndangan || "").trim();
  const rawCount = Number(payload.jumlahPeserta);

  if (!Number.isInteger(rawCount) || rawCount < 1 || rawCount > MAX_GUESTS) {
    throw new Error(
      `Total maksimal ${MAX_GUESTS} peserta per undangan (Anda + maks. 2 teman). Jika lebih dari 3 orang, silakan gunakan undangan baru.`
    );
  }
  const jumlahPeserta = rawCount;

  if (namaLengkap.length < 3) {
    throw new Error("Nama lengkap minimal 3 karakter.");
  }
  if (!/^\+?[0-9]+$/.test(nomorHp)) {
    throw new Error("Format nomor HP tidak valid.");
  }
  const nomorHpKanonik = normalizeIndonesianPhone(nomorHp);
  if (!/^\+62[0-9]{8,13}$/.test(nomorHpKanonik)) {
    throw new Error(
      "Gunakan format nomor HP Indonesia yang valid (08…, 62…, atau +62…)."
    );
  }
  if (!alamat) {
    throw new Error("Alamat wajib diisi.");
  }
  if (!ALLOWED_SOURCES.has(sumberUndangan)) {
    throw new Error("Sumber undangan tidak valid.");
  }

  const expectedCompanions = jumlahPeserta - 1;
  const rawCompanions = Array.isArray(payload.namaPendamping)
    ? payload.namaPendamping
    : [];
  const namaPendamping: string[] = [];

  for (let i = 0; i < expectedCompanions; i += 1) {
    const comp = String(rawCompanions[i] || "").trim().slice(0, 120);
    if (!comp) {
      throw new Error(`Nama teman ke-${i + 1} wajib diisi.`);
    }
    namaPendamping.push(comp);
  }

  const kategoriTamu: GuestTier =
    payload.kategoriTamu === "vip" ? "vip" : "reguler";
  const rawSeats = Array.isArray(payload.kursiIds) ? payload.kursiIds : [];
  const kursiIds = rawSeats.map((s) => String(s || "").trim().toUpperCase());

  if (kursiIds.length !== jumlahPeserta) {
    throw new Error(`Silakan pilih tepat ${jumlahPeserta} kursi pada denah.`);
  }
  if (new Set(kursiIds).size !== kursiIds.length) {
    throw new Error("Pilihan kursi tidak boleh sama.");
  }
  for (const seatId of kursiIds) {
    if (!isSeatAllowedForTier(seatId, kategoriTamu)) {
      throw new Error(
        `Kursi ${seatId} tidak sesuai dengan zona undangan ${kategoriTamu.toUpperCase()}.`
      );
    }
  }

  const kursiLabels = kursiIds.map((id) => formatSeatLabel(id).slice(0, 60));

  return {
    namaLengkap,
    nomorHp,
    nomorHpKanonik,
    alamat,
    sumberUndangan,
    jumlahPeserta,
    namaPendamping,
    kategoriTamu,
    kursiIds,
    kursiLabels,
  };
}

/**
 * Mengambil data RSVP milik akun Google yang sedang login untuk pemulihan otomatis
 * saat cache dibersihkan atau berpindah perangkat.
 */
export async function fetchGuestRsvpByUid(
  uid: string
): Promise<RsvpRecord | null> {
  if (!uid) return null;
  const rsvpPath = `rsvps/${uid}`;
  try {
    const snap = await getDoc(doc(db, "rsvps", uid));
    if (!snap.exists()) {
      return null;
    }
    return mapSnapshotToRecord(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, rsvpPath);
  }
}

export async function submitRsvpToFirestore(payload: SubmitRsvpPayload) {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.uid || !currentUser.email || !currentUser.emailVerified) {
    throw new AuthRequiredError();
  }

  const uid = currentUser.uid;
  const googleEmail = currentUser.email.slice(0, 254);

  const sanitized = sanitizeAndValidatePayload(payload);
  const phoneHash = await hashCanonicalPhone(sanitized.nomorHpKanonik);
  const phoneLockPath = `rsvp_phones/${phoneHash}`;
  const rsvpPath = `rsvps/${uid}`;

  const phoneLockRef = doc(db, "rsvp_phones", phoneHash);
  const rsvpRef = doc(db, "rsvps", uid);

  // Langsung jalankan atomic writeBatch (0 read pada kondisi normal):
  // firestore.rules menjamin rsvps/{uid}, rsvp_phones/{phoneHash}, dan seats/{seatId} belum ada.
  const seatRefs = sanitized.kursiIds.map((seatId) => ({
    seatId,
    ref: doc(db, "seats", seatId),
    parsed: parseSeatId(seatId)!,
  }));

  const batch = writeBatch(db);
  batch.set(phoneLockRef, {
    uid,
    createdAt: serverTimestamp(),
  });

  for (const item of seatRefs) {
    batch.set(item.ref, {
      tier: item.parsed.tier,
      side: item.parsed.side,
      row: item.parsed.row,
      col: item.parsed.col,
      phoneHash,
      uid,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(rsvpRef, {
    uid,
    googleEmail,
    ...sanitized,
    phoneHash,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    clearCheckedNoRsvp(uid);
    appendCachedOccupiedSeats(sanitized.kategoriTamu, sanitized.kursiIds);
  } catch (error) {
    // Hanya saat batch ditolak barulah cek penyebab pastinya (akun, HP, atau kursi bentrok)
    try {
      const recheckRsvp = await getDoc(rsvpRef);
      if (recheckRsvp.exists()) {
        clearCheckedNoRsvp(uid);
        throw new AlreadyRegisteredError(
          mapSnapshotToRecord(recheckRsvp.id, recheckRsvp.data())
        );
      }
      const recheckPhone = await getDoc(phoneLockRef);
      if (recheckPhone.exists()) {
        throw new DuplicatePhoneError();
      }
      const newlyOccupied: string[] = [];
      for (const item of seatRefs) {
        const seatSnap = await getDoc(item.ref);
        if (seatSnap.exists()) {
          newlyOccupied.push(item.seatId);
        }
      }
      if (newlyOccupied.length > 0) {
        appendCachedOccupiedSeats(sanitized.kategoriTamu, newlyOccupied);
        throw new SeatOccupiedError(newlyOccupied);
      }
    } catch (recheckError) {
      if (
        recheckError instanceof AlreadyRegisteredError ||
        recheckError instanceof DuplicatePhoneError ||
        recheckError instanceof SeatOccupiedError
      ) {
        throw recheckError;
      }
    }
    handleFirestoreError(error, OperationType.WRITE, rsvpPath);
  }

  return {
    id: uid,
    uid,
    googleEmail,
    ...sanitized,
  };
}

/**
 * Mengambil kursi terisi hanya untuk zona tier aktif (VIP atau Reguler) dengan cache sessionStorage
 * 60 detik sehingga tidak memakai listener real-time onSnapshot yang boros kuota read.
 */
export async function fetchOccupiedSeatsOnce(
  tier: GuestTier,
  options?: { forceRefresh?: boolean }
): Promise<Map<string, { tier: GuestTier }>> {
  const safeTier: GuestTier = tier === "vip" ? "vip" : "reguler";

  if (!options?.forceRefresh) {
    const cachedSeatIds = loadCachedOccupiedSeats(safeTier);
    if (cachedSeatIds) {
      const cachedMap = new Map<string, { tier: GuestTier }>();
      for (const seatId of cachedSeatIds) {
        cachedMap.set(seatId, { tier: safeTier });
      }
      return cachedMap;
    }
  }

  const seatsPath = "seats";
  const seatsQuery = query(
    collection(db, seatsPath),
    where("tier", "==", safeTier)
  );

  try {
    const snapshot = await getDocs(seatsQuery);
    const occupied = new Map<string, { tier: GuestTier }>();
    const seatIds: string[] = [];
    for (const docSnap of snapshot.docs) {
      occupied.set(docSnap.id, { tier: safeTier });
      seatIds.push(docSnap.id);
    }
    saveCachedOccupiedSeats(safeTier, seatIds);
    return occupied;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, seatsPath);
  }
}

export function subscribeOccupiedSeats(
  onData: (occupiedMap: Map<string, { tier: GuestTier }>) => void,
  onError: (err: unknown) => void
) {
  const seatsCollection = collection(db, "seats");
  return onSnapshot(
    seatsCollection,
    (snapshot) => {
      const occupied = new Map<string, { tier: GuestTier }>();
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        occupied.set(docSnap.id, {
          tier: data.tier === "vip" ? "vip" : "reguler",
        });
      }
      onData(occupied);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, "seats");
      } catch (wrappedError) {
        onError(wrappedError);
      }
    }
  );
}

function mapSnapshotToRecord(
  id: string,
  data: Record<string, unknown>
): RsvpRecord {
  const rawCreatedAt = data.createdAt;
  let createdAtIso = "";
  if (rawCreatedAt instanceof Timestamp) {
    createdAtIso = rawCreatedAt.toDate().toISOString();
  } else if (
    rawCreatedAt &&
    typeof (rawCreatedAt as { toDate?: () => Date }).toDate === "function"
  ) {
    createdAtIso = (rawCreatedAt as { toDate: () => Date })
      .toDate()
      .toISOString();
  } else if (typeof rawCreatedAt === "string") {
    createdAtIso = rawCreatedAt;
  }

  const kategoriTamu: GuestTier = data.kategoriTamu === "vip" ? "vip" : "reguler";
  const kursiIds = Array.isArray(data.kursiIds)
    ? data.kursiIds.map((s) => String(s))
    : [];
  const kursiLabels = Array.isArray(data.kursiLabels)
    ? data.kursiLabels.map((s) => String(s))
    : kursiIds.map((s) => formatSeatLabel(s));

  return {
    id,
    uid: String(data.uid || ""),
    googleEmail: String(data.googleEmail || ""),
    namaLengkap: String(data.namaLengkap || ""),
    nomorHp: String(data.nomorHp || ""),
    nomorHpKanonik: String(data.nomorHpKanonik || ""),
    alamat: String(data.alamat || ""),
    sumberUndangan: String(data.sumberUndangan || ""),
    jumlahPeserta: Number(data.jumlahPeserta) || 1,
    namaPendamping: Array.isArray(data.namaPendamping)
      ? data.namaPendamping.map((n) => String(n))
      : [],
    kategoriTamu,
    kursiIds,
    kursiLabels,
    createdAt: createdAtIso,
  };
}

export function buildRsvpSummary(rows: RsvpRecord[]) {
  const totalSubmissions = rows.length;
  const totalGuests = rows.reduce(
    (sum, row) => sum + (Number(row.jumlahPeserta) || 1),
    0
  );

  let vipSeatsCount = 0;
  let regulerSeatsCount = 0;

  const bySource: Record<string, number> = {
    Teman: 0,
    Keluarga: 0,
    Gereja: 0,
    "Media Sosial": 0,
  };

  for (const row of rows) {
    if (row.sumberUndangan in bySource) {
      bySource[row.sumberUndangan] += Number(row.jumlahPeserta) || 1;
    }
    const seatCount =
      row.kursiIds.length > 0
        ? row.kursiIds.length
        : Number(row.jumlahPeserta) || 1;
    if (row.kategoriTamu === "vip") {
      vipSeatsCount += seatCount;
    } else {
      regulerSeatsCount += seatCount;
    }
  }

  return {
    totalSubmissions,
    totalGuests,
    vipSeatsCount,
    regulerSeatsCount,
    bySource,
  };
}

export function subscribePanitiaRsvps(
  onData: (rows: RsvpRecord[]) => void,
  onError: (err: unknown) => void
) {
  const rsvpsQuery = query(
    collection(db, "rsvps"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    rsvpsQuery,
    (snapshot) => {
      const rows = snapshot.docs.map((docSnap) =>
        mapSnapshotToRecord(docSnap.id, docSnap.data())
      );
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, "rsvps");
      } catch (wrappedError) {
        onError(wrappedError);
      }
    }
  );
}

export async function fetchPanitiaRsvpsOnce(): Promise<RsvpRecord[]> {
  const rsvpsQuery = query(
    collection(db, "rsvps"),
    orderBy("createdAt", "desc")
  );

  try {
    const snapshot = await getDocs(rsvpsQuery);
    return snapshot.docs.map((docSnap) =>
      mapSnapshotToRecord(docSnap.id, docSnap.data())
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "rsvps");
  }
}
