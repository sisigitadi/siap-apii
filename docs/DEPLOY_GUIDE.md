# Panduan Deployment & Operasional Rilis SIAP APII Enterprise v3.6.0

Dokumen ini menjadi runbook resmi untuk merilis SIAP APII Enterprise v3.6.0 ke lingkungan produksi (**Google Apps Script**, **Vercel**, dan **cPanel Apache/LiteSpeed**).

---

## 1. Prasyarat & Tiga Artefak Rilis

Pastikan Node.js `>= 18.0.0` terpasang di mesin build lokal, lalu jalankan:

```bash
npm ci
npm run build
npm run package:cpanel
```

Perintah tersebut memvalidasi sintaks modul serta menghasilkan tiga artefak utama:
1. **`build/dist_Code.gs`**: Gabungan tervalidasi dari 17 modul `apps-script/*.gs` untuk disalin ke editor Google Apps Script.
2. **`dist/cpanel/`**: Direktori runtime statis terisolasi (`/public`, `/portal`, `public/lib/qr.js`, `portal/lib/qr.js`, `.htaccess`, `env.example.js`) tanpa source backend, skrip, maupun dokumen internal.
3. **`dist/siap-apii-v3.6.0-cpanel.zip`**: Arsip ZIP siap unggah ke `public_html/` pada hosting cPanel.

---

## 2. Deploy Backend ke Google Apps Script (GAS)

1. Buka Google Spreadsheet target Yayasan APII, lalu buka **Extensions -> Apps Script**.
2. Buka berkas [build/dist_Code.gs](../build/dist_Code.gs), salin seluruh isinya ke `Code.gs` di editor Apps Script, dan simpan.
3. Jalankan fungsi **`setup()`** dari editor Apps Script:
   - Fungsi ini idempotent: aman dijalankan ulang untuk memperbarui struktur kolom pada 28 sheet ACID tanpa menimpa data yang sudah ada.
   - Pada pemasangan baru, `setup()` membuat tepat **1 akun Superadmin** (`username: admin`) dengan kata sandi acak dan status `must_change_password = true`.
4. Buka tab **Executions** pada editor Apps Script dan catat kata sandi acak sementara akun `admin` (`Password Sementara: ...`). Kata sandi ini hanya dicetak saat `setup()` awal dan wajib diganti pada login pertama.
5. Klik **Deploy -> New deployment** (atau **Manage deployments -> Edit** untuk pembaruan URL yang sama):
   - Type: **Web app**
   - Description: `SIAP APII v3.6.0 Production`
   - Execute as: **Me** (akun pemilik Spreadsheet/Drive)
   - Who has access: **Anyone**
6. Salin Web App URL (`https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`) dan uji langsung endpoint `ping` di browser atau `curl`:
   ```text
   https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec?action=ping
   ```
   Respons yang diharapkan berisi `"ok": true` dan `"system": "SIAP APII v3.6.0 Enterprise"`.

---

## 3. Deploy Frontend ke Vercel (Otomatis via GitHub)

Konfigurasi di [vercel.json](../vercel.json) dan [.vercelignore](../.vercelignore) sudah mengatur:
- **`framework`**: `null`
- **`buildCommand`**: `null` (aset statis `public/` dan `portal/` sudah terkompilasi langsung di repositori)
- **`outputDirectory`**: `.`
- **Isolasi Publik (Edge & CLI)**: `.vercelignore` mengecualikan berkas non-runtime saat deploy via Vercel CLI, sedangkan aturan `redirects` di lapisan Edge `vercel.json` mengalihkan akses langsung ke `apps-script/`, `scripts/`, `docs/`, `build/`, `dist/`, `assets/`, `*.md`, `*.gs`, `package.json`, maupun `src.css` agar tidak terekspose di deploy Git.
- **Header Keamanan & Cache**: HSTS 1 tahun, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, Content-Security-Policy (`script-src-attr 'unsafe-inline'` untuk handler portal), dan `Cache-Control: no-cache, no-store, must-revalidate` untuk `/sw.js`, `/env.js`, `/public/sw.js`, `/public/env.js`, `/portal/sw.js`, serta `/portal/env.js`.
- **Routing Multi-Zona**:
  - Domain utama melayani `/public/index.html` (`?dpw=<slug>` tetap diteruskan tanpa dropdown wilayah).
  - Host `siapii.sigitadi.id` maupun jalur `/portal/` melayani `/portal/index.html`.
  - `/verifikasi` dialihkan ke `/#/verifikasi`.

Langkah menghubungkan ke Vercel:
1. Sebelum push atau saat setup environment, isi `window.__APII_CONFIG__ = { API_URL: 'https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec' };` di `public/env.js` dan `portal/env.js` (atau inject via Build Command / Custom Step di proyek Vercel agar URL deployment GAS aktif di semua pengunjung).
2. Di dashboard Vercel (**Project Settings -> General -> Build & Development Settings**), hubungkan repositori GitHub `sisigitadi/siap-apii`, pilih branch produksi (`main`), pastikan **Framework Preset = `Other`**, dan kosongkan/matikan override manual pada **Build Command** serta **Output Directory** agar `vercel.json` (`outputDirectory: "."`) dipakai sepenuhnya, lalu klik **Deploy**.

