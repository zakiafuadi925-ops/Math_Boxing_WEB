# Runbook Migrasi Supabase ke MongoDB

Panduan ini memindahkan data project Math Boxing WEB dari Supabase ke MongoDB, lalu mengalihkan aplikasi ke backend baru. Migrasi tidak dilakukan otomatis saat aplikasi berjalan.

## Cakupan dan dampak

Skrip `scripts/migrateSupabaseToMongo.ts` menyalin:

| Sumber Supabase | Target MongoDB | Data utama |
| --- | --- | --- |
| `profiles` | `profiles` | ID pemain, nama, avatar, skor, statistik, skin |
| `leaderboard` | `leaderboard` | skor dan agregat ranking |
| `match_history` | `match_history` | hasil dan statistik pertandingan |
| `rooms` | `rooms` | kode room, status, anggota, pemenang |
| Supabase Auth Admin API | email pada `profiles` | pencocokan akun Google pada login pertama |

ID lama dipertahankan sebagai `_id` MongoDB atau `user_id`. Timestamp diubah ke BSON Date. Login baru menggunakan Google OAuth. Password dan sesi Supabase tidak dipindahkan; pemain harus masuk kembali dengan Google dan email terverifikasi yang cocok dengan profil lama.

Skrip menggunakan upsert berdasarkan ID. Skrip **tidak menghapus** dokumen MongoDB yang tidak ada di sumber. Jika dijalankan ulang, dokumen dengan ID sama akan diganti dengan versi dari Supabase. Karena itu, jangan menjalankannya lagi setelah aplikasi baru mulai menerima perubahan data, kecuali memang ingin menimpa dokumen tersebut.

## Prasyarat

- Akses baca ke project Supabase lama dan service role key yang hanya digunakan lokal untuk migrasi.
- MongoDB target yang dapat dijangkau dari mesin migrasi; siapkan database dan kredensial dengan izin tulis.
- Node.js yang didukung project dan dependency terpasang (`npm install`).
- Backup database Supabase dan konfirmasi target MongoDB yang benar sebelum menyalin.
- Waktu cutover yang memungkinkan penulisan ke aplikasi lama dihentikan sementara.

Jangan menaruh service role key, URI MongoDB, atau Google client secret di file yang di-commit, tiket, log, atau frontend.

## 1. Siapkan backup dan target

1. Buat backup/export Supabase yang dapat dipulihkan. Simpan salinannya di lokasi aman di luar repository.
2. Pastikan project Supabase lama tetap aktif selama validasi dan periode rollback.
3. Buat database MongoDB target. Untuk dry run manual, gunakan nama database sementara yang berbeda dari database production.
4. Pastikan network access MongoDB mengizinkan host yang menjalankan migrasi dan aplikasi.
5. Catat jumlah dokumen sumber di empat tabel; `/api/db-diagnostics` hanya menampilkan target Mongo setelah runtime baru aktif.

## 2. Siapkan environment migrasi

Salin `.env.example` ke `.env`, lalu isi setidaknya:

```env
SOURCE_SUPABASE_URL=https://<project-ref>.supabase.co
SOURCE_SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/?retryWrites=true&w=majority
MONGODB_DATABASE=math_boxing_migration
```

Gunakan URI dan nama database target yang sudah diperiksa. `MONGODB_DATABASE` default-nya `math_boxing`; jangan mengandalkan default ketika melakukan dry run atau migrasi production.

## 3. Jalankan migrasi

Untuk menghindari pembacaan data yang berubah di tengah proses, aktifkan maintenance mode atau hentikan penulisan dari aplikasi lama selama salinan final.

```bash
npm run migrate:supabase
```

Skrip membaca seluruh halaman REST dalam batch 1.000 baris, membaca akun Auth untuk email, lalu menulis koleksi dengan `bulkWrite`. Output merangkum jumlah dokumen yang diproses. Proses berhenti dengan error bila kredensial, akses sumber, atau koneksi MongoDB gagal.

Skrip saat ini tidak memiliki opsi `--dry-run`; untuk uji coba gunakan database MongoDB sementara. Setelah uji coba, pilih database production secara eksplisit dan jalankan salinan final saat penulisan sumber dihentikan.

Jika proses gagal di tengah jalan, sebagian koleksi mungkin sudah tertulis. Perbaiki penyebabnya lalu jalankan ulang ke database migrasi yang sama sebelum cutover; upsert berdasarkan ID memperbarui dokumen yang sama. Tetap verifikasi semua koleksi setelah proses selesai.

## 4. Verifikasi data sebelum cutover

Bandingkan jumlah dokumen dari output skrip dengan jumlah sumber untuk setiap tabel. Periksa juga beberapa sampel secara langsung di MongoDB Compass atau shell:

