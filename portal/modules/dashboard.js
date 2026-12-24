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
            if (!isDemoMode() && db.dashboardStats && db.dashboardStats.driveQuota) {
              const dq = db.dashboardStats.driveQuota;
              db.driveQuota = Object.assign({}, db.driveQuota || {}, {
                usedBytes: Number(dq.usedBytes || dq.used_bytes || 0),
                usedMb: Number(dq.usedMb || dq.used_mb || 0),
                usedGb: Number(dq.usedGb || dq.used_gb || 0),
                limitMb: Number(dq.limitMb || dq.limit_mb || 15360),
                limitGb: Number(dq.limitGb || dq.limit_gb || 15),
                totalGb: Number(dq.limitGb || dq.limit_gb || 15),
                pct: Number(dq.pct || 0)
              });
            }
          }
        },
        {
          action: 'getKasBalances',
          shouldLoad: ({ session }) => {
            const role = session && session.user ? session.user.role : '';
            return ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas'].includes(role);
          },
          optional: true,
          payload: ({ tenant }) => ({ wilayah_id: tenant }),
          apply: (data, db, ctx) => {
            if (isDemoMode()) return;
            applyDashboardBalances(data, db, ctx && ctx.tenant);
          }
        },
        {
          action: 'getSuratList',
          shouldLoad: ({ session }) => {
            const role = session && session.user ? session.user.role : '';
            return ['superadmin', 'ketua', 'sekretaris', 'pengawas'].includes(role);
          },
          optional: true,
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            db.surat = convertArray(data.list || [], 'SuratModule', 'fromServer');
          }
        },
        {
          action: 'getSuratMasukList',
          shouldLoad: ({ session }) => {
            const role = session && session.user ? session.user.role : '';
            return ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'].includes(role);
          },
          optional: true,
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
          shouldLoad: ({ session }) => {
            const role = session && session.user ? session.user.role : '';
            return ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas'].includes(role);
          },
          optional: true,
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            if (!db.kas) db.kas = { balances: {}, transactions: [], closings: [] };
            db.kas.transactions = convertArray(data.list || [], 'KasModule', 'fromServerTransaction');
          }
        },
        {
          action: 'getPendaftarList',
          shouldLoad: ({ session }) => {
            const role = session && session.user ? session.user.role : '';
            return ['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi'].includes(role);
          },
          optional: true,
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db, ctx) => {
            if (isDemoMode() || !db || !data) return;
            const mod = (typeof window !== 'undefined' && (window.KeanggotaanModule || (window.AppModules && window.AppModules.keanggotaan))) || null;
            if (mod && typeof mod.applyPendaftarResponse === 'function') {
              mod.applyPendaftarResponse(data, ctx && ctx.tenant);
              return;
            }
            const list = data.list || [];
            db.anggota = convertArray(list, 'KeanggotaanModule', 'fromServerPendaftar');
          }
        },
        {
          action: 'getKtaList',
          shouldLoad: ({ session }) => {
            const role = session && session.user ? session.user.role : '';
            return ['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi'].includes(role);
          },
          optional: true,
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db, ctx) => {
            if (isDemoMode() || !db || !data) return;
            const mod = (typeof window !== 'undefined' && (window.KeanggotaanModule || (window.AppModules && window.AppModules.keanggotaan))) || null;
            if (mod && typeof mod.applyKtaResponse === 'function') {
              mod.applyKtaResponse(data, ctx && ctx.tenant);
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
        },
        {
          action: 'getDivisiPrograms',
          shouldLoad: ({ session }) => {
            const role = session && session.user ? session.user.role : '';
            return ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi'].includes(role);
          },
          optional: true,
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            db.proker = convertArray(data.list || [], 'ProkerModule', 'fromServerProgram');
          }
        },
        {
          action: 'getDriveVaultSummary',
          payload: (ctx) => ({ wilayah_id: resolveWilayahScope(ctx) }),
          apply: (data, db) => {
            if (isDemoMode() || !db || !data) return;
            const files = Array.isArray(data.files) ? data.files : [];
            const driveAdapter = (typeof window !== 'undefined' && window.SistemModule && typeof window.SistemModule.fromServerDriveFile === 'function')
              ? window.SistemModule.fromServerDriveFile
              : null;
            db.drive = driveAdapter
              ? files.map(driveAdapter)
              : files.map(f => ({
                id: f.file_id || f.id || '',
                fileId: f.file_id || f.id || '',
                tenantId: f.wilayah_id || f.tenant_id || 'DPP_PUSAT',
                folder: f.category || f.folder || '01_SURAT_KELUAR',
                nama: f.name || f.nama || 'berkas',
                mimeType: f.mime_type || f.mimeType || 'application/pdf',
                sizeBytes: Number(f.size_bytes || f.size || 0),
                ukuran: typeof f.size === 'string' ? f.size : '',
                diunggahOleh: f.uploaded_by || 'Pengurus',
                tanggal: f.uploaded_at || f.created_at || '',
                url: f.url || '#',
                access: f.access || 'PRIVATE'
              }));
            if (typeof State !== 'undefined' && typeof State.computeDriveQuota === 'function') {
              db.driveQuota = State.computeDriveQuota(db);
            }
          }
        },
        async ({ tenant, session, call, state }) => {
          const user = (session && session.user)
            || (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function' ? Auth.getCurrentUser() : null);
          const db = state && typeof state.getDb === 'function' ? state.getDb() : null;
          if (!user || !db) return { ok: true };

          const reqScope = resolveWilayahScope({ tenant, session: { user } });
          const canReadAdvokasi = ['superadmin', 'ketua', 'pembina'].includes(user.role)
            || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'hukum');
          if (canReadAdvokasi) {
            try {
              const advRes = await call('getAdvokasiList', { wilayah_id: reqScope });
              if (!isDemoMode() && advRes && advRes.ok && advRes.data && Array.isArray(advRes.data.list)) {
                const mod = (typeof window !== 'undefined' && (window.AdvokasiModule || (window.AppModules && window.AppModules.advokasi))) || null;
                db.advokasi = (mod && typeof mod.fromServerAdvokasi === 'function')
                  ? advRes.data.list.map(mod.fromServerAdvokasi).filter(Boolean)
                  : convertArray(advRes.data.list, 'AdvokasiModule', 'fromServerAdvokasi');
              }
            } catch (_e) {}
          }

          const canReadConsult = ['superadmin', 'ketua', 'pembina', 'pengawas'].includes(user.role)
            || (user.role === 'ketua_divisi' && (user.divisi === 'dakwah' || user.divisi === 'litbang'));
          if (canReadConsult) {
            try {
              const conRes = await call('getConsultationsList', { wilayah_id: reqScope });
              if (!isDemoMode() && conRes && conRes.ok && conRes.data && Array.isArray(conRes.data.list)) {
                const mod = (typeof window !== 'undefined' && window.AppModules && window.AppModules.maktabah) || null;
                const mapper = mod && mod.fromServer && typeof mod.fromServer.consultation === 'function'
                  ? mod.fromServer.consultation
                  : null;
                db.consultations = mapper
                  ? conRes.data.list.map(mapper).filter(Boolean)
                  : convertArray(conRes.data.list, 'MaktabahModule', 'fromServer');
              }
            } catch (_e) {}
          }

          const isDppExec = (!user.tenantId || user.tenantId === 'DPP_PUSAT')
            && (!tenant || tenant === 'DPP_PUSAT')
            && ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role);
          if (isDppExec) {
            try {
              const natRes = await call('getNationalOverview', {});
              if (natRes && natRes.ok && natRes.data) {
                const list = Array.isArray(natRes.data.wilayah)
                  ? natRes.data.wilayah
                  : (Array.isArray(natRes.data.list) ? natRes.data.list : []);
                db.nationalOverview = list;
              }
            } catch (_e) {}
          }
          return { ok: true };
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
        const user = session && session.user;
        if (!user || user.isPengurus === false || user.role === 'kader_biasa') {
          return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
        }
        const db = State.getDb();
        const requestedTenant = String(payload.target_wilayah || payload.wilayah_id || '').trim();
        const isNational = typeof DemoBackend.isNationalExec === 'function' && DemoBackend.isNationalExec(user);
        if (!isNational && requestedTenant && requestedTenant !== String(user.tenantId || 'DPP_PUSAT')) {
          return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Dashboard hanya menampilkan data wilayah tugas Anda.' };
        }
        const tenant = isNational ? (requestedTenant || user.tenantId || 'DPP_PUSAT') : (user.tenantId || 'DPP_PUSAT');
        const inScope = (record) => {
          const recordTenant = String(record && (record.tenantId || record.wilayahId || record.wilayah_id) || 'DPP_PUSAT');
          return tenant === 'ALL' || recordTenant === tenant;
        };
        const bal = (db.kas && db.kas.balances && db.kas.balances[tenant]) || {};
        const canReadFinance = ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas'].includes(user.role);
        const balances = tenant === 'ALL' && db.kas && db.kas.balances
          ? Object.entries(db.kas.balances).reduce((sum, [code, item]) => {
            if (code === 'ALL') return sum;
            ['AMIL_OPERASIONAL', 'ZAKAT', 'INFAQ_DAKWAH', 'WAKAF'].forEach((key) => { sum[key] = (sum[key] || 0) + (Number(item && item[key]) || 0); });
            return sum;
          }, {})
          : bal;
        const totalKas = canReadFinance
          ? (Number(balances.AMIL_OPERASIONAL) || 0) + (Number(balances.ZAKAT) || 0) + (Number(balances.INFAQ_DAKWAH) || 0) + (Number(balances.WAKAF) || 0)
          : 0;
        const visibleFiles = (Array.isArray(db.drive) ? db.drive : []).filter((file) => {
          if (tenant !== 'ALL' && String(file.tenantId || file.wilayah_id || 'DPP_PUSAT') !== tenant) return false;
          return typeof DemoBackend.isVaultFileMetadataAccessible !== 'function' || DemoBackend.isVaultFileMetadataAccessible(file, user, db);
        });
        const quotaInput = Object.assign({}, db, { drive: visibleFiles });
        const quota = typeof State.computeDriveQuota === 'function' ? State.computeDriveQuota(quotaInput) : (db.driveQuota || {});
        const surat = (Array.isArray(db.surat) ? db.surat : []).filter(inScope);
        const suratMasuk = (Array.isArray(db.suratMasuk) ? db.suratMasuk : []).filter(inScope);
        const applicants = (Array.isArray(db.anggota) ? db.anggota : []).filter(inScope);
        return {
          ok: true,
          data: {
            stats: {
              surat_keluar_count: surat.length,
              surat_masuk_count: suratMasuk.length,
              pendaftar_count: applicants.length,
              saldo_kas: totalKas,
              drive_quota: {
                used_bytes: quota.usedBytes || 0,
                used_mb: quota.usedMb || 0,
                used_gb: quota.usedGb || 0,
                limit_mb: quota.limitMb || 15360,
                limit_gb: quota.limitGb || 15,
                pct: quota.pct || 0,
                total_files: quota.fileCount || 0
              },
              drive_files_count: quota.fileCount || 0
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
            list: (db.wilayah || []).filter(w => w.isActive !== false && (!w.decision || ['LIVE', 'PAUSED'].includes(w.decision.phase))).map(({ decision, ...item }) => item)
          }
        };
      });
    }
  }
})();
