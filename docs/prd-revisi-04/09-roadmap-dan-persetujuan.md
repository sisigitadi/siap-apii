# Roadmap dan persetujuan

## Urutan kerja dan ketergantungan

**Tahap 00 baru boleh dimulai setelah pemilik proyek meninjau Revisi 04 dan memberi izin coding secara eksplisit.** Semua tahap masih direncanakan. Setiap tahap wajib memenuhi kontrol UX dan SEC bab 08 sesuai dampaknya. Bukti yang belum lengkap menahan tahap terkait.

| Tahap | Hasil utama | Hari kerja | Prasyarat |
| --- | --- | --- | --- |
| 00 | Stabilisasi empat anomali dan uji regresi | 5–8 | Izin tertulis |
| 01 | Konfirmasi cakupan dan kesiapan tim | 1–2 | 00 |
| 02 | Pemisahan data, mandat, migrasi simulasi | 6–9 | 01 |
| 03 | Jaringan Wilayah, jabatan dan pelimpahan | 5–8 | 02 |
| 04 | Sakelar portal, situs dan layanan | 4–6 | 02–03 |
| 05 | Identitas visual kedua antarmuka | 3–5 | 04 |
| 06 | Editor modular dan versi | 6–9 | 04–05 |
| 07 | Media, konten, agenda dan kuota | 5–8 | 06 |
| 08 | Alamat uji dan pratinjau tautan | 4–6 | 04, 07 |
| 09 | Tugas, bantuan, kas dan pengawasan | 6–10 | 03–08 |
| 10 | Uji integrasi, keamanan dan pemulihan | 6–9 | 00–09 |
| 11 | Pilot DPP dan DPW Jabodetabek | 4–6 | 10 |
| 12 | Penilaian kesiapan ekspansi | 2–4 | 11 |

**Asumsi baru untuk perencanaan** • 57–90 hari kerja bila dijalankan berurutan oleh satu tim kecil dengan penguji dan perwakilan pengurus. Perkiraan lama 48–75 hari belum mencakup seluruh pekerjaan tambahan. Waktu tunggu persetujuan, aset, layanan eksternal dan peluncuran tidak dihitung.

> Tinjau ulang kisaran setelah Tahap 00 dan inventaris pada Tahap 02. Estimasi ini belum menjadi komitmen jadwal atau biaya.

## Tahap 00  •  Stabilisasi sebelum pengembangan

**Pemilik** • Penanggung jawab teknis dan penguji independen bersama Bendahara, Sekretaris dan Humas. Lingkungan awal hanya lokal. Tidak ada perubahan rekening, data nyata, domain atau layanan publik.

1. **Siapkan acuan.** Catat versi, kontrak, konfigurasi dan rangkaian uji lama. Buat salinan data sintetis untuk tiga wilayah, uji pemulihan dan tentukan cara membatalkan perubahan.
2. **Ulangi empat temuan.** Rekam kondisi awal dan hasil per ID. Simpan bukti jumlah baris, nilai kas, status program, nomor dan ketersediaan agenda.
3. **Amankan dana.** Bedakan konfirmasi dari pencatatan kas final. Tahan program yang berubah, validasi penerima dan uji kiriman berulang serta putus di tengah pencatatan.
4. **Lindungi arsip.** Pertahankan nomor yang telah terbit. Inventaris kemungkinan benturan lama untuk ditinjau pengurus. Uji urutan baru, impor, cetak dan pencarian.
5. **Pulihkan agenda.** Saring jenis, wilayah, izin dan status sebelum paginasi. Uji lebih dari 100 berita, tautan detail dan pilihan sumber lokal.
6. **Buktikan kesesuaian.** Bandingkan perilaku publik, portal, demo dan simulasi Apps Script. Ulangi regresi kontrol dua arah dan rekonsiliasi setelah pemulihan. Perbedaan dengan lingkungan terhubung diuji di Tahap 10.

### Syarat keluar

Empat uji ulang lokal lulus dengan bukti sebelum dan sesudah, pemeriksaan keselamatan terkait lulus dan tidak ada selisih. Bila temuan tidak bisa direproduksi, minta pemeriksaan independen dan dokumentasikan alasan serta uji pencegahannya. Hentikan perluasan fitur jika masalah keselamatan masih terbuka.

