# Game Design Document: Math Boxing WEB

> Dokumen ini menjelaskan perilaku project pada kode saat ini. Bagian “Batasan dan pengembangan” mencatat hal yang belum dijamin oleh implementasi, agar spesifikasi tidak terbaca sebagai fitur yang sudah selesai.

## 1. Ringkasan

- **Nama:** Math Boxing WEB
- **Genre:** Game edukasi matematika arcade dengan duel real-time
- **Platform:** Aplikasi web React/Vite; UI mendukung browser desktop dan mobile.
- **Klien:** React 18, TypeScript, HTML/CSS, Canvas untuk visual petinju.
- **Server aplikasi:** Express + Vite (`server.ts`); REST API untuk data profil, skor, riwayat, dan room.
- **Backend:** MongoDB, Google OAuth, dan Socket.IO.
- **Audiens:** Pemain dari PAUD sampai tingkat kuliah; tingkat pendidikan dipilih pada menu.
- **Tujuan:** Melatih hitung dan logika dengan soal berjenjang dalam pertandingan tinju berdurasi terbatas.

## 2. Pilar permainan

1. **Belajar sambil bertanding.** Pemain menjawab soal dengan numpad. Jawaban benar menghasilkan poin, combo, dan serangan; jawaban salah memutus combo dan mengunci input sebentar.
2. **Materi menyesuaikan tingkat belajar.** Generator menyediakan PAUD, TK, SD, SMP, SMA, dan kuliah, beberapa kategori, serta kesulitan yang berkembang selama pertandingan.
3. **Pilihan cara bermain.** Pemain dapat berlatih melawan AI atau bertanding online melalui quick match dan private room.
4. **Kemajuan pemain.** Hasil pertandingan, tantangan harian, leaderboard, dan skin memberi sasaran di luar satu pertandingan.

## 3. Mode dan alur permainan

### Mode

- **Practice (`practice`):** Pertandingan melawan AI. Tingkat AI dapat dipilih: easy, normal, atau hard.
- **Quick match (`quick_match`):** Mencari lawan online melalui Socket.IO Presence. Pemain dicocokkan dalam kanal antrean berdasarkan durasi.
- **Private room (`private_room`):** Membuat atau bergabung menggunakan kode room. Status room juga dapat disinkronkan melalui API Express ke tabel `rooms`.

### Alur utama

1. Di menu, pemain memilih mode, kategori, tingkat pendidikan, durasi, kesulitan AI bila bermain melawan bot, serta skin.
2. Untuk pertandingan online, aplikasi mencari lawan atau mengoordinasikan room privat. Jika matchmaking gagal, UI menyediakan jalur bermain melawan bot.
3. Pertandingan dimulai dengan petinju, bar kesehatan, skor, timer, soal, dan numpad.
4. Jawaban benar memberi poin sesuai nilai soal dan pengali combo. Petinju menyerang, kesehatan lawan berkurang, dan soal berikutnya ditampilkan.
5. Setiap dua jawaban benar berturut-turut memicu satu soal sulit bonus; menyelesaikan soal sulit mengulang siklus. Jawaban salah mengatur combo dan progres siklus ke nol serta mengunci numpad sekitar satu detik.
6. Pertandingan berakhir saat waktu habis atau kesehatan salah satu petinju mencapai nol (K.O.). Layar hasil menampilkan hasil dan statistik, menyimpan riwayat, memperbarui kemajuan, dan menawarkan rematch pada duel online.

## 4. Aturan pertandingan

- **Durasi yang tersedia:** 60 detik, 300 detik (5 menit), dan 600 detik (10 menit). Pilihan pemain disimpan di `localStorage`; default 300 detik.
- **Akhir pertandingan:** Timer habis atau K.O. K.O. dipengaruhi kerusakan serangan; kerusakan dasar bergantung pada durasi dan combo memberi bonus kerusakan.
- **Kesehatan:** Ditampilkan sebagai bar visual 0–100. Setiap tiga jawaban benar beruntun, pemain memulihkan 15 kesehatan, maksimal 100.
- **Jawaban benar:** Menambah skor berdasarkan nilai dasar soal dikalikan multiplier combo; memicu animasi pukulan dan soal baru.
- **Jawaban salah:** Tidak memberi poin, memutus combo dan urutan soal sulit, serta mengunci input sementara.
- **Skor pertandingan dan skor progres:** Skor selama duel dipisahkan dari total poin progres pemain. `scoreCalculator.ts` menentukan hasil, akurasi, bonus, dan total poin progres.
- **Numpad:** Tombol 0–9, minus, CLR, dan ENTER. Keyboard desktop mendukung angka, minus, Backspace/Delete, dan Enter. Input menampung hingga enam karakter.
- **Statistik:** Jumlah jawaban, benar/salah, akurasi, combo tertinggi, dan catatan progres jawaban selama duel.

## 5. Konten soal

Kategori yang tersedia pada tipe data: **aritmatika, menghitung objek, aljabar, akar, fisika, geometri**, serta pilihan **semua**. Soal hitung objek menampilkan emoji sebagai visual. Generator memberi nilai jawaban numerik bulat yang bisa dimasukkan lewat numpad.

Tingkat pendidikan: **PAUD, TK, SD, SMP, SMA, kuliah**. Materi disesuaikan dengan tingkat yang dipilih. Contoh cakupan generator mencakup pengenalan angka, urutan dan operasi dasar, operasi aritmatika, aljabar, akar, fisika, geometri, serta materi tingkat lanjut. Kategori dan cakupan yang benar-benar muncul bergantung pada cabang generator per tingkat; daftar ini bukan jaminan bahwa setiap subtopik muncul pada setiap tingkat.

