# Website dan keuangan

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

**Cakupan implementasi lokal saat ini** • Portal Pengurus → Sistem → Kontrol Tampilan & Fitur Website Publik mengatur logo terang/gelap, favicon, warna utama, sekunder, aksen dan bidang, serta Jost atau Source Serif 4 per scope DPP/DPW. Humas DPW dapat mengirim draf identitas untuk wilayah tugasnya; Superadmin dapat menyetujui, menolak dan memulihkan versi aktif. Unggah logo Humas dibatasi ke gambar di folder aset CMS tenant sendiri, maksimal 500 KB. Situs dan shell Portal Pengurus menerapkan identitas; panel menampilkan pratinjau keduanya. Validasi server memeriksa URL aman, palet `#RRGGBB`, pilihan font dan rasio kontras 4,5:1 untuk teks utama/bidang serta teks putih/warna utama dan sekunder. Nilai DPW yang belum disetel mengikuti identitas DPP. Humas dapat mengubah sakelar fitur publik tenant dan urutan beranda sendiri. DPP menjadi batas atas ketersediaan: DPW dapat menyembunyikan fitur yang tersedia, tetapi tidak dapat mengaktifkan fitur yang DPP nonaktifkan. Tes E2E memeriksa pewarisan, isolasi tenant, penolakan akses silang dan penolakan kunci lain. Pemeriksaan manual tenant, aset gagal, tampilan lintas perangkat, cache PWA dan alur versi masih terbuka.

**Fondasi Editor Beranda Tahap 06** • Superadmin mengubah urutan tujuh bagian tingkat atas dari kontrol publik. Ketua Divisi Humas hanya dapat menyimpan urutan untuk wilayahnya. Situs menerapkan urutan setelah konfigurasi tenant dimuat. Katalog 34 modul, varian layout, sumber konten, draf/publikasi dan jadwal belum tersedia; urutan ini belum menandai Tahap 06 selesai.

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

Bendahara DPW mengajukan rekening atau QRIS baru dan Ketua DPW memeriksa serta mengesahkannya. Keduanya wajib orang berbeda dengan akun masing-masing, termasuk saat ada rangkap jabatan. Simpan bukti perubahan, waktu berlaku, dan riwayat rekening lama. Pengesahan lokal ini menggantikan usulan persetujuan rekening oleh DPP.

**Peran DPP** mencakup pemantauan, pemeriksaan laporan dan permintaan klarifikasi sesuai mandat. Konsolidasi menyatukan angka untuk pelaporan. Saldo tetap berada pada rekening pemiliknya. Tidak ada setoran otomatis ke pusat.

> **Contoh** • Jabodetabek menerima infak untuk kajian melalui QRIS lokal. Bendahara Jabodetabek memverifikasi dan mencatatnya di kantong Dakwah. DPP melihat rekap tanpa perlu menerima atau meneruskan uang tersebut.

## Di mana pengurus mengatur layanan

**Jalur saat ini** • Portal Pengurus → Sistem → Pengaturan & Fitur Publik → Kontrol Tampilan & Fitur Website Publik → Bagian Halaman Publik yang Ditampilkan. Superadmin mengelola kebijakan/batas DPP dan dapat mengatur scope situs. Ketua Divisi Humas mengatur sakelar fitur dan urutan beranda pada tenant yang ditugaskan. Server menolak perubahan lintas tenant, kunci di luar wewenang dan aktivasi fitur yang dibatasi DPP.

**Jalur yang direncanakan** • Jaringan Wilayah → Hak Akses & Modul untuk izin nasional. Website Publik → Pengaturan Modul untuk pilihan lokal. Editor Beranda mengatur posisi. Tampilkan nilai efektif, sumber aturan, alasan terkunci, waktu dan pelaku perubahan terakhir.

| Kendali | Dampak dan pemeriksaan dua arah |
|---|---|
| Profil, peta | Tampilkan hanya informasi yang diizinkan. Profil nonaktif menutup rute terkait. Peta hanya mengambil wilayah aktif. |
| Warta, Agenda | Wadah tetap ada bila satu kanal hidup. Berita tidak menghabiskan jatah agenda. RSVP masuk ke penyelenggara. Daftar peserta tetap privat. |
| Pendaftaran KTA | Sakelar mati menutup ajakan, tautan dan penerimaan berkas. Saat aktif, hanya BUKA menerima permohonan. PENDING dan TUTUP memberi penjelasan. |
| Donasi, transparansi | Empat kombinasi diuji. Salah satu aktif menampilkan menu bersama dengan isi yang diizinkan. PUBLIC_SHOW_INFAQ hanya mengisi pilihan baru yang belum ada. |
| Konsultasi, advokasi | Masing-masing memiliki antrean dan akses terbatas. Saat ditutup, kiriman baru ditolak, kasus lama tetap bisa ditindaklanjuti petugas. |
| Verifikasi, kontak | Verifikasi mati secara bawaan. Sembunyikan kontak tanpa menutup kebijakan privasi. |

