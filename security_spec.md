# Security Spec — Ibadah Perayaan Natal Bersama 2026 (Google Auth + 300 Kursi)

## 1. Data Invariants
1. **Default-Deny Baseline**: Seluruh path yang tidak didefinisikan eksplisit ditolak (`allow read, write: if false`).
2. **One Google Account = One RSVP + PII Isolation**: Dokumen RSVP baru menggunakan `rsvpId == request.auth.uid` dengan verifikasi email (`email_verified == true`). Tamu hanya boleh melakukan `get` pada `/rsvps/{uid}` miliknya sendiri untuk pemulihan tiket lintas perangkat/clear cache; operasi `list` `/rsvps` dan `get` dokumen tamu lain dibatasi ketat khusus untuk panitia (`jufrontamoama@gmail.com`, `email_verified == true`).
3. **Atomic Phone, Account, Name, Companion, Address & Seat Anti-Collision**: Penulisan `/rsvps/{uid}`, `/rsvp_phones/{phoneHash}`, `/rsvp_names/{nameHash}`, `/rsvp_addresses/{addressHash}`, `/rsvp_names/{companionHash}`, dan 1–3 dokumen `/seats/{seatId}` wajib terjadi bersamaan dalam satu batch atomik (`existsAfter` + `getAfter` timbal balik), dan `update`/`delete` dinonaktifkan (`if false`) di seluruh koleksi.
4. **Strict Seat Zone Enforcement (VIP vs Reguler) & Strict Input Validation**: Kursi VIP hanya valid untuk `Baris 01–02` (`40` kursi), sedangkan Reguler hanya valid untuk `Baris 03–15` (`260` kursi). Jumlah `kursiIds` wajib unik dan sama persis dengan `jumlahPeserta` (`1–3`). Nama wajib huruf alfabet/tanda baca nama valid (`^[A-Za-z'., -]+$`), alamat minimal 10 karakter, nomor HP valid format `+628...`, dan nama pendamping tidak boleh sama dengan pendaftar maupun antar pendamping.
5. **No Enumeration on Hash Locks & Authenticated Seat Reads**: Koleksi `/rsvp_phones`, `/rsvp_names`, dan `/rsvp_addresses` memblokir `list` dan membatasi `get` hanya untuk pengguna terverifikasi dengan ID hash SHA-256 valid; pembacaan denah `/seats` tanpa PII mensyaratkan sesi terverifikasi.

## 2. Dirty Dozen Payloads (All Must Result in PERMISSION_DENIED)
1. **Unauthenticated RSVP Create / Clear-Cache Bypass**: Pengguna anonim atau belum login Google mencoba menulis `/rsvps/{anyId}`.
2. **Unverified Email Spoofing**: Pengguna dengan `email_verified: false` mencoba menulis `/rsvps/{uid}` atau membaca `/rsvps`.
3. **Cross-Account Read / Hijack**: Tamu login sebagai `uidA` mencoba `getDoc(doc(db, "rsvps", "uidB"))` atau `create` di `/rsvps/uidB`.
4. **Re-Registration With Same Google Account**: Tamu `uidA` mencoba menimpa/membuat ulang `/rsvps/uidA` setelah membersihkan cache browser.
5. **Duplicate Name / Companion / Address Registration**: Tamu baru mencoba mendaftar memakai nama lengkap, nama teman, atau alamat yang sudah terkunci di `/rsvp_names/{nameHash}` atau `/rsvp_addresses/{addressHash}`.
6. **Unauthorized List PII**: Akun Google non-panitia dengan `email_verified: true` mencoba `getDocs(collection(db, "rsvps"))`.
7. **Shadow Key Injection**: Mengirim dokumen `/rsvps/{uid}`, `/rsvp_phones/{phoneHash}`, `/rsvp_names/{nameHash}`, `/rsvp_addresses/{addressHash}`, atau `/seats/{seatId}` dengan field tambahan tidak sah.
8. **Orphaned Lock or Seat Without RSVP**: Membuat dokumen `/seats/{seatId}`, `/rsvp_names/{nameHash}`, atau `/rsvp_addresses/{addressHash}` tanpa membuat `/rsvps/{uid}` milik pengguna di batch yang sama.
9. **Orphaned RSVP Without Phone Lock, Name/Address Locks, or Seat Lock**: Membuat `/rsvps/{uid}` tanpa mengunci `phoneHash`, `nameHash`, `addressHash`, `companionHashes`, dan seluruh `kursiIds` pada batch yang sama.
10. **Double-Booked Seat Attempt**: Mencoba menimpa `/seats/{seatId}` yang sudah terisi.
11. **VIP Seat Hijack by Reguler Guest**: Mengirim `kategoriTamu: "reguler"` dengan `kursiIds: ["KIRI-01-01"]` (baris VIP).
12. **Client Timestamp, Weak Format, or Email Forgery**: Mengirim `createdAt` manual bukan `request.time`, mengisi `googleEmail` berbeda dari `request.auth.token.email`, atau mengirim nama berisi angka/simbol dan alamat di bawah 10 karakter.
