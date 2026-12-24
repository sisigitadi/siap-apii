# Matriks endpoint, handler, dan tabel (static)

**Cakupan** • Grup action termasuk empat operasi register dan keputusan wilayah serta dana pada switch sesi pengurus di `doPost`, ditambah public handler families yang ditangani sebelum validasi sesi. Tabel di bawah dihasilkan dari literal pemanggilan database dan helper otorisasi yang tampak langsung pada fungsi/route; pemanggilan helper turunan, pemeriksaan peran manual, filter setelah query, dan pengaruh data runtime perlu ditinjau terpisah.

| Action API | Handler | Sumber | Tabel yang tampak dipakai | Guard yang tampak |
|---|---|---|---|---|
| getBootstrap | handleGetBootstrap_ | Auth.gs | Sheet_Settings (baca), Sheet_Users (baca), Sheet_Wilayah (baca) | sesi valid di router; pengguna dari session.userId; tenant setting dibatasi ke wilayah sesi kecuali superadmin; wilayah aktif |
| logout | handleLogout_ | Auth.gs | Sheet_Sessions (baca/hapus), Sheet_AuditLogs (tulis via logAudit) | sesi/token router; hash token utama dan fallback token lama; hapus sesi lalu audit |
| recordAuditNavigation | handleRecordAuditNavigation_ | Auth.gs | Sheet_AuditLogs (tulis via logAudit) | sesi valid; workspace dicatat sebagai detail, bukan otorisasi workspace |
| changePassword | handleChangePassword_ | Auth.gs | Sheet_Users (baca/tulis), Sheet_Sessions (baca/hapus via revokeAllUserSessions_), Sheet_AuditLogs (tulis via logAudit) | userId dari sesi route; verifikasi sandi lama, kekuatan sandi baru, cabut sesi lain |
| getDashboardStats | handleGetDashboardStats_ | Setup.gs | Sheet_Pendaftar (baca), Sheet_Surat (baca), Sheet_Surat_Masuk (baca), Sheet_Vault_Files (baca via computeDriveVaultState_) | assertAuthorizedWilayah_; jumlah/quota Vault dihitung memakai sesi sehingga kategori privat yang tak dapat dilihat tidak menambah angka; demo juga menolak tenant non-otoritatif dan menghitung data per tenant |
| getNationalOverview | handleGetNationalOverview_ | Setup.gs | Sheet_Advokasi (baca), Sheet_Agenda_Rsvps (baca), Sheet_Disposisi (baca), Sheet_EditorialHistory (baca), Sheet_KTA_Nasional (baca), Sheet_Keuangan (baca), Sheet_Pendaftar (baca), Sheet_Surat (baca), Sheet_Surat_Masuk (baca), Sheet_Wilayah (baca) | sesi valid; peran superadmin/ketua/sekretaris/bendahara/pembina/pengawas; wilayah sesi harus DPP_PUSAT |
| escalateToDpp | handleEscalateToDpp_ | Setup.gs | Sheet_Advokasi (baca), Sheet_Disposisi (tulis), Sheet_Divisi (baca), Sheet_Surat (baca), Sheet_Surat_Masuk (baca/tulis) | assertAllowedRoles_, assertRecordTenantAccess_ |
| getSuratList | handleGetSuratList_ | Surat.gs | Sheet_Surat (baca) | assertRouterRoles_ (superadmin/ketua/sekretaris/pengawas), assertAuthorizedWilayah_ |
| saveSurat | handleSaveSurat_ | Surat.gs | Sheet_Surat (baca/tulis) | superadmin/sekretaris; assertAuthorizedWriteWilayah_; saat edit cek tenant rekaman; surat APPROVED terkunci |
| approveSurat | handleApproveSurat_ | Surat.gs | Sheet_Surat (baca/tulis), Sheet_Sequences (baca/tulis) | superadmin/ketua; cek tenant, versi harapan dan transisi status sebelum nomor/approval |
| rejectSurat | handleApproveSurat_ | Surat.gs | Sheet_Surat (baca/tulis) | superadmin/ketua; handler yang sama dengan approveSurat, cek tenant dan versi harapan |
| generateSKKepengurusan | handleGenerateSKKepengurusan_ | Surat.gs | Sheet_Wilayah (baca) | superadmin/sekretaris; assertAuthorizedWilayah_ |
| getSuratMasukList | handleGetSuratMasukList_ | SuratMasuk.gs | Sheet_Disposisi (baca), Sheet_Surat_Masuk (baca) | assertRouterRoles_ (superadmin/ketua/sekretaris/ketua_divisi), assertAuthorizedWilayah_; Ketua Divisi hanya melihat surat yang ditujukan ke divisinya dan laporan divisi lain dihapus dari respons |
| getDisposisiList | handleGetDisposisiList_ | Disposisi.gs | Sheet_Disposisi (baca), Sheet_Surat_Masuk (baca) | assertRouterRoles_ (superadmin/ketua/sekretaris/ketua_divisi), assertAuthorizedWilayah_; Ketua Divisi hanya melihat disposisi target sendiri dan laporan tindak lanjut divisi lain disaring |
| saveSuratMasuk | handleSaveSuratMasuk_ | SuratMasuk.gs | Sheet_Disposisi (baca/tulis), Sheet_Surat_Masuk (baca/tulis), Sheet_Wilayah (baca), Sheet_Sequences (baca/tulis), Sheet_Vault_Files (tulis opsional), Google Drive | superadmin/sekretaris untuk wilayah sendiri; ketua DPP juga dapat membuat instruksi ke tenant aktif; file tervalidasi; assertAuthorizedWriteWilayah_; ID baru dibuat server-side |
| saveDisposisi | handleSaveDisposisi_ | Disposisi.gs | Sheet_Disposisi (baca/tulis), Sheet_Surat_Masuk (baca/tulis) | superadmin/ketua; cek tenant rekaman sebelum tulis; ID disposisi baru dibuat server-side |
| updateDisposisiProgress | handleUpdateDisposisiProgress_ | Disposisi.gs | Sheet_Disposisi (baca/tulis), Sheet_Surat_Masuk (baca/tulis) | superadmin/ketua/ketua_divisi; ID tenant asing/tidak ada sama-sama NOT_FOUND; cek tenant dan kecocokan divisi target untuk ketua divisi |
| getKeuanganList | handleGetKeuanganList_ | Keuangan.gs | Sheet_Keuangan (baca) | assertRouterRoles_ (superadmin/ketua/bendahara/pembina/pengawas), assertAuthorizedWilayah_; daftar transaksi dibatasi tenant atau lingkup nasional bagi eksekutif DPP |
| getKasBalances | handleGetKasBalances_ | Keuangan.gs | Sheet_Keuangan (baca) | assertRouterRoles_ (superadmin/ketua/bendahara/pembina/pengawas), assertAuthorizedWilayah_; sekretaris dan peran divisi tidak dapat membaca saldo lewat API langsung |
| saveKasMasuk | handleSaveKasMasuk_ | Keuangan.gs | Sheet_Keuangan (baca/tulis via recordInternalKasMasuk_), Sheet_Sequences (baca/tulis via getNextSequence pada helper), Sheet_AuditLogs (tulis via logAudit); opsional Sheet_Vault_Files (tulis) dan Google Drive saat bukti diunggah | assertAllowedRoles_ (superadmin/bendahara/ketua), assertAuthorizedWriteWilayah_, nominal positif, cash-buffer validation, upload bukti melewati validasi tipe/ukuran |
| ajukanKasKeluar | handleAjukanKasKeluar_ | Keuangan.gs | Sheet_Keuangan (baca/tulis) | assertAllowedRoles_, assertAuthorizedWriteWilayah_ |
| verifyKasBendahara | handleVerifyKasBendahara_ | Keuangan.gs | Sheet_Causes (baca/tulis), Sheet_Keuangan (baca/tulis) | Donasi publik hanya oleh Bendahara unit penerima. Periksa ulang program dan rekening yang dipilih sebelum pembukuan. |
| approveKasKetua | handleApproveKasKetua_ | Keuangan.gs | Sheet_Keuangan (baca/tulis) | superadmin/ketua; cek tenant, persetujuan Bendahara dan larangan self-approval |
| generateMonthlyClosing | handleGenerateMonthlyClosing_ | Keuangan.gs | Sheet_Keuangan (baca via handleGetKeuanganList_), Sheet_AuditLogs (tulis via logAudit) | assertAllowedRoles_ (superadmin/bendahara/ketua), assertAuthorizedWilayah_; ringkasan hasil turunan transaksi, bukan jurnal penutupan baru |
| getDivisiPrograms | handleGetDivisiPrograms_ | Divisi.gs | Sheet_Divisi (baca) | assertRouterRoles_ (superadmin/ketua/bendahara/pembina/pengawas/ketua_divisi), assertAuthorizedWilayah_; Ketua Divisi hanya melihat program divisinya |
| saveDivisiProgram | handleSaveDivisiProgram_ | Divisi.gs | Sheet_Divisi (baca/tulis) | superadmin/ketua_divisi/sekretaris/ketua; ketua divisi hanya divisi sendiri; assertAuthorizedWriteWilayah_ |
| approveDivisiProgram | handleApproveDivisiProgram_ | Divisi.gs | Sheet_Divisi (baca/tulis) | superadmin/ketua; cek tenant rekaman |
| requestProkerDisbursement | handleRequestProkerDisbursement_ | Divisi.gs | Sheet_Divisi (baca/tulis), Sheet_Keuangan (baca/tulis) | superadmin/ketua_divisi/ketua; cek tenant dan ketua divisi hanya divisi sendiri; cek pagu RAB, buffer kas dan kantong syariah |
| submitDivisiLPJ | handleSubmitDivisiLPJ_ | Divisi.gs | Sheet_Divisi (baca/tulis), Sheet_Keuangan (baca), Sheet_Vault_Files (tulis opsional), Google Drive (unggah LPJ opsional) | superadmin/ketua_divisi; cek tenant dan divisi rekaman; status proker dan nominal realisasi divalidasi |
| getPendaftarList | handleGetPendaftarList_ | Keanggotaan.gs | Sheet_Pendaftar (baca), Sheet_Users (baca via isPendaftarOwnedBySession_) | assertRouterRoles_ (superadmin/ketua/sekretaris/pembina/anggota_divisi); anggota hanya pendaftar milik sendiri di tenantnya; peran pengurus mengikuti assertAuthorizedWilayah_ |
| getKtaList | handleGetKtaList_ | Keanggotaan.gs | Sheet_KTA_Nasional (baca), Sheet_Pendaftar (baca untuk ownership anggota), Sheet_Users (baca via isPendaftarOwnedBySession_) | assertRouterRoles_ (superadmin/ketua/sekretaris/pembina/anggota_divisi); anggota hanya KTA terkait pendaftar miliknya; wilayah tetap dibatasi |
| verifyPendaftarSekretaris | handleVerifyPendaftarSekretaris_ | Keanggotaan.gs | Sheet_KTA_Nasional (tulis), Sheet_Pendaftar (baca/tulis), Sheet_Wilayah (baca) | superadmin/sekretaris; wilayah pendaftar harus sama dengan wilayah sesi |
| approveAnggotaKetua | handleApproveAnggotaKetua_ | Keanggotaan.gs | Sheet_KTA_Nasional (baca/tulis), Sheet_Pendaftar (baca/tulis), Sheet_Sequences (baca/tulis via issueCanonicalNiaAndKta_) | superadmin/ketua; cek tenant pendaftar sebelum menetapkan NIA/status |
| getAdvokasiList | handleGetAdvokasiList_ | InovasiDakwah.gs | Sheet_Advokasi (baca) | assertRouterRoles_ (superadmin/ketua/ketua_divisi); Ketua Divisi hanya Hukum; assertAuthorizedWilayah_ |
| updateAdvokasiStatus | handleUpdateAdvokasiStatus_ | InovasiDakwah.gs | Sheet_Advokasi (baca/tulis) | superadmin/ketua/ketua_divisi; Ketua Divisi hanya Hukum; cek tenant rekaman |
| getTabayyunList | handleGetTabayyunList_ | InovasiDakwah.gs | Sheet_Tabayyun (baca) | assertRouterRoles_ (superadmin/ketua/sekretaris/ketua_divisi), Ketua Divisi hanya Humas/Litbang/Sosmed/Hukum; assertAuthorizedWilayah_ |
| saveTabayyun | handleSaveTabayyun_ | InovasiDakwah.gs | Sheet_Tabayyun (baca/tulis) | superadmin/ketua/sekretaris/ketua_divisi; Ketua Divisi hanya Humas/Litbang/Sosmed/Hukum; cek tenant saat edit |
| getMuallafList | handleGetMuallafList_ | InovasiDakwah.gs | Sheet_Muallaf (baca) | assertRouterRoles_ (superadmin/ketua/ketua_divisi/anggota_divisi); peran divisi hanya Dakwah; assertAuthorizedWilayah_ |
| saveMuallaf | handleSaveMuallaf_ | InovasiDakwah.gs | Sheet_Keuangan (baca/tulis opsional untuk draft zakat), Sheet_Muallaf (baca/tulis), Sheet_Sequences (baca/tulis), Sheet_AuditLogs (tulis) | superadmin/ketua/ketua_divisi; Ketua Divisi hanya Dakwah; assertAuthorizedWriteWilayah_ |
| updateMuallafProgress | handleUpdateMuallafProgress_ | InovasiDakwah.gs | Sheet_Muallaf (baca/tulis), Sheet_AuditLogs (tulis) | superadmin/ketua/ketua_divisi; Ketua Divisi hanya Dakwah; cek tenant rekaman |
| getAttendanceList | handleGetAttendanceList_ | InovasiDakwah.gs | Sheet_Attendance (baca) | assertRouterRoles_ (superadmin/ketua/sekretaris/ketua_divisi), Ketua Divisi hanya Dakwah/Umum; assertAuthorizedWilayah_ |
| recordEventAttendance | handleRecordEventAttendance_ | InovasiDakwah.gs | Sheet_Attendance (baca/tulis), Sheet_KTA_Nasional (baca) | superadmin/ketua/sekretaris/ketua_divisi; assertAuthorizedWriteWilayah_; duplikasi presensi dibatasi tenant/NIA/tanggal/acara |
| getAssetsList | handleGetAssetsList_ | InovasiDakwah.gs | Sheet_Asset_Loans (baca), Sheet_Assets (baca) | assertRouterRoles_ (superadmin/ketua/sekretaris/ketua_divisi), assertAuthorizedWilayah_; dibutuhkan untuk alur pinjam aset Ketua Divisi |
| saveAssetLoan | handleSaveAssetLoan_ | InovasiDakwah.gs | Sheet_Asset_Loans (baca/tulis), Sheet_Assets (baca) | superadmin/ketua/sekretaris/ketua_divisi; assertAuthorizedWriteWilayah_; pemeriksaan pinjaman aktif membaca tabel lintas wilayah untuk bentrok |
| returnAssetLoan | handleReturnAssetLoan_ | InovasiDakwah.gs | Sheet_Asset_Loans (baca/tulis), Sheet_Assets (baca) | superadmin/ketua/sekretaris/ketua_divisi; cek tenant rekaman |
| searchKnowledgeBase | handleSearchKnowledgeBase_ | InovasiDakwah.gs | Sheet_Knowledge_Base (baca) | sesi valid di router; data kurasi global; pencarian kategori/teks, tidak tenant-scoped |
| getConsultationsList | handleGetConsultationsList_ | InovasiDakwah.gs | Sheet_Consultations (baca) | assertAuthorizedWilayah_ |
| answerConsultation | handleAnswerConsultation_ | InovasiDakwah.gs | Sheet_Consultations (baca/tulis) | superadmin/ketua/ketua_divisi; cek tenant tiket; perubahan jawaban dibatasi ke rekaman yang ditemukan |
| getMeetingsList | handleGetMeetingsList_ | InovasiDakwah.gs | Sheet_Meetings (baca) | assertRouterRoles_ untuk semua role yang mendapat workspace Maktabah, assertAuthorizedWilayah_ |
| saveMeetingPlenary | handleSaveMeetingPlenary_ | InovasiDakwah.gs | Sheet_Meetings (baca/tulis) | superadmin/ketua/sekretaris; assertAuthorizedWriteWilayah_ |
| parafMeetingPlenary | handleParafMeetingPlenary_ | InovasiDakwah.gs | Sheet_Meetings (baca/tulis) | superadmin/ketua; cek tenant rekaman |
| getCausesList | handleGetCausesList_ | Setup.gs | Sheet_Causes (baca) | assertRouterRoles_ (superadmin/ketua/bendahara/pembina/pengawas), assertAuthorizedWilayah_; terpisah dari `getPublicCauses` yang hanya mengirim kampanye AKTIF |
| getPublicContentList | handleGetPublicContentList_ | Setup.gs | Sheet_EditorialHistory (baca) | assertPublicEditorialRole_, assertPublicEditorialTenant_ |
| getPublicAgendaRsvps | handleGetPublicAgendaRsvps_ | Setup.gs | Sheet_Agenda_Rsvps (baca), Sheet_EditorialHistory (baca) | assertAuthorizedWilayah_, assertRouterRoles_ |
| savePublicContent | handleSavePublicContent_ | Setup.gs | Sheet_EditorialHistory (baca/tulis) | assertPublicEditorialRole_, assertPublicEditorialTenant_, getPublicEditorialForSession_ untuk ID lama lintas tenant disamarkan sebagai NOT_FOUND |
| updatePublicContent | handleUpdatePublicContent_ | Setup.gs | Sheet_EditorialHistory (baca/tulis) | assertPublicEditorialRole_, getPublicEditorialForSession_; ID asing dan ID tidak ada sama-sama NOT_FOUND |
| getPublicContentRevisions | handleGetPublicContentRevisions_ | Setup.gs | Sheet_EditorialHistory, Sheet_EditorialRevisions (baca) | assertPublicEditorialRole_, getPublicEditorialForSession_; tenant diperiksa sebelum kategori dan riwayat |
| restorePublicContentRevision | handleRestorePublicContentRevision_ | Setup.gs | Sheet_EditorialHistory, Sheet_EditorialRevisions (baca/tulis) | assertPublicEditorialRole_, getPublicEditorialForSession_; revisi/tenant mismatch disamarkan sebagai NOT_FOUND |
| acknowledgeEditorialReview | handleAcknowledgeEditorialReview_ | Setup.gs | Sheet_EditorialHistory, Sheet_EditorialSchedule (baca/tulis) | assertPublicEditorialRole_, getPublicEditorialForSession_; ID tugas tinjau asing sama dengan ID tidak ada |
| deletePublicContent | handleDeletePublicContent_ | Setup.gs | Sheet_EditorialHistory (baca/hapus) | Superadmin, assertRouterRoles_ |
| listDriveFiles | handleListDriveFiles_ | DriveVault.gs | Sheet_Vault_Files (baca via computeDriveVaultState_), Google Drive metadata/folder scan | assertAuthorizedWilayah_; metadata tenant dan per kategori disaring lewat isVaultFileMetadataAccessible_ (isNationalExecutive_, tenant sesi, isVaultCategoryRoleAllowed_); KTA/KTp dibatasi ke superadmin, BPH tenant terkait atau anggota pemilik |
| getDriveVaultSummary | handleGetDriveVaultSummary_ | DriveVault.gs | Sheet_Vault_Files (baca via computeDriveVaultState_), Google Drive metadata/folder scan | guard sama dengan listDriveFiles; file, hitungan folder, dan kuota hanya mencakup metadata yang dapat dilihat sesi |
| uploadDriveFile | handleUploadDriveFile_ | DriveVault.gs | Sheet_KTA_Nasional (baca), Sheet_Pendaftar (baca), Sheet_Vault_Files (tulis), Google Drive (buat file/folder) | assertAllowedRoles_, assertAuthorizedWilayah_, assertRouterRoles_; kategori/mime/ukuran dan akses publik/private divalidasi; berkas KTA harus terkait data anggota/pendaftar yang sah |
| getDriveFile | handleGetDriveFile_ | DriveVault.gs | Sheet_Vault_Files (baca), Sheet_KTA_Nasional/Sheet_Pendaftar (baca melalui isVaultKtaFileOwnedBySession_), Google Drive (baca metadata/blob) | file harus ada di struktur Vault dan punya metadata; tenant dan kategori dicek; KTA/KTp hanya superadmin, BPH wilayah atau anggota pemilik |
| auditPublicReferences | handleAuditPublicReferences_ | DriveVault.gs | Sheet_PublicHealthTasks (baca/tulis), Sheet_Settings, Sheet_EditorialHistory, Sheet_Vault_Files (baca) | Superadmin atau Ketua Divisi Humas tenant sendiri; audit ulang memperbarui/menyelesaikan tugas tenant terkait |
| savePublicHealthTask | handleSavePublicHealthTask_ | DriveVault.gs | Sheet_PublicHealthTasks (baca/tulis), Sheet_Users (baca) | Superadmin atau Ketua Divisi Humas tenant sendiri; temuan divalidasi ulang dan pemilik tugas harus pengurus aktif pada tenant sama |
| updatePublicHealthTask | handleUpdatePublicHealthTask_ | DriveVault.gs | Sheet_PublicHealthTasks (baca/tulis), Sheet_Users (baca), Sheet_AuditLogs (tulis) | otorisasi tenant diperiksa sebelum lookup tugas; ID lintas tenant diperlakukan sama seperti ID yang tidak ditemukan |
| getUsers / getUsersList | handleGetUsersList_ | Setup.gs | Sheet_Users (baca) | assertRouterRoles_ |
| saveUser | handleSaveUser_ | Setup.gs | Sheet_Users (baca/tulis), Sheet_Wilayah (baca) | assertAllowedRoles_, assertRouterRoles_; menolak akun baru dan perubahan role/divisi/wilayah (`MANDATE_APPROVAL_REQUIRED`); perubahan jabatan hanya lewat endpoint mandat terpisah |
| getMandates | handleGetMandates_ | Setup.gs | Sheet_Mandates, Sheet_Users (baca) | Superadmin DPP atau Ketua/Sekretaris DPP; isi bukti privat tidak dikirim |
| proposeMandate | handleProposeMandate_ | Setup.gs | Sheet_Mandates, Sheet_MandateDecisions, Sheet_Users, Sheet_Wilayah, Sheet_Vault_Files (baca/tulis), Google Drive (hash bukti) | Superadmin DPP; akun aktif, wilayah aktif, rentang tanggal, peran/divisi dan bukti DPP privat tervalidasi; hanya status `PENDING_APPROVAL` |
| decideMandate | handleDecideMandate_ | Setup.gs | Sheet_Mandates, Sheet_MandateDecisions, Sheet_MandateApprovals, Sheet_Users, Sheet_Wilayah, Sheet_Vault_Files, Sheet_Sessions (baca/tulis/hapus) | Ketua/Sekretaris DPP; pengesah berbeda dari pengaju/penerima; hash bukti diperiksa ulang; persetujuan/penolakan idempoten; persetujuan mencabut sesi lama |
| revokeMandate | handleRevokeMandate_ | Setup.gs | Sheet_Mandates, Sheet_MandateApprovals, Sheet_Sessions (baca/tulis/hapus) | Superadmin/Ketua/Sekretaris DPP; alasan wajib, versi naik, sesi penerima dicabut |
| toggleUserStatus | handleToggleUserStatus_ | Setup.gs | Sheet_Users (baca/tulis) | assertAllowedRoles_, assertRouterRoles_ |
| resetUserPassword | handleResetUserPassword_ | Auth.gs | Sheet_Users (baca/tulis) | assertAllowedRoles_, assertRouterRoles_ |
| saveWilayah / addNewTenantWilayah / registerNewWilayah | handleRegisterNewWilayah_ | Setup.gs | Sheet_Wilayah, Sheet_Wilayah_Aliases | Superadmin membuat draf nonaktif |
| updateWilayah | handleUpdateWilayah_ | Setup.gs | Sheet_Wilayah, Sheet_Wilayah_Aliases, Sheet_WilayahDecisions | Perubahan profil menggugurkan pengajuan lama. Perubahan status langsung ditolak |
| deleteWilayah | handleDeleteWilayah_ | Setup.gs | Tidak menghapus data | DECISION_REQUIRED |
| getWilayahRegistry | handleWilayahRegistry_ | Wilayah.gs | Sheet_Wilayah, Sheet_WilayahDecisions | Sekretaris, Ketua dan Superadmin DPP |
| processWilayahDecision | handleWilayahDecision_ | Wilayah.gs | Sheet_Wilayah, Sheet_WilayahDecisions, Sheet_Sessions | Simulasi, versi dan profil cocok, tiga petugas berbeda untuk membuka akses |
| getPaymentRegistry | handlePaymentRegistry_ | Keuangan.gs | Sheet_PaymentDecisions | Simulasi, Ketua atau Bendahara wilayah sendiri |
| processPaymentDecision | handlePaymentRegistry_ | Keuangan.gs | Sheet_PaymentDecisions | Simulasi, versi cocok, pengaju dan pengesah berbeda |
| getAuditLogs | handleGetAuditLogs_ | Setup.gs | Sheet_AuditLogs (baca) | assertAuthorizedWilayah_, assertRouterRoles_ |
| getSettings | handleGetSettings_ | Setup.gs | Sheet_Settings (baca) | assertAllowedRoles_ |
| getSettingsAudit | handleGetSettingsAudit_ | Setup.gs | Sheet_Settings_Audit (baca) | assertLegacyDppScope_, assertRouterRoles_ |
| saveSettings | handleSaveSettings_ | Setup.gs | Sheet_Settings (baca/tulis), Sheet_Settings_Audit (tulis) | assertAllowedRoles_, assertRouterRoles_, assertAuthorizedWriteWilayah_; Humas dibatasi ke branding draft, urutan dan sakelar publik tenant sendiri serta batas ketersediaan DPP |
| getActiveSessions / getSessions | handleGetActiveSessions_ | Setup.gs | Sheet_Sessions (baca), Sheet_Users (baca) | peran superadmin/ketua/sekretaris; nonnasional hanya wilayah sesi; sesi superadmin disembunyikan dari non-superadmin; token ditampilkan tersamarkan |
| revokeSession | handleRevokeSession_ | Setup.gs | Sheet_Sessions (baca/hapus) | assertAllowedRoles_ |
| getDeadlockQueue | handleGetDeadlockQueue_ | Setup.gs | Sheet_Keuangan (baca), Sheet_Pendaftar (baca), Sheet_Surat (baca), Sheet_Surat_Masuk (baca) | assertRouterRoles_ |
| executeDeadlockOverride / executeDeadlockBreaker | handleExecuteDeadlockBreaker_ | Setup.gs | Sheet_Disposisi (baca/tulis), Sheet_Keuangan (baca/tulis), Sheet_Pendaftar (baca), Sheet_Surat (baca/tulis), Sheet_Surat_Masuk (baca/tulis) | assertAllowedRoles_, assertRouterRoles_ |

