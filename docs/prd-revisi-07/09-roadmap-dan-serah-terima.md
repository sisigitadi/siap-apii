# Roadmap dan serah terima

[Status dan bukti pengembangan lokal Tahap 00–12](18-status-implementasi-lokal.md)

## Urutan kerja dan ketergantungan

**Izin pengembangan lokal telah diberikan.** Revisi lokal dapat diteruskan tanpa konfirmasi per langkah dengan akun demo dan data sintetis. Ini tidak menandai Tahap 00 atau tahap lain lulus; setiap tahap wajib memenuhi kontrol UX dan SEC bab 08 sesuai dampaknya, dan bukti yang belum lengkap menahan tahap terkait. Migrasi, layanan eksternal, DNS, pengeluaran dan produksi tetap memerlukan keputusan terpisah.

| Tahap | Hasil utama | Hari R04 | Prasyarat |
| --- | --- | --- | --- |
| 00 | Stabilisasi empat anomali dan uji regresi | 5–8 | P01 dan P02 |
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

**Estimasi historis Revisi 04** • 57–90 hari kerja bila dijalankan berurutan oleh satu tim kecil dengan penguji dan perwakilan pengurus. Perkiraan lama 48–75 hari belum mencakup seluruh pekerjaan tambahan. Waktu tunggu persetujuan, aset, layanan eksternal dan peluncuran tidak dihitung.

> Durasi tabel hanya untuk cakupan terdahulu. Hitung ulang Revisi 07 termasuk K34–K57 setelah Tahap 00 dan inventaris Tahap 02. Belum ada komitmen jadwal atau biaya.

## Tahap 00  •  Stabilisasi sebelum pengembangan

**Pemilik** • Penanggung jawab teknis dan penguji independen bersama Bendahara, Sekretaris dan Humas. Lingkungan awal hanya lokal. Tidak ada perubahan rekening, data nyata, domain atau layanan publik.

1. **Siapkan acuan.** Catat versi, kontrak, konfigurasi dan rangkaian uji lama. Buat salinan data sintetis untuk tiga wilayah, uji pemulihan dan tentukan cara membatalkan perubahan.
2. **Ulangi empat temuan.** Rekam kondisi awal dan hasil per ID. Simpan bukti jumlah baris, nilai kas, status program, nomor dan ketersediaan agenda.
3. **Amankan dana.** Bedakan konfirmasi dari pencatatan kas final. Tahan program yang berubah, validasi penerima dan uji kiriman berulang serta putus di tengah pencatatan.
4. **Lindungi arsip.** Pertahankan nomor yang telah terbit. Inventaris kemungkinan benturan lama untuk ditinjau pengurus. Uji urutan baru, impor, cetak dan pencarian.
5. **Pulihkan agenda.** Saring jenis, wilayah, izin dan status sebelum paginasi. Uji lebih dari 100 berita, rincian yang sudah ada dan sumber lokal simulasi.
6. **Buktikan kesesuaian.** Bandingkan perilaku publik, portal, demo dan simulasi Apps Script. Ulangi regresi kontrol dua arah dan rekonsiliasi setelah pemulihan. Perbedaan dengan lingkungan terhubung diuji di Tahap 10.

**Regresi langsung** • U24, U25, U28, S11 dan S13. Uji terbatas pada fungsi yang terdampak. Fitur baru tidak menjadi syarat Tahap 00.

### Syarat keluar

Empat uji ulang lokal lulus dengan bukti sebelum dan sesudah, pemeriksaan keselamatan terkait lulus dan tidak ada selisih. Bila temuan tidak bisa direproduksi, minta pemeriksaan independen dan dokumentasikan alasan serta uji pencegahannya. Hentikan perluasan fitur jika masalah keselamatan masih terbuka.

## Tahap 01–04  •  Fondasi dan kendali

### 01  Konfirmasi setelah stabilisasi

**Pemilik** • Penanggung jawab produk dan DPP. Tinjau pilihan 1A sampai 14B dan D01–D12, daftar 57 kebutuhan, batas kewenangan, contoh pengguna dan pengecualian sementara. Tinjau dampak stabilisasi. Bukti keluar berupa daftar kebutuhan tetap, pemilik, perubahan estimasi dan jadwal tinjauan per tahap.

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

