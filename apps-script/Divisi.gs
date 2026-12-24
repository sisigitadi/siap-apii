/**
 * SIAP APII v3.3.0 Enterprise - Divisi.gs
 * Pengelolaan Program Kerja 7 Divisi Resmi (ART Pasal 16), RAB, & Pelaporan LPJ
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var KODE_7_DIVISI = ['humas', 'litbang', 'sosmed', 'dakwah', 'bisnis', 'hukum', 'umum'];

function mapDivisiProgramRow_(row) {
  var lpjUrl = row[COL_DIVISI.LPJ_DRIVE_URL] || '';
  return {
    id: row[COL_DIVISI.ID],
    wilayah_id: row[COL_DIVISI.WILAYAH_ID],
    divisi_kode: row[COL_DIVISI.DIVISI_KODE],
    nama_program: row[COL_DIVISI.NAMA_PROGRAM],
    latar_belakang: row[COL_DIVISI.LATAR_BELAKANG] || '',
    target_sasaran: row[COL_DIVISI.TARGET_SASARAN] || '',
    rab_nominal: Number(row[COL_DIVISI.RAB_NOMINAL]) || 0,
    tgl_pelaksanaan: row[COL_DIVISI.TGL_PELAKSANAAN] || '',
    status: row[COL_DIVISI.STATUS],
    catatan_ketua: row[COL_DIVISI.CATATAN_KETUA] || '',
    lpj_drive_url: lpjUrl,
    lpj_file_id: extractDriveFileId_(lpjUrl),
    realisasi_dana: Number(row[COL_DIVISI.REALISASI_DANA]) || 0,
    created_by: row[COL_DIVISI.CREATED_BY] || '',
    updated_at: row[COL_DIVISI.UPDATED_AT] || '',
    kantong_syariah: row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH'
  };
}

function handleGetDivisiPrograms_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Divisi', filter);
  if (session.role === 'ketua_divisi') {
    var requestedDivisi = String(session.divisi || '').toLowerCase();
    if (!requestedDivisi) return apiErr_('DIVISION_FORBIDDEN', 'Akun Ketua Divisi belum terikat ke divisi kerja.');
    rawList = rawList.filter(function(row) { return String(row[COL_DIVISI.DIVISI_KODE] || '').toLowerCase() === requestedDivisi; });
  }
  return apiOk_({ list: rawList.map(mapDivisiProgramRow_) });
}

function handleSaveDivisiProgram_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi', 'sekretaris', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  var divisiKode = String((payload && payload.divisi_kode) || session.divisi || 'dakwah').toLowerCase();
  var kantongSyariah = (payload && payload.kantong_syariah) || 'INFAQ_DAKWAH';

  if (session.role === 'ketua_divisi') {
    if (!session.divisi || divisiKode !== String(session.divisi).toLowerCase()) {
      return apiErr_('DIVISION_FORBIDDEN', 'Ketua Divisi hanya dapat mengajukan program kerja untuk divisinya sendiri (' + (session.divisi || 'tidak terdefinisi') + ').');
    }
  }

  return withScriptLock_(function() {
    var programId = (payload && payload.id) || ('PRG-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var reqStatus = String((payload && payload.status) || 'AJUKAN').trim().toUpperCase();
    var safeStatus = (reqStatus === 'DRAFT' || reqStatus === 'AJUKAN') ? reqStatus : 'AJUKAN';
    var existing = dbFindOne('Sheet_Divisi', { id: programId });
    if (existing) {
      var tenantGuard = assertExistingRecordTenantAccess_(session, existing[COL_DIVISI.WILAYAH_ID], 'Program kerja tidak ditemukan.');
      if (!tenantGuard.ok) return tenantGuard;

      if (session.role === 'ketua_divisi' && (!session.divisi || String(existing[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
        return apiErr_('DIVISION_FORBIDDEN', 'Anda tidak berwenang mengubah program kerja divisi lain.');
      }

      var curProgStatus = String(existing[COL_DIVISI.STATUS] || '').toUpperCase();
      if (session.role !== 'superadmin' && ['DISETUJUI', 'PELAKSANAAN', 'LPJ_SELESAI'].indexOf(curProgStatus) !== -1) {
        return apiErr_('VALIDATION', 'Program kerja yang sudah disetujui atau berjalan tidak dapat diubah langsung.');
      }

      var updateMap = {};
      updateMap[COL_DIVISI.DIVISI_KODE] = divisiKode;
      if (payload.nama_program !== undefined) updateMap[COL_DIVISI.NAMA_PROGRAM] = payload.nama_program;
      if (payload.latar_belakang !== undefined) updateMap[COL_DIVISI.LATAR_BELAKANG] = payload.latar_belakang;
      if (payload.target_sasaran !== undefined) updateMap[COL_DIVISI.TARGET_SASARAN] = payload.target_sasaran;
      if (payload.rab_nominal !== undefined) updateMap[COL_DIVISI.RAB_NOMINAL] = Number(payload.rab_nominal) || 0;
      if (payload.tgl_pelaksanaan !== undefined) updateMap[COL_DIVISI.TGL_PELAKSANAAN] = payload.tgl_pelaksanaan;
      updateMap[COL_DIVISI.STATUS] = safeStatus;
      if (payload.catatan_ketua !== undefined) updateMap[COL_DIVISI.CATATAN_KETUA] = payload.catatan_ketua || '';
      updateMap[COL_DIVISI.UPDATED_AT] = nowStr;
      updateMap[COL_DIVISI.KANTONG_SYARIAH] = kantongSyariah;
      dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, updateMap);
    } else {
      dbInsert('Sheet_Divisi', [
        programId,
        wilayahId,
        divisiKode,
        (payload && payload.nama_program) || 'Program Kerja Baru',
        (payload && payload.latar_belakang) || '',
        (payload && payload.target_sasaran) || '',
        Number(payload && payload.rab_nominal) || 0,
        (payload && payload.tgl_pelaksanaan) || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy'),
        safeStatus,
        '',
        '',
        0,
        session.username,
        nowStr,
        kantongSyariah
      ]);
    }

    var saved = dbFindOne('Sheet_Divisi', { id: programId });
    logAudit(session.userId, wilayahId, 'SAVE_PROGRAM_DIVISI', 'Divisi', programId, { divisi: divisiKode, kantong: kantongSyariah });
    return apiOk_({
      program: mapDivisiProgramRow_(saved),
      message: 'Usulan program kerja divisi berhasil disimpan.'
    });
  }, 10000);
}

function handleApproveDivisiProgram_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Divisi', { id: programId });
    if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

    var tenantGuard = assertExistingRecordTenantAccess_(session, row[COL_DIVISI.WILAYAH_ID], 'Program kerja tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var isApproved = payload.is_approved !== false;
    var newStatus = isApproved ? 'DISETUJUI' : 'REJECTED';
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var updateMap = {};
    updateMap[COL_DIVISI.STATUS] = newStatus;
    updateMap[COL_DIVISI.CATATAN_KETUA] = payload.catatan_ketua || (isApproved ? 'Disetujui Ketua' : 'Perlu penyesuaian RAB');
    if (payload.rab_nominal !== undefined && Number(payload.rab_nominal) > 0) {
      updateMap[COL_DIVISI.RAB_NOMINAL] = Number(payload.rab_nominal);
    }
    updateMap[COL_DIVISI.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, updateMap);

    var saved = dbFindOne('Sheet_Divisi', { id: programId });
    logAudit(session.userId, row[COL_DIVISI.WILAYAH_ID], 'APPROVE_PROGRAM_DIVISI', 'Divisi', programId, { status: newStatus });
    return apiOk_({
      program: mapDivisiProgramRow_(saved),
      message: isApproved ? 'Program kerja dan pagu RAB telah disetujui Ketua.' : 'Program kerja dikembalikan dengan catatan Ketua.'
    });
  }, 10000);
}

function handleRequestProkerDisbursement_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Divisi', { id: programId });
    if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

    var wilayahId = row[COL_DIVISI.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Program kerja tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    if (session.role === 'ketua_divisi' && (!session.divisi || String(row[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
      return apiErr_('DIVISION_FORBIDDEN', 'Anda tidak berwenang mencairkan anggaran divisi lain.');
    }

    var statusProker = row[COL_DIVISI.STATUS];
    if (statusProker !== 'DISETUJUI' && statusProker !== 'PELAKSANAAN') {
      return apiErr_('VALIDATION', 'Pencairan hanya dapat diajukan untuk program kerja berstatus DISETUJUI (Status saat ini: ' + statusProker + ').');
    }

    var nominal = (payload.nominal !== undefined && payload.nominal !== null && payload.nominal !== '')
      ? Number(payload.nominal)
      : Number(row[COL_DIVISI.RAB_NOMINAL]);
    if (!isFinite(nominal) || nominal <= 0) {
      return apiErr_('VALIDATION', 'Nominal pencairan harus berupa angka lebih besar dari 0.');
    }
    var rabPagu = Number(row[COL_DIVISI.RAB_NOMINAL]) || 0;
    var allTrxRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var alreadyRequested = 0;
    for (var d = 0; d < allTrxRows.length; d++) {
      var tr = allTrxRows[d];
      if (tr[COL_KEUANGAN.TIPE] === 'KELUAR' &&
          String(tr[COL_KEUANGAN.STATUS_APPROVAL] || '').toUpperCase() !== 'REJECTED' &&
          String(tr[COL_KEUANGAN.KETERANGAN] || '').indexOf('[' + programId + ']') !== -1) {
        alreadyRequested += Number(tr[COL_KEUANGAN.NOMINAL]) || 0;
      }
    }
    if (rabPagu > 0 && alreadyRequested + nominal > rabPagu) {
      return apiErr_('VALIDATION', 'Total pengajuan pencairan melebihi sisa pagu RAB program kerja (Sisa pagu: Rp ' + Math.max(0, rabPagu - alreadyRequested) + ').');
    }
    var bufferGuard = validateCashBufferRule_(payload.metode, nominal);
    if (!bufferGuard.ok) return bufferGuard;

    var kantong = payload.kantong_syariah || row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
    var kategori = payload.kategori || ('Pencairan Proker: ' + row[COL_DIVISI.NAMA_PROGRAM]);
    var rawKet = String((payload && payload.keterangan) || ('Realisasi program kerja ' + row[COL_DIVISI.NAMA_PROGRAM])).trim();
    var keterangan = rawKet.indexOf('[' + programId + ']') === -1 ? (rawKet + ' [' + programId + ']') : rawKet;

    var shariaCheck = validateShariaDisbursement(kantong, kategori, keterangan);
    if (!shariaCheck.valid) {
      return apiErr_('SHARIA_GUARD', shariaCheck.error);
    }

    var now = new Date();
    var keuId = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var draftVoucher = 'DRAFT-BKK-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Keuangan', [
      keuId,
      wilayahId,
      draftVoucher,
      'KELUAR',
      kantong,
      kategori,
      nominal,
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      keterangan,
      sanitizeSafeUrl_(payload.bukti_url || ''),
      'VERIFIKASI_BENDAHARA',
      '',
      '',
      '',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      session.username
    ]);

    if (statusProker === 'DISETUJUI') {
      var progUpdate = {};
      progUpdate[COL_DIVISI.STATUS] = 'PELAKSANAAN';
      progUpdate[COL_DIVISI.UPDATED_AT] = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
      dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, progUpdate);
    }

    var savedProker = dbFindOne('Sheet_Divisi', { id: programId });
    var savedTrx = dbFindOne('Sheet_Keuangan', { id: keuId });
    logAudit(session.userId, wilayahId, 'REQUEST_PROKER_DISBURSEMENT', 'Divisi', programId, { keu_id: keuId, nominal: nominal, kantong: kantong });

    return apiOk_({
      program: mapDivisiProgramRow_(savedProker),
      transaction: mapKeuanganRow_(savedTrx),
      message: 'Permohonan pencairan dana program kerja telah dikirim ke antrean verifikasi Bendahara.'
    });
  }, 10000);
}

function handleSubmitDivisiLPJ_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  var preRow = dbFindOne('Sheet_Divisi', { id: programId });
  if (!preRow) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

  var preWilayahId = preRow[COL_DIVISI.WILAYAH_ID];
  var preTenantGuard = assertExistingRecordTenantAccess_(session, preWilayahId, 'Program kerja tidak ditemukan.');
  if (!preTenantGuard.ok) return preTenantGuard;

  if (session.role === 'ketua_divisi' && (!session.divisi || String(preRow[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
    return apiErr_('DIVISION_FORBIDDEN', 'Anda hanya dapat mengunggah LPJ untuk divisi sendiri.');
  }

  var preStatus = String(preRow[COL_DIVISI.STATUS] || '').toUpperCase();
  if (preStatus !== 'DISETUJUI' && preStatus !== 'PELAKSANAAN') {
    return apiErr_('VALIDATION', 'LPJ hanya dapat diserahkan untuk program kerja berstatus DISETUJUI atau PELAKSANAAN (Status saat ini: ' + preStatus + ').');
  }

  if (payload.realisasi_dana === undefined || payload.realisasi_dana === null || payload.realisasi_dana === '') {
    return apiErr_('VALIDATION', 'Nominal realisasi dana wajib diisi.');
  }
  var preRealisasi = Number(payload.realisasi_dana);
  if (!isFinite(preRealisasi) || preRealisasi < 0) {
    return apiErr_('VALIDATION', 'Nominal realisasi dana wajib berupa angka non-negatif yang valid.');
  }

  var lpjDriveUrl = sanitizeSafeUrl_((payload && (payload.lpj_drive_url || payload.lpj_file_id || payload.file_id)) || '');
  var lpjBase64 = payload && (payload.lpj_base64 || payload.file_base64 || payload.base64_data);
  if (lpjBase64) {
    var fileName = (payload && (payload.file_name || payload.fileName)) || ('LPJ-' + programId + '.pdf');
    var mimeType = (payload && (payload.mime_type || payload.mimeType)) || 'application/pdf';
    var validated = validateAndDecodeUpload_(lpjBase64, mimeType, fileName, { category: '04_LPJ_DIVISI' });
    if (!validated.ok) return validated;
    var savedFile = saveBase64FileToVault(preWilayahId, '04_LPJ_DIVISI', fileName, lpjBase64, validated.mimeType, true, session.username);
    if (!savedFile.ok) return savedFile;
    lpjDriveUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Divisi', { id: programId });
    if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

    var wilayahId = row[COL_DIVISI.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Program kerja tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    if (session.role === 'ketua_divisi' && (!session.divisi || String(row[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
      return apiErr_('DIVISION_FORBIDDEN', 'Anda hanya dapat mengunggah LPJ untuk divisi sendiri.');
    }

    var rowStatus = String(row[COL_DIVISI.STATUS] || '').toUpperCase();
    if (rowStatus !== 'DISETUJUI' && rowStatus !== 'PELAKSANAAN') {
      return apiErr_('VALIDATION', 'LPJ tidak dapat diproses karena status program saat ini adalah ' + rowStatus + '.');
    }

    var realisasiDana = Number(payload.realisasi_dana);
    if (!isFinite(realisasiDana) || realisasiDana < 0) {
      return apiErr_('VALIDATION', 'Nominal realisasi dana wajib berupa angka non-negatif.');
    }
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var rabNominal = Number(row[COL_DIVISI.RAB_NOMINAL]) || 0;
    if (realisasiDana > rabNominal && rabNominal > 0) {
      return apiErr_('VALIDATION', 'Realisasi dana melebihi pagu RAB yang disetujui (Rp ' + rabNominal + ').');
    }
    var sisaAnggaran = rabNominal - realisasiDana;

    var updateMap = {};
    updateMap[COL_DIVISI.STATUS] = 'LPJ_SELESAI';
    updateMap[COL_DIVISI.LPJ_DRIVE_URL] = lpjDriveUrl;
    updateMap[COL_DIVISI.REALISASI_DANA] = realisasiDana;
    updateMap[COL_DIVISI.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, updateMap);

    // Hitung pencairan BKK yang benar-benar sudah APPROVED untuk program ini
    var keuRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var disbursedApproved = 0;
    for (var k = 0; k < keuRows.length; k++) {
      var kr = keuRows[k];
      if (kr[COL_KEUANGAN.TIPE] === 'KELUAR' &&
          kr[COL_KEUANGAN.STATUS_APPROVAL] === 'APPROVED' &&
          String(kr[COL_KEUANGAN.KETERANGAN] || '').indexOf('[' + programId + ']') !== -1) {
        disbursedApproved += Number(kr[COL_KEUANGAN.NOMINAL]) || 0;
      }
    }

    var refundRes = null;
    if (sisaAnggaran > 0) {
      var kantongAsal = row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
      // Always route leftover budget return through Bendahara verification so cash balance never mutates without physical confirmation.
      var refundStatus = 'VERIFIKASI_BENDAHARA';
      refundRes = recordInternalKasMasuk_(
        wilayahId,
        sisaAnggaran,
        kantongAsal,
        'Pengembalian Sisa Anggaran Divisi',
        'Pengembalian sisa dana kegiatan ' + row[COL_DIVISI.NAMA_PROGRAM] + ' [' + programId + ']',
        session.username,
        session.userId,
        undefined,
        undefined,
        refundStatus
      );
    }

    var savedProker = dbFindOne('Sheet_Divisi', { id: programId });
    var refundTrx = (refundRes && refundRes.ok && refundRes.data) ? refundRes.data.transaction : null;
    var refundVoucher = refundTrx ? refundTrx.no_voucher : null;

    logAudit(session.userId, wilayahId, 'SUBMIT_LPJ', 'Divisi', programId, {
      realisasi_dana: realisasiDana,
      sisa_anggaran: sisaAnggaran,
      refund_voucher: refundVoucher
    });

    return apiOk_({
      program: mapDivisiProgramRow_(savedProker),
      sisa_anggaran: sisaAnggaran,
      refund_transaction: refundTrx,
      refund_voucher: refundVoucher,
      message: 'LPJ program kerja berhasil diserahkan dan diverifikasi.' + (sisaAnggaran > 0 ? ' Sisa anggaran Rp ' + sisaAnggaran + ' otomatis dibukukan kembali ke kas yayasan.' : '')
    });
  }, 10000);
}