> **Regresi desain** • Pertahankan logo proporsional, judul dan navigasi rata tengah. Hindari label dekoratif, tombol KTA ganda di kepala halaman serta bar kontak. Pilihan tab, alamat, tombol kembali dan fokus mengikuti bagian yang benar, termasuk di ponsel.

## Tautan permanen QRIS dan rekening

**Untuk bio TikTok dan Instagram**, gunakan satu halaman donasi. Untuk pesan atau unggahan tentang metode tertentu, bagikan tautan langsung QRIS atau rekening. Semua contoh di bawah adalah rancangan alamat publik tanpa login.

| Wilayah | Contoh alamat |
|---|---|
| DPP | apologetislamindonesia.org/donasi • apologetislamindonesia.org/qris • apologetislamindonesia.org/rekening |
| DPW Jabodetabek | jabodetabek.apologetislamindonesia.org/donasi • jabodetabek.apologetislamindonesia.org/qris • jabodetabek.apologetislamindonesia.org/rekening |

Setiap program donasi, QRIS dan rekening memiliki URL permanen sendiri. Jalur di atas menjadi halaman daftar. Pengurus membuat dan membagikan tautan khusus melalui Manajemen Tautan atau pintasan Keuangan → Tautan Donasi. Jangan cantumkan nomor rekening atau token di URL.

### Yang dilihat calon donatur

Tampilkan nama wilayah, program atau peruntukan, nama penerima terverifikasi, bank dan tombol Salin nomor atau QRIS resmi yang aktif. Sediakan Salin tautan dan Bagikan. Pratinjau sosial hanya berisi identitas, peruntukan dan tautan. Jangan tampilkan nomor atau kode pembayaran pada gambar pratinjau. Minta donatur memeriksa nama penerima di aplikasi pembayaran sebelum membayar.

### Cara pengurus memperbaruinya

- Di **Keuangan → Sumber Dana & Rekening**, Bendahara mengusulkan tujuan dan Ketua wilayah mengesahkan. Dua orang berbeda wajib terlibat. Pengurus dapat menyalin tautan setelah pengesahan. Editor berita tidak dapat mengganti penerima.
- Jika rekening berubah untuk penerima dan peruntukan yang sama, pertahankan URL dan publikasikan versi sah. Untuk penerima atau peruntukan berbeda, buat tautan baru. Jangan gunakan kembali alamat lama. Jangan simpan respons pembayaran di cache dan periksa versi lagi saat konfirmasi.
- Jika donasi, program atau tujuan dinonaktifkan, sembunyikan instruksi terkait dan tutup konfirmasi. Jangan beralih ke donasi umum atau rekening DPP secara otomatis.

> **QRIS** • Tautan menuju halaman resmi. Jika memakai QRIS dinamis, buat kode per transaksi melalui penyedia. Jangan membagikan kode sementara sebagai tautan permanen. [Panduan Bank Indonesia](https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx).

## Manajemen Tautan di Portal Pengurus

**Portal Pengurus → Manajemen Tautan → Buat tautan.** Gunakan satu daftar untuk berita, agenda, galeri, halaman publik, program donasi, QRIS dan rekening. Pintasan **Keuangan → Tautan Donasi** membuka daftar yang sama dengan filter keuangan. Tombol pada tiap tujuan dapat langsung mengisi pilihan.

### Contoh enam tujuan di DPW Jabodetabek

| Pilihan pengurus | Jalur permanen | Kode pendek |
|---|---|---|
| Donasi beasiswa | /donasi/beasiswa | jabo-beasiswa |
| Donasi paket pangan | /donasi/pangan | jabo-pangan |
| QRIS beasiswa | /qris/beasiswa | jabo-q1 |
| QRIS pangan | /qris/pangan | jabo-q2 |
| Rekening beasiswa A | /rekening/beasiswa-a | jabo-r1 |
| Rekening beasiswa B | /rekening/beasiswa-b | jabo-r2 |

Contoh **apologetislamindonesia.org/jabo-r2** membuka **jabodetabek.apologetislamindonesia.org/rekening/beasiswa-b**. Satu program dapat memuat beberapa metode. Setiap rekening dan QRIS tetap memiliki alamat sendiri.

### Tiga langkah dari ponsel

1. **Pilih tujuan.** Wilayah mengikuti jabatan aktif. Pilih jenis dan judul. Untuk dana, lihat penerima, peruntukan dan pembeda rekening. Konten yang belum terbit atau tujuan yang belum sah hanya dapat disimpan sebagai draf.
2. **Periksa dan terbitkan.** Gunakan kode otomatis atau tentukan nama sendiri. Periksa pratinjau, masa berlaku opsional dan alamat tujuan. Jika tautan sudah ada, tampilkan kembali. Jangan membuat duplikat saat pengurus mengetuk dua kali.
3. **Bagikan.** Salin URL permanen atau tautan pendek, buka menu berbagi perangkat atau unduh kode QR untuk poster. Beri label “Buka halaman” pada QR tautan agar pengunjung dapat membedakannya dari QRIS pembayaran.

