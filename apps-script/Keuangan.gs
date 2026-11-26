/**
 * SIAP APII v3.2.0 Enterprise - Keuangan.gs
 * Pembukuan Kas Syar'i 4 Kantong, Alur Dual-Approval, Batas Kas Tunai & Rekonsiliasi Bulanan
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII) - SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023
 */

function mapKeuanganRow_(row) {
  return {
    id: row[COL_KEUANGAN.ID],
    wilayah_id: row[COL_KEUANGAN.WILAYAH_ID],
    no_voucher: row[COL_KEUANGAN.NO_VOUCHER],
    tipe: row[COL_KEUANGAN.TIPE],
    kantong_syariah: row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH',
    kategori: row[COL_KEUANGAN.KATEGORI],
    nominal: Number(row[COL_KEUANGAN.NOMINAL]) || 0,
    tanggal: row[COL_KEUANGAN.TANGGAL],
    keterangan: row[COL_KEUANGAN.KETERANGAN],
    bukti_url: row[COL_KEUANGAN.BUKTI_URL] || '',
    status_approval: row[COL_KEUANGAN.STATUS_APPROVAL],
    verified_bendahara_by: row[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] || '',
    approved_ketua_by: row[COL_KEUANGAN.APPROVED_KETUA_BY] || '',
    no_kwitansi: row[COL_KEUANGAN.NO_KWITANSI] || '',
    created_at: row[COL_KEUANGAN.CREATED_AT] || ''
  };
}

function computeKasBalancesForRows_(rawRows) {
  var total = { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
  var byWilayah = {};

  function ensureW(wId) {
    if (!byWilayah[wId]) {
      byWilayah[wId] = { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
    }
  }

  for (var i = 0; i < rawRows.length; i++) {
    var row = rawRows[i];
    if (row[COL_KEUANGAN.STATUS_APPROVAL] !== 'APPROVED') continue;
    var wId = row[COL_KEUANGAN.WILAYAH_ID] || 'DPP_PUSAT';
    var nominal = Number(row[COL_KEUANGAN.NOMINAL]) || 0;
    var net = (row[COL_KEUANGAN.TIPE] === 'MASUK') ? nominal : -nominal;
    var kantong = row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';

    ensureW(wId);
    total.total += net;
    byWilayah[wId].total += net;

    if (kantong === 'ZAKAT') {
      total.zakat += net;
      byWilayah[wId].zakat += net;
    } else if (kantong === 'WAKAF') {
      total.wakaf += net;
      byWilayah[wId].wakaf += net;
    } else if (kantong === 'AMIL_OPERASIONAL') {
      total.amil_operasional += net;
      byWilayah[wId].amil_operasional += net;
    } else {
      total.infaq_dakwah += net;
      byWilayah[wId].infaq_dakwah += net;
    }
  }

  return { total: total, by_wilayah: byWilayah };
}

function validateCashBufferRule_(metode, nominal) {
  var cleanMethod = String(metode || '').toUpperCase().trim();
  var limit = getCashBufferLimit_();
  if ((cleanMethod === 'TUNAI' || cleanMethod === 'CASH') && Number(nominal) > limit) {
    return apiErr_('VALIDATION', 'Aturan Cash Buffer: Transaksi tunai melebihi batas maksimal Rp ' + limit.toLocaleString('id-ID') + '. Transaksi di atas plafon wajib menggunakan TRANSFER_BANK resmi yayasan.');
  }
  return { ok: true, limit: limit };
}

function handleGetKeuanganList_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Keuangan', filter, 500);
  var computed = computeKasBalancesForRows_(rawList);
  var list = rawList.map(mapKeuanganRow_);

  return apiOk_({
    wilayah_id: targetWilayah,
    saldo: computed.total,
    list: list
  });
}

function handleGetKasBalances_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Keuangan', filter, 1000);
  var computed = computeKasBalancesForRows_(rawList);

  return apiOk_({
    wilayah_id: targetWilayah,
    balances: computed.total,
    cash_buffer_limit: getCashBufferLimit_(),
    by_wilayah: computed.by_wilayah
  });
}

