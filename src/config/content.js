/**
 * Seluruh konten teks halaman undangan tersimpan di sini
 * agar mudah direvisi tanpa mengubah komponen UI.
 */
export const CONTENT = {
  churchName: "Gereja Kristen Kemah Daud Bali",
  welcome: {
    label: "Undangan",
    title: "Ibadah Perayaan Natal Bersama",
    subtitle: "Selasa, 29 Desember 2026 · 18.00 WITA – selesai",
    intro:
      "Dengan penuh sukacita, kami mengundang Anda untuk merayakan Natal bersama. Silakan buka undangan dan lengkapi konfirmasi kehadiran Anda.",
    openButton: "Buka Undangan",
    formStepTitle: "Konfirmasi Kehadiran & Pilih Kursi",
    formStepTitleVip: "Konfirmasi Kehadiran VIP",
    formStepTitlePanitia: "Konfirmasi Kehadiran Panitia",
    formStepSubtitle:
      "Mohon isi data berikut satu kali saja serta pilih nomor kursi Anda pada denah untuk membuka undangan.",
    formStepSubtitleVip:
      "Mohon isi data berikut satu kali saja (tanpa perlu memilih nomor kursi) untuk membuka undangan VIP Anda.",
    formStepSubtitlePanitia:
      "Mohon isi data berikut satu kali saja (tanpa perlu memilih nomor kursi) untuk pendataan kehadiran Panitia & Pengisi Acara.",
    backButton: "Kembali ke sambutan",
    tierVipLabel: "Undangan VIP · Area Khusus",
    tierPanitiaLabel: "Undangan Panitia · Area Khusus",
    tierRegulerLabel: "Undangan",
    googleGateTitle: "Masuk dengan Akun Google",
    googleGateDescription:
      "Untuk mencegah pengisian ulang dan menjaga ketersediaan kursi, setiap akun Google hanya dapat mendaftar satu kali. Jika Anda sudah pernah mendaftar sebelumnya atau baru membersihkan cache, undangan dan nomor kursi Anda akan otomatis dipulihkan.",
    googleGateButton: "Masuk dengan Google",
    googleGateLoading: "Menghubungkan akun Google...",
    googleCheckingLabel: "Memeriksa status pendaftaran akun Anda...",
    googleSignInError:
      "Proses masuk dengan Google dibatalkan atau gagal. Silakan coba lagi.",
    googleActiveAccountLabel: "Akun Google aktif:",
    googleSwitchAccountButton: "Ganti Akun",
  },
  hero: {
    label: "Undangan",
    personalWelcome: "Selamat datang, {nama}",
    title: "Ibadah Perayaan Natal Bersama",
    subtitle: "Selasa, 29 Desember 2026 · 18.00 WITA – selesai",
    primaryCta: "Lihat Detail Acara",
    secondaryCta: "Simpan ke Kalender",
    scrollHint: "Gulir ke bawah",
    snapshotDateLabel: "Tanggal",
    snapshotTimeLabel: "Waktu",
    snapshotLocationLabel: "Tempat",
  },
  calendar: {
    googleLabel: "Google Calendar",
    icsLabel: "Apple / Outlook (.ics)",
    descriptionEndNote: "Acara berlangsung sampai selesai.",
    descriptionLocationPending: "Lokasi akan diumumkan di halaman undangan.",
  },
  greeting: {
    paragraphs: [
      "Dengan penuh sukacita dan syukur, kami mengundang Bapak/Ibu/Saudara/i untuk bersama-sama merayakan kelahiran Tuhan Yesus Kristus dalam Ibadah Perayaan Natal Bersama.",
      "Kehadiran Anda akan melengkapi sukacita Natal kita tahun ini.",
    ],
  },
  countdown: {
    title: "Menuju Hari Natal Bersama",
    units: {
      days: "Hari",
      hours: "Jam",
      minutes: "Menit",
      seconds: "Detik",
    },
    expiredMessage: "Selamat Natal! Acara sedang atau telah berlangsung.",
  },
  details: {
    sectionTitle: "Detail Acara",
    cards: {
      dateLabel: "Tanggal",
      timeLabel: "Waktu",
      locationLabel: "Tempat",
      dressCodeLabel: "Dress Code",
      locationFallback: "Segera diumumkan",
      mapsButton: "Buka di Google Maps",
      directionsButton: "Mulai Mengemudi",
      mapEmbedTitle:
        "Peta lokasi H-Culture Building (Every Nation Denpasar) di Google Maps",
    },
    note: "Acara berlokasi di H-Culture Building (Every Nation Denpasar), Denpasar. Tamu cukup membawa diri dan hati yang bersukacita serta menunjukkan Undangan Digital saat registrasi. Dress code: {dressCode}.",
  },
  rsvp: {
    title: "Konfirmasi Kehadiran",
    intro: "Mohon isi data berikut agar kami dapat mempersiapkan acara dengan baik.",
    fields: {
      fullNameLabel: "Nama lengkap",
      fullNamePlaceholder: "Masukkan nama lengkap Anda",
      phoneLabel: "Nomor HP (WhatsApp)",
      phonePlaceholder: "Contoh: 081234567890",
      addressLabel: "Alamat",
      addressPlaceholder: "Contoh: Jl. Tukad Yeh Aya No. 12, Denpasar",
      sourceLabel: "Mengetahui undangan dari mana",
      sourceOptions: ["Teman", "Keluarga", "Gereja", "Media Sosial"],
      guestCountLabel: "Jumlah peserta yang hadir (maks. 3 orang termasuk Anda)",
      guestCountLabelVip: "Jumlah peserta yang hadir (termasuk Anda)",
      guestCountHint:
        "Total maksimal 3 peserta per undangan (Anda + maksimal 2 peserta, termasuk anak-anak). Jika lebih dari 3 orang, silakan gunakan undangan baru.",
      guestCountHintVip:
        "Isi total peserta yang hadir bersama Anda (termasuk anak-anak). Khusus undangan VIP tidak dibatasi maksimal 3 orang.",
      guestCountHintPanitia:
        "Isi total peserta yang hadir bersama Anda (termasuk anggota/anak-anak). Khusus undangan Panitia tidak dibatasi maksimal 3 orang.",
      guestCountChildrenNote:
        "Catatan: Anak-anak yang ikut hadir juga dihitung dalam jumlah peserta di atas (berlaku untuk Reguler, VIP, maupun Panitia).",
      guestCountLimitReached:
        "Batas maksimal 3 peserta per undangan tercapai (Anda + 2 teman). Jika lebih dari 3 orang, silakan gunakan undangan baru.",
      guestCountDecreaseLabel: "Kurangi jumlah peserta",
      guestCountIncreaseLabel: "Tambah jumlah peserta",
      companionTitle: "Nama teman yang ikut hadir (maksimal Teman 1 dan Teman 2)",
      companionTitleVip: "Nama peserta / teman yang ikut hadir",
      companionPrefix: "Nama teman",
      companionPrefixVip: "Nama peserta",
      companionPlaceholder: "Masukkan nama lengkap teman ke-",
      companionPlaceholderVip: "Masukkan nama lengkap peserta ke-",
    },
    seats: {
      sectionTitle: "Pilih Nomor Kursi Anda",
      vipHelper:
        "Untuk undangan VIP, tempat duduk sudah disiapkan di area VIP bagian depan (Blok 2 & Blok 3 Baris 1–3).",
      regulerHelper: "",
      vipNoSeatTitle: "Area Duduk Tamu VIP",
      vipNoSeatBody:
        "Untuk undangan VIP, Anda tidak perlu memilih atau mengisi nomor kursi. Tempat duduk akan disiapkan dan diarahkan oleh panitia di area VIP.",
      panitiaNoSeatTitle: "Area Duduk Panitia & Pengisi",
      panitiaNoSeatBody:
        "Untuk undangan Panitia & Pengisi Acara, Anda tidak perlu memilih atau mengisi nomor kursi. Tempat duduk sudah disediakan di area Panitia (Blok 4 sisi kanan, 56 kursi).",
      stageLabel: "PANGGUNG",
      vipZoneOrientation:
        "Blok 2 & Blok 3 (Baris 1–3) merupakan Area VIP (39 kursi) · Blok 4 sisi kanan depan merupakan Area Panitia & Pengisi (56 kursi)",
      regulerBehindOrientation: "Area Reguler tersedia pada kursi berwarna putih.",
      progressiveRowNotice:
        "Baris reguler dibuka bertahap dari depan (hingga 4 baris awal per blok, bertambah 2 baris lagi saat keterisian mencapai 80%).",
      selectedEmpty: "Belum ada kursi dipilih.",
      clearSelection: "Ulangi pilihan kursi",
      loadingLabel: "Memuat ketersediaan kursi...",
      zoneFullMessage:
        "Seluruh kursi sudah terisi penuh. Silakan hubungi panitia untuk bantuan penempatan.",
    },
    submitLabel: "Kirim & Buka Undangan",
    submittingLabel: "Menyimpan data & kursi...",
    successTemplate:
      "Terima kasih, {nama}. Konfirmasi kehadiran dan pilihan kursi Anda sudah kami terima. Sampai jumpa di Ibadah Perayaan Natal Bersama!",
    errorMessage:
      "Maaf, data belum terkirim. Periksa koneksi internet Anda lalu coba lagi.",
    validation: {
      fullNameRequired: "Nama lengkap wajib diisi.",
      fullNameMin: "Nama lengkap minimal 3 karakter.",
      fullNameChars:
        "Nama lengkap hanya boleh berisi huruf, spasi, titik (.), koma (,), tanda hubung (-), dan apostrof (').",
      fullNameInvalid:
        "Masukkan nama lengkap yang valid (minimal 2 huruf, bukan pengulangan karakter).",
      duplicateName:
        "Nama lengkap ini sudah terdaftar pada undangan lain. Pengisian ganda tidak diperbolehkan.",
      phoneRequired: "Nomor HP wajib diisi.",
      phoneChars: "Nomor HP hanya boleh berisi angka dan tanda + di awal.",
      phoneFormat:
        "Gunakan format nomor Indonesia yang valid (08…, 62…, atau +628…), 9–15 digit.",
      phoneInvalid:
        "Nomor HP tidak valid (jangan gunakan angka berulang yang sama).",
      duplicatePhone:
        "Nomor HP ini sudah terdaftar. Pengisian ganda tidak diperbolehkan.",
      addressRequired: "Alamat wajib diisi.",
      addressMin: "Alamat minimal 10 karakter agar lokasi tempat tinggal jelas.",
      addressInvalid: "Masukkan alamat tempat tinggal yang lengkap dan valid.",
      duplicateAddress:
        "Alamat ini sudah terdaftar pada undangan lain. Pengisian ganda tidak diperbolehkan.",
      sourceRequired: "Pilih dari mana Anda mengetahui undangan ini.",
      guestCountRange:
        "Total peserta harus antara 1 hingga {max} orang (termasuk Anda). Jika lebih dari 3 orang, gunakan undangan baru.",
      guestCountRangeVip:
        "Total peserta VIP harus antara 1 hingga {max} orang (termasuk Anda).",
      guestCountRangePanitia:
        "Total peserta Panitia harus antara 1 hingga {max} orang (termasuk Anda).",
      companionRequired: "Nama teman ke-{index} wajib diisi.",
      companionMin: "Nama teman ke-{index} minimal 3 karakter.",
      companionChars:
        "Nama teman ke-{index} hanya boleh berisi huruf, spasi, titik (.), koma (,), tanda hubung (-), dan apostrof (').",
      companionInvalid: "Masukkan nama teman ke-{index} yang valid.",
      companionSameAsSelf:
        "Nama teman ke-{index} tidak boleh sama dengan nama pendaftar utama.",
      companionDuplicate:
        "Nama teman ke-{index} tidak boleh sama dengan nama teman lainnya.",
      duplicateCompanion:
        "Nama teman ke-{index} sudah terdaftar pada undangan lain. Pengisian ganda tidak diperbolehkan.",
      seatsCountMismatch: "Silakan pilih tepat {count} kursi pada denah sebelum mengirim.",
      seatsDuplicate: "Nomor kursi yang dipilih tidak boleh sama.",
      seatsInvalidTier: "Pilihan kursi tidak sesuai dengan kategori undangan Anda.",
    },
  },
  rsvpSummary: {
    kicker: "Konfirmasi Tercatat",
    title: "Status Kehadiran & Undangan Digital",
    guestMetaTemplate: "Atas nama {nama} · {jumlah} peserta",
    seatHeading: "Posisi Kursi Terdaftar",
    accountLabel: "Terdaftar dengan akun Google",
    restoredNotice:
      "Data undangan dan nomor kursi Anda dipulihkan otomatis dari akun Google.",
    signOutButton: "Keluar Akun Google",
    singleFormNote:
      "Konfirmasi kehadiran beserta nomor kursi Anda telah tersimpan di database.",
    registrationNoticeTitle: "Wajib Dibawa Saat Registrasi",
    registrationNoticeBody:
      "Simpan Undangan Digital ini di handphone Anda, dan wajib dibawakan serta ditunjukkan saat registrasi sebelum acara berlangsung.",
    ticketHeading: "Undangan Digital",
    ticketCodeLabel: "Kode Registrasi",
    downloadPassButton: "Unduh Undangan Digital (PNG)",
    downloadingLabel: "Menyiapkan gambar PNG...",
    downloadSuccessMessage:
      "Undangan Digital berhasil diunduh. Cek folder Unduhan atau Galeri di handphone Anda.",
    qrScanHint:
      "Pindai QR Code (UID 6 digit) di meja registrasi untuk verifikasi cepat data tamu & kursi.",
  },
  panitia: {
    kicker: "Panel Panitia",
    title: "Daftar Tamu & Pemantauan Kursi",
    subtitle:
      "Pantau daftar tamu, kategori VIP/Panitia/Reguler, serta keterisian kursi dari 4 blok (7-7-6-7) secara langsung dari database Firebase.",
    backToInvitation: "Kembali ke Undangan",
    signInTitle: "Masuk sebagai Panitia",
    signInDescription:
      "Gunakan akun Google panitia yang berwenang untuk melihat data lengkap dan nomor kontak tamu.",
    signInButton: "Masuk dengan Google",
    signingInButton: "Memverifikasi...",
    signOutButton: "Keluar",
    refreshButton: "Muat Ulang",
    exportCsvButton: "Unduh CSV",
    retryButton: "Coba Lagi",
    copyVipLink: "Salin Link Undangan VIP",
    copyPanitiaLink: "Salin Link Undangan Panitia",
    copyRegulerLink: "Salin Link Undangan Reguler",
    linkCopiedLabel: "Tersalin",
    totalRegistrationsLabel: "Total Pendaftar",
    totalGuestsLabel: "Total Peserta Hadir",
    vipOccupancyLabel: "Peserta VIP & Panitia",
    regulerOccupancyLabel: "Kursi Reguler Terisi",
    searchPlaceholder:
      "Cari nama, UID 6 digit, kode registrasi, nomor HP, atau kursi...",
    allSourcesLabel: "Semua Sumber",
    allTiersLabel: "Semua Kategori",
    emptyMessage: "Belum ada tamu yang mengisi konfirmasi kehadiran.",
    noMatchMessage: "Tidak ada data tamu yang sesuai dengan pencarian Anda.",
  },
  gallery: {
    kicker: "Galeri Foto",
    title: "Momen Kebersamaan Natal",
    intro:
      "Suasana sukacita ibadah, pujian, penyalaan lilin, dan persekutuan hangat keluarga besar gereja.",
    closeLabel: "Tutup pratinjau foto",
    prevLabel: "Foto sebelumnya",
    nextLabel: "Foto berikutnya",
  },
  share: {
    title: "Ajak Keluarga dan Sahabat",
    intro:
      "Bagikan undangan ini kepada orang-orang terkasih agar kita dapat merayakan Natal bersama.",
    whatsappButton: "Bagikan via WhatsApp",
    whatsappText:
      "Shalom, kami mengundang Anda untuk hadir di Ibadah Perayaan Natal Bersama pada Selasa, 29 Desember 2026, pukul 18.00 WITA di H-Culture Building (Every Nation Denpasar), Denpasar. Buka undangan dan konfirmasi kehadiran di sini:",
  },
  footer: {
    closing: "Selamat menyambut Natal. Tuhan Yesus memberkati kita semua.",
    copyright: "© 2026 · Ibadah Perayaan Natal Bersama",
    backToTop: "Kembali ke atas",
    panitiaLink: "Akses Panitia",
  },
  music: {
    playLabel: "Putar musik latar",
    pauseLabel: "Jeda musik latar",
  },
};
