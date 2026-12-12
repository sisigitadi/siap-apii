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
    const rawToken = s.token || '';
    const masked = s.token_masked || s.tokenMasked || (rawToken ? String(rawToken).substring(0, 12) + '...' : '');
    return {
      sessionId: s.session_id || s.sessionId || rawToken || '',
      token: rawToken,
      tokenMasked: masked,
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
      visibility: c.visibility || 'PUBLIC',
      rsvpCount: Number(c.rsvp_count !== undefined ? c.rsvp_count : (c.rsvpCount !== undefined ? c.rsvpCount : 0)) || 0
    };
  }

  function fromServerDriveFile(row) {
    const f = row && typeof row === 'object' ? row : {};
    const sizeBytes = Number(f.size_bytes !== undefined ? f.size_bytes : f.sizeBytes !== undefined ? f.sizeBytes : f.size) || 0;
    const sizeText = typeof f.size === 'string' && f.size.trim()
      ? f.size
      : (sizeBytes >= 1048576 ? (sizeBytes / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(sizeBytes / 1024)) + ' KB');
    return {
      id: f.file_id || f.id || '',
      fileId: f.file_id || f.id || '',
      tenantId: f.wilayah_id || f.tenant_id || f.tenantId || 'DPP_PUSAT',
      folder: f.category || f.folder || '01_SURAT_KELUAR',
      nama: f.name || f.nama || 'berkas',
      mimeType: f.mime_type || f.mimeType || 'application/pdf',
      ukuran: sizeText,
      sizeBytes,
      diunggahOleh: f.uploaded_by || f.diunggahOleh || 'Pengurus APII',
      tanggal: normDate(f.uploaded_at || f.created_at || f.tanggal || ''),
      url: f.url || '#',
      access: f.access || 'PRIVATE'
    };
  }

  const PUBLIC_BOOL_KEY_MAP = {
    PUBLIC_SHOW_VERIFIKASI: { field: 'show_verifikasi', def: false },
    PUBLIC_SHOW_PROFIL: { field: 'show_profil', def: true },
    PUBLIC_SHOW_WARTA: { field: 'show_warta', def: true },
    PUBLIC_SHOW_AGENDA: { field: 'show_agenda', def: true },
    PUBLIC_SHOW_INFAQ: { field: 'show_infaq', def: true },
    PUBLIC_SHOW_PETA: { field: 'show_peta', def: true },
    PUBLIC_SHOW_KONSULTASI: { field: 'show_konsultasi', def: true },
    PUBLIC_SHOW_ADVOKASI: { field: 'show_advokasi', def: true },
    PUBLIC_SHOW_KONTAK: { field: 'show_kontak', def: true }
  };

  function parseBoolFlag(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    if (typeof val === 'boolean') return val;
    const s = String(val).trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes') return true;
    if (s === 'false' || s === '0' || s === 'no') return false;
    return fallback;
  }

  function parseSectionCopySafe(rawVal) {
    if (!rawVal) return {};
    if (typeof rawVal === 'string') {
      try {
        const parsed = JSON.parse(rawVal);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? Object.assign({}, parsed) : {};
      } catch (_e) {
        return {};
      }
    }
    return typeof rawVal === 'object' && !Array.isArray(rawVal) ? Object.assign({}, rawVal) : {};
  }

  function mapSettingsTree(obj, mapperFn, allowTenants = true) {
    if (!obj || typeof obj !== 'object') return {};
    const rest = {};
    Object.keys(obj).forEach((k) => {
      if (k === 'tenants' || k === 'publicControls' || k === 'public_controls' || k === 'public_config' || k.startsWith('PUBLIC_')) return;
      rest[k] = obj[k];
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
    const out = (typeof Adapters !== 'undefined' && typeof Adapters.toCamelCase === 'function')
      ? mapSettingsTree(raw, obj => Adapters.toCamelCase(obj))
      : Object.assign({}, raw);

    const pcPatch = {};
    let hasPublicKeys = false;

    const nestedSrc = raw.publicControls || raw.public_controls || raw.public_config;
    if (nestedSrc && typeof nestedSrc === 'object') {
      hasPublicKeys = true;
      Object.assign(pcPatch, nestedSrc);
    }

    Object.keys(PUBLIC_BOOL_KEY_MAP).forEach((pubKey) => {
      if (Object.prototype.hasOwnProperty.call(raw, pubKey)) {
        hasPublicKeys = true;
        const meta = PUBLIC_BOOL_KEY_MAP[pubKey];
        pcPatch[meta.field] = parseBoolFlag(raw[pubKey], meta.def);
      }
    });

    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_KTA_STATUS')) {
      hasPublicKeys = true;
      const st = String(raw.PUBLIC_KTA_STATUS || 'BUKA').trim().toUpperCase();
      pcPatch.kta_status = ['BUKA', 'PENDING', 'TUTUP'].includes(st) ? st : 'BUKA';
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_KTA_MESSAGE')) {
      hasPublicKeys = true;
      pcPatch.kta_message = String(raw.PUBLIC_KTA_MESSAGE || '').trim();
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_SECTION_COPY')) {
      hasPublicKeys = true;
      pcPatch.section_copy = parseSectionCopySafe(raw.PUBLIC_SECTION_COPY);
    }

    if (hasPublicKeys) {
      out.publicControls = (typeof State !== 'undefined' && typeof State.normalizePublicControls === 'function')
        ? State.normalizePublicControls(Object.assign({}, (typeof State.getPublicControls === 'function' ? State.getPublicControls() : {}), pcPatch))
        : pcPatch;
    }
    return out;
  }

  function toServerSettings(clientObj) {
    if (!clientObj || typeof clientObj !== 'object') return {};
    const out = (typeof Adapters !== 'undefined' && typeof Adapters.toSnakeCase === 'function')
      ? mapSettingsTree(clientObj, obj => Adapters.toSnakeCase(obj))
      : Object.assign({}, clientObj);

    const pc = clientObj.publicControls || clientObj.public_controls || clientObj.public_config;
    if (pc && typeof pc === 'object') {
      Object.keys(PUBLIC_BOOL_KEY_MAP).forEach((pubKey) => {
        const meta = PUBLIC_BOOL_KEY_MAP[pubKey];
        const val = pc[meta.field] !== undefined ? Boolean(pc[meta.field]) : meta.def;
        out[pubKey] = val ? 'TRUE' : 'FALSE';
      });
      const rawStatus = String(pc.kta_status || 'BUKA').trim().toUpperCase();
      out.PUBLIC_KTA_STATUS = ['BUKA', 'PENDING', 'TUTUP'].includes(rawStatus) ? rawStatus : 'BUKA';
      out.PUBLIC_KTA_MESSAGE = String(pc.kta_message || '').trim();
      out.PUBLIC_SECTION_COPY = JSON.stringify(parseSectionCopySafe(pc.section_copy));
    }

    Object.keys(PUBLIC_BOOL_KEY_MAP).forEach((pubKey) => {
      if (Object.prototype.hasOwnProperty.call(clientObj, pubKey)) {
        const meta = PUBLIC_BOOL_KEY_MAP[pubKey];
        out[pubKey] = parseBoolFlag(clientObj[pubKey], meta.def) ? 'TRUE' : 'FALSE';
      }
    });
    if (Object.prototype.hasOwnProperty.call(clientObj, 'PUBLIC_KTA_STATUS')) {
      const rawStatus = String(clientObj.PUBLIC_KTA_STATUS || 'BUKA').trim().toUpperCase();
      out.PUBLIC_KTA_STATUS = ['BUKA', 'PENDING', 'TUTUP'].includes(rawStatus) ? rawStatus : 'BUKA';
    }
    if (Object.prototype.hasOwnProperty.call(clientObj, 'PUBLIC_KTA_MESSAGE')) {
      out.PUBLIC_KTA_MESSAGE = String(clientObj.PUBLIC_KTA_MESSAGE || '').trim();
    }
    if (Object.prototype.hasOwnProperty.call(clientObj, 'PUBLIC_SECTION_COPY')) {
      const sc = clientObj.PUBLIC_SECTION_COPY;
      out.PUBLIC_SECTION_COPY = typeof sc === 'string' ? sc : JSON.stringify(parseSectionCopySafe(sc));
    }
    return out;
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
      if (k === 'publicControls') {
        const prevPc = db.settings.publicControls || {};
        const mergedPc = Object.assign({}, prevPc, flatWithoutTenants.publicControls, {
          section_copy: Object.assign({}, prevPc.section_copy || {}, (flatWithoutTenants.publicControls && flatWithoutTenants.publicControls.section_copy) || {})
        });
        db.settings.publicControls = (typeof State !== 'undefined' && typeof State.normalizePublicControls === 'function')
          ? State.normalizePublicControls(mergedPc)
          : mergedPc;
      } else {
        db.settings[k] = flatWithoutTenants[k];
      }
    });
    if (flatWithoutTenants.scope && (!converted.tenants || !converted.tenants[flatWithoutTenants.scope])) {
      db.settings.tenants[flatWithoutTenants.scope] = Object.assign(
        {},
        db.settings.tenants[flatWithoutTenants.scope] || {},
        flatWithoutTenants
      );
      delete db.settings.tenants[flatWithoutTenants.scope].publicControls;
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
            call('getDriveVaultSummary', { wilayah_id: tenant }).then((res) => {
              if (res.ok && res.data) {
                db.drive = Array.isArray(res.data.files) ? res.data.files.map(fromServerDriveFile) : [];
                if (res.data.quota && typeof res.data.quota === 'object') {
                  const sq = res.data.quota;
                  db.driveQuota = Object.assign({}, db.driveQuota || {}, {
                    usedBytes: Number(sq.used_bytes ?? sq.usedBytes ?? 0),
                    usedMb: Number(sq.used_mb ?? sq.usedMb ?? 0),
                    usedGb: Number(sq.used_gb ?? sq.usedGb ?? 0),
                    limitMb: Number(sq.limit_mb ?? sq.limitMb ?? 15360),
                    limitGb: Number(sq.limit_gb ?? sq.limitGb ?? 15),
                    totalGb: Number(sq.limit_gb ?? sq.limitGb ?? 15),
                    pct: Number(sq.pct ?? 0)
                  });
                } else if (typeof State !== 'undefined' && typeof State.computeDriveQuota === 'function') {
                  db.driveQuota = State.computeDriveQuota(db);
                }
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
    const requireDemoAuth = (session, allowedRoles, allowReadOnly = false) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (!allowReadOnly && (user.role === 'pembina' || user.role === 'pengawas')) {
        return { ok: false, code: 'READ_ONLY_ROLE', error: `Peran "${user.role}" bersifat Read-Only dan dilarang melakukan mutasi.` };
      }
      if (Array.isArray(allowedRoles) && !allowedRoles.includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: `Akses Ditolak: Peran "${user.role}" tidak memiliki otoritas untuk aksi ini.` };
      }
      return null;
    };

    reg('getActiveSessions', (_payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin', 'ketua', 'sekretaris'], true);
      if (authErr) return authErr;
      const list = (typeof State.getSessions === 'function' ? State.getSessions() : (State.getDb().sessions || []))
        .filter(s => session.user.role === 'superadmin' || s.role !== 'superadmin');
      return {
        ok: true,
        data: {
          sessions: list.map(s => {
            const rawTok = String(s.token || '');
            return {
              session_id: s.sessionId || rawTok.slice(0, 16),
              token_masked: s.tokenMasked || (rawTok ? rawTok.slice(0, 8) + '...' : ''),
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
              status: s.status || 'AKTIF',
              is_current: Boolean(s.isCurrent || (session.token && rawTok === session.token))
            };
          })
        }
      };
    });

    reg('revokeSession', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin']);
      if (authErr) return authErr;
      const sessionKey = payload.session_id || payload.token;
      if (!sessionKey) return { ok: false, code: 'VALIDATION', error: 'ID atau token sesi wajib diisi.' };
      const list = typeof State.getSessions === 'function' ? State.getSessions() : (State.getDb().sessions || []);
      const found = list.find(s => s.sessionId === sessionKey || s.token === sessionKey);
      const targetToken = (found && found.token) || sessionKey;
      const ok = State.revokeSession(targetToken);
      if (!ok) return { ok: false, code: 'NOT_FOUND', error: 'Sesi tidak ditemukan.' };
      return { ok: true, data: { revoked: true, session_id: (found && found.sessionId) || String(targetToken).slice(0, 16), message: 'Sesi perangkat berhasil dicabut.' } };
    });

    reg('getDeadlockQueue', (_payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin'], true);
      if (authErr) return authErr;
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
      const authErr = requireDemoAuth(session, ['superadmin']);
      if (authErr) return authErr;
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

    reg('getSettings', (_payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, null, true);
      if (authErr) return authErr;
      return { ok: true, data: { settings: toServerSettings(State.getSettings()) } };
    });

    reg('getSettingsAudit', (_payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin', 'pengawas', 'pembina'], true);
      if (authErr) return authErr;
      const list = State.getSettingsAudit();
      return { ok: true, data: { list: list.map(a => toServerSettings(a)) } };
    });

    reg('saveSettings', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin']);
      if (authErr) return authErr;
      const raw = payload.settings || payload;
      if (raw && Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_KTA_STATUS')) {
        const st = String(raw.PUBLIC_KTA_STATUS || '').trim().toUpperCase();
        if (!['BUKA', 'PENDING', 'TUTUP'].includes(st)) {
          return { ok: false, code: 'VALIDATION', error: 'Status pendaftaran KTA harus BUKA, PENDING, atau TUTUP.' };
        }
      }
      const clientObj = fromServerSettings(raw);
      const scope = payload.wilayah_id || clientObj.scope || 'DPP_PUSAT';
      const actor = (session && session.user && session.user.fullName) || 'Superadmin Nasional';
      const res = State.updateSettings(clientObj, actor, scope) || {};
      const diffs = Array.isArray(res.diffs) ? res.diffs : (Array.isArray(res) ? res : []);
      return {
        ok: true,
        data: {
          settings: toServerSettings(State.getSettings(scope)),
          changed_count: diffs.length,
          message: 'Pengaturan berhasil disimpan.'
        }
      };
    });

    reg('getPublicContent', (payload = {}) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const db = State.getDb();
      const slug = String(payload.wilayah || payload.slug || 'pusat').trim().toLowerCase();
      const wilayahList = Array.isArray(db.wilayah) ? db.wilayah : [];
      const wilayahRow = wilayahList.find(w =>
        String(w.slug || '').toLowerCase() === slug || String(w.code || '').toLowerCase() === slug
      ) || wilayahList.find(w => w.code === 'DPP_PUSAT') || { code: 'DPP_PUSAT', name: 'DPP Pusat (Nasional)', slug: 'pusat', address: '' };
      const wilayahId = wilayahRow.code || 'DPP_PUSAT';
      const allCms = (Array.isArray(db.cms) ? db.cms : []).filter(c => String(c.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED');
      let wartaList = allCms.filter(c => (c.tenantId || 'DPP_PUSAT') === wilayahId);
      if (wartaList.length === 0 && wilayahId !== 'DPP_PUSAT') {
        wartaList = allCms.filter(c => (c.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT');
      }
      return {
        ok: true,
        data: {
          wilayah: {
            id: wilayahId,
            nama: wilayahRow.name || 'DPP Pusat (Nasional)',
            slug: wilayahRow.slug || slug,
            alamat: wilayahRow.address || ''
          },
          warta_maklumat: wartaList.map(c => ({
            id: c.id,
            wilayah_id: c.tenantId || 'DPP_PUSAT',
            kategori: c.kategori,
            judul: c.judul,
            konten: c.konten || c.ringkasan || '',
            author: c.penulis || 'Sekretariat APII',
            updated_at: c.tanggal || '',
            status: c.status || 'PUBLISHED'
          })),
          public_config: State.getPublicControls()
        }
      };
    });

    DemoBackend.register('registerMember', (payload = {}) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const pubCfg = State.getPublicControls();
      if (pubCfg.kta_status === 'PENDING') {
        return { ok: false, code: 'REGISTRATION_PENDING', error: pubCfg.kta_message || 'Pendaftaran KTA sedang ditunda sementara.' };
      }
      if (pubCfg.kta_status === 'TUTUP') {
        return { ok: false, code: 'REGISTRATION_CLOSED', error: pubCfg.kta_message || 'Pendaftaran KTA saat ini ditutup.' };
      }
      if (payload.pdp_consent_accepted !== true) {
        return { ok: false, code: 'VALIDATION', error: 'Persetujuan Pelindungan Data Pribadi (UU PDP No. 27/2022) wajib dicentang sebelum mendaftar.' };
      }
      const nama = String(payload.nama || payload.namaLengkap || '').trim();
      const nik = String(payload.nik || '').replace(/\s+/g, '').trim();
      const noWa = String(payload.no_wa || payload.telepon || '').replace(/\D/g, '');
      if (!nama || nik.length < 16 || !noWa) {
        return { ok: false, code: 'VALIDATION', error: 'Nama lengkap, NIK 16 digit, dan nomor WhatsApp wajib diisi.' };
      }
      const db = State.getDb();
      if (!Array.isArray(db.anggota)) db.anggota = [];
      const masked = State.maskNik(nik);
      if (db.anggota.some(a => a.nikRaw === nik || a.nik === masked)) {
        return { ok: false, code: 'VALIDATION', error: 'NIK sudah terdaftar sebelumnya dalam sistem keanggotaan APII.' };
      }
      const wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
      const nowStr = State.formatWaktu(new Date());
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
        fotoUrl: State.createMonogramAvatar(nama, 'anggota_divisi'),
        ktpWatermarkUrl: payload.ktp_watermark_url || '#',
        pdpConsentAccepted: true,
        pdpConsentVersion: 'v1.0',
        pdpConsentAt: nowStr,
        kodeEtikVersi: 'APII-ETIK-2026-V1'
      };
      db.anggota.unshift(rec);
      State.saveDatabase();
      State.logAudit('REGISTER_MEMBER_PDP_CONSENT', 'Pendaftar', newId, { wilayah_id: wilayahId, pdp_consent_version: 'v1.0' });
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

    const verifyPublicDemoHandler = (payload = {}) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const pubCfg = State.getPublicControls();
      if (!pubCfg.show_verifikasi) {
        return { ok: false, code: 'FEATURE_DISABLED', error: 'Layanan verifikasi dokumen saat ini dinonaktifkan.' };
      }
      const token = String(payload.token || payload.id || '').trim();
      if (!token) {
        return { ok: false, code: 'VALIDATION', error: 'Token verifikasi tidak valid atau kosong.' };
      }
      const db = State.getDb();
      const kta = (db.anggota || []).find(a => a.nia === token || a.id === token);
      if (kta) {
        if (kta.status !== 'APPROVED') {
          return {
            ok: false,
            code: 'VALIDATION',
            error: 'KTA anggota belum disahkan Ketua (Status saat ini: MENUNGGU_PENGESAHAN).',
            data: { is_valid: false, tipe: 'KTA_ANGGOTA', id: kta.id, status: 'MENUNGGU_PENGESAHAN', raw_status: kta.status }
          };
        }
        return {
          ok: true,
          data: {
            is_valid: true,
            tipe: 'KTA_ANGGOTA',
            nia: kta.nia,
            nama: kta.namaLengkap,
            tingkat_lisensi: kta.tingkatLisensi,
            wilayah: kta.wilayah || kta.tenantId || 'DPP_PUSAT',
            tgl_terbit: kta.tglTerbit || '',
            tgl_kedaluwarsa: kta.tglKedaluwarsa || '',
            status: 'APPROVED',
            status_keaktifan: 'AKTIF RESMI',
            kode_etik: kta.kodeEtikVersi || 'v1'
          }
        };
      }
      const surat = (db.surat || []).find(s => s.nomorSurat === token || s.hashSha256 === token || s.id === token);
      if (surat) {
        const st = surat.status || surat.statusSignature || 'DRAFT';
        if (st !== 'APPROVED') {
          return {
            ok: false,
            code: 'VALIDATION',
            error: 'Dokumen belum disahkan atau menunggu pengesahan Ketua.',
            data: { is_valid: false, tipe: 'SURAT_DINAS', id: surat.id, nomor_surat: surat.nomorSurat, perihal: surat.perihal, status: 'MENUNGGU_PENGESAHAN', raw_status: st }
          };
        }
        return {
          ok: true,
          data: {
            is_valid: true,
            tipe: 'SURAT_DINAS',
            nomor_surat: surat.nomorSurat,
            jenis_surat: surat.jenis || 'SM',
            perihal: surat.perihal,
            penerbit: surat.tenantId || 'DPP_PUSAT',
            tanggal: surat.tanggalHijriah || surat.tanggalMasehi || '',
            penandatangan: surat.signedBy || '',
            status: 'APPROVED',
            hash_sha256: surat.hashSha256 || '',
            keabsahan: 'ASLI DAN TERCATAT DI ARSIP RESMI APII'
          }
        };
      }
      const muallaf = (db.muallaf || []).find(m => m.regNo === token || m.id === token);
      if (muallaf) {
        const mlfStatus = String(muallaf.status || 'APPROVED').toUpperCase();
        if (mlfStatus === 'REJECTED' || mlfStatus === 'REVOKED' || mlfStatus === 'DICABUT') {
          return {
            ok: false,
            code: 'VALIDATION',
            error: 'Piagam Ikrar Syahadat Muallaf tidak aktif atau dicabut.',
            data: { is_valid: false, tipe: 'PIAGAM_SYAHADAT', reg_no: muallaf.regNo || muallaf.id, status: 'DICABUT' }
          };
        }
        return {
          ok: true,
          data: {
            is_valid: true,
            tipe: 'PIAGAM_SYAHADAT',
            reg_no: muallaf.regNo || muallaf.id,
            nama_asli: muallaf.namaAsli || '',
            nama_hijrah: muallaf.namaHijrah || '',
            tgl_syahadat: muallaf.tglSyahadat || '',
            pembimbing: muallaf.pembimbing || '',
            status: 'APPROVED',
            keabsahan: 'SAH TERCATAT DI DIVISI DAKWAH APII'
          }
        };
      }
      const kas = ((db.kas && db.kas.transactions) || []).find(t => t.noVoucher === token || t.noKwitansi === token || t.id === token);
      if (kas) {
        if (kas.statusApproval !== 'APPROVED') {
          return {
            ok: false,
            code: 'VALIDATION',
            error: 'Bukti transaksi kas belum berstatus APPROVED.',
            data: { is_valid: false, tipe: 'KWITANSI_KAS', id: kas.id, no_voucher: kas.noVoucher, status: 'MENUNGGU_PENGESAHAN', raw_status: kas.statusApproval }
          };
        }
        return {
          ok: true,
          data: {
            is_valid: true,
            tipe: 'KWITANSI_KAS',
            no_voucher: kas.noVoucher,
            no_kwitansi: kas.noKwitansi || '',
            kantong_syariah: kas.kategori || 'INFAQ_DAKWAH',
            nominal: Number(kas.nominal) || 0,
            tanggal: kas.tanggal || '',
            keterangan: kas.keterangan || '',
            status: 'APPROVED',
            keabsahan: 'BUKTI KAS RESMI APII'
          }
        };
      }
      return { ok: false, code: 'NOT_FOUND', error: 'Nomor atau kode verifikasi tidak ditemukan.', data: { is_valid: false } };
    };
    reg('verifyPublic', verifyPublicDemoHandler);
    reg('verifyDocument', verifyPublicDemoHandler);

    const wilayahHandler = (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin']);
      if (authErr) return authErr;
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

    reg('getAuditLogs', (_payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin', 'pengawas', 'pembina'], true);
      if (authErr) return authErr;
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

    reg('getPublicContentList', (_payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, null, true);
      if (authErr) return authErr;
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
      const authErr = requireDemoAuth(session, ['superadmin']);
      if (authErr) return authErr;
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

    reg('listDriveFiles', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, null, true);
      if (authErr) return authErr;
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
            file_id: f.fileId || f.id,
            wilayah_id: f.tenantId || 'DPP_PUSAT',
            category: f.folder,
            folder: f.folder,
            name: f.nama,
            mime_type: f.mimeType || 'application/pdf',
            size: f.ukuran,
            size_bytes: Number(f.sizeBytes) || 0,
            uploaded_by: f.diunggahOleh,
            created_at: f.tanggal,
            uploaded_at: f.tanggal,
            url: f.url || '#',
            access: f.access || 'PRIVATE'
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

  function removeSessionsFromCache(idsOrTokens, matcher) {
    if (typeof State === 'undefined') return;
    const db = State.getDb();
    if (!Array.isArray(db.sessions)) return;
    const keySet = new Set(Array.isArray(idsOrTokens) ? idsOrTokens : (idsOrTokens ? [idsOrTokens] : []));
    db.sessions = db.sessions.filter((s) => {
      if (keySet.has(s.sessionId) || keySet.has(s.token)) return false;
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
    const idx = db.wilayah.findIndex(w => w.code === newW.code || (newW.id && w.id === newW.id));
    if (idx >= 0) db.wilayah[idx] = Object.assign({}, db.wilayah[idx], newW);
    else db.wilayah.push(newW);
    return newW;
  }

  function removeWilayahFromCache(codeOrId) {
    if (typeof State === 'undefined' || !codeOrId) return;
    const db = State.getDb();
    if (!Array.isArray(db.wilayah)) return;
    const key = String(codeOrId).toUpperCase().trim();
    db.wilayah = db.wilayah.filter(w => String(w.code || '').toUpperCase() !== key && String(w.id || '').toUpperCase() !== key);
  }

  function upsertCmsInCache(rawCms, fallbackItem) {
    if (typeof State === 'undefined') return null;
    const item = rawCms ? fromServerCms(rawCms) : fallbackItem;
    if (!item) return null;
    const db = State.getDb();
    if (!Array.isArray(db.cms)) db.cms = [];
    const idx = db.cms.findIndex(c => c.id === item.id);
    if (idx >= 0) db.cms[idx] = Object.assign({}, db.cms[idx], item);
    else db.cms.unshift(item);
    return item;
  }

  function removeCmsFromCache(cmsId) {
    if (typeof State === 'undefined' || !cmsId) return;
    const db = State.getDb();
    if (!Array.isArray(db.cms)) return;
    db.cms = db.cms.filter(c => c.id !== cmsId);
  }

  function upsertDriveFileInCache(rawFile, fallbackMeta) {
    if (typeof State === 'undefined') return null;
    const adapted = rawFile ? fromServerDriveFile(rawFile) : fallbackMeta;
    if (!adapted) return null;
    const db = State.getDb();
    if (!Array.isArray(db.drive)) db.drive = [];
    const idx = db.drive.findIndex(f => (f.fileId || f.id) === (adapted.fileId || adapted.id));
    if (idx >= 0) db.drive[idx] = Object.assign({}, db.drive[idx], adapted);
    else db.drive.unshift(adapted);
    if (typeof State.computeDriveQuota === 'function') {
      db.driveQuota = State.computeDriveQuota(db);
    }
    return adapted;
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
    removeWilayahFromCache,
    upsertCmsInCache,
    removeCmsFromCache,
    upsertDriveFileInCache
  };
})();

if (typeof window !== 'undefined') {
  window.SistemModule = SistemModule;
}
