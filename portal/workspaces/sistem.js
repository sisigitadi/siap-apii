/**
 * SIAP APII Enterprise v3.2.1 - Workspace 10: Sistem, IAM, Sessions, Deadlock Breaker, Master Settings, Federasi, Mini-CMS, Drive & Audit WORM
 * Reads from Repo-populated cache and persists every mutation via await Repo.call(...) with R-27 UI states.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.sistem = (() => {
  let currentSettingsScope = 'DPP_PUSAT';
  let currentAuditFilter = 'ALL';
  let currentActiveSistemTab = 'iam';
  let auditSearchQuery = '';
  let currentIamView = 'users'; // 'users' | 'mandates' | 'matrix' | 'sod'
  let mandateRowsCache = [];
  let mandateLoadError = '';
  let selectedDriveFolder = 'ALL';
  let editingWilayahCode = null;
  let editingCmsId = null;
  let eventsBound = false;
  let busy = false;
  let loadedBrandingScope = '';
  let loadingBrandingScope = '';
  let cmsMediaItems = [];
  let cmsMediaLoadedScope = '';
  let cmsMediaLoadingScope = '';
  let publicHealthAudit = null;
  let publicHealthAuditScope = '';
  let publicHealthAuditBusy = false;
  const busyUserIds = new Set();
  const busySessionIds = new Set();
  const busyWilayahCodes = new Set();
  const busyCmsIds = new Set();

  const ALLOWED_PREVIEW_MIMES = new Set(['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);

  function sanitizeMediaUrl(rawUrl, mimeHint) {
    const clean = String(rawUrl || '').trim();
    if (!clean) return '';
    const normMime = String(mimeHint || '').toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : String(mimeHint || '').toLowerCase().trim();
    const dataMatch = clean.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (dataMatch) {
      const m = dataMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataMatch[1].toLowerCase();
      if (!ALLOWED_PREVIEW_MIMES.has(m)) return '';
      if (mimeHint && mimeHint.startsWith('image/') && !m.startsWith('image/')) return '';
      return `data:${m};base64,${dataMatch[2].replace(/\s+/g, '')}`;
    }
    if (/^https?:\/\//i.test(clean) && (!normMime || ALLOWED_PREVIEW_MIMES.has(normMime))) {
      return clean;
    }
    return '';
  }

  function buildSafeBlobOrDataUrl(dataUrl, mimeHint) {
    const safeUrl = sanitizeMediaUrl(dataUrl, mimeHint);
    if (!safeUrl) return '';
    if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && safeUrl.startsWith('data:')) {
      try {
        const mime = safeUrl.slice(5, safeUrl.indexOf(';'));
        const b64 = safeUrl.split(',')[1] || '';
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return URL.createObjectURL(new Blob([bytes], { type: mime }));
      } catch (_e) {
        return safeUrl;
      }
    }
    return safeUrl;
  }

  const AUDIT_CATEGORIES = [
    { key: 'ALL', label: 'Semua' },
    { key: 'SUPERADMIN_OVERRIDE', label: 'Override' },
    { key: 'APPROVE', label: 'Pengesahan' },
    { key: 'AUTH', label: 'Autentikasi' },
    { key: 'SISTEM', label: 'Sistem & KOP' }
  ];

  function esc(val) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.escapeHtml === 'function') {
      return App.util.escapeHtml(val);
    }
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function wrapTable(tableHtml, hint) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.wrapResponsiveTable === 'function') {
      return App.util.wrapResponsiveTable(tableHtml, hint);
    }
    return `<div class="responsive-table-scroll overflow-x-auto" tabindex="0" role="region" aria-label="Tabel yang dapat digulir ke samping">${tableHtml}</div>`;
  }

  function requireSuperadmin(actionLabel) {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function')
      ? Auth.getCurrentUser()
      : null;
    if (!user || user.role !== 'superadmin') {
      const pane = document.getElementById('workspace-sistem');
      if (pane) pane.classList.add('hidden');
      if (typeof App !== 'undefined') {
        if (typeof App.showToast === 'function') {
          App.showToast(`Akses ditolak: ${actionLabel || 'Ruang Kerja Sistem'} hanya berwenang diakses oleh Superadmin Nasional.`, 'error');
        }
        if (typeof App.switchWorkspace === 'function') {
          App.switchWorkspace(user && user.role === 'pengawas' ? 'audit' : 'dashboard', { skipAudit: true });
        }
      }
      return false;
    }
    return true;
  }

  function renderSistemRepoBanner() {
    const banner = document.getElementById('sistem-repo-status');
    if (!banner) return { state: 'ready' };

    const st = (typeof Repo !== 'undefined' && typeof Repo.status === 'function')
      ? Repo.status('sistem')
      : { state: 'ready', error: null };

    if (st.state === 'loading') {
      banner.className = 'p-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface text-xs font-medium flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px]">sync</span><span>Memuat konfigurasi sistem, IAM, sesi, dan log audit dari server...</span>';
      banner.classList.remove('hidden');
    } else if (st.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-2';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] shrink-0">error</span>
          <span>Gagal memuat data sistem: ${esc(st.error || 'Gangguan koneksi server.')}</span>
        </div>
        <button type="button" onclick="App.switchWorkspace('sistem')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs shrink-0">Coba Lagi</button>
      `;
      banner.classList.remove('hidden');
    } else {
      banner.innerHTML = '';
      banner.classList.add('hidden');
    }
    return st;
  }

  function safeAssetUrl(val) {
    const raw = String(val || '').trim();
    if (!raw) return '';
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(raw)) return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    return '';
  }

  function renderSubtabRepoStateHtml(label, emptyFallbackHtml) {
    const st = (typeof Repo !== 'undefined' && typeof Repo.status === 'function')
      ? Repo.status('sistem')
      : { state: 'ready', error: null };
    if (st.state === 'loading') {
      return `
        <div class="p-6 rounded-xl bg-surface-container-low border border-surface-container text-xs text-on-surface-variant flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] animate-spin text-primary">sync</span>
          <span>Sedang memuat ${esc(label)} dari server...</span>
        </div>
      `;
    }
    if (st.state === 'error') {
      return `
        <div role="alert" class="p-5 rounded-xl bg-error-container border border-tertiary/35 text-xs text-on-error-container flex flex-wrap items-center justify-between gap-3">
          <span>Gagal memuat ${esc(label)}: ${esc(st.error || 'Gangguan koneksi server.')}</span>
          <button type="button" onclick="App.switchWorkspace('sistem')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs shrink-0">Coba Lagi</button>
        </div>
      `;
    }
    return emptyFallbackHtml;
  }

  function showTempPasswordModal(username, fullName, tempPassword, phone) {
    const modal = document.getElementById('modal-temp-password-once');
    if (!modal) {
      App.showToast(`Kata sandi sementara ${username}: ${tempPassword}`, 'success');
      return;
    }
    const nameEl = document.getElementById('temp-pwd-once-user');
    const passEl = document.getElementById('temp-pwd-once-value');
    const waEl = document.getElementById('temp-pwd-once-wa');
    if (nameEl) nameEl.textContent = `${fullName || username} (@${username})`;
    if (passEl) passEl.value = tempPassword || '';
    if (waEl) {
      const cleanPhone = String(phone || '').replace(/\D/g, '');
      if (cleanPhone) {
        const msg = `Assalamu'alaikum Wr. Wb. Yth. *${fullName || username}*,\n\nBerikut kata sandi sementara akun SIAP APII Anda:\n- Username: *${username}*\n- Password Sementara: *${tempPassword}*\n\nHarap segera masuk ke SIAP APII dan perbarui kata sandi Anda.\n\n_Sekretariat DPP APII_`;
        waEl.href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
        waEl.classList.remove('hidden');
      } else {
        waEl.classList.add('hidden');
      }
    }
    modal.classList.remove('hidden');
    const copyBtn = document.getElementById('btn-copy-temp-pwd-once');
    if (copyBtn && typeof copyBtn.focus === 'function') {
      try { copyBtn.focus(); } catch (e) {}
    }
  }

  function setFormAlert(elId, msg) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.remove('hidden');
    } else {
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  function ensureBound() {
    if (eventsBound || typeof document === 'undefined') return;
    const ws = document.getElementById('workspace-sistem');
    if (!ws) return;
    eventsBound = true;

    ws.addEventListener('click', (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;

      const wEdit = target.closest('[data-wilayah-edit]');
      if (wEdit) {
        openEditWilayahModal(wEdit.getAttribute('data-wilayah-edit'));
        return;
      }
      const decision = target.closest('[data-decision]');
      if (decision) {
        processWilayahDecision(decision);
        return;
      }

      const cEdit = target.closest('[data-cms-edit]');
      if (cEdit) {
        openEditCmsModal(cEdit.getAttribute('data-cms-edit'));
        return;
      }
      const cToggle = target.closest('[data-cms-toggle]');
      if (cToggle) {
        toggleCmsPublishStatus(cToggle.getAttribute('data-cms-toggle'));
        return;
      }
      const cDel = target.closest('[data-cms-delete]');
      if (cDel) {
        confirmDeleteCms(cDel.getAttribute('data-cms-delete'));
        return;
      }

      const dFolder = target.closest('[data-drive-folder]');
      if (dFolder) {
        selectDriveFolder(dFolder.getAttribute('data-drive-folder'));
        return;
      }
      const dAll = target.closest('[data-drive-folder-all]');
      if (dAll) {
        selectDriveFolder('ALL');
        return;
      }
      const dPrev = target.closest('[data-drive-preview]');
      if (dPrev) {
        openDriveFilePreview(dPrev.getAttribute('data-drive-preview'), dPrev);
        return;
      }

      const aCat = target.closest('[data-sistem-audit-cat]');
      if (aCat) {
        setAuditFilter(aCat.getAttribute('data-sistem-audit-cat'));
        return;
      }
      const aReset = target.closest('[data-sistem-audit-reset]');
      if (aReset) {
        auditSearchQuery = '';
        currentAuditFilter = 'ALL';
        const inp = document.getElementById('sistem-audit-search-input');
        if (inp) inp.value = '';
        updateAuditFilterUi();
        renderAuditTableBody();
        return;
      }

      const ktaStatusBtn = target.closest('[data-pub-kta-status]');
      if (ktaStatusBtn) {
        selectPublicKtaStatus(ktaStatusBtn.getAttribute('data-pub-kta-status'));
        return;
      }

      const savePubBtn = target.closest('#btn-save-public-controls');
      if (savePubBtn) {
        savePublicPortalControls();
      }
      const restoreBrandBtn = target.closest('[data-restore-public-branding]');
      if (restoreBrandBtn) restorePublicBranding(Number(restoreBrandBtn.getAttribute('data-restore-public-branding')));
      const sectionMoveBtn = target.closest('[data-public-section-move]');
      if (sectionMoveBtn) movePublicSection(Number(sectionMoveBtn.getAttribute('data-public-section-index')), Number(sectionMoveBtn.getAttribute('data-public-section-move')));
      if (target.closest('#btn-submit-branding-draft')) submitPublicBrandingDraft();
      if (target.closest('#btn-save-public-section-order')) savePublicSectionOrder();
      if (target.closest('#btn-preview-public-modules')) previewPublicModules();
      if (target.closest('#btn-load-cms-media')) loadCmsMediaLibrary(currentSettingsScope);
      if (target.closest('#btn-audit-public-references')) runPublicReferenceAudit(currentSettingsScope);
      const createHealthTaskBtn = target.closest('[data-create-public-health-task]');
      if (createHealthTaskBtn) createPublicHealthTask(createHealthTaskBtn.getAttribute('data-create-public-health-task'));
      const progressHealthTaskBtn = target.closest('[data-progress-public-health-task]');
      if (progressHealthTaskBtn) updatePublicHealthTask(progressHealthTaskBtn.getAttribute('data-progress-public-health-task'));
      if (target.closest('#btn-use-cms-media')) useCmsMediaInModule();
      if (target.closest('#btn-replace-cms-media-references')) replaceCmsMediaReferences();
      if (target.closest('#btn-revoke-cms-media-public')) revokeCmsMediaPublicAccess();
      if (target.closest('#btn-approve-public-branding')) approvePublicBrandingDraft();
      if (target.closest('#btn-reject-public-branding')) rejectPublicBrandingDraft();
      if (target.closest('#btn-approve-public-modules')) approvePublicModuleDraft();
      if (target.closest('#btn-reject-public-modules')) rejectPublicModuleDraft();
      const restoreModulesBtn = target.closest('[data-restore-public-modules]');
      if (restoreModulesBtn) restorePublicModuleLayout(Number(restoreModulesBtn.getAttribute('data-restore-public-modules')));
    });

    ws.addEventListener('change', (e) => {
      const target = e.target;
      if (!target) return;
      if (target.matches && target.matches('#public-cms-media-select')) {
        const file = cmsMediaItems.find(item => String(item.file_id) === String(target.value || ''));
        const status = document.querySelector('[data-public-media-status]');
        if (status) {
          if (!file) status.textContent = `${cmsMediaItems.length} gambar aman untuk situs wilayah ini.`;
          else {
            const usages = Array.isArray(file.usages) ? file.usages : [];
            const refs = usages.map(use => `${use.type}: ${use.module_id || use.title || use.content_id || ''}`).filter(Boolean);
            status.textContent = refs.length ? `Dipakai ${Number(file.usage_count) || refs.length} kali di wilayah ini · ${refs.join('; ')}` : 'Belum ditemukan pemakaian terkontrol di modul atau berita/agenda wilayah ini.';
          }
        }
        return;
      }
      if (target.matches && target.matches('#pub-brand-logo-file, #pub-brand-logo-dark-file, #pub-brand-hero-file')) {
        uploadPublicBrandLogo(target);
        return;
      }
      if (target.matches && target.matches('#pub-brand-primary, #pub-brand-secondary, #pub-brand-accent, #pub-brand-surface')) {
        updatePublicBrandContrast();
      }
      if (target.matches && target.matches('#pub-brand-font-family')) updatePublicBrandContrast();
      if (target.matches && target.matches('[data-pub-toggle]')) {
        const key = target.getAttribute('data-pub-toggle');
        const stateEl = document.querySelector(`[data-pub-toggle-state="${key}"]`);
        if (stateEl) {
          stateEl.textContent = target.checked ? 'Tampil' : 'Tersembunyi';
          stateEl.className = target.checked
            ? 'text-[10px] font-mono font-bold px-2 py-0.5 rounded-[3px] bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E] shrink-0'
            : 'text-[10px] font-mono font-bold px-2 py-0.5 rounded-[3px] bg-[#F3F5F3] text-[#4B5563] border border-[#D9E2DC] shrink-0';
        }
      }
    });

    ws.addEventListener('input', (e) => {
      const target = e.target;
      if (target && target.matches && target.matches('#pub-brand-logo-url, #pub-brand-logo-dark-url, #pub-brand-primary, #pub-brand-secondary, #pub-brand-accent, #pub-brand-surface, #pub-brand-font-family')) updatePublicBrandContrast();
    });

    ws.addEventListener('submit', (e) => {
      if (e.target && e.target.id === 'form-drive-vault-upload') {
        e.preventDefault();
        submitDriveUploadForm();
      } else if (e.target && e.target.id === 'form-public-portal-controls') {
        e.preventDefault();
        savePublicPortalControls();
      }
    });
  }

  function renderSistemWorkspace() {
    const currentUser = Auth.getCurrentUser();
    const isHumasEditor = currentUser && currentUser.role === 'ketua_divisi' && String(currentUser.divisi || '').toLowerCase() === 'humas';
    const isDppMandateManager = currentUser && currentUser.tenantId === 'DPP_PUSAT' && ['ketua', 'sekretaris'].includes(currentUser.role);
    if (!currentUser || (currentUser.role !== 'superadmin' && !isHumasEditor && !isDppMandateManager)) {
      App.showToast('Ruang kerja ini tidak tersedia untuk mandat aktif Anda.', 'error');
      return;
    }
    ensureBound();
    if (!isHumasEditor) renderSistemRepoBanner();
    const settingsTab = document.getElementById('tab-btn-settings');
    const iamTab = document.getElementById('tab-btn-iam');
    const wsRoot = document.getElementById('workspace-sistem');
    if (wsRoot) {
      wsRoot.querySelectorAll('[id^="tab-btn-"]').forEach((button) => {
        if ((isHumasEditor && button !== settingsTab) || (isDppMandateManager && button !== iamTab && button.id !== 'tab-btn-wilayah')) button.classList.add('hidden');
        else button.classList.remove('hidden');
      });
      wsRoot.querySelectorAll('[id^="subtab-"][id$="-content"]').forEach((pane) => {
        if ((isHumasEditor && pane.id !== 'subtab-settings-content') || (isDppMandateManager && pane.id !== 'subtab-iam-content')) pane.classList.add('hidden');
      });
    }
    if (isHumasEditor) currentActiveSistemTab = 'settings';
    if (isDppMandateManager) {
      currentActiveSistemTab = 'iam';
      currentIamView = 'mandates';
    }
    if (!isHumasEditor && !isDppMandateManager) {
      renderIamSubTab();
      renderSessionsSubTab();
      renderDeadlockBreakerSubTab();
      renderWilayahSubTab();
      renderCmsSubTab();
      renderDriveSubTab();
      renderAuditSubTab();
    }
    if (!isDppMandateManager) renderSettingsSubTab();
    switchSistemSubTab(isHumasEditor ? 'settings' : currentActiveSistemTab);
  }

  function switchSistemSubTab(tab) {
    const currentUser = Auth.getCurrentUser();
    const isHumasEditor = currentUser && currentUser.role === 'ketua_divisi' && String(currentUser.divisi || '').toLowerCase() === 'humas';
    const isDppMandateManager = currentUser && currentUser.tenantId === 'DPP_PUSAT' && ['ketua', 'sekretaris'].includes(currentUser.role);
    const isSuperadmin = currentUser && currentUser.role === 'superadmin';
    if (!currentUser || (currentUser.role !== 'superadmin' && !(isHumasEditor && tab === 'settings') && !(isDppMandateManager && ['iam', 'wilayah'].includes(tab)))) return;
    if (isDppMandateManager && tab === 'iam') currentIamView = 'mandates';
    currentActiveSistemTab = tab;
    const tabs = ['iam', 'sessions', 'deadlock', 'settings', 'wilayah', 'minicms', 'drive', 'audit'];
    tabs.forEach(t => {
      const btn = document.getElementById(`tab-btn-${t}`);
      const pane = document.getElementById(`subtab-${t}-content`);
      if (t === tab) {
        btn?.classList.remove('bg-slate-200', 'bg-surface-container', 'bg-surface-container-high', 'bg-[#FFFFFF]', 'text-slate-900', 'text-on-surface', 'text-[#1F2937]', 'border-[#D9E2DC]', 'font-semibold');
        btn?.classList.add('bg-[#1F2937]', 'text-[#FFFFFF]', 'border-[#1F2937]', 'font-bold');
        pane?.classList.remove('hidden');
      } else {
        btn?.classList.remove('bg-[#064E3B]', 'bg-primary', 'bg-[#1F2937]', 'text-white', 'text-[#FFFFFF]', 'border-[#1F2937]', 'font-bold');
        btn?.classList.add('bg-[#FFFFFF]', 'text-[#1F2937]', 'border-[#D9E2DC]', 'font-semibold');
        pane?.classList.add('hidden');
      }
    });

    if (tab === 'iam') {
      renderIamSubTab();
      if (isSuperadmin || isDppMandateManager) loadMandates();
    }
    if (tab === 'sessions') renderSessionsSubTab();
    if (tab === 'deadlock') renderDeadlockBreakerSubTab();
    if (tab === 'settings') renderSettingsSubTab();
    if (tab === 'wilayah') return loadWilayahRegistry();
    if (tab === 'minicms') renderCmsSubTab();
    if (tab === 'drive') renderDriveSubTab();
    if (tab === 'audit') renderAuditSubTab();
  }

  function switchIamView(view) {
    const user = Auth.getCurrentUser();
    const isSuperadmin = user && user.role === 'superadmin';
    const isDppMandateManager = user && user.tenantId === 'DPP_PUSAT' && ['ketua', 'sekretaris'].includes(user.role);
    if (!isSuperadmin && !(isDppMandateManager && view === 'mandates')) return;
    currentIamView = view;
    renderIamSubTab();
    if (view === 'mandates') loadMandates();
  }

  function renderRoleBadge(role, divisi, tenantId) {
    const isDpw = tenantId && tenantId.startsWith('DPW_');
    const suffix = isDpw ? ' (DPW)' : '';

    switch (role) {
      case 'superadmin':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-950 border border-amber-300">SUPERADMIN</span>';
      case 'ketua':
        return `<span class="px-2.5 py-1 rounded-[3px] text-[10px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">KETUA${suffix} (BPH)</span>`;
      case 'sekretaris':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-primary-fixed text-primary border border-primary/30">SEKRETARIS${suffix} (BPH)</span>`;
      case 'bendahara':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-cyan-100 text-cyan-950 border border-cyan-300">BENDAHARA${suffix} (BPH)</span>`;
      case 'pembina':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-purple-100 text-purple-950 border border-purple-300">PEMBINA (READ-ONLY)</span>';
      case 'pengawas':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-orange-100 text-orange-950 border border-orange-300">PENGAWAS (FORENSIK)</span>';
      case 'ketua_divisi':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-teal-100 text-on-surface border border-primary/30">KADIV: ${esc((divisi || 'DIVISI').toUpperCase())}${suffix}</span>`;
      case 'anggota_divisi':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-100 text-indigo-950 border border-indigo-300">ANGGOTA (${esc((divisi || 'DAKWAH').toUpperCase())})${suffix}</span>`;
      case 'kader_biasa':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-100 text-rose-950 border border-rose-300">KADER (NON-PENGURUS)</span>';
      default:
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-surface-container text-on-surface">${esc((role || 'PENGURUS').toUpperCase())}</span>`;
    }
  }

  function renderIamSubTab() {
    const cIam = document.getElementById('subtab-iam-content');
    if (!cIam) return;

    const currentUser = Auth.getCurrentUser();
    const isSuperadmin = currentUser && currentUser.role === 'superadmin';
    const isDppMandateManager = currentUser && currentUser.tenantId === 'DPP_PUSAT' && ['ketua', 'sekretaris'].includes(currentUser.role);
    if (!isSuperadmin && isDppMandateManager) {
      cIam.innerHTML = renderMandatesPanelHtml();
      return;
    }
    const accounts = Auth.getAllAccounts();
    const totalCount = accounts.length;
    const pengurusList = accounts.filter(u => u.isPengurus !== false && u.role !== 'kader_biasa');
    const activeCount = pengurusList.filter(u => u.isActive !== false).length;
    const demisionerCount = pengurusList.length - activeCount;

    let html = `
      <div class="flex flex-wrap items-center gap-2 border-b border-surface-container pb-2 mb-2">
        <button type="button" onclick="App.switchIamView('users')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'users' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Daftar ${totalCount} Akun (Pengurus)
        </button>
        <button type="button" onclick="App.switchIamView('mandates')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'mandates' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">Mandat &amp; Keputusan</button>
        <button type="button" onclick="App.switchIamView('matrix')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'matrix' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Matriks Hak Akses 8 Peran RBAC
        </button>
        <button type="button" onclick="App.switchIamView('sod')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'sod' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Pemisahan Tugas &amp; Wewenang (SoD)
        </button>
      </div>
    `;

    if (currentIamView === 'mandates') {
      html += renderMandatesPanelHtml();
    } else if (currentIamView === 'users') {
      html += `
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-2">
          <div class="p-3.5 rounded-xl bg-surface-container border border-surface-container-high flex items-center justify-between">
            <div>
              <span class="text-xs text-on-surface-variant font-medium">Total Akun Terdaftar</span>
              <h4 class="font-display font-bold text-lg text-primary">${totalCount} Akun</h4>
            </div>
            <span class="material-symbols-outlined text-primary text-[28px]">manage_accounts</span>
          </div>
          <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div>
              <span class="text-xs text-emerald-800 font-medium">Pengurus Aktif</span>
              <h4 class="font-display font-bold text-lg text-emerald-900">${activeCount} Pejabat</h4>
            </div>
            <span class="material-symbols-outlined text-emerald-700 text-[28px]">verified_user</span>
          </div>
          <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
            <div>
              <span class="text-xs text-rose-800 font-medium">Demisioner / Nonaktif</span>
              <h4 class="font-display font-bold text-lg text-rose-900">${demisionerCount} Akun</h4>
            </div>
            <span class="material-symbols-outlined text-rose-700 text-[28px]">person_off</span>
          </div>
          <div class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
            <div>
              <span class="text-xs text-indigo-800 font-medium">Peran Baku RBAC</span>
              <h4 class="font-display font-bold text-lg text-indigo-900">8 Peran Baku</h4>
            </div>
            <span class="material-symbols-outlined text-indigo-700 text-[28px]">shield_person</span>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
          <div>
            <h3 class="font-display font-bold text-sm text-primary">Manajemen Akun Pengurus (IAM)</h3>
            <p class="text-xs text-on-surface-variant">Pembuatan akun dan reset kata sandi menerbitkan sandi sementara satu kali yang wajib diganti saat login pertama.</p>
          </div>
          ${isSuperadmin ? `
            <button type="button" data-ws-action="open-mandates-view" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 shrink-0 transition-all">
              <span class="material-symbols-outlined text-[16px]">verified_user</span>
              <span>Ajukan Mandat Pengurus</span>
            </button>
          ` : ''}
        </div>
      `;

      if (!isSuperadmin) {
        html += `
          <div class="p-6 rounded-xl bg-surface-container-low border border-surface-container text-xs text-on-surface-variant">
            Daftar akun IAM hanya dapat diakses oleh peran <strong>Superadmin Nasional</strong>. Silakan gunakan tab <strong>Master Pengaturan &amp; KOP</strong> atau <strong>Audit Log</strong> sesuai wewenang Anda.
          </div>
        `;
      } else if (accounts.length === 0) {
        html += renderSubtabRepoStateHtml('data akun pengurus', `
          <div class="p-8 rounded-xl bg-surface-container-lowest border border-surface-container text-center text-xs text-on-surface-variant">
            Belum ada data akun pengurus yang dimuat. Klik <strong>Muat Ulang</strong> atau tambahkan pengurus baru.
          </div>
        `);
      } else {
        html += wrapTable(`
          <div class="rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
            <table class="w-full text-left text-xs">
              <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
                <tr>
                  <th class="px-4 py-3">Nama Pengurus</th>
                  <th class="px-4 py-3">Username &amp; Kontak</th>
                  <th class="px-4 py-3">Peran Jabatan (RBAC)</th>
                  <th class="px-4 py-3">Yurisdiksi Wilayah</th>
                  <th class="px-4 py-3 text-center">Status</th>
                  <th class="px-4 py-3 text-right">Aksi Superadmin</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container">
                ${accounts.map(u => {
                  const isActive = u.isActive !== false;
                  const isNonPengurus = u.isPengurus === false || u.role === 'kader_biasa';
                  const roleBadge = renderRoleBadge(u.role, u.divisi, u.tenantId);
                  const initial = (u.fullName || u.username || 'AP').substring(0, 2).toUpperCase();
                  const designation = Auth.getRoleTitleByYurisdiksi ? Auth.getRoleTitleByYurisdiksi(u.role, u.tenantId, u.divisi) : (u.category || u.role.toUpperCase());

                  return `
                    <tr class="hover:bg-surface-container-low transition-colors ${!isActive ? 'opacity-60 bg-surface-container-low' : isNonPengurus ? 'bg-rose-50/20' : ''}">
                      <td class="px-4 py-3">
                        <div class="flex items-center gap-2.5">
                          <div class="w-8 h-8 rounded-full ${isNonPengurus ? 'bg-rose-700' : 'bg-primary'} text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                            ${esc(initial)}
                          </div>
                          <div>
                            <span class="font-bold text-primary block leading-tight">${esc(u.fullName)}</span>
                            <span class="text-[10px] ${isNonPengurus ? 'text-rose-800' : 'text-emerald-800'} font-semibold block">${esc(designation)}</span>
                          </div>
                        </div>
                      </td>
                      <td class="px-4 py-3">
                        <span class="font-mono text-on-surface-variant block">${esc(u.username)}</span>
                        <span class="text-[11px] text-on-surface-variant">${u.phone ? '+' + esc(u.phone) : '-'}</span>
                      </td>
                      <td class="px-4 py-3">${roleBadge}</td>
                      <td class="px-4 py-3"><span class="font-medium text-on-surface-variant">${esc(u.tenantId || 'DPP_PUSAT')}</span></td>
                      <td class="px-4 py-3 text-center">
                        ${isNonPengurus
                          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">Kader Biasa (Akses Ditolak)</span>'
                          : (isActive
                            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">Aktif Menjabat</span>'
                            : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">Demisioner / Nonaktif</span>')
                        }
                      </td>
                      <td class="px-4 py-3 text-right">
                        <div class="flex items-center justify-end gap-1.5">
                          <button type="button" data-ws-action="open-user-modal" data-id="${esc(u.id)}" title="Edit Akun" aria-label="Edit Akun ${esc(u.username)}" class="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-surface-container hover:bg-surface-container-high text-primary transition-all">
                            <span class="material-symbols-outlined text-[16px]">edit</span>
                          </button>
                          <button type="button" data-ws-action="open-reset-password-modal" data-id="${esc(u.id)}" title="Reset Kata Sandi" aria-label="Reset Kata Sandi ${esc(u.username)}" class="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-all">
                            <span class="material-symbols-outlined text-[16px]">lock_reset</span>
                          </button>
                          ${!isNonPengurus ? (isActive
                            ? `<button type="button" ${busyUserIds.has(u.id) ? 'disabled' : ''} data-ws-action="toggle-user-status" data-id="${esc(u.id)}" data-arg="false" title="Tandai Demisioner & Cabut Sesi" class="min-h-[44px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed">${busyUserIds.has(u.id) ? 'Memproses...' : 'Nonaktifkan'}</button>`
                            : `<button type="button" ${busyUserIds.has(u.id) ? 'disabled' : ''} data-ws-action="toggle-user-status" data-id="${esc(u.id)}" data-arg="true" title="Aktifkan Kembali Pengurus" class="min-h-[44px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed">${busyUserIds.has(u.id) ? 'Memproses...' : 'Aktifkan'}</button>`
                          ) : '<span class="text-[10px] text-on-surface-variant italic">Non-Pengurus</span>'}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `, 'Geser tabel akun IAM ke kanan untuk melihat kolom aksi.');
      }
    } else if (currentIamView === 'matrix') {
      const rolesData = [
        { id: 'superadmin', label: 'Superadmin Nasional', category: 'Administrator Utama', workspaces: '10 Ruang Kerja (#dashboard, #surat, #disposisi, #kas, #proker, #keanggotaan, #advokasi, #muallaf, #maktabah, #sistem)', desc: 'Administrator sistem pusat untuk seluruh tenant DPP dan DPW.', approval: 'Bypass darurat teknis dan Deadlock Breaker dengan audit WORM permanen.', sod: 'Seluruh tindakan override tercatat permanen.', badgeColor: 'bg-amber-100 text-amber-950 border border-amber-300' },
        { id: 'ketua', label: 'Ketua Umum (DPP) / Ketua DPW', category: 'Pimpinan Eksekutif (BPH)', workspaces: '8 Ruang Kerja Mandat (Dashboard, Persuratan, Disposisi, Kas Syar\'i, Program Kerja, Keanggotaan & KTA, Advokasi & Tabayyun, Maktabah)', desc: 'Pemutus kebijakan eksekutif, pengesah surat dinas, kas tahap 2, disposisi, advokasi, dan KTA.', approval: 'Pengesahan surat, kas tahap 2, disposisi, RAB proker, dan KTA.', sod: 'Dilarang mencairkan kas sebelum verifikasi Bendahara atau mengubah Pengaturan Sistem.', badgeColor: 'bg-emerald-100 text-emerald-950 border border-emerald-300' },
        { id: 'sekretaris', label: 'Sekretaris Umum / Sekretaris DPW', category: 'Pimpinan Kesekretariatan (BPH)', workspaces: '5 Ruang Kerja Mandat (Dashboard, Persuratan, Disposisi, Keanggotaan & KTA, Maktabah)', desc: 'Konseptor surat keluar A4, agenda surat masuk, dan verifikasi KTA tahap 1.', approval: 'Draft surat, SK 1-klik, draf disposisi, dan verifikasi KTP.', sod: 'Dilarang mencatat BKM, mencairkan kas, atau membuka #sistem.', badgeColor: 'bg-primary-fixed text-primary border border-primary/30' },
        { id: 'bendahara', label: 'Bendahara Umum / Bendahara DPW', category: 'Pimpinan Keuangan (BPH)', workspaces: '3 Ruang Kerja Mandat (Dashboard, Kas Syar\'i, Maktabah)', desc: 'Penjaga 4 kantong kas syar\'i, cash buffer Rp 2 Juta, dan rekonsiliasi PSAK 409.', approval: 'Verifikasi kas tahap 1, kas masuk BKM, dan kwitansi dual-slip.', sod: 'Dilarang membuat surat dinas, mengesahkan KTA, atau membuka #sistem.', badgeColor: 'bg-cyan-100 text-cyan-950 border border-cyan-300' },
        { id: 'pembina', label: 'Dewan Pembina Yayasan', category: 'Dewan Pimpinan Tinggi', workspaces: '7 Ruang Kerja Mandat (Dashboard, Kas, Proker, Keanggotaan, Advokasi, Maktabah, dan #audit Read-Only)', desc: 'Pengarah visi dakwah dan pemantau makro nasional.', approval: 'Pemantauan strategis & audit (tanpa mutasi).', sod: 'Mode Read-Only permanen; dilarang membuka #sistem.', badgeColor: 'bg-purple-100 text-purple-950 border border-purple-300' },
        { id: 'pengawas', label: 'Dewan Pengawas Yayasan', category: 'Dewan Pengawas Independen', workspaces: '6 Ruang Kerja Mandat (Dashboard, Persuratan, Kas Syar\'i, Proker, Maktabah, dan #audit Read-Only; tanpa #sistem)', desc: 'Pengawas kepatuhan hukum, syariah kas, dan audit trail WORM melalui ruang kerja #audit.', approval: 'Audit forensik dan rekonsiliasi PSAK 409 di #audit.', sod: 'Mode Forensic Read-Only tanpa mutasi dan tanpa akses #sistem.', badgeColor: 'bg-orange-100 text-orange-950 border border-orange-300' },
        { id: 'ketua_divisi', label: 'Ketua Divisi (7 Divisi Resmi ART Ps 16)', category: 'Pelaksana Program Divisi', workspaces: '4-5 Ruang Kerja Mandat (Dashboard, Proker, Disposisi, Maktabah + Advokasi/Muallaf)', desc: 'Pemimpin operasional program kerja sektoral.', approval: 'Usulan proker, pencairan dana bertahap, LPJ, dan tindak lanjut disposisi.', sod: 'Terkunci pada modul divisinya dan tanpa akses #sistem.', badgeColor: 'bg-teal-100 text-on-surface border border-primary/30' },
        { id: 'anggota_divisi', label: 'Anggota Divisi / Da\'i Lapangan', category: 'Kader & Pelaksana Lapangan', workspaces: '3-4 Ruang Kerja Mandat (Dashboard, Keanggotaan KTA Pribadi, Maktabah + Muallaf)', desc: 'Pelaksana lapangan dan da\'i bersertifikasi.', approval: 'Presensi kajian QR, lihat KTA pribadi, dan akses Maktabah.', sod: 'Dilarang menerbitkan dokumen eksekutif, kas, atau membuka #sistem.', badgeColor: 'bg-indigo-100 text-indigo-950 border border-indigo-300' }
      ];
      html += `
        <div class="flex flex-col gap-3">
          ${rolesData.map((r, idx) => `
            <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2 border-b border-surface-container pb-2">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center font-bold text-[11px] shrink-0">${idx + 1}</span>
                  <div>
                    <h4 class="font-display font-bold text-sm text-primary">${esc(r.label)}</h4>
                    <span class="text-[10px] font-mono text-on-surface-variant">${esc(r.id)} | ${esc(r.category)}</span>
                  </div>
                </div>
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold font-mono ${r.badgeColor}">${esc(r.id.toUpperCase())}</span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div class="p-2.5 rounded-lg bg-surface-container-low border border-surface-container text-on-surface-variant">${esc(r.workspaces)}</div>
                <div class="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950">${esc(r.approval)}</div>
                <div class="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-950">${esc(r.sod)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (currentIamView === 'sod') {
      const sodRules = [
        { proses: 'Pencatatan Kas Masuk (BKM)', berwenang: 'Bendahara Umum / DPW', terkunci: 'Sekretaris, Ketua Divisi, Pembina, Pengawas', status: 'TERKUNCI KETAT' },
        { proses: 'Pengajuan & Verifikasi Kas Keluar (BKK)', berwenang: 'Pemohon -> Bendahara (Tahap 1) -> Ketua (Tahap 2)', terkunci: 'Sekretaris; pencairan sepihak dilarang', status: 'DUAL-APPROVAL AKTIF' },
        { proses: 'Konseptor & Penerbitan Surat Dinas Keluar', berwenang: 'Sekretaris -> Ketua', terkunci: 'Bendahara, Ketua Divisi, Pembina, Pengawas', status: 'TERKUNCI KETAT' },
        { proses: 'Verifikasi & Pengesahan KTA Anggota', berwenang: 'Sekretaris (KTP) -> Ketua (NIA)', terkunci: 'Bendahara, Divisi Lapangan', status: 'TERKUNCI KETAT' }
      ];
      html += wrapTable(`
        <div class="rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
          <table class="w-full text-left text-xs">
            <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
              <tr>
                <th class="px-4 py-3">Proses Bisnis Kritis</th>
                <th class="px-4 py-3">Pejabat Berwenang</th>
                <th class="px-4 py-3">Pejabat Terkunci</th>
                <th class="px-4 py-3 text-center">Status SoD</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">
              ${sodRules.map(s => `
                <tr>
                  <td class="px-4 py-3 font-bold text-primary">${esc(s.proses)}</td>
                  <td class="px-4 py-3 text-emerald-900 font-semibold">${esc(s.berwenang)}</td>
                  <td class="px-4 py-3 text-rose-800 font-semibold">${esc(s.terkunci)}</td>
                  <td class="px-4 py-3 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">${esc(s.status)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `, 'Geser tabel matriks SoD ke kanan untuk melihat status lengkap.');
    }

    cIam.innerHTML = html;
  }

  function renderMandatesPanelHtml() {
    const user = Auth.getCurrentUser();
    const isSuperadmin = user && user.role === 'superadmin';
    const isApprover = user && user.tenantId === 'DPP_PUSAT' && ['ketua', 'sekretaris'].includes(user.role);
    const isDemo = typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
    const notice = isDemo
      ? 'Mode demo memakai akun contoh dan tidak menyimpan atau mengesahkan mandat organisasi. Gunakan server lokal dengan bukti keputusan DPP privat untuk mengajukan mandat.'
      : 'Superadmin mengajukan. Ketua atau Sekretaris DPP yang berbeda dari pengaju dan penerima mengesahkan bukti keputusan privat.';
    const rows = mandateRowsCache.map((mandate) => {
      const status = String(mandate.status || '').toUpperCase();
      const currentId = String(user && (user.id || user.userId) || '');
      const canDecide = isApprover && status === 'PENDING_APPROVAL' && mandate.proposed_by !== currentId && mandate.user_id !== currentId;
      const canRevoke = (isSuperadmin || isApprover) && status === 'ACTIVE' && mandate.user_id !== currentId;
      const actionButtons = [
        canDecide ? `<button type="button" data-ws-action="decide-mandate" data-id="${esc(mandate.mandate_id)}" data-arg="${esc(mandate.decision_id)}" data-arg2="APPROVE" class="min-h-[40px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-bold">Sahkan</button><button type="button" data-ws-action="decide-mandate" data-id="${esc(mandate.mandate_id)}" data-arg="${esc(mandate.decision_id)}" data-arg2="REJECT" class="min-h-[40px] px-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold">Tolak</button>` : '',
        canRevoke ? `<button type="button" data-ws-action="revoke-mandate" data-id="${esc(mandate.mandate_id)}" class="min-h-[40px] px-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold">Cabut mandat</button>` : ''
      ].filter(Boolean).join(' ');
      const badge = status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-900 border-emerald-300' : status === 'PENDING_APPROVAL' ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-surface-container text-on-surface-variant border-surface-container-high';
      return `<tr class="border-t border-surface-container"><td class="px-3 py-3"><strong class="block">${esc(mandate.fullname || mandate.user_id)}</strong><span class="text-[11px] text-on-surface-variant">${esc(mandate.username || '')}</span></td><td class="px-3 py-3">${esc(String(mandate.role || '').replace(/_/g, ' '))}${mandate.divisi ? `<span class="block text-[11px] text-on-surface-variant">${esc(mandate.divisi)}</span>` : ''}</td><td class="px-3 py-3">${esc(mandate.wilayah_id || '')}</td><td class="px-3 py-3"><span class="px-2 py-1 border rounded-full text-[10px] font-bold ${badge}">${esc(status)}</span><span class="block text-[10px] text-on-surface-variant mt-1">${esc(mandate.valid_from || '')}${mandate.valid_until ? ' - ' + esc(mandate.valid_until) : ' - tanpa tanggal akhir'}</span></td><td class="px-3 py-3 text-right">${actionButtons || '<span class="text-[11px] text-on-surface-variant">-</span>'}</td></tr>`;
    }).join('');
    const emptyState = mandateLoadError
      ? `<p class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-900">${esc(mandateLoadError)}</p>`
      : '<p class="p-5 rounded-xl border border-surface-container bg-surface-container-low text-sm text-on-surface-variant">Belum ada mandat tersimpan.</p>';
    return `<section class="space-y-3"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h3 class="font-display font-bold text-base text-primary">Mandat Jabatan</h3><p class="mt-1 text-xs text-on-surface-variant">Satu orang dapat memiliki beberapa mandat. Setiap sesi memakai satu mandat; hak tidak digabungkan.</p></div>${isSuperadmin ? `<button type="button" onclick="App.openMandateProposalModal()" ${isDemo ? 'disabled' : ''} class="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-50">Usulkan mandat</button>` : ''}<button type="button" onclick="App.loadMandates()" class="min-h-[44px] px-4 py-2 rounded-xl border border-surface-container text-xs font-bold">Muat ulang</button></div><div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs leading-relaxed text-amber-950">${esc(notice)}<br><span class="font-semibold">Pengesahan segera mencabut sesi lama penerima.</span></div>${mandateRowsCache.length ? `<div class="overflow-x-auto rounded-xl border border-surface-container bg-surface-container-lowest"><table class="min-w-[720px] w-full text-left text-xs"><thead class="bg-surface-container text-on-surface-variant"><tr><th class="px-3 py-3">Penerima</th><th class="px-3 py-3">Jabatan</th><th class="px-3 py-3">Wilayah</th><th class="px-3 py-3">Status dan masa berlaku</th><th class="px-3 py-3 text-right">Tindakan</th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState}</section>`;
  }

  async function loadMandates() {
    const current = Auth.getCurrentUser();
    if (!current) return;
    mandateLoadError = '';
    const res = await Repo.call('getMandates', {});
    if (!res || !res.ok) {
      mandateRowsCache = [];
      mandateLoadError = res && res.error ? res.error : 'Daftar mandat belum dapat dimuat.';
    } else {
      mandateRowsCache = Array.isArray(res.data && res.data.list) ? res.data.list : [];
    }
    renderIamSubTab();
  }

  function closeMandateProposalModal() {
    document.getElementById('modal-mandate-proposal')?.remove();
  }

  function openMandateProposalModal() {
    if (!requireSuperadmin('Usulkan Mandat')) return;
    if (typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo') {
      App.showToast('Usulan mandat dinonaktifkan di mode demo.', 'error');
      return;
    }
    closeMandateProposalModal();
    const users = Auth.getAllAccounts().filter(account => account.isActive !== false);
    const wilayah = App.util.getWilayahOptionsSafe();
    const userOptions = users.map(account => `<option value="${esc(account.id)}">${esc(account.fullName || account.username)} · ${esc(account.username)}</option>`).join('');
    const wilayahOptions = wilayah.map(item => `<option value="${esc(item.code)}">${esc(item.name)} (${esc(item.code)})</option>`).join('');
    const modal = document.createElement('div');
    modal.id = 'modal-mandate-proposal';
    modal.className = 'fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-3';
    modal.innerHTML = `<form id="form-mandate-proposal" class="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-surface p-5 shadow-2xl space-y-3"><div class="flex items-start justify-between gap-3"><div><h2 class="font-display text-lg font-bold text-primary">Usulkan Mandat Jabatan</h2><p class="mt-1 text-xs text-on-surface-variant">Mandat belum aktif sampai disahkan pimpinan DPP.</p><p class="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">Penerima harus sudah memiliki akun aktif. Pembuatan identitas baru masih ditahan sampai tersedia alur verifikasi identitas dan penyerahan kredensial yang aman.</p></div><button type="button" id="btn-close-mandate-proposal" class="min-h-[44px] min-w-[44px] rounded-lg border border-surface-container" aria-label="Tutup"><span class="material-symbols-outlined" aria-hidden="true">close</span></button></div><label class="block text-xs font-bold">Penerima<select id="mandate-user" required class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3">${userOptions}</select></label><div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="block text-xs font-bold">Jabatan<select id="mandate-role" required class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3"><option value="ketua">Ketua</option><option value="sekretaris">Sekretaris</option><option value="bendahara">Bendahara</option><option value="pembina">Pembina</option><option value="pengawas">Pengawas</option><option value="ketua_divisi">Ketua Divisi</option><option value="anggota_divisi">Anggota Divisi</option><option value="superadmin">Superadmin</option></select></label><label class="block text-xs font-bold">Wilayah<select id="mandate-tenant" required class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3">${wilayahOptions}</select></label><label class="block text-xs font-bold">Divisi<select id="mandate-division" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3"><option value="">Tidak ada</option>${['humas','litbang','sosmed','dakwah','bisnis','hukum','umum'].map(code => `<option value="${code}">${code}</option>`).join('')}</select></label><label class="block text-xs font-bold">Mulai berlaku<input id="mandate-valid-from" type="date" required class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3"></label><label class="block text-xs font-bold">Berakhir (opsional)<input id="mandate-valid-until" type="date" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3"></label><label class="block text-xs font-bold">Nomor keputusan<input id="mandate-reference" required maxlength="120" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3"></label><label class="block text-xs font-bold">Tanggal rapat<input id="mandate-meeting-date" type="date" required class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3"></label></div><label class="block text-xs font-bold">Ringkasan keputusan<textarea id="mandate-summary" required maxlength="1000" rows="3" class="mt-1 w-full rounded-lg border border-surface-container px-3 py-2"></textarea></label><label class="block text-xs font-bold">ID berkas bukti di Vault DPP<input id="mandate-evidence-id" required class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container px-3" placeholder="Unggah lebih dahulu ke 10_RISALAH_RAPAT"></label><p class="text-[11px] leading-relaxed text-on-surface-variant">Bukti harus berkas privat DPP yang dapat dibaca. Pengesah tidak boleh menjadi pengaju atau penerima.</p><div class="flex justify-end gap-2 border-t border-surface-container pt-3"><button type="button" id="btn-cancel-mandate-proposal" class="min-h-[44px] px-4 rounded-lg border border-surface-container text-xs font-bold">Batal</button><button type="submit" class="min-h-[44px] px-4 rounded-lg bg-primary text-white text-xs font-bold">Kirim untuk Pengesahan</button></div></form>`;
    document.body.appendChild(modal);
    modal.querySelector('#btn-close-mandate-proposal')?.addEventListener('click', closeMandateProposalModal);
    modal.querySelector('#btn-cancel-mandate-proposal')?.addEventListener('click', closeMandateProposalModal);
    modal.querySelector('#form-mandate-proposal')?.addEventListener('submit', submitMandateProposal);
  }

  async function submitMandateProposal(event) {
    event.preventDefault();
    const payload = {
      user_id: document.getElementById('mandate-user')?.value || '',
      role: document.getElementById('mandate-role')?.value || '',
      wilayah_id: document.getElementById('mandate-tenant')?.value || '',
      divisi: document.getElementById('mandate-division')?.value || '',
      valid_from: document.getElementById('mandate-valid-from')?.value || '',
      valid_until: document.getElementById('mandate-valid-until')?.value || '',
      reference_no: document.getElementById('mandate-reference')?.value.trim() || '',
      meeting_date: document.getElementById('mandate-meeting-date')?.value || '',
      summary: document.getElementById('mandate-summary')?.value.trim() || '',
      evidence_file_id: document.getElementById('mandate-evidence-id')?.value.trim() || ''
    };
    const res = await Repo.call('proposeMandate', payload);
    if (!res || !res.ok) {
      App.showToast(res && res.error ? res.error : 'Usulan mandat gagal disimpan.', 'error');
      return;
    }
    closeMandateProposalModal();
    App.showToast('Usulan mandat tersimpan dan menunggu pengesahan.');
    await loadMandates();
  }

  function requestMandateActionInput(title, description, requireReason) {
    return new Promise((resolve) => {
      const previous = document.getElementById('modal-mandate-action');
      if (previous) previous.remove();
      const modal = document.createElement('div');
      modal.id = 'modal-mandate-action';
      modal.className = 'fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4';
      const reasonField = requireReason
        ? `<label for="mandate-action-reason" class="block text-xs font-bold">Alasan keputusan</label><textarea id="mandate-action-reason" minlength="8" maxlength="500" rows="4" required class="mt-1 min-h-[112px] w-full rounded-xl border border-surface-container-high bg-white px-3 py-2 text-sm" placeholder="Tuliskan alasan, minimal 8 karakter"></textarea><p id="mandate-action-error" class="mt-1 min-h-4 text-xs text-rose-700" aria-live="polite"></p>`
        : '';
      modal.innerHTML = `<form id="form-mandate-action" role="dialog" aria-modal="true" aria-labelledby="mandate-action-title" class="w-full max-w-md space-y-4 rounded-2xl border border-surface-container-high bg-surface-container-lowest p-5 shadow-2xl"><div><h3 id="mandate-action-title" class="font-display text-lg font-bold text-primary">${esc(title)}</h3><p class="mt-2 text-sm leading-relaxed text-on-surface-variant">${esc(description)}</p></div>${reasonField}<div class="flex justify-end gap-2 border-t border-surface-container pt-3"><button type="button" id="btn-cancel-mandate-action" class="min-h-[44px] px-4 rounded-lg border border-surface-container text-xs font-bold">Batal</button><button type="submit" class="min-h-[44px] px-4 rounded-lg bg-primary text-white text-xs font-bold">Lanjutkan</button></div></form>`;
      document.body.appendChild(modal);
      const form = modal.querySelector('#form-mandate-action');
      const finish = (value) => {
        document.removeEventListener('keydown', onKeydown);
        modal.remove();
        resolve(value);
      };
      const onKeydown = (event) => {
        if (event.key === 'Escape') finish(null);
      };
      document.addEventListener('keydown', onKeydown);
      modal.querySelector('#btn-cancel-mandate-action')?.addEventListener('click', () => finish(null));
      form?.addEventListener('submit', (event) => {
        event.preventDefault();
        const reason = modal.querySelector('#mandate-action-reason')?.value.trim() || '';
        if (requireReason && (reason.length < 8 || reason.length > 500)) {
          const error = modal.querySelector('#mandate-action-error');
          if (error) error.textContent = 'Alasan harus berisi 8 sampai 500 karakter.';
          modal.querySelector('#mandate-action-reason')?.focus();
          return;
        }
        finish(reason);
      });
      (modal.querySelector('#mandate-action-reason') || modal.querySelector('button[type="submit"]'))?.focus();
    });
  }

  async function decideMandate(mandateId, decisionId, action) {
    const current = Auth.getCurrentUser();
    if (!current || current.tenantId !== 'DPP_PUSAT' || !['ketua', 'sekretaris'].includes(current.role)) return;
    const normalizedAction = String(action || '').toUpperCase();
    if (!['APPROVE', 'REJECT'].includes(normalizedAction)) return;
    const reason = await requestMandateActionInput(
      normalizedAction === 'APPROVE' ? 'Sahkan mandat' : 'Tolak usulan mandat',
      normalizedAction === 'APPROVE'
        ? 'Pastikan keputusan organisasi dan bukti privat sudah ditinjau. Persetujuan akan mengaktifkan mandat serta meminta penerima masuk ulang.'
        : 'Tuliskan alasan penolakan. Usulan yang ditolak tidak memberikan hak akses.',
      normalizedAction === 'REJECT'
    );
    if (reason === null) return;
    const res = await Repo.call('decideMandate', { mandate_id: mandateId, decision_id: decisionId, action: normalizedAction, reason: reason.trim() });
    App.showToast(res && res.ok ? (res.data.message || 'Keputusan mandat tersimpan.') : (res && res.error ? res.error : 'Keputusan mandat gagal.'), res && res.ok ? 'success' : 'error');
    await loadMandates();
  }

  async function revokeMandate(mandateId) {
    const reason = await requestMandateActionInput(
      'Cabut mandat',
      'Pencabutan segera menonaktifkan mandat dan meminta semua sesi penerima masuk ulang. Tuliskan alasan untuk jejak keputusan.',
      true
    );
    if (reason === null) return;
    const res = await Repo.call('revokeMandate', { mandate_id: mandateId, reason: reason.trim() });
    App.showToast(res && res.ok ? (res.data.message || 'Mandat dicabut.') : (res && res.error ? res.error : 'Pencabutan mandat gagal.'), res && res.ok ? 'success' : 'error');
    await loadMandates();
  }

  function normalizeSessionsList(rawList, activeToken) {
    const list = Array.isArray(rawList) ? rawList.map(s => Object.assign({}, s)) : [];
    const nowMs = Date.now();
    let foundCurrent = false;

    return list.map((s) => {
      const expStr = s.expiresAt || s.expiryTime || '';
      const parseFn = (typeof App !== 'undefined' && App.util && typeof App.util.parseDate === 'function')
        ? App.util.parseDate
        : (typeof State !== 'undefined' && typeof State.parseDate === 'function' ? State.parseDate : null);
      const expDate = expStr ? (parseFn ? parseFn(expStr) : new Date(expStr)) : null;
      const expMs = expDate && typeof expDate.getTime === 'function' ? expDate.getTime() : NaN;
      const isExpired = String(s.status || '').toUpperCase() === 'EXPIRED' || (Number.isFinite(expMs) && expMs < nowMs);
      s.status = isExpired ? 'EXPIRED' : 'AKTIF';

      const matchesActiveToken = Boolean(activeToken && ((s.token && s.token === activeToken) || (!s.token && s.isCurrent)));
      if (!isExpired && matchesActiveToken && !foundCurrent) {
        s.isCurrent = true;
        foundCurrent = true;
      } else if (!activeToken && !isExpired && s.isCurrent && !foundCurrent) {
        s.isCurrent = true;
        foundCurrent = true;
      } else {
        s.isCurrent = Boolean(!isExpired && s.isCurrent && !foundCurrent);
        if (s.isCurrent) foundCurrent = true;
      }
      return s;
    });
  }

  function renderSessionsSubTab() {
    const cSessions = document.getElementById('subtab-sessions-content');
    if (!cSessions) return;

    const db = State.getDb();
    const rawSessions = Array.isArray(db.sessions) && db.sessions.length > 0
      ? db.sessions
      : (typeof State.getSessions === 'function' ? State.getSessions() : []);
    const activeToken = (typeof Auth !== 'undefined' && typeof Auth.getToken === 'function') ? Auth.getToken() : '';
    const sessions = normalizeSessionsList(rawSessions, activeToken);
    const activeCount = sessions.filter(s => s.status !== 'EXPIRED').length;
    const currentAcc = Auth.getCurrentUser();
    const canRevoke = currentAcc && currentAcc.role === 'superadmin';

    let html = `
      <div class="p-4 rounded-xl bg-surface-container border border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[22px]">devices</span>
            <h3 class="font-display font-bold text-sm text-primary">Monitoring Sesi Multi-Device (${activeCount} Aktif, ${sessions.length} Total)</h3>
          </div>
          <p class="text-xs text-on-surface-variant mt-0.5">Pantau perangkat pengurus yang sedang aktif atau kedaluwarsa dan cabut sesi seketika jika diperlukan.</p>
        </div>
        ${canRevoke && sessions.length > 1 ? `
          <button type="button" onclick="App.revokeAllOtherSessions()" class="min-h-[44px] px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow flex items-center gap-1.5 shrink-0 transition-all">
            <span class="material-symbols-outlined text-[16px]">phonelink_erase</span>
            <span>Cabut Semua Sesi Lain</span>
          </button>
        ` : ''}
      </div>
    `;

    if (sessions.length === 0) {
      html += renderSubtabRepoStateHtml('daftar sesi perangkat aktif', `
        <div class="p-8 rounded-xl bg-surface-container-lowest border border-surface-container text-center text-xs text-on-surface-variant">
          Tidak ada sesi perangkat aktif yang tercatat atau peran Anda tidak memiliki akses daftar sesi.
        </div>
      `);
    } else {
      html += wrapTable(`
        <div class="rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
          <table class="w-full text-left text-xs">
            <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
              <tr>
                <th class="px-4 py-3">Pengguna dan Sesi</th>
                <th class="px-4 py-3">Perangkat</th>
                <th class="px-4 py-3">Alamat IP</th>
                <th class="px-4 py-3">Waktu Login</th>
                <th class="px-4 py-3">Kedaluwarsa</th>
                <th class="px-4 py-3 text-center">Status</th>
                <th class="px-4 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">
              ${sessions.map(s => {
                const isMe = Boolean(s.isCurrent);
                const isExpired = s.status === 'EXPIRED';
                const deviceText = String(s.device || 'Web Browser');
                const sessionKey = s.sessionId || s.token || '';
                const isRowBusy = busySessionIds.has(sessionKey);
                const tokenDisplay = s.tokenMasked || (s.token ? String(s.token).substring(0, 12) + '...' : (s.sessionId ? 'ID:' + String(s.sessionId).substring(0, 12) : '-'));
                return `
                  <tr class="hover:bg-[#F3F5F3] transition-colors ${isMe ? 'bg-[#EAF3E0]/70' : isExpired ? 'bg-[#F3F5F3]/60 opacity-85' : ''}">
                    <td class="px-4 py-3">
                      <span class="font-bold text-[#9A3412] block">${esc(s.username)} ${isMe ? '<span class="text-[10px] text-[#143D17] font-mono font-bold px-1.5 py-0.5 bg-[#EAF3E0] border border-[#1E6B2E] rounded-[3px] ml-1">(Sesi Ini)</span>' : ''}</span>
                      <span class="text-[10px] text-[#4B5563] font-mono">Sesi: ${esc(tokenDisplay)}</span>
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-[16px] text-[#4B5563]">${deviceText.toLowerCase().includes('mobile') || deviceText.toLowerCase().includes('safari') ? 'smartphone' : 'laptop'}</span>
                        <span class="font-medium text-[#1F2937]">${esc(deviceText)}</span>
                      </div>
                    </td>
                    <td class="px-4 py-3 font-mono text-[#4B5563] tabular-nums">${esc(s.ipAddress || s.ip || '-')}</td>
                    <td class="px-4 py-3 text-[#4B5563] tabular-nums">${esc(App.util.formatTanggalDisplay(s.loginAt || s.loginTime))}</td>
                    <td class="px-4 py-3 text-[#4B5563] tabular-nums">${esc(App.util.formatTanggalDisplay(s.expiresAt || s.expiryTime))}</td>
                    <td class="px-4 py-3 text-center">
                      ${isExpired
                        ? '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#FCEAEA] text-[#9A2121] border border-[#B3261E]">KEDALUWARSA</span>'
                        : '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">AKTIF</span>'
                      }
                    </td>
                    <td class="px-4 py-3 text-right">
                      ${canRevoke ? `
                        <button type="button" ${isRowBusy ? 'disabled' : ''} data-ws-action="revoke-session" data-id="${esc(sessionKey)}" class="min-h-[44px] px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                          ${isRowBusy ? 'Mencabut...' : 'Cabut Sesi'}
                        </button>
                      ` : '<span class="text-[11px] text-on-surface-variant">Hanya Superadmin</span>'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `, 'Geser tabel sesi ke kanan untuk melihat status dan aksi.');
    }
    cSessions.innerHTML = html;
  }

  function getDeadlockItems() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function')
      ? Auth.getCurrentUser()
      : null;
    if (typeof App !== 'undefined' && App.util && typeof App.util.getDeadlockQueue === 'function') {
      const unified = App.util.getDeadlockQueue(user);
      return unified.map(item => ({
        type: item.type || item.docType || 'surat',
        typeLabel: item.label || item.typeLabel || item.type || 'DOKUMEN',
        id: item.id,
        nomor: item.nomor || item.id,
        perihal: item.title || item.perihal || '-',
        pemohon: item.pemohon || 'Pengurus APII',
        wilayah: item.tenantId || item.wilayah || 'DPP_PUSAT',
        tanggal: item.createdAt || item.tanggal || '',
        status: item.status || 'PENDING',
        stuckReason: item.stuckReason || `Status tertunda: ${item.status || 'PENDING'}`
      }));
    }
    const db = State.getDb();
    if (Array.isArray(db.deadlockQueue)) {
      return db.deadlockQueue;
    }
    if (typeof State.isDemoMode === 'function' && State.isDemoMode() && typeof State.getDeadlockQueue === 'function') {
      return State.getDeadlockQueue();
    }
    return [];
  }

  function renderDeadlockBreakerSubTab() {
    const cDeadlock = document.getElementById('subtab-deadlock-content');
    if (!cDeadlock) return;

    const queue = getDeadlockItems();

    let html = `
      <div class="p-4 rounded-xl bg-amber-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2 shadow-sm">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-full bg-amber-800 text-amber-300 flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[24px]">gavel</span>
          </div>
          <div>
            <h3 class="font-display font-bold text-sm leading-tight">Deadlock Breaker - Otoritas Pengesahan Darurat Nasional</h3>
            <p class="text-xs text-amber-100 mt-0.5">Hak prerogatif Superadmin untuk memutus kebuntuan operasional dengan pencatatan audit permanen WORM.</p>
          </div>
        </div>
        <div class="px-3 py-1.5 rounded-xl bg-amber-800/80 border border-amber-700 text-xs font-mono font-bold shrink-0 text-center">
          ${queue.length} Dokumen Menanti
        </div>
      </div>
    `;

    if (queue.length === 0) {
      html += `
        <div class="p-8 rounded-2xl border border-surface-container bg-surface-container-lowest text-center flex flex-col items-center justify-center gap-2">
          <span class="material-symbols-outlined text-emerald-600 text-[48px]">check_circle</span>
          <h4 class="font-display font-bold text-base text-primary">Tata Kelola Nasional Berjalan Lancar</h4>
          <p class="text-xs text-on-surface-variant max-w-md">Tidak ada dokumen yang mengalami kebuntuan saat ini.</p>
        </div>
      `;
    } else {
      html += `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${queue.map(item => {
            let badgeColor = 'bg-primary-container text-white';
            if (item.type === 'kas') badgeColor = 'bg-emerald-800 text-white';
            else if (item.type === 'kta') badgeColor = 'bg-blue-800 text-white';
            else if (item.type === 'disposisi') badgeColor = 'bg-indigo-800 text-white';

            return `
              <div class="p-4 rounded-xl bg-surface-container-lowest border border-amber-200 hover:border-amber-400 shadow-sm flex flex-col justify-between gap-3 transition-all">
                <div class="flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badgeColor}">${esc((item.typeLabel || item.type).toUpperCase())}</span>
                    <span class="text-[10px] text-on-surface-variant font-mono">${esc(App.util.formatTanggalDisplay(item.tanggal))}</span>
                  </div>
                  <div>
                    <span class="text-[11px] font-mono font-bold text-on-surface-variant block">${esc(item.nomor || item.id)}</span>
                    <h4 class="font-bold text-sm text-primary mt-0.5 leading-snug">${esc(item.perihal)}</h4>
                  </div>
                  <div class="text-xs text-on-surface-variant">
                    <span>Pemohon: <strong>${esc(item.pemohon)}</strong></span>
                    <span class="mx-1">&bull;</span>
                    <span>Wilayah: <strong>${esc(item.wilayah)}</strong></span>
                  </div>
                  <div class="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                    <span class="material-symbols-outlined text-[16px] text-amber-700 shrink-0">hourglass_top</span>
                    <span>Hambatan: <strong>${esc(item.stuckReason)}</strong></span>
                  </div>
                </div>
                <div class="pt-2 border-t border-surface-container flex items-center justify-end">
                  <button type="button" data-ws-action="open-deadlock-breaker-modal" data-arg="${esc(item.type)}" data-id="${esc(item.id)}" class="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-900 hover:bg-amber-950 text-white font-bold text-xs shadow flex items-center justify-center gap-1.5 transition-all">
                    <span class="material-symbols-outlined text-[16px]">gavel</span>
                    <span>Ambil Alih &amp; Sahkan (Deadlock Breaker)</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    cDeadlock.innerHTML = html;
  }

  function switchSettingsScope(scope) {
    if (!requireSuperadmin('Scope Pengaturan Sistem')) return;
    currentSettingsScope = scope;
    renderSettingsSubTab();
  }

  function handleImageFileUpload(fileInput, targetUrlInputId, callback) {
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) return;
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;
      const img = new Image();
      img.onload = () => {
        const maxDim = 500;
        let w = img.width;
        let h = img.height;
        let finalDataUrl = rawDataUrl;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          finalDataUrl = canvas.toDataURL('image/png', 0.9);
        }
        const targetInput = document.getElementById(targetUrlInputId);
        if (targetInput) targetInput.value = finalDataUrl;
        if (typeof callback === 'function') callback(finalDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  }

  function updateUploadThumbnail(target, url) {
    const container = document.getElementById(`preview-${target}-container`);
    if (!container) return;
    const safeTarget = ['stempel', 'ketua', 'sekretaris'].includes(target) ? target : 'ketua';
    const fileInputId = safeTarget === 'stempel' ? 'upload-stempel-file' : (safeTarget === 'ketua' ? 'upload-ketua-ttd' : 'upload-sek-ttd');
    const targetUrlInputId = safeTarget === 'stempel' ? 'settings-stempel-url' : (safeTarget === 'ketua' ? 'settings-ketua-ttd-url' : 'settings-sek-ttd-url');
    const safeUrl = sanitizeMediaUrl(url, 'image/png');
    const labelText = safeUrl ? `Ganti File ${safeTarget.toUpperCase()}` : `Pilih File ${safeTarget.toUpperCase()}`;

    container.innerHTML = `
      <div class="flex items-center gap-3">
        <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
          <span class="material-symbols-outlined text-[16px]">upload_file</span>
          <span>${esc(labelText)}</span>
          <input type="file" id="${fileInputId}" accept="image/*" class="hidden">
        </label>
        ${safeUrl ? `
          <button type="button" data-clear-upload="${esc(safeTarget)}" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
            <span class="material-symbols-outlined text-[15px]">delete</span>
            <span>Hapus File</span>
          </button>
        ` : ''}
      </div>
      ${safeUrl ? `
        <div class="mt-2 p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
          <img src="${esc(safeUrl)}" alt="Preview ${esc(safeTarget)}" class="h-12 max-w-[140px] object-contain border border-dashed border-surface-container-highest p-1 rounded bg-surface-container-lowest">
          <span class="text-[11px] text-on-surface-variant font-mono">Terpasang aktif</span>
        </div>
      ` : ''}
    `;

    const clearBtn = container.querySelector('[data-clear-upload]');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => clearUploadedImage(safeTarget));
    }

    const newFileInput = document.getElementById(fileInputId);
    if (newFileInput) {
      newFileInput.addEventListener('change', (e) => {
        handleImageFileUpload(e.target, targetUrlInputId, (newUrl) => {
          updateUploadThumbnail(safeTarget, newUrl);
          syncSettingsPreview();
        });
      });
    }
  }

  function clearUploadedImage(target) {
    const targetUrlInputId = target === 'stempel' ? 'settings-stempel-url' : (target === 'ketua' ? 'settings-ketua-ttd-url' : 'settings-sek-ttd-url');
    const targetInput = document.getElementById(targetUrlInputId);
    if (targetInput) targetInput.value = '';
    updateUploadThumbnail(target, '');
    syncSettingsPreview();
  }

  function toggleTtdUploadView(roleType) {
    const isKetua = roleType === 'ketua';
    const modeSelect = document.getElementById(isKetua ? 'settings-ketua-ttd-mode' : 'settings-sek-ttd-mode');
    const uploadBox = document.getElementById(isKetua ? 'wrap-ketua-upload-box' : 'wrap-sek-upload-box');
    const spesimenSelect = document.getElementById(isKetua ? 'wrap-ketua-spesimen' : 'wrap-sek-spesimen');
    const sizeSliderWrap = document.getElementById(isKetua ? 'wrap-ketua-upload-size' : 'wrap-sek-upload-size');

    if (modeSelect && uploadBox) {
      const isUpload = modeSelect.value === 'upload';
      if (isUpload) {
        uploadBox.classList.remove('hidden');
        if (spesimenSelect) spesimenSelect.classList.add('hidden');
        if (sizeSliderWrap) sizeSliderWrap.classList.remove('hidden');
      } else {
        uploadBox.classList.add('hidden');
        if (spesimenSelect) spesimenSelect.classList.remove('hidden');
        if (sizeSliderWrap) sizeSliderWrap.classList.add('hidden');
      }
    }
    syncSettingsPreview();
  }

  function toggleStempelUploadView() {
    const modeSelect = document.getElementById('settings-stempel-mode');
    const uploadBox = document.getElementById('wrap-stempel-upload-box');
    const vektorControls = document.getElementById('wrap-stempel-vektor-controls');
    if (modeSelect && uploadBox) {
      const isUpload = modeSelect.value === 'upload';
      if (isUpload) {
        uploadBox.classList.remove('hidden');
        if (vektorControls) vektorControls.classList.add('hidden');
      } else {
        uploadBox.classList.add('hidden');
        if (vektorControls) vektorControls.classList.remove('hidden');
      }
    }
    syncSettingsPreview();
  }

  function collectSettingsForm(activeScope) {
    const ketumVal = document.getElementById('settings-ketum')?.value.trim() || '';
    const sekjenVal = document.getElementById('settings-sekjen')?.value.trim() || '';
    const kop3Val = document.getElementById('settings-kop3')?.value.trim() || '';
    return {
      scope: activeScope,
      ketuaUmum: ketumVal,
      ketuaNama: ketumVal,
      ketuaJabatan: document.getElementById('settings-ketua-jabatan')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW'),
      ketuaNia: document.getElementById('settings-ketua-nia')?.value.trim() || '',
      ketuaTtdMode: document.getElementById('settings-ketua-ttd-mode')?.value || 'spesimen',
      ketuaTtdUrl: document.getElementById('settings-ketua-ttd-url')?.value.trim() || '',
      ketuaTtdSize: Number(document.getElementById('settings-ketua-ttd-size')?.value) || 64,
      sekretarisJenderal: sekjenVal,
      sekretarisNama: sekjenVal,
      sekretarisJabatan: document.getElementById('settings-sek-jabatan')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW'),
      sekretarisNia: document.getElementById('settings-sek-nia')?.value.trim() || '',
      sekretarisTtdMode: document.getElementById('settings-sek-ttd-mode')?.value || 'spesimen',
      sekretarisTtdUrl: document.getElementById('settings-sek-ttd-url')?.value.trim() || '',
      sekretarisTtdSize: Number(document.getElementById('settings-sek-ttd-size')?.value) || 64,
      bendaharaUmum: document.getElementById('settings-bendum')?.value.trim() || '',
      plafonKasTunai: Number(document.getElementById('settings-plafon-kas')?.value) || 2000000,
      logoLayout: document.getElementById('settings-logo-layout')?.value || 'left',
      logoSize: Number(document.getElementById('settings-logo-size')?.value) || 76,
      logoUrl: document.getElementById('settings-logo-url')?.value.trim() || './logo_apii.png',
      logoSecondaryUrl: document.getElementById('settings-logo-secondary-url')?.value.trim() || './logo_apii.png',
      kopBaris1: document.getElementById('settings-kop1')?.value.trim() || '',
      kopBaris2: document.getElementById('settings-kop2')?.value.trim() || '',
      kopBaris3: kop3Val,
      kopAlamat: document.getElementById('settings-alamat')?.value.trim() || '',
      kopTelepon: document.getElementById('settings-telepon')?.value.trim() || '',
      kopEmail: document.getElementById('settings-email')?.value.trim() || '',
      kopWebsite: document.getElementById('settings-website')?.value.trim() || '',
      kopDivider: document.getElementById('settings-kop-divider')?.value || 'double_black',
      fontFamily: document.getElementById('settings-font-family')?.value || 'times',
      fontSize: document.getElementById('settings-font-size')?.value || '12pt',
      lineSpacing: document.getElementById('settings-line-spacing')?.value || '1.25',
      kotaSurat: document.getElementById('settings-kota-surat')?.value.trim() || 'Jakarta Pusat',
      showBismillah: document.getElementById('settings-show-bismillah')?.checked !== false,
      showHijriDate: document.getElementById('settings-show-hijri')?.checked !== false,
      modelTtd: document.getElementById('settings-model-ttd')?.value || 'dual',
      spesimenTtdType: document.getElementById('settings-spesimen-ttd')?.value || 'digital_paraf',
      stempelAktif: document.getElementById('settings-stempel-aktif')?.checked !== false,
      stempelMode: document.getElementById('settings-stempel-mode')?.value || 'vektor',
      stempelUrl: document.getElementById('settings-stempel-url')?.value.trim() || '',
      stempelSize: Number(document.getElementById('settings-stempel-size')?.value) || 112,
      stempelOpacity: Number(document.getElementById('settings-stempel-opacity')?.value) || 85,
      stempelTeksLuar: document.getElementById('settings-stempel-teks-luar')?.value.trim() || 'YAYASAN APOLOGET ISLAM INDONESIA',
      stempelTeksDalam: document.getElementById('settings-stempel-teks-dalam')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : activeScope),
      stempelWarna: document.getElementById('settings-stempel-warna')?.value || '#065f46',
      stempelPosisi: document.getElementById('settings-stempel-posisi')?.value || 'overlap_left',
      stempelOffsetX: Number(document.getElementById('settings-stempel-offset-x')?.value) || -24,
      stempelOffsetY: Number(document.getElementById('settings-stempel-offset-y')?.value) || 8,
      stempelRotasi: Number(document.getElementById('settings-stempel-rotasi')?.value) || -12
    };
  }

  function getNextPreviewLetterNumber(activeScope) {
    if (typeof State !== 'undefined' && typeof State.generateNextNomorSurat === 'function') {
      return State.generateNextNomorSurat('SURAT_MANDAT', activeScope);
    }
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    const suratList = Array.isArray(db.surat) ? db.surat : [];
    const tenantCode = activeScope === 'DPP_PUSAT' ? 'DPP-APII' : activeScope.replace(/_/g, '-');
    let maxSeq = 0;
    suratList.forEach(s => {
      if (!s.nomorSurat) return;
      const parts = String(s.nomorSurat).split('/');
      if (parts.length >= 4 && parts[1] && parts[1].endsWith(tenantCode)) {
        const n = parseInt(parts[0], 10);
        if (!isNaN(n) && n > maxSeq) maxSeq = n;
      }
    });
    const nextSeq = String(maxSeq + 1).padStart(3, '0');
    return `${nextSeq}/SM-${tenantCode}/XI/2026`;
  }

  function syncSettingsPreview() {
    const previewContainer = document.getElementById('settings-live-a4-preview');
    if (!previewContainer || typeof A4Lib === 'undefined') return;
    const activeScope = currentSettingsScope || 'DPP_PUSAT';
    const override = collectSettingsForm(activeScope);
    const dummyData = {
      nomorSurat: getNextPreviewLetterNumber(activeScope),
      lampiran: '1 Berkas Ketetapan',
      perihal: 'Instruksi Standardisasi Format Naskah Dinas & KOP Terpadu',
      tujuan: 'Seluruh Pimpinan Wilayah (DPW) & Divisi Kerja APII',
      isiSurat: 'Dewan Pengurus menetapkan standardisasi tata letak logo, KOP dinas, tipografi naskah, dan stempel digital basah sebagai pedoman resmi persuratan.'
    };
    previewContainer.innerHTML = A4Lib.buildA4DocumentHtml(dummyData, activeScope, override);
  }

  async function saveSettingsPayload(activeScope, newSettings, successMsg) {
    if (!requireSuperadmin('Simpan Master Pengaturan')) return;
    if (busy) return;
    busy = true;
    const btn = document.getElementById('btn-save-master-settings');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
    }
    try {
      const serverPayload = (typeof SistemModule !== 'undefined' && typeof SistemModule.toServerSettings === 'function')
        ? SistemModule.toServerSettings(newSettings)
        : newSettings;
      const res = await Repo.call('saveSettings', { wilayah_id: activeScope, settings: serverPayload });
      if (!res.ok) {
        App.showToast(res.error || 'Gagal menyimpan pengaturan.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.applySettingsToCache === 'function') {
        SistemModule.applySettingsToCache((res.data && res.data.settings) || serverPayload);
      }
      const auditRes = await Repo.call('getSettingsAudit', {});
      if (auditRes.ok && auditRes.data && Array.isArray(auditRes.data.list) && typeof SistemModule !== 'undefined' && typeof SistemModule.applySettingsAuditList === 'function') {
        SistemModule.applySettingsAuditList(auditRes.data.list);
      }
      App.showToast(successMsg || `Pengaturan ${activeScope} berhasil disimpan ke server!`);
      renderSettingsSubTab();
    } finally {
      busy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = `Simpan Perubahan (${activeScope})`;
      }
    }
  }

  function resetSettingsToDefault(scope) {
    if (!requireSuperadmin('Reset Master Pengaturan')) return;
    const targetScope = scope || currentSettingsScope || 'DPP_PUSAT';
    App.openConfirmDialog(
      'Reset Layout & KOP Surat',
      `Apakah Anda yakin ingin mengatur ulang layout dan KOP untuk ${targetScope} ke konfigurasi standar default?`,
      async () => {
        const defaultBase = (targetScope === 'DPP_PUSAT') ? {
          scope: 'DPP_PUSAT', scopeLabel: 'DPP Pusat (Nasional)', level: 'DPP',
          logoUrl: './logo_apii.png', logoSecondaryUrl: './logo_apii.png', logoLayout: 'left', logoSize: 76,
          kopBaris1: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)', kopBaris2: 'DEWAN PENGURUS PUSAT',
          kopBaris3: 'DEWAN PIMPINAN PUSAT (NASIONAL)',
          kopAlamat: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450',
          kopTelepon: '+62 813-5857-5678', kopEmail: 'sekretariat@apologetislamindonesia.org',
          kopWebsite: '', kopDivider: 'double_black',
          fontFamily: 'times', fontSize: '12pt', lineSpacing: '1.25', showBismillah: true, showHijriDate: true, kotaSurat: 'Jakarta Pusat',
          modelTtd: 'dual', spesimenTtdType: 'digital_paraf', stempelAktif: true, stempelMode: 'vektor',
          stempelTeksLuar: 'YAYASAN APOLOGET ISLAM INDONESIA', stempelTeksDalam: 'DEWAN PENGURUS PUSAT',
          stempelWarna: '#065f46', stempelPosisi: 'overlap_left', stempelSize: 112, stempelOpacity: 85, stempelOffsetX: -24, stempelOffsetY: 8, stempelRotasi: -12,
          plafonKasTunai: 2000000
        } : {
          scope: targetScope, scopeLabel: targetScope, level: 'DPW',
          logoUrl: './logo_apii.png', logoSecondaryUrl: './logo_apii.png', logoLayout: 'left', logoSize: 76,
          kopBaris1: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)', kopBaris2: `DEWAN PENGURUS WILAYAH (${targetScope})`,
          kopBaris3: `WILAYAH KERJA PERWAKILAN REGIONAL ${targetScope}`,
          kopAlamat: 'Graha Dakwah DPW Regional APII', kopTelepon: '+62 812-3456-7891',
          kopEmail: `dpw.${targetScope.toLowerCase()}@apologetislamindonesia.org`,
          kopWebsite: '', kopDivider: 'double_black',
          fontFamily: 'times', fontSize: '12pt', lineSpacing: '1.25', showBismillah: true, showHijriDate: true, kotaSurat: 'Jakarta Selatan',
          modelTtd: 'dual', spesimenTtdType: 'digital_paraf', stempelAktif: true, stempelMode: 'vektor',
          stempelTeksLuar: 'YAYASAN APOLOGET ISLAM INDONESIA', stempelTeksDalam: targetScope,
          stempelWarna: '#1e3a8a', stempelPosisi: 'overlap_left', stempelSize: 112, stempelOpacity: 85, stempelOffsetX: -24, stempelOffsetY: 8, stempelRotasi: -10,
          plafonKasTunai: 2000000
        };
        await saveSettingsPayload(targetScope, defaultBase, `Pengaturan ${targetScope} diatur ulang ke standar default.`);
      }
    );
  }

  async function saveMasterSettings() {
    if (!requireSuperadmin('Simpan Master Pengaturan')) return;
    const activeScope = currentSettingsScope || 'DPP_PUSAT';
    const newSettings = collectSettingsForm(activeScope);
    await saveSettingsPayload(activeScope, newSettings, `Master Pengaturan & KOP untuk ${activeScope} berhasil disimpan!`);
  }

  function selectPublicKtaStatus(statusVal) {
    const clean = ['BUKA', 'PENDING', 'TUTUP'].includes(String(statusVal || '').toUpperCase())
      ? String(statusVal).toUpperCase()
      : 'BUKA';
    const hiddenEl = document.getElementById('pub-ctrl-kta-status');
    if (hiddenEl) hiddenEl.value = clean;

    document.querySelectorAll('[data-pub-kta-status]').forEach((btn) => {
      const code = btn.getAttribute('data-pub-kta-status');
      const isSelected = code === clean;
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      if (isSelected) {
        if (code === 'BUKA') {
          btn.className = 'min-h-[44px] px-4 py-2 text-xs font-bold border-2 border-[#1E6B2E] bg-[#143D17] text-[#FFFFFF] shadow-btn transition-colors';
        } else if (code === 'PENDING') {
          btn.className = 'min-h-[44px] px-4 py-2 text-xs font-bold border-2 border-[#D9E2DC] bg-[#7A4B12] text-[#FFFFFF] shadow-btn transition-colors';
        } else {
          btn.className = 'min-h-[44px] px-4 py-2 text-xs font-bold border-2 border-[#B3261E] bg-[#9A2121] text-[#FFFFFF] shadow-btn transition-colors';
        }
      } else {
        btn.className = 'min-h-[44px] px-4 py-2 text-xs font-semibold border border-[#1F2937] bg-[#FFFFFF] hover:bg-[#F3F5F3] text-[#1F2937] transition-colors';
      }
    });

    const msgWrap = document.getElementById('pub-ctrl-kta-message-wrap');
    if (msgWrap) {
      if (clean === 'BUKA') msgWrap.classList.add('hidden');
      else msgWrap.classList.remove('hidden');
    }
  }

  function collectPublicControlsForm() {
    const statusRaw = document.getElementById('pub-ctrl-kta-status')?.value || 'BUKA';
    const ktaStatus = ['BUKA', 'PENDING', 'TUTUP'].includes(statusRaw) ? statusRaw : 'BUKA';
    const readToggle = (id, fallback) => {
      const el = document.getElementById(id);
      return el ? Boolean(el.checked) : fallback;
    };
    const readText = (id) => document.getElementById(id)?.value.trim() || '';
    const readPublicModuleLayout = () => {
      const rows = Array.from(document.querySelectorAll('[data-public-module-row]'));
      if (!rows.length) {
        try { return JSON.parse(document.getElementById('pub-module-layout')?.value || '[]'); } catch (_e) { return []; }
      }
      return rows.map((row, index) => {
        const id = row.getAttribute('data-public-module-row') || '';
        const definition = (Array.isArray(window.PublicModuleCatalog) ? window.PublicModuleCatalog : []).find(item => item.id === id);
        const field = name => row.querySelector(`[data-public-module-field="${name}"][data-module-id="${id}"]`);
        const visible = field('visible');
        const itemRows = String(field('items')?.value || '').split(/\r?\n/).map(line => line.split('|').map(value => value.trim())).filter(parts => parts.some(Boolean)).map(parts => ({
          title: parts[0] || '', body: parts[1] || '', media_url: parts[2] || '', image_alt: parts[3] || ''
        })).filter(item => item.title);
        return {
          id,
          order: Number(field('order')?.value || index),
          visible: Boolean(visible && visible.checked),
          source: field('source')?.value || 'tenant',
          layout: field('layout')?.value || 'standard',
          after: field('after')?.value || 'beranda',
          title: field('title')?.value || '',
          body: field('body')?.value || '',
          image_url: field('image_url')?.value || '',
          image_alt: field('image_alt')?.value || '',
          items: definition && definition.repeatable ? itemRows : []
        };
      });
    };
    const readColor = (id, fallback) => {
      const value = document.getElementById(id)?.value.trim() || fallback;
      return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : fallback;
    };

    return {
      site_status: document.getElementById('pub-ctrl-site-status')?.value || 'ACTIVE',
      site_status_message: readText('pub-ctrl-site-status-message').slice(0, 240),
      show_profil: readToggle('pub-toggle-profil', true),
      show_peta: readToggle('pub-toggle-peta', true),
      show_warta: readToggle('pub-toggle-warta', true),
      show_agenda: readToggle('pub-toggle-agenda', true),
      show_donasi: readToggle('pub-toggle-donasi', true),
      show_transparansi: readToggle('pub-toggle-transparansi', true),
      show_infaq: readToggle('pub-toggle-donasi', true) || readToggle('pub-toggle-transparansi', true),
      show_daftar: readToggle('pub-toggle-daftar', true),
      show_konsultasi: readToggle('pub-toggle-konsultasi', true),
      show_advokasi: readToggle('pub-toggle-advokasi', true),
      show_verifikasi: readToggle('pub-toggle-verifikasi', false),
      show_kontak: readToggle('pub-toggle-kontak', true),
      kta_status: ktaStatus,
      kta_message: readText('pub-ctrl-kta-message'),
      branding: {
        logo_url: readText('pub-brand-logo-url'),
        logo_dark_url: readText('pub-brand-logo-dark-url'),
        favicon_url: readText('pub-brand-favicon-url'),
        hero_image_url: readText('pub-brand-hero-url'),
        hero_image_alt: readText('pub-brand-hero-alt').slice(0, 200),
        primary_color: readColor('pub-brand-primary', '#155C39'),
        secondary_color: readColor('pub-brand-secondary', '#0F4A2E'),
        accent_color: readColor('pub-brand-accent', '#C7A34A'),
        surface_color: readColor('pub-brand-surface', '#FAFAF7'),
        font_family: document.getElementById('pub-brand-font-family')?.value || 'Jost'
      },
      section_order: (() => {
        const value = document.getElementById('pub-section-order')?.value;
        try { return JSON.parse(value || '[]'); } catch (_e) { return []; }
      })(),
      module_layout: readPublicModuleLayout(),
      section_copy: {
        ticker: readText('pub-copy-ticker'),
        hero_title: readText('pub-copy-hero-title'),
        hero_subtitle: readText('pub-copy-hero-subtitle'),
        profil_heading: readText('pub-copy-profil-heading'),
        peta_heading: readText('pub-copy-peta-heading'),
        warta_heading: readText('pub-copy-warta-heading'),
        agenda_heading: readText('pub-copy-agenda-heading'),
        infaq_heading: readText('pub-copy-infaq-heading'),
        daftar_heading: readText('pub-copy-daftar-heading'),
        konsultasi_heading: readText('pub-copy-konsultasi-heading'),
        advokasi_heading: readText('pub-copy-advokasi-heading'),
        verifikasi_heading: readText('pub-copy-verifikasi-heading'),
        kontak_heading: readText('pub-copy-kontak-heading')
      }
    };
  }

  async function uploadPublicBrandLogo(input) {
    const isHeroFile = Boolean(input && input.id === 'pub-brand-hero-file');
    const isDarkLogoFile = Boolean(input && input.id === 'pub-brand-logo-dark-file');
    const uploader = Auth.getCurrentUser();
    const isHumas = uploader && uploader.role === 'ketua_divisi' && String(uploader.divisi || '').toLowerCase() === 'humas';
    if (!uploader || (uploader.role !== 'superadmin' && !isHumas)) {
      App.showToast('Hanya Superadmin atau Ketua Divisi Humas yang dapat mengunggah aset visual publik.', 'error');
      return;
    }
    const file = input && input.files && input.files[0];
    if (!file) return;
    const type = String(file.type || '').toLowerCase();
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(type)) {
      App.showToast('Berkas gambar harus berformat PNG, JPEG, atau WebP.', 'error');
      input.value = '';
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      App.showToast('Ukuran awal gambar maksimal 4 MB.', 'error');
      input.value = '';
      return;
    }
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => resolve(String(event.target && event.target.result || ''));
        reader.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca.'));
        reader.readAsDataURL(file);
      });
      const image = await new Promise((resolve, reject) => {
        const loaded = new Image();
        loaded.onload = () => resolve(loaded);
        loaded.onerror = () => reject(new Error('Berkas tidak berisi gambar yang dapat dibaca.'));
        loaded.src = dataUrl;
      });
      let width = image.naturalWidth || image.width;
      let height = image.naturalHeight || image.height;
      const longest = Math.max(width, height);
      if (!width || !height || longest > 4096) throw new Error('Dimensi gambar tidak valid atau terlalu besar.');
      const maxEdge = isHeroFile ? 1600 : 700;
      const scale = Math.min(1, maxEdge / longest);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Browser tidak dapat memproses gambar.');
      context.drawImage(image, 0, 0, width, height);
      let optimized = canvas.toDataURL('image/webp', isHeroFile ? 0.84 : 0.86);
      if (!optimized.startsWith('data:image/webp;')) optimized = canvas.toDataURL('image/png');
      const base64 = optimized.split(',')[1] || '';
      const size = Math.ceil(base64.length * 3 / 4);
      if (!base64 || size > 500 * 1024) throw new Error('Gambar setelah optimasi masih melebihi 500 KB. Gunakan gambar yang lebih sederhana.');

      const label = input.closest('label');
      if (label) label.dataset.uploading = 'true';
      const scopeSlug = String(currentSettingsScope || 'DPP_PUSAT').toLowerCase();
      const ext = optimized.startsWith('data:image/webp;') ? 'webp' : 'png';
      const result = await Repo.call('uploadDriveFile', {
        wilayah_id: currentSettingsScope || 'DPP_PUSAT',
        category: '06_ASSET_CMS',
        file_name: `${isHeroFile ? 'foto-hero' : 'logo-publik'}-${scopeSlug}.${ext}`,
        mime_type: optimized.startsWith('data:image/webp;') ? 'image/webp' : 'image/png',
        base64_data: base64,
        is_private: false
      });
      if (!result || !result.ok) throw new Error((result && result.error) || 'Gambar gagal diunggah.');
      const uploaded = result.data && result.data.file;
      const fileId = uploaded && (uploaded.file_id || uploaded.id);
      if (!fileId) throw new Error('Server tidak mengembalikan identitas berkas.');
      const targetUrlId = isHeroFile ? 'pub-brand-hero-url' : (isDarkLogoFile ? 'pub-brand-logo-dark-url' : 'pub-brand-logo-url');
      const urlInput = document.getElementById(targetUrlId);
      if (urlInput) urlInput.value = `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`;
      if (isHeroFile) {
        const heroPreview = document.getElementById('pub-brand-hero-preview');
        if (heroPreview && urlInput && urlInput.value) {
          heroPreview.src = urlInput.value;
          heroPreview.classList.remove('hidden');
        }
        App.showToast('Foto hero beranda terunggah. Simpan perubahan untuk menerapkannya.');
      } else {
        const preview = document.getElementById('pub-brand-preview');
        if (preview && isDarkLogoFile) preview.src = urlInput ? urlInput.value : './logo_apii.png';
        App.showToast(isDarkLogoFile ? 'Logo latar gelap terunggah. Simpan perubahan untuk menerapkannya.' : 'Logo terunggah sebagai berkas publik wilayah. Simpan perubahan untuk menerapkannya.');
      }
    } catch (error) {
      App.showToast(error && error.message ? error.message : 'Logo gagal diunggah.', 'error');
    } finally {
      if (input) input.value = '';
      const label = input && input.closest('label');
      if (label) delete label.dataset.uploading;
    }
  }

  function contrastRatio(foreground, background) {
    const channel = (hex, offset) => {
      const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    };
    const luminance = (hex) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
    const first = luminance(foreground);
    const second = luminance(background);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
  }

  function updatePublicBrandContrast() {
    const target = document.getElementById('pub-brand-contrast-status');
    if (!target) return;
    const primary = document.getElementById('pub-brand-primary')?.value || '#155C39';
    const secondary = document.getElementById('pub-brand-secondary')?.value || '#0F4A2E';
    const accent = document.getElementById('pub-brand-accent')?.value || '#C7A34A';
    const surface = document.getElementById('pub-brand-surface')?.value || '#FAFAF7';
    const textRatio = contrastRatio(primary, surface);
    const buttonRatio = contrastRatio('#FFFFFF', primary);
    const secondaryButtonRatio = contrastRatio('#FFFFFF', secondary);
    const accentRatio = contrastRatio(accent, surface);
    const passed = textRatio >= 4.5 && buttonRatio >= 4.5 && secondaryButtonRatio >= 4.5;
    target.className = `p-3 rounded-xl border text-[11px] ${passed ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-950'}`;
    target.textContent = `${passed ? 'Kontras teks dan tombol memenuhi target.' : 'Kontras teks atau tombol perlu diperbaiki.'} Teks utama/bidang ${textRatio.toFixed(2)}:1; teks putih/utama ${buttonRatio.toFixed(2)}:1; teks putih/sekunder ${secondaryButtonRatio.toFixed(2)}:1 (semua target 4.5); aksen dekoratif/bidang ${accentRatio.toFixed(2)}:1.`;
    const preview = document.getElementById('pub-brand-preview-shell');
    if (preview) {
      preview.style.backgroundColor = primary;
      preview.style.borderColor = secondary;
      const accentChip = preview.querySelector('span');
      if (accentChip) accentChip.style.backgroundColor = accent;
      const darkLogoUrl = document.getElementById('pub-brand-logo-dark-url')?.value || document.getElementById('pub-brand-logo-url')?.value || './logo_apii.png';
      const safeDarkLogo = /^(https:\/\/|\.\/|\/(?!\/))/i.test(String(darkLogoUrl).trim()) ? String(darkLogoUrl).trim() : './logo_apii.png';
      const darkLogo = preview.querySelector('img');
      if (darkLogo) darkLogo.src = safeDarkLogo;
    }
    const portalPreview = document.getElementById('pub-brand-portal-preview');
    if (portalPreview) {
      portalPreview.style.backgroundColor = surface;
      portalPreview.style.borderColor = accent;
      portalPreview.style.color = primary;
      const button = portalPreview.querySelector('span');
      if (button) button.style.backgroundColor = primary;
      const portalLogo = portalPreview.querySelector('img');
      const lightLogoUrl = document.getElementById('pub-brand-logo-url')?.value || './logo_apii.png';
      if (portalLogo) portalLogo.src = lightLogoUrl;
    }
    const font = document.getElementById('pub-brand-font-family')?.value || 'Jost';
    [preview, portalPreview].forEach((node) => { if (node) node.style.fontFamily = font === 'Source Serif 4' ? "'Source Serif 4', Georgia, serif" : "'Jost', system-ui, sans-serif"; });
  }

  function movePublicSection(index, delta) {
    const input = document.getElementById('pub-section-order');
    if (!input) return;
    let order;
    try { order = JSON.parse(input.value || '[]'); } catch (_e) { order = []; }
    const nextIndex = index + delta;
    if (!Array.isArray(order) || index < 0 || nextIndex < 0 || index >= order.length || nextIndex >= order.length) return;
    [order[index], order[nextIndex]] = [order[nextIndex], order[index]];
    input.value = JSON.stringify(order);
    const list = document.getElementById('public-section-order-list');
    if (!list) return;
    order.forEach((key, position) => {
      const row = list.querySelector(`[data-public-section-row="${key}"]`);
      if (row) {
        row.style.order = String(position);
        const badge = row.querySelector('[data-public-section-position]');
        if (badge) badge.textContent = String(position + 1);
        const up = row.querySelector('[data-public-section-move="-1"]');
        const down = row.querySelector('[data-public-section-move="1"]');
        if (up) { up.setAttribute('data-public-section-index', String(position)); up.disabled = position === 0; }
        if (down) { down.setAttribute('data-public-section-index', String(position)); down.disabled = position === order.length - 1; }
      }
    });
  }

  function restorePublicBranding(auditIndex) {
    if (!requireSuperadmin('Pulihkan Tema Website Publik')) return;
    const audits = State.getSettingsAudit();
    const entry = audits[auditIndex];
    const scope = currentSettingsScope || 'DPP_PUSAT';
    if (!entry || entry.key !== 'PUBLIC_BRANDING' || String(entry.wilayahId || 'DPP_PUSAT') !== scope) {
      App.showToast('Versi identitas tidak ditemukan untuk wilayah ini.', 'error');
      return;
    }
    let previous;
    try { previous = JSON.parse(entry.oldValue || '{}'); } catch (_e) { previous = null; }
    if (!previous || typeof previous !== 'object' || Array.isArray(previous)) {
      App.showToast('Versi sebelumnya tidak dapat dipulihkan karena formatnya tidak valid.', 'error');
      return;
    }
    App.openConfirmDialog('Pulihkan Identitas Website', `Pulihkan logo dan warna ${scope} ke versi sebelum perubahan ${entry.timestamp}?`, async () => {
      const result = await Repo.call('saveSettings', {
        wilayah_id: scope,
        settings: { PUBLIC_BRANDING: JSON.stringify(previous), PUBLIC_BRANDING_DRAFT: '' }
      });
      if (!result || !result.ok) {
        App.showToast((result && result.error) || 'Identitas gagal dipulihkan.', 'error');
        return;
      }
      if (result.data && result.data.settings) SistemModule.applySettingsToCache(result.data.settings);
      const auditRes = await Repo.call('getSettingsAudit', {});
      if (auditRes && auditRes.ok && auditRes.data && Array.isArray(auditRes.data.list)) SistemModule.applySettingsAuditList(auditRes.data.list);
      App.showToast(`Identitas website ${scope} dipulihkan.`);
      renderSettingsSubTab();
    });
  }

  function restorePublicModuleLayout(auditIndex) {
    if (!requireSuperadmin('Pulihkan Modul Website Publik')) return;
    const audits = State.getSettingsAudit();
    const entry = audits[auditIndex];
    const scope = currentSettingsScope || 'DPP_PUSAT';
    if (!entry || entry.key !== 'PUBLIC_MODULE_LAYOUT' || String(entry.wilayahId || 'DPP_PUSAT') !== scope) {
      App.showToast('Versi modul tidak ditemukan untuk wilayah ini.', 'error');
      return;
    }
    let previous;
    try { previous = JSON.parse(entry.oldValue || ''); } catch (_e) { previous = null; }
    if (previous && !Array.isArray(previous) && Array.isArray(previous.modules)) previous = previous.modules;
    if (!Array.isArray(previous) || previous.length !== 34) {
      App.showToast('Versi modul sebelumnya tidak dapat dipulihkan karena formatnya tidak valid.', 'error');
      return;
    }
    App.openConfirmDialog('Pulihkan Versi Modul', `Pulihkan konfigurasi modul ${scope} ke versi sebelum perubahan ${entry.timestamp}?`, async () => {
      const result = await Repo.call('saveSettings', { wilayah_id: scope, settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(previous), PUBLIC_MODULE_LAYOUT_DRAFT: '' } });
      if (!result || !result.ok) {
        App.showToast((result && result.error) || 'Versi modul gagal dipulihkan.', 'error');
        return;
      }
      await reloadSettingsAndAudit();
      App.showToast(`Versi modul website ${scope} dipulihkan.`);
      renderSettingsSubTab();
    });
  }

  async function approvePublicModuleDraft() {
    if (!requireSuperadmin('Setujui Modul Website Publik')) return;
    const scope = currentSettingsScope || 'DPP_PUSAT';
    const controls = State.getPublicControls(scope) || {};
    const draft = Array.isArray(controls.module_layout_draft) ? controls.module_layout_draft : [];
    if (draft.length !== 34) {
      App.showToast('Draf modul tidak lengkap dan tidak dapat disahkan.', 'error');
      return;
    }
    App.openConfirmDialog('Terbitkan Modul Publik', `Terbitkan draf modul untuk ${scope}? Situs publik akan mulai memakai versi ini.`, async () => {
      const result = await Repo.call('saveSettings', { wilayah_id: scope, settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(draft), PUBLIC_MODULE_LAYOUT_DRAFT: '' } });
      if (!result || !result.ok) {
        App.showToast((result && result.error) || 'Draf modul gagal diterbitkan.', 'error');
        return;
      }
      await reloadSettingsAndAudit();
      App.showToast(`Modul publik ${scope} diterbitkan.`);
      renderSettingsSubTab();
    });
  }

  async function rejectPublicModuleDraft() {
    if (!requireSuperadmin('Tolak Draf Modul Website Publik')) return;
    const scope = currentSettingsScope || 'DPP_PUSAT';
    App.openConfirmDialog('Hapus Draf Modul', `Hapus draf modul ${scope} yang menunggu tinjauan? Konten aktif tetap dipakai.`, async () => {
      const result = await Repo.call('saveSettings', { wilayah_id: scope, settings: { PUBLIC_MODULE_LAYOUT_DRAFT: '' } });
      if (!result || !result.ok) {
        App.showToast((result && result.error) || 'Draf modul gagal dihapus.', 'error');
        return;
      }
      await reloadSettingsAndAudit();
      App.showToast(`Draf modul ${scope} dihapus. Versi aktif tidak berubah.`);
      renderSettingsSubTab();
    });
  }

  function getBrandingContrastResult(branding) {
    const value = branding || {};
    const primary = value.primary_color || value.primaryColor || '#155C39';
    const accent = value.accent_color || value.accentColor || '#C7A34A';
    const surface = value.surface_color || value.surfaceColor || '#FAFAF7';
      const textRatio = contrastRatio(primary, surface);
    const buttonRatio = contrastRatio('#FFFFFF', primary);
    const secondaryButtonRatio = contrastRatio('#FFFFFF', value.secondary_color || value.secondaryColor || '#0F4A2E');
    const accentRatio = contrastRatio(accent, surface);
    return { passed: textRatio >= 4.5 && buttonRatio >= 4.5 && secondaryButtonRatio >= 4.5, textRatio, buttonRatio, secondaryButtonRatio, accentRatio };
  }

  async function reloadSettingsAndAudit() {
    const user = Auth.getCurrentUser();
    if (user && user.role === 'superadmin') {
      const [settingsRes, auditRes] = await Promise.all([
        Repo.call('getSettings', {}),
        Repo.call('getSettingsAudit', {})
      ]);
      if (settingsRes && settingsRes.ok && settingsRes.data && settingsRes.data.settings) SistemModule.applySettingsToCache(settingsRes.data.settings);
      if (auditRes && auditRes.ok && auditRes.data && Array.isArray(auditRes.data.list)) SistemModule.applySettingsAuditList(auditRes.data.list);
      return;
    }
    const scope = user && user.tenantId || 'DPP_PUSAT';
    const snapshot = await Repo.call('getPublicBrandingSettings', { wilayah_id: scope });
    if (snapshot && snapshot.ok && snapshot.data && snapshot.data.settings) SistemModule.applySettingsToCache(snapshot.data.settings);
  }

  async function loadPublicBrandingSettings(scope) {
    const user = Auth.getCurrentUser();
    if (!user || (user.role !== 'superadmin' && !(user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas'))) return;
    const target = String(scope || 'DPP_PUSAT');
    if (loadedBrandingScope === target || loadingBrandingScope === target) return;
    loadingBrandingScope = target;
    try {
      const action = user.role === 'superadmin' ? 'getSettings' : 'getPublicBrandingSettings';
      const result = await Repo.call(action, user.role === 'superadmin' ? {} : { wilayah_id: target });
      if (!result || !result.ok || !result.data) return;
      SistemModule.applySettingsToCache(result.data.settings || result.data);
      loadedBrandingScope = target;
      renderSettingsSubTab();
    } finally {
      loadingBrandingScope = '';
    }
  }

  async function submitPublicBrandingDraft() {
    const user = Auth.getCurrentUser();
    if (!user || user.role !== 'ketua_divisi' || String(user.divisi || '').toLowerCase() !== 'humas') {
      App.showToast('Hanya Ketua Divisi Humas wilayah yang dapat mengirim draf identitas.', 'error');
      return;
    }
    const branding = collectPublicControlsForm().branding;
    const contrast = getBrandingContrastResult(branding);
    if (!contrast.passed) {
      App.showToast('Kontras belum memenuhi target. Perbaiki warna sebelum mengirim draf.', 'error');
      return;
    }
    const result = await Repo.call('saveSettings', {
      wilayah_id: user.tenantId || 'DPP_PUSAT',
      settings: { PUBLIC_BRANDING_DRAFT: JSON.stringify(branding) }
    });
    if (!result || !result.ok) {
      App.showToast((result && result.error) || 'Draf identitas gagal dikirim.', 'error');
      return;
    }
    await reloadSettingsAndAudit();
    App.showToast('Draf identitas dikirim untuk ditinjau Superadmin. Tema publik belum berubah.');
    renderSettingsSubTab();
  }

  async function savePublicSectionOrder() {
    const user = Auth.getCurrentUser();
    if (!user || !(user.role === 'superadmin' || (user.role === 'ketua_divisi' && String(user.divisi || '').toLowerCase() === 'humas'))) {
      App.showToast('Anda tidak memiliki izin mengubah urutan beranda.', 'error');
      return;
    }
    const input = document.getElementById('pub-section-order');
    let order = [];
    try { order = JSON.parse(input && input.value || '[]'); } catch (_e) { order = []; }
    const scope = user.role === 'superadmin' ? (currentSettingsScope || 'DPP_PUSAT') : (user.tenantId || 'DPP_PUSAT');
    const result = await Repo.call('saveSettings', { wilayah_id: scope, settings: { PUBLIC_SECTION_ORDER: JSON.stringify(order) } });
    if (!result || !result.ok) {
      App.showToast((result && result.error) || 'Urutan beranda gagal disimpan.', 'error');
      return;
    }
    if (user.role === 'superadmin' && result.data && result.data.settings) SistemModule.applySettingsToCache(result.data.settings);
    else await reloadSettingsAndAudit();
    App.showToast(`Urutan bagian situs ${scope} berhasil disimpan.`);
    renderSettingsSubTab();
  }

  function approvePublicBrandingDraft() {
    if (!requireSuperadmin('Setujui Identitas Website Publik')) return;
    const scope = currentSettingsScope || 'DPP_PUSAT';
    const controls = State.getPublicControls(scope) || {};
    const branding = controls.branding_draft || {};
    if (!branding || !branding.logo_url && !branding.logo_dark_url && !branding.favicon_url && !branding.primary_color && !branding.secondary_color && !branding.accent_color && !branding.surface_color) {
      App.showToast('Draf identitas tidak ditemukan.', 'error');
      return;
    }
    const contrast = getBrandingContrastResult(branding);
    if (!contrast.passed) {
      App.showToast('Kontras draf tidak memenuhi target dan tidak dapat disahkan.', 'error');
      return;
    }
    App.openConfirmDialog('Setujui Identitas Website', `Terapkan logo dan warna draf untuk ${scope} pada situs publik dan Portal Pengurus?`, async () => {
      const result = await Repo.call('saveSettings', {
        wilayah_id: scope,
        settings: { PUBLIC_BRANDING: JSON.stringify(branding), PUBLIC_BRANDING_DRAFT: '' }
      });
      if (!result || !result.ok) {
        App.showToast((result && result.error) || 'Identitas gagal disahkan.', 'error');
        return;
      }
      await reloadSettingsAndAudit();
      App.showToast(`Identitas ${scope} disahkan dan diterapkan.`);
      renderSettingsSubTab();
    });
  }

  function rejectPublicBrandingDraft() {
    if (!requireSuperadmin('Tolak Draf Identitas Website')) return;
    const scope = currentSettingsScope || 'DPP_PUSAT';
    App.openConfirmDialog('Hapus Draf Identitas', `Hapus draf identitas ${scope} yang sedang menunggu tinjauan?`, async () => {
      const result = await Repo.call('saveSettings', { wilayah_id: scope, settings: { PUBLIC_BRANDING_DRAFT: '' } });
      if (!result || !result.ok) {
        App.showToast((result && result.error) || 'Draf gagal dihapus.', 'error');
        return;
      }
      await reloadSettingsAndAudit();
      App.showToast('Draf identitas dihapus. Tema publik yang aktif tidak berubah.');
      renderSettingsSubTab();
    });
  }

  async function savePublicPortalControls() {
    const currentUser = Auth.getCurrentUser();
    const isSuperadmin = currentUser?.role === 'superadmin';
    const isHumasEditor = currentUser?.role === 'ketua_divisi' && String(currentUser.divisi || '').toLowerCase() === 'humas';
    if (!isSuperadmin && !isHumasEditor) {
      App.showToast('Hanya Superadmin atau Ketua Divisi Humas yang dapat mengubah fitur publik wilayah.', 'error');
      return;
    }
    if (busy) return;
    busy = true;
    const btn = document.getElementById('btn-save-public-controls');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
    }
    try {
      const activeScope = isSuperadmin ? (currentSettingsScope || 'DPP_PUSAT') : (currentUser.tenantId || 'DPP_PUSAT');
      const publicControls = collectPublicControlsForm();
      const serverPayload = !isSuperadmin ? {
        PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(publicControls.module_layout || []),
        PUBLIC_SHOW_VERIFIKASI: publicControls.show_verifikasi ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_PROFIL: publicControls.show_profil ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_WARTA: publicControls.show_warta ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_AGENDA: publicControls.show_agenda ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_DONASI: publicControls.show_donasi ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_TRANSPARANSI: publicControls.show_transparansi ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_INFAQ: publicControls.show_infaq ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_DAFTAR: publicControls.show_daftar ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_PETA: publicControls.show_peta ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_KONSULTASI: publicControls.show_konsultasi ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_ADVOKASI: publicControls.show_advokasi ? 'TRUE' : 'FALSE',
        PUBLIC_SHOW_KONTAK: publicControls.show_kontak ? 'TRUE' : 'FALSE'
      } : (typeof SistemModule !== 'undefined' && typeof SistemModule.toServerSettings === 'function')
        ? SistemModule.toServerSettings({ publicControls, PUBLIC_BRANDING: publicControls.branding })
        : {
            PUBLIC_MODULE_LAYOUT: JSON.stringify(publicControls.module_layout || []),
            PUBLIC_SHOW_VERIFIKASI: publicControls.show_verifikasi ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_PROFIL: publicControls.show_profil ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_WARTA: publicControls.show_warta ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_AGENDA: publicControls.show_agenda ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_INFAQ: publicControls.show_infaq ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_DONASI: publicControls.show_donasi ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_TRANSPARANSI: publicControls.show_transparansi ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_DAFTAR: publicControls.show_daftar ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_PETA: publicControls.show_peta ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_KONSULTASI: publicControls.show_konsultasi ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_ADVOKASI: publicControls.show_advokasi ? 'TRUE' : 'FALSE',
            PUBLIC_SHOW_KONTAK: publicControls.show_kontak ? 'TRUE' : 'FALSE',
            PUBLIC_KTA_STATUS: publicControls.kta_status,
            PUBLIC_KTA_MESSAGE: publicControls.kta_message,
            PUBLIC_SECTION_COPY: JSON.stringify(publicControls.section_copy),
            PUBLIC_BRANDING: JSON.stringify(publicControls.branding)
          };
      if (isSuperadmin) {
        serverPayload.PUBLIC_SITE_STATUS = publicControls.site_status || 'ACTIVE';
        serverPayload.PUBLIC_SITE_STATUS_MESSAGE = publicControls.site_status_message || '';
      }
      const res = await Repo.call('saveSettings', { wilayah_id: activeScope, settings: serverPayload });
      if (!res || !res.ok) {
        App.showToast((res && res.error) || 'Gagal menyimpan pengaturan halaman publik.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.applySettingsToCache === 'function') {
        SistemModule.applySettingsToCache((res.data && res.data.settings) || serverPayload);
      }
      const auditRes = await Repo.call('getSettingsAudit', {});
      if (auditRes && auditRes.ok && auditRes.data && Array.isArray(auditRes.data.list) && typeof SistemModule !== 'undefined' && typeof SistemModule.applySettingsAuditList === 'function') {
        SistemModule.applySettingsAuditList(auditRes.data.list);
      }
      App.showToast(isHumasEditor ? `Kontrol situs publik ${activeScope} disimpan; draf modul menunggu persetujuan Superadmin.` : `Kontrol fitur situs publik ${activeScope} berhasil disimpan.`);
      renderSettingsSubTab();
    } finally {
      busy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Simpan Kontrol Publik';
      }
    }
  }

  function renderPublicModuleEditor(pc, canManage, isSuperadmin) {
    const catalog = Array.isArray(window.PublicModuleCatalog) ? window.PublicModuleCatalog : [];
    if (!catalog.length) return '';
    const draft = Array.isArray(pc.module_layout_draft) ? pc.module_layout_draft : [];
    const saved = !isSuperadmin && draft.length === 34 ? draft : (Array.isArray(pc.module_layout) ? pc.module_layout : window.PublicModuleLayoutDefaults());
    const byId = new Map(saved.map(item => [String(item.id), item]));
    const ordered = saved.map(item => catalog.find(def => def.id === item.id)).filter(Boolean);
    catalog.forEach(def => { if (!ordered.some(item => item.id === def.id)) ordered.push(def); });
    const labels = {
      tenant: 'Konten wilayah', follow_dpp: 'Ikuti DPP', combined: 'Gabungan DPP + wilayah', locked: 'Dikunci DPP',
      standard: 'Standar', feature: 'Sorotan', cards: 'Kartu', list: 'Daftar',
      beranda: 'Beranda', warta: 'Warta', infaq: 'Donasi & transparansi', daftar: 'Pendaftaran KTA',
      layanan: 'Layanan', verifikasi: 'Verifikasi', kontak: 'Kontak', profil: 'Profil', peta: 'Peta wilayah', agenda: 'Agenda'
    };
    const selectOptions = (values, selected) => values.map(value => `<option value="${esc(value)}" ${String(selected) === value ? 'selected' : ''}>${esc(labels[value] || value)}</option>`).join('');
    const mediaOptions = cmsMediaItems.filter(file => String(file.wilayah_id || '') === String(currentSettingsScope || 'DPP_PUSAT'))
      .map(file => `<option value="${esc(file.file_id)}">${esc(file.name)} · ${esc(file.mime_type)}</option>`).join('');
    const makeRow = (def, index) => {
      const item = byId.get(def.id) || { id: def.id, order: index, visible: false, source: 'tenant', layout: 'standard', after: def.defaultAfter, title: '', body: '', image_url: '', image_alt: '' };
      const itemText = (Array.isArray(item.items) ? item.items : []).slice(0, 8).map(entry => [entry.title || '', entry.body || '', entry.media_url || entry.image_url || '', entry.image_alt || entry.alt || ''].join(' | ')).join('\n');
      const title = esc(def.label);
      return `<details data-public-module-row="${esc(def.id)}" class="rounded-xl border border-surface-container-high bg-surface-container-lowest">
        <summary class="flex min-h-[48px] cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-bold text-on-surface">
          <span class="flex-1">${String(def.index).padStart(2, '0')}. ${title}</span>
          <span data-public-module-state class="rounded-full px-2 py-1 text-[10px] ${item.visible ? 'bg-[#EAF3E0] text-[#143D17]' : 'bg-surface-container text-on-surface-variant'}">${item.visible ? 'Tampil' : 'Disimpan'}</span>
          <span aria-hidden="true" class="material-symbols-outlined text-base">expand_more</span>
        </summary>
        <div class="grid gap-3 border-t border-surface-container p-3 sm:grid-cols-2">
          <label class="flex min-h-[44px] items-center gap-2 text-xs font-semibold"><input type="checkbox" data-public-module-field="visible" data-module-id="${esc(def.id)}" ${item.visible ? 'checked' : ''} ${canManage ? '' : 'disabled'} />Tampilkan modul</label>
          <label class="text-xs font-semibold">Sumber<select data-public-module-field="source" data-module-id="${esc(def.id)}" ${canManage ? '' : 'disabled'} class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-surface-container-lowest px-2">${selectOptions(['tenant', 'follow_dpp', 'combined', ...(isSuperadmin ? ['locked'] : [])], item.source || 'tenant')}</select></label>
          <label class="text-xs font-semibold">Tata letak<select data-public-module-field="layout" data-module-id="${esc(def.id)}" ${canManage ? '' : 'disabled'} class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-surface-container-lowest px-2">${selectOptions(['standard', 'feature', 'cards', 'list'], item.layout || 'standard')}</select></label>
          <label class="text-xs font-semibold">Posisi setelah<select data-public-module-field="after" data-module-id="${esc(def.id)}" ${canManage ? '' : 'disabled'} class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-surface-container-lowest px-2">${selectOptions(['beranda', 'profil', 'peta', 'warta', 'agenda', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'], item.after || def.defaultAfter)}</select></label>
          <label class="text-xs font-semibold">Urutan modul (0–33)<input type="number" min="0" max="33" step="1" data-public-module-field="order" data-module-id="${esc(def.id)}" value="${Number.isInteger(Number(item.order)) ? Number(item.order) : index}" ${canManage ? '' : 'disabled'} class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-surface-container-lowest px-3" /></label>
          <label class="text-xs font-semibold sm:col-span-2">Judul<input data-public-module-field="title" data-module-id="${esc(def.id)}" maxlength="140" value="${esc(item.title || '')}" ${canManage ? '' : 'disabled'} placeholder="Kosongkan untuk memakai judul modul" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-surface-container-lowest px-3" /></label>
          <label class="text-xs font-semibold sm:col-span-2">Isi<textarea data-public-module-field="body" data-module-id="${esc(def.id)}" maxlength="1200" rows="3" ${canManage ? '' : 'disabled'} class="mt-1 w-full rounded-lg border border-surface-container-high bg-surface-container-lowest p-3" placeholder="Teks singkat untuk situs publik">${esc(item.body || '')}</textarea></label>
          ${def.repeatable ? `<label class="text-xs font-semibold sm:col-span-2">Daftar rekaman (maks. 8)<textarea data-public-module-field="items" data-module-id="${esc(def.id)}" maxlength="24000" rows="4" ${canManage ? '' : 'disabled'} class="mt-1 w-full rounded-lg border border-surface-container-high bg-surface-container-lowest p-3 font-mono text-[11px]" placeholder="Judul | ringkasan | URL foto/video | teks alternatif">${esc(itemText)}</textarea><span class="mt-1 block text-[10px] text-on-surface-variant">Satu rekaman per baris: judul | ringkasan | URL media | teks alternatif. Untuk video, URL media menjadi tombol tontonan.</span></label>` : ''}
          <label class="text-xs font-semibold">Foto (URL HTTPS atau path lokal)<input data-public-module-field="image_url" data-module-id="${esc(def.id)}" maxlength="1000" value="${esc(item.image_url || '')}" ${canManage ? '' : 'disabled'} class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-surface-container-lowest px-3" /></label>
          <label class="text-xs font-semibold">Teks alternatif<input data-public-module-field="image_alt" data-module-id="${esc(def.id)}" maxlength="200" value="${esc(item.image_alt || '')}" ${canManage ? '' : 'disabled'} class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-surface-container-lowest px-3" /></label>
        </div>
      </details>`;
    };
    const groups = [...new Set(catalog.map(item => item.group))];
    return `<section class="rounded-xl border border-surface-container bg-surface-container-low p-3 sm:p-4" aria-labelledby="public-module-editor-title">
          <div><h4 id="public-module-editor-title" class="text-xs font-bold text-primary">Editor Beranda · 34 modul</h4><p class="mt-1 text-[11px] text-on-surface-variant">Atur konten teks/foto, sumber, tata letak dan posisi per modul. Gunakan ulang gambar publik dari pustaka media wilayah. Sumber layanan transaksi tetap tunduk pada aturan modul layanan.</p></div>
      <div class="mt-3 grid gap-2 rounded-lg border border-surface-container-high bg-surface-container-lowest p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <label class="text-xs font-semibold">Pustaka media wilayah · gambar publik
          <select id="public-cms-media-select" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-white px-2" ${canManage ? '' : 'disabled'}><option value="">${cmsMediaLoadedScope === currentSettingsScope ? (mediaOptions ? 'Pilih gambar…' : 'Belum ada gambar publik') : 'Pustaka belum dimuat'}</option>${mediaOptions}</select>
          <span data-public-media-status class="mt-1 block text-[10px] text-on-surface-variant">${cmsMediaLoadedScope === currentSettingsScope ? `${cmsMediaItems.length} gambar aman untuk situs wilayah ini.` : 'Daftar memeriksa folder 06_ASSET_CMS dan hanya mengambil gambar dengan akses publik.'}</span>
        </label>
        <div class="flex flex-wrap gap-2">
          <button id="btn-load-cms-media" type="button" class="min-h-[44px] rounded-lg border border-primary px-3 text-xs font-bold text-primary" ${canManage ? '' : 'disabled'}>${cmsMediaLoadingScope === currentSettingsScope ? 'Memuat…' : 'Muat media'}</button>
          <button id="btn-use-cms-media" type="button" class="min-h-[44px] rounded-lg bg-primary px-3 text-xs font-bold text-white" ${canManage ? '' : 'disabled'}>Pakai di modul</button>
        </div>
        <div class="grid gap-2 rounded-lg border border-surface-container-high bg-surface-container-low p-3 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <label class="text-xs font-semibold">Ganti semua pemakaian aset terpilih dengan
            <select id="public-cms-media-replacement" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-white px-2" ${canManage ? '' : 'disabled'}><option value="">Pilih gambar pengganti…</option>${mediaOptions}</select>
          </label>
          <button id="btn-replace-cms-media-references" type="button" class="min-h-[44px] rounded-lg border border-primary px-3 text-xs font-bold text-primary" ${canManage ? '' : 'disabled'}>Ganti semua pemakaian</button>
          ${isSuperadmin ? '<button id="btn-revoke-cms-media-public" type="button" class="min-h-[44px] rounded-lg border border-rose-700 px-3 text-xs font-bold text-rose-800">Cabut akses publik</button>' : ''}
          <p class="text-[10px] text-on-surface-variant sm:col-span-3">Penggantian mencakup branding, modul aktif/draf, dan konten editorial pada wilayah ini. Pencabutan akses membuat tautan publik lama berhenti berfungsi dan ditolak bila masih ada pemakaian aktif/draf di wilayah mana pun.</p>
        </div>
        <div class="grid gap-2 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <label class="text-xs font-semibold">Modul tujuan<select id="public-cms-media-target" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-white px-2" ${canManage ? '' : 'disabled'}>${catalog.map(def => `<option value="${esc(def.id)}">${esc(def.label)}</option>`).join('')}</select></label>
          <label class="text-xs font-semibold">Penempatan<select id="public-cms-media-mode" class="mt-1 min-h-[44px] w-full rounded-lg border border-surface-container-high bg-white px-2" ${canManage ? '' : 'disabled'}><option value="cover">Foto modul</option><option value="item">Tambah ke daftar foto/agenda</option></select></label>
        </div>
      </div>
      <input type="hidden" id="pub-module-layout" value="${esc(JSON.stringify(ordered.map((def, index) => byId.get(def.id) || { id: def.id, order: index, visible: false, source: 'tenant', layout: 'standard', after: def.defaultAfter, title: '', body: '', image_url: '', image_alt: '' })))}" />
      <div class="mt-3 flex flex-wrap items-center gap-2"><button id="btn-preview-public-modules" type="button" class="min-h-[44px] rounded-lg border border-primary px-4 py-2 text-xs font-bold text-primary">Pratinjau draf di portal</button><span class="text-[11px] text-on-surface-variant">Pratinjau hanya muncul di portal ini dan tidak menerbitkan konten.</span></div>
      <div id="public-module-preview" class="mt-3 grid gap-3" aria-live="polite" aria-label="Pratinjau modul situs publik"></div>
      <section class="mt-4 rounded-xl border border-surface-container-high bg-surface-container-lowest p-3 sm:p-4" aria-label="Audit tautan dan media publik">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div><h4 class="text-sm font-bold text-primary">Audit tautan &amp; media</h4><p class="mt-1 text-[11px] text-on-surface-variant">Memeriksa rute internal, referensi file Drive, dan akses publik. Tautan eksternal ditandai untuk pemeriksaan manual; server tidak mengunjungi URL dari konten.</p></div>
          <button id="btn-audit-public-references" type="button" class="min-h-[44px] shrink-0 rounded-lg bg-primary px-3 text-xs font-bold text-white" ${canManage ? '' : 'disabled'}>${publicHealthAuditBusy ? 'Memeriksa…' : 'Jalankan audit'}</button>
        </div>
        <div id="public-reference-health-results" class="mt-3" aria-live="polite">${publicHealthAuditScope === String(currentSettingsScope) ? renderPublicReferenceHealth() : '<p class="text-xs text-on-surface-variant">Belum ada pemeriksaan untuk wilayah ini.</p>'}</div>
      </section>
      <div class="mt-3 grid gap-3">${groups.map(group => `<details class="rounded-xl border border-surface-container bg-surface-container-lowest"><summary class="min-h-[44px] cursor-pointer px-3 py-3 text-xs font-bold text-primary">${esc(group)} · ${catalog.filter(item => item.group === group).length}</summary><div class="grid gap-2 px-2 pb-2">${ordered.map((def, index) => ({ def, index })).filter(entry => entry.def.group === group).map(entry => makeRow(entry.def, entry.index)).join('')}</div></details>`).join('')}</div>
    </section>`;
  }

  async function loadCmsMediaLibrary(scope) {
    const targetScope = String(scope || currentSettingsScope || 'DPP_PUSAT');
    if (cmsMediaLoadingScope) return;
    cmsMediaLoadingScope = targetScope;
    const button = document.getElementById('btn-load-cms-media');
    const status = document.querySelector('[data-public-media-status]');
    if (button) { button.disabled = true; button.textContent = 'Memuat…'; }
    if (status) status.textContent = 'Memeriksa aset publik di wilayah ini…';
    try {
      const response = await Repo.call('getCmsMediaLibrary', { wilayah_id: targetScope });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Pustaka media tidak dapat dimuat.');
      cmsMediaItems = Array.isArray(response.data?.files) ? response.data.files.filter(file => file && file.wilayah_id === targetScope && /^image\/(?:jpeg|png|webp)$/.test(String(file.mime_type || '')) && /^https:\/\/drive\.google\.com\/uc\?export=view&id=[A-Za-z0-9_-]+$/.test(String(file.url || ''))) : [];
      cmsMediaLoadedScope = targetScope;
      if (targetScope === currentSettingsScope) {
        const select = document.getElementById('public-cms-media-select');
        if (select) select.innerHTML = `<option value="">${cmsMediaItems.length ? 'Pilih gambar…' : 'Belum ada gambar publik'}</option>${cmsMediaItems.map(file => `<option value="${esc(file.file_id)}">${esc(file.name)} · ${esc(file.mime_type)}</option>`).join('')}`;
        const replacement = document.getElementById('public-cms-media-replacement');
        if (replacement) replacement.innerHTML = `<option value="">Pilih gambar pengganti…</option>${cmsMediaItems.map(file => `<option value="${esc(file.file_id)}">${esc(file.name)} · ${esc(file.mime_type)}</option>`).join('')}`;
        if (status) status.textContent = `${cmsMediaItems.length} gambar aman untuk situs wilayah ini.`;
      }
    } catch (err) {
      cmsMediaItems = [];
      cmsMediaLoadedScope = '';
      if (status) status.textContent = err && err.message ? err.message : 'Pustaka media gagal dimuat.';
      App.showToast(err && err.message ? err.message : 'Pustaka media gagal dimuat.', 'error');
    } finally {
      cmsMediaLoadingScope = '';
      if (button) { button.disabled = false; button.textContent = 'Muat media'; }
    }
  }

  function renderPublicReferenceHealth() {
    if (!publicHealthAudit) return '<p class="text-xs text-on-surface-variant">Belum ada pemeriksaan untuk wilayah ini.</p>';
    const issues = Array.isArray(publicHealthAudit.issues) ? publicHealthAudit.issues : [];
    const manualChecks = Array.isArray(publicHealthAudit.manual_checks) ? publicHealthAudit.manual_checks : [];
    const tasks = Array.isArray(publicHealthAudit.tasks) ? publicHealthAudit.tasks : [];
    const taskByKey = new Map(tasks.map(task => [String(task.issue_key || ''), task]));
    return `<div class="grid gap-3">
      <div class="rounded-lg border ${issues.length ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-emerald-200 bg-emerald-50 text-emerald-950'} p-3 text-xs"><strong>${issues.length ? `${issues.length} temuan perlu ditangani` : 'Tidak ada temuan internal'}</strong><span class="ml-1">· ${manualChecks.length} tautan eksternal perlu pemeriksaan manual</span><span class="block mt-1 text-[10px]">Pemeriksaan terakhir: ${esc(publicHealthAudit.checked_at || '-')}</span></div>
      ${issues.length ? `<div class="grid gap-2">${issues.map(issue => {
        const task = taskByKey.get(String(issue.issue_key || ''));
        return `<article class="rounded-lg border border-surface-container-high p-3 text-xs"><div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div class="min-w-0"><strong class="text-on-surface">${esc(issue.title)}</strong><span class="ml-2 rounded bg-surface-container px-2 py-0.5 text-[10px] font-bold">${esc(issue.issue_type)}</span><p class="mt-1 break-all font-mono text-[10px] text-on-surface-variant">${esc(issue.target_ref)}</p><p class="mt-1 text-on-surface-variant">${esc(issue.location)} · ${esc(issue.fix_hint)}</p></div>${task ? `<span class="shrink-0 rounded-full bg-surface-container px-2 py-1 text-[10px] font-bold">${esc(task.status)} · ${esc(task.owner)}</span>` : `<button type="button" data-create-public-health-task="${esc(issue.issue_key)}" class="min-h-[40px] shrink-0 rounded-lg border border-primary px-3 text-[11px] font-bold text-primary">Tugaskan ke saya</button>`}</div></article>`;
      }).join('')}</div>` : ''}
      ${manualChecks.length ? `<details class="rounded-lg border border-surface-container p-3"><summary class="min-h-[40px] cursor-pointer text-xs font-bold text-primary">Tautan eksternal · pemeriksaan manual (${manualChecks.length})</summary><ul class="mt-2 grid gap-2">${manualChecks.map(item => `<li class="rounded border border-surface-container p-2 text-[10px]"><strong>${esc(item.title)}</strong><span class="block break-all font-mono">${esc(item.url)}</span><span>${esc(item.location)} · ${esc(item.reason)}</span></li>`).join('')}</ul></details>` : ''}
      ${tasks.length ? `<div><h5 class="mb-2 text-xs font-bold text-primary">Tugas tindak lanjut</h5><div class="grid gap-2">${tasks.map(task => `<article class="flex flex-col gap-2 rounded-lg border border-surface-container p-3 text-xs sm:flex-row sm:items-center sm:justify-between"><div><strong>${esc(task.title)}</strong><span class="ml-2">${esc(task.status)} · ${esc(task.owner)}</span><span class="block break-all font-mono text-[10px] text-on-surface-variant">${esc(task.target_ref)}</span></div>${task.status === 'OPEN' ? `<button type="button" data-progress-public-health-task="${esc(task.id)}" class="min-h-[40px] rounded-lg border border-primary px-3 text-[11px] font-bold text-primary">Mulai perbaikan</button>` : ''}</article>`).join('')}</div></div>` : ''}
    </div>`;
  }

  async function runPublicReferenceAudit(scope) {
    const targetScope = String(scope || currentSettingsScope || 'DPP_PUSAT');
    if (publicHealthAuditBusy) return;
    publicHealthAuditBusy = true;
    const host = document.getElementById('public-reference-health-results');
    const button = document.getElementById('btn-audit-public-references');
    if (button) { button.disabled = true; button.textContent = 'Memeriksa…'; }
    if (host) host.innerHTML = '<p class="text-xs text-on-surface-variant">Memeriksa rute tenant dan status aset Drive…</p>';
    try {
      const result = await Repo.call('auditPublicReferences', { wilayah_id: targetScope });
      if (!result || !result.ok) throw new Error(result?.error || 'Audit tautan dan media gagal.');
      publicHealthAudit = result.data;
      publicHealthAuditScope = targetScope;
      if (host && targetScope === String(currentSettingsScope)) host.innerHTML = renderPublicReferenceHealth();
    } catch (error) {
      if (host) host.innerHTML = `<p role="alert" class="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">${esc(error?.message || 'Audit tautan dan media gagal.')}</p>`;
      App.showToast(error?.message || 'Audit tautan dan media gagal.', 'error');
    } finally {
      publicHealthAuditBusy = false;
      if (button) { button.disabled = false; button.textContent = 'Jalankan audit'; }
    }
  }

  async function createPublicHealthTask(issueKey) {
    const issue = (publicHealthAudit?.issues || []).find(item => String(item.issue_key) === String(issueKey));
    const currentUser = Auth.getCurrentUser();
    if (!issue || !currentUser?.username) return App.showToast('Temuan audit atau sesi pengurus tidak tersedia.', 'error');
    const result = await Repo.call('savePublicHealthTask', { wilayah_id: currentSettingsScope, issue_key: issue.issue_key, issue_type: issue.issue_type, target_ref: issue.target_ref, title: issue.title, owner: currentUser.username });
    if (!result || !result.ok) return App.showToast(result?.error || 'Tugas gagal dibuat.', 'error');
    App.showToast(result.data?.message || 'Tugas ditetapkan ke akun Anda.');
    await runPublicReferenceAudit(currentSettingsScope);
  }

  async function updatePublicHealthTask(taskId) {
    const currentUser = Auth.getCurrentUser();
    const result = await Repo.call('updatePublicHealthTask', { task_id: taskId, status: 'IN_PROGRESS', owner: currentUser?.username || '' });
    if (!result || !result.ok) return App.showToast(result?.error || 'Tugas gagal diperbarui.', 'error');
    App.showToast(result.data?.message || 'Tugas dimulai.');
    await runPublicReferenceAudit(currentSettingsScope);
  }

  async function replaceCmsMediaReferences() {
    const sourceId = String(document.getElementById('public-cms-media-select')?.value || '');
    const targetId = String(document.getElementById('public-cms-media-replacement')?.value || '');
    if (!sourceId || !targetId || sourceId === targetId) return App.showToast('Pilih aset sumber dan gambar pengganti yang berbeda.', 'warning');
    const button = document.getElementById('btn-replace-cms-media-references');
    if (button) { button.disabled = true; button.textContent = 'Mengganti…'; }
    try {
      const response = await Repo.call('replaceCmsMediaReferences', { wilayah_id: currentSettingsScope, source_file_id: sourceId, target_file_id: targetId });
      if (!response || !response.ok) throw new Error(response?.error || 'Penggantian aset gagal.');
      await loadCmsMediaLibrary(currentSettingsScope);
      const source = cmsMediaItems.find(file => file.file_id === sourceId);
      const status = document.querySelector('[data-public-media-status]');
      if (status) status.textContent = `${response.data.changed_settings} pengaturan modul dan ${response.data.changed_editorial} konten editorial diperbarui. Periksa pratinjau lalu simpan/publikasikan draf bila diperlukan.`;
      App.showToast(response.data?.message || 'Pemakaian aset diganti.');
    } catch (error) {
      App.showToast(error?.message || 'Penggantian aset gagal.', 'error');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Ganti semua pemakaian'; }
    }
  }

  async function revokeCmsMediaPublicAccess() {
    const fileId = String(document.getElementById('public-cms-media-select')?.value || '');
    if (!fileId) return App.showToast('Pilih aset yang akan dicabut akses publiknya.', 'warning');
    const file = cmsMediaItems.find(item => item.file_id === fileId);
    if (Number(file?.usage_count) > 0) return App.showToast('Ganti semua pemakaian terkontrol aset ini terlebih dahulu.', 'warning');
    const button = document.getElementById('btn-revoke-cms-media-public');
    if (button) { button.disabled = true; button.textContent = 'Memeriksa…'; }
    try {
      const response = await Repo.call('revokeCmsMediaPublicAccess', { wilayah_id: currentSettingsScope, file_id: fileId });
      if (!response || !response.ok) {
        const count = Number(response?.data?.usage_count) || 0;
        throw new Error(count ? `Aset masih dipakai ${count} kali di data terkendali. Ganti pemakaian tersebut dahulu.` : (response?.error || 'Pencabutan akses gagal.'));
      }
      await loadCmsMediaLibrary(currentSettingsScope);
      App.showToast(response.data?.message || 'Akses publik aset dicabut.');
    } catch (error) {
      App.showToast(error?.message || 'Pencabutan akses gagal.', 'error');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Cabut akses publik'; }
    }
  }

  function useCmsMediaInModule() {
    const select = document.getElementById('public-cms-media-select');
    const target = document.getElementById('public-cms-media-target');
    const mode = document.getElementById('public-cms-media-mode');
    const file = cmsMediaItems.find(item => String(item.file_id) === String(select?.value || '') && String(item.wilayah_id) === String(currentSettingsScope || 'DPP_PUSAT'));
    const moduleId = String(target?.value || '');
    const moduleRow = document.querySelector(`[data-public-module-row="${CSS.escape(moduleId)}"]`);
    if (!file || !moduleRow) { App.showToast('Muat lalu pilih gambar dan modul tujuan.', 'error'); return; }
    const title = String(file.name || 'Foto kegiatan').replace(/\.[^.]+$/, '').replace(/[|\r\n]/g, ' ').trim().slice(0, 120) || 'Foto kegiatan';
    if (mode?.value === 'item') {
      const input = moduleRow.querySelector(`[data-public-module-field="items"][data-module-id="${CSS.escape(moduleId)}"]`);
      if (!input) { App.showToast('Modul tujuan tidak menerima daftar rekaman.', 'error'); return; }
      const rows = String(input.value || '').split(/\r?\n/).filter(Boolean);
      if (rows.length >= 8) { App.showToast('Daftar modul sudah mencapai batas 8 rekaman.', 'error'); return; }
      rows.push(`${title} | | ${file.url} | ${title}`);
      input.value = rows.join('\n');
    } else {
      const input = moduleRow.querySelector(`[data-public-module-field="image_url"][data-module-id="${CSS.escape(moduleId)}"]`);
      const alt = moduleRow.querySelector(`[data-public-module-field="image_alt"][data-module-id="${CSS.escape(moduleId)}"]`);
      if (!input) { App.showToast('Foto modul tidak tersedia pada modul tujuan.', 'error'); return; }
      input.value = file.url;
      if (alt && !alt.value.trim()) alt.value = title;
    }
    App.showToast(`Media dipasang pada modul ${moduleId}. Simpan kontrol publik untuk menyimpan draf.`);
  }

  function previewPublicModules() {
    const host = document.getElementById('public-module-preview');
    if (!host) return;
    const catalog = Array.isArray(window.PublicModuleCatalog) ? window.PublicModuleCatalog : [];
    const definitions = new Map(catalog.map(item => [item.id, item]));
    const modules = collectPublicControlsForm().module_layout
      .filter(item => item && item.visible && definitions.has(item.id))
      .sort((a, b) => Number(a.order) - Number(b.order));
    host.replaceChildren();
    if (!modules.length) {
      const empty = document.createElement('p');
      empty.className = 'rounded-xl border border-dashed border-surface-container-high bg-surface-container-lowest p-4 text-xs text-on-surface-variant';
      empty.textContent = 'Belum ada modul yang diaktifkan untuk pratinjau.';
      host.appendChild(empty);
      return;
    }
    modules.forEach(item => {
      const definition = definitions.get(item.id);
      const card = document.createElement('article');
      const layoutClass = item.layout === 'feature' ? 'border-l-4 border-primary' : item.layout === 'list' ? 'flex flex-col' : '';
      card.className = `rounded-xl border border-surface-container-high bg-surface-container-lowest p-4 ${layoutClass}`;
      card.dataset.previewModule = item.id;
      const heading = document.createElement('h3');
      heading.className = 'font-bold text-primary';
      heading.textContent = String(item.title || definition.label || 'Informasi APII');
      const body = document.createElement('p');
      body.className = 'mt-2 whitespace-pre-wrap text-sm text-on-surface-variant';
      body.textContent = String(item.body || 'Belum ada isi untuk modul ini.');
      card.append(heading, body);
      const imageUrl = String(item.image_url || '').trim();
      const isLocalSafe = /^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(imageUrl) && !/(^|\/)\.\.(?:\/|$)/.test(imageUrl) && !imageUrl.startsWith('//');
      let isHttpsSafe = false;
      try {
        const parsed = new URL(imageUrl);
        isHttpsSafe = parsed.protocol === 'https:' && !parsed.username && !parsed.password;
      } catch (_error) {}
      if (imageUrl && (isLocalSafe || isHttpsSafe)) {
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = String(item.image_alt || item.title || definition.label || 'Foto modul');
        image.loading = 'lazy';
        image.className = 'mt-3 max-h-64 w-full rounded-lg object-cover';
        card.prepend(image);
      }
      (Array.isArray(item.items) ? item.items : []).forEach(entry => {
        const entryCard = document.createElement('div');
        entryCard.className = 'mt-3 rounded-lg border border-surface-container-high p-3';
        const entryHeading = document.createElement('h4');
        entryHeading.className = 'font-semibold text-on-surface';
        entryHeading.textContent = String(entry.title || 'Rekaman');
        entryCard.appendChild(entryHeading);
        if (entry.body) {
          const entryBody = document.createElement('p');
          entryBody.className = 'mt-1 whitespace-pre-wrap text-sm text-on-surface-variant';
          entryBody.textContent = String(entry.body);
          entryCard.appendChild(entryBody);
        }
        const mediaUrl = String(entry.media_url || '').trim();
        let mediaSafe = /^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(mediaUrl) && !/(^|\/)\.\.(?:\/|$)/.test(mediaUrl) && !mediaUrl.startsWith('//');
        try { const parsed = new URL(mediaUrl); mediaSafe = mediaSafe || (parsed.protocol === 'https:' && !parsed.username && !parsed.password); } catch (_error) {}
        if (mediaUrl && mediaSafe && item.id === 'galeri_video') {
          const link = document.createElement('a');
          link.href = mediaUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.className = 'mt-2 inline-flex min-h-[44px] items-center font-semibold text-primary underline';
          link.textContent = 'Tonton video';
          entryCard.appendChild(link);
        } else if (mediaUrl && mediaSafe) {
          const previewImage = document.createElement('img');
          previewImage.src = mediaUrl;
          previewImage.alt = String(entry.image_alt || entry.title || 'Foto rekaman');
          previewImage.loading = 'lazy';
          previewImage.className = 'mt-2 max-h-48 w-full rounded-lg object-cover';
          entryCard.appendChild(previewImage);
        }
        card.appendChild(entryCard);
      });
      host.appendChild(card);
    });
  }

  function renderPublicControlsCard(isSuperadmin, scope) {
    const currentUser = Auth.getCurrentUser();
    const canSubmitBrandDraft = Boolean(currentUser && currentUser.role === 'ketua_divisi' && String(currentUser.divisi || '').toLowerCase() === 'humas');
    const canManagePublicFeatures = Boolean(isSuperadmin || canSubmitBrandDraft);
    const audits = State.getSettingsAudit();
    const moduleHistory = audits.map((audit, index) => ({ audit, index })).filter(item => item.audit.key === 'PUBLIC_MODULE_LAYOUT' && String(item.audit.wilayahId || 'DPP_PUSAT') === String(scope || 'DPP_PUSAT')).slice(0, 5);
    const pc = (typeof State !== 'undefined' && typeof State.getPublicControls === 'function')
      ? State.getPublicControls(scope)
      : {
          show_verifikasi: false,
          show_profil: true,
          show_warta: true,
          show_agenda: true,
          show_infaq: true,
          show_donasi: true,
          show_transparansi: true,
          show_daftar: true,
          show_peta: true,
          show_konsultasi: true,
          show_advokasi: true,
          show_kontak: true,
          kta_status: 'BUKA',
          kta_message: '',
          site_status: 'ACTIVE',
          site_status_message: '',
          section_copy: {},
          branding: { logo_url: '', logo_dark_url: '', favicon_url: '', primary_color: '#155C39', secondary_color: '#0F4A2E', accent_color: '#C7A34A', surface_color: '#FAFAF7', font_family: 'Jost' }
        };
    const sc = pc.section_copy || {};
    const brandingDraft = pc.branding_draft || {};
    const hasBrandingDraft = Boolean(brandingDraft.logo_url || brandingDraft.logo_dark_url || brandingDraft.favicon_url || brandingDraft.primary_color || brandingDraft.secondary_color || brandingDraft.accent_color || brandingDraft.surface_color);
    const branding = canSubmitBrandDraft && hasBrandingDraft ? brandingDraft : (pc.branding || {});
    const brandingHistory = audits.map((audit, index) => ({ audit, index }))
      .filter(item => item.audit.key === 'PUBLIC_BRANDING' && String(item.audit.wilayahId || 'DPP_PUSAT') === String(scope || 'DPP_PUSAT'))
      .slice(0, 5);
    const ktaOptions = [
      { code: 'BUKA', label: 'Buka (Aktif)' },
      { code: 'PENDING', label: 'Pending (Ditunda)' },
      { code: 'TUTUP', label: 'Tutup' }
    ];
    const toggleItems = [
      { id: 'pub-toggle-profil', key: 'show_profil', label: 'Profil Ringkas Yayasan' },
      { id: 'pub-toggle-peta', key: 'show_peta', label: 'Peta Dakwah & Sebaran DPW' },
      { id: 'pub-toggle-warta', key: 'show_warta', label: 'Warta & Maklumat' },
      { id: 'pub-toggle-agenda', key: 'show_agenda', label: 'Agenda & RSVP' },
      { id: 'pub-toggle-donasi', key: 'show_donasi', label: 'Donasi Program, Infaq & Wakaf', description: 'Mengatur program donasi dan alur penyaluran dana.' },
      { id: 'pub-toggle-transparansi', key: 'show_transparansi', label: 'Transparansi Kas & Kwitansi', description: 'Mengatur ringkasan saldo kas dan bukti transaksi.' },
      { id: 'pub-toggle-daftar', key: 'show_daftar', label: 'Bagian Pendaftaran KTA', description: 'Jika dimatikan, formulir disembunyikan dan pengajuan baru ditolak meski statusnya Buka.' },
      { id: 'pub-toggle-konsultasi', key: 'show_konsultasi', label: 'Konsultasi Akidah & Syariah' },
      { id: 'pub-toggle-advokasi', key: 'show_advokasi', label: 'Layanan Advokasi LBH' },
      { id: 'pub-toggle-verifikasi', key: 'show_verifikasi', label: 'Cek Surat & KTA (Verifikasi)' },
      { id: 'pub-toggle-kontak', key: 'show_kontak', label: 'Kontak Resmi' }
    ];
    const headingInputs = [
      { id: 'pub-copy-profil-heading', key: 'profil_heading', label: 'Judul Bagian Profil' },
      { id: 'pub-copy-peta-heading', key: 'peta_heading', label: 'Judul Bagian Peta Dakwah' },
      { id: 'pub-copy-warta-heading', key: 'warta_heading', label: 'Judul Bagian Warta' },
      { id: 'pub-copy-agenda-heading', key: 'agenda_heading', label: 'Judul Bagian Agenda' },
      { id: 'pub-copy-infaq-heading', key: 'infaq_heading', label: 'Judul Bagian Infaq & Kas' },
      { id: 'pub-copy-daftar-heading', key: 'daftar_heading', label: 'Judul Bagian Daftar KTA' },
      { id: 'pub-copy-konsultasi-heading', key: 'konsultasi_heading', label: 'Judul Bagian Konsultasi' },
      { id: 'pub-copy-advokasi-heading', key: 'advokasi_heading', label: 'Judul Bagian Advokasi' },
      { id: 'pub-copy-verifikasi-heading', key: 'verifikasi_heading', label: 'Judul Bagian Verifikasi' },
      { id: 'pub-copy-kontak-heading', key: 'kontak_heading', label: 'Judul Bagian Kontak' }
    ];

    return `
      <form id="form-public-portal-controls" class="p-4 sm:p-5 rounded-2xl bg-surface-container-lowest border-2 border-[#B8A586] shadow-sm flex flex-col gap-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-container pb-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">public</span>
              <h3 class="font-display font-bold text-sm text-primary">Kontrol Tampilan &amp; Fitur Website Publik</h3>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Atur situs publik ${esc(scope || 'DPP_PUSAT')}. Pengaturan DPW mengikuti DPP sampai diganti.</p>
          </div>
          ${canManagePublicFeatures ? `
            <button type="button" id="btn-save-public-controls" class="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center justify-center gap-1.5 shrink-0 transition-all">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">save</span>
              <span>${isSuperadmin ? 'Simpan Kontrol Publik' : 'Simpan Fitur Wilayah'}</span>
            </button>
          ` : canSubmitBrandDraft ? `
            <div class="flex flex-wrap gap-2"><button type="button" id="btn-save-public-section-order" class="min-h-[44px] px-3 py-2 rounded-xl border border-primary text-primary font-bold text-xs inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">swap_vert</span><span>Simpan urutan bagian</span></button><button type="button" id="btn-submit-branding-draft" class="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center justify-center gap-1.5 shrink-0 transition-all"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">send</span><span>Kirim Draf Identitas</span></button></div>
          ` : ''}
        </div>

        <!-- (a) Status Daftar KTA -->
        <div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container flex flex-col gap-3">
          ${isSuperadmin ? `
            <div class="border-b border-surface-container pb-3 mb-1">
              <label for="pub-ctrl-site-status" class="block text-xs font-bold text-primary">Status situs wilayah</label>
              <p class="text-[11px] text-on-surface-variant mt-0.5">Kontrol situs penuh untuk status persiapan, pemeliharaan, atau pembekuan. Seluruh konten, formulir, dan instruksi pembayaran publik disembunyikan serta endpoint pengiriman ditolak.</p>
              <select id="pub-ctrl-site-status" class="mt-2 w-full min-h-[44px] px-3 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs">
                <option value="ACTIVE" ${(pc.site_status || 'ACTIVE') === 'ACTIVE' ? 'selected' : ''}>Aktif</option>
                <option value="PREPARATION" ${pc.site_status === 'PREPARATION' ? 'selected' : ''}>Persiapan</option>
                <option value="MAINTENANCE" ${pc.site_status === 'MAINTENANCE' ? 'selected' : ''}>Pemeliharaan</option>
                <option value="FROZEN" ${pc.site_status === 'FROZEN' ? 'selected' : ''}>Dibekukan</option>
              </select>
              <label for="pub-ctrl-site-status-message" class="block text-[11px] font-bold text-on-surface mt-2 mb-1">Pesan untuk pengunjung</label>
              <input type="text" id="pub-ctrl-site-status-message" maxlength="240" value="${esc(pc.site_status_message || '')}" placeholder="Contoh: Situs sedang diperbarui. Silakan kembali nanti." class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
            </div>
          ` : ''}
          <div>
            <span class="block text-xs font-bold text-primary">1. Status Pendaftaran KTA Publik</span>
            <span class="text-[11px] text-on-surface-variant">Pilih apakah formulir daftar KTA terbuka, ditunda sementara, atau ditutup.</span>
          </div>
          <input type="hidden" id="pub-ctrl-kta-status" value="${esc(pc.kta_status || 'BUKA')}" />
          <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Status Pendaftaran KTA Publik">
            ${ktaOptions.map(opt => {
              const isSelected = (pc.kta_status || 'BUKA') === opt.code;
              let cls = 'min-h-[44px] px-4 py-2 text-xs font-semibold border border-[#1F2937] bg-[#FFFFFF] hover:bg-[#F3F5F3] text-[#1F2937] transition-colors';
              if (isSelected) {
                cls = opt.code === 'BUKA'
                  ? 'min-h-[44px] px-4 py-2 text-xs font-bold border-2 border-[#1E6B2E] bg-[#143D17] text-[#FFFFFF] shadow-btn transition-colors'
                  : (opt.code === 'PENDING'
                    ? 'min-h-[44px] px-4 py-2 text-xs font-bold border-2 border-[#D9E2DC] bg-[#7A4B12] text-[#FFFFFF] shadow-btn transition-colors'
                    : 'min-h-[44px] px-4 py-2 text-xs font-bold border-2 border-[#B3261E] bg-[#9A2121] text-[#FFFFFF] shadow-btn transition-colors');
              }
              return `
                <button type="button" role="radio" aria-checked="${isSelected ? 'true' : 'false'}" data-pub-kta-status="${opt.code}" ${isSuperadmin ? '' : 'disabled'} class="${cls}">
                  ${esc(opt.label)}
                </button>
              `;
            }).join('')}
          </div>
          <div id="pub-ctrl-kta-message-wrap" class="${(pc.kta_status || 'BUKA') === 'BUKA' ? 'hidden' : ''}">
            <label for="pub-ctrl-kta-message" class="block text-[11px] font-bold text-on-surface mb-1">Pesan Pemberitahuan (Untuk Status Pending / Tutup)</label>
            <input type="text" id="pub-ctrl-kta-message" value="${esc(pc.kta_message || '')}" ${isSuperadmin ? '' : 'disabled'} placeholder="Contoh: Pendaftaran KTA sedang ditunda sementara hingga rapat kerja selesai." class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
          </div>
        </div>

        <div class="p-3.5 rounded-xl bg-surface-container-low border border-surface-container flex flex-col gap-3">
          <div>
            <span class="block text-xs font-bold text-primary">Identitas visual situs wilayah</span>
            <span class="text-[11px] text-on-surface-variant">Logo dan palet situs publik. Kosongkan logo DPW untuk mengikuti logo DPP. Gunakan URL HTTPS atau path lokal aman.</span>
          </div>
          ${hasBrandingDraft ? `
            <div class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <strong>Draf identitas menunggu tinjauan.</strong> Tema aktif tetap digunakan sampai Superadmin menyetujuinya.
              ${isSuperadmin ? `<div class="mt-2 flex flex-wrap gap-2"><button type="button" id="btn-approve-public-branding" class="min-h-[40px] px-3 rounded-lg bg-emerald-800 text-white font-bold">Setujui dan terapkan</button><button type="button" id="btn-reject-public-branding" class="min-h-[40px] px-3 rounded-lg border border-amber-700 font-bold">Hapus draf</button></div>` : ''}
            </div>
          ` : ''}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="sm:col-span-2">
              <label for="pub-brand-logo-url" class="block text-[11px] font-bold text-on-surface mb-1">URL logo publik</label>
              <input type="text" inputmode="url" id="pub-brand-logo-url" value="${esc(branding.logo_url || '')}" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} placeholder="https://... atau ./media/logo-dpw.png" maxlength="1000" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
              <label for="pub-brand-favicon-url" class="block text-[11px] font-bold text-on-surface mb-1 mt-3">URL favicon wilayah</label>
              <input type="text" inputmode="url" id="pub-brand-favicon-url" value="${esc(branding.favicon_url || '')}" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} placeholder="HTTPS atau path lokal; kosong untuk memakai logo" maxlength="1000" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
              <label for="pub-brand-logo-dark-url" class="block text-[11px] font-bold text-on-surface mb-1 mt-3">URL logo untuk latar gelap</label>
              <input type="text" inputmode="url" id="pub-brand-logo-dark-url" value="${esc(branding.logo_dark_url || '')}" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} placeholder="HTTPS atau path lokal; digunakan pada bidang gelap" maxlength="1000" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
              <label for="pub-brand-logo-dark-file" class="mt-2 min-h-[44px] px-3 py-2 rounded-xl bg-secondary text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${isSuperadmin || canSubmitBrandDraft ? '' : 'opacity-50 pointer-events-none'}"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">upload</span><span>Unggah logo latar gelap</span><input type="file" id="pub-brand-logo-dark-file" accept="image/png,image/jpeg,image/webp" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} class="sr-only" /></label>
              <div class="mt-2 flex flex-wrap items-center gap-2">
                <label for="pub-brand-logo-file" class="min-h-[44px] px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${isSuperadmin || canSubmitBrandDraft ? '' : 'opacity-50 pointer-events-none'}">
                  <span class="material-symbols-outlined text-[16px]" aria-hidden="true">upload</span><span>Pilih dan unggah logo</span>
                  <input type="file" id="pub-brand-logo-file" accept="image/png,image/jpeg,image/webp" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} class="sr-only" />
                </label>
                <span class="text-[10px] text-on-surface-variant">PNG, JPEG, WebP; dioptimasi hingga maksimal 500 KB dan disimpan sebagai aset publik wilayah.</span>
              </div>
              <div class="mt-3 p-3 rounded-xl border border-surface-container bg-surface-container-lowest">
                <label for="pub-brand-hero-url" class="block text-[11px] font-bold text-on-surface mb-1">URL foto hero beranda (opsional)</label>
                <input type="text" inputmode="url" id="pub-brand-hero-url" value="${esc(branding.hero_image_url || '')}" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} placeholder="Kosongkan untuk placeholder bawaan, atau unggah foto kegiatan" maxlength="1000" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
                <label for="pub-brand-hero-alt" class="block text-[11px] font-bold text-on-surface mb-1 mt-2">Keterangan foto hero (alt)</label>
                <input type="text" id="pub-brand-hero-alt" value="${esc(branding.hero_image_alt || '')}" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} placeholder="Contoh: Kajian dan diskusi ilmiah APII" maxlength="200" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
                <div class="mt-2 flex flex-wrap items-center gap-2">
                  <label for="pub-brand-hero-file" class="min-h-[44px] px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${isSuperadmin || canSubmitBrandDraft ? '' : 'opacity-50 pointer-events-none'}">
                    <span class="material-symbols-outlined text-[16px]" aria-hidden="true">photo_camera</span><span>Unggah foto hero beranda</span>
                    <input type="file" id="pub-brand-hero-file" accept="image/png,image/jpeg,image/webp" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} class="sr-only" />
                  </label>
                  <span class="text-[10px] text-on-surface-variant">PNG, JPEG, WebP; rasio ideal 3:2, maks. 500 KB setelah optimasi. Tampil di slot hero beranda.</span>
                </div>
                <img id="pub-brand-hero-preview" src="${esc(/^(https:\/\/|\.\/|\/(?!\/))/i.test(String(branding.hero_image_url || '').trim()) ? branding.hero_image_url : '')}" alt="${esc(branding.hero_image_alt || 'Pratinjau foto hero beranda')}" class="mt-2 w-full max-w-sm aspect-[3/2] rounded-lg border border-surface-container object-cover ${/^(https:\/\/|\.\/|\/(?!\/))/i.test(String(branding.hero_image_url || '').trim()) ? '' : 'hidden'}" />
              </div>
              <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div class="rounded-xl border border-surface-container bg-surface-container-lowest p-3"><span class="block text-[10px] font-bold text-on-surface-variant mb-2">Pratinjau situs publik</span><div id="pub-brand-preview-shell" class="min-h-[64px] rounded-lg px-3 py-2 flex items-center gap-2" style="background:${esc(/^#[0-9a-f]{6}$/i.test(branding.primary_color || '') ? branding.primary_color : '#155C39')};color:#ffffff"><img id="pub-brand-preview" src="${esc(/^(https:\/\/|\.\/|\/(?!\/))/i.test(String(branding.logo_url || '').trim()) ? branding.logo_url : './logo_apii.png')}" alt="Pratinjau logo tenant" class="h-10 w-12 rounded bg-white object-contain p-1" /><strong class="text-xs">${esc(scope || 'Tenant')}</strong><span class="ml-auto rounded-full px-2 py-1 text-[10px] font-bold" style="background:${esc(/^#[0-9a-f]{6}$/i.test(branding.accent_color || '') ? branding.accent_color : '#C7A34A')};color:#1F2937">Beranda</span></div></div>
                <div class="rounded-xl border border-surface-container bg-surface-container-lowest p-3"><span class="block text-[10px] font-bold text-on-surface-variant mb-2">Pratinjau Portal Pengurus</span><div id="pub-brand-portal-preview" class="min-h-[64px] rounded-lg border px-3 py-2 flex items-center gap-2" style="background:${esc(/^#[0-9a-f]{6}$/i.test(branding.surface_color || '') ? branding.surface_color : '#FAFAF7')};border-color:${esc(/^#[0-9a-f]{6}$/i.test(branding.accent_color || '') ? branding.accent_color : '#C7A34A')};color:${esc(/^#[0-9a-f]{6}$/i.test(branding.primary_color || '') ? branding.primary_color : '#155C39')}"><img src="${esc(/^(https:\/\/|\.\/|\/(?!\/))/i.test(String(branding.logo_url || '').trim()) ? branding.logo_url : './logo_apii.png')}" alt="Pratinjau logo portal" class="h-10 w-12 rounded bg-white object-contain p-1" /><strong class="text-xs">Portal ${esc(scope || 'Tenant')}</strong><span class="ml-auto rounded px-2 py-1 text-[10px] font-bold" style="background:${esc(/^#[0-9a-f]{6}$/i.test(branding.primary_color || '') ? branding.primary_color : '#155C39')};color:#fff">Menu</span></div></div>
              </div>
            </div>
            ${[
              { id: 'pub-brand-primary', key: 'primary_color', label: 'Warna utama', fallback: '#155C39' },
              { id: 'pub-brand-secondary', key: 'secondary_color', label: 'Warna sekunder', fallback: '#0F4A2E' },
              { id: 'pub-brand-accent', key: 'accent_color', label: 'Warna aksen', fallback: '#C7A34A' },
              { id: 'pub-brand-surface', key: 'surface_color', label: 'Warna bidang', fallback: '#FAFAF7' }
            ].map(item => `
              <label for="${item.id}" class="flex items-center gap-3 p-2.5 rounded-xl border border-surface-container bg-surface-container-lowest cursor-pointer">
                <input type="color" id="${item.id}" value="${esc(branding[item.key] || item.fallback)}" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} class="h-11 w-12 p-1 rounded-lg border border-surface-container-high bg-white" />
                <span class="min-w-0"><span class="block text-[11px] font-bold text-on-surface">${esc(item.label)}</span><span class="text-[10px] text-on-surface-variant">${esc(branding[item.key] || item.fallback)}</span></span>
              </label>
            `).join('')}
            <label for="pub-brand-font-family" class="block p-2.5 rounded-xl border border-surface-container bg-surface-container-lowest text-[11px] font-bold text-on-surface">Tipografi situs dan portal
              <select id="pub-brand-font-family" ${isSuperadmin || canSubmitBrandDraft ? '' : 'disabled'} class="mt-1 w-full min-h-[44px] px-3 rounded-lg border border-surface-container-high bg-white text-xs"><option value="Jost" ${(branding.font_family || 'Jost') === 'Jost' ? 'selected' : ''}>Jost · Sans</option><option value="Source Serif 4" ${branding.font_family === 'Source Serif 4' ? 'selected' : ''}>Source Serif 4 · Serif</option></select>
            </label>
          </div>
          <div id="pub-brand-contrast-status" role="status" aria-live="polite" class="p-3 rounded-xl border border-surface-container text-[11px]"></div>
          ${brandingHistory.length ? `
            <div class="rounded-xl border border-surface-container bg-surface-container-lowest p-3">
              <span class="block text-[11px] font-bold text-on-surface mb-2">Versi identitas sebelumnya</span>
              <div class="flex flex-col gap-1.5">
                ${brandingHistory.map(item => `
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-surface-container pt-2 text-[10px]">
                    <span class="text-on-surface-variant">${esc(item.audit.changedBy)} · ${esc(App.util.formatTanggalDisplay(item.audit.timestamp))}</span>
                    ${isSuperadmin ? `<button type="button" data-restore-public-branding="${item.index}" class="min-h-[40px] px-3 rounded-lg border border-surface-container-high text-primary font-bold">Pulihkan versi sebelumnya</button>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- (b) Toggle Bagian Halaman Publik -->
        <div class="flex flex-col gap-2">
          <div>
            <span class="block text-xs font-bold text-primary">2. Bagian Halaman Publik yang Ditampilkan</span>
            <span class="text-[11px] text-on-surface-variant">Cek Surat &amp; KTA (Verifikasi) nonaktif secara bawaan.</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            ${toggleItems.map(item => {
              const checked = Boolean(pc[item.key]);
              return `
                <label for="${item.id}" class="min-h-[48px] px-3 py-2 rounded-xl border border-surface-container-high bg-surface-container-low hover:bg-surface-container cursor-pointer flex items-center justify-between gap-2 transition-colors">
                  <div class="min-w-0 flex-1">
                    <span class="block text-xs font-semibold text-on-surface leading-snug">${esc(item.label)}</span>
                    ${item.description ? '<span class="block text-[10px] text-on-surface-variant leading-snug mt-0.5">' + esc(item.description) + '</span>' : ''}
                    <span data-pub-toggle-state="${item.key}" class="${checked ? 'text-[10px] font-mono font-bold px-2 py-0.5 rounded-[3px] bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E] inline-block mt-1' : 'text-[10px] font-mono font-bold px-2 py-0.5 rounded-[3px] bg-[#F3F5F3] text-[#4B5563] border border-[#D9E2DC] inline-block mt-1'}">${checked ? 'Tampil' : 'Tersembunyi'}</span>
                  </div>
                  <span class="relative inline-flex items-center shrink-0">
                    <input type="checkbox" id="${item.id}" data-pub-toggle="${item.key}" ${checked ? 'checked' : ''} ${canManagePublicFeatures ? '' : 'disabled'} class="sr-only peer" />
                    <span class="w-11 h-6 rounded-full border-2 border-[#1F2937] bg-[#D9E2DC] peer-checked:bg-[#1F2937] transition-colors relative after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-[#FFFFFF] after:border after:border-[#1F2937]/30 after:transition-transform peer-checked:after:translate-x-5"></span>
                  </span>
                </label>
              `;
            }).join('')}
          </div>
        </div>

        <!-- (c) Teks Pengumuman & Judul Bagian -->
        ${isSuperadmin || canSubmitBrandDraft ? `
          <div class="flex flex-col gap-2 pt-3 border-t border-surface-container">
            <span class="block text-xs font-bold text-primary">Urutan bagian beranda</span>
            <span class="text-[11px] text-on-surface-variant">Susun bagian situs dengan tombol naik/turun. Perubahan berlaku untuk tenant ${esc(scope || 'DPP_PUSAT')} setelah disimpan.</span>
            <input type="hidden" id="pub-section-order" value="${esc(JSON.stringify(pc.section_order || ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak']))}" />
            <ol id="public-section-order-list" class="grid gap-2">
              ${(pc.section_order || ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak']).map((key, index, order) => {
                const labels = { beranda: 'Beranda & profil', warta: 'Warta & agenda', infaq: 'Donasi & transparansi', daftar: 'Pendaftaran KTA', layanan: 'Layanan umat', verifikasi: 'Verifikasi', kontak: 'Kontak & privasi' };
                return `<li data-public-section-row="${esc(key)}" style="order:${index}" class="flex items-center gap-2 rounded-lg border border-surface-container bg-surface-container-lowest px-3 py-2"><span data-public-section-position class="w-6 text-xs font-bold text-primary">${index + 1}</span><span class="flex-1 text-xs font-semibold text-on-surface">${esc(labels[key] || key)}</span><button type="button" aria-label="Naikkan ${esc(labels[key] || key)}" data-public-section-index="${index}" data-public-section-move="-1" ${index === 0 ? 'disabled' : ''} class="min-h-[40px] min-w-[40px] rounded-lg border border-surface-container-high text-primary disabled:opacity-40">↑</button><button type="button" aria-label="Turunkan ${esc(labels[key] || key)}" data-public-section-index="${index}" data-public-section-move="1" ${index === order.length - 1 ? 'disabled' : ''} class="min-h-[40px] min-w-[40px] rounded-lg border border-surface-container-high text-primary disabled:opacity-40">↓</button></li>`;
              }).join('')}
            </ol>
          </div>
        ` : ''}

        ${canManagePublicFeatures ? renderPublicModuleEditor(pc, true, isSuperadmin) : ''}
        ${Array.isArray(pc.module_layout_draft) && pc.module_layout_draft.length === 34 ? `<div class="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"><strong>Draf modul menunggu tinjauan.</strong> Versi aktif tetap digunakan sampai disetujui.${isSuperadmin ? `<div class="mt-2 flex flex-wrap gap-2"><button type="button" id="btn-approve-public-modules" class="min-h-[40px] px-3 rounded-lg bg-emerald-800 text-white font-bold">Setujui dan terbitkan</button><button type="button" id="btn-reject-public-modules" class="min-h-[40px] px-3 rounded-lg border border-amber-700 font-bold">Hapus draf</button></div>` : ''}</div>` : ''}
        ${isSuperadmin && moduleHistory.length ? `<div class="rounded-xl border border-surface-container bg-surface-container-lowest p-3"><span class="block text-[11px] font-bold text-on-surface mb-2">Riwayat versi modul ${esc(scope || 'DPP_PUSAT')}</span><div class="flex flex-col gap-1.5">${moduleHistory.map(item => `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-surface-container pt-2 text-[10px]"><span class="text-on-surface-variant">${esc(item.audit.changedBy)} · ${esc(App.util.formatTanggalDisplay(item.audit.timestamp))}</span><button type="button" data-restore-public-modules="${item.index}" class="min-h-[40px] px-3 rounded-lg border border-surface-container-high text-primary font-bold">Pulihkan versi sebelumnya</button></div>`).join('')}</div></div>` : ''}

        <!-- (c) Teks Pengumuman & Judul Bagian -->
        <div class="flex flex-col gap-3 pt-1 border-t border-surface-container">
          <span class="block text-xs font-bold text-primary">3. Teks Pengumuman &amp; Judul Halaman Publik</span>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label for="pub-copy-ticker" class="block text-[11px] font-bold text-on-surface mb-1">Teks Pengumuman Berjalan (Ticker)</label>
              <input type="text" id="pub-copy-ticker" value="${esc(sc.ticker || '')}" ${isSuperadmin ? '' : 'disabled'} placeholder="Kosongkan untuk pakai pengumuman bawaan" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-low border border-surface-container-high text-xs" />
            </div>
            <div>
              <label for="pub-copy-hero-title" class="block text-[11px] font-bold text-on-surface mb-1">Judul Utama Beranda</label>
              <input type="text" id="pub-copy-hero-title" value="${esc(sc.hero_title || '')}" ${isSuperadmin ? '' : 'disabled'} placeholder="Kosongkan untuk pakai judul bawaan" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface-container-low border border-surface-container-high text-xs" />
            </div>
          </div>
          <div>
            <label for="pub-copy-hero-subtitle" class="block text-[11px] font-bold text-on-surface mb-1">Subjudul Beranda</label>
            <textarea id="pub-copy-hero-subtitle" rows="2" ${isSuperadmin ? '' : 'disabled'} placeholder="Kosongkan untuk pakai deskripsi bawaan" class="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">${esc(sc.hero_subtitle || '')}</textarea>
          </div>
          <details class="p-3 rounded-xl bg-surface-container-low border border-surface-container">
            <summary class="cursor-pointer min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline select-none">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
              <span>Ubah Judul Tiap Bagian (Opsional)</span>
            </summary>
            <div class="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${headingInputs.map(h => `
                <div>
                  <label for="${h.id}" class="block text-[11px] font-bold text-on-surface mb-1">${esc(h.label)}</label>
                  <input type="text" id="${h.id}" value="${esc(sc[h.key] || '')}" ${isSuperadmin ? '' : 'disabled'} placeholder="Judul bawaan" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs" />
                </div>
              `).join('')}
            </div>
          </details>
        </div>
      </form>
    `;
  }

  function renderSettingsSubTab() {
    const cSettings = document.getElementById('subtab-settings-content');
    if (!cSettings) return;

    const db = State.getDb();
    const currentUser = Auth.getCurrentUser();
    const isSuperadmin = currentUser?.role === 'superadmin';
    const activeScope = isSuperadmin
      ? (currentSettingsScope || db.settings?.activeSettingsScope || 'DPP_PUSAT')
      : ((currentUser && currentUser.tenantId) || 'DPP_PUSAT');
    if (currentUser && (isSuperadmin || (currentUser.role === 'ketua_divisi' && String(currentUser.divisi || '').toLowerCase() === 'humas')) && loadedBrandingScope !== activeScope && loadingBrandingScope !== activeScope) {
      loadPublicBrandingSettings(activeScope);
    }
    const isHumasEditor = currentUser?.role === 'ketua_divisi' && String(currentUser.divisi || '').toLowerCase() === 'humas';
    if (isHumasEditor) {
      cSettings.innerHTML = `<div class="flex flex-col gap-4"><header><p class="text-xs font-bold uppercase tracking-wide text-primary">Identitas situs wilayah · ${esc(activeScope)}</p><h2 class="mt-1 font-display text-xl font-bold text-on-surface">Logo, warna &amp; tampilan</h2><p class="mt-1 text-xs text-on-surface-variant">Ajukan perubahan untuk ditinjau Superadmin. Identitas aktif tidak berubah sebelum disetujui.</p></header>${renderPublicControlsCard(false, activeScope)}</div>`;
      updatePublicBrandContrast();
      return;
    }
    const s = State.getTenantSettings(activeScope);
    const audits = State.getSettingsAudit();

    const wilayahList = db.wilayah || [];
    const scopes = [{ code: 'DPP_PUSAT', label: 'DPP Pusat (Nasional)', level: 'DPP' }];
    wilayahList.forEach(w => {
      if (w.code !== 'DPP_PUSAT' && !scopes.some(sc => sc.code === w.code)) {
        scopes.push({ code: w.code, label: w.name, level: 'DPW' });
      }
    });

    const html = `
      <div class="flex flex-col gap-5">
        ${renderPublicControlsCard(isSuperadmin, activeScope)}

        <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[20px]">tune</span>
              <h3 class="font-display font-bold text-sm text-primary">Pengaturan KOP, Logo &amp; Stempel Surat</h3>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Atur logo, tata letak KOP surat A4, tanda tangan, dan stempel wilayah.</p>
          </div>
          ${isSuperadmin ? `
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" data-ws-action="reset-settings-default" data-arg="${esc(activeScope)}" class="min-h-[44px] px-3 py-1.5 rounded-xl border border-surface-container-high text-xs font-semibold hover:bg-surface-container text-on-surface-variant flex items-center gap-1 transition-all">
                <span class="material-symbols-outlined text-[15px]">restart_alt</span>
                <span>Reset Standar</span>
              </button>
              <button type="button" id="btn-save-master-settings" onclick="App.saveMasterSettings()" class="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 transition-all">
                <span class="material-symbols-outlined text-[16px]">save</span>
                <span>Simpan Perubahan (${esc(activeScope)})</span>
              </button>
            </div>
          ` : ''}
        </div>

        <div class="flex items-center gap-2 overflow-x-auto pb-1">
          ${scopes.map(sc => {
            const isActive = sc.code === activeScope;
            return `
              <button type="button" data-ws-action="switch-settings-scope" data-arg="${esc(sc.code)}" class="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${isActive ? 'bg-primary text-white shadow-sm ring-2 ring-primary/30' : 'bg-surface-container-lowest border border-surface-container hover:bg-surface-container text-on-surface'}">
                <span class="material-symbols-outlined text-[16px]">${sc.level === 'DPP' ? 'account_balance' : 'domain'}</span>
                <span>${esc(sc.label)}</span>
                <span class="text-[10px] font-mono px-1.5 rounded ${isActive ? 'bg-white/20 text-white' : 'bg-surface-container-high text-on-surface-variant'}">${esc(sc.code)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form id="form-master-settings" onsubmit="event.preventDefault(); App.saveMasterSettings();" class="xl:col-span-7 flex flex-col gap-4">
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <h4 class="font-display font-bold text-xs text-primary uppercase border-b border-surface-container pb-2">1. Pimpinan Penandatangan &amp; Batas Kas (${esc(activeScope)})</h4>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Ketua &amp; Gelar *</label>
                  <input type="text" id="settings-ketum" required value="${esc(s.ketuaNama || s.ketuaUmum || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Jabatan Ketua *</label>
                  <input type="text" id="settings-ketua-jabatan" required value="${esc(s.ketuaJabatan || (activeScope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW'))}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">NIA Ketua *</label>
                  <input type="text" id="settings-ketua-nia" required value="${esc(s.ketuaNia || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Sekretaris *</label>
                  <input type="text" id="settings-sekjen" required value="${esc(s.sekretarisNama || s.sekretarisJenderal || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Jabatan Sekretaris *</label>
                  <input type="text" id="settings-sek-jabatan" required value="${esc(s.sekretarisJabatan || (activeScope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW'))}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">NIA Sekretaris *</label>
                  <input type="text" id="settings-sek-nia" required value="${esc(s.sekretarisNia || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Bendahara *</label>
                  <input type="text" id="settings-bendum" required value="${esc(s.bendaharaUmum || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Batas Plafon Kas Tunai (Rp) *</label>
                  <input type="number" id="settings-plafon-kas" required min="100000" step="100000" value="${Number(s.plafonKasTunai || 2000000)}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono font-bold">
                </div>
              </div>
            </div>

            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <h4 class="font-display font-bold text-xs text-primary uppercase border-b border-surface-container pb-2">2. Logo &amp; KOP Surat</h4>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Layout Logo</label>
                  <select id="settings-logo-layout" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                    <option value="left" ${s.logoLayout === 'left' ? 'selected' : ''}>Standar Kiri</option>
                    <option value="center" ${s.logoLayout === 'center' ? 'selected' : ''}>Tengah / Formal</option>
                    <option value="dual" ${s.logoLayout === 'dual' ? 'selected' : ''}>Dual Logo</option>
                    <option value="right" ${s.logoLayout === 'right' ? 'selected' : ''}>Kanan</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran Logo: <span id="lbl-logo-size" class="font-mono font-bold">${Number(s.logoSize || 76)}px</span></label>
                  <input type="range" id="settings-logo-size" min="60" max="105" step="2" value="${Number(s.logoSize || 76)}" oninput="document.getElementById('lbl-logo-size').textContent = this.value + 'px'" class="w-full mt-2 accent-primary">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">URL Logo Utama</label>
                  <input type="text" id="settings-logo-url" value="${esc(s.logoUrl || './logo_apii.png')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">URL Logo Sekunder</label>
                  <input type="text" id="settings-logo-secondary-url" value="${esc(s.logoSecondaryUrl || './logo_apii.png')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 1</label>
                  <input type="text" id="settings-kop1" value="${esc(s.kopBaris1 || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 2</label>
                  <input type="text" id="settings-kop2" value="${esc(s.kopBaris2 || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold">
                </div>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 3</label>
                <input type="text" id="settings-kop3" value="${esc(s.kopBaris3 || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
              </div>
              <div>
                <label class="block text-[11px] font-bold text-on-surface mb-1">Alamat Sekretariat KOP</label>
                <input type="text" id="settings-alamat" value="${esc(s.kopAlamat || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Telepon KOP</label>
                  <input type="text" id="settings-telepon" value="${esc(s.kopTelepon || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Email KOP</label>
                  <input type="email" id="settings-email" value="${esc(s.kopEmail || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Website</label>
                  <input type="text" id="settings-website" value="${esc(s.kopWebsite || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Garis KOP</label>
                  <select id="settings-kop-divider" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="double_black" ${s.kopDivider === 'double_black' ? 'selected' : ''}>Ganda Hitam</option>
                    <option value="single_emerald" ${s.kopDivider === 'single_emerald' ? 'selected' : ''}>Emerald</option>
                    <option value="classic_gold" ${s.kopDivider === 'classic_gold' ? 'selected' : ''}>Emas</option>
                    <option value="thick_simple" ${s.kopDivider === 'thick_simple' ? 'selected' : ''}>Tebal Hitam</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Font</label>
                  <select id="settings-font-family" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="times" ${s.fontFamily === 'times' ? 'selected' : ''}>Times New Roman</option>
                    <option value="arial" ${s.fontFamily === 'arial' ? 'selected' : ''}>Arial</option>
                    <option value="calibri" ${s.fontFamily === 'calibri' ? 'selected' : ''}>Calibri</option>
                    <option value="amiri" ${s.fontFamily === 'amiri' ? 'selected' : ''}>Amiri</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran</label>
                  <select id="settings-font-size" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="12pt" ${s.fontSize === '12pt' ? 'selected' : ''}>12 pt</option>
                    <option value="11pt" ${s.fontSize === '11pt' ? 'selected' : ''}>11 pt</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Kota TTD</label>
                  <input type="text" id="settings-kota-surat" value="${esc(s.kotaSurat || 'Jakarta Pusat')}" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Spasi Baris Naskah</label>
                  <select id="settings-line-spacing" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="1.15" ${s.lineSpacing === '1.15' ? 'selected' : ''}>1.15 (Padat)</option>
                    <option value="1.25" ${!s.lineSpacing || s.lineSpacing === '1.25' ? 'selected' : ''}>1.25 (Standar Dinas)</option>
                    <option value="1.5" ${s.lineSpacing === '1.5' ? 'selected' : ''}>1.50 (Lega)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Model Penandatanganan</label>
                  <select id="settings-model-ttd" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="dual" ${s.modelTtd !== 'single' ? 'selected' : ''}>Ganda (Ketua &amp; Sekretaris)</option>
                    <option value="single" ${s.modelTtd === 'single' ? 'selected' : ''}>Tunggal (Ketua)</option>
                  </select>
                </div>
              </div>

              <!-- TANDA TANGAN KETUA -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-primary text-[16px]">draw</span>
                    <h5 class="font-bold text-xs text-primary">Tanda Tangan Ketua (${esc(s.ketuaNama || 'Ketua')})</h5>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-on-surface-variant">Ketua Umum / Wilayah</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Sumber / Tipe Tanda Tangan</label>
                    <select id="settings-ketua-ttd-mode" onchange="App.toggleTtdUploadView('ketua')" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="spesimen" ${s.ketuaTtdMode !== 'upload' ? 'selected' : ''}>Spesimen TTE Digital Otomatis</option>
                      <option value="upload" ${s.ketuaTtdMode === 'upload' ? 'selected' : ''}>Unggah File Gambar TTD (PNG Transparan / Scan)</option>
                    </select>
                  </div>
                  <div id="wrap-ketua-spesimen" class="${s.ketuaTtdMode === 'upload' ? 'hidden' : ''}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Gaya Spesimen Digital</label>
                    <select id="settings-spesimen-ttd" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="digital_paraf" ${s.spesimenTtdType === 'digital_paraf' ? 'selected' : ''}>Paraf Digital Kaligrafi</option>
                      <option value="qr_tte" ${s.spesimenTtdType === 'qr_tte' ? 'selected' : ''}>Barcode QR TTE Terverifikasi</option>
                      <option value="kombinasi" ${s.spesimenTtdType === 'kombinasi' ? 'selected' : ''}>Kombinasi TTD &amp; Badge Verifikasi</option>
                    </select>
                  </div>
                  <div id="wrap-ketua-upload-size" class="${s.ketuaTtdMode === 'upload' ? '' : 'hidden'}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Tinggi Gambar TTD: <span id="lbl-ketua-ttd-size" class="text-primary font-mono font-bold">${Number(s.ketuaTtdSize || 64)}px</span></label>
                    <input type="range" id="settings-ketua-ttd-size" min="36" max="120" step="2" value="${Number(s.ketuaTtdSize || 64)}" oninput="document.getElementById('lbl-ketua-ttd-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>
                <div id="wrap-ketua-upload-box" class="pt-2 border-t border-surface-container ${s.ketuaTtdMode === 'upload' ? '' : 'hidden'} flex flex-col gap-2">
                  <input type="hidden" id="settings-ketua-ttd-url" value="${esc(s.ketuaTtdUrl || '')}">
                  <div id="preview-ketua-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.ketuaTtdUrl ? 'Ganti File KETUA' : 'Pilih File TTD Ketua'}</span>
                        <input type="file" id="upload-ketua-ttd" accept="image/*" class="hidden">
                      </label>
                      ${s.ketuaTtdUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('ketua')" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${safeAssetUrl(s.ketuaTtdUrl) ? `
                      <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
                        <img src="${esc(safeAssetUrl(s.ketuaTtdUrl))}" alt="Pratinjau TTD Ketua" class="h-10 max-w-[140px] object-contain border border-dashed border-surface-container-highest p-1 rounded bg-surface-container-lowest">
                        <span class="text-[11px] text-on-surface-variant font-mono">File TTD Ketua terpasang aktif</span>
                      </div>
                    ` : '<span class="text-[10px] text-on-surface-variant italic">Format disarankan: PNG transparan (latar belakang bening).</span>'}
                  </div>
                </div>
              </div>

              <!-- TANDA TANGAN SEKRETARIS -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-primary text-[16px]">draw</span>
                    <h5 class="font-bold text-xs text-primary">Tanda Tangan Sekretaris (${esc(s.sekretarisNama || 'Sekretaris')})</h5>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-on-surface-variant">Sekretaris Jenderal / DPW</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Sumber / Tipe Tanda Tangan</label>
                    <select id="settings-sek-ttd-mode" onchange="App.toggleTtdUploadView('sekretaris')" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="spesimen" ${s.sekretarisTtdMode !== 'upload' ? 'selected' : ''}>Spesimen TTE Digital Otomatis</option>
                      <option value="upload" ${s.sekretarisTtdMode === 'upload' ? 'selected' : ''}>Unggah File Gambar TTD (PNG Transparan / Scan)</option>
                    </select>
                  </div>
                  <div id="wrap-sek-upload-size" class="${s.sekretarisTtdMode === 'upload' ? '' : 'hidden'}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Tinggi Gambar TTD: <span id="lbl-sek-ttd-size" class="text-primary font-mono font-bold">${Number(s.sekretarisTtdSize || 64)}px</span></label>
                    <input type="range" id="settings-sek-ttd-size" min="36" max="120" step="2" value="${Number(s.sekretarisTtdSize || 64)}" oninput="document.getElementById('lbl-sek-ttd-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>
                <div id="wrap-sek-upload-box" class="pt-2 border-t border-surface-container ${s.sekretarisTtdMode === 'upload' ? '' : 'hidden'} flex flex-col gap-2">
                  <input type="hidden" id="settings-sek-ttd-url" value="${esc(s.sekretarisTtdUrl || '')}">
                  <div id="preview-sek-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.sekretarisTtdUrl ? 'Ganti File SEKRETARIS' : 'Pilih File TTD Sekretaris'}</span>
                        <input type="file" id="upload-sek-ttd" accept="image/*" class="hidden">
                      </label>
                      ${s.sekretarisTtdUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('sekretaris')" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${safeAssetUrl(s.sekretarisTtdUrl) ? `
                      <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
                        <img src="${esc(safeAssetUrl(s.sekretarisTtdUrl))}" alt="Pratinjau TTD Sekretaris" class="h-10 max-w-[140px] object-contain border border-dashed border-surface-container-highest p-1 rounded bg-surface-container-lowest">
                        <span class="text-[11px] text-on-surface-variant font-mono">File TTD Sekretaris terpasang aktif</span>
                      </div>
                    ` : '<span class="text-[10px] text-on-surface-variant italic">Format disarankan: PNG transparan.</span>'}
                  </div>
                </div>
              </div>

              <!-- STEMPEL DIGITAL BASAH -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <label class="flex items-center gap-2 text-xs font-bold text-on-surface">
                    <input type="checkbox" id="settings-stempel-aktif" ${s.stempelAktif !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary">
                    <span>Aktifkan Stempel Resmi Organisasi</span>
                  </label>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-on-surface-variant">Cap Basah Digital</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Mode / Tipe Stempel</label>
                    <select id="settings-stempel-mode" onchange="App.toggleStempelUploadView()" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="vektor" ${s.stempelMode !== 'upload' ? 'selected' : ''}>Generator Cap Basah Vektor APII (Otomatis)</option>
                      <option value="upload" ${s.stempelMode === 'upload' ? 'selected' : ''}>Unggah File Gambar Stempel Asli (PNG Transparan)</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Posisi Stempel</label>
                    <select id="settings-stempel-posisi" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="overlap_left" ${s.stempelPosisi === 'overlap_left' ? 'selected' : ''}>Menimpa TTD Ketua Kiri (Standar Organisasi)</option>
                      <option value="center" ${s.stempelPosisi === 'center' ? 'selected' : ''}>Tepat di Tengah Area TTD</option>
                      <option value="beside" ${s.stempelPosisi === 'beside' ? 'selected' : ''}>Di Samping / Luar Area TTD</option>
                      <option value="custom" ${s.stempelPosisi === 'custom' ? 'selected' : ''}>Posisi Presisi Manual (Offset X / Y)</option>
                    </select>
                  </div>
                </div>
                <div id="wrap-stempel-upload-box" class="${s.stempelMode === 'upload' ? '' : 'hidden'} p-3 rounded-xl bg-surface-container-lowest border border-surface-container flex flex-col gap-2">
                  <input type="hidden" id="settings-stempel-url" value="${esc(s.stempelUrl || '')}">
                  <div id="preview-stempel-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.stempelUrl ? 'Ganti File STEMPEL' : 'Pilih File Stempel Resmi (PNG)'}</span>
                        <input type="file" id="upload-stempel-file" accept="image/*" class="hidden">
                      </label>
                      ${s.stempelUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('stempel')" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${safeAssetUrl(s.stempelUrl) ? `
                      <div class="p-2 rounded-lg bg-surface-container flex items-center gap-2">
                        <img src="${esc(safeAssetUrl(s.stempelUrl))}" alt="Pratinjau File Stempel" class="w-12 h-12 object-contain border border-dashed border-surface-container-highest p-1 rounded bg-surface-container-lowest">
                        <span class="text-[11px] text-on-surface-variant font-mono">File stempel aktif dipasang pada naskah</span>
                      </div>
                    ` : '<span class="text-[10px] text-on-surface-variant italic">Disarankan menggunakan file stempel berformat PNG transparan.</span>'}
                  </div>
                </div>
                <div id="wrap-stempel-vektor-controls" class="${s.stempelMode === 'upload' ? 'hidden' : ''} flex flex-col gap-3">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Teks Lingkar Luar Stempel</label>
                      <input type="text" id="settings-stempel-teks-luar" value="${esc(s.stempelTeksLuar || 'YAYASAN APOLOGET ISLAM INDONESIA')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-bold uppercase">
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Teks Lingkar Dalam Stempel</label>
                      <input type="text" id="settings-stempel-teks-dalam" value="${esc(s.stempelTeksDalam || (activeScope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : activeScope))}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-bold uppercase">
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 sm:gap-3">
                    <label class="block text-[11px] font-bold text-on-surface">Warna Tinta Stempel:</label>
                    <input type="color" id="settings-stempel-warna" value="${esc(s.stempelWarna || '#065f46')}" class="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent">
                    <div class="flex flex-wrap items-center gap-1">
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#065f46'; App.syncSettingsPreview();" class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors" title="Emerald APII" aria-label="Warna Emerald APII"><span class="w-6 h-6 rounded-full bg-[#065f46] border border-white shadow-sm block"></span></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#1e3a8a'; App.syncSettingsPreview();" class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors" title="Navy Wilayah" aria-label="Warna Navy Wilayah"><span class="w-6 h-6 rounded-full bg-[#1e3a8a] border border-white shadow-sm block"></span></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#581c87'; App.syncSettingsPreview();" class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors" title="Violet Klasik" aria-label="Warna Violet Klasik"><span class="w-6 h-6 rounded-full bg-[#581c87] border border-white shadow-sm block"></span></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#000000'; App.syncSettingsPreview();" class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors" title="Hitam" aria-label="Warna Hitam"><span class="w-6 h-6 rounded-full bg-black border border-white shadow-sm block"></span></button>
                    </div>
                  </div>
                </div>
                <details class="pt-3 border-t border-surface-container">
                  <summary class="cursor-pointer text-xs font-bold text-primary hover:underline select-none min-h-[44px] inline-flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-[16px]" aria-hidden="true">tune</span>
                    <span>Pengaturan Posisi &amp; Ukuran Lanjutan</span>
                  </summary>
                  <div class="pt-3 grid grid-cols-1 md:grid-cols-5 gap-3">
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran: <span id="lbl-stempel-size" class="text-primary font-mono font-bold">${Number(s.stempelSize || 112)}px</span></label>
                      <input type="range" id="settings-stempel-size" min="60" max="160" step="2" value="${Number(s.stempelSize || 112)}" oninput="document.getElementById('lbl-stempel-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Rotasi: <span id="lbl-stempel-rotasi" class="text-primary font-mono font-bold">${s.stempelRotasi !== undefined ? Number(s.stempelRotasi) : -12} deg</span></label>
                      <input type="range" id="settings-stempel-rotasi" min="-30" max="30" step="1" value="${s.stempelRotasi !== undefined ? Number(s.stempelRotasi) : -12}" oninput="document.getElementById('lbl-stempel-rotasi').textContent = this.value + ' deg'" class="w-full accent-primary mt-1">
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Opasitas: <span id="lbl-stempel-opacity" class="text-primary font-mono font-bold">${s.stempelOpacity !== undefined ? Number(s.stempelOpacity) : 85}%</span></label>
                      <input type="range" id="settings-stempel-opacity" min="40" max="100" step="5" value="${s.stempelOpacity !== undefined ? Number(s.stempelOpacity) : 85}" oninput="document.getElementById('lbl-stempel-opacity').textContent = this.value + '%'" class="w-full accent-primary mt-1">
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Offset X: <span id="lbl-stempel-offset-x" class="text-primary font-mono font-bold">${s.stempelOffsetX !== undefined ? Number(s.stempelOffsetX) : -24}px</span></label>
                      <input type="range" id="settings-stempel-offset-x" min="-80" max="80" step="2" value="${s.stempelOffsetX !== undefined ? Number(s.stempelOffsetX) : -24}" oninput="document.getElementById('lbl-stempel-offset-x').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Offset Y: <span id="lbl-stempel-offset-y" class="text-primary font-mono font-bold">${s.stempelOffsetY !== undefined ? Number(s.stempelOffsetY) : 8}px</span></label>
                      <input type="range" id="settings-stempel-offset-y" min="-40" max="60" step="2" value="${s.stempelOffsetY !== undefined ? Number(s.stempelOffsetY) : 8}" oninput="document.getElementById('lbl-stempel-offset-y').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                    </div>
                  </div>
                </details>
              </div>

              <div class="flex flex-wrap gap-4 pt-1">
                <label class="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" id="settings-show-bismillah" ${s.showBismillah !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary">
                  <span>Tampilkan Basmalah Arab</span>
                </label>
                <label class="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" id="settings-show-hijri" ${s.showHijriDate !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary">
                  <span>Tampilkan Tanggal Hijriah</span>
                </label>
              </div>
            </div>
          </form>

          <div class="xl:col-span-5 flex flex-col gap-3">
            <div class="p-3 rounded-xl bg-primary-container text-white text-xs font-bold flex items-center justify-between">
              <span>Pratinjau KOP &amp; Tata Letak A4</span>
              <button type="button" onclick="App.syncSettingsPreview()" class="min-h-[44px] px-3 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-semibold">Segarkan Pratinjau</button>
            </div>
            <div id="settings-live-a4-preview" class="p-3 rounded-xl bg-surface-container-high overflow-x-auto max-h-[540px] overflow-y-auto"></div>
            <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm">
              <h4 class="font-display font-bold text-xs text-primary uppercase mb-2">Riwayat Perubahan Pengaturan (${audits.length})</h4>
              <div class="max-h-48 overflow-y-auto divide-y divide-surface-container text-[11px]">
                ${audits.length === 0
                  ? '<p class="text-on-surface-variant py-2">Belum ada catatan perubahan pengaturan.</p>'
                  : audits.slice(0, 15).map(a => `
                    <div class="py-1.5">
                      <span class="font-mono font-bold text-on-surface">${esc(a.key)}</span>
                      ${a.wilayahId && a.wilayahId !== 'DPP_PUSAT' ? `<span class="text-primary font-semibold"> · ${esc(a.wilayahId)}</span>` : ''}
                      <span class="text-on-surface-variant"> oleh ${esc(a.changedBy)} (${esc(App.util.formatTanggalDisplay(a.timestamp))})</span>
                    </div>
                  `).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    cSettings.innerHTML = html;
    updatePublicBrandContrast();

    const formEl = document.getElementById('form-master-settings');
    if (formEl) {
      formEl.querySelectorAll('input, select').forEach(el => {
        el.addEventListener('input', syncSettingsPreview);
        el.addEventListener('change', syncSettingsPreview);
      });
    }

    const bindUploadInput = (inputId, urlId, thumbTarget) => {
      const el = document.getElementById(inputId);
      if (el) {
        el.addEventListener('change', (e) => {
          handleImageFileUpload(e.target, urlId, (url) => {
            updateUploadThumbnail(thumbTarget, url);
            syncSettingsPreview();
          });
        });
      }
    };
    bindUploadInput('upload-ketua-ttd', 'settings-ketua-ttd-url', 'ketua');
    bindUploadInput('upload-sek-ttd', 'settings-sek-ttd-url', 'sekretaris');
    bindUploadInput('upload-stempel-file', 'settings-stempel-url', 'stempel');

    syncSettingsPreview();
  }

  async function loadWilayahRegistry() {
    const user = Auth.getCurrentUser();
    const result = await Repo.call('getWilayahRegistry', {});
    if (currentActiveSistemTab !== 'wilayah' || Auth.getCurrentUser()?.id !== user?.id) return;
    if (!result?.ok || !Array.isArray(result.data?.list)) {
      const pane = document.getElementById('subtab-wilayah-content');
      if (pane) pane.textContent = result?.error || 'Register belum tersedia. Pilih Muat Ulang.';
      return;
    }
    const rows = result.data.list.map(w => Adapters.normalizeWilayah(w));
    if (!Config.isDemoMode() && user.role === 'superadmin') State.getDb().wilayah = rows;
    renderWilayahSubTab(rows);
  }

  function decisionControls(w) {
    const role = Auth.getCurrentUser()?.role;
    const state = w.decision || WilayahPolicy.initial(w.isActive !== false);
    const target = state.phase === 'PORTAL' ? 'situs publik' : 'portal pengurus';
    const phases = { DRAFT: 'Draf', PORTAL: 'Portal dibuka', LIVE: 'Portal dan situs diizinkan', PAUSED: 'Portal ditutup, situs hanya informasi', FROZEN: 'Dibekukan' };
    const labels = { PENDING: 'Menunggu Ketua DPP', APPROVED: 'Menunggu Superadmin', RETURNED: 'Perlu revisi' };
    const actions = [];
    if (role === 'sekretaris' && state.phase !== 'LIVE' && !['PENDING', 'APPROVED'].includes(state.status)) actions.push(['PROPOSE', 'Ajukan ' + target]);
    if (role === 'ketua' && state.status === 'PENDING') actions.push(['APPROVE', 'Setujui ' + target], ['RETURN', 'Kembalikan']);
    if (role === 'superadmin' && state.status === 'APPROVED') actions.push(['EXECUTE', 'Buka ' + target]);
    if (role === 'superadmin' && state.phase === 'LIVE') actions.push(['PAUSE', 'Tutup portal saja']);
    if (role === 'superadmin' && w.isActive !== false) actions.push(['FREEZE', 'Bekukan wilayah']);
    const hint = role === 'ketua' ? 'Nomor keputusan atau alasan revisi' : role === 'sekretaris' ? 'Dasar pengajuan dan cakupan wilayah' : 'Dasar pelaksanaan atau pembekuan';
    return `<div class="flex flex-col gap-2 text-xs break-words" data-region="${esc(w.code)}" data-version="${state.version}">
      <strong>${esc(phases[state.phase])} · versi ${state.version}</strong>
      ${labels[state.status] ? `<p>${labels[state.status]} untuk ${target}.</p>` : ''}
      ${state.proposal ? `<p>Pengajuan · ${esc(state.proposal)}</p>` : ''}
      ${state.reference ? `<p>Keputusan · ${esc(state.reference)}</p>` : ''}
      ${state.action === 'FREEZE' ? `<p>Alasan pembekuan · ${esc(state.note)}</p>` : ''}
      ${actions.length ? `<label class="flex flex-col gap-1">${hint}<input type="text" maxlength="240" class="w-full min-h-[44px] border px-2 rounded-lg" required></label>
      <div class="flex gap-2 flex-wrap">${actions.map(([action, label]) => `<button type="button" class="min-h-[44px] px-3 rounded-lg font-bold ${action === 'FREEZE' || action === 'RETURN' ? 'border text-red-800' : 'bg-primary text-white'}" data-decision="${action}">${label}</button>`).join('')}</div>` : ''}
    </div>`;
  }

  async function processWilayahDecision(button) {
    const card = button.closest('[data-region]');
    const id = card.dataset.region;
    const input = card.querySelector('input');
    const note = input.value.trim();
    if (note.length < 5) {
      App.showToast('Lengkapi keterangan minimal 5 karakter.', 'error');
      input.focus();
      return;
    }
    if (busyWilayahCodes.has(id)) return;
    const action = button.dataset.decision;
    const payload = { id, action_type: action, version: Number(card.dataset.version), note };
    const execute = async () => {
      if (busyWilayahCodes.has(id)) return;
      busyWilayahCodes.add(id);
      button.disabled = true;
      try {
        const result = await Repo.call('processWilayahDecision', payload);
        if (result?.ok) {
          if (!Config.isDemoMode() && Auth.getCurrentUser()?.role === 'superadmin') SistemModule.upsertWilayahInCache(result.data.wilayah);
          App.util.setupTenantSwitcher();
          App.showToast('Keputusan wilayah dicatat.');
        } else {
          App.showToast(result?.error || 'Keputusan belum tersimpan.', 'error');
          if (result?.code !== 'STALE_VERSION') return;
        }
        await loadWilayahRegistry();
      } finally {
        busyWilayahCodes.delete(id);
        button.disabled = false;
      }
    };
    if (['EXECUTE', 'PAUSE', 'FREEZE', 'APPROVE'].includes(action)) {
      App.openConfirmDialog(button.textContent, `${id} · versi ${payload.version}. ${action === 'FREEZE' ? 'Sesi wilayah akan dicabut dan situs ditutup. ' : action === 'PAUSE' ? 'Sesi dicabut. Profil dan berita tetap tersedia. Agenda dan formulir ditutup. ' : ''}${note}`, execute);
    } else await execute();
  }

  function renderWilayahSubTab(rows) {
    const cWilayah = document.getElementById('subtab-wilayah-content');
    if (!cWilayah) return;

    const db = State.getDb();
    const wilayahList = rows || db.wilayah || [];
    const accounts = Auth.getAllAccounts();
    const isSuperadmin = Auth.getCurrentUser()?.role === 'superadmin';

    let html = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h3 class="font-display font-bold text-sm text-primary">Federasi Wilayah Nasional (DPP Pusat &amp; ${Math.max(0, wilayahList.length - 1)} DPW)</h3>
          <p class="text-xs text-on-surface-variant">Sekretaris DPP mengajukan, Ketua DPP memutuskan, lalu Superadmin membuka portal. Ulangi untuk membuka situs. Perubahan profil membatalkan pengajuan yang berjalan.</p>
        </div>
        ${isSuperadmin ? `
          <button type="button" onclick="App.openTambahWilayahModal()" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 shrink-0 transition-all">
            <span class="material-symbols-outlined text-[16px]">domain_add</span>
            <span>+ Daftarkan Wilayah (DPW) Baru</span>
          </button>
        ` : ''}
      </div>
    `;

    if (wilayahList.length === 0) {
      html += renderSubtabRepoStateHtml('data wilayah federasi', '<div class="p-8 rounded-xl bg-surface-container-lowest border border-surface-container text-center text-xs text-on-surface-variant">Belum ada data wilayah federasi.</div>');
    } else {
      html += `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${wilayahList.map(w => {
            const userCount = accounts.filter(u => u.tenantId === w.code).length;
            const isPusat = w.code === 'DPP_PUSAT';
            const isActive = w.isActive !== false;
            return `
              <div class="p-5 rounded-2xl bg-surface-container-lowest border ${isActive ? 'border-surface-container' : 'border-surface-container-highest bg-surface-container-low opacity-85'} shadow-sm flex flex-col justify-between gap-4">
                <div class="flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2.5 py-0.5 rounded-[3px] text-[10px] font-mono font-bold ${isPusat ? 'bg-[#1F2937] text-[#FFFFFF] border border-[#1F2937]' : 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]'}">${esc(w.code)}</span>
                    ${isActive
                      ? '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">AKTIF</span>'
                      : '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#FCEAEA] text-[#9A2121] border border-[#B3261E]">NONAKTIF</span>'
                    }
                  </div>
                  <div>
                    <h4 class="font-display font-bold text-base text-primary">${esc(w.name)}</h4>
                    <span class="text-xs font-mono text-on-surface-variant">Slug: /${esc(w.slug || 'wilayah')}</span>
                  </div>
                  <div class="text-xs text-on-surface-variant flex flex-col gap-1">
                    <span>Kota: <strong>${esc(w.city || '-')}</strong></span>
                    <span>Alamat: ${esc(w.address || '-')}</span>
                  </div>
                </div>
                <div class="pt-3 border-t border-surface-container flex flex-col gap-2.5 text-xs">
                  <div class="flex items-center justify-between">
                    <span class="text-on-surface-variant">Alokasi Roster:</span>
                    <span class="font-bold text-primary">${userCount} Pengurus</span>
                  </div>
                  ${isPusat ? '' : decisionControls(w)}
                  ${isSuperadmin ? `
                    <div class="flex flex-wrap items-center gap-2 pt-1">
                      <button type="button" data-wilayah-edit="${esc(w.code)}" class="min-h-[44px] px-3 py-1.5 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs flex items-center gap-1">
                        <span class="material-symbols-outlined text-[15px]">edit</span>
                        <span>Edit</span>
                      </button>
                    </div>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
    cWilayah.innerHTML = html;
  }

  function broadcastCmsWa(cmsId) {
    if (!requireSuperadmin('Broadcast Warta CMS')) return;
    const db = State.getDb();
    const p = (db.cms || []).find(item => item.id === cmsId);
    if (!p) return;
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*WARTA & MAKLUMAT RESMI*\n\n` +
      `*${p.judul}*\n` +
      `Kategori: ${p.kategori} | Tanggal: ${App.util.formatTanggalDisplay(p.tanggal)}\n\n` +
      `${p.ringkasan}\n\n` +
      `Kode Warta: ${p.id}\n\n` +
      `_Redaksi Humas & Komunikasi DPP APII_`;
    App.showWhatsAppRelayModal('Jamaah & Grup Kader APII', 'Broadcast Saluran Publik', '6281358575678', msg);
  }

  function renderCmsSubTab() {
    const cCms = document.getElementById('subtab-minicms-content');
    if (!cCms) return;

    const db = State.getDb();
    const cmsList = db.cms || [];
    const isSuperadmin = Auth.getCurrentUser()?.role === 'superadmin';

    let html = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h3 class="font-display font-bold text-sm text-on-surface">Berita dan Agenda Publik (${cmsList.length} Artikel)</h3>
          <p class="text-xs text-on-surface-variant">Artikel dan maklumat yang diterbitkan tampil di halaman publik.</p>
        </div>
        ${isSuperadmin ? `
          <button type="button" onclick="App.openTambahWartaCmsModal()" class="min-h-[44px] px-4 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm flex items-center gap-1.5 shrink-0 transition-colors">
            <span class="material-symbols-outlined text-[16px]">edit_note</span>
            <span>+ Tulis Warta / Maklumat Live</span>
          </button>
        ` : ''}
      </div>
    `;

    if (cmsList.length === 0) {
      html += renderSubtabRepoStateHtml('daftar berita dan agenda publik', '<div class="p-8 rounded-xl bg-surface-container-lowest border border-surface-container text-center text-xs text-on-surface-variant">Belum ada artikel warta atau maklumat yang diterbitkan.</div>');
    } else {
      html += `
        <div class="flex flex-col gap-3">
          ${cmsList.map(p => {
            const isPublished = (p.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED';
            const isAgenda = String(p.kategori || '').toLowerCase().includes('agenda');
            const matchedRsvpCount = Array.isArray(db.agendaRsvps)
              ? db.agendaRsvps.filter(r => r.agendaId === p.id || r.agendaJudul === p.judul).length
              : 0;
            const rsvpTotal = Math.max(Number(p.rsvpCount) || 0, matchedRsvpCount);
            const sharePath = `#/warta/${esc(p.id)}`;
            return `
              <div class="p-4 rounded-lg bg-surface-container-lowest border border-surface-container flex flex-col gap-3 text-xs shadow-sm">
                <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div class="flex-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2 mb-1">
                      <span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#F3F5F3] text-[#1F2937] border border-[#D9E2DC]">${esc(p.kategori)}</span>
                      <span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold ${isPublished ? 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]' : 'bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]'}">${isPublished ? 'PUBLISHED' : 'UNPUBLISHED'}</span>
                      ${(isAgenda || rsvpTotal > 0) ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-primary-fixed text-primary tabular-nums">${rsvpTotal} Pendaftar RSVP</span>` : ''}
                      <span class="tabular-nums text-[10px] text-on-surface-variant font-mono">${esc(App.util.formatTanggalDisplay(p.tanggal))}</span>
                      <span class="text-[10px] text-on-surface-variant">&bull; Penulis: ${esc(p.penulis || 'Humas DPP')}</span>
                    </div>
                    <h4 class="font-bold text-sm text-on-surface">${esc(p.judul)}</h4>
                    <p class="text-on-surface-variant mt-1 leading-relaxed">${esc(p.ringkasan)}</p>
                    <div class="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      <span class="text-on-surface-variant font-semibold">Tautan Publik:</span>
                      <a href="../public/${sharePath}" target="_blank" rel="noopener noreferrer" class="font-mono text-primary underline hover:text-primary-container break-all">${sharePath}</a>
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 shrink-0">
                    ${isSuperadmin ? `
                      <button type="button" data-cms-edit="${esc(p.id)}" class="min-h-[44px] px-3 py-1.5 rounded border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs flex items-center gap-1">
                        <span class="material-symbols-outlined text-[15px]">edit</span>
                        <span>Edit</span>
                      </button>
                      <button type="button" ${busyCmsIds.has(p.id) ? 'disabled' : ''} data-cms-toggle="${esc(p.id)}" class="min-h-[44px] px-3 py-1.5 rounded border ${isPublished ? 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950' : 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-950'} font-semibold text-xs disabled:opacity-50 disabled:cursor-not-allowed">
                        ${busyCmsIds.has(p.id) ? 'Memproses...' : (isPublished ? 'Tarik' : 'Terbitkan')}
                      </button>
                      <button type="button" data-cms-delete="${esc(p.id)}" class="min-h-[44px] px-3 py-1.5 rounded border border-tertiary/35 bg-error-container hover:bg-surface-container text-on-error-container font-bold text-xs flex items-center gap-1">
                        <span class="material-symbols-outlined text-[15px]">delete</span>
                        <span>Hapus</span>
                      </button>
                    ` : ''}
                    <button type="button" data-ws-action="broadcast-cms-wa" data-id="${esc(p.id)}" class="min-h-[44px] px-3 py-1.5 rounded bg-primary hover:bg-primary-container text-white font-bold text-xs flex items-center gap-1 transition-colors">
                      <span class="material-symbols-outlined text-[15px]">campaign</span>
                      <span>Broadcast WA</span>
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
    cCms.innerHTML = html;
  }

  function getCanonicalDriveFolders() {
    return (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DRIVE_SUBFOLDERS) && CONFIG.DRIVE_SUBFOLDERS.length === 10)
      ? CONFIG.DRIVE_SUBFOLDERS
      : ['01_SURAT_KELUAR', '02_SURAT_MASUK', '03_BUKTI_KAS', '04_LPJ_DIVISI', '05_BERKAS_KTA', '06_ASSET_CMS', '07_ADVOKASI_HUKUM', '08_MUALLAF_CARE', '09_ASET_LOGISTIK', '10_RISALAH_RAPAT'];
  }

  function selectDriveFolder(folderCode) {
    if (!requireSuperadmin('Drive Vault')) return;
    selectedDriveFolder = folderCode || 'ALL';
    renderDriveSubTab();
  }

  async function openDriveFilePreview(fileId, btnEl) {
    if (!requireSuperadmin('Unduh Berkas Drive Vault')) return;
    if (!fileId) return;
    const orig = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Memuat...';
    }
    try {
      const res = await Repo.call('getDriveFile', { file_id: fileId });
      if (!res || !res.ok) {
        App.showToast((res && res.error) || 'Gagal membuka berkas Drive Vault.', 'error');
        return;
      }
      const rawMime = String(res.data?.mime_type || '').toLowerCase().trim();
      const rawDataUrl = res.data && (res.data.data_url || (res.data.base64_data && rawMime ? `data:${rawMime};base64,${res.data.base64_data}` : ''));
      const previewUrl = buildSafeBlobOrDataUrl(rawDataUrl, rawMime);
      if (rawDataUrl && !previewUrl) {
        App.showToast(`Format berkas (${rawMime || 'tidak dikenal'}) ditolak untuk pratinjau demi keamanan.`, 'error');
        return;
      }
      if (previewUrl && typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(previewUrl, '_blank', 'noopener,noreferrer');
        App.showToast(`Berkas ${res.data?.name || fileId} berhasil dibuka.`, 'success');
      } else {
        App.showToast(`Berkas ${res.data?.name || fileId} siap.`, 'success');
      }
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = orig || 'Buka / Unduh';
      }
    }
  }

  async function submitDriveUploadForm() {
    if (!requireSuperadmin('Unggah Berkas Drive Vault')) return;
    if (busy) return;
    setFormAlert('drive-upload-error', '');

    const catEl = document.getElementById('drive-upload-category');
    const fileInput = document.getElementById('drive-upload-file');
    const submitBtn = document.getElementById('btn-drive-upload-submit');
    const category = (catEl && catEl.value) || '01_SURAT_KELUAR';
    const file = fileInput && fileInput.files && fileInput.files[0];

    if (!file) {
      setFormAlert('drive-upload-error', 'Pilih berkas PDF, PNG, JPEG, atau WebP terlebih dahulu.');
      return;
    }

    const rawMime = String(file.type || '').toLowerCase();
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const allowedMimes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowedMimes.includes(mimeType)) {
      setFormAlert('drive-upload-error', 'Format berkas tidak didukung. Gunakan PDF, PNG, JPEG, atau WebP.');
      return;
    }

    const isPdf = mimeType === 'application/pdf';
    const isKtp = category === '05_BERKAS_KTA' && String(file.name || '').toLowerCase().includes('ktp');
    if (isPdf && file.size > 5 * 1024 * 1024) {
      setFormAlert('drive-upload-error', 'Ukuran berkas PDF melebihi batas maksimal 5 MB.');
      return;
    }
    if (!isPdf && isKtp && file.size >= 200 * 1024) {
      setFormAlert('drive-upload-error', 'Ukuran foto KTP harus kurang dari 200 KB.');
      return;
    }
    if (!isPdf && !isKtp && file.size >= 500 * 1024) {
      setFormAlert('drive-upload-error', 'Ukuran gambar melebihi batas maksimal 500 KB.');
      return;
    }

    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mengunggah...';
    }

    try {
      const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const resStr = String((ev && ev.target && ev.target.result) || '');
          const idx = resStr.indexOf('base64,');
          resolve(idx >= 0 ? resStr.slice(idx + 7) : resStr);
        };
        reader.onerror = () => reject(new Error('Gagal membaca berkas lokal.'));
        reader.readAsDataURL(file);
      });

      const user = Auth.getCurrentUser();
      const res = await Repo.call('uploadDriveFile', {
        wilayah_id: (user && user.tenantId) || 'DPP_PUSAT',
        category,
        file_name: file.name,
        mime_type: mimeType,
        base64_data: base64Data,
        is_ktp: isKtp,
        is_private: category !== '06_ASSET_CMS'
      });

      if (!res || !res.ok) {
        const errMsg = (res && res.error) || 'Gagal mengunggah berkas ke Drive Vault.';
        setFormAlert('drive-upload-error', errMsg);
        App.showToast(errMsg, 'error');
        return;
      }

      const uploadedFile = (res.data && res.data.file) || {};
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.upsertDriveFileInCache === 'function') {
        SistemModule.upsertDriveFileInCache({
          file_id: uploadedFile.file_id || uploadedFile.id || ('DRV-' + Date.now()),
          wilayah_id: uploadedFile.wilayah_id || (user && user.tenantId) || 'DPP_PUSAT',
          category: uploadedFile.category || category,
          name: uploadedFile.name || file.name,
          mime_type: uploadedFile.mime_type || mimeType,
          size_bytes: Number(uploadedFile.size_bytes || uploadedFile.size || file.size) || file.size,
          uploaded_by: uploadedFile.uploaded_by || (user && user.fullName) || 'Superadmin Nasional',
          uploaded_at: uploadedFile.uploaded_at || App.util.formatTanggal(),
          url: uploadedFile.url || '#',
          access: uploadedFile.access || 'PRIVATE'
        });
      }

      selectedDriveFolder = category;
      App.showToast(`Berkas ${file.name} berhasil diunggah ke ${category}.`);
      renderDriveSubTab();
    } catch (err) {
      const msg = (err && err.message) || 'Terjadi kendala saat mengunggah berkas.';
      setFormAlert('drive-upload-error', msg);
      App.showToast(msg, 'error');
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Unggah Berkas ke Folder';
      }
    }
  }

  function renderDriveSubTab() {
    const cDrive = document.getElementById('subtab-drive-content');
    if (!cDrive) return;

    const db = State.getDb();
    const serverQuota = db.driveQuota && typeof db.driveQuota === 'object' ? db.driveQuota : null;
    const quota = (serverQuota && (serverQuota.serverSynced || serverQuota.usedMb > 0))
      ? serverQuota
      : ((typeof State !== 'undefined' && typeof State.computeDriveQuota === 'function')
        ? State.computeDriveQuota(db)
        : (serverQuota || { usedMb: 0, limitMb: 15360, pct: 0, warningThresholdPct: 80, criticalThresholdPct: 90, recycleBinRetentionDays: 30 }));
    const usedMb = Number(quota.usedMb) || 0;
    const limitMb = Math.max(1, Number(quota.limitMb) || 15360);
    const pct = Math.min(100, Math.round((usedMb / limitMb) * 100));
    const isCritical = pct >= (quota.criticalThresholdPct || 90);
    const isWarning = pct >= (quota.warningThresholdPct || 80);
    const usedGb = (usedMb / 1024).toFixed(2);
    const limitGb = (limitMb / 1024).toFixed(2);
    const driveFiles = Array.isArray(db.drive) ? db.drive : [];
    const canonicalFolders = getCanonicalDriveFolders();
    const visibleFiles = selectedDriveFolder === 'ALL'
      ? driveFiles
      : driveFiles.filter(f => f.folder === selectedDriveFolder);
    const uploadDefaultCat = selectedDriveFolder !== 'ALL' ? selectedDriveFolder : canonicalFolders[0];

    const html = `
      <div class="p-4 rounded-lg ${isCritical ? 'bg-error-container border-tertiary/35' : (isWarning ? 'bg-amber-50 border-amber-300' : 'bg-surface-container-low border-surface-container')} border flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 text-xs">
        <div class="flex-1">
          <span class="font-bold text-on-surface block text-sm">Kapasitas Google Drive Vault APII</span>
          <span class="tabular-nums text-on-surface-variant font-semibold">${usedMb.toFixed(2)} MB (${usedGb} GB) terpakai dari ${limitGb} GB (${pct}%)</span>
          <div class="w-full bg-surface-container-high rounded-full h-2.5 mt-2 max-w-md overflow-hidden">
            <div class="${isCritical ? 'bg-tertiary' : (isWarning ? 'bg-amber-600' : 'bg-primary')} h-2.5 rounded-full" style="width: ${pct}%"></div>
          </div>
        </div>
        <div class="flex flex-col sm:items-end gap-1">
          <span class="px-2.5 py-1 rounded bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E] font-bold text-[10px]">RECYCLE BIN ${quota.recycleBinRetentionDays || 30} HARI</span>
          <span class="text-[11px] text-on-surface-variant font-mono">${driveFiles.length} Berkas Terindeks</span>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4" role="group" aria-label="Folder Google Drive Vault">
        ${canonicalFolders.map(f => {
          const count = driveFiles.filter(file => file.folder === f).length;
          const isActive = selectedDriveFolder === f;
          return `
            <button type="button" data-drive-folder="${esc(f)}" aria-pressed="${isActive ? 'true' : 'false'}" class="min-h-[44px] p-3.5 rounded-lg border flex flex-col items-center text-center gap-1.5 shadow-sm transition-colors ${
              isActive ? 'bg-[#FFFFFF] border-[#1F2937] ring-2 ring-[#1F2937]' : 'bg-surface-container-lowest border-surface-container hover:bg-surface-container-low'
            }">
              <span class="material-symbols-outlined ${isActive ? 'text-primary' : 'text-[#B45309]'} text-[32px]" aria-hidden="true">${isActive ? 'folder_open' : 'folder'}</span>
              <span class="text-[11px] font-bold font-mono text-on-surface leading-tight break-all">${esc(f)}</span>
              <span class="tabular-nums text-[10px] text-on-surface-variant font-semibold">${count} Berkas</span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-7 rounded-xl border border-surface-container bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-surface-container pb-2">
            <div>
              <h4 class="font-display font-bold text-xs text-on-surface uppercase">
                ${selectedDriveFolder === 'ALL' ? 'Semua Berkas Drive Vault' : `Isi Folder: ${esc(selectedDriveFolder)}`}
              </h4>
              <span class="text-[11px] text-on-surface-variant">${visibleFiles.length} berkas ditampilkan</span>
            </div>
            ${selectedDriveFolder !== 'ALL' ? `
              <button type="button" data-drive-folder-all="1" class="min-h-[44px] px-3 py-1.5 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
                Tampilkan Semua Folder
              </button>
            ` : ''}
          </div>
          ${visibleFiles.length === 0
            ? `<div class="p-6 rounded-lg bg-surface-container-low border border-surface-container text-center text-xs text-on-surface-variant">
                <p class="font-bold text-on-surface">Belum ada berkas di folder ${selectedDriveFolder === 'ALL' ? 'Drive Vault' : esc(selectedDriveFolder)}</p>
                <p class="mt-1">Gunakan formulir di samping untuk mengunggah dokumen PDF atau gambar baru ke folder ini.</p>
              </div>`
            : `<div class="divide-y divide-surface-container text-xs">
                ${visibleFiles.map(file => `
                  <div class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div class="min-w-0">
                      <p class="font-bold text-on-surface truncate">${esc(file.nama)}</p>
                      <p class="text-[11px] text-on-surface-variant font-mono mt-0.5">${esc(file.folder)} &bull; ${esc(file.ukuran)} &bull; ${esc(file.mimeType || 'application/pdf')}</p>
                      <p class="text-[11px] text-on-surface-variant mt-0.5">Oleh: ${esc(file.diunggahOleh || 'Pengurus APII')} &bull; ${esc(App.util.formatTanggalDisplay(file.tanggal))}</p>
                    </div>
                    <button type="button" data-drive-preview="${esc(file.fileId || file.id)}" class="min-h-[44px] px-3.5 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-bold text-xs shrink-0">
                      Buka / Unduh
                    </button>
                  </div>
                `).join('')}
              </div>`
          }
        </div>

        <form id="form-drive-vault-upload" class="lg:col-span-5 rounded-xl border border-surface-container bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-3 self-start">
          <div class="border-b border-surface-container pb-2">
            <h4 class="font-display font-bold text-xs text-primary uppercase">Unggah Berkas ke Folder</h4>
            <p class="text-[11px] text-on-surface-variant mt-0.5">Format: PDF (maks 5 MB), PNG/JPEG/WebP (maks 500 KB; KTP &lt; 200 KB).</p>
          </div>
          <div>
            <label for="drive-upload-category" class="block text-xs font-bold text-on-surface mb-1">Folder Tujuan Vault *</label>
            <select id="drive-upload-category" class="w-full min-h-[44px] px-3 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest text-xs font-mono text-on-surface">
              ${canonicalFolders.map(f => `<option value="${esc(f)}" ${f === uploadDefaultCat ? 'selected' : ''}>${esc(f)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="drive-upload-file" class="block text-xs font-bold text-on-surface mb-1">Pilih Berkas *</label>
            <input type="file" id="drive-upload-file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" class="w-full min-h-[44px] px-2.5 py-2 rounded-lg border border-surface-container-highest bg-surface-container-low text-xs text-on-surface">
          </div>
          <div id="drive-upload-error" role="alert" class="hidden p-3 rounded-lg bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium"></div>
          <button type="submit" id="btn-drive-upload-submit" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors">
            <span class="material-symbols-outlined text-[16px]">cloud_upload</span>
            <span>Unggah Berkas ke Folder</span>
          </button>
        </form>
      </div>
    `;
    cDrive.innerHTML = html;
  }

  function matchesSistemAuditCategory(l, cat) {
    if (!cat || cat === 'ALL') return true;
    const action = String(l.action || '').toUpperCase();
    const entity = String(l.entity || '').toUpperCase();
    if (cat === 'SUPERADMIN_OVERRIDE') return action.includes('OVERRIDE') || action.includes('DEADLOCK');
    if (cat === 'APPROVE') return action.includes('APPROVE') || action.includes('VERIFY');
    if (cat === 'AUTH') return action.includes('LOGIN') || action.includes('LOGOUT') || action.includes('SESSION') || action.includes('NAVIGATE');
    if (cat === 'SISTEM') return action.includes('SETTINGS') || action.includes('WILAYAH') || action.includes('USER') || action.includes('CMS') || action.includes('DRIVE') || entity === 'SETTINGS' || entity === 'WILAYAH';
    return true;
  }

  function getFilteredSistemAuditLogs() {
    const db = State.getDb();
    let logs = Array.isArray(db.auditLogs) ? db.auditLogs : [];
    if (currentAuditFilter && currentAuditFilter !== 'ALL') {
      logs = logs.filter(l => matchesSistemAuditCategory(l, currentAuditFilter));
    }
    if (auditSearchQuery) {
      const q = String(auditSearchQuery).toLowerCase();
      logs = logs.filter(l =>
        (l.action && String(l.action).toLowerCase().includes(q)) ||
        (l.entity && String(l.entity).toLowerCase().includes(q)) ||
        (l.recordId && String(l.recordId).toLowerCase().includes(q)) ||
        (l.entityId && String(l.entityId).toLowerCase().includes(q)) ||
        (l.userId && String(l.userId).toLowerCase().includes(q)) ||
        (l.wilayahId && String(l.wilayahId).toLowerCase().includes(q)) ||
        (l.detailsJson && String(l.detailsJson).toLowerCase().includes(q))
      );
    }
    return logs;
  }

  function updateAuditFilterUi() {
    const bar = document.getElementById('sistem-audit-cat-bar');
    if (!bar) return;
    bar.querySelectorAll('[data-sistem-audit-cat]').forEach((btn) => {
      const key = btn.getAttribute('data-sistem-audit-cat');
      if (key === currentAuditFilter) {
        btn.className = 'min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white transition-colors';
      } else {
        btn.className = 'min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface-container-high hover:bg-surface-container-highest text-on-surface transition-colors';
      }
    });
  }

  function renderAuditTableBody() {
    const tbody = document.getElementById('sistem-audit-tbody');
    const countEl = document.getElementById('sistem-audit-count');
    const logs = getFilteredSistemAuditLogs();

    if (countEl) countEl.textContent = `(${logs.length} Log Forensik)`;
    if (!tbody) return;

    if (logs.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-4 py-8 text-center font-sans text-xs text-on-surface-variant">
            <div class="max-w-md mx-auto flex flex-col items-center gap-2">
              <p class="font-bold text-on-surface">Tidak ada log audit yang cocok</p>
              <p>Ubah kata kunci pencarian atau reset filter untuk menampilkan seluruh catatan WORM.</p>
              <button type="button" data-sistem-audit-reset="1" class="min-h-[44px] px-3.5 py-1.5 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">Reset Filter</button>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = logs.map(l => {
      const isOverride = String(l.action || '').toUpperCase().includes('OVERRIDE');
      const targetRef = l.recordId || l.entityId || '-';
      return `
        <tr class="hover:bg-surface-container-low transition-colors ${isOverride ? 'bg-amber-50 font-semibold' : ''}">
          <td class="tabular-nums px-4 py-2.5 text-on-surface-variant whitespace-nowrap">${esc(App.util.formatTanggalDisplay(l.timestamp))}</td>
          <td class="px-4 py-2.5">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isOverride ? 'bg-[#B45309] text-white' : 'bg-surface-container text-on-surface'}">${esc(l.action)}</span>
          </td>
          <td class="px-4 py-2.5 font-bold text-on-surface">${esc(l.entity)}: ${esc(targetRef)}</td>
          <td class="px-4 py-2.5 text-on-surface-variant">${esc(l.userId)}</td>
          <td class="px-4 py-2.5 text-on-surface-variant max-w-md break-words" title="${esc(l.detailsJson || '')}">${esc(l.detailsJson || '{}')}</td>
        </tr>
      `;
    }).join('');
  }

  function renderAuditSubTab() {
    const cAudit = document.getElementById('subtab-audit-content');
    if (!cAudit) return;

    if (!document.getElementById('sistem-audit-shell')) {
      cAudit.innerHTML = `
        <div id="sistem-audit-shell" class="flex flex-col gap-3">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 class="font-display font-bold text-sm text-on-surface">WORM Audit Trail Inspector <span id="sistem-audit-count" class="tabular-nums text-on-surface-variant">(0 Log Forensik)</span></h3>
              <p class="text-xs text-on-surface-variant">Prinsip WORM (Write-Once-Read-Many): Seluruh log tersimpan permanen.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label for="sistem-audit-search-input" class="sr-only">Cari log audit WORM</label>
              <input type="text" id="sistem-audit-search-input" value="${esc(auditSearchQuery)}" placeholder="Cari aksi, user, atau entitas..." class="min-h-[44px] px-3 py-1.5 rounded bg-surface-container-lowest border border-surface-container-highest text-xs font-mono focus:ring-2 focus:ring-primary focus:outline-none w-64">
              <button type="button" id="btn-audit-filter-override" data-ws-action="toggle-audit-override" class="min-h-[44px] px-3 py-1.5 rounded bg-[#FCF1DF] hover:bg-[#F5E2C3] text-[#7A4B12] border border-[#D9E2DC] font-bold text-xs shrink-0 transition-colors">
                Filter Override
              </button>
            </div>
          </div>

          <div id="sistem-audit-cat-bar" class="flex flex-wrap items-center gap-2">
            ${AUDIT_CATEGORIES.map(c => `
              <button type="button" data-sistem-audit-cat="${esc(c.key)}" class="min-h-[44px] px-3 py-1.5 rounded-lg text-xs transition-colors ${
                currentAuditFilter === c.key ? 'bg-primary text-white font-bold' : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-semibold'
              }">${esc(c.label)}</button>
            `).join('')}
          </div>

          ${wrapTable(`
            <div class="rounded-lg border border-surface-container bg-surface-container-lowest shadow-sm">
              <table class="w-full text-left text-xs">
                <thead class="bg-surface-container-low font-bold text-on-surface-variant border-b border-surface-container">
                  <tr>
                    <th class="px-4 py-3">Waktu (WIB)</th>
                    <th class="px-4 py-3">Aksi Sistem</th>
                    <th class="px-4 py-3">Entitas &amp; Target</th>
                    <th class="px-4 py-3">Pengguna</th>
                    <th class="px-4 py-3">Rincian Data Forensik</th>
                  </tr>
                </thead>
                <tbody id="sistem-audit-tbody" class="divide-y divide-surface-container font-mono text-[11px]"></tbody>
              </table>
            </div>
          `, 'Geser tabel log audit ke kanan untuk melihat rincian forensik.')}
        </div>
      `;

      const inp = document.getElementById('sistem-audit-search-input');
      if (inp) {
        inp.addEventListener('input', (e) => {
          filterAuditLogs(e.target.value, { fromInput: true });
        });
      }
    }

    updateAuditFilterUi();
    renderAuditTableBody();
  }

  function setAuditFilter(cat) {
    if (!requireSuperadmin('Filter Audit Log')) return;
    currentAuditFilter = String(cat || 'ALL').toUpperCase();
    if (!document.getElementById('sistem-audit-shell')) {
      renderAuditSubTab();
      return;
    }
    updateAuditFilterUi();
    renderAuditTableBody();
  }

  function toggleAuditOverrideFilter() {
    currentAuditFilter = currentAuditFilter === 'SUPERADMIN_OVERRIDE' ? 'ALL' : 'SUPERADMIN_OVERRIDE';
    const btn = document.getElementById('btn-audit-filter-override');
    if (btn) {
      btn.textContent = currentAuditFilter === 'SUPERADMIN_OVERRIDE' ? 'Tampilkan Semua Log' : 'Filter Override';
    }
    updateAuditFilterUi();
    renderAuditTableBody();
  }

  function filterAuditLogs(query, opts = {}) {
    if (!requireSuperadmin('Pencarian Audit Log')) return;
    auditSearchQuery = String(query === undefined || query === null ? '' : query);
    if (!document.getElementById('sistem-audit-shell')) {
      renderAuditSubTab();
      return;
    }
    if (!opts.fromInput) {
      const inp = document.getElementById('sistem-audit-search-input');
      if (inp && inp.value !== auditSearchQuery) inp.value = auditSearchQuery;
    }
    renderAuditTableBody();
  }

  function onUserFormRoleChanged(roleVal) {
    const divGroup = document.getElementById('user-form-divisi-group');
    if (divGroup) {
      if (roleVal === 'ketua_divisi' || roleVal === 'anggota_divisi') {
        divGroup.classList.remove('hidden');
      } else {
        divGroup.classList.add('hidden');
      }
    }
  }

  function openUserModal(userId) {
    if (!requireSuperadmin('Manajemen Akun IAM')) return;
    const modal = document.getElementById('modal-user-form');
    if (!modal) return;
    setFormAlert('user-form-error', '');

    const selWilayah = document.getElementById('user-form-wilayah');
    if (selWilayah) {
      const wilayahList = App.util.getWilayahOptionsSafe();
      selWilayah.innerHTML = wilayahList.map(w => `<option value="${esc(w.code)}">${esc(w.name)} (${esc(w.code)})</option>`).join('');
    }

    const titleEl = document.getElementById('user-form-modal-title');
    const inputId = document.getElementById('user-form-id');
    const inputName = document.getElementById('user-form-fullname');
    const inputUser = document.getElementById('user-form-username');
    const inputPhone = document.getElementById('user-form-phone');
    const inputRole = document.getElementById('user-form-role');
    const inputDivisi = document.getElementById('user-form-divisi');
    const inputStatus = document.getElementById('user-form-status');
    const inputPass = document.getElementById('user-form-password');
    const submitButton = document.getElementById('btn-user-form-submit');
    [inputRole, inputDivisi, selWilayah].forEach((input) => { if (input) input.disabled = true; });

    if (userId) {
      const user = Auth.getAllAccounts().find(u => u.id === userId);
      if (user) {
        if (titleEl) titleEl.textContent = 'Edit Akun Pengurus: ' + user.fullName;
        if (inputId) inputId.value = user.id;
        if (inputName) inputName.value = user.fullName;
        if (inputUser) inputUser.value = user.username;
        if (inputPhone) inputPhone.value = user.phone || '';
        if (inputRole) inputRole.value = user.role;
        if (inputDivisi && user.divisi) inputDivisi.value = user.divisi;
        onUserFormRoleChanged(user.role);
        if (selWilayah) selWilayah.value = user.tenantId || 'DPP_PUSAT';
        if (inputStatus) inputStatus.value = user.isActive !== false ? 'active' : 'demisioner';
        if (inputPass) inputPass.value = '';
      }
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Simpan Perubahan Profil';
      }
    } else {
      if (titleEl) titleEl.textContent = 'Tambah Akun Pengurus Baru (8-Role RBAC)';
      if (inputId) inputId.value = '';
      if (inputName) inputName.value = '';
      if (inputUser) inputUser.value = '';
      if (inputPhone) inputPhone.value = '';
      if (inputRole) inputRole.value = 'ketua_divisi';
      if (inputDivisi) inputDivisi.value = 'dakwah';
      onUserFormRoleChanged('ketua_divisi');
      if (selWilayah) selWilayah.value = 'DPP_PUSAT';
      if (inputStatus) inputStatus.value = 'active';
      if (inputPass) inputPass.value = '';
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Menunggu Alur Mandat';
      }
    }

    modal.classList.remove('hidden');
  }

  async function submitUserForm() {
    if (!requireSuperadmin('Simpan Akun IAM')) return;
    if (busy) return;
    setFormAlert('user-form-error', '');
    const inputId = document.getElementById('user-form-id');
    const inputName = document.getElementById('user-form-fullname');
    const inputUser = document.getElementById('user-form-username');
    const inputPhone = document.getElementById('user-form-phone');
    const inputRole = document.getElementById('user-form-role');
    const inputDivisi = document.getElementById('user-form-divisi');
    const inputWilayah = document.getElementById('user-form-wilayah');
    const inputStatus = document.getElementById('user-form-status');
    const inputPass = document.getElementById('user-form-password');

    const fullName = inputName?.value.trim() || '';
    const username = inputUser?.value.trim().toLowerCase() || '';
    if (!fullName || !username) {
      const msg = 'Nama lengkap dan username wajib diisi.';
      setFormAlert('user-form-error', msg);
      App.showToast(msg, 'error');
      return;
    }

    const role = inputRole?.value || 'anggota_divisi';
    const isKadivOrAnggota = role === 'ketua_divisi' || role === 'anggota_divisi';
    const divisiVal = isKadivOrAnggota ? (inputDivisi?.value || 'dakwah') : '';
    const phoneVal = inputPhone?.value.trim().replace(/[^0-9]/g, '') || '';
    const wilayahId = inputWilayah?.value || 'DPP_PUSAT';
    const isActive = inputStatus?.value === 'active';
    const passVal = inputPass?.value || '';

    const submitBtn = document.getElementById('btn-user-form-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan...';
    }

    try {
      const payload = {
        user_id: inputId?.value || undefined,
        wilayah_id: wilayahId,
        username,
        fullname: fullName,
        phone: phoneVal,
        role,
        divisi: divisiVal,
        is_active: isActive
      };
      if (passVal) payload.password = passVal;

      const res = await Repo.call('saveUser', payload);
      if (!res.ok) {
        const errMsg = res.error || 'Gagal menyimpan akun pengurus.';
        setFormAlert('user-form-error', errMsg);
        App.showToast(errMsg, 'error');
        return;
      }

      if (res.data && res.data.user && typeof SistemModule !== 'undefined' && typeof SistemModule.upsertUserInCache === 'function') {
        SistemModule.upsertUserInCache(res.data.user);
      }

      document.getElementById('modal-user-form')?.classList.add('hidden');
      App.showToast(`Akun pengurus ${fullName} berhasil disimpan!`);
      renderIamSubTab();

      if (res.data && res.data.temp_password) {
        showTempPasswordModal(username, fullName, res.data.temp_password, phoneVal);
      }
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Simpan Akun Pengurus';
      }
    }
  }

  async function toggleUserStatus(userId, targetActive) {
    if (!requireSuperadmin('Ubah Status Akun IAM')) return;
    if (!userId || busyUserIds.has(userId)) return;
    const user = Auth.getAllAccounts().find(u => u.id === userId);
    if (!user) return;
    busyUserIds.add(userId);
    renderIamSubTab();
    try {
      const res = await Repo.call('saveUser', {
        user_id: user.id,
        wilayah_id: user.tenantId || 'DPP_PUSAT',
        username: user.username,
        fullname: user.fullName,
        phone: user.phone || '',
        email: user.email || '',
        role: user.role,
        divisi: user.divisi || '',
        is_active: Boolean(targetActive)
      });
      if (!res.ok) {
        App.showToast(res.error || 'Gagal memperbarui status pengurus.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined') {
        if (res.data && res.data.user && typeof SistemModule.upsertUserInCache === 'function') {
          SistemModule.upsertUserInCache(res.data.user);
        }
        if (!targetActive && typeof SistemModule.removeSessionsFromCache === 'function') {
          SistemModule.removeSessionsFromCache([], s => s.userId === userId || s.username === user.username);
        }
      }
      App.showToast(`Status pengurus ${user.fullName} diubah menjadi: ${targetActive ? 'Aktif' : 'Demisioner'}.`);
    } finally {
      busyUserIds.delete(userId);
      renderIamSubTab();
      renderSessionsSubTab();
    }
  }

  function openResetPasswordModal(userId) {
    if (!requireSuperadmin('Reset Kata Sandi IAM')) return;
    const user = Auth.getAllAccounts().find(u => u.id === userId);
    if (!user) return;
    const modal = document.getElementById('modal-reset-password');
    if (!modal) return;
    setFormAlert('reset-pwd-error', '');

    document.getElementById('reset-user-id').value = user.id;
    document.getElementById('reset-user-fullname').value = user.fullName + ' (' + user.role.toUpperCase() + ')';
    document.getElementById('reset-user-username').value = user.username;
    document.getElementById('reset-user-phone').value = user.phone || '';

    generateRandomTempPassword();
    modal.classList.remove('hidden');
  }

  function generateRandomTempPassword() {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const pass = 'APII@' + randomSuffix;
    const inputPass = document.getElementById('reset-new-password');
    if (inputPass) inputPass.value = pass;
  }

  function copyTempPassword(targetId) {
    const onceModal = document.getElementById('modal-temp-password-once');
    const onceInput = document.getElementById('temp-pwd-once-value');
    const resetInput = document.getElementById('reset-new-password');
    const inputPass = (targetId && document.getElementById(targetId))
      || (onceModal && !onceModal.classList.contains('hidden') && onceInput && onceInput.value ? onceInput : null)
      || resetInput
      || onceInput;
    if (!inputPass || !inputPass.value) return;
    if (typeof App !== 'undefined' && App.util && typeof App.util.copyTextSafe === 'function') {
      App.util.copyTextSafe(inputPass.value, inputPass, 'Kata sandi sementara berhasil disalin.');
      return;
    }
    if (typeof inputPass.select === 'function') inputPass.select();
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      Promise.resolve(navigator.clipboard.writeText(inputPass.value))
        .then(() => App.showToast('Kata sandi sementara berhasil disalin.'))
        .catch(() => App.showToast('Izin clipboard ditolak. Silakan salin secara manual.', 'warning'));
    }
  }

  async function submitResetPassword() {
    if (!requireSuperadmin('Reset Kata Sandi IAM')) return;
    if (busy) return;
    setFormAlert('reset-pwd-error', '');
    const userId = document.getElementById('reset-user-id')?.value;
    const phone = document.getElementById('reset-user-phone')?.value;
    const username = document.getElementById('reset-user-username')?.value;
    const name = document.getElementById('reset-user-fullname')?.value;
    const newPass = document.getElementById('reset-new-password')?.value.trim();

    if (!newPass) {
      setFormAlert('reset-pwd-error', 'Kata sandi sementara baru wajib diisi.');
      return;
    }

    const submitBtn = document.getElementById('btn-reset-pwd-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mereset...';
    }
    try {
      const res = await Repo.call('resetUserPassword', {
        target_user_id: userId,
        new_temporary_password: newPass
      });
      if (!res.ok) {
        const msg = res.error || 'Gagal mereset kata sandi.';
        setFormAlert('reset-pwd-error', msg);
        App.showToast(msg, 'error');
        return;
      }
      const tempPass = (res.data && res.data.temp_password) || newPass;
      document.getElementById('modal-reset-password')?.classList.add('hidden');
      App.showToast(`Kata sandi untuk ${username} berhasil direset.`);
      showTempPasswordModal(username, name, tempPass, phone);
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Reset & Tampilkan Sandi';
      }
    }
  }

  function openDeadlockBreakerModal(docType, docId) {
    if (!requireSuperadmin('Deadlock Breaker')) return;
    const queue = getDeadlockItems();
    const item = queue.find(q => q.type === docType && q.id === docId);
    if (!item) {
      App.showToast('Dokumen antrean kebuntuan tidak ditemukan.', 'error');
      return;
    }

    const modal = document.getElementById('modal-deadlock-breaker');
    if (!modal) return;
    setFormAlert('deadlock-form-error', '');

    document.getElementById('deadlock-doc-type').value = docType;
    document.getElementById('deadlock-doc-id').value = docId;
    document.getElementById('deadlock-doc-title').value = `[${item.typeLabel || docType}] ${item.nomor || docId} - ${item.perihal}`;
    document.getElementById('deadlock-reason').value = '';
    document.getElementById('deadlock-ref').value = 'SK-DPP/PLENO-DARURAT/XI/2026';
    document.getElementById('deadlock-agree').checked = false;

    modal.classList.remove('hidden');
  }

  async function submitDeadlockBreaker() {
    if (!requireSuperadmin('Eksekusi Deadlock Breaker')) return;
    if (busy) return;
    setFormAlert('deadlock-form-error', '');
    const docType = document.getElementById('deadlock-doc-type')?.value;
    const docId = document.getElementById('deadlock-doc-id')?.value;
    const reason = document.getElementById('deadlock-reason')?.value.trim();
    const docRef = document.getElementById('deadlock-ref')?.value.trim();
    const agree = document.getElementById('deadlock-agree')?.checked;

    if (!agree) {
      setFormAlert('deadlock-form-error', 'Persetujuan tanggung jawab hukum darurat wajib dicentang.');
      return;
    }
    if (!reason || reason.length < 15) {
      setFormAlert('deadlock-form-error', 'Alasan kedaruratan wajib diisi minimal 15 karakter.');
      return;
    }

    const submitBtn = document.getElementById('btn-deadlock-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Memproses...';
    }
    try {
      const res = await Repo.call('executeDeadlockBreaker', {
        doc_type: docType,
        doc_id: docId,
        reason,
        doc_ref: docRef
      });
      if (!res.ok) {
        const msg = res.error || 'Gagal mengeksekusi pengesahan darurat.';
        setFormAlert('deadlock-form-error', msg);
        App.showToast(msg, 'error');
        return;
      }

      if (typeof SistemModule !== 'undefined' && typeof SistemModule.removeDeadlockFromCache === 'function') {
        SistemModule.removeDeadlockFromCache(docType, docId);
      }

      document.getElementById('modal-deadlock-breaker')?.classList.add('hidden');
      App.showToast('Deadlock Breaker berhasil. Dokumen disahkan darurat dan dicatat ke Audit Trail.');
      renderDeadlockBreakerSubTab();

      const targetKetum = App.util.resolveOfficerSafe('ketua', 'DPP_PUSAT');
      const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n*PEMBERITAHUAN DEADLOCK BREAKER*\n\nTipe: ${docType}\nID: ${docId}\nDasar: ${docRef}\nAlasan: ${reason}`;
      App.showWhatsAppRelayModal(targetKetum.name, targetKetum.roleLabel || targetKetum.role, targetKetum.phone, msg);
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Eksekusi Pengesahan Darurat';
      }
    }
  }

  function setWilayahModalMode(isEdit, wilayah) {
    const modal = document.getElementById('modal-wilayah-form');
    if (!modal) return;
    const titleEl = modal.querySelector('h3');
    const codeInput = document.getElementById('wilayah-code');
    const submitBtn = document.getElementById('btn-wilayah-submit');
    if (isEdit && wilayah) {
      if (titleEl) titleEl.textContent = `Edit Wilayah Federasi: ${wilayah.code}`;
      if (codeInput) codeInput.readOnly = true;
      if (submitBtn) submitBtn.textContent = 'Simpan Perubahan Wilayah';
    } else {
      if (titleEl) titleEl.textContent = 'Daftarkan DPW Federasi Baru';
      if (codeInput) codeInput.readOnly = false;
      if (submitBtn) submitBtn.textContent = 'Daftarkan Wilayah';
    }
  }

  function openTambahWilayahModal() {
    if (!requireSuperadmin('Registrasi DPW Baru')) return;
    const modal = document.getElementById('modal-wilayah-form');
    if (!modal) return;
    editingWilayahCode = null;
    setFormAlert('wilayah-form-error', '');
    setWilayahModalMode(false, null);
    document.getElementById('wilayah-name').value = '';
    document.getElementById('wilayah-code').value = '';
    document.getElementById('wilayah-slug').value = '';
    document.getElementById('wilayah-city').value = '';
    document.getElementById('wilayah-phone').value = '';
    document.getElementById('wilayah-address').value = '';
    modal.classList.remove('hidden');
  }

  function openEditWilayahModal(code) {
    if (!requireSuperadmin('Edit Wilayah Federasi')) return;
    const db = State.getDb();
    const w = (db.wilayah || []).find(item => item.code === code || item.id === code);
    if (!w) {
      App.showToast('Data wilayah tidak ditemukan.', 'error');
      return;
    }
    const modal = document.getElementById('modal-wilayah-form');
    if (!modal) return;
    editingWilayahCode = w.code;
    setFormAlert('wilayah-form-error', '');
    setWilayahModalMode(true, w);
    document.getElementById('wilayah-name').value = w.name || '';
    document.getElementById('wilayah-code').value = w.code || '';
    document.getElementById('wilayah-slug').value = w.slug || '';
    document.getElementById('wilayah-city').value = w.city || '';
    document.getElementById('wilayah-phone').value = w.phone || '';
    document.getElementById('wilayah-address').value = w.address || '';
    modal.classList.remove('hidden');
  }

  async function submitWilayahForm() {
    if (!requireSuperadmin('Simpan Wilayah Federasi')) return;
    if (busy) return;
    setFormAlert('wilayah-form-error', '');
    const name = document.getElementById('wilayah-name')?.value.trim();
    const code = document.getElementById('wilayah-code')?.value.trim().toUpperCase();
    const slug = document.getElementById('wilayah-slug')?.value.trim().toLowerCase();
    const city = document.getElementById('wilayah-city')?.value.trim();
    const phone = document.getElementById('wilayah-phone')?.value.trim();
    const address = document.getElementById('wilayah-address')?.value.trim();

    if (!name || !code) {
      setFormAlert('wilayah-form-error', 'Nama wilayah dan kode unik DPW wajib diisi.');
      return;
    }

    const isEdit = Boolean(editingWilayahCode);
    const submitBtn = document.getElementById('btn-wilayah-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'Menyimpan...' : 'Mendaftarkan...';
    }
    try {
      const db = State.getDb();
      const existing = isEdit ? (db.wilayah || []).find(item => item.code === editingWilayahCode) : null;
      const action = isEdit ? 'updateWilayah' : 'registerNewWilayah';
      const payload = isEdit
        ? {
            id: (existing && existing.id) || editingWilayahCode,
            wilayah_id: editingWilayahCode,
            kode: editingWilayahCode,
            code: editingWilayahCode,
            nama: name,
            name,
            slug: slug || editingWilayahCode.toLowerCase(),
            city: city || 'Ibu Kota Provinsi',
            phone: phone || '',
            alamat: address || '',
            address: address || ''
          }
        : {
            kode: code,
            nama: name,
            slug: slug || code.toLowerCase().replace(/^dpw[_-]/, ''),
            city: city || 'Ibu Kota Provinsi',
            phone: phone || '',
            alamat: address || ''
          };

      const res = await Repo.call(action, payload);
      if (!res.ok) {
        const msg = res.error || (isEdit ? 'Gagal memperbarui wilayah.' : 'Gagal mendaftarkan wilayah baru.');
        setFormAlert('wilayah-form-error', msg);
        App.showToast(msg, 'error');
        return;
      }

      const rawW = (res.data && res.data.wilayah) || { id: (existing && existing.id) || code, code, name, slug, city, phone, address, isActive: existing ? existing.isActive !== false : false };
      const savedW = (typeof SistemModule !== 'undefined' && typeof SistemModule.upsertWilayahInCache === 'function')
        ? SistemModule.upsertWilayahInCache(rawW)
        : rawW;
      if (savedW && savedW.isActive !== false && typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) {
        const tIdx = CONFIG.TENANTS.findIndex(t => t.code === savedW.code);
        if (tIdx >= 0) CONFIG.TENANTS[tIdx] = Object.assign({}, CONFIG.TENANTS[tIdx], savedW);
        else CONFIG.TENANTS.push(savedW);
      }

      if (App.util && typeof App.util.setupTenantSwitcher === 'function') {
        App.util.setupTenantSwitcher();
      }
      editingWilayahCode = null;
      document.getElementById('modal-wilayah-form')?.classList.add('hidden');
      App.showToast(isEdit ? `Wilayah ${name} (${code}) berhasil diperbarui.` : `Wilayah ${name} (${code}) disimpan sebagai draf.`);
      await loadWilayahRegistry();
      renderSettingsSubTab();
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = editingWilayahCode ? 'Simpan Perubahan Wilayah' : 'Daftarkan Wilayah';
      }
    }
  }

  async function revokeSession(sessionKey) {
    if (!requireSuperadmin('Cabut Sesi Perangkat')) return;
    if (!sessionKey || busySessionIds.has(sessionKey)) return;
    const db = State.getDb();
    const sessions = Array.isArray(db.sessions) ? db.sessions : [];
    const target = sessions.find(s => s.sessionId === sessionKey || s.token === sessionKey);
    const payload = target && target.sessionId && !target.token
      ? { session_id: target.sessionId }
      : { session_id: (target && target.sessionId) || sessionKey, token: (target && target.token) || sessionKey };
    busySessionIds.add(sessionKey);
    renderSessionsSubTab();
    try {
      const res = await Repo.call('revokeSession', payload);
      if (!res.ok) {
        App.showToast(res.error || 'Gagal mencabut sesi perangkat.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.removeSessionsFromCache === 'function') {
        SistemModule.removeSessionsFromCache([sessionKey, target && target.sessionId, target && target.token].filter(Boolean));
      }
      App.showToast('Izin sesi perangkat berhasil dicabut.');
    } finally {
      busySessionIds.delete(sessionKey);
      renderSessionsSubTab();
    }
  }

  async function revokeAllOtherSessions() {
    if (!requireSuperadmin('Cabut Semua Sesi Lain')) return;
    if (busy) return;
    const cur = Auth.getCurrentUser();
    const curToken = Auth.getToken();
    const db = State.getDb();
    const others = (db.sessions || []).filter(s => {
      const hasKey = Boolean(s.sessionId || s.token);
      if (!hasKey) return false;
      if (s.isCurrent) return false;
      if (curToken && s.token && s.token === curToken) return false;
      if (cur && s.username === cur.username) return false;
      return true;
    });
    if (others.length === 0) {
      App.showToast('Tidak ada sesi perangkat lain yang aktif.', 'warning');
      return;
    }
    busy = true;
    try {
      const results = await Promise.all(others.map(s => {
        const key = s.sessionId || s.token;
        const payload = s.sessionId && !s.token ? { session_id: s.sessionId } : { session_id: key, token: s.token || key };
        return Repo.call('revokeSession', payload);
      }));
      const okCount = results.filter(r => r && r.ok).length;
      const revokedKeys = others.filter((_, i) => results[i] && results[i].ok).flatMap(s => [s.sessionId, s.token].filter(Boolean));
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.removeSessionsFromCache === 'function') {
        SistemModule.removeSessionsFromCache(revokedKeys);
      }
      App.showToast(`${okCount} sesi perangkat lain berhasil dicabut.`);
      renderSessionsSubTab();
    } finally {
      busy = false;
    }
  }

  function setCmsModalMode(isEdit, item) {
    const modal = document.getElementById('modal-cms-form');
    if (!modal) return;
    const titleEl = modal.querySelector('h3');
    const submitBtn = document.getElementById('btn-cms-submit');
    if (isEdit && item) {
      if (titleEl) titleEl.textContent = `Edit Warta / Maklumat (${item.id})`;
      if (submitBtn) submitBtn.textContent = 'Simpan Perubahan Warta';
    } else {
      if (titleEl) titleEl.textContent = 'Tulis Warta / Maklumat Live';
      if (submitBtn) submitBtn.textContent = 'Publikasikan ke Publik';
    }
  }

  function openTambahWartaCmsModal() {
    if (!requireSuperadmin('Redaksi Mini-CMS')) return;
    const modal = document.getElementById('modal-cms-form');
    if (!modal) return;
    editingCmsId = null;
    setFormAlert('cms-form-error', '');
    setCmsModalMode(false, null);
    document.getElementById('cms-title').value = '';
    document.getElementById('cms-ringkasan').value = '';
    document.getElementById('cms-konten').value = '';
    document.getElementById('cms-kategori').value = 'Warta Dakwah';
    document.getElementById('cms-visibility').value = 'PUBLIC';
    modal.classList.remove('hidden');
  }

  function openEditCmsModal(cmsId) {
    if (!requireSuperadmin('Edit Warta Mini-CMS')) return;
    const db = State.getDb();
    const item = (db.cms || []).find(c => c.id === cmsId);
    if (!item) {
      App.showToast('Artikel warta tidak ditemukan.', 'error');
      return;
    }
    const modal = document.getElementById('modal-cms-form');
    if (!modal) return;
    editingCmsId = item.id;
    setFormAlert('cms-form-error', '');
    setCmsModalMode(true, item);
    document.getElementById('cms-title').value = item.judul || '';
    document.getElementById('cms-ringkasan').value = item.ringkasan || '';
    document.getElementById('cms-konten').value = item.konten || item.ringkasan || '';
    document.getElementById('cms-kategori').value = item.kategori || 'Warta Dakwah';
    document.getElementById('cms-visibility').value = item.visibility || 'PUBLIC';
    modal.classList.remove('hidden');
  }

  async function submitCmsForm() {
    if (!requireSuperadmin('Simpan Warta Mini-CMS')) return;
    if (busy) return;
    setFormAlert('cms-form-error', '');
    const title = document.getElementById('cms-title')?.value.trim();
    const ringkasan = document.getElementById('cms-ringkasan')?.value.trim();
    const konten = document.getElementById('cms-konten')?.value.trim();
    const kategori = document.getElementById('cms-kategori')?.value || 'Warta Dakwah';
    const visibility = document.getElementById('cms-visibility')?.value || 'PUBLIC';

    if (!title || !ringkasan) {
      setFormAlert('cms-form-error', 'Judul dan ringkasan warta wajib diisi.');
      return;
    }

    const targetId = editingCmsId;
    const isEdit = Boolean(targetId);
    const submitBtn = document.getElementById('btn-cms-submit');
    const idleBtnLabel = isEdit ? 'Simpan Perubahan Warta' : 'Publikasikan ke Publik';
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'Menyimpan...' : 'Mempublikasikan...';
    }
    try {
      const user = Auth.getCurrentUser();
      const payload = {
        wilayah_id: user?.tenantId || 'DPP_PUSAT',
        kategori,
        judul: title,
        ringkasan,
        konten: konten || ringkasan,
        visibility
      };
      if (isEdit) payload.id = targetId;

      const res = await Repo.call(isEdit ? 'updatePublicContent' : 'savePublicContent', payload);
      if (!res.ok) {
        const msg = res.error || 'Gagal menyimpan warta publik.';
        setFormAlert('cms-form-error', msg);
        App.showToast(msg, 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.upsertCmsInCache === 'function') {
        SistemModule.upsertCmsInCache(
          res.data && res.data.content,
          { id: targetId || ('CMS-' + Date.now()), tenantId: user?.tenantId || 'DPP_PUSAT', judul: title, kategori, penulis: user?.fullName || 'Humas', tanggal: App.util.formatTanggal(), ringkasan, konten: konten || ringkasan, visibility, status: 'PUBLISHED' }
        );
      }
      editingCmsId = null;
      document.getElementById('modal-cms-form')?.classList.add('hidden');
      App.showToast(isEdit ? 'Artikel warta berhasil diperbarui.' : 'Warta berhasil diterbitkan.');
      renderCmsSubTab();
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = editingCmsId ? idleBtnLabel : 'Publikasikan ke Publik';
      }
    }
  }

  async function toggleCmsPublishStatus(cmsId) {
    if (!requireSuperadmin('Ubah Status Publikasi CMS')) return;
    if (!cmsId || busyCmsIds.has(cmsId)) return;
    const db = State.getDb();
    const item = (db.cms || []).find(c => c.id === cmsId);
    if (!item) return;
    const isPublished = (item.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED';
    const nextStatus = isPublished ? 'UNPUBLISHED' : 'PUBLISHED';
    busyCmsIds.add(cmsId);
    renderCmsSubTab();
    try {
      const res = await Repo.call('updatePublicContent', {
        id: item.id,
        status: nextStatus
      });
      if (!res || !res.ok) {
        App.showToast((res && res.error) || 'Gagal memperbarui status publikasi warta.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.upsertCmsInCache === 'function') {
        SistemModule.upsertCmsInCache(
          res.data && res.data.content,
          Object.assign({}, item, { status: nextStatus })
        );
      }
      App.showToast(nextStatus === 'PUBLISHED' ? 'Artikel warta diterbitkan kembali.' : 'Artikel warta ditarik dari publikasi.');
    } finally {
      busyCmsIds.delete(cmsId);
      renderCmsSubTab();
    }
  }

  function confirmDeleteCms(cmsId) {
    if (!requireSuperadmin('Hapus Warta Mini-CMS')) return;
    if (!cmsId) return;
    const db = State.getDb();
    const item = (db.cms || []).find(c => c.id === cmsId);
    const title = (item && item.judul) || cmsId;
    App.openConfirmDialog(
      'Hapus Artikel Warta',
      `Apakah Anda yakin ingin menghapus artikel "${title}" secara permanen dari Mini-CMS?`,
      async () => {
        if (busy) return;
        busy = true;
        try {
          const res = await Repo.call('deletePublicContent', { id: cmsId });
          if (!res || !res.ok) {
            App.showToast((res && res.error) || 'Gagal menghapus artikel warta.', 'error');
            return;
          }
          if (typeof SistemModule !== 'undefined' && typeof SistemModule.removeCmsFromCache === 'function') {
            SistemModule.removeCmsFromCache(cmsId);
          }
          App.showToast(`Artikel "${title}" berhasil dihapus.`);
          renderCmsSubTab();
        } finally {
          busy = false;
        }
      }
    );
  }

  return {
    init: ensureBound,
    render: renderSistemWorkspace,
    resetTransientState: (session) => {
      currentSettingsScope = session?.user?.tenantId || 'DPP_PUSAT';
      loadedBrandingScope = '';
      loadingBrandingScope = '';
      currentAuditFilter = 'ALL';
      currentActiveSistemTab = 'iam';
      auditSearchQuery = '';
      currentIamView = 'users';
      selectedDriveFolder = 'ALL';
      editingWilayahCode = null;
      editingCmsId = null;
      const cAudit = document.getElementById('subtab-audit-content');
      if (cAudit) cAudit.innerHTML = '';
    },
    switchSistemSubTab,
    switchIamView,
    loadMandates,
    openMandateProposalModal,
    decideMandate,
    revokeMandate,
    onUserFormRoleChanged,
    openRegistrasiDpwBaruModal: openTambahWilayahModal,
    openTambahWilayahModal,
    openEditWilayahModal,
    submitWilayahForm,
    openUserModal,
    submitUserForm,
    toggleUserStatus,
    openResetPasswordModal,
    generateRandomTempPassword,
    copyTempPassword,
    submitResetPassword,
    openDeadlockBreakerModal,
    submitDeadlockBreaker,
    saveMasterSettings,
    savePublicPortalControls,
    selectPublicKtaStatus,
    switchSettingsScope,
    syncSettingsPreview,
    resetSettingsToDefault,
    handleImageFileUpload,
    updateUploadThumbnail,
    clearUploadedImage,
    toggleTtdUploadView,
    toggleStempelUploadView,
    revokeSession,
    revokeAllOtherSessions,
    openTambahWartaCmsModal,
    openEditCmsModal,
    submitCmsForm,
    toggleCmsPublishStatus,
    confirmDeleteCms,
    broadcastCmsWa,
    selectDriveFolder,
    filterAuditLogs,
    setAuditFilter,
    toggleAuditOverrideFilter
  };
})();
