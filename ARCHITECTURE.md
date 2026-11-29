# Architecture — Math Boxing WEB

## Ringkasan sistem

Project menggunakan satu server Node.js untuk menyajikan aplikasi web, menyediakan REST API, mengelola sesi Google OAuth, terhubung ke MongoDB, dan menerima koneksi Socket.IO. Browser menjalankan sebagian besar aturan pertandingan; Socket.IO menyampaikan Presence dan event antarpemain.

```mermaid
flowchart LR
  Browser[Browser: React + Vite]
  Platform[src/lib/platform.ts]
  Express[Express API + Google OAuth]
  Socket[Socket.IO]
  Mongo[(MongoDB)]
  Google[Google OAuth / OpenID]

  Browser --> Platform
  Platform -->|HTTP same-origin + cookie| Express
  Platform <-->|WebSocket| Socket
  Express --> Mongo
  Express <-->|OAuth code + userinfo| Google
  Socket -. Presence dan event dalam memori .-> Browser
```

Dalam mode development, Express memasang middleware Vite pada server yang sama. Dalam production, server menyajikan aset dari `dist/`. Karena Socket.IO dan Presence berada pada server proses ini, aplikasi multiplayer memerlukan host Node yang mendukung WebSocket dan proses persisten.

## Komponen aplikasi

### Frontend

- `src/App.tsx` mengelola stage (`main_menu`, `matchmaking`, `in_game`, `game_over`), timer, skor, kesehatan, soal, dan state pemain.
- `src/components/` membentuk antarmuka menu, login, matchmaking, arena, input, riwayat, dan hasil.
- `src/utils/` memuat generator soal, perhitungan skor, rank, tantangan harian, audio, dan skin.
- `src/lib/platform.ts` menjadi batas layanan dari browser. Modul ini menyediakan helper API, profil/leaderboard/riwayat, serta adaptor kecil bergaya channel untuk Socket.IO.
- `localStorage` menyimpan preferensi dan sebagian progres lokal seperti durasi, skin terpilih, tantangan harian, dan cache riwayat/skor.

Frontend tidak mengakses MongoDB secara langsung. Request HTTP memakai cookie sesi browser dan dikirim ke origin aplikasi yang sama.

### Backend

`server.ts` menjalankan Express, Socket.IO, driver MongoDB, serta OAuth Google. Saat startup server menghubungkan MongoDB, memilih database dari `MONGODB_DATABASE`, membuat index, lalu memulai listener HTTP.

| Bagian | Tanggung jawab |
| --- | --- |
| `/auth/google` dan callback | Memulai OAuth, memeriksa `state`, menukar authorization code, membaca profil Google terverifikasi, dan membuat cookie sesi |
| `/api/auth/me`, `/api/auth/logout` | Membaca profil sesi aktif dan menghapus sesi |
| `/api/profiles` | Memperbarui profil untuk pengguna yang terautentikasi |
| `/api/leaderboard` | Membaca peringkat dari koleksi leaderboard |
| `/api/matches` | Memperbarui agregat leaderboard/profil dan menulis riwayat pertandingan |
| `/api/match-history` | Membaca riwayat berdasarkan nama pemain dan, bila cocok, ID sesi |
| `/api/rooms` | Membaca dan memperbarui metadata room |
| `/api/config`, `/api/db-diagnostics` | Menampilkan status layanan dan jumlah dokumen koleksi |

## Autentikasi dan sesi

1. Browser membuka `/auth/google`.
2. Server membuat nilai `state` acak dan menyimpannya pada cookie sementara, lalu mengarahkan pengguna ke Google.
3. Google mengirim authorization code kembali ke `/auth/google/callback`.
4. Server membandingkan `state`, menukar code menggunakan secret server-side, lalu mengambil profil lewat Google userinfo.
5. Server menerima akun dengan email terverifikasi, membuat atau memperbarui profil MongoDB, lalu menandatangani sesi dengan `SESSION_SECRET`.
6. Sesi ditempatkan di cookie HTTP-only, SameSite Lax. `/api/auth/me` membaca cookie dan mengambil profil dari MongoDB.

Untuk menautkan akun Supabase yang dipindahkan, migrasi menambahkan email pengguna Auth lama pada dokumen profil. Login Google pertama akan mempertahankan `_id` profil lama bila email cocok. Password dan sesi Supabase tidak dimigrasikan.

## Data MongoDB

### `profiles`