function recordInternalKasMasuk_(wilayahId, nominal, kantong, kategori, keterangan, actorUsername, actorUserId, tanggal, buktiUrl) {
  return withScriptLock_(function() {
    var now = new Date();
    var numNominal = Number(nominal) || 0;
    if (numNominal <= 0) {
      return apiErr_('VALIDATION', 'Nominal kas masuk harus lebih besar dari 0.');
    }

    var seqBkm = getNextSequence(wilayahId, 'KAS_BKM');
    var padSeq = ('000' + seqBkm).slice(-3);
    var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
    var noVoucher = 'BKM-' + ym + '-' + padSeq;
    var noKwitansi = 'KW-IN-' + ym + '-' + padSeq;
    var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000);

    var rowArray = [
      id,
      wilayahId,
      noVoucher,
      'MASUK',
      kantong || 'INFAQ_DAKWAH',
      kategori || 'Infaq Dakwah Umum',
      numNominal,
      tanggal || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      keterangan || 'Penerimaan Infaq / Donasi Dakwah',
      buktiUrl || '',
      'APPROVED',
      actorUsername || 'SYSTEM',
      actorUsername || 'SYSTEM',
      noKwitansi,
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
    ];

    dbInsert('Sheet_Keuangan', rowArray);
    var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
    var balRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId }, 1000);
    var computed = computeKasBalancesForRows_(balRows);

    logAudit(actorUserId || 'SYSTEM', wilayahId, 'KAS_MASUK', 'Keuangan', id, { no_voucher: noVoucher, nominal: numNominal, kantong: kantong || 'INFAQ_DAKWAH' });

    return apiOk_({
      transaction: mapKeuanganRow_(savedRow),
      balances: computed.total,
      message: 'Kas masuk berhasil dibukukan dan kwitansi resmi siap dicetak.'
    });
  }, 10000);
}

function handleSaveKasMasuk_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);
  var numNominal = Number(payload && payload.nominal) || 0;
  var bufferGuard = validateCashBufferRule_(payload && payload.metode, numNominal);
  if (!bufferGuard.ok) return bufferGuard;

  var buktiUrl = (payload && (payload.bukti_url || payload.bukti_file_id || payload.file_id)) || '';
  if (payload && payload.bukti_base64) {
    var valUpload = validateAndDecodeUpload_(payload.bukti_base64, payload.mime_type, payload.file_name || 'bukti-kas.webp', { category: '03_BUKTI_KAS' });
    if (!valUpload.ok) return valUpload;
    var savedFile = saveBase64FileToVault(wilayahId, '03_BUKTI_KAS', payload.file_name || ('bkm-' + new Date().getTime() + '.webp'), payload.bukti_base64, valUpload.mimeType, true);
    if (!savedFile.ok) return savedFile;
    buktiUrl = savedFile.url;
  }

  return recordInternalKasMasuk_(
    wilayahId,
    numNominal,
    (payload && payload.kantong_syariah) || 'INFAQ_DAKWAH',
    (payload && payload.kategori) || 'Infaq Dakwah Umum',
    (payload && payload.keterangan) || 'Penerimaan Infaq / Donasi Dakwah',
    session.username,
    session.userId,
    payload && payload.tanggal,
    buktiUrl
  );
}