## Public routes di luar switch sesi

| Metode/action | Handler | Scope yang diterapkan |
|---|---|---|
| GET `verifyPublic` / `verifyDocument`; POST `verifyPublic` / `verifyDocument` | `handleVerifyPublicDoc_` | Setelah token ditemukan, gunakan wilayah KTA, surat, muallaf atau kas untuk memeriksa sakelar verifikasi. |
| GET `getPublicContent` | `handleGetPublicContent_` | Resolve slug wilayah, lalu pakai konfigurasi lokal dengan fallback nilai DPP, termasuk identitas visual publik tervalidasi. |
| GET `getPublicCauses` | `handleGetPublicCauses_` | Default DPP atau wilayah dari slug; filter tenant dan sakelar donasi. |
| GET `getPublicAgenda` | `handleGetPublicAgenda_` | Default DPP atau wilayah dari slug; filter tenant dan sakelar agenda. |
| GET `getKasTransparency` | `handleGetKasTransparency_` | Default DPP atau wilayah dari slug; filter rekaman wilayah dan sakelar transparansi. |
| GET `checkConsultation` | `handleCheckConsultation_` | Hash tiket dan token privat, lalu sakelar berdasarkan `wilayah_id` tiket. |
| GET `getWilayahList` | `handleGetWilayahList_` | Daftar identitas wilayah publik. |
| POST `registerMember` | `handleRegisterMember_` | Validasi wilayah dan sakelar pendaftaran/KTA wilayah tujuan. |
| POST `submitAdvokasiIntake` | `handleSubmitAdvokasiIntake_` | Wilayah dari payload, status aktif dan sakelar advokasi. |
| POST `submitConsultation` | `handleSubmitConsultation_` | Wilayah dari payload, status aktif dan sakelar konsultasi; baris lama yang kosong dibaca sebagai DPP. |
| POST `recordPublicAgendaRsvp` | `handleRecordPublicAgendaRsvp_` | Wilayah diturunkan dari agenda; sakelar agenda diperiksa sebelum menulis RSVP. |
| GET / POST `getPublicPaymentAccounts` | `handleGetPublicPaymentAccounts_` | Tujuan aktif wilayah sendiri tanpa bukti privat. |
| POST `submitPublicDonationIntent` | `handleSubmitPublicDonationIntent_` | Periksa wilayah, sakelar, rekening aktif, program dan referensi sebelum menyimpan konfirmasi. |
| POST `recordVisitor` | `handleRecordVisitor_` | Validasi situs aktif, hilangkan query URL, simpan kategori peramban dan penanda anonim. |
| GET `getPublicAgendaRsvps` | Tidak ada | Ditolak `UNAUTHORIZED` di router publik; versi pengurus dilayani oleh route sesi yang terproteksi. |

