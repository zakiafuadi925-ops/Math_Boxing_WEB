# Math Boxing WEB

Game edukasi matematika berbasis web dengan mode latihan melawan AI, quick match, private room, leaderboard, riwayat pertandingan, dan skin petinju.

## Teknologi

- React, TypeScript, Vite, dan Express
- MongoDB untuk profil, leaderboard, riwayat pertandingan, dan metadata room
- Google OAuth untuk login
- Socket.IO untuk Presence dan event multiplayer real-time

## Menjalankan secara lokal

1. Gunakan Node.js 18 atau lebih baru dan siapkan database MongoDB (misalnya MongoDB Atlas).
2. Salin `.env.example` menjadi `.env` dan isi `MONGODB_URI`, `MONGODB_DATABASE`, serta `SESSION_SECRET`.
3. Buat OAuth Client ID bertipe **Web application** di Google Cloud Console. Tambahkan `http://localhost:3002/auth/google/callback` sebagai Authorized redirect URI, lalu isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.
4. Jalankan:

   ```bash
   npm install
   npm run dev
   ```

   Buka `http://localhost:3002`.

Untuk production, set `APP_URL` ke origin HTTPS publik, atur Authorized JavaScript origin dan redirect URI Google, serta gunakan MongoDB yang dapat diakses dari host aplikasi. Jalankan satu server Node yang persisten karena matchmaking dan game realtime menggunakan koneksi WebSocket.

## Koleksi MongoDB

Server membuat index yang diperlukan saat startup. Data disimpan dalam empat koleksi:

- `profiles`: identitas Google, profil, skor total, kemenangan, skin
- `leaderboard`: agregat peringkat
- `match_history`: ringkasan setiap pertandingan
- `rooms`: kode room dan statusnya

## Menyalin data lama dari Supabase

Migrasi ini satu arah dan dapat dijalankan sebelum memutus layanan Supabase. Salin `.env.example` menjadi `.env`, lalu isi `SOURCE_SUPABASE_URL`, `SOURCE_SUPABASE_SERVICE_ROLE_KEY`, `MONGODB_URI`, dan `MONGODB_DATABASE`. Service role key hanya digunakan oleh skrip migrasi lokal dan tidak boleh dipasang ke frontend atau deployment aplikasi.

Jalankan skrip dengan `npm run migrate:supabase`. Skrip menyalin `profiles`, `leaderboard`, `match_history`, dan `rooms` menggunakan ID yang dipertahankan, sehingga dapat dijalankan ulang untuk memperbarui dokumen yang sama. Profil lama diperkaya dengan email dari daftar pengguna Supabase Auth; login Google pertama akan menautkan profil berdasarkan email terverifikasi. Password dan sesi Supabase tidak dipindahkan; pengguna masuk kembali menggunakan Google. Pastikan migrasi selesai dan jumlah dokumen sesuai sebelum menonaktifkan project Supabase lama.

## Validasi dan diagnostik

- `npm run lint` memeriksa TypeScript.
- `npm run build` membuat bundle frontend dan server.
- `GET /api/config` menunjukkan layanan aktif.
- `GET /api/db-diagnostics` menampilkan jumlah dokumen per koleksi.

## Dokumentasi project

- [Architecture](./ARCHITECTURE.md): komponen, API, data, autentikasi, dan realtime.
- [Deployment](./DEPLOYMENT.md): setup MongoDB, Google OAuth, dan hosting Node.
- [Migration runbook](./MIGRATION_RUNBOOK.md): pemindahan data dan cutover dari Supabase.
- [Contributing](./CONTRIBUTING.md): alur perubahan dan validasi.
- [Changelog](./CHANGELOG.md): rangkuman perubahan project.
- [Game Design Document](./GameDesaignDocument_v2.md): aturan dan fitur game.
- [Mobile UI/UX Guide](./MOBILE_UI_UX_GUIDE.md): panduan layout, kontrol sentuh, aksesibilitas, dan pemeriksaan layar mobile.
- [Mobile UI/UX Roadmap](./MOBILE_UI_UX_ROADMAP.md): prioritas pengerjaan dan kriteria selesai untuk peningkatan mobile.

## Environment

| Variable | Fungsi |
| --- | --- |
| `MONGODB_URI` | URI koneksi MongoDB |
| `MONGODB_DATABASE` | Nama database (default `math_boxing`) |
| `APP_URL` | Origin aplikasi, harus cocok dengan konfigurasi Google OAuth |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Kredensial OAuth Google server-side |
| `GOOGLE_CALLBACK_URL` | Callback OAuth; default `${APP_URL}/auth/google/callback` |
| `SESSION_SECRET` | Kunci signing cookie sesi, minimal 32 karakter |
| `SOURCE_SUPABASE_URL` / `SOURCE_SUPABASE_SERVICE_ROLE_KEY` | Khusus skrip pemindahan data sekali jalan |
