/**
 * SIAP APII Enterprise v3.6.0
 * Configuration & Environment Settings
 * Yayasan Apologet Islam Indonesia
 * Pengembang: Sigit Adi Irianto (https://wa.me/6281358575678 | sigitadi.id)
 */

const CONFIG = {
  VERSION: '3.6.0 Enterprise',
  APP_TITLE: 'SIAP APII Enterprise',
  LEGAL_NAME: 'Yayasan Apologet Islam Indonesia',
  DEV_CREDIT: 'Sigit Adi Irianto (Freelance Software Engineer) | https://wa.me/6281358575678 | sigitadi.id',
  LOGO_URL: './logo_apii.png',

  // Shared LocalStorage Key antara ruang kerja dan halaman publik pada Mode Demo
  SHARED_STORAGE_KEY: 'siap_apii_shared_db_v3',
  SESSION_STORAGE_KEY: 'siap_apii_session_v3',
  RUNTIME_SESSION_KEY: 'siap_apii_runtime_mode',

  API_URL: (function detectApiUrl() {
    try {
      if (typeof window !== 'undefined' && window.__APII_CONFIG__ && typeof window.__APII_CONFIG__.API_URL === 'string' && window.__APII_CONFIG__.API_URL.trim()) {
        return window.__APII_CONFIG__.API_URL.trim();
      }
      if (typeof window !== 'undefined' && window.localStorage) {
        const override = window.localStorage.getItem('siap_apii_api_url');
        if (override && override.trim()) {
          const clean = override.trim();
          const host = window.location ? String(window.location.hostname || '').toLowerCase() : '';
          const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
          if (
            /^https:\/\/script\.google\.com\/macros\/s\//i.test(clean) ||
            clean === '/api' ||
            (isLocal && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/api)?$/i.test(clean))
          ) {
            return clean;
          }
        }
      }
      if (typeof window !== 'undefined' && window.location) {
        const host = String(window.location.hostname || '').toLowerCase();
        const href = String(window.location.href || '').split('?')[0].split('#')[0];
        if (/\/exec$/i.test(href)) return href;
        if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return '/api';
      }
    } catch (e) { }
    return '';
  })(),

  RUNTIME_MODE: 'server',

  DEFAULT_TENANT: 'DPP_PUSAT',

  TENANTS: [
    { code: 'DPP_PUSAT', name: 'DPP Pusat (Nasional)', slug: 'pusat', level: 'DPP', phone: '6281358575678', city: 'Jakarta Pusat', address: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450' },
    { code: 'DPW_JABO', name: 'DPW Jabodetabek', slug: 'jabodetabek', level: 'DPW', phone: '6281234567891', city: 'Jakarta Selatan', address: 'Graha Dakwah DPW Jabodetabek, Jl. TB Simatupang No. 18, Jakarta Selatan 12560' }
  ],

  // 8 Peran RBAC Baku Sesuai PRD Bab 2.2 & Segregation of Duties (SoD)
  ROLES: {
    superadmin: {
      id: 'superadmin',
      label: 'Superadmin Nasional',
      category: 'Administrator Utama',
      permissions: ['*'],
      allowedWorkspaces: ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'sistem'],
      desc: 'Otoritas mutlak sistem, IAM, reset sandi, registrasi DPW baru, dan audit log forensik.'
    },
    ketua: {
      id: 'ketua',
      label: 'Ketua Umum (DPP) / Ketua DPW',
      category: 'Pimpinan Eksekutif',
      permissions: ['surat:approve', 'surat:reject', 'kas:approve_dual', 'kta:approve', 'disposisi:instruct', 'proker:approve', 'report:view_all', 'risalah:paraf'],
      allowedWorkspaces: ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'maktabah', 'sistem'],
      desc: 'Fokus Otorisasi Pimpinan Eksekutif: pengesahan surat dinas berstempel basah, 5 instruksi baku disposisi, dual-approval kas keluar (Tahap 2), persetujuan pagu RAB proker divisi, pengesahan KTA (Tahap 2), serta pengawasan advokasi & risalah pleno. (Bebas dari form penyusunan sekretaris dan pembukuan bendahara).'
    },
    sekretaris: {
      id: 'sekretaris',
      label: 'Sekretaris Umum / Sekretaris DPW',
      category: 'Pimpinan Kesekretariatan',
      permissions: ['surat:compose', 'surat:revisi', 'sk:generate', 'surat_masuk:manage', 'disposisi:recommend', 'kta:verify', 'arsip:manage', 'cms:write', 'risalah:compose'],
      allowedWorkspaces: ['dashboard', 'surat', 'disposisi', 'keanggotaan', 'maktabah', 'publikasi', 'sistem'],
      desc: 'Penyusun draft naskah A4, generator SK 1-klik, pencatatan surat masuk, telaah draf rekomendasi disposisi, dan verifikasi KTA Tahap 1. (STRICT: Diluar wewenang Kas Syar\'i & Pengaturan Sistem).'
    },
    bendahara: {
      id: 'bendahara',
      label: 'Bendahara Umum / Bendahara DPW',
      category: 'Pimpinan Keuangan',
      permissions: ['kas:record_bkm', 'kas:submit_bkk', 'kas:verify_dual', 'kwitansi:issue', 'keuangan:closing', 'lpj:audit', 'simulator:run', 'proker:view'],
      allowedWorkspaces: ['dashboard', 'kas', 'maktabah'],
      desc: 'Pencatatan kas masuk (BKM), pengajuan kas keluar (BKK), verifikasi kas Tahap 1, kwitansi dual-slip, cash buffer Rp 2M, dan auto-closing PSAK 409. (STRICT: Diluar wewenang Persuratan, Disposisi, Keanggotaan & Pengaturan Sistem).'
    },
    pembina: {
      id: 'pembina',
      label: 'Dewan Pembina (Executive Read-Only)',
      category: 'Dewan Pimpinan Tinggi',
      permissions: ['report:view_macro', 'policy:review', 'dashboard:inspect', 'audit:view_forensic'],
      allowedWorkspaces: ['dashboard', 'kas', 'proker', 'keanggotaan', 'advokasi', 'maktabah', 'audit'],
      desc: 'Mode Read-Only eksekutif makro, pemantauan tren dakwah nasional, audit kepatuhan, dan tinjauan maklumat yayasan. (Tanpa mutasi data).'
    },
    pengawas: {
      id: 'pengawas',
      label: 'Dewan Pengawas (Forensic Audit Read-Only)',
      category: 'Dewan Pengawas Independen',
      permissions: ['audit:view_forensic', 'kas:inspect_receipts', 'surat:inspect', 'log:read_all', 'psak409:audit'],
      allowedWorkspaces: ['dashboard', 'surat', 'kas', 'proker', 'maktabah', 'audit'],
      desc: 'Mode Forensic Audit Read-Only, inspektur audit log WORM, bukti nota kwitansi, dan rekonsiliasi bulanan PSAK 409. (Tanpa mutasi data).'
    },
    ketua_divisi: {
      id: 'ketua_divisi',
      label: 'Ketua Divisi (7 Divisi ART Ps 16)',
      category: 'Pelaksana Program Divisi',
      permissions: ['proker:compose', 'dana:request', 'lpj:submit', 'disposisi:report', 'aset:loan', 'advokasi:manage', 'muallaf:manage', 'cms:write'],
      allowedWorkspaces: ['dashboard', 'proker', 'disposisi', 'maktabah', 'publikasi'],
      desc: 'Pengusulan proposal proker divisi, pengajuan pencairan dana bertahap, pelaporan LPJ & tindak lanjut disposisi. (Modul Advokasi / Muallaf aktif otomatis sesuai divisi).'
    },
    anggota_divisi: {
      id: 'anggota_divisi',
      label: 'Kader & Da\'i Lapangan',
      category: 'Kader & Anggota Aktif',
      permissions: ['profile:view', 'kta:download', 'maktabah:access', 'presensi:scan'],
      allowedWorkspaces: ['dashboard', 'keanggotaan', 'maktabah'],
      desc: 'Akses Maktabah Dalil Apologetika, unduh KTA digital CR80 2-sisi (Lisensi Da\'i 1/2/3), dan presensi acara kajian. (Modul Muallaf aktif otomatis bagi Divisi Dakwah).'
    }
  },

  // 7 Divisi Operasional Resmi Sesuai ART Yayasan APII Pasal 16
  DIVISIONS: [
    {
      code: 'humas',
      name: 'Divisi Humas',
      label: '1. Divisi Humas (Hubungan Masyarakat & Antar-Lembaga)',
      head: 'Ketua Divisi Humas DPP',
      phone: '6281234567801',
      icon: 'campaign',
      color: '#0284c7',
      tupoksi: 'Komunikasi eksternal, hubungan antar-lembaga keislaman & ormas, siaran pers, dan kemitraan strategis.'
    },
    {
      code: 'litbang',
      name: 'Divisi Litbang',
      label: '2. Divisi Litbang (Penelitian & Pengembangan Teologi)',
      head: 'Ketua Divisi Litbang DPP',
      phone: '6281234567802',
      icon: 'menu_book',
      color: '#0d9488',
      tupoksi: 'Riset manuskrip kuno, kajian teologi komparatif perbandingan agama, pengkajian syubhat, dan kurasi Maktabah Apologetika.'
    },
    {
      code: 'sosmed',
      name: 'Divisi Sosmed & Digital',
      label: '3. Divisi Sosmed & Digital',
      head: 'Ketua Divisi Sosmed dan Digital DPP',
      phone: '6281234567803',
      icon: 'share',
      color: '#7c3aed',
      tupoksi: 'Pengelolaan media sosial resmi, publikasi warta digital, kurasi website, dan Radar Tabayyun counter-framing media.'
    },
    {
      code: 'dakwah',
      name: 'Divisi Dakwah dan Pendidikan',
      label: '4. Divisi Dakwah dan Pendidikan',
      head: 'Ketua Divisi Dakwah dan Pendidikan DPP',
      phone: '6281234567804',
      icon: 'school',
      color: '#059669',
      tupoksi: 'Safari dakwah nasional, dauroh kader apologetika, pembinaan & advokasi muallaf (Muallaf Care), dan presensi kajian QR.'
    },
    {
      code: 'bisnis',
      name: 'Divisi Bisnis & Kaderisasi',
      label: '5. Divisi Bisnis & Kaderisasi',
      head: 'Ketua Divisi Bisnis dan Kaderisasi DPP',
      phone: '6281234567805',
      icon: 'storefront',
      color: '#d97706',
      tupoksi: 'Kemandirian ekonomi yayasan, merchandise dakwah, inkubasi wirausaha anggota, dan pelatihan kaderisasi berjenjang.'
    },
    {
      code: 'hukum',
      name: 'Divisi Hukum & Advokasi',
      label: '6. Divisi Hukum & Advokasi (LBH APII)',
      head: 'Ketua Divisi Hukum dan Advokasi DPP',
      phone: '6281234567806',
      icon: 'gavel',
      color: '#dc2626',
      tupoksi: 'Bantuan hukum da\'i & pengurus, advokasi sengketa dakwah, pendampingan diskriminasi agama, dan siaga krisis LBH APII 24 jam.'
    },
    {
      code: 'umum',
      name: 'Divisi Umum & Aset',
      label: '7. Divisi Umum & Aset',
      head: 'Ketua Divisi Umum dan Aset DPP',
      phone: '6281234567807',
      icon: 'inventory_2',
      color: '#475569',
      tupoksi: 'Logistik perlengkapan acara dakwah, pemeliharaan aset fisik ber-QR, operasional mobil dakwah, dan kesekretariatan fisik.'
    }
  ],

  // 4 Kantong Kas Syar'i Mandiri Sesuai Fiqih & PSAK 409
  WALLETS: [
    { code: 'AMIL_OPERASIONAL', name: 'Kas Operasional (Amil & Administrasi)', desc: 'Biaya operasional, listrik, sekretariat, ATK, server, pemeliharaan aset' },
    { code: 'ZAKAT', name: 'Kas Zakat (Ashnaf Guard)', desc: 'Khusus 8 Ashnaf Syar\'i (Fisabilillah, Fakir, Miskin, Muallaf, Gharimin, dll)' },
    { code: 'INFAQ_DAKWAH', name: 'Kas Infaq Dakwah & Sedekah', desc: 'Kegiatan safari dakwah umum, seminar kristologi komparatif, dan cetak modul' },
    { code: 'WAKAF', name: 'Kas Wakaf Produktif / Abadi', desc: 'Pengembangan aset abadi, studio multimedia dakwah, markaz riset manuskrip' }
  ],

  CASH_BUFFER_LIMIT: 2000000, // Batas aman kas tunai Rp 2.000.000

  // 5 Instruksi Baku Disposisi Ketua
  DISPOSISI_INSTRUCTIONS: [
    { code: 'TINDAK_LANJUTI', label: 'Tindak Lanjuti Segera', desc: 'Eksekusi sesuai SOP divisi pelaksana' },
    { code: 'UNTUK_DIKETAHUI', label: 'Untuk Diketahui & Arsipkan', desc: 'Informasi sebagai rujukan kepengurusan' },
    { code: 'WAKILKAN_HADIRI', label: 'Wakilkan & Hadiri Acara', desc: 'Kirimkan delegasi resmi dengan surat tugas' },
    { code: 'KAJI_ILMIAH_HUKUM', label: 'Kaji Secara Ilmiah / Hukum', desc: 'Kaji bersama Litbang / LBH APII' },
    { code: 'SIAPKAN_DRAF_BALASAN', label: 'Siapkan Draf Surat Balasan', desc: 'Koordinasikan draf jawaban naskah dinas' }
  ],

  // 3 Jenjang Lisensi Da'i pada KTA Digital CR80
  DAI_LICENSES: [
    { level: 1, name: 'Tingkat 1 - Kader Da\'i Muda', badgeColor: '#0284c7', desc: 'Kader dai pemula untuk dakwah dasar & pembinaan jamaah' },
    { level: 2, name: 'Tingkat 2 - Da\'i Madya / Lapangan', badgeColor: '#059669', desc: 'Dai lapangan tersertifikasi dialog apologetika & kajian umum' },
    { level: 3, name: 'Tingkat 3 - Dewan Pakar Senior', badgeColor: '#d97706', desc: 'Pakar senior narasumber dialog nasional, kristologi & syubhat' }
  ],

  // 5 Butir Kode Etik Anggota Yayasan APII (Sisi Belakang KTA)
  KODE_ETIK: [
    '1. Menjaga kemurnian akidah Islam Ahlussunnah wal Jama\'ah dan keluhuran akhlakul karimah.',
    '2. Mengedepankan argumentasi ilmiah, hikmah, dan kesantunan dalam setiap dialog apologetika.',
    '3. Taat dan patuh pada AD/ART Yayasan APII serta keputusan pimpinan organisasi yang sah.',
    '4. Menjaga persatuan ukhuwah Islamiyah serta keutuhan Negara Kesatuan Republik Indonesia.',
    '5. Dilarang menyalahgunakan identitas KTA APII untuk kepentingan pribadi, politik praktis, atau melanggar hukum.'
  ],

  // 10 Subfolder Baku Google Drive Vault 3-Tingkat (Kanonik PRD)
  DRIVE_SUBFOLDERS: [
    '01_SURAT_KELUAR',
    '02_SURAT_MASUK',
    '03_BUKTI_KAS',
    '04_LPJ_DIVISI',
    '05_BERKAS_KTA',
    '06_ASSET_CMS',
    '07_ADVOKASI_HUKUM',
    '08_MUALLAF_CARE',
    '09_ASET_LOGISTIK',
    '10_RISALAH_RAPAT'
  ],

  KOP_SETTINGS: {
    DPP: {
      title: 'DEWAN PENGURUS PUSAT',
      org: 'YAYASAN APOLOGET ISLAM INDONESIA',
      subtitle: 'DEWAN PIMPINAN PUSAT (NASIONAL)',
      address: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450',
      contact: 'Telp/WA: +62 813-5857-5678 | Email: sekretariat@apologetislamindonesia.org',
      logoLeft: './logo_apii.png',
      stempel: './logo_apii.png'
    },
    DPW: {
      title: 'DEWAN PENGURUS WILAYAH {WILAYAH}',
      org: 'YAYASAN APOLOGET ISLAM INDONESIA',
      subtitle: 'DEWAN PENGURUS WILAYAH {WILAYAH}',
      address: 'Sekretariat DPW, {ALAMAT}',
      contact: 'Telp/WA: {PHONE} | Email: {SLUG}@apologetislamindonesia.org',
      logoLeft: './logo_apii.png',
      stempel: './logo_apii.png'
    }
  }
};