> **Daftar tautan** • Cari berdasarkan judul atau kode. Saring menurut wilayah yang diizinkan, jenis dan status. Lihat jumlah klik, masa berlaku dan riwayat. Pemilik berwenang dapat menjeda atau mengaktifkan kembali kode untuk tujuan semula.

## Tautan pendek pada domain utama

**Keputusan** • Gunakan **apologetislamindonesia.org** untuk seluruh tautan pendek. Pengurus dapat membuat alamat baru dari portal tanpa membeli domain lain, menyiapkan subdomain khusus atau mendaftarkan layanan pemendek pihak ketiga.

| Contoh alamat pendek | Halaman yang dibuka |
|---|---|
| apologetislamindonesia.org/mualaf | Program DPP di /donasi/mualaf |
| apologetislamindonesia.org/jabo-mualaf | Program /donasi/mualaf di situs DPW Jabodetabek |

### Hak pengelola

- Humas mengelola tautan konten publik sesuai mandat. Bendahara atau petugas keuangan berwenang membuat tautan dana dari tujuan yang disahkan. Humas dapat membagikan tautan dana yang sudah terbit. Menu ini tidak dapat mengubah penerima.
- Superadmin mengatur awalan wilayah dan nama yang dicadangkan. Usulan awal menggunakan kode tanpa awalan untuk DPP dan awalan tetap seperti **jabo-** untuk DPW. Sistem menambahkan awalan otomatis.

### Aturan alamat dan pengalihan

1. Dahulukan halaman resmi, berkas dan rute sistem. Lindungi /portal, /api, /berita, /agenda, /donasi, /qris, /rekening serta semua jalur terdaftar. Periksa benturan dua arah saat membuat kode maupun membuka rute baru.
2. Gunakan satu daftar nasional. Samakan huruf besar dan kecil, izinkan huruf, angka serta tanda hubung di tengah. Tolak kode ganda, termasuk saat dibuat serentak. Kode yang pernah terbit tetap terikat pada ID tujuan asal.
3. Pilih objek resmi APII sesuai wilayah. Tolak URL bebas, tautan privat dan rantai pengalihan. Periksa izin, status, jadwal dan pemilik pada setiap akses. Tujuan yang ditarik tidak boleh menampilkan instruksi pembayaran atau dialihkan ke penerima lain.
4. Mencabut atau membatasi masa berlaku kode pendek tidak menutup halaman permanen. Catat perubahan beserta pelaku, waktu, alasan dan wilayah. Tampilkan statistik klik agregat tanpa identitas donatur.

> Domain singkat tambahan tetap opsional di masa depan. Jika kelak disetujui, gunakan daftar kode yang sama dan pertahankan seluruh alamat lama.

## Verifikasi resmi dan pelaporan

### Satu pintu untuk memeriksa keaslian

Usulan **/verifikasi** di domain yang sudah dimiliki menyediakan pilihan jenis pemeriksaan dan masukan kode acak atau pemindaian QR verifikasi. Bedakan QR verifikasi dari QRIS pembayaran. Arahkan hasil ke wilayah pemilik. Sediakan cara mengetik kode bila kamera tidak tersedia.

| Objek | Informasi yang boleh dikonfirmasi |
|---|---|
| KTA, surat, pengurus dan dai | Keabsahan, unit penerbit, masa berlaku dan identitas minimum yang disetujui. Tanpa daftar anggota, alamat rumah atau isi surat. |
| Rekening, QRIS dan program | Nama penerima resmi, bank atau penyedia, program, wilayah, masa berlaku dan status. Tampilkan hanya tujuan yang telah disahkan. |
| Wilayah dan legalitas | Daftar DPW aktif, sekretariat, mandat publik dan salinan dokumen yang telah disunting untuk publik. Catat sumber dan tanggal tinjau. |

Sekretaris mengelola status melalui **Verifikasi**. Humas mengelola direktori atas izin pemilik data. Mulai dengan sakelar verifikasi mati sampai disahkan. Batasi percobaan dan larang pencarian bebas identitas. Bedakan dicabut, kedaluwarsa, belum dapat diperiksa dan layanan ditutup tanpa membocorkan data privat. Perubahan mandat atau pencabutan harus berlaku pada kode, daftar, tautan langsung dan pratinjau.

### Bila ada dugaan penyalahgunaan nama

Sediakan **Laporkan** pada halaman resmi. Minta jenis laporan, alamat yang diragukan, bukti opsional dan jalur balasan aman. Pisahkan laporan dari kanal yang dilaporkan. Petugas memeriksa, meneruskan sesuai wewenang, memberi kabar dan menutup dengan alasan. Sediakan peninjauan ulang.

> Bila keabsahan tujuan dana tidak dapat dipastikan, tahan instruksi pembayaran dan tampilkan saluran resmi. Sakelar direktori tidak boleh menghapus pemeriksaan internal tujuan dana.

## Pelacakan dan informasi untuk masyarakat

### Nomor tiket mudah disimpan

