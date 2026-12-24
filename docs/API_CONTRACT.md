# SIAP APII v3.4.0 - Backend API Contract (`portal` / `public` <-> Google Apps Script)

Dokumen ini menjadi kontrak resmi antara frontend (`portal/*`, `public/*`), suite pengujian (`scripts/test-fullstack-e2e.mjs`), dan backend Google Apps Script (`apps-script/*.gs`).

## 1. Transport & Envelope Baku

### 1.1 Transport
- **Public Read Actions (`GET`)**: `GET <API_URL>?action=<action>&...params`
- **Public & Private Write/Read Actions (`POST`)**: `POST <API_URL>` dengan header `Content-Type: text/plain;charset=utf-8` (menghindari CORS preflight di Google Apps Script) dan body JSON string:
  ```json
  {
    "action": "<actionName>",
    "token": "<session_token_uuid_or_empty>",
    "payload": { "...": "..." }
  }
  ```

### 1.2 Response Envelope
Setiap respons `doGet` dan `doPost` WAJIB mengikuti bentuk envelope tunggal:
```json
{
  "ok": true,
  "data": { ... }
}
```
atau saat gagal:
```json
{
  "ok": false,
  "code": "VALIDATION",
  "error": "Pesan kesalahan berbahasa Indonesia yang jelas untuk pengguna."
}
```
Seluruh properti di dalam `data` menggunakan **`snake_case`**.

### 1.3 Standard Error Codes
| Code | Makna & Kondisi |
|---|---|
| `AUTH_EXPIRED` | Token kosong, tidak ditemukan di `Sheet_Sessions`, kedaluwarsa (> 7 hari), atau akun `is_active = FALSE` (demisioner). |
| `MANDATE_SELECTION_REQUIRED` | Kredensial benar, tetapi akun memiliki beberapa mandat aktif; `data.mandates` berisi pilihan terbatas untuk satu sesi baru. Tidak ada sesi dibuat. |
| `MANDATE_INVALID` | Mandat yang dikirim saat login sudah dicabut, kedaluwarsa, belum berlaku, atau bukan milik akun. |
| `MANDATE_REQUIRED` | Akun pernah memakai mandat resmi tetapi tidak memiliki mandat aktif; role legacy tidak dipakai sebagai jalan pintas. |
| `MANDATE_APPROVAL_CONFLICT` | Pengesah sama dengan pengaju atau penerima mandat. |
| `MANDATE_EVIDENCE_INVALID` | Bukti keputusan tidak ada di Vault privat DPP, terlalu besar, tidak dapat dibaca, atau hash berubah. |
| `MANDATE_DUPLICATE` | Jabatan, divisi, dan wilayah yang sama sudah aktif atau menunggu keputusan. |
| `PASSWORD_CHANGE_REQUIRED` | Pengguna dengan `must_change_password = true` mencoba aksi privat selain `changePassword`, `logout`, atau `getBootstrap`. |
| `READ_ONLY_ROLE` | Peran `pembina` atau `pengawas` mencoba aksi mutasi (aksi yang tidak terdaftar di `READ_ONLY_POST_ACTIONS_`). |
| `FORBIDDEN_TENANT` | Pengurus tingkat DPW (non-eksekutif nasional) mencoba membaca/mengubah rekod atau berkas Drive milik `wilayah_id` lain. |
| `FORBIDDEN_ROLE` | Peran pengurus aktif tidak memiliki otoritas RBAC untuk aksi terkait (atau akun `kader_biasa` mencoba masuk ke ruang kerja pengurus). |
| `DIVISION_FORBIDDEN` | `ketua_divisi` mencoba bertindak di luar divisinya (atau di luar divisi tujuan disposisi). |
| `VALIDATION` | Input wajib kosong, format/batas ukuran/magic-byte berkas melanggar ketentuan, duplikasi NIK/kode wilayah/slug, aset sedang dipinjam, atau pelanggaran **Cash Buffer** (`TUNAI` > `plafon_kas_tunai` Rp 2.000.000). |
| `RATE_LIMITED` | Percobaan login gagal (>= 8x / 10 menit), cek konsultasi gagal (>= 20x / 10 menit), atau pembatasan permintaan publik. |
| `SHARIA_GUARD` | Pengeluaran Kas `ZAKAT` untuk non-8 Ashnaf atau `WAKAF` untuk belanja konsumtif habis pakai. |
| `NOT_FOUND` | Entitas target (`surat`, `keuangan`, `pendaftar`, `user`, `file_id`, `tiket`, dll.) tidak ditemukan. |
| `REGISTRATION_PENDING` | Pendaftaran KTA publik sedang ditunda sementara (`PUBLIC_KTA_STATUS = "PENDING"`). |
| `REGISTRATION_CLOSED` | Pendaftaran KTA publik sedang ditutup (`PUBLIC_KTA_STATUS = "TUTUP"`). |
| `FEATURE_DISABLED` | Layanan publik terkait dinonaktifkan melalui pengaturan Superadmin (misalnya `PUBLIC_SHOW_VERIFIKASI = false`). |
| `PUBLIC_SITE_UNAVAILABLE` | Status tenant selain `ACTIVE`; seluruh konten publik dirahasiakan dari respons situs, dan endpoint publik yang melayani data/formulir menolak permintaan. |
| `PAYMENT_DESTINATION_UNAVAILABLE` | Tenant tidak memiliki rekening bank aktif miliknya sendiri; konfirmasi donasi ditolak dan tidak pernah memakai rekening DPP sebagai cadangan. |
| `STALE_RECORD` | Rekaman berubah setelah konfirmasi dibuka; persetujuan ditolak sampai pengguna memuat ulang dan memeriksa versi terbaru. |
| `DUPLICATE_TASK` | Temuan tautan/media tenant sudah memiliki tugas kesehatan aktif. |

### 1.4 Batas Unggahan Berkas (Base64 inside JSON POST)
- **MIME Allowlist**: `image/webp`, `image/jpeg`, `image/png`, `application/pdf`
- **Batas Ukuran Byte (setelah decode base64)**:
  - Foto KTP (`05_BERKAS_KTA` / field `ktp_base64`): `< 204800` bytes (< 200 KB), format gambar (`image/webp`, `image/jpeg`, `image/png`).
  - Foto lainnya (`pasfoto_base64`, `bukti_base64`, gambar umum): `< 512000` bytes (< 500 KB), format gambar.
  - Dokumen PDF (`application/pdf`): `<= 5242880` bytes (<= 5 MB).
- **Privasi Drive Vault (UU PDP)**: Kategori sensitif (`02_SURAT_MASUK`, `03_BUKTI_KAS`, `04_LPJ_DIVISI`, `05_BERKAS_KTA`, `07_ADVOKASI_HUKUM`, `08_MUALLAF_CARE`, `10_RISALAH_RAPAT`) disimpan `PRIVATE` (`Access.PRIVATE`, `Permission.NONE`) dan hanya dapat diakses via `getDriveFile` sesuai RBAC & tenant.

---

## 2. Daftar Aksi Publik (`GET` via `doGet`)

### 2.1 `ping`
- **Akses**: Publik (`GET`)
- **Query Params**: `action=ping`
- **Response `data`**:
  ```json
  {
    "system": "SIAP APII v3.6.0 Enterprise",
    "organisasi": "Yayasan Apologet Islam Indonesia (APII)",
    "status": "ONLINE",
    "timestamp": "26-11-2026 22:30:00"
  }
  ```

### 2.2 `verifyPublic` (alias: `verifyDocument`)
- **Akses**: Publik (`GET` maupun `POST` publik)
- **Params / Payload**: `token` (atau `id`), optional `hash`
- **Response `data`**:
  - KTA: `{ is_valid: true, tipe: "KTA_ANGGOTA", nia, nama, tingkat_lisensi, wilayah, tgl_terbit, tgl_kedaluwarsa, status: "APPROVED", status_keaktifan, kode_etik }`
  - Surat Dinas: `{ is_valid: true, tipe: "SURAT_DINAS", nomor_surat, jenis_surat, perihal, penerbit, tanggal, penandatangan, status: "APPROVED", hash_sha256, keabsahan }`
  - Piagam Muallaf: `{ is_valid: true, tipe: "PIAGAM_SYAHADAT", reg_no, nama_asli, nama_hijrah, tgl_syahadat, pembimbing, status: "APPROVED", keabsahan }`
  - Kwitansi Kas: `{ is_valid: true, tipe: "KWITANSI_KAS", no_voucher, no_kwitansi, kantong_syariah, nominal, tanggal, keterangan, status: "APPROVED", keabsahan }`