if (typeof Object.freeze === 'function') {
  Object.freeze(CONFIG.ROLES);
  Object.freeze(CONFIG.DIVISIONS);
  Object.freeze(CONFIG.WALLETS);
}

/**
 * Strict Transport Client & Runtime Mode Resolver:
 * - 'demo' ONLY on ^(www\.)?siapii\.sigitadi\.id$ OR ?demo=1 (persisted in sessionStorage; ?demo=0 clears)
 * - Every other host runs 'server' with zero silent localStorage fallback
 */
const Config = (() => {
  const DEMO_HOST_RE = /^(www\.)?siapii\.sigitadi\.id$/i;
  const RUNTIME_KEY = CONFIG.RUNTIME_SESSION_KEY || 'siap_apii_runtime_mode';
  const UPLOAD_ACTIONS = new Set([
    'uploadDriveFile',
    'replaceCmsMediaReferences',
    'revokeCmsMediaPublicAccess',
    'registerMember',
    'submitDivisiLPJ',
    'saveSuratMasuk',
    'submitAdvokasiIntake',
    'saveKasMasuk',
    'ajukanKasKeluar'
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
            } catch (e) { }
            return 'demo';
          }
          if (demoParam === '0') {
            try {
              if (window.sessionStorage) window.sessionStorage.removeItem(RUNTIME_KEY);
            } catch (e) { }
            return 'server';
          }
        }
      }
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (window.sessionStorage.getItem(RUNTIME_KEY) === 'demo') {
          return 'demo';
        }
      }
    } catch (e) { }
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

  function getDataSourceLabel() {
    return isDemoMode()
      ? 'Mode Demo: data tersimpan lokal'
      : 'Server GAS Aktif';
  }

  function isUploadAction(action) {
    return UPLOAD_ACTIONS.has(String(action || ''));
  }

  function getDefaultTimeoutMs(action) {
    // Apps Script can queue concurrent reads during the first dashboard load.
    if (/^https:\/\/script\.google\.com\//.test(CONFIG.API_URL || '') && /^(?:get|login$|ping$)/.test(action)) return 35000;
    return isUploadAction(action) ? 30000 : 10000;
  }

  // Initialize CONFIG.RUNTIME_MODE immediately on script load
  CONFIG.RUNTIME_MODE = resolveRuntimeMode();
  if (CONFIG.RUNTIME_MODE === 'demo') CONFIG.SESSION_STORAGE_KEY += '_demo';

  return {
    resolveRuntimeMode,
    getRuntimeMode,
    isDemoMode,
    getDataSourceLabel,
    isUploadAction,
    getDefaultTimeoutMs
  };
})();