Setelah kiriman diterima, berikan tanda terima, waktu, unit penanggung jawab dan cara memeriksa perkembangan. Status publik terbatas pada diterima, diproses, perlu tanggapan atau selesai. Tampilkan waktu pembaruan dan langkah berikut. Tiket privat memerlukan pembuktian tambahan melalui kanal pemohon. Untuk anonim, berikan kunci rahasia terpisah yang hanya ditampilkan saat penerimaan.

- Jangan taruh rahasia di URL, pesan pengingat, analitik atau judul notifikasi. Nomor tiket saja tidak membuka percakapan. Jangan membedakan kode salah dengan tiket di luar hak pemohon.
- Petugas layanan menyaring tiket, memisahkan konsultasi dan kasus hukum, lalu meneruskan ke petugas yang ditunjuk. Eskalasi bila melewati batas waktu yang ditetapkan unit. Kontak petugas pribadi tetap tertutup.

### Menu Layanan Informasi

| Fitur | Aturan kerja Humas dan Sekretariat |
|---|---|
| Pencarian | Filter jenis, wilayah dan tanggal. Indeks mengikuti versi terbit, masa berlaku, izin serta sakelar. Hapus jejak konten yang ditarik dari hasil internal. |
| Kalender nasional | Gabungkan agenda yang disetujui, pertahankan satu acara sumber dan tautan resmi. Tampilkan zona waktu setempat, perubahan jadwal dan pembatalan. |
| Pusat unduhan | Sediakan kategori, ukuran, akses, versi, tanggal dan penerbit. Verifikasi ulang hak setiap kali berkas dibuka. |
| Tanya jawab | Jawaban ringkas per layanan, narahubung, pemilik dan tanggal evaluasi. Arahkan pengunjung ke formulir atau halaman resmi. |

> **K50–K53** • Periksa jalur menu, pencarian, kode, tautan lama, file dan perangkat bersama setelah sakelar dimatikan atau hak dicabut. Layanan tambahan mengikuti kesiapan petugas dan persetujuan ruang lingkup pilot.

## Pembukuan wilayah dan tutup buku

Setiap DPP atau DPW memiliki daftar akun, empat kantong, periode, rekening, program dan bukti sendiri. Cocokkan kode laporan nasional tanpa mencampur kas. Pengurus cukup memilih jenis transaksi, tujuan, dana, nominal dan bukti. Sistem menyiapkan usulan jurnal untuk Bendahara.

### Contoh penerimaan infak Rp1.000.000

| Baris contoh | Debit | Kredit |
|---|---|---|
| Bank DPW pemilik program | Rp1.000.000 | Rp0 |
| Penerimaan infak program | Rp0 | Rp1.000.000 |
| Jumlah | Rp1.000.000 | Rp1.000.000 |

Contoh ini perlu validasi Bendahara dan penelaah syariah sebelum pemakaian. Catat rupiah dalam bilangan bulat. Setiap jurnal final memiliki paling sedikit dua baris, tepat satu sisi positif per baris dan jumlah debit sama dengan kredit. Periksa unit, kantong, batasan dana, periode dan keunikan referensi. Seluruh baris sah bersama atau ditolak bersama.

### Dari bukti ke laporan

1. Bendahara mencocokkan mutasi bank dan kas harian dengan transaksi. Pisahkan selisih yang belum selesai. Pengunggahan bukti tidak otomatis mengesahkan penerimaan.
2. Pemeriksa berbeda menyetujui sesuai mandat dan batas nilai. Setelah dibukukan, koreksi memakai jurnal pembalik tertaut dan pengganti. Simpan alasan dan bukti.
3. Saat tutup bulan, periksa saldo awal, arus kas, bukti, transaksi tertunda dan selisih per rekening serta kantong. Kunci setelah pemeriksaan dan pengesahan. Rekap tahunan membawa saldo akhir sah ke periode baru.
4. Utamakan koreksi pada periode terbuka. Pembukaan kembali memerlukan permintaan beralasan dan pengesah berbeda. Simpan laporan sebelum dan sesudah, hitung ulang saldo lanjutan serta terbitkan revisi bernomor.

> **K46–K47** • Uji klik ganda, putus koneksi dan tutup periode bersamaan. Saldo hanya berasal dari jurnal sah. Rekap nasional dapat ditelusuri ke unit sumber.

## Pengecualian dana, anggaran dan aset

### Meja pemeriksaan Bendahara

| Kejadian | Tindakan dan bukti |
|---|---|
| Salah transfer, kelebihan atau tujuan tidak jelas | Tandai menunggu klarifikasi. Cocokkan bank dan pengirim melalui kanal sah. Larang pemindahan ke program atau DPW lain secara otomatis. |
| Pengembalian penuh atau sebagian | Dua orang memeriksa penerima dan alasan. Catat bukti keluar serta jurnal tertaut. Batasi akumulasi termasuk permintaan berjalan sampai nilai penerimaan yang sah. |
| Donatur anonim dan dana terikat | Sembunyikan identitas dari publik. Batasi penggunaan sesuai tujuan. Perubahan peruntukan memerlukan dasar terdokumentasi dan persetujuan pihak berwenang. |
| Bukti serupa, perubahan rekening mendadak, lonjakan atau selisih | Tahan tindakan berisiko, beri tahu penelaah dan catat hasil investigasi. Peringatan hanya membantu pemeriksaan manusia. |

