/**
 * SIAP APII Enterprise v3.2.0 - Module: Dashboard Eksekutif & Action Inbox
 * Registers 'dashboard' parallel loaders on Repo and demo handlers on DemoBackend.
 */
(() => {
  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function convertArray(list, modName, fnName) {
    const arr = Array.isArray(list) ? list : [];
    const mod = typeof window !== 'undefined' ? window[modName] : null;
    if (mod && typeof mod[fnName] === 'function') {
      return arr.map(item => mod[fnName](item));
    }
    if (typeof Adapters !== 'undefined' && typeof Adapters.toCamelCase === 'function') {
      return arr.map(item => Adapters.toCamelCase(item, { normalizeDates: true }));
    }
    return arr;
  }

  function applyDashboardBalances(data, db, tenant) {
    if (!data || typeof data !== 'object' || !db) return;
    if (!db.kas) db.kas = { balances: {}, transactions: [], closings: [] };
    if (!db.kas.balances) db.kas.balances = {};

    const normBal = (bal) => {
      if (typeof window !== 'undefined' && window.KasModule && typeof window.KasModule.fromServerBalances === 'function') {
        return window.KasModule.fromServerBalances(bal);
      }
      const src = bal || {};
      return {
        ZAKAT: Number(src.zakat !== undefined ? src.zakat : src.ZAKAT) || 0,
        INFAQ_DAKWAH: Number(src.infaq_dakwah !== undefined ? src.infaq_dakwah : src.INFAQ_DAKWAH) || 0,
        WAKAF: Number(src.wakaf !== undefined ? src.wakaf : src.WAKAF) || 0,
        AMIL_OPERASIONAL: Number(src.amil_operasional !== undefined ? src.amil_operasional : src.AMIL_OPERASIONAL) || 0
      };
    };

    if (data.balances) {
      db.kas.balances[data.wilayah_id || tenant || 'DPP_PUSAT'] = normBal(data.balances);
    }
    if (data.by_wilayah && typeof data.by_wilayah === 'object') {
      Object.keys(data.by_wilayah).forEach((code) => {
        db.kas.balances[code] = normBal(data.by_wilayah[code]);
      });
    }
  }

  function resolveWilayahScope(ctx) {
    const tenant = ctx && ctx.tenant;
    const session = ctx && ctx.session;
    const user = (session && session.user)
      || (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function' ? Auth.getCurrentUser() : null);
    if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
      return 'ALL';
    }
    return tenant || (user && user.tenantId) || 'DPP_PUSAT';
  }

  if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
    Repo.registerModule('dashboard', {
      loaders: [
        {
          action: 'getDashboardStats',
          payload: ({ tenant }) => ({ wilayah_id: tenant, target_wilayah: tenant }),
          apply: (data, db) => {
            if (!db || !data || typeof data !== 'object') return;
            const stats = data.stats || data;
            db.dashboardStats = (typeof Adapters !== 'undefined' && typeof Adapters.toCamelCase === 'function')
              ? Adapters.toCamelCase(stats)
              : stats;
          }
        },
        {
          action: 'getKasBalances',
          payload: ({ tenant }) => ({ wilayah_id: tenant }),
          apply: (data, db, ctx) => {
            if (isDemoMode()) return;
            applyDashboardBalances(data, db, ctx && ctx.tenant);
          }
        },
        {
          action: 'getSuratList',
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            db.surat = convertArray(data.list || [], 'SuratModule', 'fromServer');
          }
        },
        {
          action: 'getSuratMasukList',
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            const list = Array.isArray(data.list) ? data.list : [];
            const dispAdapter = (typeof window !== 'undefined' && window.AppModules && window.AppModules.disposisi && window.AppModules.disposisi.fromServer && window.AppModules.disposisi.fromServer.suratMasuk)
              || (typeof window !== 'undefined' && window.DisposisiModule && window.DisposisiModule.fromServerSuratMasuk);
            if (typeof dispAdapter === 'function') {
              db.suratMasuk = list.map(item => dispAdapter(item)).filter(Boolean);
            } else {
              db.suratMasuk = convertArray(list, 'DisposisiModule', 'fromServerSuratMasuk');
            }
          }
        },
        {
          action: 'getKeuanganList',
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            if (!db.kas) db.kas = { balances: {}, transactions: [], closings: [] };
            db.kas.transactions = convertArray(data.list || [], 'KasModule', 'fromServerTransaction');
          }
        },
        {
          action: 'getPendaftarList',
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            const list = data.list || [];
            const pendAdapter = (typeof window !== 'undefined' && window.KeanggotaanModule && window.KeanggotaanModule.fromServerPendaftar)
              || (typeof window !== 'undefined' && window.AppModules && window.AppModules.keanggotaan && window.AppModules.keanggotaan.fromServerPendaftar);
            if (typeof pendAdapter === 'function') {
              db.anggota = list.map(item => pendAdapter(item)).filter(Boolean);
            } else {
              db.anggota = convertArray(list, 'KeanggotaanModule', 'fromServerPendaftar');
            }
          }
        },
        {
          action: 'getWilayahList',
          payload: () => ({}),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            const list = Array.isArray(data.list) ? data.list : [];
            db.wilayah = list.map((w) => (
              typeof Adapters !== 'undefined' && typeof Adapters.normalizeWilayah === 'function'
                ? Adapters.normalizeWilayah(w)
                : w
            ));
          }
        }
      ]
    });
  }

  if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
    if (!DemoBackend.has('getDashboardStats')) {
      DemoBackend.register('getDashboardStats', (payload = {}, session) => {
        if (!isDemoMode() || typeof State === 'undefined') {
          return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Hanya tersedia pada Mode Demo.' };
        }
        const db = State.getDb();
        const tenant = payload.target_wilayah || payload.wilayah_id || (session && session.user && session.user.tenantId) || 'DPP_PUSAT';
        const bal = (db.kas && db.kas.balances && (db.kas.balances[tenant] || db.kas.balances.DPP_PUSAT)) || {};
        const totalKas = (Number(bal.AMIL_OPERASIONAL) || 0) + (Number(bal.ZAKAT) || 0) + (Number(bal.INFAQ_DAKWAH) || 0) + (Number(bal.WAKAF) || 0);
        return {
          ok: true,
          data: {
            stats: {
              surat_keluar_count: Array.isArray(db.surat) ? db.surat.length : 0,
              surat_masuk_count: Array.isArray(db.suratMasuk) ? db.suratMasuk.length : 0,
              pendaftar_count: Array.isArray(db.anggota) ? db.anggota.length : 0,
              saldo_kas: totalKas
            }
          }
        };
      });
    }

    if (!DemoBackend.has('getWilayahList')) {
      DemoBackend.register('getWilayahList', () => {
        if (!isDemoMode() || typeof State === 'undefined') {
          return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Hanya tersedia pada Mode Demo.' };
        }
        const db = State.getDb();
        return {
          ok: true,
          data: {
            list: Array.isArray(db.wilayah) ? db.wilayah : []
          }
        };
      });
    }
  }
})();