Satu dokumen per pemain. `_id` adalah Google subject untuk akun baru atau ID profil lama hasil migrasi. Field utama: `email`, `username`, `avatar_url`, `total_score`, `wins`, `matches_played`, `highest_combo`, `selected_skin`, `unlocked_skins`, `created_at`, dan `updated_at`.

### `leaderboard`

Agregat yang dibaca untuk peringkat. `_id` memakai ID pengguna untuk akun terautentikasi atau kunci nama untuk pemain tanpa akun. Field utama: `player_name`, `avatar_url`, `total_score`, `wins`, `matches_played`, `highest_combo`, `user_id`, dan `updated_at`.

### `match_history`

Satu dokumen per hasil pertandingan. Field utama: `user_id`, `room_id`, `player_name`, `opponent_name`, `player_score`, `opponent_score`, `result`, `category`, `mode`, statistik jawaban/combo, dan `created_at`.

### `rooms`

Metadata room dengan `room_code`, `status`, `host_id`, `guest_id`, `winner_id`, `created_at`, dan `updated_at`. Room tidak menyimpan state lengkap pertandingan aktif.

Index saat ini dibuat dari `server.ts`: skor leaderboard, riwayat per pengguna/nama dan waktu, kode room unik, serta status room dan waktu.

## Alur pertandingan dan realtime

### Matchmaking

- Quick match bergabung ke kanal `quick_match_queue_<duration>`.
- Private room bergabung ke kanal yang dibentuk dari kode room dan mengirim metadata room melalui REST API.
- Klien mengirim Presence berisi nama, durasi, kategori, tingkat pendidikan, dan skin. Dua pemain pada kanal yang sama menyepakati payload pertandingan melalui broadcast.
- Setelah pertandingan ditemukan, klien membuat kanal `game_<roomId>`.

### Pertandingan

Jawaban, skor giliran, combo, damage, kesehatan, dan timer dihitung pada klien. Saat pemain menyerang, klien menyiarkan `PLAYER_ATTACK` bersama skor dan soal berikutnya. Event lain menangani pemain bergabung, K.O., emote, rematch, dan pemain keluar. Nama event/payload didefinisikan bersama pada `src/App.tsx`, `src/components/MatchmakingModal.tsx`, dan adaptor channel di `src/lib/platform.ts`.

Presence disimpan dalam Map di memori server dan dibersihkan saat socket meninggalkan kanal atau terputus. Karena tidak menggunakan adapter eksternal, multi-instance/load balancing dan pemulihan Presence setelah restart belum didukung.

## Batas kepercayaan dan ketahanan

- Cookie sesi dilindungi server, tetapi endpoint Socket.IO saat ini tidak memvalidasi sesi sebelum menerima channel join atau broadcast.
- Skor dan state pertandingan dikirim dari browser. `/api/matches` mencatat ringkasan yang dikirim klien; server belum memverifikasi jawaban atau menghitung hasil duel secara otoritatif.
- Timer berjalan pada masing-masing klien. Kehilangan koneksi atau perbedaan state dapat menyebabkan tampilan pemain tidak sinkron.
- Tantangan harian, pilihan skin, dan sebagian kemajuan tetap berada di browser dan tidak otomatis tersinkron lintas perangkat.
- MongoDB dan Google OAuth harus tersedia agar server dapat start/login. Atur `MONGODB_URI`, `MONGODB_DATABASE`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `APP_URL`, dan `SESSION_SECRET` di environment server.

## Migrasi Supabase lama

`scripts/migrateSupabaseToMongo.ts` adalah utilitas satu arah yang membaca `profiles`, `leaderboard`, `match_history`, `rooms`, dan daftar pengguna Supabase Auth, lalu melakukan upsert berdasarkan ID ke MongoDB. Ia memerlukan `SOURCE_SUPABASE_URL` dan `SOURCE_SUPABASE_SERVICE_ROLE_KEY` selain konfigurasi MongoDB. Jangan menaruh service role key di frontend atau deployment runtime. Lihat README untuk urutan migrasi dan pemeriksaan jumlah dokumen.

## Build dan pengembangan

- `npm run dev` menjalankan Express dengan middleware Vite.
- `npm run lint` menjalankan pemeriksaan TypeScript.
- `npm run build` membuat frontend production dan bundle server.
- `npm start` menjalankan bundle server production.

Detail operasional dan environment ada di `README.md`; aturan kerja project ada di `AGENT.md` dan `SKILL.md`.
