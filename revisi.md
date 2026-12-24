# CATATAN REVISI PARIPURNA: PENGATURAN SISTEM, IAM, DEADLOCK BREAKER SUPERADMIN & FORMAT TANGGAL DD-MM-YYYY (SIAP APII v3.0.0)
*Dikelola oleh RetroBOT by Sigit Adi (https://sigitadi.id | 0813-5857-5678)*
*Status: SELESAI DITERAPKAN & TERVERIFIKASI PENUH (11-11-2026)*

---

## 1. Ringkasan Eksekusi & Penyelarasan PRD / Panduan Eksekutif
Sesuai instruksi pengguna dan persetujuan **"OKE TERAPKAN"**, modul Pengaturan Sistem (Workspace 10: `#workspace-sistem`) dan standardisasi format penanggalan telah selesai dikerjakan secara tuntas:

1. **Standardisasi Format Waktu & Penanggalan (`dd-mm-yyyy` & `dd-mm-yyyy HH:mm:ss`)**:
   - Seluruh data seed, form input, tampilan tabel, watermark KTP, KTA digital CR80, dan stempel waktu audit logs telah diselaraskan ke standar baku Indonesia `dd-mm-yyyy` di seluruh layer: `portal/state.js`, `portal/app.js`, `public/app.js`, serta seluruh berkas `apps-script/*.gs`.
   - Menggunakan parser aman `parseDate()` dan `parseDateString_()` guna mencegah bug `NaN` pada runtime JavaScript V8.

2. **Hak Prerogatif Superadmin (Deadlock Breaker)**:
   - PRD Bab 2.3.1 & Panduan Eksekutif Bab 4.D.8: Mengambil alih pengesahan darurat bagi surat dinas keluar, kas keluar (BKK), lembar disposisi, dan KTA anggota yang mandek/terhambat.
   - Modal darurat `#modal-deadlock-breaker` dilengkapi validasi justifikasi darurat minimal 15 karakter, nomor SK referensi, dan persetujuan tanggung jawab hukum.
   - Catatan lama menyebut jejak ini WORM. Review Revisi 07 mengoreksi klaim tersebut: aplikasi menambahkan baris ke Google Sheets, tetapi penulisannya dapat gagal tanpa menggagalkan mutasi dan pemilik/editor dapat mengubah isi lembar. Lihat batas S37 pada PRD Revisi 07.

3. **Master Pengaturan Yayasan & KOP A4 (Live Sync + Diff Audit)**:
   - Form live sync untuk Ketua Umum, Sekretaris Jenderal, Bendahara Umum, KOP A4, nomor kontak, serta Cash Buffer limit (Rp 2.000.000).
   - Setiap modifikasi parameter dicatat riwayat nilai lama vs nilai baru ke `Sheet_Settings_Audit`.

4. **IAM & Manajemen Mandat Pengurus (8-Role RBAC)**:
   - Form CRUD `#modal-user-form` untuk seluruh pengurus.
   - Fitur toggle status **Demisioner / Nonaktif**: Seketika mencabut seluruh izin akses dan memutus otomatis seluruh sesi aktif di semua perangkat.
   - Reset sandi modal `#modal-reset-password` dengan pembuat kata sandi sementara dan template pesan resmi dinas WhatsApp.

5. **Monitoring Sesi Multi-Device (`Sheet_Sessions`)**:
   - Tabel pemantauan gawai aktif (Browser, OS, IP address, waktu login, masa berlaku).
   - Fitur `[Cabut Izin Sesi]` dan `[Cabut Semua Sesi Lain]`.

6. **Master Wilayah Federasi DPW**:
   - Modal registrasi DPW baru (`#modal-wilayah-form`) dengan live sync ke Tenant Switcher federasi.

7. **Zero Browser Alerts**:
   - Menghapus 100% pemanggilan `prompt()` atau `alert()` primitif browser, digantikan dengan modal dialog Tailwind CSS yang elegan, responsif, dan aksesibel.

8. **Kompilasi Backend Google Apps Script**:
   - Seluruh handler baru diintegrasikan di `apps-script/Setup.gs` dan router `apps-script/Code.gs`.
   - Terkompilasi sukses ke `build/dist_Code.gs` (3.194 baris, 121.39 KB).

---

## 2. Hasil Verifikasi Otomatis
- **Test Suite**: `scripts/test-superadmin-suite.mjs`
  - Test 1 (dd-mm-yyyy Date Validation): **PASS**
  - Test 2 (Deadlock Breaker Queue & Override Execution): **PASS**
  - Test 3 (Master Settings & Diff Audit): **PASS**
  - Test 4 (Sessions Monitoring & Revocation): **PASS**
  - Test 5 (IAM Demisioner Toggle & Session Revocation): **PASS**
  - Test 6 (Wilayah DPW Federasi Registration): **PASS**
- **Dev Server**: Berjalan stabil di `http://localhost:3000/portal/` dan `http://localhost:3000/public/`.

---

## 3. Revisi Tambahan: Penulisan Eksplisit Matriks 8-Role RBAC & 18 Roster Resmi
1. **Penulisan Matriks Hak Akses (PRD Bab 2.2)**:
   - Menambahkan 3 mode tampilan di Workspace 10 IAM: `Daftar 18 Akun Pengurus Resmi`, `Matriks Hak Akses 8 Peran RBAC`, dan `Pemisahan Tugas (Segregation of Duties / SoD)`.
   - Menuliskan secara komprehensif seluruh wewenang, batasan ketat, dan ruang kerja bagi 8 peran (`superadmin`, `ketua`, `sekretaris`, `bendahara`, `pembina`, `pengawas`, `ketua_divisi`, `anggota_divisi`).
2. **Penggenapan 18 Akun Pengurus Resmi**:
   - Menambahkan akun ke-18 `USR-018` (`anggota_jabo` / `Ust. Fajar Ramadhan, S.Sos.` - Da'i Lapangan DPW Jabodetabek).
3. **Penyelarasan Modal User Form (`#modal-user-form`)**:
   - Menyelaraskan opsi peran ke 8 role ID baku dan menambahkan selektor otomatis 7 Divisi Kerja Resmi ART Yayasan APII Pasal 16.

---

## 4. Revisi v3.1.0: Pemisahan Publik/Pengurus, Dual-Layer Maps, Login Demo123, Otorisasi Ketua, & Display Mode All-Device
*Status: SELESAI DITERAPKAN & TERVERIFIKASI PENUH (14-11-2026)*

1. **Pembersihan Halaman Publik dari Akses Aplikasi Internal Pengurus**:
   - Menghapus seluruh tautan, tombol, dan rujukan ke aplikasi pengurus di seluruh halaman Layanan Publik (`/` dan `#/*`).
   - Layanan Publik difokuskan 100% untuk layanan umat: profil kelembagaan, pendaftaran KTA gratis, transparansi donasi QRIS, warta maklumat, agenda dakwah, konsultasi akidah, advokasi LBH, dan layanan verifikasi.

2. **Arsitektur Dual-Layer Geospatial Map Hub**:
   - Mengatasi isu tile Google Maps lambat/stuck pada muatan awal peramban dengan arsitektur **Dual-Layer Render**:
     - *Layer 0 (Underlay):* CARTO Voyager / Esri World Imagery + fallback OSM untuk render kilat (<150ms).
     - *Layer 1 (Overlay):* Google Maps Tile (`mt0..mt3.google.com/vt/lyrs=m|y`) yang di-fade-in otomatis saat tile siap.
   - Dilengkapi `ResizeObserver`, sinkronisasi viewport otomatis pada navigasi rute beranda, dan validasi koordinat aman (`lat !== 0 && lng !== 0`).

3. **Gerbang Login Pengurus Mandiri & Password Seragam "Demo123"**:
   - Halaman login mandiri `#portal-login-screen` di aplikasi pengurus (`/portal/`).
   - Standarisasi kata sandi demo seluruh akun pengurus menjadi `"Demo123"` dengan tombol pemilih cepat (quick selector).
   - Fitur toggle sembunyikan/tampilkan kata sandi.
   - Tombol pergantian akun langsung digantikan dengan tombol **Keluar (Logout)** resmi yang membersihkan sesi dan kembali ke layar login tanpa residu.
   - Pergantian akun pengurus via login langsung memperbarui seluruh hak akses, workspace, dan state tanpa jeda/reload.

4. **Penyederhanaan Fitur & Otorisasi Eksekutif Ketua**:
   - Peran `ketua` (`Ketua Umum (DPP) / Ketua DPW`) disederhanakan murni untuk pengawasan eksekutif & otorisasi tingkat akhir.
   - Hak akses workspace dibatasi strictly ke **6 workspace**: `dashboard`, `surat`, `disposisi`, `kas`, `proker`, `keanggotaan`.
   - Modul operasional divisi teknis (`advokasi`, `muallaf`, `maktabah`, `sistem`) disembunyikan dari Ketua.
   - Form pembuatan surat milik Sekretaris `#surat-composer-panel` disembunyikan untuk Ketua, panel pratinjau diperlebar (`lg:col-span-12`), dan judul berganti menjadi **Pengesahan Surat Dinas Resmi (Ketua)** lengkap dengan banner instruksi otorisasi eksekutif.
   - Tombol aksi utama Dashboard disesuaikan menjadi **Pengesahan Surat** dan **Otorisasi Kas Tahap 2**.

5. **Audit & Optimasi Display Mode All-Device (13 Viewport)**:
   - Pengujian live otomatis via Headless Chrome CDP melintasi 13 variasi layar (320px, 360px, 390px, 430px, 844px landscape, 600px, 768px, 820px, 1024px landscape, 1280px, 1366px, 1920px, 2560px) mencakup seluruh 8 rute publik dan 10 workspace portal (247 kombinasi).
   - **Zero Horizontal Overflow:** `H_OVERFLOW_PAGES = 0` (seluruh overflow horizontal pada mobile tereliminasi).
   - **Dynamic Viewport & Safe-Area Insets:** Menggunakan `100dvh` dan `env(safe-area-inset-*)` untuk kenyamanan perangkat berlekuk (notch) atau bilah navigasi gestur.
   - **Standarisasi Touch Target 44×44px:** Seluruh tombol navigasi, select, link footer, form checkbox/radio, dan pin peta memenuhi standar ergonomi sentuh mobile/tablet.
   - **Reflow Responsif 3-State:** Grid ringkasan dashboard, hero CTA, dan topbar drawer bertransisi mulus dari layar ponsel terkecil hingga monitor ultrawide.

---

## 5. Revisi v3.2.0: Fullstack Server-Authoritative (Portal <-> GAS)
*Status: SELESAI DITERAPKAN & TERVERIFIKASI (26-11-2026)*

1. **Integrasi Fullstack Nyata (Server sebagai Sumber Kebenaran):**
   - Ruang Kerja Pengurus (`/portal/`) dan Layanan Publik (`/public/`) disambungkan penuh ke backend Google Apps Script (`apps-script/*.gs`) dan 28 tabel Google Sheets sebagai sumber kebenaran utama.
2. **Pemisahan Ketat Mode Demo vs Mode Server:**
   - `RUNTIME_MODE='demo'` hanya aktif secara eksplisit melalui parameter `?demo=1` (disimpan di `sessionStorage` tab aktif) atau pada host demo terkonfigurasi dengan banner **MODE DEMO** yang jelas. Domain lain berjalan dalam mode `'server'` tanpa fallback diam-diam ke `localStorage`. Bila API tidak tersedia atau gagal jaringan, UI menampilkan status error beserta tombol coba ulang.
3. **Sinkronisasi Server-Authoritative & Kepatuhan UU PDP:**
   - Setiap aksi tulis menunggu respons GAS dengan indikator loading/disabled pada tombol. Penomoran resmi (surat, BKM, BKK, NIA, agenda) diterbitkan server via `LockService` dan dikembalikan penuh ke cache memori lokal. Snapshot basis data tidak pernah disimpan ke `localStorage` pada mode server (hanya token sesi yang disimpan).
4. **Inisialisasi Akun Produksi yang Aman (`setup()` & `seedDevFixtures_()`):**
   - `setup()` hanya membuat 1 akun Superadmin dengan kata sandi acak yang dicetak di log Apps Script dan wajib ganti sandi saat login pertama. Akun pengurus lain dibuat melalui IAM (`saveUser`) dengan sandi sementara yang juga wajib diganti. Akun fixture berpassword tetap (`Demo123`) hanya di-seed oleh `seedDevFixtures_()` pada dev-server atau test harness.
5. **Unggahan Berkas Privat ke Google Drive Vault:**
   - Foto KTP ber-watermark dikompresi di peramban ke WebP (<200KB), foto lain ke WebP (<500KB), dan PDF maksimal 5MB dengan validasi MIME allowlist melalui payload JSON base64. Berkas disimpan privat di Drive Vault dan diakses via aksi server terotentikasi yang memeriksa role serta tenant.
6. **Cakupan Penuh 10 Workspace + Portal Publik Secara Bertahap:**
   - Dikerjakan dalam 3 fase: Fase A (fondasi split, kontrak API, auth server, repo layer), Fase B (surat, disposisi, kas, keanggotaan, portal publik), dan Fase C (proker, advokasi, muallaf, maktabah, dashboard, sistem, serta pembaruan dokumentasi).
7. **Verifikasi Lokal End-to-End & Panduan Deploy Manual:**
   - Verifikasi otomatis dijalankan melalui GAS VM Bridge (`/api` di `dev-server.mjs`) dan rangkaian tes E2E penuh; deployment Web App Apps Script dilakukan manual oleh pemilik sistem mengikuti panduan di `README.md`.
8. **Pemecahan Monolith `portal/app.js` per Workspace:**
   - `portal/app.js` dipecah menjadi shell inti dan modul terpisah di `portal/workspaces/*.js` serta `portal/modules/*.js` tanpa bundler agar modular dan dapat dikerjakan paralel.
9. **Dokumentasi Siklus Hidup Proyek:**
   - Rencana Revisi v3.2.0 dicatat terlebih dahulu di `revisi.md` dan `docs/FULLSTACK_V3.2.md`, lalu pada akhir pengerjaan `README.md`, `prd.md` (Bagian D Log Pembaruan Resmi), dan versi `package.json` (`3.2.0`) diperbarui.

---

## 6. Revisi v3.2.1: Institutional Audit, RBAC Parity, Data Integrity & Mobile Refinement
*Status: SELESAI DITERAPKAN & TERVERIFIKASI PENUH (28-11-2026)*

1. **Panduan Desain Institusional (`DESIGN.md`):**
   - Menetapkan standar visual SIAP APII (`#064E3B` emerald, `#0F172A`/`#F8FAFC`/`#E2E8F0` slate, `#B45309` warm gold), kontras WCAG AA, tap target minimal 44x44px, indikator `:focus-visible`, dan nol em-dash pada UI.
2. **Penyeragaman Identitas, Alamat, dan Kontak Resmi:**
   - Menyeragamkan kontak sekretariat resmi yayasan (`sekretariat@apologetislamindonesia.org`) di seluruh layanan publik, aplikasi pengurus, dokumentasi, dan backend.
   - Menyeragamkan identitas Ketua Umum DPP menjadi **Ustadz Dio Pratama** (monogram `DP`), alamat DPP tunggal di **Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450**, memisahkan nomor Superadmin dari Ketua Umum, dan memperbaiki typo penamaan Yayasan/DPW pada header serta state bawaan.
3. **RBAC Workspace `audit`, 8 Workspace Ketua, dan Penolakan Akses Eksplisit:**
   - Menambahkan `#nav-audit` & `#workspace-audit` khusus `pengawas` dan `pembina`, mengunci `#nav-sistem` hanya untuk `superadmin`, memperluas akses `ketua` menjadi 8 workspace (`+advokasi`, `+maktabah`), menampilkan banner/toast akses ditolak + reset hash URL, serta deep-link fokus (`App.util.consumeFocusTarget`).
4. **Paritas Demo-GAS, Drive Quota Tunggal, dan Kualitas UI Mobile:**
   - Menambahkan badge sumber data permanen di topbar (`Server GAS Aktif` vs `Mode Demo: data tersimpan lokal`), audit navigasi `recordAuditNavigation`, `State.computeDriveQuota()`, `kas.saldoAwal` per tenant, helper `App.util.getDeadlockQueue(user)`, perbaikan kontras `#tab-btn-muallaf` (`bg-[#064E3B] text-white`), `flex-wrap` sub-tab Sistem, `wrapResponsiveTable`, dan collapse sidebar desktop.

---

## 7. Revisi v3.4.0: Continuous Public Scroll, Kontrol Layanan Publik Superadmin & Cip Merek Berbingkai
*Status: SELESAI DITERAPKAN (06-12-2026)*

1. **Layanan Publik Alur Gulir Vertikal Berkelanjutan (*Continuous Scroll*):**
   - Mengubah tampilan publik dari navigasi tab menjadi satu halaman vertikal berkelanjutan (`#sec-beranda` hingga `#sec-kontak`) dengan `IntersectionObserver` scroll-spy, pemuatan bertahap warta/agenda, serta modal detail Warta dan RSVP agar posisi gulir terjaga.
   - Menghapus UI pemilih wilayah (`#public-tenant-select`, `#mobile-tenant-select`) dari halaman publik sementara deteksi wilayah otomatis via subdomain atau parameter `?dpw=` tetap berjalan di latar belakang.
2. **Panel Kontrol Layanan Publik di Menu Sistem Superadmin (`public_config`):**
   - Menambahkan kunci `PUBLIC_SHOW_VERIFIKASI` (bawaan `false`), `PUBLIC_SHOW_PROFIL`, `PUBLIC_SHOW_WARTA`, `PUBLIC_SHOW_AGENDA`, `PUBLIC_SHOW_INFAQ`, `PUBLIC_SHOW_PETA`, `PUBLIC_SHOW_KONSULTASI`, `PUBLIC_SHOW_ADVOKASI`, `PUBLIC_SHOW_KONTAK` (bawaan `true`), `PUBLIC_KTA_STATUS` (`BUKA`, `PENDING`, `TUTUP`), `PUBLIC_KTA_MESSAGE`, dan `PUBLIC_SECTION_COPY` pada `Sheet_Settings` serta penyelarasan mode demo dan server.
   - Mengembalikan `public_config` pada `getPublicContent`, serta menegakkan error code `REGISTRATION_PENDING`, `REGISTRATION_CLOSED` pada `registerMember`, dan `FEATURE_DISABLED` pada `verifyPublic` / `verifyDocument` ketika verifikasi dinonaktifkan.
3. **Cip Merek Berbingkai Terpisah & Pembersihan Naskah Global:**
   - Menerapkan pasangan cip berbingkai terpisah `[SIAP] [APII]` dan `[Sistem Informasi Administrasi Pengurus] [Apologet Islam Indonesia]` di header publik, aplikasi pengurus, dan dokumen panduan HTML.
   - Menghapus seluruh karakter `&` pada penamaan `"Sistem Informasi Administrasi Pengurus"`, membersihkan referensi registrasi lama pada kop dan naskah, menghapus URL domain website yang ditampilkan serta sebutan tautan ruang kerja pengurus di area publik dan dokumentasi, serta memperbarui versi paket ke `3.4.0`.

---

## 8. Revisi v3.5.0: Transformasi Sistem Desain Field Notes (Layanan Publik & Portal Pengurus)
*Status: SELESAI DITERAPKAN & TERVERIFIKASI (12-12-2026)*

### A. Akar Masalah & Tujuan
- Saat ini antarmuka `public/` dan `portal/` masih memadukan sisa tema *Diwan Manuscript* (`#1F4E3D`, `#EFE6D5`, `EB Garamond`, `Source Sans 3`) yang belum seragam dengan [DESIGN.md](DESIGN.md) (*Institutional Emerald* `#064E3B`, `#0F172A`, `#B45309`).
- Tujuan revisi adalah menyelaraskan total tampilan **Layanan Publik (`public/`)** dan **Portal Pengurus (`portal/`)** ke sistem desain **Field Notes** sesuai dokumen rujukan pengguna: sampul Kraft (`#C49A6C`), kertas krim (`#FAF6EC`), tinta pekat (`#1B1712`), aksen oranye stempel (`#9A3412` teks / `#E4572E` non-teks), sudut tegas `0px` (lencana stempel `3px`, pill `999px`), bayangan offset keras, dan keluarga tipografi `Jost` + `Source Serif 4` + `IBM Plex Mono` + `Caveat`.

### B. Pemetaan 2 Ruang Kerja (Satu Keluarga Field Notes)
1. **Layanan Publik (`public/` - Setara Mode Klien):**
   - Header & footer sampul Kraft `#C49A6C` bertepi ganda `3px double #A67C52` dengan teks tinta coklat gelap `#241A0E` (6,66:1 AA) dan `#3A2A18` (5,37:1 AA).
   - Latar halaman kertas krim `#FAF6EC` dengan garis buku tulis biru transparan `rgba(110, 151, 184, 0.36)` tiap `28px` (`--rule-line`).
   - Kartu konten padat `#FAF6EC`, border `1.5px solid #1B1712`, sudut `0px`, tanpa `backdrop-filter` / glassmorphism pada header maupun kartu.
   - Navigasi desktop dan mobile drawer mengadopsi tab border tajam serta aksen oranye stempel `#9A3412` hanya pada CTA dan indikator aktif utama.
2. **Portal Pengurus (`portal/` - Setara Mode Pengembang `.dev-theme`):**
   - Latar area kerja menggunakan **dot-grid coklat arsitek** (`rgba(166, 124, 82, 0.34)` tiap `20px`) di atas kanvas `#FAF6EC`.
   - Pita atas header `4px solid #9A3412`, permukaan topbar/sidebar memakai keluarga Kraft & kertas (`#C49A6C` / `#F2ECDC` / `#FAF6EC`) dengan kontras AA (`#241A0E`, `#1B1712`, `#4A4238`).
   - Tab/menu aktif menggunakan latar tinta `#1B1712` dan teks kertas `#FAF6EC`; lencana mode/jabatan bergaya stempel miring `-2deg`.
   - Kartu antrean prioritas (Action Inbox yang benar-benar memiliki tugas tertunda) ditandai garis kiri `5px` warna aksen `#9A3412`.
   - Panel modal bertepi `2px solid #1B1712` dengan `--shadow-float` (`4px 4px 0 rgba(27, 23, 18, 0.2)`), serta toast berlatar tinta `#1B1712` teks `#FAF6EC` dan garis kiri `4px solid #E4572E`.
   - Warna status seluruh modul memakai 4 kelompok token baku: Sukses (`#EAF3E0` / `#143D17` / `#1E6B2E`), Peringatan (`#FCF1DF` / `#7A4B12` / `#A67C52`), Galat (`#FCEAEA` / `#9A2121` / `#B3261E`), Info (`#E7F2F5` / `#1D5C85` / `#6FA8C9`).

### C. Batasan Identitas & Pengecualian Teknis SIAP APII (Integritas Intelektual)
1. **Kunci Identitas Yayasan APII Tetap Mutlak:** Logo `logo_apii.png`, pasangan cip berbingkai `[SIAP] [APII]` dan `[Sistem Informasi Administrasi Pengurus] [Apologet Islam Indonesia]`, identitas DPP/DPW (Ketua Umum **Ustadz Dio Pratama**, alamat DPP **Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450**, email `sekretariat@apologetislamindonesia.org`), serta nama PWA `SIAP APII` di `manifest.json` (`theme_color: #C49A6C`, `background_color: #FAF6EC`) tetap dipertahankan 100%. Tidak menyalin nama produk, domain (`agency.sigitadi.id`, `glossary.sigitadi.id`), maupun kredit footer Agency Hub.
2. **Tipografi Arab & Dokumen Cetak Resmi:** Tetap memuat font `Amiri` khusus kaligrafi Arab (Basmalah dan Piagam Syahadat). Permukaan cetak `#printable-a4-sheet`, `#kta-print-surface`, `#kwitansi-print-surface`, `#syahadat-print-surface`, `#aset-qr-print-surface`, dan stempel bulat dinas `.stempel-badge` tetap terisolasi pada kertas putih bersih `#FFFFFF` dengan tinta hitam/dokumen resmi (`Times New Roman`, `Arial`, `Calibri`) dan aturan `@media print` bersih tanpa sampul Kraft maupun garis latar.

### D. Konflik & Catatan Anti-Slop (Mode 1: DURING / R-37)
1. **Penggantian `DESIGN.md`:** Dokumen `DESIGN.md` lama (*Institutional Emerald*) akan diganti seluruh token visualnya menjadi spesifikasi **SIAP APII v3.5.0 Field Notes**, sambil mempertahankan klausul aksesibilitas (`min-h-[44px]`, `:focus-visible`, 3-state UI, nol em-dash) dan kunci identitas Yayasan APII.
2. **Animasi `heartBeat` (R-19 Endless Pulses and Loops):** Tidak diadopsi karena animasi berulang tanpa pemicu melanggar R-19 sekaligus merupakan elemen kredit footer Agency Hub. Semua transisi memakai kurva `cubic-bezier(0.22, 1, 0.36, 1)` dengan kepatuhan `@media (prefers-reduced-motion: reduce)`.
3. **Tekstur Latar Buku Tulis `28px` & Dot-Grid `20px` (R-07 Purpose-Gate):** Diadopsi secara terarah sebagai penanda taktil pembeda antara Layanan Publik (buku catatan masyarakat) dan Portal Pengurus (meja kerja administrasi arsitek), sementara kartu tabel/formulir tetap solid `#FAF6EC` agar teks dan angka tidak terganggu garis latar.
4. **Garis Kiri `5px` pada Kartu Antrean (R-01 Purpose-Gate):** Diterapkan khusus pada kartu antrean aksi nyata di Action Inbox (bukan sebagai hiasan seragam di semua kartu).
5. **Nol Em-Dash & Higiene Salinan (R-02):** Seluruh antarmuka dan `DESIGN.md` baru wajib bebas karakter em-dash (`U+2014`).

### E. Daftar Berkas Terdampak
- `DESIGN.md`
- `tailwind.public.config.js`, `tailwind.portal.config.js`
- `public/src.css`, `public/styles.css`, `public/index.html`, `public/manifest.json`, `public/app.js`
- `portal/src.css`, `portal/styles.css`, `portal/index.html`, `portal/manifest.json`, `portal/app.js`, `portal/auth.js`, `portal/repo.js`, `portal/state.js`, `portal/demo/accounts.js`
- Berkas modul & workspace terdampak warna/kelas UI: `portal/workspaces/audit.js`, `portal/workspaces/dashboard.js`, `portal/workspaces/disposisi.js`, `portal/workspaces/keanggotaan.js`, `portal/workspaces/maktabah.js`, `portal/workspaces/muallaf.js`, `portal/workspaces/sistem.js` (serta pemeriksaan silang `portal/modules/*.js`)
- `prd.md` (pembaruan Zona Bawah saja setelah implementasi terverifikasi)

### F. Estimasi Dampak & Risiko
- **Dampak Fungsional:** Nihil terhadap kontrak API GAS, skema 28 tabel Sheets, RBAC 8 peran, Sharia Guard, penomoran sekuensial, maupun alur data server-authoritative.
- **Risiko Utama:** (1) Penurunan kontras teks pada komponen dinamis yang di-render lewat string JS jika ada kelas warna lama tertinggal; (2) Kebocoran garis buku tulis/dot-grid ke dalam pratinjau/cetak A4, KTA CR80, Kwitansi, atau Piagam Syahadat. Mitigasi dilakukan dengan pemetaan token CSS terpusat di `:root`, selektor isolasi cetak, dan audit pasca-build.

### G. Langkah Teknis & Rencana Verifikasi
1. Perbarui `DESIGN.md` dengan spesifikasi lengkap **SIAP APII v3.5.0 Field Notes** (berdasarkan sistem warna, tipografi, bentuk, dan komponen terlampir + batasan identitas APII).
2. Perbarui `tailwind.public.config.js`, `tailwind.portal.config.js`, `public/src.css`, `portal/src.css`, `public/manifest.json`, dan `portal/manifest.json`.
3. Terapkan struktur dan kelas visual Field Notes pada `public/index.html` serta render dinamis `public/app.js`.
4. Terapkan struktur dan kelas visual Field Notes (`.dev-theme` dot-grid, header pita aksen, sidebar Kraft/kertas, tab tinta aktif, modal offset shadow, toast, badge status) pada `portal/index.html` dan seluruh file JS `portal/` terdampak.
5. Jalankan `npm run build:css`, pemindaian statis nol em-dash & token warna lama, serta rangkaian verifikasi proyek (`npm test` / `scripts/test-audit-verification.mjs`). Pengujian visual browser localhost hanya dijalankan bila diizinkan pengguna sesuai protokol RetroBOT Bagian 6.
6. Setelah seluruh pengujian lulus, perbarui Zona Bawah `prd.md` dan bersihkan status draft pada `revisi.md`.

### H. Tambahan v3.5.1: Kit Taktil Meja Kerja Kantor (*Tactile Office Desk Kit*)
*Status: SELESAI DITERAPKAN (12-12-2026)*
- Menambahkan efek visual dan mikro-interaksi taktil bertema meja kerja kantor pada `public/src.css`, `portal/src.css`, `public/index.html`, `portal/index.html`, dan `portal/workspaces/dashboard.js`:
  - **Paku Meja Kerja (`.fn-pinned`, `.fn-pinned-brass`, `.fn-pinned-dual`)** pada kartu antrean tugas (`[data-inbox-id]`), banner desk beranda portal, kartu posko advokasi, serta agenda publik.
  - **Lakban / Masking Tape Robek (`.fn-taped`, `.fn-taped-corners`)** pada kartu saldo kas dashboard, kartu amanah hero publik, banner crowdfunding, dan kartu pilar.
  - **Kertas Distaples Kawat Logam (`.fn-stapled`)** pada panel editor surat keluar, daftar warta publik, kartu konsultasi, dan formulir advokasi.
  - **Kertas Ditempel Lem & Sudut Mengelupas (`.fn-glued`)** pada kartu rekap 4 kantong infaq publik dan statistik anggota.
  - **Klip Kawat Baja (`.fn-paperclip`)** pada daftar kwitansi publik, kartu kas wakaf, dan kartu federasi wilayah.
  - **Penjepit Papan Jalan Kantor (`.fn-clipboard`)** pada layar masuk pengurus dan formulir pendaftaran KTA.
  - **Animasi Sekali Pakai & Tekan Mekanis:** Animasi `fnPinDrop`, `fnTapeStick`, `fnStampThud` (tanpa loop `infinite`), tombol `.shadow-btn` dengan tekan fisik `2px`, kepatuhan `prefers-reduced-motion`, dan penyembunyian penuh di `@media print`.

---

## 9. Revisi v3.6.0: Audit Paripurna & Perbaikan Logika, Workflow, Keamanan, dan UI/UX
*Status: SELESAI & TERVERIFIKASI (12-12-2026)*

1. **Gelombang 1 - Keamanan Kritis & Infrastruktur Deploy:** Menutup celah auth bypass `getPublicAgendaRsvps` (`doGet`), enforcement `must_change_password` pada `doGet`, per-client rate limiting & `public_config` server-side, isolasi IDOR `anggota_divisi` & penghapusan pencocokan nama pada KTP Vault, penguatan `assertAuthorizedWriteWilayah_` (menolak `ALL` pada tulis), `.htaccess` CSP + caching SW/env, pengamanan `vercel.json` (blokir source backend/docs & fix `/verifikasi/`), dan hardening `scripts/dev-server.mjs`.
2. **Gelombang 2 - Integritas Logika, Concurrency & Skema GAS:** Penjagaan transaksi LPJ (`Divisi.gs`) agar tidak mencetak saldo `APPROVED` arbitrer tanpa realisasi/pencairan valid, validasi `VERIFIED_SEKRETARIS` & lock penuh pada `approveAnggotaKetua`, guard `session.divisi` kosong, konsistensi `ShariaGuard`, Cash Buffer & saldo kas mencukupi, pemetaan surat `SE`, sanitasi formula `\n`/JSON, konsistensi timezone `Asia/Jakarta` & `HijriEngine`, serta sinkronisasi `docs/API_CONTRACT.md` + `build/dist_Code.gs`.
3. **Gelombang 3 - Portal Pengurus:** Fix crash `ReferenceError` `getCachedKasList()` di `portal/workspaces/kas.js`, RBAC & token masking parity di `DemoBackend`, pemisahan `homeTenantId` vs `activeTenantId` pada Tenant Switcher, penyelarasan status Action Inbox & Deadlock Queue, isolasi `Sheet_Settings` per wilayah (`TENANT:<wilayah_id>:<KEY>`), deep-link konsultasi Maktabah, filter override Audit Log, guard stempel awal A4, dan metadata cetak dinamis per tenant.
4. **Gelombang 4 - Website Publik:** Re-dispatch `#/verifikasi?token=...` pasca-hidrasi server, implementasi QR ISO/IEC 18004 scannable & QRIS terstandar/jujur, wajib unggah KTP & validasi lengkap pendaftaran anggota, linkage crowdfunding-infaq, sinkronisasi metadata wilayah, serta validasi Agenda/Advokasi.
5. **Gelombang 5 - UI/UX Field Notes v3.5.1, Print, A11y & CI:** Reset `@media print` lintas portal/publik, penyelarasan posisi *Tactile Desk Kit*, penghapusan sisa token emerald/rounded-lg, perbaikan scroll-spy & drawer `inert` resize, tap target `44px`, higiene `&` -> `dan`, perbaikan `Test 23` pada `PANDUAN_EKSEKUTIF_DAN_FITUR_SIAP_APII.md`, pembaruan `sw.js`, penguatan CI, dan pembaruan `prd.md`.
6. **Verifikasi Akhir:** Seluruh suite pengujian terotomatisasi lulus 100% pasca-edit (`23/23 Superadmin Suite`, `24/24 Fullstack E2E`, dan `31 evidence steps Chrome CDP`).

## 10. Revisi integrasi dua arah portal publik dan pengurus

Hasil audit menunjukkan perbedaan aturan antara browser dan Apps Script. Perbaikan meliputi gateway dan handler di `apps-script/`, pembacaan konfigurasi di `portal/` dan tampilan di `public/`.

- [x] Batasi daftar peserta RSVP ke sesi pengurus yang berwenang sesuai wilayah. Selaraskan judul agenda dan WhatsApp di panel presensi.
- [x] Terapkan sakelar pendaftaran KTA sebelum menerima berkas atau membuat antrean.
- [x] Pisahkan akses donasi dan transparansi dengan dukungan pengaturan lama.
- [x] Pisahkan Warta dari Agenda dan pertahankan konfigurasi saat Warta mati.
- [x] Tambahkan batas bersama per jenis formulir untuk melindungi antrean dari lonjakan kiriman.

Build lokal tersedia di `build/dist_Code.gs`. Simulasi Apps Script menggunakan data sementara. Penerapan ke server produksi terpisah dari revisi lokal ini.

## 22 Desember 2026 — Rancangan nasional DPP dan DPW

**Tahap 01 diserahkan untuk review.** Pengguna menyetujui 14 keputusan produk dengan opsi B dan meminta peninjauan sebelum coding. Satu status wilayah dan konfigurasi publik global belum memadai untuk aktivasi terpisah serta pengaturan lokal. Dampak rencana mencakup kedua antarmuka, Apps Script, data, penyimpanan berkas dan routing domain.

- [x] Susun [adendum PRD](docs/review-dpp-dpw/01-prd.md), [arsitektur](docs/review-dpp-dpw/02-arsitektur.md), [lima diagram](docs/review-dpp-dpw/03-diagram.md) dan [roadmap](docs/review-dpp-dpw/04-roadmap.md).
- [ ] Catat hasil tinjauan dan izin memulai pengembangan lokal. Tahap 02 direncanakan mulai dari inventaris serta simulasi pemisahan wilayah di `apps-script/Database.gs`, `Auth.gs`, `Setup.gs`, `Code.gs` dan adaptor portal serta publik.
- [ ] Laksanakan tahap berikutnya sesuai bukti penerimaan pada roadmap setelah ada arahan. Perubahan DNS, migrasi nyata dan rilis produksi memerlukan keputusan tersendiri.

### Draf 02 — Kemandirian sumber dana dan rekening DPW

Pengguna memperjelas bahwa setiap DPW memiliki sumber dana dan rekening sendiri. Rancangan 7C kini menempatkan pengelolaan rekening dan operasi kas pada DPW. DPP tetap dapat memantau laporan. Alur pengesahan rekening oleh dua pengurus lokal merupakan usulan untuk ditinjau.

- [x] Perbarui PRD, model data, alur penerimaan donasi, kriteria migrasi dan uji kemandirian DPW. Tambahkan [diagram keenam tentang alur dana lokal](docs/review-dpp-dpw/diagram/06-dana-lokal.svg).
- [ ] Tinjau draf sebelum coding. Tidak ada perubahan pada rekening, transaksi, data atau konfigurasi aplikasi dalam revisi dokumen ini.

### Draf 03 — Tugas Saya dan tambahan untuk pengurus harian

Pengurus memiliki waktu terbatas dan tingkat kenyamanan menggunakan ponsel yang berbeda. Rancangan memanfaatkan Kotak Masuk Tindakan di `portal/workspaces/dashboard.js` serta pekerjaan yang sudah ada di setiap modul. Anggota menerima tugas pribadi. Ketua, Sekretaris dan Bendahara mendapat satu bagian tambahan sesuai kewenangannya. Admin mempertahankan akses teknis sesuai mandat.

- [x] Perbarui PRD, arsitektur, contoh tampilan ponsel dan skenario uji per jabatan. Pertahankan kemandirian keuangan DPW.
- [ ] Setelah izin pengembangan lokal, petakan sumber tugas pada tahap 02, rancang pengalihan tanggung jawab pada tahap 03 dan hubungkan antrean ke modul terkait. Uji bersama pengurus di tahap 10 dan 11. Estimasi lama perlu ditinjau ulang.

### Lampiran Draf 03 — Hosting dan kecepatan

- [x] Tambahkan [perbandingan paket gratis](docs/review-dpp-dpw/05-hosting.md) untuk Cloudflare, Vercel dan Netlify. Sertakan cPanel bila tersedia, cakupan subdomain, integrasi Apps Script, kuota dan uji ponsel.
- [ ] Bandingkan hasil pada lingkungan uji setelah izin implementasi. Belum ada pendaftaran layanan, penerapan hosting atau perubahan DNS.

## 22 Desember 2026 — PRD induk Revisi 04

- [x] Konsolidasikan arah produk, pendanaan lokal, kemudahan tugas, audit kontrol, arsitektur dan opsi hosting pada [PRD induk](prd.md) dan [PDF](docs/prd-revisi-04/PRD-SIAP-APII-R04.pdf). Draf sebelumnya tetap tersedia untuk riwayat.
- [x] Hubungkan 14 keputusan, 33 kebutuhan, 10 diagram, 18 skenario risiko dan 4 temuan dengan [checklist pengujian](outputs/01a29484-7046-77d1-83cd-6409868dbb19/Checklist-SIAP-APII-R04.xlsx). Seluruh hasil R04 dimulai dari Belum diuji.
- [x] Dahulukan stabilisasi karena pengiriman ulang, pengalihan tujuan donasi, batas digit penomoran dan urutan penyaringan agenda dapat mengganggu integritas. Lokasi terdampak meliputi Keuangan.gs, Surat.gs, Setup.gs serta antarmuka pemanggil. Tidak ada perubahan kode dalam konsolidasi ini.
- [ ] Tinjau dokumen dan catat izin coding secara eksplisit sebelum Tahap 00. Urutan ini menggantikan rencana lama yang langsung menuju Tahap 02.
- [ ] Lampirkan bukti uji lokal, uji terhubung, hasil pilot dan keputusan rilis sesuai tahap masing-masing.

### Revisi 04 — Kepatuhan lintas perangkat dan penguatan sistem

- [x] Tetapkan [matriks perangkat dan syarat rilis](docs/prd-revisi-04/08-matriks-dan-pengujian.md#kepatuhan-wajib-sebelum-rilis) untuk website publik dan portal seluruh wilayah. Ganti pemeriksaan tiga lebar layar dengan pengujian perangkat, aksesibilitas dan alur lengkap.
- [x] Tambahkan UX01–UX10 dan SEC01–SEC10 pada bab 08 dan checklist. Total 75 pemeriksaan. Pertahankan ID dan catatan 55 pemeriksaan awal.
- [ ] Sesudah izin pengembangan, buktikan kepatuhan per perubahan dan pada kandidat rilis. Pembaruan dokumen tidak menyatakan implementasi atau kelulusan.

### Revisi 04 — Rangkap jabatan dengan keputusan pengurus

- [x] Perjelas aturan K18 untuk satu orang dengan beberapa mandat terpisah. Superadmin melaksanakan keputusan resmi sesuai kewenangan pengurus. Kendali dua pihak memeriksa identitas orang meski jabatan atau akun berbeda.
- [x] Selaraskan tata kelola, aturan rekening, arsitektur, roadmap dan checklist U18, S05 serta SEC02.
- [ ] Tinjau mekanisme pengesahan dan verifikasi setelah izin coding. Belum ada perubahan akun atau hak akses.

### Revisi 04 — Login portal dan batas penggunaan demo

- [x] Pertahankan akun demo yang ada selama pengembangan hingga keputusan eksplisit pemilik proyek untuk masuk produksi.
- [x] Dokumentasikan Google Sign-In serta username dan kata sandi pribadi sebagai dua cara masuk ke identitas pengurus yang sama. Selaraskan kontrol UX09, SEC01 dan SEC07.
- [ ] Uji kedua cara masuk di lingkungan terpisah setelah izin coding. Pastikan kredensial dan sesi demo ditolak di produksi sebelum layanan dibuka. Tidak ada perubahan aplikasi, akun, atau konfigurasi login pada revisi dokumen ini.

### Revisi 04 — Tautan pembayaran dan ruang kerja pengurus

- [x] Rancang /donasi untuk bio media sosial serta /qris dan /rekening per wilayah dan peruntukan. Alamat tetap berlaku hanya untuk tujuan semula. Cegah instruksi lama dan pengalihan ke penerima lain.
- [x] Perjelas akses DPP dan DPW pada satu portal berdasarkan pasangan wilayah dan jabatan yang sah. Selaraskan U06, U10, S01 dan S09.
- [ ] Uji tautan, pratinjau, penutupan tujuan dan isolasi ruang kerja sesudah izin coding. Belum ada aktivasi alamat, konfigurasi rekening atau perubahan akses.

### Revisi 04 — Tautan per program, QRIS dan rekening

- [x] Rancang Keuangan → Tautan Donasi untuk membuat dan menyalin URL permanen serta kode pendek per tujuan. Pisahkan daftar umum, detail per tujuan dan pengalihan singkat.
- [x] Dokumentasikan opsi subdomain go, domain singkat yayasan dan integrasi opsional s.id. Perbarui U10, U14, S09 dan S18.
- [ ] Setelah izin coding, uji dua program, dua QRIS dan dua rekening per wilayah termasuk benturan kode dan penutupan tujuan. Belum ada perubahan akun, domain, layanan atau aplikasi.

### Revisi 04 — Gunakan domain yang sudah ada

- [x] Gunakan apologetislamindonesia.org untuk kode pendek DPP dan DPW. Keputusan ini menggantikan usulan awal subdomain go dan integrasi pemendek pihak ketiga. Tidak perlu domain tambahan.
- [x] Satukan pembuatan dan pengelolaan tautan konten serta pembayaran di Portal Pengurus → Manajemen Tautan. Pertahankan pintasan Keuangan → Tautan Donasi. Perbarui U10, S09 dan S18.
- [ ] Setelah izin coding, verifikasi perlindungan rute resmi dan kode wilayah, pengaturan masa aktif, QR tautan serta klik agregat. Belum ada perubahan kode aplikasi, DNS atau tautan publik.

### Revisi 05 — Konsolidasi untuk ditinjau • 22 Desember 2026

- [x] Jadikan [PRD Revisi 05](docs/prd-revisi-05/PRD-SIAP-APII-R05.pdf) acuan tinjauan. Pertahankan Revisi 04, 14 keputusan awal, K01–K33 dan empat temuan audit terbuka.
- [x] Konsolidasikan D01–D12, K34–K57, S19–S30 dan diagram 11–15. Catat pengelolaan anggota, periode, wilayah, keuangan DPW, layanan publik, pemulihan, privasi, arsitektur, biaya dan serah terima.
- [x] Susun [checklist R05](outputs/01a29484-7046-77d1-83cd-6409868dbb19/Checklist-SIAP-APII-R05.xlsx) berisi 111 pemeriksaan dan lembar keputusan, risiko serta persetujuan terpisah. Hasil uji aplikasi belum dinyatakan lulus.
- [ ] Tinjau PRD, koreksi dan tetapkan lingkup awal. Catat persetujuan pemilik proyek.
- [ ] Tunggu izin coding lokal terpisah sebelum Tahap 00. Gunakan data sintetis dan akun demo yang ada. Pertahankan biaya layanan tambahan Rp0 sebelum DP.
- [ ] Sesudah konfirmasi DP dan izin melanjutkan, bandingkan opsi penyedia. Catat keputusan biaya, uji eksternal, migrasi, DNS dan produksi sesuai kewenangan.

### Revisi 06 — Hasil review dan batas pelaksanaan • 22 Desember 2026

- [x] Konsolidasikan V01–V58 serta keputusan terdahulu ke [dokumen induk R06](docs/prd-revisi-06/PRD-SIAP-APII-R06.pdf). Pertahankan arsip R04 dan R05.
- [x] Perinci tanggung jawab SK, konflik jabatan, sesi dan pemulihan, pembukuan, kemandirian dana DPW, siklus publikasi, privasi, kamus data, 18 diagram serta perencanaan kapasitas.
- [x] Susun [checklist R06](outputs/01a29484-7046-77d1-83cd-6409868dbb19/Checklist-SIAP-APII-R06.xlsx) dengan 15 lembar, 177 pemeriksaan dan P01–P13. Kaitkan kebutuhan wajib dengan skenario risiko termasuk S31–S38. Pisahkan status dokumen, pengujian dan izin pelaksanaan.
- [x] Pengguna menyetujui penerapan R07 melalui instruksi "oke terapkan". Instruksi diperlakukan sebagai izin lokal Tahap 00, dengan ruang kerja dan akun demo yang ada.
- [x] Perbaiki idempotensi referensi donasi, tolak tujuan program nonaktif, saring agenda sebelum batas 100 berita dan pertahankan digit nomor surat setelah 999. Hasil build Apps Script lulus.
- [x] Tambahkan pemeriksaan Phase 00 di suite E2E untuk permintaan donasi berulang dan konflik isi, tujuan nonaktif, nomor 999–1001 serta agenda lokal setelah 101 berita.
- [x] `npm test` lulus. Semua 23 tes utama dan 25 tes E2E lulus. Catatan status ini tidak menyatakan deploy, uji layanan luar, atau penerimaan produksi.
- [ ] Peninjau memeriksa bukti Tahap 00 dan menetapkan P03 sebelum perluasan coding lokal. Pertahankan akun demo, data sintetis dan biaya tambahan Rp0.
- [ ] Tinjau kembali estimasi setelah stabilisasi dan inventaris. DP membuka evaluasi setelah izin kelanjutan. Belanja, data nyata, DNS, migrasi, produksi dan ekspansi tetap memerlukan izin tersendiri.

## 22 Desember 2026 • Konsolidasi PRD Revisi 07

- [x] Masukkan seluruh F01–F57 pada halaman 136–147 [PRD R07](docs/prd-revisi-07/PRD-SIAP-APII-R07.pdf). Pertahankan 26 keputusan, K01–K57, V01–V58, S01–S38, empat AUD, sepuluh UX dan sepuluh SEC. [Peta peninjau](docs/prd-revisi-07/README.md) menghubungkan topik dengan halaman.
- [x] Selaraskan definisi satu efek transaksi, penerimaan tanpa formulir, diagram 17, pembatasan kas, persetujuan organisasi, masa berlaku, privasi, empat lingkungan, media dan pengujian lintas perangkat.
- [x] Susun [checklist R07](outputs/01a29484-7046-77d1-83cd-6409868dbb19/Checklist-SIAP-APII-R07.xlsx) dengan 19 lembar, 234 ID dan 419 pasangan uji–tahap. Pisahkan status per putaran dari persetujuan. Pertahankan R06 sebagai arsip.
- [x] Periksa isi dokumen dan lakukan simulasi rumus terpisah dengan data sintetis. Hasil ini tidak mengubah status pengujian aplikasi atau izin proyek.
- [ ] Tinjau P01, usulan prioritas F44, penundaan, daftar keputusan unit, penanggung jawab dan batas tahapan. Tinjau ulang rumus dan izin pada salinan kerja sebelum pengesahan.
- [ ] Tunggu izin P02 secara terpisah. Belum ada coding. Tahap 00 hanya AUD-01–04, U24, U25, U28, S11 dan S13. Akun demo tetap digunakan dengan data sintetis dan biaya tambahan Rp0.
- [ ] Beri keputusan terpisah untuk perluasan, evaluasi pasca-DP, pilihan penyedia, belanja, uji terhubung, pilot, data nyata, DNS, produksi, ekspansi dan serah terima.

## 22 Desember 2026 • Tahap 00 lokal

- [x] Pengguna menyetujui penerapan perbaikan Tahap 00. Gunakan akun demo dan data sintetis di lingkungan lokal.
- [x] AUD-01: ulangi referensi donasi yang sama dan tolak pemakaian kembali dengan nominal berbeda. Server mengembalikan transaksi serta voucher asal untuk pengulangan identik.
- [x] AUD-02: bila program sudah ditarik, kembalikan `CAUSE_UNAVAILABLE` tanpa membuat donasi umum.
- [x] AUD-03: nomor surat memakai seluruh digit setelah 999. Uji seri lokal mencakup 999, 1000 dan 1001.
- [x] AUD-04: saring agenda terbit untuk wilayah tujuan sebelum memotong daftar. Sumber agenda lokal tidak diganti agenda DPP.
- [x] Perluas E2E-22 dan tambahkan E2E-25. Build GAS dan `npm test` berhasil dengan 23 tes suite utama serta 25 tes E2E.
- [ ] Review bukti lokal Tahap 00. P03 tetap dibutuhkan sebelum pengerjaan meluas di luar sembilan ID pengujian yang diizinkan.

## 22 Desember 2026 • Lingkup Tahap 01 dan inventaris awal Tahap 02

- [x] Gunakan keputusan yang telah disetujui sebagai dasar lingkup tahap, DPP dan DPW Jabodetabek sebagai pilot, demo dan data sintetis lokal, serta biaya tambahan Rp0.
- [x] Petakan struktur yang dideklarasikan di Database.gs. Temuan awalnya ada 31 sheet, sementara komentar lama menyebut 28. Komentar jumlah telah diperbaiki.
- [x] Catat empat kandidat data lintas unit atau tanpa wilayah eksplisit, ketidakpastian migrasi, relasi data dan keselamatan lampiran dalam [inventaris awal Tahap 02](docs/prd-revisi-07/02-inventaris-tahap-02.md).
- [ ] Cocokkan deklarasi skema terhadap spreadsheet sumber melalui salinan uji yang berizin. Jangan memakai data produksi sebelum persetujuan yang sesuai.
- [ ] Tuntaskan matriks kolom, pemetaan handler dan hak tenant, percobaan migrasi berulang serta pemulihan sebelum Tahap 02 dinyatakan selesai.

## 22 Desember 2026 • Pemeriksaan kontrol tenant Tahap 02

- [x] Batasi `getSettings` ke Superadmin. Pengaturan sebelumnya mencakup scope tenant dan handler mengembalikannya kepada sesi yang tidak memerlukan akses sistem penuh.
- [x] Filter daftar program donasi berdasarkan wilayah sebelum batas 200 rekaman.
- [x] Tambahkan regresi penolakan akses pengaturan bagi Ketua dan pengambilan program DPW sesudah 201 program DPP.
- [x] Build Apps Script dan `npm test` lulus. Suite mencatat 23 tes utama dan 25 tes E2E.
- [x] Tetapkan audit pengaturan tetap terpusat untuk pengawasan DPP. Entri baru memuat wilayah lewat prefix key `TENANT:<id>:` dan respons mengeluarkan scope terpisah; kunci lama tanpa prefix dipetakan ke DPP.
- [ ] Cocokkan baris historis `Sheet_Settings_Audit` dan konsultasi terhadap salinan workbook berizin.

## 22 Desember 2026 • Penutupan akses lintas wilayah pada tabel warisan

- [x] Pemetaan handler mengonfirmasi verifikasi/pengesahan pendaftar, presensi, peminjaman/pengembalian aset, dan rapat memeriksa wilayah target atau wilayah rekaman sebelum mengubah data.
- [x] Tambahkan `assertLegacyDppScope_` dan batasi daftar/jawaban konsultasi serta riwayat pengaturan ke DPP/Superadmin karena tabelnya belum menyimpan `wilayah_id`.
- [x] Batasi setting berprefix `TENANT:<id>:` di bootstrap ke wilayah sesi; Superadmin tetap dapat memeriksa seluruh konfigurasi.
- [x] Batasi daftar CMS internal ke Superadmin karena isinya mencakup draft dan unpublished, sementara endpoint mutasi CMS memang hanya untuk Superadmin.
- [x] Susun [matriks static endpoint-handler-tabel](docs/prd-revisi-07/03-matriks-endpoint-handler.md) untuk seluruh 76 grup action yang dirutekan.
- [x] Susun [kamus skema statis](docs/prd-revisi-07/04-kamus-skema-statis.md) dari 31 deklarasi tabel; tipe, constraint, dan kondisi workbook tetap ditandai belum diketahui.
- [x] Temukan ketidakselarasan kontrol `PUBLIC_SHOW_*` yang masih global terhadap rancangan situs publik mandiri per DPW; catat sebagai pekerjaan desain implementasi sebelum aktivasi multi-situs.
- [x] Catat batas sementara audit pengaturan DPP-only dan kebutuhan migrasi konsultasi dalam [inventaris Tahap 02](docs/prd-revisi-07/02-inventaris-tahap-02.md).
- [x] Tambahkan regresi otomatis untuk penolakan lintas wilayah dan uji ulang suite: 25 skenario E2E lulus pada build lokal 23 Desember 2026.
- [x] Putuskan audit pengaturan terpusat untuk pengawasan DPP; tenant baru dicatat dalam prefiks kunci. Tidak menambah kolom workbook pada tahap ini.
- [ ] Rekonsiliasi baris konsultasi lama pada salinan workbook berizin.

## 22 Desember 2026 • Kontrol situs publik per wilayah

- [x] Simpan pengaturan non-DPP memakai `TENANT:<id>:`; konfigurasi publik memakai override wilayah lalu fallback ke nilai DPP. Pengaturan lama berbentuk flat dengan kolom wilayah tetap dibaca sebagai override wilayah asal.
- [x] Ikat panel kontrol publik ke scope aktif di Portal Pengurus, termasuk penyimpanan DPP/DPW yang berbeda dan validasi wilayah saat menyimpan.
- [x] Pindahkan pemeriksaan sakelar publik ke resolver wilayah untuk agenda, RSVP, donasi, transparansi, pendaftaran, konsultasi, advokasi, verifikasi dan konten.
- [x] Tambahkan `wilayah_id` pada akhir skema `Sheet_Consultations`; baris lama tanpa wilayah dianggap DPP. Daftar dan jawaban pengurus memeriksa wilayah rekaman.
- [x] Sediakan migrasi terarah `migrateConsultationTenantColumn_()` yang idempoten, memvalidasi sembilan header lama, menolak skema menyimpang, dan hanya menambah header kolom ke-10 tanpa mengubah isi baris lama.
- [x] Sinkronkan snapshot tenant pengaturan portal secara otoritatif dari server agar override yang dihapus tidak tertinggal di cache dan DPW kembali mengikuti fallback DPP.
- [x] Kirim tenant aktif saat memuat atau mengulang muat program donasi publik; endpoint tidak lagi selalu jatuh ke daftar DPP pada situs DPW.
- [x] Tolak slug atau ID wilayah publik yang tidak dikenal/tidak aktif; endpoint konten, agenda, donasi dan transparansi tidak lagi menampilkan data DPP sebagai fallback untuk tenant salah alamat.
- [x] Tolak pengajuan advokasi dan RSVP agenda yang wilayah pemiliknya nonaktif, sekalipun data agenda lama masih tersimpan.
- [x] Selaraskan status izin lokal P01–P03 pada PRD Revisi 07 dan checklist. Pemeriksaan teknis tetap dipisahkan dari izin; perubahan tenant terbaru telah mendapat uji suite lokal.
- [x] Batasi bootstrap konfigurasi ke wilayah sesi bagi pengguna non-Superadmin dan selaraskan fixture konsultasi DPP.
- [x] Perbarui [inventaris Tahap 02](docs/prd-revisi-07/02-inventaris-tahap-02.md), [matriks endpoint](docs/prd-revisi-07/03-matriks-endpoint-handler.md), dan [kamus skema](docs/prd-revisi-07/04-kamus-skema-statis.md).
- [x] Build GAS berhasil dan pemeriksaan sintaks JavaScript lulus setelah perubahan ini. Suite runtime tidak dijalankan pada tahap ini.
- [x] Jalankan regresi lintas wilayah dan uji ulang suite lokal. Cakupan yang belum selesai adalah migrasi dan rekonsiliasi workbook berizin.
- [ ] Jalankan migrasi konsultasi pada salinan workbook berizin setelah header diverifikasi; fungsi belum dijalankan pada workbook mana pun.
- [ ] Cocokkan data setting lama terhadap salinan workbook yang berizin sebelum penerapan.

## 22 Desember 2026 • Isolasi konten editorial per tenant

- [x] Hilangkan fallback otomatis berita DPP pada situs DPW. Konten tiap situs hanya tampil dari tenant pemilik; penggunaan lintas wilayah memerlukan penerbitan eksplisit.
- [x] Ubah pemeriksaan slug Mini-CMS menjadi unik per wilayah, sesuai alamat situs tenant yang berbeda.
- [x] Validasi wilayah target saat menyimpan konten, tolak target umum `ALL`, cegah perpindahan tenant melalui update rutin, serta periksa tenant rekaman sebelum update dan delete.
- [x] Tambahkan workspace Publikasi ke navigasi, RBAC, loader aset dan service worker. Superadmin dapat memilih wilayah; tenant list dimuat dari server.
- [x] Selaraskan matriks endpoint dan dokumen kebutuhan editorial dengan batas tersebut.
- [x] Uji regresi lintas wilayah, slug per tenant dan hak route/API pada suite lokal. [ ] Penggantian wilayah saat dua permintaan masih berjalan belum diuji.
- [x] Sediakan workspace Publikasi terpisah untuk Sekretaris dan Ketua Divisi Humas; Superadmin dapat memilih wilayah. Editor lokal hanya melihat tenant tugasnya.
- [x] Batasi editor lokal pada berita/agenda rutin; hapus permanen tetap Superadmin. Sesuaikan ACL backend, route, akses frontend, mode demo, service worker dan kontrak API.
- [x] Perketat `recordVisitor`: tolak wilayah tak aktif, buang query URL, abaikan hash IP yang dikirim klien, simpan keluarga browser saja dan gunakan UUID untuk ID.
- [x] Perbarui matriks endpoint, kontrak API dan inventaris skema agar perilaku pencatatan pengunjung terlihat.
- [ ] Tentukan retensi/volume untuk `Sheet_Visitors` pada keputusan operasional berikutnya; penerapan dataset dan workbook aktif tetap belum diperiksa.

## 22 Desember 2026 • Identitas visual situs per tenant

- [x] Tambahkan pengaturan logo, warna utama, aksen dan bidang di Portal Pengurus → Sistem → Kontrol Tampilan & Fitur Website Publik, disimpan dengan scope DPP/DPW masing-masing.
- [x] Validasi warna `#RRGGBB` dan batasi logo ke HTTPS atau path lokal aman; konfigurasi publik menerapkan fallback identitas DPP jika nilai DPW belum ada.
- [x] Terapkan logo dan token warna pada header, navigasi, pilar, footer, tombol utama serta warna browser. Tambahkan stylesheet ke cache aset publik dan perbarui versi cache.
- [x] Terapkan tema pada shell Portal Pengurus menurut tenant aktif, termasuk logo, warna komponen utama, navigasi aktif dan indikator fokus. Dokumen resmi dan cetakan tetap standar nasional.
- [x] Pertahankan identitas pada mode demo dan pisahkan berita DPP dari daftar berita DPW yang kosong.
- [x] Perbarui kontrak API, matriks endpoint, dan penjelasan cakupan saat ini pada PRD Revisi 07.
- [x] Tambahkan alur draf Humas tenant, persetujuan/penolakan Superadmin, pemeriksaan kontras server dan pemulihan versi aktif.
- [x] Tambahkan URL favicon per tenant dan pratinjau berdampingan untuk situs publik serta Portal Pengurus.
- [x] Tambahkan varian logo untuk bidang gelap, warna sekunder, pilihan tipografi nasional Jost/Source Serif 4, dan perluas validasi kontras ke tombol sekunder.
- [x] Berikan Humas akses ke panel identitas tenant dengan tab pengaturan khusus; area IAM, audit, KOP dan manajemen wilayah tetap tersembunyi dan dibatasi.
- [ ] Uji manual lintas tenant, perangkat dan cache tetap terbuka sebelum Tahap 05 dinyatakan selesai.

## 22 Desember 2026 • Tahap 06, fondasi urutan beranda

- [x] Tambahkan kontrol naik/turun untuk tujuh bagian utama beranda dan simpan urutan per tenant.
- [x] Batasi Humas ke tenant tugasnya; perbarui situs publik setelah pengaturan tenant dimuat.
- [ ] Bangun katalog penuh 34 modul, varian layout, sumber DPP/mandiri/gabungan/terkunci, pratinjau, draf/publikasi dan penjadwalan.
- [ ] Jalankan uji manual urutan tenant dan tombol keyboard/sentuh; Tahap 06 belum selesai.

## 23 Desember 2026 • Regresi dan build lokal berurutan

- [x] Perluas matriks sidebar tes agar mencakup workspace Publikasi untuk Sekretaris dan Ketua Divisi Humas; angka terlihat/tersembunyi mengikuti RBAC yang sekarang.
- [x] Lengkapi mock CSS DOM pada tes VM dengan `setProperty`, `getPropertyValue` dan `removeProperty` agar pengujian identitas tenant berjalan pada batas browser yang benar.
- [x] `npm test` lulus: 23 kelompok pemeriksaan utama dan 25 skenario E2E.
- [x] `npm run build` lulus untuk bundle GAS, CSS publik/portal dan HTML dokumen.
- [x] Endpoint lokal `/`, `/portal/` dan `/api?action=ping` merespons HTTP 200.
- [x] Hubungkan sakelar fitur situs ke scope tenant untuk Ketua Divisi Humas; DPP menjadi batas ketersediaan nasional. Tes membuktikan pewarisan, override DPW, penolakan lintas tenant, penolakan kunci sistem, dan penolakan mengaktifkan fitur yang dibatasi DPP.
- [x] Samakan otorisasi Humas dengan mode demo; tes VM memastikan sakelar tenant berjalan dan fitur yang dinonaktifkan DPP tetap terkunci.
- [x] Perbarui kontrak API, matriks endpoint-handler, dan cakupan R07 untuk hak kontrol lokal Humas.
- [x] Inspeksi baca-saja workbook kandidat dan catat selisih schema pada [inventaris Tahap 02](docs/prd-revisi-07/02-inventaris-tahap-02.md); baris data tidak dibaca dan workbook tidak diubah.
- [x] Pemilik proyek mengidentifikasi `DB-SIAP-APII.gsheet` sebagai salinan lama dan mengizinkan pemakaian hanya sebagai referensi. Tidak ada baris data yang dibaca atau diubah.
- [x] Tambahkan preflight baca-saja `validateSetupSchemaPreflight_()` sebelum operasi pertama `setup()`. Header wajib yang hilang, berganti nama atau bergeser menghentikan setup dengan `SETUP_SCHEMA_MISMATCH` sebelum ada sheet dibuat atau data berubah.
- [x] Tambahkan E2E sintetis untuk skema `Sheet_Settings` lama; buktikan setup berhenti, jumlah sheet tetap satu dan baris lama identik.
- [x] Tambahkan E2E migrasi `Sheet_Consultations` sintetis: header sesuai ditambah di ujung, data lama utuh, pengulangan idempoten dan header tak dikenal ditolak.
- [x] Jalankan ulang `npm run build` dan `npm test`; build berhasil, 23 grup suite utama lulus dan 27 kasus E2E lulus.
- [ ] Tahap 02 masih terbuka. Uji sintetis tidak menggantikan inventaris lengkap, rekonsiliasi ke workbook sumber terbaru, pemulihan salinan atau verifikasi operasional.

## 23 Desember 2026 • Validasi urutan beranda Tahap 06

- [x] Perketat validasi `PUBLIC_SECTION_ORDER`: server mewajibkan tujuh bagian yang diizinkan muncul tepat satu kali sebelum menyimpan.
- [x] Tambahkan regresi negatif untuk daftar urutan duplikat dan tidak lengkap melalui alur login Ketua Divisi Humas DPW.
- [x] Verifikasi penolakan urutan cacat tidak mengganti urutan tenant terakhir yang valid pada konfigurasi yang dibaca situs publik.
- [x] Ulangi build dan suite lokal: 23 grup pemeriksaan utama serta 27 E2E lulus.
- [x] Batasi `PUBLIC_SECTION_COPY` di backend pada bidang yang dikenal dan panjang per bidang; tolak JSON terlalu besar, karakter kontrol, dan properti tak dikenal.
- [x] Tambahkan regresi E2E untuk judul hero berlebihan dan properti tak dikenal; keduanya ditolak dengan `VALIDATION`.
- [ ] Editor 34 modul, pilihan sumber konten, varian layout dan preview masih belum selesai; Tahap 06 tetap terbuka.
- [ ] Bukti tes otomatis tidak menggantikan uji manual perangkat, tenant, cache PWA, migrasi workbook berizin atau layanan eksternal. Tahap terkait tetap terbuka sampai bukti yang ditentukan roadmap tersedia.

## 23 Desember 2026 • Implementasi editor modul publik Tahap 06

- [x] Tambahkan katalog bersama 34 modul untuk portal pengurus dan situs publik, dengan ID tetap, kategori, posisi bawaan dan rute aman.
- [x] Tambahkan editor per tenant untuk visibilitas, sumber (konten wilayah/ikuti DPP/gabungan), variasi layout, posisi, urutan, judul, isi, URL foto dan teks alternatif.
- [x] Tambahkan pratinjau draf lokal di portal menggunakan elemen DOM dan `textContent`; draf tidak dikirim atau diterbitkan saat pratinjau.
- [x] Terapkan batas DPP atas modul DPW, isolasi konten antarwilayah, validasi jumlah/ID/urutan, batas ukuran dan URL foto HTTPS/path lokal.
- [x] Render modul yang diaktifkan ke halaman publik dengan escaping HTML, rute dari katalog tetap dan cache PWA yang memuat katalog.
- [x] Perbaiki ketidakselarasan daftar posisi: konfigurasi awal `profil`, `peta`, dan `agenda` sebelumnya tidak diterima server. Tambahkan alias tata letak publik yang dapat dirender.
- [x] Tambahkan uji integrasi penyimpanan DPP dan DPW, perbedaan konten tenant, sumber terkunci, urutan duplikat, URL `javascript:` dan upaya mengaktifkan modul yang dinonaktifkan DPP.
- [x] Jalankan `npm run build` dan `npm test`; GAS/CSS/dokumen berhasil dibuat, 23 grup pemeriksaan utama dan 27 E2E lulus. `git diff --check` hanya melaporkan peringatan normalisasi LF/CRLF pada berkas Windows.
- [ ] Tahap 06 masih terbuka: persetujuan publikasi, versi/pemulihan dan pengelolaan beberapa rekaman konten untuk modul berulang belum dibangun.
- [ ] Uji manual editor dan hasil situs pada perangkat, keyboard/sentuh, tenant DPW, serta pembaruan cache PWA belum dilakukan.

## 23 Desember 2026 • Persetujuan dan pemulihan versi modul

- [x] Pisahkan `PUBLIC_MODULE_LAYOUT_DRAFT` dari layout aktif. Draf Humas disimpan per tenant; situs publik terus memakai versi terbit sampai Superadmin menyetujui.
- [x] Batasi hak server: Humas tidak dapat menulis layout terbit, memilih sumber terkunci, melewati batas ketersediaan DPP, atau mengubah tenant lain.
- [x] Tambahkan tindakan Superadmin untuk menerbitkan atau menghapus draf dan memulihkan layout lama dari audit pengaturan. Perubahan terbit menulis kembali jejak audit.
- [x] Samakan kontrak API dan validasi mode demo untuk jumlah/ID modul, posisi, urutan unik, sumber, layout, panjang isi, URL foto dan batas DPP.
- [x] Perluas E2E backend untuk memastikan draf tidak tampil sebelum disahkan, publikasi mengubah halaman yang sesuai, pemulihan mengembalikan versi terdahulu, dan Humas ditolak saat mencoba menerbitkan langsung.
- [x] Tambahkan uji mode demo untuk alur draf Humas, penolakan penerbitan langsung dan pengesahan Superadmin.
- [x] Tambahkan daftar sampai delapan item pada modul sorotan, galeri foto, galeri video dan program. Editor memakai satu rekaman per baris, pratinjau menampilkan konten aman, dan situs publik merender foto atau tautan video dari URL yang divalidasi.
- [x] Tambahkan regresi untuk dua rekaman tenant, batas sembilan rekaman, serta penolakan item pada modul yang tidak ditandai berulang.
- [x] Build Apps Script dan semua 23 grup pemeriksaan serta 27 skenario E2E lulus setelah alur draf/publikasi, riwayat, pemulihan dan rekaman berulang ditambahkan.
- [ ] Tahap 06 masih memerlukan pemeriksaan manual di browser/perangkat, tenant berbeda, dan cache PWA sebelum bisa ditutup.

## 23 Desember 2026 • Tahap 07, konsistensi urutan publikasi

- [x] Urutkan berita publik terbaru terlebih dahulu sebelum menerapkan batas 100 item; urutan sheet lama tidak lagi menghilangkan berita baru dari respons publik.
- [x] Urutkan agenda berdasarkan tanggal acara yang dapat dikenali, dengan agenda tanpa tanggal eksplisit ditempatkan di belakang. `updated_at` tidak lagi diperlakukan sebagai tanggal acara.
- [x] Urutkan daftar redaksi di portal menurut waktu perubahan terbaru agar editor lebih cepat menemukan pekerjaan terakhir.
- [x] Tambahkan regresi sintetis untuk batas 100 berita, urutan agenda, agenda tanpa tanggal, dan isolasi tenant; selaraskan kontrak API.
- [x] Tambahkan `Sheet_EditorialRevisions` untuk menyimpan snapshot sebelum setiap pembaruan. Panel Publikasi menampilkan versi lama dan meminta alasan saat memulihkan.
- [x] Pemulihan versi memeriksa tenant pada server, menyimpan versi berjalan terlebih dahulu, dan selalu menghasilkan draf. Mode demo memakai perilaku yang sama.
- [x] Snapshot dan pemulihan ikut menyimpan serta memulihkan jendela publikasi, agar konten lama tidak membawa jadwal versi baru tanpa sengaja.
- [x] Tambahkan E2E sintetis lintas tenant untuk daftar revisi, pemulihan draf, dan preservasi versi; perbarui kamus schema serta kontrak API.
- [x] Tutup paparan kategori editorial non-rutin pada daftar dan riwayat untuk editor biasa; akses kategori tersebut tetap terbatas pada Superadmin. Uji negatif memastikan isi internal dan snapshot-nya tidak terbaca Sekretaris.
- [x] Tambahkan jadwal mulai/akhir editorial dengan zona `Asia/Jakarta`. Server menahan konten sebelum waktu mulai, setelah waktu akhir, dan saat menemukan jadwal ganda; formulir editor menampilkan status terjadwal/kedaluwarsa.
- [x] Tambahkan kasus sintetis untuk masa depan, kedaluwarsa, urutan waktu tidak valid, dan konversi waktu lokal ke ISO. `Sheet_EditorialSchedule` ditambahkan sebagai tabel terpisah agar header editorial lama tidak bergeser.
- [x] Samakan validasi dan penyaringan jadwal pada mode demo; E2E memastikan konten terjadwal belum tampil dan RSVP agenda terjadwal belum bisa masuk.
- [x] Pustaka media reusable tersedia bagi Superadmin dan Ketua Divisi Humas: endpoint hanya mengembalikan gambar publik folder `06_ASSET_CMS` milik satu tenant. Editor modul dapat memilih gambar untuk foto modul atau rekaman galeri tanpa menyalin URL secara manual. Draf tetap harus disimpan dari kontrol publik.
- [x] E2E sintetis menguji isolasi tenant, pembatasan peran, aset privat, folder non-CMS, cakupan `ALL`, dan pembentukan URL gambar. Seluruh 23 suite utama dan 28 E2E lulus.
- [x] Distribusi editorial DPP → DPW memakai tabel `Sheet_EditorialDistribution` dan API khusus Superadmin. Sasaran wajib tenant aktif, target ganda ditolak, daftar tujuan menjadi state final, DPP dapat menarik persetujuan, dan konten DPW tampil hanya-baca.
- [x] Sistem otomatis menarik distribusi ketika sumber dipindah ke draf/tidak terbit, dipulihkan sebagai draf, atau dihapus. Kegagalan parsial menghasilkan `PARTIAL_WRITE` dengan daftar target yang sempat berubah agar retry dapat menyelaraskan keadaan.
- [x] E2E menguji berita dan agenda DPP tampil di DPW, label hanya-baca, RBAC endpoint, isolasi tenant, target ganda, penarikan saat sumber tidak lagi terbit, dan hilangnya konten dari pembacaan publik DPW. Seluruh 23 suite utama dan 28 grup E2E lulus.
- [x] Pengelola agenda mengatur jumlah kursi, kapasitas daftar tunggu dan tenggat pendaftaran dari formulir agenda. Server menghitung serta mencatat RSVP di dalam lock, mencegah nomor WhatsApp yang sama mendaftar dua kali, menolak permintaan yang melebihi kursi/daftar tunggu, dan menampilkan status `CONFIRMED`/`WAITLISTED` pada daftar peserta.
- [x] Pratinjau konversi konten lama tersedia di Ruang Publikasi Superadmin. Pemetaan mengenali alias judul/isi/kategori/status, menahan status atau kategori ambigu dan isi tidak valid, serta memastikan `writes_performed: 0`. E2E membuktikan tidak ada baris editorial yang ditulis.
- [ ] Periksa preview Google Drive dengan gambar nyata berizin saat aset contoh tersedia. Demo lokal saat ini tidak memiliki gambar sintetis, jadi pemilih menunjukkan daftar kosong.
- [ ] Konversi/import konten lama belum dijalankan; pratinjau hanya menerima data yang ditempelkan dan tidak menulis. Migrasi riil tetap menunggu workbook operasional terbaru dan preflight berizin.
- [x] Pengurus dapat membatalkan RSVP. Kursi yang kosong diproses dalam lock dan antrean dipromosikan FIFO selama seluruh grup muat; aksi berulang idempoten. Daftar portal membedakan peserta terkonfirmasi, daftar tunggu dan pembatalan serta membatasi pembatalan menurut tenant.
- [x] Tawaran kursi daftar tunggu masuk status `PROMOTED_PENDING` dengan tenggat konfirmasi yang dapat diatur 1–168 jam (default 24). Peserta mengonfirmasi dengan kode dan nomor WhatsApp; tawaran kedaluwarsa dilepas dan kursi diteruskan ke antrean berikutnya pada pemrosesan selanjutnya.
- [x] Formulir agenda portal menyediakan pengaturan tenggat tawaran; daftar peserta menampilkan status dan batas konfirmasi. Mode demo mengikuti status dan alur yang sama.
- [x] Verifikasi E2E sintetis mencakup FIFO, validasi nomor/kode, konfirmasi, kedaluwarsa, promosi peserta berikutnya, batas kursi dan isolasi tenant.
- [x] Jadwal tinjau editorial tersimpan per konten dan siklus. Tugas internal muncul bagi pemilik saat jatuh tempo; bila akun pemilik tidak aktif, pengurus publikasi tenant dapat mengambil alih. Penyelesaian menutup siklus atau menjadwalkan tinjau 90 hari berikutnya.
- [x] E2E menguji tugas review server dan demo, satu siklus per tinjauan, isolasi DPP/DPW, serta memastikan identitas pemilik tidak keluar dari API publik.
- [x] Perubahan tanggal/status agenda kini mempertahankan ID acara dan RSVP, memerlukan catatan perubahan, serta membuka siklus serah-terima pemberitahuan peserta. Status ditunda/dibatalkan menutup RSVP baru, promosi daftar tunggu, dan konfirmasi tawaran.
- [x] Portal RSVP mengelompokkan tugas berdasarkan siklus, menyiapkan draf dengan daftar penerima, dan hanya mencatat selesai setelah pengurus mengirim lewat kanal organisasi. Teks meminta pengiriman personal agar nomor peserta tidak tersebar; tidak ada pesan eksternal otomatis.
- [x] Demo mengikuti status acara, siklus notifikasi, penolakan RSVP, idempotensi penyelesaian dan isolasi tenant. E2E sintetis memeriksa preservasi ID RSVP, status publik, blok RSVP, pengakuan siklus ganda/usang, dan penolakan lintas tenant.
- [x] Pustaka media melaporkan lokasi pemakaian terkontrol (modul aktif/draf dan editorial) per tenant; portal menampilkan dampak saat aset dipilih. Hak baca tetap dibatasi ke tenant aktif.
- [x] Pengurus Humas/Superadmin dapat mengganti semua referensi media branding, modul, dan editorial dalam satu tenant. Revisi editorial dicatat sebelum konten diganti; kontrol lintas tenant ditolak.
- [x] Superadmin dapat mencabut tautan publik aset Drive hanya setelah pemeriksaan seluruh tenant memastikan aset tidak dipakai pada branding, modul aktif/draf, atau editorial aktif. E2E menguji pemakaian yang memblokir cabut, penggantian lintas hak, pencabutan Drive dan konsistensi metadata Vault.
- [ ] Masa tawaran yang kedaluwarsa dibersihkan saat operasi RSVP berikutnya; belum ada job terjadwal untuk memproses antrean tanpa lalu lintas. Pengingat dan notifikasi peserta/konten memerlukan job terjadwal serta jalur komunikasi yang disepakati. Belum ada pesan eksternal yang dikirim.
- [ ] Tahap 07 tetap terbuka untuk migrasi riil setelah workbook operasional terbaru tersedia dan disetujui, notifikasi WhatsApp/email yang memerlukan kanal serta kredensial resmi, serta foto kegiatan berizin yang masih menunggu dikirim pengguna. Pengaturan promosi berjangka sudah diterapkan.

## 22 Desember 2026 • Pelaksanaan V41–V44

- [x] V41 menyederhanakan dashboard untuk pengurus nonadmin: konteks jabatan/unit, maksimal tiga prioritas, ringkasan sekunder tertutup secara bawaan, dan satu tambahan alur untuk Ketua, Sekretaris, atau Bendahara.
- [x] V42 menambah panduan tugas kontekstual yang dapat dibuka kembali tanpa menghapus isi formulir.
- [x] V43 memberi konteks dampak pada dialog konfirmasi, menolak persetujuan surat oleh pembuatnya sendiri, dan menolak persetujuan berbasis snapshot surat/kas yang sudah berubah (`STALE_RECORD`).
- [x] V44 menampilkan status penyimpanan di header portal, waktu terakhir terkonfirmasi, hasil offline yang belum terkirim, serta hasil jaringan yang belum pasti. Permintaan mutasi identik yang masih berjalan berbagi satu permintaan; tidak ada retry otomatis setelah kegagalan jaringan.
- [x] V45 memulihkan posisi kerja dan filter aman saat kembali ke ruang kerja pada sesi yang sama. Snapshot dibatasi ke akun, wilayah, peran, tab dan delapan jam; isi formulir tidak disimpan. Logout membersihkan snapshot dan setiap pemulihan memeriksa lagi hak akses.
- [x] V46 mengelompokkan tugas aktif setelah jeda 12 jam menjadi terlambat, berubah, dan tindak lanjut. Kelompok tidak saling tumpang tindih; record duplikat disatukan dan record yang dialihkan dikeluarkan.
- [x] E2E-35 memverifikasi satu permintaan untuk mutasi identik yang berjalan bersamaan. E2E-36 memeriksa batas privasi dan akses pemulihan. E2E-37 memeriksa data absen tiga hari, deduplikasi, penugasan ulang dan kelompok tanpa tumpang tindih. `npm test` lulus dengan 39 E2E.

## 22 Desember 2026 • Audit V48–V53 dan checklist

- [x] V48: 57 dari 57 kebutuhan memiliki referensi ke ID uji. Terdapat 234 ID uji unik, 419 pasangan uji–tahap unik dan 419 baris riwayat berpasangan.
- [x] V49: hitung prioritas cocok: 217 wajib, 15 tunda, 2 jangka panjang. Kolom pemilik, bukti, tahap, relasi, prasyarat dan kelompok tersedia untuk seluruh pemeriksaan.
- [ ] V50: 80 pasangan perangkat dan 5 baris peserta sudah disiapkan. Belum ada hasil perangkat nyata atau kelulusan peserta.
- [ ] V51: AUD-01–AUD-04 tetap terbuka. Tidak ada penutupan tanpa bukti perbaikan, uji ulang dan peninjau independen.
- [x] V52: temukan gate `E6>0` yang menahan seluruh tahap karena 17 kebutuhan bertanda Tahan. Salinan checklist review baru menghapus gate global di H11. Simulasi formula membuktikan kebutuhan Tunda pada tahap lain tidak menahan tahap 00, sementara bukti wajib kosong, gagal wajib dan isu Tinggi tetap menahan.
- [ ] V53: S31–S38 terhubung ke K01–K08 dengan PIC dan mitigasi, tetapi semua hasil masih Belum diuji.
- [x] Simpan salinan review R07 terpisah; induk tetap tersedia sebagai arsip. Pemeriksaan Artifact Tool memastikan 19 lembar dan 17 tabel Excel tetap terbuka serta 3.835 rekaman formula inspeksi tetap ada. Formula H11 tersimpan sesuai perbaikan.
- [x] Siapkan [panduan sesi pilot](docs/prd-revisi-07/11-panduan-pilot-pengurus.md) dan [hasil audit checklist](docs/prd-revisi-07/12-audit-checklist-v48-v53.md). V47 menunggu peserta sungguhan; V50 dan V51/V53 juga memiliki bukti eksternal/manual yang belum tersedia.

## 22 Desember 2026 • Review V54–V58

- [x] E2E-38 meniru HTTP 429 dan 503. Portal menolak sukses palsu dan tidak mencoba ulang otomatis. Seluruh 40 E2E lulus setelah V54. Ini simulasi lokal, bukan pengukuran penyedia.
- [x] Cocokkan rumus V55 untuk asumsi penyimpanan 12/24/36 bulan. Total ilustratif 15,09/29,58/44,07 GB; hasilnya bukan inventaris aktual APII.
- [ ] V56 beban nasional belum dijalankan. Perlu profil terisolasi yang diizinkan, alat beban dan bukti p95/galat/kuota.
- [ ] V57 ekspor dan pulih lintas penyedia belum dijalankan. Belum ada tujuan uji P07 yang disetujui.
- [ ] V58 estimasi belum disahkan karena data sumber operasional terbaru belum ada. Workbook lama hanya referensi.
- [x] Rencana dan batas bukti dicatat di [review V54–V58](docs/prd-revisi-07/13-review-v54-v58.md).

## 23 Desember 2026 • Pemeriksaan bukti V51 dan V53

- [x] Petakan regresi lokal yang sudah ada: E2E-22 untuk idempotensi/verifikasi donasi (AUD-01), E2E-25 untuk program nonaktif, batas nomor, dan agenda setelah 101 berita (AUD-02–04), serta E2E-1A/5/6/9/24/26/29/34 dan suite Superadmin untuk bagian dari S31–S38.
- [x] Tambahkan E2E-39 untuk dua pendaftaran tenant serentak dari sesi admin terpisah dan pengiriman draf setelah sesi operator dicabut. Hanya satu tenant efektif tersimpan; kiriman formulir lama ditolak `AUTH_EXPIRED`, sementara informasi publik tetap tersedia.
- [x] Jalankan ulang `npm test`: semua 23 suite pemeriksaan utama dan 41 E2E lulus. Build sumber aplikasi sebelumnya juga berhasil; perubahan terbaru hanya menambah regresi tes dan dokumentasi.
- [x] Tambahkan E2E-40 untuk identitas visual per tenant: logo dan palet DPP/DPW tidak bercampur, skema URL gambar berbahaya serta palet berkontras rendah ditolak, dan tema valid sebelumnya tetap terbit.
- [x] Jalankan ulang `npm test`: semua 23 suite pemeriksaan utama dan 42 E2E lulus. `npm run build` setelah koreksi dokumentasi audit juga berhasil.
- [x] Catat batas setiap bukti di [audit V48–V53](docs/prd-revisi-07/12-audit-checklist-v48-v53.md). Tidak mengubah hasil workbook; V51 tetap membutuhkan penguji independen, sedangkan V53 masih memiliki skenario parsial yang memerlukan regresi atau bukti lapangan.
- [x] Audit S37 menemukan `logAudit()` menelan kegagalan tulis dan penyimpanan Google Sheets tidak tahan-perubahan terhadap pemilik/editor. Cabut klaim WORM dari komentar kode dan dokumen induk; produksi tetap tertahan sampai tersedia transaksi dan audit independen.
- [x] Pemeriksaan viewport mobile menemukan teks CTA “Tentang APII” menjadi hijau di atas latar hijau akibat selector tenant yang mencampur tombol dan teks aksen. Pisahkan aturan: teks tombol primer putih, teks aksen tetap mengikuti warna tenant. Verifikasi pada browser lokal lebar sekitar 415 px; E2E-40 mengunci aturan ini sebagai regresi CSS.
- [x] Audit viewport browser publik dan portal pada 320, 360, 375, 390, 414, 768, 1024, dan 1280 px: tidak ditemukan overflow horizontal tingkat dokumen pada lebar yang terukur. Kontrol sentuh publik yang disampling memenuhi ukuran sasaran 44 px; form login portal terlihat memadai pada 390 px. Lebar portal 320 px melaporkan viewport efektif 430 px di browser ini, jadi ukuran sempit tersebut belum dapat dianggap tervalidasi.
- [ ] Bukti di atas adalah simulasi viewport browser desktop, bukan uji perangkat fisik atau matriks V50. V50 tetap tertahan sampai lima sesi pilot dan pemeriksaan nyata pada kombinasi perangkat/browser, termasuk iOS, selesai. Peta geografis di dalam kontainer tetap bisa digeser dan terklip secara lokal; tidak menyebabkan scroll horizontal dokumen.
- [ ] Penelusuran S37 menemukan `logAudit()` dipanggil luas pada puluhan alur dan saat ini menelan kegagalan append. Banyak pemanggil memanggilnya setelah mutasi utama; sekadar mengganti `catch` menjadi `throw` bisa mengirim respons gagal setelah data sebenarnya tersimpan dan mendorong pengguna mengulang tindakan. Jangan klaim audit durable atau tutup S37 dengan perubahan tersebut. Perlu rancangan mutasi atomik/idempotent dengan audit pada backend transaksional dan penyimpanan audit independen; kegagalan uji append sebelum migrasi hanya boleh dilakukan pada fixture sintetis.

## 23 Desember 2026 • Mitigasi simulasi S31

- [x] Pratinjau impor konten lama kini menahan baris sintetis jika ID tenant sumber kosong atau berbeda dari tenant yang dipilih. Pesan menjelaskan pencocokan asal dan kepemilikan; tidak ada pemindahan otomatis ke DPP.
- [x] E2E-22 memeriksa satu baris valid, ID kosong, ID tenant tertukar, pemetaan konten ambigu dan status kosong. Hasil memastikan baris tenant kosong/tertukar memerlukan peninjauan serta `writes_performed: 0`.
- [x] Bangun ulang `build/dist_Code.gs`; `npm test` lulus dengan 23 suite pemeriksaan dan 42 E2E.
- [ ] Bukti ini hanya berlaku pada simulator GAS dan pratinjau tanpa tulis. Workbook nyata terbaru belum tersedia/disetujui, sehingga migrasi tetap tertahan.

## 23 Desember 2026 • Bukti serah-terima tema S38

- [x] Perluas E2E-40: setelah tema DPP/DPW terpisah diterbitkan, kosongkan branding DPW dan pastikan logo/palet DPW lama hilang serta DPW memakai fallback nasional DPP. Identitas dan warna DPP harus tetap sama.
- [x] Temukan dan perbaiki pemindaian referensi CMS yang melewatkan kunci tenant `TENANT:<id>:PUBLIC_BRANDING`. Penggantian referensi kini mengurai tenant dan kunci kanonis sebelum menulis ke baris yang tepat; pencabutan tetap terblokir selama logo dipakai dan dapat berhasil setelah penggantian/reset.
- [x] E2E-40 memeriksa logo aktif tidak dapat dicabut, penggantian hanya mengubah identitas DPW, logo lama dapat diprivatkan setelah tak direferensikan, reset tema DPW memakai fallback DPP, dan reset tidak mengubah DPP.
- [x] Bangun ulang bundle GAS; `npm test` lulus dengan 23 suite pemeriksaan dan 42 E2E.
- [ ] S38 masih parsial: belum ada simulasi pergantian mandat penuh, pencabutan file logo lama yang tidak lagi direferensikan, atau verifikasi kontras pada browser/perangkat nyata.

## 23 Desember 2026 • Mitigasi host asing S32

- [x] Reproduksi `unknown.localhost` yang sebelumnya menampilkan konten DPP setelah host tak dikenal jatuh ke tenant bawaan. Ini mengonfirmasi risiko S32 di browser lokal.
- [x] Buat resolusi host regional bersifat otoritatif; `?dpw` tidak bisa mengalahkan host regional. Host asing/subdomain tidak dikenal tidak mendapat fallback tenant DPP.
- [x] Saat daftar wilayah belum diperiksa, tampilkan status pemeriksaan dengan konten tenant disembunyikan. Jika server gagal atau host tidak terdaftar, tampilkan pesan alamat tidak tersedia dan hentikan pemuatan data. Host `localhost` serta host resmi/terkonfigurasi tetap diizinkan.
- [x] Verifikasi di browser: `unknown.localhost` berakhir pada pesan alamat tidak tersedia tanpa konten, header, atau footer tenant; `localhost` tetap menampilkan beranda normal. `npm test` lulus dengan 23 suite pemeriksaan dan 42 E2E.
- [ ] Bukti browser lokal tidak memvalidasi konfigurasi DNS, cache CDN/PWA lintas host, pemulihan subdomain setelah pensiun, atau seluruh host produksi. S32 masih terbuka sampai uji lingkungan nyata yang diizinkan tersedia.
- [ ] Audit S35 menemukan registrasi DPW langsung aktif dan toggle status tidak memakai versi/identitas pengesah terpisah. Alur persetujuan aman belum bisa ditutup sebelum keputusan organisasi O01 (kewenangan pembentukan, peluncuran, dan pelaksana pengganti) disahkan Pimpinan DPP. Kode aktivasi baru tidak diubah agar tidak mendahului mandat tersebut.


## 23 Desember 2026 • Regresi katalog modul S36

- [x] Perluas E2E-26 untuk mengunci seluruh katalog modul bersama: DPP menonaktifkan semua modul, lalu sesi Humas mencoba membuka tiap modul secara terpisah. Setiap permintaan harus ditolak dengan `FEATURE_LOCKED_BY_DPP`.
- [x] Simpan nilai draft DPW sebelum dan sesudah sweep; pastikan semua penolakan tidak mengubah draft yang telah diterima.
- [x] Pulihkan konfigurasi modul DPP sesudah sweep agar skenario berikutnya tetap deterministik.
- [x] Jalankan `npm test`: semua 23 suite pemeriksaan dan 42 E2E lulus.
- [ ] S36 terverifikasi pada GAS VM untuk batas server seluruh katalog dan integritas draft. Backend Apps Script nyata, seluruh kombinasi peran, serta rendering publik lintas perangkat belum diuji; V53 tetap tertahan.

## 23 Desember 2026 • Penelusuran urutan audit S37

- [x] Cocokkan implementasi `logAudit()` di `apps-script/Database.gs`: kegagalan `dbInsert` ditangkap dan hanya dicatat melalui Logger; pemanggil tidak menerima status gagal.
- [x] Telusuri alur persetujuan kas: `handleApproveKasKetua` memperbarui `Sheet_Keuangan`, membaca hasil/saldo, lalu memanggil `logAudit()`. Bila append audit gagal, handler masih mengembalikan sukses.
- [x] Telusuri `handleSaveSettings`: `Sheet_Settings_Audit` dan `Sheet_Settings` ditulis terpisah, sehingga satu permintaan dapat meninggalkan catatan audit pengaturan tanpa perubahan terkait atau perubahan parsial bila salah satu tulis gagal.
- [ ] Jangan mengubah `logAudit()` menjadi throw-only: pemanggil luas, banyak di antaranya menulis efek utama lebih dahulu. Perubahan sederhana dapat melaporkan gagal setelah data berubah dan membuat percobaan ulang menggandakan efek.
- [ ] S37 tidak dapat ditutup hanya dengan fixture GAS. PRD mengharuskan satu transaksi pada backend transaksional dan tujuan audit independen dengan hak tulis terpisah, alarm kegagalan dan uji pulih. Implementasi target memerlukan keputusan/penyedia backend serta pembuktian kontrak; layanan eksternal tetap belum diaktifkan.

## 23 Desember 2026 • Prototipe transaksi PostgreSQL S37

- [x] Docker tidak tersedia; pasang PGlite sebagai dependensi development dan jalankan tes PostgreSQL embedded secara lokal tanpa layanan eksternal. Paket dipasang pada direktori temp karena ekstraksi npm di workspace `E:\My Drive` mengeluarkan kegagalan tulis; repositori menyimpan perintah tes dan dependensinya.
- [x] Buat fixture sintetis dengan peran aplikasi tanpa `BYPASSRLS`, persetujuan kas, receipt idempotensi dan audit outbox tenant-scoped.
- [x] Buktikan enam perilaku: rollback ketika insert outbox gagal; transaksi persetujuan+outbox; kiriman ulang idempotent; RLS menolak tenant silang; sink audit mati meninggalkan event pending; duplicate delivery dan akun writer tidak dapat mengubah event.
- [x] Jalankan `npm run test:s37:postgres`: enam pemeriksaan lulus.
- [ ] Belum menutup S37: PGlite merupakan PostgreSQL WASM tertanam dalam proses tes. Audit sink tidak memiliki batas host/akun/admin terpisah, bukan WORM, dan belum diuji pada server PostgreSQL terkelola, konfigurasi backup/restore atau konkurensi koneksi nyata.
- [ ] Catat rancangan, batas bukti dan tautan rujukan primer pada [prototipe PostgreSQL S37](docs/prd-revisi-07/14-prototipe-postgres-s37.md).

## 23 Desember 2026 • Profil beban lokal pendahuluan V56

- [x] Buat instance dev server baru di port loopback sementara; runtime GAS VM dan fixture seed terpisah dari server lokal port 3000. Pengujian hanya memakai `getPublicContent` dan `getDashboardStats`; tidak ada perubahan bisnis.
- [x] Jalankan 20 pembaca publik dan 5 akun staf sintetis selama 15 menit, dengan jeda pikir 1 detik per virtual user.
- [x] Hasil: 17.920 request publik dan 4.480 dashboard staf; nol galat dan stderr server kosong. p50/p95/p99 publik 35,40/63,30/89,34 ms; staf 12,11/65,84/99,64 ms. P95 baca publik di bawah 3 detik dan galat di bawah 1% pada mesin lokal.
- [x] Simpan rincian waktu, jumlah, latensi dan batas bukti di [laporan profil lokal V56](outputs/v56-local-pilot-2026-12-23.json).
- [ ] V56 tetap belum lulus untuk kapasitas nasional: ini hanya satu mesin lokal dan in-memory GAS VM, bukan GAS/hosting produksi. Belum diuji 100/25 selama 30 menit, 500/100 selama 60 menit, lonjakan 2x, CPU/RAM host target, kuota/biaya, trafik lintas wilayah atau pemulihan. Perlu P07 terisolasi.

## 23 Desember 2026 • Prototipe portabilitas sintetis V57

- [x] Bentuk bundle sintetis berversi dengan ID stabil, lingkup tenant, jumlah tabel, referensi perubahan dan checksum SHA-256 kanonis. Tidak memuat kredensial atau sesi.
- [x] Ekspor tabel wilayah, orang/peran, mandat, rekening lokal, jurnal, metadata berkas/hash dan tautan permanen ke JSON serta CSV UTF-8. Netralisasi formula spreadsheet hanya pada ekspor CSV.
- [x] Pulihkan pada instance PGlite terpisah; cocokkan jumlah baris, mandat, rekening tiap wilayah, jurnal dan saldo turunan, hash/metadata file serta URL.
- [x] Buktikan pemulihan ulang idempotent, checksum berubah ditahan, referensi rekening yatim ditahan, dan konflik target membatalkan transaksi tanpa overwrite.
- [x] Jalankan `npm run test:v57:portability`: delapan pemeriksaan lulus, termasuk round-trip UTF-8 JSON dan penolakan kolom kredensial dengan checksum sah. Ringkasan ada pada [laporan V57 sintetis](outputs/v57-synthetic-portability-2026-12-23.json).
- [ ] V57 tetap terbuka: kedua database memakai PGlite WASM yang sama. Belum ada uji lintas versi/vendor, storage blob, backup/restore, hak layanan, cutover atau tujuan penyedia alternatif yang disetujui.

## 23 Desember 2026 • Persiapan estimasi V58

- [x] Ubah rencana estimasi empat paket besar menjadi template 13 tahap dengan input usaha rendah/wajar/tinggi, pemilik, penguji, dependensi, waktu tunggu, biaya, sumber dan keyakinan.
- [x] Pisahkan hari-orang dari waktu kalender, biaya lokal Rp0 dari biaya eksternal, serta angka terukur/pemberian pemilik/asumsi/menunggu.
- [x] Tambahkan register input data, proses, rekayasa, uji, jadwal dan harga bertanggal, serta kriteria persetujuan baseline.
- [x] Catat status V56 dan V57 sebagai bukti lokal pendahuluan agar tidak disalahartikan sebagai kapasitas nasional atau migrasi penyedia.
- [ ] V58 belum dihitung atau disahkan. Workbook operasional mutakhir, inventaris aset/volume, kapasitas PIC/penguji, sumber harga, tujuan backend dan keputusan O01/P07 belum tersedia.
- [ ] Template ada pada [lembar kerja V58](docs/prd-revisi-07/16-template-estimasi-v58.md); semua angka estimasi tetap kosong sampai input dan sumber bertanggal dapat diperiksa.

## 23 Desember 2026 • Verifikasi regresi lokal lanjutan

- [x] Jalankan ulang `npm test`: audit rute publik bersih, seluruh 23 suite utama lulus dan 42 E2E lulus.
- [x] Jalankan ulang `npm run test:s37:postgres`: keenam cek transaksi, RLS, retry dan outbox lulus pada fixture sintetis PGlite.
- [x] Jalankan ulang `npm run test:v57:portability`: delapan cek ekspor, integritas checksum, keamanan impor, relasi dan rollback lulus pada PGlite lokal.
- [ ] Bukti tetap lokal: suite tidak menguji server Apps Script/Google Sheets aktif, PostgreSQL terkelola, layanan independen, data organisasi, perangkat pilot atau kapasitas nasional. S37, V56, V57 dan penerimaan V53 tetap terbuka sesuai batasnya.

## 23 Desember 2026 • Aksesibilitas drawer portal pada ponsel

- [x] Tombol menu diberi relasi `aria-controls` dan state `aria-expanded`; drawer tertutup di ponsel mendapat `inert` dan `aria-hidden` agar kontrolnya tidak dapat difokuskan atau dibaca sebagai navigasi aktif.
- [x] Saat drawer dibuka, state aksesibilitas diselaraskan dan fokus dipindahkan ke tombol tutup. Escape menutup drawer, lalu fokus kembali ke tombol pembuka bila sebelumnya berada di drawer. Pada desktop, navigasi tetap tersedia.
- [x] `npm test` lulus: audit referensi publik, seluruh 23 suite utama, serta 42 E2E.
- [x] Verifikasi live pada `?demo=1` dengan akun pengembangan `admin`: saat tertutup drawer hilang dari accessibility tree; saat terbuka `aria-expanded` berubah, drawer masuk ke tree, dan fokus pindah ke tombol tutup.
- [x] Escape menutup drawer, mengeluarkannya dari accessibility tree, dan mengembalikan fokus ke tombol pembuka. Memilih menu Persuratan membuka workspace `#surat` dan menutup drawer.
- [x] Audit keyboard lanjutan menemukan `Shift+Tab` sebelumnya bisa memindahkan fokus ke header di belakang overlay. Drawer kini diumumkan sebagai dialog modal pada ponsel dan membatasi Tab/Shift+Tab di antara kontrol yang terlihat; browser demo membuktikan fokus berputar dari tombol tutup ke tombol terakhir, lalu kembali ke tombol tutup.
- [x] Uji ulang Escape setelah fokus loop: dialog hilang dari accessibility tree dan fokus kembali ke tombol pembuka.
- [ ] Perangkat fisik Android/iPhone dan uji screen reader belum tersedia pada sesi ini; verifikasi dilakukan melalui browser lokal pada viewport sempit dan accessibility tree.

## 23 Desember 2026 • Rekonsiliasi jumlah skema R07

- [x] Hitung ulang key `TABLES_SCHEMA` langsung di `apps-script/Database.gs`: ada 37 deklarasi, bukan 35 seperti kamus dan beberapa ringkasan sebelumnya.
- [x] Tambahkan `Sheet_Wilayah_Aliases` dan `Sheet_PublicHealthTasks` beserta kolomnya ke inventaris Tahap 02 dan kamus skema; selaraskan PRD, README, template estimasi dan komentar Database.gs menjadi 37.
- [x] Verifikasi jumlah deklarasi sumber, baris kamus dan 37 entri inventaris cocok; jalankan `npm run build:gas` dan semua modul berhasil digabungkan.
- [ ] Ini hanya membuktikan konsistensi deklarasi kode. Workbook operasional masih belum direkonsiliasi; workbook lama tetap referensi saja.

## 23 Desember 2026 • Pemeriksaan responsif situs publik

- [x] Tinjau tampilan situs publik pada viewport 390 × 844: header menampilkan logo, nama yayasan yang membungkus, dan tombol menu; pilar profil tersusun satu kolom.
- [x] Tinjau viewport 1440 × 900: navigasi desktop tampil dan bagian profil/pengurus menggunakan beberapa kolom. Setelah pemeriksaan, reset viewport browser ke ukuran normal.
- [x] Pada viewport 390 px, pindah fokus dengan Tab ke tombol “Lihat Kas dan QRIS”; indikator fokus terlihat.
- [ ] Ini pemeriksaan visual/keyboard terarah, bukan V50 atau audit WCAG lengkap. Matriks 80 perangkat, browser/OS nyata, zoom, pembaca layar dan lima sesi pengurus tetap belum diuji. Tidak ada axe/Playwright di dependensi proyek; console browser tidak tersedia lewat kapabilitas inspeksi yang digunakan.

## 23 Desember 2026 • Header portal pada layar sempit

- [x] Rapatkan jarak dan padding header sebelum breakpoint 640 px. Tombol hamburger, pemilih wilayah, notifikasi dan keluar tetap tersedia; target sentuh tombol tetap minimal 44 px.
- [x] Bangun ulang stylesheet dengan `npm run build:css`; CSS portal selesai tanpa error.
- [ ] Panel browser tidak mengubah viewport layout ketika dicoba, sehingga lebar 320 px belum dapat diukur langsung. Perubahan ini didasarkan pada perhitungan lebar elemen dan inspeksi statis; hasil runtime perlu dicatat setelah viewport sempit dapat disimulasikan dengan benar.

## 23 Desember 2026 • Dialog pratinjau KTA responsif

- [x] Tambahkan batas tinggi dan area gulir pada dialog KTA. Konten kartu CR80 mempertahankan ukuran cetak dan dapat digeser horizontal dalam viewport yang lebih sempit; tombol ekspor/cetak menumpuk pada layar ponsel.
- [x] Jalankan `npm run build:css`; stylesheet portal berhasil dibangun. Browser lokal memverifikasi dialog terbuka, sisi depan/belakang berganti, dan tombol tutup mengembalikan fokus ke baris anggota.
- [ ] Panel browser tidak bisa dipaksa ke lebar 320 px. Gulir horizontal kartu dan tampilan dialog pendek di ukuran itu belum dikonfirmasi secara runtime; perangkat nyata dan uji screen reader tetap menunggu.
- [x] Tambahkan fallback global pada `portal/responsive.css`: semua dialog dibatasi sesuai tinggi viewport dinamis dan dapat digulir bila isi melebihi ruang yang tersedia. Browser in-app memverifikasi tampilan serta interaksi KTA pada viewport yang tersedia (sekitar 900 × 720); lebar 320 px tetap belum tervalidasi langsung.
- [x] Uji modal pemilih wilayah di browser in-app: Tab/Shift+Tab berputar di dalam dialog, dan Tutup mengembalikan fokus ke tombol pemilih wilayah.

## 23 Desember 2026 • Gulir tabel portal pada ponsel

- [x] Jadikan area tabel surat keluar, buku kas, program kerja dan keanggotaan dapat difokuskan keyboard, dengan nama aksesibel yang sesuai konten. Fokus keyboard menampilkan outline jelas.
- [x] Terapkan lebar minimum 42rem pada tabel dalam area gulir responsif agar kolom tetap terbaca dan tabel dapat digeser horizontal pada layar sempit.
- [x] Samakan perilaku wrapper tabel dinamis yang dibuat utilitas portal, workspace audit dan sistem.
- [x] `npm run build:css` berhasil membangun CSS situs publik dan portal; `git diff --check` tidak melaporkan whitespace bermasalah pada berkas yang diperiksa.
- [x] Browser in-app menampilkan workspace keanggotaan dengan empat anggota demo dan tabel terisi.
- [ ] Browser in-app yang tersedia tidak menyediakan perubahan viewport layout 320 px pada sesi ini. Lebar gulir tepat dan pengalaman sentuh pada perangkat nyata belum diverifikasi.

## 23 Desember 2026 • Formulir admin responsif pada ponsel kecil

- [x] Ubah form pengguna, status/kata sandi, data DPW, dan daftar divisi disposisi supaya kolom bertumpuk pada layar sempit; pasangan input kembali berdampingan saat viewport cukup lebar.
- [x] Verifikasi melalui browser in-app pada viewport CSS 320 × 740: form akun menampilkan Nama, Username, Nomor WhatsApp, peran, wilayah, status, dan kata sandi dalam satu kolom; metrik grid mengonfirmasi ketiga pasangan input satu kolom. Modal tetap dapat digulir vertikal dan ditutup tanpa menyimpan data.
- [x] Reset viewport browser ke ukuran normal setelah pemeriksaan.

## 23 Desember 2026 • Header dan form DPW pada 320 px

- [x] Uji header portal pada viewport CSS 320 × 740 lewat browser in-app. Lebar header sekitar 305 px; tidak ada overflow horizontal. Tombol menu, pemilih tenant, notifikasi dan keluar tetap tersedia; tenant dipendekkan agar muat.
- [x] Uji form pendaftaran wilayah pada viewport yang sama. Pasangan kode/slug dan kota/telepon tersusun satu kolom; halaman tidak melebar secara horizontal dan form tetap dapat digulir.
- [x] Tutup form tanpa menyimpan data dan reset override viewport browser ke ukuran normal.

## 23 Desember 2026 • Beranda dan kas portal pada 320 px

- [x] Periksa beranda lewat browser in-app pada viewport CSS 320 × 740. Aksi utama menumpuk vertikal; kartu tugas membungkus judul dan menjaga tombol tindak lanjut dalam kartu. Dokumen tidak melebar melewati viewport.
- [x] Tabel pantauan nasional yang memiliki lebar minimum tetap berada dalam wrapper gulir horizontal sendiri; lebar halaman tetap 305 px untuk viewport layout 305 px.
- [x] Periksa workspace kas dan form BKM/BKK. Kartu ringkasan, tombol aksi vertikal, petunjuk geser tabel, serta field formulir terlihat dan terbaca; tabel kas tetap digulir dalam wadahnya tanpa memperlebar halaman.
- [x] Tutup dialog simulasi tanpa menyimpan transaksi dan reset viewport browser ke ukuran normal.

## 23 Desember 2026 • Persuratan pada 320 px

- [x] Periksa workspace persuratan lewat browser in-app pada viewport CSS 320 × 740. Composer memakai susunan satu kolom; tombol Ajukan Surat Dinas dan Cetak A4 terbentang penuh dan tidak saling menimpa.
- [x] Pratinjau A4 berada di bawah composer dan tetap berada dalam area konten; tabel arsip memiliki wrapper gulir sendiri. `documentElement.scrollWidth` tetap 305 px pada viewport layout 305 px.
- [x] Reset viewport browser ke ukuran normal. Pemeriksaan ini tidak mengajukan atau menyimpan surat.

## 23 Desember 2026 • Surat masuk dan disposisi pada 320 px

- [x] Periksa workspace disposisi pada viewport CSS 320 × 740. Judul, tombol catat surat, dan kartu agenda tampil dalam satu kolom tanpa overflow horizontal; checkbox target divisi serta instruksi pimpinan tersusun vertikal dengan area sentuh yang lebar.
- [x] Periksa form registrasi surat masuk. Konten panjang memakai gulir internal; footer Batal dan Daftarkan tetap tampak saat form digulir. Kisi pengirim cepat membungkus di lebar kecil dan halaman tidak melebar.
- [x] Tutup dialog tanpa mendaftarkan surat dan reset viewport browser ke ukuran normal.

## 23 Desember 2026 • Program kerja dan KTA pada 320 px

- [x] Periksa workspace Program Kerja pada viewport CSS 320 × 740. Tombol usulan muat dan tabel berada di wrapper gulir horizontal; halaman tidak melebar. Form usulan dapat digulir di dalam dialog, dengan tombol Batal dan Ajukan tetap tampak.
- [x] Periksa workspace Keanggotaan. Tabel anggota dapat digeser horizontal dan memiliki label region yang dapat difokuskan keyboard.
- [x] Buka pratinjau KTA pada 320 px. Kartu CR80 berada di area gulir horizontal, aksi Unduh/Cetak terbentang penuh, dan sisi belakang dapat dibuka. Pratinjau ditutup tanpa ekspor atau cetak.
- [x] Reset viewport browser ke ukuran normal.

## 23 Desember 2026 • Muallaf, presensi, dan aset pada 320 px

- [x] Periksa tiga tab Muallaf Care pada viewport CSS 320 × 740. Tombol aksi dan tab memenuhi lebar ponsel; kartu binaan, log presensi, dan aset membungkus konten dalam satu kolom tanpa overflow horizontal.
- [x] Buka form ikrar syahadat. Field tersusun vertikal, dialog muat dalam viewport dan menyediakan tombol Batal/Terbitkan; dialog ditutup tanpa membuat pendaftaran.
- [x] Tidak mengubah kehadiran atau status pinjam aset. Reset viewport browser ke ukuran normal.

## 23 Desember 2026 • Advokasi dan Maktabah pada 320 px

- [x] Periksa daftar kasus LBH dan tab Radar Tabayyun. Kartu, tombol tindakan, dan konten panjang membungkus di satu kolom tanpa overflow horizontal.
- [x] Form laporan darurat tampil vertikal dalam dialog dan menyediakan tombol Batal/Simpan yang terlihat. Form ditutup tanpa menyimpan.
- [x] Periksa kartu dalil, tiket konsultasi dan risalah rapat. Area jawaban panjang dapat dipakai di layar sempit; tombol tindakan per action item membungkus menjadi baris terpisah.
- [x] Buka form risalah rapat pada 320 px. Field tersusun vertikal dan tombol Batal/Simpan terlihat; dialog ditutup tanpa menyimpan.
- [x] Tidak mengirim pesan WhatsApp, memperbarui jawaban konsultasi, menerbitkan laporan atau membuat disposisi/proker. Reset viewport browser ke ukuran normal.

## 23 Desember 2026 • Audit dan Publikasi Situs pada 320 px

- [x] Periksa Audit dan Kepatuhan pada browser in-app lebar 320 px. Tabel log dan riwayat pengaturan memiliki area gulir horizontal berlabel dan fokus keyboard; lebar halaman tidak melebar.
- [x] Periksa editor berita/agenda di Publikasi Situs. Uji awal menemukan elemen `fieldset` bawaan browser mempertahankan lebar minimum dan membuat scrollbar horizontal.
- [x] Atur fieldset editor agar ukuran inline mengikuti lebar form (`min-inline-size: 0`, lebar 100%, batas lebar 100%, `border-box`). CSS berhasil dibangun.
- [x] Verifikasi setelah memuat ulang sesi demo: pada viewport 320 px, `documentElement.clientWidth`, `documentElement.scrollWidth`, dan `body.scrollWidth` sama-sama 305 px; kedua fieldset selebar 239 px di dalam form, tanpa overflow horizontal.
- [x] Tutup editor tanpa menyimpan dan pulihkan ukuran viewport browser. Pratinjau konten lama hanya dibuka dan ditutup; tidak ada data yang ditempel atau diproses.

## 23 Desember 2026 • Pengaturan, Berita, dan Wilayah pada 320 px

- [x] Periksa tab Pengaturan & Fitur Publik: status situs, identitas visual, sakelar bagian publik, urutan beranda, pustaka modul, audit tautan/media, dan form KOP. Dokumen awalnya melebar 5 px akibat baris empat tombol warna stempel.
- [x] Ubah baris palet stempel agar dapat membungkus saat ruang sempit. CSS berhasil dibangun; setelah muat ulang pada viewport 320 px, keempat tombol berada dalam area form dan `documentElement.clientWidth`, `documentElement.scrollWidth`, serta `body.scrollWidth` semuanya 305 px.
- [x] Periksa tab Berita & Agenda dan Federasi Wilayah pada 320 px. Kartu konten serta daftar DPP/DPW tidak memperlebar dokumen. Tabel akun IAM tetap di wrapper gulir horizontal terlabel.
- [x] Tidak mengubah sakelar, urutan bagian, pengaturan KOP, berita, wilayah, atau akun. Reset viewport browser ke ukuran normal.

## 23 Desember 2026 • Website Publik pada 320 px

- [x] Periksa header/beranda, navigasi mobile, tautan KTA, dan field formulir publik pada browser in-app. Menu navigasi mobile membuka/menutup dan tautan KTA membawa viewport ke bagian pendaftaran; input formulir menumpuk satu kolom dan tetap berada dalam kartu.
- [x] Tabel kwitansi tetap memakai gulir horizontal lokal. Tidak mengisi atau mengirim form donasi, pendaftaran, konsultasi, maupun advokasi.
- [x] Temukan alamat email DPW yang melebar keluar kartu. Batasi lebar tautan dan izinkan pemenggalan teks; tautan email kemudian muat dalam kartu (194 px) dan wrapper tidak melebar.
- [x] Batasi tautan email sekretariat di footer dan izinkan email membungkus. Setelah build CSS serta muat ulang, konten email visual berada di dalam footer. Metrik halaman masih menunjukkan lebar dokumen 307 px terhadap area layout 305 px; sisa 2 px tampak terkait teks kontak `sr-only`, bukan email visual. Pertahankan teks bantu aksesibilitas.
- [x] Pulihkan ukuran viewport browser setelah pemeriksaan.

## 23 Desember 2026 • Breakpoint Situs Publik 375–1024 px

- [x] Pada viewport 375 × 812, konten situs mengisi lebar 360 px tanpa melebar. Tabel kwitansi tetap menggunakan gulir horizontal lokal.
- [x] Pada 768 × 900, formulir advokasi beralih ke dua kolom pada field kontak/lokasi dan tetap muat; lebar dokumen dan area layout sama-sama 753 px.
- [x] Pada 1024 × 900, navigasi desktop tampil dan footer/kartu kontak muat tanpa overflow; lebar dokumen dan area layout sama-sama 1009 px.
- [x] Pulihkan viewport browser ke ukuran semula dan kembalikan posisi halaman ke atas.

## 23 Desember 2026 • Pengaturan Portal pada 375–1024 px

- [x] Periksa Pengaturan & Fitur Publik pada 375 × 812, 768 × 900, dan 1024 × 900 melalui browser in-app. Panel status situs, kontrol KTA, identitas visual, serta opsi publik menyesuaikan lebar layar.
- [x] `documentElement.clientWidth`, `documentElement.scrollWidth`, dan `body.scrollWidth` konsisten: 360 px pada viewport 375, 753 px pada 768, dan 1009 px pada 1024. Tidak ada overflow horizontal.
- [x] Pastikan pratinjau/settings tersedia tanpa menyimpan nilai atau mengubah sakelar. Tidak ada error console browser selama pemeriksaan.
- [x] Reset override viewport setelah pemeriksaan.

## 23 Desember 2026 • Tab Pengawasan Superadmin pada 375 px

- [x] Buka tab Berita & Agenda, Akun & Jabatan, matriks RBAC, dan pemisahan tugas. Daftar artikel dan tautan detail tampil; form tulis warta serta form tambah akun dibuka dan ditutup tanpa menyimpan.
- [x] Tabel IAM dan audit memakai gulir horizontal lokal. Pada lebar viewport 375 px, client, document, dan body sama-sama 360 px; tabel tidak memperlebar halaman.
- [x] Periksa Sesi Login, Riwayat Aktivitas, Wilayah DPW, Arsip Berkas, dan Deadlock Breaker. Daftar/kartu dan tombol aksi muat dalam kontainer; tidak mencabut sesi, mengubah wilayah, mengunggah/unduh berkas, atau mengesahkan dokumen.
- [x] Periksa IAM pada 768 dan 1024 px. Lebar dokumen mengikuti viewport; tabel melampaui kontainer hanya pada ukuran kecil dan tersedia di wrapper gulir.
- [x] Tidak ada error console selama pemeriksaan; viewport dipulihkan setelahnya.

## 23 Desember 2026 • Panel Sistem Superadmin pada 768–1024 px

- [x] Ukur Berita & Agenda, Wilayah DPW, Arsip Berkas, Deadlock Breaker, Sesi Login, Riwayat Audit, dan Pengaturan Publik pada 768 × 900 serta 1024 × 900.
- [x] Di seluruh panel, lebar dokumen tidak melebihi area layout. Konten panel mengisi area utama yang tersedia; tabel besar tetap dibatasi ke wrapper gulir pada breakpoint kecil.
- [x] Tidak ada error console selama perpindahan tab/pengukuran. Tidak mengubah atau memproses data; reset viewport setelah pemeriksaan.

## 23 Desember 2026 • Penguatan Bukti Portabilitas V57

- [x] Perluas bundle sintetis dari 2 menjadi 3 wilayah (DPP, DPW Jabodetabek, DPW Sumatera berstatus persiapan) pada model 7 tabel.
- [x] Tambahkan cek primary ID dan kunci bisnis per tenant agar bundle duplikat ditahan sebelum penulisan.
- [x] Jalankan kembali V57: 10 pemeriksaan lulus. Jumlah asal dan tujuan sama; saldo DPP Dakwah Rp1.250.000, DPW Jabodetabek Wakaf Rp875.000, DPW Sumatera Zakat Rp420.000; varians Rp0. Orphan rekening dan konflik target ditahan.
- [x] Simpan tabel jumlah tenant di `docs/prd-revisi-07/15-prototipe-portabilitas-v57.md` dan ringkasan mesin di `outputs/v57-synthetic-portability-2026-12-23.json`.
- [x] Jalankan `npm test`: audit rujukan publik, 23 suite superadmin, dan 42 E2E lulus. Jalankan S37: 6 cek lulus. Seluruh data sintetis lokal.
- [x] Tandai hanya butir rekonsiliasi sintetis dan impor ulang idempoten pada inventaris Tahap 02. Gerbang workbook mutakhir, seluruh schema/handler, dan pemulihan production tetap terbuka.

## 23 Desember 2026 • Filter Metadata Arsip Drive pada Tahap 02

- [x] Temukan celah pada `listDriveFiles` dan `getDriveVaultSummary`: daftar dan ringkasan sebelumnya hanya memeriksa tenant, sehingga metadata folder privat bisa terlihat walau unduhannya ditolak.
- [x] Terapkan filter per kategori, tenant, dan kepemilikan KTA pada backend GAS; hitungan folder dan kuota mengikuti metadata yang dapat dilihat sesi.
- [x] Samakan filter daftar, ringkasan, hitungan folder dan pengambilan bytes di mode demo agar UI lokal tidak menyajikan metadata/isi yang backend tolak.
- [x] Tambahkan regresi izin: BPH tenant sendiri boleh melihat kategori yang diizinkan; anggota ditolak untuk bukti kas; KTA tenant lain ditolak. Perbarui `03-matriks-endpoint-handler.md` dan inventaris Tahap 02.
- [x] Bangun ulang `build/dist_Code.gs`; `npm test` lulus (audit referensi, 23 suite superadmin, 42 E2E), termasuk test demo daftar, ringkasan, jumlah folder privat dan penolakan bytes bukti kas. Hasil hanya membuktikan kode dan fixture sintetis, belum izin Drive atau workbook produksi.
- [ ] Tahap 02 masih menunggu workbook versi cocok, rekonsiliasi yang diizinkan, validasi akses/struktur Drive aktual, serta uji backup-pemulihan.

## 23 Desember 2026 • Allowlist Baca Endpoint Kas

- [x] Cocokkan hak Kas di matriks RBAC dengan handler GAS. Temukan bahwa `getKeuanganList` dan `getKasBalances` hanya membatasi tenant, sehingga pemanggil API langsung seperti Sekretaris/anggota dapat membaca transaksi atau saldo walau workspace Kas disembunyikan.
- [x] Tambahkan pemeriksaan peran baca di backend untuk Superadmin, Ketua, Bendahara, Pembina, dan Pengawas; pertahankan pembatasan tenant setelah allowlist.
- [x] Samakan allowlist di mode demo; sebelumnya mode demo hanya menolak kader biasa.
- [x] Tambahkan regresi backend dan demo: Superadmin/Ketua/Bendahara lolos; Sekretaris/anggota ditolak untuk daftar transaksi dan saldo.
- [x] Perbarui matriks endpoint dan inventaris Tahap 02. Rebuild bundle GAS dan jalankan kembali `npm test`.
- [x] Penelusuran yang sama menemukan `getAdvokasiList` dan `getMuallafList` juga hanya membatasi tenant. Batasi daftar perkara ke Superadmin/Ketua/Kadiv Hukum dan data Muallaf ke Superadmin/Ketua/Divisi Dakwah.
- [x] Tambahkan regresi penolakan untuk Sekretaris/Bendahara/non-Hukum dan akses untuk Ketua/Kadiv Dakwah. Mode demo juga memakai allowlist finance yang sama.
- [x] Temukan `getPendaftarList`/`getKtaList` tidak punya allowlist peran, dan demo memperluas daftar pendaftar pemilik ke lintas tenant. Batasi peran ke Superadmin/Ketua/Sekretaris/Pembina/Anggota, lalu batasi anggota ke pendaftar/KTA miliknya dalam tenant sendiri.
- [x] Samakan ownership filter pendaftar/KTA di demo; tambah tes akses sekretaris, penolakan bendahara, dan pembatasan pemilik/lintas tenant.
- [x] Lanjutkan audit ke endpoint baca surat, surat masuk, disposisi, program divisi, presensi, aset dan risalah. Tambahkan allowlist peran di backend GAS dan mode demo; sidebar tetap hanya lapisan tampilan.
- [x] Batasi daftar surat/disposisi Ketua Divisi pada penugasan divisinya dan hapus laporan divisi lain dari respons, termasuk field laporan lama.
- [x] Hentikan workspace Muallaf Ketua Divisi dari mengambil daftar KTA/pendaftar tenant-wide hanya untuk menghias presensi; nama anggota sudah ada pada rekaman attendance.
- [x] Tambahkan tes akses role dan redaksi laporan lintas divisi. Build GAS lulus; seluruh 42 E2E lulus setelah rebuild bundle. Hasil menguji fixture sintetis, bukan workbook atau layanan Drive produksi.
- [x] Lindungi daftar Radar Tabayyun dengan allowlist yang sama seperti alur pengelolaannya; Kadiv hanya Humas/Litbang/Sosmed/Hukum.
- [x] Batasi `getCausesList` yang dapat memuat kampanye donasi draf/nonaktif ke Superadmin/Ketua/Bendahara/Pembina/Pengawas; demo mengikuti allowlist yang sama, sedangkan endpoint publik tetap hanya mengirim kampanye aktif.
- [x] Normalisasi huruf besar/kecil kode divisi pada pemeriksaan daftar RSVP agar konfigurasi divisi yang sah tidak salah ditolak.
- [x] Samakan pembatasan role dan divisi pada handler demo surat masuk/disposisi. Hilangkan pembacaan daftar mentah dari getter UI demo dan uji lewat alur `Repo.loadWorkspace`.
- [x] Selaraskan `getDashboardStats` demo dengan tenant sesi: jumlah surat/pendaftar per tenant, saldo kas hanya untuk role yang berhak, dan quota/berkas hanya menghitung kategori yang dapat dilihat. Tambah tes tenant anggota serta penolakan tenant lain; suite penuh kembali lulus.
- [x] Tutup enumerasi ID pada `updatePublicHealthTask`: otorisasi scope Humas/Superadmin berjalan sebelum lookup, dan tugas tenant lain mengembalikan status yang sama dengan ID tidak ditemukan. Tambahkan regresi lintas tenant pada E2E V37.

## 23 Desember 2026 • Bukti regresi tenant dan audit tautan lokal

- [x] Bangun ulang bundle GAS dan jalankan `npm test` setelah perbaikan isolasi tugas kesehatan publik: audit referensi lulus, 23 suite superadmin lulus, dan 42 E2E lulus.
- [x] Buka Pengaturan & Fitur Publik di portal demo melalui browser in-app. Audit tautan/media selesai dengan 0 temuan internal dan 0 tautan eksternal untuk tinjauan manual; tidak mengubah konten atau sakelar.
- [x] Terima bukti regresi tenant pada lembar persetujuan roadmap R07. Bukti tetap lokal/sintetis dan tidak menutup gerbang workbook, Drive, pemulihan, maupun produksi pada Tahap 02.

## 23 Desember 2026 • Profil beban lokal V56 bertingkat

- [x] Jadikan pembaca publik, petugas, dan waktu pikir dapat diatur melalui environment pada `scripts/test-v56-local-load.mjs`; batasi konfigurasi ke bilangan bulat dan jumlah pembaca maksimum yang aman untuk harness lokal.
- [x] Saat pertama menjalankan profil 100/25, harness membagi hanya lima token staf ke 25 virtual user tanpa siklus sehingga 1.200 request palsu gagal `AUTH_EXPIRED`. Perbaiki pemilihan token secara bergilir dan ulangi profil; kegagalan itu milik harness, bukan API.
- [x] Profil 100 pembaca publik + 25 staf, 60 detik, 1 detik waktu pikir: 6.000/1.500 request, 0 galat; p95 348,30/536,02 ms. [Laporan](outputs/v56-local-profile-100-25-2026-12-23.json)
- [x] Profil 500/100 pada durasi sama: 12.679/2.500 request, 0 galat API, tetapi p95 3.326,42/3.397,14 ms melewati target awal 3.000 ms. [Laporan](outputs/v56-local-profile-500-100-2026-12-23.json)
- [x] Tandai V56 sebagai bukti lokal terbatas: 500/100 memberi sinyal batas server dev laptop, bukan hasil kapasitas produksi atau layanan GAS. P07, beban burst 2x dan penerimaan nasional tetap terbuka.
- [x] Validasi sintaks skrip, build ulang bundle GAS, dan jalankan ulang `npm test`: audit publik, 23 suite superadmin serta 42 E2E lulus. `git diff --check` bersih selain peringatan normal konversi LF/CRLF.

## 23 Desember 2026 • Pemulihan lintas runtime V57

- [x] Lingkungan kerja tidak memiliki `psql`, Docker, Podman, atau `sqlite3` CLI. Node 24 memiliki SQLite in-memory bawaan; gunakan sebagai runtime lokal kedua tanpa menetapkannya sebagai provider produksi.
- [x] Perluas `scripts/test-v57-portability.mjs` dengan pemulihan paket JSON PGlite ke SQLite, foreign key/unique checks, rekonsiliasi jumlah baris dan saldo integer-cent, impor ulang idempoten, serta rollback konflik.
- [x] Jalankan `npm run test:v57:portability` dengan dependensi PGlite dari direktori temp. Sepuluh pemeriksaan inti PGlite dan tiga pemeriksaan silang SQLite lulus; artefak `outputs/v57-synthetic-portability-2026-12-23.json` diperbarui.
- [x] Perbarui dokumen prototipe, review V54–V58, dan inventaris Tahap 02. Uji ini menambah bukti lintas runtime lokal, tetapi tidak membuktikan provider terkelola, blob, backup/restore atau cutover produksi.
- [x] Jalankan ulang `npm test` (audit publik, 23 suite superadmin, 42 E2E) dan `npm run test:s37:postgres` (6 pemeriksaan). Semuanya lulus; `git diff --check` hanya memberi peringatan konversi LF/CRLF.

## 23 Desember 2026 • Isolasi ID editorial lintas tenant

- [x] Audit handler editorial menemukan ID konten/revisi lintas wilayah dapat dibedakan dari ID acak melalui `FORBIDDEN_TENANT`; alur tinjauan juga mengungkap keberadaan konten asing.
- [x] Tambahkan `getPublicEditorialForSession_` pada GAS. Riwayat, pembaruan, simpan ID lama, pemulihan revisi, dan pengakuan tinjauan kini mengembalikan `NOT_FOUND` untuk tenant lain. Pemeriksaan tenant berjalan sebelum pemeriksaan kategori; revisi dengan tenant tidak cocok juga disamarkan.
- [x] Samakan simpan/pembaruan/riwayat/pemulihan/tinjauan mode demo. ID asing tidak lagi melaporkan sukses palsu atau `FORBIDDEN_TENANT`; editor rutin juga tidak dapat melihat atau memulihkan kategori internal.
- [x] Tambahkan E2E yang membandingkan ID asing dengan ID acak untuk riwayat, pembaruan, pemulihan, simpan dan tinjauan; pastikan permintaan silang tidak menggandakan konten.
- [x] Bangun ulang GAS dan jalankan `npm test`: audit rute, 23 suite superadmin dan 42 E2E lulus, termasuk akun Humas DPW mode demo. Catat kontrak di `API_CONTRACT.md`, matriks handler dan inventaris Tahap 02.
