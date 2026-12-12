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
| `PASSWORD_CHANGE_REQUIRED` | Pengguna dengan `must_change_password = true` mencoba aksi privat selain `changePassword`, `logout`, atau `getBootstrap`. |
| `READ_ONLY_ROLE` | Peran `pembina` atau `pengawas` mencoba aksi mutasi (aksi yang tidak terdaftar di `READ_ONLY_POST_ACTIONS_`). |
| `FORBIDDEN_TENANT` | Pengurus tingkat DPW (non-eksekutif nasional) mencoba membaca/mengubah rekod atau berkas Drive milik `wilayah_id` lain. |
| `FORBIDDEN_ROLE` | Peran pengurus aktif tidak memiliki otoritas RBAC untuk aksi terkait (atau akun `kader_biasa` mencoba masuk ke ruang kerja pengurus). |
| `DIVISION_FORBIDDEN` | `ketua_divisi` mencoba bertindak di luar divisinya (atau di luar divisi tujuan disposisi). |
| `VALIDATION` | Input wajib kosong, format/batas ukuran/magic-byte berkas melanggar ketentuan, duplikasi NIK/kode wilayah/slug, aset sedang dipinjam, atau pelanggaran **Cash Buffer** (`TUNAI` > `plafon_kas_tunai` Rp 2.000.000). |
| `RATE_LIMITED` | Percobaan login gagal (>= 8x / 10 menit), cek konsultasi gagal (>= 20x / 10 menit), atau batas permintaan publik terlampaui (`CacheService`). |
| `SHARIA_GUARD` | Pengeluaran Kas `ZAKAT` untuk non-8 Ashnaf atau `WAKAF` untuk belanja konsumtif habis pakai. |
| `NOT_FOUND` | Entitas target (`surat`, `keuangan`, `pendaftar`, `user`, `file_id`, `tiket`, dll.) tidak ditemukan. |
| `REGISTRATION_PENDING` | Pendaftaran KTA publik sedang ditunda sementara (`PUBLIC_KTA_STATUS = "PENDING"`). |
| `REGISTRATION_CLOSED` | Pendaftaran KTA publik sedang ditutup (`PUBLIC_KTA_STATUS = "TUTUP"`). |
| `FEATURE_DISABLED` | Layanan publik terkait dinonaktifkan melalui pengaturan Superadmin (misalnya `PUBLIC_SHOW_VERIFIKASI = false`). |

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
- **Response `data`**:
  ```json
  {
    "wilayah": { "id": "DPP_PUSAT", "nama": "...", "slug": "pusat", "alamat": "..." },
    "warta_maklumat": [
      { "id": "CMS-001", "wilayah_id": "DPP_PUSAT", "kategori": "WARTA", "judul": "...", "konten": "...", "author": "...", "updated_at": "..." }
    ],
    "public_config": {
      "show_verifikasi": false,
      "show_profil": true,
      "show_warta": true,
      "show_agenda": true,
      "show_infaq": true,
      "show_peta": true,
      "show_konsultasi": true,
      "show_advokasi": true,
      "show_kontak": true,
      "kta_status": "BUKA",
      "kta_message": "",
      "section_copy": {}
    }
  }
  ```
- **Pemetaan Kunci `Sheet_Settings` ke `public_config`**:
  - `PUBLIC_SHOW_VERIFIKASI` -> `show_verifikasi` (boolean, default `false`)
  - `PUBLIC_SHOW_PROFIL` -> `show_profil` (boolean, default `true`)
  - `PUBLIC_SHOW_WARTA` -> `show_warta` (boolean, default `true`)
  - `PUBLIC_SHOW_AGENDA` -> `show_agenda` (boolean, default `true`)
  - `PUBLIC_SHOW_INFAQ` -> `show_infaq` (boolean, default `true`)
  - `PUBLIC_SHOW_PETA` -> `show_peta` (boolean, default `true`)
  - `PUBLIC_SHOW_KONSULTASI` -> `show_konsultasi` (boolean, default `true`)
  - `PUBLIC_SHOW_ADVOKASI` -> `show_advokasi` (boolean, default `true`)
  - `PUBLIC_SHOW_KONTAK` -> `show_kontak` (boolean, default `true`)
  - `PUBLIC_KTA_STATUS` -> `kta_status` (`"BUKA" | "PENDING" | "TUTUP"`, default `"BUKA"`)
  - `PUBLIC_KTA_MESSAGE` -> `kta_message` (string, default `""`)
  - `PUBLIC_SECTION_COPY` -> `section_copy` (JSON string di `Sheet_Settings`, di-parse aman ke object, default `{}`)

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

