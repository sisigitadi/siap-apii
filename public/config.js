/**
 * SIAP APII v3.6.0 - Public Website Configuration
 * Yayasan Apologet Islam Indonesia
 * Pengembang: Sigit Adi Irianto (https://wa.me/6281358575678 | sigitadi.id)
 */

const ALLOWED_GAS_PREFIX = 'https://script.google.com/macros/s/';

function isAllowedApiUrl(candidate) {
  const raw = String(candidate || '').trim();
  if (!raw) return false;
  if (raw === '/api' || raw.startsWith('/api/')) return true;
  if (raw.startsWith(ALLOWED_GAS_PREFIX)) return true;
  try {
    if (typeof window !== 'undefined' && window.location && window.location.origin) {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.origin === window.location.origin && (parsed.pathname === '/api' || parsed.pathname.startsWith('/api/'))) {
        return true;
      }
      if (/\/exec$/i.test(parsed.pathname) && parsed.origin === 'https://script.google.com') {
        return true;
      }
    }
  } catch (e) {}
  return false;
}

function resolveConfiguredApiUrl(explicitUrl) {
  if (explicitUrl && typeof explicitUrl === 'string' && explicitUrl.trim()) {
    const cleanExplicit = explicitUrl.trim();
    if (isAllowedApiUrl(cleanExplicit) || /^https?:\/\//i.test(cleanExplicit)) {
      return cleanExplicit;
    }
  }
  try {
    if (typeof window !== 'undefined' && window.__APII_CONFIG__ && typeof window.__APII_CONFIG__.API_URL === 'string') {
      const envUrl = window.__APII_CONFIG__.API_URL.trim();
      if (envUrl && isAllowedApiUrl(envUrl)) {
        return envUrl;
      }
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      const override = window.localStorage.getItem('siap_apii_api_url');
      if (override && isAllowedApiUrl(override)) {
        return override.trim();
      }
    }
    if (typeof window !== 'undefined' && window.location) {
      const host = String(window.location.hostname || '').toLowerCase();
      const href = String(window.location.href || '').split('?')[0].split('#')[0];
      if (/\/exec$/i.test(href)) return href;
      if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return '/api';
    }
  } catch (e) {}
  return '';
}

