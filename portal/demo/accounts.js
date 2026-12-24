/**
 * SIAP APII Enterprise v3.2.0 - Demo Roster Accounts & Demo Auth Handlers
 * Holds the 21 demo fixture accounts (Demo123) and registers auth/IAM handlers on DemoBackend.
 * Active ONLY when Config.isDemoMode() is true.
 */

const DemoAccounts = (() => {
  const DEFAULT_PASSWORD = 'Demo123';

  function buildMonogramAvatar(name, role) {
    if (typeof window !== 'undefined' && window.State && typeof window.State.createMonogramAvatar === 'function') {
      return window.State.createMonogramAvatar(name, role);
    }
    const raw = String(name || 'APII').trim();
    const titles = /^(ust\.?|ustadz|prof\.?|dr\.?|drs\.?|k\.?h\.?|h\.?|hj\.?|adv\.?|ir\.?)$/i;
    const words = raw
      .replace(/[,]/g, ' ')
      .split(/\s+/)
      .filter(w => w && !titles.test(w) && !/^[A-Z]\.[A-Za-z.]+$/.test(w));
    const sourceWords = words.length > 0 ? words : raw.split(/\s+/).filter(Boolean);
    let initials = 'AP';
    if (sourceWords.length >= 2) {
      initials = (sourceWords[0][0] + sourceWords[1][0]).toUpperCase();
    } else if (sourceWords.length === 1) {
      initials = sourceWords[0].slice(0, 2).toUpperCase();
    }
    initials = initials.replace(/[^A-Z0-9]/g, '') || 'AP';
    const palette = {
      superadmin: '#1F2937',
      ketua: '#9A3412',
      sekretaris: '#1D5C85',
      bendahara: '#7A4B12',
      pembina: '#4B5563',
      pengawas: '#7C2D12',
      ketua_divisi: '#143D17',
      anggota_divisi: '#374151',
      kader_biasa: '#6A5B4B'
    };
    const bg = palette[String(role || '').toLowerCase()] || '#1F2937';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="${initials}"><rect width="100" height="100" rx="0" fill="${bg}"/><rect x="6" y="6" width="88" height="88" fill="none" stroke="rgba(250,246,236,0.28)" stroke-width="1.5"/><text x="50" y="57" text-anchor="middle" font-family="Jost,Arial,sans-serif" font-size="36" font-weight="700" fill="#FFFFFF" letter-spacing="1">${initials}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  const USERNAME_ALIASES = {
    superadmin: 'admin',
    administrator: 'admin',
    ketua_umum: 'ketua',
    ketum: 'ketua',
    sekretaris_umum: 'sekretaris',
    sekjen: 'sekretaris',
    bendahara_umum: 'bendahara',
    bendum: 'bendahara',
    dewan_pembina: 'pembina',
    dewan_pengawas: 'pengawas',
    ketua_divisi_humas: 'kadiv_humas',
    ketua_divisi_litbang: 'kadiv_litbang',
    ketua_divisi_sosmed: 'kadiv_sosmed',
    ketua_divisi_dakwah: 'kadiv_dakwah',
    ketua_divisi_bisnis: 'kadiv_bisnis',
    ketua_divisi_hukum: 'kadiv_hukum',
    ketua_divisi_umum: 'kadiv_umum',
    dai_muda: 'anggota',
    anggota_divisi: 'anggota',
    ketua_dpw_jabo: 'ketua_jabo',
    sekretaris_dpw_jabo: 'sekretaris_jabo',
    bendahara_dpw_jabo: 'bendahara_jabo',
    dai_jabo: 'anggota_jabo'
  };

  // Roster 21 Akun Pengurus Resmi Lengkap (Sandi Seragam: Demo123)
  const DEMO_ACCOUNTS = [
    {
      id: 'USR-SUPERADMIN-01',
      username: 'admin',
      password: DEFAULT_PASSWORD,
      fullName: 'Super Administrator Nasional',
      role: 'superadmin',
      category: 'Administrator Utama',
      tenantId: 'DPP_PUSAT',
      phone: '6281300000001',
      email: 'admin@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Super Administrator Nasional', 'superadmin')
    },
    {
      id: 'USR-002',
      username: 'ketua',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Umum DPP',
      role: 'ketua',
      category: 'Ketua Umum DPP',
      tenantId: 'DPP_PUSAT',
      phone: '6281358575678',
      email: 'ketua@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Umum DPP', 'ketua')
    },
    {
      id: 'USR-003',
      username: 'sekretaris',
      password: DEFAULT_PASSWORD,
      fullName: 'Sekretaris Umum DPP',
      role: 'sekretaris',
      category: 'Sekretaris Umum DPP',
      tenantId: 'DPP_PUSAT',
      phone: '6281298765432',
      email: 'sekretaris@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Sekretaris Umum DPP', 'sekretaris')
    },
    {
      id: 'USR-004',
      username: 'bendahara',
      password: DEFAULT_PASSWORD,
      fullName: 'Bendahara Umum DPP',
      role: 'bendahara',
      category: 'Bendahara Umum DPP',
      tenantId: 'DPP_PUSAT',
      phone: '6281287654321',
      email: 'bendahara@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Bendahara Umum DPP', 'bendahara')
    },
    {
      id: 'USR-005',
      username: 'pembina',
      password: DEFAULT_PASSWORD,
      fullName: 'Dewan Pembina DPP',
      role: 'pembina',
      category: 'Dewan Pembina (Executive Read-Only)',
      tenantId: 'DPP_PUSAT',
      phone: '628111222333',
      email: 'pembina@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Dewan Pembina DPP', 'pembina')
    },
    {
      id: 'USR-006',
      username: 'pengawas',
      password: DEFAULT_PASSWORD,
      fullName: 'Dewan Pengawas DPP',
      role: 'pengawas',
      category: 'Dewan Pengawas (Forensic Audit Read-Only)',
      tenantId: 'DPP_PUSAT',
      phone: '628111444555',
      email: 'pengawas@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Dewan Pengawas DPP', 'pengawas')
    },
    {
      id: 'USR-007',
      username: 'kadiv_humas',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Humas DPP',
      role: 'ketua_divisi',
      divisi: 'humas',
      category: 'Ketua Divisi 1: Humas',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567801',
      email: 'humas@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Humas DPP', 'ketua_divisi')
    },
    {
      id: 'USR-008',
      username: 'kadiv_litbang',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Litbang DPP',
      role: 'ketua_divisi',
      divisi: 'litbang',
      category: 'Ketua Divisi 2: Litbang Teologi',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567802',
      email: 'litbang@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Litbang DPP', 'ketua_divisi')
    },
    {
      id: 'USR-009',
      username: 'kadiv_sosmed',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Sosmed dan Digital DPP',
      role: 'ketua_divisi',
      divisi: 'sosmed',
      category: 'Ketua Divisi 3: Sosmed & Digital',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567803',
      email: 'sosmed@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Sosmed dan Digital DPP', 'ketua_divisi')
    },
    {
      id: 'USR-010',
      username: 'kadiv_dakwah',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Dakwah dan Pendidikan DPP',
      role: 'ketua_divisi',
      divisi: 'dakwah',
      category: 'Ketua Divisi 4: Dakwah & Pendidikan',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567804',
      email: 'dakwah@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Dakwah dan Pendidikan DPP', 'ketua_divisi')
    },
    {
      id: 'USR-011',
      username: 'kadiv_bisnis',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Bisnis dan Kaderisasi DPP',
      role: 'ketua_divisi',
      divisi: 'bisnis',
      category: 'Ketua Divisi 5: Bisnis & Kaderisasi',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567805',
      email: 'bisnis@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Bisnis dan Kaderisasi DPP', 'ketua_divisi')
    },
    {
      id: 'USR-012',
      username: 'kadiv_hukum',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Hukum dan Advokasi DPP',
      role: 'ketua_divisi',
      divisi: 'hukum',
      category: 'Ketua Divisi 6: Hukum & Advokasi (LBH)',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567806',
      email: 'hukum@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Hukum dan Advokasi DPP', 'ketua_divisi')
    },
    {
      id: 'USR-013',
      username: 'kadiv_umum',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Umum dan Aset DPP',
      role: 'ketua_divisi',
      divisi: 'umum',
      category: 'Ketua Divisi 7: Umum & Aset',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567807',
      email: 'umum@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Umum dan Aset DPP', 'ketua_divisi')
    },
    {
      id: 'USR-014',
      username: 'anggota',
      password: DEFAULT_PASSWORD,
      fullName: 'Anggota Divisi Dakwah DPP',
      role: 'anggota_divisi',
      divisi: 'dakwah',
      category: 'Kader Da\'i Muda (Lisensi Tingkat 1)',
      tenantId: 'DPP_PUSAT',
      phone: '6281234567899',
      email: 'zulkifli@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Anggota Divisi Dakwah DPP', 'anggota_divisi')
    },
    {
      id: 'USR-015',
      username: 'ketua_jabo',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua DPW Jabodetabek',
      role: 'ketua',
      isPengurus: true,
      category: 'Ketua DPW Jabodetabek',
      tenantId: 'DPW_JABO',
      phone: '6281234567891',
      email: 'ketua.jabo@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua DPW Jabodetabek', 'ketua')
    },
    {
      id: 'USR-016',
      username: 'sekretaris_jabo',
      password: DEFAULT_PASSWORD,
      fullName: 'Sekretaris DPW Jabodetabek',
      role: 'sekretaris',
      isPengurus: true,
      category: 'Sekretaris DPW Jabodetabek',
      tenantId: 'DPW_JABO',
      phone: '6281234567898',
      email: 'sekretaris.jabo@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Sekretaris DPW Jabodetabek', 'sekretaris')
    },
    {
      id: 'USR-017',
      username: 'bendahara_jabo',
      password: DEFAULT_PASSWORD,
      fullName: 'Bendahara DPW Jabodetabek',
      role: 'bendahara',
      isPengurus: true,
      category: 'Bendahara DPW Jabodetabek',
      tenantId: 'DPW_JABO',
      phone: '6281234567897',
      email: 'bendahara.jabo@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Bendahara DPW Jabodetabek', 'bendahara')
    },
    {
      id: 'USR-018',
      username: 'kadiv_dakwah_jabo',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Dakwah DPW Jabodetabek',
      role: 'ketua_divisi',
      divisi: 'dakwah',
      isPengurus: true,
      category: 'Ketua Divisi Dakwah DPW Jabodetabek',
      tenantId: 'DPW_JABO',
      phone: '6281234567895',
      email: 'dakwah.jabo@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Dakwah DPW Jabodetabek', 'ketua_divisi')
    },
    {
      id: 'USR-019',
      username: 'kadiv_hukum_jabo',
      password: DEFAULT_PASSWORD,
      fullName: 'Ketua Divisi Hukum DPW Jabodetabek',
      role: 'ketua_divisi',
      divisi: 'hukum',
      isPengurus: true,
      category: 'Ketua Divisi Hukum DPW Jabodetabek',
      tenantId: 'DPW_JABO',
      phone: '6281234567894',
      email: 'hukum.jabo@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Ketua Divisi Hukum DPW Jabodetabek', 'ketua_divisi')
    },
    {
      id: 'USR-020',
      username: 'anggota_jabo',
      password: DEFAULT_PASSWORD,
      fullName: 'Anggota Divisi Dakwah DPW Jabodetabek',
      role: 'anggota_divisi',
      divisi: 'dakwah',
      isPengurus: true,
      category: 'Anggota Divisi Dakwah DPW Jabodetabek',
      tenantId: 'DPW_JABO',
      phone: '6281234567896',
      email: 'anggota.jabo@apologetislamindonesia.org',
      avatar: buildMonogramAvatar('Anggota Divisi Dakwah DPW Jabodetabek', 'anggota_divisi')
    },
    {
      id: 'KAD-001',
      username: 'kader_ahmad',
      password: DEFAULT_PASSWORD,
      fullName: 'Kader Umum DPW Jabodetabek',
      role: 'kader_biasa',
      isPengurus: false,
      category: 'Kader Biasa (Bukan Pengurus - Akses Ditolak)',
      tenantId: 'DPW_JABO',
      phone: '6281299998888',
      email: 'ahmad.fauzan@gmail.com',
      avatar: buildMonogramAvatar('Kader Umum DPW Jabodetabek', 'kader_biasa'),
      isActive: true
    }
  ];

  let hydrated = false;

  function isDemoEnabled() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function hydrateCustomAccounts() {
    if (hydrated || !isDemoEnabled()) return;
    hydrated = true;
    try {
      const legacyDefaultPassRe = /^(APII@Admin2026|Ketua@2026|Sekretaris@2026|Bendahara@2026|Pembina@2026|Pengawas@2026|Kadiv@2026|Anggota@2026|Jabo@2026|Kader@2026)$/;
      const savedAccounts = typeof localStorage !== 'undefined' ? localStorage.getItem('apii_custom_accounts') : null;
      if (savedAccounts) {
        const parsed = JSON.parse(savedAccounts);
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsed.forEach((p) => {
            if (!p.avatar || String(p.avatar).includes('images.unsplash.com')) {
              p.avatar = buildMonogramAvatar(p.fullName || p.username, p.role);
            }
            if (!p.password || legacyDefaultPassRe.test(String(p.password))) {
              p.password = DEFAULT_PASSWORD;
            }
            const idx = DEMO_ACCOUNTS.findIndex(d => d.id === p.id || d.username === p.username);
            if (idx !== -1) {
              DEMO_ACCOUNTS[idx] = Object.assign({}, DEMO_ACCOUNTS[idx], p);
            } else {
              DEMO_ACCOUNTS.push(p);
            }
          });
        }
      }
    } catch (e) {}
  }

  function persistAccounts() {
    if (!isDemoEnabled()) return;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('apii_custom_accounts', JSON.stringify(DEMO_ACCOUNTS));
      }
    } catch (e) {}
  }

  function getAccounts() {
    hydrateCustomAccounts();
    return DEMO_ACCOUNTS;
  }

  function resolveAccountByUsername(rawUsername) {
    hydrateCustomAccounts();
    const clean = String(rawUsername || '').trim().toLowerCase();
    if (!clean) return null;
    const mapped = USERNAME_ALIASES[clean] || clean;
    return DEMO_ACCOUNTS.find(
      u => u.username.toLowerCase() === mapped || u.username.toLowerCase() === clean
    ) || null;
  }

  function toSnakeUser(acc) {
    const tenantId = acc.tenantId || 'DPP_PUSAT';
    const isNat = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(acc.role) && tenantId === 'DPP_PUSAT';
    return {
      user_id: acc.id,
      username: acc.username,
      fullname: acc.fullName,
      email: acc.email || '',
      phone: acc.phone || '',
      role: acc.role,
      divisi: acc.divisi || '',
      category: acc.category || '',
      wilayah_id: tenantId,
      avatar: acc.avatar || buildMonogramAvatar(acc.fullName, acc.role),
      is_active: acc.isActive !== false,
      is_pengurus: acc.isPengurus !== false && acc.role !== 'kader_biasa',
      is_national_executive: isNat,
      must_change_password: Boolean(acc.mustChangePassword)
    };
  }

  function formatDateTime(d) {
    if (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') {
      return State.formatWaktu(d);
    }
    return d.toISOString();
  }

  function syncDemoSession(sessionRow) {
    if (!isDemoEnabled() || typeof State === 'undefined' || typeof State.getDb !== 'function') return;
    try {
      const db = State.getDb();
      if (db && Array.isArray(db.sessions)) {
        db.sessions = db.sessions.filter(s => !s.isCurrent && s.token !== sessionRow.token);
        db.sessions.forEach(s => { s.isCurrent = false; });
        db.sessions.unshift(sessionRow);
        State.saveDatabase();
      }
    } catch (e) {}
  }

  function revokeDemoSessionsForUser(userId, username) {
    if (!isDemoEnabled() || typeof State === 'undefined' || typeof State.getDb !== 'function') return;
    try {
      const db = State.getDb();
      if (db && Array.isArray(db.sessions)) {
        db.sessions = db.sessions.filter(s => s.userId !== userId && (!username || s.username !== username));
        State.saveDatabase();
      }
    } catch (e) {}
  }

  function saveUser(userData) {
    hydrateCustomAccounts();
    let acc = DEMO_ACCOUNTS.find(u => u.id === userData.id || (userData.username && u.username.toLowerCase() === userData.username.toLowerCase()));
    if (acc) {
      Object.assign(acc, userData);
      if (!acc.avatar || String(acc.avatar).includes('images.unsplash.com')) {
        acc.avatar = buildMonogramAvatar(acc.fullName || acc.username, acc.role);
      }
    } else {
      const resolvedRole = userData.role || 'anggota_divisi';
      acc = Object.assign({
        id: userData.id || ('USR-' + String(DEMO_ACCOUNTS.length + 1).padStart(3, '0')),
        username: userData.username,
        password: userData.password || DEFAULT_PASSWORD,
        fullName: userData.fullName,
        role: resolvedRole,
        divisi: userData.divisi || null,
        category: userData.category || (resolvedRole.toUpperCase() + ' APII'),
        tenantId: userData.tenantId || 'DPP_PUSAT',
        phone: userData.phone || '6281234567899',
        email: userData.email || (userData.username + '@apologetislamindonesia.org'),
        avatar: userData.avatar || buildMonogramAvatar(userData.fullName || userData.username, resolvedRole),
        isActive: userData.isActive !== false,
        isPengurus: userData.isPengurus !== false && resolvedRole !== 'kader_biasa',
        mustChangePassword: Boolean(userData.mustChangePassword)
      }, userData);
      DEMO_ACCOUNTS.push(acc);
    }

    if (acc.isActive === false) {
      revokeDemoSessionsForUser(acc.id, acc.username);
    }
    persistAccounts();
    return acc;
  }

  function toggleUserStatus(userId, isActive) {
    hydrateCustomAccounts();
    const acc = DEMO_ACCOUNTS.find(u => u.id === userId);
    if (!acc) return false;
    acc.isActive = Boolean(isActive);
    if (!acc.isActive) {
      revokeDemoSessionsForUser(userId, acc.username);
    }
    persistAccounts();
    return true;
  }

  function resetPassword(userId, newTempPassword) {
    hydrateCustomAccounts();
    const acc = DEMO_ACCOUNTS.find(u => u.id === userId);
    if (!acc) return null;
    acc.password = newTempPassword || DEFAULT_PASSWORD;
    revokeDemoSessionsForUser(acc.id, acc.username);
    persistAccounts();
    return { username: acc.username, password: acc.password, fullName: acc.fullName, phone: acc.phone };
  }

  // Register DemoBackend handlers when DemoBackend is loaded
  if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
    DemoBackend.register('ping', () => ({
      ok: true,
      data: {
        system: 'SIAP APII v3.4.0 Enterprise (Mode Demo)',
        organisasi: 'Yayasan Apologet Islam Indonesia (APII)',
        status: 'DEMO_ONLINE',
        timestamp: formatDateTime(new Date())
      }
    }));

    DemoBackend.register('login', (payload = {}) => {
      const acc = resolveAccountByUsername(payload.username);
      if (!acc || acc.password !== String(payload.password || '')) {
        return {
          ok: false,
          code: 'VALIDATION',
          error: 'Username jabatan atau kata sandi tidak valid.'
        };
      }
      if (acc.isPengurus === false || acc.role === 'kader_biasa') {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          data: { user: toSnakeUser(acc) },
          error: 'Akses Ditolak: Akun Kader Biasa tidak memiliki mandat kepengurusan. Layanan SIAP APII khusus untuk Pengurus Resmi DPP dan DPW. Akses KTA Digital dan konsultasi tersedia di halaman utama.'
        };
      }
      if (acc.isActive === false) {
        return {
          ok: false,
          code: 'AUTH_EXPIRED',
          error: 'Akun Anda berstatus Demisioner / Dinonaktifkan oleh Administrator.'
        };
      }

      if ((State.getDb().wilayah || []).some(w => w.code === acc.tenantId && (w.isActive === false || w.decision?.phase === 'PAUSED'))) {
        return { ok: false, code: 'PORTAL_CLOSED', error: 'Portal wilayah ini belum dibuka atau sedang dibekukan.' };
      }
      const now = new Date();
      const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const token = 'demo_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
      const loginAt = formatDateTime(now);
      const expiresAt = formatDateTime(expires);
      const deviceLabel = (payload.meta && payload.meta.device)
        ? payload.meta.device
        : ((typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '')) ? 'Mobile Browser / Web' : 'Desktop Browser / Web');

      syncDemoSession({
        token,
        userId: acc.id,
        username: acc.username,
        fullName: acc.fullName,
        role: acc.role,
        tenantId: acc.tenantId,
        wilayahId: acc.tenantId,
        divisi: acc.divisi || null,
        device: deviceLabel,
        ipAddress: '127.0.0.1',
        loginAt,
        expiresAt,
        status: 'AKTIF',
        isCurrent: true
      });

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('LOGIN_SUCCESS', 'Session', acc.id, {
          username: acc.username,
          role: acc.role,
          wilayah_id: acc.tenantId,
          device: deviceLabel
        });
      }

      return {
        ok: true,
        data: {
          token,
          expires_at: expiresAt,
          must_change_password: Boolean(acc.mustChangePassword),
          user: toSnakeUser(acc)
        }
      };
    });

    DemoBackend.register('logout', (payload = {}, session) => {
      const activeToken = (session && session.token) || payload.token || '';
      if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
        const db = State.getDb();
        if (db && Array.isArray(db.sessions)) {
          db.sessions = db.sessions.filter(s => !s.isCurrent && (!activeToken || s.token !== activeToken));
          State.saveDatabase();
        }
        if (typeof State.logAudit === 'function') {
          const uid = (session && session.user && (session.user.id || session.user.userId)) || 'SYSTEM';
          const uname = (session && session.user && session.user.username) || '';
          State.logAudit('LOGOUT', 'Session', uid, { username: uname });
        }
      }
      return {
        ok: true,
        data: { message: 'Berhasil keluar dari SIAP APII (Mode Demo).' }
      };
    });

    DemoBackend.register('getBootstrap', (payload = {}, session) => {
      hydrateCustomAccounts();
      const userId = session && session.user && (session.user.id || session.user.userId);
      const username = session && session.user && session.user.username;
      const acc = DEMO_ACCOUNTS.find(u => u.id === userId || (username && u.username === username));
      if (!acc) {
        return {
          ok: false,
          code: 'AUTH_EXPIRED',
          error: 'Sesi demo tidak ditemukan. Silakan masuk kembali.'
        };
      }
      if (acc.isActive === false || acc.isPengurus === false || acc.role === 'kader_biasa') {
        return {
          ok: false,
          code: 'AUTH_EXPIRED',
          error: 'Akun tidak aktif atau tidak memiliki izin pengurus.'
        };
      }
      const roleDef = (typeof CONFIG !== 'undefined' && CONFIG.ROLES && CONFIG.ROLES[acc.role]) || {};
      const db = typeof State !== 'undefined' && typeof State.getDb === 'function' ? State.getDb() : {};
      return {
        ok: true,
        data: {
          user: toSnakeUser(acc),
          permissions: roleDef.permissions || [],
          allowed_workspaces: roleDef.allowedWorkspaces || ['dashboard'],
          must_change_password: Boolean(acc.mustChangePassword),
          wilayah_list: db.wilayah || [],
          settings: db.settings || {}
        }
      };
    });

    DemoBackend.register('changePassword', (payload = {}, session) => {
      hydrateCustomAccounts();
      const oldPassword = payload.old_password;
      const newPassword = payload.new_password;
      if (!oldPassword || !newPassword) {
        return { ok: false, code: 'VALIDATION', error: 'Kata sandi lama dan baru wajib diisi.' };
      }
      const newPwdStr = String(newPassword || '');
      if (newPwdStr.length < 8 || !/[A-Za-z]/.test(newPwdStr) || !/\d/.test(newPwdStr)) {
        return { ok: false, code: 'VALIDATION', error: 'Kata sandi baru minimal 8 karakter dan mengandung huruf serta angka.' };
      }
      const userId = session && session.user && (session.user.id || session.user.userId);
      const username = session && session.user && session.user.username;
      const acc = DEMO_ACCOUNTS.find(u => u.id === userId || (username && u.username === username));
      if (!acc) {
        return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak ditemukan.' };
      }
      if (acc.password !== String(oldPassword)) {
        return { ok: false, code: 'VALIDATION', error: 'Kata sandi lama tidak sesuai.' };
      }
      acc.password = String(newPassword);
      acc.mustChangePassword = false;
      persistAccounts();
      const newToken = 'demo_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
      if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
        const db = State.getDb();
        if (db && Array.isArray(db.sessions)) {
          const oldTok = session && session.token;
          db.sessions = db.sessions.filter(s => (s.userId !== acc.id && s.username !== acc.username) || (oldTok && s.token === oldTok));
          const cur = db.sessions.find(s => oldTok && s.token === oldTok);
          if (cur) {
            cur.token = newToken;
            cur.sessionId = newToken.slice(0, 16);
          }
          State.saveDatabase();
        }
      }
      return {
        ok: true,
        data: {
          user: toSnakeUser(acc),
          token: newToken,
          must_change_password: false,
          message: 'Kata sandi berhasil diperbarui.'
        }
      };
    });

    DemoBackend.register('getUsersList', (payload = {}, session) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin Nasional yang berwenang mengakses IAM.' };
      hydrateCustomAccounts();
      return {
        ok: true,
        data: {
          list: DEMO_ACCOUNTS.map(toSnakeUser)
        }
      };
    });

    DemoBackend.register('getMandates', (payload = {}, session) => {
      if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (session.user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Daftar mandat tidak tersedia untuk peran ini.' };
      return { ok: true, data: { list: [], message: 'Mode demo tidak memuat atau mengesahkan mandat organisasi.' } };
    });
    ['proposeMandate', 'decideMandate', 'revokeMandate'].forEach((action) => {
      DemoBackend.register(action, (payload = {}, session) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
        return { ok: false, code: 'MANDATE_DEMO_DISABLED', error: 'Usulan dan pengesahan mandat hanya tersedia melalui backend server dengan bukti keputusan DPP privat.' };
      });
    });

    DemoBackend.register('saveUser', (payload = {}, session) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin Nasional yang berwenang mengelola akun.' };
      hydrateCustomAccounts();
      const targetId = payload.user_id || payload.id;
      const existing = DEMO_ACCOUNTS.find(account => account.id === targetId);
      if (!existing) {
        return { ok: false, code: 'MANDATE_APPROVAL_REQUIRED', error: 'Akun baru dengan jabatan atau wilayah belum dapat dibuat. Tunggu alur mandat dengan keputusan dan pengesahan resmi.' };
      }
      const sameRole = String(payload.role ?? existing.role ?? 'anggota_divisi').trim().toLowerCase() === String(existing.role || 'anggota_divisi').trim().toLowerCase();
      const sameTenant = String(payload.wilayah_id ?? payload.tenant_id ?? existing.tenantId ?? 'DPP_PUSAT').trim().toUpperCase() === String(existing.tenantId || 'DPP_PUSAT').trim().toUpperCase();
      const sameDivision = String(payload.divisi ?? existing.divisi ?? '').trim().toLowerCase() === String(existing.divisi || '').trim().toLowerCase();
      if (!sameRole || !sameTenant || !sameDivision) {
        return { ok: false, code: 'MANDATE_APPROVAL_REQUIRED', error: 'Perubahan jabatan, divisi, atau wilayah memerlukan mandat dengan keputusan dan pengesahan resmi.' };
      }
      const saved = saveUser({
        id: targetId,
        username: payload.username,
        fullName: payload.fullname || payload.full_name,
        email: payload.email,
        phone: payload.phone,
        role: payload.role,
        divisi: payload.divisi,
        tenantId: payload.wilayah_id || payload.tenant_id || 'DPP_PUSAT',
        isActive: payload.is_active !== false,
        password: payload.password || DEFAULT_PASSWORD,
        mustChangePassword: Boolean(payload.reset_password)
      });
      return {
        ok: true,
        data: {
          user: toSnakeUser(saved),
          temp_password: saved.password,
          message: 'Data akun pengurus berhasil disimpan.'
        }
      };
    });

    DemoBackend.register('resetUserPassword', (payload = {}, session) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin Nasional yang berwenang mengatur ulang sandi.' };
      const targetId = payload.target_user_id;
      const res = resetPassword(targetId, payload.new_temporary_password || DEFAULT_PASSWORD);
      if (!res) {
        return { ok: false, code: 'NOT_FOUND', error: 'Pengguna target tidak ditemukan.' };
      }
      const acc = resolveAccountByUsername(res.username);
      if (acc) {
        acc.mustChangePassword = true;
        persistAccounts();
      }
      return {
        ok: true,
        data: {
          user: acc ? toSnakeUser(acc) : null,
          temp_password: res.password,
          message: 'Kata sandi sementara berhasil diatur ulang.'
        }
      };
    });
  }

  return {
    DEFAULT_PASSWORD,
    USERNAME_ALIASES,
    buildMonogramAvatar,
    getAccounts,
    resolveAccountByUsername,
    saveUser,
    toggleUserStatus,
    resetPassword,
    toSnakeUser
  };
})();

if (typeof window !== 'undefined') {
  window.DemoAccounts = DemoAccounts;
}
