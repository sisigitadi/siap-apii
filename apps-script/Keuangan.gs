/**
 * SIAP APII v3.3.1 Enterprise - Keuangan.gs
 * Pembukuan Kas Syar'i 4 Kantong, Alur Dual-Approval, Batas Kas Tunai & Rekonsiliasi Bulanan
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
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
    created_at: row[COL_KEUANGAN.CREATED_AT] || '',
    created_by: row[COL_KEUANGAN.CREATED_BY] || ''
  };
}

function validateExpectedKasState_(row, payload) {
  if (!payload) return { ok: true };
  var checks = [
    ['expected_status', COL_KEUANGAN.STATUS_APPROVAL],
    ['expected_nominal', COL_KEUANGAN.NOMINAL],
    ['expected_wilayah_id', COL_KEUANGAN.WILAYAH_ID]
  ];
  for (var i = 0; i < checks.length; i++) {
    var key = checks[i][0];
    var col = checks[i][1];
    if (payload[key] === undefined || payload[key] === null || payload[key] === '') continue;
    var same = key === 'expected_nominal'
      ? Number(payload[key]) === Number(row[col] || 0)
      : String(payload[key]) === String(row[col] || '');
    if (!same) return apiErr_('STALE_RECORD', 'Transaksi berubah setelah konfirmasi dibuka. Muat ulang data sebelum memutuskan.');
  }
  return { ok: true };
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
  if (cleanMethod && ['TUNAI', 'CASH', 'TRANSFER', 'TRANSFER_BANK', 'QRIS', 'VA', 'GIRO'].indexOf(cleanMethod) === -1) {
    return apiErr_('VALIDATION', 'Metode pembayaran "' + metode + '" tidak dikenali. Gunakan TUNAI atau TRANSFER_BANK.');
  }
  if ((cleanMethod === 'TUNAI' || cleanMethod === 'CASH') && Number(nominal) > limit) {
    return apiErr_('VALIDATION', 'Aturan Cash Buffer: Transaksi tunai melebihi batas maksimal Rp ' + limit.toLocaleString('id-ID') + '. Transaksi di atas plafon wajib menggunakan TRANSFER_BANK resmi yayasan.');
  }
  return { ok: true, limit: limit };
}

function handleGetKeuanganList_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Keuangan', filter);
  var computed = computeKasBalancesForRows_(rawList);
  var list = rawList.map(mapKeuanganRow_);

  return apiOk_({
    wilayah_id: targetWilayah,
    saldo: computed.total,
    list: list
  });
}

function handleGetKasBalances_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Keuangan', filter);
  var computed = computeKasBalancesForRows_(rawList);

  return apiOk_({
    wilayah_id: targetWilayah,
    balances: computed.total,
    cash_buffer_limit: getCashBufferLimit_(),
    by_wilayah: computed.by_wilayah
  });
}

function recordInternalKasMasuk_(wilayahId, nominal, kantong, kategori, keterangan, actorUsername, actorUserId, tanggal, buktiUrl, statusOverride) {
  return withScriptLock_(function() {
    var now = new Date();
    var numNominal = Number(nominal) || 0;
    if (!isFinite(numNominal) || numNominal <= 0) {
      return apiErr_('VALIDATION', 'Nominal kas masuk harus lebih besar dari 0.');
    }

    var seqBkm = getNextSequence(wilayahId, 'KAS_BKM');
    var padSeq = kasSequenceLabel_(wilayahId, seqBkm);
    var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
    var noVoucher = 'BKM-' + ym + '-' + padSeq;
    var finalStatus = statusOverride === 'VERIFIKASI_BENDAHARA' ? 'VERIFIKASI_BENDAHARA' : 'APPROVED';
    var noKwitansi = finalStatus === 'APPROVED' ? ('KW-IN-' + ym + '-' + padSeq) : '';
    var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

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
      sanitizeSafeUrl_(buktiUrl || ''),
      finalStatus,
      finalStatus === 'APPROVED' ? (actorUsername || 'SYSTEM') : '',
      finalStatus === 'APPROVED' ? (actorUsername || 'SYSTEM') : '',
      noKwitansi,
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      actorUsername || 'SYSTEM'
    ];

    dbInsert('Sheet_Keuangan', rowArray);
    var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
    var balRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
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

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var numNominal = Number(payload && payload.nominal) || 0;
  if (!isFinite(numNominal) || numNominal <= 0) {
    return apiErr_('VALIDATION', 'Nominal kas masuk harus lebih besar dari 0.');
  }
  var bufferGuard = validateCashBufferRule_(payload && payload.metode, numNominal);
  if (!bufferGuard.ok) return bufferGuard;

  var buktiUrl = sanitizeSafeUrl_(payload && (payload.bukti_url || payload.bukti_file_id || payload.file_id));
  if (payload && payload.bukti_base64) {
    var valUpload = validateAndDecodeUpload_(payload.bukti_base64, payload.mime_type, payload.file_name || 'bukti-kas.webp', { category: '03_BUKTI_KAS' });
    if (!valUpload.ok) return valUpload;
    var savedFile = saveBase64FileToVault(wilayahId, '03_BUKTI_KAS', payload.file_name || ('bkm-' + new Date().getTime() + '.webp'), payload.bukti_base64, valUpload.mimeType, true, session.username);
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

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  var nominal = Number(payload && payload.nominal) || 0;
  if (!isFinite(nominal) || nominal <= 0) {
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

  var buktiUrl = sanitizeSafeUrl_(payload && (payload.bukti_url || payload.bukti_file_id || payload.file_id));
  if (payload && payload.bukti_base64) {
    var valUpload = validateAndDecodeUpload_(payload.bukti_base64, payload.mime_type, payload.file_name || 'nota-bkk.webp', { category: '03_BUKTI_KAS' });
    if (!valUpload.ok) return valUpload;
    var savedFile = saveBase64FileToVault(wilayahId, '03_BUKTI_KAS', payload.file_name || ('bkk-' + new Date().getTime() + '.webp'), payload.bukti_base64, valUpload.mimeType, true, session.username);
    if (!savedFile.ok) return savedFile;
    buktiUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var now = new Date();
    var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var draftVoucher = 'DRAFT-BKK-' + Utilities.getUuid().substring(0, 6).toUpperCase();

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
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      session.username
    ]);

    var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
    logAudit(session.userId, wilayahId, 'AJUKAN_KAS_KELUAR', 'Keuangan', id, { nominal: nominal, kantong: kantong });

    return apiOk_({
      transaction: mapKeuanganRow_(savedRow),
      message: 'Permohonan kas keluar berhasil diajukan untuk verifikasi nota oleh Bendahara.'
    });
  }, 10000);
}

function paymentDecisionEvents_(id) {
  return dbFind('Sheet_PaymentDecisions', { wilayah_id: id }).map(function(row) {
    var event = JSON.parse(row[3]);
    if (event.wilayah_id !== id || event.id !== row[1] || event.version !== Number(row[2])) throw new Error('Tujuan dana perlu direkonsiliasi.');
    return event;
  });
}

function handlePaymentRegistry_(session, payload, readOnly) {
  var guard = assertAllowedRoles_(session, ['ketua', 'bendahara']);
  if (!guard.ok) return guard;
  if (typeof SIAP_SYNTHETIC_RUNTIME === 'undefined' || SIAP_SYNTHETIC_RUNTIME !== true) return apiErr_('POLICY_PENDING', 'Simulasi lokal saja. Penetapan O05 dan O08 masih diperlukan.');
  var id = session.wilayahId;
  if (!id || id !== payload.wilayah_id) return apiErr_('FORBIDDEN_TENANT', 'Pilih wilayah mandat aktif.');
  return withScriptLock_(function() {
    if (!isWilayahPortalOpen_(id)) return apiErr_('PORTAL_CLOSED', 'Portal wilayah tidak aktif.');
    var input = readOnly ? { action_type: 'LIST', wilayah_id: id } : payload;
    var result = PaymentDestinations.process(wilayahActor_(session), input, paymentDecisionEvents_(id), 'PAY-' + Utilities.getUuid());
    if (!result.ok || !result.data.event) return result;
    var event = result.data.event;
    dbInsert('Sheet_PaymentDecisions', [id, event.id, event.version, JSON.stringify(event)]);
    logAudit(session.userId, id, 'DESTINATION_' + event.status, 'PaymentDestination', event.id, { version: event.version });
    return apiOk_(result.data);
  }, 10000);
}

function kasSequenceLabel_(wilayahId, sequence) {
  if (!wilayahId || !Number.isSafeInteger(sequence) || sequence < 1) throw new Error('Urutan kas tidak valid.');
  return (wilayahId === 'DPP_PUSAT' ? '' : wilayahId + '-') + String(sequence).padStart(3, '0');
}

function isOpenDonationCause_(row, wilayahId) {
  if (!row || row[COL_CAUSES.WILAYAH_ID] !== wilayahId || String(row[COL_CAUSES.STATUS]).toUpperCase() !== 'AKTIF') return false;
  var end = row[COL_CAUSES.EXPIRES_AT];
  if (!end) return true;
  // A date without a time is inclusive through the end of that WIB day.
  var date = String(end).trim().replace(/^(\d{2})-(\d{2})-(\d{4})$/, '$3-$2-$1');
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) date += 'T23:59:59.999+07:00';
  return new Date(date).getTime() >= Date.now();
}

function hasDonationBank_(wilayahId, destinationId) {
  var accounts = dbFind('Sheet_Accounts', { wilayah_id: wilayahId }) || [];
  return accounts.some(function(account) {
    return (!destinationId || account[COL_ACCOUNTS.ID] === destinationId) &&
      isTrueFlag_(account[COL_ACCOUNTS.IS_ACTIVE]) && String(account[COL_ACCOUNTS.TIPE_AKUN]).trim().toUpperCase() === 'BANK';
  }) || PaymentDestinations.published(paymentDecisionEvents_(wilayahId)).some(function(account) {
    return destinationId === account.id && account.tipe_akun === 'BANK';
  });
}

function handleSubmitPublicDonationIntent_(payload) {
  if (!payload) {
    return apiErr_('VALIDATION', 'Data konfirmasi donasi wajib diisi.');
  }
  var nominal = Number(payload.nominal) || 0;
  if (!Number.isSafeInteger(nominal) || nominal <= 0) {
    return apiErr_('VALIDATION', 'Nominal donasi harus berupa rupiah bulat positif.');
  }
  var donorName = String(payload.donor_name || payload.nama_donatur || payload.nama || '').trim();
  if (!donorName) {
    return apiErr_('VALIDATION', 'Nama donatur wajib diisi.');
  }

  var wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim();
  var wilRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilRow || !isTrueFlag_(wilRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah tujuan donasi "' + wilayahId + '" tidak terdaftar atau nonaktif.');
  }
  var publicConfig = getPublicPortalConfig_(wilayahId);
  if (!publicConfig.show_donasi) return apiErr_('FEATURE_DISABLED', 'Layanan donasi untuk wilayah ini sedang tidak tersedia.');
  if (publicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Penerimaan donasi publik wilayah ini sedang ditutup.');
  var validWallets = ['ZAKAT', 'INFAQ_DAKWAH', 'WAKAF', 'AMIL_OPERASIONAL'];
  var kantong = String(payload.kantong_syariah || 'INFAQ_DAKWAH').trim().toUpperCase();
  if (validWallets.indexOf(kantong) === -1) {
    return apiErr_('VALIDATION', 'Pos kantong syariah "' + kantong + '" tidak valid.');
  }

  var causeId = String(payload.cause_id || '').trim();
  if (causeId && !/^[A-Za-z0-9_-]+$/.test(causeId)) return apiErr_('CAUSE_UNAVAILABLE', 'Kode program tidak valid.');
  var catatan = String(payload.catatan || '').trim().replace(/\[(?:CAUSE:)?[A-Za-z0-9_-]+\]/gi, '');
  var idempotencyRef = String(payload.inv_id || '').trim();
  if (idempotencyRef.length > 120) return apiErr_('VALIDATION', 'Referensi donasi terlalu panjang.');

  return withScriptLock_(function() {
    var now = new Date();
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
    if (causeId) {
      var causePre = dbFindOne('Sheet_Causes', { id: causeId });
      if (!isOpenDonationCause_(causePre, wilayahId)) {
        return apiErr_('CAUSE_UNAVAILABLE', 'Program donasi tidak ditemukan, tidak aktif, atau berada di wilayah lain.');
      }
    }
    var destinationId = String(payload.destination_id || '').trim();
    var currentConfig = getPublicPortalConfig_(wilayahId);
    if (!currentConfig.show_donasi || currentConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Layanan donasi sedang ditutup.');
    if (!hasDonationBank_(wilayahId, destinationId)) return apiErr_('PAYMENT_DESTINATION_UNAVAILABLE', 'Rekening donasi tidak tersedia di wilayah ini.');
    var kategori = causeId ? ('Donasi Publik Program [' + causeId + ']') : 'Donasi Publik Portal';
    var keterangan = (destinationId ? '[DEST:' + destinationId + '] ' : '') + 'Donasi Publik a.n. ' + donorName + (causeId ? (' [CAUSE:' + causeId + ']') : '') + (catatan ? (' - ' + catatan) : '');
    var noVoucher = idempotencyRef
      ? 'PUB-DON-' + sha256Hex_(wilayahId + '|' + idempotencyRef).substring(0, 24).toUpperCase()
      : 'PUB-DON-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd') + '-' + uid;

    if (idempotencyRef) {
      var prior = dbFindOne('Sheet_Keuangan', { no_voucher: noVoucher });
      if (prior) {
        var sameIntent = Number(prior[COL_KEUANGAN.NOMINAL]) === nominal &&
          String(prior[COL_KEUANGAN.WILAYAH_ID] || '') === wilayahId &&
          String(prior[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH') === kantong &&
          String(prior[COL_KEUANGAN.KATEGORI] || '') === kategori &&
          String(prior[COL_KEUANGAN.KETERANGAN] || '') === keterangan &&
          String(prior[COL_KEUANGAN.CREATED_BY] || '').toUpperCase() === 'PUBLIK';
        if (!sameIntent) return apiErr_('IDEMPOTENCY_CONFLICT', 'Referensi donasi sudah digunakan untuk nominal atau isi yang berbeda.');
        return apiOk_({
          transaction: mapKeuanganRow_(prior),
          no_voucher: prior[COL_KEUANGAN.NO_VOUCHER],
          message: 'Konfirmasi donasi ini sudah tercatat dan dikembalikan tanpa membuat transaksi baru.'
        });
      }
    }

    dbInsert('Sheet_Keuangan', [
      id,
      wilayahId,
      noVoucher,
      'MASUK',
      kantong,
      kategori,
      nominal,
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      keterangan,
      '',
      'VERIFIKASI_BENDAHARA',
      '',
      '',
      '',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      'PUBLIK'
    ]);

    var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
    logAudit('PUBLIC_DONOR', wilayahId, 'SUBMIT_PUBLIC_DONATION_INTENT', 'Keuangan', id, {
      no_voucher: noVoucher,
      nominal: nominal,
      kantong: kantong,
      cause_id: causeId
    });

    return apiOk_({
      transaction: mapKeuanganRow_(savedRow),
      no_voucher: savedRow[COL_KEUANGAN.NO_VOUCHER],
      message: 'Konfirmasi donasi Anda telah masuk ke antrean verifikasi Bendahara wilayah.'
    });
  }, 10000);
}

function handleVerifyKasBendahara_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara']);
  if (!roleGuard.ok) return roleGuard;

  var keuId = payload && (payload.keuangan_id || payload.id);
  if (!keuId) return apiErr_('VALIDATION', 'ID transaksi kas wajib diisi.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Keuangan', { id: keuId });
    if (!row) return apiErr_('NOT_FOUND', 'Voucher kas tidak ditemukan.');

    var wilayahId = row[COL_KEUANGAN.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Voucher kas tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var expectedState = validateExpectedKasState_(row, payload);
    if (!expectedState.ok) return expectedState;

    var currentStatus = row[COL_KEUANGAN.STATUS_APPROVAL];
    if (currentStatus !== 'VERIFIKASI_BENDAHARA') {
      return apiErr_('VALIDATION', 'Status voucher saat ini (' + currentStatus + ') tidak berada pada antrean verifikasi Bendahara.');
    }

    var submitter = String(row[COL_KEUANGAN.CREATED_BY] || '').trim();
    if (session.role !== 'superadmin' && submitter && submitter === session.username) {
      return apiErr_('FORBIDDEN_ROLE', 'Pemisahan Tugas (SoD): Pengaju transaksi kas tidak dapat memverifikasi pengajuannya sendiri.');
    }

    var isVerified = payload.is_verified !== false;
    var catatan = payload.catatan || '';
    var isPublicInbound = (row[COL_KEUANGAN.TIPE] === 'MASUK' && submitter.toUpperCase() === 'PUBLIK');

    if (isPublicInbound && (session.role !== 'bendahara' || session.wilayahId !== wilayahId)) {
      return apiErr_('FORBIDDEN_ROLE', 'Hanya Bendahara wilayah penerima yang dapat mencocokkan donasi.');
    }
    if (isVerified && isPublicInbound) {
      // The server owns the category. Free text and the review form cannot redirect funds.
      var category = String(row[COL_KEUANGAN.KATEGORI] || '');
      var match = category.match(/^Donasi Publik Program \[([A-Za-z0-9_-]+)\]$/);
      var targetCauseId = match ? match[1] : '';
      if ((!match && category !== 'Donasi Publik Portal') || (payload.cause_id && payload.cause_id !== targetCauseId)) {
        return apiErr_('CAUSE_UNAVAILABLE', 'Tujuan program perlu direkonsiliasi.');
      }
      var dest = String(row[COL_KEUANGAN.KETERANGAN] || '').match(/^\[DEST:([^\]]+)\] /);
      if (dest && !hasDonationBank_(wilayahId, dest[1])) {
        return apiErr_('PAYMENT_DESTINATION_UNAVAILABLE', 'Rekening berubah. Tinjau mutasi secara terpisah.');
      }
      var amount = Number(row[COL_KEUANGAN.NOMINAL]);
      if (!Number.isSafeInteger(amount) || amount <= 0) return apiErr_('VALIDATION', 'Periksa nominal donasi.');
      if (targetCauseId) {
        var causeRow = dbFindOne('Sheet_Causes', { id: targetCauseId });
        if (!isOpenDonationCause_(causeRow, wilayahId)) return apiErr_('CAUSE_UNAVAILABLE', 'Program telah berubah. Tinjau mutasi secara terpisah.');
        var nextCollected = Number(causeRow[COL_CAUSES.TERKUMPUL_NOMINAL] || 0) + amount;
        if (!Number.isSafeInteger(nextCollected)) return apiErr_('VALIDATION', 'Periksa jumlah donasi program.');
      }
      var now = new Date();
      var seqBkm = getNextSequence(wilayahId, 'KAS_BKM');
      var padSeq = kasSequenceLabel_(wilayahId, seqBkm);
      var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
      var noKwitansi = 'KW/BKM/' + ym + '/' + padSeq;
      var existingVoucher = String(row[COL_KEUANGAN.NO_VOUCHER] || '').trim();
      var finalVoucher = existingVoucher || ('BKM-' + ym + '-' + padSeq);

      var pubUpdate = {};
      pubUpdate[COL_KEUANGAN.NO_VOUCHER] = finalVoucher;
      pubUpdate[COL_KEUANGAN.STATUS_APPROVAL] = 'APPROVED';
      pubUpdate[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] = session.username;
      pubUpdate[COL_KEUANGAN.APPROVED_KETUA_BY] = 'Otomatis BKM Terverifikasi';
      pubUpdate[COL_KEUANGAN.NO_KWITANSI] = noKwitansi;
      dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, pubUpdate);

      if (targetCauseId) {
        dbUpdate('Sheet_Causes', COL_CAUSES.ID, targetCauseId, { terkumpul_nominal: nextCollected });
      }

      var verifiedPubRow = dbFindOne('Sheet_Keuangan', { id: keuId });
      var pubBalRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
      var pubComputed = computeKasBalancesForRows_(pubBalRows);

      logAudit(session.userId, wilayahId, 'VERIFY_PUBLIC_DONATION_BKM', 'Keuangan', keuId, {
        no_voucher: finalVoucher,
        no_kwitansi: noKwitansi,
        nominal: Number(row[COL_KEUANGAN.NOMINAL]) || 0,
        catatan: catatan
      });

      return apiOk_({
        transaction: mapKeuanganRow_(verifiedPubRow),
        balances: pubComputed.total,
        message: 'Mutasi donasi publik terverifikasi. Kwitansi resmi ' + noKwitansi + ' telah diterbitkan dan saldo kas diperbarui.'
      });
    }

    var status = isVerified ? 'VERIFIKASI_KETUM' : 'REJECTED';
    var updateMap = {};
    updateMap[COL_KEUANGAN.STATUS_APPROVAL] = status;
    updateMap[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] = session.username;
    dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, updateMap);

    var updatedRow = dbFindOne('Sheet_Keuangan', { id: keuId });
    logAudit(session.userId, wilayahId, 'VERIFY_KAS_BENDAHARA', 'Keuangan', keuId, { status: status, catatan: catatan });

    return apiOk_({
      transaction: mapKeuanganRow_(updatedRow),
      message: isVerified ? 'Voucher lolos verifikasi Bendahara, diteruskan ke Ketua.' : 'Pengajuan kas keluar ditolak Bendahara.'
    });
  }, 10000);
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
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Voucher kas tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var expectedState = validateExpectedKasState_(row, payload);
    if (!expectedState.ok) return expectedState;

    var currentStatus = row[COL_KEUANGAN.STATUS_APPROVAL];
    if (currentStatus === 'APPROVED') {
      return apiErr_('VALIDATION', 'Voucher kas ini sudah berstatus APPROVED sebelumnya.');
    }
    if (currentStatus !== 'VERIFIKASI_KETUM' && currentStatus !== 'VERIFIED_BENDAHARA') {
      return apiErr_('VALIDATION', 'Pengesahan Ketua wajib melewati verifikasi Bendahara terlebih dahulu (Status saat ini: ' + currentStatus + ').');
    }

    var submitter = String(row[COL_KEUANGAN.CREATED_BY] || '').trim();
    var verifier = String(row[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] || '').trim();
    if (session.role !== 'superadmin' && ((submitter && submitter === session.username) || (verifier && verifier === session.username))) {
      return apiErr_('FORBIDDEN_ROLE', 'Pemisahan Tugas (SoD): Pengaju atau verifikator Bendahara tidak dapat mengesahkan pencairan kas yang sama.');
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

    var keluarNominal = Number(row[COL_KEUANGAN.NOMINAL]) || 0;
    var keluarKantong = String(row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH').toUpperCase();
    var preBalRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var preComputed = computeKasBalancesForRows_(preBalRows);
    var balKeyMap = {
      ZAKAT: 'zakat',
      INFAQ_DAKWAH: 'infaq_dakwah',
      WAKAF: 'wakaf',
      AMIL_OPERASIONAL: 'amil_operasional'
    };
    var walletKey = balKeyMap[keluarKantong] || 'infaq_dakwah';
    var currentWalletBal = (preComputed && preComputed.total && preComputed.total[walletKey]) || 0;
    if (keluarNominal > currentWalletBal) {
      return apiErr_('VALIDATION', 'Saldo kantong ' + keluarKantong + ' wilayah "' + wilayahId + '" tidak mencukupi untuk pencairan Rp ' + keluarNominal + ' (Saldo tersedia: Rp ' + currentWalletBal + ').');
    }

    var seqBkk = getNextSequence(wilayahId, 'KAS_BKK');
    var padSeq = kasSequenceLabel_(wilayahId, seqBkk);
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
    var balRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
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

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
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
