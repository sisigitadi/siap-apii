/**
 * SIAP APII v3.3.1 Enterprise - Code.gs
 * Central HTTP Gateway (doGet & doPost) dengan Envelope Baku, Forced Password Gate & Action Router Aman
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function createJsonResponse_(dataObj) {
  var output = ContentService.createTextOutput(JSON.stringify(dataObj));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

function doGet(e) {
  try {
    var params = e && e.parameter ? e.parameter : {};
    var action = params.action || 'ping';

    if (action === 'ping') {
      return createJsonResponse_(apiOk_({
        system: 'SIAP APII v3.6.0 Enterprise',
        organisasi: 'Yayasan Apologet Islam Indonesia (APII)',
        status: 'ONLINE',
        timestamp: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
      }));
    }

    if (action === 'verifyPublic' || action === 'verifyDocument') {
      var vTok = params.token || params.hash || params.id || '';
      var vBucket = 'pub_get:verifyPublic:' + sha256Hex_(String(vTok || 'anon')).substring(0, 12);
      if (!checkRateLimit_(vBucket, 60, 600, true).allowed) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Terlalu banyak permintaan verifikasi. Silakan coba lagi beberapa saat.'));
      }
      return createJsonResponse_(handleVerifyPublicDoc_(vTok, params.hash || ''));
    }

    if (action === 'getPublicContent') {
      var wilayahSlug = params.wilayah || 'pusat';
      return createJsonResponse_(handleGetPublicContent_(wilayahSlug));
    }

    if (action === 'getPublicCauses') {
      return createJsonResponse_(handleGetPublicCauses_(params.wilayah || ''));
    }

    if (action === 'getPublicPaymentAccounts') {
      return createJsonResponse_(handleGetPublicPaymentAccounts_(params.wilayah || ''));
    }

    if (action === 'getPublicAgenda') {
      return createJsonResponse_(handleGetPublicAgenda_(params.wilayah || 'pusat'));
    }

    if (action === 'getPublicAgendaRsvps') {
      return createJsonResponse_(apiErr_('UNAUTHORIZED', 'Daftar peserta hanya tersedia di Portal Pengurus.'));
    }

    if (action === 'getKasTransparency') {
      return createJsonResponse_(handleGetKasTransparency_(params.wilayah || ''));
    }

    if (action === 'getWilayahList') {
      return createJsonResponse_(handleGetWilayahList_());
    }

    if (action === 'checkConsultation') {
      var ticketNo = params.ticket || '';
      var secretToken = params.token || '';
      var consultRl = checkRateLimit_('consult_check:' + String(ticketNo).toLowerCase(), 20, 600, false);
      if (!consultRl.allowed) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Terlalu banyak percobaan akses konsultasi. Silakan tunggu 10 menit.'));
      }
      var consultRes = handleCheckConsultation_(ticketNo, secretToken);
      if (!consultRes.ok) {
        checkRateLimit_('consult_check:' + String(ticketNo).toLowerCase(), 20, 600, true);
      } else {
        resetRateLimit_('consult_check:' + String(ticketNo).toLowerCase());
      }
      return createJsonResponse_(consultRes);
    }

    if (action === 'getNationalOverview') {
      var getSession = validateSession_(params.token || '');
      if (!getSession.valid) {
        return createJsonResponse_(apiErr_('AUTH_EXPIRED', getSession.error || 'Sesi pengurus tidak valid.'));
      }
      if (getSession.mustChangePassword) {
        return createJsonResponse_(apiErr_('PASSWORD_CHANGE_REQUIRED', 'Kata sandi sementara wajib diganti terlebih dahulu sebelum mengakses fitur sistem.'));
      }
      return createJsonResponse_(handleGetNationalOverview_(getSession));
    }

    return createJsonResponse_(apiErr_('NOT_FOUND', 'Aksi GET "' + action + '" tidak dikenali.'));
  } catch (err) {
    Logger.log('doGet Error: ' + err.message);
    return createJsonResponse_(apiErr_('VALIDATION', err.message));
  }
}

var READ_ONLY_POST_ACTIONS_ = [
  'logout',
  'changePassword',
  'recordAuditNavigation',
  'getBootstrap',
  'getDashboardStats',
  'getNationalOverview',
  'getSuratList',
  'getSuratMasukList',
  'getDisposisiList',
  'getKeuanganList',
  'getKasBalances',
  'getDivisiPrograms',
  'getPendaftarList',
  'getKtaList',
  'getAttendanceList',
  'getAdvokasiList',
  'getTabayyunList',
  'getMuallafList',
  'getAssetsList',
  'getMeetingsList',
  'getCausesList',
  'getPublicContentList',
  'getPublicContentRevisions',
  'getPublicContentDistribution',
  'getPublicAgendaRsvps',
  'searchKnowledgeBase',
  'getConsultationsList',
  'getAuditLogs',
  'getSettings',
  'getPublicBrandingSettings',
  'getSettingsAudit',
  'listDriveFiles',
  'getDriveVaultSummary',
  'getCmsMediaLibrary',
  'auditPublicReferences',
  'getDriveFile',
  'getUsers',
  'getUsersList',
  'getActiveSessions',
  'getSessions'
];

var PASSWORD_CHANGE_EXEMPT_ACTIONS_ = [
  'changePassword',
  'logout',
  'getBootstrap'
];

function assertRouterRoles_(session, allowedRoles) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  if (allowedRoles && allowedRoles.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Peran "' + session.role + '" tidak memiliki otoritas untuk aksi ini.');
  }
  return { ok: true };
}

function doPost(e) {
  try {
    var rawPost = e && e.postData ? e.postData.contents : '';
    if (!rawPost) {
      return createJsonResponse_(apiErr_('VALIDATION', 'Payload POST kosong.'));
    }

    var request = JSON.parse(rawPost);
    var action = request.action || '';
    var token = request.token || '';
    var payload = request.payload || {};

    if (action === 'login') {
      return createJsonResponse_(handleLogin_(payload.username, payload.password, payload.wilayah_id, payload.meta, payload.mandate_id));
    }
    if (action === 'verifyDocument' || action === 'verifyPublic') {
      var postVerifScope = sha256Hex_(String(payload.token || payload.id || payload.hash || 'anon')).substring(0, 12);
      if (!checkRateLimit_('pub_post:verifyPublic:' + postVerifScope, 60, 600, true).allowed) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Terlalu banyak permintaan verifikasi. Silakan coba lagi beberapa saat.'));
      }
      return createJsonResponse_(handleVerifyPublicDoc_(payload.token || payload.id || '', payload.hash || ''));
    }
    if (action === 'registerMember') {
      var regScope = sha256Hex_(String(payload.nik || payload.no_wa || payload.email || 'anon')).substring(0, 12);
      var regBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('registerMember', regScope, regBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pendaftaran tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleRegisterMember_(payload));
    }
    if (action === 'submitAdvokasiIntake') {
      var advScope = sha256Hex_(String(payload.kontak || payload.nama_dai || 'anon')).substring(0, 12);
      var advBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('submitAdvokasiIntake', advScope, advBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pengajuan advokasi tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleSubmitAdvokasiIntake_(payload));
    }
    if (action === 'submitConsultation') {
      var conScope = sha256Hex_(String(payload.pertanyaan || payload.topik || 'anon').substring(0, 80)).substring(0, 12);
      var conBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('submitConsultation', conScope, conBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pengajuan konsultasi tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleSubmitConsultation_(payload));
    }
    if (action === 'recordVisitor') {
      var visScope = sha256Hex_(String(payload.ip_hash || payload.user_agent || payload.wilayah_id || 'anon')).substring(0, 12);
      if (!checkRateLimit_('pub_post:recordVisitor:' + visScope, 60, 600, true).allowed) {
        return createJsonResponse_(apiOk_({ recorded: false }));
      }
      return createJsonResponse_(handleRecordVisitor_(payload));
    }
    if (action === 'recordPublicAgendaRsvp') {
      var rsvpScope = sha256Hex_(String(payload.agenda_id || '') + ':' + String(payload.whatsapp || 'anon')).substring(0, 12);
      var rsvpBucket = getPublicAgendaSubmissionTenantBucket_(payload.agenda_id);
      if (!allowPublicSubmission_('recordPublicAgendaRsvp', rsvpScope, rsvpBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pengiriman RSVP tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleRecordPublicAgendaRsvp_(payload));
    }
    if (action === 'confirmAgendaRsvpPromotion') {
      var confirmScope = sha256Hex_(String(payload.agenda_id || '') + ':' + String(payload.confirmation_code || '') + ':' + String(payload.whatsapp || payload.no_wa || '')).substring(0, 12);
      var confirmBucket = getPublicAgendaSubmissionTenantBucket_(payload.agenda_id);
      if (!allowPublicSubmission_('confirmAgendaRsvpPromotion', confirmScope, confirmBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara konfirmasi kursi tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleConfirmAgendaRsvpPromotion_(payload));
    }
    if (action === 'submitPublicDonationIntent') {
      var donScope = sha256Hex_(String(payload.wilayah_id || '') + ':' + String(payload.donor_name || 'anon')).substring(0, 12);
      var donBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('submitPublicDonationIntent', donScope, donBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara konfirmasi donasi publik tercapai. Silakan coba lagi beberapa saat.'));
      }
      return createJsonResponse_(handleSubmitPublicDonationIntent_(payload));
    }
    if (action === 'getPublicPaymentAccounts') {
      return createJsonResponse_(handleGetPublicPaymentAccounts_(payload.wilayah || ''));
    }

    var session = validateSession_(token);
    if (!session.valid) {
      return createJsonResponse_(apiErr_('AUTH_EXPIRED', session.error || 'Sesi pengurus telah kedaluwarsa. Silakan login kembali.'));
    }

    if (session.mustChangePassword && PASSWORD_CHANGE_EXEMPT_ACTIONS_.indexOf(action) === -1) {
      return createJsonResponse_(apiErr_('PASSWORD_CHANGE_REQUIRED', 'Kata sandi sementara wajib diganti terlebih dahulu sebelum mengakses fitur sistem.'));
    }

    var currentUserId = session.userId;
    var currentRole = session.role;

    if (isReadOnlyRole_(currentRole) && READ_ONLY_POST_ACTIONS_.indexOf(action) === -1) {
      return createJsonResponse_(apiErr_('READ_ONLY_ROLE', 'Akses Ditolak: Peran "' + currentRole + '" bersifat Read-Only dan tidak diizinkan melakukan mutasi (' + action + ').'));
    }

    switch (action) {
      // Sesi, Bootstrap & Profil Pengurus
      case 'getBootstrap':
        return createJsonResponse_(handleGetBootstrap_(session));
      case 'logout':
        return createJsonResponse_(handleLogout_(token, session));
      case 'recordAuditNavigation':
        return createJsonResponse_(handleRecordAuditNavigation_(session, payload));
      case 'changePassword':
        return createJsonResponse_(handleChangePassword_(currentUserId, payload.old_password, payload.new_password, token));
      case 'getDashboardStats':
        return createJsonResponse_(handleGetDashboardStats_(session, payload.target_wilayah || payload.wilayah_id));
      case 'getNationalOverview':
        return createJsonResponse_(handleGetNationalOverview_(session));
      case 'escalateToDpp':
        return createJsonResponse_(handleEscalateToDpp_(session, payload));

      // Modul 2: Persuratan Keluar & Naskah Dinas
      case 'getSuratList':
        return createJsonResponse_(handleGetSuratList_(session, payload));
      case 'saveSurat':
        return createJsonResponse_(handleSaveSurat_(session, payload));
      case 'approveSurat':
        return createJsonResponse_(handleApproveSurat_(session, payload));
      case 'rejectSurat':
        return createJsonResponse_(handleApproveSurat_(session, Object.assign({}, payload, { is_approved: false, approved: false, status: 'REJECTED' })));
      case 'generateSKKepengurusan':
        return createJsonResponse_(handleGenerateSKKepengurusan_(session, payload));

      // Modul 3: Agenda Surat Masuk & Lembar Disposisi Multi-Divisi
      case 'getSuratMasukList':
        return createJsonResponse_(handleGetSuratMasukList_(session, payload));
      case 'getDisposisiList':
        return createJsonResponse_(handleGetDisposisiList_(session, payload));
      case 'saveSuratMasuk':
        return createJsonResponse_(handleSaveSuratMasuk_(session, payload));
      case 'saveDisposisi':
        return createJsonResponse_(handleSaveDisposisi_(session, payload));
      case 'updateDisposisiProgress':
        return createJsonResponse_(handleUpdateDisposisiProgress_(session, payload));

      // Modul 4: Keuangan Kas Syar'i (4 Kantong & Dual-Approval)
      case 'getKeuanganList':
        return createJsonResponse_(handleGetKeuanganList_(session, payload));
      case 'getPaymentRegistry':
        return createJsonResponse_(handlePaymentRegistry_(session, payload, true));
      case 'processPaymentDecision':
        return createJsonResponse_(handlePaymentRegistry_(session, payload, false));
      case 'getKasBalances':
        return createJsonResponse_(handleGetKasBalances_(session, payload));
      case 'saveKasMasuk':
        return createJsonResponse_(handleSaveKasMasuk_(session, payload));
      case 'ajukanKasKeluar':
        return createJsonResponse_(handleAjukanKasKeluar_(session, payload));
      case 'verifyKasBendahara':
        return createJsonResponse_(handleVerifyKasBendahara_(session, payload));
      case 'approveKasKetua':
        return createJsonResponse_(handleApproveKasKetua_(session, payload));
      case 'generateMonthlyClosing':
        return createJsonResponse_(handleGenerateMonthlyClosing_(session, payload));

      // Modul 5: Program Kerja 7 Divisi Resmi
      case 'getDivisiPrograms':
        return createJsonResponse_(handleGetDivisiPrograms_(session, payload));
      case 'saveDivisiProgram':
        return createJsonResponse_(handleSaveDivisiProgram_(session, payload));
      case 'approveDivisiProgram':
        return createJsonResponse_(handleApproveDivisiProgram_(session, payload));
      case 'requestProkerDisbursement':
        return createJsonResponse_(handleRequestProkerDisbursement_(session, payload));
      case 'submitDivisiLPJ':
        return createJsonResponse_(handleSubmitDivisiLPJ_(session, payload));

      // Modul 6: Keanggotaan Nasional & KTA Digital CR80
      case 'getPendaftarList':
        return createJsonResponse_(handleGetPendaftarList_(session, payload));
      case 'getKtaList':
        return createJsonResponse_(handleGetKtaList_(session, payload));
      case 'verifyPendaftarSekretaris':
        return createJsonResponse_(handleVerifyPendaftarSekretaris_(session, payload));
      case 'approveAnggotaKetua':
        return createJsonResponse_(handleApproveAnggotaKetua_(session, payload));

      // Modul 7 s/d 9: Rangkaian Inovasi Dakwah, Crowdfunding & CMS
      case 'getAdvokasiList':
        return createJsonResponse_(handleGetAdvokasiList_(session, payload));
      case 'updateAdvokasiStatus':
        return createJsonResponse_(handleUpdateAdvokasiStatus_(session, payload));
      case 'getTabayyunList':
        return createJsonResponse_(handleGetTabayyunList_(session, payload));
      case 'saveTabayyun':
        return createJsonResponse_(handleSaveTabayyun_(session, payload));
      case 'getMuallafList':
        return createJsonResponse_(handleGetMuallafList_(session, payload));
      case 'saveMuallaf':
        return createJsonResponse_(handleSaveMuallaf_(session, payload));
      case 'updateMuallafProgress':
        return createJsonResponse_(handleUpdateMuallafProgress_(session, payload));
      case 'getAttendanceList':
        return createJsonResponse_(handleGetAttendanceList_(session, payload));
      case 'recordEventAttendance':
        return createJsonResponse_(handleRecordEventAttendance_(session, payload));
      case 'getAssetsList':
        return createJsonResponse_(handleGetAssetsList_(session, payload));
      case 'saveAssetLoan':
        return createJsonResponse_(handleSaveAssetLoan_(session, payload));
      case 'returnAssetLoan':
        return createJsonResponse_(handleReturnAssetLoan_(session, payload));
      case 'searchKnowledgeBase':
        return createJsonResponse_(handleSearchKnowledgeBase_(session, payload));
      case 'getConsultationsList':
        return createJsonResponse_(handleGetConsultationsList_(session, payload));
      case 'answerConsultation':
        return createJsonResponse_(handleAnswerConsultation_(session, payload));
      case 'getMeetingsList':
        return createJsonResponse_(handleGetMeetingsList_(session, payload));
      case 'saveMeetingPlenary':
        return createJsonResponse_(handleSaveMeetingPlenary_(session, payload));
      case 'parafMeetingPlenary':
        return createJsonResponse_(handleParafMeetingPlenary_(session, payload));
      case 'getCausesList':
        return createJsonResponse_(handleGetCausesList_(session, payload));
      case 'getPublicContentList':
        return createJsonResponse_(handleGetPublicContentList_(session, payload));
      case 'previewLegacyPublicContentMigration':
        return createJsonResponse_(handlePreviewLegacyPublicContentMigration_(session, payload));
      case 'getPublicContentRevisions':
        return createJsonResponse_(handleGetPublicContentRevisions_(session, payload));
      case 'getPublicContentDistribution':
        return createJsonResponse_(handleGetPublicContentDistribution_(session, payload));
      case 'getPublicAgendaRsvps':
        return createJsonResponse_(handleGetPublicAgendaRsvps_(session, payload));
      case 'cancelPublicAgendaRsvp':
        return createJsonResponse_(handleCancelPublicAgendaRsvp_(session, payload));
      case 'completeAgendaChangeNotice':
        return createJsonResponse_(handleCompleteAgendaChangeNotice_(session, payload));
      case 'updatePublicAgendaRegistrationSettings':
        return createJsonResponse_(handleUpdatePublicAgendaRegistrationSettings_(session, payload));
      case 'acknowledgeEditorialReview':
        return createJsonResponse_(handleAcknowledgeEditorialReview_(session, payload));
      case 'savePublicContent': {
        var pubSaveGuard = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
        if (!pubSaveGuard.ok) return createJsonResponse_(pubSaveGuard);
        return createJsonResponse_(handleSavePublicContent_(session, payload));
      }
      case 'updatePublicContent': {
        var pubUpdGuard = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
        if (!pubUpdGuard.ok) return createJsonResponse_(pubUpdGuard);
        return createJsonResponse_(handleUpdatePublicContent_(session, payload));
      }
      case 'restorePublicContentRevision': {
        var pubRestoreGuard = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
        if (!pubRestoreGuard.ok) return createJsonResponse_(pubRestoreGuard);
        return createJsonResponse_(handleRestorePublicContentRevision_(session, payload));
      }
      case 'updatePublicContentDistribution': {
        var pubDistributionGuard = assertRouterRoles_(session, ['superadmin']);
        if (!pubDistributionGuard.ok) return createJsonResponse_(pubDistributionGuard);
        return createJsonResponse_(handleUpdatePublicContentDistribution_(session, payload));
      }
      case 'deletePublicContent': {
        var pubDelGuard = assertRouterRoles_(session, ['superadmin']);
        if (!pubDelGuard.ok) return createJsonResponse_(pubDelGuard);
        return createJsonResponse_(handleDeletePublicContent_(session, payload));
      }

      // Modul 10: Pengaturan Sistem, Drive Vault, IAM & Superadmin
      case 'listDriveFiles':
        return createJsonResponse_(handleListDriveFiles_(session, payload));
      case 'getDriveVaultSummary':
        return createJsonResponse_(handleGetDriveVaultSummary_(session, payload));
      case 'getCmsMediaLibrary':
        return createJsonResponse_(handleGetCmsMediaLibrary_(session, payload));
      case 'auditPublicReferences':
        return createJsonResponse_(handleAuditPublicReferences_(session, payload));
      case 'savePublicHealthTask':
        return createJsonResponse_(handleSavePublicHealthTask_(session, payload));
      case 'updatePublicHealthTask':
        return createJsonResponse_(handleUpdatePublicHealthTask_(session, payload));
      case 'replaceCmsMediaReferences':
        return createJsonResponse_(handleReplaceCmsMediaReferences_(session, payload));
      case 'revokeCmsMediaPublicAccess':
        return createJsonResponse_(handleRevokeCmsMediaPublicAccess_(session, payload));
      case 'uploadDriveFile': {
        var upGuard = assertRouterRoles_(session, ['superadmin', 'ketua_divisi']);
        if (!upGuard.ok) return createJsonResponse_(upGuard);
        return createJsonResponse_(handleUploadDriveFile_(session, payload));
      }
      case 'getDriveFile':
        return createJsonResponse_(handleGetDriveFile_(session, payload));
      case 'getUsers':
      case 'getUsersList': {
        var usrListGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrListGuard.ok) return createJsonResponse_(usrListGuard);
        return createJsonResponse_(handleGetUsersList_(session));
      }
      case 'saveUser': {
        var usrSaveGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrSaveGuard.ok) return createJsonResponse_(usrSaveGuard);
        return createJsonResponse_(handleSaveUser_(session, payload));
      }
      case 'getMandates':
        return createJsonResponse_(handleGetMandates_(session));
      case 'proposeMandate': {
        var mandateProposeGuard = assertRouterRoles_(session, ['superadmin']);
        if (!mandateProposeGuard.ok) return createJsonResponse_(mandateProposeGuard);
        return createJsonResponse_(handleProposeMandate_(session, payload));
      }
      case 'decideMandate': {
        var mandateDecideGuard = assertRouterRoles_(session, ['ketua', 'sekretaris']);
        if (!mandateDecideGuard.ok) return createJsonResponse_(mandateDecideGuard);
        return createJsonResponse_(handleDecideMandate_(session, payload));
      }
      case 'revokeMandate': {
        var mandateRevokeGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris']);
        if (!mandateRevokeGuard.ok) return createJsonResponse_(mandateRevokeGuard);
        return createJsonResponse_(handleRevokeMandate_(session, payload));
      }
      case 'toggleUserStatus': {
        var usrToggleGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrToggleGuard.ok) return createJsonResponse_(usrToggleGuard);
        return createJsonResponse_(handleToggleUserStatus_(session, payload));
      }
      case 'resetUserPassword': {
        var usrResetGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrResetGuard.ok) return createJsonResponse_(usrResetGuard);
        return createJsonResponse_(handleResetUserPassword_(session, payload));
      }
      case 'getWilayahRegistry':
        return createJsonResponse_(handleWilayahRegistry_(session));
      case 'processWilayahDecision':
        return createJsonResponse_(handleWilayahDecision_(session, payload));
      case 'saveWilayah':
      case 'addNewTenantWilayah':
      case 'registerNewWilayah': {
        var wilSaveGuard = assertRouterRoles_(session, ['superadmin']);
        if (!wilSaveGuard.ok) return createJsonResponse_(wilSaveGuard);
        return createJsonResponse_(handleRegisterNewWilayah_(session, payload));
      }
      case 'updateWilayah': {
        var wilUpdGuard = assertRouterRoles_(session, ['superadmin']);
        if (!wilUpdGuard.ok) return createJsonResponse_(wilUpdGuard);
        return createJsonResponse_(handleUpdateWilayah_(session, payload));
      }
      case 'deleteWilayah': {
        var wilDelGuard = assertRouterRoles_(session, ['superadmin']);
        if (!wilDelGuard.ok) return createJsonResponse_(wilDelGuard);
        return createJsonResponse_(handleDeleteWilayah_(session, payload));
      }
      case 'getAuditLogs': {
        var audGuard = assertRouterRoles_(session, ['superadmin', 'pengawas', 'pembina']);
        if (!audGuard.ok) return createJsonResponse_(audGuard);
        return createJsonResponse_(handleGetAuditLogs_(session, payload));
      }
      case 'getSettings':
        return createJsonResponse_(handleGetSettings_(session));
      case 'getPublicBrandingSettings':
        return createJsonResponse_(handleGetPublicBrandingSettings_(session, payload));
      case 'getSettingsAudit': {
        var setAudGuard = assertRouterRoles_(session, ['superadmin', 'pengawas', 'pembina']);
        if (!setAudGuard.ok) return createJsonResponse_(setAudGuard);
        return createJsonResponse_(handleGetSettingsAudit_(session, payload));
      }
      case 'saveSettings': {
        var setSaveGuard = assertRouterRoles_(session, ['superadmin', 'ketua_divisi']);
        if (!setSaveGuard.ok) return createJsonResponse_(setSaveGuard);
        return createJsonResponse_(handleSaveSettings_(session, payload));
      }
      case 'getActiveSessions':
      case 'getSessions':
        return createJsonResponse_(handleGetActiveSessions_(session));
      case 'revokeSession':
        return createJsonResponse_(handleRevokeSession_(session, payload));
      case 'getDeadlockQueue': {
        var dlqGuard = assertRouterRoles_(session, ['superadmin']);
        if (!dlqGuard.ok) return createJsonResponse_(dlqGuard);
        return createJsonResponse_(handleGetDeadlockQueue_(session, payload));
      }
      case 'executeDeadlockOverride':
      case 'executeDeadlockBreaker': {
        var dloGuard = assertRouterRoles_(session, ['superadmin']);
        if (!dloGuard.ok) return createJsonResponse_(dloGuard);
        return createJsonResponse_(handleExecuteDeadlockBreaker_(session, payload));
      }

      default:
        return createJsonResponse_(apiErr_('NOT_FOUND', 'Aksi POST "' + action + '" tidak dikenali di sistem.'));
    }
  } catch (err) {
    Logger.log('doPost Error: ' + err.message);
    return createJsonResponse_(apiErr_('VALIDATION', 'Terjadi kesalahan sistem: ' + err.message));
  }
}