**Bukti keluar** • Laporkan status 234 pemeriksaan sesuai tahap, termasuk matriks perangkat, kontrol keamanan dan bukti pemulihan pada versi yang sama. Setiap selisih kas, akses lintas wilayah tanpa mandat, kehilangan data atau publikasi privat menghentikan tahap berikutnya.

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

## Pekerjaan tambahan per tahap

Rp0 tambahan, data simulasi dan integritas versi berlaku sejak awal. Uji penuh mengikuti bab 08. Tabel ini melengkapi hasil kerja di halaman sebelumnya. Selama pengembangan gunakan simulasi. Setiap pengujian eksternal yang membutuhkan akses baru menunggu keputusan terpisah.

| Tahap | Kebutuhan tambahan | Bukti pelengkap |
| --- | --- | --- |
| 00 | Regresi langsung | Bukti awal dan akhir untuk empat AUD, U24, U25, U28, S11 dan S13. |
| 01 | K36 • persiapan K57 | Inventaris aset dan penerima. U57 dinilai pada 11–12. |
| 02 | K35, K39, K40, K41, K42 | Kontrak modul, ekspor, privasi, skema target dan latihan migrasi. |
| 03 | K37, K43, K44, K45, K54 | Uji mutasi, mandat, suksesi, pemekaran dan mode sederhana. |
| 04 | K51 | Keputusan verifikasi per situs dan layanan. |
| 05 | K34 dan K56 | Tema diuji di portal dan situs pada matriks perangkat. |
| 06 | K50, K53 | Direktori, pencarian dan kalender mengikuti izin publikasi. |
| 07 | K39, K50, K52, K53 | Izin media, berkas, aduan dan status tiket. |
| 08 | K51 | Uji tujuan resmi, kode dan tautan yang dicabut. |
| 09 | K38, K46, K47, K48, K49, K54, K55 | Cocokkan jurnal, tutup buku, aset, gangguan dan metrik. |
| 10 | K35, K37, K38, K39, K40, K41, K42, K46, K48, K51, K52, K55 | Latihan gagal dan pulih, isolasi, kuota, dana dan privasi. |
| 11 | K37, K38, K43, K44, K47, K49, K50, K52, K53, K54, K57 | Pengurus mempraktikkan hak, tugas, pengecualian dan serah terima. |
| 12 | K36, K40, K42, K45, K57 | Simulasi ekspansi, portabilitas dan penerima mandiri. |

> Kebutuhan wajib dibuktikan dalam lingkup tahap yang relevan. Rancangan transisi dapat diuji pada salinan lokal. Tandai pengujian penyedia yang belum dijalankan secara terpisah. Jangan gunakan simulasi untuk menyatakan kelulusan produksi.

## Batas pekerjaan dan perubahan

### Persetujuan yang perlu dipisahkan

1. **Dokumen dan izin mulai** • Revisi 07 dan pengembangan lokal telah disetujui. Pemilik proyek juga mengizinkan seluruh revisi lokal berlanjut tanpa konfirmasi per langkah. Pekerjaan tetap memakai akun demo, data sintetis dan alat gratis; persetujuan ini tidak menyatakan tahap atau uji telah lulus.
2. **Pengembangan dan penerimaan** • Lanjutkan revisi sesuai urutan tahap serta kriteria bukti. Catat penanggung jawab dan hasil wajib. Pisahkan demonstrasi lokal, uji terhubung dan penerimaan pengurus. Bila layanan eksternal belum diizinkan, tandai bagian yang terhambat; jangan mengganti status uji yang belum dijalankan.
3. **Pendanaan dan produksi** • Konfirmasi DP dan persetujuan melanjutkan evaluasi terpisah dari pilihan penyedia dan izin belanja. Dokumentasikan persetujuan data nyata, domain, produksi, ekspansi serta serah terima secara eksplisit di lembar Persetujuan.

### Prosedur perubahan

