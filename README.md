# SIAP APII Enterprise (v3.2.0)
### Sistem Informasi & Administrasi Terpadu Yayasan Apologet Islam Indonesia
**SK Kemenkumham RI No. AHU-0014970.AH.01.04.Tahun 2023**

---

## 🌟 Tentang SIAP APII Enterprise

**SIAP APII Enterprise** adalah sistem tata kelola kelembagaan, persuratan dinas digital, transparansi keuangan syariah, dan pembinaan anggota berskala nasional yang dikembangkan khusus untuk **Yayasan Apologet Islam Indonesia (APII)**.

Sistem dirancang dengan arsitektur **Serverless Zero-Cloud-Cost** memanfaatkan ekosistem Google Workspace (Google Apps Script, Google Sheets 28 Tabel ACID, dan Google Drive Vault) yang dipadukan dengan **Dwi-Portal Responsive** (Portal Publik Adaptif dan Portal Pengurus Private SPA 10-Workspace).

---

## 🏛️ Legalitas & Standar Entitas

* **Nama Entitas:** Yayasan Apologet Islam Indonesia (APII)
* **Nomor SK Kemenkumham RI:** `AHU-0014970.AH.01.04.Tahun 2023`
* **Domain Dasar:**
  * DPP Nasional: `apologetislamindonesia.or.id`
  * DPW Wilayah: `{wilayah}.apologetislamindonesia.or.id` (contoh: `jabodetabek.apologetislamindonesia.or.id`)
