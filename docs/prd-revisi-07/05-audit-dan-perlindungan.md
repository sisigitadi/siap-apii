# Audit dan perlindungan

## Audit integrasi dan batas bukti

**Sumber** • Riwayat revisi lokal, catatan kontrol publik, simulasi terdahulu dan pemeriksaan sumber pada proyek. Daftar ini tidak menyatakan kondisi server produksi. Hasil lama tidak mengisi kolom kelulusan Revisi 07.

### Perubahan lokal yang wajib diuji ulang

| Jalur | Perbaikan yang dicatat | Bukti yang harus dikumpulkan |
|---|---|---|
| Agenda → presensi | Daftar peserta dibatasi peran dan wilayah. | Petugas yang sah melihat judul dan kontak yang benar. Publik tidak menerima daftar. |
| KTA → antrean | Status diperiksa sebelum menerima berkas. | Saat ditutup, tidak ada berkas yatim atau pengajuan baru. |
| Donasi dan transparansi | Sakelar dipisahkan dengan dukungan konfigurasi lama. | Uji empat kombinasi dan satu konfigurasi lama pada halaman serta API. |
| Warta dan agenda | Jalur agenda dan konfigurasi tetap tersedia saat Warta mati. | Nonaktifkan satu kanal lalu buka ulang alamat langsung kedua kanal. |
| Batas formulir | Batas bersama per jenis formulir melengkapi pembatasan kiriman. | Kiriman berlebih tertahan tanpa menutup seluruh layanan lain. |

**Riwayat uji sebelumnya** • Catatan proyek memuat 23/23 pemeriksaan Superadmin, 24/24 integrasi dan 31 langkah bukti peramban. Pemeriksaan modul terdahulu mencakup 17/17 modul. Angka itu berasal dari lingkup lama. Versi, tanggal, lingkungan dan bukti perlu dicatat ulang pada kandidat yang akan ditinjau.

> **Keputusan** • Empat temuan pada halaman berikut masih terbuka. Tahap 00 mengulang simulasi dengan data buatan sebelum serta sesudah perbaikan. Temuan yang tidak dapat diulang perlu penjelasan dan bukti independen.

## Empat anomali yang harus ditutup

| ID • dampak | Pemicu dan hasil terdahulu | Syarat untuk menutup |
| --- | --- | --- |
| AUD-01 • Tinggi | Konfirmasi donasi dikirim ulang setelah koneksi terputus. Dua baris menunggu verifikasi. Ini belum membuktikan saldo bertambah dua kali. | Satu operasi sah per referensi dan satu efek per jenis. Verifikasi sebelum kredit. Jurnal dapat memuat beberapa baris seimbang. |
| AUD-02 • Tinggi | Program dinonaktifkan setelah halaman donasi dibuka. ID program dikosongkan dan konfirmasi menjadi donasi umum tanpa keputusan donatur. | Tolak tanpa mencatat donasi. Jelaskan perubahan tujuan. Jika sudah membayar, arahkan ke klarifikasi terpisah. Tanpa pengalihan otomatis. Pada 00 gunakan kanal lama atau manual. Uji alur V07 di 09. |
| AUD-03 • Tinggi | Urutan 1 dan 1001 berada pada seri dan periode yang sama. Pemotongan tiga digit menghasilkan akhiran 001 yang sama. Risiko nomor dokumen bertabrakan. | Nomor 1, 999, 1000 dan 1001 unik dalam satu seri. Nomor lama utuh. Dua petugas serentak mendapat nomor berbeda. |
| AUD-04 • Sedang | Agenda diterbitkan setelah 101 berita dalam satu wilayah. Hanya 100 rekaman campuran dibaca sebelum kategori disaring. Agenda bisa hilang atau memicu pengambilan data pusat. | Saring sebelum paginasi. Agenda muncul di daftar dan rincian lama pada data uji. Tanpa pengganti DPP pada sumber lokal. URL baru diuji di U10. |

### Lokasi pemeriksaan pada sumber lokal