- **Error**:
  - `code: "FEATURE_DISABLED"` bila `public_config.show_verifikasi === false` (pengaturan bawaan).
  - `code: "VALIDATION"`:
    - Dokumen `AJUKAN` / `PENDING_KETUA` / `DRAFT` / `VERIFIED_SEKRETARIS` / `VERIFIKASI_BENDAHARA` / `VERIFIKASI_KETUM` mengembalikan `ok: false` dengan `data: { is_valid: false, status: "MENUNGGU_PENGESAHAN", raw_status, ... }` (tidak pernah dilaporkan valid/disahkan).
    - Tampered / kedaluwarsa / dicabut / `NOT_FOUND`.

### 2.3 `getPublicContent`
- **Akses**: Publik (`GET`)
- **Query Params**: `wilayah` (slug, default `"pusat"`)
- Warta publik diurutkan berdasarkan waktu perubahan terbaru lebih dahulu dan baru dibatasi sampai 100 item. Urutan ini mencegah rekaman lama menghabiskan jendela hasil.
- **Response `data`**:
  ```json
  {
    "wilayah": { "id": "DPP_PUSAT", "nama": "...", "slug": "pusat", "alamat": "..." },
    "warta_maklumat": [
      { "id": "CMS-001", "wilayah_id": "DPP_PUSAT", "kategori": "WARTA", "judul": "...", "konten": "...", "author": "...", "updated_at": "...", "status": "PUBLISHED", "slug": "...", "publish_at": "", "expire_at": "", "timezone": "Asia/Jakarta" }
    ],
    "public_config": {
      "show_verifikasi": false,
      "show_profil": true,
      "show_warta": true,
      "show_agenda": true,
      "show_infaq": true,
      "show_donasi": true,
      "show_transparansi": true,
      "show_daftar": true,
      "show_peta": true,
      "show_konsultasi": true,
      "show_advokasi": true,
      "show_kontak": true,
      "kta_status": "BUKA",
      "kta_message": "",
      "section_copy": {},
      "branding": {
        "logo_url": "./logo_apii.png",
        "logo_dark_url": "",
        "favicon_url": "./logo_apii.png",
        "primary_color": "#155C39",
        "secondary_color": "#0F4A2E",
        "accent_color": "#C7A34A",
        "surface_color": "#FAFAF7",
        "font_family": "Jost"
      }
    }
  }
  ```
- **Pemetaan Kunci `Sheet_Settings` ke `public_config`**:
  - `PUBLIC_SHOW_VERIFIKASI` -> `show_verifikasi` (boolean, default `false`)
  - `PUBLIC_SHOW_PROFIL` -> `show_profil` (boolean, default `true`)
  - `PUBLIC_SHOW_WARTA` -> `show_warta` (default `true`). Saat mati, `warta_maklumat` kosong dan `public_config` tetap dikirim. Agenda hanya tersedia melalui `getPublicAgenda`.
  - `PUBLIC_SHOW_AGENDA` -> `show_agenda` (boolean, default `true`)
  - `PUBLIC_SHOW_INFAQ` menjadi nilai cadangan bagi dua sakelar di bawah bila belum tersimpan. Nilai respons `show_infaq` mengikuti `show_donasi || show_transparansi`.
  - `PUBLIC_SHOW_DONASI` mengendalikan `getPublicCauses` dan `submitPublicDonationIntent`.
  - `PUBLIC_SHOW_TRANSPARANSI` mengendalikan `getKasTransparency`.
  - `PUBLIC_SHOW_DAFTAR` mengendalikan `registerMember` (default `true`). Saat mati, server mengembalikan `FEATURE_DISABLED` sebelum memeriksa status pendaftaran.
  - `PUBLIC_SHOW_PETA` -> `show_peta` (boolean, default `true`)
  - `PUBLIC_SHOW_KONSULTASI` -> `show_konsultasi` (boolean, default `true`)
  - `PUBLIC_SHOW_ADVOKASI` -> `show_advokasi` (boolean, default `true`)
  - `PUBLIC_SHOW_KONTAK` -> `show_kontak` (boolean, default `true`)
  - `PUBLIC_KTA_STATUS` -> `kta_status` (`"BUKA" | "PENDING" | "TUTUP"`, default `"BUKA"`)
  - `PUBLIC_KTA_MESSAGE` -> `kta_message` (string, default `""`)
  - `PUBLIC_SITE_STATUS` -> `site_status` (`ACTIVE | PREPARATION | MAINTENANCE | FROZEN`, default `ACTIVE`). Hanya Superadmin DPP yang dapat menulisnya untuk tenant terpilih. Status selain `ACTIVE` mengosongkan `warta_maklumat`, menyembunyikan area konten/navigasi/instruksi pembayaran, dan menolak pengambilan agenda, program donasi, transparansi kas, serta pengiriman pendaftaran, donasi, RSVP, konsultasi dan advokasi.
  - `PUBLIC_SITE_STATUS_MESSAGE` -> `site_status_message` (teks biasa maksimum 240 karakter; HTML dan karakter kontrol dibuang; dibaca publik untuk kartu status).
  - `PUBLIC_SECTION_COPY` -> `section_copy` (JSON di `Sheet_Settings`; server hanya menerima bidang copy yang dikenal, membatasi panjang per bidang, menolak karakter kontrol dan payload di atas 12 KB)

### 2.4 `getWilayahList`
- **Akses**: Publik (`GET`)
- **Response `data`**:
  ```json
  {
    "list": [
      { "id": "DPP_PUSAT", "nama": "...", "kode": "DPP-APII", "slug": "pusat", "alamat": "...", "is_active": true }
    ]
  }
  ```

### 2.5 `checkConsultation`
- **Akses**: Publik (`GET`)
- **Query Params**: `ticket`, `token`
- **Response `data`**:
  ```json
  {
    "tiket_no": "TKT-...",
    "topik": "...",
    "pertanyaan": "...",
    "jawaban": "...",
    "status": "MENUNGGU_JAWABAN | TERJAWAB",
    "created_at": "...",
    "answered_at": "..."
  }
  ```
- **Error**: `VALIDATION`, `NOT_FOUND`.

### 2.6 `getPublicCauses`
- **Akses**: Publik (`GET`)
- **Query Params**: optional `wilayah` (slug atau `wilayah_id`, default semua aktif atau sesuai wilayah)
- **Response `data`**:
  ```json
  {
    "list": [
      {
        "id": "CSE-001",
        "wilayah_id": "DPP_PUSAT",
        "judul_program": "...",
        "divisi_kode": "WAKAF",
        "target_nominal": 250000000,
        "terkumpul_nominal": 178450000,
        "deskripsi": "...",
        "banner_url": "...",
        "status": "AKTIF",
        "expires_at": "..."
      }
    ]
  }
  ```

### 2.6a `getPublicPaymentAccounts`
- **Akses**: Publik (`GET`); parameter `wilayah` menerima ID, slug kanonis, atau alias slug lama.
- **Response**: `{ wilayah_id, accounts: [{ id, wilayah_id, nama_akun, no_rekening, atas_nama, tipe_akun }] }`.
- Hanya rekening `BANK` atau `QRIS` aktif milik tenant terpilih yang dikembalikan. Data rekening DPP tidak diwariskan ke DPW.
- **Error**: `FEATURE_DISABLED`, `PUBLIC_SITE_UNAVAILABLE`, `NOT_FOUND`.

