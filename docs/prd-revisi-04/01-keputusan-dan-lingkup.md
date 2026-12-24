# Keputusan dan lingkup

## Mandiri di wilayah, terpantau di pusat

**Keputusan yang diminta dalam review ini** adalah kelayakan rancangan untuk mulai dikembangkan secara lokal. Arah produk sudah disetujui. Penerapan ke server, perubahan domain, dan pembukaan layanan menunggu keputusan terpisah.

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

> **Revisi 04** • Dokumen induk untuk tinjauan. Belum ada izin mulai coding. Pekerjaan teknis pertama yang diusulkan ialah Tahap 00 untuk empat anomali yang masih terbuka.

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

| Sumber | Keputusan yang dibawa ke Revisi 04 |
|---|---|
| Perombakan publik | Kesan amanah dan dekat dengan masyarakat. Identitas yayasan, empat pilar setara, navigasi responsif dan foto asli menyusul. |
| Audit kontrol dua arah | Satu keputusan layanan untuk menu, rute, berkas, kiriman, pengelolaan dan tampilan hasil. Uji ulang perubahan lokal. |
| Draf 01 • Opsi B | Empat belas keputusan dan 21 kebutuhan awal. Satu sistem nasional dengan wilayah mandiri dan pengawasan DPP. |
| Draf 02 • 7C | DPW mengesahkan rekening dan kas sendiri. Aturan lama yang mewajibkan persetujuan rutin pusat untuk kas daerah tidak berlaku. |
| Draf 03 | Tugas Saya di ponsel, tiga prioritas dan satu bagian tambahan per pengurus harian. Admin memiliki area teknis. |
| Lampiran hosting | Cloudflare sebagai kandidat uji. Vercel, Netlify dan hosting yang sudah dimiliki sebagai pembanding. Penyedia produksi belum dipilih. |
| Revisi 04 | Tambahan K22–K33, empat temuan audit, 18 skenario risiko dan Tahap 00. Bukti pemeriksaan menjadi syarat perpindahan tahap. |

### Jalur baca

- **Pengurus** meninjau bab 01–03, contoh pada diagram 07 dan latihan penggunaan di bab 09.
- **Pengawas dan tim teknis** mencocokkan bab 04–07 dengan syarat penerimaan di bab 08. Kontrol UX01–UX10 dan SEC01–SEC10 di bab 08 wajib diperiksa pada seluruh tahap yang relevan.
- **Pemilik proyek** mencatat koreksi, persetujuan dokumen dan izin kerja secara terpisah di halaman terakhir.
