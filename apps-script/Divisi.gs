/**
 * SIAP APII v3.2.0 Enterprise - Divisi.gs
 * Pengelolaan Program Kerja 7 Divisi Resmi (ART Pasal 16), RAB, & Pelaporan LPJ
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII) - SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023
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
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Divisi', filter, 200);
  return apiOk_({ list: rawList.map(mapDivisiProgramRow_) });
}

function handleSaveDivisiProgram_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi', 'sekretaris', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);
  var programId = (payload && payload.id) || ('PRG-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000));
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var divisiKode = String((payload && payload.divisi_kode) || session.divisi || 'dakwah').toLowerCase();
  var kantongSyariah = (payload && payload.kantong_syariah) || 'INFAQ_DAKWAH';

  if (session.role === 'ketua_divisi' && session.divisi && divisiKode !== String(session.divisi).toLowerCase()) {
    return apiErr_('DIVISION_FORBIDDEN', 'Ketua Divisi hanya dapat mengajukan program kerja untuk divisinya sendiri (' + session.divisi + ').');
  }

  var existing = dbFindOne('Sheet_Divisi', { id: programId });
  if (existing) {
    var tenantGuard = assertRecordTenantAccess_(session, existing[COL_DIVISI.WILAYAH_ID]);
    if (!tenantGuard.ok) return tenantGuard;

    if (session.role === 'ketua_divisi' && session.divisi && String(existing[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase()) {
      return apiErr_('DIVISION_FORBIDDEN', 'Anda tidak berwenang mengubah program kerja divisi lain.');
    }

    var updateMap = {};
    updateMap[COL_DIVISI.DIVISI_KODE] = divisiKode;
    if (payload.nama_program !== undefined) updateMap[COL_DIVISI.NAMA_PROGRAM] = payload.nama_program;
    if (payload.latar_belakang !== undefined) updateMap[COL_DIVISI.LATAR_BELAKANG] = payload.latar_belakang;
    if (payload.target_sasaran !== undefined) updateMap[COL_DIVISI.TARGET_SASARAN] = payload.target_sasaran;
    if (payload.rab_nominal !== undefined) updateMap[COL_DIVISI.RAB_NOMINAL] = Number(payload.rab_nominal) || 0;
    if (payload.tgl_pelaksanaan !== undefined) updateMap[COL_DIVISI.TGL_PELAKSANAAN] = payload.tgl_pelaksanaan;
    updateMap[COL_DIVISI.STATUS] = payload.status || 'AJUKAN';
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
      (payload && payload.status) || 'AJUKAN',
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
}

function handleApproveDivisiProgram_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  var row = dbFindOne('Sheet_Divisi', { id: programId });
  if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

  var tenantGuard = assertRecordTenantAccess_(session, row[COL_DIVISI.WILAYAH_ID]);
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
}

function handleRequestProkerDisbursement_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  var row = dbFindOne('Sheet_Divisi', { id: programId });
  if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

  var wilayahId = row[COL_DIVISI.WILAYAH_ID];
  var tenantGuard = assertRecordTenantAccess_(session, wilayahId);
  if (!tenantGuard.ok) return tenantGuard;

  if (session.role === 'ketua_divisi' && session.divisi && String(row[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase()) {
    return apiErr_('DIVISION_FORBIDDEN', 'Anda tidak berwenang mencairkan anggaran divisi lain.');
  }

  var statusProker = row[COL_DIVISI.STATUS];
  if (statusProker !== 'DISETUJUI' && statusProker !== 'PELAKSANAAN') {
    return apiErr_('VALIDATION', 'Pencairan hanya dapat diajukan untuk program kerja berstatus DISETUJUI (Status saat ini: ' + statusProker + ').');
  }

  var nominal = Number(payload.nominal) || Number(row[COL_DIVISI.RAB_NOMINAL]) || 0;
  if (nominal <= 0) {
    return apiErr_('VALIDATION', 'Nominal pencairan harus lebih besar dari 0.');
  }
  var bufferGuard = validateCashBufferRule_(payload.metode, nominal);
  if (!bufferGuard.ok) return bufferGuard;

  var kantong = payload.kantong_syariah || row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
  var kategori = payload.kategori || ('Pencairan Proker: ' + row[COL_DIVISI.NAMA_PROGRAM]);
  var keterangan = payload.keterangan || ('Realisasi program kerja ' + row[COL_DIVISI.NAMA_PROGRAM] + ' [' + programId + ']');

  var shariaCheck = validateShariaDisbursement(kantong, kategori, keterangan);
  if (!shariaCheck.valid) {
    return apiErr_('SHARIA_GUARD', shariaCheck.error);
  }

  var now = new Date();
  var keuId = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000);
  var draftVoucher = 'DRAFT-BKK-' + Math.floor(1000 + Math.random() * 9000);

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
    payload.bukti_url || '',
    'VERIFIKASI_BENDAHARA',
    '',
    '',
    '',
    Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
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
}

function handleSubmitDivisiLPJ_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  var preRow = dbFindOne('Sheet_Divisi', { id: programId });
  if (!preRow) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

  var lpjDriveUrl = (payload && (payload.lpj_drive_url || payload.lpj_file_id || payload.file_id)) || '';
  var lpjBase64 = payload && (payload.lpj_base64 || payload.file_base64 || payload.base64_data);
  if (lpjBase64) {
    var fileName = (payload && (payload.file_name || payload.fileName)) || ('LPJ-' + programId + '.pdf');
    var mimeType = (payload && (payload.mime_type || payload.mimeType)) || 'application/pdf';
    var validated = validateAndDecodeUpload_(lpjBase64, mimeType, fileName, { category: '04_LPJ_DIVISI' });
    if (!validated.ok) return validated;
    var savedFile = saveBase64FileToVault(preRow[COL_DIVISI.WILAYAH_ID], '04_LPJ_DIVISI', fileName, lpjBase64, validated.mimeType, true);
    if (!savedFile.ok) return savedFile;
    lpjDriveUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Divisi', { id: programId });
    if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

    var wilayahId = row[COL_DIVISI.WILAYAH_ID];
    var tenantGuard = assertRecordTenantAccess_(session, wilayahId);
    if (!tenantGuard.ok) return tenantGuard;

    if (session.role === 'ketua_divisi' && session.divisi && String(row[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase()) {
      return apiErr_('DIVISION_FORBIDDEN', 'Anda hanya dapat mengunggah LPJ untuk divisi sendiri.');
    }

    var realisasiDana = Number(payload.realisasi_dana) || 0;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var rabNominal = Number(row[COL_DIVISI.RAB_NOMINAL]) || 0;
    var sisaAnggaran = rabNominal - realisasiDana;

    var updateMap = {};
    updateMap[COL_DIVISI.STATUS] = 'LPJ_SELESAI';
    updateMap[COL_DIVISI.LPJ_DRIVE_URL] = lpjDriveUrl;
    updateMap[COL_DIVISI.REALISASI_DANA] = realisasiDana;
    updateMap[COL_DIVISI.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, updateMap);

    var refundRes = null;
    if (sisaAnggaran > 0) {
      var kantongAsal = row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
      refundRes = recordInternalKasMasuk_(
        wilayahId,
        sisaAnggaran,
        kantongAsal,
        'Pengembalian Sisa Anggaran Divisi',
        'Pengembalian sisa dana kegiatan ' + row[COL_DIVISI.NAMA_PROGRAM],
        session.username,
        session.userId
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