CONFIG.isDemoMode = Config.isDemoMode;
CONFIG.getRuntimeMode = Config.getRuntimeMode;
CONFIG.getDataSourceLabel = Config.getDataSourceLabel;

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
    if (explicitUrl && typeof explicitUrl === 'string' && explicitUrl.trim()) {
      return explicitUrl.trim();
    }
    try {
      if (typeof window !== 'undefined' && window.__APII_CONFIG__ && typeof window.__APII_CONFIG__.API_URL === 'string' && window.__APII_CONFIG__.API_URL.trim()) {
        return window.__APII_CONFIG__.API_URL.trim();
      }
      if (typeof window !== 'undefined' && window.localStorage) {
        const override = window.localStorage.getItem('siap_apii_api_url');
        if (override && override.trim()) {
          const clean = override.trim();
          const host = window.location ? String(window.location.hostname || '').toLowerCase() : '';
          const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
          if (
            /^https:\/\/script\.google\.com\/macros\/s\//i.test(clean) ||
            clean === '/api' ||
            (isLocal && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/api)?$/i.test(clean))
          ) {
            return clean;
          }
        }
      }
      if (typeof window !== 'undefined' && window.location) {
        const host = String(window.location.hostname || '').toLowerCase();
        const href = String(window.location.href || '').split('?')[0].split('#')[0];
        if (/\/exec$/i.test(href)) return href;
        if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return '/api';
      }
    } catch (e) { }
    return '';
  }

  function getApiUrl() {
    return detectApiUrl(CONFIG.API_URL);
  }

  function isOnlineMode() {
    const url = getApiUrl();
    if (!url) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return true;
  }

  function getStoredToken() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(CONFIG.SESSION_STORAGE_KEY || 'siap_apii_session_v3');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.token) return parsed.token;
        }
      }
    } catch (e) { }
    return '';
  }

  async function request(action, payload = {}, options = {}) {
    const apiUrl = options.apiUrl !== undefined ? options.apiUrl : getApiUrl();

    if (!apiUrl) {
      return {
        ok: false,
        code: 'NETWORK',
        error: 'Endpoint server API belum dikonfigurasi. Hubungi administrator atau periksa pengaturan API.'
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false && !options.forceFetch) {
      return {
        ok: false,
        code: 'NETWORK',
        error: 'Perangkat sedang offline. Periksa koneksi internet Anda lalu coba lagi.'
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