### 2.7 `getPublicAgenda`
- **Akses**: Publik (`GET`)
- **Query Params**: optional `wilayah` (slug atau `wilayah_id`)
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
        "event_date": "dd-MM-yyyy",
        "is_past": false
      }
    ]
  }
  ```

### 2.8 `getPublicAgendaRsvps`
- **Akses**: Publik (`GET`) maupun Pengurus (`POST` read-only)
- **Query Params / Payload**: optional `agenda_id`
- **Response `data`**: `{ agenda_id, total_rsvp, total_peserta, list: [{ id, agenda_id, wilayah_id, nama, whatsapp_masked, jumlah_peserta, confirmation_code, created_at }] }` (WhatsApp & email lengkap hanya dikembalikan untuk sesi pengurus terautentikasi).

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

### 3.1 `login`
- **Payload**: `{ username, password, wilayah_id?, meta? }`
- **Aturan**: Akun `kader_biasa` ditolak dengan `FORBIDDEN_ROLE`. Akun nonaktif ditolak dengan `AUTH_EXPIRED`.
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
- **Response `data`**: `{ recorded: true }`

### 3.6 `recordPublicAgendaRsvp`
- **Payload**: `{ agenda_id, nama, whatsapp, email?, jumlah_peserta? }`
- **Aturan**: Menolak event lampau (`event_date < today`) dengan `VALIDATION`, mewajibkan `nama` dan `whatsapp` (>= 8 digit), dan mengembalikan `confirmation_code`.
- **Response `data`**: `{ confirmation_code, rsvp: { id, agenda_id, wilayah_id, nama, whatsapp, email, jumlah_peserta, confirmation_code, created_at }, message }`

### 3.7 `submitPublicDonationIntent`
- **Payload**: `{ wilayah_id, nominal, kantong_syariah, donor_name, inv_id?, cause_id?, catatan? }`
- **Aturan**: Rate limit 30 req / 10 menit. Memvalidasi wilayah aktif, `nominal > 0`, `kantong_syariah` valid (`ZAKAT`, `INFAQ_DAKWAH`, `WAKAF`, `AMIL_OPERASIONAL`), dan `donor_name`. Menyimpan rekod `TIPE = "MASUK"`, `STATUS_APPROVAL = "VERIFIKASI_BENDAHARA"`, `CREATED_BY = "PUBLIK"` tanpa menambah saldo publik hingga diverifikasi Bendahara.
- **Response `data`**: `{ transaction: KeuanganRecord, no_voucher, message }`

---

## 4. Aksi Privat Pengurus (`POST` Wajib Token Sesi)

> **Catatan Global:**
> 1. Bila `session.must_change_password === true`, seluruh aksi privat **KECUALI** `getBootstrap`, `changePassword`, dan `logout` ditolak dengan `code: "PASSWORD_CHANGE_REQUIRED"`.
> 2. Daftar `READ_ONLY_POST_ACTIONS_` yang diizinkan untuk `pembina` & `pengawas`:
>    `logout`, `changePassword`, `recordAuditNavigation`, `getBootstrap`, `getDashboardStats`, `getNationalOverview`, `getSuratList`, `getSuratMasukList`, `getDisposisiList`, `getKeuanganList`, `getKasBalances`, `getDivisiPrograms`, `getPendaftarList`, `getKtaList`, `getAttendanceList`, `getAdvokasiList`, `getTabayyunList`, `getMuallafList`, `getAssetsList`, `getMeetingsList`, `getCausesList`, `getPublicContentList`, `getPublicAgendaRsvps`, `searchKnowledgeBase`, `getConsultationsList`, `getAuditLogs`, `getSettings`, `getSettingsAudit`, `listDriveFiles`, `getDriveVaultSummary`, `getDriveFile`, `getUsers`, `getUsersList`, `getActiveSessions`, `getSessions` (akses tetap disaring oleh RBAC per action).

### 4.1 Sesi, Profil & Bootstrap
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getBootstrap` | Semua pengurus aktif | `{}` | `{ user, permissions, allowed_workspaces, must_change_password, wilayah_list, settings }` |
| `logout` | Semua pengurus aktif | `{}` | `{ message }` (mencatat `LOGOUT` ke `Sheet_AuditLogs`) |
| `recordAuditNavigation` | Semua pengurus aktif | `{ workspace, from_workspace?, record_id? }` | `{ recorded: true, workspace }` (mencatat `NAVIGATE_WORKSPACE` ke `Sheet_AuditLogs`) |
| `changePassword` | Semua pengurus aktif | `{ old_password, new_password }` (min 8 char alfanumerik) | `{ user, token, must_change_password: false, message }` |
| `getDashboardStats` | Semua pengurus aktif | `{ target_wilayah?, wilayah_id? }` | `{ stats: { surat_keluar_count, surat_masuk_count, pendaftar_count, saldo_kas, drive_quota, drive_files_count } }` |
| `getNationalOverview` | `superadmin`, `ketua`, `sekretaris`, `bendahara`, `pembina`, `pengawas` (wajib `DPP_PUSAT`) | `{}` (mendukung `GET` dgn `token` maupun `POST`) | `{ wilayah: [{ wilayah_id, nama, kode, slug, saldo_total, pending_surat, pending_kas, pending_kta, pending_disposisi, active_advokasi, active_anggota, upcoming_rsvp_count }] }` |
| `escalateToDpp` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` (tenant cocok) | `{ entity: "advokasi\|proker\|surat", record_id, alasan }` | `{ disposisi_id, surat_masuk_id, no_agenda, target_wilayah: "DPP_PUSAT", deep_link, message }` |

### 4.2 Persuratan Keluar (`Surat.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getSuratList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [SuratRecord] }` |
| `saveSurat` | `superadmin`, `sekretaris` | `{ id?, wilayah_id?, tipe?, perihal?, tujuan?, konten_json?, status? }` | `{ surat: SuratRecord, message }` |
| `approveSurat` | `superadmin`, `ketua` | `{ surat_id, is_approved?, catatan_revisi? }` | `{ surat: SuratRecord, message }` |
| `rejectSurat` | `superadmin`, `ketua` | `{ surat_id, catatan_revisi? }` | `{ surat: SuratRecord, message }` |
| `generateSKKepengurusan` | `superadmin`, `sekretaris` | `{ wilayah_id?, periode_tahun?, personalia_list? }` | `{ surat: SuratRecord, message }` |

`SuratRecord`: `{ id, wilayah_id, nomor_surat, tipe, perihal, tujuan, tanggal, tanggal_hijriah, konten_json, status, signed_by, hash_sha256, pdf_drive_url, created_by, created_at, catatan_revisi }`

### 4.3 Surat Masuk & Disposisi (`SuratMasuk.gs`, `Disposisi.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getSuratMasukList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [SuratMasukRecord] }` (sudah menyertakan `disposisi`) |
| `getDisposisiList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [DisposisiRecord] }` |
| `saveSuratMasuk` | `superadmin`, `sekretaris` (dan `ketua` `DPP_PUSAT` bila mengirim `target_wilayah_id`) | `{ id?, wilayah_id?, target_wilayah_id?, asal_surat?, no_surat_asli?, tgl_surat?, tgl_terima?, perihal?, ringkasan?, pdf_file_url?, pdf_base64?, mime_type?, file_name?, draf_rekomendasi?, tujuan_divisi?, tingkat_urgensi?, batas_waktu?, catatan_tambahan? }` | `{ surat_masuk: SuratMasukRecord, disposisi: DisposisiRecord|null, message }` |
| `saveDisposisi` | `superadmin`, `ketua` | `{ surat_masuk_id, disposisi_id?, instruksi_ketua?, tujuan_divisi_pejabat, tingkat_urgensi?, batas_waktu?, catatan_tambahan?, draf_rekomendasi? }` | `{ disposisi: DisposisiRecord, surat_masuk: SuratMasukRecord, message }` |
| `updateDisposisiProgress` | `superadmin`, `ketua`, `ketua_divisi` | `{ surat_masuk_id, divisi_kode?, laporan_tindak_lanjut, is_tuntas? }` | `{ disposisi: DisposisiRecord, surat_masuk: SuratMasukRecord, message }` |

### 4.4 Keuangan Kas Syar'i (`Keuangan.gs`, `ShariaGuard.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getKeuanganList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ saldo: SaldoObj, list: [KeuanganRecord] }` |
| `getKasBalances` | Semua pengurus aktif | `{ wilayah_id? }` | `{ wilayah_id, balances: SaldoObj, cash_buffer_limit, by_wilayah }` |
| `saveKasMasuk` | `superadmin`, `bendahara`, `ketua` | `{ wilayah_id?, nominal, kantong_syariah?, kategori?, keterangan?, tanggal?, metode?, bukti_url?, bukti_base64?, mime_type?, file_name? }` | `{ transaction: KeuanganRecord, balances: SaldoObj, message }` |
| `ajukanKasKeluar` | `superadmin`, `bendahara`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, nominal, kantong_syariah, kategori, keterangan, tanggal?, metode?, bukti_url?, bukti_base64?, mime_type?, file_name? }` | `{ transaction: KeuanganRecord, message }` |
| `verifyKasBendahara` | `superadmin`, `bendahara` | `{ keuangan_id, is_verified?, catatan?, cause_id? }` | `{ transaction: KeuanganRecord, balances?, message }` (jika `TIPE=MASUK` & `CREATED_BY=PUBLIK`, langsung `APPROVED` + terbit `NO_KWITANSI` `KW/BKM/...`) |
| `approveKasKetua` | `superadmin`, `ketua` | `{ keuangan_id, is_approved?, catatan? }` | `{ transaction: KeuanganRecord, balances: SaldoObj, message }` |
| `generateMonthlyClosing` | `superadmin`, `bendahara`, `ketua` | `{ wilayah_id? }` | `{ closing_report: { wilayah_id, periode_bulan, saldo_akhir, total_mutasi, generated_at, generated_by }, message }` |