### 2.7 `getPublicAgenda`
- **Akses**: Publik (`GET`)
- **Query Params**: optional `wilayah` (slug atau `wilayah_id`)
- Agenda berstatus publik diurutkan menurut tanggal acara paling awal lebih dahulu. Agenda tanpa tanggal acara eksplisit muncul setelah agenda bertanggal dan mengembalikan `event_date: ""`; waktu perubahan konten tidak dianggap sebagai tanggal acara. Hasil dibatasi sampai 100 item setelah penyaringan dan pengurutan.
- **Response `data`**:
  ```json
  {
    "wilayah_id": "DPP_PUSAT",
    "list": [
      {
        "id": "CMS-003",
        "wilayah_id": "DPP_PUSAT",
        "kategori": "AGENDA",
        "judul": "...",
        "konten": "...",
        "author": "...",
        "updated_at": "...",
        "status": "PUBLISHED",
        "slug": "...",
        "publish_at": "2027-01-01T03:00:00.000Z",
        "expire_at": "",
        "timezone": "Asia/Jakarta",
        "event_date": "dd-MM-yyyy",
        "event_start_at": "2027-01-01T03:00:00.000Z",
        "event_state": "SCHEDULED",
        "event_change_note": "",
        "is_past": false,
        "registration_open": true,
        "registration_settings": { "capacity": 100, "waitlist_capacity": 10, "registration_closes_at": "" },
        "registration_summary": { "confirmed_seats": 25, "waitlisted_seats": 0, "remaining_seats": 75 }
      }
    ]
  }
  ```
- `event_date` hanya diisi bila tanggal acara dapat dikenali dari isi agenda. Server tidak memakai `updated_at` sebagai pengganti tanggal acara.
- Saat status `POSTPONED` atau `CANCELLED`, halaman publik menampilkan status dan catatan perubahan; `registration_open` menjadi `false`.

### 2.8 `getPublicAgendaRsvps`

GET publik ditolak dengan `UNAUTHORIZED`. Daftar presensi menggunakan POST dengan sesi pengurus untuk Superadmin, Ketua, Sekretaris dan Ketua Divisi Dakwah atau Umum. Filter opsional `agenda_id` dan `wilayah_id` mengikuti hak wilayah. Hanya pengurus nasional yang berwenang dapat meminta `ALL`. Penutupan agenda publik tidak menghilangkan daftar presensi pengurus.

Respons pengurus berupa `{ agenda_id, total_rsvp, total_peserta, total_waitlisted_peserta, list: [{ id, agenda_id, agenda_judul, wilayah_id, nama, whatsapp, jumlah_peserta, status, created_at, confirmation_deadline, agenda_event_state, agenda_event_start_at, agenda_change_note, agenda_notice_cycle, agenda_notice_pending }] }`. `total_peserta` hanya menghitung `CONFIRMED`; baris lama tanpa status dianggap `CONFIRMED`. `PROMOTED_PENDING` menahan kapasitas tetapi belum dihitung sebagai peserta terkonfirmasi.

RSVP selalu menulis ke tenant pemilik agenda. Agenda DPP yang dibagikan ke beberapa DPW tetap memakai satu tabel peserta sumber. Server mengunci pemeriksaan kapasitas dan penulisan; nomor WhatsApp ternormalisasi hanya dapat tercatat satu kali per agenda. Status situs, sakelar Agenda, dan publikasi agenda diperiksa ulang di dalam lock sebelum RSVP atau konfirmasi kursi ditulis. Kiriman berulang mengembalikan kode/status awal. Jika kapasitas penuh, satu grup masuk sebagai `WAITLISTED` hanya bila seluruh jumlah kursi muat dalam sisa daftar tunggu; jika tidak, server mengembalikan `REGISTRATION_FULL`. Pendaftaran dapat memiliki tenggat `registration_closes_at`. Pengurus membatalkan RSVP untuk melepaskan kursi; antrean FIFO yang muat menerima status `PROMOTED_PENDING` dan deadline. Peserta mengonfirmasi melalui `confirmAgendaRsvpPromotion` dengan kode dan WhatsApp. Tawaran kedaluwarsa dibatalkan dan kursi diproses pada operasi RSVP berikutnya; belum ada worker terjadwal untuk pemrosesan saat tidak ada lalu lintas. Perubahan jadwal/status mempertahankan ID agenda dan data RSVP, menutup pendaftaran serta promosi antrean ketika agenda ditunda/dibatalkan, dan membuat siklus tugas pemberitahuan baru. Pengurus menyalin draf, mengirim secara personal lewat kanal organisasi, lalu mencatat serah-terima; portal tidak mengirim pesan otomatis dan data kontak tidak dimaksudkan untuk disebar ke grup.

### 2.9 `getKasTransparency`
- **Akses**: Publik (`GET`) - hanya mengembalikan saldo agregat per kantong syariah & `receipts` terverifikasi (`APPROVED`) tanpa PII/NIK/nama donatur.
- **Query Params**: optional `wilayah` (slug atau `wilayah_id`)
- **Response `data`**:
  ```json
  {
    "wilayah_id": "DPP_PUSAT",
    "balances": {
      "total": 336150000,
      "zakat": 85200000,
      "infaq_dakwah": 63100000,
      "wakaf": 145000000,
      "amil_operasional": 42850000
    },
    "saldo_awal": {
      "total": 324650000,
      "zakat": 85200000,
      "infaq_dakwah": 48100000,
      "wakaf": 145000000,
      "amil_operasional": 46350000
    },
    "by_wilayah": { "...": { "total": 0, "zakat": 0, "infaq_dakwah": 0, "wakaf": 0, "amil_operasional": 0 } },
    "saldo_awal_by_wilayah": { "...": { "total": 0, "zakat": 0, "infaq_dakwah": 0, "wakaf": 0, "amil_operasional": 0 } },
    "receipts": [
      {
        "id": "SAW-DPP-INF",
        "wilayah_id": "DPP_PUSAT",
        "no_voucher": "SALDO-AWAL-DPP-INF",
        "no_kwitansi": "KW-SAW-DPP-001",
        "tipe": "MASUK",
        "kantong_syariah": "INFAQ_DAKWAH",
        "kategori": "Saldo Awal",
        "nominal": 48100000,
        "signed_nominal": 48100000,
        "tanggal": "...",
        "keterangan": "...",
        "is_opening_balance": true
      }
    ]
  }
  ```

---

## 3. Daftar Aksi Publik (`POST` Tanpa Token)

Pendaftaran KTA, advokasi, konsultasi dan donasi memiliki batas 120 percobaan per tenant dalam 10 menit; RSVP dan konfirmasi kursi memakai tenant pemilik agenda. Batas tambahan 20 percobaan per kelompok isian dalam 10 menit menggunakan cache. Pemisahan tenant mencegah lonjakan satu DPW menghabiskan jatah wilayah lain. Percobaan yang lolos pembatasan dihitung sebelum validasi isi. Jika pencatatan batas bersama gagal, kiriman ditolak sementara. Pembatasan ini tidak mengidentifikasi alamat IP atau membuktikan ketahanan terhadap serangan terdistribusi; perlindungan edge seperti Cloudflare Turnstile/rate limiting tetap perlu diputuskan untuk produksi.

### 3.1 `login`
- **Payload**: `{ username, password, wilayah_id?, mandate_id?, meta? }`
- **Aturan**: Akun nonaktif ditolak dengan `AUTH_EXPIRED`. Mandat aktif yang tunggal dipilih otomatis; bila ada beberapa, server mengembalikan `MANDATE_SELECTION_REQUIRED` setelah verifikasi sandi dan tidak membuat sesi. Pilihan mandat yang dikirim diperiksa ulang sebelum membuat sesi. Role, divisi dan tenant sesi berasal dari mandat; sesi menyimpan ID dan versi mandat. Server memeriksa status, tanggal berlaku, tenant aktif, bukti DPP privat dan SHA-256 byte bukti, serta versi mandat pada setiap permintaan. Akun tanpa mandat resmi tetap memakai role legacy selama migrasi bertahap. Akun yang pernah memakai mandat resmi tidak dapat jatuh kembali ke role legacy setelah mandat resmi tidak aktif.
- **Response `data`**:
  ```json
  {
    "token": "<uuid>",
    "session_id": "<16-hex-prefix>",
    "expires_at": "dd-MM-yyyy HH:mm:ss",
    "must_change_password": true,
    "user": {
      "user_id": "USR-SUPERADMIN-01",
      "username": "admin",
      "fullname": "Superadmin Nasional APII",
      "email": "...",
      "phone": "...",
      "role": "superadmin",
      "divisi": "",
      "wilayah_id": "DPP_PUSAT",
      "is_national_executive": true,
      "must_change_password": true
    }
  }
  ```

