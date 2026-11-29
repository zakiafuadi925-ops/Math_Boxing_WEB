# Deployment Guide

Panduan ini men-deploy Math Boxing WEB sebagai satu aplikasi Node.js. Frontend, REST API, Google OAuth, dan Socket.IO harus disajikan melalui origin yang sama.

## Persyaratan hosting

- Node.js 18 atau lebih baru.
- Host Node.js yang menjalankan proses persisten dan mendukung WebSocket/Socket.IO.
- Satu instance server untuk Presence multiplayer. Deployment multi-instance belum memakai adapter Socket.IO bersama.
- MongoDB Atlas atau MongoDB yang dapat diakses dari host.
- HTTPS untuk production agar cookie sesi ditandai Secure.

> Platform serverless atau static hosting saja tidak cocok untuk server Socket.IO pada project ini. Gunakan host yang mempertahankan koneksi WebSocket dan proses Node aktif.

## 1. Siapkan MongoDB

1. Buat database dan user aplikasi khusus dengan izin minimum yang diperlukan untuk membaca/menulis database aplikasi.
2. Atur network access agar mengizinkan koneksi dari host deployment. Hindari membuka akses publik luas jika host menyediakan egress IP tetap.
3. Simpan URI koneksi sebagai secret environment `MONGODB_URI`.
4. Pilih nama database dengan `MONGODB_DATABASE` (default `math_boxing`).

Saat startup, server membuat index untuk leaderboard, riwayat pertandingan, dan room. Index `rooms.room_code` unik; server gagal startup bila data yang ada melanggar keunikan tersebut.

## 2. Siapkan Google OAuth

Buat OAuth Client ID bertipe Web application. Atur:

- **Authorized JavaScript origin:** `https://<domain-aplikasi>`
- **Authorized redirect URI:** `https://<domain-aplikasi>/auth/google/callback`

Callback URL harus sama persis dengan `GOOGLE_CALLBACK_URL` di environment. `APP_URL` adalah origin publik aplikasi tanpa path, misalnya `https://math-boxing.example.com`.

## 3. Atur environment production

Tambahkan environment variables di secret manager/hosting, jangan commit ke repository:

```env
NODE_ENV=production
PORT=<port-yang-disediakan-host>
APP_URL=https://<domain-aplikasi>
MONGODB_URI=<uri-koneksi-mongodb>
MONGODB_DATABASE=math_boxing
GOOGLE_CLIENT_ID=<oauth-client-id>
GOOGLE_CLIENT_SECRET=<oauth-client-secret>
GOOGLE_CALLBACK_URL=https://<domain-aplikasi>/auth/google/callback
SESSION_SECRET=<random-secret-minimal-32-karakter>
```

Buat secret sesi acak, misalnya dengan `openssl rand -base64 48`. Jangan memakai secret yang sama untuk development dan production. Jangan set `SOURCE_SUPABASE_SERVICE_ROLE_KEY` pada runtime; variabel itu hanya untuk pemindahan data satu kali.

## 4. Build dan start

Hubungkan repository dan gunakan perintah berikut:

```bash
npm ci
npm run lint
npm run build
npm start
```

`npm run build` membuat aset di `dist/` dan bundle server di `dist/server.cjs`. `npm start` menjalankan server production. Pastikan host meneruskan port publik ke nilai `PORT` dan tidak hanya meng-host folder `dist/` sebagai website statis.

## 5. Jika memigrasikan data dari Supabase

Ikuti [MIGRATION_RUNBOOK.md](./MIGRATION_RUNBOOK.md) sebelum mengalihkan traffic. Jalankan migrasi dari lingkungan aman menggunakan database yang benar dan verifikasi datanya. Jangan masukkan service role key Supabase ke environment runtime.

## 6. Pemeriksaan setelah deploy

1. Periksa log startup. Server harus berhasil tersambung ke MongoDB dan membuat index.
2. Buka `GET /api/config`; respons harus menunjukkan `database: "mongodb"`, autentikasi Google tersedia, dan Socket.IO aktif.
3. Buka `GET /api/db-diagnostics`; pastikan jumlah dokumen koleksi sesuai hasil migrasi yang diharapkan.
4. Uji login Google, callback, pemuatan profil, logout, perubahan nama, leaderboard, dan riwayat.
5. Uji dua browser/perangkat untuk quick match dan private room. Pastikan koneksi WebSocket berhasil dan event pertandingan diterima kedua pemain.
6. Pastikan refresh halaman tetap menyajikan SPA dan cookie sesi berfungsi melalui HTTPS.

## Pembaruan dan rollback

- Sebelum rilis, simpan referensi commit/image deployment sebelumnya dan backup MongoDB yang sesuai kebijakan operasional.
- Deploy bundle baru, kemudian periksa log, API diagnostik, OAuth, dan realtime.
- Untuk rollback aplikasi, arahkan deployment ke versi sebelumnya. Perubahan data yang terjadi setelah rilis baru tetap berada di MongoDB; rollback kode tidak mengembalikan data.
- Untuk prosedur rollback migrasi Supabase, lihat [MIGRATION_RUNBOOK.md](./MIGRATION_RUNBOOK.md). Project lama tidak boleh dianggap mutakhir setelah cutover karena tidak ada dual-write.

## Troubleshooting

- **Server langsung berhenti:** cek `MONGODB_URI`, `SESSION_SECRET` (minimal 32 karakter), akses jaringan MongoDB, dan index room duplikat.
- **Login gagal dengan `redirect_uri_mismatch`:** cocokkan callback Google, `GOOGLE_CALLBACK_URL`, domain, skema HTTPS, port, dan path.
- **Cookie sesi tidak tersimpan:** pastikan origin production HTTPS dan `APP_URL` diawali `https://`.
- **Socket gagal connect:** pastikan proxy mengizinkan WebSocket, frontend menggunakan origin backend yang sama, dan hanya satu origin yang sesuai dengan `APP_URL`.
- **Matchmaking tidak bertahan setelah restart:** Presence disimpan di memori proses dan tidak dipulihkan. Pemain perlu bergabung kembali ke antrean/room.

Untuk gambaran komponen sistem, lihat [ARCHITECTURE.md](./ARCHITECTURE.md).