* **Pengembang Resmi:** Sigit Adi Irianto (Freelance Software Engineer) | [WhatsApp](https://wa.me/6281358575678) | [sigitadi.id](https://sigitadi.id)

---

## 📐 Arsitektur Sistem

```
+-----------------------------------------------------------------------------------+
|                            WILDCARD DNS CLOUDFLARE                                |
|  *.apologetislamindonesia.or.id  /  apologetislamindonesia.or.id                 |
+-----------------------------------------------------------------------------------+
                                   |
         +-------------------------+-------------------------+
         |                                                   |
         v                                                   v
+----------------------------------+   +--------------------------------------------+
|     ZONA 1: PORTAL PUBLIK        |   |       ZONA 2: PORTAL PENGURUS SPA          |
|         (Directory: /public)     |   |          (Directory: /portal)              |
|                                  |   |                                            |
|  - Subdomain Sniffer (DPP / DPW) |   |  - Topbar Multi-Tenant Switcher            |
|  - Pendaftaran Anggota 100% Free |   |  - 10 Workspaces Operasional Pimpinan      |
|  - KTP Watermarker UU PDP <200KB |   |  - Live Virtual A4 Composer & Stamp Blend  |
|  - Transparansi Infaq & QRIS     |   |  - Pembukuan Kas Dual-Approval & 4 Dompet  |
|  - Warta, Maklumat & Agenda      |   |  - Kwitansi Proporsional Dual-Slip 30%:70% |
|  - Unified Public Verif Hub      |   |  - KTA Digital CR80 ISO/IEC 7810 Canvas    |
|  - Konsultasi Kristologi Anonim  |   |  - Smart WhatsApp Handover Relay           |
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

## 📂 Struktur Direktori Proyek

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
│   └── FULLSTACK_V3.2.md               # Keputusan arsitektur fullstack server-authoritative
├── portal/                             # ZONA 2: Portal Pengurus Private SPA
│   ├── config.js                       # Deteksi API_URL, RUNTIME_MODE (server/demo) & ApiClient
│   ├── state.js                        # Cache in-memory (tanpa localStorage db pada mode server)
│   ├── repo.js                         # Layer sinkronisasi Repo.call / loadWorkspace / gate sandi
│   ├── adapters.js                     # Normalisasi snake_case <-> camelCase & dd-mm-yyyy
│   ├── auth.js                         # Sesi token UUID, bootstrap, login & ganti sandi wajib
│   ├── app.js                          # Shell inti SPA, navigasi & router 10 workspace
│   ├── lib/a4.js                       # Builder dokumen virtual A4, KOP dinamis & stempel
│   ├── modules/*.js                    # Adapter server & handler demo per workspace
│   ├── workspaces/*.js                 # Antarmuka UI per workspace (10 modul)
│   ├── demo/{core,accounts}.js         # Mesin mock lokal & 21 akun Demo123 (khusus mode demo)
│   ├── index.html                      # Single-File SPA Shell Lengkap
│   ├── manifest.json                   # Web App Manifest PWA Pengurus
│   └── sw.js                           # Service Worker Offline Caching
├── public/                             # ZONA 1: Portal Publik Adaptif
│   ├── config.js                       # Pengaturan publik, RUNTIME_MODE & ApiClient
│   ├── app.js                          # Subdomain Sniffer, Hash Router, KTP Watermarker
│   ├── index.html                      # Landing Page Publik Adaptif & Verification Hub
│   ├── manifest.json                   # Web App Manifest PWA Publik
│   └── sw.js                           # Service Worker Offline Caching
├── scripts/
│   ├── lib/gas-vm.mjs                  # Runtime VM Google Apps Script untuk dev & pengujian
│   ├── dev-server.mjs                  # Server lokal + jembatan /api GAS VM (setup + fixtures)
│   ├── build-apps-script.mjs           # Node.js Syntax Gate & Single-file Bundler
│   ├── test-superadmin-suite.mjs       # Suite pengujian RBAC, VM, Antislop & Route Parity
│   ├── test-fullstack-e2e.mjs          # Suite pengujian E2E Fullstack Portal <-> GAS VM
│   ├── generate-diagrams.mjs           # Image Exporter 7 Diagram Alur SIAP APII
│   └── generate-html.mjs               # Kompiler Dokumen Panduan Eksekutif Base64
├── assets/diagrams/                    # 7 Diagram Arsitektur Format PNG & JPG
├── prd.md                              # Blueprint Teknis Lengkap 28 Tabel & 10 Workspace
├── revisi.md                           # Catatan Revisi Resmi v3.0.0 - v3.2.0
├── PANDUAN_EKSEKUTIF_DAN_FITUR_SIAP_APII.md   # Dokumen Presentasi Klien
└── README.md                           # Dokumentasi Panduan Utama (Berkas ini)
```

---

## 🚀 Panduan Instalasi & Deployment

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
   * Membuat 28 tabel Google Sheets ACID dan data master awal (wilayah aktif, rekening, pengaturan, dan bank dalil).
   * Membuat **tepat 1 akun Superadmin** (`username: admin`) dengan kata sandi acak kriptografis dan status `must_change_password = true` (tidak ada akun demo `Demo123` atau sandi statis di produksi).
5. Buka tab **Executions** di editor Apps Script dan catat kata sandi acak sementara milik `admin` dari log `Logger.log` (`Password Sementara: ...`).
6. Klik **Deploy -> New deployment**:
   * Pilih tipe: **Web App**.
   * Description: `SIAP APII v3.2.0 Production`.
   * Execute as: **Me (akun Google Anda)**.
   * Who has access: **Anyone** (wajib agar Portal Publik & Pengurus dapat mengakses endpoint Web App).
7. Salin URL Web App yang dihasilkan (`https://script.google.com/macros/s/.../exec`), lalu konfigurasikan pada frontend:
   * Tetapkan `CONFIG.API_URL` di `portal/config.js` dan `public/config.js`, **atau** simpan override di peramban pada `localStorage.setItem('siap_apii_api_url', 'https://script.google.com/macros/s/.../exec')`.
8. Login ke Portal Pengurus menggunakan `admin` dan kata sandi sementara dari langkah 5. Sistem akan memunculkan modal wajib ganti kata sandi (`PASSWORD_CHANGE_REQUIRED`) sebelum membuka workspace. Akun pengurus lain dibuat oleh Superadmin melalui menu **Sistem -> Manajemen Pengurus (IAM)** yang menerbitkan kata sandi sementara satu kali pakai.

---

### 2. Frontend & Mode Demo (`RUNTIME_MODE`)

Frontend (`/public` dan `/portal`) berupa berkas statis murni tanpa bundler dan dapat di-host di Cloudflare Pages, Netlify, Vercel, atau GitHub Pages:

* **Mode Server (Default Produksi & Localhost `/api`):**
  * Seluruh host selain domain demo berjalan dalam `RUNTIME_MODE = 'server'`.
  * Portal membaca dan menulis langsung ke Google Apps Script Web App (`CONFIG.API_URL` atau `/api` saat dijalankan via `npm run dev`).
  * Tidak ada fallback diam-diam ke `localStorage`, dan pada Portal Pengurus snapshot database tidak pernah ditulis ke `localStorage` (kepatuhan UU PDP No. 27/2022). Bila API belum dikonfigurasi atau jaringan terputus, tampilan menampilkan status error beserta tombol **Coba Lagi**.
* **Mode Demo (`MODE DEMO`):**
  * Hanya aktif secara eksplisit apabila hostname cocok dengan `siapii.sigitadi.id` (atau `www.siapii.sigitadi.id`) **atau** URL dibuka dengan parameter query `?demo=1` (status disimpan per tab di `sessionStorage`, dan dapat dimatikan dengan `?demo=0`).
  * Menampilkan banner **MODE DEMO** yang jelas dan menggunakan handler `DemoBackend` serta 21 akun fixture (`Demo123`) yang diisolasi di `portal/demo/`.
* **Pengembangan Lokal (Dev Server + GAS VM Bridge):**
  * Jalankan `npm run dev` untuk membuka Portal Publik (`http://localhost:3000/`), Portal Pengurus (`http://localhost:3000/portal/`), dan jembatan GAS lokal (`http://localhost:3000/api`) yang mengeksekusi `setup()` diikuti `seedDevFixtures_()` secara otomatis.

---

## 🔑 Fitur Utama & Keunggulan

### 1. Naskah Surat Keluar (Live Virtual A4 Composer)
* Tampilan visual presisi kertas **A4 ($210 \times 297\text{ mm}$)** dengan KOP resmi dinamis (DPP Pusat / DPW Wilayah), basmalah kaligrafi Arab, dan penomoran otomatis berurutan (`005/SM-DPP-APII/XI/2026`).
* Otorisasi pengesahan berstempel basah digital dengan teknologi CSS blend mode `multiply`.
* Terintegrasi cetak langsung atau simpan sebagai PDF beresolusi tinggi via fitur cetak browser.
* Dilengkapi kode verifikasi hash integrity SHA-256 dan footer rujukan ke portal publik.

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
* Saat calon anggota mengunggah foto KTP pada Portal Publik, foto diproses langsung di peramban pengguna (*client-side HTML5 Canvas*).
* Otomatis dibubuhi stempel watermark diagonal berulang:
  `"HANYA UNTUK PENDAFTARAN ANGGOTA YAYASAN APOLOGET ISLAM INDONESIA • [WAKTU/TANGGAL] • UU PDP NO. 27/2022"`
* Otomatis dikompresi ke format WebP di bawah **200 KB**, mencegah penyalahgunaan data pribadi oleh pihak yang tidak bertanggung jawab.

### 5. Smart WhatsApp Handover Relay
* Notifikasi pendaftaran anggota diarahkan melalui tautan pre-filled WhatsApp resmi (`wa.me` standar E.164) **khusus antar-pengurus internal** (Pemohon $\to$ Sekretaris $\to$ Ketua $\to$ Sekretaris).
* **Prinsip Privasi Ketat:** Sistem tidak pernah mengirim pesan WhatsApp spam ke nomor pelamar umum.

### 6. Unified Public Verification Hub
* Menyediakan pusat pemeriksaan keabsahan satu pintu bagi masyarakat umum:
  * **Cek Surat Dinas:** Berdasarkan nomor naskah surat atau hash SHA-256.
  * **Cek KTA Digital:** Berdasarkan Nomor Induk Anggota (NIA) atau NIK terdaftar.
  * **Cek Kwitansi Kas:** Berdasarkan nomor bukti kas masuk (BKM) atau kas keluar (BKK).
* Mengeluarkan lencana verifikasi berstempel legalitas SK Kemenkumham RI.

---

## 🛠️ Perintah Uji Coba & Build

```bash
# Re-build dan validasi bundle Google Apps Script (menghasilkan build/dist_Code.gs)
npm run build:gas

# Build lengkap backend GAS + dokumentasi HTML
npm run build

# Jalankan dev server lokal + jembatan /api GAS VM (setup + seedDevFixtures_)
npm run dev

# Jalankan seluruh suite pengujian (unit, RBAC, antislop, route parity & fullstack E2E)
npm test
```

---

## 📞 Dukungan Teknis & Konsultasi

Untuk pertanyaan implementasi, integrasi domain kustom, atau kustomisasi fitur lebih lanjut:

**Sigit Adi Irianto**
* **Jabatan:** Freelance Software Engineer & Lead Architect
* **WhatsApp:** [+62 813-5857-5678](https://wa.me/6281358575678)
* **Website Portofolio:** [sigitadi.id](https://sigitadi.id)
* **Organisasi Klien:** Yayasan Apologet Islam Indonesia (APII)