Catat nomor usulan, pengusul, alasan, ID kebutuhan, dampak wilayah, perangkat, akses, data, biaya, jadwal dan jalan kembali. Pemilik proses menilai manfaat. Peninjau teknis mengukur risiko dan kebutuhan uji. Pemilik proyek memutuskan diterima, ditunda atau ditolak. Simpan versi sebelum dan sesudah tanpa menghapus bukti sebelumnya.

Sebelum rilis, cocokkan perubahan dengan versi API, skema, konfigurasi dan dependensi terkunci. Minta peninjauan independen. Lampirkan bukti pengujian, daftar dampak, catatan rilis dan kriteria pembatalan. Uji ulang kontrol terkait walaupun hanya konfigurasi yang berubah.

### Daftar pertimbangan lanjutan

Tunda aplikasi native Android dan iOS, chatbot AI, OCR, WhatsApp Business berbayar, gerbang pembayaran, sinkronisasi bank otomatis, tanda tangan digital tersertifikasi, penggajian, layanan mikro, database khusus per DPW, multibahasa, buletin, login Apple dan passkey. Tinjau ulang bila ada kebutuhan dan anggaran yang disahkan.

> Pendaftaran di daftar pertimbangan tidak menambah lingkup, biaya atau jadwal pilot.

## Penerimaan, garansi dan pemeliharaan

### Paket serah terima

| Paket | Bukti yang diterima yayasan |
|---|---|
| Produk dan akses | Versi disetujui, repositori, daftar akun organisasi, catatan pengalihan pengelola, perubahan rahasia serta pencabutan akses sementara. |
| Hak dan biaya | Kesepakatan kepemilikan kode, desain, data, konten dan hak modifikasi. Daftar komponen pihak ketiga, lisensi, biaya rutin, tanggung jawab dan syarat keluar. |
| Operasi | Panduan pemasangan, konfigurasi tanpa rahasia, domain, API, skema, migrasi, cadangan, pemulihan, pemantauan dan penanganan insiden. |
| Pengguna | Petunjuk singkat per jabatan, contoh data sintetis, materi pelatihan, jalur bantuan dan daftar pengganti. |
| Mutu | Checklist per versi, bukti penerimaan DPP serta DPW, temuan, penundaan yang disahkan, kontak dan tanggal tinjauan. |

### Uji penerima mandiri

Penerima selain pengembang awal membangun versi uji dari salinan bersih, memulihkan data contoh, memeriksa hak, menerbitkan lalu menarik konten, merekonsiliasi jurnal dan mengembalikan versi. Catat waktu, ketergantungan yang belum diserahkan dan pengulangan setelah koreksi.

### Batas dukungan yang harus disepakati

Garansi mencakup penyimpangan yang dapat dibuktikan terhadap hasil yang diterima. Pemeliharaan mencakup pekerjaan berkala seperti pembaruan, pemantauan, uji pemulihan dan bantuan pengguna. Perubahan fitur masuk daftar usulan tersendiri. Tetapkan tanggal mulai, durasi, jam layanan, kanal, tingkat dampak, waktu tanggap dan pemulihan, eskalasi, pengecualian serta biaya dalam perjanjian.

> **K57** • Catat versi, pihak yang menyerahkan dan menerima, tanggal, bukti, kewajiban tersisa dan keputusan. Durasi garansi, SLA, hak kontraktual serta nilai pembayaran belum ditetapkan oleh PRD.

## Pra-00 dan izin pelaksanaan

**Pra-00 hanya untuk pemeriksaan dokumen.** V01, V48, V49 dan V51–V53 digunakan untuk meninjau batas kerja, pemetaan kontrol, prioritas, struktur bukti, register dan risiko. Tambahkan F01–F10, F20 dan F54–F57. V50 menguji matriks nyata pada Tahap 10. Saat Pra-00 cukup periksa ketersediaan formatnya. Bukti dokumen tidak menggantikan pengujian aplikasi.

