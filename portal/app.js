/**
 * SIAP APII Enterprise - Core UI Application Shell
 * Yayasan Apologet Islam Indonesia (SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023)
 * Pengembang: Sigit Adi Irianto (https://wa.me/6281358575678 | sigitadi.id)
 * Pure move refactor (Phase A): Shell, navigation/drawer, auth glue, shared utilities, and App namespace exports.
 */

const App = (() => {
  let activeWorkspace = 'dashboard';
  let lastSessionUserId = null;
  let drawer, backdrop, toastEl;
  let confirmCallback = null;

  const VALID_WORKSPACES = [
    'dashboard', 'surat', 'disposisi', 'kas', 'proker',
    'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'sistem'
  ];

  function parseDate(str) {
    if (!str) return new Date();
    if (str instanceof Date) return str;
    const s = String(str).trim();
    const m = s.match(/^(\d{2})-(\d{2})-(\d{4})(.*)$/);
    if (m) {
      return new Date(`${m[3]}-${m[2]}-${m[1]}${m[4] ? m[4].replace(' ', 'T') : 'T00:00:00'}`);
    }
    return new Date(s);
  }

  function formatTanggal(d = new Date()) {
    const date = (d instanceof Date) ? d : parseDate(d);
    if (isNaN(date.getTime())) return String(d);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  }

  function formatWaktu(d = new Date()) {
    const date = (d instanceof Date) ? d : parseDate(d);
    if (isNaN(date.getTime())) return String(d);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    const secs = String(date.getSeconds()).padStart(2, '0');
    return `${day}-${month}-${year} ${hours}:${mins}:${secs}`;
  }

  function formatTanggalDisplay(val) {
    if (!val) return '-';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
      return str.replace(/^(\d{4})-(\d{2})-(\d{2})(.*)$/, (m, y, mo, d, rest) => `${d}-${mo}-${y}${rest}`);
    }
    return str;
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
  }

  function closeAllModals() {
    document.querySelectorAll('[id^="modal-"]').forEach(el => {
      if (el.id === 'modal-forced-password-change') return;
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
    });
    const knownModalIds = [
      'modal-confirm-dialog', 'modal-whatsapp-relay', 'modal-kader-denied',
      'modal-tenant-switcher', 'modal-user-form', 'modal-reset-password',
      'modal-deadlock-breaker', 'modal-tambah-surat-masuk', 'modal-tambah-proker',
      'modal-asset-qr', 'modal-surat-preview', 'modal-sk-generator',
      'modal-reject-surat', 'modal-tambah-bkm', 'modal-tambah-bkk',
      'modal-kas-simulator', 'modal-closing-psak', 'modal-kwitansi-preview',
      'modal-ktp-viewer', 'modal-kta-preview', 'modal-tambah-advokasi',
      'modal-syahadat-preview', 'modal-tambah-muallaf', 'modal-scanner-presensi',
      'modal-tambah-risalah', 'modal-tambah-wilayah', 'modal-tambah-warta-cms'
    ];
    knownModalIds.forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) el.classList.add('hidden');
    });
    closeDrawer();
  }

  function openConfirmDialog(title, message, onConfirm) {
    confirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    const modal = document.getElementById('modal-confirm-dialog');
    const titleEl = document.getElementById('confirm-dialog-title');
    const msgEl = document.getElementById('confirm-dialog-message');
    const okBtn = document.getElementById('confirm-dialog-ok');
    if (titleEl) titleEl.textContent = title || 'Konfirmasi Tindakan';
    if (msgEl) msgEl.textContent = message || 'Apakah Anda yakin ingin melanjutkan?';
    if (okBtn) {
      okBtn.onclick = () => {
        closeModal('modal-confirm-dialog');
        if (confirmCallback) {
          const cb = confirmCallback;
          confirmCallback = null;
          cb();
        }
      };
    }
    if (modal) modal.classList.remove('hidden');
  }

  function printTarget(target) {
    document.body.setAttribute('data-print-target', target || 'a4');
    const cleanup = () => {
      document.body.removeAttribute('data-print-target');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1200);
  }

  function renderWatermarkOverlay(elId, isApproved = false) {
    if (typeof A4Lib !== 'undefined' && typeof A4Lib.renderWatermarkOverlay === 'function') {
      A4Lib.renderWatermarkOverlay(elId, isApproved);
    }
  }

  function drawQrMatrix(canvas, text) {
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width || 84;
    const modules = 21;
    const cell = Math.floor(size / modules);
    const pad = Math.floor((size - cell * modules) / 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';

    const drawFinder = (rx, cy) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          if (border || center) {
            ctx.fillRect(pad + (cy + c) * cell, pad + (rx + r) * cell, cell, cell);
          }
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, modules - 7);
    drawFinder(modules - 7, 0);

    const hashHex = State.computeSha256(String(text || 'APII'));
    let bitIdx = 0;
    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= modules - 8;
        const inBotLeft = r >= modules - 8 && c < 8;
        if (inTopLeft || inTopRight || inBotLeft) continue;
        const hexChar = parseInt(hashHex[bitIdx % hashHex.length], 16) || 0;
        if (((hexChar + r * 3 + c) % 2) === 0) {
          ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
        }
        bitIdx++;
      }
    }
  }

  function resolveOfficerSafe(role, tenantId = 'DPP_PUSAT', divisi = null) {
    if (typeof Auth.resolveOfficerContact === 'function') {
      const resolved = Auth.resolveOfficerContact(role, tenantId, divisi);
      if (resolved && resolved.name) return resolved;
    }
    const db = State.getDb();
    const users = Array.isArray(db.users) ? db.users : [];
    const match =
      users.find(u => u.status === 'active' && u.role === role && u.tenantId === tenantId && (!divisi || u.divisi === divisi)) ||
      users.find(u => u.status === 'active' && u.role === role && u.tenantId === tenantId) ||
      users.find(u => u.status === 'active' && u.role === role && u.tenantId === 'DPP_PUSAT') ||
      users.find(u => u.role === 'superadmin');
    const roleLabel = (CONFIG.ROLES[role] && CONFIG.ROLES[role].label) || role.toUpperCase();
    if (match) {
      return {
        name: match.fullName,
        phone: (match.phone || match.whatsapp || '6281358575678').replace(/[^0-9]/g, ''),
        roleLabel: roleLabel,
        userId: match.id
      };
    }
    return {
      name: 'Pengurus Struktural APII',
      phone: '6281358575678',
      roleLabel: roleLabel,
      userId: ''
    };
  }

  function syncApiSafe(action, payload = {}) {
    if (typeof Repo !== 'undefined' && typeof Repo.call === 'function') {
      Promise.resolve(Repo.call(action, payload)).catch(() => {});
      return;
    }
    if (typeof ApiClient === 'object' && typeof ApiClient.request === 'function' && CONFIG.API_URL) {
      Promise.resolve(ApiClient.request(action, payload)).catch(() => {});
    }
  }

  function getWilayahOptionsSafe() {
    if (typeof State.getWilayahList === 'function') {
      const list = State.getWilayahList();
      if (Array.isArray(list) && list.length > 0) return list;
    }
    const db = State.getDb();
    if (Array.isArray(db.wilayah) && db.wilayah.length > 0) return db.wilayah;
    return CONFIG.TENANTS || [];
  }

  function parseHashWorkspace() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
    return VALID_WORKSPACES.includes(raw) ? raw : 'dashboard';
  }

  function isScopedRecordVisible(recTenantId, recDivisi = null) {
    const user = Auth.getCurrentUser();
    if (!user) return false;
    const tenantOk = user.isNationalExecutive || !recTenantId || recTenantId === user.tenantId;
    if (!tenantOk) return false;
    if ((user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && user.divisi && recDivisi) {
      if (Array.isArray(recDivisi)) return recDivisi.includes(user.divisi);
      return recDivisi === user.divisi;
    }
    return true;
  }

  function syncAuthVisibility(isAuthed) {
    const loginScreen = document.getElementById('portal-login-screen');
    const appShell = document.getElementById('portal-app-shell');
    if (isAuthed) {
      if (loginScreen) {
        loginScreen.classList.add('hidden');
        loginScreen.classList.remove('flex');
        loginScreen.hidden = true;
        if (loginScreen.style) loginScreen.style.display = 'none';
      }
      if (appShell) {
        appShell.classList.remove('hidden');
        appShell.classList.add('flex');
        appShell.hidden = false;
        if (appShell.style) appShell.style.display = 'flex';
      }
    } else {
      if (appShell) {
        appShell.classList.add('hidden');
        appShell.classList.remove('flex');
        appShell.hidden = true;
        if (appShell.style) appShell.style.display = 'none';
      }
      if (loginScreen) {
        loginScreen.classList.remove('hidden');
        loginScreen.classList.add('flex');
        loginScreen.hidden = false;
        if (loginScreen.style) loginScreen.style.display = 'flex';
      }
    }
  }

  function showLoginError(message) {
    const banner = document.getElementById('login-error-banner');
    const textEl = document.getElementById('login-error-text');
    if (textEl) textEl.textContent = message || 'Username atau kata sandi tidak valid.';
    if (banner) banner.classList.remove('hidden');
  }

  function clearLoginError() {
    const banner = document.getElementById('login-error-banner');
    const textEl = document.getElementById('login-error-text');
    if (textEl) textEl.textContent = '';
    if (banner) banner.classList.add('hidden');
  }

  function toggleLoginPasswordVisibility() {
    const pwdInput = document.getElementById('login-password');
    const iconEl = document.getElementById('login-password-eye-icon');
    if (!pwdInput) return;
    const isPassword = pwdInput.type === 'password';
    pwdInput.type = isPassword ? 'text' : 'password';
    if (iconEl) iconEl.textContent = isPassword ? 'visibility_off' : 'visibility';
  }

  function prefillLoginUsername(username) {
    const userInput = document.getElementById('login-username');
    const pwdInput = document.getElementById('login-password');
    clearLoginError();
    if (userInput) userInput.value = username || '';
    if (pwdInput) pwdInput.focus();
  }

  async function handleLoginSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    clearLoginError();

    const userInput = document.getElementById('login-username');
    const pwdInput = document.getElementById('login-password');
    const submitBtn = document.getElementById('btn-login-submit');
    const username = (userInput ? userInput.value : '').trim();
    const password = pwdInput ? pwdInput.value : '';

    if (!username || !password) {
      showLoginError('Username jabatan dan kata sandi wajib diisi.');
      if (!username && userInput) userInput.focus();
      else if (pwdInput) pwdInput.focus();
      return false;
    }

    const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>Memproses...</span>';
    }

    let res;
    try {
      res = await Auth.login(username, password);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origBtnHtml;
      }
    }

    if (!res || !res.ok) {
      if (res && res.isKaderNonPengurus) {
        showKaderAccessDeniedModal(res.user);
      }
      showLoginError((res && res.error) ? res.error : 'Username atau kata sandi tidak valid.');
      if (pwdInput) {
        pwdInput.value = '';
        pwdInput.focus();
      }
      return false;
    }

    if (pwdInput) pwdInput.value = '';
    return false;
  }

  function setupLoginForm() {
    const form = document.getElementById('portal-login-form');
    if (!form) return;
    if (form.dataset && form.dataset.boundSubmit === '1') return;
    if (form.dataset) form.dataset.boundSubmit = '1';
    form.addEventListener('submit', handleLoginSubmit);
  }

  function resetTransientUiState(session) {
    closeAllModals();
    const workspaces = window.AppWorkspaces || {};
    Object.keys(workspaces).forEach(key => {
      if (workspaces[key] && typeof workspaces[key].resetTransientState === 'function') {
        workspaces[key].resetTransientState(session);
      }
    });
  }

  async function init() {
    drawer = document.getElementById('enterprise-drawer');
    backdrop = document.getElementById('drawer-backdrop');
    toastEl = document.getElementById('global-toast');

    setupNavigation();
    setupTenantSwitcher();
    setupLoginForm();
    if (typeof A4Lib !== 'undefined' && typeof A4Lib.setupA4Composer === 'function') {
      A4Lib.setupA4Composer();
    }

    const workspaces = window.AppWorkspaces || {};
    Object.keys(workspaces).forEach(key => {
      if (workspaces[key] && typeof workspaces[key].init === 'function') {
        workspaces[key].init();
      }
    });

    if (typeof Repo !== 'undefined' && typeof Repo.subscribe === 'function') {
      Repo.subscribe((detail) => {
        if (detail && detail.workspace === activeWorkspace && Auth.isAuthenticated() && detail.status !== 'loading') {
          if (typeof Repo.getModule === 'function' && Repo.getModule(detail.workspace)) {
            renderCurrentWorkspace();
          }
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (typeof Repo !== 'undefined' && typeof Repo.isForcedPasswordModalOpen === 'function' && Repo.isForcedPasswordModalOpen()) {
          return;
        }
        closeAllModals();
      }
    });

    window.addEventListener('hashchange', () => {
      if (!Auth.isAuthenticated()) return;
      const target = parseHashWorkspace();
      if (target !== activeWorkspace && Auth.canAccessWorkspace(target)) {
        switchWorkspace(target, { skipHashUpdate: true });
      }
    });

    if (typeof Auth.init === 'function') {
      Auth.init();
    }
    if (typeof Auth.restoreSession === 'function') {
      try {
        await Auth.restoreSession();
      } catch (e) {}
    }

    const currentUser = Auth.getCurrentUser();
    if (!currentUser) {
      onSessionLoggedOut({ skipToast: true });
      return;
    }

    lastSessionUserId = currentUser.id || currentUser.username || null;
    syncAuthVisibility(true);
    const initialWs = parseHashWorkspace();
    activeWorkspace = Auth.canAccessWorkspace(initialWs) ? initialWs : 'dashboard';

    updateHeaderContext();
    updateDrawerNavAccess();
    switchWorkspace(activeWorkspace, { skipHashUpdate: !window.location.hash, instantScroll: true });
  }

  function showToast(message, type = 'success') {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = `fixed bottom-6 right-6 z-50 px-4 py-3 rounded shadow-xl text-white font-medium flex items-center gap-2 transition-all transform duration-300 ${
      type === 'error' ? 'bg-red-700' : (type === 'warning' ? 'bg-amber-700' : 'bg-[#064E3B]')
    }`;
    toastEl.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none');
    setTimeout(() => {
      toastEl.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
    }, 3500);
  }

  function setupNavigation() {
    document.querySelectorAll('[data-workspace]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const target = btn.getAttribute('data-workspace');
        if (!Auth.canAccessWorkspace(target)) {
          const user = Auth.getCurrentUser();
          showToast(`Akses Dibatasi: Peran ${CONFIG.ROLES[user.role]?.label || user.role} tidak berwenang membuka Ruang Kerja ${target.toUpperCase()}.`, 'error');
          return;
        }
        switchWorkspace(target);
        closeDrawer();
      });
    });
  }

  function switchWorkspace(workspaceId, opts = {}) {
    const user = Auth.getCurrentUser();
    if (!user) {
      onSessionLoggedOut({ skipToast: true });
      return;
    }
    if (!Auth.canAccessWorkspace(workspaceId)) {
      showToast(`Akses Ditolak: Peran ${CONFIG.ROLES[user.role]?.label || user.role} tidak berwenang membuka Ruang Kerja ${workspaceId.toUpperCase()}.`, 'error');
      return;
    }

    activeWorkspace = workspaceId;
    if (!opts.skipHashUpdate && window.location.hash !== `#${workspaceId}`) {
      try {
        window.location.hash = `#${workspaceId}`;
      } catch (e) {}
    }

    // Sembunyikan semua workspace
    document.querySelectorAll('.workspace-pane').forEach(el => el.classList.add('hidden'));

    // Tampilkan workspace aktif
    const activeEl = document.getElementById(`workspace-${workspaceId}`);
    if (activeEl) {
      activeEl.classList.remove('hidden');
    }

    // Perbarui gaya navigasi aktif di sidebar Slate Navy (#0F172A) + Deep Emerald (#064E3B)
    document.querySelectorAll('[data-workspace]').forEach(btn => {
      if (btn.getAttribute('data-workspace') === workspaceId) {
        btn.classList.add('bg-[#064E3B]', 'text-white', 'font-bold');
        btn.classList.remove('text-slate-200', 'hover:bg-slate-800');
      } else {
        btn.classList.remove('bg-[#064E3B]', 'text-white', 'font-bold');
        btn.classList.add('text-slate-200', 'hover:bg-slate-800');
      }
    });

    renderCurrentWorkspace();
    if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function' && typeof Repo.getModule === 'function' && Repo.getModule(workspaceId)) {
      Promise.resolve(Repo.loadWorkspace(workspaceId, { tenant: user.tenantId })).catch(() => {});
    }

    if (opts.instantScroll) {
      window.scrollTo(0, 0);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function updateDrawerNavAccess() {
    const user = Auth.getCurrentUser();
    if (!user) return;
    let visibleCount = 0;

    document.querySelectorAll('[data-workspace]').forEach(btn => {
      const ws = btn.getAttribute('data-workspace');
      const isAllowed = Auth.canAccessWorkspace(ws);

      const oldLock = btn.querySelector('.workspace-lock-indicator');
      if (oldLock) oldLock.remove();

      if (isAllowed) {
        visibleCount++;
        btn.classList.remove('hidden', 'opacity-40', 'cursor-not-allowed');
        btn.removeAttribute('aria-disabled');
      } else {
        btn.classList.add('hidden');
        btn.classList.remove('bg-[#064E3B]', 'text-white', 'font-bold');
        btn.setAttribute('aria-disabled', 'true');
      }
    });

    const drawerTitleEl = document.getElementById('drawer-nav-title');
    if (drawerTitleEl) {
      const roleLabel = CONFIG.ROLES[user.role]?.label || user.role;
      if (user.role === 'superadmin') {
        drawerTitleEl.textContent = '10 Ruang Kerja (Akses Superadmin)';
      } else {
        drawerTitleEl.textContent = `${visibleCount} Ruang Kerja Mandat (${roleLabel})`;
      }
    }
  }

  function updateHeaderContext() {
    const user = Auth.getCurrentUser();
    if (!user) return;
    const wilayahList = getWilayahOptionsSafe();
    const tenant = wilayahList.find(t => t.code === user.tenantId || t.id === user.tenantId) || wilayahList[0] || { name: 'DPP Pusat (Nasional)' };

    // Header Wilayah
    const topTenantEl = document.getElementById('header-current-tenant');
    if (topTenantEl) topTenantEl.textContent = tenant.name;

    // Kunci Tenant Switcher untuk DPW
    const lockIcon = document.getElementById('tenant-lock-icon');
    const lockInd = document.getElementById('tenant-lock-indicator');
    if (!user.isNationalExecutive) {
      if (lockIcon) lockIcon.textContent = 'lock';
      if (lockInd) lockInd.className = 'w-2 h-2 rounded-full bg-amber-600';
    } else {
      if (lockIcon) lockIcon.textContent = 'unfold_more';
      if (lockInd) lockInd.className = 'w-2 h-2 rounded-full bg-emerald-700';
    }

    // Header User
    const topUserRoleEl = document.getElementById('header-user-role');
    if (topUserRoleEl) topUserRoleEl.textContent = CONFIG.ROLES[user.role]?.label || user.role;

    const topUserNameEl = document.getElementById('header-user-name');
    if (topUserNameEl) topUserNameEl.textContent = user.fullName;

    // Drawer Profile
    const drawerUserNameEl = document.getElementById('drawer-user-name');
    if (drawerUserNameEl) drawerUserNameEl.textContent = user.fullName;

    const drawerUserRoleEl = document.getElementById('drawer-user-role');
    if (drawerUserRoleEl) drawerUserRoleEl.textContent = CONFIG.ROLES[user.role]?.label || user.role;

    // Read-Only Banner untuk Pembina / Pengawas
    const roBanner = document.getElementById('readonly-role-banner');
    const roText = document.getElementById('readonly-role-text');
    if (user.isPembinaReadOnly) {
      roBanner.classList.remove('hidden');
      roText.textContent = 'MODE DEWAN PEMBINA: EKSEKUTIF MAKRO & PENGAWASAN KEBIJAKAN (READ-ONLY)';
    } else if (user.isPengawasReadOnly) {
      roBanner.classList.remove('hidden');
      roText.textContent = 'MODE DEWAN PENGAWAS: FORENSIC AUDIT SYARIAH & REKONSILIASI KAS PSAK 409 (READ-ONLY)';
    } else {
      roBanner.classList.add('hidden');
    }
  }

  function onSessionChanged(session) {
    if (!session || !session.user) {
      onSessionLoggedOut({ skipToast: true });
      return;
    }

    const nextUserId = session.user.id || session.user.username || null;
    const isAccountSwitch = lastSessionUserId !== nextUserId;
    lastSessionUserId = nextUserId;

    syncAuthVisibility(true);
    clearLoginError();
    resetTransientUiState(session);

    updateHeaderContext();
    updateDrawerNavAccess();

    // Saat ganti akun/login baru, otomatis mulai bersih di Dashboard jabatan aktif tanpa jeda
    const targetWorkspace = isAccountSwitch || !Auth.canAccessWorkspace(activeWorkspace)
      ? 'dashboard'
      : activeWorkspace;

    switchWorkspace(targetWorkspace, { instantScroll: true, skipHashUpdate: false });
    const roleLabel = Auth.getRoleTitleByYurisdiksi
      ? Auth.getRoleTitleByYurisdiksi(session.user.role, session.user.tenantId, session.user.divisi)
      : (CONFIG.ROLES[session.user.role]?.label || session.user.role);
    showToast(`Login berhasil: ${session.user.fullName} (${roleLabel})`);
  }

  function onSessionLoggedOut(opts = {}) {
    lastSessionUserId = null;
    resetTransientUiState({ user: { tenantId: 'DPP_PUSAT' } });
    activeWorkspace = 'dashboard';

    try {
      if (window.location.hash) {
        window.history.replaceState({}, '', window.location.pathname + window.location.search);
      }
    } catch (e) {}

    clearLoginError();
    const pwdInput = document.getElementById('login-password');
    const userInput = document.getElementById('login-username');
    if (pwdInput) pwdInput.value = '';
    if (userInput) {
      userInput.value = '';
      if (!opts.skipFocus) {
        try { userInput.focus(); } catch (e) {}
      }
    }

    syncAuthVisibility(false);
    window.scrollTo(0, 0);

    if (!opts.skipToast) {
      showToast('Anda telah keluar dari Portal Pengurus. Silakan login kembali.', 'warning');
    }
  }

  function openDrawer() {
    if (drawer) drawer.classList.remove('-translate-x-full');
    if (backdrop) backdrop.classList.remove('hidden');
  }

  function closeDrawer() {
    if (drawer) drawer.classList.add('-translate-x-full');
    if (backdrop) backdrop.classList.add('hidden');
  }

  function renderCurrentWorkspace() {
    const wsModule = (window.AppWorkspaces || {})[activeWorkspace];
    if (wsModule && typeof wsModule.render === 'function') {
      wsModule.render();
    }
  }

  // =========================================================================
  // SMART WHATSAPP RELAY MODAL HELPER
  // =========================================================================
  function showWhatsAppRelayModal(targetName, targetRole, targetPhone, messageText) {
    const modal = document.getElementById('modal-whatsapp-relay');
    if (!modal) return;

    const cleanPhone = String(targetPhone || '').replace(/\D/g, '');
    const displayPhone = cleanPhone ? (cleanPhone.startsWith('62') ? '+' + cleanPhone : cleanPhone) : '-';

    const elName = document.getElementById('wa-relay-target-name');
    const elRole = document.getElementById('wa-relay-target-role');
    const elPhone = document.getElementById('wa-relay-target-phone');
    const elPreview = document.getElementById('wa-relay-preview-text');
    const btnSend = document.getElementById('btn-wa-send-direct');
    const btnCopy = document.getElementById('btn-wa-copy-group');

    if (elName) elName.textContent = targetName;
    if (elRole) elRole.textContent = (targetRole || '').toUpperCase();
    if (elPhone) elPhone.textContent = displayPhone;
    if (elPreview) elPreview.textContent = messageText;

    if (btnSend) {
      btnSend.onclick = () => {
        window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`, '_blank');
        modal.classList.add('hidden');
      };
    }

    if (btnCopy) {
      btnCopy.onclick = () => {
        copyTextSafe(messageText, null, 'Naskah WhatsApp berhasil disalin ke clipboard!');
      };
    }

    modal.classList.remove('hidden');
  }

  // =========================================================================
  // KADER ACCESS DENIED MODAL
  // =========================================================================
  function showKaderAccessDeniedModal(acc) {
    const modal = document.getElementById('modal-kader-denied');
    const nameEl = document.getElementById('kader-denied-name');
    if (nameEl) {
      nameEl.textContent = (acc?.fullName || 'Kader Biasa') + ' (Kader Biasa)';
    }
    if (modal) modal.classList.remove('hidden');
  }

  // =========================================================================
  // TENANT SWITCHER MODAL
  // =========================================================================
  function setupTenantSwitcher() {
    const btn = document.getElementById('workspaceSwitchBtn');
    const modal = document.getElementById('modal-tenant-switcher');
    if (!btn || !modal) return;

    if (btn.dataset && btn.dataset.boundTenant === '1') return;
    if (btn.dataset) btn.dataset.boundTenant = '1';

    btn.addEventListener('click', () => {
      renderTenantSwitcherModal();
      modal.classList.remove('hidden');
    });
  }

  function renderTenantSwitcherModal() {
    const user = Auth.getCurrentUser();
    const notice = document.getElementById('tenant-switcher-locked-notice');
    const list = document.getElementById('tenant-options-list');
    if (!list) return;

    if (!user.isNationalExecutive) {
      if (notice) notice.classList.remove('hidden');
    } else {
      if (notice) notice.classList.add('hidden');
    }

    const wilayahOptions = getWilayahOptionsSafe();
    list.innerHTML = wilayahOptions.map(t => {
      const isCurrent = user.tenantId === t.code;
      const isLocked = !user.isNationalExecutive && !isCurrent;
      return `
        <button type="button" ${isLocked ? 'disabled' : ''} onclick="App.switchTenant('${t.code}')" class="min-h-[44px] p-3 rounded border text-left flex items-center justify-between transition-colors ${
          isCurrent ? 'border-[#064E3B] bg-emerald-50' : isLocked ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200' : 'border-slate-200 hover:bg-slate-50'
        }">
          <div>
            <span class="font-bold text-xs text-slate-900 block">${t.name}</span>
            <span class="text-[10px] text-slate-600">${t.city || t.kota || ''} &bull; ${t.level || (t.code === 'DPP_PUSAT' ? 'DPP' : 'DPW')}</span>
          </div>
          ${isLocked ? '<span class="material-symbols-outlined text-slate-600 text-[18px]">lock</span>' : isCurrent ? '<span class="material-symbols-outlined text-emerald-800 text-[18px]">check_circle</span>' : ''}
        </button>
      `;
    }).join('');
  }

  function switchTenant(tenantCode) {
    const user = Auth.getCurrentUser();
    if (!user.isNationalExecutive && user.tenantId !== tenantCode) {
      showToast('Akses ditolak: Akun pengurus wilayah tidak dapat mengganti yurisdiksi.', 'error');
      return;
    }

    user.tenantId = tenantCode;
    if (typeof Auth !== 'undefined' && typeof Auth.onTenantChanged === 'function') {
      Promise.resolve(Auth.onTenantChanged(tenantCode, activeWorkspace)).catch(() => {});
    } else if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
      Promise.resolve(Repo.loadWorkspace(activeWorkspace, { tenant: tenantCode })).catch(() => {});
    }
    updateHeaderContext();
    renderCurrentWorkspace();
    document.getElementById('modal-tenant-switcher')?.classList.add('hidden');
    showToast(`Wilayah kerja beralih ke: ${tenantCode}`);
  }

  /** Salin teks ke clipboard dengan fallback execCommand agar bebas uncaught rejection. */
  function copyTextSafe(text, sourceEl, successMsg) {
    const str = String(text === undefined || text === null ? '' : text);
    if (!str) return Promise.resolve(false);
    const doneMsg = successMsg || 'Teks berhasil disalin ke clipboard.';
    const manualFallback = () => {
      let copied = false;
      try {
        if (sourceEl && typeof sourceEl.focus === 'function' && typeof sourceEl.select === 'function') {
          sourceEl.focus();
          sourceEl.select();
          if (typeof sourceEl.setSelectionRange === 'function') {
            sourceEl.setSelectionRange(0, str.length);
          }
          copied = Boolean(document.execCommand && document.execCommand('copy'));
        } else if (typeof document !== 'undefined' && document.body && document.createElement) {
          const ta = document.createElement('textarea');
          ta.value = str;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          copied = Boolean(document.execCommand && document.execCommand('copy'));
          document.body.removeChild(ta);
        }
      } catch (e) {
        copied = false;
      }
      if (copied) {
        showToast(doneMsg, 'success');
      } else {
        showToast('Izin clipboard ditolak. Silakan salin teks yang sudah dipilih secara manual.', 'warning');
      }
      return copied;
    };

    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        return Promise.resolve(navigator.clipboard.writeText(str))
          .then(() => {
            showToast(doneMsg, 'success');
            return true;
          })
          .catch(() => manualFallback());
      } catch (e) {
        return Promise.resolve(manualFallback());
      }
    }
    return Promise.resolve(manualFallback());
  }

  function wsCall(wsName, fnName, ...args) {
    const mod = (window.AppWorkspaces || {})[wsName];
    if (mod && typeof mod[fnName] === 'function') {
      return mod[fnName](...args);
    }
    return undefined;
  }

  return {
    init,
    showToast,
    closeModal,
    closeAllModals,
    openConfirmDialog,
    printTarget,
    switchWorkspace,
    renderCurrentWorkspace,
    openDrawer,
    closeDrawer,
    onSessionChanged,
    onSessionLoggedOut,
    handleLoginSubmit,
    toggleLoginPasswordVisibility,
    prefillLoginUsername,
    switchTenant,

    util: {
      parseDate,
      formatTanggal,
      formatWaktu,
      formatTanggalDisplay,
      resolveOfficerSafe,
      syncApiSafe,
      getWilayahOptionsSafe,
      isScopedRecordVisible,
      drawQrMatrix,
      renderWatermarkOverlay,
      setupTenantSwitcher,
      copyTextSafe
    },

    // A4 Library
    buildA4DocumentHtml: (...args) => A4Lib.buildA4DocumentHtml(...args),
    setupA4Composer: (...args) => A4Lib.setupA4Composer(...args),

    // Surat & SK
    approveSurat: (...args) => wsCall('surat', 'approveSurat', ...args),
    rejectSurat: (...args) => wsCall('surat', 'rejectSurat', ...args),
    submitRejectSurat: (...args) => wsCall('surat', 'submitRejectSurat', ...args),
    revisiSurat: (...args) => wsCall('surat', 'revisiSurat', ...args),
    previewSuratA4: (...args) => wsCall('surat', 'previewSuratA4', ...args),
    submitSuratComposer: (...args) => wsCall('surat', 'submitSuratComposer', ...args),
    openSkGeneratorModal: (...args) => wsCall('surat', 'openSkGeneratorModal', ...args),
    submitSkGenerator: (...args) => wsCall('surat', 'submitSkGenerator', ...args),

    // Disposisi
    approveDisposisiKetua: (...args) => wsCall('disposisi', 'approveDisposisiKetua', ...args),
    submitLaporanDisposisi: (...args) => wsCall('disposisi', 'submitLaporanDisposisi', ...args),
    openTambahSuratMasukModal: (...args) => wsCall('disposisi', 'openTambahSuratMasukModal', ...args),
    closeTambahSuratMasukModal: (...args) => wsCall('disposisi', 'closeTambahSuratMasukModal', ...args),
    setSmAsalChip: (...args) => wsCall('disposisi', 'setSmAsalChip', ...args),
    setSmRekomendasiChip: (...args) => wsCall('disposisi', 'setSmRekomendasiChip', ...args),
    submitTambahSuratMasukModal: (...args) => wsCall('disposisi', 'submitTambahSuratMasukModal', ...args),

    // Kas
    openTambahBkmModal: (...args) => wsCall('kas', 'openTambahBkmModal', ...args),
    openTambahBkkModal: (...args) => wsCall('kas', 'openTambahBkkModal', ...args),
    evaluateKasFormGuards: (...args) => wsCall('kas', 'evaluateKasFormGuards', ...args),
    submitKasForm: (...args) => wsCall('kas', 'submitKasForm', ...args),
    verifyKasBendahara: (...args) => wsCall('kas', 'verifyKasBendahara', ...args),
    approveKasKetua: (...args) => wsCall('kas', 'approveKasKetua', ...args),
    openKasSimulatorModal: (...args) => wsCall('kas', 'openKasSimulatorModal', ...args),
    recalculateKasSimulator: (...args) => wsCall('kas', 'recalculateKasSimulator', ...args),
    openClosingModal: (...args) => wsCall('kas', 'openClosingModal', ...args),
    executePsakClosing: (...args) => wsCall('kas', 'executePsakClosing', ...args),
    openKwitansiModal: (...args) => wsCall('kas', 'openKwitansiModal', ...args),

    // Proker
    ajukanPencairanProker: (...args) => wsCall('proker', 'ajukanPencairanProker', ...args),
    unggahLpjProker: (...args) => wsCall('proker', 'unggahLpjProker', ...args),
    submitProkerAction: (...args) => wsCall('proker', 'submitProkerAction', ...args),
    setujuiPaguProker: (...args) => wsCall('proker', 'setujuiPaguProker', ...args),
    openTambahProkerModal: (...args) => wsCall('proker', 'openTambahProkerModal', ...args),
    closeTambahProkerModal: (...args) => wsCall('proker', 'closeTambahProkerModal', ...args),
    submitTambahProkerModal: (...args) => wsCall('proker', 'submitTambahProkerModal', ...args),
    onProkerDivisiChange: (...args) => wsCall('proker', 'onProkerDivisiChange', ...args),
    applyProkerTemplate: (...args) => wsCall('proker', 'applyProkerTemplate', ...args),
    setProkerRabChip: (...args) => wsCall('proker', 'setProkerRabChip', ...args),
    onProkerRabInput: (...args) => wsCall('proker', 'onProkerRabInput', ...args),

    // Keanggotaan
    verifyKtaSekretaris: (...args) => wsCall('keanggotaan', 'verifyKtaSekretaris', ...args),
    approveKtaKetua: (...args) => wsCall('keanggotaan', 'approveKtaKetua', ...args),
    openKtpViewerModal: (...args) => wsCall('keanggotaan', 'openKtpViewerModal', ...args),
    approveKtaFromViewer: (...args) => wsCall('keanggotaan', 'approveKtaFromViewer', ...args),
    openKtaModal: (...args) => wsCall('keanggotaan', 'openKtaModal', ...args),
    flipKtaCard: (...args) => wsCall('keanggotaan', 'flipKtaCard', ...args),
    downloadKtaPngHd: (...args) => wsCall('keanggotaan', 'downloadKtaPngHd', ...args),

    // Advokasi & Tabayyun
    switchAdvokasiSubTab: (...args) => wsCall('advokasi', 'switchAdvokasiSubTab', ...args),
    terbitkanSuratTugasLbh: (...args) => wsCall('advokasi', 'terbitkanSuratTugasLbh', ...args),
    siarkanTabayyunWa: (...args) => wsCall('advokasi', 'siarkanTabayyunWa', ...args),
    openTambahAdvokasiModal: (...args) => wsCall('advokasi', 'openTambahAdvokasiModal', ...args),
    submitAdvokasiForm: (...args) => wsCall('advokasi', 'submitAdvokasiForm', ...args),

    // Muallaf, Presensi & Aset
    switchMuallafSubTab: (...args) => wsCall('muallaf', 'switchMuallafSubTab', ...args),
    openSyahadatModal: (...args) => wsCall('muallaf', 'openSyahadatModal', ...args),
    openAssetQrModal: (...args) => wsCall('muallaf', 'openAssetQrModal', ...args),
    openTambahMuallafModal: (...args) => wsCall('muallaf', 'openTambahMuallafModal', ...args),
    submitMuallafForm: (...args) => wsCall('muallaf', 'submitMuallafForm', ...args),
    openScannerPresensiModal: (...args) => wsCall('muallaf', 'openScannerPresensiModal', ...args),
    submitScannerPresensi: (...args) => wsCall('muallaf', 'submitScannerPresensi', ...args),

    // Maktabah, Konsultasi & Risalah
    switchMaktabahSubTab: (...args) => wsCall('maktabah', 'switchMaktabahSubTab', ...args),
    copyMaktabahDalil: (...args) => wsCall('maktabah', 'copyMaktabahDalil', ...args),
    answerConsultation: (...args) => wsCall('maktabah', 'answerConsultation', ...args),
    openTambahRisalahModal: (...args) => wsCall('maktabah', 'openTambahRisalahModal', ...args),
    submitRisalahForm: (...args) => wsCall('maktabah', 'submitRisalahForm', ...args),
    dispatchRisalahAction: (...args) => wsCall('maktabah', 'dispatchRisalahAction', ...args),

    // Sistem & Superadmin Omnipresence
    switchSistemSubTab: (...args) => wsCall('sistem', 'switchSistemSubTab', ...args),
    switchIamView: (...args) => wsCall('sistem', 'switchIamView', ...args),
    onUserFormRoleChanged: (...args) => wsCall('sistem', 'onUserFormRoleChanged', ...args),
    openRegistrasiDpwBaruModal: (...args) => wsCall('sistem', 'openTambahWilayahModal', ...args),
    openTambahWilayahModal: (...args) => wsCall('sistem', 'openTambahWilayahModal', ...args),
    submitWilayahForm: (...args) => wsCall('sistem', 'submitWilayahForm', ...args),
    openUserModal: (...args) => wsCall('sistem', 'openUserModal', ...args),
    submitUserForm: (...args) => wsCall('sistem', 'submitUserForm', ...args),
    toggleUserStatus: (...args) => wsCall('sistem', 'toggleUserStatus', ...args),
    openResetPasswordModal: (...args) => wsCall('sistem', 'openResetPasswordModal', ...args),
    generateRandomTempPassword: (...args) => wsCall('sistem', 'generateRandomTempPassword', ...args),
    copyTempPassword: (...args) => wsCall('sistem', 'copyTempPassword', ...args),
    submitResetPassword: (...args) => wsCall('sistem', 'submitResetPassword', ...args),
    openDeadlockBreakerModal: (...args) => wsCall('sistem', 'openDeadlockBreakerModal', ...args),
    submitDeadlockBreaker: (...args) => wsCall('sistem', 'submitDeadlockBreaker', ...args),
    saveMasterSettings: (...args) => wsCall('sistem', 'saveMasterSettings', ...args),
    switchSettingsScope: (...args) => wsCall('sistem', 'switchSettingsScope', ...args),
    syncSettingsPreview: (...args) => wsCall('sistem', 'syncSettingsPreview', ...args),
    resetSettingsToDefault: (...args) => wsCall('sistem', 'resetSettingsToDefault', ...args),
    handleImageFileUpload: (...args) => wsCall('sistem', 'handleImageFileUpload', ...args),
    updateUploadThumbnail: (...args) => wsCall('sistem', 'updateUploadThumbnail', ...args),
    clearUploadedImage: (...args) => wsCall('sistem', 'clearUploadedImage', ...args),
    toggleTtdUploadView: (...args) => wsCall('sistem', 'toggleTtdUploadView', ...args),
    toggleStempelUploadView: (...args) => wsCall('sistem', 'toggleStempelUploadView', ...args),
    revokeSession: (...args) => wsCall('sistem', 'revokeSession', ...args),
    revokeAllOtherSessions: (...args) => wsCall('sistem', 'revokeAllOtherSessions', ...args),
    openTambahWartaCmsModal: (...args) => wsCall('sistem', 'openTambahWartaCmsModal', ...args),
    submitCmsForm: (...args) => wsCall('sistem', 'submitCmsForm', ...args),
    broadcastCmsWa: (...args) => wsCall('sistem', 'broadcastCmsWa', ...args),
    filterAuditLogs: (...args) => wsCall('sistem', 'filterAuditLogs', ...args),

    // WhatsApp Relay & Kader Security Gate
    showWhatsAppRelayModal,
    showKaderAccessDeniedModal
  };
})();

if (typeof window !== 'undefined') {
  window.App = App;
}

// Auto-run pada boot (tangani kasus DOMContentLoaded sudah terlewat atau belum)
if (typeof document !== 'undefined') {
  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    App.init();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      App.init();
    });
  }
}