`SaldoObj`: `{ total, zakat, infaq_dakwah, wakaf, amil_operasional }`  
`KeuanganRecord`: `{ id, wilayah_id, no_voucher, tipe, kantong_syariah, kategori, nominal, tanggal, keterangan, bukti_url, status_approval, verified_bendahara_by, approved_ketua_by, no_kwitansi, created_at }`

### 4.5 Program Kerja 7 Divisi (`Divisi.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getDivisiPrograms` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [ProkerRecord] }` |
| `saveDivisiProgram` | `superadmin`, `ketua_divisi`, `sekretaris`, `ketua` | `{ id?, wilayah_id?, divisi_kode?, nama_program, latar_belakang?, target_sasaran?, rab_nominal, tgl_pelaksanaan?, kantong_syariah?, status?, catatan_ketua? }` | `{ program: ProkerRecord, message }` |
| `approveDivisiProgram` | `superadmin`, `ketua` | `{ program_id, is_approved?, catatan_ketua?, rab_nominal? }` | `{ program: ProkerRecord, message }` |
| `requestProkerDisbursement` | `superadmin`, `ketua_divisi`, `ketua` | `{ program_id, nominal?, kantong_syariah?, kategori?, keterangan?, metode?, bukti_url? }` | `{ program: ProkerRecord, transaction: KeuanganRecord, message }` |
| `submitDivisiLPJ` | `superadmin`, `ketua_divisi` | `{ program_id, realisasi_dana, lpj_drive_url?, lpj_base64?, mime_type?, file_name? }` | `{ program: ProkerRecord, sisa_anggaran, refund_transaction: KeuanganRecord|null, refund_voucher: string|null, message }` |

