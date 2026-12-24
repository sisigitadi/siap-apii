/**
 * SIAP APII Enterprise v3.2.1 - Workspace 10A: Audit Forensik WORM & Kepatuhan (Read-Only)
 * Khusus Dewan Pengawas, Dewan Pembina, dan Superadmin Nasional.
 * Menampilkan Log Audit WORM dan Riwayat Perubahan Pengaturan secara Read-Only tanpa kontrol mutasi.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.audit = (() => {
  const ALLOWED_ROLES = ['pengawas', 'pembina', 'superadmin'];
  const CATEGORIES = [
    { key: 'ALL', label: 'Semua Aktivitas' },
    { key: 'AUTH', label: 'Autentikasi & Sesi' },
    { key: 'SURAT', label: 'Persuratan & Disposisi' },
    { key: 'KAS', label: 'Keuangan & PSAK 409' },
    { key: 'KTA', label: 'Keanggotaan & KTA' },
    { key: 'OVERRIDE', label: 'Deadlock Override' },
    { key: 'SISTEM', label: 'Pengaturan & Wilayah' }
  ];

  let searchQuery = '';
  let activeCategory = 'ALL';
  let shellBound = false;
  let manualState = null; // null | { state: 'loading' | 'error', error: string }
  let repoUnsubscribe = null;

  function esc(val) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.escapeHtml === 'function') {
      return App.util.escapeHtml(val);
    }
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateDisplay(val) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.formatTanggalDisplay === 'function') {
      return App.util.formatTanggalDisplay(val);
    }
    return val || '-';
  }

  function wrapTable(tableHtml, hint) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.wrapResponsiveTable === 'function') {
      return App.util.wrapResponsiveTable(tableHtml, hint);
    }
    return `<div class="responsive-table-scroll overflow-x-auto" tabindex="0" role="region" aria-label="Tabel yang dapat digulir ke samping">${tableHtml}</div>`;
  }

  function getCurrentUser() {
    if (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') {
      return Auth.getCurrentUser();
    }
    return null;
  }

  function enforceAuditAccess() {
    const user = getCurrentUser();
    if (!user || !ALLOWED_ROLES.includes(user.role)) {
      const pane = document.getElementById('workspace-audit');
      if (pane) pane.classList.add('hidden');
      if (typeof App !== 'undefined' && typeof App.switchWorkspace === 'function') {
        App.switchWorkspace('dashboard', { skipAudit: true });
      }
      return null;
    }
    return user;
  }

  function registerRepoModule() {
    if (typeof Repo === 'undefined' || typeof Repo.registerModule !== 'function') return;
    if (typeof Repo.getModule === 'function' && Repo.getModule('audit')) return;

    Repo.registerModule('audit', {
      loaders: [
        async ({ tenant, session, call, state }) => {
          const user = (session && session.user) || getCurrentUser();
          const db = state ? state.getDb() : (typeof State !== 'undefined' ? State.getDb() : {});
          const reqWilayah = (user && (user.role === 'superadmin' || user.role === 'pengawas' || user.role === 'pembina') && (!tenant || tenant === 'DPP_PUSAT'))
            ? 'ALL'
            : (tenant || (user && user.tenantId) || 'DPP_PUSAT');

          const toAudit = (typeof SistemModule !== 'undefined' && typeof SistemModule.fromServerAuditLog === 'function')
            ? SistemModule.fromServerAuditLog
            : (r => r);
          const toSettingsAudit = (typeof SistemModule !== 'undefined' && typeof SistemModule.fromServerSettingsAudit === 'function')
            ? SistemModule.fromServerSettingsAudit
            : (r => r);

          const [logsRes, settingsRes] = await Promise.all([
            call('getAuditLogs', { wilayah_id: reqWilayah }),
            call('getSettingsAudit', {})
          ]);

          if (logsRes && logsRes.ok && logsRes.data && Array.isArray(logsRes.data.list)) {
            db.auditLogs = logsRes.data.list.map(toAudit);
          }
          if (settingsRes && settingsRes.ok && settingsRes.data && Array.isArray(settingsRes.data.list)) {
            db.settingsAudit = settingsRes.data.list.map(toSettingsAudit);
          }

          if (!logsRes || !logsRes.ok) return logsRes || { ok: false, error: 'Gagal memuat log audit forensik.' };
          if (!settingsRes || !settingsRes.ok) return settingsRes;
          return { ok: true, data: {} };
        }
      ]
    });
  }

  function getAuditStatus() {
    if (manualState) return manualState;
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      const st = Repo.status('audit');
      if (st && (st.state === 'loading' || st.state === 'error')) return st;
    }
    return { state: 'ready', error: null };
  }

  function matchesCategory(log, cat) {
    if (!cat || cat === 'ALL') return true;
    const action = String(log.action || '').toUpperCase();
    const entity = String(log.entity || '').toUpperCase();
    if (cat === 'AUTH') {
      return action.includes('LOGIN') || action.includes('LOGOUT') || action.includes('SESSION') || action.includes('PASSWORD') || action.includes('NAVIGATE') || entity === 'SESSION' || entity === 'WORKSPACE';
    }
    if (cat === 'SURAT') {
      return action.includes('SURAT') || action.includes('DISPOSISI') || entity.includes('SURAT') || entity.includes('DISPOSISI');
    }
    if (cat === 'KAS') {
      return action.includes('KAS') || action.includes('BKM') || action.includes('BKK') || action.includes('PSAK') || entity.includes('KAS') || entity.includes('CLOSING');
    }
    if (cat === 'KTA') {
      return action.includes('KTA') || action.includes('MEMBER') || action.includes('PENDAFTAR') || entity === 'KTA' || entity === 'PENDAFTAR';
    }
    if (cat === 'OVERRIDE') {
      return action.includes('OVERRIDE') || action.includes('DEADLOCK');
    }
    if (cat === 'SISTEM') {
      return action.includes('SETTINGS') || action.includes('WILAYAH') || action.includes('USER') || action.includes('CMS') || action.includes('DRIVE') || entity === 'SETTINGS' || entity === 'WILAYAH' || entity === 'SYSTEM';
    }
    return true;
  }

  function getFilteredLogs() {
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    const allLogs = Array.isArray(db.auditLogs) ? db.auditLogs : [];
    const q = String(searchQuery || '').trim().toLowerCase();

    return allLogs.filter((l) => {
      if (!matchesCategory(l, activeCategory)) return false;
      if (!q) return true;
      return (
        (l.action && String(l.action).toLowerCase().includes(q)) ||
        (l.entity && String(l.entity).toLowerCase().includes(q)) ||
        (l.recordId && String(l.recordId).toLowerCase().includes(q)) ||
        (l.entityId && String(l.entityId).toLowerCase().includes(q)) ||
        (l.userId && String(l.userId).toLowerCase().includes(q)) ||
        (l.wilayahId && String(l.wilayahId).toLowerCase().includes(q)) ||
        (l.detailsJson && String(l.detailsJson).toLowerCase().includes(q))
      );
    });
  }

  function ensureShell(container) {
    if (document.getElementById('audit-ro-shell')) return;

    container.innerHTML = `
      <div id="audit-ro-shell" class="flex flex-col gap-5">
        <div class="p-5 rounded-xl bg-primary-container text-white border border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-lg bg-primary text-white flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-[24px]" aria-hidden="true">policy</span>
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-display font-bold text-xl text-white">Audit Forensik WORM (Read-Only)</h2>
                <span class="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#B45309] text-white">MODE INSPEKSI TERKUNCI</span>
              </div>
              <p class="text-xs text-on-primary/90 mt-1">Inspeksi jejak audit Write-Once-Read-Many dan riwayat perubahan parameter yayasan secara transparan tanpa otoritas mutasi data.</p>
            </div>
          </div>
          <button type="button" id="btn-audit-ro-reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">refresh</span>
            <span>Muat Ulang</span>
          </button>
        </div>

        <div id="audit-ro-status-banner" class="hidden" aria-live="polite"></div>

        <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div class="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
              <label for="audit-ro-search-input" class="sr-only">Cari log audit forensik</label>
              <div class="relative flex-1 max-w-md">
                <span class="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">search</span>
                <input type="text" id="audit-ro-search-input" value="${esc(searchQuery)}" placeholder="Cari aksi, pengguna, entitas, ID dokumen..." class="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-surface-container-lowest border border-surface-container-highest text-xs font-mono text-on-surface focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <span id="audit-ro-count" class="tabular-nums text-xs font-bold text-on-surface px-2.5 py-1.5 rounded bg-surface-container border border-surface-container whitespace-nowrap">0 Log Forensik</span>
            </div>
          </div>

          <div id="audit-ro-filter-bar" class="flex flex-wrap items-center gap-2 pt-1" role="group" aria-label="Filter kategori log audit">
            ${CATEGORIES.map(c => `
              <button type="button" data-audit-filter="${esc(c.key)}" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs transition-colors ${
                activeCategory === c.key ? 'bg-primary text-white font-bold' : 'bg-surface-container-high text-on-surface font-semibold hover:bg-surface-container-highest'
              }">
                ${esc(c.label)}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="font-display font-bold text-sm text-on-surface">Log Aktivitas Forensik WORM</h3>
            <span class="text-[11px] font-semibold text-on-surface-variant">Urutan kronologis terbaru</span>
          </div>
          ${wrapTable(`
            <table class="w-full text-left text-xs" id="audit-ro-table">
              <thead class="bg-surface-container font-bold text-on-surface border-b border-surface-container">
                <tr>
                  <th class="px-4 py-3">Waktu (WIB)</th>
                  <th class="px-4 py-3">Aksi Sistem</th>
                  <th class="px-4 py-3">Entitas &amp; Target</th>
                  <th class="px-4 py-3">Pengguna</th>
                  <th class="px-4 py-3">Wilayah</th>
                  <th class="px-4 py-3">Rincian Data Forensik</th>
                </tr>
              </thead>
              <tbody id="audit-ro-tbody" class="divide-y divide-surface-container font-mono text-[11px]"></tbody>
            </table>
          `, 'Geser tabel log audit ke kanan untuk melihat rincian data forensik.')}
        </div>

        <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="font-display font-bold text-sm text-on-surface">Riwayat Audit Diff Parameter Pengaturan Yayasan</h3>
            <span id="audit-ro-settings-count" class="tabular-nums text-xs font-bold text-on-surface-variant">0 Perubahan</span>
          </div>
          ${wrapTable(`
            <table class="w-full text-left text-xs" id="audit-ro-settings-table">
              <thead class="bg-surface-container font-bold text-on-surface border-b border-surface-container">
                <tr>
                  <th class="px-4 py-3">Waktu (WIB)</th>
                  <th class="px-4 py-3">Kunci Parameter</th>
                  <th class="px-4 py-3">Nilai Lama</th>
                  <th class="px-4 py-3">Nilai Baru</th>
                  <th class="px-4 py-3">Diubah Oleh</th>
                </tr>
              </thead>
              <tbody id="audit-ro-settings-tbody" class="divide-y divide-surface-container text-xs"></tbody>
            </table>
          `, 'Geser tabel audit pengaturan ke kanan untuk melihat nilai lama dan baru.')}
        </div>
      </div>
    `;

    bindShellEvents();
  }

  function bindShellEvents() {
    const shell = document.getElementById('audit-ro-shell');
    if (!shell || shell.dataset.bound === '1') return;
    shell.dataset.bound = '1';

    const searchInput = document.getElementById('audit-ro-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        filterAuditLogs(e.target.value);
      });
    }

    const filterBar = document.getElementById('audit-ro-filter-bar');
    if (filterBar) {
      filterBar.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-audit-filter]')
          : null;
        if (!btn) return;
        setAuditFilter(btn.getAttribute('data-audit-filter') || 'ALL');
      });
    }

    const reloadBtn = document.getElementById('btn-audit-ro-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', () => {
        reloadAudit();
      });
    }

    shell.addEventListener('click', (e) => {
      const retryBtn = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('[data-audit-action="reload"]')
        : null;
      if (retryBtn) reloadAudit();
      const resetBtn = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('[data-audit-action="reset-filter"]')
        : null;
      if (resetBtn) {
        searchQuery = '';
        activeCategory = 'ALL';
        const inputEl = document.getElementById('audit-ro-search-input');
        if (inputEl) inputEl.value = '';
        updateFilterButtonsUi();
        renderTables();
      }
    });
  }

  function updateFilterButtonsUi() {
    const filterBar = document.getElementById('audit-ro-filter-bar');
    if (!filterBar) return;
    filterBar.querySelectorAll('[data-audit-filter]').forEach((btn) => {
      const key = btn.getAttribute('data-audit-filter');
      if (key === activeCategory) {
        btn.className = 'min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs transition-colors bg-primary text-white font-bold';
      } else {
        btn.className = 'min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs transition-colors bg-surface-container-high text-on-surface font-semibold hover:bg-surface-container-highest';
      }
    });
  }

  function updateStatusBanner() {
    const banner = document.getElementById('audit-ro-status-banner');
    const reloadBtn = document.getElementById('btn-audit-ro-reload');
    const st = getAuditStatus();

    if (reloadBtn) {
      reloadBtn.disabled = st.state === 'loading';
      const labelSpan = reloadBtn.querySelector('span:last-child');
      if (labelSpan) labelSpan.textContent = st.state === 'loading' ? 'Memuat...' : 'Muat Ulang';
    }

    if (!banner) return;
    if (st.state === 'loading') {
      banner.className = 'p-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface text-xs font-semibold flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin text-primary" aria-hidden="true">progress_activity</span><span>Memuat log audit forensik WORM dan riwayat parameter dari server...</span>';
      banner.classList.remove('hidden');
      return;
    }

    if (st.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-2';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>Gagal memuat data audit forensik: ${esc(st.error || 'Terjadi kendala saat menghubungi server.')}</span>
        </div>
        <button type="button" data-audit-action="reload" class="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs shrink-0">Coba Lagi</button>
      `;
      banner.classList.remove('hidden');
      return;
    }

    banner.innerHTML = '';
    banner.classList.add('hidden');
  }

  function renderTables() {
    const tbody = document.getElementById('audit-ro-tbody');
    const countEl = document.getElementById('audit-ro-count');
    const settingsTbody = document.getElementById('audit-ro-settings-tbody');
    const settingsCountEl = document.getElementById('audit-ro-settings-count');

    const st = getAuditStatus();
    const logs = getFilteredLogs();
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    const settingsAudit = Array.isArray(db.settingsAudit) ? db.settingsAudit : [];

    if (countEl) countEl.textContent = `${logs.length} Log Forensik`;
    if (settingsCountEl) settingsCountEl.textContent = `${settingsAudit.length} Perubahan`;

    if (tbody) {
      if (st.state === 'loading' && logs.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="px-4 py-8 text-center text-xs font-sans text-on-surface-variant">
              Memuat catatan log audit WORM dari server...
            </td>
          </tr>
        `;
      } else if (st.state === 'error' && logs.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="px-4 py-8 text-center font-sans">
              <div class="max-w-md mx-auto flex flex-col items-center gap-2 text-xs text-on-error-container">
                <p class="font-bold">Log audit WORM gagal dimuat</p>
                <p class="text-on-surface-variant">${esc(st.error || 'Gangguan jaringan atau izin sesi.')}</p>
                <button type="button" data-audit-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs">Coba Lagi</button>
              </div>
            </td>
          </tr>
        `;
      } else if (logs.length === 0) {
        const hasFilter = Boolean(searchQuery || activeCategory !== 'ALL');
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="px-4 py-8 text-center font-sans">
              <div class="max-w-md mx-auto flex flex-col items-center gap-2 text-xs text-on-surface-variant">
                <p class="font-bold text-on-surface">${hasFilter ? 'Tidak ada log audit yang cocok dengan filter pencarian' : 'Belum ada log audit yang tercatat'}</p>
                <p>${hasFilter ? 'Ubah kata kunci pencarian atau pilih kategori Semua Aktivitas untuk melihat seluruh jejak WORM.' : 'Aktivitas persuratan, kas, keanggotaan, dan sistem akan tercatat otomatis di sini.'}</p>
                ${hasFilter
                  ? '<button type="button" data-audit-action="reset-filter" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">Reset Filter</button>'
                  : '<button type="button" data-audit-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">Muat Ulang Data</button>'
                }
              </div>
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = logs.map((l) => {
          const isOverride = String(l.action || '').toUpperCase().includes('OVERRIDE');
          const targetRef = l.recordId || l.entityId || '-';
          return `
            <tr class="hover:bg-surface-container-low transition-colors ${isOverride ? 'bg-amber-50 font-semibold' : ''}">
              <td class="tabular-nums px-4 py-2.5 text-on-surface-variant whitespace-nowrap">${esc(formatDateDisplay(l.timestamp))}</td>
              <td class="px-4 py-2.5">
                <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isOverride ? 'bg-[#B45309] text-white' : 'bg-surface-container-high text-on-surface'}">${esc(l.action || '-')}</span>
              </td>
              <td class="px-4 py-2.5 font-bold text-on-surface">${esc(l.entity || '-')}: ${esc(targetRef)}</td>
              <td class="px-4 py-2.5 text-on-surface">${esc(l.userId || '-')}</td>
              <td class="px-4 py-2.5 text-on-surface-variant">${esc(l.wilayahId || 'DPP_PUSAT')}</td>
              <td class="px-4 py-2.5 text-on-surface-variant max-w-md break-words">${esc(l.detailsJson || '{}')}</td>
            </tr>
          `;
        }).join('');
      }
    }

    if (settingsTbody) {
      if (st.state === 'loading' && settingsAudit.length === 0) {
        settingsTbody.innerHTML = `
          <tr>
            <td colspan="5" class="px-4 py-6 text-center text-xs text-on-surface-variant">Memuat riwayat perubahan pengaturan...</td>
          </tr>
        `;
      } else if (st.state === 'error' && settingsAudit.length === 0) {
        settingsTbody.innerHTML = `
          <tr>
            <td colspan="5" class="px-4 py-6 text-center text-xs text-on-error-container">
              Riwayat parameter gagal dimuat. Klik Muat Ulang untuk mencoba lagi.
            </td>
          </tr>
        `;
      } else if (settingsAudit.length === 0) {
        settingsTbody.innerHTML = `
          <tr>
            <td colspan="5" class="px-4 py-6 text-center text-xs text-on-surface-variant">
              Belum ada perubahan parameter pengaturan yayasan yang tercatat.
            </td>
          </tr>
        `;
      } else {
        settingsTbody.innerHTML = settingsAudit.map((a) => `
          <tr class="hover:bg-surface-container-low transition-colors">
            <td class="tabular-nums px-4 py-2.5 text-on-surface-variant font-mono text-[11px] whitespace-nowrap">${esc(formatDateDisplay(a.timestamp))}</td>
            <td class="px-4 py-2.5 font-mono font-bold text-on-surface text-[11px]">${esc(a.key || '-')}</td>
            <td class="px-4 py-2.5 font-mono text-[11px] text-on-error-container break-all">${esc(a.oldValue || '-')}</td>
            <td class="px-4 py-2.5 font-mono text-[11px] text-[#143D17] font-semibold break-all">${esc(a.newValue || '-')}</td>
            <td class="px-4 py-2.5 text-on-surface">${esc(a.changedBy || '-')}</td>
          </tr>
        `).join('');
      }
    }
  }

  function render() {
    const user = enforceAuditAccess();
    if (!user) return;
    registerRepoModule();

    const container = document.getElementById('audit-workspace-content');
    if (!container) return;

    ensureShell(container);
    updateStatusBanner();
    updateFilterButtonsUi();
    renderTables();
  }

  function filterAuditLogs(query) {
    searchQuery = String(query === undefined || query === null ? '' : query);
    if (!document.getElementById('audit-ro-shell')) {
      render();
      return;
    }
    renderTables();
  }

  function setAuditFilter(category) {
    activeCategory = String(category || 'ALL').toUpperCase();
    if (!document.getElementById('audit-ro-shell')) {
      render();
      return;
    }
    updateFilterButtonsUi();
    renderTables();
  }

  async function reloadAudit() {
    const user = enforceAuditAccess();
    if (!user) return { ok: false, code: 'FORBIDDEN_ROLE' };
    registerRepoModule();

    manualState = { state: 'loading', error: null };
    render();

    try {
      let res;
      if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
        res = await Repo.loadWorkspace('audit', { tenant: user.tenantId || 'DPP_PUSAT' });
      } else if (typeof Repo !== 'undefined' && typeof Repo.call === 'function') {
        const reqWilayah = (user.role === 'superadmin' || user.role === 'pengawas' || user.role === 'pembina') && (!user.tenantId || user.tenantId === 'DPP_PUSAT')
          ? 'ALL'
          : (user.tenantId || 'DPP_PUSAT');
        const [logsRes, settingsRes] = await Promise.all([
          Repo.call('getAuditLogs', { wilayah_id: reqWilayah }),
          Repo.call('getSettingsAudit', {})
        ]);
        const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
        if (logsRes && logsRes.ok && logsRes.data && Array.isArray(logsRes.data.list)) {
          db.auditLogs = logsRes.data.list.map(r => (typeof SistemModule !== 'undefined' ? SistemModule.fromServerAuditLog(r) : r));
        }
        if (settingsRes && settingsRes.ok && settingsRes.data && Array.isArray(settingsRes.data.list)) {
          db.settingsAudit = settingsRes.data.list.map(r => (typeof SistemModule !== 'undefined' ? SistemModule.fromServerSettingsAudit(r) : r));
        }
        res = (logsRes && !logsRes.ok) ? logsRes : (settingsRes && !settingsRes.ok ? settingsRes : { ok: true });
      } else {
        res = { ok: true };
      }

      if (res && !res.ok) {
        manualState = { state: 'error', error: res.error || 'Gagal memuat data audit forensik.' };
      } else {
        manualState = null;
      }
      render();
      return res || { ok: true };
    } catch (err) {
      manualState = { state: 'error', error: (err && err.message) || 'Terjadi kesalahan saat memuat audit.' };
      render();
      return { ok: false, error: manualState.error };
    }
  }

  function init() {
    registerRepoModule();
    if (!repoUnsubscribe && typeof Repo !== 'undefined' && typeof Repo.subscribe === 'function') {
      repoUnsubscribe = Repo.subscribe((detail) => {
        if (detail && detail.workspace === 'audit') {
          if (detail.status === 'loading') {
            manualState = { state: 'loading', error: null };
          } else if (detail.status === 'error') {
            manualState = { state: 'error', error: detail.error || 'Gagal memuat data audit.' };
          } else {
            manualState = null;
          }
          const pane = document.getElementById('workspace-audit');
          if (pane && !pane.classList.contains('hidden')) {
            render();
          }
        }
      });
    }
    if (typeof App !== 'undefined') {
      App.workspaces = App.workspaces || window.AppWorkspaces;
    }
    if (!shellBound) {
      shellBound = true;
    }
  }

  function resetTransientState() {
    searchQuery = '';
    activeCategory = 'ALL';
    manualState = null;
    const container = document.getElementById('audit-workspace-content');
    if (container) container.innerHTML = '';
  }

  return {
    init,
    render,
    resetTransientState,
    filterAuditLogs,
    setAuditFilter,
    reloadAudit
  };
})();

if (typeof window !== 'undefined') {
  window.AppWorkspaces.audit = window.AppWorkspaces.audit;
}