## Tahap 01–04  •  Fondasi dan kendali

### 01  Konfirmasi setelah stabilisasi

**Pemilik** • Penanggung jawab produk dan DPP. Tinjau pilihan 1A sampai 14B, daftar 33 kebutuhan, batas kewenangan, contoh pengguna dan pengecualian sementara. Tinjau dampak stabilisasi. Bukti keluar berupa daftar kebutuhan tetap, pemilik, perubahan estimasi dan jadwal tinjauan per tahap.

### 02  Data, hak akses dan keselamatan migrasi

**Pemilik** • Tim teknis dan pengawas yang ditunjuk. Petakan sumber Tugas Saya dan hak pelimpahan. Inventaris struktur Sheets, lampiran Drive, penomoran dan hak yang berlaku. Buat data uji sintetis DPP, Jabodetabek dan wilayah pembanding. Siapkan lapisan akses data, pemeriksaan jabatan dan pemisahan baca, ubah, persetujuan serta ekspor. Periksa kemampuan hosting sebelum memilih pendekatan halaman detail.

**Bukti keluar** • Matriks akun dan hak, daftar kolom, simulasi migrasi dua kali dengan hasil sama, rekap jumlah data serta percobaan pemulihan. Hentikan bila ada pemilik ambigu yang belum dipisahkan atau ID berubah.

### 03  Jaringan Wilayah

**Pemilik** • Sekretariat DPP, Superadmin dan tim teknis. Kelola keputusan resmi, rangkap jabatan, pelimpahan dan masa tugas sesuai bab 02. Templat awal menyalin tata letak yang diizinkan tanpa membawa akun, transaksi, data pribadi atau rekening daerah lain.

**Bukti keluar** • Konflik yurisdiksi terdeteksi. Perubahan cakupan membatalkan persetujuan usang. Uji pengajuan ganda dan masa jabatan berakhir berhasil. Uji U18 dan S05, termasuk penolakan penugasan sepihak dan pencabutan satu mandat.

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

**Pemilik** • Tim hosting, Humas, Bendahara dan penguji. Simulasikan Manajemen Tautan pada domain utama, portal dan situs DPW. Periksa metadata, QR, rute resmi, kode lama dan penarikan.

**Bukti keluar** • U10 dan S18 membuktikan enam tujuan per wilayah, pratinjau aman, rute terlindungi serta URL utama tetap tersedia. Tolak pintasan portal tanpa mandat. Host asing menghasilkan 404. Jika DNS uji belum tersedia, tandai HTTPS tertunda.

## Tahap 09–12  •  Pengawasan dan pilot

### 09  Rekonsiliasi dan monitoring

**Pemilik** • Bendahara DPW dan DPP, sekretariat serta pengawas. Sediakan daftar sumber dana dan rekening tiap DPW, verifikasi lokal, laporan per kantong dan konsolidasi nasional. Hubungkan Tugas Saya, pengingat, bantuan dan pemantauan layanan. Cocokkan catatan dengan pembukuan sumber.

**Bukti keluar** • DPW menambah rekening, menerima dan membelanjakan dana tanpa persetujuan pusat. Empat kantong cocok sampai rupiah. Transfer internal tidak menggandakan penerimaan. Data belum masuk dibedakan dari saldo nol.

### 10  Uji lintas sistem

**Pemilik** • Penguji dan tim teknis. Jalankan pemeriksaan regresi portal, publik, mode demo, simulasi Apps Script dan lingkungan uji terhubung. Tambahkan pengujian beban, akses wilayah, kegagalan parsial, log, pemulihan, aksesibilitas dan tautan lama.

**Bukti keluar** • Laporkan 75 hasil termasuk matriks perangkat, kontrol keamanan dan bukti pemulihan pada versi yang sama. Setiap selisih kas, akses lintas wilayah tanpa mandat, kehilangan data atau publikasi privat menghentikan tahap berikutnya.

### 11  Pilot DPP dan Jabodetabek