- **AUD-01** • Keuangan.gs 271–329.
- **AUD-02** • Keuangan.gs 304–315.
- **AUD-03** • Keuangan.gs 126, 380, 514 • Surat.gs 175 • Setup.gs 2294, 2333.
- **AUD-04** • Setup.gs 836–845, 877–894.

Nomor baris merujuk ke folder apps-script pada saat pemeriksaan. Periksa pula batas penomoran empat digit, proses impor, cetak, ekspor dan pencarian. Cakupan tambahan ini merupakan pemeriksaan pencegahan.

**Penanggung jawab** • Tim teknis memperbaiki penyebab. Bendahara menilai AUD-01 dan AUD-02. Sekretaris bersama Bendahara memeriksa seri AUD-03. Humas memeriksa AUD-04. Penguji terpisah mencatat hasil dan bukti.

### Batas audit pada implementasi GAS lokal

`logAudit()` saat ini menambahkan baris ke `Sheet_AuditLogs`, tetapi menangkap kegagalan tulis dan hanya memanggil `Logger.log()`. Pemanggil tidak menerima status gagal; perubahan bisnis yang sudah dilakukan sebelum pencatatan dapat tetap tersimpan tanpa jejak. Selain itu, lembar Google Sheets dapat diubah oleh pemilik atau editor berizin. Karena itu penyimpanan ini **bukan WORM** dan tidak boleh dipakai sebagai bukti tahan-perubahan atau dasar menyatakan kontrol S37 lulus.

Untuk sistem produksi, persetujuan dan efek bisnis harus tersimpan atomik bersama catatan keputusan pada basis data transaksional. Salinan audit independen perlu akses tulis terpisah, retensi terkunci atau mekanisme tamper-evident yang diverifikasi, alarm atas kegagalan tulis, serta uji pemulihan oleh pengawas. Sampai arsitektur dan uji tersebut tersedia, hasil otorisasi sensitif tetap tidak boleh dianggap memenuhi sasaran “tanpa persetujuan efektif yang kehilangan jejak”. Jangan menutupi kegagalan audit dengan mengembalikan sukses.

## Standar keamanan dan perlindungan data

### Aturan minimum untuk rancangan

- Tolak akses yang tidak diizinkan secara eksplisit. Periksa tindakan, mandat, masa berlaku, pemilik objek dan wilayah pada setiap permintaan, termasuk unduhan serta ekspor.
- Wajibkan autentikasi multifaktor untuk akun istimewa pada kedua cara masuk dan verifikasi ulang untuk penggantian rekening serta pemulihan akses. Cabut sesi saat hak atau tautan identitas berubah. Gunakan koneksi terenkripsi, penyimpanan rahasia di server dan pemisahan lingkungan.
- Batasi asal permintaan. Lindungi tindakan berbasis cookie dari pemalsuan permintaan. Validasi masukan, bersihkan konten editor, amankan keluaran HTML dan cegah masukan terbaca sebagai formula saat ekspor.
- Periksa format, ukuran dan isi lampiran di server. Tahan berkas meragukan. Tautan privat harus berumur pendek dan dapat dicabut. Catat akses dan larang penyimpanan bersama untuk respons pribadi.

| Kelas | Akses minimum | Akhir masa simpan yang diusulkan |
| --- | --- | --- |
| Publik | Versi disetujui | Tarik salinan ketika izin berakhir. Arsipkan sumber sesuai mandat. |
| Internal | Tim penugasan | Tinjau saat serah terima. Hapus salinan kerja yang tidak dibutuhkan. |
| Identitas dan KTA | Verifikator | Batasi dokumen mentah sampai verifikasi dan masa keberatan selesai. |
| Kas dan rekening | Petugas keuangan | Pertahankan bukti sesuai jadwal arsip keuangan yang ditetapkan. |
| Kasus sensitif | Petugas kasus | Pisahkan identitas dari isi. Tinjau setelah penutupan kasus. |
| Audit dan cadangan | Pengawas berizin | Batasi perubahan. Rotasi terjadwal setelah masa pemeriksaan. |