## Cara membaca dan keterbatasan

- `baca`/`tulis`/`hapus` merujuk operasi database yang tampak langsung dalam handler atau helper terdekat. Efek Google Drive disebut terpisah.
- Guard yang disebut adalah pemeriksaan yang ditemukan dari route dan badan handler; static review ini bukan pembuktian semua jalur runtime.
- `assertAuthorizedWilayah_` dapat membolehkan DPP/Superadmin melihat `ALL`; `assertRecordTenantAccess_` memeriksa wilayah rekaman. Helper tidak setara dan harus dicatat sesuai operasi.
- Tabel tanpa kolom tenant eksplisit: `Sheet_Settings_Audit`, `Sheet_Knowledge_Base`. Audit pengaturan tetap terpusat untuk pengawasan DPP; entri baru membawa scope di prefix key dan respons menyajikan wilayah terpisah. Kunci historis tanpa prefix diperlakukan sebagai DPP. Basis pengetahuan adalah konten kurasi global. `Sheet_Consultations` memiliki `wilayah_id`, dengan baris kosong lama dipetakan ke DPP. `Sheet_Wilayah` adalah daftar unit, bukan tabel tenant biasa.
- Pemetaan ini tidak memvalidasi izin terhadap workbook aktif, Google Drive, ataupun konfigurasi produksi. Tidak ada data live yang dibaca.
- `listDriveFiles` dan `getDriveVaultSummary` sebelumnya hanya menerapkan scope tenant dan dapat mengungkap metadata kategori privat. Perbaikan menambahkan filter metadata per kategori/role, termasuk KTA, di backend GAS dan demo; pemeriksaan regresi sintetis ditambahkan. Akses Drive produksi dan aturan efektif di workbook belum diverifikasi.
- Endpoint baca pengurus kini memiliki allowlist role: surat, surat masuk, disposisi, program divisi, presensi, aset, dan risalah rapat tidak mengandalkan sidebar sebagai kontrol akses. Ketua Divisi hanya menerima disposisi untuk divisinya dan laporan tindak lanjut divisi lain disamarkan. Modul Muallaf tidak lagi meminta daftar KTA/pendaftar tenant-wide untuk menghias workspace Ketua Divisi; nama presensi sudah tersedia pada rekaman presensi.
- Mode demo menerapkan allowlist dan filter divisi pada handler surat masuk/disposisi; getter UI yang membaca state menerapkan kembali scope tenant dan divisi dari sesi aktif.
- `getTabayyunList` juga memakai role dan spesialisasi divisi yang sama dengan alur penerbitan, agar data klarifikasi internal yang belum tentu terbit tidak dapat dibaca melalui panggilan langsung oleh peran lain.
- Ringkasan Dashboard meneruskan sesi ke penghitung Vault, sehingga statistik jumlah dan kuota tidak mengungkap keberadaan berkas di kategori yang role tersebut tidak boleh lihat.
- **Catatan lintas-endpoint:** Sakelar `PUBLIC_*` untuk DPP disimpan sebagai nilai dasar; nilai DPW memakai key `TENANT:<id>:` dan mengesampingkan dasar saat resolver membentuk config publik. Handler kiriman publik menerapkan pemeriksaan fitur pada wilayah yang dituju. Workbook aktif dan migrasi key lama belum diperiksa.
