# Kamus skema statis (deklarasi kode)

**Sumber** • `apps-script/Database.gs` → `TABLES_SCHEMA`. Ini mencatat urutan header yang dideklarasikan kode, bukan definisi database bertipe atau keadaan workbook aktif.

## Batas interpretasi

- Apps Script Sheets tidak mendeklarasikan tipe, `NOT NULL`, default database, unique constraint, index, atau foreign key dalam `TABLES_SCHEMA`. Semua itu ditulis **belum diketahui** sampai workbook uji dan perilaku handler diperiksa.
- Kolom pertama merupakan kandidat kunci yang dipakai sejumlah handler, tetapi belum tentu unik atau konsisten pada seluruh sheet. Jangan membangun migrasi PostgreSQL dengan menganggapnya sebagai constraint.
- Tenant dicatat eksplisit bila header memiliki `wilayah_id` atau `tenant_id`. Tabel tanpa kolom itu tidak otomatis bersifat publik.

**Jumlah deklarasi** • 42 sheet. V59 menguji mandat sintetis. Dua tabel keputusan menyimpan riwayat versi untuk setiap wilayah dan tujuan dana. Kunci gabungan di bawah adalah kunci logis aplikasi.

| Tabel | Tenant pada header | Kandidat ID/key (kolom pertama) | Kolom sesuai urutan kode |
|---|---|---|---|
| `Sheet_Wilayah` | tidak ada | `id` (belum diverifikasi unique) | `id`, `nama`, `kode`, `slug`, `alamat`, `is_active` |
| `Sheet_Wilayah_Aliases` | tidak ada | `slug` (belum diverifikasi unique) | `slug`, `wilayah_id`, `created_at`, `created_by`, `reason` |
| `Sheet_WilayahDecisions` | wilayah_id | wilayah_id + version | `wilayah_id`, `version`, `event_json` |
| `Sheet_Users` | wilayah_id | `user_id` (belum diverifikasi unique) | `user_id`, `wilayah_id`, `username`, `fullname`, `email`, `phone`, `password_hash`, `role`, `permissions`, `is_active`, `created_at`, `divisi`, `must_change_password` |
| `Sheet_Sessions` | wilayah_id | `token` (belum diverifikasi unique) | `token`, `user_id`, `username`, `role`, `wilayah_id`, `expires_at`, `divisi`, `fullname`, `device`, `ip_address`, `login_at`, `mandate_id`, `mandate_version` |
| `Sheet_Mandates` | wilayah_id | `mandate_id` (belum diverifikasi unique) | `mandate_id`, `user_id`, `role`, `wilayah_id`, `divisi`, `status`, `valid_from`, `valid_until`, `decision_id`, `proposed_by`, `approved_by`, `approved_at`, `revoked_by`, `revoked_at`, `version`, `created_at`, `updated_at` |
| `Sheet_MandateDecisions` | tidak ada | `decision_id` (belum diverifikasi unique) | `decision_id`, `reference_no`, `meeting_date`, `summary`, `evidence_file_id`, `evidence_sha256`, `proposed_by`, `status`, `created_at`, `updated_at` |
| `Sheet_MandateApprovals` | tidak ada | `approval_id` (belum diverifikasi unique) | `approval_id`, `decision_id`, `mandate_id`, `approver_user_id`, `action`, `reason`, `created_at` |
| `Sheet_Settings` | wilayah_id | `key` (belum diverifikasi unique) | `key`, `value`, `wilayah_id`, `updated_by`, `updated_at` |
| `Sheet_Settings_Audit` | tidak ada | `id` (belum diverifikasi unique) | `id`, `key`, `old_value`, `new_value`, `changed_by`, `timestamp` |
| `Sheet_Sequences` | tenant_id | `tenant_id` (belum diverifikasi unique) | `tenant_id`, `counter_type`, `current_val`, `last_updated` |
| `Sheet_AuditLogs` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `timestamp`, `user_id`, `wilayah_id`, `action`, `entity`, `record_id`, `details_json`, `ip_address` |
| `Sheet_Surat` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `nomor_surat`, `tipe`, `perihal`, `tujuan`, `tanggal`, `tanggal_hijriah`, `konten_json`, `status`, `signed_by`, `hash_sha256`, `pdf_drive_url`, `created_by`, `created_at`, `catatan_revisi` |
| `Sheet_Surat_Masuk` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `no_agenda`, `asal_surat`, `no_surat_asli`, `tgl_surat`, `tgl_terima`, `perihal`, `ringkasan`, `pdf_file_url`, `status_disposisi`, `created_at` |
| `Sheet_Disposisi` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `surat_masuk_id`, `draf_rekomendasi_sekretaris`, `instruksi_ketua`, `tujuan_divisi_pejabat`, `tingkat_urgensi`, `batas_waktu`, `catatan_tambahan`, `paraf_ketua`, `status`, `laporan_tindak_lanjut`, `updated_at`, `laporan_per_divisi` |
| `Sheet_Templates` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `kode_template`, `judul`, `struktur_json`, `is_default` |
| `Sheet_Keuangan` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `no_voucher`, `tipe`, `kantong_syariah`, `kategori`, `nominal`, `tanggal`, `keterangan`, `bukti_url`, `status_approval`, `verified_bendahara_by`, `approved_ketua_by`, `no_kwitansi`, `created_at`, `created_by` |
| `Sheet_Accounts` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `nama_akun`, `no_rekening`, `atas_nama`, `tipe_akun`, `is_active` |
| `Sheet_PaymentDecisions` | wilayah_id | wilayah_id + destination_id + version | `wilayah_id`, `destination_id`, `version`, `event_json` |
| `Sheet_Kas_Simulator` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `nama_simulasi`, `scenario_json`, `created_by`, `created_at` |
| `Sheet_Causes` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `judul_program`, `divisi_kode`, `target_nominal`, `terkumpul_nominal`, `deskripsi`, `banner_url`, `status`, `expires_at` |
| `Sheet_Divisi` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `divisi_kode`, `nama_program`, `latar_belakang`, `target_sasaran`, `rab_nominal`, `tgl_pelaksanaan`, `status`, `catatan_ketua`, `lpj_drive_url`, `realisasi_dana`, `created_by`, `updated_at`, `kantong_syariah` |
| `Sheet_Pendaftar` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `nik`, `nama`, `tempat_lahir`, `tgl_lahir`, `gender`, `alamat`, `no_wa`, `email`, `divisi_minat`, `ktp_watermark_url`, `pasfoto_url`, `status`, `verified_sekretaris_at`, `approved_ketua_at`, `nia_assigned`, `pdp_consent_accepted`, `pdp_consent_at`, `pdp_consent_version` |
| `Sheet_KTA_Nasional` | wilayah_id | `nia` (belum diverifikasi unique) | `nia`, `wilayah_id`, `pendaftar_id`, `nama_lengkap`, `tingkat_lisensi`, `tgl_terbit`, `tgl_kedaluwarsa`, `kode_etik_versi`, `kta_drive_url`, `qr_verify_url`, `is_active` |
| `Sheet_Attendance` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `event_nama`, `tanggal`, `nia`, `nama_anggota`, `scan_timestamp`, `verified_by` |
| `Sheet_EditorialHistory` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `kategori`, `judul`, `konten`, `author`, `updated_at`, `status`, `slug` |
| `Sheet_EditorialRevisions` | wilayah_id | `revision_id` (UUID pendek), content_id | `revision_id`, `content_id`, `wilayah_id`, `revision_no`, `kategori`, `judul`, `konten`, `author`, `updated_at`, `status`, `slug`, `changed_by`, `change_reason`, `publish_at`, `expire_at`, `timezone` |
| `Sheet_EditorialSchedule` | wilayah_id | `content_id` (satu per konten, belum ada unique constraint) | `content_id`, `wilayah_id`, `publish_at`, `expire_at`, `timezone`, `updated_by`, `updated_at`, `review_at`, `review_owner`, `review_cycle` |
| `Sheet_EditorialDistribution` | source_wilayah_id, target_wilayah_id | `distribution_id` (belum diverifikasi unique) | `distribution_id`, `content_id`, `source_wilayah_id`, `target_wilayah_id`, `status`, `approved_by`, `approved_at`, `withdrawn_by`, `withdrawn_at`, `reason`, `updated_at` |
| `Sheet_Visitors` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `timestamp`, `ip_hash`, `user_agent`, `page_viewed` |
| `Sheet_Vault_Files` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `file_id`, `wilayah_id`, `folder`, `name`, `mime_type`, `size_bytes`, `access`, `url`, `uploaded_by`, `uploaded_at` |
| `Sheet_PublicHealthTasks` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `issue_key`, `issue_type`, `target_ref`, `title`, `status`, `owner`, `created_at`, `updated_at`, `checked_at`, `resolution_note`, `updated_by` |
| `Sheet_Agenda_Rsvps` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `agenda_id`, `wilayah_id`, `nama`, `whatsapp`, `email`, `jumlah_peserta`, `confirmation_code`, `created_at`, `status` |
| `Sheet_Agenda_Registration` | wilayah_id | `agenda_id` (belum diverifikasi unique) | `agenda_id`, `wilayah_id`, `capacity`, `waitlist_capacity`, `registration_closes_at`, `updated_by`, `updated_at`, `promotion_window_hours`, `event_start_at`, `event_state`, `event_change_note`, `notice_cycle`, `notice_completed_at`, `notice_completed_by` |
| `Sheet_Advokasi` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `tiket_no`, `nama_dai`, `kontak`, `lokasi`, `kronologi`, `urgensi`, `bukti_url`, `status`, `catatan_lbh`, `updated_at` |
| `Sheet_Muallaf` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `reg_no`, `nama_asli`, `nama_hijrah`, `tgl_syahadat`, `pembimbing`, `sertifikat_url`, `status_zakat`, `created_at`, `status`, `hash_sha256` |
| `Sheet_Assets` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `kode_aset`, `nama_barang`, `kategori`, `kondisi`, `lokasi_simpan`, `qr_url`, `created_at` |
| `Sheet_Asset_Loans` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `aset_id`, `divisi_peminjam`, `penanggung_jawab`, `tgl_pinjam`, `tgl_kembali_rencana`, `tgl_kembali_aktual`, `status` |
| `Sheet_Consultations` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `token_hash`, `tiket_no`, `topik`, `pertanyaan`, `jawaban`, `status`, `created_at`, `answered_at`, `wilayah_id` |
| `Sheet_Knowledge_Base` | tidak ada | `id` (belum diverifikasi unique) | `id`, `kategori`, `topik`, `dalil_text`, `sumber_referensi`, `kata_kunci`, `curated_by`, `updated_at` |
| `Sheet_Meetings` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `judul_rapat`, `tanggal`, `notulen_text`, `action_items_json`, `dokumentasi_url`, `paraf_pimpinan`, `created_by` |
| `Sheet_Tabayyun` | wilayah_id | `id` (belum diverifikasi unique) | `id`, `wilayah_id`, `judul`, `kategori_isu`, `klarifikasi`, `sumber_rujukan`, `status`, `author`, `created_at`, `updated_at` |

