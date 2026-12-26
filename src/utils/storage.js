import { buildRegistrationCode, normalizeGuestTier } from "./seats";

const STORAGE_KEY = "natal_bersama_2026_rsvp_session";

/**
 * Membaca status konfirmasi & pembukaan undangan beserta detail e-tiket dari localStorage.
 */
export function loadGuestSession() {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || parsed.unlocked !== true || !parsed.namaLengkap) {
      return null;
    }

    const uid = parsed.uid ? String(parsed.uid) : "";
    const namaLengkap = String(parsed.namaLengkap);

    return {
      unlocked: true,
      uid,
      googleEmail: parsed.googleEmail ? String(parsed.googleEmail) : "",
      kodeRegistrasi: parsed.kodeRegistrasi
        ? String(parsed.kodeRegistrasi)
        : buildRegistrationCode(uid, namaLengkap),
      namaLengkap,
      nomorHp: parsed.nomorHp ? String(parsed.nomorHp) : "",
      alamat: parsed.alamat ? String(parsed.alamat) : "",
      sumberUndangan: parsed.sumberUndangan ? String(parsed.sumberUndangan) : "",
      jumlahPeserta: Number(parsed.jumlahPeserta) || 1,
      namaPendamping: Array.isArray(parsed.namaPendamping)
        ? parsed.namaPendamping.map((item) => String(item))
        : [],
      kategoriTamu: normalizeGuestTier(parsed.kategoriTamu),
      kursiIds: Array.isArray(parsed.kursiIds)
        ? parsed.kursiIds.map((item) => String(item))
        : [],
      kursiLabels: Array.isArray(parsed.kursiLabels)
        ? parsed.kursiLabels.map((item) => String(item))
        : [],
      restoredFromAccount: Boolean(parsed.restoredFromAccount),
      submittedAt: parsed.submittedAt || "",
    };
  } catch {
    return null;
  }
}

/**
 * Menyimpan status undangan terbuka dan detail lengkap tamu (nama, teman, HP, kursi, kode) ke localStorage.
 */
export function saveGuestSession({
  uid = "",
  googleEmail = "",
  namaLengkap,
  nomorHp = "",
  alamat = "",
  sumberUndangan = "",
  jumlahPeserta,
  namaPendamping = [],
  kategoriTamu = "reguler",
  kursiIds = [],
  kursiLabels = [],
  restoredFromAccount = false,
  submittedAt = "",
}) {
  const cleanUid = String(uid || "").trim();
  const cleanName = String(namaLengkap || "").trim();

  const session = {
    unlocked: true,
    uid: cleanUid,
    googleEmail: String(googleEmail || "").trim(),
    kodeRegistrasi: buildRegistrationCode(cleanUid, cleanName),
    namaLengkap: cleanName,
    nomorHp: String(nomorHp || "").trim(),
    alamat: String(alamat || "").trim(),
    sumberUndangan: String(sumberUndangan || "").trim(),
    jumlahPeserta: Number(jumlahPeserta) || 1,
    namaPendamping: Array.isArray(namaPendamping)
      ? namaPendamping.map((item) => String(item).trim()).filter(Boolean)
      : [],
    kategoriTamu: normalizeGuestTier(kategoriTamu),
    kursiIds: Array.isArray(kursiIds)
      ? kursiIds.map((item) => String(item))
      : [],
    kursiLabels: Array.isArray(kursiLabels)
      ? kursiLabels.map((item) => String(item))
      : [],
    restoredFromAccount: Boolean(restoredFromAccount),
    submittedAt: submittedAt || new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Abaikan jika browser memblokir localStorage (mis. mode privat ketat)
    }
  }

  return session;
}

/**
 * Menghapus sesi undangan lokal saat tamu keluar dari akun Google.
 */
export function clearGuestSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

const NO_RSVP_CHECK_PREFIX = "natal_2026_no_rsvp_";
const SEATS_CACHE_PREFIX = "natal_2026_seats_cache_";
const PANITIA_CACHE_PREFIX = "natal_2026_panitia_cache_";

