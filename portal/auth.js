/**
 * SIAP APII Enterprise v3.2.0 - Authentication & RBAC Session Manager
 * Routes login, logout, restoreSession, and changePassword through Repo.call.
 * Server mode stores ONLY minimal session meta + token (never db snapshot, never demo passwords).
 */

const Auth = (() => {
  const STORAGE_KEY = (typeof CONFIG !== 'undefined' && CONFIG.SESSION_STORAGE_KEY) || 'siap_apii_session_v3';
  const VALID_WORKSPACES = [
    'dashboard', 'surat', 'disposisi', 'kas', 'proker',
    'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'audit', 'sistem', 'publikasi'
  ];
  let currentSession = null;
  let lastAuthMessage = '';

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function normalizeUser(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeUser === 'function') {
      return Adapters.normalizeUser(raw);
    }
    const role = raw.role || 'anggota_divisi';
    const tenantId = raw.tenantId || raw.wilayah_id || 'DPP_PUSAT';
    const fullName = raw.fullName || raw.fullname || raw.username || '';
    const isNationalExecutive = raw.isNationalExecutive !== undefined
      ? Boolean(raw.isNationalExecutive)
      : (raw.is_national_executive !== undefined
        ? Boolean(raw.is_national_executive)
        : (['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(role) && tenantId === 'DPP_PUSAT'));
    return {
      id: raw.id || raw.userId || raw.user_id || '',
      userId: raw.userId || raw.user_id || raw.id || '',
      username: raw.username || '',
      fullName,
      role,
      divisi: raw.divisi || null,
      category: raw.category || ((typeof CONFIG !== 'undefined' && CONFIG.ROLES && CONFIG.ROLES[role]) ? CONFIG.ROLES[role].label : role),
      tenantId,
      wilayahId: tenantId,
      homeTenantId: raw.homeTenantId || raw.home_tenant_id || tenantId,
      phone: raw.phone || '',
      email: raw.email || '',
      avatar: raw.avatar || '',
      isActive: raw.isActive !== false && raw.is_active !== false,
      isPengurus: raw.isPengurus !== false && raw.is_pengurus !== false && role !== 'kader_biasa',
      mustChangePassword: Boolean(raw.mustChangePassword || raw.must_change_password),
      isNationalExecutive,
      isPembinaReadOnly: role === 'pembina',
      isPengawasReadOnly: role === 'pengawas'
    };
  }

  function serializeMinimalSession(session) {
    if (!session || !session.user) return null;
    const u = session.user;
    return {
      token: session.token || '',
      userId: u.id || u.userId || '',
      username: u.username || '',
      fullName: u.fullName || '',
      role: u.role || '',
      mandateId: u.mandateId || '',
      tenantId: u.tenantId || 'DPP_PUSAT',
      divisi: u.divisi || null,
      expiresAt: session.expiresAt || '',
      mustChangePassword: Boolean(session.mustChangePassword || u.mustChangePassword),
      user: {
        id: u.id || u.userId || '',
        userId: u.userId || u.id || '',
        username: u.username || '',
        fullName: u.fullName || '',
        role: u.role || '',
        mandateId: u.mandateId || '',
        divisi: u.divisi || null,
        category: u.category || '',
        tenantId: u.tenantId || 'DPP_PUSAT',
        wilayahId: u.tenantId || 'DPP_PUSAT',
        homeTenantId: u.homeTenantId || u.tenantId || 'DPP_PUSAT',
        phone: u.phone || '',
        email: u.email || '',
        avatar: u.avatar || '',
        isActive: u.isActive !== false,
        isPengurus: u.isPengurus !== false,
        mustChangePassword: Boolean(session.mustChangePassword || u.mustChangePassword),
        isNationalExecutive: Boolean(u.isNationalExecutive),
        isPembinaReadOnly: u.role === 'pembina',
        isPengawasReadOnly: u.role === 'pengawas'
      }
    };
  }

  function saveSessionToStorage(session) {
    currentSession = serializeMinimalSession(session);
    try {
      if (typeof localStorage !== 'undefined' && currentSession) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSession));
      }
    } catch (e) {
      console.warn('Gagal menyimpan sesi pengurus:', e);
    }
    return currentSession;
  }

  function clearStoredSession() {
    currentSession = null;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) { }
  }

  function loadStoredSession() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.user || !parsed.token) return null;
      if (parsed.user.isActive === false || parsed.user.isPengurus === false || parsed.user.role === 'kader_biasa') {
        clearStoredSession();
        return null;
      }
      if (parsed.expiresAt) {
        let expMs = NaN;
        if (typeof Adapters !== 'undefined' && typeof Adapters.parseDate === 'function') {
          expMs = Adapters.parseDate(parsed.expiresAt).getTime();
        } else if (typeof State !== 'undefined' && typeof State.parseDate === 'function') {
          expMs = State.parseDate(parsed.expiresAt).getTime();
        } else {
          expMs = Date.parse(parsed.expiresAt);
        }
        if (Number.isFinite(expMs) && expMs < Date.now()) {
          clearStoredSession();
          return null;
        }
      }
      parsed.user = normalizeUser(parsed.user);
      currentSession = parsed;
      return currentSession;
    } catch (e) {
      clearStoredSession();
      return null;
    }
  }

  function syncDemoReferenceVisibility() {
    if (typeof document === 'undefined') return;
    const demo = isDemoMode();
    const quickPresentation = Boolean(typeof window !== 'undefined' && window.__APII_CONFIG__ && window.__APII_CONFIG__.PRESENTATION_QUICK_LOGIN);
    const refBox = document.getElementById('login-jabatan-reference');
    if (refBox) {
      if (demo || quickPresentation) {
        refBox.classList.remove('hidden');
        refBox.hidden = false;
        refBox.open = true;
        if (refBox.style) refBox.style.display = '';
      } else {
        refBox.classList.add('hidden');
        refBox.hidden = true;
        if (refBox.style) refBox.style.display = 'none';
      }
    }
    const pwdInput = document.getElementById('login-password');
    if (pwdInput) {
      pwdInput.placeholder = 'Masukkan kata sandi pengurus';
    }
  }

  let demoBannerResizeBound = false;

  function setRootCssVar(name, val) {
    if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.style) return;
    if (typeof document.documentElement.style.setProperty === 'function') {
      document.documentElement.style.setProperty(name, val);
    } else {
      document.documentElement.style[name] = val;
    }
  }

  function syncDemoBannerOffset() {
    const banner = typeof document !== 'undefined' ? document.getElementById('portal-demo-mode-banner') : null;
    if (!banner || banner.classList.contains('hidden') || (banner.style && banner.style.display === 'none')) {
      setRootCssVar('--demo-banner-h', '0px');
      return;
    }
    const rect = typeof banner.getBoundingClientRect === 'function' ? banner.getBoundingClientRect() : null;
    const h = rect && rect.height ? Math.ceil(rect.height) : (banner.offsetHeight || 44);
    setRootCssVar('--demo-banner-h', `${h}px`);
  }

  function ensureDemoBanner() {
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return;
    const demo = isDemoMode();
    let banner = document.getElementById('portal-demo-mode-banner');
    if (!demo) {
      if (banner) {
        banner.classList.add('hidden');
        if (banner.style) banner.style.display = 'none';
      }
      syncDemoBannerOffset();
      return;
    }

    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'portal-demo-mode-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');
      banner.className = 'fixed top-0 left-0 right-0 z-[55] w-full bg-[#FCF1DF] text-[#7A4B12] border-b border-[#D9E2DC] px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2';
      banner.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="px-2 py-0.5 rounded-[3px] bg-[#9A3412] text-[#FFFFFF] text-[11px] font-mono font-bold tracking-wide shrink-0">MODE DEMO</span>
          <span class="leading-snug">Data contoh tersimpan di browser ini.</span>
        </div>
        <button type="button" id="btn-exit-demo-mode" class="min-h-[44px] px-3 py-1.5 bg-[#FFFFFF] border border-[#1F2937] text-[#7A4B12] hover:bg-[#F3F5F3] font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#9A3412]">
          Mode server
        </button>
      `;
      if (typeof document.body.insertBefore === 'function' && document.body.firstChild) {
        document.body.insertBefore(banner, document.body.firstChild);
      } else {
        document.body.appendChild(banner);
      }
      const exitBtn = document.getElementById('btn-exit-demo-mode');
      if (exitBtn) {
        exitBtn.addEventListener('click', () => {
          try {
            if (typeof window !== 'undefined' && window.sessionStorage) {
              window.sessionStorage.removeItem((typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_SESSION_KEY) || 'siap_apii_runtime_mode');
            }
            if (typeof window !== 'undefined' && window.location) {
              const url = new URL(window.location.href);
              url.searchParams.set('demo', '0');
              window.location.href = url.toString();
            }
          } catch (e) { }
        });
      }
      if (typeof ResizeObserver !== 'undefined') {
        try {
          new ResizeObserver(() => syncDemoBannerOffset()).observe(banner);
        } catch (e) { }
      }
      if (!demoBannerResizeBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        demoBannerResizeBound = true;
        window.addEventListener('resize', syncDemoBannerOffset);
      }
    }

    if (!document.getElementById('demo-public-link') && banner.querySelector) {
      const link = document.createElement('a');
      link.id = 'demo-public-link';
      link.textContent = 'Lihat web publik';
      link.href = (window.location.hostname === 'apologetislamindonesia.web.id' && /^\/siap-demo-live(?:\/|$)/.test(window.location.pathname || ''))
        ? '/siap-demo-live/public/?demo=1' : '../public/?demo=1';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'font-bold underline';
      banner.appendChild(link);
    }
    const exitBtn = document.getElementById('btn-exit-demo-mode');
    if (exitBtn) {
      const host = (typeof window !== 'undefined' && window.location && window.location.hostname)
        ? String(window.location.hostname).toLowerCase()
        : '';
      const isDedicatedDemoHost = /^(www\.)?siapii\.sigitadi\.id$/i.test(host);
      exitBtn.classList.toggle('hidden', isDedicatedDemoHost);
    }

    banner.classList.remove('hidden');
    if (banner.style) banner.style.display = 'flex';
    syncDemoBannerOffset();
  }

  function showServerErrorScreen(message) {
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return;
    let screen = document.getElementById('portal-server-error-screen');
    if (!screen) {
      screen = document.createElement('section');
      screen.id = 'portal-server-error-screen';
      screen.setAttribute('role', 'alert');
      screen.setAttribute('aria-labelledby', 'server-error-title');
      screen.className = 'fixed inset-0 z-[65] bg-[#FFFFFF] flex items-center justify-center p-4';
      screen.innerHTML = `
        <div class="max-w-md w-full bg-[#FFFFFF] border-2 border-[#1F2937] shadow-float p-6 flex flex-col gap-4">
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-[28px] text-[#9A2121] shrink-0" aria-hidden="true">cloud_off</span>
            <div>
              <h2 id="server-error-title" class="font-display font-bold text-xl text-[#1F2937]">Koneksi Server Bermasalah</h2>
              <p id="portal-server-error-text" class="text-xs text-[#4B5563] mt-1 leading-relaxed"></p>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#D9E2DC]">
            <button type="button" id="btn-retry-server-connection"
              class="min-h-[44px] px-4 py-2 bg-[#9A3412] hover:bg-[#7C2D12] text-[#FFFFFF] font-bold text-xs border border-[#1F2937] shadow-btn focus:outline-none focus:ring-2 focus:ring-[#9A3412] focus:ring-offset-2">
              Coba Lagi
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(screen);

      const retryBtn = document.getElementById('btn-retry-server-connection');
      if (retryBtn) {
        retryBtn.addEventListener('click', async () => {
          retryBtn.disabled = true;
          retryBtn.textContent = 'Memeriksa...';
          try {
            await restoreSession();
          } finally {
            retryBtn.disabled = false;
            retryBtn.textContent = 'Coba Lagi';
          }
        });
      }
    }

    const textEl = document.getElementById('portal-server-error-text');
    if (textEl) {
      textEl.textContent = message || 'Server API belum dapat dihubungi atau belum dikonfigurasi. Periksa jaringan lalu tekan Coba Lagi.';
    }
    screen.classList.remove('hidden');
    if (screen.style) screen.style.display = 'flex';
  }

  function hideServerErrorScreen() {
    if (typeof document === 'undefined') return;
    const screen = document.getElementById('portal-server-error-screen');
    if (screen) {
      screen.classList.add('hidden');
      if (screen.style) screen.style.display = 'none';
    }
  }

  function showLoginMessage(msg) {
    if (typeof document === 'undefined') return;
    const banner = document.getElementById('login-error-banner');
    const textEl = document.getElementById('login-error-text');
    if (textEl) textEl.textContent = msg || '';
    if (banner) {
      if (msg) banner.classList.remove('hidden');
      else banner.classList.add('hidden');
    }
  }

  function hydrateBootstrapData(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof State === 'undefined') return;
    const patch = {};
    if (Array.isArray(data.wilayah_list)) {
      patch.wilayah = data.wilayah_list.map(w => (
        typeof Adapters !== 'undefined' && typeof Adapters.normalizeWilayah === 'function'
          ? Adapters.normalizeWilayah(w)
          : w
      ));
    }
    if (data.settings && typeof data.settings === 'object') {
      patch.settings = typeof Adapters !== 'undefined' && typeof Adapters.toCamelCase === 'function'
        ? Adapters.toCamelCase(data.settings)
        : data.settings;
    }
    if (Object.keys(patch).length > 0 && typeof State.patchDb === 'function') {
      State.patchDb(patch);
    }
  }

  let storageSyncBound = false;

  function init() {
    syncDemoReferenceVisibility();
    ensureDemoBanner();
    loadStoredSession();
    if (!storageSyncBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      storageSyncBound = true;
      window.addEventListener('storage', (event) => {
        if (event.key !== STORAGE_KEY) return;
        const prevToken = currentSession && currentSession.token ? currentSession.token : '';
        const prevUser = currentSession && currentSession.user ? (currentSession.user.id || currentSession.user.username) : '';
        if (!event.newValue) {
          clearSessionState();
          if (typeof App !== 'undefined' && typeof App.onSessionLoggedOut === 'function') {
            App.onSessionLoggedOut({ skipToast: true, preserveInput: false });
          }
          return;
        }
        try {
          const parsed = JSON.parse(event.newValue);
          const nextToken = parsed && parsed.token ? parsed.token : '';
          const nextUser = parsed && parsed.user ? (parsed.user.id || parsed.user.username) : '';
          if (nextToken && (nextToken !== prevToken || nextUser !== prevUser)) {
            currentSession = parsed;
            if (typeof window.location !== 'undefined' && typeof window.location.reload === 'function') {
              window.location.reload();
            }
          }
        } catch (_e) {}
      });
    }
  }

  async function login(username, password, mandateId = '') {
    const cleanUser = String(username || '').trim();
    const rawPass = String(password || '');
    if (!cleanUser || !rawPass) {
      return { ok: false, code: 'VALIDATION', error: 'Username jabatan dan kata sandi wajib diisi.' };
    }

    const deviceLabel = (typeof navigator !== 'undefined' && navigator.userAgent)
      ? (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Mobile Browser / Web' : 'Desktop Browser / Web')
      : 'Portal Web Session';

    let res;
    if (typeof Repo !== 'undefined' && typeof Repo.call === 'function') {
      res = await Repo.call('login', {
        username: cleanUser,
        password: rawPass,
        mandate_id: mandateId || undefined,
        meta: { device: deviceLabel }
      }, { skipGlobalAuthHandling: true });
    } else {
      return { ok: false, code: 'NETWORK', error: 'Modul Repo belum dimuat.' };
    }

    if (!res || !res.ok) {
      const isKader = res && res.code === 'FORBIDDEN_ROLE';
      return {
        ok: false,
        code: (res && res.code) || 'VALIDATION',
        isKaderNonPengurus: isKader,
        user: res && res.data && res.data.user ? normalizeUser(res.data.user) : undefined,
        mandates: res && res.data && Array.isArray(res.data.mandates) ? res.data.mandates : [],
        error: (res && res.error) ? res.error : 'Username jabatan atau kata sandi tidak valid.'
      };
    }

    const payloadData = res.data || {};
    const user = normalizeUser(payloadData.user);
    if (!user || user.isPengurus === false || user.role === 'kader_biasa') {
      return {
        ok: false,
        code: 'FORBIDDEN_ROLE',
        isKaderNonPengurus: true,
        user,
        error: 'Akses Ditolak: Anda terdaftar sebagai Kader Biasa (Bukan Pengurus).'
      };
    }
    if (user.isActive === false) {
      return {
        ok: false,
        code: 'AUTH_EXPIRED',
        error: 'Akun Anda berstatus Demisioner / Dinonaktifkan oleh Administrator.'
      };
    }

    const mustChange = Boolean(payloadData.must_change_password || user.mustChangePassword);
    user.mustChangePassword = mustChange;

    const session = saveSessionToStorage({
      token: payloadData.token || '',
      expiresAt: payloadData.expires_at || '',
      mustChangePassword: mustChange,
      user
    });

    lastAuthMessage = '';
    hideServerErrorScreen();

    if (typeof window !== 'undefined' && window.App && typeof window.App.onSessionChanged === 'function') {
      window.App.onSessionChanged(session);
    }

    if (mustChange && typeof Repo !== 'undefined' && typeof Repo.openForcedPasswordModal === 'function') {
      Repo.openForcedPasswordModal('Akun Anda masih menggunakan kata sandi sementara. Silakan ganti kata sandi sebelum melanjutkan.');
    }

    return { ok: true, session, mustChangePassword: mustChange };
  }

  async function loginAsUser(username) {
    if (!isDemoMode() || typeof DemoAccounts === 'undefined') {
      return null;
    }
    const acc = DemoAccounts.resolveAccountByUsername(username);
    if (!acc) return null;
    if (acc.isPengurus === false || acc.role === 'kader_biasa') {
      if (typeof window !== 'undefined' && window.App && typeof window.App.showKaderAccessDeniedModal === 'function') {
        window.App.showKaderAccessDeniedModal(acc);
      } else if (typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
        window.App.showToast('Akses Ditolak: Kader biasa (bukan pengurus) dilarang masuk Portal Pengurus!', 'error');
      }
      return null;
    }
    if (acc.isActive === false) {
      return null;
    }
    const res = await login(acc.username, acc.password);
    return res && res.ok ? res.session : null;
  }

  async function logout(opts = {}) {
    const activeToken = currentSession && currentSession.token ? currentSession.token : '';
    if (activeToken && typeof Repo !== 'undefined' && typeof Repo.call === 'function') {
      try {
        await Repo.call('logout', {}, { token: activeToken, skipGlobalAuthHandling: true });
      } catch (e) { }
    }
    clearStoredSession();
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.resetInMemoryDb === 'function') {
      State.resetInMemoryDb();
    }
    if (typeof Repo !== 'undefined' && typeof Repo.closeForcedPasswordModal === 'function') {
      Repo.closeForcedPasswordModal();
    }
    if (typeof window !== 'undefined' && window.App && typeof window.App.onSessionLoggedOut === 'function') {
      window.App.onSessionLoggedOut(opts);
    }
    return { ok: true };
  }

  function handleAuthExpired(reason) {
    const msg = reason || 'Sesi pengurus telah berakhir atau dicabut. Silakan masuk kembali.';
    lastAuthMessage = msg;
    clearStoredSession();
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.resetInMemoryDb === 'function') {
      State.resetInMemoryDb();
    }
    if (typeof Repo !== 'undefined' && typeof Repo.closeForcedPasswordModal === 'function') {
      Repo.closeForcedPasswordModal();
    }
    if (typeof window !== 'undefined' && window.App && typeof window.App.onSessionLoggedOut === 'function') {
      window.App.onSessionLoggedOut({ skipToast: true });
    }
    showLoginMessage(msg);
    if (typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
      window.App.showToast(msg, 'warning');
    }
  }

  async function restoreSession() {
    syncDemoReferenceVisibility();
    ensureDemoBanner();

    const stored = loadStoredSession();
    const demo = isDemoMode();

    if (!demo && typeof ApiClient !== 'undefined' && !ApiClient.getApiUrl()) {
      showServerErrorScreen('Endpoint server API belum dikonfigurasi. Atur URL Apps Script atau buka halaman dengan ?demo=1 untuk Mode Demo.');
      return { ok: false, authenticated: false, code: 'NETWORK' };
    }

    if (!stored || !stored.token) {
      if (!demo && typeof Repo !== 'undefined') {
        const pingRes = await Repo.call('ping', {}, { skipGlobalAuthHandling: true });
        if (!pingRes.ok && pingRes.code === 'NETWORK') {
          showServerErrorScreen(pingRes.error || 'Tidak dapat terhubung ke server API.');
          return { ok: false, authenticated: false, code: 'NETWORK', error: pingRes.error };
        }
      }
      hideServerErrorScreen();
      return { ok: true, authenticated: false };
    }

    if (typeof Repo === 'undefined' || typeof Repo.call !== 'function') {
      return { ok: false, authenticated: false, code: 'NETWORK' };
    }

    const res = await Repo.call('getBootstrap', {}, { token: stored.token, skipGlobalAuthHandling: true });
    if (res && res.ok) {
      hideServerErrorScreen();
      const data = res.data || {};
      const user = normalizeUser(data.user || stored.user);
      const mustChange = Boolean(data.must_change_password || (user && user.mustChangePassword));
      if (user) user.mustChangePassword = mustChange;
      hydrateBootstrapData(data);
      const session = saveSessionToStorage({
        token: stored.token,
        expiresAt: stored.expiresAt || '',
        mustChangePassword: mustChange,
        user
      });
      if (mustChange && typeof Repo.openForcedPasswordModal === 'function') {
        Repo.openForcedPasswordModal('Anda wajib mengganti kata sandi sementara sebelum mengakses sistem.');
      }
      return { ok: true, authenticated: true, session, mustChangePassword: mustChange };
    }

    if (res && res.code === 'AUTH_EXPIRED') {
      hideServerErrorScreen();
      handleAuthExpired(res.error || 'Sesi pengurus telah berakhir. Silakan login kembali.');
      return { ok: false, authenticated: false, code: 'AUTH_EXPIRED', error: res.error };
    }

    if (!demo && res && res.code === 'NETWORK') {
      showServerErrorScreen(res.error || 'Gagal menghubungi server API.');
      return { ok: false, authenticated: false, code: 'NETWORK', error: res.error };
    }

    clearStoredSession();
    return { ok: false, authenticated: false, code: (res && res.code) || 'AUTH_EXPIRED', error: res && res.error };
  }

  async function changePassword(oldPassword, newPassword) {
    if (!currentSession || !currentSession.token) {
      return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif. Silakan masuk kembali.' };
    }
    const res = await Repo.call('changePassword', {
      old_password: String(oldPassword || ''),
      new_password: String(newPassword || '')
    }, {
      token: currentSession.token,
      skipGlobalAuthHandling: true
    });

    if (!res.ok) {
      if (res.code === 'AUTH_EXPIRED') {
        handleAuthExpired(res.error);
      }
      return res;
    }

    const data = res.data || {};
    const updatedUser = data.user ? normalizeUser(data.user) : currentSession.user;
    if (updatedUser) updatedUser.mustChangePassword = false;

    saveSessionToStorage({
      token: data.token || currentSession.token,
      expiresAt: currentSession.expiresAt || '',
      mustChangePassword: false,
      user: updatedUser
    });

    if (typeof Repo !== 'undefined' && typeof Repo.closeForcedPasswordModal === 'function') {
      Repo.closeForcedPasswordModal();
    }

    return res;
  }

  async function onTenantChanged(tenantCode, activeWorkspace = 'dashboard') {
    const user = getCurrentUser();
    if (!user) return { ok: false, code: 'AUTH_EXPIRED' };
    if (!user.isNationalExecutive && user.tenantId !== tenantCode) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akun pengurus wilayah tidak dapat mengganti yurisdiksi.' };
    }
    const prevTenant = user.tenantId;
    const prevSessionTenant = currentSession.tenantId;
    if (!user.homeTenantId) user.homeTenantId = prevTenant;
    user.tenantId = tenantCode;
    user.wilayahId = tenantCode;
    currentSession.tenantId = tenantCode;
    saveSessionToStorage(currentSession);
    if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
      let res;
      try {
        res = await Repo.loadWorkspace(activeWorkspace || 'dashboard', { tenant: tenantCode });
      } catch (error) {
        res = { ok: false, error: 'Gagal memuat wilayah kerja.' };
      }
      if (res && res.ok === false) {
        user.tenantId = prevTenant;
        user.wilayahId = prevTenant;
        currentSession.tenantId = prevSessionTenant;
        saveSessionToStorage(currentSession);
      }
      return res;
    }
    return { ok: true };
  }

  function isAuthenticated() {
    return !!(currentSession && currentSession.user && currentSession.user.isPengurus !== false && currentSession.user.role !== 'kader_biasa');
  }

  function getCurrentUser() {
    return isAuthenticated() ? currentSession.user : null;
  }

  function getSession() {
    return isAuthenticated() ? currentSession : null;
  }

  function getToken() {
    return isAuthenticated() ? (currentSession.token || '') : '';
  }

  function getLastAuthMessage() {
    return lastAuthMessage;
  }

  function hasPermission(permission) {
    const user = getCurrentUser();
    if (!user) return false;
    if (user.role === 'superadmin') return true;
    if (user.isPengurus === false || user.role === 'kader_biasa') return false;

    if (user.role === 'ketua_divisi') {
      if (permission === 'advokasi:manage' && user.divisi !== 'hukum') return false;
      if (permission === 'muallaf:manage' && user.divisi !== 'dakwah') return false;
      if (permission === 'aset:loan' && user.divisi !== 'umum' && user.divisi !== 'dakwah') return false;
      if (permission === 'cms:write' && String(user.divisi || '').toLowerCase() !== 'humas') return false;
    }

    if (user.role === 'anggota_divisi') {
      if (permission === 'muallaf:manage' && user.divisi !== 'dakwah') return false;
    }

    const roleDef = (typeof CONFIG !== 'undefined' && CONFIG.ROLES) ? CONFIG.ROLES[user.role] : null;
    if (!roleDef) return false;
    if (roleDef.permissions.includes('*')) return true;
    return roleDef.permissions.includes(permission);
  }

  function canAccessWorkspace(workspaceName) {
    if (!VALID_WORKSPACES.includes(workspaceName)) return false;
    const user = getCurrentUser();
    if (!user) return false;
    if (user.role === 'superadmin') return true;
    if (user.isPengurus === false || user.role === 'kader_biasa') return false;
    if (workspaceName === 'sistem') {
      return (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas')
        || (['ketua', 'sekretaris'].includes(user.role) && String(user.tenantId || '').toUpperCase() === 'DPP_PUSAT');
    }

    if (user.role === 'ketua_divisi') {
      if (workspaceName === 'advokasi') return user.divisi === 'hukum';
      if (workspaceName === 'muallaf') return user.divisi === 'dakwah' || user.divisi === 'umum';
      if (workspaceName === 'publikasi') return String(user.divisi || '').toLowerCase() === 'humas';
    }

    if (user.role === 'anggota_divisi') {
      if (workspaceName === 'muallaf') return user.divisi === 'dakwah';
    }

    const roleDef = (typeof CONFIG !== 'undefined' && CONFIG.ROLES) ? CONFIG.ROLES[user.role] : null;
    if (!roleDef || !Array.isArray(roleDef.allowedWorkspaces)) return false;
    return roleDef.allowedWorkspaces.includes(workspaceName);
  }

  function isReadOnly() {
    const user = getCurrentUser();
    if (!user) return false;
    return !!(user.role === 'pembina' || user.role === 'pengawas' || user.isPembinaReadOnly || user.isPengawasReadOnly);
  }

  function getRoleDutySummary() {
    const user = getCurrentUser();
    if (!user) return '';
    const roleDef = (typeof CONFIG !== 'undefined' && CONFIG.ROLES) ? CONFIG.ROLES[user.role] : null;
    return roleDef ? roleDef.desc : '';
  }

  function getRoleTitleByYurisdiksi(role, tenantId, divisi) {
    const isPusat = !tenantId || tenantId === 'DPP_PUSAT';
    let wilayahName = 'DPW Jabodetabek';
    if (!isPusat) {
      const list = (typeof State !== 'undefined' && typeof State.getWilayahList === 'function')
        ? State.getWilayahList()
        : ((typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) ? CONFIG.TENANTS : []);
      const match = Array.isArray(list) ? list.find(w => w.code === tenantId || w.id === tenantId) : null;
      if (match && match.name) {
        wilayahName = match.name;
      } else {
        wilayahName = String(tenantId).replace(/^DPW_/i, 'DPW ');
      }
    }
    let divName = '';
    if (divisi && typeof CONFIG !== 'undefined' && CONFIG.DIVISIONS) {
      const dObj = CONFIG.DIVISIONS.find(d => d.code === divisi);
      divName = dObj ? dObj.name.replace('Divisi ', '') : divisi.toUpperCase();
    }

    switch (role) {
      case 'superadmin':
        return 'Super Administrator Nasional';
      case 'ketua':
        return isPusat ? 'Ketua Umum DPP' : `Ketua ${wilayahName}`;
      case 'sekretaris':
        return isPusat ? 'Sekretaris Umum DPP' : `Sekretaris ${wilayahName}`;
      case 'bendahara':
        return isPusat ? 'Bendahara Umum DPP' : `Bendahara ${wilayahName}`;
      case 'pembina':
        return 'Dewan Pembina (Executive Read-Only)';
      case 'pengawas':
        return 'Dewan Pengawas (Forensic Audit Read-Only)';
      case 'ketua_divisi':
        return isPusat ? `Ketua Divisi ${divName} DPP` : `Ketua Divisi ${divName} ${wilayahName}`;
      case 'anggota_divisi':
        return isPusat ? `Anggota Divisi ${divName} DPP` : `Anggota Divisi ${divName} ${wilayahName}`;
      default:
        return 'Kader Biasa (Non-Pengurus)';
    }
  }

  function getAllAccounts() {
    if (isDemoMode() && typeof DemoAccounts !== 'undefined' && typeof DemoAccounts.getAccounts === 'function') {
      return DemoAccounts.getAccounts();
    }
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      return Array.isArray(db.users) ? db.users : [];
    }
    return [];
  }

  function saveUser(userData) {
    if (isDemoMode() && typeof DemoAccounts !== 'undefined') {
      const acc = DemoAccounts.saveUser(userData);
      if (acc && acc.isActive === false) {
        const current = getCurrentUser();
        if (current && (current.id === acc.id || current.username === acc.username)) {
          logout({ skipToast: true });
        }
      }
      return acc;
    }
    return null;
  }

  function toggleUserStatus(userId, isActive) {
    if (isDemoMode() && typeof DemoAccounts !== 'undefined') {
      const ok = DemoAccounts.toggleUserStatus(userId, isActive);
      if (ok && !isActive) {
        const current = getCurrentUser();
        if (current && current.id === userId) {
          logout({ skipToast: true });
        }
      }
      return ok;
    }
    return false;
  }

  function resetPassword(userId, newTempPassword) {
    if (isDemoMode() && typeof DemoAccounts !== 'undefined') {
      const res = DemoAccounts.resetPassword(userId, newTempPassword);
      if (res) {
        const current = getCurrentUser();
        if (current && current.id === userId) {
          logout({ skipToast: true });
        }
      }
      return res;
    }
    return null;
  }

  function normalizePhoneNumber(rawPhone) {
    const digits = String(rawPhone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return '62' + digits.slice(1);
    return digits;
  }

  function resolveOfficerContact(role, tenantId, divisi = null) {
    const targetRole = String(role || 'ketua').toLowerCase();
    const targetTenant = tenantId || 'DPP_PUSAT';
    const pool = getAllAccounts().filter(u => u.isActive !== false && u.isPengurus !== false && u.role !== 'kader_biasa');

    let match = null;
    if (targetRole === 'ketua_divisi' && divisi) {
      match = pool.find(u => u.role === 'ketua_divisi' && u.tenantId === targetTenant && u.divisi === divisi)
        || pool.find(u => u.role === 'ketua_divisi' && u.tenantId === 'DPP_PUSAT' && u.divisi === divisi);
    } else {
      match = pool.find(u => u.role === targetRole && u.tenantId === targetTenant && (!divisi || u.divisi === divisi));
    }

    const tenantSettings = (typeof State !== 'undefined' && typeof State.getTenantSettings === 'function')
      ? State.getTenantSettings(targetTenant)
      : null;

    if (match) {
      let resolvedName = match.fullName;
      if (tenantSettings) {
        if (targetRole === 'ketua' && tenantSettings.ketuaNama && match.tenantId === targetTenant) {
          resolvedName = tenantSettings.ketuaNama;
        } else if (targetRole === 'sekretaris' && tenantSettings.sekretarisNama && match.tenantId === targetTenant) {
          resolvedName = tenantSettings.sekretarisNama;
        }
      }
      return {
        name: resolvedName,
        role: getRoleTitleByYurisdiksi(targetRole, match.tenantId, match.divisi || divisi),
        phone: normalizePhoneNumber(match.phone),
        tenantId: match.tenantId,
        divisi: match.divisi || divisi || null,
        email: match.email || ''
      };
    }

    if (targetRole === 'ketua_divisi' && divisi && typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DIVISIONS)) {
      const divDef = CONFIG.DIVISIONS.find(d => d.code === divisi);
      if (divDef) {
        return {
          name: divDef.head,
          role: getRoleTitleByYurisdiksi('ketua_divisi', targetTenant, divisi),
          phone: normalizePhoneNumber(divDef.phone),
          tenantId: targetTenant,
          divisi: divisi,
          email: ''
        };
      }
    }

    if (tenantSettings && (tenantSettings.ketuaNama || tenantSettings.sekretarisNama)) {
      const fallbackName = targetRole === 'sekretaris'
        ? (tenantSettings.sekretarisNama || 'Sekretaris APII')
        : (tenantSettings.ketuaNama || 'Ketua APII');
      const fallbackPhone = normalizePhoneNumber(tenantSettings.kopTelepon)
        || normalizePhoneNumber((typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS) && (CONFIG.TENANTS.find(t => t.code === targetTenant) || {}).phone) || '6281358575678');
      return {
        name: fallbackName,
        role: getRoleTitleByYurisdiksi(targetRole, targetTenant, divisi),
        phone: fallbackPhone,
        tenantId: targetTenant,
        divisi: divisi || null,
        email: tenantSettings.kopEmail || ''
      };
    }

    const pusatMatch = pool.find(u => u.role === targetRole && u.tenantId === 'DPP_PUSAT') || pool[0];
    return {
      name: pusatMatch ? pusatMatch.fullName : 'Sekretariat Pusat APII',
      role: getRoleTitleByYurisdiksi(targetRole, 'DPP_PUSAT', divisi),
      phone: normalizePhoneNumber(pusatMatch ? pusatMatch.phone : '6281358575678'),
      tenantId: 'DPP_PUSAT',
      divisi: divisi || null,
      email: pusatMatch ? pusatMatch.email : ''
    };
  }

  return {
    VALID_WORKSPACES,
    init,
    login,
    loginAsUser,
    logout,
    restoreSession,
    changePassword,
    handleAuthExpired,
    onTenantChanged,
    isAuthenticated,
    getCurrentUser,
    getSession,
    getToken,
    getLastAuthMessage,
    hasPermission,
    canAccessWorkspace,
    isReadOnly,
    getRoleDutySummary,
    getAllAccounts,
    getRoleTitleByYurisdiksi,
    resolveOfficerContact,
    saveUser,
    toggleUserStatus,
    resetPassword,
    showServerErrorScreen,
    hideServerErrorScreen
  };
})();

if (typeof window !== 'undefined') {
  window.Auth = Auth;
}

// Auto-run inisialisasi UI mode & pembacaan sesi lokal minimal
Auth.init();
