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
  locationName: "SMTK Bali Star Academy",
  address:
    "Jl. Bypass Ngurah Rai No.447, Sumerta Kelod, Kec. Denpasar Tim., Kota Denpasar, Bali 80228",
  mapsEmbedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3943.765377984883!2d115.22143957382234!3d-8.713816088825485!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd2417272215555%3A0x55c3c33ec30820c6!2sSmtk%20Bali%20Star%20Academy!5e0!3m2!1sid!2sid!4v1797182926262!5m2!1sid!2sid",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=SMTK+Bali+Star+Academy,+Jl.+Bypass+Ngurah+Rai+No.447,+Sumerta+Kelod,+Kec.+Denpasar+Tim.,+Kota+Denpasar,+Bali+80228",
  mapsDirectionsUrl:
    "https://www.google.com/maps/dir/?api=1&destination=-8.713816088825485,115.22143957382234&travelmode=driving&dir_action=navigate",
  timezoneLabel: "WITA",
  timezoneIANA: "Asia/Makassar",
  dressCode: "Bebas Rapi",
  maxGuests: 3, // batas maksimal peserta Reguler (Anda + maks. 2 teman)
  maxCompanions: 2,
  vipMaxGuests: 100, // batas pengaman peserta VIP per undangan (tidak dibatasi 3)
};

// Musik latar undangan
export const ENABLE_MUSIC = true;
export const MUSIC_TITLE = "All I Want for Christmas Is You";
export const MUSIC_ARTIST = "Mariah Carey";
export const MUSIC_SRC =
  "/assets/aistudio/mariah-carey-all-i-want-for-christmas-is-you-make-my-wish-come-true-edition_m10B59sr_aca46792.mp3";
