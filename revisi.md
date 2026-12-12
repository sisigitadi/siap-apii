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
   - Seluruh eksekusi dicatat permanen dalam WORM Audit Trail dengan tag `SUPERADMIN_OVERRIDE`.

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

