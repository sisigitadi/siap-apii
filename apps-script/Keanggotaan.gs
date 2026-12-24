/**
 * SIAP APII v3.3.0 Enterprise - Keanggotaan.gs
 * Registrasi Anggota Nasional 100% Bebas Biaya, Unggahan KTP/Pasfoto Privat, NIA Otomatis & KTA CR80
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function maskNikValue_(raw) {
  var s = String(raw || '');
  return s.length >= 8 ? s.substring(0, 4) + '********' + s.slice(-4) : s;
}

function normalizePhoneDigits_(phone) {
  var digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.indexOf('08') === 0) return '62' + digits.substring(1);
  if (digits.indexOf('0') === 0) return '62' + digits.substring(1);
  return digits;
}

function isPendaftarOwnedBySession_(pendaftarRow, session) {
  if (!pendaftarRow || !session) return false;
  var userRow = session.userRow || dbFindOne('Sheet_Users', { user_id: session.userId });
  var sessEmail = String((userRow && userRow[COL_USERS.EMAIL]) || '').trim().toLowerCase();
  var sessPhone = normalizePhoneDigits_(userRow ? userRow[COL_USERS.PHONE] : '');

  var recEmail = String(pendaftarRow[COL_PENDAFTAR.EMAIL] || '').trim().toLowerCase();
  var recPhone = normalizePhoneDigits_(pendaftarRow[COL_PENDAFTAR.NO_WA] || '');

  if (sessEmail && recEmail && sessEmail === recEmail) return true;
  if (sessPhone && recPhone && sessPhone === recPhone) return true;
  return false;
}

function mapPendaftarRow_(row) {
  var ktpUrl = row[COL_PENDAFTAR.KTP_WATERMARK_URL] || '';
  var pasfotoUrl = row[COL_PENDAFTAR.PASFOTO_URL] || '';
  return {
    id: row[COL_PENDAFTAR.ID],
    wilayah_id: row[COL_PENDAFTAR.WILAYAH_ID],
    nik_masked: maskNikValue_(row[COL_PENDAFTAR.NIK]),
    nama: row[COL_PENDAFTAR.NAMA],
    tempat_lahir: row[COL_PENDAFTAR.TEMPAT_LAHIR] || '',
    tgl_lahir: row[COL_PENDAFTAR.TGL_LAHIR] || '',
    gender: row[COL_PENDAFTAR.GENDER] || '',
    alamat: row[COL_PENDAFTAR.ALAMAT] || '',
    no_wa: row[COL_PENDAFTAR.NO_WA] || '',
    email: row[COL_PENDAFTAR.EMAIL] || '',
    divisi_minat: row[COL_PENDAFTAR.DIVISI_MINAT] || '',
    ktp_watermark_url: ktpUrl,
    ktp_file_id: extractDriveFileId_(ktpUrl),
    pasfoto_url: pasfotoUrl,
    pasfoto_file_id: extractDriveFileId_(pasfotoUrl),
    status: row[COL_PENDAFTAR.STATUS],
    verified_sekretaris_at: row[COL_PENDAFTAR.VERIFIED_SEKRETARIS_AT] || '',
    approved_ketua_at: row[COL_PENDAFTAR.APPROVED_KETUA_AT] || '',
    nia_assigned: row[COL_PENDAFTAR.NIA_ASSIGNED] || '',
    pdp_consent_accepted: isTrueFlag_(row[COL_PENDAFTAR.PDP_CONSENT_ACCEPTED]),
    pdp_consent_at: row[COL_PENDAFTAR.PDP_CONSENT_AT] || '',
    pdp_consent_version: row[COL_PENDAFTAR.PDP_CONSENT_VERSION] || ''
  };
}

function mapKtaRow_(row) {
  var driveUrl = row[COL_KTA_NASIONAL.KTA_DRIVE_URL] || '';
  return {
    nia: row[COL_KTA_NASIONAL.NIA],
    wilayah_id: row[COL_KTA_NASIONAL.WILAYAH_ID],
    pendaftar_id: row[COL_KTA_NASIONAL.PENDAFTAR_ID],
    nama_lengkap: row[COL_KTA_NASIONAL.NAMA_LENGKAP],
    tingkat_lisensi: row[COL_KTA_NASIONAL.TINGKAT_LISENSI],
    tgl_terbit: row[COL_KTA_NASIONAL.TGL_TERBIT],
    tgl_kedaluwarsa: row[COL_KTA_NASIONAL.TGL_KEDALUWARSA],
    kode_etik_versi: row[COL_KTA_NASIONAL.KODE_ETIK_VERSI],
    kta_drive_url: driveUrl,
    kta_file_id: extractDriveFileId_(driveUrl),
    qr_verify_url: row[COL_KTA_NASIONAL.QR_VERIFY_URL] || '',
    is_active: isTrueFlag_(row[COL_KTA_NASIONAL.IS_ACTIVE])
  };
}

function handleRegisterMember_(payload) {
  var requestedWilayah = String((payload && payload.wilayah_id) || 'DPW_JABO').trim();
  var pubCfg = getPublicPortalConfig_(requestedWilayah);
  if (pubCfg.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Pendaftaran publik wilayah ini sedang ditutup.');
  if (!pubCfg.show_daftar) {
    return apiErr_('FEATURE_DISABLED', 'Pendaftaran KTA sedang tidak tersedia.');
  }
  if (pubCfg.kta_status === 'PENDING') {
    return apiErr_('REGISTRATION_PENDING', pubCfg.kta_message || 'Pendaftaran KTA sedang ditunda sementara.');
  }
  if (pubCfg.kta_status === 'TUTUP') {
    return apiErr_('REGISTRATION_CLOSED', pubCfg.kta_message || 'Pendaftaran KTA saat ini ditutup.');
  }
  if (!payload || !payload.nama || !payload.nik || !payload.no_wa) {
    return apiErr_('VALIDATION', 'Nama lengkap, NIK, dan nomor WhatsApp wajib diisi.');
  }
  var cleanNik = String(payload.nik || '').replace(/\s+/g, '');
  if (!/^\d{16}$/.test(cleanNik)) {
    return apiErr_('VALIDATION', 'NIK wajib terdiri dari tepat 16 digit angka.');
  }
  payload.nik = cleanNik;
  if (payload.pdp_consent_accepted !== true) {
    return apiErr_('VALIDATION', 'Persetujuan pemrosesan data pribadi sesuai UU PDP No. 27/2022 wajib dicentang (pdp_consent_accepted).');
  }

  var wilayahId = requestedWilayah;
  var wilRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilRow || !isTrueFlag_(wilRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah pendaftaran "' + wilayahId + '" tidak terdaftar atau tidak aktif.');
  }

  var ktpBase64 = payload.ktp_base64 || payload.ktp_watermark_base64;
  var ktpName = payload.ktp_file_name || ('ktp-' + new Date().getTime() + '.webp');
  var ktpVal = null;
  if (ktpBase64) {
    var ktpMime = payload.ktp_mime_type || 'image/webp';
    ktpVal = validateAndDecodeUpload_(ktpBase64, ktpMime, ktpName, { category: '05_BERKAS_KTA', isKtp: true });
    if (!ktpVal.ok) return ktpVal;
  }

  var pasfotoBase64 = payload.pasfoto_base64;
  var fotoName = payload.pasfoto_file_name || ('pasfoto-' + new Date().getTime() + '.webp');
  var fotoVal = null;
  if (pasfotoBase64) {
    var fotoMime = payload.pasfoto_mime_type || 'image/webp';
    fotoVal = validateAndDecodeUpload_(pasfotoBase64, fotoMime, fotoName, { category: '05_BERKAS_KTA', isKtp: false });
    if (!fotoVal.ok) return fotoVal;
  }

  return withScriptLock_(function() {
    var existingNik = dbFindOne('Sheet_Pendaftar', { nik: payload.nik });
    if (existingNik) {
      return apiErr_('VALIDATION', 'NIK ' + maskNikValue_(payload.nik) + ' sudah terdaftar di sistem keanggotaan APII.');
    }

    var ktpUrl = sanitizeSafeUrl_(payload.ktp_watermark_url);
    if (ktpBase64 && ktpVal) {
      var ktpSaved = saveBase64FileToVault(wilayahId, '05_BERKAS_KTA', ktpName, ktpBase64, ktpVal.mimeType, true, payload.nama);
      if (!ktpSaved.ok) return ktpSaved;
      ktpUrl = ktpSaved.url;
    }

    var pasfotoUrl = sanitizeSafeUrl_(payload.pasfoto_url);
    if (pasfotoBase64 && fotoVal) {
      var fotoSaved = saveBase64FileToVault(wilayahId, '05_BERKAS_KTA', fotoName, pasfotoBase64, fotoVal.mimeType, true, payload.nama);
      if (!fotoSaved.ok) return fotoSaved;
      pasfotoUrl = fotoSaved.url;
    }

    var now = new Date();
    var consentAt = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var consentVersion = 'v1.0';
    var pendaftarId = 'REG-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Pendaftar', [
      pendaftarId,
      wilayahId,
      payload.nik,
      payload.nama,
      payload.tempat_lahir || '',
      payload.tgl_lahir || '',
      payload.gender || 'Laki-laki',
      payload.alamat || '',
      payload.no_wa,
      payload.email || '',
      payload.divisi_minat || 'dakwah',
      ktpUrl,
      pasfotoUrl,
      'MENUNGGU_VERIFIKASI',
      '',
      '',
      '',
      'TRUE',
      consentAt,
      consentVersion
    ]);

    var savedRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    logAudit('PUBLIC_APPLICANT', wilayahId, 'REGISTER_MEMBER', 'Pendaftar', pendaftarId, {
      pdp_consent_accepted: true,
      pdp_consent_at: consentAt,
      pdp_consent_version: consentVersion
    });

    return apiOk_({
      pendaftar: mapPendaftarRow_(savedRow),
      message: 'Pendaftaran anggota berhasil dikirimkan. Berkas Anda akan diverifikasi oleh Sekretariat Wilayah secara selektif.'
    });
  }, 10000);
}

function handleGetPendaftarList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  if (session && session.role === 'anggota_divisi') {
    var allRows = dbFind('Sheet_Pendaftar', null);
    var ownList = [];
    for (var j = 0; j < allRows.length; j++) {
      var candidate = allRows[j];
      if (String(candidate[COL_PENDAFTAR.WILAYAH_ID] || '') === String(targetWilayah) && isPendaftarOwnedBySession_(candidate, session)) {
        ownList.push(candidate);
      }
    }
    return apiOk_({ list: ownList.map(mapPendaftarRow_) });
  }

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Pendaftar', filter);
  return apiOk_({ list: rawList.map(mapPendaftarRow_) });
}

function handleGetKtaList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_KTA_Nasional', filter);
  if (session.role === 'anggota_divisi') {
    var ownedPendaftar = dbFind('Sheet_Pendaftar', null).filter(function(row) {
      return isPendaftarOwnedBySession_(row, session);
    });
    var ownedIds = {};
    ownedPendaftar.forEach(function(row) { ownedIds[String(row[COL_PENDAFTAR.ID] || '')] = true; });
    rawList = rawList.filter(function(row) { return ownedIds[String(row[COL_KTA_NASIONAL.PENDAFTAR_ID] || '')] === true; });
  }
  return apiOk_({ list: rawList.map(mapKtaRow_) });
}

function handleVerifyPendaftarSekretaris_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var pendaftarId = payload && (payload.pendaftar_id || payload.id);
  if (!pendaftarId) return apiErr_('VALIDATION', 'ID pendaftar wajib disertakan.');

  return withScriptLock_(function() {
    var pendaftarRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    if (!pendaftarRow) return apiErr_('NOT_FOUND', 'Data pendaftar tidak ditemukan.');

    var pendaftarWilayahId = String(pendaftarRow[COL_PENDAFTAR.WILAYAH_ID] || '');
    var tenantGuard = assertTenantRecordWriteAccess_(session, pendaftarWilayahId, 'Data pendaftar tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var isLolos = payload.is_lolos !== false;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var status = isLolos ? 'VERIFIED_SEKRETARIS' : 'REJECTED';

    var updateMap = {};
    updateMap[COL_PENDAFTAR.STATUS] = status;
    updateMap[COL_PENDAFTAR.VERIFIED_SEKRETARIS_AT] = nowStr;
    dbUpdate('Sheet_Pendaftar', COL_PENDAFTAR.ID, pendaftarId, updateMap);

    var updated = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    logAudit(session.userId, pendaftarRow[COL_PENDAFTAR.WILAYAH_ID], 'VERIFY_PENDAFTAR_SEKRETARIS', 'Pendaftar', pendaftarId, { status: status });
    return apiOk_({
      pendaftar: mapPendaftarRow_(updated),
      message: isLolos ? 'Berkas pendaftar lolos verifikasi Sekretaris, diajukan ke Ketua.' : 'Pendaftar ditolak.'
    });
  }, 10000);
}

function issueCanonicalNiaAndKta_(pendaftarRow, tingkatLisensi, ktaDriveUrl, actorUserId) {
  return withScriptLock_(function() {
    var pendaftarId = pendaftarRow[COL_PENDAFTAR.ID];
    var wilayahId = pendaftarRow[COL_PENDAFTAR.WILAYAH_ID] || 'DPW_JABO';
    var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
    var kodeWilayah;
    if (wilayahId === 'DPP_PUSAT') {
      kodeWilayah = 'PUSAT';
    } else {
      var rawKode = wilayahRow ? wilayahRow[COL_WILAYAH.KODE] : wilayahId;
      kodeWilayah = String(rawKode || 'JABO').replace(/^(DPW[_-]|DPP[_-])/i, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'PUSAT';
    }

    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var jktParts = getJakartaDateParts_(now);
    var tahunMasuk = jktParts.year;

    var expireDate = new Date(Date.UTC(jktParts.year + 5, jktParts.month - 1, jktParts.day, 12, 0, 0));
    var expireStr = Utilities.formatDate(expireDate, 'Asia/Jakarta', 'dd-MM-yyyy');
    var terbitStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');

    var seqNia = getNextSequence('NASIONAL', 'NIA_NASIONAL');
    var padNia = ('00000' + seqNia).slice(-5);
    var niaResmi = 'APII-' + kodeWilayah + '-' + tahunMasuk + '-' + padNia;

    var lisensi = tingkatLisensi || 'Tingkat 1 (Dai Muda)';

    var updateMap = {};
    updateMap[COL_PENDAFTAR.STATUS] = 'APPROVED';
    updateMap[COL_PENDAFTAR.APPROVED_KETUA_AT] = nowStr;
    updateMap[COL_PENDAFTAR.NIA_ASSIGNED] = niaResmi;
    dbUpdate('Sheet_Pendaftar', COL_PENDAFTAR.ID, pendaftarId, updateMap);

    dbInsert('Sheet_KTA_Nasional', [
      niaResmi,
      wilayahId,
      pendaftarId,
      pendaftarRow[COL_PENDAFTAR.NAMA],
      lisensi,
      terbitStr,
      expireStr,
      'Kode Etik APII v2026 (5 Butir)',
      ktaDriveUrl || '',
      'https://apologetislamindonesia.org/public/#/verifikasi?token=' + encodeURIComponent(niaResmi),
      'TRUE'
    ]);

    logAudit(actorUserId, wilayahId, 'APPROVE_ANGGOTA_KTA', 'KTA', niaResmi, {
      pendaftar_id: pendaftarId,
      nama: pendaftarRow[COL_PENDAFTAR.NAMA]
    });

    return {
      nia: niaResmi,
      terbitStr: terbitStr,
      expireStr: expireStr
    };
  }, 10000);
}

function handleApproveAnggotaKetua_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var pendaftarId = payload && (payload.pendaftar_id || payload.id);
  if (!pendaftarId) return apiErr_('VALIDATION', 'ID pendaftar wajib disertakan.');

  return withScriptLock_(function() {
    var pendaftarRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    if (!pendaftarRow) return apiErr_('NOT_FOUND', 'Data pendaftar tidak ditemukan.');

    var pendaftarWilayahId = String(pendaftarRow[COL_PENDAFTAR.WILAYAH_ID] || '');
    var tenantGuard = assertTenantRecordWriteAccess_(session, pendaftarWilayahId, 'Data pendaftar tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var pendStatus = String(pendaftarRow[COL_PENDAFTAR.STATUS] || '').toUpperCase();
    if (pendStatus === 'APPROVED' && pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED]) {
      var existingKta = dbFindOne('Sheet_KTA_Nasional', { nia: pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED] });
      return apiOk_({
        pendaftar: mapPendaftarRow_(pendaftarRow),
        kta: existingKta ? mapKtaRow_(existingKta) : null,
        nia: pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED],
        message: 'Anggota ini sudah disahkan sebelumnya.'
      });
    }
    if (pendStatus !== 'VERIFIED_SEKRETARIS') {
      return apiErr_('VALIDATION', 'Calon anggota wajib melewati verifikasi Sekretaris terlebih dahulu sebelum disahkan Ketua (Status saat ini: ' + pendStatus + ').');
    }

    var issued = issueCanonicalNiaAndKta_(pendaftarRow, payload.tingkat_lisensi, sanitizeSafeUrl_(payload.kta_drive_url), session.userId);
    var updatedPendaftar = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    var createdKta = dbFindOne('Sheet_KTA_Nasional', { nia: issued.nia });

    return apiOk_({
      pendaftar: mapPendaftarRow_(updatedPendaftar),
      kta: createdKta ? mapKtaRow_(createdKta) : null,
      nia: issued.nia,
      masa_berlaku: '5 Tahun (s/d ' + issued.expireStr + ')',
      message: 'Anggota resmi telah disahkan Ketua. Kartu Tanda Anggota (KTA) Digital CR80 resmi aktif.'
    });
  }, 10000);
}