function handleAjukanKasKeluar_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);
  var now = new Date();
  var nominal = Number(payload && payload.nominal) || 0;
  if (nominal <= 0) {
    return apiErr_('VALIDATION', 'Nominal pengeluaran kas harus lebih besar dari 0.');
  }

  var bufferGuard = validateCashBufferRule_(payload && payload.metode, nominal);
  if (!bufferGuard.ok) return bufferGuard;

  var kantong = (payload && payload.kantong_syariah) || 'INFAQ_DAKWAH';
  var kategori = (payload && payload.kategori) || 'Operasional Kegiatan';
  var keterangan = (payload && payload.keterangan) || '';

  var shariaCheck = validateShariaDisbursement(kantong, kategori, keterangan);
  if (!shariaCheck.valid) {
    return apiErr_('SHARIA_GUARD', shariaCheck.error);
  }

  var buktiUrl = (payload && (payload.bukti_url || payload.bukti_file_id || payload.file_id)) || '';
  if (payload && payload.bukti_base64) {
    var valUpload = validateAndDecodeUpload_(payload.bukti_base64, payload.mime_type, payload.file_name || 'nota-bkk.webp', { category: '03_BUKTI_KAS' });
    if (!valUpload.ok) return valUpload;
    var savedFile = saveBase64FileToVault(wilayahId, '03_BUKTI_KAS', payload.file_name || ('bkk-' + new Date().getTime() + '.webp'), payload.bukti_base64, valUpload.mimeType, true);
    if (!savedFile.ok) return savedFile;
    buktiUrl = savedFile.url;
  }

  var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000);
  var draftVoucher = 'DRAFT-BKK-' + Math.floor(1000 + Math.random() * 9000);

  dbInsert('Sheet_Keuangan', [
    id,
    wilayahId,
    draftVoucher,
    'KELUAR',
    kantong,
    kategori,
    nominal,
    (payload && payload.tanggal) || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
    keterangan,
    buktiUrl,
    'VERIFIKASI_BENDAHARA',
    '',
    '',
    '',
    Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
  ]);

  var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
  logAudit(session.userId, wilayahId, 'AJUKAN_KAS_KELUAR', 'Keuangan', id, { nominal: nominal, kantong: kantong });

  return apiOk_({
    transaction: mapKeuanganRow_(savedRow),
    message: 'Permohonan kas keluar berhasil diajukan untuk verifikasi nota oleh Bendahara.'
  });
}

function handleVerifyKasBendahara_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara']);
  if (!roleGuard.ok) return roleGuard;

  var keuId = payload && (payload.keuangan_id || payload.id);
  if (!keuId) return apiErr_('VALIDATION', 'ID transaksi kas wajib diisi.');

  var row = dbFindOne('Sheet_Keuangan', { id: keuId });
  if (!row) return apiErr_('NOT_FOUND', 'Voucher kas tidak ditemukan.');

  var tenantGuard = assertRecordTenantAccess_(session, row[COL_KEUANGAN.WILAYAH_ID]);
  if (!tenantGuard.ok) return tenantGuard;

  var currentStatus = row[COL_KEUANGAN.STATUS_APPROVAL];
  if (currentStatus !== 'VERIFIKASI_BENDAHARA' && currentStatus !== 'VERIFIED_BENDAHARA') {
    return apiErr_('VALIDATION', 'Status voucher saat ini (' + currentStatus + ') tidak berada pada antrean verifikasi Bendahara.');
  }

  var isVerified = payload.is_verified !== false;
  var catatan = payload.catatan || '';
  var status = isVerified ? 'VERIFIKASI_KETUM' : 'REJECTED';

  var updateMap = {};
  updateMap[COL_KEUANGAN.STATUS_APPROVAL] = status;
  updateMap[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] = session.username;
  dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, updateMap);

  var updatedRow = dbFindOne('Sheet_Keuangan', { id: keuId });
  logAudit(session.userId, row[COL_KEUANGAN.WILAYAH_ID], 'VERIFY_KAS_BENDAHARA', 'Keuangan', keuId, { status: status, catatan: catatan });

  return apiOk_({
    transaction: mapKeuanganRow_(updatedRow),
    message: isVerified ? 'Voucher lolos verifikasi Bendahara, diteruskan ke Ketua.' : 'Pengajuan kas keluar ditolak Bendahara.'
  });
}

