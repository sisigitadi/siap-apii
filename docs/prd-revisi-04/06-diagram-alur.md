# Diagram alur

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
3. Konfirmasi belum menjadi penerimaan kas. Bendahara memverifikasi sebelum pencatatan. Koreksi tetap dapat ditelusuri ke transaksi asal.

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

Bendahara mencocokkan penerimaan dan pengeluaran dengan bukti dari sumber lain. Jalankan otomatis tiap akhir hari dan saat tutup periode. Ulangi setelah koreksi atau pemulihan.

![Rekonsiliasi kas per wilayah](diagram/08-rekonsiliasi.svg)

Saldo awal ditambah penerimaan dikurangi pengeluaran harus sama dengan saldo akhir tiap kantong. Pisahkan zakat, infak dakwah, wakaf dan operasional amil. Pasangkan transfer melalui ID yang sama. Hilangkan hitungan ganda saat konsolidasi.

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