Bila tujuan pembayaran dibekukan, hentikan tombol salin, unduh dan instruksi transfer pada seluruh tautan terkait. Tautan permanen tetap menjelaskan status. Pengaktifan kembali membutuhkan validasi ulang.

### Anggaran tahunan dan inventaris

Bendahara menyusun rencana per program, sumber, kantong dan bulan. Ketua wilayah menelaah dan mengesahkan sesuai mandat. Kunci versi awal. Revisi menyimpan alasan, selisih, pelaku dan waktu berlaku. Bandingkan anggaran berlaku, komitmen, realisasi dari jurnal dan sisa. Pengeluaran di luar batas masuk jalur pengecualian.

Sekretaris mendata aset dengan ID, pemilik, lokasi, kondisi, penanggung jawab, nilai, bukti perolehan dan sumber dana. Peminjaman mencatat tenggat, pengembalian dan kondisi. Perpindahan menunggu penerimaan tujuan. Penghapusan memerlukan berita acara dan penyesuaian oleh Bendahara. Cocokkan inventaris saat pergantian pengurus.

> **K48–K49** • Pengawas menerima daftar selisih dan tindak lanjut. DPP melihat rekap sesuai hak pengawasan. Persetujuan rutin tetap di wilayah pemilik.

## Siklus editorial dan agenda

**V30–V40** • Humas menunjuk unit pemilik, editor, penanggung jawab tinjauan serta pengganti sebelum publikasi. Catat versi, tanggal tinjau, mulai, akhir dan zona waktu. Pakai pilihan tanpa tanggal akhir hanya untuk informasi berkelanjutan dengan evaluasi berkala.

Konten terbit mengikuti wilayah pemiliknya dan slug unik pada situs wilayah tersebut. Berita DPP tidak otomatis muncul di situs DPW. Bila materi nasional perlu dipakai wilayah, pengurus menerbitkan salinan/versi yang disetujui secara eksplisit dan asalnya dapat ditelusuri. Portal Pengurus → Publikasi Situs memberi akses kepada Sekretaris dan Ketua Divisi Humas pada wilayah tugasnya. Editor dapat mengelola berita dan agenda rutin; kategori materi lain serta penghapusan permanen tetap di bawah Superadmin.

| Keadaan | Tindakan dan hasil |
|---|---|
| Draf dan pemeriksaan | Penulis menyimpan atau mengajukan. Snapshot revisi menyimpan keadaan sebelum pembaruan beserta wilayah, nomor versi, editor dan alasan. Pemulihan merekam keadaan saat ini dan menghasilkan draf, tidak menerbitkan ulang otomatis. Publikasi rutin mengikuti mandat editor lokal. Materi sensitif mengikuti penelaahan khusus. |
| Disetujui dan terjadwal | Simpan waktu mulai/akhir sebagai instant ISO dengan zona `Asia/Jakarta`. Server hanya menyertakan konten ketika jendela waktunya aktif; jadwal tidak menerbitkan ulang versi yang sudah ditarik. Pemeriksaan saat baca menjadi pagar utama sampai layanan job terjadwal tersedia. |
| Terbit | Saat tanggal tinjau terlewati, kirim satu pengingat per siklus. Bila pemilik tidak aktif, alihkan ke penanggung jawab unit. |
| Kedaluwarsa atau ditarik | Bersihkan daftar, indeks, metadata, cache dan tautan aktif. Tampilkan arsip hanya bila diizinkan. Verifikasi ulang bila akan terbit lagi. |
| Tempat sampah | Pulihkan sebagai draf. Hapus permanen hanya setelah masa simpan, pemeriksaan referensi, izin dan penahanan bukti selesai. |

### Agenda dan daftar tunggu

Perubahan jadwal atau lokasi mempertahankan ID acara dan peserta. Catat versi, alasan serta kebutuhan konfirmasi ulang. Saat ditunda, tutup sementara pendaftaran. Pembatalan menutup RSVP dan tawaran kursi. Sampaikan perubahan satu kali per versi melalui kanal berizin. Bila ada pembayaran, teruskan ke penyelesaian keuangan.

Saat penuh, tawarkan daftar tunggu sukarela berdasarkan waktu server dan ID urut. Tahan satu kursi untuk satu tawaran sampai batas konfirmasi. Bila ditolak atau kedaluwarsa, tawarkan ke peserta berikutnya. Hitung kursi terisi dan tawaran aktif bersama saat memperbarui kuota.

> Pratinjau pergantian media menunjukkan semua pemakaian. Ganti satu lokasi sebagai bawaan. Perubahan massal memerlukan konfirmasi, hak dan versi setiap lokasi.

## Ketersediaan informasi dan layanan sensitif

### Jalur publik

