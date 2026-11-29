# Security Spec — Ibadah Perayaan Natal Bersama 2026 (Firestore + 300 Kursi)

## 1. Data Invariants
1. **Default-Deny Baseline**: Seluruh path yang tidak didefinisikan eksplisit ditolak (`allow read, write: if false`).
2. **PII Isolation**: Data pribadi tamu (`namaLengkap`, `nomorHp`, `alamat`, `namaPendamping`, `kursiLabels`) di `/rsvps/{phoneHash}` hanya dapat dibaca (`get`, `list`) oleh panitia terautentikasi dengan email terverifikasi (`jufrontamoama@gmail.com`). Koleksi `/seats/{seatId}` dan `/rsvp_phones/{phoneHash}` tidak menyimpan data pribadi (zero PII).
3. **Duplicate Phone & Seat Anti-Collision Atomicity**: Nomor HP kanonik di-hash (SHA-256 hex 64 karakter) sebagai ID dokumen `/rsvp_phones/{phoneHash}` dan `/rsvps/{phoneHash}`. Pembuatan `/rsvp_phones/{phoneHash}`, `/rsvps/{phoneHash}`, dan 1–3 dokumen `/seats/{seatId}` wajib dilakukan dalam satu batch atomik (`existsAfter` timbal balik), dan `update`/`delete` dinonaktifkan (`if false`) di seluruh koleksi.
4. **Strict Seat Zone Enforcement (VIP vs Reguler)**: Kursi VIP hanya valid untuk `Baris 01–02` (`40` kursi), sedangkan Reguler hanya valid untuk `Baris 03–15` (`260` kursi). Jumlah `kursiIds` wajib unik dan sama persis dengan `jumlahPeserta` (`1–3`).
5. **No Enumeration on Phone Locks**: Koleksi `/rsvp_phones` memblokir operasi `list` (`if false`) dan hanya mengizinkan `get` untuk ID hash 64 karakter hex yang valid.

## 2. Dirty Dozen Payloads (All Must Result in PERMISSION_DENIED)
1. **Unauthenticated List PII**: Tamu publik memanggil `getDocs(collection(db, "rsvps"))`.
2. **Unauthenticated Get PII**: Tamu publik memanggil `getDoc(doc(db, "rsvps", validHash))`.
3. **Email Spoofing Panitia**: Akun dengan email panitia tetapi `email_verified: false` mencoba `list` `/rsvps`.
4. **Unauthorized Authenticated User**: Akun Google non-panitia dengan `email_verified: true` mencoba `list` `/rsvps`.
5. **Shadow Key Injection**: Mengirim dokumen `/rsvps/{phoneHash}` atau `/seats/{seatId}` dengan field tambahan tidak sah.
6. **Orphaned Seat Without RSVP**: Membuat dokumen `/seats/{seatId}` tanpa membuat `/rsvps/{phoneHash}` di batch yang sama.
7. **Orphaned RSVP Without Seat Lock**: Membuat `/rsvps/{phoneHash}` tanpa mengunci seluruh `kursiIds` di `/seats/{seatId}` pada batch yang sama.
8. **Double-Booked Seat Attempt**: Mencoba menimpa `/seats/{seatId}` yang sudah terisi.
9. **VIP Seat Hijack by Reguler Guest**: Mengirim `kategoriTamu: "reguler"` dengan `kursiIds: ["KIRI-01-01"]` (baris VIP).
10. **Seat-to-Guest Count Mismatch / Duplicate Seat**: Mengirim `jumlahPeserta: 3` dengan hanya 1 kursi atau mengulang ID kursi yang sama (`["KIRI-03-01", "KIRI-03-01"]`).
11. **Invalid Seat Coordinate / ID Poisoning**: Mengirim `seatId` di luar rentang `KIRI/KANAN-01..15-01..10` (mis. baris 16 atau kolom 11).
12. **Client Timestamp Forgery**: Mengirim `createdAt` manual bukan `serverTimestamp()` (`request.time`).