| Keputusan | Hasil yang boleh dilanjutkan |
|---|---|
| P01 • Review PRD | Disetujui sebagai acuan kerja lokal. Catatan dan lingkupnya tercatat pada lembar Persetujuan checklist R07. |
| P02 • Coding lokal | Disetujui untuk Tahap 00 dengan data sintetis, akun demo dan layanan gratis. Hasil uji lokal awal ada di `revisi.md`. |
| P03 • Perluasan lokal | Pemilik proyek mengizinkan seluruh revisi lokal berlanjut tanpa konfirmasi per langkah. Pemeriksaan regresi tenant terbaru tetap terbuka; izin ini tidak menyatakan hasil uji lulus. |
| P04–P06 • Pendanaan | Konfirmasi DP dan kelanjutan, kemudian pilih arsitektur dan tetapkan plafon secara terpisah. P06 hanya untuk belanja yang benar-benar disetujui. |
| P07 • Uji terhubung | Identitas uji, kuota dan batas lingkungan disahkan dahulu. Pengujian gratis tetap memerlukan izin bila membuat layanan baru. |
| P08 • Penerimaan pilot | DPP dan DPW menerima hasil latihan sintetis. Pilot tidak membuka data nyata. |
| P09–P11 • Data, DNS dan produksi | Tiga otorisasi terpisah. Periksa prasyarat, jalur balik dan bukti operasional masing-masing sebelum pelaksanaan. |
| P12–P13 • Ekspansi dan serah terima | Tinjau hasil unit percontohan, batas keputusan wilayah, penerima dan bukti kemandirian. |

> Izin yang berubah, tidak lengkap atau berakhir harus ditinjau ulang. Simpan keputusan dan batasnya di Persetujuan. Jangan anggap nomor P sebagai jadwal pembelian.

## Cara membaca 19 lembar checklist

| Lembar | Keputusan yang dibantu |
|---|---|
| Dashboard | Lihat P01, P02, kesiapan teknis dan P11 secara terpisah. Periksa izin terkait, status per tahap, biaya, kas, temuan, perangkat dan latihan. |
| Keputusan dan Kebutuhan | Telusuri 26 keputusan dan K01–K57 ke uji, kontrol UX dan SEC, risiko, diagram serta review V dan F. |
| Pengujian | Katalog 234 ID. Cocokkan W, T dan L dengan lingkup sah, pemilik dan keputusan. Hasil global merangkum seluruh tahap. |
| Jadwal dan Riwayat | Telusuri 419 pasangan. Masukkan hasil, bukti dan peninjauan di Riwayat. Jadwal mengambil putaran terbaru setiap pasangan. |
| Risiko dan Temuan | Bedakan 38 simulasi dari insiden yang diamati. Empat AUD menunggu pemeriksaan ulang. Gunakan ID unik untuk masalah tambahan. |
| UI UX dan Keamanan | Simpan bukti per perangkat, lima latihan, pemeriksaan WCAG dan ASVS, identitas peninjau dan versi aktual. |
| Hak akses dan Keuangan | Periksa mandat dan konflik orang, versi penerima serta bukti per unit dan kantong. Lampirkan jurnal dan hasil rekonsiliasi bila berlaku. |
| Migrasi dan Pemulihan | Isi ukuran asal dan tujuan, selisih, waktu henti, kehilangan data, akses, pembatalan serta keputusan pembukaan. |
| Biaya | Bedakan asumsi, tagihan aktual, plafon dan izin belanja. Kosong berarti belum diukur. |
| Keputusan unit dan Perubahan | Dokumentasikan kewenangan dan bukti organisasi. Tinjau setiap permintaan perubahan dan akibatnya. |
| Persetujuan dan Serah terima | Catat P01–P13, lingkup izin dan berita acara. Cek kembali syarat, kewenangan dan masa berlaku. |

> Mulai dengan salinan kerja. Semua hasil mentah awal Belum diuji. Pilihan yang belum sah dapat tampil Tahan. “Siap telaah” memerlukan pemeriksaan bukti dan keputusan manusia.

## Aturan penilaian dan uji ulang

**F01–F10** • Penguji mengisi Riwayat. Gunakan ID petugas berbeda untuk pelaksana, penguji dan peninjau independen. Isi tanggal, lingkungan, versi, hasil aktual, referensi bukti serta keputusan peninjau. Cek isi berkas dan kewenangan secara manual. Teks “Lulus” tanpa bukti lengkap belum diterima.

