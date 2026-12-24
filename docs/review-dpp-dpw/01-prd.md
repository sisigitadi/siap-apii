# PRD pengembangan SIAP APII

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

> **Status dokumen** • Draf 03 mempertahankan pendanaan mandiri DPW dan memperjelas tugas sesuai jabatan. Kesederhanaan penggunaan menjadi kriteria penerimaan lintas modul.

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

## Jaringan Wilayah dan aktivasi

**Lokasi usulan** • Portal Pengurus → Jaringan Wilayah → Daftar wilayah → Detail DPW. Menu ini melanjutkan fungsi Sistem → Wilayah DPW. Pengurus daerah hanya melihat status dan pengajuan sendiri.

### Dari pengajuan sampai peluncuran

1. Pemohon mengisi nama, jenis wilayah, kode tetap, usulan subdomain, zona waktu, cakupan kota/kabupaten, kontak, penanggung jawab dan dasar penugasan.
2. Sistem menandai kode, alamat dan yurisdiksi yang bentrok. DPP dapat mengembalikan permohonan dengan catatan. Revisi menghasilkan versi baru.
3. Pejabat DPP menyetujui versi pengajuan. Superadmin membuat ruang kerja dari templat kosong, menunjuk pengurus awal, lalu mengaktifkan portal.
4. DPW menyiapkan profil, identitas, kontak dan layanan. Pratinjau terbatas bagi pengurus. DPW dapat membuka donasi setelah verifikasi rekening lokal.
5. DPP memeriksa tampilan awal, kewenangan dan hasil uji domain. Superadmin membuka situs setelah persetujuan publikasi awal tercatat.

| Kondisi | Situs publik | Portal wilayah |
|---|---|---|
| Draf atau menunggu keputusan | Belum tersedia | Belum tersedia |
| Persiapan | Pratinjau privat | Aktif |
| Operasional | Aktif | Aktif |
| Pemeliharaan situs | Pemberitahuan tanpa formulir | Tetap aktif |
| Portal ditutup sementara | Informasi terbit boleh tetap tampil. Formulir lokal ditutup jika tidak ada petugas. | Sesi lokal dicabut |
| Pembekuan organisasi | Layanan publik dihentikan | Akses lokal dicabut. Pemeriksaan DPP tetap tercatat. |
| Arsip | Tautan mengikuti kebijakan arsip | Riwayat hanya baca bagi pihak berwenang |

**Pemulihan** memerlukan alasan, pemeriksaan mandat dan persetujuan baru. Superadmin memulihkan portal dahulu. Layanan publik hanya dibuka kembali setelah diperiksa. Akun dan sesi lama tidak otomatis hidup kembali.

## Siapa yang boleh melakukan apa

**Prinsip pengawasan** • Hak melihat ringkasan, membuka rincian, mengubah data, menyetujui dan mengaktifkan diberikan terpisah. Kewenangan nasional tetap mengikuti jabatan dan mandat yang berlaku.

| Tindakan | Pengurus DPW | Pengurus DPP | Superadmin |
|---|---|---|---|
| Registrasi dan aktivasi | Mengajukan dan melengkapi | Memutuskan | Menjalankan keputusan |
| Tema dan profil | Menyiapkan serta mengelola | Menyetujui identitas awal | Memulihkan atas mandat |
| Berita rutin | Editor menerbitkan | Memantau | Dukungan teknis |
| Materi sensitif | Menyerahkan draf | Pejabat terkait meninjau | Tanpa hak terbit otomatis |
| Pengurus dan masa tugas | Mengusulkan, mengelola staf sesuai delegasi | Menetapkan mandat pimpinan | Mengatur akses sesuai mandat |
| Kas dan rekening | Mengelola sumber dana, mengesahkan rekening dan transaksi lokal | Memantau laporan sesuai mandat | Tanpa hak transaksi otomatis |
| Konsultasi dan advokasi | Petugas yang ditugaskan | Statistik, rincian hanya melalui penugasan | Tanpa akses isi otomatis |
| Pengawasan dan pembekuan | Melihat alasan, menindaklanjuti | Memberi mandat dan mengevaluasi | Melaksanakan dan mencatat |

### Intervensi DPP

DPP memilih wilayah, tindakan, dasar keputusan, durasi, dan petugas. Sistem mencatat nilai sebelum dan setelah perubahan dengan penyamaran data pribadi. Setelah mandat habis, akses tambahan berakhir. Pengawas dapat meninjau jejak tanpa mengubahnya. Pengaju dan penyetuju keputusan kritis harus berbeda.

### Serah terima

Pengurus lama menyerahkan pekerjaan terbuka kepada pengganti yang sah. Saat masa jabatan berakhir, akses lama dan sesi aktif dicabut. Arsip, pembuat transaksi dan persetujuan historis tetap terikat pada identitas asli. Jika pengganti belum ada, tugas dikembalikan ke antrean DPP.