### 4.6 Keanggotaan & KTA (`Keanggotaan.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getPendaftarList` | Semua pengurus aktif (untuk `anggota_divisi` otomatis menyertakan rekod pendaftar miliknya sendiri) | `{ wilayah_id? }` | `{ list: [PendaftarRecord] }` |
| `getKtaList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [KtaRecord] }` |
| `verifyPendaftarSekretaris` | `superadmin`, `sekretaris` (strict matching `wilayah_id` non-superadmin -> `FORBIDDEN_TENANT`) | `{ pendaftar_id, is_lolos? }` | `{ pendaftar: PendaftarRecord, message }` |
| `approveAnggotaKetua` | `superadmin`, `ketua` (strict matching `wilayah_id` non-superadmin -> `FORBIDDEN_TENANT`) | `{ pendaftar_id, tingkat_lisensi?, kta_drive_url? }` | `{ pendaftar: PendaftarRecord, kta: KtaRecord, nia, masa_berlaku, message }` |

### 4.7 Inovasi Dakwah, Crowdfunding & CMS (`InovasiDakwah.gs`, `Setup.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getAdvokasiList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [AdvokasiRecord] }` |
| `updateAdvokasiStatus` | `superadmin`, `ketua`, `ketua_divisi` (`hukum`) | `{ id, status?, catatan_lbh? }` | `{ advokasi: AdvokasiRecord, message }` |
| `getTabayyunList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [TabayyunRecord] }` |
| `saveTabayyun` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` (`humas/litbang/sosmed/hukum`) | `{ id?, wilayah_id?, judul?, kategori_isu?, klarifikasi?, sumber_rujukan?, status? }` | `{ tabayyun: TabayyunRecord, message }` |
| `getMuallafList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [MuallafRecord] }` |
| `saveMuallaf` | `superadmin`, `ketua`, `ketua_divisi` (`dakwah`) | `{ wilayah_id?, nama_asli, nama_hijrah?, tgl_syahadat?, pembimbing?, sertifikat_url?, nominal_zakat?, status_zakat? }` | `{ muallaf: MuallafRecord, zakat_draft: KeuanganRecord|null, message }` |
| `updateMuallafProgress` | `superadmin`, `ketua`, `ketua_divisi` (`dakwah`) | `{ id/reg_no, status_zakat?, pembimbing?, sertifikat_url? }` | `{ muallaf: MuallafRecord, message }` |
| `getAttendanceList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [AttendanceRecord] }` |
| `recordEventAttendance` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ nia, event_nama?, nama_anggota?, wilayah_id? }` | `{ attendance: AttendanceRecord, is_valid_kta, message }` |
| `getAssetsList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [AssetRecord], loans: [AssetLoanRecord] }` |
| `saveAssetLoan` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, aset_id, divisi_peminjam?, penanggung_jawab?, tgl_pinjam?, tgl_kembali_rencana? }` | `{ loan: AssetLoanRecord, message }` |
| `returnAssetLoan` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, loan_id?, aset_id?, tgl_kembali_aktual? }` | `{ loan: AssetLoanRecord, message }` |
| `searchKnowledgeBase` | Semua pengurus aktif | `{ query?, kategori? }` | `{ list: [KnowledgeBaseRecord] }` |
| `getConsultationsList` | `superadmin`, `ketua`, `pembina`, `pengawas`, `ketua_divisi` (`litbang/dakwah`) | `{}` | `{ list: [ConsultationRecord] }` |
| `answerConsultation` | `superadmin`, `ketua`, `ketua_divisi` (`litbang/dakwah`) | `{ id/tiket_no, jawaban }` | `{ consultation: ConsultationRecord, message }` |
| `getMeetingsList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [MeetingRecord] }` |
| `saveMeetingPlenary` | `superadmin`, `ketua`, `sekretaris` | `{ wilayah_id?, judul_rapat?, tanggal?, notulen_text?, action_items?, dokumentasi_url? }` | `{ meeting: MeetingRecord, message }` |
| `parafMeetingPlenary` | `superadmin`, `ketua` | `{ id/meeting_id, paraf_ketua? }` | `{ meeting: MeetingRecord, message }` |
| `getCausesList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [CauseRecord] }` |
| `getPublicContentList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [PublicContentRecord] }` |
| `savePublicContent` | `superadmin` | `{ id?, wilayah_id?, kategori?, judul?, konten?, status?, slug? }` | `{ content: PublicContentRecord, message }` |
| `updatePublicContent` | `superadmin` | `{ id, kategori?, judul?, konten?, status?, slug?, wilayah_id? }` | `{ content: PublicContentRecord, message }` |
| `deletePublicContent` | `superadmin` | `{ id }` | `{ deleted: true, id, message }` |