const CONFIG = {
  VERSION: '3.6.0',
  APP_TITLE: 'SIAP APII - Yayasan Apologet Islam Indonesia',
  LEGAL_NAME: 'Yayasan Apologet Islam Indonesia',
  SERVICE_HOURS: 'Senin-Sabtu 08.00-20.00 WIB',
  LBH_PIC: {
    name: 'Adv. M. Rizqi, S.H., M.H.',
    role: 'Ketua Divisi Hukum & Advokasi LBH APII',
    phone: '6281358575678',
    sla: 'Jam Layanan Sekretariat LBH: Senin-Sabtu 08.00-20.00 WIB (respon awal maks. 1x24 jam kerja)'
  },
  DEV_CREDIT: 'Sigit Adi Irianto (Freelance Software Engineer) | https://wa.me/6281358575678 | sigitadi.id',
  LOGO_URL: './logo_apii.png',

  // Shared Storage Key pada Mode Demo
  SHARED_STORAGE_KEY: 'siap_apii_shared_db_v3',
  RUNTIME_SESSION_KEY: 'siap_apii_runtime_mode',

  // Endpoint API Server (diisi via env.js __APII_CONFIG__.API_URL, allowlist localStorage, atau /api lokal)
  API_URL: resolveConfiguredApiUrl(),
  API_CONFIG_DIAGNOSTIC: '',

  RUNTIME_MODE: 'server',

  DEFAULT_TENANT: 'DPP_PUSAT',

  // Database 6 Wilayah dengan Data Spesifik, Pimpinan, Rekening, dan Agenda Lokal
  TENANTS: [
    {
      code: 'DPP_PUSAT',
      name: 'DPP Pusat (Nasional)',
      slug: 'pusat',
      level: 'DPP',
      badge: 'MARKAZ DAKWAH NASIONAL',
      headline: 'Membentengi Akidah Umat, Menegakkan Argumentasi Ilmiah',
      subheadline: 'Dewan Pengurus Pusat (Nasional) Yayasan Apologet Islam Indonesia',
      mission: 'Pusat koordinasi dakwah, kajian kristologi ilmiah, advokasi hukum da\'i, dan pembinaan muallaf. Aktif di 2 wilayah (DPP Pusat dan DPW Jabodetabek) menuju 38 provinsi.',
      phone: '6281358575678',
      email: 'sekretariat@apologetislamindonesia.org',
      city: 'Jakarta Pusat',
      address: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450',
      lat: -6.1856,
      lng: 106.8456,
      zoom: 14,
      pimpinan: {
        ketua: 'Ustadz Dio Pratama (Ketua Umum)',
        sekretaris: 'Ust. M. Ridwan, S.Pd.I. (Sekretaris Umum)',
        bendahara: 'H. Syamsuddin, S.E., Ak. (Bendahara Umum)',
        pembina: 'Prof. Dr. K.H. Ma\'ruf Syafi\'i (Ketua Dewan Pembina)',
        pengawas: 'Drs. H. Sudirman, Ak., CA (Ketua Dewan Pengawas)'
      },
      crowdfunding: {
        title: 'Pembangunan Studio Multimedia Dakwah & Pusat Riset Manuskrip Kuno APII',
        target: 250000000,
        current: 178450000,
        donorsCount: 1420
      },
      bank: {
        name: 'Bank Syariah Indonesia (BSI)',
        accountNo: '777-888-999-1',
        accountName: 'Yayasan Apologet Islam Indonesia',
        qrisText: 'QRIS BSI PUSAT DAKWAH APII'
      },
      warta: [
        {
          tag: 'MAKLUMAT PUSAT',
          title: 'Maklumat Dewan Pengurus Pusat APII tentang Standar Verifikasi Syariah & Legalitas Dakwah',
          summary: 'Penegasan standar verifikasi dokumen, legalitas dakwah, dan transparansi kas Yayasan Apologet Islam Indonesia.',
          date: '09 November 2026',
          author: 'Sekretariat DPP APII'
        },
        {
          tag: 'KRISTOLOGI KOMPARATIF',
          title: 'Kajian Komparatif: Membedah Otentisitas Manuskrip Kuno & Argumentasi Teologis Islam',
          summary: 'Telaah kritis terhadap naskah Sinaiticus, Vaticanus, dan papirus awal dibandingkan tradisi mutawatir Al-Qur’an.',
          date: '05 November 2026',
          author: 'Ust. Dani Ramadhan, M.Ag.'
        }
      ],
      agenda: [
        {
          day: '15',
          month: 'NOV',
          category: 'SAFARI NASIONAL',
          title: 'Dialog Teologi & Kristologi Komparatif Nasional 2026',
          speaker: 'Ust. Dani Ramadhan, M.Ag. & Tim Asatidz DPP',
          location: 'Auditorium Jakarta Islamic Centre (JIC), Koja'
        },
        {
          day: '28',
          month: 'NOV',
          category: 'RAKORNAS',
          title: 'Rapat Kerja Nasional (Rakornas) I APII se-Indonesia',
          speaker: 'Dewan Pembina, Pengawas & Seluruh Ketua DPW',
          location: 'Grand Asrilia Hotel, Jakarta Pusat'
        }
      ]
    },
    {
      code: 'DPW_JABO',
      name: 'DPW Jabodetabek',
      slug: 'jabodetabek',
      level: 'DPW',
      badge: 'KORWIL 1: KHUSUS IBUKOTA & MITRA',
      headline: 'Benteng Akidah Megapolitan, Advokasi Muallaf Urban & Safari Kajian',
      subheadline: 'Dewan Pengurus Wilayah APII DKI Jakarta, Bogor, Depok, Tangerang & Bekasi',
      mission: 'Fokus penanganan intensif pemurtadan di kawasan urban metropolitan, shelter perlindungan muallaf di Jakarta Timur, serta safari kajian di masjid-masjid perkantoran SCBD dan Kuningan.',
      phone: '6281234567891',
      email: 'jabodetabek@apologetislamindonesia.org',
      city: 'Jakarta Selatan',
      address: 'Graha Dakwah DPW Jabodetabek, Jl. TB Simatupang No. 18, Cilandak, Jakarta Selatan 12560',
      lat: -6.2905,
      lng: 106.7949,
      zoom: 13,
      pimpinan: {
        ketua: 'Ust. Bambang Hidayat, M.Si. (Ketua DPW)',
        sekretaris: 'Ust. Irwan Setiawan, S.Pd.I. (Sekretaris DPW)',
        bendahara: 'H. Achmad Syafi’i, S.T. (Bendahara DPW)',
        pembina: 'Drs. K.H. Syukron Ma’mun (Pembina Wilayah)',
        pengawas: 'H. Faisal Rizal, S.E., M.M. (Pengawas Wilayah)'
      },
      crowdfunding: {
        title: 'Operasional Shelter Darurat & Pembinaan 50 Muallaf Urban Jabodetabek',
        target: 120000000,
        current: 84500000,
        donorsCount: 890
      },
      bank: {
        name: 'Bank Syariah Indonesia (BSI)',
        accountNo: '777-111-222-2',
        accountName: 'DPW APII Jabodetabek (Yayasan Apologet Islam Indonesia)',
        qrisText: 'QRIS BSI DPW JABODETABEK'
      },
      warta: [
        {
          tag: 'PROGRAM WILAYAH',
          title: 'Silaturahmi Akbar & Penyaluran Santunan 40 Muallaf Binaan se-Jabodetabek',
          summary: 'DPW Jabodetabek menyalurkan paket kemandirian ekonomi dan pendampingan akidah bagi muallaf terdampak intimidasi keluarga.',
          date: '07 November 2026',
          author: 'Humas DPW Jabodetabek'
        }
      ],
      agenda: [
        {
          day: '20',
          month: 'NOV',
          category: 'KAJIAN PERKANTORAN',
          title: 'Kupas Tuntas Syubhat Akidah Modern & Teologi Rasional',
          speaker: 'Ust. Bambang Hidayat, M.Si.',
          location: 'Masjid Nurul Hidayah, SCBD Sudirman, Jakarta Selatan'
        }
      ]
    }
  ]
};