Acuan pemeriksaan mencakup [otorisasi transaksi OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html) dan [pemisahan wilayah](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html). Sebelum mengolah data nyata, tetapkan tujuan, dasar pemrosesan, jadwal retensi, penanggung jawab, kanal koreksi serta penghapusan, termasuk salinan cadangan. Tangguhkan pemusnahan bila bukti masih diperlukan.

## Pemantauan, insiden dan pemulihan

**Usulan untuk divalidasi** • RPO menyatakan batas kehilangan perubahan berdasarkan waktu. RTO menyatakan batas waktu memulihkan layanan sejak gangguan. Sasaran ini perlu dibuktikan melalui latihan.

| Data | RPO | RTO | Bukti |
|---|---|---|---|
| Jurnal dan transaksi | 15 menit | 2 jam | Jurnal, bukti transfer, saldo dan antrean cocok kembali sebelum dibuka. |
| Keputusan dan audit | 0 jejak final hilang | 2 jam | Tidak ada persetujuan efektif tanpa jejak. Tahan keputusan bila pencatatan gagal. |
| Konten dan data operasional lain | 24 jam | 4 jam | Versi, media, izin dan pemilik sesuai titik pemulihan yang disepakati. |

### Tanggung jawab saat terjadi gangguan

1. **Deteksi.** Pantau galat, waktu respons, kuota, umur antrean, status cadangan, publikasi tertunda, kegagalan login dan selisih per wilayah. Tampilkan pengukuran terakhir. Data tidak tersedia tidak boleh terbaca sehat atau nol.
2. **Batasi.** Admin mengisolasi operasi terdampak, menghentikan penulisan dan mencabut akses berisiko. Lindungi bukti dan laporkan kepada penanggung jawab DPP serta DPW terdampak. Tentukan kebutuhan pemberitahuan sesuai prosedur yang ditetapkan.
3. **Pulihkan.** Gunakan salinan terpisah yang terlindungi. Cocokkan perubahan setelah cadangan, tinjau akses dan uji satu wilayah tanpa mengubah wilayah lain. Bendahara menandatangani hasil kas dan pengawas meninjau jejak keputusan.
4. **Buka bertahap.** Catat waktu pemulihan aktual, selisih, persetujuan membuka layanan, akar penyebab dan jadwal tindak lanjut. Bila target gagal, tahan rilis terkait dan tinjau pilihan penyimpanan.

> **Hentikan rilis** bila kontrol wajib bab 08 belum lulus atau ada akses tanpa izin, hilangnya rekaman, salah tujuan dana, selisih kas, persetujuan tanpa jejak atau masalah kritis dan tinggi yang belum selesai.

## Kendali aset dan akses darurat

### Register aset digital yayasan

Sekretariat DPP mencatat nama pemilik resmi, fungsi, penyedia, akun organisasi, dua pengelola berbeda, jalur pemulihan, tanggal perpanjangan, plafon biaya, lokasi bukti dan tanggal uji pemulihan. Gunakan akun individual dengan mandat. Simpan rahasia di penyimpanan khusus yang dipisahkan dari register.

| Kelompok | Bukti kendali yang harus tersedia |
|---|---|
| Domain, DNS dan email | Akses pemilik organisasi, kontak pemulihan independen, catatan zona dan pemberitahuan jatuh tempo. |
| Kode dan aplikasi | Repositori, versi, prosedur membangun ulang, dependensi, lisensi, akun rilis dan daftar integrasi. |
| Data dan layanan | Wilayah penyimpanan, kewenangan ekspor, cadangan terpisah, rencana keluar dan kontak pemulihan penyedia. |

### Superadmin tidak tersedia

1. Ketua atau pejabat yang ditunjuk melaporkan kehilangan akses, pengunduran diri, wafat atau ketidakmampuan bertugas. Pengawas memeriksa bukti dan menghubungi jalur cadangan.
2. Dua orang berwenang yang berbeda mengesahkan pemulihan sesuai aturan yayasan. Tetapkan penerima, tindakan yang boleh dilakukan, waktu habis dan nomor keputusan. Gunakan jalur pemulihan resmi.
3. Cabut sesi lama, amankan kembali faktor login, ganti rahasia yang terdampak dan tinjau perubahan terakhir. Simpan jejak di tempat yang dapat diperiksa secara independen.
4. Pulihkan penanggung jawab tetap, tutup akses sementara, periksa kembali hak dan buat berita acara. Latih dengan akun uji saat pergantian pengelola.