1. **Lingkup** • W selalu Wajib. Untuk T dan L, pilih Dipilih atau Ditunda dengan pemilik dan rujukan keputusan. Tambahkan alasan, dampak dan tanggal mendatang untuk penundaan. Evaluasi ulang saat jatuh tempo. Uji pengaman layanan aktif tetap wajib.
2. **Tahap** • Filter pasangan seperti AUD-01@00. Saat uji ulang, tambahkan baris dalam tabel Riwayat, naikkan nomor putaran dan teruskan rumus N–P. Jangan menimpa bukti. AUD-01@10 memiliki riwayat sendiri.
3. **Temuan** • Catat identitas, kelas, pemilik, cara reproduksi, lingkungan, versi, bukti awal dan tindakan. Penutupan memerlukan perbaikan, bukti uji ulang, peninjau, tanggal, pasangan, putaran dan versi yang cocok. Periksa ulang bila hasil berikut gagal. Simpan riwayat keputusan lama.
4. **Perluasan** • Tambahkan temuan di dalam tabel. Uji juga sesudah baris 41 dan di luar kapasitas awal. Salin rumus dan validasi bila tidak diwariskan. Urutkan seluruh tabel, periksa ID, jumlah baris, tautan dan formula terhadap induk.

**Kendali manual** • Simpan induk hanya baca dan salinan per versi dengan akses terbatas. Validasi sel mengurangi salah ketik. Tempel massal dapat mengganti rumus. Bandingkan rumus dan prioritas sebelum pengesahan. Bila hasil berbeda, hentikan keputusan, pulihkan salinan dan ulangi F01–F10.

> Jangan menyimpan bukti sensitif di workbook. Gunakan referensi aman dengan akses terbatas dan masa simpan yang disahkan.

## Tahap, hasil dan batas kewenangan

**F54–F55** • Empat penanda di Pengujian merupakan rencana. Desain menetapkan aturan, implementasi menghasilkan artefak, verifikasi menguji kecocokan dan penerimaan menilai seluruh bukti pada tahap terakhir terkait. Penerimaan formal memerlukan pemberi keputusan yang sah.

| Tahap | Pasangan | Hasil yang perlu dibedakan |
|---|---|---|
| Pra-00 | 21 | Enam V dan 15 F. Periksa dokumen serta simulasi checklist. F20 hanya menguji definisi satu efek. |
| 00 | 9 | AUD-01–04, U24, U25, U28, S11 dan S13. P01 dan P02 diperlukan. Temuan awal menjadi sasaran perbaikan dan menahan kelulusan sampai selesai. |
| 01–04 | 4, 35, 32, 14 | Izin P03 memiliki batas. S21 dimulai dengan prosedur di 01 dan simulasi mandat di 03. |
| 05–08 | 5, 13, 21, 13 | Periksa tema, situs, publikasi, media dan alamat sesuai lingkup. |
| 09–10 | 55, 117 | F20 menguji jurnal di 09 dan regresi di 10. S21 menguji pemulihan. Periksa seluruh perangkat. |
| 11–12 | 63, 17 | Latihan DPP dan DPW Jabodetabek, S21 saat pilot serta serah terima. Pisahkan ekspansi dari penyerahan hasil. |

**Urutan keputusan** • Tahan keluarnya tahap pada kegagalan, bukti kurang, lingkup tidak sah, selisih atau risiko terbuka. Periksa temuan per tingkat. Dashboard memakai batas konservatif untuk tinjauan teknis. Selesaikan dampak yang berlaku sebelum mengesahkan tahap.

> Kesiapan teknis sampai 11 tidak memberi izin produksi. Biaya Rp0 harus diverifikasi. P04–P06 terkait pilihan berbayar. Izin terhubung, data nyata, DNS dan produksi tidak dibutuhkan untuk simulasi murni lokal. P08 ditetapkan setelah bukti pilot ditinjau.

## Keputusan organisasi yang harus ditelusuri

**F57** • Tahap menandai awal pembahasan. Tahan tindakan terkait sampai keputusan sah. Simulasi lokal tetap sesuai izin.