## Etalase digital dan 34 modul

**Website Publik → Editor Beranda** menyediakan urutan modul, varian tata letak, pilihan sumber, visibilitas, jadwal dan pratinjau ponsel serta desktop. Pengguna dapat menyeret modul atau memakai tombol naik/turun. Hanya modul yang aman untuk diulang yang dapat diduplikasi.

| Kelompok | Modul yang tersedia | Batas editorial |
|---|---|---|
| Identitas • 5 | 01 Kepala halaman, 02 navigasi, 03 foto utama, 04 sorotan kegiatan, 05 kaki halaman | Identitas induk dan akses privasi selalu tersedia. |
| Organisasi • 7 | 06 Profil, 07 visi dan misi, 08 empat pilar, 09 pengurus, 10 sambutan ketua, 11 statistik, 12 peta | Angka dan status wilayah berasal dari data terverifikasi. |
| Jejaring • 3 | 13 Mitra, 14 kontak, 15 media sosial | Nomor dan tautan resmi milik wilayah. |
| Publikasi • 5 | 16 Berita, 17 maklumat, 18 agenda, 19 artikel ilmiah, 20 kajian | Tampilkan penerbit dan penyelenggara asli. |
| Pustaka • 6 | 21 Galeri foto, 22 galeri video, 23 program, 24 unduhan, 25 FAQ, 26 halaman khusus | Hanya berkas yang disetujui untuk publik. |
| Layanan • 8 | 27 KTA, 28 donasi, 29 transparansi, 30 konsultasi, 31 advokasi, 32 verifikasi, 33 RSVP, 34 privasi | Editor mengatur penempatan dan teks bantu. Aturan transaksi tetap di modul operasional. |

### Beranda awal

Profil dan misi APII mendahului layanan. Empat pilar mendapat bobot setara, yaitu Kristologi Ilmiah, Advokasi LBH, Pembinaan Muallaf, serta Maktabah dan Riset. Foto utama memakai ruang 3:2 sampai dokumentasi asli diberikan. Logo di kiri, judul yayasan dan navigasi terpusat. Tanpa ornamen Field Notes, pita promosi atau bar kontak atas pada situs publik.

> Pengaturan sumber per modul mencakup **Ikuti DPP**, **Mandiri**, **Gabungan**, dan **Dikunci DPP**. Dalam mode Mandiri, daftar kosong menampilkan keadaan kosong yang jelas atau disembunyikan.

## Dari foto sampai tautan yang dibagikan

### Mengganti foto dan tema

Di **Website Publik → Pustaka Media**, editor mengunggah foto, memilih titik fokus, mengatur potongan gambar, teks alternatif, keterangan, kredit dan izin publikasi. Sistem menyiapkan ukuran untuk ponsel dan desktop, menampilkan daftar pemakaian, serta mencegah penghapusan berkas yang masih dirujuk. Penggantian pada satu modul tidak mengubah modul lain tanpa konfirmasi.

Di **Identitas & Tema**, DPW memilih logo terang dan gelap, favicon, ikon, warna utama, sekunder dan aksen, warna tombol dan navigasi, tipografi dari daftar nasional serta gambar pratinjau berbagi. Sistem memeriksa kontras dan memperlihatkan situs serta portal berdampingan. Logo nasional menjadi cadangan saat aset lokal belum tersedia. Versi sebelumnya dapat dipulihkan.

### Menyiapkan dan menerbitkan konten

| Jenis | Isian atau aturan khusus |
|---|---|
| Berita, maklumat dan artikel | Judul, ringkasan, gambar, isi terformat, kategori, penulis, penerbit, audiens, lampiran, label unggulan, alamat dan metadata berbagi. |
| Agenda dan kajian | Poster, penyelenggara, pemateri, mulai dan selesai beserta zona waktu, tempat atau tautan daring, peta, biaya, kuota, batas daftar dan kontak. |
| Galeri, program dan halaman | Sampul, deskripsi, koleksi terurut, tujuan program, pemilik dan tautan layanan terverifikasi. |

Editor menyimpan draf, meninjau pratinjau, lalu menerbitkan atau menjadwalkan. Pernyataan resmi lintas wilayah dan materi yang mewakili posisi DPP diusulkan masuk jalur persetujuan. Isi kasus pribadi tetap privat. Perubahan draf tidak mengganggu versi terbit. Pembatalan acara menutup RSVP, mempertahankan alamat dan menampilkan pemberitahuan.

**Berbagi** melalui WhatsApp, Telegram, Facebook, salin tautan, menu bagikan perangkat dan QR. Judul dapat berubah tanpa mengganti alamat. Setelah acara, dokumentasi publik memakai tautan yang sama.

## Layanan, kepemilikan dan laporan

