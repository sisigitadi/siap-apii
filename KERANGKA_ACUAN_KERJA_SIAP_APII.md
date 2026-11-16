# KERANGKA ACUAN KERJA (KAK) / TERMS OF REFERENCE (TOR)
## PENGEMBANGAN SISTEM INFORMASI & ADMINISTRASI TERPADU (SIAP APII)

**Pemberi Tugas:**  
Yayasan Apologet Islam Indonesia (APII)  
*SK Kemenkumham RI: Nomor AHU-0014970.AH.01.04.Tahun 2023*  
Wilayah Kerja: Dewan Pimpinan Pusat (DPP) & Dewan Pimpinan Wilayah (DPW) Jabodetabek

**Pelaksana Pekerjaan:**  
Sigit Adi Irianto (Freelance Software Engineer)  
Website: [sigitadi.id](https://sigitadi.id) | WhatsApp: [https://wa.me/6281358575678](https://wa.me/6281358575678)

---

### 1. Latar Belakang
Yayasan Apologet Islam Indonesia (APII) adalah lembaga yang bergerak di bidang sosial, kemasyarakatan, dan keagamaan dakwah Islamiah. Dalam rangka mewujudkan tata kelola organisasi yang akuntabel, transparan, dan modern, APII membutuhkan transformasi digital menyeluruh untuk mengintegrasikan proses persuratan resmi, pembukuan keuangan kas *dual-approval*, pelaporan program kerja 7 divisi, penerbitan Kartu Tanda Anggota (KTA) digital, serta publikasi warta maklumat kepada umat.

Sebelumnya, operasional administrasi berjalan secara parsial melalui aplikasi pesan instan WhatsApp dan spreadsheet terpisah. Hal ini berpotensi menimbulkan kendala seperti nomor surat ganda, pencatatan kas tanpa verifikasi bertingkat, kesulitan verifikasi keaslian dokumen di mata publik, serta risiko kebocoran data pribadi pendaftar (KTP/NIK). Oleh karena itu, diperlukan pengembangan Sistem Informasi & Administrasi Terpadu (SIAP APII) berbasis arsitektur awan nir-server (*serverless cloud architecture*) yang efisien, handal, dan berbiaya operasional terukur.

---

### 2. Maksud dan Tujuan

#### 2.1 Maksud
Menyediakan instrumen operasional digital terpadu dwimoda berupa Portal Pengurus (*Private Single Page Application*) dan Portal Publik Adaptif (*Landing Page* & Registrasi Anggota).

#### 2.2 Tujuan Spesifik
1. Menstandarkan tata naskah dinas dan penomoran otomatis surat resmi yayasan dan divisi.
2. Mengamankan tata kelola keuangan melalui mekanisme verifikasi berjenjang (*dual-approval*) kas masuk dan keluar beserta pencetakan kwitansi otomatis.
3. Menyelenggarakan registrasi anggota online dengan proteksi *watermark* otomatis pada dokumen identitas (KTP) sesuai amanat UU Perlindungan Data Pribadi No. 27 Tahun 2022.
4. Memberikan fasilitas verifikasi keabsahan dokumen dan KTA secara instan kepada publik melalui pemindaian kode QR.
5. Mendukung tata kelola multi-tenant terpadu antara Dewan Pimpinan Pusat (DPP) dan Dewan Pimpinan Wilayah (DPW).

---

### 3. Ruang Lingkup Pekerjaan (Scope of Work)

#### 3.1 Portal Pengurus (Private SPA - 9 Modul Utama)
1. **Modul Dashboard & Audit Log:** Ringkasan statistik persuratan, kas, program kerja, dan rekam jejak aktivitas (*tamper-evident audit trail*).
2. **Modul Persuratan:** Penyusun naskah surat dinas *live preview* ukuran A4, penomoran otomatis dinamis, stempel digital, barcode verifikasi, dan ekspor PDF resmi.
3. **Modul Keuangan Kas:** Pencatatan arus kas masuk/keluar, *dual-approval* verifikasi (Bendahara dan Ketua), cetak kwitansi, dan rekonsiliasi kas.
4. **Modul Divisi Kerja:** Pengelolaan program kerja 7 divisi resmi (Humas, Litbang, Sosial Media, Dakwah, Bisnis/Kaderisasi, Hukum, Umum), pengajuan proposal, persetujuan pimpinan, dan pelaporan LPJ.
5. **Modul Keanggotaan & KTA:** Verifikasi berkas pendaftar baru, persetujuan nomor anggota (NIA), penerbitan kartu KTA digital 5 tahun standar DPP.
6. **Modul Redaksi & Publikasi (Mini-CMS):** Pengaturan konten publik (maklumat warta, agenda kegiatan, banner, FAQ, rekening infaq).
7. **Modul Kotak Surat & Disposisi:** Distribusi surat masuk dan instruksi disposisi digital berjenjang.
8. **Modul Vault Arsip Digital:** Penyimpanan dokumen resmi, bukti transfer, dan berkas identitas terenkripsi di Google Drive.
9. **Modul Pengaturan & Master Data:** Manajemen pengguna (8-Role RBAC), hak akses, konfigurasi wilayah tenant (DPP / DPW), dan parameter instansi.

#### 3.2 Portal Publik Adaptif
- Tampilan antarmuka responsif bagi masyarakat umum.
- Portal verifikasi keaslian surat dan status keanggotaan KTA melalui pemindaian QR Code.
- Formulir pendaftaran anggota baru secara mandiri dengan proteksi *client-side watermarking* KTP sebelum berkas diunggah.
- Warta maklumat yayasan, agenda dakwah, direktori wilayah, dan kanal transparansi donasi/infak resmi.

#### 3.3 Mesin Notifikasi & Keandalan
- Integrasi mesin notifikasi dwikanal (Email & WhatsApp).
- Penerapan 5 lapis pengaman keandalan notifikasi (*reliability guards*): sanitasi format E.164, pencegahan duplikasi pengiriman (*idempotency*), pembatasan laju (*rate limiting*), mekanisme antrean retry berkala (*exponential backoff*), dan pencatatan riwayat kegagalan.

---

### 4. Pengadaan & Biaya Infrastruktur Awal (Upfront Cost) - Elaborasi Mendalam

Sebelum sistem dioperasikan secara penuh, yayasan menyediakan alokasi biaya pengadaan langsung untuk infrastruktur riil pihak ketiga untuk periode 1 (satu) tahun pertama. Arsitektur yang dipilih adalah *serverless cloud ecosystem* berbasis Google Workspace dan Cloud CDN global, yang meniadakan kebutuhan server fisik *on-premise* maupun VPS sewa bulanan yang rentan mati listrik dan memakan biaya pemeliharaan tinggi.

Rincian elaborasi komponen infrastruktur awal meliputi:

#### 4.1 Nama Domain Resmi Organisasi (`apologetislamindonesia.org`)
1. **Identitas & Marwah Organisasi Internasional:**  
   Penggunaan domain internasional tingkat atas (TLD) berakhiran **`*.org`** (yaitu **`apologetislamindonesia.org`**) menegaskan posisi yayasan sebagai organisasi nirlaba dakwah ilmiah dan riset yang berwibawa, kredibel, dan diakui secara global.
2. **Arsitektur Multi-Tenant Wildcard DNS:**  
   Sistem DNS dikonfigurasi secara hierarkis dan terpusat dengan dukungan Wildcard DNS, sehingga mampu memetakan subdomain dinamis tanpa biaya pendaftaran domain berulang:
   - **Tingkat Pusat (DPP):** `https://apologetislamindonesia.org` (Portal Publik) dan `https://apologetislamindonesia.org/portal` (Portal Pengurus).
   - **Tingkat Wilayah Perdana (DPW Jabodetabek):** `https://jabodetabek.apologetislamindonesia.org`.
   - **Kesiapan 38 Provinsi se-Indonesia:** Siap menampung aktivasi seluruh DPW provinsi (misal: Riau, Jabar, Jatim, Jateng) secara instan melalui sistem router aplikasi tanpa perubahan konfigurasi DNS server.
3. **Konfigurasi Keamanan Email & Proteksi Reputasi Lembaga:**  
   Penyelarasan penuh catatan DNS untuk otentikasi surat dinas elektronik guna mencegah pemalsuan (*anti-phishing*) dan memastikan surat/notifikasi tidak masuk ke folder *spam*:
   - *SPF (Sender Policy Framework)*: Membatasi server yang berhak mengirim email atas nama yayasan.
   - *DKIM (DomainKeys Identified Mail) 2048-bit*: Memvalidasi tanda tangan kriptografi pada header email resmi.
   - *DMARC (Domain-based Message Authentication, Reporting, and Conformance)*: Menegakkan kebijakan pelaporan dan penolakan (*reject*) atas domain spoofing.
   - *DNSSEC (Domain Name System Security Extensions)*: Mengamankan lookup domain dari manipulasi DNS cache poisoning.

#### 4.2 Web Hosting Global Cloud CDN & Edge Network
1. **Ketersediaan Tinggi (High Availability 99.9% Uptime):**  
   Aplikasi frontend disebarkan (*deployed*) ke jaringan *Edge CDN Global* berkecepatan tinggi, memastikan waktu muat (*page load latency*) sangat rendah (< 200 ms) saat diakses oleh masyarakat maupun pengurus di seluruh pelosok Indonesia.
2. **Enkripsi SSL/TLS Otomatis & Standar Keamanan Web:**  
   Penerapan sertifikat SSL/TLS otomatis grade A dengan protokol mutakhir TLS 1.3 dan HTTP Strict Transport Security (HSTS), menjamin seluruh data yang dikirimkan antara browser pengguna dan sistem terenkripsi penuh dari penyadapan (*man-in-the-middle attack*).
3. **Ketahanan Terhadap Beban Lonjakan (*Anti-DDoS & WAF Protection*):**  
   Infrastruktur CDN dilengkapi *Web Application Firewall* (WAF) dan mitigasi serangan DDoS otomatis, menjaga kestabilan situs publik saat terjadi lonjakan kunjungan tabligh akbar atau publikasi warta maklumat penting.

#### 4.3 Google Workspace Business & Cloud Quotas
1. **Akun Organisasi Resmi & Kolaborasi Terpadu:**  
   Penyediaan akun resmi Google Workspace untuk mendukung ekosistem identitas digital pimpinan dan kesekretariatan yayasan (misal: `sekretariat@apologetislamindonesia.org`, `keuangan@apologetislamindonesia.org`).
2. **Basis Data Enterprise Google Sheets (Relational Spreadsheet DB):**  
   Penggunaan Google Sheets sebagai basis data *serverless* yang memuat 10 sheet master terproteksi hak akses, dilengkapi WORM (*Write-Once-Read-Many*) *Audit Trail* yang tidak dapat dimanipulasi.
3. **Mesin Eksekusi Google Apps Script (GAS) Backend:**  
   Memanfaatkan kuota eksekusi Google Apps Script untuk menjalankan logika bisnis persuratan, *dual-approval* kas, generator naskah dinas, dan API router tanpa perlu mengelola *virtual machine* atau sistem operasi server.
4. **Google Drive Vault Terstruktur 3-Tingkat:**  
   Penyimpanan cloud terenkripsi saat diam (*at-rest* AES-256) dengan hierarki folder terisolasi (DPP Pusat, DPW Wilayah, dan 7 Divisi Kerja), dilengkapi masa retensi tempat sampah pemulihan (*Recycle Bin*) berdurasi 30 hari guna mencegah kehilangan data dokumen legal, nota keuangan, dan foto KTP anggota.

#### 4.4 Klausul Transparansi & Kepemilikan Mutlak Aset (Ownership Clause)
- Seluruh akun langganan domain, hosting CDN, dan Google Workspace didaftarkan dan dimiliki **100% langsung atas nama Yayasan Apologet Islam Indonesia (APII)**, bukan atas nama pribadi pelaksana pekerjaan.
- Pembayaran biaya infrastruktur riil dilakukan secara transparan langsung ke penyedia layanan pihak ketiga atau melalui penggantian dana (*reimbursement*) berbasis bukti invoice resmi.
- Pelaksana pekerjaan hanya bertindak sebagai arsitek konfigurasi teknis awal; hak akses administratif tertinggi (*Master Superadmin*) diserahterimakan seutuhnya kepada yayasan pada saat peluncuran resmi (*Go Live*).

---

### 5. Masa Garansi & Skema Pemeliharaan (Maintenance) - Elaborasi Mendalam

#### 5.1 Durasi Garansi & Masa Berlaku
Masa garansi dan pemeliharaan teknis sistem berlaku selama **1 (satu) tahun penuh (12 bulan)** terhitung sejak tanggal penandatanganan Berita Acara Serah Terima (BAST Final) dan peluncuran resmi (*Go Live*).

#### 5.2 Ruang Lingkup Pemeliharaan Teknis (Scope of Maintenance)
Layanan pemeliharaan mencakup dukungan menyeluruh agar operasional sistem berjalan tanpa henti:
1. **Penanganan Galat & Koreksi Kode (Bug Fixing):**  
   Perbaikan segera terhadap kegagalan fungsi program (*runtime error*), kesalahan kalkulasi kas, anomali penomoran surat, kendala pemindaian QR Code, atau galat antarmuka pada berbagai peramban web (*cross-browser issues*).
2. **Pembaruan Keamanan & Kepatuhan Platform (Security & Platform Patches):**  
   Penyelarasan kode terhadap perubahan runtime Google Apps Script, pembaruan pustaka pihak ketiga, perpanjangan otomatis sertifikat SSL, penutupan potensi celah keamanan (XSS, CSRF, Injection), serta pemantauan berkelanjutan terhadap kepatuhan UU Perlindungan Data Pribadi No. 27 Tahun 2022.
3. **Pengawasan Kesehatan Basis Data & Manajemen Kuota:**  
   Pemantauan volume data Google Sheets, optimasi kecepatan kueri, perapian data log kedaluwarsa, pemantauan kapasitas Google Drive Vault, dan verifikasi integritas cadangan data (*backup*).
4. **Asistensi Teknis & Konsultasi Operasional Berkala:**  
   Layanan bantuan teknis responsif melalui grup WhatsApp resmi bagi Pengurus Harian (BPH DPP dan DPW Jabodetabek) dalam menangani kendala teknis harian.
5. **Penyempurnaan Tampilan & Template Minor:**  
   Penyesuaian tata letak minor, perbaikan redaksional, dan penyesuaian template kop surat atau stempel tanpa merombak arsitektur inti sistem.
6. **Batasan Layanan (Exclusions):**  
   Layanan pemeliharaan rutin tidak mencakup pembuatan modul atau fitur besar baru yang berada di luar cakupan 9 modul KAK/PRD. Penambahan modul baru berskala besar akan disepakati melalui adendum kontrak atau perjanjian terpisah.

#### 5.3 Klasifikasi Insiden & Waktu Tanggap (Service Level Agreement / SLA)
- **Tingkat 1 - Insiden Kritis (Critical / System Down):**  
  *Kondisi:* Seluruh sistem tidak dapat diakses, proses persuratan lumpuh total, atau pencatatan transaksi kas terhenti.  
  *Waktu Tanggap Awal:* Maksimal 2 (dua) jam. Target resolusi teknis: Maksimal 12 jam.
- **Tingkat 2 - Insiden Mayor (Major / Degraded Function):**  
  *Kondisi:* Salah satu modul utama mengalami kendala fungsional, namun modul lain dan portal publik tetap beroperasi.  
  *Waktu Tanggap Awal:* Maksimal 6 (enam) jam. Target resolusi teknis: Maksimal 24 jam.
- **Tingkat 3 - Insiden Minor (Minor / Cosmetic & Inquiries):**  
  *Kondisi:* Kendala visual minor, salah ketik teks statis, atau pertanyaan bantuan teknis operasional.  
  *Waktu Tanggap Awal:* Maksimal 12 jam. Target resolusi: Maksimal 48 jam.

#### 5.4 Skema Pembiayaan, Komitmen Awal, dan Restrukturisasi Termin Penagihan

Untuk menjamin kelancaran implementasi serta ketersediaan anggaran yayasan secara tertib, struktur pembiayaan disusun dengan skema komitmen awal dan penagihan berkala sebagai berikut:

1. **Komitmen Awal (Initial Commitment at Development):**
   - Yayasan mengalokasikan **Subtotal Biaya Infrastruktur Tahun Pertama** sebesar **Rp 6.392.268** (meliputi sewa domain `*.org`, web hosting CDN, dan Google Workspace Business untuk 1 tahun penuh).
   - Ditambah **Subtotal Biaya Pemeliharaan (Maintenance Fee) 3 Bulan di Awal Development** (Bulan ke-1 s.d. Bulan ke-3) sebesar **Rp 3.000.000** (3 bulan x Rp 1.000.000/bulan).
   - Dengan demikian, **TOTAL PEMBAYARAN KOMITMEN AWAL (Infrastruktur 1 Tahun + Maintenance 3 Bulan Awal) adalah Rp 9.392.268**, yang dibayarkan di muka pada saat penandatanganan KAK / dimulainya tahap pengembangan.
   - Pembayaran ini mengunci kepemilikan aset infrastruktur yayasan secara resmi selama 1 tahun penuh dan memastikan asistensi teknis intensif selama masa persiapan, migrasi, hingga stabilisasi awal pasca rilis.

2. **Perubahan Waktu Penagihan Maintenance Fee (Dimulai Bulan Keempat Setelah Go Live):**
   - Karena biaya pemeliharaan untuk 3 (tiga) bulan pertama telah diselesaikan dalam komitmen awal pada fase *development*, maka **penagihan termin pertama biaya pemeliharaan berkala pasca Go Live baru akan ditagihkan pada BULAN KEEMPAT (Bulan ke-4) setelah sistem resmi dinyatakan Go Live!**
   - Sisa biaya pemeliharaan di tahun pertama adalah untuk **9 (sembilan) bulan** (Bulan ke-4 s.d. Bulan ke-12) dengan total nilai **Rp 9.000.000**, yang ditagihkan secara berkala per kuartal (setiap 3 bulan sekali):
     - **Termin I Pasca Go Live (Bulan ke-4 setelah Go Live):** Ditagihkan untuk periode pemeliharaan Bulan ke-4, ke-5, dan ke-6 sebesar **Rp 3.000.000**.
     - **Termin II Pasca Go Live (Bulan ke-7 setelah Go Live):** Ditagihkan untuk periode pemeliharaan Bulan ke-7, ke-8, dan ke-9 sebesar **Rp 3.000.000**.
     - **Termin III Pasca Go Live (Bulan ke-10 setelah Go Live):** Ditagihkan untuk periode penutup pemeliharaan tahun pertama (Bulan ke-10, ke-11, dan ke-12) sebesar **Rp 3.000.000**.

#### 5.5 Tabel Rincian Komponen Biaya & Komitmen Pembayaran

| No | Komponen Pembiayaan | Periode / Keterangan | Estimasi / Nominal (Rp) |
| :---: | :--- | :--- | :---: |
| **I** | **BIAYA PENGADAAN INFRASTRUKTUR TAHUN PERTAMA (UPFRONT COST)** | | |
| 1 | Langganan Domain Resmi Organisasi (`*.org`) & Web Hosting Cloud CDN | Domain internasional `*.org` + Hosting serverless global CDN high-availability 1 tahun penuh dengan sertifikat SSL/TLS aktif | Rp 3.330.000 |
| 2 | Langganan Google Workspace Business | Akun resmi organisasi `@apologetislamindonesia.org` 1 tahun, kuota Google Apps Script API, Google Sheets DB, dan penyimpanan Google Drive Vault | Rp 3.062.268 |
| | **Subtotal Biaya Infrastruktur Tahun Pertama** | **Alokasi Pihak Ketiga (1 Tahun Penuh)** | **Rp 6.392.268** |
| **II** | **BIAYA PEMELIHARAAN (MAINTENANCE FEE) 3 BULAN DI AWAL DEVELOPMENT** | | |
| 3 | Biaya Pemeliharaan 3 Bulan Awal (Fase Development & Garansi Awal) | Asistensi teknis intensif, pengawalan setup, dan pemeliharaan awal (3 bulan x Rp 1.000.000) | Rp 3.000.000 |
| | **Subtotal Biaya Pemeliharaan 3 Bulan di Awal Development** | **Alokasi 3 Bulan Pertama** | **Rp 3.000.000** |
| | **TOTAL PEMBAYARAN KOMITMEN AWAL (Infrastruktur 1 Thn + Maintenance 3 Bln Awal)** | **Total yang Dibayarkan di Muka pada Awal Pengembangan** | **Rp 9.392.268** |
| **III**| **SISA BIAYA PEMELIHARAAN TAHUN PERTAMA (DITAGIHKAN PASCA GO LIVE)** | | |
| 4 | Biaya Pemeliharaan Sisa 9 Bulan (Bulan ke-4 s.d. Bulan ke-12) | Pemeliharaan sistem, penanganan bug, pembaruan keamanan, dan dukungan SLA.<br/>*Penagihan termin pertama pasca Go Live dimulai pada **Bulan ke-4 setelah Go Live** (Termin I: Bln 4-6 @Rp 3jt, Termin II: Bln 7-9 @Rp 3jt, Termin III: Bln 10-12 @Rp 3jt)* | Rp 9.000.000 |
| | **Subtotal Sisa Biaya Pemeliharaan Pasca Go Live (9 Bulan)** | **Ditagihkan Berkala per Kuartal Mulai Bulan ke-4** | **Rp 9.000.000** |
| | **TOTAL KESELURUHAN BIAYA TAHUN PERTAMA (I + II + III)** | **Infrastruktur 1 Tahun Penuh + Maintenance Penuh 12 Bulan** | **Rp 18.392.268** |

*Catatan Anggaran:*
- Biaya Pemeliharaan Penuh 12 Bulan adalah Rp 12.000.000 (Rp 3.000.000 dibayar di awal development + Rp 9.000.000 dibayar bertahap mulai bulan ke-4 setelah go live).
- Total Keseluruhan Biaya Tahun Pertama tetap konsisten sebesar **Rp 18.392.268**, memberikan kepastian finansial bagi yayasan dengan rincian kewajiban awal yang jelas dan jadwal penagihan berkala yang terencana.

---

### 6. Jadwal & Roadmap Implementasi (Durasi 4 Minggu) - Elaborasi Mendalam

Pengembangan SIAP APII dilaksanakan dengan metodologi *Rapid Agile Prototyping* terukur selama **4 (empat) minggu penuh**, terbagi ke dalam 3 tahap implementasi terpadu:

```
[ Minggu 1: Setup & Data Core ] -> [ Minggu 2: Dwi-Portal & Logika ] -> [ Minggu 3: Migrasi & UAT ] -> [ Minggu 4: Bimtek & Go Live ]
```

#### 6.1 Tahap I: Persiapan Fondasi, Arsitektur Basis Data, & Pengembangan Inti (Minggu ke-1 & Minggu ke-2)

##### A. Minggu ke-1: Fondasi Infrastruktur, Arsitektur Basis Data, & Keamanan Backend
1. **Setup Repositori & Pipeline Build:**  
   Inisialisasi repositori Git resmi organisasi Yayasan APII dengan struktur direktori terstandar, skrip pengujian otomatis, dan pipeline deployment ke CDN.
2. **Penyediaan Domain & Konfigurasi DNS:**  
   Pendaftaran domain resmi `apologetislamindonesia.org`, konfigurasi Edge DNS, DNSSEC, dan aktivasi sertifikat SSL/TLS.
3. **Provisioning Google Workspace & Google Sheets Database:**  
   Penyusunan 10 sheet master relasional (`Sheet_Users`, `Sheet_SuratKeluar`, `Sheet_SuratMasuk`, `Sheet_Kas`, `Sheet_Disposisi`, `Sheet_Proker`, `Sheet_KTA`, `Sheet_Advokasi`, `Sheet_Muallaf`, `Sheet_Maktabah`, `Sheet_Settings_Audit`, `Sheet_Sessions`, `Sheet_AuditLogs`) dengan proteksi kolom dan UUID unik.
4. **Pengembangan Mesin Backend Google Apps Script (GAS):**  
   Penyusunan kode router backend (`Code.gs`) untuk melayani transaksi API terproteksi token SHA-256 FIPS 180-4, manajemen otentikasi sesi multi-perangkat (*Sheet_Sessions*), dan mekanisme *WORM Audit Trail* permanen.

##### B. Minggu ke-2: Pengembangan Antarmuka Dwi-Portal & Integrasi Logika Fungsional
1. **Pembangunan 9 Modul Portal Pengurus (Private SPA):**  
   - *Dashboard Eksekutif*: Metrik dinamis dan Action Inbox terpadu.
   - *Persuratan Dinas A4 Live Preview*: Editor naskah dinas, penomoran surat sekuensial otomatis anti-loncat, pembubuhan tanda tangan dan stempel *multiply*, barcode verifikasi, dan ekspor PDF resmi.
   - *Keuangan Kas Syar'i (Dual-Approval)*: Alur verifikasi berjenjang (Bendahara Tahap 1, Ketua Tahap 2), proteksi 4 kantong fiqih kas (*ShariaGuard* anti campur aduk dana Zakat/Wakaf/Infaq/Amil), batas kas tunai (*cash buffer* Rp 2.000.000), dan cetak kwitansi *dual-slip* 2 sisi otomatis.
   - *Program Kerja 7 Divisi*: Form usulan program kerja, RAB, persetujuan bertingkat, dan pelaporan LPJ akuntabel.
   - *Keanggotaan & KTA Digital CR80*: Verifikasi berkas, persetujuan NIA, dan penerbitan KTA digital masa berlaku 5 tahun ber-QR Code.
   - *Kotak Masuk & Disposisi Multi-Divisi*: Pengarsipan surat masuk dan alur disposisi berantai pimpinan ke beberapa divisi kerja sekaligus.
   - *Advokasi LBH APII & Muallaf Care*: Crisis intake advokasi dai dan pencatatan bimbingan syahadat resmi.
   - *Maktabah Dalil & Risalah Musyawarah*: Bank argumen apologetika digital dan notulensi musyawarah digital berparaf pimpinan.
   - *Pengaturan Sistem & 8-Role RBAC*: Manajemen akun pengurus, reset sandi darurat, pemutus sesi seketika pengurus demisioner, fitur *Deadlock Breaker* Superadmin berlabel `SUPERADMIN_OVERRIDE`, dan *Tenant Switcher* 0-detik (DPP Pusat & DPW se-Indonesia).
2. **Pembangunan Portal Publik Adaptif:**  
   Landing page responsif di `apologetislamindonesia.org` dan `jabodetabek.apologetislamindonesia.org`, formulir pendaftaran anggota mandiri dengan *client-side watermark* KTP otomatis ("VERIFIKASI KTA APII - AMAN UU PDP") sebelum foto terunggah, pusat verifikasi QR keabsahan dokumen/KTA, dan kanal infaq resmi.
3. **Integrasi Mesin Notifikasi Estafet WhatsApp Cerdas (*Smart Relay*):**  
   Pemasangan Action Card WhatsApp pada 20 titik aksi pengurus dengan 5 lapis pengaman keandalan (*E.164 sanitization, idempotency, rate limiting, exponential backoff, failure logging*).
4. **Pengujian Kode Internal (Unit & Component Test):**  
   Eksekusi 22 test suite otomatis untuk memvalidasi logika penanggalan `dd-mm-yyyy`, sinkronisasi API, RBAC, dan gerbang anti-slop.

#### 6.2 Tahap II: Migrasi Data Eksisting, Audit Keamanan, & Uji Terima Pengguna / UAT (Minggu ke-3)
1. **Migrasi & Penyelarasan Data Eksisting:**  
   - Penarikan, pembersihan (*data cleansing*), dan migrasi data anggota eksisting, buku kas lama, inventaris aset, dan riwayat surat masuk/keluar ke dalam Google Sheets terstruktur.
   - Validasi integritas saldo awal 4 kantong fiqih kas dan pemastian tidak ada data ganda.
2. **Pelaksanaan Uji Terima Pengguna (User Acceptance Testing - UAT):**  
   - Pengujian terpandu bersama perwakilan Pengurus Harian (Ketua Umum, Sekretaris Umum, Bendahara Umum, dan Ketua Divisi).
   - Pengujian skenario persuratan dinas lengkap dari draf hingga scan QR publik.
   - Pengujian skenario pencairan kas keluar *dual-approval* dan penolakan otomatis *ShariaGuard* saat pengajuan kas zakat menyalahi asnaf.
   - Pengujian skenario eksekusi *Deadlock Breaker* oleh Superadmin saat terjadi kebuntuan darurat.
3. **Pengujian Keamanan & Ketahanan Beban:**  
   - Verifikasi perlindungan data pribadi (UU PDP No. 27/2022) pada dokumen KTP pendaftar.
   - Pengujian performa muat halaman di bawah koneksi seluler 3G/4G.
4. **Penyempurnaan & Perbaikan Bug (Bug Fixing):**  
   Penyelesaian seluruh catatan temuan, koreksi penomoran, atau penyelarasan antarmuka berdasarkan umpan balik resmi UAT.

#### 6.3 Tahap III: Pelatihan Pengguna, Alih Kredensial, & Peluncuran Resmi / Go Live (Minggu ke-4)
1. **Bimbingan Teknis (Bimtek) & Pelatihan Personalia Berdasarkan Peran (Role-Based Training):**  
   - *Sesi Pimpinan (Ketua Umum DPP & Ketua DPW)*: Pengoperasian Dashboard Eksekutif, Action Inbox, pengesahan naskah surat dinas, otorisasi kas keluar tahap 2, disposisi surat masuk, dan pengesahan KTA.
   - *Sesi Administrasi (Sekretaris Umum & Sekretaris DPW)*: Pengoperasian meja persuratan dinas live preview A4, buku agenda digital surat masuk, draf rekomendasi disposisi, verifikasi berkas identitas pendaftar anggota, dan manajemen Drive Vault.
   - *Sesi Keuangan (Bendahara Umum & Bendahara DPW)*: Pengoperasian buku kas mutasi 4 kantong syar'i, verifikasi nota belanja tahap 1, pencatatan BKM donasi, pencairan BKK, cetak kwitansi *dual-slip*, dan penutupan buku bulanan otomatis format PSAK 409.
   - *Sesi Sektoral (Para Ketua & Anggota Divisi)*: Pengajuan proposal kegiatan, permohonan dana bertahap, pelaporan LPJ realisasi kegiatan, presensi digital scan QR KTA acara tabligh akbar/kajian, dan pelacakan QR aset logistik.
   - *Sesi Pengawasan (Dewan Pembina & Dewan Pengawas)*: Akses dasbor makro statistik dakwah, tabel audit log forensik WORM, dan rekonsiliasi kas *read-only*.
2. **Penyerahan Dokumentasi Lengkap:**  
   Penyerahan Buku Panduan Operasional (*User Manual*), Dokumen Standar Operasional Prosedur (SOP) Digital, dan Panduan Eksekutif & Penjelasan Sistem SIAP APII.
3. **Alih Kredensial Master & Penandatanganan BAST Final:**  
   - Penyerahan seluruh kredensial master akun Google Workspace Superadmin, domain registrar, hosting CDN, dan repositori Git kepada Dewan Pembina / Pengurus Harian dalam amplop bersegel dan terenkripsi.
   - Penandatanganan resmi Berita Acara Serah Terima (BAST Final).
4. **Peluncuran Resmi (Go Live):**  
   - Pengalihan status sistem ke tahap produksi penuh pada domain `apologetislamindonesia.org` dan `jabodetabek.apologetislamindonesia.org`.
   - Sosialisasi publik tautan pendaftaran anggota dan kanal warta maklumat resmi yayasan.
   - Inisiasi masa garansi 12 bulan (dengan penagihan termin maintenance fee berikutnya jatuh tempo pada Bulan ke-4 setelah Go Live).

---

### 7. Hasil Kerja (Deliverables) - Elaborasi Mendalam

Sebagai wujud pertanggungjawaban profesional rekayasa perangkat lunak, pelaksana pekerjaan menyerahkan hasil kerja berwujud (*tangible deliverables*) dengan spesifikasi teknis dan kriteria penerimaan resmi:

#### 7.1 Kode Sumber Lengkap (Complete Source Code) & Repositori Git Resmi
1. **Repositori Git Resmi Organisasi:**  
   Seluruh berkas kode sumber aplikasi terstruktur bersih (*clean code*), modular, dan terdokumentasi lengkap, tersimpan di repositori Git resmi organisasi Yayasan APII.
2. **Cakupan Komponen Kode:**  
   - *Frontend SPA*: Kode antarmuka responsif tanpa framework berat yang membebani browser, modul styling Tailwind CSS, tipografi Inter berwibawa, dan komponen interaktif dinamis.
   - *Backend Google Apps Script*: Modul backend modular terkompilasi (`dist_Code.gs`), router API terenkripsi SHA-256, handler sesi multi-perangkat, dan engine penomoran dinas otomatis.
   - *Automated Test Suites*: 22 skenario pengujian otomatis (*unit test*, integrasi API, validasi penanggalan, dan uji keandalan) yang dapat dijalankan secara mandiri melalui perintah `npm test`.
3. **Hak Kepemilikan Penuh (100% Owned by Yayasan APII):**  
   Hak kekayaan intelektual atas kode sumber yang dikembangkan diserahkan seutuhnya kepada yayasan tanpa royalti tersembunyi.

#### 7.2 Aplikasi Web SIAP APII Aktif di Domain Produksi (`*.org`)
1. **Portal Publik Adaptif (`https://apologetislamindonesia.org`):**  
   Situs publik berkecepatan tinggi yang memuat warta maklumat dakwah, kalender kegiatan, formulir pendaftaran anggota ber-watermark KTP otomatis, pusat verifikasi QR Code surat/KTA publik, dan kanal transparansi donasi/infak resmi.
2. **Portal Pengurus Private SPA (`https://apologetislamindonesia.org/portal`):**  
   Aplikasi internal pengurus yang memuat 9 modul operasional terpadu, terlindungi autentikasi sesi aman, mendukung *Tenant Switcher* instan 0-detik antara DPP Pusat dan DPW wilayah, serta menerapkan matriks 8-Role RBAC yang ketat.
3. **Subdomain Wilayah Perdana (`https://jabodetabek.apologetislamindonesia.org`):**  
   Portal adaptif tingkat wilayah untuk DPW Jabodetabek dengan kustomisasi konten lokal seragam nasional.
4. **Kepatuhan Mutlak Keamanan Web & Sertifikat SSL/TLS Aktif:**  
   Penerapan protokol HTTPS penuh dengan enkripsi TLS 1.3, anti-DDoS, PWA Ready (dapat dipasang di layar utama smartphone Android/iPhone), dan nol galat *cross-site scripting*.

#### 7.3 Ekosistem Basis Data & Penyimpanan Google Workspace Terintegrasi
1. **Basis Data Master Google Sheets (10 Sheet Terintegrasi):**  
   Tabel data terstruktur mencakup master pengguna, persuratan, buku kas 4 kantong syar'i, disposisi, program kerja, KTA anggota, advokasi, muallaf, maktabah, master pengaturan, data sesi aktif, dan tabel WORM audit trail log permanen.
2. **Google Drive Vault 3-Tingkat Terenkripsi:**  
   Struktur folder penyimpanan cloud terorganisir rapi (Folder DPP Nasional, Folder DPW Wilayah, dan Folder 7 Divisi Kerja) untuk mengamankan naskah dinas PDF, nota belanja kas keluar, berkas perkara hukum LBH, dan arsip foto KTP ber-watermark dengan retensi pemulihan 30 hari.

#### 7.4 Lembar Pengujian & Berita Acara Uji Terima Pengguna (UAT Sign-off Sheet)
1. **Matriks Pengujian Terverifikasi (UAT Matrix):**  
   Dokumen pengujian menyeluruh yang membuktikan kelulusan 100% fungsi pada seluruh modul utama (persuratan A4 anti-loncat nomor, dual-approval kas keluar dengan ShariaGuard, pendaftaran KTA ber-watermark UU PDP, disposisi berantai multi-divisi, dan eksekusi Deadlock Breaker Superadmin).
2. **Berita Acara UAT Bertanda Tangan:**  
   Lembar pengesahan resmi hasil pengujian yang ditandatangani oleh pimpinan dan perwakilan fungsional Yayasan APII (Ketua, Sekretaris, Bendahara) sebagai bukti keberterimaan sistem.

#### 7.5 Buku Panduan Penggunaan Sistem (User Manual), SOP Dinas, & Panduan Eksekutif
1. **Buku Panduan Operasional (*User Manual*) 8 Peran:**  
   Panduan praktis bergambar langkah-demi-langkah bagi seluruh tingkatan pengurus: Ketua Umum/Wilayah, Sekretaris, Bendahara, Dewan Pembina, Dewan Pengawas, Ketua Divisi, Anggota Lapangan, dan Superadmin.
2. **Standar Operasional Prosedur (SOP) Digital Organisasi:**  
   SOP resmi tata naskah dinas, tata kelola persetujuan kas bertingkat syar'i, penanganan registrasi anggota, dan protokol eksekusi darurat (*Deadlock Breaker*).
3. **Dokumen Panduan Eksekutif & Penjelasan Sistem SIAP APII:**  
   Dokumen resmi komprehensif berformat cetak A4 setebal 14 halaman (dilengkapi 7 diagram alur arsitektur visual dan matriks kewenangan RBAC) untuk jajaran pimpinan tinggi, dewan pembina, dan mitra strategis eksternal.

#### 7.6 Berita Acara Serah Terima (BAST Final) & Dokumen Alih Kredensial Resmi
1. **Berita Acara Serah Terima (BAST Final):**  
   Dokumen hukum pengesahan penyerahan pekerjaan secara tuntas yang ditandatangani oleh Pemberi Tugas (Yayasan APII) dan Pelaksana Pekerjaan.
2. **Dokumen Alih Kredensial Rahasia (*Master Credential Handover Document*):**  
   Berkas terenkripsi dan tersegel resmi yang memuat seluruh akses administratif master: akun Google Workspace Superadmin, kontrol domain registrar, pengaturan CDN/DNS, dan kunci akses repositori Git yang diserahkan seutuhnya kepada dewan pimpinan yayasan.

---

**Jakarta, 14 November 2026**

**Pemberi Tugas:**  
**Yayasan Apologet Islam Indonesia (APII)**  

*(Tanda Tangan & Stempel Resmi)*  
**Ketua Umum DPP APII**  

---

**Pelaksana Pekerjaan:**  

*(Tanda Tangan)*  
**Sigit Adi Irianto**  
*Freelance Software Engineer*  
Website: [sigitadi.id](https://sigitadi.id) | WhatsApp: [0813-5857-5678](https://wa.me/6281358575678)