### 3.2 `registerMember`
- **Payload**: `{ nama, nik, no_wa, pdp_consent_accepted: true, tempat_lahir?, tgl_lahir?, gender?, alamat?, email?, divisi_minat?, wilayah_id?, ktp_base64?, ktp_mime_type?, ktp_file_name?, pasfoto_base64?, pasfoto_mime_type?, pasfoto_file_name?, ktp_watermark_url?, pasfoto_url? }`
- **Aturan**: Memeriksa `public_config.kta_status` terlebih dahulu: bila `"PENDING"` menolak dengan `REGISTRATION_PENDING`, dan bila `"TUTUP"` menolak dengan `REGISTRATION_CLOSED` (mengembalikan `kta_message` bila diisi). Wajib `pdp_consent_accepted === true` (bila false -> `VALIDATION`); menyimpan `pdp_consent_at` dan `pdp_consent_version: "v1.0"` pada rekod & audit log. Jika `ktp_base64` dikirim, validasi MIME gambar & `< 200 KB`, simpan `PRIVATE` di `05_BERKAS_KTA`. Jika `pasfoto_base64` dikirim, validasi MIME gambar & `< 500 KB`, simpan `PRIVATE` di `05_BERKAS_KTA`. NIK unik secara atomik (`LockService`).
- **Response `data`**: `{ pendaftar: { id, wilayah_id, nik_masked, nama, ..., ktp_watermark_url, ktp_file_id, pasfoto_url, pasfoto_file_id, status, pdp_consent_accepted, pdp_consent_at, pdp_consent_version }, message }` (NIK selalu dimask `nik_masked` di respons).

### 3.3 `submitAdvokasiIntake`
- **Payload**: `{ wilayah_id?, nama_dai, kontak, lokasi, kronologi, urgensi?, bukti_url?, bukti_base64?, mime_type?, file_name? }`
- **Response `data`**: `{ advokasi: { id, wilayah_id, tiket_no, nama_dai, kontak, lokasi, kronologi, urgensi, bukti_url, status, catatan_lbh, updated_at }, message }`

### 3.4 `submitConsultation`
- **Payload**: `{ topik?, pertanyaan }`
- **Response `data`**: `{ consultation: { id, tiket_no, topik, pertanyaan, jawaban, status, created_at, answered_at }, secret_token, message }`

### 3.5 `recordVisitor`
- **Payload**: `{ wilayah_id?, ip_hash?, user_agent?, page_viewed? }`
- **Perlakuan server**: wilayah harus aktif; query URL tidak disimpan; `ip_hash` dari klien diabaikan; user-agent disimpan sebagai kategori peramban umum, bukan string perangkat mentah.
- **Response `data`**: `{ recorded: true }`

### 3.6 `recordPublicAgendaRsvp`
- **Payload**: `{ agenda_id, nama, whatsapp, email?, jumlah_peserta? }`
- **Aturan**: Menolak event lampau (`event_date < today`) dengan `VALIDATION`, mewajibkan `nama` dan `whatsapp` (>= 8 digit), dan mengembalikan `confirmation_code`.
- **Response `data`**: `{ confirmation_code, rsvp: { id, agenda_id, wilayah_id, nama, whatsapp, email, jumlah_peserta, confirmation_code, created_at }, message }`

### 3.7 `submitPublicDonationIntent`
- Kirim `{ wilayah_id, nominal, kantong_syariah, donor_name, inv_id?, destination_id?, cause_id?, catatan? }`.
- Nominal berupa rupiah bulat positif. Wilayah dan situs harus aktif dengan layanan donasi terbuka. Antarmuka membawa ID rekening yang dipilih. ID yang sudah dibekukan atau milik wilayah lain ditolak. Tanpa ID hanya rekening bank lama milik wilayah itu yang diperiksa. QRIS simulasi hanya menampilkan identitas merchant.
- Program harus aktif di wilayah yang sama dan belum kedaluwarsa. Saat verifikasi, program berasal dari kategori buatan server. Program yang berubah atau rekening pilihan yang dibekukan menahan transaksi di antrean tanpa kuitansi.
- `inv_id` (maksimal 120 karakter) menjadi kunci idempotensi terikat wilayah. Retry dengan isi transaksi sama mengembalikan record dan voucher awal; referensi sama dengan nilai/isi berbeda menghasilkan `IDEMPOTENCY_CONFLICT`. Tanpa `inv_id`, kiriman tidak dijamin idempoten.
- Konfirmasi masuk ke antrean verifikasi Bendahara sebelum menambah saldo publik.
- **Response `data`**: `{ transaction: KeuanganRecord, no_voucher, message }`

---

## 4. Aksi Privat Pengurus (`POST` Wajib Token Sesi)

> **Catatan Global:**
> 1. Bila `session.must_change_password === true`, seluruh aksi privat **KECUALI** `getBootstrap`, `changePassword`, dan `logout` ditolak dengan `code: "PASSWORD_CHANGE_REQUIRED"`.
> 2. Daftar `READ_ONLY_POST_ACTIONS_` yang diizinkan untuk `pembina` & `pengawas`:
>    `logout`, `changePassword`, `recordAuditNavigation`, `getBootstrap`, `getDashboardStats`, `getNationalOverview`, `getSuratList`, `getSuratMasukList`, `getDisposisiList`, `getKeuanganList`, `getKasBalances`, `getDivisiPrograms`, `getPendaftarList`, `getKtaList`, `getAttendanceList`, `getAdvokasiList`, `getTabayyunList`, `getMuallafList`, `getAssetsList`, `getMeetingsList`, `getCausesList`, `getPublicContentList`, `getPublicAgendaRsvps`, `searchKnowledgeBase`, `getConsultationsList`, `getAuditLogs`, `getSettings`, `getSettingsAudit`, `listDriveFiles`, `getDriveVaultSummary`, `getCmsMediaLibrary`, `getDriveFile`, `getUsers`, `getUsersList`, `getActiveSessions`, `getSessions` (akses tetap disaring oleh RBAC per action).

### 4.1 Sesi, Profil & Bootstrap
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getBootstrap` | Semua pengurus aktif | `{}` | `{ user, permissions, allowed_workspaces, must_change_password, wilayah_list, settings }` |
| `logout` | Semua pengurus aktif | `{}` | `{ message }` (mencatat `LOGOUT` ke `Sheet_AuditLogs`) |
| `recordAuditNavigation` | Semua pengurus aktif | `{ workspace, from_workspace?, record_id? }` | `{ recorded: true, workspace }` (mencatat `NAVIGATE_WORKSPACE` ke `Sheet_AuditLogs`) |
| `changePassword` | Semua pengurus aktif | `{ old_password, new_password }` (min 8 char alfanumerik) | `{ user, token, must_change_password: false, message }` |
| `getDashboardStats` | Semua pengurus aktif | `{ target_wilayah?, wilayah_id? }` | `{ stats: { surat_keluar_count, surat_masuk_count, pendaftar_count, saldo_kas, drive_quota, drive_files_count } }`; jumlah surat/pendaftar mengikuti tenant yang diotorisasi, saldo mengikuti izin keuangan, dan quota Vault hanya menghitung kategori yang boleh dilihat role |
| `getNationalOverview` | `superadmin`, `ketua`, `sekretaris`, `bendahara`, `pembina`, `pengawas` (wajib `DPP_PUSAT`) | `{}` (mendukung `GET` dgn `token` maupun `POST`) | `{ wilayah: [{ wilayah_id, nama, kode, slug, saldo_total, pending_surat, pending_kas, pending_kta, pending_disposisi, active_advokasi, active_anggota, upcoming_rsvp_count }] }` |
| `escalateToDpp` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` (tenant cocok) | `{ entity: "advokasi\|proker\|surat", record_id, alasan }` | `{ disposisi_id, surat_masuk_id, no_agenda, target_wilayah: "DPP_PUSAT", deep_link, message }` |

