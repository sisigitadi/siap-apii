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
      divisi: u.divisi || null,
      category: u.category || (typeof CONFIG !== 'undefined' && CONFIG.ROLES && CONFIG.ROLES[role] ? CONFIG.ROLES[role].label : role),
      tenantId,
      wilayahId: tenantId,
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
      isActive: toBoolean(w.isActive, true)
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
    normalizeWilayah
  };
})();

if (typeof window !== 'undefined') {
  window.Adapters = Adapters;
}
