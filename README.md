# Nimora

Nimora adalah ruang kerja file berbasis browser tanpa database. Alat untuk menggabungkan, memisahkan, dan mengompres PDF serta mengompres gambar dan mengubah gambar ke PDF diproses di perangkat pengguna. Konversi Word, Excel, dan PowerPoint masih dalam pengembangan.

Nama hasil mengikuti nama file sumber, lalu ditambah nama proses, misalnya `laporan_kompres-pdf.pdf`. Untuk beberapa file, nama hasil mengikuti file pertama sesuai urutan yang ditampilkan.

## Menjalankan dan deploy

Gunakan Node.js 20.19+ atau 22.12+ dan npm. Jalankan `npm ci`, lalu `npm run dev`. Jalankan `npm run build` untuk memeriksa hasil produksi. Impor repository GitHub ke Vercel; Vercel mendeteksi Vite, menjalankan build, dan menyajikan folder `dist`. File `.gitignore` mengecualikan `node_modules` dan `dist`.

## Batas aplikasi dan perilaku

Pemrosesan lokal tidak melewati Vercel Functions. Karena itu batas request body Functions 4,5 MB tidak diterapkan pada file pengguna. Untuk membantu menjaga stabilitas perangkat, aplikasi membatasi 40 MiB per file, 80 MiB total, 20 file per proses, gambar maksimal 20 megapiksel per file dan 80 megapiksel total untuk gambar ke PDF, 500 halaman PDF per file dan per hasil, serta kompresi PDF maksimal 30 halaman. Ini batas desain awal, bukan jaminan semua perangkat mampu memproses ukuran tersebut. Gambar didekode oleh browser sebelum dimensinya diperiksa, sehingga perangkat dengan memori terbatas masih dapat gagal pada ukuran lebih kecil.

Kompresi PDF merender setiap halaman sebagai gambar JPEG; teks, tautan, formulir, tanda tangan dan aksesibilitas tidak dipertahankan. Kompresi gambar menghasilkan JPEG dengan latar putih untuk area transparan. Image to PDF juga mengubah gambar menjadi JPEG. File terkunci tidak didukung. Merge/split dapat menghilangkan atau mengubah fitur PDF interaktif dan tanda tangan digital; periksa hasilnya. Ukuran hasil kompresi tidak selalu lebih kecil.

Situs dan dependencies dimuat melalui jaringan. File pengguna diproses di browser; tidak ada endpoint upload atau database. Hasil tetap di memori browser hingga ditutup atau diganti.

## Hosting dan lisensi

Vercel Hobby hanya untuk penggunaan pribadi nonkomersial; lihat [fair use Vercel](https://vercel.com/docs/limits/fair-use-guidelines). Batas Functions dapat berubah: lihat [dokumentasi Vercel](https://vercel.com/docs/functions/limitations). Penggunaan dan bandwidth hosting tetap mengikuti paket yang dipilih.

PDF-lib menggunakan lisensi MIT dan PDF.js menggunakan Apache-2.0. Salinan lisensi tersedia di `licenses/`; lisensi dependensi transitif dapat dilihat pada paket yang terinstal. LibreOffice/Office WASM belum digabungkan karena lisensi dan integrasi komponennya masih perlu dipastikan dan diuji. Nama Nimora belum diperiksa ketersediaan merek atau domain.
