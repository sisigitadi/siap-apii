# Roadmap dan penerimaan SIAP APII

## Urutan kerja dan cakupan

**Rencana dasar** • Dua belas tahap dengan tinjauan setelah setiap tahap. Perkiraan awal memakai satu tim pengembang kecil, penguji, serta perwakilan DPP dan Jabodetabek yang tersedia untuk meninjau. Angka adalah hari kerja tim secara berurutan, di luar waktu tunggu keputusan, aset, dan penyedia hosting.

| Tahap | Hasil utama | Hari | Bergantung pada |
|---|---|---|---|
| 01 | PRD, rancangan, diagram dan roadmap | Review saat ini | 14 keputusan |
| 02 | Pemisahan data, mandat dan dasar migrasi | 6–9 | Persetujuan coding |
| 03 | Jaringan Wilayah dan persetujuan | 4–6 | 02 |
| 04 | Kontrol portal, situs dan fitur | 4–6 | 02–03 |
| 05 | Identitas visual dua antarmuka | 3–5 | 04 |
| 06 | Editor modular dan versi | 6–9 | 04–05 |
| 07 | Media, publikasi dan agenda | 5–8 | 06 |
| 08 | Domain uji, tautan dan metadata | 4–6 | 04, 07 |
| 09 | Pengawasan dan konsolidasi | 5–8 | 03–08 |
| 10 | Integrasi, keamanan dan pemulihan | 5–8 | 02–09 |
| 11 | Uji penerimaan DPP dan Jabodetabek | 4–6 | 10 |
| 12 | Kesiapan ekspansi dan keputusan rilis | 2–4 | 11 |

**Estimasi awal 48–75 hari kerja** sebelum penambahan alur Tugas Saya. Tinjau kembali pada tahap 02 setelah memetakan antrean yang dapat dipakai ulang, kebutuhan uji ponsel dan kapasitas tim.

> **Batas saat ini** • Tahap 01 diserahkan untuk ditinjau. Penerimaan draf dan izin memulai tahap 02 dicatat secara eksplisit.

## Tahap 01–04  •  Fondasi dan kendali

### 01  Dokumen keputusan

**Pemilik** • Penanggung jawab produk dan DPP. Tinjau pilihan 1A sampai 14B, daftar 21 kebutuhan, batas kewenangan, contoh pengguna dan pengecualian sementara. Catat komentar berdasarkan halaman. Hasil keluar berupa revisi yang diterima dan arahan terpisah untuk memulai pengembangan lokal.

### 02  Data, hak akses dan keselamatan migrasi

**Pemilik** • Tim teknis dan pengawas yang ditunjuk. Inventaris struktur Sheets, lampiran Drive, penomoran dan hak yang berlaku. Buat data uji sintetis DPP, Jabodetabek dan wilayah pembanding. Siapkan lapisan akses data, pemeriksaan jabatan dan pemisahan baca, ubah, persetujuan serta ekspor. Periksa kemampuan hosting sebelum memilih pendekatan halaman detail.

**Bukti keluar** • Matriks akun dan hak, daftar kolom, simulasi migrasi dua kali dengan hasil sama, rekap jumlah data serta percobaan pemulihan. Hentikan bila ada pemilik ambigu yang belum dipisahkan atau ID berubah.

### 03  Jaringan Wilayah

**Pemilik** • Sekretariat DPP, Superadmin dan tim teknis. Buat pengajuan, revisi, penolakan, persetujuan, masa tugas, dan pengalihan jabatan. Templat awal menyalin tata letak yang diizinkan tanpa membawa akun, transaksi, data pribadi atau rekening daerah lain.

**Bukti keluar** • Konflik yurisdiksi terdeteksi. Perubahan cakupan membatalkan persetujuan usang. Uji pengajuan ganda dan masa jabatan berakhir berhasil.

### 04  Aktivasi dan pembekuan

**Pemilik** • Superadmin dan penguji. Hubungkan status terpisah ke portal, situs dan API. Buat izin DPP, pilihan DPW, alasan penutupan, pencabutan sesi dan pemulihan. Sertakan kasus portal mati tetapi situs informatif tetap aktif.

**Bukti keluar** • Tabel kombinasi status cocok pada menu, tautan langsung, formulir, berkas dan data yang sudah tersimpan di perangkat. Hentikan bila layanan yang ditutup masih menerima kiriman.

## Tahap 05–08  •  Website dan publikasi

### 05  Logo dan warna di kedua antarmuka

