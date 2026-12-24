# Keputusan dan lingkup

## Mandiri di wilayah, terpantau di pusat

**Keputusan saat ini** • Arah produk telah disepakati untuk dicatat. Tinjau Revisi 05 sebelum mengizinkan coding. Pertahankan arsitektur pengembangan gratis, domain yang ada dan akun demo. Belum ada pemilihan penyedia baru, migrasi atau pembukaan produksi.

### Apa yang berubah bagi pengguna

| Pengguna | Hasil yang harus dirasakan |
|---|---|
| Masyarakat | Mengetahui siapa penyelenggara kegiatan, wilayah penerima pendaftaran, dan tujuan donasi sebelum mengirim data. Setiap berita dan agenda dapat dibagikan. |
| Pengurus DPW | Mengatur identitas visual, konten, jadwal, dan layanan wilayah melalui satu portal. Perubahan rutin tidak memerlukan bantuan pengembang. |
| Pengurus DPP | Meninjau pembentukan DPW, menetapkan batas kewenangan, menerbitkan maklumat nasional, serta melihat laporan sesuai jabatan. |
| Superadmin | Menjalankan keputusan DPP, mengaktifkan portal dan situs secara terpisah, serta memulihkan versi yang stabil jika terjadi masalah. |

### Skenario penentu keberhasilan

DPW Jabodetabek mengganti foto beranda dan menjadwalkan agenda. Saat terbit, tautan menampilkan poster dan nama penyelenggara setempat. Pendaftaran masuk ke daftar peserta Jabodetabek. Jika DPW juga menampilkan acara DPP, peserta acara itu tetap tercatat pada DPP. Pengurus wilayah lain tidak menerima data peserta.

### Batas pekerjaan

Uji percontohan melibatkan DPP dan DPW Jabodetabek. Wilayah tambahan hanya berupa data simulasi untuk menguji pemisahan. Layanan lama, nomor anggota, arsip dan transaksi dipertahankan. Pembentukan DPD/DPC, migrasi database penuh, penerbitan domain produksi dan penggantian desain dokumen resmi berada di luar uji percontohan.

> **Revisi 05** • Dokumen induk untuk tinjauan. Belum ada izin mulai coding. Pekerjaan teknis pertama yang diusulkan ialah Tahap 00 untuk empat anomali yang masih terbuka.

## Empat belas keputusan yang disetujui

Nomor keputusan mengacu pada paket pilihan terakhir. Pilihan ini menjadi acuan ketika ada perbedaan dengan konsep yang lebih lama.

| Pilihan | Keputusan | Implikasi |
|---|---|---|
| 1A | Satu portal nasional | Akun menentukan ruang kerja dan akses. |
| 2A | Subdomain setiap DPW | Berita, agenda dan galeri memakai jalur permanen di domain wilayah. |
| 3B | Persetujuan dalam sistem | DPP menyetujui, Superadmin mengaktifkan. |
| 4C | Logo dan warna mandiri | Tata letak dan pola interaksi mengikuti standar APII. |
| 5C | Publikasi terkendali | Konten rutin dikelola lokal. Konten sensitif melalui peninjauan. |
| 6C | Intervensi terbatas | Perlu mandat, alasan, batas waktu dan catatan audit. |
| 7C | Pendanaan mandiri | DPW mengelola sumber dana, rekening dan kas sendiri. DPP memantau laporan konsolidasi. |
| 8B | Jabodetabek tetap regional | Cakupan dapat melintasi provinsi dengan keputusan DPP. |
| 9C | Sakelar bertingkat | DPP menetapkan izin, DPW memilih layanan dalam batas itu. |
| 10A | Pertahankan teknologi awal | Apps Script dan Sheets tetap digunakan sambil menyiapkan jalur migrasi. |
| 11B | CMS modular | Modul dapat diatur, dijadwalkan, ditinjau, dan dipulihkan. |
| 12A | Pengerjaan bertahap | Setiap tahap menghasilkan bukti pemeriksaan. |
| 13B | Persetujuan awal tema | DPP menyetujui identitas perdana. Revisi rutin dalam pedoman boleh diterbitkan lokal. |
| 14B | Tema di dua antarmuka | Berlaku pada situs dan ruang kerja portal. KTA dan cetakan resmi tetap standar nasional. |

> **Batas keputusan** • Peran penandatangan, daftar materi sensitif, rincian batas administratif, dan sasaran waktu pada halaman selanjutnya merupakan usulan operasional untuk ditinjau.

## Apa yang berubah dan cara meninjau

**Urutan acuan** • Keputusan terbaru di sini menggantikan usulan lama bila bertentangan. Riwayat pada prd.md tetap menjadi acuan fitur lama yang dipertahankan. Revisi dokumen tidak mengubah versi aplikasi.

| Sumber | Keputusan yang dibawa ke Revisi 05 |
|---|---|
| Perombakan publik | Kesan amanah dan dekat dengan masyarakat. Identitas yayasan, empat pilar setara, navigasi responsif dan foto asli menyusul. |
| Audit kontrol dua arah | Satu keputusan layanan untuk menu, rute, berkas, kiriman, pengelolaan dan tampilan hasil. Uji ulang perubahan lokal. |
| Draf 01 • Opsi B | Empat belas keputusan dan 21 kebutuhan awal. Satu sistem nasional dengan wilayah mandiri dan pengawasan DPP. |
| Draf 02 • 7C | DPW mengesahkan rekening dan kas sendiri. Aturan lama yang mewajibkan persetujuan rutin pusat untuk kas daerah tidak berlaku. |
| Draf 03 | Tugas Saya di ponsel, tiga prioritas dan satu bagian tambahan per pengurus harian. Admin memiliki area teknis. |
| Lampiran hosting | Cloudflare sebagai kandidat uji. Vercel, Netlify dan hosting yang sudah dimiliki sebagai pembanding. Penyedia produksi belum dipilih. |
| Revisi 04 | Tambahan K22–K33, empat temuan audit, 18 skenario risiko dan Tahap 00. Bukti pemeriksaan menjadi syarat perpindahan tahap. |
| Revisi 05 | D01–D12 melengkapi 14 keputusan awal. Tambahkan K34–K57 dan S19–S30. Arah PostgreSQL dipisahkan dari izin mengganti layanan. |