Sebelum mengirim formulir, pengunjung melihat wilayah atau penyelenggara penerima. Setelah berhasil, pengunjung memperoleh referensi yang aman. Jika layanan ditutup saat formulir sedang diisi, server menolak kiriman baru dan menjelaskan langkah berikutnya tanpa menyimpan transaksi setengah jadi.

| Layanan | Pemilik dan hasil | Pengawasan nasional |
|---|---|---|
| Pendaftaran KTA | Wilayah yang sah memeriksa berkas. Perbedaan domisili masuk antrean klarifikasi sebelum penetapan. | Rekap status, NIA dan verifikasi nasional. |
| Donasi | Rekening atau QRIS mengikuti pemilik program. Bendahara setempat memeriksa konfirmasi. | Rekap transaksi sah per wilayah. |
| RSVP | Penyelenggara mengelola kuota, daftar dan presensi. | Rekap peserta per acara unik. |
| Konsultasi, muallaf dan LBH | Petugas wilayah yang ditugaskan menangani kasus secara terbatas. | Agregat yang tidak mengungkap identitas. |
| Kontak dan verifikasi | Sekretariat wilayah menerima kontak. Sistem penerbit memvalidasi KTA dan surat. | Status minimal sesuai izin. |

### Pengawasan nasional

Di **Jaringan Wilayah → Ringkasan Nasional**, DPP menyaring periode dan wilayah untuk memantau status portal, situs, pengurus, aktivitas publikasi, antrean layanan, agenda, laporan dan kondisi kas. Setiap angka menampilkan tanggal pembaruan. Data belum masuk dibedakan dari nilai nol. Rincian mengikuti hak jabatan dan ekspor mengikuti batas yang sama.

Empat kantong kas tetap terpisah, yaitu Dakwah, Zakat, Wakaf dan Operasional. Setiap DPW membukukan penerimaan serta pengeluaran sendiri. Laporan konsolidasi mencocokkan transfer internal agar penerimaan nasional tidak dihitung dua kali.

> **Uji keberhasilan** • Satu acara nasional di tiga situs tetap menghasilkan satu daftar penyelenggara. Satu konfirmasi donasi yang dikirim ulang menghasilkan satu antrean. Mengubah tema Jabodetabek tidak mengubah tema DPP.

## Sumber dana dan rekening mandiri

**Setiap DPW membiayai kegiatannya dari sumber dana yang dikelola sendiri.** DPW dapat beroperasi tanpa alokasi dana, rekening perantara atau persetujuan transaksi rutin dari DPP. Bantuan dari pusat, bila ada, dicatat tersendiri.

### Keuangan → Sumber Dana & Rekening

| Pilihan pengurus wilayah | Fungsi yang direncanakan |
|---|---|
| Sumber dana | Catat asal penerimaan seperti infak masyarakat, dukungan mitra atau hasil kegiatan. Tandai peruntukan, periode dan program jika ada. |
| Rekening, QRIS dan kas | Kelola beberapa tujuan penerimaan lokal. Pilih rekening aktif untuk setiap program. Bedakan asal dana, media penerimaan dan kantong peruntukannya. |
| Penerimaan dan belanja | Bendahara DPW memeriksa bukti, mencatat penerimaan dan merekonsiliasi mutasi. Pengeluaran mengikuti pemeriksaan bendahara dan pengesahan ketua di wilayah yang sama. |
| Laporan wilayah | Tampilkan saldo awal, penerimaan, pengeluaran dan saldo akhir menurut sumber, rekening, program dan kantong. Batasi detail donor kepada petugas berwenang. |

### Usulan pengendalian di tingkat DPW

Bendahara DPW mengajukan rekening atau QRIS baru dan Ketua DPW memeriksa serta mengesahkannya. Keduanya menggunakan akun berbeda. Simpan bukti perubahan, waktu berlaku, dan riwayat rekening lama. Pengesahan lokal ini menggantikan usulan persetujuan rekening oleh DPP.

**Peran DPP** mencakup pemantauan, pemeriksaan laporan dan permintaan klarifikasi sesuai mandat. Konsolidasi menyatukan angka untuk pelaporan. Saldo tetap berada pada rekening pemiliknya. Tidak ada setoran otomatis ke pusat.

> **Contoh** • Jabodetabek menerima infak untuk kajian melalui QRIS lokal. Bendahara Jabodetabek memverifikasi dan mencatatnya di kantong Dakwah. DPP melihat rekap tanpa perlu menerima atau meneruskan uang tersebut.

## Tugas Saya di ponsel

**Begitu masuk, pengurus tahu apa yang perlu dikerjakan.** Beranda mengutamakan tugas pribadi, tenggat terdekat dan satu tindakan yang jelas. Pengurus yang tidak memiliki tugas tidak perlu membuat laporan harian atau mengisi tanda hadir untuk sekadar menutup antrean.