function handleApproveKasKetua_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var keuId = payload && (payload.keuangan_id || payload.id);
  if (!keuId) return apiErr_('VALIDATION', 'ID transaksi kas wajib diisi.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Keuangan', { id: keuId });
    if (!row) return apiErr_('NOT_FOUND', 'Voucher kas tidak ditemukan.');

    var wilayahId = row[COL_KEUANGAN.WILAYAH_ID];
    var tenantGuard = assertRecordTenantAccess_(session, wilayahId);
    if (!tenantGuard.ok) return tenantGuard;

    if (row[COL_KEUANGAN.STATUS_APPROVAL] === 'APPROVED') {
      return apiErr_('VALIDATION', 'Voucher kas ini sudah berstatus APPROVED sebelumnya.');
    }

    var isApproved = payload.is_approved !== false;
    var now = new Date();

    if (!isApproved) {
      var rejectMap = {};
      rejectMap[COL_KEUANGAN.STATUS_APPROVAL] = 'REJECTED';
      rejectMap[COL_KEUANGAN.APPROVED_KETUA_BY] = session.username;
      dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, rejectMap);
      var rejectedRow = dbFindOne('Sheet_Keuangan', { id: keuId });
      logAudit(session.userId, wilayahId, 'REJECT_KAS_KETUA', 'Keuangan', keuId, { reason: payload.catatan || '' });
      return apiOk_({
        transaction: mapKeuanganRow_(rejectedRow),
        message: 'Pencairan kas ditolak oleh Ketua.'
      });
    }

    var shariaCheck = validateShariaDisbursement(
      row[COL_KEUANGAN.KANTONG_SYARIAH],
      row[COL_KEUANGAN.KATEGORI],
      row[COL_KEUANGAN.KETERANGAN]
    );
    if (!shariaCheck.valid) {
      return apiErr_('SHARIA_GUARD', shariaCheck.error);
    }

    var seqBkk = getNextSequence(wilayahId, 'KAS_BKK');
    var padSeq = ('000' + seqBkk).slice(-3);
    var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
    var noVoucherResmi = 'BKK-' + ym + '-' + padSeq;
    var noKwitansi = 'KW-OUT-' + ym + '-' + padSeq;

    var approveMap = {};
    approveMap[COL_KEUANGAN.NO_VOUCHER] = noVoucherResmi;
    approveMap[COL_KEUANGAN.STATUS_APPROVAL] = 'APPROVED';
    approveMap[COL_KEUANGAN.APPROVED_KETUA_BY] = session.username;
    approveMap[COL_KEUANGAN.NO_KWITANSI] = noKwitansi;
    dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, approveMap);

    var approvedRow = dbFindOne('Sheet_Keuangan', { id: keuId });
    var balRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId }, 1000);
    var computed = computeKasBalancesForRows_(balRows);

    logAudit(session.userId, wilayahId, 'APPROVE_KAS_KETUA', 'Keuangan', keuId, { no_voucher: noVoucherResmi, no_kwitansi: noKwitansi });
    return apiOk_({
      transaction: mapKeuanganRow_(approvedRow),
      balances: computed.total,
      message: 'Pengeluaran kas telah disahkan resmi oleh Ketua. Saldo buku kas terpotong dan kwitansi dual-slip siap dicetak.'
    });
  }, 10000);
}

function handleGenerateMonthlyClosing_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);
  var keuRes = handleGetKeuanganList_(session, { wilayah_id: wilayahId });
  var keuData = keuRes.ok ? keuRes.data : { saldo: {}, list: [] };

  var closingReport = {
    wilayah_id: wilayahId,
    periode_bulan: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'MMMM yyyy'),
    saldo_akhir: keuData.saldo,
    total_mutasi: keuData.list.length,
    generated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
    generated_by: session.username
  };

  logAudit(session.userId, wilayahId, 'MONTHLY_CLOSING_GENERATED', 'Keuangan', 'CLOSING-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM'), closingReport);
  return apiOk_({
    closing_report: closingReport,
    message: 'Laporan rekonsiliasi kas bulanan berhasil digenerate untuk Dewan Pengawas.'
  });
}