### Jalur baca

- **Pengurus** meninjau bab 01–03, contoh pada diagram 07 dan latihan penggunaan di bab 09.
- **Pengawas dan tim teknis** mencocokkan bab 04–07 dengan syarat penerimaan di bab 08. Kontrol UX01–UX10 dan SEC01–SEC10 di bab 08 wajib diperiksa pada seluruh tahap yang relevan.
- **Pemilik proyek** mencatat koreksi, persetujuan dokumen dan izin kerja secara terpisah di halaman terakhir.

## Dua belas keputusan lanjutan

Keputusan 1A–14B tetap berlaku. D01–D12 memperjelas cara menjalankannya. Untuk 10A, teknologi awal tetap dipakai selama pengembangan gratis. Persiapan migrasi mencakup desain dan pengujian terisolasi setelah izin kerja.

| ID | Bidang | Kesepakatan |
| --- | --- | --- |
| D01 | Pengembangan gratis | Pertahankan arsitektur dan akun demo yang ada. Gunakan data sintetis. Biaya layanan tambahan pra-DP wajib Rp0. |
| D02 | Arah database | Siapkan PostgreSQL sebagai tujuan migrasi. Penyedia dipilih setelah evaluasi dan keputusan terpisah. |
| D03 | Backend modular | Satu aplikasi dengan modul yang jelas dan API berversi. Tampilan tidak bergantung langsung pada penyedia. |
| D04 | Transisi bertahap | Kurangi ketergantungan GAS dan Sheets per modul. Buktikan ekspor, pemulihan dan jalan kembali. |
| D05 | Keorganisasian | Kelola siklus anggota, periode jabatan, mutasi, pemekaran dan penggabungan wilayah. |
| D06 | Pembukuan | Jurnal berpasangan, tutup buku, penanganan dana dan inventaris dengan persetujuan lokal. |
| D07 | Layanan publik | Pusat verifikasi, legalitas, pelaporan, tiket dan informasi publik yang aman. |
| D08 | Kemudahan kerja | Mode sederhana berdasarkan jabatan dengan draf, bantuan, pencarian dan ringkasan. |
| D09 | Pusat kendali | Pantau lingkungan, versi, kuota, biaya dan gangguan melalui area Superadmin. |
| D10 | Perlindungan | Kendali aset yayasan, akses darurat, privasi, pemulihan dan operasi sementara. |
| D11 | Batas biaya | DP membuka evaluasi. Penyedia, biaya dan batas belanja tetap menunggu persetujuan pemilik proyek. |
| D12 | Tata kelola proyek | Bekukan lingkup setelah review. Dokumentasikan perubahan, penerimaan, hak, serah terima, garansi dan pemeliharaan. |

> Matriks bab 08 menghubungkan keputusan ke uji penerimaan. Rincian nama pelaksana, batas wilayah, kebijakan dana, anggaran, SLA dan ketentuan kontrak masih memerlukan penetapan pihak berwenang.

## Batas persetujuan dan pendanaan

**Instruksi pemilik proyek** • Belum ada izin coding. Persetujuan rekomendasi memberi dasar untuk menyusun dokumen ini. Setiap keputusan di bawah dicatat secara terpisah dengan penanggung jawab, tanggal, lingkup, bukti dan batas kewenangan.

| Keadaan | Yang dapat dilakukan | Yang tetap ditahan |
|---|---|---|
| Sekarang | Baca, tinjau, koreksi dan tetapkan prioritas rancangan. | Coding, penyedia baru, perubahan sandi, DNS dan deployment. |
| PRD disetujui | Bekukan lingkup tahap pertama dan daftar penerima hasil. | Pelaksanaan teknis sampai izin coding lokal diberikan. |
| Izin coding lokal | Mulai dari Tahap 00. Gunakan alat gratis, akun demo yang ada dan data simulasi. | Tagihan baru, migrasi nyata, data pribadi asli dan produksi. |
| DP diterima dan kelanjutan disetujui | Evaluasi hasil pilot, biaya, kontrak, pilihan arsitektur dan kapasitas. Tetap boleh menggunakan layanan gratis. | Langganan atau pembelian tanpa persetujuan biaya tersendiri. |
| Anggaran disetujui | Aktifkan hanya layanan, periode dan plafon yang ditandatangani. Lingkungan uji tetap terpisah. | Produksi, DNS publik dan migrasi nyata di luar izin. |
| Produksi disetujui | Berlakukan rencana transisi yang lulus uji. Nonaktifkan akses demo pada produksi. | Ekspansi tanpa hasil pilot dan persetujuan wilayah. |

**Pra-DP** berarti belum ada uang muka proyek yang dikonfirmasi. Biaya tambahan untuk layanan baru ditetapkan Rp0. Domain dan fasilitas yang sudah dimiliki tetap dicatat beserta masa perpanjangannya. Hindari komitmen yang otomatis berubah menjadi tagihan.

> Jika kuota gratis habis, tahan pekerjaan terkait dan tawarkan simulasi lokal. Tahap yang memerlukan bukti dari layanan terhubung tetap berstatus Terhambat sampai bukti tersedia.
