/**
 * SIAP APII Enterprise v3.2.0 - Module: Muallaf Care, Presensi Scan QR & Aset QR
 * Server adapters (Sheet_Muallaf, Sheet_Attendance, Sheet_Assets),
 * Repo loader registration, in-memory cache (UU PDP), and DemoBackend handlers.
 */
window.AppModules = window.AppModules || {};

const MuallafModule = (() => {
  const cache = {
    muallaf: [],
    attendance: [],
    agendaRsvps: [],
    assets: [],
    assetLoans: [],
    members: [],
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

  function fromServerMuallaf(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      regNo: raw.reg_no || raw.regNo || '',
      namaAsli: raw.nama_asli || raw.namaAsli || '',
      namaHijrah: raw.nama_hijrah || raw.namaHijrah || '',
      tglSyahadat: normalizeDate(raw.tgl_syahadat || raw.tglSyahadat || ''),
      pembimbing: raw.pembimbing || '',
      sertifikatUrl: raw.sertifikat_url || raw.sertifikatUrl || '',
      statusZakat: raw.status_zakat || raw.statusZakat || 'MENUNGGU_PENYALURAN',
      nominalSantunan: Number(raw.nominal_santunan !== undefined ? raw.nominal_santunan : (raw.nominalSantunan !== undefined ? raw.nominalSantunan : 0)) || 0,
      createdAt: normalizeDateTime(raw.created_at || raw.createdAt || '')
    };
  }

  function toServerMuallaf(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      reg_no: rec.regNo || '',
      nama_asli: rec.namaAsli || '',
      nama_hijrah: rec.namaHijrah || '',
      tgl_syahadat: normalizeDate(rec.tglSyahadat || ''),
      pembimbing: rec.pembimbing || '',
      sertifikat_url: rec.sertifikatUrl || '',
      status_zakat: rec.statusZakat || 'MENUNGGU_PENYALURAN',
      nominal_santunan: Number(rec.nominalSantunan) || 0,
      created_at: normalizeDateTime(rec.createdAt || '')
    };
  }

  function fromServerAttendance(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      eventNama: raw.event_nama || raw.eventNama || '',
      tanggal: normalizeDate(raw.tanggal || ''),
      nia: raw.nia || '',
      namaAnggota: raw.nama_anggota || raw.namaAnggota || '',
      scanTimestamp: normalizeDateTime(raw.scan_timestamp || raw.scanTimestamp || ''),
      verifiedBy: raw.verified_by || raw.verifiedBy || ''
    };
  }

  function toServerAttendance(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      event_nama: rec.eventNama || '',
      tanggal: normalizeDate(rec.tanggal || ''),
      nia: rec.nia || '',
      nama_anggota: rec.namaAnggota || '',
      scan_timestamp: normalizeDateTime(rec.scanTimestamp || ''),
      verified_by: rec.verifiedBy || ''
    };
  }

  function fromServerAssetLoan(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      asetId: raw.aset_id || raw.asetId || '',
      namaBarang: raw.nama_barang || raw.namaBarang || '',
      divisiPeminjam: raw.divisi_peminjam || raw.divisiPeminjam || '',
      penanggungJawab: raw.penanggung_jawab || raw.penanggungJawab || '',
      tglPinjam: normalizeDate(raw.tgl_pinjam || raw.tglPinjam || ''),
      tglKembaliRencana: normalizeDate(raw.tgl_kembali_rencana || raw.tglKembaliRencana || ''),
      tglKembaliAktual: normalizeDate(raw.tgl_kembali_aktual || raw.tglKembaliAktual || ''),
      status: String(raw.status || 'DIPINJAM').toUpperCase().trim()
    };
  }

  function toServerAssetLoan(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      aset_id: rec.asetId || '',
      nama_barang: rec.namaBarang || '',
      divisi_peminjam: rec.divisiPeminjam || '',
      penanggung_jawab: rec.penanggungJawab || '',
      tgl_pinjam: normalizeDate(rec.tglPinjam || ''),
      tgl_kembali_rencana: normalizeDate(rec.tglKembaliRencana || ''),
      tgl_kembali_aktual: normalizeDate(rec.tglKembaliAktual || ''),
      status: rec.status || 'DIPINJAM'
    };
  }

  function fromServerAsset(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    const rawHistory = Array.isArray(raw.loan_history)
      ? raw.loan_history
      : (Array.isArray(raw.loanHistory) ? raw.loanHistory : []);
    const loanHistory = rawHistory.map(fromServerAssetLoan).filter(Boolean);
    const rawCurrent = raw.current_loan || raw.currentLoan || null;
    const currentLoan = rawCurrent ? fromServerAssetLoan(rawCurrent) : null;
    const activeLoan = loanHistory.find(l => l.status === 'DIPINJAM') || (currentLoan && currentLoan.status === 'DIPINJAM' ? currentLoan : null);
    const rawStatus = String(raw.loan_status || raw.loanStatus || '').toUpperCase().trim();
    const loanStatus = activeLoan ? 'DIPINJAM' : (rawStatus === 'DIPINJAM' ? 'DIPINJAM' : 'TERSEDIA');
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      kodeAset: raw.kode_aset || raw.kodeAset || '',
      namaBarang: raw.nama_barang || raw.namaBarang || '',
      kategori: raw.kategori || '',
      kondisi: raw.kondisi || '',
      lokasiSimpan: raw.lokasi_simpan || raw.lokasiSimpan || '',
      qrUrl: raw.qr_url || raw.qrUrl || '',
      createdAt: normalizeDateTime(raw.created_at || raw.createdAt || ''),
      loanStatus,
      currentLoan: activeLoan || currentLoan,
      loanHistory
    };
  }

  function toServerAsset(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      kode_aset: rec.kodeAset || '',
      nama_barang: rec.namaBarang || '',
      kategori: rec.kategori || '',
      kondisi: rec.kondisi || '',
      lokasi_simpan: rec.lokasiSimpan || '',
      qr_url: rec.qrUrl || '',
      created_at: normalizeDateTime(rec.createdAt || '')
    };
  }

  function syncStateCache() {
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.patchDb === 'function') {
      State.patchDb({
        muallaf: cache.muallaf.slice(),
        attendance: cache.attendance.slice(),
        assets: cache.assets.slice(),
        assetLoans: cache.assetLoans.slice()
      });
    }
  }

  function applyMuallafResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.muallaf = rawList.map(fromServerMuallaf).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.muallaf;
  }

  function applyAttendanceResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.attendance = rawList.map(fromServerAttendance).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.attendance;
  }

  function applyAssetsResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    const rawLoans = (data && Array.isArray(data.loans)) ? data.loans : [];
    cache.assets = rawList.map(fromServerAsset).filter(Boolean);
    cache.assetLoans = rawLoans.map(fromServerAssetLoan).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.assets;
  }

  function upsertInList(list, item) {
    const idx = list.findIndex(x => x.id === item.id);
    if (idx >= 0) list[idx] = Object.assign({}, list[idx], item);
    else list.unshift(item);
  }

  function applyMutationResult(data) {
    if (!data || typeof data !== 'object') return;
    if (data.muallaf) {
      const adapted = fromServerMuallaf(data.muallaf);
      if (adapted) upsertInList(cache.muallaf, adapted);
    }
    if (data.attendance) {
      const adapted = fromServerAttendance(data.attendance);
      if (adapted) upsertInList(cache.attendance, adapted);
    }
    if (data.loan) {
      const adaptedLoan = fromServerAssetLoan(data.loan);
      if (adaptedLoan) {
        upsertInList(cache.assetLoans, adaptedLoan);
        cache.assets = cache.assets.map((ast) => {
          if (ast.id === adaptedLoan.asetId || ast.kodeAset === adaptedLoan.asetId) {
            const history = Array.isArray(ast.loanHistory) ? ast.loanHistory.slice() : [];
            upsertInList(history, adaptedLoan);
            const active = history.find(l => l.status === 'DIPINJAM') || null;
            return Object.assign({}, ast, {
              loanStatus: active ? 'DIPINJAM' : 'TERSEDIA',
              currentLoan: active || adaptedLoan,
              loanHistory: history
            });
          }
          return ast;
        });
      }
    }
    syncStateCache();
  }

  function getMuallafList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.muallaf)) return db.muallaf.slice();
    }
    return cache.muallaf.slice();
  }

  function getAttendanceList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.attendance)) return db.attendance.slice();
    }
    return cache.attendance.slice();
  }

  function getAssetsList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.assets)) {
        const loans = Array.isArray(db.assetLoans) ? db.assetLoans.map(fromServerAssetLoan).filter(Boolean) : [];
        return db.assets.map((ast) => {
          const history = loans.filter(l => l.asetId === ast.id || l.asetId === ast.kodeAset);
          const active = history.find(l => l.status === 'DIPINJAM') || null;
          return Object.assign({}, ast, {
            loanStatus: active ? 'DIPINJAM' : 'TERSEDIA',
            currentLoan: active || history[0] || null,
            loanHistory: history
          });
        });
      }
    }
    return cache.assets.slice();
  }

  function getAssetLoansList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.assetLoans)) {
        return db.assetLoans.map(fromServerAssetLoan).filter(Boolean);
      }
    }
    return cache.assetLoans.slice();
  }

  function getMembersForAttendance() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.anggota)) {
        return db.anggota.slice();
      }
    }
    if (cache.members.length > 0) return cache.members.slice();
    if (typeof window !== 'undefined' && window.AppModules && window.AppModules.keanggotaan &&
      typeof window.AppModules.keanggotaan.getAnggotaList === 'function') {
      return window.AppModules.keanggotaan.getAnggotaList();
    }
    return [];
  }

  function getProkerOptions() {
    if (typeof window !== 'undefined' && window.AppModules && window.AppModules.proker && typeof window.AppModules.proker.getProkerList === 'function') {
      return window.AppModules.proker.getProkerList();
    }
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      return (db && Array.isArray(db.proker)) ? db.proker : [];
    }
    return [];
  }

  function canReadRsvps(user) {
    return Boolean(user && (['superadmin', 'ketua', 'sekretaris'].includes(user.role)
      || (user.role === 'ketua_divisi' && ['dakwah', 'umum'].includes(String(user.divisi || '').toLowerCase()))));
  }

  function getAgendaRsvpsList() {
    return canReadRsvps(Auth.getCurrentUser()) ? cache.agendaRsvps.slice() : [];
  }

  function clearCache() {
    cache.muallaf = [];
    cache.attendance = [];
    cache.agendaRsvps = [];
    cache.assets = [];
    cache.assetLoans = [];
    cache.members = [];
    cache.loadedTenant = null;
  }

  function getDemoAuthorizedWilayah(session, requestedWilayah) {
    const user = session && session.user;
    if (!user) return 'DPP_PUSAT';
    const isNat = Boolean(user.isNationalExecutive) || user.role === 'superadmin';
    if (isNat) return requestedWilayah || user.tenantId || 'DPP_PUSAT';
    return user.tenantId || 'DPP_PUSAT';
  }

  function validateDemoRoles(session, allowedRoles, requiredDiv = null) {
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
    if (role === 'ketua_divisi' && requiredDiv && String(session.user.divisi || '').toLowerCase() !== requiredDiv) {
      return { ok: false, code: 'DIVISION_FORBIDDEN', error: `Hanya Ketua Divisi ${requiredDiv} yang berwenang melakukan tindakan ini.` };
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
      Repo.registerModule('muallaf', {
        loaders: [
          {
            action: 'getMuallafList',
            shouldLoad: ({ session }) => {
              const user = session && session.user;
              if (!user) return false;
              if (['superadmin', 'ketua'].includes(user.role)) return true;
              return ['ketua_divisi', 'anggota_divisi'].includes(user.role) && String(user.divisi || '').toLowerCase() === 'dakwah';
            },
            optional: true,
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyMuallafResponse(data, ctx && ctx.tenant)
          },
          {
            action: 'getAttendanceList',
            shouldLoad: ({ session }) => {
              const user = session && session.user;
              if (!user) return false;
              if (['superadmin', 'ketua', 'sekretaris'].includes(user.role)) return true;
              return user.role === 'ketua_divisi' && ['dakwah', 'umum'].includes(String(user.divisi || '').toLowerCase());
            },
            optional: true,
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyAttendanceResponse(data, ctx && ctx.tenant)
          },
          {
            action: 'getAssetsList',
            shouldLoad: ({ session }) => {
              const user = session && session.user;
              if (!user) return false;
              return ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'].includes(user.role);
            },
            optional: true,
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyAssetsResponse(data, ctx && ctx.tenant)
          },
          async ({ call, tenant, session }) => {
            const user = session && session.user;
            // Ketua Divisi Dakwah can load attendance and muallaf records, but
            // must not fetch the tenant-wide KTA / applicant registry to
            // decorate that workspace. Attendance already carries the name.
            if (user && user.role === 'ketua_divisi') {
              cache.members = [];
              return { ok: true, data: { list: [] } };
            }
            const reqW = (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) ? 'ALL' : (tenant || 'DPP_PUSAT');
            const byKey = new Map();
            try {
              const ktaRes = await call('getKtaList', { wilayah_id: reqW });
              if (ktaRes && ktaRes.ok && ktaRes.data && Array.isArray(ktaRes.data.list)) {
                ktaRes.data.list.forEach((k) => {
                  const key = k.nia || k.pendaftar_id || k.id;
                  if (key) {
                    byKey.set(key, {
                      id: k.pendaftar_id || k.nia || '',
                      tenantId: k.wilayah_id || 'DPP_PUSAT',
                      nia: k.nia || '',
                      namaLengkap: k.nama_lengkap || k.nama || '',
                      status: (k.is_active !== false && k.is_active !== 'FALSE') ? 'APPROVED' : 'INACTIVE'
                    });
                  }
                });
              }
            } catch (e) {}
            try {
              const pendRes = await call('getPendaftarList', { wilayah_id: reqW });
              if (pendRes && pendRes.ok && pendRes.data && Array.isArray(pendRes.data.list)) {
                pendRes.data.list.forEach((p) => {
                  const niaVal = p.nia_assigned || p.nia || '';
                  const key = niaVal && niaVal !== 'MENUNGGU_PENGESAHAN' ? niaVal : (p.id || p.nama);
                  if (key && !byKey.has(key)) {
                    byKey.set(key, {
                      id: p.id || '',
                      tenantId: p.wilayah_id || 'DPP_PUSAT',
                      nia: niaVal || 'MENUNGGU_PENGESAHAN',
                      namaLengkap: p.nama || p.nama_lengkap || '',
                      status: p.status || 'MENUNGGU_VERIFIKASI'
                    });
                  }
                });
              }
            } catch (e) {}
            cache.members = Array.from(byKey.values());
            return { ok: true, data: { list: cache.members } };
          },
          async ({ call, tenant, session }) => {
            const user = session && session.user;
            const reqW = (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) ? 'ALL' : (tenant || 'DPP_PUSAT');
            cache.agendaRsvps = [];
            if (!isDemoMode()) State.patchDb({ agendaRsvps: [] });
            if (!canReadRsvps(user)) return { ok: true, data: { list: [] } };
            try {
              const rsvpRes = await call('getPublicAgendaRsvps', { wilayah_id: reqW });
              if (rsvpRes && !rsvpRes.ok) return rsvpRes;
              if (rsvpRes && rsvpRes.ok && rsvpRes.data && Array.isArray(rsvpRes.data.list)) {
                cache.agendaRsvps = rsvpRes.data.list.map((r) => ({
                  id: r.id || r.rsvp_id || '',
                  agendaId: r.agenda_id || r.agendaId || '',
                  agendaJudul: r.agenda_judul || r.agendaJudul || r.event_nama || 'Kajian & Dakwah APII',
                  nama: r.nama || r.nama_peserta || r.fullname || '-',
                  noWa: r.whatsapp || r.no_wa || r.noWa || r.telepon || '',
                  nia: r.nia || '',
                  wilayahId: r.wilayah_id || r.wilayahId || r.tenantId || 'DPP_PUSAT',
                  status: r.status || 'TERDAFTAR',
                  confirmation_deadline: r.confirmation_deadline || r.confirmationDeadline || '',
                  eventState: String(r.agenda_event_state || 'SCHEDULED').toUpperCase(),
                  eventStartAt: r.agenda_event_start_at || '',
                  changeNote: r.agenda_change_note || '',
                  noticeCycle: Number(r.agenda_notice_cycle) || 0,
                  noticePending: Boolean(r.agenda_notice_pending),
                  createdAt: normalizeDateTime(r.created_at || r.createdAt || '')
                }));
                if (typeof State !== 'undefined' && typeof State.patchDb === 'function' && !isDemoMode()) {
                  State.patchDb({ agendaRsvps: cache.agendaRsvps.slice() });
                }
              }
            } catch (_e) {
              return { ok: false, code: 'NETWORK', error: 'Daftar peserta belum dapat dimuat. Silakan coba lagi.' };
            }
            return { ok: true, data: { list: cache.agendaRsvps } };
          }
        ],
        adapters: {
          fromServerMuallaf,
          toServerMuallaf,
          fromServerAttendance,
          toServerAttendance,
          fromServerAsset,
          toServerAsset,
          fromServerAssetLoan,
          toServerAssetLoan
        }
      });
    }

    if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
      DemoBackend.register('getMuallafList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        const role = session.user.role;
        if (!['superadmin', 'ketua', 'ketua_divisi', 'anggota_divisi'].includes(role)) {
          return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang membaca data pembinaan Muallaf.' };
        }
        if ((role === 'ketua_divisi' || role === 'anggota_divisi') && String(session.user.divisi || '').toLowerCase() !== 'dakwah') {
          return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Data pembinaan Muallaf hanya tersedia bagi pengurus Divisi Dakwah.' };
        }
        const db = ctx.getDb() || { muallaf: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const list = (db.muallaf || [])
          .filter(m => target === 'ALL' || !m.tenantId || m.tenantId === target)
          .map(toServerMuallaf);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('saveMuallaf', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'ketua_divisi'], 'dakwah');
        if (!guard.ok) return guard;

        const src = (payload && payload.muallaf) ? payload.muallaf : (payload || {});
        const namaAsli = src.nama_asli || src.namaAsli;
        const namaHijrah = src.nama_hijrah || src.namaHijrah || '-';
        if (!namaAsli) {
          return { ok: false, code: 'VALIDATION', error: 'Nama asli muallaf wajib diisi.' };
        }

        const db = ctx.getDb() || { muallaf: [], kas: { transactions: [] } };
        if (!Array.isArray(db.muallaf)) db.muallaf = [];
        const wilayahId = getDemoAuthorizedWilayah(session, src.wilayah_id);
        const now = new Date();
        const tglStr = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function')
          ? State.formatTanggal(now)
          : normalizeDate(now);
        const waktuStr = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function')
          ? State.formatWaktu(now)
          : normalizeDateTime(now);

        const newReg = `APII-SYH-${now.getFullYear()}-${String(db.muallaf.length + 47).padStart(4, '0')}`;
        const newId = 'MLF-' + Math.random().toString(36).substring(2, 7).toUpperCase();
        const nominalZakat = Math.max(0, Number(src.nominal_zakat || src.nominalSantunan) || 0);

        const newMlf = {
          id: newId,
          tenantId: wilayahId,
          regNo: newReg,
          namaAsli,
          namaHijrah,
          tglSyahadat: src.tgl_syahadat || tglStr,
          tempatSyahadat: 'Sekretariat APII',
          pembimbing: src.pembimbing || session.user.fullName || session.user.username,
          saksi1: 'Ust. Dani Ramadhan, M.Ag.',
          saksi2: 'Bendahara APII',
          sertifikatUrl: src.sertifikat_url || '#',
          statusZakat: nominalZakat > 0 ? 'DRAFT_BKK_ZAKAT' : 'TANPA_SANTUNAN',
          nominalSantunan: nominalZakat,
          createdAt: waktuStr
        };
        db.muallaf.unshift(newMlf);

        let zakatDraft = null;
        if (nominalZakat > 0 && db.kas && Array.isArray(db.kas.transactions)) {
          const noBkk = 'BKK-ZKT-' + String(db.kas.transactions.length + 101).padStart(4, '0');
          const settings = (typeof State !== 'undefined' && typeof State.getTenantSettings === 'function')
            ? State.getTenantSettings(wilayahId)
            : { plafonKasTunai: 2000000 };
          const limit = Number(settings.plafonKasTunai) || 2000000;
          const trx = {
            id: 'TRX-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
            tenantId: wilayahId,
            tanggal: tglStr,
            tipe: 'KELUAR',
            kantongSyariah: 'ZAKAT',
            kategori: 'Ashnaf Muallaf',
            nominal: nominalZakat,
            noVoucher: noBkk,
            noKwitansi: 'PENDING',
            keterangan: `Santunan Awal Muallaf Baru: ${namaHijrah} (${newReg})`,
            pihakTerkait: namaHijrah,
            metode: nominalZakat > limit ? 'TRANSFER_BANK' : 'TUNAI',
            statusApproval: 'DRAFT',
            verifiedBendaharaBy: null,
            approvedKetuaBy: null,
            buktiUrl: '#',
            linkType: 'MUALLAF',
            linkId: newId
          };
          db.kas.transactions.unshift(trx);
          zakatDraft = {
            id: trx.id,
            wilayah_id: wilayahId,
            no_voucher: noBkk,
            tipe: 'KELUAR',
            kantong_syariah: 'ZAKAT',
            nominal: nominalZakat,
            status_approval: 'DRAFT'
          };
        }

        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('RECORD_MUALLAF', 'Muallaf', newMlf.id, { reg: newReg, nama: namaHijrah, nominalSantunan: nominalZakat });
        }
        return {
          ok: true,
          data: {
            muallaf: toServerMuallaf(newMlf),
            zakat_draft: zakatDraft,
            message: 'Data muallaf binaan berhasil diterbitkan.'
          }
        };
      });

      DemoBackend.register('updateMuallafProgress', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'ketua_divisi'], 'dakwah');
        if (!guard.ok) return guard;
        const targetId = payload.id || payload.reg_no;
        if (!targetId) return { ok: false, code: 'VALIDATION', error: 'ID atau nomor registrasi muallaf wajib disertakan.' };

        const db = ctx.getDb() || { muallaf: [] };
        const mlf = (db.muallaf || []).find(m => m.id === targetId || m.regNo === targetId);
        if (!mlf) return { ok: false, code: 'NOT_FOUND', error: 'Data muallaf tidak ditemukan.' };
        const tGuard = validateDemoTenant(session, mlf.tenantId);
        if (!tGuard.ok) return tGuard;

        if (payload.status_zakat !== undefined) mlf.statusZakat = payload.status_zakat;
        if (payload.pembimbing !== undefined) mlf.pembimbing = payload.pembimbing;
        if (payload.sertifikat_url !== undefined) mlf.sertifikatUrl = payload.sertifikat_url;
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('UPDATE_MUALLAF_PROGRESS', 'Muallaf', mlf.regNo, { status_zakat: mlf.statusZakat });
        }
        return {
          ok: true,
          data: {
            muallaf: toServerMuallaf(mlf),
            message: 'Progres pembinaan muallaf berhasil diperbarui.'
          }
        };
      });

      DemoBackend.register('getAttendanceList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        const allowedRoles = ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'];
        if (!allowedRoles.includes(session.user.role)) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang melihat daftar presensi.' };
        if (session.user.role === 'ketua_divisi' && !['dakwah', 'umum'].includes(String(session.user.divisi || '').toLowerCase())) {
          return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Daftar presensi hanya tersedia bagi Ketua Divisi Dakwah dan Umum.' };
        }
        const db = ctx.getDb() || { attendance: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const list = (db.attendance || [])
          .filter(att => target === 'ALL' || !att.tenantId || att.tenantId === target)
          .map(toServerAttendance);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('recordEventAttendance', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
        if (!guard.ok) return guard;
        const src = (payload && payload.attendance) ? payload.attendance : (payload || {});
        const niaInput = String(src.nia || '').trim();
        if (!niaInput) return { ok: false, code: 'VALIDATION', error: 'NIA anggota wajib diisi.' };

        const db = ctx.getDb() || { attendance: [], anggota: [] };
        if (!Array.isArray(db.attendance)) db.attendance = [];
        const anggota = (db.anggota || []).find(a => a.nia && a.nia.toLowerCase() === niaInput.toLowerCase());
        const isValidKta = Boolean(anggota && anggota.status === 'APPROVED');
        const namaAnggota = anggota ? anggota.namaLengkap : (src.nama_anggota || niaInput);
        const niaVal = anggota ? anggota.nia : niaInput;
        const wilayahId = getDemoAuthorizedWilayah(session, src.wilayah_id);

        const now = new Date();
        const newAtt = {
          id: 'ATT-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
          tenantId: wilayahId,
          eventNama: src.event_nama || 'Kajian Nasional APII',
          tanggal: (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal(now) : normalizeDate(now),
          nia: niaVal,
          namaAnggota,
          scanTimestamp: (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu(now) : normalizeDateTime(now),
          verifiedBy: `${session.user.fullName || session.user.username} (Presensi QR)`
        };
        db.attendance.unshift(newAtt);
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('RECORD_ATTENDANCE', 'Attendance', newAtt.id, { nia: niaVal, event: newAtt.eventNama });
        }
        return {
          ok: true,
          data: {
            attendance: toServerAttendance(newAtt),
            is_valid_kta: isValidKta,
            message: `Presensi digital berhasil dicatat: ${namaAnggota} (${niaVal})`
          }
        };
      });

      if (!DemoBackend.has('getPublicAgendaRsvps')) {
        DemoBackend.register('getPublicAgendaRsvps', (payload = {}, session, ctx) => {
          if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
          const db = ctx.getDb() || {};
          const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
          const list = Array.isArray(db.agendaRsvps) ? db.agendaRsvps : [];
          return {
            ok: true,
            data: {
              list: list.filter(r => target === 'ALL' || (r.wilayahId || r.wilayah_id || r.tenantId) === target)
            }
          };
        });
      }

      DemoBackend.register('getAssetsList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        const allowedRoles = ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'];
        if (!allowedRoles.includes(session.user.role)) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang melihat daftar aset.' };
        const db = ctx.getDb() || { assets: [], assetLoans: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const loans = (db.assetLoans || [])
          .filter(l => target === 'ALL' || !l.tenantId || l.tenantId === target)
          .map(toServerAssetLoan);
        const list = (db.assets || [])
          .filter(ast => target === 'ALL' || !ast.tenantId || ast.tenantId === target)
          .map((ast) => {
            const base = toServerAsset(ast);
            const history = loans.filter(l => l.aset_id === ast.id || l.aset_id === ast.kodeAset);
            const active = history.find(l => l.status === 'DIPINJAM') || null;
            base.loan_status = active ? 'DIPINJAM' : 'TERSEDIA';
            base.current_loan = active || (history.length > 0 ? history[0] : null);
            base.loan_history = history;
            return base;
          });
        return { ok: true, data: { list, loans } };
      });

      DemoBackend.register('saveAssetLoan', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
        if (!guard.ok) return guard;
        if (!payload.aset_id) return { ok: false, code: 'VALIDATION', error: 'ID aset wajib diisi.' };

        const db = ctx.getDb() || { assets: [], assetLoans: [] };
        if (!Array.isArray(db.assetLoans)) db.assetLoans = [];
        const matchedAst = (db.assets || []).find(a => a.id === payload.aset_id || a.kodeAset === payload.aset_id);
        const alreadyLoaned = db.assetLoans.find(l =>
          l.status === 'DIPINJAM' && (
            l.asetId === payload.aset_id ||
            (matchedAst && (l.asetId === matchedAst.id || l.asetId === matchedAst.kodeAset))
          )
        );
        if (alreadyLoaned) {
          return {
            ok: false,
            code: 'CONFLICT',
            error: `Aset sedang dipinjam oleh ${alreadyLoaned.penanggungJawab || 'petugas'} (${alreadyLoaned.divisiPeminjam || '-'}). Kembalikan terlebih dahulu.`
          };
        }

        const wilayahId = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const now = new Date();
        const tglPinjam = payload.tgl_pinjam || ((typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal(now) : normalizeDate(now));
        const newLoan = {
          id: 'LOAN-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
          tenantId: wilayahId,
          asetId: payload.aset_id,
          namaBarang: (matchedAst && matchedAst.namaBarang) || payload.nama_barang || '',
          divisiPeminjam: payload.divisi_peminjam || session.user.divisi || 'dakwah',
          penanggungJawab: payload.penanggung_jawab || session.user.fullName || session.user.username,
          tglPinjam,
          tglKembaliRencana: payload.tgl_kembali_rencana || '',
          tglKembaliAktual: '',
          status: 'DIPINJAM'
        };
        db.assetLoans.unshift(newLoan);
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('SAVE_ASSET_LOAN', 'AssetLoan', newLoan.id, { aset_id: payload.aset_id });
        }
        return {
          ok: true,
          data: {
            loan: toServerAssetLoan(newLoan),
            message: 'Peminjaman logistik dakwah berhasil dicatat.'
          }
        };
      });

      DemoBackend.register('returnAssetLoan', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
        if (!guard.ok) return guard;
        const targetId = payload.loan_id || payload.id || payload.aset_id;
        if (!targetId) return { ok: false, code: 'VALIDATION', error: 'ID peminjaman atau aset wajib diisi.' };

        const db = ctx.getDb() || { assetLoans: [] };
        if (!Array.isArray(db.assetLoans)) db.assetLoans = [];
        const loan = db.assetLoans.find(l =>
          l.id === targetId || (l.status === 'DIPINJAM' && l.asetId === targetId)
        );
        if (!loan) {
          return { ok: false, code: 'NOT_FOUND', error: 'Data peminjaman aktif tidak ditemukan.' };
        }
        const tGuard = validateDemoTenant(session, loan.tenantId);
        if (!tGuard.ok) return tGuard;

        const now = new Date();
        loan.status = 'DIKEMBALIKAN';
        loan.tglKembaliAktual = payload.tgl_kembali_aktual ||
          ((typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal(now) : normalizeDate(now));
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('RETURN_ASSET_LOAN', 'AssetLoan', loan.id, { aset_id: loan.asetId });
        }
        return {
          ok: true,
          data: {
            loan: toServerAssetLoan(loan),
            message: 'Pengembalian aset logistik berhasil dicatat.'
          }
        };
      });
    }
  }

  registerModuleAndDemoHandlers();

  return {
    fromServerMuallaf,
    toServerMuallaf,
    fromServerAttendance,
    toServerAttendance,
    fromServerAsset,
    toServerAsset,
    fromServerAssetLoan,
    toServerAssetLoan,
    applyMuallafResponse,
    applyAttendanceResponse,
    applyAssetsResponse,
    applyMutationResult,
    getMuallafList,
    getAttendanceList,
    getAssetsList,
    getAssetLoansList,
    getMembersForAttendance,
    getAgendaRsvpsList,
    canReadRsvps,
    getProkerOptions,
    clearCache
  };
})();

if (typeof window !== 'undefined') {
  window.AppModules.muallaf = MuallafModule;
  window.MuallafModule = MuallafModule;
}
