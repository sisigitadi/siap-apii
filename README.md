# SIAP APII Enterprise (v3.6.0)
### Sistem Informasi Administrasi Pengurus Apologet Islam Indonesia

---

> **Pengembangan lokal R07** • [Status dan bukti pengembangan lokal Tahap 00–12](docs/prd-revisi-07/18-status-implementasi-lokal.md). Gunakan akun demo dan data sintetis. Petunjuk penerapan di dokumen lama tidak memberi izin rilis.

## Tentang SIAP APII Enterprise

**SIAP APII** (**Sistem Informasi Administrasi Pengurus Apologet Islam Indonesia**) adalah sistem tata kelola kelembagaan, persuratan dinas digital, transparansi keuangan syariah, dan pembinaan anggota berskala nasional untuk **Yayasan Apologet Islam Indonesia (APII)**.

Prototipe menghubungkan situs publik dan portal pengurus dengan simulasi Apps Script. Skema lokal mendeklarasikan 42 sheet. Penyimpanan Sheets tidak menjamin transaksi atomik lintas tabel. Jalankan `npm run verify:r07` untuk pemeriksaan lokal.

---

## Identitas & Standar Entitas

* **Nama Entitas:** Yayasan Apologet Islam Indonesia (APII)
* **Struktur Tenant:** DPP Nasional (`DPP_PUSAT`) dan DPW Wilayah (`DPW_*`) yang terisolasi per wilayah
* **Pengembang Resmi:** Sigit Adi Irianto (Freelance Software Engineer) | [WhatsApp](https://wa.me/6281358575678) | [sigitadi.id](https://sigitadi.id)
* **Kontak Sekretariat:** `sekretariat@apologetislamindonesia.org`

---

## Arsitektur Sistem

```
+-----------------------------------------------------------------------------------+
|                    MULTI-TENANT EDGE ROUTING (DPP & DPW)                          |
+-----------------------------------------------------------------------------------+
                                   |
         +-------------------------+-------------------------+
         |                                                   |
         v                                                   v
+----------------------------------+   +--------------------------------------------+
|     ZONA 1: LAYANAN PUBLIK       |   |     ZONA 2: RUANG KERJA PENGURUS SPA       |
|         (Directory: /public)     |   |          (Directory: /portal)              |
|                                  |   |                                            |
|  - Deteksi Wilayah Otomatis      |   |  - Topbar Multi-Tenant Switcher            |
|  - Alur Gulir Vertikal Terpadu   |   |  - 10 Workspaces Operasional Pimpinan      |
|  - Pendaftaran Anggota 100% Free |   |  - Live Virtual A4 Composer & Stamp Blend  |
|  - KTP Watermarker UU PDP <200KB |   |  - Pembukuan Kas Dual-Approval & 4 Dompet  |
|  - Transparansi Infaq & QRIS     |   |  - Kwitansi Proporsional Dual-Slip 30%:70% |
|  - Warta, Maklumat & Agenda      |   |  - KTA Digital CR80 ISO/IEC 7810 Canvas    |
|  - Pusat Verifikasi (Opsional)   |   |  - Smart WhatsApp Handover Relay           |
|  - Konsultasi Kristologi Anonim  |   |  - Kontrol Tampilan Layanan Publik         |
+----------------------------------+   +--------------------------------------------+
         |                                                   |
         +-------------------------+-------------------------+
                                   | (CORS text/plain JSON POST)
                                   v
+-----------------------------------------------------------------------------------+
|               BACKEND: GOOGLE APPS SCRIPT MODULAR / BUNDLED                       |
|   (apps-script/*.gs  -->  Compiled via Node.js to: build/dist_Code.gs)             |
|                                                                                   |
|  - Mutex LockService (Anti Race-Condition)                                        |
|  - 28 Google Sheets ACID Tables & Relational Lookups                              |
|  - Auth UUID Session 7-Hari & 8-Role RBAC                                         |
|  - Sharia Guard (Kas Zakat Khusus 8 Ashnaf; Anti Salah Salur)                     |
|  - Hijri Calendar Ummul Qura & Indonesian Terbilang Engine                        |
|  - 17 Modul Inovasi Dakwah Terintegrasi                                           |
|  - Google Drive Vault 3-Tier Security Hierarchy                                   |
+-----------------------------------------------------------------------------------+
```

---

## Struktur Direktori Proyek

```
Development Website DPP APII/
├── apps-script/                        # 17 Berkas Modul Backend Google Apps Script
│   ├── Database.gs                     # 28 Skema Tabel, Mutex Lock & Safe Query Engine
│   ├── Auth.gs                         # SHA-256 Hashing, 7-Day UUID Session & 8 Roles
│   ├── HijriEngine.gs                  # Kalkulator Ummul Qura / Kemenag
│   ├── TemplateSuratDocs.gs            # Layout A4, KOP DPP/DPW & Stempel Multiply
│   ├── Surat.gs                        # Alur Persuratan Keluar & Penomoran Otomatis
│   ├── SuratMasuk.gs                   # Buku Agenda Digital Surat Masuk
│   ├── Disposisi.gs                    # Multi-Divisi Disposisi & Instruksi Ketua
│   ├── ShariaGuard.gs                  # Validasi Syariah 8 Ashnaf Kas Zakat
│   ├── KwitansiEngine.gs               # Kwitansi Dual-Slip & Mesin Terbilang Rupiah
│   ├── Keuangan.gs                     # 4 Dompet Syariah & Dual-Approval Kas
│   ├── Divisi.gs                       # Manajemen Proker 7 Divisi (ART Ps 16) & LPJ
│   ├── Keanggotaan.gs                  # Pendaftaran Gratis, KTA 5-Tahun & NIA Urut
│   ├── InovasiDakwah.gs                # 17 Modul Inovasi (LBH, Muallaf, Maktabah, dll)
│   ├── NotificationDispatcher.gs       # Smart WhatsApp Relay (wa.me E.164)
│   ├── DriveVault.gs                   # Manajemen Berkas Arsip 3-Tier
│   ├── Setup.gs                        # Idempotent Database Initialization & Seeding
│   └── Code.gs                         # Central HTTP Router (doGet & doPost)
├── build/
│   └── dist_Code.gs                    # Single-file Bundle siap salin ke Google Apps Script
├── docs/
│   ├── API_CONTRACT.md                 # Kontrak resmi envelope & aksi GET/POST Portal <-> GAS
│   ├── DEPLOY_GUIDE.md                 # Runbook deploy produksi (GAS, Vercel, cPanel & QRIS)
│   └── FULLSTACK_V3.2.md               # Keputusan arsitektur fullstack server-authoritative
├── portal/                             # ZONA 2: Ruang Kerja Pengurus Private SPA
│   ├── env.js                          # Konfigurasi __APII_CONFIG__.API_URL spesifik lingkungan
│   ├── config.js                       # Deteksi API_URL, RUNTIME_MODE (server/demo) & ApiClient
│   ├── state.js                        # Cache in-memory (tanpa localStorage db pada mode server)
│   ├── repo.js                         # Layer sinkronisasi Repo.call / loadWorkspace / gate sandi
│   ├── adapters.js                     # Normalisasi snake_case <-> camelCase & dd-mm-yyyy
│   ├── auth.js                         # Sesi token UUID, bootstrap, login & ganti sandi wajib
│   ├── app.js                          # Shell inti SPA, navigasi & router 10 workspace
│   ├── lib/a4.js                       # Builder dokumen virtual A4, KOP dinamis & stempel
│   ├── lib/qr.js                       # Encoder QR ISO/IEC 18004 & EMVCo CRC-16 mandiri
│   ├── modules/*.js                    # Adapter server & handler demo per workspace
│   ├── workspaces/*.js                 # Antarmuka UI per workspace (10 modul + audit.js)
│   ├── demo/{core,accounts}.js         # Mesin mock lokal & 21 akun Demo123 (khusus mode demo)
│   ├── src.css                         # Sumber CSS Tailwind & komponen cetak Field Notes
│   ├── styles.css                      # CSS terkompilasi produksi (via npm run build:css)
│   ├── index.html                      # Single-File SPA Shell Lengkap
│   ├── manifest.json                   # Web App Manifest PWA Pengurus
│   └── sw.js                           # Service Worker Offline Caching (v3.6.0)
├── public/                             # ZONA 1: Layanan Publik Berkelanjutan
│   ├── env.js                          # Konfigurasi __APII_CONFIG__.API_URL spesifik lingkungan
│   ├── config.js                       # Pengaturan publik, RUNTIME_MODE & ApiClient
│   ├── lib/qr.js                       # Encoder QR ISO/IEC 18004 & EMVCo QRIS CRC-16 mandiri
│   ├── app.js                          # Subdomain Sniffer, Hash Router, KTP Watermarker
│   ├── src.css                         # Sumber CSS Tailwind untuk desain editorial publik APII
│   ├── styles.css                      # CSS terkompilasi produksi (via npm run build:css)
│   ├── index.html                      # Landing Page Publik Adaptif & Verification Hub
│   ├── manifest.json                   # Web App Manifest PWA Publik
│   └── sw.js                           # Service Worker Offline Caching (v3.6.0)
├── scripts/
│   ├── lib/gas-vm.mjs                  # Runtime VM Google Apps Script untuk dev & pengujian
│   ├── dev-server.mjs                  # Server lokal + jembatan /api GAS VM (setup + fixtures)
│   ├── build-apps-script.mjs           # Node.js Syntax Gate & Single-file Bundler
│   ├── build-css.mjs                   # Kompiler Tailwind CSS statis untuk public/ & portal/
│   ├── package-cpanel.mjs              # Pengemas dist/cpanel + .htaccess CSP & env.example.js
│   ├── test-superadmin-suite.mjs       # Suite pengujian RBAC, VM, Antislop & Route Parity (23 uji)
│   ├── test-fullstack-e2e.mjs          # Suite pengujian E2E Fullstack Portal <-> GAS VM (24 uji)
│   ├── test-audit-verification.mjs     # Suite Chrome CDP 6-viewport & regresi UI (31 langkah)
│   ├── generate-diagrams.mjs           # Image Exporter 7 Diagram Alur SIAP APII
│   └── generate-html.mjs               # Kompiler Dokumen Panduan Eksekutif Base64
├── assets/diagrams/                    # 7 Diagram Arsitektur Format PNG & JPG
├── DESIGN.md                           # Sistem desain Field Notes untuk portal pengurus
├── public/DESIGN.md                    # Sistem desain editorial untuk website publik APII
├── prd.md                              # Indeks rancangan dan revisi
├── revisi.md                           # Catatan Revisi Resmi v3.0.0 - v3.6.0
├── vercel.json                         # Konfigurasi Static Deploy Vercel (outputDirectory ".") & Isolasi Edge
├── PANDUAN_EKSEKUTIF_DAN_FITUR_SIAP_APII.md   # Dokumen Presentasi Klien
└── README.md                           # Dokumentasi Panduan Utama (Berkas ini)
```

---

## Panduan Instalasi & Deployment

### 1. Deploy Backend ke Google Apps Script (Manual)

1. Bangun berkas distribusi tunggal backend di mesin lokal dengan menjalankan:
   ```bash
   npm run build:gas
   ```
   Perintah ini memvalidasi sintaks seluruh 17 modul di `apps-script/*.gs` dan menggabungkannya ke `build/dist_Code.gs`.
2. Buka Google Spreadsheet target Yayasan APII, lalu buka menu **Extensions -> Apps Script** (atau buat proyek baru terikat Spreadsheet di [script.google.com](https://script.google.com)).
3. Salin seluruh isi `build/dist_Code.gs` ke editor Apps Script menggantikan `Code.gs` (atau salin per modul di `apps-script/*.gs` secara manual).
4. Jalankan fungsi **`setup()`** dari editor Apps Script:
   * Bersifat **idempotent** (aman dijalankan ulang dan otomatis menambahkan kolom skema baru ke sheet yang sudah ada).
   * Membuat 40 tabel Google Sheets dan data master awal (wilayah aktif, rekening, pengaturan, dan bank dalil).
   * Membuat **tepat 1 akun Superadmin** (`username: admin`) dengan kata sandi acak kriptografis dan status `must_change_password = true` (tidak ada akun demo `Demo123` atau sandi statis di produksi).
5. Buka tab **Executions** di editor Apps Script dan catat kata sandi acak sementara milik `admin` dari log `Logger.log` (`Password Sementara: ...`).
6. Klik **Deploy -> New deployment**:
   * Pilih tipe: **Web App**.
   * Description: `SIAP APII v3.6.0 Production`.
   * Execute as: **Me (akun Google Anda)**.
   * Who has access: **Anyone** (wajib agar Layanan Publik dan Ruang Kerja Pengurus dapat mengakses endpoint Web App).
7. Salin URL Web App yang dihasilkan (`https://script.google.com/macros/s/.../exec`), lalu konfigurasikan tanpa mengubah source code inti:
   * Isi `window.__APII_CONFIG__ = { API_URL: 'https://script.google.com/macros/s/.../exec' };` di `public/env.js` dan `portal/env.js`, **atau** uji sementara lewat `localStorage.setItem('siap_apii_api_url', 'https://script.google.com/macros/s/.../exec')`.
8. Masuk ke aplikasi pengurus menggunakan `admin` dan kata sandi sementara dari langkah 5. Sistem akan memunculkan modal wajib ganti kata sandi (`PASSWORD_CHANGE_REQUIRED`) sebelum membuka ruang kerja. Akun pengurus lain dibuat oleh Superadmin melalui menu **Sistem -> Manajemen Pengurus (IAM)** yang menerbitkan kata sandi sementara satu kali pakai.

### 2. Deploy Frontend ke Vercel (Otomatis via GitHub)

Berkas `vercel.json` dikonfigurasi untuk deploy statis zero-build (`buildCommand: null`, `outputDirectory: "."`) yang dikombinasikan dengan `.vercelignore` (untuk deploy via Vercel CLI) serta aturan `redirects` di lapisan Edge Vercel (untuk deploy via Git) agar direktori backend (`apps-script/`), skrip internal (`scripts/`), `docs/`, `build/`, `*.md`, `package.json`, dan `src.css` tidak dapat diakses publik dari CDN. Konfigurasi ini juga menyertakan header HSTS, Permissions-Policy, Content-Security-Policy, `Cache-Control: no-cache` pada `sw.js`/`env.js` (baik pada root maupun `/public`/`/portal`), serta redirect `/verifikasi` -> `/#/verifikasi`.

### 3. Deploy Frontend ke cPanel / Shared Hosting (Apache / LiteSpeed)

1. Jalankan `npm run build && npm run package:cpanel` untuk menghasilkan `dist/cpanel/` (atau arsip `dist/siap-apii-v3.6.0-cpanel.zip`).
2. Unggah isi `dist/cpanel/` (termasuk file tersembunyi `.htaccess`) ke direktori root domain (`public_html/`).
3. Salin contoh konfigurasi dari `env.example.js` ke `public/env.js` serta `portal/env.js`, lalu isikan URL Web App GAS produksi pada `window.__APII_CONFIG__.API_URL`.
4. Pastikan modul Apache `mod_headers` dan `mod_rewrite` aktif agar proteksi `env.example.js`, CSP (`script-src-attr 'unsafe-inline'`), dan redirect `/verifikasi` berjalan normal.

> Lihat runbook lengkap pasca-deploy, konfigurasi EMVCo QRIS, dan smoke test produksi di [docs/DEPLOY_GUIDE.md](./docs/DEPLOY_GUIDE.md).

---

### 4. Mode Runtime & Pengembangan Lokal (`RUNTIME_MODE`)

Frontend (`/public` dan `/portal`) berupa berkas statis murni tanpa bundler dan dapat di-host di cPanel, Cloudflare Pages, Netlify, Vercel, atau GitHub Pages:

* **Mode Server (Default Produksi & Localhost `/api`):**
  * Seluruh lingkungan produksi berjalan dalam `RUNTIME_MODE = 'server'`.
  * Aplikasi membaca dan menulis langsung ke Google Apps Script Web App (`CONFIG.API_URL` atau `/api` saat dijalankan via `npm run dev`).
  * Tidak ada fallback diam-diam ke `localStorage`, dan pada aplikasi pengurus snapshot database tidak pernah ditulis ke `localStorage` (kepatuhan UU PDP No. 27/2022). Bila API belum dikonfigurasi atau jaringan terputus, tampilan menampilkan status error beserta tombol **Coba Lagi**.
* **Mode Demo (`MODE DEMO`):**
  * Hanya aktif secara eksplisit apabila URL dibuka dengan parameter query `?demo=1` (status disimpan per tab di `sessionStorage`, dan dapat dimatikan dengan `?demo=0`) atau pada host demo terkonfigurasi.
  * Menampilkan banner **MODE DEMO** yang jelas dan menggunakan handler `DemoBackend` serta 21 akun fixture (`Demo123`) yang diisolasi di `portal/demo/`.
* **Pengembangan Lokal (Dev Server + GAS VM Bridge):**
  * Jalankan `npm run dev` untuk membuka Layanan Publik (`http://localhost:3000/`), Ruang Kerja Pengurus (`http://localhost:3000/portal/`), dan jembatan GAS lokal (`http://localhost:3000/api`) yang mengeksekusi `setup()` diikuti `seedDevFixtures_()` secara otomatis.

---

## Fitur Utama & Keunggulan

### 1. Naskah Surat Keluar (Live Virtual A4 Composer)
* Tampilan visual presisi kertas **A4 ($210 \times 297\text{ mm}$)** dengan KOP resmi dinamis (DPP Pusat / DPW Wilayah), basmalah kaligrafi Arab, dan penomoran otomatis berurutan (`005/SM-DPP-APII/XI/2026`).
* Otorisasi pengesahan berstempel basah digital dengan teknologi CSS blend mode `multiply`.
* Terintegrasi cetak langsung atau simpan sebagai PDF beresolusi tinggi via fitur cetak browser.
* Dilengkapi kode verifikasi hash integrity SHA-256 untuk pencocokan keabsahan naskah.

### 2. Pembukuan Kas 4 Dompet Syariah & Dual-Approval
* **Pemisahan 4 Dompet:**
  1. *Kas Operasional Dakwah:* Biaya rutin, ATK, server, listrik, sekretariat.
  2. *Kas Zakat (Ashnaf Guard):* Khusus 8 Ashnaf syar'i (Fisabilillah, Fakir, Miskin, Muallaf, dll).
  3. *Kas Infaq & Shadaqah:* Kegiatan dakwah umum, seminar kristologi komparatif.
  4. *Kas Wakaf Produktif:* Pembebasan lahan, pembangunan studio dakwah dan markaz abadi.
* **Dual-Approval:** Setiap pengeluaran kas (BKK) wajib mendapatkan persetujuan Ketua sebelum dapat dicairkan oleh Bendahara.
* **Kwitansi Dual-Slip (Proporsional $30\% : 70\%$):**
  * Slip 1 ($30\%$): Arsip Bendahara Yayasan.
  * Slip 2 ($70\%$): Bukti Sah Pembayar / Muzakki.
  * Dilengkapi konversi angka ke terbilang otomatis Bahasa Indonesia (*e.g.* Rp 15.000.000 $\to$ *"Lima Belas Juta Rupiah"*).

### 3. Keanggotaan & KTA Digital CR80 (ISO/IEC 7810 ID-1)
* Pendaftaran anggota **100% Gratis** tanpa pungutan biaya atau iuran apa pun.
* Masa berlaku KTA dikunci **5 tahun penuh** sejak tanggal pengesahan.
* Renderer Canvas presisi kartu fisik ($1012 \times 638\text{ px}$ @ 300 DPI) lengkap dengan ornamen emas Islami, foto resmi, chip EMV, QR validasi, dan nomor NIA unik.
* Tombol unduh langsung gambar KTA berkualitas tinggi dalam format PNG.

### 4. Proteksi KTP Kepatuhan UU PDP No. 27/2022
* Saat calon anggota mengunggah foto KTP pada halaman pendaftaran publik, foto diproses langsung di peramban pengguna (*client-side HTML5 Canvas*).
* Otomatis dibubuhi stempel watermark diagonal berulang:
  `"HANYA UNTUK PENDAFTARAN ANGGOTA YAYASAN APOLOGET ISLAM INDONESIA • [WAKTU/TANGGAL] • UU PDP NO. 27/2022"`
* Otomatis dikompresi ke format WebP di bawah **200 KB**, mencegah penyalahgunaan data pribadi oleh pihak yang tidak bertanggung jawab.

### 5. Smart WhatsApp Handover Relay
* Notifikasi pendaftaran anggota diarahkan melalui tautan pre-filled WhatsApp resmi (`wa.me` standar E.164) **khusus antar-pengurus internal** (Pemohon $\to$ Sekretaris $\to$ Ketua $\to$ Sekretaris).
* **Prinsip Privasi Ketat:** Sistem tidak pernah mengirim pesan WhatsApp spam ke nomor pelamar umum.

### 6. Pusat Verifikasi Dokumen (Opsional via Superadmin)
* Menyediakan layanan pemeriksaan keabsahan dokumen yang dapat diaktifkan atau dinonaktifkan oleh Superadmin:
  * **Cek Surat Dinas:** Berdasarkan nomor naskah surat atau hash SHA-256.
  * **Cek KTA Digital:** Berdasarkan Nomor Induk Anggota (NIA) atau NIK terdaftar.
  * **Cek Kwitansi Kas:** Berdasarkan nomor bukti kas masuk (BKM) atau kas keluar (BKK).
* Menampilkan hasil verifikasi resmi yayasan secara langsung sesuai status pengesahan.

---

## Perintah Uji Coba & Build

```bash
# 1. Validasi & gabungkan modul backend GAS -> build/dist_Code.gs
npm run build:gas

# 2. Kompilasi CSS publik APII dan portal pengurus -> public/styles.css & portal/styles.css
npm run build:css

# 3. Kompilasi dokumentasi eksekutif -> PANDUAN_EKSEKUTIF_DAN_FITUR_SIAP_APII.html
npm run build:docs

# 4. Build lengkap (build:gas + build:css + build:docs)
npm run build

# 5. Kemas paket siap unggah cPanel & output produksi Vercel -> dist/cpanel/
npm run package:cpanel

# 6. Jalankan dev server lokal + jembatan /api GAS VM (setup + seedDevFixtures_)
npm run dev

# 7. Jalankan suite Superadmin/VM (23 uji) & Fullstack E2E (24 uji)
npm test

# 8. Jalankan audit end-to-end Headless Chrome CDP (6 viewport & 31 langkah)
node scripts/test-audit-verification.mjs
```

---

* **Rencana & Panduan Desain:** [public/DESIGN.md](./public/DESIGN.md) menjelaskan identitas editorial website publik APII. [DESIGN.md](./DESIGN.md) menjelaskan sistem Field Notes untuk portal pengurus. Kedua permukaan menjaga kontras dan target sentuh minimal `44px`; encoder QR berada di `public/lib/qr.js` dan `portal/lib/qr.js`.

## Dukungan Teknis & Konsultasi

Untuk pertanyaan implementasi, integrasi domain kustom, atau kustomisasi fitur lebih lanjut:

**Sigit Adi Irianto**
* **Jabatan:** Freelance Software Engineer & Lead Architect
* **WhatsApp:** [+62 813-5857-5678](https://wa.me/6281358575678)
* **Website Portofolio:** [sigitadi.id](https://sigitadi.id)
* **Organisasi Klien:** Yayasan Apologet Islam Indonesia (APII)

