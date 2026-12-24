/**
 * SIAP APII v3.3.0 Enterprise - Disposisi.gs
 * Lembar Disposisi Digital Berjenjang, Rekomendasi Sekretaris & Distribusi Multi-Divisi
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function handleGetDisposisiList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawDisposisi = dbFind('Sheet_Disposisi', filter);
  if (session.role === 'ketua_divisi') {
    var requestedDivisi = String(session.divisi || '').toLowerCase();
    if (!requestedDivisi) return apiErr_('DIVISION_FORBIDDEN', 'Akun Ketua Divisi belum terikat ke divisi kerja.');
    rawDisposisi = rawDisposisi.filter(function(row) {
      return String(row[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '').split(',').some(function(name) { return String(name).trim().toLowerCase() === requestedDivisi; });
    });
  }
  var rawSm = dbFind('Sheet_Surat_Masuk', filter);

  var smById = {};
  for (var i = 0; i < rawSm.length; i++) {
    smById[rawSm[i][COL_SURAT_MASUK.ID]] = rawSm[i];
  }

  var list = rawDisposisi.map(function(dRow) {
    var dto = mapDisposisiSummaryForSession_(dRow, session);
    var sm = smById[dto.surat_masuk_id];
    if (sm) {
      dto.no_agenda = sm[COL_SURAT_MASUK.NO_AGENDA];
      dto.asal_surat = sm[COL_SURAT_MASUK.ASAL_SURAT];
      dto.perihal = sm[COL_SURAT_MASUK.PERIHAL];
    }
    return dto;
  });

  return apiOk_({ list: list });
}

function handleSaveDisposisi_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var suratMasukId = payload && (payload.surat_masuk_id || payload.id);
  if (!suratMasukId) {
    return apiErr_('VALIDATION', 'ID surat masuk wajib disertakan.');
  }

  return withScriptLock_(function() {
    var smRow = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    if (!smRow) {
      return apiErr_('NOT_FOUND', 'Agenda surat masuk tidak ditemukan.');
    }

    var wilayahId = smRow[COL_SURAT_MASUK.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Agenda surat masuk tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var disposisiId = 'DSP-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var rawDivisi = payload.tujuan_divisi_pejabat || payload.target_divisi || payload.targetDivisi;
    var targetDivisiStr = Array.isArray(rawDivisi) ? rawDivisi.join(',') : (rawDivisi || 'humas');
    var instruksi = payload.instruksi_ketua || payload.instruksiKetua || '[1] Tindak Lanjuti Sesuai Ketentuan';

    var existing = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    if (existing) {
      disposisiId = existing[COL_DISPOSISI.ID];
      var updateMap = {};
      updateMap[COL_DISPOSISI.INSTRUKSI_KETUA] = instruksi;
      updateMap[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] = targetDivisiStr;
      updateMap[COL_DISPOSISI.TINGKAT_URGENSI] = payload.tingkat_urgensi || existing[COL_DISPOSISI.TINGKAT_URGENSI] || 'Biasa';
      updateMap[COL_DISPOSISI.BATAS_WAKTU] = payload.batas_waktu || existing[COL_DISPOSISI.BATAS_WAKTU] || '';
      updateMap[COL_DISPOSISI.CATATAN_TAMBAHAN] = payload.catatan_tambahan || '';
      updateMap[COL_DISPOSISI.PARAF_KETUA] = session.username;
      updateMap[COL_DISPOSISI.STATUS] = 'DIDISPOSISIKAN';
      updateMap[COL_DISPOSISI.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_Disposisi', COL_DISPOSISI.SURAT_MASUK_ID, suratMasukId, updateMap);
    } else {
      dbInsert('Sheet_Disposisi', [
        disposisiId,
        wilayahId,
        suratMasukId,
        payload.draf_rekomendasi || '',
        instruksi,
        targetDivisiStr,
        payload.tingkat_urgensi || 'Biasa',
        payload.batas_waktu || '',
        payload.catatan_tambahan || '',
        session.username,
        'DIDISPOSISIKAN',
        '',
        nowStr,
        '{}'
      ]);
    }

    var smUpdate = {};
    smUpdate[COL_SURAT_MASUK.STATUS_DISPOSISI] = 'SUDAH_DIDISPOSISIKAN';
    dbUpdate('Sheet_Surat_Masuk', COL_SURAT_MASUK.ID, suratMasukId, smUpdate);

    var savedDisp = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    var savedSm = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    var dispDto = mapDisposisiSummary_(savedDisp);

    logAudit(session.userId, wilayahId, 'APPROVE_DISPOSISI', 'Disposisi', disposisiId, {
      surat_masuk_id: suratMasukId,
      instruksi: instruksi,
      tujuan: targetDivisiStr
    });

    return apiOk_({
      disposisi: dispDto,
      surat_masuk: mapSuratMasukRow_(savedSm, dispDto),
      message: 'Lembar disposisi resmi berhasil disahkan dan didistribusikan ke divisi terkait.'
    });
  }, 10000);
}

function handleUpdateDisposisiProgress_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var suratMasukId = payload && (payload.surat_masuk_id || payload.id);
  if (!suratMasukId) {
    return apiErr_('VALIDATION', 'ID surat masuk wajib disertakan.');
  }

  return withScriptLock_(function() {
    var dispRow = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    var smRow = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    if (!dispRow && !smRow) {
      return apiErr_('NOT_FOUND', 'Data disposisi atau surat masuk tidak ditemukan.');
    }

    var recordWilayah = dispRow ? dispRow[COL_DISPOSISI.WILAYAH_ID] : smRow[COL_SURAT_MASUK.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, recordWilayah, 'Data disposisi atau surat masuk tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var targetStr = dispRow ? String(dispRow[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '') : '';
    var targetList = targetStr.split(',').map(function(s) { return s.trim().toLowerCase(); }).filter(Boolean);

    var divisiKode = String(payload.divisi_kode || payload.divisi || session.divisi || '').toLowerCase();
    if (session.role === 'ketua_divisi') {
      if (!session.divisi) {
        return apiErr_('DIVISION_FORBIDDEN', 'Akses Ditolak: Akun Ketua Divisi belum terikat ke divisi kerja.');
      }
      divisiKode = String(session.divisi).toLowerCase();
      if (targetList.length > 0 && targetList.indexOf(divisiKode) === -1) {
        return apiErr_('DIVISION_FORBIDDEN', 'Akses Ditolak: Disposisi ini tidak ditujukan kepada divisi "' + divisiKode + '".');
      }
    }
    if (!divisiKode) {
      divisiKode = targetList[0] || 'umum';
    }
    if (dispRow && String(dispRow[COL_DISPOSISI.STATUS] || '').toUpperCase() === 'SELESAI_DITINDAKLANJUTI' && payload.is_tuntas === false) {
      return apiErr_('VALIDATION', 'Disposisi yang sudah berstatus SELESAI_DITINDAKLANJUTI tidak dapat diturunkan kembali ke DALAM_PROGRES.');
    }

    var laporanTindakLanjut = String(payload.laporan_tindak_lanjut || payload.laporan || payload.text || '').trim();
    if (!laporanTindakLanjut) {
      return apiErr_('VALIDATION', 'Laporan tindak lanjut divisi wajib diisi.');
    }
    var isTuntas = payload.is_tuntas !== false;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var userFullName = String(session.fullname || session.username || 'Pengurus Divisi').trim();

    var laporanPerDivisi = normalizeLaporanPerDivisi_(
      dispRow ? dispRow[COL_DISPOSISI.LAPORAN_PER_DIVISI] : '',
      '',
      dispRow ? (dispRow[COL_DISPOSISI.UPDATED_AT] || nowStr) : nowStr
    );

    laporanPerDivisi[divisiKode] = {
      text: laporanTindakLanjut,
      laporan: laporanTindakLanjut,
      reporter_name: userFullName,
      reporter_role: session.role || 'ketua_divisi',
      reporter_divisi: divisiKode,
      reported_by: userFullName,
      updated_at: nowStr,
      is_tuntas: isTuntas
    };

    var allDone = false;
    if (targetList.length > 0) {
      var completedCount = 0;
      for (var i = 0; i < targetList.length; i++) {
        var entry = laporanPerDivisi[targetList[i]];
        var hasText = entry && String(entry.text || entry.laporan || '').trim().length > 0;
        var hasReporter = entry && String(entry.reporter_name || '').trim().length > 0 && String(entry.reporter_name).trim() !== '-';
        var entryDone = Boolean(entry && (entry.is_tuntas === true || entry.isTuntas === true) && hasText && hasReporter);
        if (entryDone) {
          completedCount++;
        }
      }
      allDone = completedCount === targetList.length;
    } else {
      allDone = isTuntas && laporanTindakLanjut.length > 0 && userFullName.length > 0;
    }

    var status = allDone ? 'SELESAI_DITINDAKLANJUTI' : 'DALAM_PROGRES';

    if (dispRow) {
      var dispUpdate = {};
      dispUpdate[COL_DISPOSISI.STATUS] = status;
      dispUpdate[COL_DISPOSISI.LAPORAN_TINDAK_LANJUT] = laporanTindakLanjut;
      dispUpdate[COL_DISPOSISI.UPDATED_AT] = nowStr;
      dispUpdate[COL_DISPOSISI.LAPORAN_PER_DIVISI] = JSON.stringify(laporanPerDivisi);
      dbUpdate('Sheet_Disposisi', COL_DISPOSISI.SURAT_MASUK_ID, suratMasukId, dispUpdate);
    }

    var smUpdate = {};
    smUpdate[COL_SURAT_MASUK.STATUS_DISPOSISI] = allDone ? 'SELESAI' : 'DALAM_PROGRES';
    dbUpdate('Sheet_Surat_Masuk', COL_SURAT_MASUK.ID, suratMasukId, smUpdate);

    var savedDisp = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    var savedSm = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    var dispDto = savedDisp ? mapDisposisiSummaryForSession_(savedDisp, session) : null;

    logAudit(session.userId, recordWilayah, 'UPDATE_DISPOSISI_PROGRESS', 'Disposisi', suratMasukId, {
      divisi: divisiKode,
      status: status,
      all_done: allDone
    });

    return apiOk_({
      disposisi: dispDto,
      surat_masuk: savedSm ? mapSuratMasukRow_(savedSm, dispDto) : null,
      message: allDone ? 'Seluruh divisi tujuan telah menuntaskan laporan disposisi.' : 'Laporan progres divisi "' + divisiKode + '" berhasil dicatat (menunggu divisi lain).'
    });
  }, 10000);
}