## Tipe dan validasi yang belum terdefinisi

| Bentuk kolom yang tampak | Contoh | Yang perlu diputuskan sebelum migrasi |
|---|---|---|
| Nominal/kuantitas | `nominal`, `target_nominal`, `size_bytes`, `jumlah_peserta` | integer/decimal, presisi uang, nilai minimum/maksimum, pembulatan dan mata uang. |
| Tanggal/waktu | `tanggal`, `created_at`, `tgl_kedaluwarsa`, `timestamp` | format canonical, zona waktu, validasi parsing dan tanggal kosong. Banyak jalur memakai teks tanggal Indonesia. |
| Boolean/status | `is_active`, `status`, `access` | enum/boolean, himpunan status sah, transisi dan perilaku nilai kosong. |
| JSON teks | `permissions`, `details_json`, `struktur_json`, `scenario_json`, `action_items_json`, `laporan_per_divisi`, `konten_json` | skema versi, ukuran maksimum, validasi, migrasi versi dan perlakuan JSON invalid. |
| Identitas dan tautan | `id`, `nia`, `slug`, `file_id`, `url` | normalisasi, panjang, uniqueness per tenant atau global, validasi URL dan referensi. |

## Relasi yang terlihat dari penggunaan kode

Relasi berikut adalah pola lookup pada handler, bukan foreign key yang dideklarasikan. Orphan dan duplikasi belum dapat dinilai tanpa data uji.

