import { buildRegistrationCode } from "./seats";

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
      jumlahPeserta: Number(parsed.jumlahPeserta) || 1,
      namaPendamping: Array.isArray(parsed.namaPendamping)
        ? parsed.namaPendamping.map((item) => String(item))
        : [],
      kategoriTamu: parsed.kategoriTamu === "vip" ? "vip" : "reguler",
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
    jumlahPeserta: Number(jumlahPeserta) || 1,
    namaPendamping: Array.isArray(namaPendamping)
      ? namaPendamping.map((item) => String(item).trim()).filter(Boolean)
      : [],
    kategoriTamu: kategoriTamu === "vip" ? "vip" : "reguler",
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
