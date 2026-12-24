# Diagram dan relasi data

## 01  •  Jaringan nasional dan wilayah

Pengunjung memilih situs melalui alamat. Pengurus masuk ke portal nasional. Kedua jalur memakai layanan yang sama dengan pemeriksaan kewenangan berbeda.

![Situs dan portal melewati pemeriksaan terpisah sebelum mengakses data wilayah.](diagram/01-jaringan.svg)

### Cara membaca batas wilayah

- Tiga kotak data di bawah menggambarkan pemisahan logis. Pada tahap awal, aplikasi masih memakai Google Sheets dan Apps Script.
- Portal dapat menampilkan ringkasan beberapa wilayah bila peran mengizinkan. Pengubahan data selalu menunjuk satu wilayah yang sah.
- Contoh alamat regional adalah **jabodetabek.apologetislamindonesia.org**. DPW tambahan hanya tersedia setelah diaktifkan.

> **Uji** • Pengurus Jabodetabek membuka alamat ruang kerja DPW lain. Sistem harus menolak akses dan tidak memuat data atau logo privat dari wilayah itu.

## 02  •  Dari pengajuan ke situs aktif

Ikuti nomor dari kiri atas. Kotak berwarna emas menandai keputusan DPP. Persetujuan pertama membuka jalan bagi persiapan internal, persetujuan kedua mengizinkan tayang.

![Dua persetujuan DPP, pengaktifan oleh Superadmin, perbaikan dan pemulihan.](diagram/02-aktivasi.svg)

### Contoh keputusan

DPP menyetujui peluncuran situs. DPW mengesahkan rekening sendiri. Jika rekening belum siap, situs informatif tetap dapat tayang dan DPW membuka donasi kemudian tanpa mengajukan ulang peluncuran.

Jika identitas pertama dikembalikan, pengurus memperbaiki draf melalui portal yang sudah aktif. Versi revisi perlu ditinjau sebelum tampil.

> **Uji** • Menjalankan ulang keputusan yang sama tidak boleh membuat wilayah, akun pengurus atau templat ganda.

## 03  •  Kapan formulir boleh dikirim

Semua syarat berlaku saat pengiriman. Formulir yang masih terbuka di perangkat pengguna harus mematuhi keputusan terbaru dari server.

![Pemeriksaan bertingkat menghentikan permintaan bila satu syarat gagal.](diagram/03-akses.svg)

### Contoh perubahan saat layanan sedang dipakai

Pengunjung membuka halaman donasi sebelum bendahara menonaktifkan rekening. Ketika pengunjung menekan Kirim, sistem memeriksa kembali program dan rekening. Pengunjung mendapat pemberitahuan bahwa layanan ditunda dan jalur kontak resmi untuk konfirmasi jika sudah melakukan transfer.

> **Uji** • Menonaktifkan donasi tidak mematikan transparansi. Menonaktifkan keduanya menyembunyikan menu Infaq.

## 04  •  Satu konten di beberapa situs

DPP dapat menampilkan satu agenda di beberapa wilayah. Penyunting lokal memilih penempatan selama distribusi tidak dikunci oleh DPP.

![Draf rutin dan sensitif menuju publikasi yang mempertahankan identitas penyelenggara.](diagram/04-publikasi.svg)

**Jika ditolak**, konten kembali ke draf dengan catatan. **Jika ditarik**, semua situs tujuan kehilangan akses ke versi tersebut. Versi sebelumnya yang masih sah dapat dipulihkan oleh petugas yang berwenang.

> **Uji** • Dua pengunjung dari situs berbeda memperebutkan satu kursi terakhir. Hanya satu pendaftaran diterima. Pengunjung berikutnya mendapat pemberitahuan kuota penuh.

## 05  •  Pemilik dan riwayat data

Baca setiap kolom dari atas ke bawah. Panah menunjukkan hubungan kerja utama. Riwayat audit berlaku untuk ketiga kolom.

![Hubungan wilayah dengan mandat, konten, agenda, peserta, program, konfirmasi dan jurnal.](diagram/05-relasi.svg)

### Tiga aturan yang tidak boleh hilang saat migrasi

1. Satu pengurus dapat berganti masa tugas tanpa mengubah pelaksana keputusan yang lampau.
2. Satu acara dapat memiliki banyak peserta. Setiap pendaftaran tetap terhubung dengan acara dan wilayah penyelenggara asli.
3. Konfirmasi opsional belum menjadi penerimaan kas. Bendahara memverifikasi sebelum pencatatan. Koreksi tetap dapat ditelusuri ke transaksi asal.

> **Uji** • Perubahan alamat situs, logo atau batas administratif tidak memindahkan transaksi lama dan tidak mengganti NIA atau nomor surat.

## 06  •  Alur dana lokal dan laporan nasional

DPW menerima dan mengelola dana langsung di wilayahnya. Warna hijau menunjukkan pengelolaan lokal. Kotak emas menunjukkan informasi yang dilihat DPP.