**Pemilik** • Humas DPW, peninjau identitas DPP dan tim antarmuka. Siapkan templat nasional, logo dan palet wilayah, pemeriksaan kontras, pratinjau, persetujuan awal, pemulihan serta pencadangan tema nasional. Gunakan aset contoh yang jelas berlabel simulasi bila logo DPW belum tersedia.

**Bukti keluar** • Pergantian ruang kerja memperbarui logo, warna dan judul tanpa memengaruhi wilayah lain. Cetak KTA, surat dan kuitansi tetap mengikuti standar lama.

### 06  Editor modular

**Pemilik** • Tim produk dan editor DPW. Bangun katalog 34 modul, pilihan sumber, urutan, variasi, duplikasi yang diizinkan, pratinjau, draf dan pemulihan. Pertahankan navigasi yang menanggapi klik serta riwayat kembali di peramban.

**Bukti keluar** • Editor menata beranda dengan papan ketik maupun sentuhan, menyimpan tanpa menerbitkan, lalu membatalkan perubahan. Modul terkunci tidak dapat diubah melalui API.

### 07  Media dan konten

**Pemilik** • Humas dan divisi penyelenggara. Pindahkan berita dan agenda lama melalui pratinjau konversi. Tambahkan jadwal, revisi, penarikan, distribusi nasional, galeri, acara dan kuota. Pisahkan daftar peserta dari informasi publik.

**Bukti keluar** • Satu foto dapat digunakan ulang, satu maklumat dapat ditarik dari seluruh tujuan, dan satu acara lintas situs tidak menggandakan peserta. Entri internal dan waktu ambigu tetap ditahan.

### 08  Alamat dan berbagi

**Pemilik** • Tim hosting dan penguji. Simulasikan domain pusat, portal dan DPW pada lingkungan nonproduksi. Periksa halaman detail di respons awal, alamat utama, peralihan tautan lama, QR dan status laman yang ditarik.

**Bukti keluar** • Contoh tautan tiap jenis menghasilkan judul, gambar serta penerbit yang tepat tanpa login. Alamat tak terdaftar berakhir di 404. Jika DNS uji belum tersedia, tandai pemeriksaan HTTPS sebagai tertunda.

## Tahap 09–12  •  Pengawasan dan pilot

### 09  Rekonsiliasi dan monitoring

**Pemilik** • Bendahara DPW dan DPP, sekretariat serta pengawas. Sediakan daftar sumber dana dan rekening tiap DPW, verifikasi lokal, laporan per kantong dan konsolidasi nasional. Cocokkan catatan dengan pembukuan sumber.

**Bukti keluar** • DPW menambah rekening, menerima dan membelanjakan dana tanpa persetujuan pusat. Empat kantong cocok sampai rupiah. Transfer internal tidak menggandakan penerimaan. Data belum masuk dibedakan dari saldo nol.

### 10  Uji lintas sistem

**Pemilik** • Penguji dan tim teknis. Jalankan pemeriksaan regresi portal, publik, mode demo, simulasi Apps Script dan lingkungan uji terhubung. Tambahkan pengujian beban, akses wilayah, kegagalan parsial, log, pemulihan, aksesibilitas dan tautan lama.

**Bukti keluar** • Tersedia laporan hasil dengan versi uji dan bukti pemulihan. Setiap selisih kas, akses lintas wilayah tanpa mandat, kehilangan data atau publikasi privat menghentikan tahap berikutnya.

### 11  Pilot DPP dan Jabodetabek

**Pemilik** • Pengurus percontohan dan penanggung jawab produk. Lakukan latihan pengajuan hingga terbit, perubahan tema, pembekuan, penggantian pengurus, pemulihan serta rekonsiliasi. Pakai data sintetis dan hindari pengiriman pesan atau transaksi nyata.

**Bukti keluar** • DPP dan DPW masing-masing mencatat hasil terima atau revisi. Ulangi skenario gagal sesudah perbaikan. Tidak boleh ada masalah kritis atau tinggi yang masih terbuka.

### 12  Kesiapan ekspansi

**Pemilik** • DPP, Superadmin dan pengelola hosting. Siapkan panduan pembukaan wilayah, daftar kontak insiden, pelatihan, anggaran kapasitas, salinan cadangan dan urutan pemulihan. Simulasikan tambahan DPW tanpa membuka wilayah nyata.

**Bukti keluar** • Berita acara kesiapan dan daftar risiko tersisa. Keputusan peluncuran tetap terpisah. Jika disetujui kelak, mulai dari pilot dan tinjau indikator sebelum menambah wilayah.

## Pemetaan 21 kebutuhan ke bukti penerimaan

