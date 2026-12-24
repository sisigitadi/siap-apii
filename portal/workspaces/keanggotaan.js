/**
 * SIAP APII Enterprise v3.2.0 - Workspace 6: Keanggotaan Nasional & KTA CR80 2-Sisi
 * Fullstack server-authoritative UI: reads from Repo-populated cache, writes via Repo.call,
 * fetches private KTP/pasfoto via getDriveFile, and renders loading/empty/error states (R-27).
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.keanggotaan = (() => {
  let currentKtaSide = 'front'; // 'front' | 'back'
  let currentKtaAnggota = null;
  let ktpFetchSeq = 0;
  let ktaPhotoSeq = 0;
  let currentKtpMemberId = null;
  let currentKtpFileId = '';
  let currentKtpWilayahId = '';
  let repoUnsubscribe = null;
  let controlsBound = false;

  const busyVerifyIds = new Set();
  const busyApproveIds = new Set();

  function escapeHtml(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function maskNikSafe(nik) {
    if (typeof State !== 'undefined' && typeof State.maskNik === 'function') {
      return State.maskNik(nik);
    }
    if (!nik) return '-';
    const s = String(nik).trim();
    if (s.length <= 4) return '*'.repeat(s.length);
    if (s.length <= 8) return s.slice(0, 2) + '*'.repeat(s.length - 4) + s.slice(-2);
    return s.slice(0, 4) + '*'.repeat(Math.max(4, s.length - 8)) + s.slice(-4);
  }

  function getMonogramText(name) {
    const parts = String(name || 'AP').replace(/[^A-Za-z\s]/g, '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || 'AP').slice(0, 2).toUpperCase();
  }

  function getKeanggotaanList() {
    if (typeof KeanggotaanModule !== 'undefined' && typeof KeanggotaanModule.getAnggotaList === 'function') {
      return KeanggotaanModule.getAnggotaList();
    }
    return [];
  }

  function getMemberById(anggotaId) {
    if (typeof KeanggotaanModule !== 'undefined' && typeof KeanggotaanModule.getById === 'function') {
      return KeanggotaanModule.getById(anggotaId);
    }
    return getKeanggotaanList().find(m => m.id === anggotaId || m.nia === anggotaId) || null;
  }

  function getRepoStatus() {
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      return Repo.status('keanggotaan');
    }
    return { state: 'ready', error: null, code: null };
  }

  function isOwnMemberRecord(a, user) {
    if (!a || !user) return false;
    const uEmail = String(user.email || '').trim().toLowerCase();
    const aEmail = String(a.email || '').trim().toLowerCase();
    if (uEmail && aEmail && uEmail === aEmail) return true;
    const uPhone = String(user.phone || '').replace(/\D/g, '');
    const aPhone = String(a.telepon || a.noWa || '').replace(/\D/g, '');
    if (uPhone && aPhone && uPhone === aPhone) return true;
    return false;
  }

  function canMutateMemberTenant(a, user) {
    if (!user || !a) return false;
    if (user.role === 'superadmin') return true;
    const homeTenant = user.homeTenantId || user.tenantId;
    return !a.tenantId || homeTenant === a.tenantId;
  }

  function canViewKtpRecord(a, user) {
    if (!user || !a) return false;
    if (user.role === 'superadmin') return true;
    const homeTenant = user.homeTenantId || user.tenantId;
    if (['ketua', 'sekretaris', 'bendahara'].includes(user.role) && (!a.tenantId || homeTenant === a.tenantId)) {
      return true;
    }
    return isOwnMemberRecord(a, user);
  }

  function renderKtaStepTracker(a) {
    const status = String(a.status || 'MENUNGGU_VERIFIKASI').toUpperCase();
    if (typeof App !== 'undefined' && App.util && typeof App.util.renderWorkflowStepper === 'function' && status !== 'REJECTED') {
      const stepIdx = status === 'APPROVED' ? 3 : (status === 'VERIFIED_SEKRETARIS' ? 2 : 1);
      const nextActor = stepIdx === 1 ? 'Sekretaris' : (stepIdx === 2 ? 'Ketua' : 'Aktif');
      return `<div class="mt-1.5">${App.util.renderWorkflowStepper(['Pendaftaran', 'Verifikasi KTP', 'KTA Aktif'], stepIdx, nextActor)}</div>`;
    }
    const isRejected = status === 'REJECTED';
    const isVerified = status === 'VERIFIED_SEKRETARIS' || status === 'APPROVED';
    const isApproved = status === 'APPROVED';

    const step1Class = 'bg-[#EAF3E0] text-[#143D17] border-[#1E6B2E]';
    const step2Class = isRejected
      ? 'bg-[#FCEAEA] text-[#9A2121] border-[#B3261E]'
      : (isVerified ? 'bg-[#EAF3E0] text-[#143D17] border-[#1E6B2E]' : 'bg-[#FCF1DF] text-[#7A4B12] border-[#D9E2DC]');
    const step3Class = isApproved
      ? 'bg-[#EAF3E0] text-[#143D17] border-[#1E6B2E]'
      : (isRejected ? 'bg-[#F3F5F3] text-[#4B5563] border-[#D9E2DC]' : (isVerified ? 'bg-[#FCF1DF] text-[#7A4B12] border-[#D9E2DC]' : 'bg-[#F3F5F3] text-[#4B5563] border-[#D9E2DC]'));

    const step2Label = isRejected ? '2. Verifikasi KTP: Ditolak' : (isVerified ? '2. Verifikasi KTP: Lolos' : '2. Menunggu Verifikasi Sekretaris');
    const step3Label = isApproved ? '3. KTA & NIA Sah: Aktif' : (isVerified ? '3. Menunggu Pengesahan Ketua' : '3. Pengesahan Ketua');

    return `
      <div class="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] font-semibold">
        <span class="px-2 py-0.5 rounded border ${step1Class}">1. Pendaftaran UU PDP</span>
        <span class="px-2 py-0.5 rounded border ${step2Class}">${escapeHtml(step2Label)}</span>
        <span class="px-2 py-0.5 rounded border ${step3Class}">${escapeHtml(step3Label)}</span>
      </div>
    `;
  }

  function renderMemberSummaryPanel(visibleAnggota, user) {
    const ws = document.getElementById('workspace-keanggotaan');
    if (!ws) return;
    let summaryEl = document.getElementById('keanggotaan-member-summary');
    if (!summaryEl) {
      const tableCard = ws.querySelector('.responsive-table-scroll-wrap')?.closest('.rounded-2xl') || ws.querySelector('table')?.closest('.rounded-2xl');
      summaryEl = document.createElement('div');
      summaryEl.id = 'keanggotaan-member-summary';
      summaryEl.className = 'flex flex-col gap-3';
      if (tableCard && tableCard.parentNode === ws) {
        ws.insertBefore(summaryEl, tableCard);
      } else {
        ws.appendChild(summaryEl);
      }
    }

    const totalCount = visibleAnggota.length;
    const activeCount = visibleAnggota.filter(a => a.status === 'APPROVED').length;
    const processCount = visibleAnggota.filter(a => a.status !== 'APPROVED' && a.status !== 'REJECTED' && a.status !== 'INACTIVE').length;
    const ownRecords = (user && user.role === 'anggota_divisi')
      ? visibleAnggota.filter(a => isOwnMemberRecord(a, user))
      : [];

    let html = `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="p-3.5 rounded-xl bg-surface-container-lowest border border-surface-container flex items-center justify-between shadow-sm">
          <div>
            <span class="text-xs font-semibold text-on-surface-variant block">Pendaftar KTA (Aktif &amp; Proses)</span>
            <strong class="tabular-nums font-display text-lg text-on-surface">${totalCount} Kader</strong>
          </div>
          <span class="material-symbols-outlined text-primary text-[26px]" aria-hidden="true">badge</span>
        </div>
        <div class="p-3.5 bg-[#EAF3E0] border border-[#1E6B2E] flex items-center justify-between">
          <div>
            <span class="text-xs font-semibold text-[#143D17] block">KTA Aktif Resmi</span>
            <strong class="tabular-nums font-display text-lg text-[#143D17]">${activeCount} Aktif</strong>
          </div>
          <span class="material-symbols-outlined text-[#143D17] text-[26px]" aria-hidden="true">verified</span>
        </div>
        <div class="p-3.5 bg-[#FCF1DF] border border-[#D9E2DC] flex items-center justify-between">
          <div>
            <span class="text-xs font-semibold text-[#7A4B12] block">Dalam Proses Verifikasi / Pengesahan</span>
            <strong class="tabular-nums font-display text-lg text-[#7A4B12]">${processCount} Berkas</strong>
          </div>
          <span class="material-symbols-outlined text-[#7A4B12] text-[26px]" aria-hidden="true">hourglass_top</span>
        </div>
      </div>
    `;

    if (ownRecords.length > 0) {
      html += `
        <div class="p-4 rounded-xl bg-emerald-50/70 border border-emerald-300 flex flex-col gap-2">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">assignment_ind</span>
            <h3 class="font-display font-bold text-sm text-on-surface">Status Pengajuan KTA Pribadi Anda</h3>
          </div>
          ${ownRecords.map(rec => `
            <div class="p-3 rounded-lg bg-surface-container-lowest border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p class="text-xs font-bold text-on-surface">${escapeHtml(rec.namaLengkap || '-')} <span class="font-mono text-primary">(${escapeHtml(rec.nia && rec.nia !== 'MENUNGGU_PENGESAHAN' ? rec.nia : 'NIA Menunggu Pengesahan')})</span></p>
                ${renderKtaStepTracker(rec)}
              </div>
              <div class="flex items-center gap-2 shrink-0">
                ${rec.status === 'APPROVED'
                  ? `<button type="button" data-ws-action="open-kta-modal" data-id="${escapeHtml(rec.id)}" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-primary text-white font-bold text-xs hover:bg-primary-container">Lihat KTA Saya</button>`
                  : `<button type="button" data-ws-action="open-ktp-viewer-modal" data-id="${escapeHtml(rec.id)}" class="min-h-[44px] px-3 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">Berkas KTP Saya</button>`
                }
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    summaryEl.innerHTML = html;
  }

  function getLicenseBadgeMeta(level) {
    const num = Number(level) || 1;
    const def = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DAI_LICENSES))
      ? (CONFIG.DAI_LICENSES.find(l => l.level === num) || CONFIG.DAI_LICENSES[0])
      : { level: 1, name: 'Tingkat 1 - Kader Da\'i Muda', badgeColor: '#0284c7' };
    // High-contrast WCAG AA pill classes for table view
    const styleMap = {
      1: 'bg-[#E7F2F5] text-[#1D5C85] border border-[#6FA8C9]',
      2: 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]',
      3: 'bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]'
    };
    return {
      level: num,
      name: def.name,
      pillClass: styleMap[num] || styleMap[1],
      cardBg: def.badgeColor || '#0284c7'
    };
  }

  async function reloadKeanggotaan() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function')
      ? Auth.getCurrentUser()
      : null;
    const tenant = (user && user.tenantId) || (typeof CONFIG !== 'undefined' ? CONFIG.DEFAULT_TENANT : 'DPP_PUSAT');
    if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
      return Repo.loadWorkspace('keanggotaan', { tenant });
    }
    renderKeanggotaanWorkspace();
    return { ok: true };
  }

  function updateStatusBanner(status) {
    const banner = document.getElementById('keanggotaan-status-banner');
    const reloadBtn = document.getElementById('btn-keanggotaan-reload');
    const isLoading = status && status.state === 'loading';

    if (reloadBtn) {
      reloadBtn.disabled = isLoading;
      reloadBtn.textContent = isLoading ? 'Memuat...' : 'Muat Ulang Data';
    }

    if (!banner) return;
    if (isLoading) {
      banner.className = 'p-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface text-xs font-semibold flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin text-primary" aria-hidden="true">progress_activity</span><span>Memuat daftar pendaftaran kader dan data KTA nasional dari server...</span>';
      banner.classList.remove('hidden');
      return;
    }

    if (status && status.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>${escapeHtml(status.error || 'Gagal memuat data keanggotaan dari server.')}</span>
        </div>
        <button type="button" data-keanggotaan-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-tertiary focus:ring-offset-2">
          Coba Lagi
        </button>
      `;
      banner.classList.remove('hidden');
      return;
    }

    banner.classList.add('hidden');
    banner.innerHTML = '';
  }

  function renderKeanggotaanWorkspace() {
    const tbody = document.getElementById('anggota-table-body');
    if (!tbody) return;

    const status = getRepoStatus();
    updateStatusBanner(status);

    const allAnggota = getKeanggotaanList();
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function')
      ? Auth.getCurrentUser()
      : null;

    const visibleAnggota = allAnggota.filter((a) => {
      if (user && user.role === 'anggota_divisi' && isOwnMemberRecord(a, user)) {
        return true;
      }
      if (typeof App !== 'undefined' && App.util && typeof App.util.isScopedRecordVisible === 'function') {
        if (!App.util.isScopedRecordVisible(a.tenantId)) return false;
      }
      if (user && user.isNationalExecutive && user.tenantId && user.tenantId !== 'DPP_PUSAT') {
        return !a.tenantId || a.tenantId === user.tenantId;
      }
      return true;
    });

    renderMemberSummaryPanel(visibleAnggota, user);

    if (status.state === 'loading' && visibleAnggota.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center text-xs text-on-surface-variant">
            <div class="inline-flex items-center gap-2 font-semibold">
              <span class="material-symbols-outlined text-[18px] animate-spin text-primary" aria-hidden="true">progress_activity</span>
              <span>Memuat data keanggotaan dan KTA dari server...</span>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    if (status.state === 'error' && visibleAnggota.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center">
            <div class="max-w-md mx-auto flex flex-col items-center gap-3 text-xs text-on-error-container">
              <p class="font-bold">Data keanggotaan gagal dimuat</p>
              <p class="text-on-surface-variant">${escapeHtml(status.error || 'Terjadi kendala saat menghubungi server.')}</p>
              <button type="button" data-keanggotaan-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
                Coba Lagi
              </button>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    if (visibleAnggota.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center">
            <div class="max-w-md mx-auto flex flex-col items-center gap-3 text-xs text-on-surface-variant">
              <p class="font-bold text-on-surface">Belum ada data keanggotaan pada wilayah ini</p>
              <p>Pendaftaran kader baru atau KTA aktif akan tampil di daftar ini.</p>
              <button type="button" data-keanggotaan-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-primary">
                Muat Ulang Data
              </button>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    const canVerify = typeof Auth !== 'undefined' && Auth.hasPermission('kta:verify');
    const canApprove = typeof Auth !== 'undefined' && Auth.hasPermission('kta:approve');

    let rowsHtml = '';
    visibleAnggota.forEach((a) => {
      const safeId = escapeHtml(a.id);
      const safeName = escapeHtml(a.namaLengkap || '-');
      const safeNik = escapeHtml(maskNikSafe(a.nik || a.nikMasked));
      const safeNia = escapeHtml(a.nia && a.nia !== 'MENUNGGU_PENGESAHAN' ? a.nia : 'MENUNGGU PENGESAHAN');
      const safeWilayah = escapeHtml(a.wilayah || a.tenantId || '-');

      let statusBadge = '';
      if (a.status === 'APPROVED') {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-[3px] text-[11px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">KTA AKTIF RESMI</span>';
      } else if (a.status === 'VERIFIED_SEKRETARIS') {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-[3px] text-[11px] font-mono font-bold bg-[#E7F2F5] text-[#1D5C85] border border-[#6FA8C9]">LOLOS VERIFIKASI SEKRETARIS</span>';
      } else if (a.status === 'REJECTED') {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-[3px] text-[11px] font-mono font-bold bg-[#FCEAEA] text-[#9A2121] border border-[#B3261E]">BERKAS DITOLAK</span>';
      } else if (a.status === 'INACTIVE') {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-[3px] text-[11px] font-mono font-bold bg-[#F3F5F3] text-[#4B5563] border border-[#D9E2DC]">KTA NONAKTIF</span>';
      } else {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-[3px] text-[11px] font-mono font-bold bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]">MENUNGGU VERIFIKASI</span>';
      }

      const isVerifyBusy = busyVerifyIds.has(a.id);
      const isApproveBusy = busyApproveIds.has(a.id);
      const tenantMutable = canMutateMemberTenant(a, user);
      const allowKtpView = canViewKtpRecord(a, user);
      const wilayahAuthorityLabel = a.wilayah || a.tenantId || 'Wilayah Terkait';
      const isOwnPending = user && user.role === 'anggota_divisi' && isOwnMemberRecord(a, user) && a.status !== 'APPROVED';

      let actionsHtml = '';
      if (a.status === 'APPROVED') {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-2">
            ${allowKtpView ? `
              <button type="button" data-ws-action="open-ktp-viewer-modal" data-id="${safeId}" class="min-h-[44px] px-3 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface border border-surface-container-highest font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-slate-500">
                Berkas KTP
              </button>
            ` : ''}
            <button type="button" data-ws-action="open-kta-modal" data-id="${safeId}" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
              Lihat KTA CR80 2-Sisi
            </button>
          </div>
        `;
      } else if (a.status === 'VERIFIED_SEKRETARIS') {
        if (canApprove && tenantMutable) {
          const curLevel = Number(a.tingkatLisensi) || 1;
          actionsHtml = `
            <div class="flex flex-wrap items-center justify-end gap-2">
              <select id="kta-license-select-${safeId}" aria-label="Pilih jenjang lisensi untuk ${safeName}" ${isApproveBusy ? 'disabled' : ''} class="min-h-[44px] px-2.5 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest text-on-surface text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary">
                <option value="1" ${curLevel === 1 ? 'selected' : ''}>Tingkat 1 (Da'i Muda)</option>
                <option value="2" ${curLevel === 2 ? 'selected' : ''}>Tingkat 2 (Da'i Madya)</option>
                <option value="3" ${curLevel === 3 ? 'selected' : ''}>Tingkat 3 (Pakar Senior)</option>
              </select>
              ${allowKtpView ? `
                <button type="button" data-ws-action="open-ktp-viewer-modal" data-id="${safeId}" class="min-h-[44px] px-3 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface border border-surface-container-highest font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-slate-500">
                  Cek KTP
                </button>
              ` : ''}
              <button type="button" id="btn-approve-kta-${safeId}" data-kta-approve-btn="${safeId}" ${isApproveBusy ? 'disabled' : ''} data-ws-action="approve-kta-ketua" data-id="${safeId}" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-primary text-white font-bold text-xs hover:bg-primary-container disabled:opacity-60 disabled:cursor-not-allowed shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
                ${isApproveBusy ? 'Mengesahkan...' : 'Sahkan KTA (Ketua)'}
              </button>
            </div>
          `;
        } else if (canApprove && !tenantMutable) {
          actionsHtml = `<span class="inline-block px-2.5 py-1 rounded bg-surface-container text-on-surface border border-surface-container-highest text-[11px] font-semibold">Kewenangan ${escapeHtml(wilayahAuthorityLabel)}</span>`;
        } else {
          actionsHtml = `
            <div class="flex flex-wrap items-center justify-end gap-2">
              ${allowKtpView ? `
                <button type="button" data-ws-action="open-ktp-viewer-modal" data-id="${safeId}" class="min-h-[44px] px-3 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface border border-surface-container-highest font-semibold text-xs">
                  Berkas KTP
                </button>
              ` : ''}
              <span class="inline-block px-2.5 py-1 rounded bg-[#FEF3C7] text-[#78350F] text-[11px] font-semibold">Menunggu Pengesahan Ketua</span>
            </div>
          `;
        }
      } else if (a.status === 'REJECTED') {
        actionsHtml = allowKtpView
          ? `
            <div class="flex flex-wrap items-center justify-end gap-2">
              <button type="button" data-ws-action="open-ktp-viewer-modal" data-id="${safeId}" class="min-h-[44px] px-3 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface border border-surface-container-highest font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-slate-500">
                Berkas KTP
              </button>
            </div>
          `
          : '<span class="inline-block px-2.5 py-1 rounded bg-[#FEE2E2] text-on-error-container text-[11px] font-semibold">Berkas Ditolak</span>';
      } else if (canVerify && tenantMutable) {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-2">
            <button type="button" ${isVerifyBusy ? 'disabled' : ''} data-ws-action="open-ktp-viewer-modal" data-id="${safeId}" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-primary text-white font-bold text-xs hover:bg-primary-container disabled:opacity-60 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
              ${isVerifyBusy ? 'Memproses...' : 'Tinjau KTP & Verifikasi'}
            </button>
          </div>
        `;
      } else if (canVerify && !tenantMutable) {
        actionsHtml = `<span class="inline-block px-2.5 py-1 rounded bg-surface-container text-on-surface border border-surface-container-highest text-[11px] font-semibold">Kewenangan ${escapeHtml(wilayahAuthorityLabel)}</span>`;
      } else {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-2">
            ${allowKtpView ? `
              <button type="button" data-ws-action="open-ktp-viewer-modal" data-id="${safeId}" class="min-h-[44px] px-3 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface border border-surface-container-highest font-semibold text-xs">
                Berkas KTP
              </button>
            ` : ''}
            <span class="inline-block px-2.5 py-1 rounded bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-semibold">Menunggu Verifikasi Sekretariat</span>
          </div>
        `;
      }

      const licMeta = getLicenseBadgeMeta(a.tingkatLisensi);
      const safeFotoSrc = a.fotoUrl && /^(https?:\/\/|data:image\/|blob:|\.\/|\/)/i.test(String(a.fotoUrl).trim()) ? String(a.fotoUrl).trim() : '';
      const hasValidPhoto = safeFotoSrc &&
        !safeFotoSrc.includes('unsplash.com') &&
        !safeFotoSrc.includes('dummyimage');
      const avatarHtml = hasValidPhoto
        ? `<img src="${escapeHtml(safeFotoSrc)}" alt="Foto ${safeName}" class="w-9 h-9 rounded-full object-cover border border-[#1F2937] shrink-0"/>`
        : `<div class="w-9 h-9 rounded-full bg-[#1F2937] text-[#FFFFFF] flex items-center justify-center font-display font-bold text-xs shrink-0">${escapeHtml(getMonogramText(a.namaLengkap))}</div>`;

      rowsHtml += `
        <tr id="anggota-row-${safeId}" data-record-id="${safeId}" class="border-b border-surface-container hover:bg-surface-container-low transition-colors">
          <td class="px-4 py-3">
            <div class="flex items-center gap-3">
              ${avatarHtml}
              <div>
                <span class="font-bold text-xs text-on-surface block">${safeName}</span>
                <span class="tabular-nums text-[11px] text-on-surface-variant font-mono">NIK: ${safeNik}</span>
                ${(isOwnPending || (a.status !== 'APPROVED' && a.status !== 'INACTIVE')) ? renderKtaStepTracker(a) : ''}
              </div>
            </div>
          </td>
          <td class="tabular-nums px-4 py-3 font-mono font-bold text-xs text-primary">${safeNia}</td>
          <td class="px-4 py-3 text-xs">
            <span class="inline-block px-2.5 py-1 rounded text-[11px] font-bold ${licMeta.pillClass}">
              ${escapeHtml(licMeta.name)}
            </span>
          </td>
          <td class="px-4 py-3 text-xs text-on-surface-variant">${safeWilayah}</td>
          <td class="px-4 py-3 text-center">${statusBadge}</td>
          <td class="px-4 py-3 text-right">${actionsHtml}</td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml;

    const focusTarget = (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function')
      ? App.util.consumeFocusTarget('keanggotaan')
      : null;
    if (focusTarget && focusTarget.recordId && typeof App.util.highlightFocusElement === 'function') {
      App.util.highlightFocusElement(`anggota-row-${focusTarget.recordId}`);
    }
  }

  function showKtpPhotoState(state, detail = {}) {
    const loadingEl = document.getElementById('ktp-photo-loading');
    const errorEl = document.getElementById('ktp-photo-error');
    const errTextEl = document.getElementById('ktp-photo-error-text');
    const retryBtn = document.getElementById('btn-ktp-photo-retry');
    const emptyEl = document.getElementById('ktp-photo-empty');
    const imgEl = document.getElementById('ktp-photo-img');

    [loadingEl, errorEl, emptyEl, imgEl].forEach((el) => {
      if (el) el.classList.add('hidden');
    });

    if (state === 'loading' && loadingEl) {
      loadingEl.classList.remove('hidden');
      return;
    }
    if (state === 'empty' && emptyEl) {
      emptyEl.classList.remove('hidden');
      return;
    }
    if (state === 'error' && errorEl) {
      if (errTextEl) {
        errTextEl.textContent = detail.message || 'Gagal memuat foto KTP dari Google Drive Vault.';
      }
      if (retryBtn) {
        const isPermissionBlock = detail.code === 'FORBIDDEN_TENANT' || detail.code === 'FORBIDDEN_ROLE' || detail.code === 'READ_ONLY_ROLE';
        retryBtn.classList.toggle('hidden', isPermissionBlock || !currentKtpFileId);
      }
      errorEl.classList.remove('hidden');
      return;
    }
    if (state === 'ready' && imgEl) {
      imgEl.src = detail.src || '';
      imgEl.classList.remove('hidden');
    }
  }

  function setKtpViewerActionError(msg) {
    const errBox = document.getElementById('ktp-viewer-action-error');
    if (!errBox) return;
    if (!msg) {
      errBox.textContent = '';
      errBox.classList.add('hidden');
      return;
    }
    errBox.textContent = msg;
    errBox.classList.remove('hidden');
  }

  async function loadKtpPhotoFromVault(fileId, wilayahId) {
    const seq = ++ktpFetchSeq;
    currentKtpFileId = fileId || '';
    currentKtpWilayahId = wilayahId || '';

    if (!fileId) {
      showKtpPhotoState('empty');
      return;
    }

    showKtpPhotoState('loading');

    if (typeof Repo === 'undefined' || typeof Repo.call !== 'function') {
      showKtpPhotoState('error', { code: 'NETWORK', message: 'Modul Repo tidak tersedia untuk mengambil berkas Drive Vault.' });
      return;
    }

    const res = await Repo.call('getDriveFile', {
      file_id: fileId,
      wilayah_id: wilayahId || undefined
    });

    if (seq !== ktpFetchSeq) return;

    if (!res || !res.ok) {
      showKtpPhotoState('error', {
        code: res && res.code,
        message: (res && res.error) || 'Gagal mengambil foto KTP privat dari server.'
      });
      return;
    }

    const data = res.data || {};
    const src = data.data_url || (data.base64_data ? `data:${data.mime_type || 'image/webp'};base64,${data.base64_data}` : '');
    if (!src) {
      showKtpPhotoState('empty');
      return;
    }

    showKtpPhotoState('ready', { src });
    if (typeof A4Lib !== 'undefined' && typeof A4Lib.renderWatermarkOverlay === 'function') {
      A4Lib.renderWatermarkOverlay('ktp-photo-watermark', false);
    }
  }

  function openKtpViewerModal(anggotaId) {
    const a = getMemberById(anggotaId);
    if (!a) return;

    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function')
      ? Auth.getCurrentUser()
      : null;
    if (!canViewKtpRecord(a, user)) {
      if (typeof App !== 'undefined' && typeof App.showToast === 'function') {
        App.showToast(`Akses ditolak: Berkas KTP merupakan kewenangan ${a.wilayah || a.tenantId || 'wilayah terkait'}.`, 'error');
      }
      return;
    }

    currentKtpMemberId = a.id;
    setKtpViewerActionError('');

    const idEl = document.getElementById('ktp-viewer-anggota-id');
    const namaEl = document.getElementById('ktp-viewer-nama');
    const nikEl = document.getElementById('ktp-viewer-nik');
    const wilayahEl = document.getElementById('ktp-viewer-wilayah');
    const keahlianEl = document.getElementById('ktp-viewer-keahlian');
    const waEl = document.getElementById('ktp-viewer-wa');

    if (idEl) idEl.value = a.id;
    if (namaEl) namaEl.textContent = a.namaLengkap || '-';
    if (nikEl) nikEl.textContent = maskNikSafe(a.nik || a.nikMasked);
    if (wilayahEl) wilayahEl.textContent = a.wilayah || a.kota || a.tenantId || '-';
    if (keahlianEl) keahlianEl.textContent = a.keahlian || '-';
    if (waEl) waEl.textContent = a.telepon || a.noWa || '-';

    if (typeof A4Lib !== 'undefined' && typeof A4Lib.renderWatermarkOverlay === 'function') {
      A4Lib.renderWatermarkOverlay('ktp-internal-watermark', false);
      A4Lib.renderWatermarkOverlay('ktp-photo-watermark', false);
    }

    const approveBtn = document.getElementById('ktp-viewer-approve-btn');
    const rejectBtn = document.getElementById('ktp-viewer-reject-btn');
    const canVerify = typeof Auth !== 'undefined' && Auth.hasPermission('kta:verify');
    const tenantMutable = canMutateMemberTenant(a, user);
    const canStage1 = canVerify && tenantMutable && a.status !== 'APPROVED' && a.status !== 'VERIFIED_SEKRETARIS' && a.status !== 'REJECTED';

    if (approveBtn) {
      approveBtn.classList.toggle('hidden', !canStage1);
      approveBtn.disabled = busyVerifyIds.has(a.id);
      approveBtn.textContent = busyVerifyIds.has(a.id)
        ? 'Memverifikasi...'
        : 'Verifikasi Tahap 1 (Teruskan ke Ketum)';
    }
    if (rejectBtn) {
      rejectBtn.classList.toggle('hidden', !canStage1);
      rejectBtn.disabled = busyVerifyIds.has(a.id);
      rejectBtn.textContent = 'Tolak Berkas';
    }

    const modal = document.getElementById('modal-ktp-viewer');
    if (modal) modal.classList.remove('hidden');

    const extractedFileId = a.ktpFileId ||
      (typeof KeanggotaanModule !== 'undefined' ? KeanggotaanModule.extractDriveFileId(a.ktpWatermarkUrl) : '');
    loadKtpPhotoFromVault(extractedFileId, a.tenantId);
  }

  function setVerifyModalBusy(isBusy, isReject = false) {
    const approveBtn = document.getElementById('ktp-viewer-approve-btn');
    const rejectBtn = document.getElementById('ktp-viewer-reject-btn');
    if (approveBtn) {
      approveBtn.disabled = isBusy;
      approveBtn.textContent = isBusy && !isReject
        ? 'Memverifikasi...'
        : 'Verifikasi Tahap 1 (Teruskan ke Ketum)';
    }
    if (rejectBtn) {
      rejectBtn.disabled = isBusy;
      rejectBtn.textContent = isBusy && isReject ? 'Menolak...' : 'Tolak Berkas';
    }
  }

  async function verifyKtaSekretaris(anggotaId, isLolos = true) {
    if (typeof Auth === 'undefined' || !Auth.hasPermission('kta:verify')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang melakukan Verifikasi KTP Tahap 1.', 'error');
      return { ok: false, code: 'FORBIDDEN_ROLE' };
    }

    const anggota = getMemberById(anggotaId);
    if (!anggota) return { ok: false, code: 'NOT_FOUND' };
    const currentUser = Auth.getCurrentUser();
    if (!canMutateMemberTenant(anggota, currentUser)) {
      App.showToast(`Kewenangan ${anggota.wilayah || anggota.tenantId}: Sekretaris wilayah lain tidak dapat memverifikasi KTP ini.`, 'error');
      return { ok: false, code: 'FORBIDDEN_TENANT' };
    }
    if (busyVerifyIds.has(anggotaId)) return { ok: false, code: 'BUSY' };

    busyVerifyIds.add(anggotaId);
    setKtpViewerActionError('');
    setVerifyModalBusy(true, !isLolos);
    renderKeanggotaanWorkspace();

    let res;
    try {
      res = await Repo.call('verifyPendaftarSekretaris', {
        pendaftar_id: anggotaId,
        is_lolos: isLolos !== false
      });
    } finally {
      busyVerifyIds.delete(anggotaId);
      setVerifyModalBusy(false, false);
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) || 'Gagal menyimpan verifikasi berkas pendaftar.';
      setKtpViewerActionError(errMsg);
      if (typeof App !== 'undefined' && typeof App.showToast === 'function') {
        App.showToast(errMsg, 'error');
      }
      renderKeanggotaanWorkspace();
      return res;
    }

    if (typeof KeanggotaanModule !== 'undefined' && typeof KeanggotaanModule.applyMutationResult === 'function') {
      KeanggotaanModule.applyMutationResult(res.data);
    }

    const updatedMember = getMemberById(anggotaId) || anggota;
    if (typeof App !== 'undefined' && typeof App.closeModal === 'function') {
      App.closeModal('modal-ktp-viewer');
    }
    renderKeanggotaanWorkspace();

    if (isLolos === false) {
      if (typeof App !== 'undefined' && typeof App.showToast === 'function') {
        App.showToast(`Berkas pendaftaran ${updatedMember.namaLengkap} ditolak.`, 'warning');
      }
      return res;
    }

    if (typeof App !== 'undefined' && typeof App.showToast === 'function') {
      App.showToast(`KTP ${updatedMember.namaLengkap} lolos verifikasi UU PDP. Siap disahkan Ketua.`);
    }

    const ketumPejabat = App.util.resolveOfficerSafe('ketua', updatedMember.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGAJUAN PENGESAHAN KTA DIGITAL CR80*\n\n` +
      `Yth. ${ketumPejabat.name} (${ketumPejabat.roleLabel})\n\n` +
      `Pendaftaran anggota baru telah diverifikasi lengkap oleh Sekretariat:\n` +
      `- *Nama:* ${updatedMember.namaLengkap}\n` +
      `- *Keahlian:* ${updatedMember.keahlian || '-'}\n` +
      `- *Rekomendasi Lisensi:* Tingkat ${updatedMember.tingkatLisensi || 1}\n\n` +
      `Mohon pengesahan penerbitan NIA dan KTA Digital pada menu Keanggotaan di SIAP APII (ID: ${updatedMember.id}).`;

    App.showWhatsAppRelayModal(ketumPejabat.name, ketumPejabat.roleLabel, ketumPejabat.phone, msg);
    return res;
  }

  async function approveKtaFromViewer() {
    const id = document.getElementById('ktp-viewer-anggota-id')?.value || currentKtpMemberId;
    if (!id) return;
    return verifyKtaSekretaris(id, true);
  }

  function confirmRejectFromViewer() {
    const id = document.getElementById('ktp-viewer-anggota-id')?.value || currentKtpMemberId;
    if (!id) return;
    const member = getMemberById(id);
    const nameLabel = member && member.namaLengkap ? member.namaLengkap : 'calon kader';
    if (typeof App !== 'undefined' && typeof App.openConfirmDialog === 'function') {
      App.openConfirmDialog(
        'Tolak Berkas Pendaftar',
        `Tolak berkas pendaftaran atas nama ${nameLabel}?`,
        () => {
          verifyKtaSekretaris(id, false);
        }
      );
    } else {
      verifyKtaSekretaris(id, false);
    }
  }

  async function approveKtaKetua(anggotaId) {
    if (typeof Auth === 'undefined' || !Auth.hasPermission('kta:approve')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum / DPW yang berwenang melakukan Pengesahan KTA Tahap 2.', 'error');
      return { ok: false, code: 'FORBIDDEN_ROLE' };
    }

    const anggota = getMemberById(anggotaId);
    if (!anggota) return { ok: false, code: 'NOT_FOUND' };
    const currentUser = Auth.getCurrentUser();
    if (!canMutateMemberTenant(anggota, currentUser)) {
      App.showToast(`Kewenangan ${anggota.wilayah || anggota.tenantId}: Pengesahan KTA harus dilakukan oleh Ketua wilayah terkait atau Superadmin.`, 'error');
      return { ok: false, code: 'FORBIDDEN_TENANT' };
    }
    if (busyApproveIds.has(anggotaId)) return { ok: false, code: 'BUSY' };

    const selectEl = document.getElementById(`kta-license-select-${anggotaId}`);
    const selectedLevel = selectEl && selectEl.value
      ? Number(selectEl.value)
      : (Number(anggota.tingkatLisensi) || 1);
    const licensePayload = (typeof KeanggotaanModule !== 'undefined' && typeof KeanggotaanModule.formatLicenseServerLabel === 'function')
      ? KeanggotaanModule.formatLicenseServerLabel(selectedLevel)
      : `Tingkat ${selectedLevel}`;

    busyApproveIds.add(anggotaId);
    const btnEl = document.getElementById(`btn-approve-kta-${anggotaId}`);
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Mengesahkan...';
    }

    let res;
    try {
      res = await Repo.call('approveAnggotaKetua', {
        pendaftar_id: anggotaId,
        tingkat_lisensi: licensePayload
      });
    } finally {
      busyApproveIds.delete(anggotaId);
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) || 'Gagal mengesahkan KTA anggota.';
      if (typeof App !== 'undefined' && typeof App.showToast === 'function') {
        App.showToast(errMsg, 'error');
      }
      renderKeanggotaanWorkspace();
      return res;
    }

    if (typeof KeanggotaanModule !== 'undefined' && typeof KeanggotaanModule.applyMutationResult === 'function') {
      KeanggotaanModule.applyMutationResult(res.data);
    }

    const updated = getMemberById(anggotaId) || anggota;
    const assignedNia = (res.data && res.data.nia) || updated.nia;

    if (typeof App !== 'undefined' && typeof App.showToast === 'function') {
      App.showToast(`KTA ${updated.namaLengkap} (${assignedNia}) resmi aktif 5 tahun!`);
    }
    renderKeanggotaanWorkspace();

    const sekretarisPejabat = App.util.resolveOfficerSafe('sekretaris', updated.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGESAHAN KTA DIGITAL CR80 & NOMOR INDUK ANGGOTA (NIA)*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${sekretarisPejabat.name} (${sekretarisPejabat.roleLabel})\n\n` +
      `Ketua telah mengesahkan penerbitan KTA Digital CR80 atas nama *${updated.namaLengkap}*:\n` +
      `- *NIA Resmi:* ${assignedNia}\n` +
      `- *Wilayah Penugasan:* ${updated.wilayah || updated.tenantId}\n` +
      `- *Tingkat Lisensi:* Tingkat ${updated.tingkatLisensi || selectedLevel}\n` +
      `- *Masa Berlaku:* 5 Tahun (Hingga ${updated.tglKedaluwarsa || '-'})\n` +
      `- *Kontak Kader:* ${updated.telepon || updated.noWa || '-'}\n\n` +
      `Mohon Sekretariat mengarsipkan ke folder 05_BERKAS_KTA dan meneruskan PNG CR80 ke kader terkait melalui menu Keanggotaan di SIAP APII (NIA: ${assignedNia}).`;

    App.showWhatsAppRelayModal(sekretarisPejabat.name, sekretarisPejabat.roleLabel, sekretarisPejabat.phone, msg);
    return res;
  }

  async function hydratePrivatePasfotoForKta(member, elPhoto, elMonogram) {
    if (!member || !member.pasfotoFileId || typeof Repo === 'undefined' || typeof Repo.call !== 'function') {
      return;
    }
    const seq = ++ktaPhotoSeq;
    const res = await Repo.call('getDriveFile', {
      file_id: member.pasfotoFileId,
      wilayah_id: member.tenantId || undefined
    });
    if (seq !== ktaPhotoSeq || !currentKtaAnggota || currentKtaAnggota.id !== member.id) {
      return;
    }
    if (res && res.ok && res.data) {
      const src = res.data.data_url || (res.data.base64_data ? `data:${res.data.mime_type || 'image/webp'};base64,${res.data.base64_data}` : '');
      if (src && elPhoto) {
        member.fotoUrl = src;
        elPhoto.src = src;
        elPhoto.classList.remove('hidden');
        if (elMonogram) elMonogram.classList.add('hidden');
      }
    }
  }

  function openKtaModal(anggotaId) {
    const a = getMemberById(anggotaId);
    if (!a) return;
    currentKtaAnggota = a;

    const elName = document.getElementById('kta-card-name');
    const elNia = document.getElementById('kta-card-nia');
    const elRegion = document.getElementById('kta-card-region');
    const elSkill = document.getElementById('kta-card-skill');
    const elPhoto = document.getElementById('kta-card-photo');
    const elMonogram = document.getElementById('kta-card-monogram');
    const elBadge = document.getElementById('kta-card-license-badge');
    const elValidity = document.getElementById('kta-card-validity');
    const elKetum = document.getElementById('kta-card-ketum');

    if (elName) elName.textContent = a.namaLengkap || '-';
    if (elNia) elNia.textContent = a.nia || '-';
    if (elRegion) elRegion.textContent = a.wilayah || a.tenantId || '-';
    if (elSkill) elSkill.textContent = a.keahlian || '-';
    if (elValidity) {
      if (a.tglTerbit && a.tglKedaluwarsa) {
        elValidity.textContent = `5 TAHUN (${a.tglTerbit} s/d ${a.tglKedaluwarsa})`;
      } else if (a.tglKedaluwarsa) {
        elValidity.textContent = `5 TAHUN (Hingga ${a.tglKedaluwarsa})`;
      } else {
        elValidity.textContent = '5 TAHUN SEJAK PENGESAHAN';
      }
    }
    const elKetumLabel = document.getElementById('kta-card-ketum-label');
    if (elKetumLabel) {
      elKetumLabel.textContent = (!a.tenantId || a.tenantId === 'DPP_PUSAT') ? 'Ketua Umum DPP,' : `Ketua ${a.wilayah || a.tenantId},`;
    }
    if (elKetum) elKetum.textContent = App.util.resolveOfficerSafe('ketua', a.tenantId).name;

    const hasValidPhoto = a.fotoUrl &&
      !String(a.fotoUrl).includes('unsplash.com') &&
      !String(a.fotoUrl).includes('dummyimage');
    if (hasValidPhoto && elPhoto) {
      elPhoto.src = a.fotoUrl;
      elPhoto.classList.remove('hidden');
      if (elMonogram) elMonogram.classList.add('hidden');
    } else {
      if (elPhoto) elPhoto.classList.add('hidden');
      if (elMonogram) {
        elMonogram.textContent = getMonogramText(a.namaLengkap);
        elMonogram.classList.remove('hidden');
      }
      if (a.pasfotoFileId) {
        hydratePrivatePasfotoForKta(a, elPhoto, elMonogram);
      }
    }

    const licMeta = getLicenseBadgeMeta(a.tingkatLisensi);
    if (elBadge) {
      elBadge.textContent = licMeta.name.toUpperCase();
      elBadge.style.backgroundColor = '#FBBF24';
      elBadge.style.color = '#0F172A';
    }

    const qrCanvas = document.getElementById('kta-qr-canvas');
    const verifUrl = a.qrVerifyUrl || `#/verifikasi?token=${encodeURIComponent(a.nia || a.id)}`;
    App.util.drawQrMatrix(qrCanvas, verifUrl);

    currentKtaSide = 'front';
    const sideFront = document.getElementById('kta-side-front');
    const sideBack = document.getElementById('kta-side-back');
    if (sideFront) sideFront.classList.remove('hidden');
    if (sideBack) sideBack.classList.add('hidden');

    const modal = document.getElementById('modal-kta-preview');
    if (modal) modal.classList.remove('hidden');
  }

  function renderKtaFrontCanvas(ctx, a, licMeta, verifUrl) {
    //
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1012, 638);

    // Top archival header band
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(18, 18, 976, 106);

    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 976, 602);

    ctx.strokeStyle = '#155C39';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, 956, 582);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 28px "Jost", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('YAYASAN APOLOGET ISLAM INDONESIA', 46, 68);
    ctx.fillStyle = '#F3E5B6';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.fillText('KARTU TANDA ANGGOTA RESMI (CR80 300 DPI)', 46, 102);

    ctx.fillStyle = '#F3F5F3';
    ctx.fillRect(46, 154, 190, 232);
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 154, 190, 232);
    ctx.fillStyle = '#1F2937';
    ctx.font = '700 72px "Jost", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(getMonogramText(a.namaLengkap), 141, 292);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#1F2937';
    ctx.font = '700 34px "Jost", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(a.namaLengkap || '-', 266, 196, 520);
    ctx.fillStyle = '#9A3412';
    ctx.font = '700 25px "IBM Plex Mono", monospace';
    ctx.fillText(a.nia || '-', 266, 244);
    ctx.fillStyle = '#4A3F32';
    ctx.font = '500 22px "IBM Plex Sans", sans-serif';
    ctx.fillText(a.wilayah || 'DPP Pusat (Nasional)', 266, 290, 520);
    ctx.fillText(a.keahlian || '-', 266, 330, 520);

    ctx.fillStyle = '#155C39';
    ctx.fillRect(266, 356, 440, 42);
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 2;
    ctx.strokeRect(266, 356, 440, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 17px "IBM Plex Mono", monospace';
    ctx.fillText(licMeta.name.toUpperCase(), 280, 383);

    const qrTmp = document.createElement('canvas');
    qrTmp.width = 168;
    qrTmp.height = 168;
    App.util.drawQrMatrix(qrTmp, verifUrl);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(800, 418, 168, 168);
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 2;
    ctx.strokeRect(800, 418, 168, 168);
    ctx.drawImage(qrTmp, 800, 418);

    ctx.fillStyle = '#4A3F32';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    const validityText = (a.tglTerbit && a.tglKedaluwarsa)
      ? `ISO/IEC 7810 CR80 | BERLAKU ${a.tglTerbit} s/d ${a.tglKedaluwarsa}`
      : 'ISO/IEC 7810 CR80 | MASA BERLAKU 5 TAHUN';
    ctx.fillText(validityText, 46, 574);
  }

  function renderKtaBackCanvas(ctx, a, verifUrl) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1012, 638);
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 976, 602);
    ctx.strokeStyle = '#155C39';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, 956, 582);

    ctx.fillStyle = '#1F2937';
    ctx.font = '700 24px "Jost", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('5 BUTIR KODE ETIK ANGGOTA YAYASAN APII', 46, 74);

    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(46, 96);
    ctx.lineTo(966, 96);
    ctx.stroke();

    const ethics = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.KODE_ETIK))
      ? CONFIG.KODE_ETIK
      : [
          '1. Menjaga kemurnian akidah Islam Ahlussunnah wal Jama\'ah dan keluhuran akhlakul karimah.',
          '2. Mengedepankan argumentasi ilmiah, hikmah, dan kesantunan dalam setiap dialog apologetika.',
          '3. Taat dan patuh pada AD/ART Yayasan APII serta keputusan pimpinan organisasi yang sah.',
          '4. Menjaga persatuan ukhuwah Islamiyah serta keutuhan Negara Kesatuan Republik Indonesia.',
          '5. Dilarang menyalahgunakan identitas KTA APII untuk kepentingan pribadi atau politik praktis.'
        ];

    ctx.fillStyle = '#1F2937';
    ctx.font = '500 19px "IBM Plex Sans", sans-serif';
    ethics.forEach((line, idx) => {
      ctx.fillText(line, 46, 150 + idx * 48, 920);
    });

    const ketum = App.util.resolveOfficerSafe('ketua', a.tenantId);
    const isDppTenant = !a.tenantId || a.tenantId === 'DPP_PUSAT';
    ctx.fillStyle = '#4A3F32';
    ctx.font = '600 17px "IBM Plex Sans", sans-serif';
    ctx.fillText(isDppTenant ? 'Ketua Umum DPP APII,' : 'Ketua Wilayah APII,', 46, 476);
    ctx.fillStyle = '#1F2937';
    ctx.font = '700 24px "Jost", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(ketum.name || 'Pimpinan APII', 46, 518);
    ctx.fillStyle = '#9A3412';
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillText(`${a.nia || '-'} | ${a.kodeEtikVersi || 'Kode Etik APII v2026'}`, 46, 574);

    const qrTmp = document.createElement('canvas');
    qrTmp.width = 180;
    qrTmp.height = 180;
    App.util.drawQrMatrix(qrTmp, verifUrl);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(786, 410, 180, 180);
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 2;
    ctx.strokeRect(786, 410, 180, 180);
    ctx.drawImage(qrTmp, 786, 410);
  }

  function downloadKtaPngHd() {
    if (!currentKtaAnggota) return;
    const a = currentKtaAnggota;
    const canvas = document.createElement('canvas');
    // 300 DPI CR80 (85.6mm x 53.98mm -> 1012 x 638 px)
    canvas.width = 1012;
    canvas.height = 638;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const licMeta = getLicenseBadgeMeta(a.tingkatLisensi);
    const verifUrl = a.qrVerifyUrl || `#/verifikasi?token=${encodeURIComponent(a.nia || a.id)}`;

    if (currentKtaSide === 'back') {
      renderKtaBackCanvas(ctx, a, verifUrl);
    } else {
      renderKtaFrontCanvas(ctx, a, licMeta, verifUrl);
    }

    const sideLabel = currentKtaSide === 'back' ? 'BELAKANG' : 'DEPAN';
    const link = document.createElement('a');
    link.download = `KTA-${a.nia || a.id}-${sideLabel}-300DPI.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    App.showToast(`PNG HD (1012x638 / 300 DPI sisi ${sideLabel}) untuk ${a.namaLengkap} diunduh!`);
  }

  function flipKtaCard() {
    currentKtaSide = currentKtaSide === 'front' ? 'back' : 'front';
    const sideFront = document.getElementById('kta-side-front');
    const sideBack = document.getElementById('kta-side-back');

    if (currentKtaSide === 'front') {
      if (sideFront) sideFront.classList.remove('hidden');
      if (sideBack) sideBack.classList.add('hidden');
    } else {
      if (sideFront) sideFront.classList.add('hidden');
      if (sideBack) sideBack.classList.remove('hidden');
    }
  }

  function init() {
    if (!repoUnsubscribe && typeof Repo !== 'undefined' && typeof Repo.subscribe === 'function') {
      repoUnsubscribe = Repo.subscribe((detail) => {
        if (detail && detail.workspace === 'keanggotaan' && detail.status === 'loading') {
          renderKeanggotaanWorkspace();
        }
      });
    }

    if (!controlsBound && typeof document !== 'undefined') {
      controlsBound = true;
      const reloadBtn = document.getElementById('btn-keanggotaan-reload');
      if (reloadBtn) {
        reloadBtn.addEventListener('click', () => {
          reloadKeanggotaan();
        });
      }

      const wsEl = document.getElementById('workspace-keanggotaan');
      if (wsEl) {
        wsEl.addEventListener('click', (e) => {
          const target = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-keanggotaan-action="reload"]')
            : null;
          if (target) reloadKeanggotaan();
        });
      }

      const retryKtpBtn = document.getElementById('btn-ktp-photo-retry');
      if (retryKtpBtn) {
        retryKtpBtn.addEventListener('click', () => {
          loadKtpPhotoFromVault(currentKtpFileId, currentKtpWilayahId);
        });
      }

      const rejectBtn = document.getElementById('ktp-viewer-reject-btn');
      if (rejectBtn) {
        rejectBtn.addEventListener('click', () => {
          confirmRejectFromViewer();
        });
      }
    }
  }

  return {
    init,
    render: renderKeanggotaanWorkspace,
    resetTransientState: () => {
      currentKtaSide = 'front';
      currentKtaAnggota = null;
      currentKtpMemberId = null;
      currentKtpFileId = '';
      currentKtpWilayahId = '';
      ktpFetchSeq++;
      ktaPhotoSeq++;
      busyVerifyIds.clear();
      busyApproveIds.clear();
      if (typeof KeanggotaanModule !== 'undefined' && typeof KeanggotaanModule.clearCache === 'function') {
        if (!KeanggotaanModule.getAnggotaList || (typeof Config !== 'undefined' && !Config.isDemoMode())) {
          KeanggotaanModule.clearCache();
        }
      }
    },
    reloadKeanggotaan,
    verifyKtaSekretaris,
    approveKtaKetua,
    openKtpViewerModal,
    approveKtaFromViewer,
    openKtaModal,
    flipKtaCard,
    downloadKtaPngHd
  };
})();