![Dana dari masyarakat dan mitra masuk langsung ke DPW. DPP menerima rekap laporan.](diagram/06-dana-lokal.svg)

### Cara membedakan program lokal dan nasional

- **Program Jabodetabek** memakai rekening Jabodetabek, termasuk ketika dipromosikan di situs DPP. Bila rekening belum siap, tujuan pembayaran disembunyikan dan petugas lokal ditunjuk sebagai kontak.
- **Program nasional** yang ditampilkan di situs Jabodetabek harus berlabel DPP dan menunjukkan penerima nasional sebelum pengunjung membayar. Pemilihan program dilakukan secara sadar oleh pengunjung.

> **Uji** • Jalankan penerimaan dan pengeluaran DPW tanpa transaksi atau persetujuan DPP. Rekap nasional berubah sesuai laporan, sedangkan saldo rekening DPP tetap.

## 07  •  Contoh Tugas Saya di ponsel

Dua layar untuk anggota Divisi Dakwah. Dari beranda, buka pekerjaan yang ditugaskan, pilih hasil lalu kirim ke Ketua Divisi. Contoh ini memakai data simulasi.

![Beranda menampilkan tugas prioritas dan tenggat. Layar berikutnya menawarkan hasil, bantuan, serta tombol kirim ke Ketua Divisi.](diagram/07-tugas-saya.svg)

**Setelah berhasil**, tampilkan “Hasil diterima Ketua Divisi Dakwah pukul 14.20 WIB. Anda dapat melihat perkembangannya di Menunggu.” Bila kiriman gagal, tampilkan “Belum terkirim. Isian Anda masih ada. Coba lagi saat sinyal kembali.”

**Untuk pengurus harian**, kartu tambahan mengikuti jabatan. Ketua melihat “Tinjau keputusan”, Sekretaris melihat “Periksa berkas”, dan Bendahara melihat “Cocokkan bukti”. Area admin tetap tersedia bagi pengguna yang berwenang.

## 08  •  Rekonsiliasi kas per wilayah

Bendahara mencocokkan penerimaan dan pengeluaran dengan bukti dari sumber lain. Jalankan pencocokan pada data terverifikasi secara otomatis tiap akhir hari dan saat tutup periode. Ulangi setelah koreksi atau pemulihan.

![Rekonsiliasi kas per wilayah](diagram/08-rekonsiliasi.svg)

Saldo awal ditambah penerimaan dikurangi pengeluaran harus sama dengan saldo akhir tiap kantong. Pisahkan zakat, infak dakwah, wakaf dan operasional amil. Satu mutasi dapat dialokasikan ke banyak penerimaan dan sebaliknya. Pasangkan transfer melalui ID yang sama. Hilangkan hitungan ganda saat konsolidasi.

> **Uji** • Satu transfer ke daerah muncul di kedua buku. Rekap nasional tetap menghitungnya sebagai perpindahan internal. Periode yang belum lengkap ditandai dan tidak boleh disahkan.

## 09  •  Pelimpahan terbatas waktu

Pelimpahan memberi hak tertentu kepada orang yang ditunjuk. Akun, sandi dan riwayat pelaku lama tetap terpisah.

![Pelimpahan terbatas waktu](diagram/09-pelimpahan.svg)

Ketika mandat habis, periksa kembali seluruh pekerjaan tersisa dan tetapkan penerima yang sah. Bila jabatan masih kosong, arahkan permintaan penunjukan kepada pimpinan.

> **Uji** • Pengganti membuka persetujuan sebelum masa tugas habis dan menekan tombol setelahnya. Server harus menolak, menjaga rekaman asal dan menawarkan pengalihan.

## 10  •  Kiriman terputus di tengah proses

Ponsel kehilangan koneksi setelah pengguna menekan Kirim. Pengguna dapat melihat status tanpa membuat pengajuan kedua.

![Kiriman terputus di tengah proses](diagram/10-pemulihan.svg)

Jika status server tidak dapat dibaca, pertahankan pesan “Memeriksa kiriman” dan opsi bantuan. Ulangi hanya saat status dan hak pengguna sudah jelas. Catat upaya pemulihan.

> **Uji** • Simulasikan putus setelah penyimpanan dan sebelum pemberitahuan. Satu hasil tercatat, pemberitahuan dikirim sekali dan riwayat tidak hilang.

## 11  •  Arsitektur dan transisi

Tiap lapisan berpindah secara terpisah. Kolom kanan menunjukkan calon rancangan sesudah evaluasi. Setiap perpindahan memerlukan bukti dan persetujuan.

![Arsitektur dan transisi](diagram/11-arsitektur.svg)

API memeriksa wilayah dan mandat sebelum membaca atau menulis. Hasil persetujuan dan transaksi harus memiliki jejak yang dapat dipulihkan. Tahan aktivasi eksternal sampai biaya dan lingkungan disetujui.

> **Uji** • Lewati gangguan GAS pada modul simulasi yang sudah dipisahkan. Bandingkan hasil API, antrean tertunda dan kemampuan kembali ke versi sebelumnya.

## 12  •  Relasi orang dan mandat