> **K36–K37** • Tidak ada sandi bersama atau jalur masuk rahasia. Pemulihan teknis tidak memberikan hak pengesahan dana atau jabatan organisasi.

## Prosedur sementara dan perlindungan data

### Saat sistem tidak tersedia

Ketua wilayah membuka catatan gangguan bernomor. Sekretaris mengedarkan formulir terbatas dengan ID wilayah, nomor urut, waktu, petugas dan referensi bukti. Gunakan data minimum. Simpan bukti dalam penguasaan petugas berwenang. Tunda pengesahan yang membutuhkan pemeriksaan daring, perubahan rekening dan aktivitas berisiko ganda.

Saat pulih, seorang petugas memasukkan kejadian dengan nomor yang sama. Pemeriksa berbeda mencocokkan bukti, status sebelumnya dan mutasi bank. Karantina konflik atau kiriman tanpa kepastian. Tutup daftar setelah jumlah dan nilai cocok. Cadangkan data, berkas dan sarana pemulihan akses secara terpisah. Catat durasi serta perubahan hilang pada latihan.

### Daftar pemrosesan per kelas

| Kelas | Aturan minimum yang perlu disahkan |
|---|---|
| Anggota dan KTA | Batasi KTP dan identitas pada kebutuhan verifikasi. Sediakan kanal koreksi. Hilangkan salinan setelah tujuan dan batas retensi terpenuhi. |
| Konsultasi, advokasi dan pendampingan mualaf | Batasi petugas per kasus. Lindungi status agama, isi perkara dan bukti. Gunakan ringkasan tersamarkan untuk pengawasan. |
| Foto, video dan publikasi | Catat tujuan, kanal, versi izin, waktu, penanggung jawab dan izin wali untuk anak. Sediakan pencabutan dan penggantian media. |
| Bukti keuangan dan audit | Tetapkan jadwal simpan, penahanan karena pemeriksaan dan pemusnahan terkendali. Catat alasan dan pengesahan. |

Petugas privasi mendokumentasikan dasar pemrosesan, penerima, penyedia, lokasi, masa simpan dan penanganan permintaan per kelas. Jadwalkan penghapusan termasuk pada pemulihan cadangan. Ketika izin ditarik, perbarui sumber, pratinjau dan cache yang dikuasai. Catat permintaan ke pihak luar bila diperlukan.

> **K38–K39** • Tetapkan jadwal, penanggung jawab pemberitahuan insiden dan prosedur hak pemilik data sebelum data nyata digunakan.

## Pusat kendali Superadmin

**Lokasi usulan** • Portal Pengurus → Sistem → Pusat Kendali. Bedakan pengembangan, uji dan produksi dengan tulisan yang jelas. Tampilkan waktu pembaruan, sumber pengukuran dan penanggung jawab. Beri label Simulasi pada angka contoh. Sembunyikan data pribadi dan isi transaksi.

| Panel | Informasi dan tindakan |
|---|---|
| Layanan | Versi aplikasi, API dan skema, waktu respons, tingkat galat, integrasi GAS, antrean gagal, DNS dan masa berlaku sertifikat. Buka prosedur pemulihan. |
| Wilayah | Situs dan portal aktif, status pembekuan, pengguna aktif agregat, kegagalan login serta perubahan hak istimewa yang perlu ditinjau. |
| Kapasitas dan biaya | Penyimpanan, transfer, permintaan, operasi, kuota harian atau bulanan, biaya aktual, proyeksi dan plafon yang disetujui. |
| Pemulihan | Cadangan terakhir, umur salinan, tanggal latihan, hasil rekonsiliasi dan selisih terhadap sasaran RPO dan RTO. |

### Respons terhadap batas pemakaian

