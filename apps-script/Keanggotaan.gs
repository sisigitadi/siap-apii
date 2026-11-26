/**
 * SIAP APII v3.2.0 Enterprise - Keanggotaan.gs
 * Registrasi Anggota Nasional 100% Bebas Biaya, Unggahan KTP/Pasfoto Privat, NIA Otomatis & KTA CR80
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII) - SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023
 */

function maskNikValue_(raw) {
  var s = String(raw || '');
  return s.length >= 8 ? s.substring(0, 4) + '********' + s.slice(-4) : s;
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
    nia_assigned: row[COL_PENDAFTAR.NIA_ASSIGNED] || ''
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
  if (!payload || !payload.nama || !payload.nik || !payload.no_wa) {
    return apiErr_('VALIDATION', 'Nama lengkap, NIK, dan nomor WhatsApp wajib diisi.');
  }

  var wilayahId = payload.wilayah_id || 'DPW_JABO';

  var ktpUrl = payload.ktp_watermark_url || '';
  var ktpBase64 = payload.ktp_base64 || payload.ktp_watermark_base64;
  if (ktpBase64) {
    var ktpName = payload.ktp_file_name || ('ktp-' + new Date().getTime() + '.webp');
    var ktpMime = payload.ktp_mime_type || 'image/webp';
    var ktpVal = validateAndDecodeUpload_(ktpBase64, ktpMime, ktpName, { category: '05_BERKAS_KTA', isKtp: true });
    if (!ktpVal.ok) return ktpVal;
    var ktpSaved = saveBase64FileToVault(wilayahId, '05_BERKAS_KTA', ktpName, ktpBase64, ktpVal.mimeType, true);
    if (!ktpSaved.ok) return ktpSaved;
    ktpUrl = ktpSaved.url;
  }

  var pasfotoUrl = payload.pasfoto_url || '';
  var pasfotoBase64 = payload.pasfoto_base64;
  if (pasfotoBase64) {
    var fotoName = payload.pasfoto_file_name || ('pasfoto-' + new Date().getTime() + '.webp');
    var fotoMime = payload.pasfoto_mime_type || 'image/webp';
    var fotoVal = validateAndDecodeUpload_(pasfotoBase64, fotoMime, fotoName, { category: '05_BERKAS_KTA', isKtp: false });
    if (!fotoVal.ok) return fotoVal;
    var fotoSaved = saveBase64FileToVault(wilayahId, '05_BERKAS_KTA', fotoName, pasfotoBase64, fotoVal.mimeType, true);
    if (!fotoSaved.ok) return fotoSaved;
    pasfotoUrl = fotoSaved.url;
  }

  return withScriptLock_(function() {
    var now = new Date();
    var pendaftarId = 'REG-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000);

    var existingNik = dbFindOne('Sheet_Pendaftar', { nik: payload.nik });
    if (existingNik) {
      return apiErr_('VALIDATION', 'NIK ' + maskNikValue_(payload.nik) + ' sudah terdaftar di sistem keanggotaan APII.');
    }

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
      ''
    ]);

    var savedRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    logAudit('PUBLIC_APPLICANT', wilayahId, 'REGISTER_MEMBER', 'Pendaftar', pendaftarId, { nama: payload.nama });

    return apiOk_({
      pendaftar: mapPendaftarRow_(savedRow),
      message: 'Pendaftaran anggota berhasil dikirimkan. Berkas Anda akan diverifikasi oleh Sekretariat Wilayah secara selektif.'
    });
  }, 10000);
}

function handleGetPendaftarList_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Pendaftar', filter, 300);
  return apiOk_({ list: rawList.map(mapPendaftarRow_) });
}

function handleGetKtaList_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_KTA_Nasional', filter, 300);
  return apiOk_({ list: rawList.map(mapKtaRow_) });
}

function handleVerifyPendaftarSekretaris_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var pendaftarId = payload && (payload.pendaftar_id || payload.id);
  if (!pendaftarId) return apiErr_('VALIDATION', 'ID pendaftar wajib disertakan.');

  var pendaftarRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
  if (!pendaftarRow) return apiErr_('NOT_FOUND', 'Data pendaftar tidak ditemukan.');

  var tenantGuard = assertRecordTenantAccess_(session, pendaftarRow[COL_PENDAFTAR.WILAYAH_ID]);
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
}

function issueCanonicalNiaAndKta_(pendaftarRow, tingkatLisensi, ktaDriveUrl, actorUserId) {
  return withScriptLock_(function() {
    var pendaftarId = pendaftarRow[COL_PENDAFTAR.ID];
    var wilayahId = pendaftarRow[COL_PENDAFTAR.WILAYAH_ID] || 'DPW_JABO';
    var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
    var rawKode = wilayahRow ? wilayahRow[COL_WILAYAH.KODE] : (wilayahId === 'DPP_PUSAT' ? 'PUSAT' : wilayahId);
    var kodeWilayah = String(rawKode || 'JABO').replace(/^(DPW[_-]|DPP[_-])/i, '').toUpperCase() || 'PUSAT';

    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var tahunMasuk = now.getFullYear();

    var expireDate = new Date(now.getFullYear() + 5, now.getMonth(), now.getDate());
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
      'https://apologetislamindonesia.or.id/public/#/verifikasi?token=' + encodeURIComponent(niaResmi),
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

  var pendaftarRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
  if (!pendaftarRow) return apiErr_('NOT_FOUND', 'Data pendaftar tidak ditemukan.');

  var tenantGuard = assertRecordTenantAccess_(session, pendaftarRow[COL_PENDAFTAR.WILAYAH_ID]);
  if (!tenantGuard.ok) return tenantGuard;

  if (pendaftarRow[COL_PENDAFTAR.STATUS] === 'APPROVED' && pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED]) {
    var existingKta = dbFindOne('Sheet_KTA_Nasional', { nia: pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED] });
    return apiOk_({
      pendaftar: mapPendaftarRow_(pendaftarRow),
      kta: existingKta ? mapKtaRow_(existingKta) : null,
      nia: pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED],
      message: 'Anggota ini sudah disahkan sebelumnya.'
    });
  }

  var issued = issueCanonicalNiaAndKta_(pendaftarRow, payload.tingkat_lisensi, payload.kta_drive_url, session.userId);
  var updatedPendaftar = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
  var createdKta = dbFindOne('Sheet_KTA_Nasional', { nia: issued.nia });

  return apiOk_({
    pendaftar: mapPendaftarRow_(updatedPendaftar),
    kta: createdKta ? mapKtaRow_(createdKta) : null,
    nia: issued.nia,
    masa_berlaku: '5 Tahun (s/d ' + issued.expireStr + ')',
    message: 'Anggota resmi telah disahkan Ketua. Kartu Tanda Anggota (KTA) Digital CR80 resmi aktif.'
  });
}
