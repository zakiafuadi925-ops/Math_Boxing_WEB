# Changelog

Catatan perubahan penting untuk Math Boxing WEB. Semua perubahan di bawah masih berada pada bagian `Unreleased`; belum ada nomor rilis yang ditetapkan.

## [Unreleased]

### Added

- Backend MongoDB untuk profil pemain, leaderboard, riwayat pertandingan, dan metadata room.
- Google OAuth di server dengan sesi pada cookie HTTP-only.
- Realtime matchmaking, Presence, dan event pertandingan melalui Socket.IO.
- Skrip satu arah untuk memindahkan koleksi Supabase lama dan email akun Auth ke MongoDB.
- Panduan agent, skill project, arsitektur, dan runbook migrasi.
- Roadmap peningkatan UI/UX mobile.
- Layout pertandingan khusus landscape pendek agar arena, soal, numpad, timer, dan tombol keluar terlihat bersamaan.
- Target sentuh tombol numpad portrait diperbesar menjadi minimal 44 CSS px.

### Changed

- Frontend memakai API aplikasi dan adaptor Socket.IO sebagai batas layanan.
- Konfigurasi runtime berpindah ke MongoDB dan Google OAuth. Environment Supabase hanya diperlukan saat menjalankan migrasi satu kali.
- Login akun menjadi Google OAuth; password dan sesi Supabase tidak dipindahkan.
- Header, navigasi tab, dan banner utama menu menyesuaikan ruang horizontal pada layar mobile.
- Kartu soal dan numpad menyesuaikan ruang landscape; metadata sekunder diringkas pada viewport yang sangat pendek.
- Metadata soal sekunder diringkas pada portrait pendek agar numpad 44 px dan footer tetap muat.

### Removed

- Supabase SDK dan akses runtime aplikasi ke Supabase Auth, Database, dan Realtime.
- Login email/password dari antarmuka.

### Catatan migrasi

- Skrip dan dokumentasi migrasi sudah tersedia, tetapi data production belum disalin. Jalankan `npm run migrate:supabase` dengan kredensial sumber dan target yang benar, lalu verifikasi hasil sebelum menonaktifkan Supabase.
- State pertandingan tetap dikelola klien. Server mencatat hasil yang dikirim klien dan belum memvalidasi skor secara otoritatif.