- **70%** • Beri tahu pemilik layanan. Periksa tren dan tanggal pengaturan ulang kuota.
- **85%** • Admin meninjau penyebab, menunda tugas berat yang tidak mendesak dan melaporkan perkiraan waktu habis.
- **95%** • Lindungi operasi penting. Batasi pekerjaan tambahan, siapkan jalur manual dan laporkan kepada pengambil keputusan.
- **Habis** • Hentikan operasi yang tidak aman, tampilkan status jujur dan gunakan prosedur sementara. Periksa konsistensi antrean ketika pulih.

Kirim satu pemberitahuan per layanan, lingkungan, periode dan tingkat. Catat penerima, penanganan, eskalasi dan penutupan. Data basi atau hilang memerlukan pemeriksaan tersendiri. Ambang pemakaian berlaku pada kuota teknis. Plafon Rp0 melarang biaya tambahan sejak awal.

> **K55** • Peringatan tidak boleh mengaktifkan paket berbayar. Gunakan simulasi sampai koneksi pemantauan yang relevan diizinkan.

## Pelindungan data dan pemberitahuan insiden

**V19–V20** • Sebelum P09, tetapkan pengendali dan prosesor berdasarkan tanggung jawab aktual, petugas privasi, pemilik data per wilayah, kanal hak subjek data dan pengganti saat berhalangan. Catat tujuan, dasar pemrosesan, data minimum, penerima, retensi dan penilaian risiko. Periksa kebutuhan penilaian dampak serta penunjukan petugas menurut ketentuan yang berlaku.

### Latihan insiden dengan jam simulasi

1. Catat waktu kejadian bila diketahui, waktu deteksi awal, sumber, kelas data dan unit terdampak. Gunakan waktu deteksi sebagai pemicu eskalasi internal segera. Petugas hukum menetapkan tenggat yang berlaku. Jangan menunggu penyelidikan lengkap untuk memulai respons.
2. Isolasi layanan, pertahankan bukti terlindungi dan aktifkan pengganti bila petugas utama tidak menjawab. Lacak jam tersisa. Tentukan data terdampak, kapan dan bagaimana kejadian berlangsung, serta langkah penanganan dan pemulihan.
3. Untuk kegagalan pelindungan data pribadi, siapkan pemberitahuan tertulis paling lambat **3 × 24 jam** kepada subjek data dan lembaga sesuai Pasal 46. Periksa pula kewajiban pemberitahuan kepada masyarakat dalam kondisi tertentu. Catat isi, penerima, waktu dan bukti. Gunakan penerima simulasi selama uji.
4. Nilai dampak sisa, konfirmasi pemulihan, perbaiki proses dan minta peninjau menutup temuan. Pulihnya server tidak mengakhiri kewajiban pemberitahuan.

### Transfer lintas negara

Petakan lokasi utama, replika, lampiran, log, cadangan, subprosesor dan akses bantuan. Untuk transfer lintas negara, periksa tingkat pelindungan setara atau lebih tinggi, lalu pelindungan memadai dan mengikat bila syarat pertama tidak terpenuhi. Bila keduanya tidak terpenuhi, periksa persetujuan sesuai Pasal 56. Simpan keputusan hukum sebelum transfer.

