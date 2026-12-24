/**
 * SIAP APII Enterprise v3.2.0 - Module: Sistem, IAM, Sessions, Deadlock, Settings, Wilayah, Mini-CMS & Drive Vault
 * Provides snake_case <-> camelCase adapters, role-aware parallel Repo loaders,
 * and DemoBackend handlers for local demo simulation.
 */
const SistemModule = (() => {
  function validateModuleLayoutInput(rawValue, targetScope) {
    let rows = rawValue;
    if (typeof rows === 'string') {
      if (rows.length > 48000) return { ok: false, error: 'Konfigurasi modul melebihi batas ukuran.' };
      try { rows = JSON.parse(rows); } catch (_e) { rows = null; }
    }
    if (rows && !Array.isArray(rows) && Array.isArray(rows.modules)) rows = rows.modules;
    const catalog = Array.isArray(window.PublicModuleCatalog) ? window.PublicModuleCatalog : [];
    const ids = catalog.map(item => item.id);
    if (!Array.isArray(rows) || rows.length !== 34 || ids.length !== 34 || new Set(rows.map(item => item && String(item.id))).size !== 34 || ids.some(id => !rows.some(item => item && String(item.id) === id))) {
      return { ok: false, error: 'Konfigurasi harus memuat 34 modul unik.' };
    }
    const allowedSources = String(targetScope || 'DPP_PUSAT') === 'DPP_PUSAT' ? ['tenant', 'follow_dpp', 'combined', 'locked'] : ['tenant', 'follow_dpp', 'combined'];
    const allowedLayouts = ['standard', 'feature', 'cards', 'list'];
    const allowedAfter = ['beranda', 'profil', 'peta', 'warta', 'agenda', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
    const repeatableIds = new Set(catalog.filter(item => item.repeatable).map(item => item.id));
    const orders = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object' || !allowedSources.includes(String(row.source || 'tenant')) || !allowedLayouts.includes(String(row.layout || 'standard')) || !allowedAfter.includes(String(row.after || 'kontak'))) return { ok: false, error: 'Sumber, tata letak, atau posisi modul tidak dikenal.' };
      const order = Number(row.order);
      if (!Number.isInteger(order) || order < 0 || order > 33) return { ok: false, error: 'Urutan modul harus berupa angka 0–33.' };
      orders.push(order);
      const title = String(row.title || '');
      const body = String(row.body || '');
      const alt = String(row.image_alt || '');
      const image = String(row.image_url || '').trim();
      if (title.length > 140 || body.length > 1200 || alt.length > 200 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(title + body + alt)) return { ok: false, error: 'Teks modul terlalu panjang atau memuat karakter kontrol.' };
      const localSafe = /^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(image) && !/(^|\/)\.\.(?:\/|$)/.test(image) && !image.startsWith('//');
      let httpsSafe = false;
      try { const parsed = new URL(image); httpsSafe = parsed.protocol === 'https:' && !parsed.username && !parsed.password; } catch (_e) {}
      if (image.length > 1000 || (image && !localSafe && !httpsSafe)) return { ok: false, error: 'Foto modul harus memakai URL HTTPS atau path lokal aman.' };
      const items = row.items === undefined || row.items === null ? [] : row.items;
      if (!Array.isArray(items) || (!repeatableIds.has(String(row.id)) && items.length) || items.length > 8) return { ok: false, error: 'Modul berulang hanya mendukung paling banyak 8 rekaman.' };
      for (const entry of items) {
        if (!entry || typeof entry !== 'object') return { ok: false, error: 'Format rekaman modul tidak valid.' };
        const itemTitle = String(entry.title || '');
        const itemBody = String(entry.body || '');
        const itemAlt = String(entry.image_alt || entry.alt || '');
        const mediaUrl = String(entry.media_url || entry.image_url || '').trim();
        let mediaLocalSafe = /^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(mediaUrl) && !/(^|\/)\.\.(?:\/|$)/.test(mediaUrl) && !mediaUrl.startsWith('//');
        let mediaHttpsSafe = false;
        try { const parsed = new URL(mediaUrl); mediaHttpsSafe = parsed.protocol === 'https:' && !parsed.username && !parsed.password; } catch (_e) {}
        if (!itemTitle.trim() || itemTitle.length > 140 || itemBody.length > 1200 || itemAlt.length > 200 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(itemTitle + itemBody + itemAlt) || mediaUrl.length > 1000 || (mediaUrl && !mediaLocalSafe && !mediaHttpsSafe)) return { ok: false, error: 'Judul, teks, atau media rekaman tidak valid.' };
      }
    }
    if (new Set(orders).size !== 34) return { ok: false, error: 'Urutan modul harus unik dari 0 sampai 33.' };
    return { ok: true, rows };
  }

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
    const rawKey = a.key || a.setting_key || '';
    const tenantMatch = String(rawKey).match(/^TENANT:([^:]+):(.+)$/i);
    const localTenantMatch = String(rawKey).match(/^(DPP_PUSAT|DPW_[A-Z0-9_]+)_(PUBLIC_MODULE_LAYOUT|PUBLIC_BRANDING)$/i);
    return {
      id: a.id || '',
      key: tenantMatch ? tenantMatch[2] : (localTenantMatch ? localTenantMatch[2] : rawKey),
      wilayahId: a.wilayah_id || a.wilayahId || (tenantMatch ? tenantMatch[1] : (localTenantMatch ? localTenantMatch[1] : 'DPP_PUSAT')),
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
    PUBLIC_SHOW_DONASI: { field: 'show_donasi', def: true },
    PUBLIC_SHOW_TRANSPARANSI: { field: 'show_transparansi', def: true },
    PUBLIC_SHOW_DAFTAR: { field: 'show_daftar', def: true },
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

    // Apply legacy settings before merging with cached defaults from a newer portal.
    if (pcPatch.show_infaq !== undefined) {
      if (pcPatch.show_donasi === undefined) pcPatch.show_donasi = pcPatch.show_infaq;
      if (pcPatch.show_transparansi === undefined) pcPatch.show_transparansi = pcPatch.show_infaq;
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_KTA_STATUS')) {
      hasPublicKeys = true;
      const st = String(raw.PUBLIC_KTA_STATUS || 'BUKA').trim().toUpperCase();
      pcPatch.kta_status = ['BUKA', 'PENDING', 'TUTUP'].includes(st) ? st : 'BUKA';
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_KTA_MESSAGE')) {
      hasPublicKeys = true;
      pcPatch.kta_message = String(raw.PUBLIC_KTA_MESSAGE || '').trim();
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_SITE_STATUS')) {
      hasPublicKeys = true;
      const status = String(raw.PUBLIC_SITE_STATUS || 'ACTIVE').trim().toUpperCase();
      pcPatch.site_status = ['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].includes(status) ? status : 'ACTIVE';
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_SITE_STATUS_MESSAGE')) {
      hasPublicKeys = true;
      pcPatch.site_status_message = String(raw.PUBLIC_SITE_STATUS_MESSAGE || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 240);
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_SECTION_COPY')) {
      hasPublicKeys = true;
      pcPatch.section_copy = parseSectionCopySafe(raw.PUBLIC_SECTION_COPY);
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_SECTION_ORDER')) {
      hasPublicKeys = true;
      pcPatch.section_order = raw.PUBLIC_SECTION_ORDER;
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_MODULE_LAYOUT')) {
      hasPublicKeys = true;
      pcPatch.module_layout = raw.PUBLIC_MODULE_LAYOUT;
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_MODULE_LAYOUT_DRAFT')) {
      hasPublicKeys = true;
      pcPatch.module_layout_draft = raw.PUBLIC_MODULE_LAYOUT_DRAFT;
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_BRANDING')) {
      hasPublicKeys = true;
      let branding = raw.PUBLIC_BRANDING;
      if (typeof branding === 'string') {
        try { branding = JSON.parse(branding); } catch (_e) { branding = {}; }
      }
      pcPatch.branding = branding && typeof branding === 'object' && !Array.isArray(branding) ? branding : {};
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_BRANDING_DRAFT')) {
      hasPublicKeys = true;
      let brandingDraft = raw.PUBLIC_BRANDING_DRAFT;
      if (typeof brandingDraft === 'string') {
        try { brandingDraft = JSON.parse(brandingDraft); } catch (_e) { brandingDraft = {}; }
      }
      pcPatch.branding_draft = brandingDraft && typeof brandingDraft === 'object' && !Array.isArray(brandingDraft) ? brandingDraft : {};
    }

    if (hasPublicKeys) {
      out.publicControls = (typeof State !== 'undefined' && typeof State.normalizePublicControls === 'function')
        ? State.normalizePublicControls(Object.assign({}, (typeof State.getPublicControls === 'function' ? State.getPublicControls('DPP_PUSAT') : {}), pcPatch))
        : pcPatch;
    }

    if (raw.tenants && typeof raw.tenants === 'object' && !Array.isArray(raw.tenants)) {
      Object.keys(raw.tenants).forEach((tenantCode) => {
        const tenantRaw = raw.tenants[tenantCode];
        if (!tenantRaw || typeof tenantRaw !== 'object') return;
        const tenantPatch = {};
        let tenantHasPublicKeys = false;
        Object.keys(PUBLIC_BOOL_KEY_MAP).forEach((pubKey) => {
          if (!Object.prototype.hasOwnProperty.call(tenantRaw, pubKey)) return;
          tenantHasPublicKeys = true;
          const meta = PUBLIC_BOOL_KEY_MAP[pubKey];
          tenantPatch[meta.field] = parseBoolFlag(tenantRaw[pubKey], meta.def);
        });
        if (tenantPatch.show_infaq !== undefined) {
          if (tenantPatch.show_donasi === undefined) tenantPatch.show_donasi = tenantPatch.show_infaq;
          if (tenantPatch.show_transparansi === undefined) tenantPatch.show_transparansi = tenantPatch.show_infaq;
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_KTA_STATUS')) {
          tenantHasPublicKeys = true;
          const status = String(tenantRaw.PUBLIC_KTA_STATUS || 'BUKA').trim().toUpperCase();
          tenantPatch.kta_status = ['BUKA', 'PENDING', 'TUTUP'].includes(status) ? status : 'BUKA';
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_KTA_MESSAGE')) {
          tenantHasPublicKeys = true;
          tenantPatch.kta_message = String(tenantRaw.PUBLIC_KTA_MESSAGE || '').trim();
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_SITE_STATUS')) {
          tenantHasPublicKeys = true;
          const status = String(tenantRaw.PUBLIC_SITE_STATUS || 'ACTIVE').trim().toUpperCase();
          tenantPatch.site_status = ['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].includes(status) ? status : 'ACTIVE';
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_SITE_STATUS_MESSAGE')) {
          tenantHasPublicKeys = true;
          tenantPatch.site_status_message = String(tenantRaw.PUBLIC_SITE_STATUS_MESSAGE || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 240);
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_SECTION_COPY')) {
          tenantHasPublicKeys = true;
          tenantPatch.section_copy = parseSectionCopySafe(tenantRaw.PUBLIC_SECTION_COPY);
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_SECTION_ORDER')) {
          tenantHasPublicKeys = true;
          tenantPatch.section_order = tenantRaw.PUBLIC_SECTION_ORDER;
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_MODULE_LAYOUT')) {
          tenantHasPublicKeys = true;
          tenantPatch.module_layout = tenantRaw.PUBLIC_MODULE_LAYOUT;
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_MODULE_LAYOUT_DRAFT')) {
          tenantHasPublicKeys = true;
          tenantPatch.module_layout_draft = tenantRaw.PUBLIC_MODULE_LAYOUT_DRAFT;
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_BRANDING')) {
          tenantHasPublicKeys = true;
          let branding = tenantRaw.PUBLIC_BRANDING;
          if (typeof branding === 'string') {
            try { branding = JSON.parse(branding); } catch (_e) { branding = {}; }
          }
          tenantPatch.branding = branding && typeof branding === 'object' && !Array.isArray(branding) ? branding : {};
        }
        if (Object.prototype.hasOwnProperty.call(tenantRaw, 'PUBLIC_BRANDING_DRAFT')) {
          tenantHasPublicKeys = true;
          let brandingDraft = tenantRaw.PUBLIC_BRANDING_DRAFT;
          if (typeof brandingDraft === 'string') {
            try { brandingDraft = JSON.parse(brandingDraft); } catch (_e) { brandingDraft = {}; }
          }
          tenantPatch.branding_draft = brandingDraft && typeof brandingDraft === 'object' && !Array.isArray(brandingDraft) ? brandingDraft : {};
        }
        if (!tenantHasPublicKeys) return;
        const currentTenant = out.tenants[tenantCode] || {};
        const previousControls = typeof State !== 'undefined' && typeof State.getPublicControls === 'function'
          ? State.getPublicControls(tenantCode)
          : {};
        currentTenant.publicControls = (typeof State !== 'undefined' && typeof State.normalizePublicControls === 'function')
          ? State.normalizePublicControls(Object.assign({}, previousControls, tenantPatch, {
              section_copy: Object.assign({}, previousControls.section_copy || {}, tenantPatch.section_copy || {})
            }))
          : tenantPatch;
        out.tenants[tenantCode] = currentTenant;
      });
    }
    return out;
  }

  function toServerSettings(clientObj) {
    if (!clientObj || typeof clientObj !== 'object') return {};
    const out = (typeof Adapters !== 'undefined' && typeof Adapters.toSnakeCase === 'function')
      ? mapSettingsTree(clientObj, obj => Adapters.toSnakeCase(obj))
      : Object.assign({}, clientObj);

    const controls = clientObj.publicControls || clientObj.public_controls || clientObj.public_config;
    const pc = controls && typeof State !== 'undefined' && typeof State.normalizePublicControls === 'function'
      ? State.normalizePublicControls(controls) : controls;
    if (pc && typeof pc === 'object') {
      Object.keys(PUBLIC_BOOL_KEY_MAP).forEach((pubKey) => {
        const meta = PUBLIC_BOOL_KEY_MAP[pubKey];
        const val = pc[meta.field] !== undefined ? Boolean(pc[meta.field]) : meta.def;
        out[pubKey] = val ? 'TRUE' : 'FALSE';
      });
      const rawStatus = String(pc.kta_status || 'BUKA').trim().toUpperCase();
      out.PUBLIC_KTA_STATUS = ['BUKA', 'PENDING', 'TUTUP'].includes(rawStatus) ? rawStatus : 'BUKA';
      out.PUBLIC_KTA_MESSAGE = String(pc.kta_message || '').trim();
      out.PUBLIC_SITE_STATUS = String(pc.site_status || 'ACTIVE').trim().toUpperCase();
      out.PUBLIC_SITE_STATUS_MESSAGE = String(pc.site_status_message || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 240);
      out.PUBLIC_SECTION_COPY = JSON.stringify(parseSectionCopySafe(pc.section_copy));
      out.PUBLIC_SECTION_ORDER = JSON.stringify(Array.isArray(pc.section_order) ? pc.section_order : []);
      out.PUBLIC_MODULE_LAYOUT = JSON.stringify(Array.isArray(pc.module_layout) ? pc.module_layout : []);
      if (Array.isArray(pc.module_layout_draft) && pc.module_layout_draft.length) out.PUBLIC_MODULE_LAYOUT_DRAFT = JSON.stringify(pc.module_layout_draft);
      out.PUBLIC_BRANDING = JSON.stringify(pc.branding && typeof pc.branding === 'object' ? pc.branding : {});
      if (pc.branding_draft && typeof pc.branding_draft === 'object') out.PUBLIC_BRANDING_DRAFT = JSON.stringify(pc.branding_draft);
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
    if (Object.prototype.hasOwnProperty.call(clientObj, 'PUBLIC_MODULE_LAYOUT')) {
      let layout = clientObj.PUBLIC_MODULE_LAYOUT;
      if (typeof layout === 'string') { try { layout = JSON.parse(layout); } catch (_e) { layout = []; } }
      out.PUBLIC_MODULE_LAYOUT = JSON.stringify(Array.isArray(layout) ? layout : (layout && Array.isArray(layout.modules) ? layout : []));
    }
    if (Object.prototype.hasOwnProperty.call(clientObj, 'PUBLIC_MODULE_LAYOUT_DRAFT')) {
      let layoutDraft = clientObj.PUBLIC_MODULE_LAYOUT_DRAFT;
      if (typeof layoutDraft === 'string') { try { layoutDraft = JSON.parse(layoutDraft); } catch (_e) { layoutDraft = []; } }
      out.PUBLIC_MODULE_LAYOUT_DRAFT = JSON.stringify(Array.isArray(layoutDraft) ? layoutDraft : (layoutDraft && Array.isArray(layoutDraft.modules) ? layoutDraft : []));
    }
    if (Object.prototype.hasOwnProperty.call(clientObj, 'PUBLIC_BRANDING')) {
      const branding = clientObj.PUBLIC_BRANDING;
      out.PUBLIC_BRANDING = typeof branding === 'string' ? branding : JSON.stringify(branding || {});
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
    if (converted.tenants && typeof converted.tenants === 'object') {
      // Server settings are authoritative. Replacing this snapshot clears stale
      // tenant overrides removed on the server, restoring DPP fallback behavior.
      db.settings.tenants = Object.keys(converted.tenants).reduce((tenants, k) => {
        const entry = Object.assign({}, converted.tenants[k]);
        delete entry.tenants;
        tenants[k] = entry;
        return tenants;
      }, {});
    } else if (!db.settings.tenants) {
      db.settings.tenants = {};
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
            call(role === 'superadmin' ? 'getWilayahRegistry' : 'getWilayahList', {}).then((res) => {
              if (!isDemoMode() && res.ok && res.data && Array.isArray(res.data.list)) {
                db.wilayah = res.data.list.map(w => (
                  typeof Adapters !== 'undefined' && typeof Adapters.normalizeWilayah === 'function'
                    ? Adapters.normalizeWilayah(w)
                    : w
                ));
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

          const canReadPublicContent = role === 'superadmin' || role === 'sekretaris'
            || (role === 'ketua_divisi' && String((user && user.divisi) || '').toLowerCase() === 'humas');
          if (canReadPublicContent) {
            tasks.push(call('getPublicContentList', { wilayah_id: tenant }).then((res) => {
              if (res.ok && res.data && Array.isArray(res.data.list)) {
                db.cms = res.data.list.map(fromServerCms);
              }
              return res;
            }));
          }

          if (['superadmin', 'pengawas', 'pembina'].includes(role)) {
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

    reg('getPublicBrandingSettings', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin', 'ketua_divisi'], true);
      if (authErr) return authErr;
      const user = session && session.user || {};
      const isHumas = user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
      if (user.role !== 'superadmin' && !isHumas) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin atau Ketua Divisi Humas yang dapat melihat pengaturan identitas.' };
      const scope = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT');
      if (user.role !== 'superadmin' && scope !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda hanya dapat melihat identitas wilayah tugas.' };
      const controls = State.getPublicControls(scope) || {};
      const database = State.getDb();
      const tenantPublicControls = database.settings && database.settings.tenants && database.settings.tenants[scope] && database.settings.tenants[scope].publicControls;
      const nationalControls = State.getPublicControls('DPP_PUSAT') || {};
      const raw = {
        PUBLIC_BRANDING: JSON.stringify(controls.branding || {}),
        PUBLIC_BRANDING_DRAFT: JSON.stringify(controls.branding_draft || {}),
        PUBLIC_SECTION_ORDER: JSON.stringify((tenantPublicControls && tenantPublicControls.section_order) || nationalControls.section_order || controls.section_order || []),
        PUBLIC_MODULE_LAYOUT: JSON.stringify(controls.module_layout || []),
        PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(controls.module_layout_draft || []),
        PUBLIC_SITE_STATUS: controls.site_status || 'ACTIVE',
        PUBLIC_SITE_STATUS_MESSAGE: controls.site_status_message || ''
      };
      Object.keys(PUBLIC_BOOL_KEY_MAP).forEach((key) => {
        const meta = PUBLIC_BOOL_KEY_MAP[key];
        raw[key] = controls[meta.field] ? 'TRUE' : 'FALSE';
      });
      const settings = { tenants: {} };
      settings.tenants[scope] = raw;
      return { ok: true, data: { wilayah_id: scope, settings } };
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
      const authErr = requireDemoAuth(session, ['superadmin', 'ketua_divisi']);
      if (authErr) return authErr;
      const raw = payload.settings || payload;
      const user = session && session.user || {};
      const isHumasEditor = user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas';
      if (user.role !== 'superadmin') {
        const keys = Object.keys(raw || {}).map(key => String(key).trim().toUpperCase());
        const allowedHumasKeys = ['PUBLIC_BRANDING_DRAFT', 'PUBLIC_SECTION_ORDER', 'PUBLIC_MODULE_LAYOUT_DRAFT', ...Object.keys(PUBLIC_BOOL_KEY_MAP)];
        if (!isHumasEditor || !keys.length || keys.some(key => !allowedHumasKeys.includes(key))) {
          return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Ketua Divisi Humas hanya dapat mengatur fitur publik, urutan beranda, dan mengirim draf identitas wilayahnya.' };
        }
      }
      if (raw && Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_KTA_STATUS')) {
        const st = String(raw.PUBLIC_KTA_STATUS || '').trim().toUpperCase();
        if (!['BUKA', 'PENDING', 'TUTUP'].includes(st)) {
          return { ok: false, code: 'VALIDATION', error: 'Status pendaftaran KTA harus BUKA, PENDING, atau TUTUP.' };
        }
      }
      if (raw && Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_SITE_STATUS')) {
        if (user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin DPP yang dapat mengubah status situs publik.' };
        const st = String(raw.PUBLIC_SITE_STATUS || '').trim().toUpperCase();
        if (!['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].includes(st)) return { ok: false, code: 'VALIDATION', error: 'Status situs publik tidak valid.' };
      }
      if (raw && Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_MODULE_LAYOUT')) {
        if (isHumasEditor) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Humas harus mengirim modul sebagai draf untuk ditinjau Superadmin.' };
        const targetScope = String(payload.wilayah_id || 'DPP_PUSAT');
        const moduleResult = validateModuleLayoutInput(raw.PUBLIC_MODULE_LAYOUT, targetScope);
        if (!moduleResult.ok) return { ok: false, code: 'VALIDATION', error: moduleResult.error };
        if (targetScope !== 'DPP_PUSAT') {
          const dppModules = new Map((State.getPublicControls('DPP_PUSAT').module_layout || []).map(item => [item.id, item]));
          if (moduleResult.rows.some(item => item.visible === true && !(dppModules.get(String(item.id)) || {}).visible)) return { ok: false, code: 'FEATURE_LOCKED_BY_DPP', error: 'Modul yang dinonaktifkan DPP tidak dapat diaktifkan dari wilayah.' };
        }
      }
      if (raw && Object.prototype.hasOwnProperty.call(raw, 'PUBLIC_MODULE_LAYOUT_DRAFT') && raw.PUBLIC_MODULE_LAYOUT_DRAFT) {
        const targetScope = String(payload.wilayah_id || 'DPP_PUSAT');
        const draftResult = validateModuleLayoutInput(raw.PUBLIC_MODULE_LAYOUT_DRAFT, targetScope);
        if (!draftResult.ok) return { ok: false, code: 'VALIDATION', error: draftResult.error };
        if (isHumasEditor) {
          if (draftResult.rows.some(item => String(item.source || '') === 'locked')) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Ketua Divisi Humas tidak dapat mengunci modul nasional.' };
          if (targetScope !== 'DPP_PUSAT') {
            const dppModules = new Map((State.getPublicControls('DPP_PUSAT').module_layout || []).map(item => [item.id, item]));
            if (draftResult.rows.some(item => item.visible === true && !(dppModules.get(String(item.id)) || {}).visible)) return { ok: false, code: 'FEATURE_LOCKED_BY_DPP', error: 'Modul yang dinonaktifkan DPP tidak dapat diaktifkan dari wilayah.' };
          }
        } else if (targetScope !== 'DPP_PUSAT') {
          const dppModules = new Map((State.getPublicControls('DPP_PUSAT').module_layout || []).map(item => [item.id, item]));
          if (draftResult.rows.some(item => item.visible === true && !(dppModules.get(String(item.id)) || {}).visible)) return { ok: false, code: 'FEATURE_LOCKED_BY_DPP', error: 'Modul yang dinonaktifkan DPP tidak dapat diaktifkan dari wilayah.' };
        }
      }
      const clientObj = fromServerSettings(raw);
      const scope = payload.wilayah_id || clientObj.scope || 'DPP_PUSAT';
      if (user.role !== 'superadmin' && String(scope) !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda hanya dapat mengubah draf identitas wilayah tugas.' };
      if (isHumasEditor) {
        const dppControls = State.getPublicControls('DPP_PUSAT') || {};
        for (const key of Object.keys(raw || {})) {
          const upperKey = String(key).trim().toUpperCase();
          const meta = PUBLIC_BOOL_KEY_MAP[upperKey];
          if (!meta) continue;
          const requested = parseBoolFlag(raw[key], meta.def);
          if (requested && !dppControls[meta.field]) return { ok: false, code: 'FEATURE_LOCKED_BY_DPP', error: 'Fitur ini dinonaktifkan oleh DPP dan tidak dapat diaktifkan dari wilayah.' };
        }
      }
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
      );
      if (!wilayahRow || wilayahRow.isActive === false) return { ok: false, code: 'NOT_FOUND', error: 'Wilayah tidak aktif atau tidak ditemukan.' };
      const wilayahId = wilayahRow.code || 'DPP_PUSAT';
      const controls = State.getPublicControls(wilayahId);
      const nationalControls = State.getPublicControls('DPP_PUSAT');
      controls.branding = Object.assign({}, nationalControls.branding || {}, controls.branding || {});
      const siteActive = controls.site_status === 'ACTIVE';
      const allCms = siteActive && controls.show_warta && Array.isArray(db.cms) ? db.cms.filter(c =>
        DemoBackend.isEditorialVisible(c) &&
        String(c.kategori || '').trim().toUpperCase() !== 'AGENDA'
      ) : [];
      const distributions = Array.isArray(db.cmsDistributions) ? db.cmsDistributions : [];
      const localWarta = allCms.filter(c => (c.tenantId || 'DPP_PUSAT') === wilayahId);
      const sharedWarta = !siteActive || !controls.show_warta || wilayahId === 'DPP_PUSAT' ? [] : distributions.filter(d => d.status === 'ACTIVE' && d.sourceWilayahId === 'DPP_PUSAT' && d.targetWilayahId === wilayahId).map(d => {
        const item = (db.cms || []).find(c => c.id === d.contentId && (c.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT' && String(c.kategori || '').toUpperCase() !== 'AGENDA' && DemoBackend.isEditorialVisible(c));
        return item ? Object.assign({}, item, { shared_readonly: true, source_wilayah_id: 'DPP_PUSAT', distribution_id: d.id }) : null;
      }).filter(Boolean);
      const wartaList = localWarta.concat(sharedWarta);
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
            status: c.status || 'PUBLISHED',
            publish_at: c.publish_at || '',
            expire_at: c.expire_at || '',
            timezone: c.timezone || 'Asia/Jakarta',
            shared_readonly: Boolean(c.shared_readonly),
            source_wilayah_id: c.source_wilayah_id || '',
            distribution_id: c.distribution_id || ''
          })),
          public_config: controls
        }
      };
    });

    DemoBackend.register('registerMember', (payload = {}) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const pubCfg = State.getPublicControls(payload.wilayah_id || 'DPP_PUSAT');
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
      const token = String(payload.token || payload.id || '').trim();
      if (!token) {
        return { ok: false, code: 'VALIDATION', error: 'Token verifikasi tidak valid atau kosong.' };
      }
      const db = State.getDb();
      const kta = (db.anggota || []).find(a => a.nia === token || a.id === token);
      if (kta) {
        if (!State.getPublicControls(kta.tenantId || kta.wilayahId || 'DPP_PUSAT').show_verifikasi) {
          return { ok: false, code: 'FEATURE_DISABLED', error: 'Layanan verifikasi dokumen wilayah ini sedang tidak tersedia.' };
        }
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
      return { ok: true, data: { wilayah: res.wilayah, message: 'Draf DPW disimpan.' } };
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
      const user = session && session.user;
      if (!(user && (user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas')))) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Publikasi hanya tersedia bagi Superadmin, Sekretaris, atau Ketua Divisi Humas.' };
      }
      const target = String((_payload && _payload.wilayah_id) || (user && user.tenantId) || 'DPP_PUSAT');
      if (user.role !== 'superadmin' && target !== String(user.tenantId || 'DPP_PUSAT')) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Editor hanya dapat membuka konten wilayah tugasnya.' };
      }
      const db = State.getDb();
      if (!Array.isArray(db.cmsDistributions)) db.cmsDistributions = [];
      const list = (db.cms || []).filter(c => (user.role === 'superadmin' && target === 'ALL' || String(c.tenantId || 'DPP_PUSAT') === target) && (user.role === 'superadmin' || ['WARTA', 'AGENDA'].includes(String(c.kategori || '').toUpperCase()))).map(c => {
        const dto = Object.assign({}, c);
        const reviewOwnerUser = (db.users || []).find(row => String(row.username || row.userName || '') === String(c.review_owner || ''));
        const reviewOwnerActive = Boolean(reviewOwnerUser && String(reviewOwnerUser.isActive === undefined ? reviewOwnerUser.is_active : reviewOwnerUser.isActive).toUpperCase() !== 'FALSE');
        const reviewDue = Boolean(c.review_at && Date.parse(c.review_at) <= Date.now());
        dto.review_due = reviewDue;
        dto.review_task_for_you = reviewDue && (String(c.review_owner || '') === String(user.username || '') || user.role === 'superadmin' || (!reviewOwnerActive && ['sekretaris', 'ketua_divisi'].includes(user.role)));
        dto.review_handoff_needed = reviewDue && !reviewOwnerActive;
        if (String(c.kategori || '').toUpperCase() === 'AGENDA') {
          const agendaConfig = (db.agendaRegistration || []).find(row => row.agendaId === c.id);
          dto.registration_settings = agendaConfig ? { capacity: Number(agendaConfig.capacity) || 0, waitlist_capacity: Number(agendaConfig.waitlistCapacity) || 0, registration_closes_at: agendaConfig.closesAt || '', promotion_window_hours: Number(agendaConfig.promotionWindowHours) || 24 } : { capacity: 0, waitlist_capacity: 0, registration_closes_at: '', promotion_window_hours: 24 };
        }
        if (user.role === 'superadmin' && target === 'DPP_PUSAT' && String(c.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT') dto.distribution_targets = db.cmsDistributions.filter(d => d.contentId === c.id).map(d => ({ distribution_id: d.id, content_id: d.contentId, source_wilayah_id: d.sourceWilayahId, target_wilayah_id: d.targetWilayahId, status: d.status, reason: d.reason, approved_by: d.approvedBy, approved_at: d.approvedAt, withdrawn_by: d.withdrawnBy, withdrawn_at: d.withdrawnAt }));
        return dto;
      });
      if (target !== 'DPP_PUSAT' && target !== 'ALL') {
        db.cmsDistributions.filter(d => d.status === 'ACTIVE' && d.sourceWilayahId === 'DPP_PUSAT' && d.targetWilayahId === target).forEach(d => {
          const c = (db.cms || []).find(row => row.id === d.contentId && String(row.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT' && ['WARTA', 'AGENDA'].includes(String(row.kategori || '').toUpperCase()) && DemoBackend.isEditorialVisible(row));
          if (c && !list.some(row => row.id === c.id)) list.push(Object.assign({}, c, { shared_readonly: true, source_wilayah_id: 'DPP_PUSAT', distribution_id: d.id }));
        });
      }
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
            status: c.status || 'PUBLISHED',
            publish_at: c.publish_at || '',
            expire_at: c.expire_at || '',
            review_at: c.review_at || '',
            review_owner: c.review_owner || '',
            review_cycle: Number(c.review_cycle) || 0,
            review_due: Boolean(c.review_due),
            review_task_for_you: Boolean(c.review_task_for_you),
            review_handoff_needed: Boolean(c.review_handoff_needed),
            timezone: c.timezone || 'Asia/Jakarta',
            shared_readonly: Boolean(c.shared_readonly),
            source_wilayah_id: c.source_wilayah_id || '',
            distribution_id: c.distribution_id || '',
            distribution_targets: c.distribution_targets || []
          }))
        }
      };
    });

    reg('acknowledgeEditorialReview', (payload = {}, session) => {
      const user = session && session.user;
      if (!user || !(user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas'))) return { ok: false, code: user ? 'FORBIDDEN_ROLE' : 'AUTH_EXPIRED', error: 'Tinjauan konten hanya tersedia bagi pengurus publikasi.' };
      const db = State.getDb();
      const item = (db.cms || []).find(row => String(row.id) === String(payload.content_id || ''));
      if (!item) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
      if (user.role !== 'superadmin' && String(item.tenantId || 'DPP_PUSAT') !== String(user.tenantId || 'DPP_PUSAT')) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
      if (!item.review_at || Date.parse(item.review_at) > Date.now()) return { ok: false, code: 'REVIEW_NOT_DUE', error: 'Konten belum masuk waktu tinjau.' };
      const ownerUser = (db.users || []).find(row => String(row.username || row.userName || '') === String(item.review_owner || ''));
      const ownerActive = Boolean(ownerUser && String(ownerUser.isActive === undefined ? ownerUser.is_active : ownerUser.isActive).toUpperCase() !== 'FALSE');
      const manager = user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas');
      if (ownerActive && item.review_owner !== user.username && user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_REVIEW_OWNER', error: 'Pengingat ini ditugaskan kepada pengurus lain.' };
      if (!ownerActive && !manager) return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Tinjauan perlu dialihkan kepada pengurus publikasi aktif.' };
      const nextAt = String(payload.next_review_at || '').trim();
      const nextMs = nextAt ? Date.parse(nextAt) : NaN;
      if (nextAt && (!Number.isFinite(nextMs) || nextMs <= Date.now())) return { ok: false, code: 'VALIDATION', error: 'Jadwal tinjau berikutnya harus berada di masa depan.' };
      item.review_at = nextAt ? new Date(nextMs).toISOString() : '';
      item.review_owner = nextAt ? String(user.username || user.fullName || '') : '';
      item.review_cycle = nextAt ? (Number(item.review_cycle) || 1) + 1 : 0;
      State.saveDatabase();
      State.logAudit('ACKNOWLEDGE_EDITORIAL_REVIEW', 'EditorialCMS', item.id, { next_review_at: item.review_at, next_owner: item.review_owner });
      return { ok: true, data: { content_id: item.id, review_at: item.review_at, review_cycle: item.review_cycle, message: item.review_at ? 'Tinjauan dicatat; pengingat berikutnya dijadwalkan.' : 'Tinjauan selesai dan pengingat berikutnya dihentikan.' } };
    });

    reg('getPublicContentDistribution', (payload = {}, session) => {
      const authErr = requireDemoAuth(session, ['superadmin'], true);
      if (authErr) return authErr;
      const db = State.getDb();
      const contentId = String(payload.content_id || '');
      const content = (db.cms || []).find(c => c.id === contentId && String(c.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT' && ['WARTA', 'AGENDA'].includes(String(c.kategori || '').toUpperCase()) && DemoBackend.isEditorialVisible(c));
      if (!content) return { ok: false, code: 'NOT_FOUND', error: 'Konten sumber publik DPP tidak ditemukan.' };
      const distributions = Array.isArray(db.cmsDistributions) ? db.cmsDistributions.filter(d => d.contentId === contentId) : [];
      return { ok: true, data: { content_id: contentId, source_wilayah_id: 'DPP_PUSAT', distributions: distributions.map(d => ({ distribution_id: d.id, content_id: d.contentId, source_wilayah_id: d.sourceWilayahId, target_wilayah_id: d.targetWilayahId, status: d.status, approved_by: d.approvedBy, approved_at: d.approvedAt, withdrawn_by: d.withdrawnBy, withdrawn_at: d.withdrawnAt, reason: d.reason })) } };
    });

    reg('previewLegacyPublicContentMigration', (payload = {}, session) => {
      const authErr = requireDemoAuth(session, ['superadmin'], true);
      if (authErr) return authErr;
      const records = payload.records;
      if (!Array.isArray(records) || !records.length || records.length > 200) return { ok: false, code: 'VALIDATION', error: 'Pratinjau memerlukan 1–200 rekaman.' };
      const target = String(payload.wilayah_id || 'DPP_PUSAT');
      const db = State.getDb();
      if (!(db.wilayah || []).some(row => String(row.code || row.id) === target && String(row.is_active === undefined ? row.isActive !== false : row.is_active).toUpperCase() !== 'FALSE')) return { ok: false, code: 'VALIDATION', error: 'Wilayah tujuan tidak terdaftar atau tidak aktif.' };
      const preview = records.map((source, index) => {
        const issues = [];
        const title = String(source?.judul || source?.title || source?.name || '').trim();
        const content = String(source?.konten || source?.content || source?.body || source?.isi || source?.description || '').trim();
        const type = String(source?.kategori || source?.category || source?.type || '').toUpperCase();
        const kategori = /AGENDA|EVENT|KEGIATAN/.test(type) ? 'AGENDA' : /WARTA|NEWS|BERITA|ARTICLE/.test(type) ? 'WARTA' : '';
        const rawStatus = String(source?.status || source?.state || '').trim().toUpperCase();
        const status = /^(PUBLISHED|PUBLISH|TERBIT|AKTIF)$/.test(rawStatus) ? 'PUBLISHED' : /^(UNPUBLISHED|WITHDRAWN|DITARIK)$/.test(rawStatus) ? 'UNPUBLISHED' : 'DRAFT';
        const knownStatus = /^(PUBLISHED|PUBLISH|TERBIT|AKTIF|UNPUBLISHED|WITHDRAWN|DITARIK|DRAFT|DRAF|PENDING)$/.test(rawStatus);
        if (!title || title.length > 180) issues.push('Judul kosong atau lebih dari 180 karakter.');
        if (!content || content.length > 20000) issues.push('Isi kosong atau lebih dari 20.000 karakter.');
        if (!kategori) issues.push('Kategori belum dipetakan.');
        if (!rawStatus) issues.push('Status lama kosong; dipetakan sebagai DRAFT untuk ditinjau.');
        else if (!knownStatus) issues.push('Status lama tidak dikenali; dipetakan sebagai DRAFT untuk ditinjau.');
        return { source_index: index + 1, source_id: String(source?.id || source?.content_id || ''), ready: issues.length === 0, issues, mapped: { wilayah_id: target, kategori, judul: title, konten: content, status, slug: String(source?.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), publish_at: source?.publish_at || '', expire_at: source?.expire_at || '', timezone: 'Asia/Jakarta' } };
      });
      const readyCount = preview.filter(row => row.ready).length;
      return { ok: true, data: { wilayah_id: target, source_count: records.length, ready_count: readyCount, review_count: records.length - readyCount, preview, writes_performed: 0, message: 'Pratinjau selesai. Tidak ada data yang ditulis.' } };
    });

    reg('updatePublicContentDistribution', (payload = {}, session) => {
      const authErr = requireDemoAuth(session, ['superadmin']);
      if (authErr) return authErr;
      const db = State.getDb();
      if (!Array.isArray(db.cmsDistributions)) db.cmsDistributions = [];
      const contentId = String(payload.content_id || '').trim();
      const reason = String(payload.reason || '').trim();
      const targetIds = payload.target_ids;
      if (!contentId || !Array.isArray(targetIds) || targetIds.length > 50 || reason.length < 8 || reason.length > 240) return { ok: false, code: 'VALIDATION', error: 'ID konten, daftar wilayah (maks. 50), dan alasan 8–240 karakter wajib disertakan.' };
      const content = (db.cms || []).find(c => c.id === contentId && String(c.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT' && ['WARTA', 'AGENDA'].includes(String(c.kategori || '').toUpperCase()) && DemoBackend.isEditorialVisible(c));
      if (!content) return { ok: false, code: 'VALIDATION', error: 'Konten harus menjadi konten DPP terbit dan berada dalam masa tayang.' };
      const uniqueTargets = Array.from(new Set(targetIds.map(id => String(id || '').trim())));
      if (uniqueTargets.length !== targetIds.length || uniqueTargets.some(id => !id || id === 'DPP_PUSAT')) return { ok: false, code: 'VALIDATION', error: 'Wilayah tujuan tidak valid, ganda, atau menunjuk kembali ke DPP.' };
      const activeTenants = (db.wilayah || []).filter(row => String(row.is_active === undefined ? row.isActive === undefined ? 'TRUE' : row.isActive : row.is_active).toUpperCase() !== 'FALSE');
      if (uniqueTargets.some(id => !activeTenants.some(row => String(row.code || row.id) === id))) return { ok: false, code: 'VALIDATION', error: 'Wilayah tujuan tidak terdaftar atau tidak aktif.' };
      const actor = String(session?.user?.fullName || session?.user?.username || 'Superadmin');
      const now = State.formatWaktu(new Date());
      db.cmsDistributions.filter(d => d.contentId === contentId).forEach(d => {
        if (uniqueTargets.includes(d.targetWilayahId)) {
          d.status = 'ACTIVE'; d.approvedBy = actor; d.approvedAt = now; d.withdrawnBy = ''; d.withdrawnAt = ''; d.reason = reason; d.updatedAt = now;
        } else if (d.status === 'ACTIVE') {
          d.status = 'WITHDRAWN'; d.withdrawnBy = actor; d.withdrawnAt = now; d.reason = reason; d.updatedAt = now;
        }
      });
      uniqueTargets.forEach(id => {
        if (!db.cmsDistributions.some(d => d.contentId === contentId && d.targetWilayahId === id)) db.cmsDistributions.push({ id: 'ECD-' + Math.random().toString(36).slice(2, 14).toUpperCase(), contentId, sourceWilayahId: 'DPP_PUSAT', targetWilayahId: id, status: 'ACTIVE', approvedBy: actor, approvedAt: now, withdrawnBy: '', withdrawnAt: '', reason, updatedAt: now });
      });
      State.saveDatabase();
      State.logAudit('UPDATE_PUBLIC_CONTENT_DISTRIBUTION', 'EditorialDistribution', contentId, { target_ids: uniqueTargets, reason });
      return { ok: true, data: { content_id: contentId, source_wilayah_id: 'DPP_PUSAT', distributions: db.cmsDistributions.filter(d => d.contentId === contentId), message: 'Distribusi wilayah diperbarui.' } };
    });

    reg('savePublicContent', (payload = {}, session) => {
      if (!isDemoMode() || typeof State === 'undefined') return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Mode Demo tidak aktif.' };
      const authErr = requireDemoAuth(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
      if (authErr) return authErr;
      const db = State.getDb();
      const user = (session && session.user) || { fullName: 'Humas DPP', tenantId: 'DPP_PUSAT' };
      if (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() !== 'humas') {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Publikasi hanya tersedia bagi Ketua Divisi Humas.' };
      }
      const kategori = String(payload.kategori || 'WARTA').trim().toUpperCase();
      if (user.role !== 'superadmin' && !['WARTA', 'AGENDA'].includes(kategori)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Editor wilayah hanya dapat mengelola berita dan agenda rutin.' };
      }
      if (!String(payload.judul || '').trim() || String(payload.judul).trim().length > 180) {
        return { ok: false, code: 'VALIDATION', error: 'Judul wajib diisi dan maksimal 180 karakter.' };
      }
      if (!String(payload.konten || '').trim() || String(payload.konten).length > 20000) {
        return { ok: false, code: 'VALIDATION', error: 'Isi konten wajib diisi dan maksimal 20.000 karakter.' };
      }
      if (payload.status !== undefined && !['DRAFT', 'PUBLISHED', 'UNPUBLISHED'].includes(String(payload.status).trim().toUpperCase())) {
        return { ok: false, code: 'VALIDATION', error: 'Status publikasi tidak dikenal.' };
      }
      const schedule = DemoBackend.validateEditorialSchedule(payload);
      if (!schedule.ok) return schedule;
      const tenantId = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT');
      if (user.role !== 'superadmin' && tenantId !== String(user.tenantId || 'DPP_PUSAT')) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Editor hanya dapat menyimpan konten wilayah tugasnya.' };
      }
      if (payload.id) {
        const existing = (db.cms || []).find(row => String(row.id) === String(payload.id));
        if (existing && user.role !== 'superadmin' && String(existing.tenantId || 'DPP_PUSAT') !== tenantId) {
          return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
        }
        if (existing && String(existing.tenantId || 'DPP_PUSAT') !== tenantId) {
          return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Konten yang sudah ada tidak dapat dipindahkan wilayah melalui penyimpanan biasa.' };
        }
        if (existing) return DemoBackend.handle('updatePublicContent', payload, session);
      }
      const item = {
        id: payload.id || ('CMS-' + Math.random().toString(36).substring(2, 7).toUpperCase()),
        tenantId,
        judul: payload.judul || '',
        kategori,
        penulis: user.fullName || 'Humas DPP',
        tanggal: State.formatTanggal(),
        ringkasan: payload.ringkasan || (payload.konten || '').slice(0, 140),
        konten: payload.konten || payload.ringkasan || '',
        status: ['DRAFT', 'UNPUBLISHED', 'PUBLISHED'].includes(String(payload.status || '').toUpperCase()) ? String(payload.status).toUpperCase() : (user.role === 'superadmin' ? 'PUBLISHED' : 'DRAFT'),
        publish_at: schedule.publish_at,
        expire_at: schedule.expire_at,
        review_at: schedule.review_at,
        review_owner: schedule.review_at ? String(user.username || user.fullName || 'pengurus') : '',
        review_cycle: schedule.review_at ? 1 : 0,
        timezone: schedule.timezone,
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
      const user = session && session.user;
      const requestedWilayah = DemoBackend.isNationalExec(user) ? String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT') : String(user && user.tenantId || 'DPP_PUSAT');
      const filtered = files.filter(f => {
        const tenantId = String(f.tenantId || f.wilayah_id || 'DPP_PUSAT');
        return (requestedWilayah === 'ALL' || tenantId === requestedWilayah) &&
          (!cat || f.folder === cat) && DemoBackend.isVaultFileMetadataAccessible(f, user, db);
      });
      return {
        ok: true,
        data: {
          wilayah_id: requestedWilayah,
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
    if (typeof window !== 'undefined' && window.App && typeof window.App.applyTenantTheme === 'function') {
      window.App.applyTenantTheme();
    }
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