### 4.2 Persuratan Keluar (`Surat.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getSuratList` | `superadmin`, `ketua`, `sekretaris`, `pengawas` | `{ wilayah_id? }` | `{ list: [SuratRecord] }` |
| `saveSurat` | `superadmin`, `sekretaris` | `{ id?, wilayah_id?, tipe?, perihal?, tujuan?, konten_json?, status? }` | `{ surat: SuratRecord, message }` |
| `approveSurat` | `superadmin`, `ketua` | `{ surat_id, is_approved?, catatan_revisi? }` | `{ surat: SuratRecord, message }` |
| `rejectSurat` | `superadmin`, `ketua` | `{ surat_id, catatan_revisi? }` | `{ surat: SuratRecord, message }` |
| `generateSKKepengurusan` | `superadmin`, `sekretaris` | `{ wilayah_id?, periode_tahun?, personalia_list? }` | `{ surat: SuratRecord, message }` |

`SuratRecord`: `{ id, wilayah_id, nomor_surat, tipe, perihal, tujuan, tanggal, tanggal_hijriah, konten_json, status, signed_by, hash_sha256, pdf_drive_url, created_by, created_at, catatan_revisi }`

### 4.3 Surat Masuk & Disposisi (`SuratMasuk.gs`, `Disposisi.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getSuratMasukList` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` (hanya surat yang ditugaskan ke divisinya) | `{ wilayah_id? }` | `{ list: [SuratMasukRecord] }` (menyertakan disposisi dengan laporan divisi lain disamarkan) |
| `getDisposisiList` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` (hanya disposisi target divisinya) | `{ wilayah_id? }` | `{ list: [DisposisiRecord] }` (laporan divisi lain disamarkan untuk Ketua Divisi) |
| `saveSuratMasuk` | `superadmin`, `sekretaris` (dan `ketua` `DPP_PUSAT` bila mengirim `target_wilayah_id`) | `{ wilayah_id?, target_wilayah_id?, asal_surat?, no_surat_asli?, tgl_surat?, tgl_terima?, perihal?, ringkasan?, pdf_file_url?, pdf_base64?, mime_type?, file_name?, draf_rekomendasi?, tujuan_divisi?, tingkat_urgensi?, batas_waktu?, catatan_tambahan? }` | `{ surat_masuk: SuratMasukRecord, disposisi: DisposisiRecord|null, message }`; ID dibuat server-side karena endpoint hanya membuat surat baru. |
| `saveDisposisi` | `superadmin`, `ketua` | `{ surat_masuk_id, instruksi_ketua?, tujuan_divisi_pejabat, tingkat_urgensi?, batas_waktu?, catatan_tambahan?, draf_rekomendasi? }` | `{ disposisi: DisposisiRecord, surat_masuk: SuratMasukRecord, message }`; ID disposisi dibuat server-side. |
| `updateDisposisiProgress` | `superadmin`, `ketua`, `ketua_divisi` | `{ surat_masuk_id, divisi_kode?, laporan_tindak_lanjut, is_tuntas? }` | `{ disposisi: DisposisiRecord, surat_masuk: SuratMasukRecord, message }` |

### 4.4 Keuangan Kas Syar'i (`Keuangan.gs`, `ShariaGuard.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getKeuanganList` | `superadmin`, `ketua`, `bendahara`, `pembina`, `pengawas` | `{ wilayah_id? }` | `{ saldo: SaldoObj, list: [KeuanganRecord] }` |
| `getKasBalances` | `superadmin`, `ketua`, `bendahara`, `pembina`, `pengawas` | `{ wilayah_id? }` | `{ wilayah_id, balances: SaldoObj, cash_buffer_limit, by_wilayah }` |
| `saveKasMasuk` | `superadmin`, `bendahara`, `ketua` | `{ wilayah_id?, nominal, kantong_syariah?, kategori?, keterangan?, tanggal?, metode?, bukti_url?, bukti_base64?, mime_type?, file_name? }` | `{ transaction: KeuanganRecord, balances: SaldoObj, message }` |
| `ajukanKasKeluar` | `superadmin`, `bendahara`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, nominal, kantong_syariah, kategori, keterangan, tanggal?, metode?, bukti_url?, bukti_base64?, mime_type?, file_name? }` | `{ transaction: KeuanganRecord, message }` |
| `verifyKasBendahara` | Bendahara unit penerima untuk donasi publik, Bendahara atau Superadmin untuk verifikasi biasa | `{ keuangan_id, is_verified?, catatan? }` | `{ transaction, balances?, message }`. Nomor bukti kas DPW baru memuat kode unit. Angka tidak dipotong setelah 999. |
| `approveKasKetua` | `superadmin`, `ketua` | `{ keuangan_id, is_approved?, catatan? }` | `{ transaction: KeuanganRecord, balances: SaldoObj, message }` |
| `generateMonthlyClosing` | `superadmin`, `bendahara`, `ketua` | `{ wilayah_id? }` | `{ closing_report: { wilayah_id, periode_bulan, saldo_akhir, total_mutasi, generated_at, generated_by }, message }` |

`SaldoObj`: `{ total, zakat, infaq_dakwah, wakaf, amil_operasional }`  
`KeuanganRecord`: `{ id, wilayah_id, no_voucher, tipe, kantong_syariah, kategori, nominal, tanggal, keterangan, bukti_url, status_approval, verified_bendahara_by, approved_ketua_by, no_kwitansi, created_at }`

### 4.5 Program Kerja 7 Divisi (`Divisi.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getDivisiPrograms` | `superadmin`, `ketua`, `bendahara`, `pembina`, `pengawas`, `ketua_divisi` (Ketua Divisi hanya melihat program divisinya) | `{ wilayah_id? }` | `{ list: [ProkerRecord] }` |
| `saveDivisiProgram` | `superadmin`, `ketua_divisi`, `sekretaris`, `ketua` | `{ id?, wilayah_id?, divisi_kode?, nama_program, latar_belakang?, target_sasaran?, rab_nominal, tgl_pelaksanaan?, kantong_syariah?, status?, catatan_ketua? }` | `{ program: ProkerRecord, message }` |
| `approveDivisiProgram` | `superadmin`, `ketua` | `{ program_id, is_approved?, catatan_ketua?, rab_nominal? }` | `{ program: ProkerRecord, message }` |
| `requestProkerDisbursement` | `superadmin`, `ketua_divisi`, `ketua` | `{ program_id, nominal?, kantong_syariah?, kategori?, keterangan?, metode?, bukti_url? }` | `{ program: ProkerRecord, transaction: KeuanganRecord, message }` |
| `submitDivisiLPJ` | `superadmin`, `ketua_divisi` | `{ program_id, realisasi_dana, lpj_drive_url?, lpj_base64?, mime_type?, file_name? }` | `{ program: ProkerRecord, sisa_anggaran, refund_transaction: KeuanganRecord|null, refund_voucher: string|null, message }` |

### 4.6 Keanggotaan & KTA (`Keanggotaan.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getPendaftarList` | `superadmin`, `ketua`, `sekretaris`, `pembina`, `anggota_divisi` (anggota hanya rekod miliknya di tenant sendiri) | `{ wilayah_id? }` | `{ list: [PendaftarRecord] }` |
| `getKtaList` | `superadmin`, `ketua`, `sekretaris`, `pembina`, `anggota_divisi` (anggota hanya KTA terkait rekod miliknya di tenant sendiri) | `{ wilayah_id? }` | `{ list: [KtaRecord] }` |
| `verifyPendaftarSekretaris` | `superadmin`, `sekretaris` (strict matching `wilayah_id` non-superadmin -> `FORBIDDEN_TENANT`) | `{ pendaftar_id, is_lolos? }` | `{ pendaftar: PendaftarRecord, message }` |
| `approveAnggotaKetua` | `superadmin`, `ketua` (strict matching `wilayah_id` non-superadmin -> `FORBIDDEN_TENANT`) | `{ pendaftar_id, tingkat_lisensi?, kta_drive_url? }` | `{ pendaftar: PendaftarRecord, kta: KtaRecord, nia, masa_berlaku, message }` |