### 4.8 Drive Vault & Sistem Superadmin (`DriveVault.gs`, `Setup.gs`, `Auth.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `listDriveFiles` | Semua pengurus aktif | `{ wilayah_id?, category? }` | `{ wilayah_id, categories, folders, folder_counts, quota, files: [DriveFileMeta] }` |
| `getDriveVaultSummary` | Semua pengurus aktif | `{ wilayah_id? }` | `{ wilayah_id, categories, folders, folder_counts, quota, files, used_bytes, used_mb, used_gb, limit_mb, limit_gb, pct, total_files }` |
| `uploadDriveFile` | `superadmin` | `{ wilayah_id?, category, file_name, base64_data, mime_type, is_ktp?, is_private? }` | `{ file: DriveFileMeta, quota }` |
| `getDriveFile` | Role & tenant checked (untuk `05_BERKAS_KTA` / KTP: **HANYA** `superadmin`, BPH `ketua`/`sekretaris`/`bendahara` tenant cocok, atau `anggota_divisi` pemilik berkas) | `{ file_id }` | `{ file_id, name, mime_type, size, category, wilayah_id, access, base64_data, data_url }` |
| `getUsers` / `getUsersList` | `superadmin` | `{}` | `{ list: [UserRecord] }` |
| `saveUser` | `superadmin` | `{ user_id?, wilayah_id?, username, fullname, email?, phone?, password?, reset_password?, role, divisi?, is_active? }` | `{ user: UserRecord, temp_password?: string, message }` |
| `toggleUserStatus` | `superadmin` | `{ user_id, is_active? }` | `{ user: UserRecord, is_active, message }` |
| `resetUserPassword` | `superadmin` | `{ target_user_id, new_temporary_password? }` | `{ user: UserRecord, temp_password, message }` |
| `saveWilayah` / `registerNewWilayah` / `addNewTenantWilayah` | `superadmin` | `{ kode, nama?, slug?, alamat?, city? }` | `{ wilayah: WilayahRecord, message }` |
| `updateWilayah` | `superadmin` | `{ id, nama?, kode?, slug?, alamat?, is_active? }` | `{ wilayah: WilayahRecord, message }` |
| `deleteWilayah` | `superadmin` | `{ id }` | `{ deleted: boolean, deactivated?: boolean, id, wilayah?, message }` (soft-deactivate jika ada dependensi) |
| `getAuditLogs` | `superadmin`, `pengawas`, `pembina` | `{ wilayah_id?, offset?, limit? }` | `{ list: [AuditLogRecord], total, offset, limit }` (terurut terbaru dulu) |
| `getSettings` | Semua pengurus aktif | `{}` | `{ settings: { ... } }` |
| `getSettingsAudit` | `superadmin`, `pengawas`, `pembina` | `{}` | `{ list: [SettingsAuditRecord] }` |
| `saveSettings` | `superadmin` | `{ settings: { ... }, wilayah_id? }` (mendukung `PUBLIC_SHOW_*`, `PUBLIC_KTA_STATUS` wajib `'BUKA'\|'PENDING'\|'TUTUP'`, `PUBLIC_KTA_MESSAGE`, `PUBLIC_SECTION_COPY`) | `{ settings: { ... }, changed_count, message }` |
| `getActiveSessions` / `getSessions` | `superadmin`, `ketua`, `sekretaris` | `{}` | `{ sessions: [{ session_id, token_masked, user_id, username, full_name, role, wilayah_id, divisi, device, ip_address, login_at, expires_at, status, is_current }] }` (tanpa raw `token`; sesi `superadmin` disembunyikan dari `ketua`/`sekretaris`) |
| `revokeSession` | `superadmin` | `{ session_id }` | `{ revoked: true, session_id, message }` |
| `getDeadlockQueue` | `superadmin` | `{}` | `{ queue: [{ type, id, wilayah_id, title, status, created_at }] }` |
| `executeDeadlockOverride` / `executeDeadlockBreaker` | `superadmin` | `{ doc_type, doc_id, reason, doc_ref?, tingkat_lisensi? }` | `{ resolved_item: { id, type, ... }, message }` |
