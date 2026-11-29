# Panduan UI/UX Mobile — Math Boxing WEB

Dokumen ini menjadi acuan saat merancang atau mengubah antarmuka mobile. Gameplay utama menggabungkan timer, arena canvas, kartu soal, numpad, dan kontrol keluar dalam viewport yang sempit; setiap perubahan harus menjaga soal dan input tetap mudah digunakan tanpa menutupi status pertandingan. Untuk urutan pekerjaan dan status prioritas, lihat [MOBILE_UI_UX_ROADMAP.md](./MOBILE_UI_UX_ROADMAP.md).

## Prinsip utama

1. **Soal dan jawaban selalu jadi prioritas.** Pemain harus dapat membaca pertanyaan dan mengirim jawaban tanpa mencari kontrol utama.
2. **Rancang untuk sentuhan lebih dulu.** Semua aksi penting harus bisa dilakukan dengan tap; hover hanya pelengkap untuk perangkat yang mendukungnya.
3. **Jaga konteks pertandingan.** Skor, timer, kesehatan, combo, dan siapa yang sedang bermain harus mudah ditemukan.
4. **Gunakan ruang dengan sadar.** Kurangi dekorasi sebelum mengecilkan teks, angka, atau target sentuh.
5. **Hormati perangkat dan pengguna.** Perhitungkan safe area, keyboard, preferensi gerakan, kontras, serta pembesaran teks.

## Ukuran dan perilaku layar

- Terapkan pendekatan mobile-first dengan breakpoint Tailwind yang sudah dipakai (`sm`, `md`, `lg`). Jangan menganggap ukuran perangkat hanya berdasarkan nama model.
- Jadikan lebar sekitar **320 CSS px** sebagai batas uji untuk layout sempit. Pastikan nama panjang, soal, dialog, dan tombol tidak menyebabkan scroll horizontal.
- Area pertandingan menggunakan `100dvh`; portrait memakai susunan vertikal, sementara landscape pendek menempatkan arena di kiri dan soal/numpad di kanan. Pertahankan viewport dinamis agar browser mobile dapat menyesuaikan tinggi ketika chrome browser berubah.
- Uji portrait sebagai orientasi utama dan landscape sebagai kondisi tambahan. Pada layar pendek, pertahankan timer, soal aktif, display jawaban, semua tombol angka, ENTER, dan kontrol keluar tetap terlihat.
- Jangan membuat elemen fixed menutupi keyboard, tombol browser, atau kontrol utama. Modal panjang harus dapat discroll di dalam modal.
- Gunakan utility safe area (`safe-pt`, `safe-pb`, `safe-px`) untuk layar dengan notch atau home indicator. Pertahankan ruang tap di tepi layar.

### Urutan prioritas pada layar pertandingan

1. Timer, skor, dan identitas pemain.
2. Arena dan kesehatan kedua petinju.
3. Pertanyaan aktif serta petunjuk tingkat/kategori yang relevan.
4. Display jawaban dan numpad.
5. Tombol keluar, emote, fullscreen, dan informasi tambahan.

Jika tinggi viewport tidak cukup, kompres jarak dan elemen dekoratif terlebih dahulu. Jangan menyembunyikan timer, soal aktif, atau tombol submit.

## Tipografi dan isi

- Soal harus memiliki kontras kuat dan ukuran yang bisa dibaca tanpa zoom. Jangan mengecilkan teks inti hanya untuk memasukkan badge tambahan.
- Angka skor dan timer perlu lebih menonjol daripada labelnya.
- Label kategori, kesulitan, dan tingkat pendidikan boleh lebih ringkas, tetapi jangan menjadi satu-satunya cara memahami soal.
- Izinkan teks panjang membungkus baris. Batasi atau potong nama pemain secara visual bila perlu, tetapi sediakan nama lengkap di profil/riwayat.
- Pastikan perubahan teks seperti `KELUAR MATCH`, status lock, pesan matchmaking, dan error tetap muat dalam bahasa Indonesia.
- Jangan menyampaikan status hanya dengan warna. Sertakan label, ikon dengan nama yang jelas, atau teks status.

## Sentuhan, numpad, dan keyboard

- Targetkan area sentuh sekitar **44 × 44 CSS px** bila ruang memungkinkan. Numpad pertandingan sekarang sengaja padat dan sebagian tombolnya lebih kecil; ketika memperbaikinya, utamakan ukuran tombol yang bisa ditekan akurat dan gunakan ruang arena/dekorasi sebagai penyesuaian.
- Beri jarak yang cukup antar tombol untuk mengurangi salah tekan. Pastikan CLR, minus, angka nol, dan ENTER mudah dibedakan.
- Tampilkan state normal, ditekan, disabled, dan terkunci. State lock satu detik harus jelas, tetapi tidak menghalangi pemain membaca timer atau pesan penting.
- Gunakan `touch-action: manipulation` pada kontrol yang memang menerima tap. Hindari gesture khusus yang mengambil alih scroll browser di halaman menu.
- Pertahankan dukungan keyboard desktop: angka, minus, Backspace/Delete, dan Enter. Jangan menangkap shortcut saat pemain sedang mengetik pada field teks.
- Sediakan focus indicator yang terlihat untuk navigasi keyboard dan pastikan urutan tab mengikuti urutan visual.

