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

  function getLicenseBadgeMeta(level) {
    const num = Number(level) || 1;
    const def = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DAI_LICENSES))
      ? (CONFIG.DAI_LICENSES.find(l => l.level === num) || CONFIG.DAI_LICENSES[0])
      : { level: 1, name: 'Tingkat 1 - Kader Da\'i Muda', badgeColor: '#0284c7' };
    // High-contrast WCAG AA pill classes for table view
    const styleMap = {
      1: 'bg-[#E0F2FE] text-[#075985] border border-sky-300',
      2: 'bg-[#D1FAE5] text-[#065F46] border border-emerald-300',
      3: 'bg-[#FEF3C7] text-[#78350F] border border-amber-300'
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
      banner.className = 'p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 text-xs font-semibold flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin text-[#064E3B]" aria-hidden="true">progress_activity</span><span>Memuat daftar pendaftaran kader dan data KTA nasional dari server...</span>';
      banner.classList.remove('hidden');
      return;
    }

    if (status && status.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-[#FEF2F2] border border-red-300 text-[#991B1B] text-xs font-medium flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>${escapeHtml(status.error || 'Gagal memuat data keanggotaan dari server.')}</span>
        </div>
        <button type="button" data-keanggotaan-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-red-900 text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#991B1B] focus:ring-offset-2">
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
      if (typeof App !== 'undefined' && App.util && typeof App.util.isScopedRecordVisible === 'function') {
        if (!App.util.isScopedRecordVisible(a.tenantId)) return false;
      }
      if (user && user.isNationalExecutive && user.tenantId && user.tenantId !== 'DPP_PUSAT') {
        return !a.tenantId || a.tenantId === user.tenantId;
      }
      return true;
    });

    if (status.state === 'loading' && visibleAnggota.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center text-xs text-slate-700">
            <div class="inline-flex items-center gap-2 font-semibold">
              <span class="material-symbols-outlined text-[18px] animate-spin text-[#064E3B]" aria-hidden="true">progress_activity</span>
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
            <div class="max-w-md mx-auto flex flex-col items-center gap-3 text-xs text-[#991B1B]">
              <p class="font-bold">Data keanggotaan gagal dimuat</p>
              <p class="text-slate-700">${escapeHtml(status.error || 'Terjadi kendala saat menghubungi server.')}</p>
              <button type="button" data-keanggotaan-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:ring-offset-2">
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
            <div class="max-w-md mx-auto flex flex-col items-center gap-3 text-xs text-slate-700">
              <p class="font-bold text-slate-900">Belum ada data keanggotaan pada wilayah ini</p>
              <p>Pendaftaran kader baru dari Portal Publik atau KTA resmi yang telah terbit akan ditampilkan di daftar ini.</p>
              <button type="button" data-keanggotaan-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-[#064E3B]">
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
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#D1FAE5] text-[#065F46]">KTA AKTIF RESMI</span>';
      } else if (a.status === 'VERIFIED_SEKRETARIS') {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DBEAFE] text-[#1E3A8A]">LOLOS VERIFIKASI SEKRETARIS</span>';
      } else if (a.status === 'REJECTED') {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#991B1B]">BERKAS DITOLAK</span>';
      } else if (a.status === 'INACTIVE') {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-200 text-slate-800">KTA NONAKTIF</span>';
      } else {
        statusBadge = '<span class="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#78350F]">MENUNGGU VERIFIKASI</span>';
      }

      const isVerifyBusy = busyVerifyIds.has(a.id);
      const isApproveBusy = busyApproveIds.has(a.id);

      let actionsHtml = '';
      if (a.status === 'APPROVED') {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onclick="App.openKtpViewerModal('${safeId}')" class="min-h-[44px] px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-slate-500">
              Berkas KTP
            </button>
            <button type="button" onclick="App.openKtaModal('${safeId}')" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:ring-offset-2">
              Lihat KTA CR80 2-Sisi
            </button>
          </div>
        `;
      } else if (a.status === 'VERIFIED_SEKRETARIS') {
        if (canApprove) {
          const curLevel = Number(a.tingkatLisensi) || 1;
          actionsHtml = `
            <div class="flex flex-wrap items-center justify-end gap-2">
              <select id="kta-license-select-${safeId}" aria-label="Pilih jenjang lisensi untuk ${safeName}" ${isApproveBusy ? 'disabled' : ''} class="min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#064E3B]">
                <option value="1" ${curLevel === 1 ? 'selected' : ''}>Tingkat 1 (Da'i Muda)</option>
                <option value="2" ${curLevel === 2 ? 'selected' : ''}>Tingkat 2 (Da'i Madya)</option>
                <option value="3" ${curLevel === 3 ? 'selected' : ''}>Tingkat 3 (Pakar Senior)</option>
              </select>
              <button type="button" onclick="App.openKtpViewerModal('${safeId}')" class="min-h-[44px] px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-slate-500">
                Cek KTP
              </button>
              <button type="button" id="btn-approve-kta-${safeId}" data-kta-approve-btn="${safeId}" ${isApproveBusy ? 'disabled' : ''} onclick="App.approveKtaKetua('${safeId}')" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] disabled:opacity-60 disabled:cursor-not-allowed shadow-sm focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:ring-offset-2">
                ${isApproveBusy ? 'Mengesahkan...' : 'Sahkan KTA (Ketua)'}
              </button>
            </div>
          `;
        } else {
          actionsHtml = '<span class="inline-block px-2.5 py-1 rounded bg-[#FEF3C7] text-[#78350F] text-[11px] font-semibold">Menunggu Pengesahan Ketua</span>';
        }
      } else if (a.status === 'REJECTED') {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onclick="App.openKtpViewerModal('${safeId}')" class="min-h-[44px] px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-slate-500">
              Berkas KTP
            </button>
          </div>
        `;
      } else if (canVerify) {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-2">
            <button type="button" ${isVerifyBusy ? 'disabled' : ''} onclick="App.openKtpViewerModal('${safeId}')" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#1E40AF] text-white font-bold text-xs hover:bg-blue-900 disabled:opacity-60 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#1E40AF] focus:ring-offset-2">
              ${isVerifyBusy ? 'Memproses...' : 'Tinjau KTP & Verifikasi'}
            </button>
          </div>
        `;
      } else {
        actionsHtml = '<span class="inline-block px-2.5 py-1 rounded bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-semibold">Menunggu Verifikasi Sekretariat</span>';
      }

      const licMeta = getLicenseBadgeMeta(a.tingkatLisensi);
      const hasValidPhoto = a.fotoUrl &&
        !String(a.fotoUrl).includes('unsplash.com') &&
        !String(a.fotoUrl).includes('dummyimage');
      const avatarHtml = hasValidPhoto
        ? `<img src="${escapeHtml(a.fotoUrl)}" alt="Foto ${safeName}" class="w-9 h-9 rounded-full object-cover border border-emerald-700 shrink-0"/>`
        : `<div class="w-9 h-9 rounded-full bg-[#064E3B] text-white flex items-center justify-center font-display font-bold text-xs shrink-0">${escapeHtml(getMonogramText(a.namaLengkap))}</div>`;

      rowsHtml += `
        <tr class="border-b border-slate-200 hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3">
            <div class="flex items-center gap-3">
              ${avatarHtml}
              <div>
                <span class="font-bold text-xs text-slate-900 block">${safeName}</span>
                <span class="tabular-nums text-[11px] text-slate-700 font-mono">NIK: ${safeNik}</span>
              </div>
            </div>
          </td>
          <td class="tabular-nums px-4 py-3 font-mono font-bold text-xs text-[#064E3B]">${safeNia}</td>
          <td class="px-4 py-3 text-xs">
            <span class="inline-block px-2.5 py-1 rounded text-[11px] font-bold ${licMeta.pillClass}">
              ${escapeHtml(licMeta.name)}
            </span>
          </td>
          <td class="px-4 py-3 text-xs text-slate-700">${safeWilayah}</td>
          <td class="px-4 py-3 text-center">${statusBadge}</td>
          <td class="px-4 py-3 text-right">${actionsHtml}</td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml;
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
    const canStage1 = canVerify && a.status !== 'APPROVED' && a.status !== 'VERIFIED_SEKRETARIS' && a.status !== 'REJECTED';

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
      `Mohon pengesahan penerbitan NIA & KTA Digital:\n` +
      `https://apologetislamindonesia.or.id/portal/#keanggotaan`;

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
        'Konfirmasi Penolakan Berkas',
        `Apakah Anda yakin ingin menolak berkas pendaftaran atas nama ${nameLabel}?`,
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
      `Mohon Sekretariat memproses pengarsipan ke folder 06_KTA_KEANGGOTAAN dan meneruskan file PNG HD CR80 kepada kader bersangkutan:\n` +
      `https://apologetislamindonesia.or.id/portal/#keanggotaan\n\n` +
      `_SIAP APII Enterprise v3.2_`;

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
    const verifUrl = a.qrVerifyUrl || `https://apologetislamindonesia.or.id/public/#/verifikasi?token=${encodeURIComponent(a.nia || a.id)}`;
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
    const grad = ctx.createLinearGradient(0, 0, 1012, 638);
    grad.addColorStop(0, '#022c22');
    grad.addColorStop(0.55, '#064e3b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1012, 638);

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 976, 602);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('YAYASAN APOLOGET ISLAM INDONESIA', 44, 72);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.fillText('KARTU TANDA ANGGOTA RESMI (CR80 300 DPI)', 44, 102);

    ctx.fillStyle = '#065f46';
    ctx.fillRect(44, 150, 190, 230);
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 150, 190, 230);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(getMonogramText(a.namaLengkap), 139, 288);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(a.namaLengkap || '-', 264, 196);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(a.nia || '-', 264, 246);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px Inter, sans-serif';
    ctx.fillText(a.wilayah || 'DPP Pusat (Nasional)', 264, 294);
    ctx.fillText(a.keahlian || '-', 264, 336);

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(264, 360, 420, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.fillText(licMeta.name.toUpperCase(), 278, 387);

    const qrTmp = document.createElement('canvas');
    qrTmp.width = 168;
    qrTmp.height = 168;
    App.util.drawQrMatrix(qrTmp, verifUrl);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(800, 420, 168, 168);
    ctx.drawImage(qrTmp, 800, 420);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = '18px monospace';
    const validityText = (a.tglTerbit && a.tglKedaluwarsa)
      ? `ISO/IEC 7810 CR80 | BERLAKU ${a.tglTerbit} s/d ${a.tglKedaluwarsa}`
      : 'ISO/IEC 7810 CR80 | MASA BERLAKU 5 TAHUN';
    ctx.fillText(validityText, 44, 576);
  }

  function renderKtaBackCanvas(ctx, a, verifUrl) {
    ctx.fillStyle = '#022c22';
    ctx.fillRect(0, 0, 1012, 638);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 976, 602);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('5 BUTIR KODE ETIK ANGGOTA YAYASAN APII', 44, 74);

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(44, 96);
    ctx.lineTo(968, 96);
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

    ctx.fillStyle = '#f8fafc';
    ctx.font = '19px Inter, sans-serif';
    ethics.forEach((line, idx) => {
      ctx.fillText(line, 44, 150 + idx * 48, 924);
    });

    const ketum = App.util.resolveOfficerSafe('ketua', a.tenantId);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '18px Inter, sans-serif';
    ctx.fillText('Ketua Umum / Pimpinan Wilayah,', 44, 480);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(ketum.name || 'Pimpinan APII', 44, 522);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px monospace';
    ctx.fillText(`${a.nia || '-'} | ${a.kodeEtikVersi || 'Kode Etik APII v2026'}`, 44, 576);

    const qrTmp = document.createElement('canvas');
    qrTmp.width = 180;
    qrTmp.height = 180;
    App.util.drawQrMatrix(qrTmp, verifUrl);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(788, 410, 180, 180);
    ctx.drawImage(qrTmp, 788, 410);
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
    const verifUrl = a.qrVerifyUrl || `https://apologetislamindonesia.or.id/public/#/verifikasi?token=${encodeURIComponent(a.nia || a.id)}`;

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
