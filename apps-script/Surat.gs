/**
 * SIAP APII v3.3.0 Enterprise - Surat.gs
 * Alur Kerja Persuratan Keluar, Penomoran Sekuensial Atomic, Verifikasi Hash & Drive Vault
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function suratApprovalVersion_(row) {
  var parts = [COL_SURAT_KELUAR.ID, COL_SURAT_KELUAR.WILAYAH_ID, COL_SURAT_KELUAR.NOMOR_SURAT, COL_SURAT_KELUAR.TIPE, COL_SURAT_KELUAR.PERIHAL, COL_SURAT_KELUAR.TUJUAN, COL_SURAT_KELUAR.TANGGAL, COL_SURAT_KELUAR.KONTEN_JSON, COL_SURAT_KELUAR.STATUS, COL_SURAT_KELUAR.CREATED_BY].map(function(index) {
    return String(row[index] === undefined || row[index] === null ? '' : row[index]);
  });
  return sha256Hex_(parts.join('|')).substring(0, 32);
}

function mapSuratRow_(row) {
  return {
    id: row[COL_SURAT_KELUAR.ID],
    wilayah_id: row[COL_SURAT_KELUAR.WILAYAH_ID],
    nomor_surat: row[COL_SURAT_KELUAR.NOMOR_SURAT],
    tipe: row[COL_SURAT_KELUAR.TIPE],
    perihal: row[COL_SURAT_KELUAR.PERIHAL],
    tujuan: row[COL_SURAT_KELUAR.TUJUAN],
    tanggal: row[COL_SURAT_KELUAR.TANGGAL],
    tanggal_hijriah: row[COL_SURAT_KELUAR.TANGGAL_HIJRIAH],
    konten_json: row[COL_SURAT_KELUAR.KONTEN_JSON],
    status: row[COL_SURAT_KELUAR.STATUS],
    signed_by: row[COL_SURAT_KELUAR.SIGNED_BY] || '',
    hash_sha256: row[COL_SURAT_KELUAR.HASH_SHA256] || '',
    pdf_drive_url: row[COL_SURAT_KELUAR.PDF_DRIVE_URL] || '',
    created_by: row[COL_SURAT_KELUAR.CREATED_BY] || '',
    created_at: row[COL_SURAT_KELUAR.CREATED_AT] || '',
    version: suratApprovalVersion_(row),
    catatan_revisi: row[COL_SURAT_KELUAR.CATATAN_REVISI] || ''
  };
}

function handleGetSuratList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Surat', filter);
  return apiOk_({ list: rawList.map(mapSuratRow_) });
}

function handleSaveSurat_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var suratId = (payload && payload.id) || ('SRT-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
    var kopMeta = getKopMetadata(wilayahId);
    var now = new Date();
    var tglStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var hijriFormatted = formatOfficialDateKop(kopMeta.kotaKop, now);

    var status = String((payload && payload.status) || 'DRAFT').trim().toUpperCase();
    if (status !== 'DRAFT' && status !== 'AJUKAN') {
      status = 'AJUKAN';
    }

    var existing = dbFindOne('Sheet_Surat', { id: suratId });
    if (existing) {
      var tenantGuard = assertExistingRecordTenantAccess_(session, existing[COL_SURAT_KELUAR.WILAYAH_ID], 'Naskah surat tidak ditemukan.');
      if (!tenantGuard.ok) return tenantGuard;

      if (String(existing[COL_SURAT_KELUAR.STATUS] || '').toUpperCase() === 'APPROVED') {
        return apiErr_('VALIDATION', 'Surat yang telah disahkan (APPROVED) tidak dapat diubah kembali.');
      }

      var updateMap = {};
      if (payload.tipe !== undefined) updateMap[COL_SURAT_KELUAR.TIPE] = payload.tipe;
      if (payload.perihal !== undefined) updateMap[COL_SURAT_KELUAR.PERIHAL] = payload.perihal;
      if (payload.tujuan !== undefined) updateMap[COL_SURAT_KELUAR.TUJUAN] = payload.tujuan;
      if (payload.konten_json !== undefined) {
        var parsedKonten;
        try {
          parsedKonten = typeof payload.konten_json === 'string' ? JSON.parse(payload.konten_json || '{}') : (payload.konten_json || {});
        } catch (_parseErr) {
          return apiErr_('VALIDATION', 'Format konten_json surat tidak valid.');
        }
        updateMap[COL_SURAT_KELUAR.KONTEN_JSON] = JSON.stringify(parsedKonten);
      }
      updateMap[COL_SURAT_KELUAR.STATUS] = status;
      if (status === 'AJUKAN') {
        updateMap[COL_SURAT_KELUAR.CATATAN_REVISI] = '';
      }
      dbUpdate('Sheet_Surat', COL_SURAT_KELUAR.ID, suratId, updateMap);
    } else {
      var kontenStr = '{}';
      if (payload && payload.konten_json !== undefined) {
        var parsedNewKonten;
        try {
          parsedNewKonten = typeof payload.konten_json === 'string' ? JSON.parse(payload.konten_json || '{}') : (payload.konten_json || {});
        } catch (_parseErrNew) {
          return apiErr_('VALIDATION', 'Format konten_json surat tidak valid.');
        }
        kontenStr = JSON.stringify(parsedNewKonten);
      }

      dbInsert('Sheet_Surat', [
        suratId,
        wilayahId,
        (payload && payload.nomor_surat) || 'DRAFT / BELUM DITERBITKAN',
        (payload && payload.tipe) || 'Surat Tugas',
        (payload && payload.perihal) || 'Penugasan Dakwah',
        (payload && payload.tujuan) || 'Yang Dituju',
        tglStr,
        hijriFormatted,
        kontenStr,
        status,
        '',
        '',
        '',
        session.username,
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
        ''
      ]);
    }

    var savedRow = dbFindOne('Sheet_Surat', { id: suratId });
    logAudit(session.userId, wilayahId, 'SAVE_SURAT', 'SuratKeluar', suratId, { perihal: payload && payload.perihal, status: status });
    return apiOk_({
      surat: mapSuratRow_(savedRow),
      message: 'Draf surat berhasil disimpan.'
    });
  }, 10000);
}

function handleApproveSurat_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var suratId = payload && (payload.surat_id || payload.id);
  if (!suratId) {
    return apiErr_('VALIDATION', 'ID surat wajib disertakan.');
  }
  var isApproved = (payload.is_approved !== false) && (payload.approved !== false) && (payload.status !== 'REJECTED');
  var catatanRevisi = payload.catatan_revisi || payload.catatanRevisi || '';

  return withScriptLock_(function() {
    var suratRow = dbFindOne('Sheet_Surat', { id: suratId });
    if (!suratRow) {
      return apiErr_('NOT_FOUND', 'Naskah surat tidak ditemukan.');
    }

    var wilayahId = suratRow[COL_SURAT_KELUAR.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Naskah surat tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    if (payload && payload.expected_version && String(payload.expected_version) !== suratApprovalVersion_(suratRow)) return apiErr_('STALE_RECORD', 'Naskah berubah setelah konfirmasi dibuka. Muat ulang detail sebelum memutuskan.');
    var originalAuthor = String(suratRow[COL_SURAT_KELUAR.CREATED_BY] || '').trim();
    if (isApproved && session.role !== 'superadmin' && originalAuthor && originalAuthor === String(session.username || '')) return apiErr_('FORBIDDEN_ROLE', 'Pemisahan tugas: pembuat naskah tidak dapat mengesahkan naskah yang sama.');

    var curStatus = String(suratRow[COL_SURAT_KELUAR.STATUS] || '').toUpperCase();
    if (curStatus === 'APPROVED') {
      return apiErr_('VALIDATION', 'Surat ini sudah disahkan sebelumnya.');
    }
    if (isApproved && curStatus !== 'AJUKAN' && curStatus !== 'PENDING_KETUA') {
      return apiErr_('VALIDATION', 'Surat harus diajukan oleh Sekretaris terlebih dahulu sebelum disahkan (Status saat ini: ' + curStatus + ').');
    }

    var kopMeta = getKopMetadata(wilayahId);
    var now = new Date();

    if (!isApproved) {
      var rejectMap = {};
      rejectMap[COL_SURAT_KELUAR.STATUS] = 'REJECTED';
      rejectMap[COL_SURAT_KELUAR.CATATAN_REVISI] = catatanRevisi || 'Perlu perbaikan redaksi oleh Sekretariat.';
      dbUpdate('Sheet_Surat', COL_SURAT_KELUAR.ID, suratId, rejectMap);
      var rejectedRow = dbFindOne('Sheet_Surat', { id: suratId });
      logAudit(session.userId, wilayahId, 'REJECT_SURAT', 'SuratKeluar', suratId, { catatan_revisi: rejectMap[COL_SURAT_KELUAR.CATATAN_REVISI] });
      return apiOk_({
        surat: mapSuratRow_(rejectedRow),
        message: 'Naskah dikembalikan ke Sekretaris dengan catatan revisi.'
      });
    }

    var kodeTipe = 'ST';
    var tipe = String(suratRow[COL_SURAT_KELUAR.TIPE] || '');
    if (tipe.indexOf('Keputusan') !== -1 || /\bSK\b/i.test(tipe)) kodeTipe = 'SK';
    else if (tipe.indexOf('Mandat') !== -1 || /\bSM\b/i.test(tipe)) kodeTipe = 'SM';
    else if (tipe.indexOf('Undangan') !== -1 || /\bUND\b/i.test(tipe)) kodeTipe = 'UND';
    else if (tipe.indexOf('Rekomendasi') !== -1 || /\bREK\b|\bSR\b/i.test(tipe)) kodeTipe = 'REK';
    else if (tipe.indexOf('Maklumat') !== -1 || /\bMAK\b/i.test(tipe)) kodeTipe = 'MAK';
    else if (tipe.indexOf('Edaran') !== -1 || /\bSE\b/i.test(tipe)) kodeTipe = 'SE';

    var counterType = 'SURAT_' + kodeTipe;
    var seqNum = getNextSequence(wilayahId, counterType);
    var padSeq = String(seqNum).padStart(3, '0');
    var jktParts = getJakartaDateParts_(now);
    var romanMonth = toRomanMonth(jktParts.month);
    var year = jktParts.year;

    var nomorResmi = padSeq + '/' + kodeTipe + '-' + kopMeta.kodeSuratTenant + '/' + romanMonth + '/' + year;
    var rawToHash = nomorResmi + '|' + suratRow[COL_SURAT_KELUAR.PERIHAL] + '|' + suratRow[COL_SURAT_KELUAR.TANGGAL] + '|' + session.username;
    var hashSha256 = sha256Hex_(rawToHash);

    var approveMap = {};
    approveMap[COL_SURAT_KELUAR.NOMOR_SURAT] = nomorResmi;
    approveMap[COL_SURAT_KELUAR.STATUS] = 'APPROVED';
    approveMap[COL_SURAT_KELUAR.SIGNED_BY] = session.username;
    approveMap[COL_SURAT_KELUAR.HASH_SHA256] = hashSha256;
    approveMap[COL_SURAT_KELUAR.CATATAN_REVISI] = '';
    dbUpdate('Sheet_Surat', COL_SURAT_KELUAR.ID, suratId, approveMap);

    var approvedRow = dbFindOne('Sheet_Surat', { id: suratId });
    logAudit(session.userId, wilayahId, 'PUBLISH_SURAT', 'SuratKeluar', suratId, {
      nomor_surat: nomorResmi,
      hash_sha256: hashSha256
    });

    return apiOk_({
      surat: mapSuratRow_(approvedRow),
      message: 'Surat dinas resmi berhasil disahkan, ditandatangani, dan diterbitkan.'
    });
  }, 10000);
}

function handleGenerateSKKepengurusan_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  var namaWilayah = wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Wilayah';
  var konsideran = getKonsideranSKStruktur(namaWilayah, payload && payload.periode_tahun);

  if (payload && payload.menimbang) {
    konsideran.menimbang = Array.isArray(payload.menimbang) ? payload.menimbang : [String(payload.menimbang)];
  }
  if (payload && payload.memutuskan) {
    konsideran.memutuskan = Array.isArray(payload.memutuskan) ? payload.memutuskan : [String(payload.memutuskan)];
  }

  var perihal = (payload && (payload.perihal || payload.judul)) || ('Pengesahan Susunan Personalia Pengurus ' + namaWilayah);
  var tujuan = (payload && payload.tujuan) || ('Jajaran Pengurus & Anggota ' + namaWilayah);
  var kontenJson = {
    kode_perihal: 'SK',
    is_dual_signature: true,
    konsideran: konsideran,
    personalia: (payload && payload.personalia_list) || []
  };
  if (payload && payload.isi) {
    kontenJson.isi = payload.isi;
  }

  return handleSaveSurat_(session, {
    wilayah_id: wilayahId,
    tipe: 'Surat Keputusan (SK)',
    perihal: perihal,
    tujuan: tujuan,
    konten_json: kontenJson,
    status: 'AJUKAN'
  });
}
