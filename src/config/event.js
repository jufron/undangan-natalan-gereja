/**
 * Konfigurasi data acara dan fitur global.
 * Ubah file ini saat lokasi, alamat, link Google Maps, atau musik latar siap digunakan.
 */
export const EVENT = {
  title: "Ibadah Perayaan Natal Bersama",
  startISO: "2026-12-29T18:00:00+08:00",
  endISO: null, // null = "sampai selesai", tidak ditampilkan di UI
  defaultDurationHours: 2, // hanya dipakai untuk event kalender saat endISO null
  dateLabel: "Selasa, 29 Desember 2026",
  timeLabel: "18.00 WITA – selesai",
  locationName: "H-Culture Building (Every Nation Denpasar)",
  address:
    "Jl. Bypass Ngurah Rai No.447, Suwung Batan Kendal, Sesetan, Kec. Denpasar Selatan, Kota Denpasar, Bali",
  mapsEmbedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3943.7653219534836!2d115.2240145!3d-8.713821399999999!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd2410032effa71%3A0xf959059a0d1049df!2sH-Culture%20Building%20(Every%20Nation%20Denpasar)!5e0!3m2!1sid!2sid!4v1797525820081!5m2!1sid!2sid",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=H-Culture+Building+%28Every+Nation+Denpasar%29,+Jl.+Bypass+Ngurah+Rai+No.447,+Sesetan,+Denpasar+Selatan,+Kota+Denpasar,+Bali",
  mapsDirectionsUrl:
    "https://www.google.com/maps/dir/?api=1&destination=-8.7138214,115.2240145&travelmode=driving&dir_action=navigate",
  timezoneLabel: "WITA",
  timezoneIANA: "Asia/Makassar",
  dressCode: "Bebas Rapi",
  dressCodeByTier: {
    vip: "Bebas Rapi",
    reguler: "Bebas Rapi",
    panitia: "Burgundy",
  },
  maxGuests: 3, // batas maksimal peserta Reguler (Anda + maks. 2 teman)
  maxCompanions: 2,
  vipMaxGuests: 100, // batas pengaman peserta VIP per undangan (tidak dibatasi 3)
};

export function getDressCodeForTier(tier) {
  const normalized = String(tier || "").trim().toLowerCase();
  if (normalized === "panitia") return EVENT.dressCodeByTier.panitia;
  if (normalized === "vip") return EVENT.dressCodeByTier.vip;
  return EVENT.dressCodeByTier.reguler;
}

// Musik latar undangan
export const ENABLE_MUSIC = true;
export const MUSIC_TITLE = "All I Want for Christmas Is You";
export const MUSIC_ARTIST = "Mariah Carey";
export const MUSIC_SRC =
  "/assets/aistudio/mariah-carey-all-i-want-for-christmas-is-you-make-my-wish-come-true-edition_m10B59sr_aca46792.mp3";