| ID | Pokok keputusan | Pemilik | Mulai | Tahan sebelum sah |
| --- | --- | --- | --- | --- |
| O01 | Kewenangan pembentukan, peluncuran dan pelaksana pengganti | Pimpinan DPP | 03 | Aktivasi wilayah |
| O02 | Rangkap jabatan, konflik, pelimpahan dan sengketa | Sekretaris DPP | 03 | Mandat dan persetujuan |
| O03 | Cakupan Jabodetabek, wilayah beririsan dan riwayat | Sekretariat DPP | 04 | Pembukaan wilayah |
| O04 | Tema, publikasi lintas unit dan naskah darurat | Humas DPP | 05 | Publikasi |
| O05 | Rekening, QRIS, penandatangan, pengganti dan pengecualian rekening pribadi | Ketua unit | 09 | Penerima dana |
| O06 | Empat kantong, pemindahan dan pembatasan syariah | Penelaah syariah | 09 | Penggunaan dana |
| O07 | Ambang kewenangan, pembulatan, periode, kas dan pengembalian | Bendahara unit | 09 | Pembukuan |
| O08 | Izin atau pengecualian penghimpunan dan masa berlaku | Pejabat hukum | 09 | Kanal penghimpunan |
| O09 | Retensi, dasar pemrosesan, dampak privasi dan insiden | Petugas privasi | 02 | P09 dan data nyata |
| O10 | Lokasi, penyedia, integrasi dan pemegang aset | Pimpinan DPP | 02 | P05 dan P07 |
| O11 | Batas belanja, biaya operasi dan kuota | Pemilik proyek | Pra-00 | P06 dan belanja |
| O12 | Sasaran pemulihan, prosedur darurat dan pengawasan | Pengawas | 10 | Operasi nyata |
| O13 | Penerima, pemeliharaan, dukungan dan pencabutan akses | Pimpinan DPP | 12 | P13 dan serah terima |

**Keputusan unit** • Simpan register per wilayah. Catat pejabat, pengganti, bukti, tanggal dan batas evaluasi. Periksa konflik dan cabut akses usang.

> Pemilik mengoordinasikan telaah. Hak mengesahkan mengikuti mandat organisasi.

## Perubahan setelah keputusan

**F56** • Setiap usulan masuk ke lembar Perubahan. Catat ID, alasan, pemilik, K dan uji terkait, dampak terhadap pengguna serta data, risiko, biaya, waktu, versi, pejabat dan bukti keputusan. Tetapkan kelas sebelum penugasan.

| Kelas | Contoh | Keputusan minimum |
|---|---|---|
| Koreksi | Pengiriman yang sama menambah penerimaan dua kali. | Reproduksi dan periksa kriteria yang sudah disahkan. Kaitkan ke Temuan. Perbaikan hanya dalam tahap yang diizinkan. |
| Penyempurnaan | Memperjelas cara pengurus menemukan status kiriman lama. | Tinjau kebutuhan, dampak pada aksesibilitas, materi latihan dan pengujian. Setujui batas sebelum perubahan. |
| Fitur baru | Menambah kanal publik yang sebelumnya tidak dipilih. | Analisis proses, hak, informasi pribadi, biaya, operasi dan pemulihan. Minta keputusan perluasan serta izin tambahan yang relevan. |

### Sebelum menutup usulan

1. Periksa pengaruh pada alur DPP dan DPW, empat pilar, data lama, izin, tautan, transaksi, dokumen dan dukungan.
2. Perbarui versi kebutuhan, diagram, kriteria penerimaan dan rencana uji. Pertahankan identitas dan arsip keputusan terdahulu.
3. Pastikan ada pelaksana, penguji, peninjau dan jalan kembali. Catat hasil aktual dan keputusan menerima atau meminta revisi.

> Penggolongan perubahan tidak mengubah status P. Koreksi mendesak pun mengikuti proses darurat yang disahkan. Jangan menyisipkan pekerjaan tambahan pada izin stabilisasi.

## Estimasi dan keputusan pembekuan lingkup