W berarti wajib, T berarti prioritas tinggi dan L berarti persiapan lanjutan. Nomor pada kolom tahap mengacu pada roadmap. Semua bukti di bawah masih direncanakan.

| ID | Kebutuhan | Tahap | Bukti minimum |
|---|---|---|---|
| 01 W | Banyak wilayah | 02 | Pemilik setiap rekaman dapat ditelusuri. |
| 02 W | Subdomain | 08 | Alamat aktif benar, alamat asing ditolak. |
| 03 W | Jaringan Wilayah | 03 | Daftar dan detail sesuai peran. |
| 04 W | Dua sakelar | 04 | Portal dapat disiapkan saat situs mati. |
| 05 W | Persetujuan | 03–04 | Versi yang ditolak tidak dapat aktif. |
| 06 W | Isolasi | 02, 10 | Baca, ubah, berkas dan ekspor dibatasi. |
| 07 W | Izin fitur | 04 | Larangan DPP mengalahkan pilihan lokal. |
| 08 W | Editor modular | 06 | Tata letak dapat disimpan dan dipulihkan. |
| 09 W | Media dan agenda | 07 | Gambar diganti, jadwal dan kuota benar. |
| 10 W | URL dan SEO | 08 | Tautan lama dan pratinjau sesuai konten. |
| 11 W | Yurisdiksi | 03 | Cakupan ganda ditahan untuk keputusan. |
| 12 T | Monitoring | 09 | Periode, sumber dan status data terlihat. |
| 13 T | Publikasi nasional | 07 | Penarikan menjangkau seluruh tujuan. |
| 14 T | Kas DPW dan konsolidasi | 02, 09, 11 | DPW beroperasi mandiri. Saldo pusat tidak ikut berubah. |
| 15 W | Pembekuan | 04, 10 | Sesi lama tidak berlaku setelah pulih. |
| 16 W | Audit | 02–10 | Tindakan penting mencatat alasan dan pelaku. |
| 17 T | Templat baru | 03 | Tidak membawa data operasional lama. |
| 18 T | Serah terima | 03, 11 | Tugas berpindah, sejarah tetap. |
| 19 L | DPD dan DPC | 02, 12 | Model mendukung relasi induk dan anak. |
| 20 L | Kapasitas | 10, 12 | Laporan beban dan kriteria migrasi tersedia. |
| 21 W | Logo dan tema | 05 | Dua antarmuka sesuai wilayah, cetakan tetap. |

## Migrasi, pengujian dan jalan kembali

### Urutan transisi yang diusulkan

1. Inventaris ID, jumlah baris, relasi berkas, nilai kas per kantong, NIA, nomor surat, alamat dan kontrol aktif. Salin data secara terbatas ke cadangan berizin. Catat titik pemulihan.
2. Tambahkan struktur baru secara berdampingan. Pertahankan DPP_PUSAT dan DPW_JABO. Petakan status lama setelah pemeriksaan pengurus. Registrasi baru selalu dimulai dari draf.
3. Wariskan pengaturan tampilan tanpa menyalin rekening, QRIS atau sumber dana DPP ke DPW. Pertahankan pilihan donasi dan transparansi. Gunakan Infaq lama hanya jika pilihan baru belum ada. Tinjau konten dengan audiens, status atau tanggal ambigu.
4. Bandingkan hasil baca lama dan baru pada data uji. Cocokkan kembali nomor, saldo, berkas serta pemilik. Jalankan ulang untuk membuktikan tidak ada duplikasi. Uji pemulihan di salinan terpisah.
5. Jika ditemukan selisih, hentikan penulisan terkait, simpan perubahan sejak titik cadangan dan pulihkan versi stabil. Rekonsiliasi perubahan baru sebelum membuka kembali. Jangan mengaktifkan kembali jalur lama yang melanggar pembatasan akses.

### Usulan sasaran untuk pilot

| Aspek | Cara memeriksa | Batas penerimaan awal |
|---|---|---|
| Privasi | Tiga wilayah uji, seluruh peran, halaman dan API | Nol akses tanpa hak dan nol draf terbuka. |
| Integritas | Kiriman ulang, kuota terakhir, buku kas dan nomor lama | Nol duplikasi, kelebihan kuota atau selisih. |
| Aksesibilitas | Lebar 360, 768 dan 1366 piksel, keyboard, kontras | Tugas utama tuntas. Teks biasa minimal 4,5 banding 1 dan teks besar 3 banding 1. |
| Beban | Simulasi 20 pembaca dan 5 petugas serentak selama 15 menit | Usulan 95% baca publik maksimal 3 detik, galat sistem di bawah 1%. |
| Pemulihan | Latihan pemulihan satu wilayah | Hasil cocok dan wilayah lain tidak berubah. |