- **Persiapan** • Hanya pengumuman netral bila DPP mengizinkan. Alamat yang belum terdaftar menghasilkan 404. Pemeliharaan menunjukkan keadaan dan kanal bantuan resmi. Saat pembekuan, jangan tampilkan formulir, tujuan dana atau salinan data lokal.
- **Alamat berubah** • Pertahankan identitas tujuan sah. Catat pemilik lama dan baru, masa pengalihan, daftar kode serta uji rute. Jangan alihkan penerima dana diam-diam. Cadangkan juga /verifikasi dan seluruh rute resmi baru sebelum menerbitkan alias.
- **Pemeriksaan berkala** • Periksa tautan internal dan berkas saat terbit serta sesuai jadwal. Bila hilang, catat tugas per pemilik. Gunakan media cadangan berizin. Beri status yang jelas untuk tautan mati. Jangan menebak rekening atau QRIS pengganti.
- **Berbagi** • Uji di WhatsApp, Instagram, TikTok dan Facebook pada kedua sistem seluler. Tawarkan peramban sistem bila fitur terbatas. Pertahankan alamat publik dan singkirkan rahasia sesi.

### Kerahasiaan layanan

Pisahkan identitas pemohon dari rincian konsultasi, pendampingan mualaf dan perkara LBH. Petugas menerima kaitan hanya selama penugasan sah. Akses darurat memerlukan tujuan, durasi dan pemeriksaan independen. Laporan pengawasan hanya menampilkan agregat aman. Gabungkan atau sembunyikan kelompok kecil yang dapat mengenali seseorang.

**Uji layanan lama dan baru** • Periksa registrasi KTA dari kelengkapan sampai pengesahan, penerbitan NIA, pencetakan dan pencabutan. Untuk kasus privat, uji penerimaan, pengalihan, jawaban, penutupan, akses pelapor dan percobaan membuka bukti setelah mandat berakhir. Matikan kanal ketika ada perkara berjalan. Petugas sah tetap dapat menindaklanjuti perkara lama.

> **U07, U43, U51–U52 dan V28** • Gunakan contoh sintetis. Jangan masukkan identitas asli, rekaman konsultasi atau bukti transfer asli ke dokumen pengujian.

## Mutasi, biaya dan perpindahan kas

**V07–V13** • Simpan mutasi dengan ID rekening dan referensi sumber yang unik. Bedakan waktu bayar, waktu dana masuk, waktu konfirmasi dan periode buku. Tentukan tanggal batas menurut zona unit. Saat impor ulang, periksa identitas mutasi dan tahan konflik. Pencocokan otomatis dapat memakai data impor yang sudah diverifikasi. Koneksi bank otomatis tetap ditunda.

| Kondisi simulasi | Bukti yang harus cocok |
|---|---|
| Program ditutup setelah pembayaran | Jangan membuat donasi baru dari formulir lama. Tawarkan nomor klarifikasi privat. Bendahara memeriksa mutasi serta tujuan saat bayar. Pertahankan program tetap tutup. |
| Mutasi tanpa konfirmasi | Masukkan ke antrean belum teridentifikasi. Bila sudah dicatat di akun penampung, pindahkan klasifikasi melalui jurnal tertaut setelah klarifikasi. |
| Satu mutasi Rp300.000 | Tiga alokasi Rp100.000 boleh disahkan setelah pemeriksaan bukti. Simpan ID alokasi dan saldo yang belum dipasangkan. |
| Satu kewajiban Rp300.000 | Dua pembayaran Rp125.000 dan Rp175.000 dapat dipasangkan. Kunci sisa mutasi dan penerimaan agar tidak dipakai kembali. |
| QRIS bruto Rp100.000 | Contoh biaya Rp700 dan bank bertambah Rp99.300. Bila biaya ditanggung unit, debit bank Rp99.300 serta biaya Rp700, kredit penerimaan Rp100.000. Validasi akun dan peruntukan sebelum penggunaan. |

### Transfer internal dan saldo awal

Gunakan satu ID lintas unit dengan jurnal terpisah di setiap wilayah. Urutan status meliputi diusulkan, disetujui, dikirim, dalam perjalanan, diterima dan dicocokkan. Tahan selisih, penolakan atau pengembalian untuk pemeriksaan kedua pihak. Eliminasi pasangan internal di laporan nasional dan jelaskan dana dalam perjalanan.

> Sebelum migrasi, Bendahara dan pemeriksa menandatangani berita acara saldo per rekening, program, kantong, tanggal dan kewajiban. Tahan peralihan jika ada selisih. Koreksi membawa referensi saldo pembuka.

## Kebijakan pengesahan dana per wilayah

**V12–V18** • Keputusan berulang mengikuti aturan yang disahkan wilayah. DPP mengawasi sesuai mandat. Pengurus cukup melihat tindakan yang perlu diselesaikan dan alasan bila proses ditahan.

