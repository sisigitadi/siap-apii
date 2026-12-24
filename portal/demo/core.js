/**
 * SIAP APII Enterprise v3.2.1 - Demo Backend Dispatcher & Core Parity Handlers
 * Active ONLY when Config.isDemoMode() is true. Wraps State's localStorage db.
 */

const DemoBackend = (() => {
  const handlers = new Map();

  function register(action, fn) {
    if (!action || typeof fn !== 'function') {
      throw new Error('DemoBackend.register memerlukan nama action dan fungsi handler.');
    }
    handlers.set(String(action), fn);
  }

  function has(action) {
    return handlers.has(String(action || ''));
  }

  function listActions() {
    return Array.from(handlers.keys());
  }

  function isDemoEnabled() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function getDb() {
    if (!isDemoEnabled()) {
      return null;
    }
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      return State.getDb();
    }
    return null;
  }

  function saveDb() {
    if (!isDemoEnabled()) return;
    if (typeof State !== 'undefined' && typeof State.saveDatabase === 'function') {
      State.saveDatabase();
    }
  }

  function parsePublicationInstant(rawValue) {
    const raw = String(rawValue || '').trim();
    if (!raw) return null;
    const local = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
    const instant = local ? new Date(`${local[1]}-${local[2]}-${local[3]}T${local[4]}:${local[5]}:00+07:00`).getTime() : new Date(raw).getTime();
    return Number.isFinite(instant) ? instant : NaN;
  }

  function validateEditorialSchedule(payload = {}) {
    if (payload.timezone !== undefined && String(payload.timezone) !== 'Asia/Jakarta') return { ok: false, code: 'VALIDATION', error: 'Zona waktu publikasi untuk situs APII harus Asia/Jakarta.' };
    const publish = parsePublicationInstant(payload.publish_at);
    const expire = parsePublicationInstant(payload.expire_at);
    const review = parsePublicationInstant(payload.review_at);
    if ((payload.publish_at && !Number.isFinite(publish)) || (payload.expire_at && !Number.isFinite(expire))) return { ok: false, code: 'VALIDATION', error: 'Tanggal atau jam publikasi tidak valid.' };
    if (payload.review_at && !Number.isFinite(review)) return { ok: false, code: 'VALIDATION', error: 'Tanggal tinjau konten tidak valid.' };
    if (Number.isFinite(publish) && Number.isFinite(expire) && publish >= expire) return { ok: false, code: 'VALIDATION', error: 'Waktu akhir publikasi harus lebih lambat dari waktu mulai.' };
    return { ok: true, publish_at: Number.isFinite(publish) ? new Date(publish).toISOString() : '', expire_at: Number.isFinite(expire) ? new Date(expire).toISOString() : '', review_at: Number.isFinite(review) ? new Date(review).toISOString() : '', timezone: 'Asia/Jakarta' };
  }

  function isEditorialVisible(item, now = Date.now()) {
    const status = String(item?.status || 'PUBLISHED').toUpperCase();
    if (status === 'DRAFT' || status === 'UNPUBLISHED') return false;
    const start = parsePublicationInstant(item?.publish_at);
    const end = parsePublicationInstant(item?.expire_at);
    return !(Number.isFinite(start) && now < start) && !(Number.isFinite(end) && now >= end);
  }

  function isReadOnlyUser(user) {
    return Boolean(user && (user.role === 'pembina' || user.role === 'pengawas'));
  }

  function isNationalExec(user) {
    if (!user) return false;
    if (user.role === 'superadmin' || user.isNationalExecutive) return true;
    return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role) && user.tenantId === 'DPP_PUSAT';
  }

  function isVaultFileMetadataAccessible(file, user, db = getDb() || {}) {
    if (!file || !user) return false;
    const category = String(file.folder || file.category || '');
    const tenantId = String(file.tenantId || file.wilayah_id || 'DPP_PUSAT');
    const national = isNationalExec(user);
    if (!national && tenantId !== String(user.tenantId || '')) return false;
    const name = String(file.nama || file.name || '').toLowerCase();
    const isKta = category === '05_BERKAS_KTA' || name.includes('ktp');
    if (isKta) {
      if (user.role === 'superadmin') return true;
      if (['ketua', 'sekretaris', 'bendahara'].includes(user.role)) return tenantId === String(user.tenantId || '');
      const fileId = String(file.fileId || file.file_id || file.id || '');
      return user.role === 'anggota_divisi' && (db.anggota || []).some(a =>
        String(a.tenantId || '') === tenantId && (
          [String(a.ktpFileId || ''), String(a.pasfotoFileId || ''), extractDriveFileId(a.ktpWatermarkUrl), extractDriveFileId(a.pasfotoUrl)].includes(fileId) &&
          ((user.email && a.email && user.email.toLowerCase() === String(a.email).toLowerCase()) ||
           (user.phone && a.telepon && String(user.phone).replace(/\D/g, '') === String(a.telepon).replace(/\D/g, '')) ||
           (user.fullName && a.namaLengkap && user.fullName.toLowerCase() === String(a.namaLengkap).toLowerCase()))
        )
      );
    }
    if (user.role === 'superadmin') return true;
    const divisi = String(user.divisi || '').toLowerCase();
    const roles = {
      '07_ADVOKASI_HUKUM': ['ketua', 'pembina', 'pengawas'],
      '08_MUALLAF_CARE': ['ketua', 'sekretaris', 'pembina', 'pengawas'],
      '03_BUKTI_KAS': ['ketua', 'bendahara', 'pembina', 'pengawas'],
      '04_LPJ_DIVISI': ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'],
      '02_SURAT_MASUK': ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'],
      '10_RISALAH_RAPAT': ['ketua', 'sekretaris', 'pembina', 'pengawas']
    };
    if (!roles[category]) return true;
    if (roles[category].includes(user.role)) return true;
    if (user.role !== 'ketua_divisi' && user.role !== 'anggota_divisi') return false;
    if (category === '07_ADVOKASI_HUKUM') return divisi === 'hukum';
    if (category === '08_MUALLAF_CARE') return divisi === 'dakwah';
    return ['04_LPJ_DIVISI', '02_SURAT_MASUK', '03_BUKTI_KAS'].includes(category) && user.role === 'ketua_divisi';
  }

  function extractDriveFileId(rawRef) {
    const raw = String(rawRef || '').trim();
    if (!raw || raw === '#') return '';
    if (raw.indexOf('vault://') === 0) return raw.slice(8);
    const mLocal = raw.match(/\/local-drive\/(?:file|download)\/([^/?#]+)/);
    if (mLocal) return mLocal[1];
    const mGoogle = raw.match(/\/file\/d\/([^/?#]+)/);
    if (mGoogle) return mGoogle[1];
    const mQuery = raw.match(/[?&]id=([^&]+)/);
    if (mQuery) return mQuery[1];
    return raw;
  }

  function toBase64Text(str) {
    try {
      if (typeof btoa === 'function') {
        return btoa(unescape(encodeURIComponent(String(str || ''))));
      }
      if (typeof Buffer !== 'undefined') {
        return Buffer.from(String(str || ''), 'utf8').toString('base64');
      }
    } catch (e) {}
    return '';
  }

  function enforceStrictKtaTenant(action, payload, session) {
    if (action !== 'verifyPendaftarSekretaris' && action !== 'approveAnggotaKetua') return null;
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid atau telah kedaluwarsa.' };
    if (user.role === 'superadmin') return null;
    const targetId = payload && (payload.pendaftar_id || payload.id);
    if (!targetId) return null;
    const db = getDb();
    const anggota = (db && Array.isArray(db.anggota)) ? db.anggota.find(a => a.id === targetId) : null;
    if (anggota && anggota.tenantId && anggota.tenantId !== user.tenantId) {
      return {
        ok: false,
        code: 'FORBIDDEN_TENANT',
        error: `Akses Tenant Ditolak: Verifikasi dan pengesahan KTA wilayah "${anggota.tenantId}" hanya dapat dilakukan oleh pengurus wilayah tersebut atau Superadmin.`
      };
    }
    return null;
  }

  function toDemoTransactionDto(trx) {
    return {
      id: trx.id,
      wilayah_id: trx.tenantId || 'DPP_PUSAT',
      no_voucher: trx.noVoucher || '',
      no_kwitansi: trx.noKwitansi || '',
      tanggal: trx.tanggal || '',
      tipe: trx.tipe || 'MASUK',
      kantong_syariah: trx.kantongSyariah || trx.kategori || 'INFAQ_DAKWAH',
      kategori_kas: trx.kategori || 'INFAQ_DAKWAH',
      nominal: Number(trx.nominal || 0),
      keterangan: trx.keterangan || '',
      pihak_terkait: trx.pihakTerkait || '',
      status_approval: trx.statusApproval || 'DRAFT',
      verified_bendahara_by: trx.verifiedBendaharaBy || '',
      approved_ketua_by: trx.approvedKetuaBy || '',
      created_by: trx.createdBy || '',
      cause_id: trx.causeId || ''
    };
  }

  function applyDppTargetWilayahPostHook(payload, session, result) {
    if (!result || !result.ok) return result;
    const user = session && session.user;
    const targetW = String(payload.target_wilayah_id || payload.targetWilayahId || '').trim().toUpperCase();
    if (!user || !targetW) return result;
    if (targetW !== user.tenantId && (user.tenantId !== 'DPP_PUSAT' || !['superadmin', 'ketua', 'sekretaris'].includes(user.role))) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Hanya pimpinan DPP Pusat yang berwenang mengirim instruksi lintas wilayah.' };
    }

    const db = getDb();
    if (!db) return result;
    const targetWilayah = (db.wilayah || []).find(w => (w.code === targetW || w.id === targetW) && w.isActive !== false);
    if (!targetWilayah) {
      return { ok: false, code: 'VALIDATION', error: `Wilayah tujuan "${targetW}" tidak aktif atau tidak ditemukan.` };
    }
    if (targetW === 'DPP_PUSAT') return result;

    const smId = result.data && result.data.surat_masuk && result.data.surat_masuk.id;
    const sm = Array.isArray(db.suratMasuk) ? db.suratMasuk.find(s => s.id === smId) : null;
    if (sm) {
      sm.tenantId = targetW;
      if (!String(sm.asalSurat || '').startsWith('[INSTRUKSI DPP PUSAT]')) {
        sm.asalSurat = `[INSTRUKSI DPP PUSAT] ${sm.asalSurat || ''}`.trim();
      }
      if (typeof State !== 'undefined' && typeof State.generateNextNomorAgenda === 'function') {
        sm.noAgenda = State.generateNextNomorAgenda(targetW);
      }
      saveDb();
      if (result.data && result.data.surat_masuk) {
        result.data.surat_masuk.wilayah_id = targetW;
        result.data.surat_masuk.asal_surat = sm.asalSurat;
        result.data.surat_masuk.no_agenda = sm.noAgenda;
      }
      if (result.data && result.data.disposisi) {
        result.data.disposisi.wilayah_id = targetW;
        result.data.disposisi.no_agenda = sm.noAgenda;
      }
    }
    return result;
  }

  async function handle(action, payload = {}, session = null) {
    if (!isDemoEnabled()) {
      return {
        ok: false,
        code: 'FORBIDDEN_DEMO',
        error: 'Handler mode demo tidak diizinkan pada mode server.'
      };
    }

    const actionName = String(action || '');
    const home = session?.user?.homeTenantId || session?.user?.tenantId;
    if (home && home !== 'DPP_PUSAT' && !['logout', 'login'].includes(actionName)) {
      const region = (getDb().wilayah || []).find(w => w.code === home);
      if (region?.isActive === false || region?.decision?.phase === 'PAUSED' || (region?.decision && !(getDb().sessions || []).some(s => s.token === session.token))) {
        return { ok: false, code: 'AUTH_EXPIRED', error: 'Akses wilayah telah berubah. Silakan masuk kembali.' };
      }
    }
    if (actionName === 'getPublicAgendaRsvps') {
      if (!session?.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (typeof MuallafModule === 'undefined' || !MuallafModule.canReadRsvps(session.user)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Akses daftar peserta ditolak.' };
      }
    }
    const feature = {
      registerMember: 'show_daftar', submitPublicDonationIntent: 'show_donasi',
      getPublicCauses: 'show_donasi', getKasTransparency: 'show_transparansi',
      recordPublicAgendaRsvp: 'show_agenda', getPublicAgenda: 'show_agenda',
      submitAdvokasiIntake: 'show_advokasi', submitConsultation: 'show_konsultasi'
    }[actionName];
    const rawFeatureWilayah = String((payload && (payload.wilayah_id || payload.wilayah || payload.slug)) || 'DPP_PUSAT').trim();
    const featureWilayahRow = (getDb().wilayah || []).find((row) =>
      [row.code, row.id, row.slug].some(value => String(value || '').toLowerCase() === rawFeatureWilayah.toLowerCase())
    );
    const featureWilayah = featureWilayahRow ? (featureWilayahRow.code || featureWilayahRow.id) : rawFeatureWilayah;
    if (feature && State.getPublicControls(featureWilayah).site_status !== 'ACTIVE') {
      return { ok: false, code: 'PUBLIC_SITE_UNAVAILABLE', error: 'Layanan publik wilayah ini sedang ditutup sementara.' };
    }
    if (feature && State.getPublicControls(featureWilayah)[feature] === false) {
      return { ok: false, code: 'FEATURE_DISABLED', error: 'Layanan publik sedang tidak tersedia.' };
    }
    const fn = handlers.get(actionName);
    if (!fn) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: `Aksi demo "${action}" belum terdaftar pada DemoBackend.`
      };
    }

    const ktaGuard = enforceStrictKtaTenant(actionName, payload || {}, session);
    if (ktaGuard) return ktaGuard;

    try {
      let result = await fn(payload || {}, session || null, { getDb, saveDb });
      if (result && typeof result === 'object' && typeof result.ok === 'boolean') {
        if (actionName === 'saveSuratMasuk') {
          result = applyDppTargetWilayahPostHook(payload || {}, session, result);
        }
        return result;
      }
      return {
        ok: true,
        data: result
      };
    } catch (err) {
      return {
        ok: false,
        code: 'VALIDATION',
        error: (err && err.message) ? err.message : 'Terjadi kesalahan pada eksekusi demo.'
      };
    }
  }

  // Register core parity demo handlers
  register('recordAuditNavigation', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const ws = String(payload.workspace || 'dashboard').trim();
    const subTab = String(payload.sub_tab || payload.subTab || '').trim();
    const wilayahId = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT').trim();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('NAVIGATE_WORKSPACE', 'Workspace', ws, {
        workspace: ws,
        sub_tab: subTab,
        wilayah_id: wilayahId,
        username: user.username
      });
    }
    return { ok: true, data: { recorded: true, workspace: ws } };
  });

  register('getDriveVaultSummary', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const db = getDb() || {};
    const targetWilayah = isNationalExec(user) ? (payload.wilayah_id || 'ALL') : user.tenantId;
    const allFiles = Array.isArray(db.drive) ? db.drive : [];
    const scopedFiles = allFiles.filter(f => (targetWilayah === 'ALL' || !f.tenantId || f.tenantId === targetWilayah) && isVaultFileMetadataAccessible(f, user, db));
    const categories = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DRIVE_SUBFOLDERS))
      ? CONFIG.DRIVE_SUBFOLDERS.slice()
      : ['01_SURAT_KELUAR', '02_SURAT_MASUK', '03_BUKTI_KAS', '04_LPJ_DIVISI', '05_BERKAS_KTA', '06_ASSET_CMS', '07_ADVOKASI_HUKUM', '08_MUALLAF_CARE', '09_ASET_LOGISTIK', '10_RISALAH_RAPAT'];
    const folderCounts = {};
    categories.forEach(cat => { folderCounts[cat] = 0; });
    scopedFiles.forEach(f => {
      const folder = f.folder || '01_SURAT_KELUAR';
      folderCounts[folder] = (folderCounts[folder] || 0) + 1;
    });
    const q = (typeof State !== 'undefined' && typeof State.computeDriveQuota === 'function')
      ? State.computeDriveQuota({ drive: scopedFiles, driveQuota: db.driveQuota })
      : { usedBytes: 0, usedMb: 0, usedGb: 0, limitMb: 15360, limitGb: 15, pct: 0 };

    return {
      ok: true,
      data: {
        wilayah_id: targetWilayah,
        quota: {
          used_bytes: q.usedBytes,
          used_mb: q.usedMb,
          used_gb: q.usedGb,
          limit_mb: q.limitMb,
          limit_gb: q.limitGb,
          pct: q.pct
        },
        categories,
        folder_counts: folderCounts,
        files: scopedFiles.map(f => ({
          file_id: f.fileId || f.id,
          name: f.nama,
          folder: f.folder,
          category: f.folder,
          size_bytes: Number(f.sizeBytes) || 0,
          size: f.ukuran || '',
          mime_type: f.mimeType || 'application/pdf',
          uploaded_by: f.diunggahOleh || 'Pengurus APII',
          uploaded_at: f.tanggal || '',
          wilayah_id: f.tenantId || 'DPP_PUSAT',
          access: f.access || 'PRIVATE'
        }))
      }
    };
  });

  register('getCmsMediaLibrary', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const isHumasEditor = user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
    if (user.role !== 'superadmin' && !isHumasEditor) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Pustaka media situs hanya tersedia bagi Superadmin dan Ketua Divisi Humas.' };
    const requested = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT');
    if (requested.toUpperCase() === 'ALL') return { ok: false, code: 'VALIDATION', error: 'Pilih satu wilayah untuk membuka pustaka media.' };
    if (user.role !== 'superadmin' && requested !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses tenant ditolak.' };
    const db = getDb() || {};
    const tenantControls = db.settings?.tenants?.[requested] || {};
    const layouts = [
      { key: 'modul aktif', value: tenantControls.module_layout || tenantControls.PUBLIC_MODULE_LAYOUT },
      { key: 'draf modul', value: tenantControls.module_layout_draft || tenantControls.PUBLIC_MODULE_LAYOUT_DRAFT },
      { key: 'branding aktif', value: tenantControls.public_branding || tenantControls.PUBLIC_BRANDING },
      { key: 'draf branding', value: tenantControls.public_branding_draft || tenantControls.PUBLIC_BRANDING_DRAFT }
    ];
    const files = (Array.isArray(db.drive) ? db.drive : []).filter(file =>
      String(file.tenantId || file.wilayah_id || 'DPP_PUSAT') === requested &&
      String(file.folder || file.category || '') === '06_ASSET_CMS' &&
      String(file.access || '').toUpperCase() === 'ANYONE_WITH_LINK' &&
      /^image\/(?:jpeg|png|webp)$/i.test(String(file.mimeType || file.mime_type || ''))
    ).slice(0, 200).map(file => {
      const fileId = String(file.fileId || file.file_id || file.id || '');
      const usages = [];
      layouts.forEach(layout => {
        let modules = layout.value;
        if (typeof modules === 'string') { try { modules = JSON.parse(modules); } catch (_e) { modules = []; } }
        if (layout.key.includes('branding')) {
          if (String(layout.value || '').includes(fileId)) usages.push({ type: layout.key });
          return;
        }
        if (!Array.isArray(modules)) modules = Array.isArray(modules?.modules) ? modules.modules : [];
        modules.forEach(module => {
          if (!module || typeof module !== 'object') return;
          if (String(module.image_url || '').includes(fileId)) usages.push({ type: layout.key, module_id: String(module.id || '') });
          (Array.isArray(module.items) ? module.items : []).forEach((item, index) => {
            if (item && [item.media_url, item.image_url].some(url => String(url || '').includes(fileId))) usages.push({ type: layout.key, module_id: String(module.id || ''), item_index: index + 1 });
          });
        });
      });
      (Array.isArray(db.cms) ? db.cms : []).filter(item => String(item.tenantId || 'DPP_PUSAT') === requested).forEach(item => {
        if (String(item.konten || '').includes(fileId)) usages.push({ type: 'konten editorial', content_id: String(item.id || ''), title: String(item.judul || '') });
      });
      return {
        file_id: fileId,
        wilayah_id: requested,
        name: String(file.nama || file.name || 'Media CMS'),
        mime_type: String(file.mimeType || file.mime_type || '').toLowerCase(),
        size_bytes: Number(file.sizeBytes || file.size_bytes || 0),
        uploaded_by: String(file.diunggahOleh || file.uploaded_by || ''),
        uploaded_at: String(file.tanggal || file.uploaded_at || ''),
        url: `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`,
        usage_count: usages.length,
        usages: usages.slice(0, 40)
      };
    }).filter(file => /^[A-Za-z0-9_-]+$/.test(file.file_id));
    return { ok: true, data: { wilayah_id: requested, files } };
  });

  register('auditPublicReferences', (payload = {}, session) => {
    const user = session && session.user;
    const isHumas = user && user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
    if (!user || (user.role !== 'superadmin' && !isHumas)) return { ok: false, code: user ? 'FORBIDDEN_ROLE' : 'AUTH_EXPIRED', error: 'Audit tautan hanya tersedia bagi Superadmin dan Humas.' };
    const wilayahId = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT');
    if (user.role !== 'superadmin' && wilayahId !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses tenant ditolak.' };
    const db = getDb() || {};
    if (!Array.isArray(db.publicHealthTasks)) db.publicHealthTasks = [];
    const settings = db.settings?.tenants?.[wilayahId] || {};
    const references = [settings.module_layout || settings.PUBLIC_MODULE_LAYOUT, settings.module_layout_draft || settings.PUBLIC_MODULE_LAYOUT_DRAFT, settings.public_branding || settings.PUBLIC_BRANDING, settings.public_branding_draft || settings.PUBLIC_BRANDING_DRAFT, ...(db.cms || []).filter(item => String(item.tenantId || 'DPP_PUSAT') === wilayahId).map(item => item.konten || item.content || '')];
    const knownRoutes = new Set(['#/', '#/beranda', '#/tentang', '#/profil', '#/warta', '#/agenda', '#/infaq', '#/daftar', '#/konsultasi', '#/advokasi', '#/verifikasi', '#/kontak', '#/privasi']);
    const issues = [], manualChecks = [], seen = new Set();
    const keyFor = (type, target) => { let h = 2166136261; const s = `${wilayahId}|${type}|${target}`; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).toUpperCase().padStart(8, '0').repeat(8); };
    const add = (type, target, title, location, fix) => { const k = `${type}|${target}`; if (seen.has(k)) return; seen.add(k); issues.push({ issue_key: keyFor(type, target), issue_type: type, target_ref: target, title, location, fix_hint: fix }); };
    const scan = (value, location) => {
      const text = String(value || '');
      for (const route of text.match(/#\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*/g) || []) if (!knownRoutes.has(route)) add('BROKEN_INTERNAL_ROUTE', route, 'Rute internal tidak dikenal', location, 'Ganti dengan rute yang tersedia.');
      for (const match of text.matchAll(/https:\/\/drive\.google\.com\/[^\s"'<>]*?(?:[?&]id=|\/d\/)([A-Za-z0-9_-]{10,})[^\s"'<>]*/g)) {
        const id = match[1], target = match[0];
        const file = (db.drive || []).find(item => String(item.fileId || item.file_id || item.id || '') === id && String(item.tenantId || item.wilayah_id || 'DPP_PUSAT') === wilayahId);
        if (!file) add('MEDIA_REFERENCE_MISSING', target, 'Referensi aset tidak tercatat', location, 'Unggah ulang aset ke tenant ini.');
        else if (String(file.access || '').toUpperCase() !== 'ANYONE_WITH_LINK') add('MEDIA_NOT_PUBLIC', target, 'Aset tidak dapat dibaca publik', location, 'Periksa akses publik media.');
      }
      for (const match of text.matchAll(/https:\/\/(?!drive\.google\.com\/)[^\s"'<>]+/g)) manualChecks.push({ url: match[0], host: (() => { try { return new URL(match[0]).host; } catch (_e) { return ''; } })(), title: 'Tautan eksternal', location, reason: 'Verifikasi tujuan dan pengalihan secara manual.' });
    };
    references.forEach((value, index) => { if (typeof value === 'string') scan(value, `Referensi ${index + 1}`); else scan(JSON.stringify(value || {}), `Modul/branding ${index + 1}`); });
    const active = new Set(issues.map(item => item.issue_key));
    db.publicHealthTasks.forEach(task => { if (task.wilayah_id === wilayahId && task.status !== 'RESOLVED' && !active.has(task.issue_key)) { task.status = 'RESOLVED'; task.checked_at = new Date().toISOString(); task.resolution_note = 'Referensi pulih saat audit ulang.'; } });
    return { ok: true, data: { wilayah_id: wilayahId, checked_at: new Date().toISOString(), issues, manual_checks: manualChecks, tasks: db.publicHealthTasks.filter(task => task.wilayah_id === wilayahId) } };
  });

  register('savePublicHealthTask', (payload = {}, session) => {
    const user = session && session.user;
    const isHumas = user && user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
    if (!user || (user.role !== 'superadmin' && !isHumas)) return { ok: false, code: user ? 'FORBIDDEN_ROLE' : 'AUTH_EXPIRED', error: 'Akses tugas kesehatan publik ditolak.' };
    const wilayahId = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT');
    if (user.role !== 'superadmin' && wilayahId !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses tenant ditolak.' };
    const db = getDb() || {}; if (!Array.isArray(db.publicHealthTasks)) db.publicHealthTasks = [];
    const owner = String(payload.owner || '').trim();
    const ownerRow = (db.users || []).find(row => String(row.username || row.userName || '') === owner && String(row.tenantId || row.wilayah_id || 'DPP_PUSAT') === wilayahId && String(row.isActive === undefined ? row.is_active : row.isActive).toUpperCase() !== 'FALSE');
    if (!ownerRow) return { ok: false, code: 'VALIDATION', error: 'Penanggung jawab harus pengurus aktif pada wilayah yang sama.' };
    if (db.publicHealthTasks.some(task => task.wilayah_id === wilayahId && task.issue_key === payload.issue_key && task.status !== 'RESOLVED')) return { ok: false, code: 'DUPLICATE_TASK', error: 'Temuan ini sudah memiliki tugas.' };
    const task = { id: `PHT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, wilayah_id: wilayahId, issue_key: String(payload.issue_key || ''), issue_type: String(payload.issue_type || ''), target_ref: String(payload.target_ref || '').slice(0, 1000), title: String(payload.title || '').slice(0, 200), status: 'OPEN', owner, checked_at: new Date().toISOString(), resolution_note: '' };
    db.publicHealthTasks.push(task); saveDb(); return { ok: true, data: { task, message: 'Tugas ditetapkan kepada pengurus aktif wilayah.' } };
  });

  register('updatePublicHealthTask', (payload = {}, session) => {
    const user = session && session.user, db = getDb() || {};
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const isHumas = user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
    if (user.role !== 'superadmin' && !isHumas) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Akses tugas kesehatan publik ditolak.' };
    const tenantId = String(user.tenantId || 'DPP_PUSAT');
    const task = (db.publicHealthTasks || []).find(row => row.id === payload.task_id && (user.role === 'superadmin' || String(row.wilayah_id || '') === tenantId));
    if (!task) return { ok: false, code: 'NOT_FOUND', error: 'Tugas tidak ditemukan.' };
    const status = String(payload.status || '').toUpperCase();
    if (status !== 'OPEN' && status !== 'IN_PROGRESS') return { ok: false, code: 'VALIDATION', error: 'Status tugas hanya dapat diubah menjadi OPEN atau IN_PROGRESS.' };
    const owner = String(payload.owner || task.owner).trim();
    const ownerRow = (db.users || []).find(row => String(row.username || row.userName || '') === owner && String(row.tenantId || row.wilayah_id || 'DPP_PUSAT') === String(task.wilayah_id || '') && String(row.isActive === undefined ? row.is_active : row.isActive).toUpperCase() !== 'FALSE');
    if (!ownerRow) return { ok: false, code: 'VALIDATION', error: 'Penanggung jawab harus pengurus aktif pada wilayah yang sama.' };
    task.status = status; task.owner = owner; saveDb();
    return { ok: true, data: { task_id: task.id, status: task.status, owner: task.owner, message: 'Tugas diperbarui. Audit ulang setelah perbaikan.' } };
  });

  register('replaceCmsMediaReferences', (payload = {}, session) => {
    const user = session && session.user;
    const isHumas = user && user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
    if (!user || (user.role !== 'superadmin' && !isHumas)) return { ok: false, code: user ? 'FORBIDDEN_ROLE' : 'AUTH_EXPIRED', error: 'Penggantian media hanya tersedia bagi Superadmin dan Ketua Divisi Humas.' };
    const wilayahId = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT');
    if (user.role !== 'superadmin' && wilayahId !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses tenant ditolak.' };
    const sourceId = String(payload.source_file_id || ''), targetId = String(payload.target_file_id || '');
    if (!/^[A-Za-z0-9_-]{8,200}$/.test(sourceId) || !/^[A-Za-z0-9_-]{8,200}$/.test(targetId) || sourceId === targetId) return { ok: false, code: 'VALIDATION', error: 'Pilih dua aset CMS berbeda yang valid.' };
    const db = getDb() || {};
    const assets = (db.drive || []).filter(file => String(file.tenantId || file.wilayah_id || 'DPP_PUSAT') === wilayahId && String(file.folder || file.category || '') === '06_ASSET_CMS' && String(file.access || '').toUpperCase() === 'ANYONE_WITH_LINK');
    if (!assets.some(file => String(file.fileId || file.file_id || file.id) === sourceId) || !assets.some(file => String(file.fileId || file.file_id || file.id) === targetId)) return { ok: false, code: 'MEDIA_NOT_AVAILABLE', error: 'Aset sumber dan pengganti harus aset CMS publik dari wilayah yang sama.' };
    const targetUrl = `https://drive.google.com/uc?export=view&id=${targetId}`;
    const sourcePattern = new RegExp(`https://drive\\.google\\.com/(?:uc\\?export=view&id=|file/d/|open\\?id=)${sourceId}(?:/view)?`, 'g');
    const settings = db.settings || (db.settings = {});
    const tenant = settings.tenants && settings.tenants[wilayahId] ? settings.tenants[wilayahId] : (settings.tenants = Object.assign({}, settings.tenants || {}, { [wilayahId]: {} }))[wilayahId];
    let changedSettings = 0, changedEditorial = 0;
    ['module_layout', 'module_layout_draft', 'public_branding', 'public_branding_draft'].forEach(key => {
      let modules = tenant[key];
      if (typeof modules === 'string') { try { modules = JSON.parse(modules); } catch (_e) { modules = null; } }
      if (!modules) return;
      let changed = false;
      const replaceDeep = value => {
        if (typeof value === 'string') { const next = value.replace(sourcePattern, targetUrl); if (next !== value) changed = true; return next; }
        if (Array.isArray(value)) return value.map(replaceDeep);
        if (value && typeof value === 'object') { Object.keys(value).forEach(childKey => { value[childKey] = replaceDeep(value[childKey]); }); }
        return value;
      };
      modules = replaceDeep(modules);
      if (changed) { tenant[key] = modules; changedSettings++; }
    });
    (db.cms || []).filter(item => String(item.tenantId || 'DPP_PUSAT') === wilayahId).forEach(item => {
      if (String(item.konten || '').includes(sourceId)) { item.konten = String(item.konten).replace(sourcePattern, targetUrl); changedEditorial++; }
    });
    saveDb();
    if (typeof State.logAudit === 'function') State.logAudit('REPLACE_CMS_MEDIA_REFERENCES', 'CmsMedia', sourceId, { target_file_id: targetId, wilayah_id: wilayahId, changed_settings: changedSettings, changed_editorial: changedEditorial });
    return { ok: true, data: { wilayah_id: wilayahId, source_file_id: sourceId, target_file_id: targetId, changed_settings: changedSettings, changed_editorial: changedEditorial, message: 'Pemakaian aset wilayah diganti.' } };
  });

  register('revokeCmsMediaPublicAccess', (payload = {}, session) => {
    const user = session && session.user;
    if (!user || user.role !== 'superadmin') return { ok: false, code: user ? 'FORBIDDEN_ROLE' : 'AUTH_EXPIRED', error: 'Pencabutan akses publik hanya tersedia bagi Superadmin.' };
    const wilayahId = String(payload.wilayah_id || ''), fileId = String(payload.file_id || '');
    if (!wilayahId || wilayahId.toUpperCase() === 'ALL' || !/^[A-Za-z0-9_-]{8,200}$/.test(fileId)) return { ok: false, code: 'VALIDATION', error: 'Pilih satu wilayah dan aset yang valid.' };
    const db = getDb() || {};
    const referenced = [];
    Object.entries(db.settings?.tenants || {}).forEach(([tenantId, tenant]) => {
      ['module_layout', 'module_layout_draft', 'public_branding', 'public_branding_draft'].forEach(key => {
        let value = tenant && tenant[key];
        if (typeof value !== 'string') { try { value = JSON.stringify(value || ''); } catch (_e) { value = ''; } }
        if (String(value || '').includes(fileId)) referenced.push({ type: key, wilayah_id: tenantId });
      });
    });
    (db.cms || []).forEach(item => { if (String(item.konten || '').includes(fileId)) referenced.push({ type: 'EDITORIAL', wilayah_id: item.tenantId || 'DPP_PUSAT', content_id: item.id }); });
    if (referenced.length) return { ok: false, code: 'MEDIA_IN_USE', error: 'Aset masih dipakai pada modul atau konten terkendali.', data: { usage_count: referenced.length, usages: referenced.slice(0, 40) } };
    const asset = (db.drive || []).find(file => String(file.tenantId || file.wilayah_id || 'DPP_PUSAT') === wilayahId && String(file.fileId || file.file_id || file.id) === fileId && String(file.folder || file.category || '') === '06_ASSET_CMS');
    if (!asset || String(asset.access || '').toUpperCase() !== 'ANYONE_WITH_LINK') return { ok: false, code: 'MEDIA_NOT_AVAILABLE', error: 'Aset publik CMS tidak ditemukan di wilayah ini.' };
    asset.access = 'PRIVATE';
    saveDb();
    if (typeof State.logAudit === 'function') State.logAudit('REVOKE_CMS_MEDIA_PUBLIC_ACCESS', 'CmsMedia', fileId, { wilayah_id: wilayahId });
    return { ok: true, data: { file_id: fileId, wilayah_id: wilayahId, access: 'PRIVATE', message: 'Akses publik aset dicabut.' } };
  });

  register('getDriveFile', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const ref = payload.file_id || payload.id || payload.url || '';
    const fileId = extractDriveFileId(ref);
    if (!fileId) return { ok: false, code: 'VALIDATION', error: 'ID berkas Drive wajib disertakan.' };

    const db = getDb() || {};
    const store = db.driveVaultFiles || {};
    const uploadedRec = store[fileId] || null;
    const driveEntry = (db.drive || []).find(f => f.id === fileId || f.fileId === fileId || f.url === ref) || null;
    const memberMatch = (db.anggota || []).find(a =>
      a.ktpFileId === fileId ||
      a.ktpWatermarkUrl === ref ||
      extractDriveFileId(a.ktpWatermarkUrl) === fileId ||
      a.pasfotoFileId === fileId ||
      a.pasfotoUrl === ref
    ) || null;

    const fileWilayah = (uploadedRec && uploadedRec.wilayah_id) ||
      (driveEntry && (driveEntry.wilayah_id || driveEntry.tenantId)) ||
      (memberMatch && memberMatch.tenantId) ||
      payload.wilayah_id || '';

    if (fileWilayah && !isNationalExec(user) && fileWilayah !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Anda tidak memiliki izin melihat berkas wilayah lain.' };
    }

    const category = (uploadedRec && uploadedRec.category) || (driveEntry && driveEntry.folder) || (memberMatch ? '05_BERKAS_KTA' : '');
    const fileName = (uploadedRec && uploadedRec.name) || (driveEntry && driveEntry.nama) || 'berkas-vault';
    const isKtpOrKta = category === '05_BERKAS_KTA' || String(fileName).toLowerCase().includes('ktp');
    if (isKtpOrKta) {
      const isBphSameTenant = ['ketua', 'sekretaris', 'bendahara'].includes(user.role) && (!fileWilayah || fileWilayah === user.tenantId);
      const isApplicantOwner = Boolean(memberMatch && (
        (user.email && memberMatch.email && user.email.toLowerCase() === memberMatch.email.toLowerCase()) ||
        (user.phone && memberMatch.telepon && user.phone.replace(/\D/g, '') === memberMatch.telepon.replace(/\D/g, '')) ||
        (user.fullName && memberMatch.namaLengkap && user.fullName.toLowerCase() === memberMatch.namaLengkap.toLowerCase())
      ));
      if (user.role !== 'superadmin' && !isBphSameTenant && !isApplicantOwner) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          error: 'Akses Ditolak (UU PDP): Berkas KTP pada 05_BERKAS_KTA hanya dapat diakses oleh Superadmin, BPH wilayah terkait, atau pemilik berkas.'
        };
      }
    }

    if (!isVaultFileMetadataAccessible({ file_id: fileId, wilayah_id: fileWilayah || user.tenantId || 'DPP_PUSAT', category, name: fileName }, user, db)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Akses berkas ditolak oleh aturan kategori Arsip Berkas.' };
    }

    if (uploadedRec) {
      return { ok: true, data: Object.assign({}, uploadedRec) };
    }

    const dataUrl = (driveEntry && (driveEntry.dataUrl || driveEntry.data_url)) ||
      (memberMatch && memberMatch.ktpWatermarkUrl && String(memberMatch.ktpWatermarkUrl).startsWith('data:') ? memberMatch.ktpWatermarkUrl : '') ||
      (memberMatch && memberMatch.pasfotoUrl && String(memberMatch.pasfotoUrl).startsWith('data:') ? memberMatch.pasfotoUrl : '');

    if (dataUrl) {
      const m = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
      const mime = m ? m[1] : 'image/webp';
      const b64 = m ? m[2] : '';
      return {
        ok: true,
        data: {
          file_id: fileId,
          name: fileName,
          mime_type: mime,
          size: b64.length,
          category: category || '05_BERKAS_KTA',
          wilayah_id: fileWilayah || user.tenantId,
          access: 'PRIVATE',
          base64_data: b64,
          data_url: dataUrl
        }
      };
    }

    if (driveEntry) {
      const sampleText = `%PDF-1.4\n% SIAP APII Vault Preview: ${driveEntry.nama} (${driveEntry.folder})`;
      const b64 = toBase64Text(sampleText);
      return {
        ok: true,
        data: {
          file_id: driveEntry.fileId || driveEntry.id,
          name: driveEntry.nama,
          mime_type: driveEntry.mimeType || 'application/pdf',
          size: Number(driveEntry.sizeBytes) || sampleText.length,
          category: driveEntry.folder,
          wilayah_id: driveEntry.tenantId || 'DPP_PUSAT',
          access: driveEntry.access || 'PRIVATE',
          base64_data: b64,
          data_url: b64 ? `data:${driveEntry.mimeType || 'application/pdf'};base64,${b64}` : ''
        }
      };
    }

    return { ok: false, code: 'NOT_FOUND', error: 'Berkas tidak ditemukan di Google Drive Vault.' };
  });

  function decisionActor(session) {
    const user = session?.user;
    return { id: user?.id || user?.userId, role: user?.role, tenant: user?.homeTenantId || user?.tenantId };
  }

  register('getWilayahRegistry', (_, session) => {
    if (!WilayahPolicy.allowed(decisionActor(session))) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Register hanya untuk petugas DPP.' };
    return { ok: true, data: { list: getDb().wilayah.map(w => ({ ...w, decision: w.decision || WilayahPolicy.initial(w.isActive !== false) })) } };
  });

  register('processWilayahDecision', (payload, session) => {
    const db = getDb();
    const region = db.wilayah.find(w => w.code === payload.id);
    if (!region) return { ok: false, code: 'NOT_FOUND', error: 'Wilayah tidak ditemukan.' };
    const state = region.decision || WilayahPolicy.initial(region.isActive !== false);
    const result = WilayahPolicy.next(region, state, decisionActor(session), payload);
    if (!result.ok) return result;
    const event = result.state;
    region.decision = event;
    region.isActive = ['PORTAL', 'LIVE', 'PAUSED'].includes(event.phase);
    if (['FREEZE', 'PAUSE'].includes(event.action) || (event.action === 'EXECUTE' && event.phase === 'PORTAL')) db.sessions = (db.sessions || []).filter(s => (s.tenantId || s.wilayahId) !== region.code);
    (db.wilayahHistory ||= []).push({ id: region.code, ...event });
    saveDb();
    State.logAudit('WILAYAH_' + event.action, 'Wilayah', region.code, { version: event.version, phase: event.phase });
    return { ok: true, data: { wilayah: region } };
  });

  register('updateWilayah', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only dilarang mengubah wilayah.' };
    if (user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin Nasional yang berwenang memperbarui wilayah.' };
    const code = String(payload.kode || payload.code || '').toUpperCase().trim();
    if (!code) return { ok: false, code: 'VALIDATION', error: 'Kode wilayah wajib diisi.' };
    const db = getDb();
    const target = (db.wilayah || []).find(w => w.code === code);
    if (!target) return { ok: false, code: 'NOT_FOUND', error: 'Wilayah tidak ditemukan.' };
    if (payload.is_active !== undefined || payload.isActive !== undefined) return { ok: false, code: 'DECISION_REQUIRED', error: 'Gunakan alur keputusan wilayah.' };
    if (payload.slug !== undefined) {
      const slug = String(payload.slug).trim().toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 63 || db.wilayah.some(w => w !== target && (w.slug === slug || (w.slugAliases || []).includes(slug)))) return { ok: false, code: 'VALIDATION', error: 'Alamat tidak valid atau sudah digunakan.' };
      if (target.slug && slug !== target.slug) target.slugAliases = [...new Set([...(target.slugAliases || []), target.slug])];
      target.slug = slug;
    }
    if (payload.nama || payload.name) target.name = String(payload.nama || payload.name).trim();
    if (payload.city || payload.kota) target.city = String(payload.city || payload.kota).trim();
    if (payload.phone !== undefined) target.phone = String(payload.phone).trim();
    if (payload.alamat !== undefined || payload.address !== undefined) target.address = String(payload.alamat !== undefined ? payload.alamat : payload.address).trim();
    if (target.code !== 'DPP_PUSAT') {
      target.decision = WilayahPolicy.revised(target.decision || WilayahPolicy.initial(target.isActive !== false));
      target.decision.actor = decisionActor(session).id;
      (db.wilayahHistory ||= []).push({ id: code, ...target.decision });
    }
    if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) {
      const tCfg = CONFIG.TENANTS.find(t => t.code === code);
      if (tCfg) Object.assign(tCfg, { name: target.name, slug: target.slug, city: target.city, phone: target.phone, address: target.address });
    }
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('UPDATE_WILAYAH', 'Wilayah', code, { name: target.name, city: target.city });
    }
    return { ok: true, data: { wilayah: target, message: 'Data wilayah berhasil diperbarui.' } };
  });

  register('deleteWilayah', () => ({ ok: false, code: 'DECISION_REQUIRED', error: 'Gunakan pembekuan untuk mempertahankan riwayat wilayah.' }));

  register('updatePublicContent', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only dilarang mengubah konten CMS.' };
    if (!(user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas'))) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Publikasi hanya tersedia bagi Superadmin, Sekretaris, atau Ketua Divisi Humas.' };
    }
    const id = String(payload.id || '').trim();
    if (!id) return { ok: false, code: 'VALIDATION', error: 'ID konten wajib disertakan.' };
    const db = getDb();
    const item = (db.cms || []).find(c => c.id === id);
    if (!item) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
    if (user.role !== 'superadmin' && String(item.tenantId || 'DPP_PUSAT') !== String(user.tenantId || 'DPP_PUSAT')) {
      return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
    }
    if (payload.wilayah_id !== undefined && String(payload.wilayah_id) !== String(item.tenantId || 'DPP_PUSAT')) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Pemindahan konten lintas wilayah memerlukan alur khusus.' };
    }
    const nextCategory = String(payload.kategori || item.kategori || 'WARTA').trim().toUpperCase();
    if (user.role !== 'superadmin' && !['WARTA', 'AGENDA'].includes(nextCategory)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Editor wilayah hanya dapat mengelola berita dan agenda rutin.' };
    }
    if (payload.judul !== undefined && (!String(payload.judul).trim() || String(payload.judul).trim().length > 180)) {
      return { ok: false, code: 'VALIDATION', error: 'Judul wajib diisi dan maksimal 180 karakter.' };
    }
    if (payload.konten !== undefined && String(payload.konten).length > 20000) {
      return { ok: false, code: 'VALIDATION', error: 'Isi konten maksimal 20.000 karakter.' };
    }
    if (payload.status !== undefined && !['DRAFT', 'PUBLISHED', 'UNPUBLISHED'].includes(String(payload.status).trim().toUpperCase())) {
      return { ok: false, code: 'VALIDATION', error: 'Status publikasi tidak dikenal.' };
    }
    const schedule = validateEditorialSchedule(payload);
    if (!schedule.ok) return schedule;
    if (!Array.isArray(db.cmsRevisions)) db.cmsRevisions = [];
    const priorRevisions = db.cmsRevisions.filter(row => row.contentId === item.id);
    db.cmsRevisions.push({
      revisionId: 'EDR-' + Math.random().toString(36).slice(2, 12).toUpperCase(),
      contentId: item.id,
      tenantId: item.tenantId || 'DPP_PUSAT',
      revisionNo: priorRevisions.reduce((max, row) => Math.max(max, Number(row.revisionNo) || 0), 0) + 1,
      snapshot: { kategori: item.kategori, judul: item.judul, konten: item.konten, penulis: item.penulis, tanggal: item.tanggal, status: item.status, slug: item.slug || '', publish_at: item.publish_at || '', expire_at: item.expire_at || '', timezone: item.timezone || 'Asia/Jakarta' },
      changedBy: user.username || user.fullName || 'pengurus',
      reason: String(payload.change_reason || 'Pembaruan konten').slice(0, 240)
    });
    if (payload.judul !== undefined) item.judul = String(payload.judul).trim();
    if (payload.kategori !== undefined) item.kategori = String(payload.kategori).trim();
    if (payload.ringkasan !== undefined) item.ringkasan = String(payload.ringkasan).trim();
    if (payload.konten !== undefined) item.konten = String(payload.konten).trim();
    if (payload.slug !== undefined) item.slug = String(payload.slug).trim().toLowerCase();
    if (payload.publish_at !== undefined) item.publish_at = schedule.publish_at;
    if (payload.expire_at !== undefined) item.expire_at = schedule.expire_at;
    if (payload.timezone !== undefined) item.timezone = schedule.timezone;
    if (payload.review_at !== undefined) {
      const reviewChanged = schedule.review_at !== String(item.review_at || '');
      item.review_at = schedule.review_at;
      item.review_owner = schedule.review_at ? (reviewChanged ? String(user.username || user.fullName || 'pengurus') : (item.review_owner || String(user.username || user.fullName || 'pengurus'))) : '';
      item.review_cycle = schedule.review_at ? ((Number(item.review_cycle) || 0) + (reviewChanged ? 1 : 0)) : 0;
    }
    if (payload.status !== undefined) {
      const st = String(payload.status).toUpperCase();
      if (st === 'PUBLISHED' || st === 'UNPUBLISHED' || st === 'DRAFT') item.status = st;
    }
    if (payload.visibility !== undefined) item.visibility = String(payload.visibility).toUpperCase();
    if (String(item.status || '').toUpperCase() !== 'PUBLISHED' && Array.isArray(db.cmsDistributions)) {
      const actor = String(user.username || user.fullName || 'pengurus');
      const now = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu(new Date()) : new Date().toISOString();
      db.cmsDistributions.filter(row => row.contentId === item.id && row.status === 'ACTIVE').forEach(row => {
        row.status = 'WITHDRAWN'; row.withdrawnBy = actor; row.withdrawnAt = now; row.reason = 'Sumber konten tidak berstatus terbit'; row.updatedAt = now;
      });
    }
    item.tanggal = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal() : item.tanggal;
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('UPDATE_CMS', 'CMS', item.id, { judul: item.judul, status: item.status });
    }
    return { ok: true, data: { content: item, message: 'Konten publik berhasil diperbarui.' } };
  });

  register('getPublicContentRevisions', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (!(user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas'))) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Publikasi hanya tersedia bagi Superadmin, Sekretaris, atau Ketua Divisi Humas.' };
    }
    const db = getDb();
    const item = (db.cms || []).find(row => String(row.id) === String(payload.id || ''));
    if (!item) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
    if (user.role !== 'superadmin' && String(item.tenantId || 'DPP_PUSAT') !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
    if (user.role !== 'superadmin' && !['WARTA', 'AGENDA'].includes(String(item.kategori || '').toUpperCase())) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Riwayat kategori konten ini hanya dapat dibuka Superadmin.' };
    const revisions = (db.cmsRevisions || []).filter(row => row.contentId === item.id && String(row.tenantId) === String(item.tenantId || 'DPP_PUSAT')).sort((a, b) => Number(b.revisionNo) - Number(a.revisionNo));
    return { ok: true, data: { content_id: item.id, revisions: revisions.map(row => ({ revision_id: row.revisionId, content_id: row.contentId, wilayah_id: row.tenantId, revision_no: row.revisionNo, ...row.snapshot, changed_by: row.changedBy, change_reason: row.reason })) } };
  });

  register('restorePublicContentRevision', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (!(user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas'))) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Publikasi hanya tersedia bagi Superadmin, Sekretaris, atau Ketua Divisi Humas.' };
    const reason = String(payload.reason || '').trim();
    if (reason.length < 8 || reason.length > 240) return { ok: false, code: 'VALIDATION', error: 'Alasan pemulihan wajib 8–240 karakter.' };
    const db = getDb();
    const revision = (db.cmsRevisions || []).find(row => row.revisionId === payload.revision_id);
    if (!revision) return { ok: false, code: 'NOT_FOUND', error: 'Revisi konten tidak ditemukan.' };
    const item = (db.cms || []).find(row => row.id === revision.contentId);
    if (!item) return { ok: false, code: 'NOT_FOUND', error: 'Konten asal revisi tidak ditemukan.' };
    if (user.role !== 'superadmin' && String(item.tenantId || 'DPP_PUSAT') !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'NOT_FOUND', error: 'Revisi konten tidak ditemukan.' };
    if (String(revision.tenantId) !== String(item.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'NOT_FOUND', error: 'Revisi konten tidak ditemukan.' };
    if (user.role !== 'superadmin' && !['WARTA', 'AGENDA'].includes(String(revision.snapshot && revision.snapshot.kategori || '').toUpperCase())) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Revisi kategori konten ini hanya dapat dipulihkan Superadmin.' };
    if (!Array.isArray(db.cmsRevisions)) db.cmsRevisions = [];
    db.cmsRevisions.push({ revisionId: 'EDR-' + Math.random().toString(36).slice(2, 12).toUpperCase(), contentId: item.id, tenantId: item.tenantId || 'DPP_PUSAT', revisionNo: db.cmsRevisions.filter(row => row.contentId === item.id).length + 1, snapshot: { kategori: item.kategori, judul: item.judul, konten: item.konten, penulis: item.penulis, tanggal: item.tanggal, status: item.status, slug: item.slug || '', publish_at: item.publish_at || '', expire_at: item.expire_at || '', timezone: item.timezone || 'Asia/Jakarta' }, changedBy: user.username || user.fullName || 'pengurus', reason: 'Sebelum pemulihan: ' + reason });
    Object.assign(item, revision.snapshot, { status: 'DRAFT', tanggal: (typeof State !== 'undefined' && State.formatTanggal) ? State.formatTanggal() : item.tanggal });
    saveDb();
    return { ok: true, data: { content: item, revision_id: revision.revisionId, message: 'Revisi dipulihkan sebagai draf untuk ditinjau sebelum terbit.' } };
  });

  register('deletePublicContent', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only dilarang menghapus konten CMS.' };
    if (user.role !== 'superadmin') {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Penghapusan permanen konten hanya tersedia bagi Superadmin.' };
    }
    const id = String(payload.id || '').trim();
    if (!id) return { ok: false, code: 'VALIDATION', error: 'ID konten wajib disertakan.' };
    const db = getDb();
    const idx = (db.cms || []).findIndex(c => c.id === id);
    if (idx === -1) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
    const item = db.cms[idx];
    if (user.role !== 'superadmin' && String(item.tenantId || 'DPP_PUSAT') !== String(user.tenantId || 'DPP_PUSAT')) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Konten milik wilayah lain.' };
    }
    db.cms.splice(idx, 1);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('DELETE_CMS', 'CMS', id, { judul: item.judul });
    }
    return { ok: true, data: { deleted: true, id, message: 'Konten publik berhasil dihapus.' } };
  });

  register('recordPublicAgendaRsvp', (payload = {}) => {
    const nama = String(payload.nama || payload.name || '').trim();
    const whatsapp = String(payload.whatsapp || payload.no_wa || payload.phone || '').replace(/\D/g, '');
    const agendaId = String(payload.agenda_id || payload.id || '').trim();
    if (!nama || !whatsapp) {
      return { ok: false, code: 'VALIDATION', error: 'Nama peserta dan nomor WhatsApp wajib diisi untuk konfirmasi kehadiran.' };
    }
    const db = getDb() || {};
    const agendaPool = [...(Array.isArray(db.cms) ? db.cms : []), ...(Array.isArray(db.agenda) ? db.agenda : [])];
    const agenda = agendaId ? agendaPool.find(a => a.id === agendaId) : null;
    if (agenda && (agenda.eventDate || agenda.tanggalAcara || agenda.tanggal)) {
      const dateStr = agenda.eventDate || agenda.tanggalAcara || agenda.tanggal;
      const parsed = (typeof State !== 'undefined' && typeof State.parseDate === 'function') ? State.parseDate(dateStr) : new Date(dateStr);
      const todayMidnight = new Date();
      todayMidnight.setHours(0, 0, 0, 0);
      if (!isNaN(parsed.getTime()) && parsed.getTime() < todayMidnight.getTime()) {
        return { ok: false, code: 'VALIDATION', error: 'Agenda dakwah ini sudah berlalu dan pendaftaran RSVP telah ditutup.' };
      }
    }
    if (!Array.isArray(db.agendaRsvps)) db.agendaRsvps = [];
    const waDigits = whatsapp;
    const duplicate = db.agendaRsvps.find(row => String(row.agendaId || row.agenda_id) === agendaId && String(row.whatsapp || '').replace(/\D/g, '') === waDigits && String(row.status || 'CONFIRMED').toUpperCase() !== 'CANCELLED');
    if (duplicate) return { ok: true, data: { rsvp: duplicate, confirmation_code: duplicate.confirmationCode || duplicate.confirmation_code, registration_status: duplicate.status || 'CONFIRMED', duplicate: true, message: 'Pendaftaran dengan nomor WhatsApp ini sudah tercatat.' } };
    if (!Array.isArray(db.agendaRegistration)) db.agendaRegistration = [];
    const configRows = db.agendaRegistration.filter(row => row.agendaId === agendaId);
    if (configRows.length > 1) return { ok: false, code: 'DATA_INTEGRITY', error: 'Konfigurasi pendaftaran agenda ganda ditemukan.' };
    const config = configRows[0] || { capacity: 0, waitlistCapacity: 0, closesAt: '', promotionWindowHours: 24, eventState: 'SCHEDULED' };
    if (String(config.eventState || 'SCHEDULED').toUpperCase() !== 'SCHEDULED') return { ok: false, code: 'AGENDA_NOT_OPEN', error: String(config.eventState).toUpperCase() === 'CANCELLED' ? 'Agenda dibatalkan dan pendaftaran RSVP ditutup.' : 'Agenda ditunda. Pendaftaran RSVP akan dibuka kembali setelah jadwal ditetapkan.' };
    const confirmedSeats = db.agendaRsvps.filter(row => String(row.agendaId || row.agenda_id) === agendaId && ['CONFIRMED', 'PROMOTED_PENDING'].includes(String(row.status || 'CONFIRMED').toUpperCase())).reduce((sum, row) => sum + Math.max(1, Number(row.jumlahPeserta || row.jumlah_peserta) || 1), 0);
    const waitlistedSeats = db.agendaRsvps.filter(row => String(row.agendaId || row.agenda_id) === agendaId && String(row.status || '').toUpperCase() === 'WAITLISTED').reduce((sum, row) => sum + Math.max(1, Number(row.jumlahPeserta || row.jumlah_peserta) || 1), 0);
    const partySize = Math.min(20, Math.max(1, Math.floor(Number(payload.jumlah_peserta) || 1)));
    if (config.closesAt && Date.now() >= new Date(config.closesAt).getTime()) return { ok: false, code: 'REGISTRATION_CLOSED', error: 'Pendaftaran agenda ini sudah ditutup.' };
    let status = 'CONFIRMED';
    if (Number(config.capacity) > 0 && confirmedSeats + partySize > Number(config.capacity)) {
      if (Number(config.waitlistCapacity) <= 0 || waitlistedSeats + partySize > Number(config.waitlistCapacity)) return { ok: false, code: 'REGISTRATION_FULL', error: 'Kuota agenda dan daftar tunggu sudah penuh.' };
      status = 'WAITLISTED';
    }
    const confirmationCode = 'RSVP-' + new Date().getFullYear() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    const rsvp = {
      id: 'RSV-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      agendaId: agendaId || 'AGENDA-UMUM',
      agendaJudul: (agenda && (agenda.judul || agenda.title)) || 'Agenda Dakwah APII',
      wilayahId: String((agenda && agenda.tenantId) || payload.wilayah_id || 'DPP_PUSAT').trim(),
      nama,
      whatsapp,
      confirmationCode,
      jumlahPeserta: partySize,
      status,
      statusKehadiran: 'TERDAFTAR',
      createdAt: (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu(new Date()) : new Date().toISOString(),
      statusUpdatedAt: new Date().toISOString(),
      confirmationDeadline: ''
    };
    db.agendaRsvps.unshift(rsvp);
    saveDb();
    return { ok: true, data: { rsvp, confirmation_code: confirmationCode, registration_status: status, message: status === 'WAITLISTED' ? 'Anda masuk daftar tunggu.' : 'Konfirmasi kehadiran agenda berhasil tercatat.' } };
  });

  register('confirmAgendaRsvpPromotion', (payload = {}) => {
    const agendaId = String(payload.agenda_id || '').trim();
    const code = String(payload.confirmation_code || '').trim();
    const phone = String(payload.whatsapp || payload.no_wa || '').replace(/\D/g, '');
    if (!agendaId || !code || phone.length < 8) return { ok: false, code: 'VALIDATION', error: 'ID agenda, kode konfirmasi, dan nomor WhatsApp valid wajib diisi.' };
    const db = getDb() || {};
    const row = (db.agendaRsvps || []).find(item => String(item.agendaId || item.agenda_id) === agendaId && String(item.confirmationCode || item.confirmation_code) === code && String(item.whatsapp || item.noWa || '').replace(/\D/g, '') === phone);
    if (!row) return { ok: false, code: 'NOT_FOUND', error: 'Kode konfirmasi dan nomor WhatsApp tidak cocok.' };
    const agendaConfig = (db.agendaRegistration || []).find(item => item.agendaId === agendaId) || {};
    if (String(agendaConfig.eventState || 'SCHEDULED').toUpperCase() !== 'SCHEDULED') return { ok: false, code: 'AGENDA_NOT_OPEN', error: String(agendaConfig.eventState).toUpperCase() === 'CANCELLED' ? 'Agenda dibatalkan; tawaran kursi tidak dapat dikonfirmasi.' : 'Agenda ditunda; tawaran kursi belum dapat dikonfirmasi.' };
    const status = String(row.status || 'CONFIRMED').toUpperCase();
    if (status === 'CONFIRMED') return { ok: true, data: { agenda_id: agendaId, status, message: 'Kursi sudah dikonfirmasi.' } };
    if (status !== 'PROMOTED_PENDING') return { ok: false, code: 'PROMOTION_NOT_AVAILABLE', error: 'Tawaran konfirmasi kursi tidak tersedia.' };
    const deadline = new Date(row.confirmationDeadline || row.confirmation_deadline || '').getTime();
    if (!deadline || deadline <= Date.now()) return { ok: false, code: 'PROMOTION_EXPIRED', error: 'Batas konfirmasi kursi telah berakhir.' };
    row.status = 'CONFIRMED'; row.statusUpdatedAt = new Date().toISOString(); row.confirmationDeadline = '';
    saveDb();
    return { ok: true, data: { agenda_id: agendaId, status: 'CONFIRMED', message: 'Kursi berhasil dikonfirmasi.' } };
  });

  register('updatePublicAgendaRegistrationSettings', (payload = {}, session) => {
    const user = session && session.user;
    if (!user || isReadOnlyUser(user)) return { ok: false, code: user ? 'READ_ONLY_ROLE' : 'AUTH_EXPIRED', error: 'Sesi tidak memiliki hak untuk mengatur pendaftaran agenda.' };
    if (!(user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && ['dakwah', 'umum'].includes(String(user.divisi || '').toLowerCase())))) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Pengaturan RSVP hanya tersedia bagi pengurus Dakwah atau Umum.' };
    const db = getDb() || {};
    const agendaId = String(payload.agenda_id || '').trim();
    const agenda = (db.cms || []).find(row => row.id === agendaId && String(row.kategori || '').toUpperCase() === 'AGENDA');
    if (!agenda) return { ok: false, code: 'NOT_FOUND', error: 'Agenda tidak ditemukan.' };
    if (user.role !== 'superadmin' && String(agenda.tenantId || 'DPP_PUSAT') !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Agenda berada di luar wilayah mandat.' };
    const capacity = Number(payload.capacity), waitlistCapacity = Number(payload.waitlist_capacity);
    if (!Number.isInteger(capacity) || capacity < 0 || capacity > 10000 || !Number.isInteger(waitlistCapacity) || waitlistCapacity < 0 || waitlistCapacity > 5000) return { ok: false, code: 'VALIDATION', error: 'Kapasitas atau daftar tunggu di luar batas.' };
    const rawClose = String(payload.registration_closes_at || '').trim();
    const closeAt = rawClose ? (typeof State.parsePublicationInstant === 'function' ? State.parsePublicationInstant(rawClose) : new Date(rawClose).getTime()) : NaN;
    if (rawClose && !Number.isFinite(closeAt)) return { ok: false, code: 'VALIDATION', error: 'Waktu penutupan pendaftaran tidak valid.' };
    if (!Array.isArray(db.agendaRegistration)) db.agendaRegistration = [];
    const old = db.agendaRegistration.find(row => row.agendaId === agendaId);
    const related = (db.agendaRsvps || []).filter(row => String(row.agendaId || row.agenda_id) === agendaId);
    const confirmed = related.filter(row => ['CONFIRMED', 'PROMOTED_PENDING'].includes(String(row.status || 'CONFIRMED').toUpperCase())).reduce((sum, row) => sum + Math.max(1, Number(row.jumlahPeserta || row.jumlah_peserta) || 1), 0);
    const waitlisted = related.filter(row => String(row.status || '').toUpperCase() === 'WAITLISTED').reduce((sum, row) => sum + Math.max(1, Number(row.jumlahPeserta || row.jumlah_peserta) || 1), 0);
    if ((capacity > 0 && confirmed > capacity) || waitlisted > waitlistCapacity) return { ok: false, code: 'VALIDATION', error: 'Kapasitas baru lebih kecil daripada jumlah pendaftar saat ini.' };
    const promotionWindowHours = payload.promotion_window_hours === undefined ? Number((old && old.promotionWindowHours) || 24) : Number(payload.promotion_window_hours);
    if (!Number.isInteger(promotionWindowHours) || promotionWindowHours < 1 || promotionWindowHours > 168) return { ok: false, code: 'VALIDATION', error: 'Batas konfirmasi daftar tunggu harus 1–168 jam.' };
    const eventStartRaw = String(payload.event_start_at === undefined ? ((old && old.eventStartAt) || agenda.event_start_at || agenda.eventDate || '') : payload.event_start_at || '').trim();
    const eventStartMs = eventStartRaw ? (typeof State.parsePublicationInstant === 'function' ? State.parsePublicationInstant(eventStartRaw) : new Date(eventStartRaw).getTime()) : NaN;
    if (eventStartRaw && !Number.isFinite(eventStartMs)) return { ok: false, code: 'VALIDATION', error: 'Waktu acara tidak valid.' };
    const eventStartAt = eventStartRaw ? new Date(eventStartMs).toISOString() : '';
    const eventState = String(payload.event_state === undefined ? ((old && old.eventState) || 'SCHEDULED') : payload.event_state || 'SCHEDULED').toUpperCase();
    if (!['SCHEDULED', 'POSTPONED', 'CANCELLED'].includes(eventState)) return { ok: false, code: 'VALIDATION', error: 'Status agenda harus terjadwal, ditunda, atau dibatalkan.' };
    const eventChangeNote = String(payload.event_change_note === undefined ? ((old && old.eventChangeNote) || '') : payload.event_change_note || '').trim();
    if (eventChangeNote.length > 500) return { ok: false, code: 'VALIDATION', error: 'Catatan perubahan maksimal 500 karakter.' };
    const hasPriorEventCycle = Number((old && old.noticeCycle) || 0) > 0 || Boolean(old && (old.eventStartAt || old.eventChangeNote)) || Boolean(old && String(old.eventState || 'SCHEDULED').toUpperCase() !== 'SCHEDULED');
    const eventChanged = hasPriorEventCycle
      ? (eventStartAt !== String((old && old.eventStartAt) || '') || eventState !== String((old && old.eventState) || 'SCHEDULED') || eventChangeNote !== String((old && old.eventChangeNote) || ''))
      : (eventState !== 'SCHEDULED' || Boolean(eventChangeNote));
    if (eventChanged && !eventChangeNote) return { ok: false, code: 'VALIDATION', error: 'Tambahkan catatan perubahan agar peserta mendapat informasi yang jelas.' };
    const entry = { agendaId, wilayahId: agenda.tenantId || 'DPP_PUSAT', capacity, waitlistCapacity, promotionWindowHours, closesAt: rawClose ? new Date(closeAt).toISOString() : '', eventStartAt, eventState, eventChangeNote, noticeCycle: Number((old && old.noticeCycle) || 0) + (eventChanged ? 1 : 0), noticeCompletedAt: eventChanged ? '' : ((old && old.noticeCompletedAt) || ''), noticeCompletedBy: eventChanged ? '' : ((old && old.noticeCompletedBy) || ''), updatedBy: user.username || user.fullName || 'pengurus', updatedAt: (typeof State.formatWaktu === 'function' ? State.formatWaktu(new Date()) : new Date().toISOString()) };
    if (old) Object.assign(old, entry); else db.agendaRegistration.push(entry);
    saveDb();
    if (typeof State.logAudit === 'function') State.logAudit('UPDATE_AGENDA_REGISTRATION', 'AgendaRegistration', agendaId, entry);
    return { ok: true, data: { agenda_id: agendaId, settings: { capacity, waitlist_capacity: waitlistCapacity, registration_closes_at: entry.closesAt, promotion_window_hours: promotionWindowHours, event_start_at: entry.eventStartAt, event_state: entry.eventState, event_change_note: entry.eventChangeNote, notice_cycle: entry.noticeCycle, notice_completed_at: entry.noticeCompletedAt }, participant_notice_pending: entry.noticeCycle > 0 && !entry.noticeCompletedAt, message: eventChanged ? 'Perubahan agenda dicatat. Siapkan dan serahkan pemberitahuan peserta di panel RSVP.' : 'Pengaturan agenda diperbarui.' } };
  });

  register('completeAgendaChangeNotice', (payload = {}, session) => {
    const user = session && session.user;
    if (!user || isReadOnlyUser(user)) return { ok: false, code: user ? 'READ_ONLY_ROLE' : 'AUTH_EXPIRED', error: 'Sesi tidak berwenang mencatat pemberitahuan.' };
    if (!(user.role === 'superadmin' || user.role === 'ketua' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && ['dakwah', 'umum'].includes(String(user.divisi || '').toLowerCase())))) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Pemberitahuan agenda hanya dapat ditangani pengurus terkait.' };
    const db = getDb() || {};
    const agendaId = String(payload.agenda_id || '').trim(), cycle = Number(payload.notice_cycle);
    const agenda = (db.cms || []).find(row => row.id === agendaId && String(row.kategori || '').toUpperCase() === 'AGENDA');
    if (!agenda) return { ok: false, code: 'NOT_FOUND', error: 'Agenda tidak ditemukan.' };
    if (user.role !== 'superadmin' && String(agenda.tenantId || 'DPP_PUSAT') !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Agenda berada di luar wilayah mandat.' };
    const config = (db.agendaRegistration || []).find(row => row.agendaId === agendaId);
    if (!config || !Number.isInteger(cycle) || cycle < 1) return { ok: false, code: 'VALIDATION', error: 'Siklus pemberitahuan tidak valid.' };
    if (cycle !== Number(config.noticeCycle || 0)) return { ok: false, code: 'STALE_NOTICE_CYCLE', error: 'Agenda berubah lagi. Muat ulang dan siapkan pemberitahuan terbaru.' };
    if (config.noticeCompletedAt) return { ok: true, data: { agenda_id: agendaId, notice_cycle: cycle, already_completed: true, message: 'Pemberitahuan untuk siklus ini sudah dicatat.' } };
    if (!config.eventChangeNote) return { ok: false, code: 'VALIDATION', error: 'Catatan perubahan agenda belum tersedia.' };
    config.noticeCompletedAt = new Date().toISOString(); config.noticeCompletedBy = user.username || user.fullName || 'pengurus';
    saveDb();
    if (typeof State.logAudit === 'function') State.logAudit('COMPLETE_AGENDA_CHANGE_NOTICE', 'AgendaRegistration', agendaId, { notice_cycle: cycle });
    return { ok: true, data: { agenda_id: agendaId, notice_cycle: cycle, completed_at: config.noticeCompletedAt, message: 'Pemberitahuan peserta dicatat untuk siklus perubahan ini.' } };
  });

  register('cancelPublicAgendaRsvp', (payload = {}, session) => {
    const user = session && session.user;
    if (!user || isReadOnlyUser(user)) return { ok: false, code: user ? 'READ_ONLY_ROLE' : 'AUTH_EXPIRED', error: 'Sesi tidak dapat mengelola RSVP.' };
    if (!(user.role === 'superadmin' || user.role === 'ketua' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && ['dakwah', 'umum'].includes(String(user.divisi || '').toLowerCase())))) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Pengelolaan RSVP hanya tersedia bagi pengurus presensi.' };
    const db = getDb() || {};
    const id = String(payload.rsvp_id || payload.id || '').trim();
    const rows = Array.isArray(db.agendaRsvps) ? db.agendaRsvps : [];
    const item = rows.find(row => String(row.id) === id);
    if (!item) return { ok: false, code: 'NOT_FOUND', error: 'Pendaftaran RSVP tidak ditemukan.' };
    const agenda = (db.cms || []).find(row => row.id === String(item.agendaId || item.agenda_id));
    const owner = String((agenda && agenda.tenantId) || item.wilayahId || item.tenantId || 'DPP_PUSAT');
    if (user.role !== 'superadmin' && owner !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Agenda berada di luar wilayah mandat.' };
    const oldStatus = String(item.status || 'CONFIRMED').toUpperCase();
    if (!['CONFIRMED', 'WAITLISTED', 'CANCELLED'].includes(oldStatus)) return { ok: false, code: 'VALIDATION', error: 'Status RSVP tidak dapat dibatalkan.' };
    if (oldStatus !== 'CANCELLED') item.status = 'CANCELLED';
    const config = (db.agendaRegistration || []).find(row => row.agendaId === String(item.agendaId || item.agenda_id)) || { capacity: 0, promotionWindowHours: 24 };
    const sameAgenda = rows.filter(row => String(row.agendaId || row.agenda_id) === String(item.agendaId || item.agenda_id));
    const eventIsScheduled = String(config.eventState || 'SCHEDULED').toUpperCase() === 'SCHEDULED';
    const confirmed = sameAgenda.filter(row => String(row.status || 'CONFIRMED').toUpperCase() === 'CONFIRMED').reduce((sum, row) => sum + Math.max(1, Number(row.jumlahPeserta || row.jumlah_peserta) || 1), 0);
    let available = Number(config.capacity) > 0 ? Math.max(0, Number(config.capacity) - confirmed) : Number.MAX_SAFE_INTEGER;
    const promoted = [];
    (eventIsScheduled ? sameAgenda.slice().reverse().filter(row => String(row.status || '').toUpperCase() === 'WAITLISTED') : []).some(row => {
      const party = Math.max(1, Number(row.jumlahPeserta || row.jumlah_peserta) || 1);
      if (party > available) return true;
      row.status = 'PROMOTED_PENDING'; row.statusUpdatedAt = new Date().toISOString(); row.confirmationDeadline = new Date(Date.now() + Math.min(168, Math.max(1, Number(config.promotionWindowHours) || 24)) * 3600000).toISOString(); available -= party; promoted.push(row.id); return false;
    });
    saveDb();
    if (typeof State.logAudit === 'function') State.logAudit('CANCEL_PUBLIC_AGENDA_RSVP', 'AgendaRsvp', id, { prior_status: oldStatus, promoted_rsvp_ids: promoted });
    return { ok: true, data: { rsvp_id: id, status: 'CANCELLED', promoted_rsvp_ids: promoted, message: promoted.length ? promoted.length + ' pendaftaran dipromosikan dari daftar tunggu.' : 'Pendaftaran RSVP dibatalkan.' } };
  });

  register('registerMember', (payload = {}) => {
    if (payload.pdp_consent_accepted !== true) {
      return {
        ok: false,
        code: 'VALIDATION',
        error: 'Persetujuan Pelindungan Data Pribadi (UU PDP No. 27/2022) wajib dicentang sebelum mendaftar.'
      };
    }
    const nama = String(payload.nama || payload.namaLengkap || '').trim();
    const nik = String(payload.nik || '').replace(/\s+/g, '').trim();
    const noWa = String(payload.no_wa || payload.telepon || '').replace(/\D/g, '');
    if (!nama || nik.length < 16 || !noWa) {
      return { ok: false, code: 'VALIDATION', error: 'Nama lengkap, NIK 16 digit, dan nomor WhatsApp wajib diisi.' };
    }
    const db = getDb() || {};
    if (!Array.isArray(db.anggota)) db.anggota = [];
    const masked = (typeof State !== 'undefined' && typeof State.maskNik === 'function') ? State.maskNik(nik) : nik;
    const dup = db.anggota.some(a => a.nikRaw === nik || a.nik === masked);
    if (dup) {
      return { ok: false, code: 'VALIDATION', error: 'NIK sudah terdaftar sebelumnya dalam sistem keanggotaan APII.' };
    }
    const wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
    const nowStr = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu(new Date()) : '';
    const newId = 'MBR-' + String(db.anggota.length + 1).padStart(3, '0') + '-' + Math.random().toString(36).substring(2, 5).toUpperCase();
    const rec = {
      id: newId,
      tenantId: wilayahId,
      nia: 'MENUNGGU_PENGESAHAN',
      namaLengkap: nama,
      nik: masked,
      nikRaw: nik,
      kota: payload.alamat || payload.kota || 'Indonesia',
      wilayah: wilayahId,
      divisiMinat: payload.divisi_minat || 'dakwah',
      tingkatLisensi: 1,
      keahlian: payload.keahlian || 'Kader Dakwah APII',
      status: 'MENUNGGU_VERIFIKASI',
      telepon: noWa,
      email: payload.email || '',
      fotoUrl: (typeof State !== 'undefined' && typeof State.createMonogramAvatar === 'function') ? State.createMonogramAvatar(nama, 'anggota_divisi') : '',
      ktpWatermarkUrl: payload.ktp_watermark_url || '#',
      pdpConsentAccepted: true,
      pdpConsentVersion: 'v1.0',
      pdpConsentAt: nowStr,
      kodeEtikVersi: 'APII-ETIK-2026-V1'
    };
    db.anggota.unshift(rec);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('REGISTER_MEMBER_PDP_CONSENT', 'Pendaftar', newId, { wilayah_id: wilayahId, pdp_consent_version: 'v1.0' });
    }
    return {
      ok: true,
      data: {
        pendaftar: {
          id: rec.id,
          wilayah_id: rec.tenantId,
          nik_masked: rec.nik,
          nama: rec.namaLengkap,
          no_wa: rec.telepon,
          email: rec.email,
          divisi_minat: rec.divisiMinat,
          status: rec.status,
          pdp_consent_version: 'v1.0',
          pdp_consent_at: nowStr
        },
        message: 'Pendaftaran kader berhasil dikirim dengan persetujuan UU PDP.'
      }
    };
  });

  register('submitPublicDonationIntent', (payload = {}) => {
    const db = getDb() || {};
    const wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim().toUpperCase();
    const validWilayah = (db.wilayah || []).find(w => (w.code === wilayahId || w.id === wilayahId) && w.isActive !== false);
    if (!validWilayah) {
      return { ok: false, code: 'VALIDATION', error: `Wilayah "${wilayahId}" tidak aktif atau tidak ditemukan.` };
    }
    const nominal = Number(payload.nominal || 0);
    if (!Number.isSafeInteger(nominal) || nominal <= 0) {
      return { ok: false, code: 'VALIDATION', error: 'Nominal donasi harus lebih dari Rp 0.' };
    }
    const kantong = String(payload.kantong_syariah || payload.kategori_kas || 'INFAQ_DAKWAH').trim().toUpperCase();
    const validWallets = ['ZAKAT', 'INFAQ_DAKWAH', 'WAKAF', 'AMIL_OPERASIONAL'];
    if (!validWallets.includes(kantong)) {
      return { ok: false, code: 'VALIDATION', error: 'Kantong syariah tidak valid.' };
    }
    const donorName = String(payload.donor_name || payload.nama || '').trim();
    if (!donorName) {
      return { ok: false, code: 'VALIDATION', error: 'Nama donatur wajib diisi.' };
    }
    if (!db.kas || typeof db.kas !== 'object') db.kas = { balances: {}, transactions: [] };
    if (!Array.isArray(db.kas.transactions)) db.kas.transactions = [];

    const nowDate = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal() : '';
    const newId = 'TRX-PUB-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    const noVoucher = String(payload.inv_id || '').trim() || ('INV-QRIS-' + new Date().getFullYear() + '-' + String(db.kas.transactions.length + 1).padStart(4, '0'));
    const causeId = String(payload.cause_id || '').trim();
    const destinationId = String(payload.destination_id || '').trim();
    if (destinationId && !PaymentDestinations.published((db.paymentDecisions || []).filter(e => e.wilayah_id === wilayahId)).some(a => a.id === destinationId && a.tipe_akun === 'BANK')) {
      return { ok: false, code: 'PAYMENT_DESTINATION_UNAVAILABLE', error: 'Tujuan donasi tidak tersedia.' };
    }
    if (causeId && !(db.causes || []).some(c => c.id === causeId && c.tenantId === wilayahId && ['ACTIVE', 'AKTIF'].includes(String(c.status || 'AKTIF').toUpperCase()))) {
      return { ok: false, code: 'CAUSE_UNAVAILABLE', error: 'Program tidak aktif di wilayah ini.' };
    }
    const prior = db.kas.transactions.find(t => t.tenantId === wilayahId && t.noVoucher === noVoucher);
    if (prior) {
      if (!prior.isPublicDonation || prior.nominal !== nominal || prior.kantongSyariah !== kantong || prior.pihakTerkait !== donorName || prior.causeId !== causeId || prior.destinationId !== destinationId) return { ok: false, code: 'IDEMPOTENCY_CONFLICT', error: 'Referensi sudah dipakai untuk donasi berbeda.' };
      return { ok: true, data: { transaction: toDemoTransactionDto(prior), no_voucher: noVoucher } };
    }
    const noteBase = String(payload.catatan || '').trim();
    const keterangan = causeId && !noteBase.includes(causeId)
      ? `Donasi QRIS Publik [${causeId}] ${noteBase || donorName}`.trim()
      : (noteBase || `Donasi QRIS Publik (${donorName})`);

    const trx = {
      id: newId,
      tenantId: wilayahId,
      noVoucher,
      tanggal: nowDate,
      tipe: 'MASUK',
      kantongSyariah: kantong,
      kategori: kantong,
      nominal,
      keterangan,
      pihakTerkait: donorName,
      statusApproval: 'VERIFIKASI_BENDAHARA',
      createdBy: 'PUBLIK',
      isPublicDonation: true,
      destinationId,
      causeId
    };
    db.kas.transactions.unshift(trx);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('SUBMIT_PUBLIC_DONATION_INTENT', 'Keuangan', newId, {
        no_voucher: noVoucher,
        nominal,
        kantong,
        wilayah_id: wilayahId
      });
    }
    return {
      ok: true,
      data: {
        transaction: toDemoTransactionDto(trx),
        no_voucher: noVoucher,
        message: 'Konfirmasi donasi tercatat di antrean Bendahara wilayah.'
      }
    };
  });

  register('getNationalOverview', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (user.tenantId !== 'DPP_PUSAT') {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Ringkasan nasional hanya tersedia pada scope DPP_PUSAT.' };
    }
    if (!['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang melihat ikhtisar nasional.' };
    }
    const db = getDb() || {};
    const wilayahList = (db.wilayah || []).filter(w => w.isActive !== false);
    const rsvps = Array.isArray(db.agendaRsvps) ? db.agendaRsvps : [];

    const overview = wilayahList.map(w => {
      const wid = w.code || w.id;
      const bal = (db.kas && db.kas.balances && db.kas.balances[wid]) || {};
      const saldoTotal = ['ZAKAT', 'INFAQ_DAKWAH', 'WAKAF', 'AMIL_OPERASIONAL']
        .reduce((sum, k) => sum + Number(bal[k] || 0), 0);
      const pendingSurat = (db.surat || []).filter(s => (s.tenantId || 'DPP_PUSAT') === wid && ['AJUKAN', 'PENDING_KETUA'].includes(s.status || s.statusSignature)).length;
      const pendingKas = ((db.kas && db.kas.transactions) || []).filter(t => (t.tenantId || 'DPP_PUSAT') === wid && ['DRAFT', 'VERIFIKASI_BENDAHARA', 'VERIFIED_BENDAHARA', 'VERIFIKASI_KETUM'].includes(t.statusApproval)).length;
      const pendingKta = (db.anggota || []).filter(a => (a.tenantId || a.wilayah || 'DPP_PUSAT') === wid && ['MENUNGGU_VERIFIKASI', 'VERIFIED_SEKRETARIS'].includes(a.status)).length;
      const pendingDisposisi = (db.suratMasuk || []).filter(sm => (sm.tenantId || 'DPP_PUSAT') === wid && ['PENDING_KETUA', 'IN_PROGRESS', 'DISPOSISI_BERJALAN'].includes(sm.statusDisposisi)).length;
      const activeAdvokasi = (db.advokasi || []).filter(ad => (ad.tenantId || 'DPP_PUSAT') === wid && ad.status !== 'SELESAI').length;
      const activeAnggota = (db.anggota || []).filter(a => (a.tenantId || a.wilayah || 'DPP_PUSAT') === wid && (a.status === 'APPROVED' || a.status === 'ACTIVE')).length;
      const upcomingRsvpCount = rsvps.filter(r => (r.wilayahId || r.tenantId || 'DPP_PUSAT') === wid).length;

      return {
        wilayah_id: wid,
        nama: w.name || wid,
        kode: w.code || wid,
        slug: w.slug || String(wid).toLowerCase(),
        saldo_total: saldoTotal,
        pending_surat: pendingSurat,
        pending_kas: pendingKas,
        pending_kta: pendingKta,
        pending_disposisi: pendingDisposisi,
        active_advokasi: activeAdvokasi,
        active_anggota: activeAnggota,
        upcoming_rsvp_count: upcomingRsvpCount
      };
    });
    return { ok: true, data: { wilayah: overview } };
  });

  register('escalateToDpp', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang mengekskalasi berkas.' };
    if (!['ketua', 'sekretaris', 'ketua_divisi', 'superadmin'].includes(user.role)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang mengekskalasi berkas ke DPP.' };
    }
    const entity = String(payload.entity || '').trim().toLowerCase();
    const recordId = String(payload.record_id || payload.id || '').trim();
    const alasan = String(payload.alasan || '').trim();
    if (!['advokasi', 'proker', 'surat'].includes(entity) || !recordId) {
      return { ok: false, code: 'VALIDATION', error: 'Jenis entitas dan ID berkas eskalasi wajib valid.' };
    }

    const db = getDb() || {};
    const pool = entity === 'advokasi' ? (db.advokasi || []) : (entity === 'proker' ? (db.proker || []) : (db.surat || []));
    const rec = pool.find(item => item.id === recordId);
    if (!rec) return { ok: false, code: 'NOT_FOUND', error: 'Berkas sumber eskalasi tidak ditemukan.' };
    const recTenant = rec.tenantId || rec.wilayah || 'DPP_PUSAT';
    if (user.role !== 'superadmin' && recTenant !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Berkas bukan milik wilayah Anda.' };
    }

    const title = rec.judul || rec.perihal || rec.namaProgram || rec.nomorSurat || recordId;
    const smId = 'SMK-ESK-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    const noAgenda = (typeof State !== 'undefined' && typeof State.generateNextNomorAgenda === 'function')
      ? State.generateNextNomorAgenda('DPP_PUSAT')
      : ('AGD/ESK/' + recordId);
    const nowDate = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal() : '';
    const deadlineDefault = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function')
      ? State.formatTanggal(new Date(Date.now() + 3 * 86400000))
      : nowDate;

    const newSm = {
      id: smId,
      tenantId: 'DPP_PUSAT',
      noAgenda,
      asalSurat: `[ESKALASI ${recTenant}] ${title}`,
      noSuratAsli: rec.nomorSurat || rec.kodeProker || recordId,
      tglSurat: nowDate,
      tglTerima: nowDate,
      perihal: `Eskalasi ${entity.toUpperCase()}: ${title}`,
      ringkasan: alasan || `Permohonan atensi dan dukungan DPP Pusat atas berkas ${recordId} dari ${recTenant}.`,
      pdfFileUrl: '#',
      pdfFileId: '',
      statusDisposisi: 'PENDING_KETUA',
      drafRekomendasiSekretaris: `Mohon arahan Ketua Umum DPP atas eskalasi dari ${recTenant}.`,
      targetDivisi: entity === 'advokasi' ? ['hukum'] : ['dakwah'],
      tingkatUrgensi: entity === 'advokasi' ? 'DARURAT' : 'SEGERA',
      instruksiKetua: '',
      batasWaktu: deadlineDefault,
      catatanTambahan: `Sumber: ${entity}#${recordId}`,
      parafKetua: null,
      laporanPerDivisi: {},
      laporanTindakLanjut: '',
      createdAt: (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu() : ''
    };
    if (!Array.isArray(db.suratMasuk)) db.suratMasuk = [];
    db.suratMasuk.unshift(newSm);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('ESCALATE_TO_DPP', entity, recordId, { disposisi_id: smId, no_agenda: noAgenda, source_wilayah: recTenant });
    }
    return {
      ok: true,
      data: {
        disposisi_id: smId,
        surat_masuk_id: smId,
        no_agenda: noAgenda,
        target_wilayah: 'DPP_PUSAT',
        deep_link: `#disposisi?id=${encodeURIComponent(smId)}`,
        message: 'Berkas berhasil dieskalasi ke antrean Pimpinan DPP Pusat.'
      }
    };
  });

  register('getPublicAgendaRsvps', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const db = getDb() || {};
    if (!Array.isArray(db.agendaRsvps)) db.agendaRsvps = [];
    if (db.agendaRsvps.length === 0) {
      const nowStr = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu() : '';
      db.agendaRsvps.push(
        {
          id: 'RSV-SEED-001',
          agendaId: 'CMS-002',
          agendaJudul: 'Kajian Kristologi Terbuka & Pembinaan Muallaf',
          wilayahId: 'DPP_PUSAT',
          nama: 'Hendra Wijaya',
          whatsapp: '6281290001122',
          confirmationCode: 'RSVP-2026-A101',
          statusKehadiran: 'TERDAFTAR',
          createdAt: nowStr
        },
        {
          id: 'RSV-SEED-002',
          agendaId: 'CMS-002',
          agendaJudul: 'Kajian Kristologi Terbuka & Pembinaan Muallaf',
          wilayahId: 'DPW_JABO',
          nama: 'Nadia Kartika',
          whatsapp: '6281390003344',
          confirmationCode: 'RSVP-2026-B204',
          statusKehadiran: 'TERDAFTAR',
          createdAt: nowStr
        }
      );
      saveDb();
    }
    const filterWilayah = isNationalExec(user) ? (payload.wilayah_id || '') : user.tenantId;
    const list = db.agendaRsvps
      .filter(r => !filterWilayah || filterWilayah === 'ALL' || (r.wilayahId || r.tenantId) === filterWilayah)
      .filter(r => !payload.agenda_id || payload.agenda_id === r.agendaId)
      .map(r => ({
        id: r.id,
        agenda_id: r.agendaId || 'AGENDA-UMUM',
        agenda_judul: r.agendaJudul || 'Agenda Dakwah APII',
        wilayah_id: r.wilayahId || r.tenantId || 'DPP_PUSAT',
        nama: r.nama || '',
        whatsapp: r.whatsapp || '',
        jumlah_peserta: r.jumlahPeserta || 1,
        status: String(r.status || 'CONFIRMED').toUpperCase(),
        confirmation_deadline: r.confirmationDeadline || r.confirmation_deadline || '',
        agenda_event_state: ((db.agendaRegistration || []).find(c => c.agendaId === r.agendaId) || {}).eventState || 'SCHEDULED',
        agenda_event_start_at: ((db.agendaRegistration || []).find(c => c.agendaId === r.agendaId) || {}).eventStartAt || '',
        agenda_change_note: ((db.agendaRegistration || []).find(c => c.agendaId === r.agendaId) || {}).eventChangeNote || '',
        agenda_notice_cycle: Number(((db.agendaRegistration || []).find(c => c.agendaId === r.agendaId) || {}).noticeCycle) || 0,
        agenda_notice_pending: Boolean(((db.agendaRegistration || []).find(c => c.agendaId === r.agendaId) || {}).noticeCycle && !((db.agendaRegistration || []).find(c => c.agendaId === r.agendaId) || {}).noticeCompletedAt),
        status_kehadiran: r.statusKehadiran || 'TERDAFTAR',
        created_at: r.createdAt || ''
      }));
    return { ok: true, data: { rsvps: list, list } };
  });

  return {
    register,
    has,
    listActions,
    isDemoEnabled,
    isNationalExec,
    getDb,
    saveDb,
    parsePublicationInstant,
    validateEditorialSchedule,
    isEditorialVisible,
    isVaultFileMetadataAccessible,
    handle
  };
})();

if (typeof window !== 'undefined') {
  window.DemoBackend = DemoBackend;
}