## Uji penggunaan oleh pengurus yang sibuk

**Usulan tahap 10 dan 11** • Lakukan sesi singkat memakai ponsel yang biasa dipakai peserta. Libatkan pengurus yang jarang memakai aplikasi administrasi. Gunakan data contoh dan minta mereka menyelesaikan tugas tanpa arahan langkah demi langkah.

| Peserta | Latihan | Tanda berhasil |
|---|---|---|
| Anggota divisi | Temukan tugas paling mendesak, laporkan hasil, lalu coba skenario terkendala. | Mengetahui tenggat, penerima hasil dan perbedaan antara terkirim dan belum terkirim. |
| Ketua Divisi | Bagikan arahan, kembalikan bukti yang kurang dan tutup tugas yang lengkap. | Tugas divisi lain tidak ikut tertutup. |
| Ketua | Periksa surat dan satu pengajuan kas dengan nominal yang keliru. | Dapat membuka bukti serta mengembalikan pengajuan tanpa salah mengesahkan. |
| Sekretaris | Periksa berkas anggota yang kurang, lalu teruskan setelah dilengkapi. | Hanya berkas yang kurang diminta lagi. Ketua menerima satu pengajuan. |
| Bendahara | Cocokkan donasi, lalu periksa kas keluar DPW saat koneksi terputus. | Mengetahui status akhir, tanpa transaksi ganda atau persetujuan pusat. |
| Pembina, Pengawas dan admin | Buka ringkasan sesuai peran, lalu uji bantuan akses dengan akun admin. | Ringkasan mudah dibaca. Bantuan teknis tidak memberikan kewenangan menyetujui. |

### Ukuran keberhasilan yang diusulkan

1. Setidaknya empat dari lima peserta nonadmin dapat menyebut tugas berikutnya dan tenggat dalam 15 detik sejak beranda selesai dimuat. Catat hasil per jabatan.
2. Dari beranda, laporan sederhana tanpa lampiran dapat dikirim dalam tiga tindakan utama di luar mengetik. Tidak ada batas waktu untuk menelaah bukti atau mengesahkan transaksi.
3. Tidak ada kehilangan isian saat mencoba ulang dalam sesi yang sama, kiriman ganda, penutupan tanpa hasil atau persetujuan oleh pihak yang tidak berwenang.

**Jika peserta bingung**, catat kata atau langkah yang membingungkan, perbaiki alur dan ulangi uji sebelum pilot dinyatakan siap. Target ini belum diuji.

## Lembar review untuk pengurus

Tinjau rincian pelaksanaan, termasuk kecocokan tampilan Tugas Saya untuk setiap jabatan dan kesanggupan pengurus mengikuti uji singkat melalui ponsel.

| Pembahasan | Usulan awal | Pihak yang menetapkan |
|---|---|---|
| Pejabat persetujuan | Pimpinan DPP atau delegasi tertulis menyetujui pembentukan dan peluncuran. Pengaju tidak menyetujui pengajuannya sendiri. | DPP |
| Batas Jabodetabek | Pertahankan DPW_JABO. Tetapkan daftar kabupaten/kota dan tanggal berlaku sebelum membuka wilayah yang beririsan. | Sekretariat DPP |
| Editorial dan tema | Pernyataan lintas wilayah ditinjau DPP. Humas lokal mengelola berita rutin dan revisi tema dalam pedoman setelah persetujuan awal. | DPP dan Humas |
| Keuangan wilayah | Bendahara DPW mengajukan rekening, Ketua DPW mengesahkan. Tetapkan petugas pengganti dan sasaran pemulihan jurnal. | Ketua dan Bendahara DPW |
| Hosting dan kapasitas | Bandingkan Cloudflare, Vercel dan alternatif pada lampiran 05. Periksa ketentuan, biaya, kompatibilitas dan kecepatan sebelum memutuskan. | Tim teknis dan DPP |

### Keputusan atas dokumen

- [ ] Terima rancangan sebagai acuan dan izinkan pengembangan lokal mulai tahap 02.
- [ ] Revisi bagian yang ditandai sebelum memulai pengembangan.

**Halaman dan catatan perubahan**

...............................................................................................................................

...............................................................................................................................

**Peninjau dan tanggal** ...................................................................................

> Persetujuan pengembangan lokal tidak mencakup perubahan DNS, penggunaan data produksi untuk uji, pemindahan database, atau peluncuran layanan.