| Peristiwa | Pengendalian dan bukti |
|---|---|
| Rekening baru atau berubah | Bendahara mengajukan. Ketua berbeda memeriksa bukti pemilik, tujuan dan waktu berlaku. Verifikasi ulang. Beri tahu kedua pihak dan pengawas berizin melalui kanal tepercaya. Cabut versi lama. |
| Rekening pribadi | Secara bawaan ditolak. Bila diizinkan kebijakan resmi, wajib ada dasar pengecualian, pemilik terverifikasi, masa berlaku, plafon dan pemeriksaan independen. Jangan aktifkan bila persyaratan belum lengkap. |
| Target program | Tampilkan target dan ketentuan kelebihan sejak awal. Saat tercapai, hentikan ajakan sesuai keputusan. Catat pembayaran berjalan. Tahan selisih hingga ada persetujuan sah untuk penyelesaian, termasuk pengembalian. |
| Belanja | Tetapkan ambang per wilayah, jenis dan periode. Hingga dan termasuk batas memerlukan pemeriksaan Bendahara serta pengesahan Ketua. Di atas batas tambahkan pejabat lokal lain sesuai SK. Periksa pemecahan pengajuan terkait. Tanpa aturan sah, tahan. |
| Buka kembali buku | Bendahara meminta dengan alasan. Ketua dan penelaah independen memeriksa dampak sesuai kebijakan. Tetapkan batas waktu, jurnal yang boleh dikoreksi dan kewajiban tutup ulang. |
| Pergantian Bendahara | Ketua dan pemeriksa menyaksikan serah terima saldo, akses, bukti dan transaksi tertunda. Penerima menyatakan hasil pencocokan. Cabut akses lama, jangan berbagi sandi. |

> Ambang rupiah, pelaksana pengganti, batas pengembalian dan pengecualian merupakan keputusan organisasi. Simulasikan nilai batas serta satu rupiah di kedua sisinya. Pengesah tidak boleh sama dengan pengaju, termasuk melalui jabatan lain.

## Empat kantong dan kewenangan penghimpunan

Pemisahan pembukuan tidak dengan sendirinya memberikan kewenangan menghimpun dana. Bidang hukum dan penelaah syariah memeriksa jenis program, pemilik, dasar kewenangan, tujuan, saluran dan bukti berlaku sebelum kanal terkait dibuka. Pemeriksaan ini perlu disesuaikan dengan kedudukan aktual yayasan dan setiap unit.

| Kantong | Keputusan sebelum publikasi |
|---|---|
| Infak Dakwah | Pastikan peruntukan, periode, biaya yang diperbolehkan, pemilik program dan rekening yang tepat. |
| Zakat | Dokumentasikan dasar kewenangan yang berlaku, termasuk izin atau mandat kerja sama yang relevan. Pastikan pemisahan penyaluran dan bukti pelaporan. |
| Wakaf | Bedakan wakaf aset, wakaf uang dan penggalangan untuk program lain. Periksa nazhir dan jalur LKS-PWU bila digunakan untuk wakaf uang. |
| Amil atau Operasional | Pisahkan sumber dan pembebanan biaya yang diperbolehkan. Jangan membebankan biaya ke dana terikat tanpa dasar yang sah. |

### Syarat layanan

Buat sakelar per jenis dana dan unit di Keuangan → Sumber Dana & Rekening. Nomor keputusan, dokumen, penelaah, masa berlaku serta versi harus dapat diperiksa. Bila bukti kedaluwarsa atau dicabut, tutup ajakan, QRIS, instruksi dan kiriman baru terkait. Laporan serta penyelesaian transaksi sah sebelumnya tetap melalui petugas yang berwenang.

**U07, U14, U51 dan V15–V17** • Coba status belum disahkan, aktif, dicabut, kedaluwarsa dan dipulihkan pada setiap kanal. Pastikan situs lain dan tautan pendek ikut memeriksa status, tanpa menutup layanan sah yang lain.