### Buka tugas → Kerjakan → Kirim hasil

1. **Buka tugas.** Tampilkan hingga tiga prioritas dan jumlah seluruh tugas. Dahulukan yang terlambat lalu yang segera jatuh tempo. Tombol “Lihat semua” membuka sisanya. Setiap tugas menyebut pemberi tugas, hasil yang diminta, tenggat dan penerima hasil.
2. **Kerjakan.** Tombol membawa pengguna langsung ke pekerjaan terkait. Wilayah, divisi, nama kegiatan dan data yang sudah tersedia terisi otomatis. Tampilkan satu pertanyaan tiap langkah bila perlu. Minta foto atau lampiran hanya jika jenis pekerjaan memerlukannya.
3. **Kirim hasil.** Tampilkan penerima sebelum mengirim. Setelah server menyimpan hasil, beri tanda terima, waktu dan langkah berikutnya. Jika perlu perbaikan, tampilkan alasan dan sorot bagian yang perlu dilengkapi tanpa mengetik ulang.

### Tugas sesuai jabatan

| Pengguna | Yang terlihat pertama | Tanggung jawab |
|---|---|---|
| Anggota divisi | Tugas yang diberikan kepadanya | Laksanakan, kirim hasil atau laporkan kendala kepada Ketua Divisi. |
| Ketua Divisi | Pekerjaan divisi dan hasil yang perlu diperiksa | Bagi tugas, periksa bukti dan tuntaskan tindak lanjut. Usulan program dan laporan pertanggungjawaban tersedia saat diperlukan. |
| Pembina dan Pengawas | Ringkasan sesuai mandat | Pembina membaca perkembangan organisasi. Pengawas memeriksa laporan dan temuan. Akses baca mengikuti kewenangan. |
| Admin dan Superadmin | Area pengelolaan lengkap sesuai hak | Kelola akun, akses, konfigurasi, pemulihan dan bantuan pengguna. Keputusan organisasi tetap pada pejabatnya. |

> **Bila berhalangan** • Pilih “Saya terkendala”, sampaikan alasan singkat dan minta bantuan. Penanggung jawab bisa menugaskan ulang kepada petugas yang sah. Pekerjaan tetap terbuka sampai hasil diterima.

## Tambahan untuk pengurus harian

Ketua, Sekretaris dan Bendahara memakai beranda yang sama. Masing-masing mendapat satu bagian tambahan sesuai tanggung jawab. Rincian lengkap dan arsip tersedia saat dibutuhkan. Berlaku untuk DPP dan DPW sesuai wilayah kerja.

| Jabatan | Bagian tambahan | Keputusan dan tindak lanjut |
|---|---|---|
| Ketua | **Perlu keputusan** | Baca ringkasan, bukti dan usulan. Sahkan, kembalikan dengan alasan, atau beri arahan. Termasuk surat, penugasan divisi, program, KTA dan pengeluaran yang telah diperiksa. |
| Sekretaris | **Perlu diperiksa** | Catat surat, usulkan penerima dan tenggat, siapkan naskah, periksa kelengkapan KTA. Teruskan yang lengkap ke Ketua. Minta hanya bagian yang kurang. |
| Bendahara | **Perlu dicocokkan** | Cocokkan bukti dengan mutasi, sumber dana dan kantong kas. Catat penerimaan, periksa pengeluaran sebelum diteruskan ke Ketua, dan selesaikan selisih. |

### Contoh satu surat undangan

1. **Sekretaris** memasukkan surat sekali, memilih “Hadiri acara”, lalu mengusulkan Divisi Dakwah. Ketua menerima ringkasan dan dapat membuka surat asli.
2. **Ketua** memeriksa penerima dan tenggat, lalu mengesahkan arahan. Ketua Divisi menerima tugas. Sekretaris dapat memantau tanpa mengirim pesan ulang.
3. **Ketua Divisi** menunjuk pelaksana. Anggota cukup mengirim hasil sesuai permintaan. Ketua Divisi memeriksa dan menutup tugas divisinya. Jika ada beberapa divisi, sistem menampilkan jumlah yang sudah selesai.

### Contoh keputusan keuangan

Bendahara DPW melihat nominal, tujuan, kantong, bukti dan penerima pada satu layar. Untuk kas keluar, Ketua DPW melihat hasil pemeriksaan sebelum mengesahkan. Perubahan rekening menampilkan tujuan lama dan baru untuk diperiksa terpisah. Sistem tidak menyetujui otomatis atau secara massal.

> **Pekerjaan rutin tetap di pelaksana.** Ketua hanya mendapat perkara yang memerlukan keputusannya. Sekretaris dan Bendahara tidak perlu menyalin ulang data kegiatan untuk membuat rekap.
