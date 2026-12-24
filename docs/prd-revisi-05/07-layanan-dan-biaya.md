# Layanan dan biaya

## Perbandingan paket gratis untuk APII

**Kandidat setelah izin uji** • Uji Cloudflare Workers dengan Static Assets lebih dahulu. Bandingkan dengan Vercel untuk susunan aplikasi saat ini. Pilih setelah uji dari ponsel dan pemeriksaan syarat penggunaan. Belum ada penyedia produksi yang ditetapkan.

| Pilihan | Kecocokan untuk SIAP APII | Batas yang memengaruhi keputusan |
|---|---|---|
| Cloudflare Workers Free dan Static Assets | Kandidat utama untuk halaman DPW, alamat permanen dan pratinjau berbagi. Aset umum dapat dilayani langsung. | Satu akun mendapat 100.000 permintaan Worker per hari dengan waktu CPU 10 milidetik tiap pemanggilan. Aset statis langsung gratis tanpa batas permintaan. [Harga](https://developers.cloudflare.com/workers/platform/pricing/) dan [batas aset](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). |
| Vercel Hobby | Paling dekat dengan berkas vercel.json proyek. Perlu menambah aturan domain portal dan halaman detail. | Termasuk 100 GB Fast Data Transfer dan satu juta pemanggilan fungsi per bulan. Paket ditujukan untuk penggunaan pribadi atau nonkomersial. Konfirmasikan kelayakan APII sebelum penggunaan resmi. [Paket](https://vercel.com/docs/plans/hobby) dan [ketentuan pasal 4](https://vercel.com/legal/terms). |
| Cloudflare Pages Free | Alternatif situs statis untuk alamat tetap yang ditambahkan satu per satu. | Pages tidak mendukung domain khusus wildcard. Kurang sesuai untuk aktivasi otomatis banyak DPW. [Dokumentasi DNS](https://developers.cloudflare.com/dns/manage-dns-records/reference/wildcard-dns-records/). |
| Netlify Free | Alternatif untuk membandingkan halaman statis dan fungsi ringan di lingkungan uji. | Batas 300 kredit per bulan. Bila habis, seluruh proyek satu akun dapat dijeda. [Harga dan penghentian layanan](https://www.netlify.com/pricing/). |

**Cloudflare dan Vercel bersama** • Bila memilih Vercel, Cloudflare dapat mengelola DNS tanpa proksi tambahan. Arahkan trafik web langsung ke Vercel. Vercel menjelaskan bahwa proksi tambahan memperpanjang jalur jaringan. Periksa [panduan proksi](https://vercel.com/docs/security/reverse-proxy) dan [validasi sertifikat wildcard](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

> Kuota penyedia dapat berubah. Biaya registrasi atau perpanjangan domain, email, cadangan tambahan dan kelebihan kuota perlu dihitung terpisah. Angka paket bukan janji biaya nol untuk seluruh organisasi.

## Rancangan pilot Cloudflare

### Satu alamat resmi per wilayah

| Alamat atau layanan | Rancangan dan batas |
|---|---|
| apologetislamindonesia.org | Halaman nasional. Pertahankan rute publik lama dan arahkan www ke domain utama. |
| jabodetabek.apologetislamindonesia.org | Cocokkan nama situs ke DPW_JABO. Sajikan konten, identitas dan tujuan pembayaran yang sah. Subdomain asing menghasilkan 404. |
| portal.apologetislamindonesia.org | Tetapkan rute khusus yang lebih spesifik dari rute DPW. Hanya aset umum yang boleh dibagikan melalui cache. |
| Apps Script dan Sheets | Pertahankan alur bisnis. Uji pembacaan, kiriman, pengalihan respons dan kondisi saat kuota habis. |
| Foto dan poster | Optimalkan ukuran sesuai layar. Bila diperlukan, uji R2 Standard khusus media publik. Dokumen anggota, konsultasi dan bukti transfer tetap privat. |

**Poin teknis penting** • Untuk banyak subdomain, uji [DNS wildcard](https://developers.cloudflare.com/dns/manage-dns-records/reference/wildcard-dns-records/) dengan proksi Cloudflare dan [Workers Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/). [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) mencocokkan nama secara persis. Gunakan subdomain satu tingkat dan periksa [cakupan HTTPS](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/limitations/) pada konfigurasi aktual. Lindungi catatan email dan domain lain saat merencanakan perubahan DNS.

### Pisahkan halaman umum dan data sensitif

- Jalankan pemeriksaan wilayah sebelum menyajikan halaman yang bergantung pada alamat situs. Hanya berkas umum seperti gaya, skrip dan ikon bersama yang boleh melewati proses tersebut. Terapkan ulang pengaturan rute dan header dari vercel.json pada penyedia lain.
- Simpan hanya konten terbit menurut wilayah dan versi. Bersihkan salinan setelah penarikan. Periksa juga cache aplikasi di ponsel. Jangan simpan sesi, hasil verifikasi, respons keuangan, rekening, QRIS atau draf di cache bersama.
- [R2 Standard](https://developers.cloudflare.com/r2/pricing/) memiliki kuota bulanan gratis 10 GB-bulan, satu juta operasi kelas A dan sepuluh juta kelas B. Periksa biaya kelebihan kuota sebelum aktivasi. Mulai tanpa R2 jika aset pilot masih dapat dikelola secara statis.

## Cara memilih berdasarkan hasil uji

**Status** • Belum ada pengukuran kecepatan antarpenyedia. Tim membandingkan versi aplikasi, ukuran gambar dan data simulasi yang sama pada alamat uji. Pertahankan cPanel sebagai pembanding jika paket yang sudah dimiliki mendukungnya tanpa biaya tambahan.

| Tahap | Pemeriksaan yang diusulkan | Kriteria penerimaan |
|---|---|---|
| 02 • Inventaris | Catat domain, email, hak pengelola yayasan, rute portal, aset, biaya dan kuota akun. Periksa syarat penggunaan setiap paket. | Pengelola resmi memegang akses. Tidak ada biaya otomatis yang belum disetujui. |
| 08 • Kompatibilitas | Buka DPP, Jabodetabek, subdomain asing, detail berita, tautan lama, pratinjau berbagi, login demo, simulasi kedua cara masuk dan unggah data contoh. | Wilayah dan identitas tepat. Perubahan tema, penutupan layanan dan penarikan publikasi berlaku sampai perangkat. |
| 10 • Kecepatan | Uji ponsel dengan data seluler di Jabodetabek dan satu lokasi luar wilayah. Bandingkan kunjungan pertama dan berikutnya. Ukur waktu membuka halaman dan waktu respons API secara terpisah. | Gunakan sasaran pilot di roadmap. Catat waktu respons 95% permintaan, tingkat galat dan kuota per kunjungan. Selidiki halaman lambat sebelum memilih. |
| 11 • Ketahanan | Simulasikan gangguan API, batas kuota dan koneksi putus setelah pengiriman. | Tidak ada kiriman ganda, data wilayah lain atau status sukses palsu. Akses privat tetap terlindungi. |

### Contoh perhitungan kapasitas

Apabila satu kunjungan memanggil Worker empat kali, 10.000 kunjungan menghabiskan 40.000 permintaan sehari. Hitung pula portal, perayap dan trafik DPW lain pada akun yang sama. Usulkan peringatan ketika konsumsi mencapai 70% dari [kuota akun](https://developers.cloudflare.com/workers/platform/limits/).

**Keputusan** • Pilih biaya terendah di antara kandidat yang lulus pengujian. CDN dapat mempercepat aset publik. Periksa [kuota Apps Script](https://developers.google.com/apps-script/guides/services/quotas) dan [pengalihan Content Service](https://developers.google.com/apps-script/guides/content) secara terpisah. Perpindahan hosting tidak memperbaiki anomali pencatatan donasi atau penomoran.

## Pilihan backend dan basis data

**Dasar keputusan** • Pertahankan lingkungan gratis saat ini. Kandidat berikut menjadi bahan evaluasi sesudah DP dan persetujuan kelanjutan. Angka merupakan catatan riset yang perlu diperiksa kembali pada saat pemilihan. Semua pilihan harus lulus uji isolasi, konsistensi, portabilitas, biaya dan pemulihan.

| Kandidat | Kapasitas acuan gratis | Pemakaian yang perlu diuji |
|---|---|---|
| A • [Supabase](https://supabase.com/pricing) | PostgreSQL 500 MB, berkas 1 GB, transfer keluar 5 GB, 50.000 pengguna aktif bulanan. Dua proyek aktif, jeda setelah sepekan tidak aktif. | Kandidat pertama untuk pilot terintegrasi dengan autentikasi, penyimpanan dan fungsi. Uji wilayah Singapura. Rencanakan ekspor dan pemulihan mandiri pada paket gratis. |
| B • [Neon](https://neon.com/docs/introduction/plans) | PostgreSQL 1 GB, 100 CU-jam per bulan dan transfer keluar 5 GB per proyek. Komputasi tidur setelah lima menit tidak aktif. | Alternatif PostgreSQL terpisah. Ukur waktu bangun, konsumsi, identitas serta lokasi Singapura. Pemulihan gratis dibatasi hingga enam jam atau 1 GB perubahan. |
| C • [Cloudflare D1](https://developers.cloudflare.com/d1/platform/limits/) | 500 MB per basis data, 5 GB total, pemulihan tujuh hari. [Kuota harian](https://developers.cloudflare.com/d1/platform/pricing/) lima juta baris dibaca dan 100.000 ditulis. | Pertimbangkan untuk data publik turunan yang dapat dibentuk ulang. Operasi per basis data berurutan perlu uji antrean. Hindari dua sumber jurnal. |
| D • [Firestore](https://firebase.google.com/docs/firestore/quotas) | 1 GiB, 50.000 pembacaan dan 20.000 penulisan dokumen per hari. | [Jakarta](https://firebase.google.com/docs/firestore/locations) tersedia. Model dokumen memerlukan pembuktian tambahan untuk jurnal dan laporan relasional. |

> Jika tata kelola menuntut lokasi Jakarta, periksa [Cloud SQL PostgreSQL](https://cloud.google.com/sql/docs/postgres/locations) sebagai pembanding berbayar. Periksa lokasi cadangan, pemrosesan, log dan akses dukungan sebelum keputusan.

## Kompatibilitas dan biaya setelah DP

### Uji teknis yang menentukan pilihan

1. **Login** • Uji dua metode dengan satu identitas. [Sandi Supabase](https://supabase.com/docs/guides/auth/passwords) menggunakan email atau telepon. Bila memakai username SIAP, siapkan pemetaan aman di server. [Penautan otomatis](https://supabase.com/docs/guides/auth/auth-identity-linking) berdasarkan email tidak boleh memberi mandat. Tolak pilihan yang tidak dapat memenuhi pengesahan eksplisit. Periksa [ketersediaan Neon Auth](https://neon.com/docs/auth/roadmap), MFA, pencabutan sesi dan pemulihan sebelum menetapkannya.
2. **API** • Bandingkan Node dengan Worker TypeScript untuk perutean dan proses ringan. Uji kompatibilitas pustaka, pengalihan GAS, waktu CPU, koneksi PostgreSQL dan batas transaksi. Evaluasi Hyperdrive tanpa cache hasil privat. Batasi KV pada informasi publik toleran keterlambatan. Nilai Turnstile untuk formulir disertai verifikasi server dan alternatif akses.
3. **Data** • Letakkan transaksi berantai dekat basis data. Fungsi PostgreSQL atau Edge Functions dapat diuji bila kontrak tetap portabel. Uji berkas terpisah dari cadangan database dan rekonsiliasi kembali hak akses. Buktikan target bab 05 melalui pemulihan nyata di salinan uji.

### Simulasi biaya layanan per bulan

Contoh indikatif menggabungkan [Supabase Pro](https://supabase.com/pricing) mulai USD 25, [Workers Paid](https://developers.cloudflare.com/workers/platform/pricing/) mulai USD 5 dan opsi [pemulihan ke titik waktu](https://supabase.com/docs/guides/platform/backups) tujuh hari sekitar USD 100. Jumlah komponen sekitar USD 130 sebelum tambahan komputasi, lingkungan kedua, pajak, kurs, penyimpanan, transfer, email dan dukungan. Hitung Neon dengan beban yang sama menurut pemakaian aktual.

> Angka tersebut hanya ilustrasi riset. Cadangan harian saja tidak membuktikan RPO jurnal 15 menit. Plafon tambahan pra-DP tetap Rp0. Keputusan biaya mencatat pemilik, periode, batas, penghentian dan alternatif bila batas tercapai.

## Simulasi skala nasional

**Bahan uji kapasitas** • Angka berikut adalah contoh untuk menyusun beban uji. Jumlah wilayah administratif dan keanggotaan aktual dipastikan dari register organisasi. Jabodetabek tetap memiliki identitas regional tersendiri selama keputusan DPP berlaku.

| Parameter simulasi | Pilot | Pertumbuhan | Nasional |
|---|---|---|---|
| DPW di samping DPP | 1 | 10 | 38 |
| Pengurus | 50 | 300 | 1.500 |
| Anggota | 1.000 | 10.000 | 100.000 |
| Kunjungan publik per hari | 500 | 5.000 | 25.000 |
| Transaksi per hari | 20 | 200 | 1.000 |

### Tiga batas yang perlu dibuktikan

- **Penyimpanan** • Dengan asumsi 2 KB per anggota dan per transaksi, 100.000 anggota memerlukan 200 MB dan 365.000 transaksi sekitar 730 MB. Tambahan ilustratif 500 MB untuk indeks, audit dan data pendukung menghasilkan 1,43 GB desimal sebelum lampiran dan cadangan. Ukur ukuran sebenarnya termasuk baris jurnal.
- **Permintaan** • Empat pemanggilan dinamis per kunjungan pada 25.000 kunjungan menghabiskan 100.000 permintaan per hari. Portal, perayap dan lonjakan kampanye belum terhitung. Uji aset langsung, penggabungan pembacaan publik dan invalidasi cache.
- **GAS** • [Kuota acuan](https://developers.google.com/apps-script/guides/services/quotas) mencakup enam menit per eksekusi, 30 eksekusi bersamaan per pengguna dan 1.000 per skrip. Ukur biaya pemindaian Sheet pada dbFind, antrean kunci tingkat skrip, akses serentak dan waktu tunggu. Kuota maksimum tidak menyatakan kapasitas yang pasti tercapai.

> **Keputusan evaluasi** • Bandingkan p95, galat, antrean, pertumbuhan per bulan, biaya per wilayah dan hasil pemulihan pada beban yang sama. Bila syarat wajib gagal, tahan ekspansi. Tidak ada jaminan paket gratis mencukupi beban nasional.