> Rujukan pemeriksaan meliputi [Kemenag tentang izin LAZ](https://bimasislam.kemenag.go.id/info-zakat-wakaf/perizinan-laz), [BAZNAS tentang UPZ](https://baznas.go.id/upz) dan [tata cara wakaf uang](https://bimasislam.kemenag.go.id/info-zakat-wakaf/wakaf-uang). Belum ada pernyataan bahwa APII memegang izin tertentu.

## Penerimaan dan alokasi dana

**F19–F24 • Diagram 08, 13 dan 17** • Formulir donatur memberi petunjuk. Bukti bank dan keputusan bendahara menentukan pengakuan dana. Setiap wilayah tetap memiliki sumber, penerima dan rekening sendiri.

1. Simpan tujuan, program, versi penempatan, kantong dan waktu bayar yang dapat dibuktikan. Catat waktu bank menyelesaikan pembayaran dan waktu pembukuan secara terpisah. Pertahankan zona unit dan sumber waktu.
2. Kenali mutasi dengan rekening dan rujukan bank. Mutasi yang belum jelas masuk antrean. Jika diperlukan, pembukuan sementara memakai akun penampung. Simpan bukti tanpa memaksa pembuatan formulir donatur.
3. Cocokkan penerimaan teridentifikasi dan mutasi melalui alokasi. Kunci sisa di kedua sisi. Tolak nilai negatif, sisa terlampaui, pencocokan lintas unit dan pencocokan hanya berdasarkan nominal. Dua program boleh berbagi rekening atau QRIS dengan penempatan berbeda.
4. Verifikasi versi dan bukti. Perubahan tujuan menghentikan instruksi lama. Untuk transfer telanjur terjadi, buka klarifikasi privat dengan riwayat asal. Ketidakpastian menahan distribusi. Dana yang sudah diakui di penampung cukup direklasifikasi.

### Contoh pemeriksaan AUD-01

Satu operasi bruto Rp100.000 menghasilkan debit bank Rp99.300, debit biaya Rp700 dan kredit dana Rp100.000 bila biaya ditanggung unit. Kiriman ulang mengembalikan hasil semula. Tiga baris seimbang tetap satu efek pembukuan. Koreksi mempunyai operasi tersendiri yang merujuk asal.

> **Batas 00** • Untuk AUD-02, arahkan ke kanal klarifikasi lama atau petugas secara manual. Alur baru V07 dan jurnal F20 baru diuji pada tahap yang ditetapkan. Tidak ada perluasan otomatis.

## Pengendalian akhir periode

**F21–F28** • Pengurus harian menetapkan kebijakan bersama bendahara yang berwenang. Catat tanggal efektif, pengganti, contoh batas dan bukti keputusan setiap unit sebelum pembukuan nyata.

| Peristiwa | Tindakan dan bukti yang diperiksa |
|---|---|
| Pergantian periode | Tentukan dasar periode dari waktu bayar, penyelesaian bank atau pembukuan sesuai kebijakan. Simpan semuanya. Uji pergantian bulan dan tahun pada zona unit serta keterlambatan bank. |
| Pengembalian sebagian | Hitung batas dari nilai yang berhak dikembalikan dikurangi pengembalian terdahulu. Kunci sisa dan referensi. Gunakan jurnal koreksi tertaut pada periode terbuka, berikut alasan dan otorisasi. |
| Transfer antartahun | Unit asal dan tujuan memakai satu ID. Cocokkan saldo dalam perjalanan di akhir tahun dan pelunasan tahun berikut. Eliminasi transaksi internal pada rekap nasional. |
| Kas fisik | Dua orang menghitung per lokasi dan kantong. Cocokkan buku, nominal, bukti dan waktu hitung. Selisih menahan penutupan sampai berita acara, koreksi sah dan pemeriksaan ulang. |
| Biaya dan pembulatan | Hitung dengan presisi tetap. Sahkan metode dan penempatan sisa pembulatan. Jumlah alokasi harus sama dengan biaya aktual bank. Koreksi tertaut mempertahankan perhitungan asal. |
| Peruntukan dana | Periksa asal, akad, batas penggunaan dan keputusan syariah. Tolak perpindahan terlarang. Jika diizinkan, simpan dasar, dua sisi jurnal dan pengesahan independen. |

**Bukti keluar** • Lampirkan rekonsiliasi per periode, rekening, unit, kantong dan program. Selisih Rp1 tetap memerlukan penyelesaian. Persetujuan teknis dan status “Lulus” di checklist tidak mengesahkan transaksi.

## Konten yang sudah dibagikan

**F44–F48** • Website tetap menonjolkan profil dan misi, empat pilar setara dan dokumentasi asli bila tersedia. Hindari ornamen Field Notes, label berlebihan dan bilah promosi. Pertahankan navigasi tengah dan tampilkan menu aktif serta umpan balik sesudah dipilih.

### Dari Portal Pengurus

- **Humas → Publikasi** menyimpan alasan, pengesah, versi, awal dan akhir setiap publikasi. Pengumuman darurat F44 diusulkan sebagai pilihan T, mati secara bawaan. Batasi sasaran, otorisasi, masa tayang dan pencabutan. Uji pembaca layar, judul panjang dan akses menu.
- **Media wilayah** mencatat pemilik, izin, ukuran asli, hasil kompresi, versi dan pemakaian bersama. Saat kuota habis, tahan unggahan baru, beri panduan dan lindungi aset aktif. Pemakaian ulang media menunggu izin unit asal.
- **Manajemen Tautan** menyimpan riwayat URL dan kode pendek, perubahan target, waktu, alasan serta pemberi izin. Tautan lama mengarah langsung ke versi sah dari objek yang sama. Hindari rantai dan pemakaian kembali kode lama.
- **Keuangan → Tautan Donasi** menyimpan alamat tiap program, QRIS dan rekening. Cabut tampilan instruksi saat program ditarik. Alamat permanen, kode pendek dan QR poster menuju keterangan aman. Jangan mengalihkan tujuan dana.

### Setelah pencabutan

Uji tautan terbagikan pada domain DPP dan DPW, mesin pencari, pratinjau sosial dan perangkat. Cantumkan saluran klarifikasi aman untuk pembayaran lama. Salinan yang sudah disimpan pihak luar mungkin tetap beredar. Catat upaya penarikan, beri peringatan dan koordinasikan penghentian instrumen dengan penyedia bila perlu.