> Acuan [UU 27 Tahun 2022, Pasal 46 dan 56](https://peraturan.bpk.go.id/Download/224884/UU%20Nomor%2027%20Tahun%202022.pdf). Verifikasi prosedur dan pejabat yang berlaku sebelum data nyata digunakan.

## Retensi, ekspor dan pemulihan seluruh sistem

**V26–V29** • Daftar kebijakan mengikat tiap kelas pada bab ini ke tujuan, pemicu waktu, jangka simpan, dasar keputusan, penanggung jawab, status penahanan dan tanggal penghapusan. Pemilik data dan penelaah hukum mengisi durasi resmi sebelum P09. Gunakan waktu dipercepat pada contoh sintetis.

| Pemicu | Penanggung jawab dan hasil |
|---|---|
| Izin publik berakhir | Humas menarik salinan terbit, mencatat permintaan ke pihak luar dan menilai arsip yang sah. |
| Tugas internal selesai | Sekretaris membersihkan salinan kerja setelah masa yang disetujui. |
| Verifikasi dan keberatan berakhir | Verifikator menghapus bukti identitas mentah sesuai jadwal. Pertahankan rujukan minimum yang diperlukan. |
| Periode keuangan berakhir | Bendahara mengikuti masa arsip dan penahanan pemeriksaan. Simpan keputusan pelepasan sebelum pemusnahan. |
| Perkara selesai | Petugas kasus membatasi ulang akses, memisahkan identitas dan menghapus sesuai jadwal. |
| Siklus audit atau cadangan berakhir | Pengawas memeriksa rotasi, daftar penghapusan dan pengecualian yang masih sah. |

### Ekspor dan pemulihan

Hak baca tidak memberikan hak ekspor. Minta tujuan, lingkup, kolom, penerima, waktu berlaku dan persetujuan menurut kelas. Samarkan data sejak sumber. Catat jumlah, pelaku dan unduhan. Uji pencabutan sebelum pengunduhan.

Pulihkan database, berkas, izin, konfigurasi, audit, versi dan antrean di salinan terisolasi. Kembalikan rahasia melalui jalur tersendiri. Terapkan ulang penghapusan, keputusan pencabutan dan status pembekuan sebelum membuka akses. Cocokkan berkas dan jurnal, uji lintas DPW, hitung RPO dan RTO aktual, lalu minta pengesahan.

> Jangan menyimpulkan lampiran pulih dari keberhasilan pemulihan database. Misalnya, [cadangan Supabase](https://supabase.com/docs/guides/platform/backups) tidak mencakup objek Storage. Jadwalkan pemeriksaan salinan media tersendiri.

## Pemeriksaan penghimpunan dan privasi

**F29–F30** • Dua peninjauan berbeda dilakukan sebelum memakai layanan nyata. Masing-masing unit menunjukkan dasar yang berlaku untuk kegiatan dan cakupannya. Dokumen ini tidak menentukan bahwa organisasi otomatis memperoleh izin atau pengecualian.

### Sebelum mengaktifkan kanal donasi

Pejabat hukum mencatat penyelenggara, sifat kegiatan, wilayah, media, penerima, peruntukan, bukti izin atau dasar pengecualian, masa berlaku, kewajiban laporan dan pengganti petugas. Periksa perpanjangan serta pencabutan. Jika dasar belum jelas atau berakhir, hentikan penghimpunan terkait pada formulir, instruksi, alias, QR dan API. Pertahankan klarifikasi pembayaran terdahulu.

### Sebelum P09 dan sebelum perubahan berisiko

Petugas privasi memetakan tujuan, dasar pemrosesan, sumber, penerima, lokasi, pemindahan, masa simpan, kelompok terdampak dan hak subjek. Catat penilaian apakah pemrosesan berpotensi berisiko tinggi. Bila demikian, lengkapi penilaian dampak pelindungan data pribadi, tindakan pengendalian, pemilik, persetujuan dan risiko tersisa. Bila tidak, dokumentasikan alasan serta pemicu evaluasi ulang. Tahan data nyata selama bukti belum lengkap.

### Acuan untuk pemeriksaan ulang

- [Permensos 8 Tahun 2021](https://peraturan.bpk.go.id/Details/217212/permensos-no-8-tahun-2021) tentang pengumpulan uang atau barang beserta [perubahan dalam Permensos 8 Tahun 2024](https://peraturan.bpk.go.id/Details/311984/permensos-no-8-tahun-2024).
- [UU 27 Tahun 2022 tentang Pelindungan Data Pribadi](https://peraturan.bpk.go.id/Download/224884/UU%20Nomor%2027%20Tahun%202022.pdf#page=15), terutama Pasal 34. Periksa pula ketentuan insiden dan transfer bila relevan.

> Periksa kembali aturan dan status dokumen saat keputusan diambil. Checklist hanya menyimpan referensi bukti yang aman.

## Lingkungan, akses dan pemulihan

**F31–F38** • Daftar ini menetapkan pemisahan logis. Tidak perlu membuka layanan, membeli paket atau membuat akun baru untuk menyetujui rancangan.

| Lingkungan | Identitas dan batas |
|---|---|
| Lokal | Akun demo yang ada, data sintetis, tiruan integrasi. P02 terbatas pada 00. |
| Pengembangan bersama | Identitas dan data uji terpisah. Gunakan simulasi lokal selama koneksi luar belum disetujui. |
| Uji penerimaan | Salinan versi kandidat, simulasi pilot dan pengiriman ditahan. Koneksi baru perlu P07, identitas terbatas dan kuota disahkan. |
| Produksi | Identitas pribadi dan mandat aktif. Tanpa demo. Data, DNS dan rilis memiliki keputusan terpisah. |

Pisahkan host, akun, sesi, kunci, data, log, media, cadangan dan tujuan pesan. Daftarkan integrasi, tujuan, informasi yang dikirim, lokasi, pemilik, biaya, pemutusan dan pengganti. Rotasi rahasia dengan bukti pencabutan nilai lama. Jangan menyimpan nilainya di checklist.

- **Pengembang** mendapat akses minimum lewat tiket berjangka. Cabut pada akhir tugas, termasuk sesi, repositori dan akun layanan. Investigasi produksi memakai bukti tersamar, persetujuan dan ruang terbatas. Larang salinan mentah ke pengembangan.
- **Unduhan privat** memeriksa orang, mandat, unit, berkas, sesi, status dan tenggat saat diakses. Batas berlaku eksklusif. Tolak tepat pada tenggat, setelah pencabutan dan saat penerima berbeda.
- **Gangguan ganda** diuji dengan kehilangan penyedia dan akses pengelola secara bersamaan. Pulihkan dari salinan independen melalui dua petugas. Cocokkan hak, saldo, pekerjaan tertunda dan seluruh keputusan final. Target kehilangan jejak final nol. Satu jejak hilang menahan pembukaan walau sasaran waktu tercapai.

## Ponsel terbatas dan perangkat bersama

**F46 dan F49–F53** • Uji skenario ini bersama UX01–UX10 pada situs publik dan portal sesuai hak. Jalankan dengan tema DPP dan contoh tema wilayah. Gunakan konten sintetis yang panjang dan label tindakan yang nyata.

| Kondisi | Bukti yang dicari |
|---|---|
| Android dengan memori kecil | Model, RAM, OS, peramban, jaringan dan waktu sampai tugas bisa dikerjakan. Putus sambungan, hentikan proses dan buka lagi. Periksa status operasi lama. |
| Pembesaran | Pisahkan ukuran teks sistem dari pembesaran browser. Periksa Android dan iOS, label panjang, tombol, pesan salah, dialog, nominal dan nama wilayah. Tidak ada tindakan tertutup. |
| Perangkat dipinjam | Keluar lalu masuk sebagai orang lain. Uji tombol kembali, pratinjau, notifikasi, draf, penyimpanan lokal dan akses berkas. Hapus salinan yang dikelola aplikasi. Jelaskan risiko berkas yang telah disimpan pengguna di luar aplikasi. |
| Panggilan masuk | Berpindah aplikasi sebelum dan sesudah kirim. Draf hanya pulih untuk pemilik, unit serta mandat yang masih sah. Minta masuk ulang bila sesi berakhir. |
| Browser ditutup | Buka kembali dengan identitas benar. Tampilkan status diterima, menunggu atau gagal dari operasi lama. Saat hasil belum pasti, tawarkan pemeriksaan dan bantuan sebelum mengulang. |

**Latihan V47** • Amati lima pengurus nonadmin. Catat durasi positif hingga menemukan tugas dan tenggat serta ada atau tidaknya bantuan. Sedikitnya empat orang harus berhasil mandiri dalam waktu paling lama 15 detik. Kumpulkan kelima hasil. Jika aplikasi gagal berfungsi, perbaiki dan uji ulang terpisah dari pengukuran waktu.

> Catat hambatan, dampak, versi, lingkungan dan rujukan bukti aman. Keberhasilan pada satu perangkat tidak menutup kegagalan perangkat lain.
