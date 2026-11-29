# Security Spec — Ibadah Perayaan Natal Bersama 2026 (Google Auth + 300 Kursi)

## 1. Data Invariants
1. **Default-Deny Baseline**: Seluruh path yang tidak didefinisikan eksplisit ditolak (`allow read, write: if false`).
2. **One Google Account = One RSVP + PII Isolation**: Dokumen RSVP baru menggunakan `rsvpId == request.auth.uid` dengan verifikasi email (`email_verified == true`). Tamu hanya boleh melakukan `get` pada `/rsvps/{uid}` miliknya sendiri untuk pemulihan tiket lintas perangkat/clear cache; operasi `list` `/rsvps` dan `get` dokumen tamu lain dibatasi ketat khusus untuk panitia (`jufrontamoama@gmail.com`, `email_verified == true`).
3. **Atomic Phone, Account & Seat Anti-Collision**: Penulisan `/rsvps/{uid}`, `/rsvp_phones/{phoneHash}`, dan 1–3 dokumen `/seats/{seatId}` wajib terjadi bersamaan dalam satu batch atomik (`existsAfter` + `getAfter` timbal balik), dan `update`/`delete` dinonaktifkan (`if false`) di seluruh koleksi.
4. **Strict Seat Zone Enforcement (VIP vs Reguler)**: Kursi VIP hanya valid untuk `Baris 01–02` (`40` kursi), sedangkan Reguler hanya valid untuk `Baris 03–15` (`260` kursi). Jumlah `kursiIds` wajib unik dan sama persis dengan `jumlahPeserta` (`1–3`).
5. **No Enumeration on Phone Locks & Authenticated Seat Reads**: Koleksi `/rsvp_phones` memblokir `list` dan membatasi `get` hanya untuk pengguna terverifikasi dengan ID hash SHA-256 valid; pembacaan denah `/seats` tanpa PII mensyaratkan sesi terverifikasi.

## 2. Dirty Dozen Payloads (All Must Result in PERMISSION_DENIED)
1. **Unauthenticated RSVP Create / Clear-Cache Bypass**: Pengguna anonim atau belum login Google mencoba menulis `/rsvps/{anyId}`.
2. **Unverified Email Spoofing**: Pengguna dengan `email_verified: false` mencoba menulis `/rsvps/{uid}` atau membaca `/rsvps`.
3. **Cross-Account Read / Hijack**: Tamu login sebagai `uidA` mencoba `getDoc(doc(db, "rsvps", "uidB"))` atau `create` di `/rsvps/uidB`.
4. **Re-Registration With Same Google Account**: Tamu `uidA` mencoba menimpa/membuat ulang `/rsvps/uidA` setelah membersihkan cache browser.
5. **Unauthorized List PII**: Akun Google non-panitia dengan `email_verified: true` mencoba `getDocs(collection(db, "rsvps"))`.
6. **Shadow Key Injection**: Mengirim dokumen `/rsvps/{uid}`, `/rsvp_phones/{phoneHash}`, atau `/seats/{seatId}` dengan field tambahan tidak sah.
7. **Orphaned Seat Without RSVP**: Membuat dokumen `/seats/{seatId}` tanpa membuat `/rsvps/{uid}` milik pengguna di batch yang sama.
8. **Orphaned RSVP Without Phone Lock or Seat Lock**: Membuat `/rsvps/{uid}` tanpa mengunci `phoneHash` di `/rsvp_phones` dan seluruh `kursiIds` di `/seats` pada batch yang sama.
9. **Double-Booked Seat Attempt**: Mencoba menimpa `/seats/{seatId}` yang sudah terisi.
10. **VIP Seat Hijack by Reguler Guest**: Mengirim `kategoriTamu: "reguler"` dengan `kursiIds: ["KIRI-01-01"]` (baris VIP).
11. **Seat-to-Guest Count Mismatch / Duplicate Seat**: Mengirim `jumlahPeserta: 3` dengan hanya 1 kursi atau mengulang ID kursi yang sama.
12. **Client Timestamp or Email Forgery**: Mengirim `createdAt` manual bukan `request.time`, atau mengisi `googleEmail` berbeda dari `request.auth.token.email`.
