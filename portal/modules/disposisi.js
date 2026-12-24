/**
 * SIAP APII Enterprise v3.2.0 - Module Disposisi & Surat Masuk
 * Adapters (Sheet_Surat_Masuk & Sheet_Disposisi), Repo registration, and DemoBackend handlers.
 */
const DisposisiModule = (() => {
  const MAX_PDF_BYTES = 5 * 1024 * 1024;
  const MAX_IMAGE_BYTES = 500 * 1024;
  const MAX_KTP_BYTES = 200 * 1024;
  const ALLOWED_MIMES = ['image/webp', 'image/jpeg', 'image/png', 'application/pdf'];
  const PRIVATE_CATEGORIES = new Set([
    '02_SURAT_MASUK',
    '03_BUKTI_KAS',
    '04_LPJ_DIVISI',
    '05_BERKAS_KTA',
    '07_ADVOKASI_HUKUM',
    '08_MUALLAF_CARE',
    '10_RISALAH_RAPAT'
  ]);

  let cache = {
    suratMasuk: [],
    disposisiList: [],
    tenant: null,
    loaded: false
  };

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function formatDateDDMMYYYY(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateDDMMYYYY === 'function') {
      return Adapters.normalizeDateDDMMYYYY(val);
    }
    return String(val);
  }

  function formatDateTimeDDMMYYYY(d = new Date()) {
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateTimeDDMMYYYY === 'function') {
      return Adapters.normalizeDateTimeDDMMYYYY(d);
    }
    if (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') {
      return State.formatWaktu(d);
    }
    return String(d);
  }

  function extractDriveFileId(idOrUrl) {
    const raw = String(idOrUrl || '').trim();
    if (!raw || raw === '#') return '';
    if (raw.indexOf('vault://') === 0) return raw.substring(8);
    const mLocal = raw.match(/\/local-drive\/(?:file|download)\/([^/?#]+)/);
    if (mLocal) return mLocal[1];
    const mGoogle = raw.match(/\/file\/d\/([^/?#]+)/);
    if (mGoogle) return mGoogle[1];
    const mQuery = raw.match(/[?&]id=([^&]+)/);
    if (mQuery) return mQuery[1];
    if (!raw.includes('/') && !/^https?:/i.test(raw)) return raw;
    return '';
  }

  function parseTargetDivisi(rawArray, rawStr) {
    if (Array.isArray(rawArray)) {
      return rawArray.map(s => String(s || '').trim().toLowerCase()).filter(Boolean);
    }
    const source = rawStr !== undefined ? rawStr : rawArray;
    if (!source) return [];
    return String(source)
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
  }

  function isValidDivisiReport(entry) {
    if (!entry || typeof entry !== 'object') return false;
    const text = String(entry.text !== undefined ? entry.text : (entry.laporan !== undefined ? entry.laporan : '')).trim();
    const reporter = String(
      entry.reporter || entry.reporter_name || entry.reporterName || entry.reported_by || entry.reportedBy || entry.pelapor || ''
    ).trim();
    if (!text || text === '-' || text.toLowerCase() === 'undefined') return false;
    if (!reporter || reporter === '-' || reporter.toLowerCase() === 'undefined') return false;
    return true;
  }

  function parseLaporanPerDivisi(raw) {
    let obj = {};
    if (!raw) return {};
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return {};
      try {
        obj = JSON.parse(trimmed);
      } catch (e) {
        return {};
      }
    } else if (typeof raw === 'object' && !Array.isArray(raw)) {
      obj = raw;
    } else {
      return {};
    }

    if (!obj || typeof obj !== 'object') return {};
    const adapted = (typeof Adapters !== 'undefined' && typeof Adapters.normalizeLaporanPerDivisi === 'function')
      ? Adapters.normalizeLaporanPerDivisi(obj)
      : {};
    const normalized = {};
    Object.keys(obj).forEach((divKey) => {
      const entry = obj[divKey];
      const code = String(divKey || '').trim().toLowerCase();
      if (!code || entry === undefined || entry === null) return;
      if (typeof entry === 'string') {
        const cleanText = entry.trim();
        const fromAdp = adapted[code] || {};
        normalized[code] = {
          text: cleanText,
          laporan: cleanText,
          reporter: fromAdp.reporter || 'Pengurus Divisi',
          reporterRole: fromAdp.reporterRole || 'Ketua Divisi',
          reporterDivisi: fromAdp.reporterDivisi || code,
          at: fromAdp.at || '',
          isTuntas: true
        };
        return;
      }
      if (typeof entry === 'object') {
        const fromAdp = adapted[code] || {};
        const rawText = entry.text !== undefined ? entry.text : (entry.laporan !== undefined ? entry.laporan : '');
        const text = String(rawText === undefined || rawText === null ? '' : rawText).trim();
        const rawReporter = entry.reporter || entry.reporter_name || entry.reporterName || entry.reported_by || entry.reportedBy || entry.pelapor || '';
        const reporterClean = String(rawReporter === undefined || rawReporter === null ? '' : rawReporter).trim();
        const reporter = (reporterClean && reporterClean.toLowerCase() !== 'undefined' && reporterClean !== '-')
          ? reporterClean
          : '';
        const reporterRole = String(fromAdp.reporterRole || entry.reporterRole || entry.reporter_role || '').trim();
        const reporterDivisi = String(fromAdp.reporterDivisi || entry.reporterDivisi || entry.reporter_divisi || code).trim().toLowerCase();
        const rawAt = fromAdp.at || entry.at || entry.updated_at || entry.updatedAt || entry.tanggal || '';
        const at = rawAt ? formatDateDDMMYYYY(rawAt) : '';
        const isTuntas = entry.is_tuntas !== undefined
          ? Boolean(entry.is_tuntas)
          : (entry.isTuntas !== undefined ? Boolean(entry.isTuntas) : true);
        normalized[code] = {
          text: text.toLowerCase() === 'undefined' ? '' : text,
          laporan: text.toLowerCase() === 'undefined' ? '' : text,
          reporter,
          reporterRole: reporterRole.toLowerCase() === 'undefined' ? '' : reporterRole,
          reporterDivisi,
          at: String(at || '').toLowerCase() === 'undefined' ? '' : (at || ''),
          isTuntas
        };
      }
    });
    return normalized;
  }

  const fromServer = {
    disposisi(row) {
      if (!row || typeof row !== 'object') return null;
      const targetDivisi = parseTargetDivisi(row.target_divisi || row.targetDivisi, row.tujuan_divisi_pejabat || row.tujuanDivisiPejabat);
      return {
        id: row.id || row.disposisi_id || '',
        disposisiId: row.disposisi_id || row.id || '',
        tenantId: row.wilayah_id || row.tenant_id || row.tenantId || 'DPP_PUSAT',
        wilayahId: row.wilayah_id || row.tenant_id || row.tenantId || 'DPP_PUSAT',
        suratMasukId: row.surat_masuk_id || row.suratMasukId || '',
        drafRekomendasiSekretaris: row.draf_rekomendasi_sekretaris || row.drafRekomendasiSekretaris || row.draf_rekomendasi || '',
        instruksiKetua: row.instruksi_ketua || row.instruksiKetua || '',
        tujuanDivisiPejabat: row.tujuan_divisi_pejabat || targetDivisi.join(','),
        targetDivisi,
        tingkatUrgensi: row.tingkat_urgensi || row.tingkatUrgensi || 'Biasa',
        batasWaktu: formatDateDDMMYYYY(row.batas_waktu || row.batasWaktu),
        catatanTambahan: row.catatan_tambahan || row.catatanTambahan || '',
        parafKetua: row.paraf_ketua || row.parafKetua || null,
        status: row.status || '',
        laporanTindakLanjut: row.laporan_tindak_lanjut || row.laporanTindakLanjut || '',
        laporanPerDivisi: parseLaporanPerDivisi(row.laporan_per_divisi || row.laporanPerDivisi),
        updatedAt: formatDateDDMMYYYY(row.updated_at || row.updatedAt),
        noAgenda: row.no_agenda || row.noAgenda || '',
        asalSurat: row.asal_surat || row.asalSurat || '',
        perihal: row.perihal || ''
      };
    },

    suratMasuk(row, disposisiOverride = null) {
      if (!row || typeof row !== 'object') return null;
      const disp = disposisiOverride || (row.disposisi ? fromServer.disposisi(row.disposisi) : null);
      const pdfUrl = row.pdf_file_url || row.pdfFileUrl || '#';
      const pdfFileId = row.pdf_file_id || row.file_id || row.pdfFileId || extractDriveFileId(pdfUrl);
      const targetDivisi = (disp && disp.targetDivisi && disp.targetDivisi.length > 0)
        ? disp.targetDivisi
        : parseTargetDivisi(row.target_divisi || row.targetDivisi, row.tujuan_divisi_pejabat);
      const laporanPerDivisi = (disp && disp.laporanPerDivisi && Object.keys(disp.laporanPerDivisi).length > 0)
        ? disp.laporanPerDivisi
        : parseLaporanPerDivisi(row.laporan_per_divisi || row.laporanPerDivisi);

      return {
        id: row.id || '',
        tenantId: row.wilayah_id || row.tenant_id || row.tenantId || 'DPP_PUSAT',
        wilayahId: row.wilayah_id || row.tenant_id || row.tenantId || 'DPP_PUSAT',
        noAgenda: row.no_agenda || row.noAgenda || '',
        asalSurat: row.asal_surat || row.asalSurat || '',
        noSuratAsli: row.no_surat_asli || row.noSuratAsli || '-',
        tglSurat: formatDateDDMMYYYY(row.tgl_surat || row.tglSurat),
        tglTerima: formatDateDDMMYYYY(row.tgl_terima || row.tglTerima),
        perihal: row.perihal || '',
        ringkasan: row.ringkasan || '',
        pdfFileUrl: pdfUrl || '#',
        pdfFileId: pdfFileId || '',
        attachmentName: row.attachment_name || row.attachmentName || (pdfFileId ? `Lampiran-${row.no_agenda || row.id}` : ''),
        attachmentType: row.attachment_type || row.attachmentType || '',
        attachmentSizeKb: Number(row.attachment_size_kb || row.attachmentSizeKb || 0),
        statusDisposisi: row.status_disposisi || row.statusDisposisi || 'MENUNGGU_DISPOSISI',
        createdAt: formatDateDDMMYYYY(row.created_at || row.createdAt),
        disposisiId: (disp && disp.id) || row.disposisi_id || '',
        drafRekomendasiSekretaris: (disp && disp.drafRekomendasiSekretaris) || row.draf_rekomendasi_sekretaris || row.drafRekomendasiSekretaris || '',
        targetDivisi,
        tingkatUrgensi: (disp && disp.tingkatUrgensi) || row.tingkat_urgensi || row.tingkatUrgensi || 'Biasa',
        instruksiKetua: (disp && disp.instruksiKetua) || row.instruksi_ketua || row.instruksiKetua || '',
        batasWaktu: (disp && disp.batasWaktu) || formatDateDDMMYYYY(row.batas_waktu || row.batasWaktu),
        catatanTambahan: (disp && disp.catatanTambahan) || row.catatan_tambahan || row.catatanTambahan || '',
        parafKetua: (disp && disp.parafKetua) || row.paraf_ketua || row.parafKetua || null,
        laporanPerDivisi,
        laporanTindakLanjut: (disp && disp.laporanTindakLanjut) || row.laporan_tindak_lanjut || row.laporanTindakLanjut || '',
        disposisiStatus: (disp && disp.status) || ''
      };
    }
  };

  function mergeSuratMasukAndDisposisi(smList, dispList) {
    const list = Array.isArray(smList) ? smList.slice() : [];
    const dispBySmId = new Map();
    (Array.isArray(dispList) ? dispList : []).forEach((d) => {
      if (d && d.suratMasukId) dispBySmId.set(d.suratMasukId, d);
    });
    return list.map((sm) => {
      const disp = dispBySmId.get(sm.id);
      if (!disp) return sm;
      return Object.assign({}, sm, {
        disposisiId: disp.id || sm.disposisiId,
        drafRekomendasiSekretaris: disp.drafRekomendasiSekretaris || sm.drafRekomendasiSekretaris,
        targetDivisi: (disp.targetDivisi && disp.targetDivisi.length > 0) ? disp.targetDivisi : sm.targetDivisi,
        tingkatUrgensi: disp.tingkatUrgensi || sm.tingkatUrgensi,
        instruksiKetua: disp.instruksiKetua || sm.instruksiKetua,
        batasWaktu: disp.batasWaktu || sm.batasWaktu,
        catatanTambahan: disp.catatanTambahan || sm.catatanTambahan,
        parafKetua: disp.parafKetua || sm.parafKetua,
        laporanPerDivisi: (disp.laporanPerDivisi && Object.keys(disp.laporanPerDivisi).length > 0)
          ? disp.laporanPerDivisi
          : sm.laporanPerDivisi,
        laporanTindakLanjut: disp.laporanTindakLanjut || sm.laporanTindakLanjut,
        disposisiStatus: disp.status || sm.disposisiStatus
      });
    });
  }

  function syncStateCache() {
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.patchDb === 'function') {
      State.patchDb({
        suratMasuk: cache.suratMasuk.slice(),
        disposisiList: cache.disposisiList.slice()
      });
    }
  }

  function upsertFromServerResponse(data) {
    if (!data || typeof data !== 'object') return null;
    const rawDisp = data.disposisi || null;
    const adaptedDisp = rawDisp ? fromServer.disposisi(rawDisp) : null;
    if (adaptedDisp) {
      const dIdx = cache.disposisiList.findIndex(d => d.suratMasukId === adaptedDisp.suratMasukId || d.id === adaptedDisp.id);
      if (dIdx >= 0) cache.disposisiList[dIdx] = adaptedDisp;
      else cache.disposisiList.unshift(adaptedDisp);
    }

    let adaptedSm = null;
    if (data.surat_masuk) {
      adaptedSm = fromServer.suratMasuk(data.surat_masuk, adaptedDisp);
    } else if (adaptedDisp) {
      const existing = cache.suratMasuk.find(s => s.id === adaptedDisp.suratMasukId);
      if (existing) {
        adaptedSm = mergeSuratMasukAndDisposisi([existing], [adaptedDisp])[0];
      }
    }

    if (adaptedSm) {
      const idx = cache.suratMasuk.findIndex(s => s.id === adaptedSm.id);
      if (idx >= 0) cache.suratMasuk[idx] = adaptedSm;
      else cache.suratMasuk.unshift(adaptedSm);
      cache.loaded = true;
    }

    syncStateCache();
    return adaptedSm;
  }

  function getSuratMasukList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
      if (!user || !['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'].includes(user.role)) return [];
      const db = State.getDb();
      const rawList = Array.isArray(db.suratMasuk) ? db.suratMasuk : [];
      const isNational = isNationalExec(user);
      const requestedTenant = isNational && cache.tenant ? cache.tenant : user.tenantId;
      const divisi = String(user.divisi || '').toLowerCase();
      if (user.role === 'ketua_divisi' && !divisi) return [];
      return rawList
        .filter(sm => requestedTenant === 'ALL' || !sm.tenantId || sm.tenantId === requestedTenant)
        .map((sm) => {
          const targetDivisi = Array.isArray(sm.targetDivisi) ? sm.targetDivisi.slice() : parseTargetDivisi(sm.targetDivisi);
          const laporanPerDivisi = parseLaporanPerDivisi(sm.laporanPerDivisi);
          const dto = Object.assign({}, sm, {
            targetDivisi,
            laporanPerDivisi,
            pdfFileId: sm.pdfFileId || extractDriveFileId(sm.pdfFileUrl)
          });
          if (user.role === 'ketua_divisi') {
            if (!targetDivisi.some(value => String(value || '').toLowerCase() === divisi)) return null;
            const ownReport = laporanPerDivisi[divisi] || null;
            dto.laporanPerDivisi = ownReport ? { [divisi]: ownReport } : {};
            dto.laporanTindakLanjut = ownReport ? String(ownReport.text || ownReport.laporan || '') : '';
          }
          return dto;
        })
        .filter(Boolean);
    }
    return cache.suratMasuk.slice();
  }

  function resetCache() {
    cache = {
      suratMasuk: [],
      disposisiList: [],
      tenant: null,
      loaded: false
    };
  }

  // Demo backend handlers (active only in Demo Mode)
  function isNationalExec(user) {
    if (!user) return false;
    if (user.role === 'superadmin') return true;
    if (user.isNationalExecutive) return true;
    return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role) && user.tenantId === 'DPP_PUSAT';
  }

  function resolveAuthorizedWilayah(session, reqWilayah) {
    const user = session && session.user;
    const baseTenant = (user && user.tenantId) || 'DPP_PUSAT';
    if (isNationalExec(user)) {
      return reqWilayah || baseTenant;
    }
    return baseTenant;
  }

  function isReadOnly(user) {
    return Boolean(user && (user.role === 'pembina' || user.role === 'pengawas'));
  }

  function toSnakeDisposisi(sm) {
    const targetDivs = Array.isArray(sm.targetDivisi) ? sm.targetDivisi : parseTargetDivisi(sm.targetDivisi);
    const laporanMap = parseLaporanPerDivisi(sm.laporanPerDivisi);
    const snakeLaporan = {};
    Object.keys(laporanMap).forEach((code) => {
      const e = laporanMap[code];
      snakeLaporan[code] = {
        laporan: e.text || e.laporan || '',
        is_tuntas: e.isTuntas !== false,
        reported_by: e.reporter || '-',
        updated_at: e.at || ''
      };
    });

    let dispStatus = 'DRAF_SEKRETARIS';
    if (sm.statusDisposisi === 'SELESAI' || sm.statusDisposisi === 'SELESAI_DITINDAKLANJUTI') {
      dispStatus = 'SELESAI_DITINDAKLANJUTI';
    } else if (sm.statusDisposisi === 'IN_PROGRESS' || sm.statusDisposisi === 'DALAM_PROGRES') {
      dispStatus = Object.keys(snakeLaporan).length > 0 ? 'DALAM_PROGRES' : 'DIDISPOSISIKAN';
    } else if (sm.statusDisposisi === 'DISPOSISI_TERBIT' || sm.statusDisposisi === 'SUDAH_DIDISPOSISIKAN') {
      dispStatus = 'DIDISPOSISIKAN';
    }

    return {
      id: sm.disposisiId || ('DSP-' + sm.id),
      disposisi_id: sm.disposisiId || ('DSP-' + sm.id),
      wilayah_id: sm.tenantId || 'DPP_PUSAT',
      surat_masuk_id: sm.id,
      draf_rekomendasi_sekretaris: sm.drafRekomendasiSekretaris || '',
      instruksi_ketua: sm.instruksiKetua || '',
      tujuan_divisi_pejabat: targetDivs.join(','),
      target_divisi: targetDivs,
      tingkat_urgensi: sm.tingkatUrgensi || 'Biasa',
      batas_waktu: sm.batasWaktu || '',
      catatan_tambahan: sm.catatanTambahan || '',
      paraf_ketua: sm.parafKetua || '',
      status: dispStatus,
      laporan_tindak_lanjut: sm.laporanTindakLanjut || '',
      laporan_per_divisi: snakeLaporan,
      updated_at: sm.updatedAt || sm.tglTerima || ''
    };
  }

  function toSnakeSuratMasuk(sm) {
    const disp = toSnakeDisposisi(sm);
    return {
      id: sm.id,
      wilayah_id: sm.tenantId || 'DPP_PUSAT',
      no_agenda: sm.noAgenda || '',
      asal_surat: sm.asalSurat || '',
      no_surat_asli: sm.noSuratAsli || '-',
      tgl_surat: sm.tglSurat || '',
      tgl_terima: sm.tglTerima || '',
      perihal: sm.perihal || '',
      ringkasan: sm.ringkasan || '',
      pdf_file_url: sm.pdfFileUrl || '#',
      pdf_file_id: sm.pdfFileId || extractDriveFileId(sm.pdfFileUrl),
      attachment_name: sm.attachmentName || '',
      attachment_type: sm.attachmentType || '',
      attachment_size_kb: sm.attachmentSizeKb || 0,
      status_disposisi: sm.statusDisposisi || 'PENDING_KETUA',
      created_at: sm.createdAt || sm.tglTerima || '',
      disposisi: disp
    };
  }

  function filterDisposisiForUser(sm, user) {
    const dto = toSnakeDisposisi(sm);
    if (!user || user.role !== 'ketua_divisi') return dto;
    const divisi = String(user.divisi || '').toLowerCase();
    const targets = (dto.target_divisi || []).map(value => String(value || '').toLowerCase());
    if (!divisi || !targets.includes(divisi)) return null;
    const ownReport = dto.laporan_per_divisi && dto.laporan_per_divisi[divisi] ? dto.laporan_per_divisi[divisi] : null;
    dto.laporan_per_divisi = ownReport ? { [divisi]: ownReport } : {};
    dto.laporan_tindak_lanjut = ownReport ? String(ownReport.laporan || ownReport.text || '') : '';
    return dto;
  }

  function assertDemoDisposisiReadRole(user) {
    if (!['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'].includes(String(user && user.role || ''))) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang membaca surat masuk atau disposisi.' };
    }
    if (user.role === 'ketua_divisi' && !String(user.divisi || '').trim()) {
      return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Akun Ketua Divisi belum terikat ke divisi kerja.' };
    }
    return { ok: true };
  }

  function decodeBase64ByteSize(b64) {
    const clean = String(b64 || '').replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    if (!clean) return 0;
    const pad = clean.endsWith('==') ? 2 : (clean.endsWith('=') ? 1 : 0);
    return Math.max(0, Math.floor((clean.length * 3) / 4) - pad);
  }

  function registerDemoHandlers() {
    if (typeof DemoBackend === 'undefined' || typeof DemoBackend.register !== 'function') return;

    DemoBackend.register('getSuratMasukList', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      const roleGuard = assertDemoDisposisiReadRole(user);
      if (!roleGuard.ok) return roleGuard;
      const targetWilayah = resolveAuthorizedWilayah(session, payload.wilayah_id);
      const db = ctx.getDb();
      const list = (db.suratMasuk || [])
        .filter(sm => targetWilayah === 'ALL' || !sm.tenantId || sm.tenantId === targetWilayah)
        .map((sm) => {
          const dto = toSnakeSuratMasuk(sm);
          dto.disposisi = filterDisposisiForUser(sm, user);
          return dto;
        })
        .filter((dto) => user.role !== 'ketua_divisi' || dto.disposisi !== null);
      return { ok: true, data: { list } };
    });

    DemoBackend.register('getDisposisiList', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      const roleGuard = assertDemoDisposisiReadRole(user);
      if (!roleGuard.ok) return roleGuard;
      const targetWilayah = resolveAuthorizedWilayah(session, payload.wilayah_id);
      const db = ctx.getDb();
      const list = (db.suratMasuk || [])
        .filter(sm => targetWilayah === 'ALL' || !sm.tenantId || sm.tenantId === targetWilayah)
        .map((sm) => {
          const dto = filterDisposisiForUser(sm, user);
          if (!dto) return null;
          dto.no_agenda = sm.noAgenda || '';
          dto.asal_surat = sm.asalSurat || '';
          dto.perihal = sm.perihal || '';
          return dto;
        })
        .filter(Boolean);
      return { ok: true, data: { list } };
    });

    DemoBackend.register('saveSuratMasuk', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (isReadOnly(user)) {
        return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang mencatat surat masuk.' };
      }
      const targetWil = String(payload.target_wilayah_id || payload.targetWilayahId || '').trim();
      const isDppAdmin = (user.homeTenantId || user.tenantId) === 'DPP_PUSAT' && ['superadmin', 'ketua', 'sekretaris'].includes(user.role);
      const allowedSuratMasukRoles = (targetWil && isDppAdmin) ? ['superadmin', 'ketua', 'sekretaris'] : ['superadmin', 'sekretaris'];
      if (!allowedSuratMasukRoles.includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Akses ditolak: Hanya Sekretaris atau Superadmin yang berwenang mencatat surat masuk.' };
      }

      const asal = String(payload.asal_surat || payload.asalSurat || '').trim();
      const perihal = String(payload.perihal || '').trim();
      if (!asal) return { ok: false, code: 'VALIDATION', error: 'Asal / instansi pengirim surat wajib diisi.' };
      if (!perihal) return { ok: false, code: 'VALIDATION', error: 'Perihal pokok surat masuk wajib diisi.' };

      const db = ctx.getDb();
      const wilayahId = resolveAuthorizedWilayah(session, payload.wilayah_id || payload.tenantId);
      const newAgenda = State.generateNextNomorAgenda(wilayahId);
      const nowStr = formatDateDDMMYYYY(new Date());
      const deadlineDefault = formatDateDDMMYYYY(new Date(Date.now() + 7 * 86400000));
      const targetDivisi = parseTargetDivisi(payload.tujuan_divisi || payload.targetDivisi || ['litbang', 'humas']);

      let fileId = String(payload.file_id || payload.pdf_file_id || '').trim();
      let pdfUrl = String(payload.pdf_file_url || payload.pdfFileUrl || '').trim();
      const inlineBase64 = String(payload.pdf_base64 || payload.file_base64 || payload.base64_data || '').trim();
      let attachmentName = String(payload.attachment_name || payload.attachmentName || payload.file_name || '').trim();
      let attachmentType = String(payload.attachment_type || payload.attachmentType || payload.mime_type || '').trim();
      let attachmentSizeKb = Number(payload.attachment_size_kb || payload.attachmentSizeKb || 0);

      if (inlineBase64 && !fileId) {
        const cleanMime = (attachmentType || 'application/pdf').toLowerCase() === 'image/jpg'
          ? 'image/jpeg'
          : (attachmentType || 'application/pdf').toLowerCase();
        if (!ALLOWED_MIMES.includes(cleanMime)) {
          return { ok: false, code: 'VALIDATION', error: 'Tipe berkas tidak diizinkan. Gunakan WebP, JPEG, PNG, atau PDF.' };
        }
        const byteSize = decodeBase64ByteSize(inlineBase64);
        if (cleanMime === 'application/pdf' && byteSize > MAX_PDF_BYTES) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran berkas PDF melebihi batas maksimal 5 MB.' };
        }
        if (cleanMime !== 'application/pdf' && byteSize >= MAX_IMAGE_BYTES) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran gambar harus kurang dari 500 KB.' };
        }
        fileId = 'demo_file_' + Math.random().toString(36).substring(2, 10);
        pdfUrl = 'vault://' + fileId;
        const cleanB64 = inlineBase64.replace(/^data:[^;]+;base64,/i, '');
        if (!db.driveVaultFiles || typeof db.driveVaultFiles !== 'object') {
          db.driveVaultFiles = {};
        }
        attachmentName = attachmentName || ('surat-masuk-' + Date.now() + (cleanMime === 'application/pdf' ? '.pdf' : '.webp'));
        attachmentType = cleanMime;
        attachmentSizeKb = attachmentSizeKb || Math.max(1, Math.round(byteSize / 1024));
        db.driveVaultFiles[fileId] = {
          file_id: fileId,
          wilayah_id: wilayahId,
          category: '02_SURAT_MASUK',
          name: attachmentName,
          mime_type: cleanMime,
          size: byteSize,
          access: 'PRIVATE',
          url: pdfUrl,
          download_url: pdfUrl,
          base64_data: cleanB64,
          data_url: `data:${cleanMime};base64,${cleanB64}`
        };
      } else {
        if (!fileId && pdfUrl && pdfUrl !== '#') {
          fileId = extractDriveFileId(pdfUrl);
        }
        if (fileId && (!pdfUrl || pdfUrl === '#')) {
          pdfUrl = 'vault://' + fileId;
        }
      }

      const newSm = {
        id: 'SMK-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 8).toUpperCase(),
        tenantId: wilayahId,
        noAgenda: newAgenda,
        asalSurat: asal,
        noSuratAsli: String(payload.no_surat_asli || payload.noSuratAsli || '').trim() || ('B-' + Math.floor(100 + Math.random() * 900) + '/APII/XI/2026'),
        tglSurat: formatDateDDMMYYYY(payload.tgl_surat || payload.tglSurat) || nowStr,
        tglTerima: formatDateDDMMYYYY(payload.tgl_terima || payload.tglTerima) || nowStr,
        perihal,
        ringkasan: String(payload.ringkasan || '').trim() || ('Surat dinas resmi dari ' + asal),
        pdfFileUrl: pdfUrl || '#',
        pdfFileId: fileId || '',
        attachmentName,
        attachmentType,
        attachmentSizeKb,
        statusDisposisi: 'PENDING_KETUA',
        drafRekomendasiSekretaris: String(payload.draf_rekomendasi || payload.drafRekomendasiSekretaris || '').trim(),
        targetDivisi: targetDivisi.length > 0 ? targetDivisi : ['litbang', 'humas'],
        tingkatUrgensi: payload.tingkat_urgensi || payload.tingkatUrgensi || 'SEGERA',
        instruksiKetua: '',
        batasWaktu: formatDateDDMMYYYY(payload.batas_waktu || payload.batasWaktu) || deadlineDefault,
        catatanTambahan: String(payload.catatan_tambahan || payload.catatanTambahan || '').trim(),
        parafKetua: null,
        laporanPerDivisi: {},
        laporanTindakLanjut: '',
        createdAt: formatDateTimeDDMMYYYY(new Date())
      };

      if (!Array.isArray(db.suratMasuk)) db.suratMasuk = [];
      db.suratMasuk.unshift(newSm);
      ctx.saveDb();
      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('RECORD_SURAT_MASUK', 'SuratMasuk', newSm.id, { agenda: newAgenda, perihal, asal });
      }

      return {
        ok: true,
        data: {
          surat_masuk: toSnakeSuratMasuk(newSm),
          disposisi: toSnakeDisposisi(newSm),
          message: 'Surat masuk berhasil diregistrasi ke buku agenda digital.'
        }
      };
    });

    DemoBackend.register('saveDisposisi', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (isReadOnly(user)) {
        return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang menerbitkan disposisi.' };
      }
      if (!['superadmin', 'ketua'].includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Akses ditolak: Hanya Ketua Umum / DPW atau Superadmin yang berwenang menerbitkan disposisi.' };
      }

      const smId = payload.surat_masuk_id || payload.id;
      if (!smId) return { ok: false, code: 'VALIDATION', error: 'ID surat masuk wajib disertakan.' };

      const db = ctx.getDb();
      const sm = (db.suratMasuk || []).find(s => s.id === smId);
      if (!sm) return { ok: false, code: 'NOT_FOUND', error: 'Agenda surat masuk tidak ditemukan.' };
      if (!isNationalExec(user) && sm.tenantId && sm.tenantId !== user.tenantId) {
        return { ok: false, code: 'NOT_FOUND', error: 'Agenda surat masuk tidak ditemukan.' };
      }

      const targetDivs = parseTargetDivisi(payload.target_divisi || payload.targetDivisi, payload.tujuan_divisi_pejabat);
      if (targetDivs.length > 0) {
        sm.targetDivisi = targetDivs;
      } else if (!Array.isArray(sm.targetDivisi) || sm.targetDivisi.length === 0) {
        sm.targetDivisi = ['humas'];
      }

      sm.instruksiKetua = String(payload.instruksi_ketua || payload.instruksiKetua || '').trim() || 'TINDAK_LANJUTI';
      sm.catatanTambahan = String(payload.catatan_tambahan || payload.catatanTambahan || '').trim() || 'Segera tindak lanjuti.';
      if (payload.tingkat_urgensi) sm.tingkatUrgensi = payload.tingkat_urgensi;
      if (payload.batas_waktu) sm.batasWaktu = formatDateDDMMYYYY(payload.batas_waktu);
      sm.parafKetua = user.fullName;
      sm.statusDisposisi = 'IN_PROGRESS';
      sm.laporanPerDivisi = sm.laporanPerDivisi || {};
      sm.updatedAt = formatDateTimeDDMMYYYY(new Date());

      ctx.saveDb();
      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('APPROVE_DISPOSISI', 'Disposisi', smId, { instruksi: sm.instruksiKetua, targetDivisi: sm.targetDivisi });
      }

      return {
        ok: true,
        data: {
          disposisi: toSnakeDisposisi(sm),
          surat_masuk: toSnakeSuratMasuk(sm),
          message: 'Lembar disposisi resmi berhasil disahkan dan didistribusikan ke divisi terkait.'
        }
      };
    });

    DemoBackend.register('updateDisposisiProgress', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (isReadOnly(user)) {
        return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang melaporkan tindak lanjut disposisi.' };
      }
      if (!['superadmin', 'ketua', 'ketua_divisi'].includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Akses ditolak: Hanya Ketua Divisi pelaksana, Ketua, atau Superadmin yang berwenang.' };
      }

      const smId = payload.surat_masuk_id || payload.id;
      if (!smId) return { ok: false, code: 'VALIDATION', error: 'ID surat masuk wajib disertakan.' };

      const db = ctx.getDb();
      const sm = (db.suratMasuk || []).find(s => s.id === smId);
      if (!sm) return { ok: false, code: 'NOT_FOUND', error: 'Data disposisi atau surat masuk tidak ditemukan.' };
      if (!isNationalExec(user) && sm.tenantId && sm.tenantId !== user.tenantId) {
        return { ok: false, code: 'NOT_FOUND', error: 'Data disposisi atau surat masuk tidak ditemukan.' };
      }

      const targetDivs = Array.isArray(sm.targetDivisi) && sm.targetDivisi.length > 0
        ? sm.targetDivisi.map(d => String(d).toLowerCase())
        : ['umum'];

      let divKey = String(payload.divisi_kode || payload.divisi || user.divisi || '').trim().toLowerCase();
      if (user.role === 'ketua_divisi' && user.divisi) {
        divKey = String(user.divisi).toLowerCase();
        if (!targetDivs.includes(divKey)) {
          return {
            ok: false,
            code: 'DIVISION_FORBIDDEN',
            error: `Akses Ditolak: Disposisi ini tidak ditujukan kepada divisi "${divKey}".`
          };
        }
      }
      if (!divKey) {
        const currentMap = sm.laporanPerDivisi || {};
        divKey = targetDivs.find(c => !currentMap[c]) || targetDivs[0];
      }

      const text = String(payload.laporan_tindak_lanjut || payload.laporan || '').trim();
      if (!text) {
        return { ok: false, code: 'VALIDATION', error: 'Harap tuliskan laporan tindak lanjut.' };
      }

      const nowStr = formatDateTimeDDMMYYYY(new Date());
      sm.laporanPerDivisi = sm.laporanPerDivisi || {};
      sm.laporanPerDivisi[divKey] = {
        text,
        laporan: text,
        reporter: user.fullName || user.username || 'Ketua Divisi',
        reporterRole: user.role || 'ketua_divisi',
        reporterDivisi: divKey,
        at: nowStr,
        isTuntas: payload.is_tuntas !== false
      };

      const allDone = targetDivs.every(code => isValidDivisiReport(sm.laporanPerDivisi[code]));
      sm.statusDisposisi = allDone ? 'SELESAI' : 'IN_PROGRESS';
      sm.laporanTindakLanjut = targetDivs
        .filter(c => sm.laporanPerDivisi[c])
        .map(c => `[${c.toUpperCase()}] ${sm.laporanPerDivisi[c].text || sm.laporanPerDivisi[c].laporan} (${sm.laporanPerDivisi[c].reporter || '-'})`)
        .join(' | ');
      sm.updatedAt = nowStr;

      ctx.saveDb();
      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('SUBMIT_LAPORAN_DISPOSISI', 'Disposisi', smId, { laporan: text, divisi: divKey, allDone });
      }

      return {
        ok: true,
        data: {
          disposisi: toSnakeDisposisi(sm),
          surat_masuk: toSnakeSuratMasuk(sm),
          message: allDone
            ? 'Seluruh divisi telah melapor. Disposisi resmi berstatus SELESAI!'
            : `Laporan Divisi ${divKey.toUpperCase()} tersimpan. Menunggu divisi tujuan lainnya.`
        }
      };
    });

    if (!DemoBackend.has('uploadDriveFile')) {
      DemoBackend.register('uploadDriveFile', (payload = {}, session, ctx) => {
        const user = session && session.user;
        if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
        if (isReadOnly(user)) {
          return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak diizinkan mengunggah berkas.' };
        }
        const category = String(payload.category || '02_SURAT_MASUK');
        const isHumasBrandingEditor = user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
        if (user.role !== 'superadmin' && (!isHumasBrandingEditor || category !== '06_ASSET_CMS')) {
          return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Ketua Divisi Humas hanya dapat mengunggah aset branding pada folder aset CMS wilayahnya.' };
        }
        const fileName = String(payload.file_name || payload.fileName || 'dokumen-lampiran');
        const mimeTypeRaw = String(payload.mime_type || payload.mimeType || '').toLowerCase();
        const mimeType = mimeTypeRaw === 'image/jpg' ? 'image/jpeg' : mimeTypeRaw;
        const base64Data = String(payload.base64_data || payload.base64Data || '');

        if (!ALLOWED_MIMES.includes(mimeType)) {
          return { ok: false, code: 'VALIDATION', error: 'Tipe berkas tidak diizinkan. Gunakan WebP, JPEG, PNG, atau PDF.' };
        }
        if (!base64Data) {
          return { ok: false, code: 'VALIDATION', error: 'Data berkas base64 wajib disertakan.' };
        }

        const byteSize = decodeBase64ByteSize(base64Data);
        if (isHumasBrandingEditor && (!mimeType.startsWith('image/') || byteSize >= MAX_IMAGE_BYTES)) {
          return { ok: false, code: 'VALIDATION', error: 'Aset branding Humas hanya boleh berupa gambar maksimal 500 KB.' };
        }
        const isKtp = Boolean(payload.is_ktp) || (category === '05_BERKAS_KTA' && fileName.toLowerCase().includes('ktp'));
        if (mimeType === 'application/pdf') {
          if (isKtp) return { ok: false, code: 'VALIDATION', error: 'Berkas KTP wajib berupa gambar, bukan PDF.' };
          if (byteSize > MAX_PDF_BYTES) return { ok: false, code: 'VALIDATION', error: 'Ukuran berkas PDF melebihi batas maksimal 5 MB.' };
        } else if (isKtp && byteSize >= MAX_KTP_BYTES) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran foto KTP harus kurang dari 200 KB.' };
        } else if (byteSize >= MAX_IMAGE_BYTES) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran gambar harus kurang dari 500 KB.' };
        }

        const wilayahId = resolveAuthorizedWilayah(session, payload.wilayah_id);
        const fileId = 'demo_file_' + Math.random().toString(36).substring(2, 10);
        const cleanB64 = base64Data.replace(/^data:[^;]+;base64,/i, '');
        const isPrivate = Boolean(payload.is_private) || PRIVATE_CATEGORIES.has(category);
        const record = {
          file_id: fileId,
          wilayah_id: wilayahId,
          category,
          name: fileName,
          mime_type: mimeType,
          size: byteSize,
          access: isPrivate ? 'PRIVATE' : 'ANYONE_WITH_LINK',
          url: 'vault://' + fileId,
          download_url: 'vault://' + fileId,
          base64_data: cleanB64,
          data_url: `data:${mimeType};base64,${cleanB64}`
        };

        const db = ctx.getDb();
        if (!db.driveVaultFiles || typeof db.driveVaultFiles !== 'object') {
          db.driveVaultFiles = {};
        }
        db.driveVaultFiles[fileId] = record;
        ctx.saveDb();

        return {
          ok: true,
          data: {
            file: {
              file_id: record.file_id,
              name: record.name,
              category: record.category,
              mime_type: record.mime_type,
              size: record.size,
              access: record.access,
              url: record.url,
              download_url: record.download_url,
              wilayah_id: record.wilayah_id
            }
          }
        };
      });
    }

    if (!DemoBackend.has('getDriveFile')) {
      DemoBackend.register('getDriveFile', (payload = {}, session, ctx) => {
        const user = session && session.user;
        if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };

        const fileId = extractDriveFileId(payload.file_id || payload.id || payload.url);
        if (!fileId) return { ok: false, code: 'VALIDATION', error: 'ID berkas Drive wajib disertakan.' };

        const db = ctx.getDb();
        const store = db.driveVaultFiles || {};
        const rec = store[fileId];
        if (!rec) {
          return { ok: false, code: 'NOT_FOUND', error: 'Berkas tidak ditemukan di Drive Vault demo.' };
        }
        if (!isNationalExec(user) && rec.wilayah_id && rec.wilayah_id !== user.tenantId) {
          return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Anda tidak memiliki izin melihat berkas wilayah lain.' };
        }
        const isKtpOrKta = rec.category === '05_BERKAS_KTA' || String(rec.name || '').toLowerCase().includes('ktp');
        if (isKtpOrKta && !['superadmin', 'ketua', 'sekretaris'].includes(user.role)) {
          return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Akses Ditolak: Berkas KTP/KTA hanya dapat diakses oleh Sekretaris, Ketua, atau Superadmin.' };
        }

        return { ok: true, data: Object.assign({}, rec) };
      });
    }
  }

  function registerRepoModule() {
    if (typeof Repo === 'undefined' || typeof Repo.registerModule !== 'function') return;

    Repo.registerModule('disposisi', {
      adapters: {
        fromServer
      },
      loaders: [
        {
          action: 'getSuratMasukList',
          apply(data, _db, meta) {
            const list = (data && Array.isArray(data.list)) ? data.list : [];
            const adapted = list.map(row => fromServer.suratMasuk(row)).filter(Boolean);
            cache.tenant = (meta && meta.tenant) || cache.tenant;
            cache.suratMasuk = mergeSuratMasukAndDisposisi(adapted, cache.disposisiList);
            cache.loaded = true;
            syncStateCache();
          }
        },
        {
          action: 'getDisposisiList',
          apply(data, _db, meta) {
            const list = (data && Array.isArray(data.list)) ? data.list : [];
            const adapted = list.map(row => fromServer.disposisi(row)).filter(Boolean);
            cache.tenant = (meta && meta.tenant) || cache.tenant;
            cache.disposisiList = adapted;
            cache.suratMasuk = mergeSuratMasukAndDisposisi(cache.suratMasuk, adapted);
            cache.loaded = true;
            syncStateCache();
          }
        }
      ]
    });
  }

  registerDemoHandlers();
  registerRepoModule();

  return {
    fromServer,
    parseLaporanPerDivisi,
    isValidDivisiReport,
    extractDriveFileId,
    upsertFromServerResponse,
    getSuratMasukList,
    resetCache,
    ALLOWED_MIMES,
    MAX_PDF_BYTES,
    MAX_IMAGE_BYTES
  };
})();

if (typeof window !== 'undefined') {
  window.AppModules = window.AppModules || {};
  window.AppModules.disposisi = DisposisiModule;
}