const NO_RSVP_TTL_MS = 5 * 60 * 1000; // 5 menit
const SEATS_CACHE_TTL_MS = 60 * 1000; // 60 detik
const PANITIA_CACHE_TTL_MS = 2 * 60 * 1000; // 2 menit

export function hasCheckedNoRsvp(uid) {
  if (typeof window === "undefined" || !uid) return false;
  try {
    const raw = window.sessionStorage.getItem(`${NO_RSVP_CHECK_PREFIX}${uid}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== "number") return false;
    return Date.now() - parsed.ts < NO_RSVP_TTL_MS;
  } catch {
    return false;
  }
}

export function markCheckedNoRsvp(uid) {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.sessionStorage.setItem(
      `${NO_RSVP_CHECK_PREFIX}${uid}`,
      JSON.stringify({ ts: Date.now() })
    );
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

export function clearCheckedNoRsvp(uid) {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.sessionStorage.removeItem(`${NO_RSVP_CHECK_PREFIX}${uid}`);
  } catch {
    // Abaikan
  }
}

export function loadCachedOccupiedSeats(tier) {
  if (typeof window === "undefined" || !tier) return null;
  try {
    const raw = window.sessionStorage.getItem(`${SEATS_CACHE_PREFIX}${tier}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.ts !== "number" ||
      !Array.isArray(parsed.seatIds)
    ) {
      return null;
    }
    if (Date.now() - parsed.ts >= SEATS_CACHE_TTL_MS) {
      return null;
    }
    return parsed.seatIds.map((id) => String(id));
  } catch {
    return null;
  }
}

export function saveCachedOccupiedSeats(tier, seatIds) {
  if (typeof window === "undefined" || !tier || !Array.isArray(seatIds)) return;
  try {
    window.sessionStorage.setItem(
      `${SEATS_CACHE_PREFIX}${tier}`,
      JSON.stringify({
        ts: Date.now(),
        seatIds: Array.from(new Set(seatIds.map((id) => String(id)))),
      })
    );
  } catch {
    // Abaikan
  }
}

export function appendCachedOccupiedSeats(tier, newSeatIds) {
  if (typeof window === "undefined" || !tier || !Array.isArray(newSeatIds)) return;
  try {
    const existing = loadCachedOccupiedSeats(tier);
    if (!existing) return;
    saveCachedOccupiedSeats(tier, [...existing, ...newSeatIds]);
  } catch {
    // Abaikan
  }
}

export function clearCachedOccupiedSeats(tier) {
  if (typeof window === "undefined") return;
  try {
    if (tier) {
      window.sessionStorage.removeItem(`${SEATS_CACHE_PREFIX}${tier}`);
    } else {
      window.sessionStorage.removeItem(`${SEATS_CACHE_PREFIX}vip`);
      window.sessionStorage.removeItem(`${SEATS_CACHE_PREFIX}reguler`);
      window.sessionStorage.removeItem(`${SEATS_CACHE_PREFIX}all`);
    }
  } catch {
    // Abaikan
  }
}

export function loadCachedPanitiaRsvps(uid) {
  if (typeof window === "undefined" || !uid) return null;
  try {
    const raw = window.sessionStorage.getItem(`${PANITIA_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.ts !== "number" ||
      !Array.isArray(parsed.rows)
    ) {
      return null;
    }
    if (Date.now() - parsed.ts >= PANITIA_CACHE_TTL_MS) {
      return null;
    }
    return parsed.rows;
  } catch {
    return null;
  }
}

export function saveCachedPanitiaRsvps(uid, rows) {
  if (typeof window === "undefined" || !uid || !Array.isArray(rows)) return;
  try {
    window.sessionStorage.setItem(
      `${PANITIA_CACHE_PREFIX}${uid}`,
      JSON.stringify({ ts: Date.now(), rows })
    );
  } catch {
    // Abaikan
  }
}

export function clearCachedPanitiaRsvps(uid) {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.sessionStorage.removeItem(`${PANITIA_CACHE_PREFIX}${uid}`);
  } catch {
    // Abaikan
  }
}