### 4.7 Inovasi Dakwah, Crowdfunding & CMS (`InovasiDakwah.gs`, `Setup.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getAdvokasiList` | `superadmin`, `ketua`, Ketua Divisi Hukum | `{ wilayah_id? }` | `{ list: [AdvokasiRecord] }` |
| `updateAdvokasiStatus` | `superadmin`, `ketua`, `ketua_divisi` (`hukum`) | `{ id, status?, catatan_lbh? }` | `{ advokasi: AdvokasiRecord, message }` |
| `getTabayyunList` | `superadmin`, `ketua`, `sekretaris`, Ketua Divisi Humas/Litbang/Sosmed/Hukum | `{ wilayah_id? }` | `{ list: [TabayyunRecord] }` |
| `saveTabayyun` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` (`humas/litbang/sosmed/hukum`) | `{ id?, wilayah_id?, judul?, kategori_isu?, klarifikasi?, sumber_rujukan?, status? }` | `{ tabayyun: TabayyunRecord, message }` |
| `getMuallafList` | `superadmin`, `ketua`, Ketua Divisi Dakwah, Anggota Divisi Dakwah | `{ wilayah_id? }` | `{ list: [MuallafRecord] }` |
| `saveMuallaf` | `superadmin`, `ketua`, `ketua_divisi` (`dakwah`) | `{ wilayah_id?, nama_asli, nama_hijrah?, tgl_syahadat?, pembimbing?, sertifikat_url?, nominal_zakat?, status_zakat? }` | `{ muallaf: MuallafRecord, zakat_draft: KeuanganRecord|null, message }` |
| `updateMuallafProgress` | `superadmin`, `ketua`, `ketua_divisi` (`dakwah`) | `{ id/reg_no, status_zakat?, pembimbing?, sertifikat_url? }` | `{ muallaf: MuallafRecord, message }` |
| `getAttendanceList` | `superadmin`, `ketua`, `sekretaris`, Ketua Divisi Dakwah/Umum | `{ wilayah_id? }` | `{ list: [AttendanceRecord] }` |
| `recordEventAttendance` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ nia, event_nama?, nama_anggota?, wilayah_id? }` | `{ attendance: AttendanceRecord, is_valid_kta, message }` |
| `getAssetsList` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id? }` | `{ list: [AssetRecord], loans: [AssetLoanRecord] }` |
| `saveAssetLoan` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, aset_id, divisi_peminjam?, penanggung_jawab?, tgl_pinjam?, tgl_kembali_rencana? }` | `{ loan: AssetLoanRecord, message }`; aset wajib ditemukan di tenant aktif, ID lintas tenant disamarkan sebagai `NOT_FOUND`, dan pinjaman menyimpan ID aset kanonis. |
| `returnAssetLoan` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, loan_id?, aset_id?, tgl_kembali_aktual? }` | `{ loan: AssetLoanRecord, message }` |
| `searchKnowledgeBase` | Semua pengurus aktif | `{ query?, kategori? }` | `{ list: [KnowledgeBaseRecord] }` |
| `getConsultationsList` | `superadmin`, `ketua`, `pembina`, `pengawas`, `ketua_divisi` (`litbang/dakwah`) | `{}` | `{ list: [ConsultationRecord] }` |
| `answerConsultation` | `superadmin`, `ketua`, `ketua_divisi` (`litbang/dakwah`) | `{ id/tiket_no, jawaban }` | `{ consultation: ConsultationRecord, message }` |
| `getMeetingsList` | Semua role yang memiliki workspace Maktabah | `{ wilayah_id? }` | `{ list: [MeetingRecord] }` |
| `saveMeetingPlenary` | `superadmin`, `ketua`, `sekretaris` | `{ wilayah_id?, judul_rapat?, tanggal?, notulen_text?, action_items?, dokumentasi_url? }` | `{ meeting: MeetingRecord, message }` |
| `parafMeetingPlenary` | `superadmin`, `ketua` | `{ id/meeting_id, paraf_ketua? }` | `{ meeting: MeetingRecord, message }` |
| `getCausesList` | `superadmin`, `ketua`, `bendahara`, `pembina`, `pengawas` | `{ wilayah_id? }` | `{ list: [CauseRecord] }`; hanya untuk sesi portal, daftar kampanye aktif publik dilayani melalui `getPublicCauses` |
| `getPublicContentList` | `superadmin`, `sekretaris`, Ketua Divisi Humas. Non-Superadmin hanya membaca tenant tugasnya dan kategori `WARTA`/`AGENDA`. | `{ wilayah_id? }` (`ALL` hanya Superadmin) | `{ list: [PublicContentRecord] }`; editor mendapat metadata tugas tinjau (`review_at`, `review_owner`, `review_cycle`, `review_due`, `review_task_for_you`) yang tidak dikirim ke situs publik. |
| `previewLegacyPublicContentMigration` | `superadmin` | `{ wilayah_id, records: [LegacyContentRecord] }` (1–200) | `{ source_count, ready_count, review_count, preview: [{ source_index, source_id, ready, issues, mapped }], writes_performed: 0 }`; hanya pratinjau, tidak menulis konten. Status/kategori/tanggal yang ambigu ditahan untuk ditinjau. |
| `updatePublicAgendaRegistrationSettings` | `superadmin`, `sekretaris`, Ketua Divisi Dakwah/Umum. Server memeriksa tenant agenda sumber. | `{ agenda_id, capacity: 0..10000, waitlist_capacity: 0..5000, registration_closes_at?, promotion_window_hours: 1..168, event_start_at?, event_state?: SCHEDULED\|POSTPONED\|CANCELLED, event_change_note? }` | `{ agenda_id, settings, participant_notice_pending, message }`; kapasitas baru ditolak bila lebih kecil dari kursi terkonfirmasi atau sedang ditawarkan. Perubahan acara memerlukan catatan maksimal 500 karakter dan membuka siklus pemberitahuan baru. `0` kapasitas berarti tanpa batas; `0` daftar tunggu berarti dimatikan. |
| `completeAgendaChangeNotice` | `superadmin`, `ketua`, `sekretaris`, Ketua Divisi Dakwah/Umum. Tenant agenda harus sesuai. | `{ agenda_id, notice_cycle }` | Mencatat penyelesaian serah-terima pemberitahuan secara idempoten; siklus lama ditolak dengan `STALE_NOTICE_CYCLE`. Pengurus hanya menandai selesai setelah mengirim pemberitahuan melalui kanal yang dipilih organisasi. |
| `cancelPublicAgendaRsvp` | `superadmin`, `ketua`, `sekretaris`, Ketua Divisi Dakwah/Umum pada tenant pemilik agenda | `{ rsvp_id }` | `{ rsvp_id, status: "CANCELLED", promoted_rsvp_ids, message }`; pembatalan idempoten dan kursi yang dilepas diisi dari antrean secara FIFO tanpa melampaui kapasitas. |
| `confirmAgendaRsvpPromotion` | Publik, dibatasi rate limit | `{ agenda_id, confirmation_code, whatsapp }` | Mengubah tawaran `PROMOTED_PENDING` menjadi `CONFIRMED` jika kode dan WhatsApp cocok, agenda terjadwal, serta tenggat belum lewat. Tenggat bawaan 24 jam, dapat diatur pengurus 1–168 jam. Peserta yang melewati tenggat dibatalkan dan kursinya ditawarkan ke antrean berikutnya pada operasi daftar tunggu berikutnya. |
| `getPublicContentDistribution` | `superadmin` | `{ content_id }` | `{ content_id, source_wilayah_id, distributions: [EditorialDistribution] }`; sumber wajib konten DPP `WARTA`/`AGENDA` yang sedang terbit. |
| `updatePublicContentDistribution` | `superadmin` | `{ content_id, target_ids: [wilayah_id], reason }` (maks. 50 wilayah; alasan 8–240 karakter) | `{ content_id, source_wilayah_id, distributions, message }`; tujuan harus DPW terdaftar dan aktif. Daftar tujuan menjadi state final, target yang dikeluarkan berstatus `WITHDRAWN`. |
| `getPublicContentRevisions` | `superadmin`, `sekretaris`, Ketua Divisi Humas. Server memeriksa tenant dari rekaman sumber. | `{ id }` | `{ content_id, current, revisions: [EditorialRevision] }` |
| `savePublicContent` | `superadmin`, `sekretaris`, Ketua Divisi Humas. Tenant harus sesuai mandat; editor lokal hanya membuat berita/agenda rutin. | `{ id?, wilayah_id?, kategori?, judul?, konten?, status?, slug?, publish_at?, expire_at?, review_at?, timezone? }` | `{ content: PublicContentRecord, message }` |
| `updatePublicContent` | `superadmin`, `sekretaris`, Ketua Divisi Humas. Memeriksa tenant pemilik; menyimpan snapshot versi sebelumnya sebelum perubahan. Pemindahan tenant ditolak. | `{ id, kategori?, judul?, konten?, status?, slug?, wilayah_id?, change_reason?, publish_at?, expire_at?, review_at?, timezone? }` | `{ content: PublicContentRecord, message }` |
| `acknowledgeEditorialReview` | Pemilik tinjauan aktif atau pengurus publikasi wilayah saat pemilik nonaktif; tenant agenda/konten harus sesuai. | `{ content_id, next_review_at? }` | Menutup siklus tinjauan. Tanggal berikutnya kosong menghentikan pengingat; tanggal masa depan memulai siklus baru. |
| `restorePublicContentRevision` | `superadmin`, `sekretaris`, Ketua Divisi Humas. Memeriksa tenant konten dan revisi; pemulihan selalu menjadi draf. | `{ revision_id, reason }` | `{ content: PublicContentRecord, revision_id, message }` |
| `deletePublicContent` | `superadmin` | `{ id }` | `{ deleted: true, id, message }` |

**Penyamaran ID record lintas tenant** • Operasi privat yang mencari record lewat ID menyamarkan record milik tenant lain sebagai `NOT_FOUND`, sama seperti ID acak/tidak ada. Ini berlaku untuk pendaftar/KTA, surat, disposisi, program kerja, voucher kas, advokasi, klarifikasi tabayyun, pembinaan muallaf, pinjaman aset, konsultasi, risalah rapat, eskalasi dan operasi editorial yang disebut di bawah. Akses daftar atau permintaan yang secara eksplisit meminta scope tenant tetap dapat mengembalikan `FORBIDDEN_TENANT`; `getDriveFile` juga mempertahankan kode tersebut sebagai penolakan berkas. Akses Superadmin nasional tetap sesuai RBAC.

**Penyamaran ID editorial lintas tenant** • Pada riwayat revisi, pemulihan, tinjauan, penyimpanan dengan ID yang sudah ada dan pembaruan, ID yang dimiliki tenant lain menghasilkan `NOT_FOUND`, sama seperti ID acak/tidak ada. Pengecekan kategori dilakukan setelah tenant untuk menghindari kebocoran metadata kategori. Penghapusan dan distribusi hanya untuk Superadmin.

**Distribusi editorial DPP → DPW** • Situs DPW hanya menerima konten WARTA/AGENDA DPP berstatus publik dan sedang berada di jendela tayang. Item ditandai `shared_readonly` dan tidak dapat diedit oleh editor DPW. Saat sumber menjadi draf/tidak terbit, dipulihkan sebagai draf, atau dihapus, distribusi aktif ditarik. Kegagalan penarikan parsial mengembalikan `PARTIAL_WRITE` dan harus diselaraskan dengan retry. Target selalu diperiksa ulang pada server; kegagalan atau duplikasi data distribusi membuat konten tidak ditampilkan.

| Bentuk record | Fields |
|---|---|
| `EditorialDistribution` | `distribution_id`, `content_id`, `source_wilayah_id`, `target_wilayah_id`, `status` (`ACTIVE`/`WITHDRAWN`), `approved_by`, `approved_at`, `withdrawn_by`, `withdrawn_at`, `reason`, `updated_at` |

`Sheet_EditorialDistribution` adalah penambahan skema lokal. Sebelum workbook operasional digunakan, jalankan preflight/migrasi skema yang disetujui dan pastikan header tepat; simulasi E2E memakai DB sintetis dan tidak membuktikan kesiapan workbook operasional.

### 4.8 Drive Vault & Sistem Superadmin (`DriveVault.gs`, `Setup.gs`, `Auth.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `listDriveFiles` | Semua pengurus aktif | `{ wilayah_id?, category? }` | `{ wilayah_id, categories, folders, folder_counts, quota, files: [DriveFileMeta] }` |
| `getDriveVaultSummary` | Semua pengurus aktif | `{ wilayah_id? }` | `{ wilayah_id, categories, folders, folder_counts, quota, files, used_bytes, used_mb, used_gb, limit_mb, limit_gb, pct, total_files }` |
| `getCmsMediaLibrary` | `superadmin`; Ketua Divisi Humas pada wilayahnya | `{ wilayah_id }` (satu wilayah, bukan `ALL`) | `{ wilayah_id, files: [{ file_id, name, mime_type, size_bytes, uploaded_by, uploaded_at, url, usage_count, usages }] }`; hanya gambar `06_ASSET_CMS` dengan metadata akses `ANYONE_WITH_LINK`, maksimal 200 aset. `usages` merangkum modul aktif/draf dan konten editorial pada tenant yang diminta; tidak membuka daftar wilayah lain. |
| `replaceCmsMediaReferences` | `superadmin`; Ketua Divisi Humas pada wilayahnya | `{ wilayah_id, source_file_id, target_file_id }` | Mengganti semua tautan aset di branding, modul aktif/draf, dan konten editorial dalam satu tenant. Kedua aset harus berupa gambar CMS publik pada tenant yang sama. Perubahan konten editorial membuat revisi sebelum pembaruan. |
| `revokeCmsMediaPublicAccess` | `superadmin` | `{ wilayah_id, file_id }` (satu wilayah) | Mencabut akses tautan publik Drive dan menandai Vault sebagai `PRIVATE` hanya setelah server memeriksa tidak ada pemakaian aktif/draf di tenant mana pun. Mengembalikan `MEDIA_IN_USE` bila masih ada referensi terkontrol. |
| `uploadDriveFile` | `superadmin`; Ketua Divisi Humas hanya untuk gambar branding di `06_ASSET_CMS` pada tenant sendiri (maks. 500 KB) | `{ wilayah_id?, category, file_name, base64_data, mime_type, is_ktp?, is_private? }` | `{ file: DriveFileMeta, quota }` |
| `getDriveFile` | Role & tenant checked (untuk `05_BERKAS_KTA` / KTP: **HANYA** `superadmin`, BPH `ketua`/`sekretaris`/`bendahara` tenant cocok, atau `anggota_divisi` pemilik berkas) | `{ file_id }` | `{ file_id, name, mime_type, size, category, wilayah_id, access, base64_data, data_url }` |
| `getUsers` / `getUsersList` | `superadmin` | `{}` | `{ list: [UserRecord] }` |
| `saveUser` | `superadmin` | `{ user_id, username, fullname, email?, phone?, password?, reset_password?, role, divisi?, wilayah_id?, is_active? }` | `{ user: UserRecord, temp_password?: string, message }`; akun baru tetap ditolak dan perubahan role/divisi/wilayah harus memakai alur `proposeMandate`/`decideMandate`. Edit profil dan status akun tetap didukung. |
| `getMandates` | Superadmin; Ketua/Sekretaris DPP | `{}` | `{ list: [MandateRecord] }`; tidak menyertakan isi bukti privat. |
| `proposeMandate` | Superadmin DPP | `{ user_id, role, wilayah_id, divisi?, valid_from, valid_until?, reference_no, meeting_date, summary, evidence_file_id }` | `{ mandate: MandateRecord, message }`; bukti harus berada di Vault DPP dengan `PRIVATE`, maksimal 5 MB. SHA-256 byte berkas dihitung pada usulan dan diperiksa saat pengesahan, login, serta validasi sesi. Usulan belum memberi hak. |
| `decideMandate` | Ketua/Sekretaris DPP; orangnya berbeda dari pengaju dan penerima | `{ mandate_id, decision_id, action: "APPROVE"|"REJECT", reason? }` | `{ mandate_id, status, message }`; alasan wajib untuk penolakan. Persetujuan menambah versi mandat dan mencabut sesi lama penerima. |
| `revokeMandate` | Superadmin/Ketua/Sekretaris DPP | `{ mandate_id, reason }` | `{ mandate_id, status: "REVOKED", user_id, message }`; alasan 8–500 karakter, pencabutan langsung memutus seluruh sesi pengguna. |
| `toggleUserStatus` | `superadmin` | `{ user_id, is_active? }` | `{ user: UserRecord, is_active, message }` |
| `resetUserPassword` | `superadmin` | `{ target_user_id, new_temporary_password? }` | `{ user: UserRecord, temp_password, message }` |
| `saveWilayah` / `registerNewWilayah` / `addNewTenantWilayah` | Superadmin | `{ kode, nama?, slug?, alamat?, city? }` | Draf nonaktif |
| `updateWilayah` | Superadmin | `{ id, nama?, kode?, slug?, alamat? }` | Perubahan profil menggugurkan pengajuan. Perubahan status langsung ditolak |
| `deleteWilayah` | Superadmin | `{ id }` | `DECISION_REQUIRED` |
| `getWilayahRegistry` | Sekretaris, Ketua dan Superadmin DPP | `{}` | `{ list }` termasuk keputusan |
| `processWilayahDecision` | Sekretaris mengusulkan, Ketua memutuskan, Superadmin melaksanakan | `{ id, version, action_type, note }` | `{ wilayah }` dalam simulasi |
| `getPaymentRegistry` | Ketua atau Bendahara unit | `{ wilayah_id }` | `{ list }` dalam simulasi |
| `processPaymentDecision` | Bendahara mengajukan, Ketua memutuskan, keduanya dapat membekukan | `{ wilayah_id, action_type, note, id?, version?, nama_akun?, atas_nama?, no_rekening?, tipe_akun? }` | `{ event }` dalam simulasi |

