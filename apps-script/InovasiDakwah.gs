/**
 * SIAP APII v3.3.0 Enterprise - InovasiDakwah.gs
 * Backend Handlers untuk Rangkaian Fitur Inovasi Dakwah Unggulan
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function mapAdvokasiRow_(row) {
  return {
    id: row[COL_ADVOKASI.ID],
    wilayah_id: row[COL_ADVOKASI.WILAYAH_ID],
    tiket_no: row[COL_ADVOKASI.TIKET_NO],
    nama_dai: row[COL_ADVOKASI.NAMA_DAI],
    kontak: row[COL_ADVOKASI.KONTAK],
    lokasi: row[COL_ADVOKASI.LOKASI],
    kronologi: row[COL_ADVOKASI.KRONOLOGI],
    urgensi: row[COL_ADVOKASI.URGENSI],
    bukti_url: row[COL_ADVOKASI.BUKTI_URL] || '',
    status: row[COL_ADVOKASI.STATUS],
    catatan_lbh: row[COL_ADVOKASI.CATATAN_LBH] || '',
    updated_at: row[COL_ADVOKASI.UPDATED_AT] || ''
  };
}

function mapTabayyunRow_(row) {
  return {
    id: row[COL_TABAYYUN.ID],
    wilayah_id: row[COL_TABAYYUN.WILAYAH_ID],
    judul: row[COL_TABAYYUN.JUDUL],
    kategori_isu: row[COL_TABAYYUN.KATEGORI_ISU],
    klarifikasi: row[COL_TABAYYUN.KLARIFIKASI],
    sumber_rujukan: row[COL_TABAYYUN.SUMBER_RUJUKAN] || '',
    status: row[COL_TABAYYUN.STATUS],
    author: row[COL_TABAYYUN.AUTHOR] || '',
    created_at: row[COL_TABAYYUN.CREATED_AT] || '',
    updated_at: row[COL_TABAYYUN.UPDATED_AT] || ''
  };
}

function mapMuallafRow_(row) {
  return {
    id: row[COL_MUALLAF.ID],
    wilayah_id: row[COL_MUALLAF.WILAYAH_ID],
    reg_no: row[COL_MUALLAF.REG_NO],
    nama_asli: row[COL_MUALLAF.NAMA_ASLI],
    nama_hijrah: row[COL_MUALLAF.NAMA_HIJRAH],
    tgl_syahadat: row[COL_MUALLAF.TGL_SYAHADAT],
    pembimbing: row[COL_MUALLAF.PEMBIMBING],
    sertifikat_url: row[COL_MUALLAF.SERTIFIKAT_URL] || '',
    status_zakat: row[COL_MUALLAF.STATUS_ZAKAT],
    created_at: row[COL_MUALLAF.CREATED_AT] || '',
    status: row[COL_MUALLAF.STATUS] || 'APPROVED',
    hash_sha256: row[COL_MUALLAF.HASH_SHA256] || ''
  };
}

function mapAttendanceRow_(row) {
  return {
    id: row[COL_ATTENDANCE.ID],
    wilayah_id: row[COL_ATTENDANCE.WILAYAH_ID],
    event_nama: row[COL_ATTENDANCE.EVENT_NAMA],
    tanggal: row[COL_ATTENDANCE.TANGGAL],
    nia: row[COL_ATTENDANCE.NIA],
    nama_anggota: row[COL_ATTENDANCE.NAMA_ANGGOTA],
    scan_timestamp: row[COL_ATTENDANCE.SCAN_TIMESTAMP],
    verified_by: row[COL_ATTENDANCE.VERIFIED_BY]
  };
}

function mapConsultationRow_(row) {
  return {
    id: row[COL_CONSULTATIONS.ID],
    wilayah_id: row[COL_CONSULTATIONS.WILAYAH_ID] || 'DPP_PUSAT',
    tiket_no: row[COL_CONSULTATIONS.TIKET_NO],
    topik: row[COL_CONSULTATIONS.TOPIK],
    pertanyaan: row[COL_CONSULTATIONS.PERTANYAAN],
    jawaban: row[COL_CONSULTATIONS.JAWABAN] || '',
    status: row[COL_CONSULTATIONS.STATUS],
    created_at: row[COL_CONSULTATIONS.CREATED_AT] || '',
    answered_at: row[COL_CONSULTATIONS.ANSWERED_AT] || ''
  };
}

function mapMeetingRow_(row) {
  var items = [];
  try {
    items = row[COL_MEETINGS.ACTION_ITEMS_JSON] ? JSON.parse(row[COL_MEETINGS.ACTION_ITEMS_JSON]) : [];
  } catch (e) {
    items = [];
  }
  return {
    id: row[COL_MEETINGS.ID],
    wilayah_id: row[COL_MEETINGS.WILAYAH_ID],
    judul_rapat: row[COL_MEETINGS.JUDUL_RAPAT],
    tanggal: row[COL_MEETINGS.TANGGAL],
    notulen_text: row[COL_MEETINGS.NOTULEN_TEXT],
    action_items: items,
    dokumentasi_url: row[COL_MEETINGS.DOKUMENTASI_URL] || '',
    paraf_pimpinan: row[COL_MEETINGS.PARAF_PIMPINAN] || '',
    created_by: row[COL_MEETINGS.CREATED_BY] || ''
  };
}

// Modul Siaga Advokasi Da'i (LBH APII Crisis Intake)

function handleSubmitAdvokasiIntake_(payload) {
  if (!payload || !payload.kronologi) {
    return apiErr_('VALIDATION', 'Kronologi laporan advokasi wajib diisi.');
  }

  var wilayahId = payload.wilayah_id || 'DPP_PUSAT';
  var wilRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilRow || !isTrueFlag_(wilRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah laporan advokasi "' + wilayahId + '" tidak terdaftar atau tidak aktif.');
  }
  if (!getPublicPortalConfig_(wilayahId).show_advokasi) {
    return apiErr_('FEATURE_DISABLED', 'Layanan advokasi untuk wilayah ini sedang tidak tersedia.');
  }
  if (getPublicPortalConfig_(wilayahId).site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Penerimaan laporan publik wilayah ini sedang ditutup.');

  var buktiUrl = sanitizeSafeUrl_(payload.bukti_url || '');
  if (payload.bukti_base64) {
    var fName = payload.file_name || ('advokasi-' + new Date().getTime() + '.webp');
    var fMime = payload.mime_type || 'image/webp';
    var val = validateAndDecodeUpload_(payload.bukti_base64, fMime, fName, { category: '07_ADVOKASI_HUKUM' });
    if (!val.ok) return val;
    var savedFile = saveBase64FileToVault(wilayahId, '07_ADVOKASI_HUKUM', fName, payload.bukti_base64, val.mimeType, true, payload.nama_dai || 'CRISIS_INTAKE');
    if (!savedFile.ok) return savedFile;
    buktiUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var now = new Date();
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var tiketNo = 'LBH-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd') + '-' + uid.substring(0, 4);
    var id = 'ADV-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;

    dbInsert('Sheet_Advokasi', [
      id,
      wilayahId,
      tiketNo,
      payload.nama_dai || 'Anonim / Dai APII',
      payload.kontak || '',
      payload.lokasi || '',
      payload.kronologi || '',
      payload.urgensi || 'BIASA',
      buktiUrl,
      'MENUNGGU_DISPOSISI_LBH',
      '',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
    ]);

    var saved = dbFindOne('Sheet_Advokasi', { id: id });
    logAudit('CRISIS_INTAKE', wilayahId, 'SUBMIT_ADVOKASI', 'Advokasi', tiketNo, { urgensi: payload.urgensi || 'BIASA' });

    return apiOk_({
      advokasi: mapAdvokasiRow_(saved),
      message: 'Laporan krisis hukum berhasil diterima LBH APII. Tim advokasi segera menindaklanjuti.'
    });
  }, 10000);
}

function handleGetAdvokasiList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'pembina', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'hukum') {
    return apiErr_('DIVISION_FORBIDDEN', 'Daftar perkara advokasi hanya tersedia bagi Ketua Divisi Hukum.');
  }

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Advokasi', filter);
  return apiOk_({ list: rawList.map(mapAdvokasiRow_) });
}

function handleUpdateAdvokasiStatus_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'hukum') {
    return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Hukum & Advokasi yang berwenang memperbarui status perkara LBH.');
  }

  var id = payload && payload.id;
  if (!id) return apiErr_('VALIDATION', 'ID kasus advokasi wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Advokasi', { id: id });
    if (!row) return apiErr_('NOT_FOUND', 'Kasus advokasi tidak ditemukan.');

    var tenantGuard = assertExistingRecordTenantAccess_(session, row[COL_ADVOKASI.WILAYAH_ID], 'Kasus advokasi tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var status = payload.status || 'PENDAMPINGAN_BERJALAN';
    var catatanLbh = payload.catatan_lbh || '';
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var updateMap = {};
    updateMap[COL_ADVOKASI.STATUS] = status;
    updateMap[COL_ADVOKASI.CATATAN_LBH] = catatanLbh;
    updateMap[COL_ADVOKASI.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Advokasi', COL_ADVOKASI.ID, id, updateMap);

    var updated = dbFindOne('Sheet_Advokasi', { id: id });
    logAudit(session.userId, row[COL_ADVOKASI.WILAYAH_ID], 'UPDATE_ADVOKASI', 'Advokasi', id, { status: status });
    return apiOk_({
      advokasi: mapAdvokasiRow_(updated),
      message: 'Status pendampingan LBH APII berhasil diperbarui.'
    });
  }, 10000);
}

function handleGetTabayyunList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && ['humas', 'litbang', 'sosmed', 'hukum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) {
    return apiErr_('DIVISION_FORBIDDEN', 'Data Radar Tabayyun hanya tersedia bagi Divisi Humas, Litbang, Sosmed, atau Hukum.');
  }
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Tabayyun', filter);
  return apiOk_({ list: rawList.map(mapTabayyunRow_) });
}

function handleSaveTabayyun_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi') {
    var div = String(session.divisi || '').toLowerCase();
    if (['humas', 'litbang', 'sosmed', 'hukum'].indexOf(div) === -1) {
      return apiErr_('DIVISION_FORBIDDEN', 'Divisi Anda tidak berwenang merilis Radar Tabayyun.');
    }
  }

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var id = (payload && payload.id) || ('TBY-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 4).toUpperCase());

    var existing = dbFindOne('Sheet_Tabayyun', { id: id });
    if (existing) {
      var tenantGuard = assertExistingRecordTenantAccess_(session, existing[COL_TABAYYUN.WILAYAH_ID], 'Klarifikasi tidak ditemukan.');
      if (!tenantGuard.ok) return tenantGuard;

      var updateMap = {};
      if (payload.judul !== undefined) updateMap[COL_TABAYYUN.JUDUL] = payload.judul;
      if (payload.kategori_isu !== undefined) updateMap[COL_TABAYYUN.KATEGORI_ISU] = payload.kategori_isu;
      if (payload.klarifikasi !== undefined) updateMap[COL_TABAYYUN.KLARIFIKASI] = payload.klarifikasi;
      if (payload.sumber_rujukan !== undefined) updateMap[COL_TABAYYUN.SUMBER_RUJUKAN] = payload.sumber_rujukan;
      if (payload.status !== undefined) updateMap[COL_TABAYYUN.STATUS] = payload.status;
      updateMap[COL_TABAYYUN.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_Tabayyun', COL_TABAYYUN.ID, id, updateMap);
    } else {
      dbInsert('Sheet_Tabayyun', [
        id,
        wilayahId,
        (payload && payload.judul) || 'Klarifikasi Resmi APII',
        (payload && payload.kategori_isu) || 'Klarifikasi Isu Publik',
        (payload && payload.klarifikasi) || '',
        (payload && payload.sumber_rujukan) || '',
        (payload && payload.status) || 'TERVERIFIKASI',
        session.username,
        nowStr,
        nowStr
      ]);
    }

    var saved = dbFindOne('Sheet_Tabayyun', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_TABAYYUN', 'Tabayyun', id, { judul: payload && payload.judul });
    return apiOk_({
      tabayyun: mapTabayyunRow_(saved),
      message: 'Rilis Radar Tabayyun berhasil disimpan.'
    });
  }, 10000);
}

// Modul Muallaf Care & E-Sertifikat Ikrar Syahadat

function handleGetMuallafList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'ketua_divisi', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if ((session.role === 'ketua_divisi' || session.role === 'anggota_divisi') && String(session.divisi || '').toLowerCase() !== 'dakwah') {
    return apiErr_('DIVISION_FORBIDDEN', 'Data pembinaan Muallaf hanya tersedia bagi pengurus Divisi Dakwah.');
  }

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Muallaf', filter);
  return apiOk_({ list: rawList.map(mapMuallafRow_) });
}

function handleSaveMuallaf_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'dakwah') {
    return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Dakwah yang berwenang mencatat Muallaf binaan.');
  }

  var src = (payload && payload.muallaf) ? payload.muallaf : (payload || {});
  if (!src.nama_asli) {
    return apiErr_('VALIDATION', 'Nama asli muallaf wajib diisi.');
  }

  var wilGuard = assertAuthorizedWriteWilayah_(session, src.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var now = new Date();
    var seq = getNextSequence(wilayahId, 'MUALLAF_REG');
    var regNo = 'MLF-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyy') + '-' + ('000' + seq).slice(-4);
    var id = 'MLF-ID-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 4).toUpperCase();
    var nominalZakat = Number(src.nominal_zakat) || 0;
    var tglSyahadat = src.tgl_syahadat || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var pembimbing = src.pembimbing || session.username;
    var muallafStatus = src.status || 'APPROVED';
    var muallafHash = sha256Hex_(regNo + '|' + src.nama_asli + '|' + tglSyahadat + '|' + pembimbing);

    dbInsert('Sheet_Muallaf', [
      id,
      wilayahId,
      regNo,
      src.nama_asli,
      src.nama_hijrah || '-',
      tglSyahadat,
      pembimbing,
      sanitizeSafeUrl_(src.sertifikat_url || ''),
      src.status_zakat || (nominalZakat > 0 ? 'DIAJUKAN_BKK_ZAKAT' : 'MENUNGGU_PENYALURAN'),
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      muallafStatus,
      muallafHash
    ]);

    var zakatDraft = null;
    if (nominalZakat > 0) {
      var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
      var zakatDraftId = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
      dbInsert('Sheet_Keuangan', [
        zakatDraftId,
        wilayahId,
        'DRAFT-BKK-' + uid,
        'KELUAR',
        'ZAKAT',
        'Santunan Ashnaf Muallaf',
        nominalZakat,
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
        'Santunan Zakat Ashnaf Muallaf a.n. ' + (src.nama_hijrah || src.nama_asli) + ' (' + regNo + ')',
        '',
        'VERIFIKASI_BENDAHARA',
        '',
        '',
        '',
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
        session.username
      ]);
      var zakatRow = dbFindOne('Sheet_Keuangan', { id: zakatDraftId });
      if (zakatRow) zakatDraft = mapKeuanganRow_(zakatRow);
    }

    var saved = dbFindOne('Sheet_Muallaf', { id: id });
    logAudit(session.userId, wilayahId, 'REGISTER_MUALLAF', 'Muallaf', regNo, { zakat_draft_id: zakatDraft ? zakatDraft.id : null });

    return apiOk_({
      muallaf: mapMuallafRow_(saved),
      zakat_draft: zakatDraft,
      message: 'Data muallaf binaan & e-sertifikat syahadat berhasil diterbitkan.' + (zakatDraft ? ' Draf BKK Santunan Zakat otomatis dibuat.' : '')
    });
  }, 10000);
}

function handleUpdateMuallafProgress_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'dakwah') {
    return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Dakwah yang berwenang memperbarui pembinaan Muallaf.');
  }

  var targetId = payload && (payload.id || payload.reg_no);
  if (!targetId) return apiErr_('VALIDATION', 'ID atau nomor registrasi muallaf wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Muallaf', { id: targetId });
    if (!row) row = dbFindOne('Sheet_Muallaf', { reg_no: targetId });
    if (!row) return apiErr_('NOT_FOUND', 'Data muallaf tidak ditemukan.');

    var tenantGuard = assertExistingRecordTenantAccess_(session, row[COL_MUALLAF.WILAYAH_ID], 'Data muallaf tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var updateMap = {};
    if (payload.status_zakat !== undefined) updateMap[COL_MUALLAF.STATUS_ZAKAT] = payload.status_zakat;
    if (payload.pembimbing !== undefined) updateMap[COL_MUALLAF.PEMBIMBING] = payload.pembimbing;
    if (payload.sertifikat_url !== undefined) updateMap[COL_MUALLAF.SERTIFIKAT_URL] = sanitizeSafeUrl_(payload.sertifikat_url);
    if (payload.status !== undefined) updateMap[COL_MUALLAF.STATUS] = payload.status;
    var nextPembimbing = payload.pembimbing !== undefined ? payload.pembimbing : row[COL_MUALLAF.PEMBIMBING];
    updateMap[COL_MUALLAF.HASH_SHA256] = sha256Hex_(row[COL_MUALLAF.REG_NO] + '|' + row[COL_MUALLAF.NAMA_ASLI] + '|' + row[COL_MUALLAF.TGL_SYAHADAT] + '|' + nextPembimbing);
    dbUpdate('Sheet_Muallaf', COL_MUALLAF.ID, row[COL_MUALLAF.ID], updateMap);

    var updated = dbFindOne('Sheet_Muallaf', { id: row[COL_MUALLAF.ID] });
    logAudit(session.userId, row[COL_MUALLAF.WILAYAH_ID], 'UPDATE_MUALLAF_PROGRESS', 'Muallaf', row[COL_MUALLAF.REG_NO], { status_zakat: payload.status_zakat });
    return apiOk_({
      muallaf: mapMuallafRow_(updated),
      message: 'Progres pembinaan & penyaluran muallaf berhasil diperbarui.'
    });
  }, 10000);
}

// Presensi Digital Acara Via Scan QR KTA

function handleGetAttendanceList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) {
    return apiErr_('DIVISION_FORBIDDEN', 'Daftar presensi hanya tersedia bagi Ketua Divisi Dakwah dan Umum.');
  }
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Attendance', filter);
  return apiOk_({ list: rawList.map(mapAttendanceRow_) });
}

function handleRecordEventAttendance_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var src = (payload && payload.attendance) ? payload.attendance : (payload || {});
  var nia = src.nia;
  if (!nia) return apiErr_('VALIDATION', 'NIA anggota wajib diisi.');

  var wilGuard = assertAuthorizedWriteWilayah_(session, src.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var eventNama = src.event_nama || 'Safari Dakwah APII';
    var now = new Date();
    var tglStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var scanTimeStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var ktaRow = dbFindOne('Sheet_KTA_Nasional', { nia: nia });
    var namaAnggota = ktaRow ? ktaRow[COL_KTA_NASIONAL.NAMA_LENGKAP] : (src.nama_anggota || 'Anggota Tamu');
    var isValid = false;
    if (ktaRow && isTrueFlag_(ktaRow[COL_KTA_NASIONAL.IS_ACTIVE])) {
      var expDate = parseDateString_(ktaRow[COL_KTA_NASIONAL.TGL_KEDALUWARSA]);
      isValid = !expDate || isNaN(expDate.getTime()) || expDate.getTime() >= now.getTime() - 86400000;
    }

    var dupAtt = dbFind('Sheet_Attendance', { wilayah_id: wilayahId, nia: nia, tanggal: tglStr });
    for (var da = 0; da < dupAtt.length; da++) {
      if (String(dupAtt[da][COL_ATTENDANCE.EVENT_NAMA] || '').trim().toLowerCase() === String(eventNama).trim().toLowerCase()) {
        return apiOk_({
          attendance: mapAttendanceRow_(dupAtt[da]),
          is_valid_kta: isValid,
          duplicate: true,
          message: 'Presensi ' + namaAnggota + ' (' + nia + ') sudah tercatat untuk acara ini hari ini.'
        });
      }
    }

    var id = 'ATT-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    dbInsert('Sheet_Attendance', [
      id,
      wilayahId,
      eventNama,
      tglStr,
      nia,
      namaAnggota,
      scanTimeStr,
      session.username
    ]);

    var saved = dbFindOne('Sheet_Attendance', { id: id });
    logAudit(session.userId, wilayahId, 'SCAN_ATTENDANCE', 'Attendance', nia, { event: eventNama, is_valid_kta: isValid });
    return apiOk_({
      attendance: mapAttendanceRow_(saved),
      is_valid_kta: isValid,
      message: 'Presensi digital berhasil dicatat: ' + namaAnggota + ' (' + nia + ')'
    });
  }, 10000);
}

// Pelacak Aset & Logistik Dakwah (Asset QR Tracker)

function mapAssetLoanRow_(row) {
  return {
    id: row[COL_ASSET_LOANS.ID],
    wilayah_id: row[COL_ASSET_LOANS.WILAYAH_ID],
    aset_id: row[COL_ASSET_LOANS.ASET_ID],
    divisi_peminjam: row[COL_ASSET_LOANS.DIVISI_PEMINJAM],
    penanggung_jawab: row[COL_ASSET_LOANS.PENANGGUNG_JAWAB],
    tgl_pinjam: row[COL_ASSET_LOANS.TGL_PINJAM],
    tgl_kembali_rencana: row[COL_ASSET_LOANS.TGL_KEMBALI_RENCANA],
    tgl_kembali_aktual: row[COL_ASSET_LOANS.TGL_KEMBALI_AKTUAL],
    status: row[COL_ASSET_LOANS.STATUS]
  };
}

function handleGetAssetsList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Assets', filter);
  var rawLoans = dbFind('Sheet_Asset_Loans', filter);
  var loans = rawLoans.map(mapAssetLoanRow_);

  var loansByAset = {};
  for (var i = 0; i < loans.length; i++) {
    var ln = loans[i];
    var key = String(ln.aset_id || '');
    if (!loansByAset[key]) loansByAset[key] = [];
    loansByAset[key].push(ln);
  }

  var list = rawList.map(function(row) {
    var asetId = row[COL_ASSETS.ID];
    var kodeAset = row[COL_ASSETS.KODE_ASET];
    var history = (loansByAset[asetId] || []).concat(loansByAset[kodeAset] || []);
    var activeLoan = null;
    for (var h = 0; h < history.length; h++) {
      if (history[h].status === 'DIPINJAM') {
        activeLoan = history[h];
        break;
      }
    }
    var latestLoan = activeLoan || (history.length > 0 ? history[history.length - 1] : null);
    return {
      id: asetId,
      wilayah_id: row[COL_ASSETS.WILAYAH_ID],
      kode_aset: kodeAset,
      nama_barang: row[COL_ASSETS.NAMA_BARANG],
      kategori: row[COL_ASSETS.KATEGORI],
      kondisi: row[COL_ASSETS.KONDISI],
      lokasi_simpan: row[COL_ASSETS.LOKASI_SIMPAN],
      qr_url: row[COL_ASSETS.QR_URL] || '',
      created_at: row[COL_ASSETS.CREATED_AT] || '',
      loan_status: activeLoan ? 'DIPINJAM' : (latestLoan ? latestLoan.status : 'TERSEDIA'),
      current_loan: activeLoan || latestLoan,
      loan_history: history
    };
  });

  return apiOk_({ list: list, loans: loans });
}

function handleSaveAssetLoan_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (!payload || !payload.aset_id) {
    return apiErr_('VALIDATION', 'ID aset wajib diisi.');
  }

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var reqAsetId = String(payload.aset_id);
    var assetRow = dbFindOne('Sheet_Assets', { id: reqAsetId }) || dbFindOne('Sheet_Assets', { kode_aset: reqAsetId });
    if (!assetRow) return apiErr_('NOT_FOUND', 'Aset logistik tidak ditemukan.');
    var assetTenantGuard = assertExistingRecordTenantAccess_(session, assetRow[COL_ASSETS.WILAYAH_ID], 'Aset logistik tidak ditemukan.');
    if (!assetTenantGuard.ok) return assetTenantGuard;
    var candidateIds = [reqAsetId];
    if (assetRow) {
      if (candidateIds.indexOf(String(assetRow[COL_ASSETS.ID])) === -1) candidateIds.push(String(assetRow[COL_ASSETS.ID]));
      if (candidateIds.indexOf(String(assetRow[COL_ASSETS.KODE_ASET])) === -1) candidateIds.push(String(assetRow[COL_ASSETS.KODE_ASET]));
    }
    var existingLoans = dbFind('Sheet_Asset_Loans', null);
    for (var i = 0; i < existingLoans.length; i++) {
      if (existingLoans[i][COL_ASSET_LOANS.STATUS] === 'DIPINJAM' && candidateIds.indexOf(String(existingLoans[i][COL_ASSET_LOANS.ASET_ID])) !== -1) {
        return apiErr_('VALIDATION', 'Aset logistik ini sedang berstatus DIPINJAM dan belum dikembalikan.');
      }
    }

    var now = new Date();
    var id = 'LOAN-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Asset_Loans', [
      id,
      wilayahId,
      assetRow[COL_ASSETS.ID],
      payload.divisi_peminjam || session.divisi || 'dakwah',
      payload.penanggung_jawab || session.username,
      payload.tgl_pinjam || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      payload.tgl_kembali_rencana || '',
      '',
      'DIPINJAM'
    ]);

    var saved = dbFindOne('Sheet_Asset_Loans', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_ASSET_LOAN', 'AssetLoan', id, { aset_id: payload.aset_id });
    return apiOk_({
      loan: mapAssetLoanRow_(saved),
      message: 'Peminjaman logistik dakwah berhasil dicatat.'
    });
  }, 10000);
}

function handleReturnAssetLoan_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var loanId = payload && (payload.loan_id || payload.id);
  var asetId = payload && payload.aset_id;
  if (!loanId && !asetId) {
    return apiErr_('VALIDATION', 'ID peminjaman atau ID aset wajib diisi.');
  }

  return withScriptLock_(function() {
    var loanRow = loanId ? dbFindOne('Sheet_Asset_Loans', { id: loanId }) : null;

    if (!loanRow && asetId) {
      var candidateAsetIds = [String(asetId)];
      var byKode = dbFindOne('Sheet_Assets', { kode_aset: String(asetId) });
      if (byKode && candidateAsetIds.indexOf(String(byKode[COL_ASSETS.ID])) === -1) {
        candidateAsetIds.push(String(byKode[COL_ASSETS.ID]));
      }
      var byAstId = dbFindOne('Sheet_Assets', { id: String(asetId) });
      if (byAstId && candidateAsetIds.indexOf(String(byAstId[COL_ASSETS.KODE_ASET])) === -1) {
        candidateAsetIds.push(String(byAstId[COL_ASSETS.KODE_ASET]));
      }

      var allLoans = dbFind('Sheet_Asset_Loans', null);
      for (var i = 0; i < allLoans.length; i++) {
        var row = allLoans[i];
        if (row[COL_ASSET_LOANS.STATUS] === 'DIPINJAM' && candidateAsetIds.indexOf(String(row[COL_ASSET_LOANS.ASET_ID])) !== -1) {
          loanRow = row;
          break;
        }
      }
    }

    if (!loanRow) {
      return apiErr_('NOT_FOUND', 'Data peminjaman aktif tidak ditemukan.');
    }

    var loanWilayah = loanRow[COL_ASSET_LOANS.WILAYAH_ID] || 'DPP_PUSAT';
    var tenantGuard = assertExistingRecordTenantAccess_(session, loanWilayah, 'Data peminjaman aktif tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var actualLoanId = loanRow[COL_ASSET_LOANS.ID];
    var tglKembaliAktual = (payload && payload.tgl_kembali_aktual) || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy');

    var updateMap = {};
    updateMap[COL_ASSET_LOANS.STATUS] = 'DIKEMBALIKAN';
    updateMap[COL_ASSET_LOANS.TGL_KEMBALI_AKTUAL] = tglKembaliAktual;
    dbUpdate('Sheet_Asset_Loans', COL_ASSET_LOANS.ID, actualLoanId, updateMap);

    var saved = dbFindOne('Sheet_Asset_Loans', { id: actualLoanId });
    logAudit(session.userId, loanWilayah, 'RETURN_ASSET_LOAN', 'AssetLoan', actualLoanId, {
      aset_id: loanRow[COL_ASSET_LOANS.ASET_ID],
      tgl_kembali_aktual: tglKembaliAktual
    });

    return apiOk_({
      loan: mapAssetLoanRow_(saved),
      message: 'Pengembalian aset logistik dakwah berhasil dicatat.'
    });
  }, 10000);
}

// Maktabah Apologetika & Bank Dalil Da'i

function handleSearchKnowledgeBase_(session, payload) {
  var query = ((payload && payload.query) || '').toLowerCase();
  var kategori = (payload && payload.kategori) || '';

  var rawList = dbFind('Sheet_Knowledge_Base', null);
  var filtered = rawList.filter(function(row) {
    var matchCat = !kategori || row[COL_KNOWLEDGE_BASE.KATEGORI] === kategori;
    var rowText = (row[COL_KNOWLEDGE_BASE.TOPIK] + ' ' + row[COL_KNOWLEDGE_BASE.DALIL_TEXT] + ' ' + row[COL_KNOWLEDGE_BASE.KATA_KUNCI]).toLowerCase();
    var matchQuery = !query || rowText.indexOf(query) !== -1;
    return matchCat && matchQuery;
  });

  var list = filtered.map(function(row) {
    return {
      id: row[COL_KNOWLEDGE_BASE.ID],
      kategori: row[COL_KNOWLEDGE_BASE.KATEGORI],
      topik: row[COL_KNOWLEDGE_BASE.TOPIK],
      dalil_text: row[COL_KNOWLEDGE_BASE.DALIL_TEXT],
      sumber_referensi: row[COL_KNOWLEDGE_BASE.SUMBER_REFERENSI],
      kata_kunci: row[COL_KNOWLEDGE_BASE.KATA_KUNCI],
      curated_by: row[COL_KNOWLEDGE_BASE.CURATED_BY] || '',
      updated_at: row[COL_KNOWLEDGE_BASE.UPDATED_AT] || ''
    };
  });

  return apiOk_({ list: list });
}

// Kanal Konsultasi Aqidah Rahasia (Anonymous Inquiry Desk)

function handleSubmitConsultation_(payload) {
  if (!payload || !payload.pertanyaan) {
    return apiErr_('VALIDATION', 'Pertanyaan konsultasi wajib diisi.');
  }
  var wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim();
  var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilayahRow || !isTrueFlag_(wilayahRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah tujuan konsultasi tidak terdaftar atau tidak aktif.');
  }
  if (!getPublicPortalConfig_(wilayahId).show_konsultasi) {
    return apiErr_('FEATURE_DISABLED', 'Layanan konsultasi untuk wilayah ini sedang tidak tersedia.');
  }
  if (getPublicPortalConfig_(wilayahId).site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Penerimaan konsultasi publik wilayah ini sedang ditutup.');

  return withScriptLock_(function() {
    var now = new Date();
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var tiketNo = 'TKT-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd') + '-' + uid.substring(0, 4);
    var secretToken = Utilities.getUuid().substring(0, 8).toUpperCase();
    var tokenHash = sha256Hex_(secretToken + ':APII_CONSULT');
    var id = 'CNS-' + now.getTime() + '-' + uid;

    dbInsert('Sheet_Consultations', [
      id,
      tokenHash,
      tiketNo,
      payload.topik || 'Kajian Kristologi & Perbandingan Agama',
      payload.pertanyaan || '',
      '',
      'MENUNGGU_JAWABAN',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      '',
      wilayahId
    ]);

    var saved = dbFindOne('Sheet_Consultations', { id: id });
    return apiOk_({
      consultation: mapConsultationRow_(saved),
      secret_token: secretToken,
      message: 'Pertanyaan konsultasi aqidah rahasia berhasil dikirim. Simpan Nomor Tiket dan Kunci Rahasia Anda untuk mengecek jawaban privat dari Dewan Pakar.'
    });
  }, 10000);
}

function handleCheckConsultation_(ticketNo, secretToken) {
  if (!ticketNo || !secretToken) {
    return apiErr_('VALIDATION', 'Nomor tiket dan kunci rahasia wajib diisi.');
  }
  var row = dbFindOne('Sheet_Consultations', { tiket_no: ticketNo });
  if (!row) {
    return apiErr_('NOT_FOUND', 'Tiket konsultasi tidak ditemukan.');
  }

  var tokenHash = sha256Hex_(secretToken + ':APII_CONSULT');
  if (row[COL_CONSULTATIONS.TOKEN_HASH] !== tokenHash) {
    return apiErr_('VALIDATION', 'Kunci rahasia tiket tidak cocok.');
  }
  if (!getPublicPortalConfig_(row[COL_CONSULTATIONS.WILAYAH_ID] || 'DPP_PUSAT').show_konsultasi) {
    return apiErr_('FEATURE_DISABLED', 'Layanan konsultasi wilayah ini sedang tidak tersedia.');
  }

  return apiOk_(mapConsultationRow_(row));
}

function handleGetConsultationsList_(session, payload) {
  var allowedRead = ['superadmin', 'ketua', 'ketua_divisi', 'pembina', 'pengawas'];
  if (allowedRead.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Anda tidak memiliki akses ke Meja Konsultasi Aqidah.');
  }
  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId);
  if (!wilGuard.ok) return wilGuard;
  if (session.role === 'ketua_divisi') {
    var div = String(session.divisi || '').toLowerCase();
    if (div !== 'litbang' && div !== 'dakwah') {
      return apiErr_('DIVISION_FORBIDDEN', 'Meja Konsultasi Aqidah khusus untuk Divisi Litbang atau Dakwah.');
    }
  }

  var rawList;
  if (wilGuard.wilayah_id === 'ALL') {
    rawList = dbFind('Sheet_Consultations', null, 200);
  } else if (wilGuard.wilayah_id === 'DPP_PUSAT') {
    rawList = dbFind('Sheet_Consultations', null).filter(function(row) {
      return !row[COL_CONSULTATIONS.WILAYAH_ID] || String(row[COL_CONSULTATIONS.WILAYAH_ID]) === 'DPP_PUSAT';
    }).slice(0, 200);
  } else {
    rawList = dbFind('Sheet_Consultations', { wilayah_id: wilGuard.wilayah_id }, 200);
  }
  return apiOk_({ list: rawList.map(mapConsultationRow_) });
}

function handleAnswerConsultation_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi') {
    var div = String(session.divisi || '').toLowerCase();
    if (div !== 'litbang' && div !== 'dakwah') {
      return apiErr_('DIVISION_FORBIDDEN', 'Hanya Dewan Pakar Litbang/Dakwah atau Ketua yang berwenang menjawab konsultasi.');
    }
  }

  var targetId = payload && (payload.id || payload.tiket_no);
  if (!targetId || !(payload && payload.jawaban)) {
    return apiErr_('VALIDATION', 'ID/Nomor tiket dan jawaban wajib diisi.');
  }

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Consultations', { id: targetId });
    if (!row) row = dbFindOne('Sheet_Consultations', { tiket_no: targetId });
    if (!row) {
      return apiErr_('NOT_FOUND', 'Tiket konsultasi tidak ditemukan.');
    }
    var consultationWilayahId = row[COL_CONSULTATIONS.WILAYAH_ID] || 'DPP_PUSAT';
    var tenantGuard = assertExistingRecordTenantAccess_(session, consultationWilayahId, 'Tiket konsultasi tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var updateMap = {};
    updateMap[COL_CONSULTATIONS.JAWABAN] = payload.jawaban;
    updateMap[COL_CONSULTATIONS.STATUS] = 'TERJAWAB';
    updateMap[COL_CONSULTATIONS.ANSWERED_AT] = nowStr;
    dbUpdate('Sheet_Consultations', COL_CONSULTATIONS.ID, row[COL_CONSULTATIONS.ID], updateMap);

    var updated = dbFindOne('Sheet_Consultations', { id: row[COL_CONSULTATIONS.ID] });
    logAudit(session.userId, consultationWilayahId, 'ANSWER_CONSULTATION', 'Consultation', row[COL_CONSULTATIONS.TIKET_NO], {});
    return apiOk_({
      consultation: mapConsultationRow_(updated),
      message: 'Jawaban konsultasi rahasia telah disimpan dan dapat diakses penanya melalui tiket.'
    });
  }, 10000);
}

// Risalah Musyawarah Digital (Digital Plenary Ledger)

function handleGetMeetingsList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Meetings', filter);
  return apiOk_({ list: rawList.map(mapMeetingRow_) });
}

function handleSaveMeetingPlenary_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var src = (payload && payload.meeting) ? payload.meeting : (payload || {});
  var wilGuard = assertAuthorizedWriteWilayah_(session, src.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var now = new Date();
    var id = 'MTG-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Meetings', [
      id,
      wilayahId,
      src.judul_rapat || 'Rapat Pleno BPH APII',
      src.tanggal || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      src.notulen_text || '',
      JSON.stringify(src.action_items || []),
      src.dokumentasi_url || '',
      '',
      session.username
    ]);

    var saved = dbFindOne('Sheet_Meetings', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_MEETING', 'Meetings', id, { judul: src.judul_rapat });
    return apiOk_({
      meeting: mapMeetingRow_(saved),
      message: 'Risalah musyawarah pleno berhasil didokumentasikan.'
    });
  }, 10000);
}

function handleParafMeetingPlenary_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var meetingId = payload && (payload.id || payload.meeting_id);
  if (!meetingId) {
    return apiErr_('VALIDATION', 'ID risalah rapat wajib disertakan.');
  }

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Meetings', { id: meetingId });
    if (!row) {
      return apiErr_('NOT_FOUND', 'Risalah rapat tidak ditemukan.');
    }

    var wilayahId = row[COL_MEETINGS.WILAYAH_ID] || 'DPP_PUSAT';
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Risalah rapat tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var parafText = String((payload && payload.paraf_ketua) || session.fullname || session.username || 'Ketua').trim();
    var updateMap = {};
    updateMap[COL_MEETINGS.PARAF_PIMPINAN] = parafText;
    dbUpdate('Sheet_Meetings', COL_MEETINGS.ID, meetingId, updateMap);

    var updated = dbFindOne('Sheet_Meetings', { id: meetingId });
    logAudit(session.userId, wilayahId, 'PARAF_MEETING_PLENARY', 'Meetings', meetingId, {
      paraf_ketua: parafText
    });

    return apiOk_({
      meeting: mapMeetingRow_(updated),
      message: 'Paraf eksekutif Ketua pada Risalah Rapat Pleno berhasil disimpan.'
    });
  }, 10000);
}