- `profiles`: `_id`, `username`, `email`, statistik, dan skin.
- `leaderboard`: `_id`, `player_name`, `total_score`, serta statistik.
- `match_history`: `_id`, pemain, skor, hasil, dan tanggal.
- `rooms`: `_id`, `room_code`, status, dan ID host/guest.
- Pastikan jumlah akun Auth yang memiliki email cukup untuk menautkan profil Google lama.

Jangan lanjut jika koleksi kosong padahal sumber berisi data, jumlah berbeda tanpa penjelasan, atau ada error pada log. Simpan output migrasi dan hasil pemeriksaan bersama catatan cutover; jangan sertakan secrets.

## 5. Konfigurasikan aplikasi baru

Set environment runtime pada host Node:

```env
MONGODB_URI=<production-mongodb-uri>
MONGODB_DATABASE=math_boxing
APP_URL=https://<domain-aplikasi>
PORT=3002
GOOGLE_CLIENT_ID=<oauth-client-id>
GOOGLE_CLIENT_SECRET=<oauth-client-secret>
GOOGLE_CALLBACK_URL=https://<domain-aplikasi>/auth/google/callback
SESSION_SECRET=<random-secret-minimal-32-karakter>
```

Daftarkan `APP_URL` sebagai origin aplikasi di Google OAuth dan `GOOGLE_CALLBACK_URL` sebagai Authorized redirect URI. `APP_URL` harus memakai HTTPS production agar cookie sesi ditandai Secure. Jangan memasang `SOURCE_SUPABASE_SERVICE_ROLE_KEY` pada runtime aplikasi.

Bangun dan jalankan server:

```bash
npm run lint
npm run build
npm start
```

Pastikan startup berhasil dan endpoint `/api/config` serta `/api/db-diagnostics` memberi respons. Uji alur Google login, pemuatan profil lama, perubahan nama, leaderboard, riwayat, room privat, serta dua browser/perangkat pada quick match sebelum membuka aplikasi untuk semua pengguna.

## 6. Cutover

1. Hentikan penulisan dan tampilkan maintenance mode pada aplikasi lama.
2. Jalankan migrasi final ke database production, lalu ulangi pemeriksaan jumlah dokumen dan sampel.
3. Deploy konfigurasi MongoDB/Google OAuth dan bundle baru pada satu server Node persisten yang mendukung WebSocket.
4. Uji satu akun lama dengan Google: pastikan email terverifikasi cocok dan `_id` profil lama tetap dipakai.
5. Uji akun Google baru, matchmaking online, dan penyimpanan hasil pertandingan.
6. Buka aplikasi baru. Pertahankan Supabase lama dan backup-nya sampai periode validasi selesai.

## Rollback

Tidak ada dual-write antara MongoDB dan Supabase. Data yang tercatat setelah cutover hanya ada di MongoDB. Jika harus rollback ke aplikasi lama:

1. Aktifkan maintenance mode pada aplikasi baru.
2. Ekspor atau backup perubahan MongoDB sejak cutover.
3. Rencanakan rekonsiliasi perubahan baru sebelum mengalihkan pengguna; jangan menganggap deploy lama otomatis memiliki data terbaru.
4. Alihkan aplikasi kembali hanya setelah dampak kehilangan/perbedaan data disetujui dan dicatat.

Jangan menghapus project Supabase atau backup sampai keputusan rollback tidak lagi diperlukan.

## Pemecahan masalah

- **401/403 dari REST atau Auth Admin API:** pastikan URL sumber dan service role key benar serta key masih aktif.
- **MongoDB server selection timeout:** periksa URI, kredensial yang di-encode, network access list, DNS, dan konektivitas host.
- **OAuth `redirect_uri_mismatch`:** samakan `GOOGLE_CALLBACK_URL` persis dengan Authorized redirect URI di Google Cloud.
- **Profil lama tidak tertaut:** pastikan email profil lama diambil dari Supabase Auth Admin API dan sama dengan email Google yang terverifikasi.
- **Server gagal membuat index room:** periksa apakah koleksi MongoDB target sudah memiliki beberapa dokumen dengan `room_code` yang sama; index tersebut harus unik.
- **Jumlah migrasi kurang:** lihat error endpoint/tabel pada output, validasi izin service role, lalu perbaiki sumber sebelum mengulang. Rerun dapat mengganti dokumen yang ID-nya sama.

## Terkait

- Cara setup umum: `README.md`
- Endpoint, koleksi, dan alur sistem: `ARCHITECTURE.md`
- Ringkasan perubahan versi: `CHANGELOG.md`
