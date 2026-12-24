/**
 * SIAP APII Enterprise v3.2.0 - Module: Siaga Advokasi LBH APII & Radar Tabayyun
 * Server adapters (Sheet_Advokasi & Sheet_Tabayyun), Repo loader registration,
 * in-memory cache (UU PDP compliant), and DemoBackend handlers.
 */
window.AppModules = window.AppModules || {};

const AdvokasiModule = (() => {
  const cache = {
    advokasi: [],
    tabayyun: [],
    loadedTenant: null
  };

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function normalizeDate(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateDDMMYYYY === 'function') {
      return Adapters.normalizeDateDDMMYYYY(val);
    }
    return String(val).trim();
  }

  function normalizeDateTime(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateTimeDDMMYYYY === 'function') {
      return Adapters.normalizeDateTimeDDMMYYYY(val);
    }
    return String(val).trim();
  }

  function extractSuratTugasNo(status, catatanLbh, fallbackCode) {
    const note = String(catatanLbh || '');
    const m = note.match(/No\.?\s*([0-9]+(?:\/[A-Za-z0-9-]+)*)/i);
    if (m && m[1]) return `No. ${m[1]}`;
    if (status === 'TERBIT_SURAT_TUGAS') {
      const suffix = String(fallbackCode || '001').split('-').pop() || '001';
      return `No. ${suffix}/ST-LBH-APII`;
    }
    return '';
  }

  function fromServerAdvokasi(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    const status = raw.status || 'MENUNGGU_DISPOSISI_LBH';
    const catatanLbh = raw.catatan_lbh || raw.catatanLbh || '';
    const suratTugasNo = String(raw.surat_tugas_no || raw.suratTugasNo || '').trim() ||
      extractSuratTugasNo(status, catatanLbh, raw.tiket_no || raw.tiketNo || raw.id);
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      tiketNo: raw.tiket_no || raw.tiketNo || '',
      namaDai: raw.nama_dai || raw.namaDai || '',
      kontak: raw.kontak || '',
      lokasi: raw.lokasi || '',
      kronologi: raw.kronologi || '',
      urgensi: raw.urgensi || 'BIASA',
      buktiUrl: raw.bukti_url || raw.buktiUrl || '',
      status,
      suratTugasNo,
      catatanLbh,
      updatedAt: normalizeDateTime(raw.updated_at || raw.updatedAt || '')
    };
  }

  function toServerAdvokasi(rec) {
    if (!rec || typeof rec !== 'object') return null;
    const status = rec.status || 'MENUNGGU_DISPOSISI_LBH';
    const catatanLbh = rec.catatanLbh || '';
    const suratTugasNo = String(rec.suratTugasNo || rec.surat_tugas_no || '').trim() ||
      extractSuratTugasNo(status, catatanLbh, rec.tiketNo || rec.id);
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      tiket_no: rec.tiketNo || '',
      nama_dai: rec.namaDai || '',
      kontak: rec.kontak || '',
      lokasi: rec.lokasi || '',
      kronologi: rec.kronologi || '',
      urgensi: rec.urgensi || 'BIASA',
      bukti_url: rec.buktiUrl || '',
      status,
      surat_tugas_no: suratTugasNo,
      catatan_lbh: catatanLbh,
      updated_at: normalizeDateTime(rec.updatedAt || '')
    };
  }

  function fromServerTabayyun(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    const judul = raw.judul || raw.judulKlarifikasi || '';
    const saluran = raw.kategori_isu || raw.saluranMedia || 'Klarifikasi Isu Publik';
    const klarifikasi = raw.klarifikasi || raw.naskahKlarifikasi || '';
    const sumber = raw.sumber_rujukan || raw.sumberUrl || raw.linkSumberFitnah || '';
    const author = raw.author || raw.penanggungJawab || '';
    const updatedAt = normalizeDateTime(raw.updated_at || raw.created_at || raw.tglRilis || '');
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      judul,
      judulKlarifikasi: judul,
      kategoriIsu: saluran,
      saluranMedia: saluran,
      klarifikasi,
      naskahKlarifikasi: klarifikasi,
      sumberRujukan: sumber,
      sumberUrl: sumber,
      status: raw.status || raw.statusRilis || 'TERVERIFIKASI',
      statusRilis: raw.status || raw.statusRilis || 'TERVERIFIKASI',
      author,
      penanggungJawab: author,
      createdAt: normalizeDateTime(raw.created_at || ''),
      updatedAt,
      tglRilis: normalizeDate(raw.updated_at || raw.created_at || raw.tglRilis || '')
    };
  }

  function toServerTabayyun(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      judul: rec.judul || rec.judulKlarifikasi || '',
      kategori_isu: rec.kategoriIsu || rec.saluranMedia || 'Klarifikasi Isu Publik',
      klarifikasi: rec.klarifikasi || rec.naskahKlarifikasi || '',
      sumber_rujukan: rec.sumberRujukan || rec.sumberUrl || rec.linkSumberFitnah || '',
      status: rec.status || rec.statusRilis || 'TERVERIFIKASI',
      author: rec.author || rec.penanggungJawab || '',
      created_at: normalizeDateTime(rec.createdAt || rec.tglRilis || ''),
      updated_at: normalizeDateTime(rec.updatedAt || rec.tglRilis || '')
    };
  }

  function syncStateCache() {
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.patchDb === 'function') {
      State.patchDb({
        advokasi: cache.advokasi.slice(),
        tabayyun: cache.tabayyun.slice()
      });
    }
  }

  function applyAdvokasiResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.advokasi = rawList.map(fromServerAdvokasi).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.advokasi;
  }

  function applyTabayyunResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.tabayyun = rawList.map(fromServerTabayyun).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.tabayyun;
  }

  function upsertInList(list, item) {
    const idx = list.findIndex(x => x.id === item.id);
    if (idx >= 0) list[idx] = Object.assign({}, list[idx], item);
    else list.unshift(item);
  }

  function applyMutationResult(data) {
    if (!data || typeof data !== 'object') return;
    if (data.advokasi) {
      const adapted = fromServerAdvokasi(data.advokasi);
      if (adapted) upsertInList(cache.advokasi, adapted);
    }
    if (data.tabayyun) {
      const adapted = fromServerTabayyun(data.tabayyun);
      if (adapted) upsertInList(cache.tabayyun, adapted);
    }
    syncStateCache();
  }

  function getAdvokasiList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.advokasi)) {
        return db.advokasi.map(item => fromServerAdvokasi(item)).filter(Boolean);
      }
    }
    return cache.advokasi.slice();
  }

  function getTabayyunList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.tabayyun)) {
        return db.tabayyun.map(item => fromServerTabayyun(Object.assign({}, item, {
          wilayah_id: item.tenantId || item.wilayahId,
          judul: item.judul || item.judulKlarifikasi,
          kategori_isu: item.kategoriIsu || item.saluranMedia,
          klarifikasi: item.klarifikasi || item.naskahKlarifikasi,
          sumber_rujukan: item.sumberRujukan || item.sumberUrl || item.linkSumberFitnah,
          author: item.author || item.penanggungJawab,
          updated_at: item.updatedAt || item.tglRilis
        })));
      }
    }
    return cache.tabayyun.slice();
  }

  function clearCache() {
    cache.advokasi = [];
    cache.tabayyun = [];
    cache.loadedTenant = null;
  }

  function getDemoAuthorizedWilayah(session, requestedWilayah) {
    const user = session && session.user;
    if (!user) return 'DPP_PUSAT';
    const isNat = Boolean(user.isNationalExecutive) || user.role === 'superadmin';
    if (isNat) return requestedWilayah || user.tenantId || 'DPP_PUSAT';
    return user.tenantId || 'DPP_PUSAT';
  }

  function validateDemoRoles(session, allowedRoles, allowedDivs = null) {
    if (!session || !session.user) {
      return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid atau telah kedaluwarsa.' };
    }
    const role = session.user.role;
    if (role === 'pembina' || role === 'pengawas') {
      return { ok: false, code: 'READ_ONLY_ROLE', error: `Akses Ditolak: Peran "${role}" bersifat Read-Only dan dilarang melakukan mutasi data.` };
    }
    if (allowedRoles && !allowedRoles.includes(role)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: `Akses Ditolak: Peran "${role}" tidak memiliki otoritas untuk aksi ini.` };
    }
    if (role === 'ketua_divisi' && Array.isArray(allowedDivs)) {
      const div = String(session.user.divisi || '').toLowerCase();
      if (!allowedDivs.includes(div)) {
        return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Divisi Anda tidak berwenang melakukan tindakan ini.' };
      }
    }
    return { ok: true };
  }

  function validateDemoTenant(session, recordWilayah) {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
    if (user.role === 'superadmin' || user.isNationalExecutive) return { ok: true };
    if (recordWilayah && recordWilayah !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: `Akses Tenant Ditolak: Data milik wilayah "${recordWilayah}".` };
    }
    return { ok: true };
  }

  function registerModuleAndDemoHandlers() {
    if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
      Repo.registerModule('advokasi', {
        loaders: [
          {
            action: 'getAdvokasiList',
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyAdvokasiResponse(data, ctx && ctx.tenant)
          },
          {
            action: 'getTabayyunList',
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyTabayyunResponse(data, ctx && ctx.tenant)
          }
        ],
        adapters: {
          fromServerAdvokasi,
          toServerAdvokasi,
          fromServerTabayyun,
          toServerTabayyun
        }
      });
    }

    if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
      DemoBackend.register('getAdvokasiList', (payload = {}, session, ctx) => {
        if (!session || !session.user) {
          return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        }
        const role = session.user.role;
        const div = String(session.user.divisi || '').toLowerCase();
        if (!['superadmin', 'ketua', 'pembina', 'ketua_divisi'].includes(role)) {
          return { ok: false, code: 'FORBIDDEN_ROLE', error: `Akses Ditolak: Peran "${role}" tidak memiliki otoritas untuk membaca data advokasi.` };
        }
        if (role === 'ketua_divisi' && div !== 'hukum') {
          return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Daftar perkara advokasi hanya tersedia bagi Ketua Divisi Hukum.' };
        }
        const db = ctx.getDb() || { advokasi: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const list = (db.advokasi || [])
          .filter(a => target === 'ALL' || !a.tenantId || a.tenantId === target)
          .map(toServerAdvokasi);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('getTabayyunList', (payload = {}, session, ctx) => {
        if (!session || !session.user) {
          return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        }
        const roleGuard = validateDemoRoles(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'], ['humas', 'litbang', 'sosmed', 'hukum']);
        if (!roleGuard.ok) return roleGuard;
        const db = ctx.getDb() || { tabayyun: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const list = (db.tabayyun || [])
          .filter(t => target === 'ALL' || !t.tenantId || t.tenantId === target)
          .map(toServerTabayyun);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('updateAdvokasiStatus', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'ketua_divisi'], ['hukum']);
        if (!guard.ok) return guard;
        if (!payload.id) {
          return { ok: false, code: 'VALIDATION', error: 'ID kasus advokasi wajib disertakan.' };
        }
        const db = ctx.getDb() || { advokasi: [] };
        const adv = (db.advokasi || []).find(a => a.id === payload.id);
        if (!adv) {
          return { ok: false, code: 'NOT_FOUND', error: 'Kasus advokasi tidak ditemukan.' };
        }
        const tGuard = validateDemoTenant(session, adv.tenantId);
        if (!tGuard.ok) return tGuard;

        const targetStatus = payload.status || 'TERBIT_SURAT_TUGAS';
        const existingSuratNo = String(adv.suratTugasNo || '').trim() ||
          extractSuratTugasNo(adv.status, adv.catatanLbh, adv.tiketNo || adv.id);
        if (targetStatus === 'TERBIT_SURAT_TUGAS' && (adv.status === 'TERBIT_SURAT_TUGAS' || existingSuratNo)) {
          return {
            ok: false,
            code: 'CONFLICT',
            error: `Surat Tugas Advokat sudah terbit (${existingSuratNo || 'TERBIT_SURAT_TUGAS'}) dan tidak dapat diterbitkan ganda.`
          };
        }

        adv.status = targetStatus;
        if (targetStatus === 'TERBIT_SURAT_TUGAS' || targetStatus === 'PENDAMPINGAN_BERJALAN') {
          const seq = String((db.advokasi || []).length + 12).padStart(3, '0');
          const yr = new Date().getFullYear();
          adv.suratTugasNo = existingSuratNo || `No. ${seq}/ST-LBH-APII/${yr}`;
        }
        adv.catatanLbh = payload.catatan_lbh ||
          `Surat Tugas Pendampingan Advokat (${adv.suratTugasNo || 'LBH APII'}) resmi diterbitkan dengan kuasa penuh membela da'i.`;
        adv.updatedAt = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function')
          ? State.formatWaktu(new Date())
          : normalizeDateTime(new Date());

        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('TERBIT_SURAT_TUGAS_LBH', 'Advokasi', adv.id, { tiket: adv.tiketNo, dai: adv.namaDai, surat_tugas_no: adv.suratTugasNo || '' });
        }
        return {
          ok: true,
          data: {
            advokasi: toServerAdvokasi(adv),
            message: 'Status pendampingan LBH APII berhasil diperbarui.'
          }
        };
      });

      DemoBackend.register('submitAdvokasiIntake', (payload = {}, session, ctx) => {
        if (!payload.kronologi) {
          return { ok: false, code: 'VALIDATION', error: 'Kronologi laporan advokasi wajib diisi.' };
        }
        const db = ctx.getDb() || { advokasi: [] };
        if (!Array.isArray(db.advokasi)) db.advokasi = [];
        const tenantId = (session && session.user)
          ? getDemoAuthorizedWilayah(session, payload.wilayah_id)
          : (payload.wilayah_id || 'DPP_PUSAT');
        const seq = String(db.advokasi.length + 1).padStart(3, '0');
        const now = new Date();
        const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
        const newAdv = {
          id: 'ADV-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
          tenantId,
          tiketNo: `TIKET-LBH-${ym}-${seq}`,
          namaDai: payload.nama_dai || 'Anonim / Dai APII',
          kontak: payload.kontak || '',
          lokasi: payload.lokasi || 'Wilayah Dakwah APII',
          kronologi: payload.kronologi,
          urgensi: payload.urgensi || 'KILAT_DARURAT',
          buktiUrl: payload.bukti_url || '#',
          status: 'MENUNGGU_TELAAH',
          catatanLbh: 'Laporan baru masuk via Crisis Intake.',
          updatedAt: (typeof State !== 'undefined' && typeof State.formatWaktu === 'function')
            ? State.formatWaktu(now)
            : normalizeDateTime(now)
        };
        db.advokasi.unshift(newAdv);
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('INTAKE_ADVOKASI', 'Advokasi', newAdv.id, { tiket: newAdv.tiketNo, namaDai: newAdv.namaDai });
        }
        return {
          ok: true,
          data: {
            advokasi: toServerAdvokasi(newAdv),
            message: 'Laporan krisis hukum berhasil diterima LBH APII.'
          }
        };
      });

      DemoBackend.register('saveTabayyun', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'], ['humas', 'litbang', 'sosmed', 'hukum']);
        if (!guard.ok) return guard;
        const db = ctx.getDb() || { tabayyun: [] };
        if (!Array.isArray(db.tabayyun)) db.tabayyun = [];
        const tenantId = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const now = new Date();
        const tgl = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function')
          ? State.formatTanggal(now)
          : normalizeDate(now);
        const newTby = {
          id: payload.id || ('TBY-' + Math.random().toString(36).substring(2, 7).toUpperCase()),
          tenantId,
          tglRilis: tgl,
          saluranMedia: payload.kategori_isu || 'Media Sosial & Pers',
          judulKlarifikasi: payload.judul || 'Klarifikasi Resmi APII',
          naskahKlarifikasi: payload.klarifikasi || '',
          sumberUrl: payload.sumber_rujukan || '-',
          statusRilis: payload.status || 'TERVERIFIKASI',
          penanggungJawab: (session.user && session.user.fullName) || session.user.username
        };
        upsertInList(db.tabayyun, newTby);
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('CREATE_TABAYYUN', 'Advokasi', newTby.id, { judul: newTby.judulKlarifikasi });
        }
        return {
          ok: true,
          data: {
            tabayyun: toServerTabayyun(newTby),
            message: 'Rilis Radar Tabayyun berhasil disimpan.'
          }
        };
      });
    }
  }

  registerModuleAndDemoHandlers();

  return {
    fromServerAdvokasi,
    toServerAdvokasi,
    fromServerTabayyun,
    toServerTabayyun,
    applyAdvokasiResponse,
    applyTabayyunResponse,
    applyMutationResult,
    getAdvokasiList,
    getTabayyunList,
    clearCache
  };
})();

if (typeof window !== 'undefined') {
  window.AppModules.advokasi = AdvokasiModule;
  window.AdvokasiModule = AdvokasiModule;
}
