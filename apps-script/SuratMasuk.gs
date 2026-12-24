/**
 * SIAP APII v3.3.1 Enterprise - SuratMasuk.gs
 * Manajemen Buku Agenda Digital Surat Masuk & Registrasi Berkas Scan/PDF
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function normalizeLaporanPerDivisi_(rawVal, fallbackReporter, fallbackUpdatedAt) {
  var parsed = {};
  if (typeof rawVal === 'string') {
    var trimmed = rawVal.trim();
    if (trimmed) {
      try {
        parsed = JSON.parse(trimmed);
      } catch (e) {
        parsed = {};
      }
    }
  } else if (rawVal && typeof rawVal === 'object' && !Array.isArray(rawVal)) {
    parsed = rawVal;
  }

  var normalized = {};
  if (!parsed || typeof parsed !== 'object') return normalized;

  for (var rawKey in parsed) {
    if (!Object.prototype.hasOwnProperty.call(parsed, rawKey)) continue;
    var code = String(rawKey || '').trim().toLowerCase();
    var entry = parsed[rawKey];
    if (!code || !entry) continue;

    if (typeof entry === 'string') {
      var strText = String(entry).trim();
      var strReporter = String(fallbackReporter || 'Pengurus Divisi').trim();
      normalized[code] = {
        text: strText,
        laporan: strText,
        reporter_name: strReporter,
        reporter_role: 'ketua_divisi',
        reporter_divisi: code,
        reported_by: strReporter,
        updated_at: String(fallbackUpdatedAt || '').trim(),
        is_tuntas: Boolean(strText)
      };
      continue;
    }

    if (typeof entry === 'object') {
      var textVal = String(entry.text || entry.laporan || '').trim();
      var reporterVal = String(entry.reporter_name || entry.reporter || entry.reported_by || entry.reportedBy || entry.pelapor || '').trim();
      if (!reporterVal || reporterVal === '-') {
        reporterVal = String(fallbackReporter || 'Pengurus Divisi').trim();
      }
      var roleVal = String(entry.reporter_role || entry.reporterRole || '').trim() || 'ketua_divisi';
      var divVal = String(entry.reporter_divisi || entry.reporterDivisi || code).trim().toLowerCase();
      var atVal = String(entry.updated_at || entry.at || entry.tanggal || fallbackUpdatedAt || '').trim();
      var isTuntasVal = entry.is_tuntas !== undefined
        ? Boolean(entry.is_tuntas)
        : (entry.isTuntas !== undefined ? Boolean(entry.isTuntas) : Boolean(textVal));

      normalized[code] = {
        text: textVal,
        laporan: textVal,
        reporter_name: reporterVal,
        reporter_role: roleVal,
        reporter_divisi: divVal,
        reported_by: reporterVal,
        updated_at: atVal,
        is_tuntas: isTuntasVal
      };
    }
  }
  return normalized;
}

function mapDisposisiSummary_(dRow) {
  if (!dRow) return null;
  var laporanPerDivisi = normalizeLaporanPerDivisi_(
    dRow[COL_DISPOSISI.LAPORAN_PER_DIVISI],
    '',
    dRow[COL_DISPOSISI.UPDATED_AT] || ''
  );
  return {
    id: dRow[COL_DISPOSISI.ID],
    disposisi_id: dRow[COL_DISPOSISI.ID],
    wilayah_id: dRow[COL_DISPOSISI.WILAYAH_ID],
    surat_masuk_id: dRow[COL_DISPOSISI.SURAT_MASUK_ID],
    draf_rekomendasi_sekretaris: dRow[COL_DISPOSISI.DRAF_REKOMENDASI_SEKRETARIS] || '',
    instruksi_ketua: dRow[COL_DISPOSISI.INSTRUKSI_KETUA] || '',
    tujuan_divisi_pejabat: dRow[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '',
    target_divisi: String(dRow[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean),
    tingkat_urgensi: dRow[COL_DISPOSISI.TINGKAT_URGENSI] || 'Biasa',
    batas_waktu: dRow[COL_DISPOSISI.BATAS_WAKTU] || '',
    catatan_tambahan: dRow[COL_DISPOSISI.CATATAN_TAMBAHAN] || '',
    paraf_ketua: dRow[COL_DISPOSISI.PARAF_KETUA] || '',
    status: dRow[COL_DISPOSISI.STATUS] || '',
    laporan_tindak_lanjut: dRow[COL_DISPOSISI.LAPORAN_TINDAK_LANJUT] || '',
    laporan_per_divisi: laporanPerDivisi,
    updated_at: dRow[COL_DISPOSISI.UPDATED_AT] || ''
  };
}

function mapDisposisiSummaryForSession_(dRow, session) {
  var dto = mapDisposisiSummary_(dRow);
  if (!dto || !session || session.role !== 'ketua_divisi') return dto;
  var divisi = String(session.divisi || '').toLowerCase();
  var targetList = dto.target_divisi || [];
  if (!divisi || targetList.map(function(value) { return String(value).toLowerCase(); }).indexOf(divisi) === -1) return null;
  var ownReport = dto.laporan_per_divisi && dto.laporan_per_divisi[divisi] ? dto.laporan_per_divisi[divisi] : null;
  dto.laporan_per_divisi = ownReport ? (function() { var out = {}; out[divisi] = ownReport; return out; })() : {};
  dto.laporan_tindak_lanjut = ownReport ? String(ownReport.text || ownReport.laporan || '') : '';
  return dto;
}

function mapSuratMasukRow_(row, dispSummary) {
  var pdfUrl = row[COL_SURAT_MASUK.PDF_FILE_URL] || '';
  return {
    id: row[COL_SURAT_MASUK.ID],
    wilayah_id: row[COL_SURAT_MASUK.WILAYAH_ID],
    no_agenda: row[COL_SURAT_MASUK.NO_AGENDA],
    asal_surat: row[COL_SURAT_MASUK.ASAL_SURAT],
    no_surat_asli: row[COL_SURAT_MASUK.NO_SURAT_ASLI],
    tgl_surat: row[COL_SURAT_MASUK.TGL_SURAT],
    tgl_terima: row[COL_SURAT_MASUK.TGL_TERIMA],
    perihal: row[COL_SURAT_MASUK.PERIHAL],
    ringkasan: row[COL_SURAT_MASUK.RINGKASAN] || '',
    pdf_file_url: pdfUrl,
    pdf_file_id: extractDriveFileId_(pdfUrl),
    status_disposisi: row[COL_SURAT_MASUK.STATUS_DISPOSISI],
    created_at: row[COL_SURAT_MASUK.CREATED_AT] || '',
    disposisi: dispSummary || null
  };
}

function handleGetSuratMasukList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Surat_Masuk', filter);
  var rawDisposisi = dbFind('Sheet_Disposisi', filter);
  if (session.role === 'ketua_divisi') {
    var requestedDivisi = String(session.divisi || '').toLowerCase();
    if (!requestedDivisi) return apiErr_('DIVISION_FORBIDDEN', 'Akun Ketua Divisi belum terikat ke divisi kerja.');
    rawDisposisi = rawDisposisi.filter(function(row) {
      return String(row[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '').split(',').some(function(name) { return String(name).trim().toLowerCase() === requestedDivisi; });
    });
    var targetedIds = {};
    rawDisposisi.forEach(function(row) { targetedIds[String(row[COL_DISPOSISI.SURAT_MASUK_ID] || '')] = true; });
    rawList = rawList.filter(function(row) { return targetedIds[String(row[COL_SURAT_MASUK.ID] || '')] === true; });
  }

  var dispBySuratMasuk = {};
  for (var i = 0; i < rawDisposisi.length; i++) {
    var dRow = rawDisposisi[i];
    dispBySuratMasuk[dRow[COL_DISPOSISI.SURAT_MASUK_ID]] = mapDisposisiSummaryForSession_(dRow, session);
  }

  var list = rawList.map(function(row) {
    return mapSuratMasukRow_(row, dispBySuratMasuk[row[COL_SURAT_MASUK.ID]] || null);
  });

  return apiOk_({ list: list });
}

function handleSaveSuratMasuk_(session, payload) {
  var requestedTargetWilayah = payload && payload.target_wilayah_id ? String(payload.target_wilayah_id).trim() : '';
  var isDppAdmin = String(session && session.wilayahId || '') === 'DPP_PUSAT' &&
    ['superadmin', 'ketua', 'sekretaris'].indexOf(session.role) !== -1;

  var allowedRoles = (requestedTargetWilayah && isDppAdmin)
    ? ['superadmin', 'ketua', 'sekretaris']
    : ['superadmin', 'sekretaris'];
  var roleGuard = assertAllowedRoles_(session, allowedRoles);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId;
  var isDppInstruction = false;
  if (requestedTargetWilayah) {
    if (!isDppAdmin) {
      return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Hanya pimpinan DPP Pusat yang dapat mengarahkan instruksi ke wilayah lain.');
    }
    var targetWilRow = dbFindOne('Sheet_Wilayah', { id: requestedTargetWilayah });
    if (!targetWilRow || !isTrueFlag_(targetWilRow[COL_WILAYAH.IS_ACTIVE])) {
      return apiErr_('VALIDATION', 'Wilayah tujuan instruksi "' + requestedTargetWilayah + '" tidak terdaftar atau tidak aktif.');
    }
    wilayahId = requestedTargetWilayah;
    isDppInstruction = (requestedTargetWilayah !== 'DPP_PUSAT');
  } else {
    var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
    if (!wilGuard.ok) return wilGuard;
    wilayahId = wilGuard.wilayah_id;
  }

  var pdfFileUrl = sanitizeSafeUrl_(payload && (payload.pdf_file_url || payload.pdf_file_id || payload.file_id));
  var base64Upload = payload && (payload.pdf_base64 || payload.file_base64 || payload.base64_data);
  if (base64Upload) {
    var fileName = (payload && (payload.file_name || payload.fileName)) || ('surat-masuk-' + new Date().getTime() + '.pdf');
    var mimeType = (payload && (payload.mime_type || payload.mimeType)) || 'application/pdf';
    var validated = validateAndDecodeUpload_(base64Upload, mimeType, fileName, { category: '02_SURAT_MASUK' });
    if (!validated.ok) return validated;
    var savedFile = saveBase64FileToVault(wilayahId, '02_SURAT_MASUK', fileName, base64Upload, validated.mimeType, true, session.username);
    if (!savedFile.ok) return savedFile;
    pdfFileUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    // Surat masuk is create-only. Generate the ID server-side so callers cannot
    // collide with a private record or cause the response to read that record.
    var suratMasukId = 'SM-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var now = new Date();

    var seqAgenda = getNextSequence(wilayahId, 'AGENDA_MASUK');
    var jktSm = getJakartaDateParts_(now);
    var noAgenda = 'AGD-' + jktSm.year + '-' + ('000' + seqAgenda).slice(-4);
    var rawAsal = (payload && payload.asal_surat) || (isDppInstruction ? 'DPP Pusat APII' : 'Instansi / Perorangan Luar');
    var asalSurat = isDppInstruction && rawAsal.indexOf('[INSTRUKSI DPP PUSAT]') !== 0
      ? '[INSTRUKSI DPP PUSAT] ' + rawAsal
      : rawAsal;

    dbInsert('Sheet_Surat_Masuk', [
      suratMasukId,
      wilayahId,
      noAgenda,
      asalSurat,
      (payload && payload.no_surat_asli) || '-',
      (payload && payload.tgl_surat) || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      (payload && payload.tgl_terima) || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      (payload && payload.perihal) || 'Surat Masuk',
      (payload && payload.ringkasan) || '',
      pdfFileUrl,
      'MENUNGGU_DISPOSISI',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
    ]);

    var dispSummary = null;
    if (isDppInstruction || (payload && (payload.draf_rekomendasi || payload.tujuan_divisi))) {
      var disposisiId = 'DSP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
      var tujuanStr = Array.isArray(payload && payload.tujuan_divisi)
        ? payload.tujuan_divisi.join(',')
        : ((payload && payload.tujuan_divisi) || 'umum');
      var drafText = (payload && payload.draf_rekomendasi) ||
        (isDppInstruction ? ('Instruksi resmi dari DPP Pusat (' + (session.fullname || session.username) + '): ' + ((payload && (payload.ringkasan || payload.perihal)) || '')) : '');
      dbInsert('Sheet_Disposisi', [
        disposisiId,
        wilayahId,
        suratMasukId,
        drafText,
        isDppInstruction ? ('[INSTRUKSI DPP PUSAT] ' + ((payload && payload.ringkasan) || (payload && payload.perihal) || 'Segera ditindaklanjuti DPW.')) : '',
        tujuanStr,
        (payload && payload.tingkat_urgensi) || (isDppInstruction ? 'Segera' : 'Biasa'),
        (payload && payload.batas_waktu) || '',
        (payload && payload.catatan_tambahan) || '',
        '',
        'DRAF_SEKRETARIS',
        '',
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
        '{}'
      ]);
      var dispRow = dbFindOne('Sheet_Disposisi', { id: disposisiId });
      dispSummary = mapDisposisiSummary_(dispRow);
    }

    var savedSm = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    logAudit(session.userId, wilayahId, isDppInstruction ? 'SEND_DPP_INSTRUCTION' : 'REGISTER_SURAT_MASUK', 'SuratMasuk', suratMasukId, {
      no_agenda: noAgenda,
      target_wilayah_id: wilayahId,
      source_wilayah: session.wilayahId
    });

    return apiOk_({
      surat_masuk: mapSuratMasukRow_(savedSm, dispSummary),
      disposisi: dispSummary,
      message: isDppInstruction
        ? 'Instruksi DPP Pusat berhasil dikirimkan langsung ke kotak masuk ' + wilayahId + '.'
        : 'Surat masuk berhasil diregistrasi ke buku agenda digital.'
    });
  }, 10000);
}
