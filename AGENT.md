# Panduan Agent Project

## Ringkasan

Math Boxing WEB adalah game matematika berbasis browser. Frontend menggunakan React, TypeScript, dan Vite; backend memakai Express. Penyimpanan cloud menggunakan MongoDB, login Google OAuth, dan multiplayer real-time menggunakan Socket.IO.

## Struktur penting

- `src/App.tsx`: state dan alur pertandingan.
- `src/components/`: menu, matchmaking, arena, input jawaban, login, dan panel statistik.
- `src/lib/platform.ts`: klien API, tipe profil/leaderboard, login/logout, dan adaptor Socket.IO.
- `server.ts`: Express API, OAuth Google, sesi, koneksi MongoDB, serta event/presence Socket.IO.
- `scripts/migrateSupabaseToMongo.ts`: migrasi satu kali dari Supabase lama; bukan bagian runtime aplikasi.
- `supabase_schema.sql`: skema legacy untuk memahami sumber data migrasi. Aplikasi tidak menggunakannya.
- `GameDesaignDocument_v2.md`: GDD yang mengikuti perilaku project.
- `MOBILE_UI_UX_GUIDE.md` dan `MOBILE_UI_UX_ROADMAP.md`: standar dan prioritas peningkatan antarmuka mobile.

## Kontrak penyimpanan

MongoDB memakai koleksi `profiles`, `leaderboard`, `match_history`, dan `rooms`. Index dibuat ketika server dimulai. Pertahankan ID dokumen hasil migrasi agar profil, leaderboard, room, dan riwayat lama tetap tertaut.

Semua akses data aplikasi harus melalui API Express di `server.ts` dan helper di `src/lib/platform.ts`. Jangan menambahkan akses database langsung dari browser atau mengirim kredensial MongoDB ke frontend. Sesi login menggunakan cookie HTTP-only yang ditandatangani server.

Google OAuth mengidentifikasi profil dari email terverifikasi. Profil yang dipindahkan dari Supabase harus memiliki email dari daftar pengguna Auth lama agar dapat ditautkan pada login pertama. Password dan sesi Supabase tidak ikut dipindahkan.

Presence pertandingan dikelola dalam memori proses Socket.IO. Gunakan satu proses server Node yang persisten untuk deployment multiplayer; proses restart menghapus Presence aktif. State game dan validasi jawaban saat ini tetap berada di klien.

## Environment dan rahasia

Konfigurasi contoh ada di `.env.example`. Runtime memerlukan:

- `MONGODB_URI` dan `MONGODB_DATABASE`
- `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`
- `GOOGLE_CALLBACK_URL` yang cocok dengan konfigurasi OAuth Google
- `APP_URL` dan `SESSION_SECRET` (minimal 32 karakter)

`SOURCE_SUPABASE_URL` dan `SOURCE_SUPABASE_SERVICE_ROLE_KEY` hanya untuk skrip migrasi. Jangan membaca, menampilkan, menyalin ke dokumentasi, atau memasukkan nilai rahasia dari `.env` ke source control.

## Perintah kerja

- `npm run dev`: server Express dan Vite untuk pengembangan.
- `npm run lint`: pemeriksaan TypeScript.
- `npm run build`: build frontend dan server.
- `npm run migrate:supabase`: salin data Supabase lama ke MongoDB; jalankan hanya jika environment migrasi telah dikonfigurasi dan tindakan migrasi memang diminta.

Jangan menjalankan migrasi terhadap database nyata sebagai bagian dari perubahan kode rutin. Untuk perubahan API atau data model, perbarui dokumentasi terkait dan pertahankan kompatibilitas dengan dokumen hasil migrasi.

## Pedoman perubahan

- Ikuti gaya TypeScript dan komponen React yang sudah ada; gunakan helper di `platform.ts` untuk request browser.
- Pertahankan nama dan bentuk event realtime yang sudah dipakai (`PLAYER_JOINED`, `PLAYER_ATTACK`, `PLAYER_KNOCKOUT`, `PLAYER_EMOTE`, event rematch, dan `PLAYER_LEFT_MATCH`) kecuali seluruh pemanggil dan penerimanya diperbarui bersama.
- Jangan menyebut Supabase sebagai layanan runtime. Supabase hanya disebut untuk migrasi atau skema legacy.
- Jika mengubah mode game, durasi, generator soal, skor, atau aturan pertandingan, selaraskan `GameDesaignDocument_v2.md`.
- Jalankan `npm run lint` dan `npm run build` setelah perubahan implementasi jika dependency tersedia; laporkan bila pemeriksaan tidak dapat dijalankan.
