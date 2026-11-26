/**
 * SIAP APII Enterprise v3.2.0 - Module: Sistem, IAM, Sessions, Deadlock, Settings, Wilayah, Mini-CMS & Drive Vault
 * Provides snake_case <-> camelCase adapters, role-aware parallel Repo loaders,
 * and DemoBackend handlers for local demo simulation.
 */
const SistemModule = (() => {
  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function normDateTime(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateTimeDDMMYYYY === 'function') {
      return Adapters.normalizeDateTimeDDMMYYYY(val);
    }
    return String(val).trim();
  }

  function normDate(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateDDMMYYYY === 'function') {
      return Adapters.normalizeDateDDMMYYYY(val);
    }
    return String(val).trim();
  }

  function fromServerUser(row) {
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeUser === 'function') {
      return Adapters.normalizeUser(row);
    }
    return row;
  }

  function fromServerSession(row) {
    const s = row && typeof row === 'object' ? row : {};
    return {
      token: s.token || '',
      userId: s.user_id || s.userId || '',
      username: s.username || '',
      fullName: s.fullname || s.full_name || s.fullName || s.username || '',
      role: s.role || 'anggota_divisi',
      tenantId: s.wilayah_id || s.tenant_id || s.tenantId || 'DPP_PUSAT',
      wilayahId: s.wilayah_id || s.wilayahId || s.tenantId || 'DPP_PUSAT',
      divisi: s.divisi || null,
      device: s.device || 'Web Browser',
      ipAddress: s.ip_address || s.ipAddress || s.ip || '-',
      loginAt: normDateTime(s.login_at || s.loginAt || s.loginTime || ''),
      expiresAt: normDateTime(s.expires_at || s.expiresAt || s.expiryTime || ''),
      status: s.status || 'AKTIF',
      isCurrent: Boolean(s.is_current || s.isCurrent)
    };
  }

  function fromServerDeadlockItem(row) {
    const d = row && typeof row === 'object' ? row : {};
    const type = String(d.type || 'surat').toLowerCase();
    const labelMap = {
      surat: 'Otorisasi Surat Dinas',
      kas: 'Pengesahan Kas Keluar',
      disposisi: 'Lembar Disposisi Ketua',
      kta: 'Pengesahan KTA Anggota'
    };
    return {
      type,
      typeLabel: d.type_label || d.typeLabel || labelMap[type] || type.toUpperCase(),
      id: d.id || '',
      nomor: d.nomor || d.id || '',
      perihal: d.perihal || d.title || '-',
      pemohon: d.pemohon || 'Pengurus APII',
      wilayah: d.wilayah_id || d.wilayah || 'DPP_PUSAT',
      tanggal: normDate(d.tanggal || d.created_at || ''),
      status: d.status || 'PENDING',
      stuckReason: d.stuck_reason || d.stuckReason || `Status tertunda: ${d.status || 'PENDING'}`
    };
  }

  function fromServerAuditLog(row) {
    const l = row && typeof row === 'object' ? row : {};
    const recId = l.record_id || l.recordId || l.entity_id || l.entityId || '-';
    return {
      id: l.id || '',
      timestamp: normDateTime(l.timestamp || ''),
      userId: l.user_id || l.userId || 'SYSTEM',
      wilayahId: l.wilayah_id || l.wilayahId || 'DPP_PUSAT',
      action: l.action || '',
      entity: l.entity || '-',
      recordId: recId,
      entityId: recId,
      detailsJson: typeof l.details_json === 'string'
        ? l.details_json
        : (l.detailsJson || JSON.stringify(l.details || {})),
      ipAddress: l.ip_address || l.ipAddress || '-'
    };
  }

  function fromServerSettingsAudit(row) {
    const a = row && typeof row === 'object' ? row : {};
    return {
      id: a.id || '',
      key: a.key || a.setting_key || '',
      oldValue: a.old_value !== undefined ? String(a.old_value) : String(a.oldValue || ''),
      newValue: a.new_value !== undefined ? String(a.new_value) : String(a.newValue || ''),
      changedBy: a.changed_by || a.changedBy || 'Superadmin',
      timestamp: normDateTime(a.timestamp || a.changed_at || '')
    };
  }

  function fromServerCms(row) {
    const c = row && typeof row === 'object' ? row : {};
    const konten = c.konten || '';
    const ringkasan = c.ringkasan || (konten.length > 160 ? konten.slice(0, 157) + '...' : konten);
    return {
      id: c.id || '',
      tenantId: c.wilayah_id || c.tenant_id || c.tenantId || 'DPP_PUSAT',
      judul: c.judul || '',
      kategori: c.kategori || 'Warta Dakwah',
      penulis: c.author || c.penulis || 'Humas DPP',
      tanggal: normDate(c.updated_at || c.tanggal || c.created_at || ''),
      ringkasan,
      konten,
      status: c.status || 'PUBLISHED',
      visibility: c.visibility || 'PUBLIC'
    };
  }

  function fromServerDriveFile(row) {
    const f = row && typeof row === 'object' ? row : {};
    const sizeBytes = Number(f.size) || 0;
    const sizeText = typeof f.size === 'string'
      ? f.size
      : (sizeBytes >= 1048576 ? (sizeBytes / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(sizeBytes / 1024)) + ' KB');
    return {
      id: f.file_id || f.id || '',
      fileId: f.file_id || f.id || '',
      tenantId: f.wilayah_id || f.tenant_id || f.tenantId || 'DPP_PUSAT',
      folder: f.category || f.folder || '01_SURAT_KELUAR',
      nama: f.name || f.nama || 'berkas',
      mimeType: f.mime_type || f.mimeType || 'application/octet-stream',
      ukuran: sizeText,
      sizeBytes,
      diunggahOleh: f.uploaded_by || f.diunggahOleh || 'Pengurus',
      tanggal: normDate(f.created_at || f.tanggal || ''),
      url: f.url || '#',
      access: f.access || 'PRIVATE'
    };
  }

  function mapSettingsTree(obj, mapperFn, allowTenants = true) {
    if (!obj || typeof obj !== 'object') return {};
    const rest = {};
    Object.keys(obj).forEach((k) => {
      if (k !== 'tenants') rest[k] = obj[k];
    });
    const out = mapperFn(rest);
    if (allowTenants && obj.tenants && typeof obj.tenants === 'object' && !Array.isArray(obj.tenants)) {
      const mappedTenants = {};
      Object.keys(obj.tenants).forEach((tenantCode) => {
        const entry = obj.tenants[tenantCode];
        if (entry && typeof entry === 'object') {
          mappedTenants[tenantCode] = mapSettingsTree(entry, mapperFn, false);
        }
      });
      out.tenants = mappedTenants;
    }
    return out;
  }

  function fromServerSettings(raw) {
    if (!raw || typeof raw !== 'object') return {};
    if (typeof Adapters !== 'undefined' && typeof Adapters.toCamelCase === 'function') {
      return mapSettingsTree(raw, obj => Adapters.toCamelCase(obj));
    }
    return Object.assign({}, raw);
  }

  function toServerSettings(clientObj) {
    if (!clientObj || typeof clientObj !== 'object') return {};
    if (typeof Adapters !== 'undefined' && typeof Adapters.toSnakeCase === 'function') {
      return mapSettingsTree(clientObj, obj => Adapters.toSnakeCase(obj));
    }
    return Object.assign({}, clientObj);
  }

  function applySettingsToDb(rawSettings, db) {
    if (!rawSettings || typeof rawSettings !== 'object' || !db) return;
    const converted = fromServerSettings(rawSettings);
    const flatWithoutTenants = {};
    Object.keys(converted).forEach((k) => {
      if (k !== 'tenants') flatWithoutTenants[k] = converted[k];
    });
    if (!db.settings) db.settings = { activeSettingsScope: 'DPP_PUSAT', tenants: {} };
    if (!db.settings.tenants) db.settings.tenants = {};
    if (converted.tenants && typeof converted.tenants === 'object') {
      Object.keys(converted.tenants).forEach((k) => {
        const entry = Object.assign({}, converted.tenants[k]);
        delete entry.tenants;
        db.settings.tenants[k] = Object.assign({}, db.settings.tenants[k] || {}, entry);
      });
    }
    Object.keys(flatWithoutTenants).forEach((k) => {
      db.settings[k] = flatWithoutTenants[k];
    });
    if (flatWithoutTenants.scope) {
      db.settings.tenants[flatWithoutTenants.scope] = Object.assign(
        {},
        db.settings.tenants[flatWithoutTenants.scope] || {},
        flatWithoutTenants
      );
    }
  }

  if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
    Repo.registerModule('sistem', {
      loaders: [
        async ({ tenant, call, state }) => {
          const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
          const role = user ? user.role : '';
          const db = state ? state.getDb() : {};

          const tasks = [
            call('getSettings', {}).then((res) => {
              if (!isDemoMode() && res.ok && res.data) applySettingsToDb(res.data.settings || res.data, db);
              return res;
            }),
            call('getWilayahList', {}).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.list)) {
                db.wilayah = res.data.list.map(w => (
                  typeof Adapters !== 'undefined' && typeof Adapters.normalizeWilayah === 'function'
                    ? Adapters.normalizeWilayah(w)
                    : w
                ));
              }
              return res;
            }),
            call('getPublicContentList', { wilayah_id: tenant }).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.list)) {
                db.cms = res.data.list.map(fromServerCms);
              }
              return res;
            }),
            call('listDriveFiles', { wilayah_id: tenant }).then((res) => {
              if (res.ok && res.data) {
                db.drive = Array.isArray(res.data.files) ? res.data.files.map(fromServerDriveFile) : [];
              }
              return res;
            })
          ];

          if (['superadmin', 'pengawas', 'pembina', 'ketua'].includes(role)) {
            tasks.push(call('getSettingsAudit', {}).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.list)) {
                db.settingsAudit = res.data.list.map(fromServerSettingsAudit);
              }
              return res;
            }));
          }

          if (['superadmin', 'pengawas', 'pembina'].includes(role)) {
            tasks.push(call('getAuditLogs', { wilayah_id: tenant }).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.list)) {
                db.auditLogs = res.data.list.map(fromServerAuditLog);
              }
              return res;
            }));
          }

          if (['superadmin', 'ketua', 'sekretaris'].includes(role)) {
            tasks.push(call('getActiveSessions', {}).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.sessions)) {
                db.sessions = res.data.sessions.map(fromServerSession);
              }
              return res;
            }));
          }

          if (role === 'superadmin') {
            tasks.push(call('getUsersList', {}).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.list)) {
                db.users = res.data.list.map(fromServerUser).filter(Boolean);
              }
              return res;
            }));
            tasks.push(call('getDeadlockQueue', {}).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.queue)) {
                db.deadlockQueue = res.data.queue.map(fromServerDeadlockItem);
              }
              return res;
            }));
          }

          const results = await Promise.all(tasks);
          const failed = results.find(r => !r || !r.ok);
          return failed || { ok: true, data: {} };
        }
      ],
      adapters: {
        fromServerUser,
        fromServerSession,
        fromServerDeadlockItem,
        fromServerAuditLog,
        fromServerSettingsAudit,
        fromServerCms,
        fromServerDriveFile,
        fromServerSettings,
        toServerSettings
      }
    });
  }

  // DemoBackend handlers for Sistem workspace (Mode Demo only)
  if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
    const reg = (action, fn) => {
      if (!DemoBackend.has(action)) DemoBackend.register(action, fn);
    };

    reg('getActiveSessions', () => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const list = typeof State.getSessions === 'function' ? State.getSessions() : (State.getDb().sessions || []);
      return {
        ok: true,
        data: {
          sessions: list.map(s => ({
            token: s.token,
            user_id: s.userId,
            username: s.username,
            fullname: s.fullName,
            role: s.role,
            wilayah_id: s.tenantId || s.wilayahId || 'DPP_PUSAT',
            divisi: s.divisi || '',
            device: s.device || 'Web Browser',
            ip_address: s.ipAddress || '127.0.0.1',
            login_at: s.loginAt,
            expires_at: s.expiresAt,
            is_current: Boolean(s.isCurrent)
          }))
        }
      };
    });

    reg('revokeSession', (payload = {}) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const token = payload.token;
      if (!token) return { ok: false, code: 'VALIDATION', error: 'Token sesi wajib diisi.' };
      const ok = State.revokeSession(token);
      if (!ok) return { ok: false, code: 'NOT_FOUND', error: 'Sesi tidak ditemukan.' };
      return { ok: true, data: { revoked: true, token, message: 'Sesi perangkat berhasil dicabut.' } };
    });

    reg('getDeadlockQueue', () => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const queue = State.getDeadlockQueue();
      return {
        ok: true,
        data: {
          queue: queue.map(item => ({
            type: item.type,
            type_label: item.typeLabel,
            id: item.id,
            wilayah_id: item.wilayah,
            nomor: item.nomor,
            perihal: item.perihal,
            title: item.perihal,
            pemohon: item.pemohon,
            tanggal: item.tanggal,
            stuck_reason: item.stuckReason,
            status: 'PENDING'
          }))
        }
      };
    });

    reg('executeDeadlockBreaker', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const res = State.executeDeadlockOverride(
        payload.doc_type || payload.docType,
        payload.doc_id || payload.docId,
        payload.reason,
        payload.doc_ref || payload.docRef,
        session && session.user
      );
      if (!res.ok) return { ok: false, code: 'NOT_FOUND', error: res.error || 'Dokumen tidak ditemukan.' };
      return {
        ok: true,
        data: {
          resolved_item: Object.assign({ id: payload.doc_id || payload.docId, type: payload.doc_type || payload.docType }, res.resolvedItem || {}),
          message: 'Deadlock Breaker berhasil dieksekusi.'
        }
      };
    });

    reg('getSettings', () => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      return { ok: true, data: { settings: toServerSettings(State.getSettings()) } };
    });

    reg('getSettingsAudit', () => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const list = State.getSettingsAudit();
      return { ok: true, data: { list: list.map(a => toServerSettings(a)) } };
    });

    reg('saveSettings', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const raw = payload.settings || payload;
      const clientObj = fromServerSettings(raw);
      const scope = payload.wilayah_id || clientObj.scope || 'DPP_PUSAT';
      const actor = (session && session.user && session.user.fullName) || 'Superadmin Nasional';
      const diffs = State.updateSettings(clientObj, actor, scope) || [];
      return {
        ok: true,
        data: {
          settings: toServerSettings(State.getSettings(scope)),
          changed_count: Array.isArray(diffs) ? diffs.length : 0,
          message: 'Pengaturan berhasil disimpan.'
        }
      };
    });

    const wilayahHandler = (payload = {}) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const res = State.registerWilayah({
        code: String(payload.kode || payload.code || '').toUpperCase().trim(),
        name: payload.nama || payload.name || '',
        slug: payload.slug || '',
        city: payload.city || '',
        phone: payload.phone || '',
        address: payload.alamat || payload.address || ''
      });
      if (!res.ok) return { ok: false, code: 'VALIDATION', error: res.error };
      return { ok: true, data: { wilayah: toServerSettings(res.wilayah), message: 'Wilayah DPW berhasil didaftarkan.' } };
    };
    reg('registerNewWilayah', wilayahHandler);
    reg('addNewTenantWilayah', wilayahHandler);

    reg('getAuditLogs', () => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const logs = State.getDb().auditLogs || [];
      return {
        ok: true,
        data: {
          list: logs.map(l => ({
            id: l.id,
            timestamp: l.timestamp,
            user_id: l.userId,
            wilayah_id: l.wilayahId,
            action: l.action,
            entity: l.entity,
            record_id: l.recordId || l.entityId,
            details_json: l.detailsJson,
            ip_address: l.ipAddress
          }))
        }
      };
    });

    reg('getPublicContentList', () => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const list = State.getDb().cms || [];
      return {
        ok: true,
        data: {
          list: list.map(c => ({
            id: c.id,
            wilayah_id: c.tenantId || 'DPP_PUSAT',
            kategori: c.kategori,
            judul: c.judul,
            ringkasan: c.ringkasan,
            konten: c.konten,
            author: c.penulis,
            updated_at: c.tanggal,
            status: c.status || 'PUBLISHED'
          }))
        }
      };
    });

    reg('savePublicContent', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const db = State.getDb();
      const user = (session && session.user) || { fullName: 'Humas DPP', tenantId: 'DPP_PUSAT' };
      const item = {
        id: payload.id || ('CMS-' + Math.random().toString(36).substring(2, 7).toUpperCase()),
        tenantId: payload.wilayah_id || user.tenantId || 'DPP_PUSAT',
        judul: payload.judul || '',
        kategori: payload.kategori || 'Warta Dakwah',
        penulis: user.fullName || 'Humas DPP',
        tanggal: State.formatTanggal(),
        ringkasan: payload.ringkasan || (payload.konten || '').slice(0, 140),
        konten: payload.konten || payload.ringkasan || '',
        status: 'PUBLISHED',
        visibility: payload.visibility || 'PUBLIC',
        views: 1
      };
      if (!Array.isArray(db.cms)) db.cms = [];
      if (!db.cms.some(c => c.id === item.id)) db.cms.unshift(item);
      State.saveDatabase();
      State.logAudit('PUBLISH_CMS', 'CMS', item.id, { judul: item.judul, kategori: item.kategori });
      return {
        ok: true,
        data: {
          content: {
            id: item.id,
            wilayah_id: item.tenantId,
            kategori: item.kategori,
            judul: item.judul,
            ringkasan: item.ringkasan,
            konten: item.konten,
            author: item.penulis,
            updated_at: item.tanggal,
            status: item.status
          },
          message: 'Konten warta berhasil dipublikasikan.'
        }
      };
    });

    reg('listDriveFiles', (payload = {}) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const db = State.getDb();
      const files = Array.isArray(db.drive) ? db.drive : [];
      const cat = payload.category || '';
      const filtered = cat ? files.filter(f => f.folder === cat) : files;
      return {
        ok: true,
        data: {
          wilayah_id: payload.wilayah_id || 'DPP_PUSAT',
          categories: (typeof CONFIG !== 'undefined' && CONFIG.DRIVE_SUBFOLDERS) || [],
          files: filtered.map(f => ({
            file_id: f.id,
            wilayah_id: f.tenantId || 'DPP_PUSAT',
            category: f.folder,
            name: f.nama,
            size: f.ukuran,
            uploaded_by: f.diunggahOleh,
            created_at: f.tanggal,
            url: f.url || '#',
            access: 'PRIVATE'
          }))
        }
      };
    });
  }

  function applySettingsToCache(rawSettings) {
    if (typeof State === 'undefined') return;
    const db = State.getDb();
    applySettingsToDb(rawSettings, db);
  }

  function applySettingsAuditList(list) {
    if (typeof State === 'undefined') return;
    const db = State.getDb();
    db.settingsAudit = Array.isArray(list) ? list.map(fromServerSettingsAudit) : [];
  }

  function upsertUserInCache(rawUser) {
    if (typeof State === 'undefined' || !rawUser) return null;
    const savedUser = fromServerUser(rawUser);
    if (!savedUser) return null;
    const db = State.getDb();
    if (!Array.isArray(db.users)) db.users = [];
    const idx = db.users.findIndex(u => u.id === savedUser.id || u.username === savedUser.username);
    if (idx >= 0) db.users[idx] = savedUser;
    else db.users.unshift(savedUser);
    return savedUser;
  }

  function removeSessionsFromCache(tokens, matcher) {
    if (typeof State === 'undefined') return;
    const db = State.getDb();
    if (!Array.isArray(db.sessions)) return;
    const tokenSet = new Set(Array.isArray(tokens) ? tokens : (tokens ? [tokens] : []));
    db.sessions = db.sessions.filter((s) => {
      if (tokenSet.has(s.token)) return false;
      if (typeof matcher === 'function' && matcher(s)) return false;
      return true;
    });
  }

  function removeDeadlockFromCache(docType, docId) {
    if (typeof State === 'undefined') return;
    const db = State.getDb();
    if (!Array.isArray(db.deadlockQueue)) return;
    db.deadlockQueue = db.deadlockQueue.filter(q => !(q.type === docType && q.id === docId));
  }

  function upsertWilayahInCache(rawW) {
    if (typeof State === 'undefined' || !rawW) return null;
    const newW = (typeof Adapters !== 'undefined' && typeof Adapters.normalizeWilayah === 'function')
      ? Adapters.normalizeWilayah(rawW)
      : rawW;
    const db = State.getDb();
    if (!Array.isArray(db.wilayah)) db.wilayah = [];
    if (!db.wilayah.some(w => w.code === newW.code)) db.wilayah.push(newW);
    return newW;
  }

  function upsertCmsInCache(rawCms, fallbackItem) {
    if (typeof State === 'undefined') return null;
    const item = rawCms ? fromServerCms(rawCms) : fallbackItem;
    if (!item) return null;
    const db = State.getDb();
    if (!Array.isArray(db.cms)) db.cms = [];
    const idx = db.cms.findIndex(c => c.id === item.id);
    if (idx >= 0) db.cms[idx] = item;
    else db.cms.unshift(item);
    return item;
  }

  return {
    fromServerUser,
    fromServerSession,
    fromServerDeadlockItem,
    fromServerAuditLog,
    fromServerSettingsAudit,
    fromServerCms,
    fromServerDriveFile,
    fromServerSettings,
    toServerSettings,
    applySettingsToDb,
    applySettingsToCache,
    applySettingsAuditList,
    upsertUserInCache,
    removeSessionsFromCache,
    removeDeadlockFromCache,
    upsertWilayahInCache,
    upsertCmsInCache
  };
})();

if (typeof window !== 'undefined') {
  window.SistemModule = SistemModule;
}