## Navigasi, dialog, dan form

- Gunakan tombol dengan label aksi yang jelas; jangan mengandalkan ikon saja untuk tindakan yang berisiko seperti keluar pertandingan atau logout.
- Modal harus muat pada viewport pendek: gunakan batas tinggi berbasis viewport, scroll internal, jarak aman dari tepi, dan tombol tutup yang mudah dijangkau.
- Saat membuka dialog, fokus harus masuk ke dialog; Escape dan tombol tutup harus bekerja jika aksi tersebut tidak membahayakan state pertandingan.
- Field login/profil harus memiliki label, tipe input yang sesuai, pesan error dekat field, serta tidak tertutup keyboard virtual.
- Jika pemain sedang mengisi jawaban, hindari membuka keyboard sistem numerik yang menutupi game bila custom numpad sudah aktif.
- Pesan toast/status harus tetap terbaca dan tidak menutupi display jawaban atau tombol submit.

## Animasi, canvas, dan performa

- Animasi harus memberi umpan balik untuk pukulan, salah jawab, combo, pemulihan, dan K.O.; jangan menghalangi interaksi selanjutnya.
- Pertahankan animasi arena Canvas ringan pada perangkat mobile. Hindari menambah render loop, alokasi objek per frame, blur besar, atau efek mahal tanpa mengukur dampaknya.
- Hindari gerakan berulang yang tidak membawa informasi. Hormati `prefers-reduced-motion` untuk efek yang tidak penting; jangan menghilangkan informasi status ketika animasi dikurangi.
- Pastikan screen shake dan efek kilatan tetap nyaman. Informasi menang/kalah tidak boleh hanya muncul melalui flash atau gerakan.
- Jaga ukuran tap target DOM terpisah dari ukuran visual petinju pada canvas.

## Safe area, viewport, dan zoom

- `index.html` memakai `viewport-fit=cover`; gunakan safe-area inset untuk elemen yang menempel pada tepi.
- Meta viewport saat ini menetapkan `maximum-scale=1.0` dan `user-scalable=no`. Perlakukan ini sebagai batasan implementasi yang perlu ditinjau, bukan pola yang harus ditiru. Jangan menambah pembatasan zoom; bila mengubahnya, uji ulang fullscreen, input, dan layout pada Safari iOS serta browser Android.
- Uji fullscreen native dan fallback simulasi. Pastikan keluar fullscreen tetap mungkin dan konten tidak terpotong oleh notch/home indicator.
- Gunakan `100dvh` untuk layar game; hindari mengandalkan `100vh` saja pada browser mobile modern.

## Aksesibilitas dasar

- Pastikan teks dan kontrol memiliki kontras memadai terhadap latar gelap.
- Semantik tombol harus memakai elemen `<button>`; sediakan nama aksesibel untuk kontrol ikon.
- Jangan gunakan warna sebagai satu-satunya penanda benar/salah, kesehatan rendah, atau status pertandingan.
- Pertahankan fokus keyboard yang jelas, label form, dan struktur heading yang logis.
- Uji pada pembesaran teks dan pembaca layar untuk menu, modal, login, hasil, dan riwayat. Bila pembesaran mengubah layout, konten tetap harus dapat dicapai.

## Checklist desain dan review

Sebelum menggabungkan perubahan UI mobile, periksa:

- [ ] Tidak ada scroll horizontal pada lebar 320 CSS px.
- [ ] Tampilan game tetap terbaca pada viewport pendek dan safe area aktif.
- [ ] Timer, skor/kesehatan, soal, display jawaban, dan ENTER tidak saling menutupi.
- [ ] Kontrol utama dapat ditekan dengan satu tangan dan tidak terlalu rapat.
- [ ] Modal dan form tetap dapat digunakan saat keyboard virtual terbuka.
- [ ] Nama panjang, soal multiline, serta error/loading state tidak merusak layout.
- [ ] Interaksi tetap jelas tanpa hover dan tersedia focus indicator untuk keyboard.
- [ ] Animasi tidak menghalangi input dan tidak menimbulkan gerak berlebihan.
- [ ] Portrait, landscape, fullscreen, Safari iOS, dan browser Android sudah dipertimbangkan.
- [ ] Perubahan gameplay/fitur selaras dengan `GameDesaignDocument_v2.md`.

## Komponen rujukan

- Layout pertandingan: `src/App.tsx`
- Arena petinju/canvas dan bar kesehatan: `src/components/BoxerCanvas.tsx`
- Kartu soal: `src/components/QuestionCard.tsx`
- Numpad dan status lock: `src/components/Numpad.tsx`
- Dialog hasil dan matchmaking: `src/components/GameOverModal.tsx`, `src/components/MatchmakingModal.tsx`
- Safe area dan perilaku sentuh: `src/index.css`
- Viewport meta: `index.html`