- `Sheet_KTA_Nasional.pendaftar_id` → `Sheet_Pendaftar.id`; `Sheet_Attendance.nia` → `Sheet_KTA_Nasional.nia`.
- `Sheet_Disposisi.surat_masuk_id` → `Sheet_Surat_Masuk.id`; beberapa alur eskalasi juga menghubungkan surat dan disposisi berdasarkan ID.
- `Sheet_Asset_Loans.aset_id` → `Sheet_Assets.id` atau `kode_aset` (kode mendukung dua bentuk; normalisasi perlu dipilih).
- `Sheet_Agenda_Rsvps.agenda_id` → `Sheet_EditorialHistory.id` untuk kategori agenda.
- `Sheet_Keuangan` dan `Sheet_Divisi` dihubungkan oleh referensi program/permintaan alokasi yang perlu dilacak lebih lanjut di semua jalur approval dan LPJ.
- `Sheet_Users.wilayah_id` dan sebagian besar rekaman operasional → `Sheet_Wilayah.id`; validitas saat wilayah dinonaktifkan atau dihapus harus menjadi constraint dan kebijakan lifecycle.

## Klasifikasi data awal untuk tinjauan

Klasifikasi ini berdasarkan nama header dan alur fungsi, jadi harus disahkan pemilik data.