Di backend GAS, perubahan keputusan wilayah dan kedua operasi register dana memerlukan simulasi lokal yang disuntikkan VM pengujian. Di luar simulasi, handler mengembalikan `POLICY_PENDING`. [Alur dan batas R07](prd-revisi-07/18-status-implementasi-lokal.md).

| `getAuditLogs` | `superadmin`, `pengawas`, `pembina` | `{ wilayah_id?, offset?, limit? }` | `{ list: [AuditLogRecord], total, offset, limit }` (terurut terbaru dulu) |

Audit log menyimpan konteks aksi seminimal mungkin. Kode konfirmasi RSVP tidak boleh dicatat; nama pendaftar dan nama asli muallaf juga tidak dimasukkan ke detail log karena log dapat dibaca oleh peran pengawasan. Google Sheets tetap bukan penyimpanan WORM dan kontrol retensi/akses spreadsheet operasional masih harus ditetapkan.
| `getSettings` | `superadmin` | `{}` | `{ settings: { ... } }` |
| `getPublicBrandingSettings` | `superadmin`, Ketua Divisi Humas (tenant sendiri) | `{ wilayah_id? }` | `{ wilayah_id, settings: { tenants: { [wilayah_id]: { PUBLIC_BRANDING, PUBLIC_BRANDING_DRAFT, PUBLIC_SECTION_ORDER, PUBLIC_MODULE_LAYOUT, PUBLIC_MODULE_LAYOUT_DRAFT, PUBLIC_SHOW_*, PUBLIC_SITE_STATUS, PUBLIC_SITE_STATUS_MESSAGE } } }` (layout aktif dan draf terpisah; kontrol efektif mengikuti batas DPP; untuk Humas hanya tenant tugasnya) |
| `getSettingsAudit` | `superadmin`, `pengawas`, `pembina` | `{}` | `{ list: [SettingsAuditRecord] }` |
| `saveSettings` | `superadmin`; Ketua Divisi Humas untuk sakelar `PUBLIC_SHOW_*`, `PUBLIC_SECTION_ORDER`, `PUBLIC_BRANDING_DRAFT`, dan `PUBLIC_MODULE_LAYOUT_DRAFT` tenant sendiri | `{ settings: { ... }, wilayah_id? }` (DPP menetapkan batas ketersediaan nasional; Humas hanya mengirim draf modul, Superadmin yang menerbitkan `PUBLIC_MODULE_LAYOUT`; Humas tidak dapat membuka fitur yang dibatasi DPP atau mengubah `PUBLIC_SITE_STATUS`/pesannya) | `{ settings: { ... }, changed_count, message }` |
| `auditPublicReferences` | `superadmin`; Ketua Divisi Humas tenant sendiri | `{ wilayah_id? }` | Pemeriksaan rute internal, referensi Drive dan hak akses aset tenant, tugas kesehatan tautan, dan daftar tautan eksternal untuk pemeriksaan manual. Tidak melakukan fetch ke URL eksternal. Pemeriksaan ulang otomatis menutup tugas bila temuan sudah hilang. |
| `savePublicHealthTask` | `superadmin`; Ketua Divisi Humas tenant sendiri | `{ wilayah_id, issue_key, issue_type, target_ref, title, owner }` | `{ task, message }`. Server memvalidasi ulang bahwa temuan masih ada, menolak duplikasi tugas aktif, dan mensyaratkan pemilik aktif dalam tenant yang sama. |
| `updatePublicHealthTask` | `superadmin`; Ketua Divisi Humas tenant sendiri | `{ task_id, status: "OPEN"|"IN_PROGRESS", owner }` | `{ task_id, status, owner, message }`. ID tugas tenant lain disamakan responsnya dengan ID yang tidak ditemukan. Status selesai hanya dapat dicapai setelah audit ulang mengonfirmasi temuan hilang. |