Kesulitan soal dasar berkembang mengikuti progres pertandingan. Setelah dua jawaban benar beruntun muncul soal sulit bonus bernilai poin lebih tinggi. Implementasi dapat membatasi kategori tertentu di tingkat tertentu; generator memilih kategori yang didukung untuk tingkat tersebut.

## 6. Visual dan interaksi

- Dua petinju divisualisasikan pada arena menggunakan komponen `BoxerCanvas`; aksi meliputi pukulan, terkena serangan, jatuh/K.O., dan emote.
- Numpad, kartu soal, indikator combo/bonus, timer, kesehatan, dan skor merupakan antarmuka inti pertandingan.
- Audio menyediakan umpan balik klik, bel, pukulan, combo, jawaban salah, pemulihan, K.O., dan emote.
- UI menyediakan fullscreen native bila didukung browser dan fallback fullscreen simulasi, termasuk penanganan khusus Safari iOS.
- Petinju memiliki pilihan warna/skin. Skin dibuka berdasarkan total poin seumur hidup yang tersimpan lokal.

## 7. Meta-game dan progres

- **Menu pemain:** Arena, statistik/riwayat, leaderboard, serta koleksi skin.
- **Riwayat:** Menyimpan hingga 30 pertandingan terakhir di perangkat dan mengirim ringkasan pertandingan ke backend MongoDB.
- **Leaderboard/profil:** Menampilkan skor total, kemenangan, pertandingan, combo tertinggi, dan data profil. Backend menggabungkan data leaderboard dan profil untuk endpoint leaderboard.
- **Tantangan harian:** Tiga tantangan dipilih bergilir berdasarkan tanggal. Progress dan klaim hadiah disimpan di `localStorage`; tantangan mencakup menang, jawaban benar, combo, atau bermain melawan AI hard. Bonus tersedia setelah semua tantangan hari itu diklaim.
- **Skin:** Skin starter serta skin yang dibuka pada ambang total poin tertentu; pilihan skin disimpan lokal.
- **Emote/rematch:** Emote dan permintaan rematch disiarkan ke lawan melalui kanal pertandingan.

## 8. Login dan penyimpanan data

- Login menggunakan Google OAuth melalui endpoint server Express. Server memverifikasi profil Google, membuat sesi pada cookie HTTP-only, dan menggunakan email terverifikasi untuk menautkan profil lama hasil migrasi.
- MongoDB menyimpan empat koleksi: `profiles`, `leaderboard`, `match_history`, dan `rooms`. Index dibuat otomatis saat server dimulai.
- API Express menangani profil, rekor pertandingan, leaderboard, riwayat, room, autentikasi, dan diagnostik database.
- Migrasi satu kali dari Supabase tersedia melalui `scripts/migrateSupabaseToMongo.ts`; kredensial sumber hanya diperlukan oleh skrip tersebut.
- Preferensi durasi, skin yang dipilih, tantangan harian, dan beberapa data UI tetap disimpan di `localStorage`.

## 9. Multiplayer dan sinkronisasi saat ini

- Matchmaking memakai Presence yang dikelola server Socket.IO di memori proses. Quick match memakai kanal antrean berdasarkan durasi; private room memakai kanal dengan kode room.
- Saat duel berlangsung, kanal `game_<roomId>` mengirim event `PLAYER_JOINED`, `PLAYER_ATTACK`, `PLAYER_KNOCKOUT`, `PLAYER_EMOTE`, permintaan/rematch, dan `PLAYER_LEFT_MATCH` melalui Socket.IO.
- MongoDB menyimpan metadata room dan hasil pertandingan, bukan state aktif lengkap. Presence akan hilang saat proses server dimulai ulang.
- Jawaban, skor per giliran, damage, dan timer tetap dihitung di klien. Server belum menjadi otoritas untuk memvalidasi gameplay.

## 10. Batasan dan pengembangan

Bagian ini membedakan perilaku sekarang dari jaminan produk:

- Sinkronisasi permainan bergantung pada koneksi Socket.IO ke satu proses server. Tidak ada server otoritatif yang mengelola timer, memverifikasi jawaban, atau memutuskan skor selama duel.
- Timer berjalan pada klien masing-masing. Walau soal baru dan serangan disebarkan, tidak ada state machine pertandingan server-side yang menjamin semua state selalu konsisten.
- Batasan room dan matchmaking ditangani melalui Presence Socket.IO dan metadata room; MongoDB tidak memiliki dokumen state pertandingan aktif.
- Durasi yang dipilih tersimpan lokal dan payload matchmaking membawa konfigurasi; project belum menyediakan kebijakan server untuk menyelesaikan konflik pilihan durasi/kategori antar pemain.
- Kemajuan tantangan dan unlock skin berbasis `localStorage`; sinkronisasi lintas perangkat tidak dijamin.
- Server memerlukan MongoDB, kredensial Google OAuth, dan `SESSION_SECRET` agar layanan cloud dapat digunakan.

## 11. Rujukan implementasi

- Alur game dan state pertandingan: `src/App.tsx`
- Tipe mode, soal, dan catatan pertandingan: `src/types.ts`
- Generator materi: `src/utils/mathGenerator.ts`
- Skor hasil pertandingan: `src/utils/scoreCalculator.ts`
- Klien API, auth, dan Socket.IO: `src/lib/platform.ts`
- Tingkat pendidikan dan skin: `src/utils/educationLevels.ts`, `src/utils/skins.ts`
- Tantangan harian: `src/utils/dailyChallenges.ts`
- Matchmaking: `src/components/MatchmakingModal.tsx`
- Model koleksi, API, auth, dan Socket.IO: `server.ts`
- Skrip migrasi data lama: `scripts/migrateSupabaseToMongo.ts`
- Endpoint server: `server.ts`
