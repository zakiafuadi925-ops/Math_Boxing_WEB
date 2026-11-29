# Contributing

Terima kasih sudah membantu mengembangkan Math Boxing WEB. Panduan ini menjelaskan cara menyiapkan project, membuat perubahan, dan menyerahkannya untuk ditinjau.

## Persiapan lokal

1. Gunakan Node.js 18 atau lebih baru.
2. Install dependency sesuai lockfile:

   ```bash
   npm ci
   ```

3. Untuk menjalankan server lokal, siapkan MongoDB dan environment berdasarkan `.env.example`. `MONGODB_URI` dan `SESSION_SECRET` diwajibkan server. Google OAuth diperlukan untuk menguji alur login.
4. Mulai development server:

   ```bash
   npm run dev
   ```

   Buka `http://localhost:3002`.

Jangan commit `.env`, credential OAuth, MongoDB URI, service role key, atau data pemain. Jangan arahkan migrasi ke database production untuk pengembangan lokal.

## Alur perubahan

1. Mulai dari branch terbaru dan buat branch terpisah untuk perubahan.
2. Ubah bagian sekecil yang menyelesaikan kebutuhan. Cari semua pemanggil API, tipe, dan event realtime yang terpengaruh sebelum mengubah kontrak.
3. Perbarui dokumentasi yang terkait:
   - aturan/pengalaman game: `GameDesaignDocument_v2.md`;
   - setup atau operasi: `README.md`, `DEPLOYMENT.md`, atau `MIGRATION_RUNBOOK.md`;
   - perubahan yang terlihat pada versi: `CHANGELOG.md`.
4. Jalankan pemeriksaan yang sesuai (lihat bagian validasi).
5. Buka pull request dengan ringkasan tujuan, keputusan penting, cara validasi, dan batasan yang belum terselesaikan.

## Pedoman implementasi

### Frontend dan aturan game

- Gunakan komponen dan pola TypeScript/React yang sudah ada.
- Pertahankan dukungan layout mobile, input numpad, dan keyboard desktop.
- Letakkan logika soal/skor di modul `src/utils/` yang sesuai; selaraskan UI dan GDD saat aturan berubah.

### API dan data

- Perubahan data berada di `server.ts` dan helper browser di `src/lib/platform.ts`.
- Jangan mengakses MongoDB langsung dari browser.
- Pertahankan ID dan bentuk dokumen hasil migrasi. Pertimbangkan data yang sudah ada saat menambah index atau mengubah field.
- Endpoint yang menerima input klien perlu memvalidasi tipe, panjang, dan nilai yang diizinkan.
- Jangan mencatat token, cookie, credential, atau isi rahasia dalam log.

### Login dan multiplayer

- Google OAuth secret dan signing key hanya berada di environment server.
- Pertahankan validasi state OAuth, email terverifikasi, dan cookie HTTP-only.
- Saat mengubah Presence, kanal, nama event, atau payload Socket.IO, perbarui seluruh sisi pengirim/penerima secara bersamaan.
- Ingat bahwa Presence saat ini disimpan dalam memori satu proses dan gameplay belum divalidasi server secara otoritatif.

### Migrasi data

- `scripts/migrateSupabaseToMongo.ts` adalah skrip operasi data satu arah, bukan bagian dari proses development biasa.
- Jangan menjalankan atau mengubah targetnya ke database nyata tanpa persetujuan dan rencana backup yang sesuai.
- Perubahan format data perlu mencakup data yang sudah ada atau menyediakan langkah migrasi yang aman dan terdokumentasi.

## Validasi

Jalankan sebelum meminta review:

```bash
npm run lint
npm run build
```

Project belum menyediakan script test khusus. Jika perubahan memengaruhi fitur yang perlu konfigurasi eksternal, sebutkan bahwa pemeriksaan tersebut belum dapat dilakukan tanpa MongoDB/OAuth atau dua koneksi pemain.

## Pull request

Pull request sebaiknya:

- menjelaskan masalah dan hasil yang diharapkan;
- mencantumkan file atau area utama yang berubah;
- menyebut perintah validasi dan hasilnya;
- menyertakan screenshot/video singkat untuk perubahan UI bila membantu reviewer;
- mengungkapkan perubahan environment, kompatibilitas data, dan batasan deployment;
- tidak menyertakan credential, data produksi, artefak build, atau perubahan yang tidak terkait.

Gunakan judul yang ringkas dan deskriptif, misalnya `Fix room reconnect state` atau `Document MongoDB deployment`.