`PUBLIC_SECTION_ORDER` harus memuat tujuh bagian publik yang dikenal tepat satu kali. Duplikasi, bagian hilang, atau nama lain ditolak server dengan `VALIDATION`; nilai tenant terakhir tetap berlaku.

`PUBLIC_MODULE_LAYOUT_DRAFT` memakai validasi skema yang sama dengan layout aktif: tepat 34 ID unik, order 0–33 unik, sumber/layout/posisi dari katalog, batas ukuran konten, dan URL foto HTTPS atau path lokal aman. Empat modul yang ditandai berulang dapat memuat maksimal delapan rekaman teks/media; modul lain menolak daftar rekaman. Draf tidak dipakai oleh pembaca publik. Persetujuan Superadmin menyalin draf ke `PUBLIC_MODULE_LAYOUT` dan mengosongkan draf; penolakan hanya mengosongkan draf. Perubahan layout aktif masuk ke `Sheet_Settings_Audit` untuk pemulihan versi.
| `getActiveSessions` / `getSessions` | `superadmin`, `ketua`, `sekretaris` | `{}` | `{ sessions: [{ session_id, token_masked, user_id, username, full_name, role, wilayah_id, divisi, device, ip_address, login_at, expires_at, status, is_current }] }` (tanpa raw `token`; sesi `superadmin` disembunyikan dari `ketua`/`sekretaris`) |
| `revokeSession` | `superadmin` | `{ session_id }` | `{ revoked: true, session_id, message }` |
| `getDeadlockQueue` | `superadmin` | `{}` | `{ queue: [{ type, id, wilayah_id, title, status, created_at }] }` |
| `executeDeadlockOverride` / `executeDeadlockBreaker` | `superadmin` | `{ doc_type, doc_id, reason, doc_ref?, tingkat_lisensi? }` | `{ resolved_item: { id, type, ... }, message }` |
