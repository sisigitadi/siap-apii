# SIAP APII v3.2.0 — Backend API Contract (`portal` / `public` <-> Google Apps Script)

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
| `FORBIDDEN_ROLE` | Peran pengurus aktif tidak memiliki otoritas RBAC untuk aksi terkait (atau akun `kader_biasa` mencoba login ke Portal Pengurus). |
| `DIVISION_FORBIDDEN` | `ketua_divisi` mencoba bertindak di luar divisinya (atau di luar divisi tujuan disposisi). |
| `VALIDATION` | Input wajib kosong, format/batas ukuran berkas melanggar ketentuan, duplikasi NIK/kode wilayah, atau pelanggaran **Cash Buffer** (`TUNAI` > `plafon_kas_tunai` Rp 2.000.000). |
| `SHARIA_GUARD` | Pengeluaran Kas `ZAKAT` untuk non-8 Ashnaf atau `WAKAF` untuk belanja konsumtif habis pakai. |
| `NOT_FOUND` | Entitas target (`surat`, `keuangan`, `pendaftar`, `user`, `file_id`, `tiket`, dll.) tidak ditemukan. |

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
    "system": "SIAP APII v3.2.0 Enterprise",
    "organisasi": "Yayasan Apologet Islam Indonesia (APII)",
    "legalitas": "AHU-0014970.AH.01.04.Tahun 2023",
    "status": "ONLINE",
    "timestamp": "26-11-2026 22:30:00"
  }
  ```

### 2.2 `verifyPublic` (alias: `verifyDocument`)
- **Akses**: Publik (`GET` maupun `POST` publik)
- **Params / Payload**: `token` (atau `id`), optional `hash`
- **Response `data`**:
  - KTA: `{ tipe: "KTA_ANGGOTA", nia, nama, tingkat_lisensi, wilayah, tgl_terbit, tgl_kedaluwarsa, status_keaktifan, kode_etik }`
  - Surat Dinas: `{ tipe: "SURAT_DINAS", nomor_surat, jenis_surat, perihal, penerbit, tanggal, penandatangan, status, hash_sha256, keabsahan }`
  - Piagam Muallaf: `{ tipe: "PIAGAM_SYAHADAT", reg_no, nama_asli, nama_hijrah, tgl_syahadat, pembimbing, keabsahan }`
  - Kwitansi Kas: `{ tipe: "KWITANSI_KAS", no_voucher, no_kwitansi, kantong_syariah, nominal, tanggal, keterangan, status, keabsahan }`
- **Error**: `NOT_FOUND`, `VALIDATION` (belum `APPROVED`, tampered, atau kedaluwarsa).

### 2.3 `getPublicContent`
- **Akses**: Publik (`GET`)
- **Query Params**: `wilayah` (slug, default `"pusat"`)
- **Response `data`**:
  ```json
  {
    "wilayah": { "id": "DPP_PUSAT", "nama": "...", "slug": "pusat", "alamat": "..." },
    "warta_maklumat": [
      { "id": "CMS-001", "wilayah_id": "DPP_PUSAT", "kategori": "WARTA", "judul": "...", "konten": "...", "author": "...", "updated_at": "..." }
    ]
  }
  ```

### 2.4 `getWilayahList`
- **Akses**: Publik (`GET`)
- **Response `data`**:
  ```json
  {
    "list": [
      { "id": "DPP_PUSAT", "nama": "...", "kode": "DPP-APII", "slug": "pusat", "alamat": "...", "is_active": "TRUE" }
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
        "updated_at": "..."
      }
    ]
  }
  ```

### 2.8 `getKasTransparency`
- **Akses**: Publik (`GET`) — hanya mengembalikan saldo agregat per kantong syariah dari transaksi `APPROVED`, **tidak pernah** mengembalikan PII/NIK/daftar donatur.
- **Query Params**: optional `wilayah` (slug atau `wilayah_id`)
- **Response `data`**:
  ```json
  {
    "wilayah_id": "DPP_PUSAT",
    "balances": {
      "total": 0,
      "zakat": 0,
      "infaq_dakwah": 0,
      "wakaf": 0,
      "amil_operasional": 0
    },
    "by_wilayah": {
      "DPP_PUSAT": { "total": 0, "zakat": 0, "infaq_dakwah": 0, "wakaf": 0, "amil_operasional": 0 }
    }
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
- **Payload**: `{ nama, nik, no_wa, tempat_lahir?, tgl_lahir?, gender?, alamat?, email?, divisi_minat?, wilayah_id?, ktp_base64?, ktp_mime_type?, ktp_file_name?, pasfoto_base64?, pasfoto_mime_type?, pasfoto_file_name?, ktp_watermark_url?, pasfoto_url? }`
- **Aturan**: Jika `ktp_base64` dikirim, validasi MIME gambar & `< 200 KB`, simpan `PRIVATE` di `05_BERKAS_KTA`. Jika `pasfoto_base64` dikirim, validasi MIME gambar & `< 500 KB`, simpan `PRIVATE` di `05_BERKAS_KTA`. NIK unik secara atomik (`LockService`).
- **Response `data`**: `{ pendaftar: { id, wilayah_id, nik_masked, nama, ..., ktp_watermark_url, ktp_file_id, pasfoto_url, pasfoto_file_id, status }, message }` (NIK selalu dimask `nik_masked` di respons).

### 3.3 `submitAdvokasiIntake`
- **Payload**: `{ wilayah_id?, nama_dai, kontak, lokasi, kronologi, urgensi?, bukti_url?, bukti_base64?, mime_type?, file_name? }`
- **Response `data`**: `{ advokasi: { id, wilayah_id, tiket_no, nama_dai, kontak, lokasi, kronologi, urgensi, bukti_url, status, catatan_lbh, updated_at }, message }`

### 3.4 `submitConsultation`
- **Payload**: `{ topik?, pertanyaan }`
- **Response `data`**: `{ consultation: { id, tiket_no, topik, pertanyaan, jawaban, status, created_at, answered_at }, secret_token, message }`

### 3.5 `recordVisitor`
- **Payload**: `{ wilayah_id?, ip_hash?, user_agent?, page_viewed? }`
- **Response `data`**: `{ recorded: true }`

---

## 4. Aksi Privat Pengurus (`POST` Wajib Token Sesi)

> **Catatan Global:**
> 1. Bila `session.must_change_password === true`, seluruh aksi privat **KECUALI** `getBootstrap`, `changePassword`, dan `logout` ditolak dengan `code: "PASSWORD_CHANGE_REQUIRED"`.
> 2. Daftar `READ_ONLY_POST_ACTIONS_` yang diizinkan untuk `pembina` & `pengawas`:
>    `logout`, `changePassword`, `getBootstrap`, `getDashboardStats`, `getSuratList`, `getSuratMasukList`, `getDisposisiList`, `getKeuanganList`, `getKasBalances`, `getDivisiPrograms`, `getPendaftarList`, `getKtaList`, `getAttendanceList`, `getAdvokasiList`, `getTabayyunList`, `getMuallafList`, `getAssetsList`, `getMeetingsList`, `getCausesList`, `getPublicContentList`, `searchKnowledgeBase`, `getConsultationsList`, `getAuditLogs`, `getSettings`, `getSettingsAudit`, `listDriveFiles`, `getDriveFile`.

### 4.1 Sesi, Profil & Bootstrap
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getBootstrap` | Semua pengurus aktif | `{}` | `{ user, permissions, allowed_workspaces, must_change_password, wilayah_list, settings }` |
| `logout` | Semua pengurus aktif | `{}` | `{ message }` |
| `changePassword` | Semua pengurus aktif | `{ old_password, new_password }` | `{ user, token, must_change_password: false, message }` |
| `getDashboardStats` | Semua pengurus aktif | `{ target_wilayah?, wilayah_id? }` | `{ stats: { surat_keluar_count, surat_masuk_count, pendaftar_count, saldo_kas } }` |

### 4.2 Persuratan Keluar (`Surat.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getSuratList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [SuratRecord] }` |
| `saveSurat` | `superadmin`, `sekretaris` | `{ id?, wilayah_id?, tipe?, perihal?, tujuan?, konten_json?, status? }` | `{ surat: SuratRecord, message }` |
| `approveSurat` | `superadmin`, `ketua` | `{ surat_id, is_approved?, catatan_revisi? }` | `{ surat: SuratRecord, message }` |
| `rejectSurat` | `superadmin`, `ketua` | `{ surat_id, catatan_revisi? }` | `{ surat: SuratRecord, message }` |
| `generateSKKepengurusan` | `superadmin`, `sekretaris` | `{ wilayah_id?, periode_tahun?, personalia_list? }` | `{ surat: SuratRecord, message }` |

`SuratRecord`: `{ id, wilayah_id, nomor_surat, tipe, perihal, tujuan, tanggal, tanggal_hijriah, konten_json, konten, status, signed_by, hash_sha256, pdf_drive_url, created_by, created_at, catatan_revisi }`

### 4.3 Surat Masuk & Disposisi (`SuratMasuk.gs`, `Disposisi.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getSuratMasukList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [SuratMasukRecord] }` (sudah menyertakan `disposisi`) |
| `getDisposisiList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [DisposisiRecord] }` |
| `saveSuratMasuk` | `superadmin`, `sekretaris` | `{ id?, wilayah_id?, asal_surat?, no_surat_asli?, tgl_surat?, tgl_terima?, perihal?, ringkasan?, pdf_file_url?, pdf_base64?, mime_type?, file_name?, draf_rekomendasi?, tujuan_divisi?, tingkat_urgensi?, batas_waktu?, catatan_tambahan? }` | `{ surat_masuk: SuratMasukRecord, disposisi: DisposisiRecord|null, message }` |
| `saveDisposisi` | `superadmin`, `ketua` | `{ surat_masuk_id, disposisi_id?, instruksi_ketua?, tujuan_divisi_pejabat, tingkat_urgensi?, batas_waktu?, catatan_tambahan?, draf_rekomendasi? }` | `{ disposisi: DisposisiRecord, surat_masuk: SuratMasukRecord, message }` |
| `updateDisposisiProgress` | `superadmin`, `ketua`, `ketua_divisi` | `{ surat_masuk_id, divisi_kode?, laporan_tindak_lanjut, is_tuntas? }` | `{ disposisi: DisposisiRecord, surat_masuk: SuratMasukRecord, message }` |

### 4.4 Keuangan Kas Syar'i (`Keuangan.gs`, `ShariaGuard.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `getKeuanganList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ saldo: SaldoObj, list: [KeuanganRecord] }` |
| `getKasBalances` | Semua pengurus aktif | `{ wilayah_id? }` | `{ wilayah_id, balances: SaldoObj, cash_buffer_limit, by_wilayah }` |
| `saveKasMasuk` | `superadmin`, `bendahara`, `ketua` | `{ wilayah_id?, nominal, kantong_syariah?, kategori?, keterangan?, tanggal?, metode?, bukti_url?, bukti_base64?, mime_type?, file_name? }` | `{ transaction: KeuanganRecord, balances: SaldoObj, message }` |
| `ajukanKasKeluar` | `superadmin`, `bendahara`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, nominal, kantong_syariah, kategori, keterangan, tanggal?, metode?, bukti_url?, bukti_base64?, mime_type?, file_name? }` | `{ transaction: KeuanganRecord, message }` |
| `verifyKasBendahara` | `superadmin`, `bendahara` | `{ keuangan_id, is_verified?, catatan? }` | `{ transaction: KeuanganRecord, message }` |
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
| `getPendaftarList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [PendaftarRecord] }` |
| `getKtaList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [KtaRecord] }` |
| `verifyPendaftarSekretaris` | `superadmin`, `sekretaris` | `{ pendaftar_id, is_lolos? }` | `{ pendaftar: PendaftarRecord, message }` |
| `approveAnggotaKetua` | `superadmin`, `ketua` | `{ pendaftar_id, tingkat_lisensi?, kta_drive_url? }` | `{ pendaftar: PendaftarRecord, kta: KtaRecord, nia, masa_berlaku, message }` |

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
| `getAssetsList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [AssetRecord] }` |
| `saveAssetLoan` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ wilayah_id?, aset_id, divisi_peminjam?, penanggung_jawab?, tgl_pinjam?, tgl_kembali_rencana? }` | `{ loan: AssetLoanRecord, message }` |
| `searchKnowledgeBase` | Semua pengurus aktif | `{ query?, kategori? }` | `{ list: [KnowledgeBaseRecord] }` |
| `getConsultationsList` | `superadmin`, `ketua`, `pembina`, `pengawas`, `ketua_divisi` (`litbang/dakwah`) | `{}` | `{ list: [ConsultationRecord] }` |
| `answerConsultation` | `superadmin`, `ketua`, `ketua_divisi` (`litbang/dakwah`) | `{ id/tiket_no, jawaban }` | `{ consultation: ConsultationRecord, message }` |
| `getMeetingsList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [MeetingRecord] }` |
| `saveMeetingPlenary` | `superadmin`, `ketua`, `sekretaris` | `{ wilayah_id?, judul_rapat?, tanggal?, notulen_text?, action_items?, dokumentasi_url? }` | `{ meeting: MeetingRecord, message }` |
| `getCausesList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [CauseRecord] }` |
| `getPublicContentList` | Semua pengurus aktif | `{ wilayah_id? }` | `{ list: [PublicContentRecord] }` |
| `savePublicContent` | `superadmin`, `ketua`, `sekretaris`, `ketua_divisi` | `{ id?, wilayah_id?, kategori?, judul?, konten? }` | `{ content: PublicContentRecord, message }` |