Model logis. PK menandai kunci utama. FK menyatakan rujukan ke induk. Setiap pengulangan nama entitas merujuk pada kumpulan data yang sama.

![Relasi orang dan mandat](diagram/12-identitas.svg)

Satu akun dapat memiliki beberapa metode login yang disahkan. N menyatakan banyak rekaman yang mungkin terbentuk. Cocokkan wilayah periode dan mandat. Pengesah merujuk orang yang berbeda dari pengaju dan penerima hak istimewa.

> **Uji** • Simulasikan perpindahan wilayah saat periode berubah. Jaga NIA, periksa sesi lama dan pastikan tugas baru hanya terbuka sesuai tanggal keputusan.

## 13  •  Relasi program dan jurnal

Setiap relasi operasional berikut juga membawa lingkup wilayah. Aset, anggaran dan transaksi memakai referensi program serta sumber dana yang sah bila relevan.

![Relasi program dan jurnal](diagram/13-jurnal.svg)

Program dapat menawarkan beberapa tujuan melalui tabel penghubung. Simpan versi tujuan saat bayar. Konfirmasi opsional. Donasi terverifikasi merujuk penerimaan pada diagram 17. Setiap jurnal memiliki periode buku. Jurnal di luar donasi memakai bukti sumber lain. Jurnal pembalik mengacu ke jurnal asal.

> **Uji** • Uji dua program dengan tujuan berbeda. Tahan konfirmasi setelah rekening diganti. Rekonsiliasi per wilayah, periode, program dan kantong harus cocok hingga rupiah.

## 14  •  Alur kerja per jabatan

Baca tiap baris dari kiri ke kanan. Tugas masuk ke ruang kerja sesuai mandat aktif. Pekerjaan rutin cukup melalui Tugas Saya. Peran teknis memperoleh rincian sesuai kewenangan.

![Alur kerja per jabatan](diagram/14-jabatan.svg)

Tindakan setiap orang mengikuti jabatan yang dipilih. Dokumen yang memerlukan pengesahan baru bernomor final setelah disahkan. Pengguna selalu melihat siapa yang menerima pekerjaan berikutnya.

> **Uji** • Pilih dua jabatan milik satu orang. Persetujuan atas usul sendiri harus dialihkan kepada pejabat lain.

## 15  •  Relasi publikasi dan layanan

Gunakan ID tetap untuk objek yang dibagikan. Pisahkan versi konten dari alamat, kode verifikasi, file privat dan riwayat komunikasi.

![Relasi publikasi dan layanan](diagram/15-publik.svg)

Registri verifikasi memeriksa tipe dan rujukan sah. Tiket serta bukti privat berada di luar indeks publik. Simpan perubahan status dan riwayat akses sesuai kebijakan retensi.

> **Uji** • Cabut izin foto, tutup tujuan dan bekukan DPW. Periksa tautan, kalender, hasil pencarian dan kode lama tanpa membuka data pelapor.

## 16  •  Identitas dan pengesahan

Satu orang dapat memiliki beberapa mandat tetapi hanya satu akun portal. Relasi ke orang ditempuh melalui ID stabil. Semua pelaku keputusan disimpan terpisah.

![Identitas dan pengesahan](diagram/16-mandat.svg)

Satu versi draf dapat belum memiliki pengesahan. Akses efektif baru tersedia setelah semua syarat terpenuhi. Cegah pelaksana mengaktifkan mandat dirinya.

> Baca per baris dari satu induk ke jumlah rekaman di kanan. PK adalah kunci utama, FK adalah rujukan dan N menyatakan banyak rekaman. Lihat kamus bab 04.

## 17  •  Alokasi bank dan buku kas

Hubungkan mutasi dengan penerimaan memakai alokasi. Konfirmasi donatur bersifat opsional. Jumlah di kedua sisi tetap terkontrol, termasuk saat bank menyetorkan beberapa transaksi sekaligus.

![Alokasi bank dan buku kas](diagram/17-alokasi.svg)

Untuk pembayaran yang telah disahkan, satu efek hanya dibukukan sekali. Jurnal pembalik merujuk asal. Transfer belum diterima tetap terlihat sebagai dana dalam perjalanan.

> Baca per baris dari satu induk ke jumlah rekaman di kanan. PK adalah kunci utama, FK adalah rujukan dan N menyatakan banyak rekaman. Lihat kamus bab 04.

## 18  •  Siklus konten dan layanan

Rujukan antarsitus tidak memindahkan kepemilikan. Media bersama harus lolos pemeriksaan per pemakaian. Nama kanan yang berulang menunjukkan tabel yang sama.

![Siklus konten dan layanan](diagram/18-konten.svg)

Pencabutan izin mengubah ketersediaan versi terkait di semua tujuan terkendali. Tiket, bukti dan langkah internal berada di luar indeks publik.

> Baca per baris dari satu induk ke jumlah rekaman di kanan. PK adalah kunci utama, FK adalah rujukan dan N menyatakan banyak rekaman. Lihat kamus bab 04.
