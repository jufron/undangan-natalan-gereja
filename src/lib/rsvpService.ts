import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "./firebase.ts";
import { CONTENT } from "../config/content.js";
import {
  canonicalizeSeatDoc,
  canonicalizeSeatId,
  extractSeatIdsFromRsvp,
  formatSeatLabel,
  GuestTier,
  isNoSeatTier,
  isSeatAllowedForTier,
  normalizeGuestTier,
  parseSeatId,
  toLegacyDeretSeatId,
} from "../utils/seats.ts";
import {
  canonicalizeAddress,
  canonicalizePersonName,
  collapseWhitespace,
  validateAddress,
  validateIndonesianPhone,
  validatePersonName,
} from "../utils/validators.js";
import {
  appendCachedOccupiedSeats,
  clearCheckedNoRsvp,
  loadCachedOccupiedSeats,
  saveCachedOccupiedSeats,
} from "../utils/storage.js";

const ALLOWED_SOURCES = new Set(["Teman", "Keluarga", "Gereja", "Media Sosial"]);
const MAX_GUESTS = 3;
const VIP_MAX_GUESTS = 100;
const PANITIA_EMAIL = "jufrontamoama@gmail.com";

function isSignedInPanitia(): boolean {
  const email = String(auth.currentUser?.email || "").trim().toLowerCase();
  return Boolean(auth.currentUser?.emailVerified && email === PANITIA_EMAIL);
}

export class AuthRequiredError extends Error {
  constructor(
    message = "Silakan masuk dengan akun Google terlebih dahulu sebelum mengirim konfirmasi."
  ) {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export class RsvpValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RsvpValidationError";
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
  constructor(message = CONTENT.rsvp.validation.duplicatePhone) {
    super(message);
    this.name = "DuplicatePhoneError";
  }
}

export type DuplicateFieldType = "namaLengkap" | "alamat" | "namaPendamping";

export class DuplicateFieldError extends Error {
  field: DuplicateFieldType;
  companionIndex?: number;

