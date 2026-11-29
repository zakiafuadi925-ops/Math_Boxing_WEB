# Roadmap UI/UX Mobile

Roadmap ini memecah panduan [MOBILE_UI_UX_GUIDE.md](./MOBILE_UI_UX_GUIDE.md) menjadi pekerjaan berurutan. Prioritas ditentukan dari dampak pada kemampuan pemain untuk melihat dan menggunakan kontrol inti.

## P0 — Hilangkan konten yang terpotong

**Status: selesai**

- Audit menunjukkan header akun/aksi dan tab navigasi menu melampaui area layar pada lebar 390 CSS px. `overflow-x-hidden` menyembunyikan bagian yang keluar dari viewport.
- Susun ulang header menjadi baris akun dan baris aksi pada layar sempit.
- Buat tab navigasi empat kolom dengan label ringkas di mobile dan nama aksesibel.
- Susun banner rank, tantangan harian, dan header ranking ke beberapa baris bila ruang horizontal terbatas.

**Kriteria selesai:** pada lebar 320 dan 390 CSS px tidak ada kontrol menu utama yang keluar dari viewport; seluruh tab tetap dapat dipilih. Bounding box elemen dan screenshot sudah diperiksa pada kedua lebar tersebut.

## P1 — Pastikan arena pertandingan muat

**Status: selesai**

- Buat layout landscape khusus: arena di kiri, soal dan numpad di kanan, HUD dan kontrol keluar tetap terlihat.
- Ringkas metadata sekunder pada landscape sangat pendek agar soal dan seluruh tombol numpad memperoleh ruang yang cukup.
- Pertahankan layout portrait yang sudah responsif.

**Kriteria selesai:** pemain dapat membaca soal, memasukkan jawaban, dan melihat timer pada viewport 320×640, 360×740, 390×844, serta landscape 844×390. Screenshot dan bounding box diperiksa; tidak ada elemen inti yang keluar dari viewport pada ukuran tersebut. Landscape 640×360 juga diperiksa untuk soal multiline.

## P2 — Tingkatkan akurasi kontrol sentuh

**Status: implementasi selesai; validasi perangkat tertunda**

- Perbesar tombol angka, CLR, minus, ENTER, emote, fullscreen, dan kontrol keluar menjadi minimal 44×44 CSS px bila ruang memungkinkan.
- Susun numpad menjadi enam kolom dan dua baris pada landscape maksimal 400 px agar kontrol tetap 44 px tanpa memotong soal.
- Verifikasi tap angka dan CLR pada emulasi; pastikan state disabled/locked tetap terbaca.
- Uji akurasi dan kenyamanan kontrol pada perangkat fisik masih tersisa.

**Kriteria selesai:** kontrol utama mudah ditekan pada layar kecil tanpa salah tekan yang umum, dan seluruh tombol tetap terlihat selama pertandingan. Bounding box minimal 44×44 sudah diperiksa di portrait 320×640 dan landscape 640×360 serta 844×390; uji akurasi perangkat fisik masih tersisa.

## P3 — Aksesibilitas viewport dan gerakan

**Status: implementasi berjalan**

- Hapus pembatas zoom, set bahasa dokumen ke Indonesia, dan tampilkan focus indicator yang jelas.
- Hormati `prefers-reduced-motion` untuk animasi CSS dan screen shake; status tetap terlihat tanpa animasi.
- Audit urutan keyboard, label ikon, kontras, dan pesan status masih berjalan.

**Kriteria selesai:** zoom teks tidak memotong aksi utama; gerakan dapat dikurangi; kontrol tetap dapat digunakan dengan keyboard. Meta viewport, reduced-motion CSS, dan fokus keyboard sudah diperiksa di emulasi; audit aksesibilitas penuh dan perangkat nyata masih tersisa.

## P4 — Validasi perangkat dan polish

**Status: direncanakan**

- Periksa halaman menu, matchmaking, game, login, hasil, dan dialog pada Safari iOS serta Chrome Android.
- Periksa portrait/landscape, viewport pendek, safe area, keyboard virtual, koneksi lambat, dan prefers-reduced-motion.
- Verifikasi fullscreen native/fallback dan safe area pada perangkat mobile nyata.
- Pantau performa Canvas/animasi pada perangkat kelas menengah.
- Catat screenshot dan isu visual yang tersisa untuk prioritas berikutnya.

**Kriteria selesai:** alur utama bisa diselesaikan pada perangkat mobile tanpa konten terpotong, kontrol tertutup, atau layout horizontal overflow.

## Catatan validasi awal

- Emulasi Chrome 390×844 menunjukkan `documentElement.scrollWidth` tetap 390, tetapi tombol header dan tab menyeberangi batas viewport lalu terklip. Karena itu pemeriksaan harus memeriksa bounding box elemen, bukan hanya scroll width.
- Setelah setiap tahap, perbarui status dan kriteria di dokumen ini serta selaraskan [MOBILE_UI_UX_GUIDE.md](./MOBILE_UI_UX_GUIDE.md).
