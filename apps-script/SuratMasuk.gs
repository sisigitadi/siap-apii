/**
 * SIAP APII v3.2.0 Enterprise - SuratMasuk.gs
 * Manajemen Buku Agenda Digital Surat Masuk & Registrasi Berkas Scan/PDF
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII) - SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023
 */

function mapDisposisiSummary_(dRow) {
  if (!dRow) return null;
  var laporanPerDivisi = {};
  try {
    if (dRow[COL_DISPOSISI.LAPORAN_PER_DIVISI]) {
      laporanPerDivisi = JSON.parse(dRow[COL_DISPOSISI.LAPORAN_PER_DIVISI]);
    }
  } catch (e) {
    laporanPerDivisi = {};
  }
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
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Surat_Masuk', filter, 200);
  var rawDisposisi = dbFind('Sheet_Disposisi', filter, 300);

  var dispBySuratMasuk = {};
  for (var i = 0; i < rawDisposisi.length; i++) {
    var dRow = rawDisposisi[i];
    dispBySuratMasuk[dRow[COL_DISPOSISI.SURAT_MASUK_ID]] = mapDisposisiSummary_(dRow);
  }

  var list = rawList.map(function(row) {
    return mapSuratMasukRow_(row, dispBySuratMasuk[row[COL_SURAT_MASUK.ID]] || null);
  });

  return apiOk_({ list: list });
}

function handleSaveSuratMasuk_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);

  var pdfFileUrl = (payload && (payload.pdf_file_url || payload.pdf_file_id || payload.file_id)) || '';
  var base64Upload = payload && (payload.pdf_base64 || payload.file_base64 || payload.base64_data);
  if (base64Upload) {
    var fileName = (payload && (payload.file_name || payload.fileName)) || ('surat-masuk-' + new Date().getTime() + '.pdf');
    var mimeType = (payload && (payload.mime_type || payload.mimeType)) || 'application/pdf';
    var validated = validateAndDecodeUpload_(base64Upload, mimeType, fileName, { category: '02_SURAT_MASUK' });
    if (!validated.ok) return validated;
    var savedFile = saveBase64FileToVault(wilayahId, '02_SURAT_MASUK', fileName, base64Upload, validated.mimeType, true);
    if (!savedFile.ok) return savedFile;
    pdfFileUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var suratMasukId = (payload && payload.id) || ('SM-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000));
    var now = new Date();

    var seqAgenda = getNextSequence(wilayahId, 'AGENDA_MASUK');
    var noAgenda = 'AGD-' + now.getFullYear() + '-' + ('000' + seqAgenda).slice(-4);

    dbInsert('Sheet_Surat_Masuk', [
      suratMasukId,
      wilayahId,
      noAgenda,
      (payload && payload.asal_surat) || 'Instansi / Perorangan Luar',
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
    if (payload && (payload.draf_rekomendasi || payload.tujuan_divisi)) {
      var disposisiId = 'DSP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 100);
      var tujuanStr = Array.isArray(payload.tujuan_divisi) ? payload.tujuan_divisi.join(',') : (payload.tujuan_divisi || 'humas');
      dbInsert('Sheet_Disposisi', [
        disposisiId,
        wilayahId,
        suratMasukId,
        payload.draf_rekomendasi || '',
        '',
        tujuanStr,
        payload.tingkat_urgensi || 'Biasa',
        payload.batas_waktu || '',
        payload.catatan_tambahan || '',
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
    logAudit(session.userId, wilayahId, 'REGISTER_SURAT_MASUK', 'SuratMasuk', suratMasukId, { no_agenda: noAgenda });

    return apiOk_({
      surat_masuk: mapSuratMasukRow_(savedSm, dispSummary),
      disposisi: dispSummary,
      message: 'Surat masuk berhasil diregistrasi ke buku agenda digital.'
    });
  }, 10000);
}