### 4.8 Drive Vault & Sistem Superadmin (`DriveVault.gs`, `Setup.gs`, `Auth.gs`)
| Action | Allowed Roles | Payload | Response `data` (`snake_case`) |
|---|---|---|---|
| `listDriveFiles` | Semua pengurus aktif | `{ wilayah_id?, category? }` | `{ wilayah_id, categories, files: [DriveFileMeta] }` |
| `uploadDriveFile` | `superadmin`, `ketua`, `sekretaris`, `bendahara`, `ketua_divisi` | `{ wilayah_id?, category, file_name, base64_data, mime_type, is_ktp?, is_private? }` | `{ file: DriveFileMeta }` |
| `getDriveFile` | Role & tenant checked (untuk `05_BERKAS_KTA` / KTP: **HANYA** `superadmin`, `ketua`, `sekretaris` pada tenant yang sah) | `{ file_id }` | `{ file_id, name, mime_type, size, category, wilayah_id, access, base64_data, data_url }` |
| `getUsersList` | `superadmin` | `{}` | `{ list: [UserRecord] }` |
| `saveUser` | `superadmin` | `{ user_id?, wilayah_id?, username, fullname, email?, phone?, password?, reset_password?, role, divisi?, is_active? }` | `{ user: UserRecord, temp_password?: string, message }` |
| `resetUserPassword` | `superadmin` | `{ target_user_id, new_temporary_password? }` | `{ user: UserRecord, temp_password, message }` |
| `registerNewWilayah` (`addNewTenantWilayah`) | `superadmin` | `{ kode, nama?, slug?, alamat?, city? }` | `{ wilayah: WilayahRecord, message }` |
| `getAuditLogs` | `superadmin`, `pengawas`, `pembina` | `{ wilayah_id? }` | `{ list: [AuditLogRecord] }` |
| `getSettings` | Semua pengurus aktif | `{}` | `{ settings: { ... } }` |
| `getSettingsAudit` | `superadmin`, `pengawas`, `pembina`, `ketua` | `{}` | `{ list: [SettingsAuditRecord] }` |
| `saveSettings` | `superadmin` | `{ settings: { ... }, wilayah_id? }` | `{ settings: { ... }, changed_count, message }` |
| `getActiveSessions` | `superadmin`, `ketua`, `sekretaris` | `{}` | `{ sessions: [SessionRecord] }` |
| `revokeSession` | `superadmin` | `{ token }` | `{ revoked: true, token, message }` |
| `getDeadlockQueue` | `superadmin` | `{}` | `{ queue: [{ type, id, wilayah_id, title, status, created_at }] }` |
| `executeDeadlockBreaker` | `superadmin` | `{ doc_type, doc_id, reason, doc_ref?, tingkat_lisensi? }` | `{ resolved_item: { id, type, ... }, message }` |