if (typeof Object.freeze === 'function') {
  Object.freeze(CONFIG.TENANTS);
}

/**
 * Strict Transport Client & Runtime Mode Resolver for Public Portal
 */
const Config = (() => {
  const DEMO_HOST_RE = /^(www\.)?siapii\.sigitadi\.id$/i;
  const RUNTIME_KEY = CONFIG.RUNTIME_SESSION_KEY || 'siap_apii_runtime_mode';
  const UPLOAD_ACTIONS = new Set([
    'registerMember',
    'submitAdvokasiIntake'
  ]);

  function resolveRuntimeMode() {
    try {
      if (typeof window !== 'undefined' && window.location) {
        const host = String(window.location.hostname || '').trim().toLowerCase();
        if (DEMO_HOST_RE.test(host)) {
          return 'demo';
        }
        const search = String(window.location.search || '');
        // Hosted previews keep their mode in the URL so a plain /pengurus/ always uses GAS.
        if (/^\/(?:pengurus|siap-demo-live)(?:\/|$)/.test(window.location.pathname || '')) {
          return new URLSearchParams(search).get('demo') === '1' ? 'demo' : 'server';
        }
        if (search) {
          const params = new URLSearchParams(search);
          const demoParam = params.get('demo');
          if (demoParam === '1') {
            try {
              if (window.sessionStorage) window.sessionStorage.setItem(RUNTIME_KEY, 'demo');
            } catch (e) {}
            return 'demo';
          }
          if (demoParam === '0') {
            try {
              if (window.sessionStorage) window.sessionStorage.removeItem(RUNTIME_KEY);
            } catch (e) {}
            return 'server';
          }
        }
      }
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (window.sessionStorage.getItem(RUNTIME_KEY) === 'demo') {
          return 'demo';
        }
      }
    } catch (e) {}
    return 'server';
  }

  function getRuntimeMode() {
    const mode = resolveRuntimeMode();
    CONFIG.RUNTIME_MODE = mode;
    return mode;
  }

  function isDemoMode() {
    return getRuntimeMode() === 'demo';
  }

  function getDefaultTimeoutMs(action) {
    // Apps Script can queue concurrent reads during the first dashboard load.
    if (/^https:\/\/script\.google\.com\//.test(CONFIG.API_URL || '') && /^(?:get|login$|ping$)/.test(action)) return 35000;
    return UPLOAD_ACTIONS.has(String(action || '')) ? 30000 : 10000;
  }

  function resolveTenantHintFromLocation() {
    const out = { dpwParam: '', subdomain: '' };
    try {
      if (typeof window === 'undefined' || !window.location) return out;
      const host = String(window.location.hostname || '').trim().toLowerCase();
      const search = String(window.location.search || '');
      if (search) {
        const params = new URLSearchParams(search);
        out.dpwParam = String(params.get('dpw') || '').trim();
      }
      const isWildcardDomain = host.includes('.apologetislamindonesia.org') || (host.endsWith('.localhost') && host.split('.').length >= 2);
      if (isWildcardDomain) {
        const sub = host.split('.')[0];
        if (sub && !['www', 'siap', 'portal', 'public'].includes(sub)) {
          out.subdomain = sub;
        }
      }
    } catch (e) {}
    return out;
  }

  CONFIG.RUNTIME_MODE = resolveRuntimeMode();

  return {
    resolveRuntimeMode,
    getRuntimeMode,
    isDemoMode,
    getDefaultTimeoutMs,
    resolveTenantHintFromLocation
  };
})();

