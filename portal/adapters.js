/**
 * SIAP APII Enterprise v3.2.0 - Shared Payload & Date Adapters
 * Normalizes snake_case <-> camelCase and dd-mm-yyyy date formats between GAS and Portal UI.
 */

const Adapters = (() => {
  function toCamelKey(key) {
    return String(key || '').replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
  }

  function toSnakeKey(key) {
    return String(key || '')
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[\s-]+/g, '_')
      .toLowerCase();
  }

  function isPlainObject(val) {
    if (!val || typeof val !== 'object') return false;
    if (Array.isArray(val) || Object.prototype.toString.call(val) === '[object Date]') return false;
    if (Object.prototype.toString.call(val) !== '[object Object]') return false;
    const proto = Object.getPrototypeOf(val);
    return proto === null || proto === Object.prototype || Object.getPrototypeOf(proto) === null;
  }

  function mapKeys(input, keyMapper, normalizeDates = false, seen = null) {
    if (Array.isArray(input)) {
      const tracker = seen || new WeakSet();
      if (tracker.has(input)) return [];
      tracker.add(input);
      return input.map(item => mapKeys(item, keyMapper, normalizeDates, tracker));
    }
    if (input instanceof Date || Object.prototype.toString.call(input) === '[object Date]') {
      return normalizeDates ? normalizeDateDDMMYYYY(input) : input;
    }
    if (typeof input === 'string') {
      return normalizeDates ? normalizeDateString(input) : input;
    }
    if (!isPlainObject(input)) {
      return input;
    }
    const tracker = seen || new WeakSet();
    if (tracker.has(input)) return {};
    tracker.add(input);
    const out = {};
    Object.keys(input).forEach((k) => {
      const mappedKey = keyMapper(k);
      out[mappedKey] = mapKeys(input[k], keyMapper, normalizeDates, tracker);
    });
    return out;
  }

  function toCamelCase(input, opts = {}) {
    return mapKeys(input, toCamelKey, Boolean(opts.normalizeDates));
  }

  function toSnakeCase(input, opts = {}) {
    return mapKeys(input, toSnakeKey, Boolean(opts.normalizeDates));
  }

  function parseDate(str) {
    if (!str) return new Date(NaN);
    if (str instanceof Date) return new Date(str.getTime());
    const s = String(str).trim();
    const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (dmy) {
      const hh = dmy[4] || '00';
      const mm = dmy[5] || '00';
      const ss = dmy[6] || '00';
      return new Date(`${dmy[3]}-${dmy[2]}-${dmy[1]}T${hh}:${mm}:${ss}`);
    }
    const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (ymd) {
      const hh = ymd[4] || '00';
      const mm = ymd[5] || '00';
      const ss = ymd[6] || '00';
      return new Date(`${ymd[1]}-${ymd[2]}-${ymd[3]}T${hh}:${mm}:${ss}`);
    }
    return new Date(s);
  }

  function normalizeDateDDMMYYYY(val) {
    if (val === null || val === undefined || val === '') return '';
    if (val instanceof Date) {
      if (isNaN(val.getTime())) return '';
      const dd = String(val.getDate()).padStart(2, '0');
      const mm = String(val.getMonth() + 1).padStart(2, '0');
      const yyyy = val.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    }
    const str = String(val).trim();
    if (!str) return '';
    const alreadyDmy = str.match(/^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}:\d{2}(?::\d{2})?))?$/);
    if (alreadyDmy) {
      return alreadyDmy[4] ? `${alreadyDmy[1]}-${alreadyDmy[2]}-${alreadyDmy[3]} ${alreadyDmy[4]}` : `${alreadyDmy[1]}-${alreadyDmy[2]}-${alreadyDmy[3]}`;
    }
    const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?))?/);
    if (iso) {
      return iso[4] ? `${iso[3]}-${iso[2]}-${iso[1]} ${iso[4]}` : `${iso[3]}-${iso[2]}-${iso[1]}`;
    }
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      return normalizeDateDDMMYYYY(parsed);
    }
    return str;
  }

  function normalizeDateTimeDDMMYYYY(val) {
    if (val === null || val === undefined || val === '') return '';
    const d = val instanceof Date ? val : parseDate(val);
    if (isNaN(d.getTime())) return normalizeDateDDMMYYYY(val);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${dd}-${mm}-${yyyy} ${hh}:${mi}:${ss}`;
  }

  function normalizeDateString(str) {
    const s = String(str || '');
    return s.replace(/\b(20\d{2})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}:\d{2})(?:\.\d+)?Z?)?\b/g, (_, y, m, d, t) => {
      return t ? `${d}-${m}-${y} ${t}` : `${d}-${m}-${y}`;
    });
  }

  function normalizeDatesInObject(obj) {
    return mapKeys(obj, k => k, true);
  }

  function toBoolean(val, fallback = false) {
    if (val === undefined || val === null || val === '') return fallback;
    if (typeof val === 'boolean') return val;
    const s = String(val).trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes') return true;
    if (s === 'false' || s === '0' || s === 'no') return false;
    return fallback;
  }

  function normalizeUser(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const u = toCamelCase(raw);
    const id = u.userId || u.id || '';
    const role = u.role || 'anggota_divisi';
    const tenantId = u.tenantId || u.wilayahId || 'DPP_PUSAT';
    const fullName = u.fullName || u.fullname || u.username || '';
    const isActive = toBoolean(u.isActive !== undefined ? u.isActive : u.status, true);
    const isPengurus = u.isPengurus !== undefined ? toBoolean(u.isPengurus, true) : role !== 'kader_biasa';
    const isNationalExecutive = u.isNationalExecutive !== undefined
      ? toBoolean(u.isNationalExecutive, false)
      : (['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(role) && tenantId === 'DPP_PUSAT');

    let avatar = u.avatar || '';
    if (!avatar && typeof window !== 'undefined' && window.State && typeof window.State.createMonogramAvatar === 'function') {
      avatar = window.State.createMonogramAvatar(fullName, role);
    }

    return {
      id,
      userId: id,
      username: u.username || '',
      fullName,
      role,
      mandateId: u.mandateId || '',
      divisi: u.divisi || null,
      category: u.category || (typeof CONFIG !== 'undefined' && CONFIG.ROLES && CONFIG.ROLES[role] ? CONFIG.ROLES[role].label : role),
      tenantId,
      wilayahId: tenantId,
      homeTenantId: u.homeTenantId || u.homeWilayahId || tenantId,
      phone: u.phone || '',
      email: u.email || '',
      avatar,
      isActive,
      isPengurus,
      mustChangePassword: toBoolean(u.mustChangePassword, false),
      isNationalExecutive,
      isPembinaReadOnly: role === 'pembina',
      isPengawasReadOnly: role === 'pengawas'
    };
  }

  function normalizeWilayah(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const w = toCamelCase(raw);
    const code = w.code || w.wilayahId || w.id || '';
    return {
      code,
      name: w.name || w.nama || code,
      slug: w.slug || String(code).toLowerCase().replace(/^dpw_/, ''),
      level: w.level || (code === 'DPP_PUSAT' ? 'DPP' : 'DPW'),
      phone: w.phone || w.telepon || '',
      city: w.city || w.kota || '',
      address: w.address || w.alamat || '',
      lat: w.lat !== undefined ? Number(w.lat) : undefined,
      lng: w.lng !== undefined ? Number(w.lng) : undefined,
      zoom: w.zoom !== undefined ? Number(w.zoom) : 13,
      decision: raw.decision || null,
      slugAliases: w.slugAliases || [],
      isActive: toBoolean(w.isActive, true)
    };
  }

  function normalizeLaporanPerDivisi(raw) {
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
    const out = {};
    Object.keys(obj).forEach((divKey) => {
      const code = String(divKey || '').trim().toLowerCase();
      const entry = obj[divKey];
      if (!code || entry === undefined || entry === null) return;
      if (typeof entry === 'string') {
        const clean = entry.trim();
        out[code] = {
          text: clean,
          laporan: clean,
          reporter: 'Pengurus Divisi',
          reporterRole: 'Ketua Divisi',
          reporterDivisi: code,
          at: '',
          isTuntas: true
        };
        return;
      }
      if (typeof entry === 'object') {
        const text = String(entry.text !== undefined ? entry.text : (entry.laporan !== undefined ? entry.laporan : '')).trim();
        const reporter = String(
          entry.reporter || entry.reporter_name || entry.reporterName || entry.reported_by || entry.reportedBy || entry.pelapor || ''
        ).trim() || 'Pengurus Divisi';
        const reporterRole = String(entry.reporterRole || entry.reporter_role || '').trim();
        const reporterDivisi = String(entry.reporterDivisi || entry.reporter_divisi || code).trim().toLowerCase();
        const rawAt = entry.at || entry.updated_at || entry.updatedAt || entry.tanggal || '';
        const at = rawAt ? normalizeDateTimeDDMMYYYY(rawAt) : '';
        const isTuntas = entry.is_tuntas !== undefined
          ? toBoolean(entry.is_tuntas, true)
          : (entry.isTuntas !== undefined ? toBoolean(entry.isTuntas, true) : true);
        out[code] = {
          text,
          laporan: text,
          reporter,
          reporterRole,
          reporterDivisi,
          at,
          isTuntas
        };
      }
    });
    return out;
  }

  function formatSizeText(bytesVal, rawUkuran) {
    if (typeof rawUkuran === 'string' && rawUkuran.trim()) return rawUkuran.trim();
    const bytes = Number(bytesVal) || 0;
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function normalizeDriveFile(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const sizeBytes = Number(raw.size_bytes !== undefined ? raw.size_bytes : (raw.sizeBytes !== undefined ? raw.sizeBytes : raw.size)) || 0;
    const id = String(raw.file_id || raw.fileId || raw.id || '').trim();
    const tenantId = String(raw.wilayah_id || raw.wilayahId || raw.tenant_id || raw.tenantId || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
    return {
      id,
      fileId: id,
      tenantId,
      wilayahId: tenantId,
      homeTenantId: raw.homeTenantId || raw.home_tenant_id || raw.homeWilayahId || raw.home_wilayah_id || tenantId,
      folder: String(raw.category || raw.folder || '01_SURAT_KELUAR').trim(),
      nama: String(raw.name || raw.nama || 'berkas').trim(),
      mimeType: String(raw.mime_type || raw.mimeType || 'application/octet-stream').trim(),
      sizeBytes,
      ukuran: formatSizeText(sizeBytes, raw.ukuran),
      diunggahOleh: String(raw.uploaded_by || raw.uploadedBy || raw.diunggahOleh || 'Pengurus APII').trim(),
      tanggal: normalizeDateDDMMYYYY(raw.uploaded_at || raw.uploadedAt || raw.created_at || raw.createdAt || raw.tanggal || ''),
      url: String(raw.url || '#').trim() || '#',
      access: String(raw.access || 'PRIVATE').trim()
    };
  }

  function normalizeAuditLog(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const recordId = String(raw.record_id || raw.recordId || raw.entity_id || raw.entityId || '-').trim() || '-';
    const detailsJson = typeof raw.details_json === 'string'
      ? raw.details_json
      : (typeof raw.detailsJson === 'string' ? raw.detailsJson : JSON.stringify(raw.details || {}));
    return {
      id: String(raw.id || '').trim(),
      timestamp: normalizeDateTimeDDMMYYYY(raw.timestamp || ''),
      userId: String(raw.user_id || raw.userId || 'SYSTEM').trim() || 'SYSTEM',
      wilayahId: String(raw.wilayah_id || raw.wilayahId || 'DPP_PUSAT').trim() || 'DPP_PUSAT',
      action: String(raw.action || '').trim(),
      entity: String(raw.entity || '-').trim() || '-',
      recordId,
      entityId: recordId,
      detailsJson: detailsJson || '{}',
      ipAddress: String(raw.ip_address || raw.ipAddress || '-').trim() || '-'
    };
  }

  return {
    toCamelKey,
    toSnakeKey,
    toCamelCase,
    toSnakeCase,
    parseDate,
    normalizeDateDDMMYYYY,
    normalizeDateTimeDDMMYYYY,
    normalizeDateString,
    normalizeDatesInObject,
    toBoolean,
    normalizeUser,
    normalizeWilayah,
    normalizeLaporanPerDivisi,
    normalizeDriveFile,
    normalizeAuditLog
  };
})();

if (typeof window !== 'undefined') {
  window.Adapters = Adapters;
}

// Browser-only bootstrapper so demo/*.js are requested exclusively in Demo Mode
(function bootPortalScriptsFromAdapters() {
  try {
    if (typeof document === 'undefined' || !document.currentScript || typeof document.createElement !== 'function') {
      return;
    }
    if (document.currentScript.getAttribute('data-portal-boot') !== '1') {
      return;
    }
    const isDemo = typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function' && Config.isDemoMode();
    const version = new URL(document.currentScript.src).search;
    const list = [];
    if (isDemo) {
      list.push('./demo/core.js', './demo/accounts.js');
    }
    list.push(
      './modules/dashboard.js',
      './modules/surat.js',
      './modules/disposisi.js',
      './modules/kas.js',
      './modules/proker.js',
      './modules/keanggotaan.js',
      './modules/advokasi.js',
      './modules/muallaf.js',
      './modules/maktabah.js',
      './modules/sistem.js',
      './lib/qr.js',
      './lib/a4.js',
      './auth.js',
      './workspaces/dashboard.js',
      './workspaces/surat.js',
      './workspaces/disposisi.js',
      './workspaces/kas.js',
      './workspaces/proker.js',
      './workspaces/keanggotaan.js',
      './workspaces/advokasi.js',
      './workspaces/muallaf.js',
      './workspaces/maktabah.js',
      './workspaces/publikasi.js',
      './workspaces/audit.js',
      './workspaces/sistem.js',
      './app.js'
    );
    const targetParent = document.body || document.head || document.documentElement;
    if (!targetParent) return;
    list.forEach((src) => {
      const s = document.createElement('script');
      s.src = src + version;
      s.async = false;
      targetParent.appendChild(s);
    });
  } catch (e) {}
})();