  constructor(
    field: DuplicateFieldType,
    message: string,
    companionIndex?: number
  ) {
    super(message);
    this.name = "DuplicateFieldError";
    this.field = field;
    this.companionIndex = companionIndex;
  }
}

export class QuotaExceededError extends Error {
  constructor(
    message = "Batas kuota harian database Firebase telah tercapai. Silakan coba lagi besok atau hubungi panitia."
  ) {
    super(message);
    this.name = "QuotaExceededError";
  }
}

export class PermissionDeniedSubmitError extends Error {
  constructor(
    message = "Pendaftaran ditolak oleh sistem keamanan server. Pastikan seluruh isian valid atau coba keluar lalu masuk ulang dengan akun Google."
  ) {
    super(message);
    this.name = "PermissionDeniedSubmitError";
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

export async function sha256Hex(rawValue: string): Promise<string> {
  const data = new TextEncoder().encode(rawValue);
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashCanonicalPhone(canonicalPhone: string): Promise<string> {
  return sha256Hex(canonicalPhone);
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
    throw new RsvpValidationError("Permintaan tidak valid.");
  }

  const namaLengkap = collapseWhitespace(payload.namaLengkap).slice(0, 120);
  const nomorHp = String(payload.nomorHp || "").trim().slice(0, 16);
  const alamat = collapseWhitespace(payload.alamat).slice(0, 500);
  const sumberUndangan = String(payload.sumberUndangan || "").trim();
  const kategoriTamu: GuestTier = normalizeGuestTier(payload.kategoriTamu);
  const noSeatTier = isNoSeatTier(kategoriTamu);
  const maxAllowedGuests = noSeatTier ? VIP_MAX_GUESTS : MAX_GUESTS;
  const rawCount = Number(payload.jumlahPeserta);

  if (!Number.isInteger(rawCount) || rawCount < 1 || rawCount > maxAllowedGuests) {
    throw new RsvpValidationError(
      kategoriTamu === "panitia"
        ? CONTENT.rsvp.validation.guestCountRangePanitia.replace(
            "{max}",
            String(maxAllowedGuests)
          )
        : kategoriTamu === "vip"
        ? CONTENT.rsvp.validation.guestCountRangeVip.replace(
            "{max}",
            String(maxAllowedGuests)
          )
        : `Total maksimal ${MAX_GUESTS} peserta per undangan (Anda + maks. 2 teman). Jika lebih dari 3 orang, silakan gunakan undangan baru.`
    );
  }
  const jumlahPeserta = rawCount;

  const nameError = validatePersonName(namaLengkap, { isCompanion: false });
  if (nameError) {
    throw new RsvpValidationError(nameError);
  }

  const phoneError = validateIndonesianPhone(nomorHp);
  if (phoneError) {
    throw new RsvpValidationError(phoneError);
  }
  const nomorHpKanonik = normalizeIndonesianPhone(nomorHp);

  const addressError = validateAddress(alamat);
  if (addressError) {
    throw new RsvpValidationError(addressError);
  }

  if (!ALLOWED_SOURCES.has(sumberUndangan)) {
    throw new RsvpValidationError("Sumber undangan tidak valid.");
  }

  const canonicalName = canonicalizePersonName(namaLengkap);
  const canonicalAddr = canonicalizeAddress(alamat);
  if (!canonicalName || !canonicalAddr) {
    throw new RsvpValidationError("Data nama atau alamat tidak valid.");
  }

  const expectedCompanions = jumlahPeserta - 1;
  const rawCompanions = Array.isArray(payload.namaPendamping)
    ? payload.namaPendamping
    : [];
  const namaPendamping: string[] = [];
  const canonicalCompanions: string[] = [];
  const seenCompanions = new Set<string>();

  for (let i = 0; i < expectedCompanions; i += 1) {
    const comp = collapseWhitespace(rawCompanions[i] || "").slice(0, 120);
    const compError = validatePersonName(comp, {
      isCompanion: true,
      index: i + 1,
    });
    if (compError) {
      throw new RsvpValidationError(compError);
    }

    const compCanon = canonicalizePersonName(comp);
    if (!compCanon || compCanon === canonicalName) {
      throw new RsvpValidationError(
        CONTENT.rsvp.validation.companionSameAsSelf.replace(
          "{index}",
          String(i + 1)
        )
      );
    }
    if (seenCompanions.has(compCanon)) {
      throw new RsvpValidationError(
        CONTENT.rsvp.validation.companionDuplicate.replace(
          "{index}",
          String(i + 1)
        )
      );
    }

    seenCompanions.add(compCanon);
    namaPendamping.push(comp);
    canonicalCompanions.push(compCanon);
  }

  let kursiIds: string[] = [];
  let kursiLabels: string[] = [];

  if (!noSeatTier) {
    const rawSeats = Array.isArray(payload.kursiIds) ? payload.kursiIds : [];
    kursiIds = rawSeats.map((s) => {
      const cleaned = String(s || "").trim().toUpperCase();
      return canonicalizeSeatId(cleaned) || cleaned;
    });

    if (kursiIds.length !== jumlahPeserta) {
      throw new RsvpValidationError(
        `Silakan pilih tepat ${jumlahPeserta} kursi pada denah.`
      );
    }
    if (new Set(kursiIds).size !== kursiIds.length) {
      throw new RsvpValidationError("Pilihan kursi tidak boleh sama.");
    }
    for (const seatId of kursiIds) {
      if (!isSeatAllowedForTier(seatId, kategoriTamu)) {
        throw new RsvpValidationError(
          `Kursi ${seatId} tidak sesuai dengan zona undangan ${kategoriTamu.toUpperCase()}.`
        );
      }
    }

    kursiLabels = kursiIds.map((id) => formatSeatLabel(id).slice(0, 60));
  }

  return {
    namaLengkap,
    canonicalName,
    nomorHp,
    nomorHpKanonik,
    alamat,
    canonicalAddr,
    sumberUndangan,
    jumlahPeserta,
    namaPendamping,
    canonicalCompanions,
    kategoriTamu,
    kursiIds,
    kursiLabels,
  };
}

/**
 * Mengambil data RSVP milik akun Google yang sedang login untuk pemulihan otomatis
 * maupun sinkronisasi latar belakang dengan server Firestore (menghindari cache lokal usang).
 */
export async function fetchGuestRsvpByUid(
  uid: string,
  options?: { fromServer?: boolean }
): Promise<RsvpRecord | null> {
  if (!uid) return null;
  const rsvpPath = `rsvps/${uid}`;
  const useServer = options?.fromServer !== false;
  try {
    const rsvpRef = doc(db, "rsvps", uid);
    const snap = useServer
      ? await getDocFromServer(rsvpRef)
      : await getDoc(rsvpRef);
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
  const noSeatTier = isNoSeatTier(sanitized.kategoriTamu);
  const [phoneHash, nameHash, addressHash, companionHashes] = await Promise.all([
    sha256Hex(sanitized.nomorHpKanonik),
    sha256Hex(sanitized.canonicalName),
    sha256Hex(sanitized.canonicalAddr),
    noSeatTier
      ? Promise.resolve([] as string[])
      : Promise.all(sanitized.canonicalCompanions.map((c) => sha256Hex(c))),
  ]);

  const rsvpPath = `rsvps/${uid}`;
  const phoneLockRef = doc(db, "rsvp_phones", phoneHash);
  const nameLockRef = doc(db, "rsvp_names", nameHash);
  const addressLockRef = doc(db, "rsvp_addresses", addressHash);
  const companionLockRefs = companionHashes.map((hash, index) => ({
    index,
    hash,
    ref: doc(db, "rsvp_names", hash),
  }));
  const rsvpRef = doc(db, "rsvps", uid);

  // Transaksi atomik penuh di server Firestore:
  // Sebelum menulis ke seats/B{block}-{RR}-{CC}, cek BOTH seats/B... DAN seats/D...
  // Jika salah satu sudah ada, batalkan & tolak. Hanya tulis 1 dokumen kanonik B...
  const seatRefs = noSeatTier
    ? []
    : sanitized.kursiIds.map((seatId) => {
        const legacyId = toLegacyDeretSeatId(seatId);
        return {
          seatId,
          legacyId,
          ref: doc(db, "seats", seatId),
          legacyRef: doc(db, "seats", legacyId),
          label: formatSeatLabel(seatId).slice(0, 60),
          parsed: parseSeatId(seatId)!,
        };
      });

  const createdAtServer = serverTimestamp();

  try {
    await runTransaction(db, async (transaction) => {
      const [
        rsvpSnap,
        phoneSnap,
        nameSnap,
        addressSnap,
        companionSnaps,
        seatSnaps,
        legacySeatSnaps,
      ] = await Promise.all([
        transaction.get(rsvpRef),
        transaction.get(phoneLockRef),
        transaction.get(nameLockRef),
        transaction.get(addressLockRef),
        Promise.all(companionLockRefs.map((comp) => transaction.get(comp.ref))),
        Promise.all(seatRefs.map((item) => transaction.get(item.ref))),
        Promise.all(seatRefs.map((item) => transaction.get(item.legacyRef))),
      ]);

      if (rsvpSnap.exists()) {
        throw new AlreadyRegisteredError(
          mapSnapshotToRecord(rsvpSnap.id, rsvpSnap.data())
        );
      }

      if (phoneSnap.exists()) {
        throw new DuplicatePhoneError();
      }

      if (nameSnap.exists()) {
        throw new DuplicateFieldError(
          "namaLengkap",
          CONTENT.rsvp.validation.duplicateName
        );
      }

      if (addressSnap.exists()) {
        throw new DuplicateFieldError(
          "alamat",
          CONTENT.rsvp.validation.duplicateAddress
        );
      }

      for (let i = 0; i < companionLockRefs.length; i += 1) {
        if (companionSnaps[i].exists()) {
          const comp = companionLockRefs[i];
          throw new DuplicateFieldError(
            "namaPendamping",
            CONTENT.rsvp.validation.duplicateCompanion.replace(
              "{index}",
              String(comp.index + 1)
            ),
            comp.index
          );
        }
      }

      const newlyOccupied: string[] = [];
      for (let i = 0; i < seatRefs.length; i += 1) {
        if (seatSnaps[i].exists() || legacySeatSnaps[i].exists()) {
          newlyOccupied.push(seatRefs[i].seatId);
        }
      }
      if (newlyOccupied.length > 0) {
        throw new SeatOccupiedError(newlyOccupied);
      }

      transaction.set(phoneLockRef, {
        uid,
        createdAt: createdAtServer,
      });

      transaction.set(nameLockRef, {
        uid,
        createdAt: createdAtServer,
      });

      transaction.set(addressLockRef, {
        uid,
        createdAt: createdAtServer,
      });

      for (const comp of companionLockRefs) {
        transaction.set(comp.ref, {
          uid,
          createdAt: createdAtServer,
        });
      }

      for (const item of seatRefs) {
        transaction.set(item.ref, {
          tier: item.parsed.tier,
          block: item.parsed.block || 1,
          side: item.parsed.side,
          row: item.parsed.row,
          col: item.parsed.col,
          label: item.label,
          phoneHash,
          uid,
          createdAt: createdAtServer,
        });
      }

      transaction.set(rsvpRef, {
        uid,
        googleEmail,
        namaLengkap: sanitized.namaLengkap,
        nameHash,
        nomorHp: sanitized.nomorHp,
        nomorHpKanonik: sanitized.nomorHpKanonik,
        phoneHash,
        alamat: sanitized.alamat,
        addressHash,
        sumberUndangan: sanitized.sumberUndangan,
        jumlahPeserta: sanitized.jumlahPeserta,
        namaPendamping: sanitized.namaPendamping,
        companionHashes,
        kategoriTamu: sanitized.kategoriTamu,
        kursiIds: sanitized.kursiIds,
        kursiLabels: sanitized.kursiLabels,
        createdAt: createdAtServer,
      });
    });

    clearCheckedNoRsvp(uid);
    appendCachedOccupiedSeats("all", sanitized.kursiIds);
  } catch (error) {
    if (error instanceof AlreadyRegisteredError) {
      clearCheckedNoRsvp(uid);
      throw error;
    }

    if (error instanceof SeatOccupiedError) {
      appendCachedOccupiedSeats("all", error.occupiedSeatIds);
      throw error;
    }

    if (
      error instanceof DuplicatePhoneError ||
      error instanceof DuplicateFieldError ||
      error instanceof RsvpValidationError ||
      error instanceof AuthRequiredError
    ) {
      throw error;
    }

    const rawMsg = error instanceof Error ? error.message : String(error || "");
    const rawCode =
      typeof (error as { code?: unknown })?.code === "string"
        ? String((error as { code: string }).code).toLowerCase()
        : "";
    const lowerMsg = rawMsg.toLowerCase();

    if (rawCode.includes("resource-exhausted") || lowerMsg.includes("quota exceeded")) {
      throw new QuotaExceededError();
    }

    // Hanya saat batch ditolak barulah cek penyebab pastinya (akun, HP, nama, teman, alamat, atau kursi)
    let recheckFailure: string | null = null;
    try {
      const recheckRsvp = await getDocFromServer(rsvpRef);
      if (recheckRsvp.exists()) {
        clearCheckedNoRsvp(uid);
        throw new AlreadyRegisteredError(
          mapSnapshotToRecord(recheckRsvp.id, recheckRsvp.data())
        );
      }

      const recheckPhone = await getDocFromServer(phoneLockRef);
      if (recheckPhone.exists()) {
        throw new DuplicatePhoneError();
      }

      const recheckName = await getDocFromServer(nameLockRef);
      if (recheckName.exists()) {
        throw new DuplicateFieldError(
          "namaLengkap",
          CONTENT.rsvp.validation.duplicateName
        );
      }

      const recheckAddress = await getDocFromServer(addressLockRef);
      if (recheckAddress.exists()) {
        throw new DuplicateFieldError(
          "alamat",
          CONTENT.rsvp.validation.duplicateAddress
        );
      }

      for (const comp of companionLockRefs) {
        const compSnap = await getDocFromServer(comp.ref);
        if (compSnap.exists()) {
          throw new DuplicateFieldError(
            "namaPendamping",
            CONTENT.rsvp.validation.duplicateCompanion.replace(
              "{index}",
              String(comp.index + 1)
            ),
            comp.index
          );
        }
      }

      const newlyOccupied: string[] = [];
      for (const item of seatRefs) {
        const [seatSnap, legacySnap] = await Promise.all([
          getDocFromServer(item.ref),
          getDocFromServer(item.legacyRef),
        ]);
        if (seatSnap.exists() || legacySnap.exists()) {
          newlyOccupied.push(item.seatId);
        }
      }
      if (newlyOccupied.length > 0) {
        appendCachedOccupiedSeats("all", newlyOccupied);
        throw new SeatOccupiedError(newlyOccupied);
      }
    } catch (recheckError) {
      if (
        recheckError instanceof AlreadyRegisteredError ||
        recheckError instanceof DuplicatePhoneError ||
        recheckError instanceof DuplicateFieldError ||
        recheckError instanceof SeatOccupiedError
      ) {
        throw recheckError;
      }
      recheckFailure =
        recheckError instanceof Error
          ? recheckError.message
          : String(recheckError || "unknown");
      console.warn("Firestore conflict recheck error:", recheckError);
    }

    if (
      rawCode.includes("permission-denied") ||
      lowerMsg.includes("missing or insufficient permissions")
    ) {
      let emailVerifiedClaim: unknown = currentUser.emailVerified;
      try {
        const tokenResult = await currentUser.getIdTokenResult(true);
        emailVerifiedClaim = tokenResult.claims.email_verified;
        if (tokenResult.claims.email_verified !== true) {
          throw new AuthRequiredError(
            "Sesi verifikasi akun Google Anda perlu diperbarui. Silakan keluar lalu masuk ulang dengan akun Google."
          );
        }
      } catch (tokenErr) {
        if (tokenErr instanceof AuthRequiredError) {
          throw tokenErr;
        }
      }
      console.error("Firestore permission denied during RSVP submit:", {
        code: rawCode,
        message: rawMsg,
        emailVerifiedClaim,
        guestCount: sanitized.jumlahPeserta,
        tier: sanitized.kategoriTamu,
        seatsCount: sanitized.kursiIds.length,
        recheckFailure,
      });
      throw new PermissionDeniedSubmitError();
    }

    handleFirestoreError(error, OperationType.WRITE, rsvpPath);
  }

  return {
    id: uid,
    uid,
    googleEmail,
    namaLengkap: sanitized.namaLengkap,
    nomorHp: sanitized.nomorHp,
    nomorHpKanonik: sanitized.nomorHpKanonik,
    alamat: sanitized.alamat,
    sumberUndangan: sanitized.sumberUndangan,
    jumlahPeserta: sanitized.jumlahPeserta,
    namaPendamping: sanitized.namaPendamping,
    kategoriTamu: sanitized.kategoriTamu,
    kursiIds: sanitized.kursiIds,
    kursiLabels: sanitized.kursiLabels,
  };
}

function addSeatDocsToOccupiedMap(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>,
  occupied: Map<string, { tier: GuestTier }>,
  seatIds: string[]
) {
  for (const docSnap of docs) {
    const data = docSnap.data() || {};
    const canonicalId = canonicalizeSeatDoc(docSnap.id, data);
    if (!canonicalId) continue;
    const docTier = normalizeGuestTier(data.tier);
    occupied.set(canonicalId, { tier: docTier });
    seatIds.push(canonicalId);
  }
}

async function mergePanitiaRsvpSeatsIntoMap(
  occupied: Map<string, { tier: GuestTier }>,
  seatIds: string[]
) {
  if (!isSignedInPanitia()) return;
  try {
    const rsvpSnap = await getDocsFromServer(collection(db, "rsvps"));
    for (const docSnap of rsvpSnap.docs) {
      const data = docSnap.data() || {};
      const extracted = extractSeatIdsFromRsvp({
        kursiIds: data.kursiIds,
        kursiLabels: data.kursiLabels,
      });
      const rsvpTier = normalizeGuestTier(data.kategoriTamu);
      for (const canonicalId of extracted) {
        if (!occupied.has(canonicalId)) {
          occupied.set(canonicalId, { tier: rsvpTier });
        }
        seatIds.push(canonicalId);
      }
    }
  } catch {
    // Non-blocking: jika akun bukan panitia / gagal baca rsvps, tetap gunakan data /seats
  }
}

/**
 * Mengambil seluruh kursi terisi kanonik B{block}-{RR}-{CC} dari koleksi /seats
 * (menormalkan awalan B, D, BLOK, KT, KANAN_TENGAH, KP, side d1-d4, dan label).
 * Khusus akun panitia yang berwenang, hasil juga digabungkan dengan koleksi /rsvps.
 */
export async function fetchOccupiedSeatsOnce(
  _tier: GuestTier,
  options?: { forceRefresh?: boolean }
): Promise<Map<string, { tier: GuestTier }>> {
  const cacheKey = "all";

  if (!options?.forceRefresh) {
    const cachedSeatIds = loadCachedOccupiedSeats(cacheKey);
    if (cachedSeatIds) {
      const cachedMap = new Map<string, { tier: GuestTier }>();
      for (const seatId of cachedSeatIds) {
        const canonicalId = canonicalizeSeatId(seatId, { allowHistorical: true });
        if (canonicalId) {
          cachedMap.set(canonicalId, { tier: "reguler" });
        }
      }
      return cachedMap;
    }
  }

  const seatsPath = "seats";
  const seatsQuery = query(collection(db, seatsPath), limit(1000));

  try {
    const snapshot = await getDocsFromServer(seatsQuery);
    const occupied = new Map<string, { tier: GuestTier }>();
    const seatIds: string[] = [];
    addSeatDocsToOccupiedMap(snapshot.docs, occupied, seatIds);
    await mergePanitiaRsvpSeatsIntoMap(occupied, seatIds);
    saveCachedOccupiedSeats(cacheKey, Array.from(new Set(seatIds)));
    return occupied;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, seatsPath);
  }
}

export function subscribeOccupiedSeats(
  _tier: GuestTier,
  onData: (
    occupiedMap: Map<string, { tier: GuestTier }>,
    meta?: { fromCache: boolean }
  ) => void,
  onError?: (err: unknown) => void
) {
  const seatsPath = "seats";
  const seatsQuery = query(collection(db, seatsPath), limit(1000));
  let active = true;

  const unsubscribe = onSnapshot(
    seatsQuery,
    async (snapshot) => {
      const occupied = new Map<string, { tier: GuestTier }>();
      const seatIds: string[] = [];
      addSeatDocsToOccupiedMap(snapshot.docs, occupied, seatIds);

      if (!snapshot.metadata.fromCache && isSignedInPanitia()) {
        await mergePanitiaRsvpSeatsIntoMap(occupied, seatIds);
      }
      if (!active) return;

      if (!snapshot.metadata.fromCache) {
        saveCachedOccupiedSeats("all", Array.from(new Set(seatIds)));
      }
      onData(occupied, { fromCache: snapshot.metadata.fromCache });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, seatsPath);
      } catch (wrappedError) {
        if (onError) {
          onError(wrappedError);
        }
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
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

  const kategoriTamu: GuestTier = normalizeGuestTier(data.kategoriTamu);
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

  let vipGuestsCount = 0;
  let vipSeatsCount = 0;
  let panitiaGuestsCount = 0;
  let regulerSeatsCount = 0;

  const bySource: Record<string, number> = {
    Teman: 0,
    Keluarga: 0,
    Gereja: 0,
    "Media Sosial": 0,
  };

  for (const row of rows) {
    const guestCount = Number(row.jumlahPeserta) || 1;
    if (row.sumberUndangan in bySource) {
      bySource[row.sumberUndangan] += guestCount;
    }
    if (row.kategoriTamu === "vip") {
      vipGuestsCount += guestCount;
      vipSeatsCount += row.kursiIds.length;
    } else if (row.kategoriTamu === "panitia") {
      panitiaGuestsCount += guestCount;
    } else {
      const seatCount = row.kursiIds.length > 0 ? row.kursiIds.length : guestCount;
      regulerSeatsCount += seatCount;
    }
  }

  return {
    totalSubmissions,
    totalGuests,
    vipGuestsCount,
    vipSeatsCount,
    panitiaGuestsCount,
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

export interface SeatAuditDoc {
  id: string;
  canonicalId: string | null;
  block: number | null;
  side: string;
  row: number | null;
  col: number | null;
  label: string;
  tier: string;
  uid: string;
}

/**
 * Audit baca-saja untuk membandingkan dokumen kunci /seats dengan /rsvps di panel panitia.
 * Tidak menulis, mengubah, atau menghapus data apa pun di Firestore.
 */
export async function fetchSeatsAuditOnce(): Promise<SeatAuditDoc[]> {
  const seatsPath = "seats";
  const seatsQuery = query(collection(db, seatsPath), limit(1000));

  try {
    const snapshot = await getDocsFromServer(seatsQuery);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data() || {};
      const rawId = String(docSnap.id || "").trim();
      const canonicalId = canonicalizeSeatDoc(rawId, data);
      return {
        id: rawId,
        canonicalId,
        block: Number.isInteger(Number(data.block)) ? Number(data.block) : null,
        side: String(data.side || ""),
        row: Number.isInteger(Number(data.row)) ? Number(data.row) : null,
        col: Number.isInteger(Number(data.col)) ? Number(data.col) : null,
        label: String(data.label || ""),
        tier: String(data.tier || ""),
        uid: String(data.uid || ""),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, seatsPath);
  }
}

export async function fetchPanitiaRsvpsOnce(options?: {
  fromServer?: boolean;
}): Promise<RsvpRecord[]> {
  // Tanpa orderBy di query agar dokumen lama/impor tanpa field createdAt tidak tersembunyi oleh Firestore
  const rsvpsQuery = query(collection(db, "rsvps"));
  const useServer = options?.fromServer !== false;

  try {
    const snapshot = useServer
      ? await getDocsFromServer(rsvpsQuery)
      : await getDocs(rsvpsQuery);
    const rows = snapshot.docs.map((docSnap) =>
      mapSnapshotToRecord(docSnap.id, docSnap.data())
    );
    rows.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
    });
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "rsvps");
  }
}