CONFIG.isDemoMode = Config.isDemoMode;
CONFIG.getRuntimeMode = Config.getRuntimeMode;

const ApiClient = (() => {
  const GET_ACTIONS = new Set([
    'ping',
    'verifyPublic',
    'verifyDocument',
    'getPublicContent',
    'getWilayahList',
    'checkConsultation',
    'getPublicCauses',
    'getPublicPaymentAccounts',
    'getPublicAgenda',
    'getKasTransparency'
  ]);

  function detectApiUrl(explicitUrl) {
    return resolveConfiguredApiUrl(explicitUrl);
  }

  function getApiUrl() {
    const resolved = detectApiUrl(CONFIG.API_URL);
    if (!resolved && !Config.isDemoMode() && typeof window !== 'undefined' && window.location) {
      const host = String(window.location.hostname || '').toLowerCase();
      if (host && host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]') {
        CONFIG.API_CONFIG_DIAGNOSTIC = 'Endpoint server API belum dikonfigurasi pada public/env.js (window.__APII_CONFIG__.API_URL).';
      }
    }
    return resolved;
  }

  function isOnlineMode() {
    const url = getApiUrl();
    if (!url) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return true;
  }

  function getStoredToken() {
    // Public website requests never forward portal pengurus session tokens
    return '';
  }

  async function request(action, payload = {}, options = {}) {
    const apiUrl = options.apiUrl !== undefined ? options.apiUrl : getApiUrl();

    if (!apiUrl) {
      const diagMsg = CONFIG.API_CONFIG_DIAGNOSTIC || 'Endpoint server API belum dikonfigurasi pada public/env.js (__APII_CONFIG__.API_URL).';
      return {
        ok: false,
        code: 'NETWORK',
        error: diagMsg
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false && !options.forceFetch) {
      return {
        ok: false,
        code: 'NETWORK',
        error: 'Perangkat sedang offline. Periksa koneksi internet Anda.'
      };
    }

    if (typeof fetch !== 'function') {
      return {
        ok: false,
        code: 'NETWORK',
        error: 'Layanan HTTP (fetch) tidak tersedia pada lingkungan ini.'
      };
    }

    const method = String(options.method || (GET_ACTIONS.has(action) ? 'GET' : 'POST')).toUpperCase();
    const token = options.token !== undefined ? options.token : getStoredToken();
    const timeoutMs = Number(options.timeoutMs) > 0
      ? Number(options.timeoutMs)
      : Config.getDefaultTimeoutMs(action);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      let response;
      if (method === 'GET') {
        const params = new URLSearchParams(Object.assign({ action }, payload || {}));
        const sep = apiUrl.includes('?') ? '&' : '?';
        response = await fetch(`${apiUrl}${sep}${params.toString()}`, {
          method: 'GET',
          signal: controller ? controller.signal : undefined
        });
      } else {
        response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8'
          },
          body: JSON.stringify({
            action,
            token,
            payload: payload || {}
          }),
          signal: controller ? controller.signal : undefined
        });
      }

      if (timer) clearTimeout(timer);

      if (!response.ok) {
        return {
          ok: false,
          code: response.status === 404 ? 'NOT_FOUND' : 'NETWORK',
          status: response.status,
          error: `Gagal menghubungi server API (HTTP ${response.status}).`
        };
      }

      const data = await response.json();
      if (data && typeof data === 'object') {
        return data;
      }
      return {
        ok: false,
        code: 'NETWORK',
        error: 'Respons server API bukan format JSON yang valid.'
      };
    } catch (err) {
      if (timer) clearTimeout(timer);
      const isTimeout = err && err.name === 'AbortError';
      return {
        ok: false,
        code: 'NETWORK',
        error: isTimeout
          ? 'Permintaan ke server API melebihi batas waktu.'
          : ((err && err.message) ? err.message : 'Koneksi ke server API gagal.')
      };
    }
  }

  return {
    detectApiUrl,
    getApiUrl,
    isOnlineMode,
    request
  };
})();

CONFIG.detectApiUrl = ApiClient.detectApiUrl;

if (typeof window !== 'undefined') {
  window.CONFIG = CONFIG;
  window.Config = Config;
  window.ApiClient = ApiClient;
}