- **Data pribadi tinggi:** `Sheet_Pendaftar` (NIK, tanggal lahir, alamat, kontak, dokumen), `Sheet_Muallaf` (identitas dan status bantuan), `Sheet_Consultations` (isi pertanyaan privat), `Sheet_Advokasi` (kontak, lokasi, kronologi dan bukti).
- **Keuangan/akses:** `Sheet_Accounts` (rekening), `Sheet_Keuangan` (transaksi dan bukti), `Sheet_Sessions` (token sesi, IP dan perangkat), `Sheet_Users` (email, telepon dan hash kata sandi), `Sheet_AuditLogs` (IP dan rincian tindakan).
- **Konten publik/organisasi:** `Sheet_EditorialHistory`, `Sheet_Tabayyun`, `Sheet_Causes`, `Sheet_Agenda_Rsvps`; RSVP tetap berisi PII dan harus memiliki pembatasan akses/retensi.
- **Versi redaksi:** `Sheet_EditorialRevisions` menyimpan snapshot sebelum perubahan. Wilayah versi harus sama dengan wilayah konten. Pemulihan mencatat versi saat ini terlebih dahulu dan selalu membuat hasil sebagai draf.
- **Jadwal editorial:** `Sheet_EditorialSchedule` menyimpan satu jadwal per konten dalam instant ISO; UI editor memakai `Asia/Jakarta`. Duplikasi jadwal membuat konten ditahan dari publik sampai data diperiksa.
- **Pengingat tinjau:** metadata siklus berada di `Sheet_EditorialSchedule`. Tugas jatuh tempo muncul di portal pemilik; bila pemilik tidak aktif, pengurus publikasi tenant dapat mengambil alih. Penyelesaian menetapkan jadwal berikutnya atau menghentikan pengingat. Tugas muncul saat portal memuat daftar; job, WhatsApp, dan email terjadwal belum tersedia.
- **Distribusi editorial:** `Sheet_EditorialDistribution` menghubungkan konten DPP dengan tenant DPW. Handler menolak target tak aktif/ganda dan hanya menayangkan satu record `ACTIVE` yang cocok; distribusi sumber yang menjadi draf/tidak terbit atau dihapus ditarik. Constraint unik dan migrasi workbook belum diverifikasi.
- **Kapasitas dan perubahan acara:** `Sheet_Agenda_Registration` menyimpan satu konfigurasi per agenda termasuk `promotion_window_hours` (1–168, default 24), `event_start_at`, `event_state`, catatan perubahan, dan siklus serah-terima pemberitahuan. `Sheet_Agenda_Rsvps.status` membedakan `CONFIRMED`, `WAITLISTED`, `PROMOTED_PENDING`, dan `CANCELLED`, dengan `confirmation_deadline` untuk tawaran kursi. Penguncian mencegah kapasitas terlampaui dan nomor WhatsApp ganda; pembatalan/masa tenggat mendorong promosi FIFO yang muat hanya saat agenda terjadwal. Perubahan jadwal/status mempertahankan ID dan RSVP, menutup RSVP baru ketika ditunda/dibatalkan, serta membuat satu tugas pemberitahuan per siklus. Pemberitahuan tetap manual; integrasi WhatsApp/email otomatis belum tersedia.

## Gerbang lanjutan

- [ ] Cocokkan nama dan urutan setiap header dengan salinan workbook yang diizinkan.
- [ ] Tetapkan tipe, nullable, default, panjang, unique, index dan relasi melalui bukti workbook dan kontrak handler.
- [ ] Tetapkan pemilik data, dasar akses, retensi, penghapusan dan masking per kolom sensitif.
- [ ] Uji orphan/duplikat, data kosong/tidak valid, batas nominal, format tanggal dan migrasi JSON pada salinan sintetis.
- [ ] Jangan membaca atau menyalin workbook produksi tanpa otorisasi dan persetujuan yang berlaku.
