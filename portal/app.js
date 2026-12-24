/**
 * SIAP APII Enterprise - Core UI Application Shell
 * Yayasan Apologet Islam Indonesia (APII)
 * Pengembang: Sigit Adi Irianto (https://wa.me/6281358575678 | sigitadi.id)
 * Shell, navigation/drawer, auth glue, shared utilities, and App namespace exports.
 */

const App = (() => {
  let activeWorkspace = 'dashboard';
  let lastSessionUserId = null;
  let pendingFocusTarget = null;
  let desktopSidebarCollapsed = false;
  let drawer, backdrop, toastEl;
  let confirmCallback = null;

  const SIDEBAR_COLLAPSE_KEY = 'siap_apii_sidebar_collapsed';

  const VALID_WORKSPACES = [
    'dashboard', 'surat', 'disposisi', 'kas', 'proker',
    'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'audit', 'sistem', 'publikasi'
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

  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let lastModalOpener = null;

  function getFocusableElements(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    const selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll(selector)).filter(el => {
      const pos = typeof getComputedStyle === 'function' ? getComputedStyle(el).position : '';
      if (el.offsetParent === null && pos !== 'fixed') return false;
      return !el.closest('.hidden');
    });
  }

  function getTopmostOpenModal() {
    const modals = Array.from(document.querySelectorAll('[id^="modal-"]')).filter(el => !el.classList.contains('hidden'));
    return modals.length > 0 ? modals[modals.length - 1] : null;
  }

  function setupModalFocusTrap() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    if (document.body && document.body.dataset && document.body.dataset.modalTrapBound === '1') return;
    if (document.body && document.body.dataset) document.body.dataset.modalTrapBound = '1';

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const target = m.target;
        if (!target || !target.id || !target.id.startsWith('modal-')) continue;
        const isOpen = !target.classList.contains('hidden');
        if (isOpen && target.dataset.trapActive !== '1') {
          target.dataset.trapActive = '1';
          if (document.activeElement && !target.contains(document.activeElement)) {
            lastModalOpener = document.activeElement;
          }
          setTimeout(() => {
            if (target.classList.contains('hidden')) return;
            const focusables = getFocusableElements(target);
            const firstTarget = focusables[0] || target.querySelector('[role="dialog"]') || target;
            if (firstTarget && typeof firstTarget.focus === 'function') {
              try { firstTarget.focus(); } catch (e) {}
            }
          }, 0);
        } else if (!isOpen && target.dataset.trapActive === '1') {
          delete target.dataset.trapActive;
          if (!getTopmostOpenModal() && lastModalOpener && lastModalOpener.isConnected && typeof lastModalOpener.focus === 'function') {
            const opener = lastModalOpener;
            lastModalOpener = null;
            try { opener.focus(); } catch (e) {}
          }
        }
      }
    });

    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
  }

  function registerServiceWorker() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || typeof location === 'undefined') return;
    const isSecure = location.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    if (!isSecure) return;
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
  }

  function openContextHelp(topic) {
    const user = Auth.getCurrentUser();
    const modal = document.getElementById('modal-context-help');
    const content = document.getElementById('context-help-content');
    if (!modal || !content) return;
    const role = user && user.role ? user.role : '';
    const guides = {
      ketua: { title: 'Meninjau keputusan pimpinan', steps: ['Buka kartu prioritas yang sedang menunggu keputusan.', 'Periksa ringkasan dan lampiran sebelum menyetujui atau meminta revisi.', 'Pastikan tindakan memakai wilayah kerja yang tampil di beranda.'], example: 'Contoh: jika surat menunggu tanda tangan, buka surat tersebut, baca tujuan dan isi, lalu setujui atau kembalikan dengan alasan.' },
      sekretaris: { title: 'Mencatat dan meneruskan surat', steps: ['Buka tugas surat masuk atau disposisi.', 'Isi nomor, asal, perihal, dan ringkasan singkat sesuai berkas.', 'Pilih tujuan tindak lanjut dan simpan; periksa status setelah tersimpan.'], example: 'Contoh: surat undangan masuk dicatat dulu, lalu diteruskan ke Ketua dengan tenggat yang tertulis pada surat.' },
      bendahara: { title: 'Memeriksa transaksi kas', steps: ['Buka transaksi sesuai kartu prioritas.', 'Cocokkan nominal, kantong kas, rekening, dan bukti.', 'Catat hasil pemeriksaan; transaksi yang belum cocok tetap menunggu verifikasi.'], example: 'Contoh: donasi publik baru diverifikasi setelah mutasi rekening dan nominal cocok.' },
      ketua_divisi: { title: 'Menindaklanjuti tugas divisi', steps: ['Buka tugas sesuai divisi dan wilayah aktif.', 'Periksa tenggat serta berkas yang dilampirkan.', 'Catat progres atau hasil tindak lanjut pada rekaman yang sama.'], example: 'Contoh: untuk disposisi, tulis laporan singkat dengan tindakan, hasil, dan tanggal.' },
      superadmin: { title: 'Mengelola tugas dan wilayah', steps: ['Mulai dari tiga prioritas teratas.', 'Gunakan ringkasan tambahan untuk cakupan nasional.', 'Pengaturan akun dan teknis berada di ruang kerja Sistem.'], example: 'Contoh: saat melihat isu DPW, buka wilayah terkait sebelum mengubah pengaturan tenant.' }
    };
    const guide = guides[role] || { title: 'Memulai pekerjaan', steps: ['Buka kartu tugas yang paling mendesak.', 'Pastikan wilayah dan jabatan aktif sesuai tugas.', 'Simpan perubahan lalu cek statusnya.'], example: 'Jika tugas belum jelas, baca catatan dan lampiran sebelum meneruskan.' };
    const safeTitle = escapeHtml(guide.title);
    content.innerHTML = `<p class="text-sm text-[#4B5563]">${safeTitle}</p><ol class="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#1F2937]">${guide.steps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ol><div class="mt-4 rounded-lg border border-emerald-800/20 bg-emerald-50 p-3"><strong class="text-sm text-emerald-950">Contoh</strong><p class="mt-1 text-sm text-emerald-950">${escapeHtml(guide.example)}</p></div><p class="mt-3 text-xs text-[#6B6257]">Menutup panduan tidak menyimpan atau menghapus isian. Panduan bisa dibuka lagi dari tombol “Panduan tugas”.</p>`;
    modal.classList.remove('hidden');
    document.getElementById('context-help-title').textContent = topic === 'dashboard' ? 'Panduan tugas' : safeTitle;
  }

  function closeAllModals() {
    document.querySelectorAll('[id^="modal-"]').forEach(el => {
      if (el.id === 'modal-forced-password-change') return;
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
    });
    const knownModalIds = [
      'modal-confirm-dialog', 'modal-whatsapp-relay', 'modal-kader-denied',
      'modal-tenant-switcher', 'modal-user-form', 'modal-reset-password',
      'modal-temp-password-once', 'modal-deadlock-breaker', 'modal-wilayah-form',
      'modal-cms-form', 'modal-tambah-surat-masuk', 'modal-disposisi-attachment',
      'modal-tambah-proker', 'modal-proker-action', 'modal-asset-qr',
      'modal-sk-generator', 'modal-reject-surat', 'modal-kas-form',
      'modal-kas-simulator', 'modal-kas-closing', 'modal-kwitansi-print',
      'modal-ktp-viewer', 'modal-kta-preview', 'modal-advokasi-form',
      'modal-syahadat-preview', 'modal-muallaf-form', 'modal-scanner-presensi',
      'modal-risalah-form'
    ];
    knownModalIds.forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) el.classList.add('hidden');
    });
    closeDrawer();
  }

  function openConfirmDialog(title, message, onConfirm, details = {}) {
    confirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    const modal = document.getElementById('modal-confirm-dialog');
    const titleEl = document.getElementById('confirm-dialog-title');
    const msgEl = document.getElementById('confirm-dialog-message');
    const contextEl = document.getElementById('confirm-dialog-context');
    const okBtn = document.getElementById('confirm-dialog-ok');
    if (titleEl) titleEl.textContent = title || 'Konfirmasi Tindakan';
    if (msgEl) msgEl.textContent = message || 'Apakah Anda yakin ingin melanjutkan?';
    if (contextEl) {
      const user = Auth.getCurrentUser();
      const roleLabel = user && CONFIG.ROLES[user.role] ? CONFIG.ROLES[user.role].label : (user && user.role) || 'Tidak diketahui';
      const entries = [
        ['Pelaku', `${user && (user.fullName || user.username) || 'Tidak diketahui'} · ${roleLabel}`],
        ['Unit kerja', details.tenant || (user && user.tenantId) || 'Tidak diketahui'],
        ['Objek', details.object || title || 'Tindakan sistem']
      ];
      if (details.amount !== undefined && details.amount !== null && details.amount !== '') entries.push(['Nominal', `Rp ${Number(details.amount || 0).toLocaleString('id-ID')}`]);
      if (details.permission) entries.push(['Hak yang digunakan', details.permission]);
      entries.push(['Akibat', details.consequence || message || 'Perubahan akan diproses.']);
      contextEl.innerHTML = entries.map(([label, value]) => `<div class="rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] px-3 py-2"><span class="block text-[10px] font-bold uppercase tracking-wide text-[#6B6257]">${escapeHtml(label)}</span><span class="mt-0.5 block text-xs font-semibold text-[#1F2937]">${escapeHtml(value)}</span></div>`).join('');
    }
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
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.removeAttribute('data-print-target');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 15000);
  }

  function renderWatermarkOverlay(elId, isApproved = false) {
    if (typeof A4Lib !== 'undefined' && typeof A4Lib.renderWatermarkOverlay === 'function') {
      A4Lib.renderWatermarkOverlay(elId, isApproved);
    }
  }

  function drawQrMatrix(canvas, text) {
    if (!canvas || typeof canvas.getContext !== 'function') return;
    if (typeof window !== 'undefined' && window.QrLib && typeof window.QrLib.drawToCanvas === 'function') {
      window.QrLib.drawToCanvas(canvas, String(text || 'APII'), {
        fg: '#1F2937',
        bg: '#FFFFFF',
        quietZone: 2
      });
      return;
    }
    const ctx = canvas.getContext('2d');
    const size = canvas.width || 84;
    const modules = 21;
    const cell = Math.floor(size / modules);
    const pad = Math.floor((size - cell * modules) / 2);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#1F2937';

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
    const isActiveUser = u => u && u.isActive !== false && u.status !== 'demisioner';
    const match =
      users.find(u => isActiveUser(u) && u.role === role && u.tenantId === tenantId && (!divisi || u.divisi === divisi)) ||
      users.find(u => isActiveUser(u) && u.role === role && u.tenantId === tenantId) ||
      users.find(u => isActiveUser(u) && u.role === role && u.tenantId === 'DPP_PUSAT') ||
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
      const list = State.getWilayahList(true);
      if (Array.isArray(list) && list.length > 0) return list;
    }
    const db = State.getDb();
    if (Array.isArray(db.wilayah) && db.wilayah.length > 0) return db.wilayah.filter(w => w.isActive !== false);
    return CONFIG.TENANTS || [];
  }

  let activeDeepLinkRecord = null;

  function parseHashRoute(hashStr) {
    const raw = String(hashStr !== undefined ? hashStr : (window.location.hash || '')).trim();
    const withoutHash = raw.replace(/^#\/?/, '').trim();
    if (!withoutHash) {
      return { raw: '', workspace: 'dashboard', rawWorkspace: '', recordId: null, subTab: null, hasExplicitRoute: false };
    }
    const qIdx = withoutHash.indexOf('?');
    const pathPart = qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash;
    const queryPart = qIdx >= 0 ? withoutHash.slice(qIdx + 1) : '';
    const segments = pathPart.split('/').map(s => s.trim()).filter(Boolean);
    const rawWorkspace = (segments[0] || '').toLowerCase();
    let pathRecordId = null;
    if (segments.length > 1) {
      try {
        pathRecordId = decodeURIComponent(segments.slice(1).join('/'));
      } catch (e) {
        pathRecordId = segments.slice(1).join('/');
      }
    }
    let queryRecordId = null;
    let subTab = null;
    if (queryPart) {
      try {
        const params = new URLSearchParams(queryPart);
        queryRecordId = params.get('id') || params.get('recordId') || null;
        subTab = params.get('tab') || params.get('subTab') || null;
      } catch (e) {}
    }
    const workspace = VALID_WORKSPACES.includes(rawWorkspace) ? rawWorkspace : 'dashboard';
    return {
      raw: rawWorkspace,
      workspace,
      rawWorkspace,
      recordId: queryRecordId || pathRecordId || null,
      subTab,
      hasExplicitRoute: Boolean(rawWorkspace)
    };
  }

  function parseHashWorkspace() {
    return parseHashRoute().workspace;
  }

  function hasRawHashWorkspace() {
    return parseHashRoute().hasExplicitRoute;
  }

  function getPortalBaseUrl() {
    if (typeof window !== 'undefined' && window.location) {
      const origin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : '';
      if (origin || window.location.pathname) {
        return origin + (window.location.pathname || '') + (Config.isDemoMode() ? '?demo=1' : '');
      }
    }
    return '';
  }

  function buildPortalDeepLink(workspace, recordId) {
    const ws = VALID_WORKSPACES.includes(String(workspace || '').toLowerCase())
      ? String(workspace).toLowerCase()
      : 'dashboard';
    const base = getPortalBaseUrl();
    const suffix = recordId ? `?id=${encodeURIComponent(String(recordId))}` : '';
    return `${base}#${ws}${suffix}`;
  }

  function renderWorkflowStepper(steps, activeIdx, nextActorText) {
    const list = Array.isArray(steps) && steps.length > 0
      ? steps
      : ['Diajukan', 'Diperiksa', 'Disahkan'];
    const current = Number.isFinite(Number(activeIdx)) ? Math.max(0, Math.min(list.length - 1, Number(activeIdx))) : 0;
    const stepsHtml = list.map((label, idx) => {
      const isDone = idx < current;
      const isCurrent = idx === current;
      const badgeCls = isDone
        ? 'bg-[#EAF3E0] border-[#1E6B2E] text-[#143D17]'
        : isCurrent
          ? 'bg-[#1F2937] border-[#1F2937] text-[#FFFFFF] font-bold'
          : 'bg-[#F3F5F3] border-[#D9E2DC] text-[#4B5563]';
      const arrowHtml = idx < list.length - 1
        ? '<span aria-hidden="true" class="text-[#4B5563] font-bold">→</span>'
        : '';
      return `<span class="inline-flex items-center gap-1 px-2 py-0.5 border text-[11px] leading-tight ${badgeCls}">${idx + 1}. ${escapeHtml(label)}</span>${arrowHtml}`;
    }).join(' ');
    const actorHtml = nextActorText
      ? `<span class="inline-flex items-center px-2 py-0.5 border border-[#9A3412] bg-[#F8EAE2] text-[#9A3412] text-[11px] font-bold leading-tight">Giliran: ${escapeHtml(nextActorText)}</span>`
      : '';
    return `<div class="flex flex-wrap items-center gap-1.5 text-[11px]" role="group" aria-label="Tahapan Persetujuan">${stepsHtml}${actorHtml}</div>`;
  }

  function clearWorkspaceAccessDenied() {
    const banner = document.getElementById('workspace-access-denied-banner');
    if (banner) {
      banner.classList.add('hidden');
      banner.innerHTML = '';
    }
  }

  function showWorkspaceAccessDenied(targetWorkspace, user) {
    const roleLabel = (user && CONFIG && CONFIG.ROLES && CONFIG.ROLES[user.role] && CONFIG.ROLES[user.role].label) || (user && user.role) || 'Pengguna';
    const wsLabel = String(targetWorkspace || 'sistem').toUpperCase();
    const message = `Akses Ditolak: Peran ${roleLabel} tidak berwenang membuka Ruang Kerja ${wsLabel}. Rute dikembalikan ke ruang kerja mandat Anda.`;
    const safeMessage = escapeHtml(message);
    const banner = document.getElementById('workspace-access-denied-banner');
    if (banner) {
      banner.className = 'mb-4 border border-[#B3261E] bg-[#FCEAEA] px-4 py-3 text-xs font-semibold text-[#9A2121] flex items-center justify-between gap-3';
      banner.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] text-[#9A2121] shrink-0">gpp_bad</span>
          <span class="truncate sm:whitespace-normal">${safeMessage}</span>
        </div>
        <button type="button" id="btn-close-denied-banner" class="min-h-[44px] min-w-[44px] px-2.5 border border-[#1F2937] bg-[#FFFFFF] text-[#9A2121] hover:bg-[#F3F5F3] font-bold text-xs shrink-0">Tutup</button>
      `;
      const closeBtn = banner.querySelector('#btn-close-denied-banner');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => clearWorkspaceAccessDenied());
      }
      banner.classList.remove('hidden');
    }
    showToast(message, 'error');
    const safeWs = (user && Auth.canAccessWorkspace(activeWorkspace)) ? activeWorkspace : 'dashboard';
    try {
      window.location.hash = `#${safeWs}`;
    } catch (e) {}
  }

  function applyDesktopSidebarState() {
    const shell = document.getElementById('portal-app-shell');
    const btn = document.getElementById('btn-toggle-desktop-sidebar');
    const icon = document.getElementById('btn-toggle-desktop-sidebar-icon');
    if (shell) {
      shell.setAttribute('data-sidebar-collapsed', desktopSidebarCollapsed ? 'true' : 'false');
    }
    if (btn) {
      btn.setAttribute('aria-expanded', desktopSidebarCollapsed ? 'false' : 'true');
      btn.title = desktopSidebarCollapsed ? 'Perluas Sidebar Navigasi' : 'Ciutkan Sidebar Navigasi';
    }
    if (icon) {
      icon.textContent = desktopSidebarCollapsed ? 'dock_to_left' : 'left_panel_close';
    }
  }

  function toggleDesktopSidebar(forceState) {
    desktopSidebarCollapsed = typeof forceState === 'boolean' ? forceState : !desktopSidebarCollapsed;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, desktopSidebarCollapsed ? '1' : '0');
      }
    } catch (e) {}
    applyDesktopSidebarState();
    return desktopSidebarCollapsed;
  }

  function initDesktopSidebarState() {
    try {
      if (typeof localStorage !== 'undefined') {
        desktopSidebarCollapsed = localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1';
      }
    } catch (e) {
      desktopSidebarCollapsed = false;
    }
    applyDesktopSidebarState();
  }

  function isScopedRecordVisible(recTenantId, recDivisi = null) {
    const user = Auth.getCurrentUser();
    if (!user) return false;
    const activeAll = user.isNationalExecutive && (!user.tenantId || user.tenantId === 'DPP_PUSAT' || user.tenantId === 'ALL');
    const tenantOk = activeAll || !recTenantId || recTenantId === user.tenantId;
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
    const demoBanner = document.getElementById('portal-demo-banner');
    if (demoBanner) {
      demoBanner.classList.toggle('hidden', isAuthed || !Config.isDemoMode());
    }
    const dashModeBadge = document.getElementById('dash-mode-badge');
    if (dashModeBadge) {
      dashModeBadge.classList.toggle('hidden', !Config.isDemoMode());
    }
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

  let quickLoginInFlight = false;

  async function quickLoginRole(username, btnEl) {
    if (!username || quickLoginInFlight) return false;
    const cfg = (typeof window !== 'undefined' && window.__APII_CONFIG__) || {};
    const isDemo = typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function' && Config.isDemoMode();
    const quickPass = cfg.PRESENTATION_KEY || (isDemo ? 'Demo123' : '');
    if (!(cfg.PRESENTATION_QUICK_LOGIN || isDemo) || !quickPass) {
      prefillLoginUsername(username);
      return false;
    }
    clearLoginError();
    quickLoginInFlight = true;
    const buttons = typeof document !== 'undefined' ? Array.from(document.querySelectorAll('[data-quick-login-role]')) : [];
    buttons.forEach((b) => { b.disabled = true; });
    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.innerHTML = '<span class="text-xs font-bold text-[#155C39]">Membuka ruang kerja...</span>';
    }
    try {
      const res = await Auth.login(username, quickPass);
      if (!res || !res.ok) {
        if (res && res.isKaderNonPengurus) {
          showKaderAccessDeniedModal(res.user);
        }
        showLoginError((res && res.error) ? res.error : 'Gagal masuk ke ruang kerja jabatan ini.');
        return false;
      }
      return true;
    } catch (_err) {
      showLoginError('Gagal menghubungi server. Silakan coba lagi.');
      return false;
    } finally {
      quickLoginInFlight = false;
      buttons.forEach((b) => { b.disabled = false; });
      if (btnEl && origHtml) {
        btnEl.innerHTML = origHtml;
      }
    }
  }

  async function handleLoginSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    clearLoginError();

    const userInput = document.getElementById('login-username');
    const pwdInput = document.getElementById('login-password');
    const mandateWrap = document.getElementById('login-mandate-context-wrap');
    const mandateSelect = document.getElementById('login-mandate-context');
    const submitBtn = document.getElementById('btn-login-submit');
    const username = (userInput ? userInput.value : '').trim();
    const password = pwdInput ? pwdInput.value : '';
    const mandateId = mandateSelect && !mandateWrap?.classList.contains('hidden') ? mandateSelect.value : '';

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
      res = await Auth.login(username, password, mandateId);
    } catch (err) {
      if (pwdInput) pwdInput.value = '';
      document.getElementById('portal-load-error').hidden = false;
      return false;
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origBtnHtml;
      }
    }

    if (!res || !res.ok) {
      if (res && res.code === 'MANDATE_SELECTION_REQUIRED' && Array.isArray(res.mandates) && mandateWrap && mandateSelect) {
        mandateSelect.innerHTML = '<option value="">Pilih mandat aktif</option>' + res.mandates.map((mandate) => {
          const role = String(mandate.role || '').replace(/_/g, ' ');
          const wilayah = String(mandate.wilayah_id || '');
          const division = mandate.divisi ? ' • ' + String(mandate.divisi).replace(/_/g, ' ') : '';
          return `<option value="${escapeHtml(String(mandate.mandate_id || ''))}">${escapeHtml(role)} • ${escapeHtml(wilayah)}${escapeHtml(division)}</option>`;
        }).join('');
        mandateWrap.classList.remove('hidden');
        showLoginError('Akun ini memiliki beberapa mandat aktif. Pilih satu konteks, lalu masukkan kembali kata sandi.');
        if (pwdInput) {
          pwdInput.value = '';
          pwdInput.focus();
        }
        return false;
      }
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
    if (mandateSelect) mandateSelect.value = '';
    if (mandateWrap) mandateWrap.classList.add('hidden');
    return false;
  }

  function setupLoginForm() {
    const form = document.getElementById('portal-login-form');
    if (!form) return;
    if (form.dataset && form.dataset.boundSubmit === '1') return;
    if (typeof Auth === 'undefined' || typeof Repo === 'undefined' || typeof Config === 'undefined') return;
    if (form.dataset) form.dataset.boundSubmit = '1';
    form.addEventListener('submit', handleLoginSubmit);
    const loadError = document.getElementById('portal-load-error');
    if (loadError) loadError.hidden = true;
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

  function setupSaveStatus() {
    if (typeof window === 'undefined' || window.__siapSaveStatusBound) return;
    window.__siapSaveStatusBound = true;
    let lastConfirmedAt = 0;
    const render = (detail = {}) => {
      const wrap = document.getElementById('header-save-state');
      const label = document.getElementById('header-save-state-label');
      const dot = document.getElementById('header-save-state-dot');
      if (!wrap || !label || !dot) return;
      const state = String(detail.state || 'idle');
      const now = new Date();
      const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      let text = 'Belum ada perubahan';
      let color = 'bg-[#D9E2DC]';
      if (state === 'checking') { text = 'Sedang memeriksa kiriman…'; color = 'bg-[#D9E2DC]'; }
      else if (state === 'local') { text = 'Tersimpan lokal (mode demo)'; color = 'bg-[#9A3412]'; }
      else if (state === 'saved') { lastConfirmedAt = Number(detail.at) || Date.now(); text = `Tersimpan ${time}`; color = 'bg-[#1E6B2E]'; }
      else if (state === 'not-sent') { text = 'Belum terkirim · periksa koneksi'; color = 'bg-[#9A3412]'; }
      else if (state === 'uncertain') { text = 'Status belum dipastikan · cek daftar sebelum kirim ulang'; color = 'bg-[#9A3412]'; }
      else if (state === 'error') { text = detail.error || 'Simpan ditolak · periksa pesan'; color = 'bg-[#9A3412]'; }
      else if (state === 'online' && lastConfirmedAt) { text = `Terakhir tersimpan ${new Date(lastConfirmedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`; color = 'bg-[#1E6B2E]'; }
      else if (state === 'offline') { text = 'Offline · kiriman baru belum terkirim'; color = 'bg-[#9A3412]'; }
      wrap.classList.remove('hidden');
      wrap.classList.add('inline-flex');
      label.textContent = text;
      wrap.title = text;
      dot.className = `w-2 h-2 rounded-full ${color} shrink-0`;
    };
    window.addEventListener('portal:save-state', event => render(event && event.detail));
    window.addEventListener('offline', () => render({ state: 'offline' }));
    window.addEventListener('online', () => render({ state: 'online' }));
  }

  async function init() {
    const demoBanner = document.getElementById('portal-demo-banner');
    if (demoBanner) {
      demoBanner.classList.toggle('hidden', !Config.isDemoMode());
    }
    if (/^\/siap-demo-live(?:\/|$)/.test(window.location.pathname)) {
      const home = document.getElementById('portal-home-link');
      if (home && window.location.hostname === 'apologetislamindonesia.web.id') {
        home.href = '/siap-demo-live/public/' + (Config.isDemoMode() ? '?demo=1' : '');
      }
    }
    drawer = document.getElementById('enterprise-drawer');
    backdrop = document.getElementById('drawer-backdrop');
    toastEl = document.getElementById('global-toast');

    setupDrawerAccessibility();
    setupNavigation();
    setupTenantSwitcher();
    setupWorkspaceActionDelegation();
    setupLoginForm();
    setupModalFocusTrap();
    setupSaveStatus();
    registerServiceWorker();
    initDesktopSidebarState();
    if (typeof window !== 'undefined' && !window.__siapReadonlyResizeBound) {
      window.__siapReadonlyResizeBound = true;
      window.addEventListener('resize', syncReadonlyBannerOffset);
    }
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
        if (detail && detail.workspace === activeWorkspace && Auth.isAuthenticated() && (detail.status !== 'loading' || activeWorkspace === 'dashboard')) {
          if (typeof Repo.getModule === 'function' && Repo.getModule(detail.workspace)) {
            renderCurrentWorkspace();
            if (activeDeepLinkRecord && activeDeepLinkRecord.workspace === activeWorkspace) {
              highlightWorkspaceRecord(activeWorkspace, activeDeepLinkRecord.recordId);
            }
          }
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        const activeModal = getTopmostOpenModal();
        if (activeModal) {
          const focusables = getFocusableElements(activeModal);
          if (focusables.length > 0) {
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && (document.activeElement === first || !activeModal.contains(document.activeElement))) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && (document.activeElement === last || !activeModal.contains(document.activeElement))) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      } else if (e.key === 'Escape') {
        if (typeof Repo !== 'undefined' && typeof Repo.isForcedPasswordModalOpen === 'function' && Repo.isForcedPasswordModalOpen()) {
          return;
        }
        closeAllModals();
      }
    });

    window.addEventListener('hashchange', () => {
      if (!Auth.isAuthenticated()) return;
      const user = Auth.getCurrentUser();
      const route = parseHashRoute();
      if (route.rawWorkspace && !Auth.canAccessWorkspace(route.rawWorkspace)) {
        showWorkspaceAccessDenied(route.rawWorkspace, user);
        return;
      }
      if (route.workspace !== activeWorkspace || route.recordId || route.subTab) {
        if (Auth.canAccessWorkspace(route.workspace)) {
          switchWorkspace(route.workspace, {
            recordId: route.recordId,
            subTab: route.subTab,
            skipHashUpdate: true,
            restoreResume: true
          });
        }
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
      const hasAuthErr = Boolean(typeof Auth.getLastAuthMessage === 'function' && Auth.getLastAuthMessage());
      onSessionLoggedOut({ skipToast: true, preserveInput: true, preserveError: hasAuthErr });
      return;
    }

    lastSessionUserId = currentUser.id || currentUser.username || null;
    syncAuthVisibility(true);
    applyDesktopSidebarState();
    const initialRoute = parseHashRoute();
    const isDeniedInitial = Boolean(initialRoute.rawWorkspace && !Auth.canAccessWorkspace(initialRoute.rawWorkspace));
    activeWorkspace = Auth.canAccessWorkspace(initialRoute.workspace) ? initialRoute.workspace : 'dashboard';

    updateHeaderContext();
    updateDrawerNavAccess();
    switchWorkspace(activeWorkspace, {
      recordId: !isDeniedInitial ? initialRoute.recordId : null,
      subTab: !isDeniedInitial ? initialRoute.subTab : null,
      skipHashUpdate: !initialRoute.hasExplicitRoute,
      instantScroll: true,
      skipAudit: true
    });
    if (isDeniedInitial) {
      showWorkspaceAccessDenied(initialRoute.rawWorkspace, currentUser);
    }
  }

  function showToast(message, type = 'success') {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = `fixed bottom-6 right-6 z-50 px-4 py-3 border-2 border-[#1F2937] border-l-4 shadow-float font-medium text-xs flex items-center gap-2 transition-all transform duration-300 ${
      type === 'error'
        ? 'border-l-[#B3261E] bg-[#9A2121] text-[#FFFFFF]'
        : (type === 'warning'
            ? 'border-l-[#E4572E] bg-[#7C2D12] text-[#FFFFFF]'
            : 'border-l-[#E4572E] bg-[#1F2937] text-[#FFFFFF]')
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
          showWorkspaceAccessDenied(target, Auth.getCurrentUser());
          return;
        }
        switchWorkspace(target);
        closeDrawer();
      });
    });
  }

  const RESUME_STATE_PREFIX = 'siap_apii_workspace_resume_v1:';
  function clearWorkspaceResumeStates() {
    try {
      const remove = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(RESUME_STATE_PREFIX)) remove.push(key);
      }
      remove.forEach(key => sessionStorage.removeItem(key));
    } catch (e) {}
  }

  function resumeKey(user) {
    return `${RESUME_STATE_PREFIX}${encodeURIComponent(user.id || user.username || '')}:${encodeURIComponent(user.tenantId || 'DPP_PUSAT')}:${encodeURIComponent(user.role || '')}`;
  }

  function captureWorkspaceResume(workspaceId) {
    const user = Auth.getCurrentUser();
    if (!user || !workspaceId) return;
    const pane = document.getElementById(`workspace-${workspaceId}`);
    if (!pane) return;
    const filters = {};
    if (typeof pane.querySelectorAll !== 'function') return;
    pane.querySelectorAll('input[id], select[id], textarea[id]').forEach(control => {
      if (!/(filter|search|status|category|date|from|to|periode|sort)/i.test(control.id)) return;
      if (control.type === 'password' || control.type === 'file') return;
      if (control.type === 'checkbox' || control.type === 'radio') filters[control.id] = Boolean(control.checked);
      else filters[control.id] = String(control.value || '').slice(0, 120);
    });
    try {
      sessionStorage.setItem(resumeKey(user), JSON.stringify({
        workspace: workspaceId,
        hash: String(window.location.hash || ''),
        scrollY: Math.max(0, Number(window.scrollY) || 0),
        filters,
        savedAt: Date.now()
      }));
    } catch (e) {}
  }

  function restoreWorkspaceResume(workspaceId, user) {
    if (!user || !workspaceId || !Auth.canAccessWorkspace(workspaceId)) return false;
    let snapshot;
    try { snapshot = JSON.parse(sessionStorage.getItem(resumeKey(user)) || 'null'); } catch (e) { snapshot = null; }
    if (!snapshot || snapshot.workspace !== workspaceId || !snapshot.savedAt || Date.now() - Number(snapshot.savedAt) > 8 * 60 * 60 * 1000) return false;
    const pane = document.getElementById(`workspace-${workspaceId}`);
    if (!pane) return false;
    Object.entries(snapshot.filters || {}).forEach(([id, value]) => {
      const control = document.getElementById(id);
      if (!control || (typeof pane.contains === 'function' && !pane.contains(control)) || !/(filter|search|status|category|date|from|to|periode|sort)/i.test(id)) return;
      if (control.type === 'checkbox' || control.type === 'radio') control.checked = Boolean(value);
      else control.value = String(value || '').slice(0, 120);
      try { control.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    });
    const scrollY = Math.max(0, Number(snapshot.scrollY) || 0);
    setTimeout(() => window.scrollTo({ top: scrollY, behavior: 'auto' }), 0);
    return true;
  }

  function switchWorkspace(workspaceId, opts = {}) {
    const user = Auth.getCurrentUser();
    if (!user) {
      onSessionLoggedOut({ skipToast: true });
      return false;
    }
    if (!Auth.canAccessWorkspace(workspaceId)) {
      showWorkspaceAccessDenied(workspaceId, user);
      return false;
    }

    if (!opts.preserveDeniedBanner) {
      clearWorkspaceAccessDenied();
    }

    const previousWorkspace = activeWorkspace;
    const requestedHash = (opts && opts.recordId)
      ? `#${workspaceId}?id=${encodeURIComponent(String(opts.recordId))}`
      : `#${workspaceId}`;
    const routeChanges = String(window.location.hash || '') !== requestedHash;
    const shouldResume = Boolean(opts.restoreResume || (previousWorkspace && (previousWorkspace !== workspaceId || routeChanges)));
    if (shouldResume) captureWorkspaceResume(previousWorkspace);

    pendingFocusTarget = (opts && (opts.recordId || opts.subTab))
      ? {
          workspace: workspaceId,
          recordId: opts.recordId || null,
          subTab: opts.subTab || null,
          setAt: Date.now()
        }
      : null;

    activeWorkspace = workspaceId;
    activeDeepLinkRecord = (opts && opts.recordId)
      ? { workspace: workspaceId, recordId: String(opts.recordId) }
      : null;
    const nextHash = (opts && opts.recordId)
      ? `#${workspaceId}?id=${encodeURIComponent(String(opts.recordId))}`
      : `#${workspaceId}`;
    if (!opts.skipHashUpdate && window.location.hash !== nextHash) {
      try {
        window.location.hash = nextHash;
      } catch (e) {}
    }

    document.querySelectorAll('.workspace-pane').forEach(el => el.classList.add('hidden'));

    const activeEl = document.getElementById(`workspace-${workspaceId}`);
    if (activeEl) {
      activeEl.classList.remove('hidden');
    }

    document.querySelectorAll('[data-workspace]').forEach(btn => {
      if (btn.getAttribute('data-workspace') === workspaceId) {
        btn.classList.add('bg-[#1F2937]', 'text-[#FFFFFF]', 'font-bold', 'border-[#1F2937]', 'is-active-nav');
        btn.classList.remove('text-[#1F2937]', 'hover:bg-[#155C39]/30', 'border-transparent');
      } else {
        btn.classList.remove('bg-[#1F2937]', 'text-[#FFFFFF]', 'font-bold', 'border-[#1F2937]', 'is-active-nav');
        btn.classList.add('text-[#1F2937]', 'hover:bg-[#155C39]/30', 'border-transparent');
      }
    });

    if (workspaceId === 'dashboard') {
      const dashboardModule = (window.AppWorkspaces || {}).dashboard;
      if (dashboardModule && typeof dashboardModule.beginVisit === 'function') dashboardModule.beginVisit(user);
    }
    renderCurrentWorkspace();
    if (shouldResume) restoreWorkspaceResume(workspaceId, user);
    if (opts && opts.subTab && workspaceId === 'maktabah' && typeof App.switchMaktabahSubTab === 'function') {
      App.switchMaktabahSubTab(opts.subTab);
    }
    const targetRecordId = activeDeepLinkRecord && activeDeepLinkRecord.recordId;
    if (targetRecordId) {
      setTimeout(() => highlightWorkspaceRecord(workspaceId, targetRecordId), 60);
    }
    if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function' && typeof Repo.getModule === 'function' && Repo.getModule(workspaceId)) {
      Promise.resolve(Repo.loadWorkspace(workspaceId, { tenant: user.tenantId })).catch(() => {});
    }

    if (!opts.skipAudit && typeof Repo !== 'undefined' && typeof Repo.call === 'function') {
      Promise.resolve(Repo.call('recordAuditNavigation', {
        workspace: workspaceId,
        sub_tab: (opts && opts.subTab) || '',
        wilayah_id: user.tenantId || 'DPP_PUSAT'
      }, { skipGlobalAuthHandling: true })).catch(() => {});
    }

    if (opts.instantScroll) {
      window.scrollTo(0, 0);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return true;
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
        btn.classList.remove('bg-[#1F2937]', 'text-[#FFFFFF]', 'font-bold', 'border-[#1F2937]', 'is-active-nav', 'shadow-sm');
        btn.setAttribute('aria-disabled', 'true');
      }
    });

    const drawerTitleEl = document.getElementById('drawer-nav-title');
    if (drawerTitleEl) {
      const roleLabel = CONFIG.ROLES[user.role]?.label || user.role;
      if (user.role === 'superadmin') {
        drawerTitleEl.textContent = visibleCount + ' Ruang Kerja (Akses Superadmin)';
      } else {
        drawerTitleEl.textContent = `${visibleCount} Ruang Kerja Mandat (${roleLabel})`;
      }
    }
  }

  function syncReadonlyBannerOffset() {
    if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.style) return;
    const roBanner = document.getElementById('readonly-role-banner');
    const h = roBanner && !roBanner.classList.contains('hidden') ? (roBanner.offsetHeight || 36) : 0;
    if (typeof document.documentElement.style.setProperty === 'function') {
      document.documentElement.style.setProperty('--readonly-banner-h', `${h}px`);
    } else {
      document.documentElement.style['--readonly-banner-h'] = `${h}px`;
    }
  }

  function applyTenantTheme() {
    const user = Auth.getCurrentUser();
    const scope = (user && user.tenantId) || 'DPP_PUSAT';
    const controls = (typeof State !== 'undefined' && typeof State.getPublicControls === 'function')
      ? State.getPublicControls(scope)
      : {};
    const branding = controls.branding || {};
    const color = (value, fallback) => /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim()) ? String(value).trim().toUpperCase() : fallback;
    const primary = color(branding.primary_color || branding.primaryColor, '#155C39');
    const accent = color(branding.accent_color || branding.accentColor, '#C7A34A');
    const surface = color(branding.surface_color || branding.surfaceColor, '#FAFAF7');
    const secondary = color(branding.secondary_color || branding.secondaryColor, '#0F4A2E');
    const root = document.documentElement;
    if (root) {
      root.style.setProperty('--tenant-primary', primary);
      root.style.setProperty('--tenant-accent', accent);
      root.style.setProperty('--tenant-surface', surface);
      root.style.setProperty('--tenant-secondary', secondary);
      root.style.setProperty('--tenant-font-family', branding.font_family === 'Source Serif 4' ? "'Source Serif 4', Georgia, serif" : "'Jost', system-ui, sans-serif");
    }

    const defaultLogo = './logo_apii.png?v=20261224r1';
    const candidate = String(branding.logo_url || branding.logoUrl || '').trim();
    let logo = defaultLogo;
    if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(candidate) && !/(^|\/)\.\.(?:\/|$)/.test(candidate) && !candidate.startsWith('//')) {
      logo = candidate;
    } else {
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) logo = parsed.href;
      } catch (_e) {}
    }
    if (logo === './logo_apii.png') logo = defaultLogo;
    document.querySelectorAll('.portal-brand-logo').forEach((img) => {
      if (img.getAttribute('src') !== logo) img.setAttribute('src', logo);
      img.alt = `Logo APII ${scope}`;
      img.onerror = () => {
        img.onerror = null;
        if (img.getAttribute('src') !== defaultLogo) img.setAttribute('src', defaultLogo);
      };
    });
    const rawDarkLogoCandidate = String(branding.logo_dark_url || branding.logoDarkUrl || '').trim();
    let darkLogoCandidate = '';
    if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(rawDarkLogoCandidate) && !/(^|\/)\.\.(?:\/|$)/.test(rawDarkLogoCandidate) && !rawDarkLogoCandidate.startsWith('//')) darkLogoCandidate = rawDarkLogoCandidate;
    else {
      try { const parsedDarkLogo = new URL(rawDarkLogoCandidate); if (parsedDarkLogo.protocol === 'https:' && !parsedDarkLogo.username && !parsedDarkLogo.password) darkLogoCandidate = parsedDarkLogo.href; } catch (_e) {}
    }
    document.querySelectorAll('.portal-brand-logo-on-dark').forEach((img) => {
      if (img.getAttribute('src') !== (darkLogoCandidate || logo)) img.setAttribute('src', darkLogoCandidate || logo);
    });
    const topbarBrandFrame = document.querySelector('.portal-topbar-brand-frame');
    if (topbarBrandFrame) {
      topbarBrandFrame.style.backgroundColor = darkLogoCandidate ? primary : surface;
      topbarBrandFrame.style.borderColor = accent;
    }
    const favicon = document.querySelector('link[rel~="icon"]');
    const faviconCandidate = String(branding.favicon_url || branding.faviconUrl || logo).trim();
    if (favicon && (faviconCandidate === defaultLogo || /^https:\/\//i.test(faviconCandidate) || /^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(faviconCandidate)) && !/(^|\/)\.\.(?:\/|$)/.test(faviconCandidate)) favicon.setAttribute('href', faviconCandidate);
  }

  function updateHeaderContext() {
    const user = Auth.getCurrentUser();
    if (!user) return;
    const wilayahList = getWilayahOptionsSafe();
    const tenant = wilayahList.find(t => t.code === user.tenantId || t.id === user.tenantId) || wilayahList[0] || { name: 'DPP Pusat (Nasional)' };
    applyTenantTheme();

    // Header Wilayah
    const topTenantEl = document.getElementById('header-current-tenant');
    if (topTenantEl) topTenantEl.textContent = tenant.name;

    // Kunci Tenant Switcher untuk DPW
    const lockIcon = document.getElementById('tenant-lock-icon');
    const lockInd = document.getElementById('tenant-lock-indicator');
    if (!user.isNationalExecutive) {
      if (lockIcon) lockIcon.textContent = 'lock';
      if (lockInd) lockInd.className = 'w-2 h-2 rounded-full bg-[#9A3412]';
    } else {
      if (lockIcon) lockIcon.textContent = 'unfold_more';
      if (lockInd) lockInd.className = 'w-2 h-2 rounded-full bg-[#1E6B2E]';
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
    if (roBanner && roText) {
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
    syncReadonlyBannerOffset();

    // Permanent Data Source Indicator Badge (Server GAS Aktif vs Mode Demo)
    const dsBadge = document.getElementById('header-data-source-badge');
    const dsLabelEl = document.getElementById('header-data-source-label');
    const dsDotEl = document.getElementById('header-data-source-dot');
    const isDemo = typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function' ? CONFIG.isDemoMode() : false;
    const dsLabel = (typeof CONFIG !== 'undefined' && typeof CONFIG.getDataSourceLabel === 'function')
      ? CONFIG.getDataSourceLabel()
      : (isDemo ? 'Mode Demo: data tersimpan lokal' : 'Server GAS Aktif');
    if (dsBadge) {
      dsBadge.className = isDemo
        ? 'hidden md:inline-flex min-h-[32px] items-center gap-1.5 px-2.5 py-1 border border-[#D9E2DC] bg-[#FCF1DF] text-[#7A4B12] text-[11px] font-bold whitespace-nowrap'
        : 'hidden md:inline-flex min-h-[32px] items-center gap-1.5 px-2.5 py-1 border border-[#1E6B2E] bg-[#EAF3E0] text-[#143D17] text-[11px] font-bold whitespace-nowrap';
      dsBadge.title = dsLabel;
      if (dsLabelEl) dsLabelEl.textContent = dsLabel;
      if (dsDotEl) {
        dsDotEl.className = isDemo
          ? 'w-2 h-2 rounded-full bg-[#9A3412] shrink-0'
          : 'w-2 h-2 rounded-full bg-[#1E6B2E] shrink-0';
      }
    }
  }

  function onSessionChanged(session) {
    if (!session || !session.user) {
      onSessionLoggedOut({ skipToast: true });
      return;
    }

    const nextUserId = session.user.id || session.user.username || null;
    const isAccountSwitch = lastSessionUserId !== nextUserId;
    if (isAccountSwitch && lastSessionUserId) clearWorkspaceResumeStates();
    lastSessionUserId = nextUserId;

    syncAuthVisibility(true);
    clearLoginError();
    clearWorkspaceAccessDenied();
    resetTransientUiState(session);
    applyDesktopSidebarState();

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
    clearWorkspaceResumeStates();
    resetTransientUiState({ user: { tenantId: 'DPP_PUSAT' } });
    applyTenantTheme();
    activeWorkspace = 'dashboard';

    try {
      if (window.location.hash) {
        window.history.replaceState({}, '', window.location.pathname + window.location.search);
      }
    } catch (e) {}

    if (!opts.preserveError) {
      clearLoginError();
    }
    const pwdInput = document.getElementById('login-password');
    const userInput = document.getElementById('login-username');
    if (pwdInput && !opts.preserveInput) pwdInput.value = '';
    if (userInput && !opts.preserveInput) {
      userInput.value = '';
      if (!opts.skipFocus) {
        try { userInput.focus(); } catch (e) {}
      }
    }

    syncAuthVisibility(false);
    window.scrollTo(0, 0);

    if (!opts.skipToast) {
      showToast('Anda telah keluar dari sistem. Silakan masuk kembali.', 'warning');
    }
  }

  function isDesktopDrawerMode() {
    if (typeof window.matchMedia === 'function') return window.matchMedia('(min-width: 1024px)').matches;
    return Number(window.innerWidth || 0) >= 1024;
  }

  function syncDrawerAccessibility() {
    if (!drawer) return;
    const desktopMode = isDesktopDrawerMode();
    const open = !desktopMode && !drawer.classList.contains('-translate-x-full');
    const available = desktopMode || open;
    const openButton = document.getElementById('btn-open-mobile-drawer');
    if (available) drawer.removeAttribute('inert');
    else drawer.setAttribute('inert', '');
    if (desktopMode) drawer.removeAttribute('aria-hidden');
    else drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (!desktopMode && open) {
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-modal', 'true');
      drawer.setAttribute('aria-label', 'Navigasi Utama');
    } else {
      drawer.removeAttribute('role');
      drawer.removeAttribute('aria-modal');
      drawer.removeAttribute('aria-label');
    }
    if (openButton) openButton.setAttribute('aria-expanded', String(open));
  }

  function setupDrawerAccessibility() {
    syncDrawerAccessibility();
    if (typeof window === 'undefined' || window.__siapDrawerAccessibilityBound) return;
    window.__siapDrawerAccessibilityBound = true;
    window.addEventListener('resize', syncDrawerAccessibility);
    window.addEventListener('keydown', event => {
      if (isDesktopDrawerMode() || !drawer || drawer.classList.contains('-translate-x-full')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (event.key !== 'Tab' || typeof drawer.querySelectorAll !== 'function') return;

      const focusable = Array.from(drawer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter(element => !element.disabled && !element.classList.contains('hidden') && element.getAttribute('aria-hidden') !== 'true');
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      const activeInside = typeof drawer.contains === 'function' && drawer.contains(activeElement);
      if (event.shiftKey && (!activeInside || activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!activeInside || activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function openDrawer() {
    if (drawer) drawer.classList.remove('-translate-x-full');
    if (backdrop) backdrop.classList.remove('hidden');
    syncDrawerAccessibility();
    if (!isDesktopDrawerMode()) {
      const closeButton = document.getElementById('btn-close-mobile-drawer');
      if (closeButton) closeButton.focus();
    }
  }

  function closeDrawer() {
    const returnFocus = !isDesktopDrawerMode() && drawer && !drawer.classList.contains('-translate-x-full');
    if (drawer) drawer.classList.add('-translate-x-full');
    if (backdrop) backdrop.classList.add('hidden');
    syncDrawerAccessibility();
    if (returnFocus) {
      const openButton = document.getElementById('btn-open-mobile-drawer');
      if (openButton) openButton.focus();
    }
  }

  function renderCurrentWorkspace() {
    const wsModule = (window.AppWorkspaces || {})[activeWorkspace];
    if (wsModule && typeof wsModule.render === 'function') {
      wsModule.render();
    }
  }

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
    const fallbackNote = document.getElementById('wa-relay-fallback-note');

    if (elName) elName.textContent = targetName;
    if (elRole) elRole.textContent = (targetRole || '').toUpperCase();
    if (elPhone) elPhone.textContent = displayPhone;
    if (elPreview) elPreview.textContent = messageText;

    const copyDefaultCls = 'w-full min-h-[44px] py-2 border border-[#1F2937] bg-[#FFFFFF] hover:bg-[#F3F5F3] text-[#1F2937] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors';
    const copyPrimaryCls = 'w-full min-h-[44px] py-2.5 border border-[#1F2937] bg-[#9A3412] hover:bg-[#7C2D12] text-[#FFFFFF] font-bold text-sm shadow-btn flex items-center justify-center gap-1.5 transition-colors';

    if (!cleanPhone) {
      if (btnSend) {
        btnSend.classList.add('hidden');
        btnSend.disabled = true;
        btnSend.onclick = null;
      }
      if (fallbackNote) {
        fallbackNote.textContent = 'Nomor WA tujuan belum tercatat; silakan salin pesan dan kirim ke grup pengurus.';
        fallbackNote.classList.remove('hidden');
      }
      if (btnCopy) btnCopy.className = copyPrimaryCls;
    } else {
      if (fallbackNote) fallbackNote.classList.add('hidden');
      if (btnCopy) btnCopy.className = copyDefaultCls;
      if (btnSend) {
        btnSend.classList.remove('hidden');
        btnSend.disabled = false;
        btnSend.onclick = () => {
          window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`, '_blank', 'noopener,noreferrer');
          modal.classList.add('hidden');
        };
      }
    }

    if (btnCopy) {
      btnCopy.onclick = () => {
        copyTextSafe(messageText, null, 'Naskah WhatsApp berhasil disalin ke clipboard!');
      };
    }

    modal.classList.remove('hidden');
  }

  function showKaderAccessDeniedModal(acc) {
    const modal = document.getElementById('modal-kader-denied');
    const nameEl = document.getElementById('kader-denied-name');
    if (nameEl) {
      nameEl.textContent = (acc?.fullName || 'Kader Biasa') + ' (Kader Biasa)';
    }
    if (modal) modal.classList.remove('hidden');
  }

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
      const code = String(t.code || t.id || '');
      const isCurrent = user.tenantId === code;
      const isLocked = !user.isNationalExecutive && !isCurrent;
      const level = t.level || (code === 'DPP_PUSAT' ? 'DPP' : 'DPW');
      return `
        <button type="button" ${isLocked ? 'disabled' : ''} data-tenant-code="${escapeHtml(code)}" class="tenant-option-btn min-h-[44px] p-3 border text-left flex items-center justify-between transition-colors ${
          isCurrent ? 'border-[#1F2937] bg-[#F8EAE2]' : isLocked ? 'opacity-45 cursor-not-allowed bg-[#F3F5F3] border-[#D9E2DC]' : 'border-[#D9E2DC] bg-[#FFFFFF] hover:bg-[#F3F5F3]'
        }">
          <div>
            <span class="font-bold text-xs text-[#1F2937] block">${escapeHtml(t.name)}</span>
            <span class="text-[10px] text-[#4B5563]">${escapeHtml(t.city || t.kota || '')} &bull; ${escapeHtml(level)}</span>
          </div>
          ${isLocked ? '<span class="material-symbols-outlined text-[#4B5563] text-[18px]">lock</span>' : isCurrent ? '<span class="material-symbols-outlined text-[#9A3412] text-[18px]">check_circle</span>' : ''}
        </button>
      `;
    }).join('');
    list.querySelectorAll('.tenant-option-btn:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-tenant-code');
        if (code) switchTenant(code);
      });
    });
  }

  let wsActionDelegationBound = false;

  function setupWorkspaceActionDelegation() {
    if (wsActionDelegationBound || typeof document === 'undefined') return;
    wsActionDelegationBound = true;
    document.addEventListener('click', (e) => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-ws-action]') : null;
      if (!btn || btn.disabled) return;
      const action = btn.getAttribute('data-ws-action') || '';
      const id = btn.getAttribute('data-id') || '';
      const ws = btn.getAttribute('data-workspace') || '';
      const subtab = btn.getAttribute('data-subtab') || '';
      const arg = btn.getAttribute('data-arg') || '';
      const arg2 = btn.getAttribute('data-arg2') || '';
      const appApi = (typeof window !== 'undefined' && window.App) ? window.App : null;
      if (!appApi) return;

      const actions = {
        'switch-workspace': () => {
          const opts = {};
          if (id) opts.recordId = id;
          if (subtab) opts.subTab = subtab;
          appApi.switchWorkspace(ws || 'dashboard', Object.keys(opts).length ? opts : undefined);
        },
        'switch-workspace-subtab': () => {
          appApi.switchWorkspace(ws || 'sistem');
          if (ws === 'sistem' && subtab && typeof appApi.switchSistemSubTab === 'function') {
            appApi.switchSistemSubTab(subtab);
          } else if (ws === 'maktabah' && subtab && typeof appApi.switchMaktabahSubTab === 'function') {
            appApi.switchMaktabahSubTab(subtab);
          }
        },
        'switch-tenant': () => { if (arg) appApi.switchTenant(arg); },
        'quick-login-role': () => { if (arg) appApi.quickLoginRole(arg, btn); },
        'open-mandates-view': () => {
          if (typeof appApi.switchSistemSubTab === 'function') appApi.switchSistemSubTab('iam');
          if (typeof appApi.switchIamView === 'function') appApi.switchIamView('mandates');
        },
        'toggle-audit-override': () => {
          if (typeof appApi.toggleAuditOverrideFilter === 'function') appApi.toggleAuditOverrideFilter();
        },
        'terbitkan-surat-tugas-lbh': () => appApi.terbitkanSuratTugasLbh && appApi.terbitkanSuratTugasLbh(id),
        'siarkan-tabayyun-wa': () => appApi.siarkanTabayyunWa && appApi.siarkanTabayyunWa(id),
        'approve-disposisi-ketua': () => appApi.approveDisposisiKetua && appApi.approveDisposisiKetua(id),
        'submit-laporan-disposisi': () => appApi.submitLaporanDisposisi && appApi.submitLaporanDisposisi(id),
        'open-kwitansi-modal': () => appApi.openKwitansiModal && appApi.openKwitansiModal(id),
        'approve-kas-ketua': () => appApi.approveKasKetua && appApi.approveKasKetua(id),
        'verify-kas-bendahara': () => appApi.verifyKasBendahara && appApi.verifyKasBendahara(id),
        'open-kta-modal': () => appApi.openKtaModal && appApi.openKtaModal(id),
        'open-ktp-viewer-modal': () => appApi.openKtpViewerModal && appApi.openKtpViewerModal(id),
        'approve-kta-ketua': () => appApi.approveKtaKetua && appApi.approveKtaKetua(id),
        'copy-maktabah-dalil': () => appApi.copyMaktabahDalil && appApi.copyMaktabahDalil(id),
        'answer-consultation': () => appApi.answerConsultation && appApi.answerConsultation(id),
        'dispatch-risalah-action': () => appApi.dispatchRisalahAction && appApi.dispatchRisalahAction(id, Number(arg), arg2),
        'open-syahadat-modal': () => appApi.openSyahadatModal && appApi.openSyahadatModal(id),
        'open-asset-qr-modal': () => appApi.openAssetQrModal && appApi.openAssetQrModal(id),
        'ajukan-pencairan-proker': () => appApi.ajukanPencairanProker && appApi.ajukanPencairanProker(id),
        'unggah-lpj-proker': () => appApi.unggahLpjProker && appApi.unggahLpjProker(id),
        'setujui-pagu-proker': () => appApi.setujuiPaguProker && appApi.setujuiPaguProker(id),
        'apply-proker-template': () => appApi.applyProkerTemplate && appApi.applyProkerTemplate(arg, Number(arg2)),
        'preview-surat-a4': () => appApi.previewSuratA4 && appApi.previewSuratA4(id),
        'revisi-surat': () => appApi.revisiSurat && appApi.revisiSurat(id),
        'approve-surat': () => appApi.approveSurat && appApi.approveSurat(id),
        'reject-surat': () => appApi.rejectSurat && appApi.rejectSurat(id),
        'open-user-modal': () => appApi.openUserModal && appApi.openUserModal(id),
        'open-reset-password-modal': () => appApi.openResetPasswordModal && appApi.openResetPasswordModal(id),
        'toggle-user-status': () => appApi.toggleUserStatus && appApi.toggleUserStatus(id, arg === 'true'),
        'decide-mandate': () => appApi.decideMandate && appApi.decideMandate(id, arg, arg2),
        'revoke-mandate': () => appApi.revokeMandate && appApi.revokeMandate(id),
        'revoke-session': () => appApi.revokeSession && appApi.revokeSession(id),
        'open-deadlock-breaker-modal': () => appApi.openDeadlockBreakerModal && appApi.openDeadlockBreakerModal(arg, id),
        'reset-settings-default': () => appApi.resetSettingsToDefault && appApi.resetSettingsToDefault(arg),
        'switch-settings-scope': () => appApi.switchSettingsScope && appApi.switchSettingsScope(arg),
        'broadcast-cms-wa': () => appApi.broadcastCmsWa && appApi.broadcastCmsWa(id)
      };

      const handler = actions[action];
      if (typeof handler === 'function') handler();
    });
  }

  async function switchTenant(tenantCode) {
    const user = Auth.getCurrentUser();
    if (!user) return;
    if (!user.isNationalExecutive && user.tenantId !== tenantCode) {
      showToast('Akses ditolak: Pengurus wilayah tidak dapat berpindah wilayah kerja.', 'error');
      return;
    }

    const prevTenantId = user.tenantId;
    if (typeof Auth !== 'undefined' && typeof Auth.onTenantChanged === 'function') {
      try {
        const result = await Auth.onTenantChanged(tenantCode, activeWorkspace);
        if (result && result.ok === false) {
          user.tenantId = prevTenantId;
          updateHeaderContext();
          renderCurrentWorkspace();
          showToast(result.error || 'Gagal mengganti wilayah kerja.', 'error');
          return;
        }
      } catch (err) {
        user.tenantId = prevTenantId;
        updateHeaderContext();
        renderCurrentWorkspace();
        showToast('Gagal mengganti wilayah kerja.', 'error');
        return;
      }
    } else if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
      user.tenantId = tenantCode;
      Promise.resolve(Repo.loadWorkspace(activeWorkspace, { tenant: tenantCode })).catch(() => {});
    }
    updateHeaderContext();
    updateDrawerNavAccess();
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
        showToast('Gagal menyalin otomatis. Salin teks yang dipilih secara manual.', 'warning');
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

  function consumeFocusTarget(workspaceId) {
    if (!pendingFocusTarget || pendingFocusTarget.workspace !== workspaceId) {
      return null;
    }
    const target = {
      workspace: pendingFocusTarget.workspace,
      recordId: pendingFocusTarget.recordId,
      subTab: pendingFocusTarget.subTab
    };
    pendingFocusTarget = null;
    return target;
  }

  function highlightFocusElement(elOrId) {
    if (typeof document === 'undefined' || !elOrId) return false;
    let el = null;
    if (typeof elOrId === 'string') {
      el = document.getElementById(elOrId);
      if (!el && typeof document.querySelectorAll === 'function') {
        const candidates = document.querySelectorAll('[data-record-id], [data-id]');
        for (const node of candidates) {
          if (node.getAttribute('data-record-id') === elOrId || node.getAttribute('data-id') === elOrId) {
            el = node;
            break;
          }
        }
      }
    } else {
      el = elOrId;
    }
    if (!el) return false;
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {}
    el.classList.add('ring-2', 'ring-[#9A3412]', 'bg-[#F8EAE2]', 'transition-colors');
    setTimeout(() => {
      el.classList.remove('ring-2', 'ring-[#9A3412]', 'bg-[#F8EAE2]');
    }, 2600);
    return true;
  }

  function highlightWorkspaceRecord(workspaceId, recordId) {
    if (typeof document === 'undefined' || !recordId) return false;
    const idStr = String(recordId).trim();
    if (!idStr) return false;
    const wsEl = workspaceId ? document.getElementById(`workspace-${workspaceId}`) : null;
    let targetEl = null;
    if (wsEl && typeof wsEl.querySelectorAll === 'function') {
      const candidates = wsEl.querySelectorAll('[data-record-id], [data-id]');
      for (const node of candidates) {
        if (node.getAttribute('data-record-id') === idStr || node.getAttribute('data-id') === idStr) {
          targetEl = node;
          break;
        }
      }
    }
    const highlighted = highlightFocusElement(targetEl || idStr);
    if (highlighted && activeDeepLinkRecord && activeDeepLinkRecord.recordId === idStr) {
      activeDeepLinkRecord = null;
    }
    return highlighted;
  }

  function wrapResponsiveTable(tableHtml, hintText) {
    const hint = hintText || 'Geser tabel ke kanan untuk melihat kolom lengkap.';
    return `
      <div class="responsive-table-scroll-wrap">
        <p class="table-scroll-hint sm:hidden text-[11px] font-medium text-[#4B5563] mb-1.5 flex items-center gap-1">
          <span class="material-symbols-outlined text-[14px]">swipe_right</span>
          <span>${hint}</span>
        </p>
        <div class="responsive-table-scroll overflow-x-auto" tabindex="0" role="region" aria-label="Tabel yang dapat digulir ke samping">${tableHtml || ''}</div>
      </div>
    `;
  }

  function getDeadlockQueue(userArg) {
    const user = userArg || (typeof Auth !== 'undefined' && Auth.getCurrentUser ? Auth.getCurrentUser() : null);
    if (!user || typeof State === 'undefined' || typeof State.getDb !== 'function') return [];
    const db = State.getDb() || {};
    const inScope = (recTenantId, recDivisi = null) => {
      const tenantOk = user.isNationalExecutive || !recTenantId || recTenantId === user.tenantId;
      if (!tenantOk) return false;
      if ((user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && user.divisi && recDivisi) {
        if (Array.isArray(recDivisi)) return recDivisi.includes(user.divisi);
        return recDivisi === user.divisi;
      }
      return true;
    };

    const items = [];
    (db.surat || []).forEach(s => {
      const isPending = s.status === 'AJUKAN' || s.status === 'PENDING_KETUA' || s.statusSignature === 'PENDING_KETUA';
      if (isPending && inScope(s.tenantId || s.wilayah)) {
        const effStatus = s.statusSignature === 'PENDING_KETUA' ? s.statusSignature : s.status;
        items.push({
          id: s.id,
          type: 'surat',
          docType: 'surat',
          workspace: 'surat',
          label: 'Persuratan',
          nomor: s.nomorSurat || s.id,
          title: s.perihal || 'Surat Menunggu Pengesahan',
          tenantId: s.tenantId || s.wilayah || 'DPP_PUSAT',
          status: effStatus,
          stuckReason: `Surat menunggu otorisasi (${effStatus})`,
          createdAt: s.updatedAt || s.createdAt || s.tanggalMasehi || s.tanggal || ''
        });
      }
    });

    (db.suratMasuk || []).forEach(d => {
      const pendingStatus = ['PENDING_KETUA', 'DRAFT_DISPOSISI', 'DRAF_SEKRETARIS', 'MENUNGGU_DISPOSISI', 'MENUNGGU_ARAHAN_KETUA', 'DISPOSISI_BERJALAN', 'DALAM_PROGRES'].includes(String(d.statusDisposisi || '').toUpperCase());
      if (pendingStatus && inScope(d.tenantId || d.wilayah, d.targetDivisi || d.divisiTujuan || d.divisi)) {
        items.push({
          id: d.id,
          type: 'disposisi',
          docType: 'disposisi',
          workspace: 'disposisi',
          label: 'Disposisi',
          nomor: d.noAgenda || d.nomorSuratAsal || d.noSuratAsal || d.id,
          title: d.perihal || d.asalSurat || 'Disposisi Menunggu Tindak Lanjut',
          tenantId: d.tenantId || d.wilayah || 'DPP_PUSAT',
          status: d.statusDisposisi,
          stuckReason: `Disposisi status ${d.statusDisposisi}`,
          createdAt: d.updatedAt || d.createdAt || d.tglTerima || d.tanggalTerima || ''
        });
      }
    });

    const kasTrx = (db.kas && Array.isArray(db.kas.transactions)) ? db.kas.transactions : [];
    kasTrx.forEach(t => {
      const kasStatus = t.statusApproval || t.status;
      const isPendingKeluar = t.tipe === 'KELUAR' && ['DRAFT', 'VERIFIKASI_BENDAHARA', 'VERIFIED_BENDAHARA', 'VERIFIKASI_KETUM', 'PENDING_APPROVAL_1', 'PENDING_APPROVAL_2', 'PENDING'].includes(kasStatus);
      const isLegacyPending = ['PENDING_APPROVAL_1', 'PENDING_APPROVAL_2', 'PENDING'].includes(t.status);
      if ((isPendingKeluar || isLegacyPending) && inScope(t.tenantId || t.wilayah)) {
        items.push({
          id: t.id,
          type: 'kas',
          docType: 'kas',
          workspace: 'kas',
          label: 'Kas Syar\'i',
          nomor: t.noVoucher || t.kodeBukti || t.id,
          title: t.keterangan || t.uraian || 'Pencairan Kas Menunggu Otorisasi',
          tenantId: t.tenantId || t.wilayah || 'DPP_PUSAT',
          status: kasStatus,
          nominal: Number(t.nominal || 0),
          stuckReason: `Transaksi kas status ${kasStatus}`,
          createdAt: t.updatedAt || t.createdAt || t.tanggal || ''
        });
      }
    });

    (db.anggota || []).forEach(a => {
      if (['MENUNGGU_VERIFIKASI', 'PENDING', 'PENDING_SEKRETARIS', 'VERIFIED_SEKRETARIS'].includes(a.status) && inScope(a.tenantId || a.wilayah)) {
        items.push({
          id: a.id,
          type: 'kta',
          docType: 'kta',
          workspace: 'keanggotaan',
          label: 'Keanggotaan & KTA',
          nomor: a.nia || a.id,
          title: a.namaLengkap || 'Pendaftar KTA Menunggu Verifikasi',
          tenantId: a.tenantId || a.wilayah || 'DPP_PUSAT',
          status: a.status,
          stuckReason: `Verifikasi KTA status ${a.status}`,
          createdAt: a.updatedAt || a.createdAt || ''
        });
      }
    });

    (db.proker || []).forEach(p => {
      if (['AJUKAN', 'DRAFT', 'PENDING_KETUA', 'PENDING_PENCAIRAN'].includes(p.status) && inScope(p.tenantId || p.wilayah, p.divisiKode || p.divisi)) {
        items.push({
          id: p.id,
          type: 'proker',
          docType: 'proker',
          workspace: 'proker',
          label: 'Program Kerja',
          nomor: p.kodeProker || p.id,
          title: p.namaProgram || p.namaProker || p.judul || 'Program Kerja Menunggu Persetujuan',
          tenantId: p.tenantId || p.wilayah || 'DPP_PUSAT',
          status: p.status,
          stuckReason: `Proker status ${p.status}`,
          createdAt: p.updatedAt || p.createdAt || ''
        });
      }
    });

    return items;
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
    openContextHelp,
    closeAllModals,
    openConfirmDialog,
    printTarget,
    switchWorkspace,
    renderCurrentWorkspace,
    openDrawer,
    closeDrawer,
    toggleDesktopSidebar,
    onSessionChanged,
    onSessionLoggedOut,
    handleLoginSubmit,
    toggleLoginPasswordVisibility,
    prefillLoginUsername,
    quickLoginRole,
    switchTenant,

    util: {
      parseDate,
      formatTanggal,
      formatWaktu,
      formatTanggalDisplay,
      escapeHtml,
      resolveOfficerSafe,
      syncApiSafe,
      getWilayahOptionsSafe,
      isScopedRecordVisible,
      drawQrMatrix,
      renderWatermarkOverlay,
      setupTenantSwitcher,
      copyTextSafe,
      parseHashRoute,
      getPortalBaseUrl,
      buildPortalDeepLink,
      renderWorkflowStepper,
      consumeFocusTarget,
      highlightFocusElement,
      highlightWorkspaceRecord,
      getDeadlockQueue,
      wrapResponsiveTable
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
    loadMandates: (...args) => wsCall('sistem', 'loadMandates', ...args),
    openMandateProposalModal: (...args) => wsCall('sistem', 'openMandateProposalModal', ...args),
    decideMandate: (...args) => wsCall('sistem', 'decideMandate', ...args),
    revokeMandate: (...args) => wsCall('sistem', 'revokeMandate', ...args),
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
    applyTenantTheme,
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