**Pemilik** • Pengurus percontohan dan penanggung jawab produk. Lakukan latihan pengajuan hingga terbit, perubahan tema, pembekuan, penggantian pengurus, pemulihan serta rekonsiliasi. Gunakan akun demo yang ada dan data sintetis. Uji kedua metode produksi secara terisolasi dengan identitas uji. Hindari pengiriman pesan atau transaksi nyata.

**Bukti keluar** • DPP dan DPW masing-masing mencatat hasil terima atau revisi. Ulangi skenario gagal sesudah perbaikan. Tidak boleh ada masalah kritis atau tinggi yang masih terbuka.

### 12  Kesiapan ekspansi

**Pemilik** • DPP, Superadmin dan pengelola hosting. Siapkan panduan pembukaan wilayah, daftar kontak insiden, pelatihan, anggaran kapasitas, salinan cadangan dan urutan pemulihan. Simulasikan tambahan DPW tanpa membuka wilayah nyata.

**Bukti keluar** • Catat kesiapan dan risiko tersisa. Akun demo tetap dipakai selama pengembangan. Peralihan memerlukan keputusan eksplisit pemilik proyek. Sebelum membuka akses publik, verifikasi kedua metode masuk dan penolakan demo pada konfigurasi produksi. Mulai dari pilot dan tinjau hasilnya.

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
| UI dan aksesibilitas | Matriks perangkat dan alur bab 08 | UX01–UX10 lulus pada seluruh kombinasi yang berlaku. |
| Penguatan sistem | Akses, konfigurasi, integritas dan pemulihan | SEC01–SEC10 lulus dengan bukti dan tinjauan independen. |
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

Tinjau Tugas Saya per jabatan dan ketentuan UX01–UX10 serta SEC01–SEC10. Catat perangkat pilot dan penanggung jawab verifikasi keamanan.

| Pembahasan | Usulan awal | Pihak yang menetapkan |
|---|---|---|
| Pejabat persetujuan | Pimpinan DPP atau delegasi tertulis menyetujui pembentukan dan peluncuran. Pengaju tidak menyetujui pengajuannya sendiri. | DPP |
| Rangkap jabatan | Tetapkan pejabat pengesah, bukti keputusan dan kombinasi jabatan yang diizinkan. | Pengurus sesuai mandat |
| Batas Jabodetabek | Pertahankan DPW_JABO. Tetapkan daftar kabupaten/kota dan tanggal berlaku sebelum membuka wilayah yang beririsan. | Sekretariat DPP |
| Editorial dan tema | Pernyataan lintas wilayah ditinjau DPP. Humas lokal mengelola berita rutin dan revisi tema dalam pedoman setelah persetujuan awal. | DPP dan Humas |
| Keuangan wilayah | Bendahara DPW mengajukan rekening, Ketua DPW mengesahkan. Tetapkan petugas pengganti dan sasaran pemulihan jurnal. | Ketua dan Bendahara DPW |
| Hosting dan kapasitas | Bandingkan Cloudflare, Vercel dan alternatif pada bab 07. Periksa ketentuan, biaya, kompatibilitas dan kecepatan sebelum memutuskan. | Tim teknis dan DPP |

### Hal yang perlu ditetapkan sebelum data nyata

Jadwal retensi per kelas, pejabat penanganan insiden, sasaran pemulihan, biaya maksimal dan kewenangan darurat harus tercatat. Jadwalkan peninjauan ulang bila hasil pilot mengubah asumsi.

### Keputusan pemilik proyek

- [ ] Minta revisi pada bagian yang ditandai.
- [ ] Setujui Revisi 04 sebagai dokumen induk.
- [ ] Berikan izin terpisah untuk mulai coding lokal pada Tahap 00.

**Halaman, ID dan catatan** .................................................................................

.................................................................................................................................

**Peninjau dan tanggal** .......................................................................................

> Tidak ada pilihan yang ditandai sebelumnya. Persetujuan dokumen saja belum mengizinkan coding. Izin lokal tidak mencakup DNS, akun penyedia, migrasi nyata atau rilis produksi.
