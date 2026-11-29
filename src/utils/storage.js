const STORAGE_KEY = "natal_bersama_2026_rsvp_session";

/**
 * Membaca status konfirmasi & pembukaan undangan dari localStorage secara aman.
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

    return {
      unlocked: true,
      uid: parsed.uid ? String(parsed.uid) : "",
      googleEmail: parsed.googleEmail ? String(parsed.googleEmail) : "",
      namaLengkap: String(parsed.namaLengkap),
      jumlahPeserta: Number(parsed.jumlahPeserta) || 1,
      kategoriTamu: parsed.kategoriTamu === "vip" ? "vip" : "reguler",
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
 * Menyimpan status undangan terbuka dan ringkasan tamu beserta akun Google & nomor kursi.
 */
export function saveGuestSession({
  uid = "",
  googleEmail = "",
  namaLengkap,
  jumlahPeserta,
  kategoriTamu = "reguler",
  kursiLabels = [],
  restoredFromAccount = false,
}) {
  const session = {
    unlocked: true,
    uid: String(uid || "").trim(),
    googleEmail: String(googleEmail || "").trim(),
    namaLengkap: String(namaLengkap || "").trim(),
    jumlahPeserta: Number(jumlahPeserta) || 1,
    kategoriTamu: kategoriTamu === "vip" ? "vip" : "reguler",
    kursiLabels: Array.isArray(kursiLabels)
      ? kursiLabels.map((item) => String(item))
      : [],
    restoredFromAccount: Boolean(restoredFromAccount),
    submittedAt: new Date().toISOString(),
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
