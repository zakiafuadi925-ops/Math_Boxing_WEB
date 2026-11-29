---
name: math-boxing-web
description: Panduan mengubah, memperbaiki, dan meninjau project Math Boxing WEB, termasuk frontend React, API MongoDB, Google OAuth, dan multiplayer Socket.IO. Gunakan saat mengerjakan repository ini.
---

# Skill: Math Boxing WEB

Gunakan panduan ini ketika mengerjakan fitur atau perbaikan di repository Math Boxing WEB. Baca `AGENT.md` untuk aturan project dan `GameDesaignDocument_v2.md` untuk perilaku game yang diharapkan.

## Sebelum mengubah kode

1. Periksa implementasi dan pemanggilnya dengan `rg`; jangan hanya mengandalkan komentar atau dokumentasi lama.
2. Tentukan apakah perubahan memengaruhi klien, API, koleksi MongoDB, autentikasi, event realtime, atau aturan game.
3. Pertahankan tipe data dan bentuk payload yang sudah digunakan oleh komponen lain, atau perbarui semua produsen dan konsumen payload bersama.
4. Jangan membaca atau menyalin rahasia dari `.env`. Gunakan `.env.example` untuk nama konfigurasi.

## Arsitektur dan batas layanan

- `src/App.tsx` mengatur stage dan state pertandingan.
- `src/components/` berisi layar dan interaksi game.
- `src/utils/mathGenerator.ts`, `scoreCalculator.ts`, `ranks.ts`, dan `dailyChallenges.ts` menangani aturan game dan progres.
- `src/lib/platform.ts` adalah batas frontend untuk REST API, profil pemain, leaderboard, riwayat, dan kanal realtime.
- `server.ts` menangani Express API, Google OAuth, cookie sesi HTTP-only, MongoDB, dan Socket.IO.
- MongoDB menyimpan `profiles`, `leaderboard`, `match_history`, serta `rooms`.
- `scripts/migrateSupabaseToMongo.ts` hanya untuk pemindahan data legacy. Jangan menjalankannya tanpa konfigurasi sumber/tujuan dan permintaan eksplisit.

Semua akses MongoDB berlangsung di server. Jangan menaruh URI/kredensial database atau Google OAuth secret di variabel `VITE_*`, source frontend, atau payload browser.

## Mengubah API atau skema MongoDB

1. Tambahkan atau ubah endpoint di `server.ts`.
2. Tambahkan helper dan tipe yang diperlukan di `src/lib/platform.ts`; komponen sebaiknya memanggil helper, bukan membuat request ad hoc.
3. Pertahankan ID dokumen dan relasi dari migrasi lama. Perhatikan bahwa ID profil lama dapat dipertahankan saat akun Google ditautkan melalui email terverifikasi.
4. Buat index dengan mempertimbangkan data yang sudah dimigrasikan dan operasi yang dilakukan saat startup.
5. Perbarui `README.md`, `.env.example`, dan `AGENT.md` bila konfigurasi atau alur operasional berubah.

## Mengubah login

- OAuth berlangsung di server: `/auth/google` memulai redirect dan callback memverifikasi data dari Google.
- Sesi disimpan pada cookie HTTP-only yang ditandatangani `SESSION_SECRET`.
- Jangan memindahkan rahasia OAuth ke browser atau melemahkan validasi `state` dan email terverifikasi.
- Perubahan pada autentikasi harus mempertahankan pemuatan profil melalui `/api/auth/me` serta logout melalui `/api/auth/logout`.

## Mengubah multiplayer

- Matchmaking memakai Presence pada kanal antrean; kanal pertandingan memakai nama `game_<roomId>`.
- Socket.IO server memelihara Presence di memori. Deployment multiplayer harus menggunakan satu proses server persisten sampai penyimpanan Presence bersama ditambahkan.
- Event aktif mencakup `PLAYER_JOINED`, `PLAYER_ATTACK`, `PLAYER_KNOCKOUT`, `PLAYER_EMOTE`, permintaan dan mulai rematch, serta `PLAYER_LEFT_MATCH`.
- Jika payload atau nama event berubah, perbarui pengirim dan penerima pada `src/App.tsx`, `src/components/MatchmakingModal.tsx`, dan `src/lib/platform.ts` sesuai kebutuhan.
- Jawaban, skor per serangan, damage, dan timer masih dihitung oleh klien; jangan mendokumentasikan validasi server sebagai fitur yang sudah ada.

## Mengubah gameplay

- Pertahankan mode `practice`, `quick_match`, `private_room`; durasi yang didukung adalah 60, 300, dan 600 detik.
- Soal, nilai jawaban, dan kategorinya didefinisikan oleh generator serta tipe pada `src/types.ts`.
- Saat mengubah generator, kategori, kesulitan, skor, combo, damage, healing, atau akhir pertandingan, perbarui GDD dan UI terkait.
- Pertimbangkan layout mobile, keyboard desktop, numpad, aksesibilitas input, dan status game-over.

## Pemeriksaan perubahan

Untuk perubahan implementasi, jalankan:

```bash
npm run lint
npm run build
```

Jangan menganggap keberhasilan build sebagai validasi perilaku realtime. Bila menyentuh autentikasi, API, matchmaking, atau database, jelaskan hal yang masih membutuhkan konfigurasi/validasi pada lingkungan yang memiliki MongoDB dan kredensial OAuth.

## Dokumentasi

- Perbarui `GameDesaignDocument_v2.md` ketika perilaku pemain atau aturan game berubah.
- Perbarui `README.md` ketika cara setup, environment, deployment, atau migrasi berubah.
- Sebut Supabase hanya sebagai sumber data legacy atau kebutuhan migrasi satu kali; runtime memakai MongoDB, Google OAuth, dan Socket.IO.