**V58** • Hari kerja pada tabel awal hanya riwayat perencanaan R04. Baseline estimasi R07 belum dapat disahkan sebelum kondisi empat anomali, inventaris data dan kapasitas kerja tersedia. Kekosongan ini menahan pengesahan estimasi, bukan pekerjaan lokal yang sudah diizinkan. Tinjau baseline setelah Tahap 00 dan pemetaan Tahap 02.

### Lembar estimasi per paket pekerjaan

| Paket | Hal yang perlu diukur |
|---|---|
| Stabilisasi dan fondasi | Jumlah integrasi, baris ambigu, migrasi, ketergantungan dan kebutuhan pemulihan. |
| Mandat, website dan portal | Banyaknya alur berbeda, tampilan, tema, peran, status layanan dan format lama yang harus dipertahankan. |
| Keuangan dan data | Kesiapan aturan lokal, saldo awal, pengecualian, pencocokan, privasi dan bukti audit. |
| Mutu dan penerimaan | Jumlah perangkat, lingkungan, penguji, latihan pengurus, waktu koreksi, uji ulang dan serah terima. |

Untuk setiap paket, catat ID kebutuhan, asumsi, hasil minimum, estimasi rendah, wajar dan tinggi dalam hari-orang, pemilik dan dependensi. Pisahkan waktu tunggu SK, penyedia, aset dan keputusan biaya dari usaha teknis. Susun urutan dependensi, periksa kapasitas tim dan minta pemilik mengesahkan jadwal serta batas pekerjaan.

Lembar pengisian rinci per tahap, register sumber dan penghambat estimasi ada pada [template V58](16-template-estimasi-v58.md). Templat tidak menetapkan angka sampai inventaris dan kapasitas tim dapat dibuktikan.

### Bila lingkup berubah

Pilih usulan yang benar-benar diperlukan untuk keselamatan, validitas data atau tercapainya tujuan pilot. Catat dampak pada dokumen induk dan ID uji sebelum diizinkan. Pekerjaan tambahan yang belum dipilih dicatat sebagai usulan tertunda.

> **Status saat ini** • Pengembangan lokal dengan akun demo dan data sintetis telah disetujui dan sedang berjalan. V59 mengamankan mandat akun yang sudah ada. State model V60 sintetis lulus enam cek lifecycle, termasuk identitas nonaktif, persetujuan independen, validasi klaim fixture, keunikan identitas, pengulangan idempoten dan pencabutan sesi. V60 belum mengintegrasikan Google Sign-In; produksi tetap tertahan sampai Client ID, origin/redirect dan verifikasi token server dari backend terpilih siap diuji. Keputusan organisasi, uji eksternal, migrasi, layanan, biaya dan produksi yang belum disetujui tetap ditahan. V58 belum dapat disahkan sampai sumber data, kapasitas tim dan harga bertanggal tersedia.

## Lembar review untuk pengurus

Tinjau F01–F57, V01–V60, matriks jabatan, data, kontrol UX dan SEC, batas keuangan dan fitur pilot. Tandai keputusan pada lembar Persetujuan.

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

- [x] Setujui Revisi 07 sebagai acuan kerja lokal.
- [x] Berikan izin coding lokal Tahap 00 dengan akun demo dan data sintetis.
- [x] Izinkan kelanjutan revisi lokal tanpa persetujuan per langkah.
- [x] Terima bukti regresi tenant terbaru: `npm run build:gas`, audit referensi publik, 23 suite superadmin dan 42 E2E lulus setelah perubahan isolasi ID tugas kesehatan publik. Audit tautan/media portal demo juga selesai dengan 0 temuan internal dan 0 URL eksternal untuk tinjauan manual. Bukti tetap lokal/sintetis; belum mengesahkan Tahap 02 atau layanan produksi.

**Halaman, ID dan catatan** .................................................................................

.................................................................................................................................

**Peninjau dan tanggal** .......................................................................................

> Izin lokal tercatat pada checklist R07. Izin tersebut tidak mencakup DNS, akun penyedia, migrasi nyata atau rilis produksi. P04–P13 tetap memerlukan keputusan tersendiri.
