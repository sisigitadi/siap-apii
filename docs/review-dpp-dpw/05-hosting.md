# Lampiran Draf 03 • Pilihan hosting dan uji kecepatan

## Perbandingan paket gratis untuk APII

**Rekomendasi untuk pilot** • Uji Cloudflare Workers dengan Static Assets lebih dahulu. Bandingkan dengan Vercel untuk susunan aplikasi saat ini. Pilih setelah uji dari ponsel dan pemeriksaan syarat penggunaan. Belum ada penyedia produksi yang ditetapkan.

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
| 08 • Kompatibilitas | Buka DPP, Jabodetabek, subdomain asing, detail berita, tautan lama, pratinjau berbagi, login dan unggah data contoh. | Wilayah dan identitas tepat. Perubahan tema, penutupan layanan dan penarikan publikasi berlaku sampai perangkat. |
| 10 • Kecepatan | Uji ponsel dengan data seluler di Jabodetabek dan satu lokasi luar wilayah. Bandingkan kunjungan pertama dan berikutnya. Ukur waktu membuka halaman dan waktu respons API secara terpisah. | Gunakan sasaran pilot di roadmap. Catat waktu respons 95% permintaan, tingkat galat dan kuota per kunjungan. Selidiki halaman lambat sebelum memilih. |
| 11 • Ketahanan | Simulasikan gangguan API, batas kuota dan koneksi putus setelah pengiriman. | Tidak ada kiriman ganda, data wilayah lain atau status sukses palsu. Akses privat tetap terlindungi. |

### Simulasi kapasitas, bukan perkiraan pengunjung

Apabila satu kunjungan memanggil Worker empat kali, 10.000 kunjungan menghabiskan 40.000 permintaan sehari. Hitung pula portal, perayap dan trafik DPW lain pada akun yang sama. Usulkan peringatan ketika konsumsi mencapai 70% dari [kuota akun](https://developers.cloudflare.com/workers/platform/limits/).

**Keputusan** • Pilih biaya terendah di antara kandidat yang lulus pengujian. CDN dapat mempercepat aset publik. Periksa [kuota Apps Script](https://developers.google.com/apps-script/guides/services/quotas) dan [pengalihan Content Service](https://developers.google.com/apps-script/guides/content) secara terpisah. Perpindahan hosting tidak memperbaiki anomali pencatatan donasi atau penomoran.