---

## 4. Deploy Frontend ke cPanel / Hosting Apache & LiteSpeed

1. Jalankan build paket lokal dan siapkan arsip ZIP `dist/siap-apii-v3.6.0-cpanel.zip`.
2. Masuk ke **cPanel -> File Manager -> `public_html/`**, unggah dan ekstrak `dist/siap-apii-v3.6.0-cpanel.zip` (pastikan opsi **Show Hidden Files (dotfiles)** aktif agar `.htaccess` terlihat).
3. Salin isi `env.example.js` (atau sunting langsung `public/env.js` dan `portal/env.js`) dengan URL Web App GAS produksi:
   ```javascript
   window.__APII_CONFIG__ = window.__APII_CONFIG__ || {
     API_URL: 'https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec'
   };
   ```
4. Pastikan `.htaccess` di `public_html/` memblokir akses langsung ke `env.example.js` (`403 Forbidden`), mengaktifkan `mod_headers` & `mod_rewrite`, dan tidak memblokir atribut `onclick`/`onchange` di portal (`script-src-attr 'unsafe-inline'`).

---

## 5. Konfigurasi Pasca-Deploy di Portal Admin

### A. Kontrol Layanan Publik & KTA
Masuk ke Portal Pengurus sebagai **Superadmin (`admin`)** -> **Sistem & Akun**:
- **Pusat Verifikasi (`PUBLIC_SHOW_VERIFIKASI`)**: Secara bawaan bernilai `false` (`hidden`). Aktifkan menjadi `true` jika fitur verifikasi Surat/KTA/Kwitansi ingin dibuka untuk publik.
- **Status Pendaftaran KTA (`PUBLIC_KTA_STATUS`)**: Pilihan `BUKA`, `PENDING`, atau `TUTUP` beserta pesan khusus `PUBLIC_KTA_MESSAGE`.
- Pengaturan KOP/tanda tangan/stempel tiap DPW tersimpan terisolasi per wilayah pada kunci `TENANT:<wilayah_id>:<KEY>` di `Sheet_Settings`.

### B. QR Verifikasi ISO/IEC 18004 & EMVCo QRIS
- Seluruh QR KTA, Surat, Inventaris Aset, dan Infaq dihasilkan secara lokal memakai encoder **ISO/IEC 18004** di `public/lib/qr.js` dan `portal/lib/qr.js` (tanpa panggilan API eksternal).
- Pada halaman infaq publik (`#/infaq`):
  - Jika payload EMVCo QRIS statis resmi (diawali `000201` dengan checksum CRC16 valid) atau URL gambar QRIS terpasang pada konfigurasi rekening, halaman otomatis membuat QRIS dinamis berjumlah tepat + label **QRIS STANDAR NASIONAL**.
  - Jika belum dikonfigurasi, sistem melabeli QR secara jujur sebagai **KODE REFERENSI INFAQ** (`VERIFIKASI MANUAL`) agar tidak menampilkan label QRIS standar nasional secara menyesatkan.

---

## 6. Checklist Smoke Test Produksi (6 Poin Wajib)

1. **Endpoint GAS `ping`:** Buka URL Web App `?action=ping` dan pastikan respons menampilkan `"ok": true` serta versi `SIAP APII v3.6.0 Enterprise`.
2. **Login Pertama Superadmin:** Login `admin` pada `/portal/`, pastikan muncul modal wajib ganti sandi (`PASSWORD_CHANGE_REQUIRED`), ganti sandi kuat minimal 8 karakter huruf+angka, lalu pastikan topbar menunjukkan status **Server GAS Aktif**.
3. **Verifikasi Isolasi `.htaccess` / Vercel Headers:** Pastikan akses langsung ke `/env.example.js` di cPanel mengembalikan `403`, `/portal/` berjalan tanpa error CSP di Console DevTools, dan `sw.js` terdaftar dengan versi cache `v3.6.0`.
4. **Uji Alur Publik End-to-End:** Buka `/` (`public/`), muat warta dan saldo 4 kantong kas dari server, uji validasi formulir KTA (`#/daftar` mewajibkan upload foto KTP ber-watermark UU PDP dan centang persetujuan PDP), serta pastikan `localStorage` tidak memuat kunci `siap_apii_shared_db_v3` maupun token sesi portal.
5. **Uji Verifikasi Bendahara & Cetak:** Di `/portal/` masuk sebagai `bendahara`, uji tombol verifikasi transaksi kas masuk (`verifyKasBendahara`) dan cetak kwitansi / pratinjau A4 (`Ctrl+P` bersih tanpa chrome navigasi).
6. **Uji Service Worker Update:** Setelah rilis versi baru, buka DevTools -> Application -> Service Workers dan pastikan worker baru (`siap-apii-public-v3.6.0` / `siap-apii-portal-v3.6.0`) aktif menggantikan cache lama.
