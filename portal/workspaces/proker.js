/**
 * SIAP APII Enterprise v3.2.0 - Workspace 5: Program Kerja 7 Divisi Resmi (ART Pasal 16)
 * Server-authoritative UI: reads from Repo-populated in-memory cache, writes via Repo.call(...).
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.proker = (() => {
  let isSubmittingProposal = false;
  let isSubmittingAction = false;
  const busyProkerIds = new Set();
  let pendingLpjUpload = null;
  let boundEvents = false;

  const ALLOWED_MIMES = ['image/webp', 'image/jpeg', 'image/png', 'application/pdf'];
  const MAX_IMAGE_BYTES = 512000;
  const MAX_PDF_BYTES = 5242880;

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getProkerHelper() {
    return (typeof window !== 'undefined' && window.ProkerModule) ? window.ProkerModule : null;
  }

  function getBufferLimit() {
    return (typeof CONFIG !== 'undefined' && Number(CONFIG.CASH_BUFFER_LIMIT) > 0)
      ? Number(CONFIG.CASH_BUFFER_LIMIT)
      : 2000000;
  }

  function normalizeKantong(val) {
    const mod = getProkerHelper();
    if (mod && typeof mod.normalizeKantong === 'function') return mod.normalizeKantong(val);
    const raw = String(val || '').toUpperCase().trim();
    return raw === 'OPERASIONAL' ? 'AMIL_OPERASIONAL' : (raw || 'INFAQ_DAKWAH');
  }

  function getCachedProker() {
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    return (db && Array.isArray(db.proker)) ? db.proker : [];
  }

  function getRepoStatus() {
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      return Repo.status('proker');
    }
    return { state: 'ready', error: null };
  }

  function setInlineError(elId, msg) {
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

  function setLpjFileInfo(text, isError = false) {
    const el = document.getElementById('proker-action-lpj-file-info');
    if (!el) return;
    el.textContent = text || '';
    el.className = isError
      ? 'text-[11px] text-on-error-container font-semibold mt-1'
      : 'text-[11px] text-on-surface-variant mt-1';
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (typeof FileReader === 'undefined') {
        reject(new Error('FileReader tidak tersedia pada peramban ini.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca berkas LPJ dari perangkat.'));
      reader.readAsDataURL(file);
    });
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Berkas gambar LPJ tidak dapat diproses.'));
      img.src = src;
    });
  }

  async function compressImageToWebp(file) {
    const dataUrl = await readFileAsDataUrl(file);
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      const rawB64 = dataUrl.split(',')[1] || '';
      return { base64: rawB64, mimeType: file.type || 'image/webp', size: file.size || 0 };
    }
    const img = await loadImageElement(dataUrl);
    const canvas = document.createElement('canvas');
    const maxDim = 1400;
    let width = img.naturalWidth || img.width || 800;
    let height = img.naturalHeight || img.height || 600;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    let targetMime = 'image/webp';
    let bestB64 = '';
    const qualities = [0.85, 0.72, 0.58, 0.42, 0.3];

    for (let step = 0; step < 2; step++) {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const q of qualities) {
        let candidate = canvas.toDataURL('image/webp', q);
        if (!candidate.startsWith('data:image/webp')) {
          targetMime = 'image/jpeg';
          candidate = canvas.toDataURL('image/jpeg', q);
        }
        const b64 = candidate.split(',')[1] || '';
        const bytes = Math.floor((b64.length * 3) / 4);
        bestB64 = b64;
        if (bytes < MAX_IMAGE_BYTES) {
          return { base64: b64, mimeType: targetMime, size: bytes };
        }
      }
      width = Math.max(320, Math.round(width * 0.7));
      height = Math.max(240, Math.round(height * 0.7));
    }

    const finalBytes = Math.floor((bestB64.length * 3) / 4);
    if (finalBytes >= MAX_IMAGE_BYTES) {
      throw new Error('Ukuran gambar LPJ masih melebihi 500 KB setelah kompresi.');
    }
    return { base64: bestB64, mimeType: targetMime, size: finalBytes };
  }

  async function handleLpjFileChange(event) {
    const input = event && event.target;
    const file = input && input.files && input.files[0];
    pendingLpjUpload = null;
    if (!file) {
      setLpjFileInfo('');
      return;
    }

    const mime = String(file.type || '').toLowerCase();
    if (!ALLOWED_MIMES.includes(mime)) {
      const msg = 'Format berkas LPJ harus WebP, JPEG, PNG, atau PDF.';
      setLpjFileInfo(msg, true);
      App.showToast(msg, 'error');
      input.value = '';
      return;
    }

    try {
      if (mime === 'application/pdf') {
        if (file.size > MAX_PDF_BYTES) {
          const msg = 'Ukuran berkas PDF LPJ melebihi batas maksimal 5 MB.';
          setLpjFileInfo(msg, true);
          App.showToast(msg, 'error');
          input.value = '';
          return;
        }
        setLpjFileInfo('Memproses berkas PDF LPJ...');
        const dataUrl = await readFileAsDataUrl(file);
        pendingLpjUpload = {
          base64: dataUrl.split(',')[1] || '',
          mimeType: 'application/pdf',
          fileName: file.name || 'lpj-proker.pdf'
        };
        setLpjFileInfo(`PDF LPJ siap diunggah: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
      } else {
        setLpjFileInfo('Mengompres gambar LPJ ke WebP (<500 KB)...');
        const compressed = await compressImageToWebp(file);
        const baseName = (file.name || 'lpj-proker').replace(/\.[^.]+$/, '');
        pendingLpjUpload = {
          base64: compressed.base64,
          mimeType: compressed.mimeType,
          fileName: `${baseName}.${compressed.mimeType === 'image/jpeg' ? 'jpg' : 'webp'}`
        };
        setLpjFileInfo(`Gambar LPJ siap diunggah: ${pendingLpjUpload.fileName} (${Math.max(1, Math.round(compressed.size / 1024))} KB)`);
      }
    } catch (err) {
      pendingLpjUpload = null;
      const msg = (err && err.message) ? err.message : 'Gagal memproses berkas LPJ.';
      setLpjFileInfo(msg, true);
      App.showToast(msg, 'error');
      input.value = '';
    }
  }

  function bindDomEventsOnce() {
    if (boundEvents || typeof document === 'undefined') return;
    boundEvents = true;

    const lpjFileInput = document.getElementById('proker-action-lpj-file');
    if (lpjFileInput) {
      lpjFileInput.addEventListener('change', handleLpjFileChange);
    }

    const statusBanner = document.getElementById('proker-repo-status');
    if (statusBanner) {
      statusBanner.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-proker-dismiss]')
          : null;
        if (btn) {
          statusBanner.classList.add('hidden');
          statusBanner.innerHTML = '';
        }
      });
    }

    const wsProker = document.getElementById('workspace-proker');
    if (wsProker && (!wsProker.dataset || wsProker.dataset.boundProkerEscalate !== '1')) {
      if (wsProker.dataset) wsProker.dataset.boundProkerEscalate = '1';
      wsProker.addEventListener('click', (e) => {
        const escBtn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-proker-escalate]')
          : null;
        if (escBtn) {
          const pid = escBtn.getAttribute('data-proker-escalate');
          if (pid) escalateProkerToDpp(pid, escBtn);
        }
      });
    }
  }

  function getProkerLink(recId) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.buildPortalDeepLink === 'function') {
      return App.util.buildPortalDeepLink('proker', recId);
    }
    return `#proker${recId ? '?id=' + encodeURIComponent(recId) : ''}`;
  }

  async function escalateProkerToDpp(prokerId, btnEl) {
    const user = Auth.getCurrentUser();
    if (!user || !user.tenantId || user.tenantId === 'DPP_PUSAT') return;
    if (!['ketua', 'sekretaris', 'ketua_divisi'].includes(user.role)) return;
    const p = getCachedProker().find(item => item.id === prokerId);
    if (!p) return;

    const run = async () => {
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Mengirim...'; }
      try {
        const res = await Repo.call('escalateToDpp', {
          entity: 'proker',
          record_id: p.id,
          alasan: `Eskalasi usulan/koordinasi program kerja dari ${user.tenantId}: ${p.namaProgram}`
        });
        if (!res || !res.ok) {
          App.showToast((res && res.error) || 'Gagal melakukan eskalasi ke DPP Pusat.', 'error');
          return;
        }
        const noAgenda = (res.data && res.data.no_agenda) || '';
        const dispId = (res.data && res.data.disposisi_id) || p.id;
        App.showToast(`Proker dieskalasi ke DPP Pusat (${noAgenda || dispId})!`);
        const dppKetua = App.util.resolveOfficerSafe('ketua', 'DPP_PUSAT');
        const msg = `*ESKALASI PROGRAM KERJA WILAYAH KE DPP PUSAT*\n\n` +
          `Dari: ${user.fullName} (${user.tenantId})\n` +
          `Program: ${p.namaProgram}\n` +
          `No. Agenda DPP: ${noAgenda || '-'}\n` +
          `ID Disposisi: ${dispId}\n\n` +
          `Silakan buka menu Disposisi di SIAP APII untuk menindaklanjuti.`;
        App.showWhatsAppRelayModal(dppKetua.name, dppKetua.roleLabel || 'Ketua Umum DPP', dppKetua.phone, msg);
      } finally {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Eskalasi DPP'; }
      }
    };

    if (typeof App !== 'undefined' && typeof App.openConfirmDialog === 'function') {
      App.openConfirmDialog(
        'Konfirmasi Eskalasi ke DPP Pusat',
        `Program kerja "${p.namaProgram}" akan dikirim ke antrean Disposisi DPP Pusat. Lanjutkan?`,
        run
      );
    } else {
      await run();
    }
  }

  function renderRepoStatusBanner(repoStatus) {
    const banner = document.getElementById('proker-repo-status');
    if (!banner) return;

    if (repoStatus.state === 'loading') {
      banner.className = 'mb-3 p-3.5 rounded-lg border border-surface-container-highest bg-surface-container-low text-on-surface text-xs flex items-center gap-2.5';
      banner.innerHTML = `
        <span class="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0" aria-hidden="true">sync</span>
        <span>Memuat daftar Program Kerja 7 Divisi dari server...</span>
      `;
      banner.classList.remove('hidden');
      return;
    }

    if (repoStatus.state === 'error') {
      const errMsg = escapeHtml(repoStatus.error || 'Gagal memuat data program kerja dari server.');
      banner.className = 'mb-3 p-3.5 rounded-lg border border-tertiary/35 bg-error-container text-on-error-container text-xs flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-start gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] text-on-error-container shrink-0" aria-hidden="true">error</span>
          <div>
            <p class="font-bold">Gagal memuat Program Kerja Divisi</p>
            <p class="mt-0.5 leading-relaxed">${errMsg}</p>
          </div>
        </div>
        <button type="button" onclick="App.switchWorkspace('proker')" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs shrink-0 focus:outline-none focus:ring-2 focus:ring-tertiary focus:ring-offset-2">
          Coba Lagi
        </button>
      `;
      banner.classList.remove('hidden');
      return;
    }

    banner.className = 'hidden mb-3';
    banner.innerHTML = '';
  }

  function showWorkspaceInlineError(msg) {
    const banner = document.getElementById('proker-repo-status');
    if (!banner || !msg) return;
    banner.className = 'mb-3 p-3.5 rounded-lg border border-tertiary/35 bg-error-container text-on-error-container text-xs flex flex-wrap items-center justify-between gap-3';
    banner.setAttribute('role', 'alert');
    banner.innerHTML = `
      <div class="flex items-start gap-2 min-w-0">
        <span class="material-symbols-outlined text-[18px] text-on-error-container shrink-0" aria-hidden="true">gpp_maybe</span>
        <div>
          <p class="font-bold">Tindakan Program Kerja Ditolak</p>
          <p class="mt-0.5 leading-relaxed">${escapeHtml(msg)}</p>
        </div>
      </div>
      <button type="button" data-proker-dismiss="1" class="min-h-[44px] px-3 py-2 rounded-lg border border-tertiary/35 bg-surface-container-lowest hover:bg-error-container text-on-error-container font-bold text-xs shrink-0">
        Tutup Pesan
      </button>
    `;
    banner.classList.remove('hidden');
  }

  function init() {
    bindDomEventsOnce();
  }

  function resetTransientState() {
    isSubmittingProposal = false;
    isSubmittingAction = false;
    busyProkerIds.clear();
    pendingLpjUpload = null;
    setInlineError('proker-form-error', '');
    setInlineError('proker-action-error', '');
    setLpjFileInfo('');
    const lpjFileInput = document.getElementById('proker-action-lpj-file');
    if (lpjFileInput) lpjFileInput.value = '';
    const propBtn = document.getElementById('btn-submit-tambah-proker');
    if (propBtn) {
      propBtn.disabled = false;
    }
    const actBtn = document.getElementById('proker-action-submit-btn');
    if (actBtn) {
      actBtn.disabled = false;
    }
  }

  function ensureResponsiveProkerTable() {
    let tbody = document.getElementById('proker-table-body');
    if (!tbody) return null;
    const tableEl = tbody.closest('table');
    if (!tableEl) return tbody;

    tableEl.classList.add('min-w-[880px]');
    if (!tableEl.closest('.responsive-table-scroll-wrap') &&
      typeof App !== 'undefined' && App.util && typeof App.util.wrapResponsiveTable === 'function') {
      const oldScroll = tableEl.closest('.responsive-table-scroll');
      if (oldScroll && oldScroll.parentNode) {
        const prev = oldScroll.previousElementSibling;
        if (prev && prev.tagName === 'P' && prev.classList.contains('sm:hidden')) {
          if (typeof prev.remove === 'function') prev.remove();
          else if (prev.parentNode && typeof prev.parentNode.removeChild === 'function') prev.parentNode.removeChild(prev);
        }
        const wrapper = document.createElement('div');
        wrapper.innerHTML = App.util.wrapResponsiveTable(
          tableEl.outerHTML,
          'Geser tabel ke kanan untuk melihat kolom dan tombol aksi lengkap.'
        );
        const wrappedNode = wrapper.firstElementChild;
        if (wrappedNode) {
          oldScroll.parentNode.replaceChild(wrappedNode, oldScroll);
          tbody = document.getElementById('proker-table-body');
        }
      }
    }
    return tbody;
  }

  function updateProkerTableFooter(tbody, footerHtml) {
    const tableEl = tbody ? tbody.closest('table') : null;
    if (!tableEl) return;
    let tfoot = tableEl.querySelector('#proker-table-footer');
    if (!footerHtml) {
      if (tfoot) {
        if (typeof tfoot.remove === 'function') tfoot.remove();
        else if (tfoot.parentNode && typeof tfoot.parentNode.removeChild === 'function') tfoot.parentNode.removeChild(tfoot);
        else tfoot.innerHTML = '';
      }
      return;
    }
    if (!tfoot) {
      tfoot = document.createElement('tfoot');
      tfoot.id = 'proker-table-footer';
      tableEl.appendChild(tfoot);
    }
    tfoot.innerHTML = footerHtml;
  }

  function buildProkerRowHtml(p, user) {
    const status = String(p.status || '').toUpperCase();
    const isBusy = busyProkerIds.has(p.id);
    let statusBadge = '';
    if (status === 'DISETUJUI' || status === 'PAGU_DISETUJUI') {
      statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 whitespace-nowrap">PAGU DISETUJUI</span>';
    } else if (status === 'PENCAIRAN_PROSES') {
      statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-fixed text-primary whitespace-nowrap">MENUNGGU CAIR KAS</span>';
    } else if (status === 'PELAKSANAAN' || status === 'BERJALAN') {
      statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-fixed text-primary whitespace-nowrap">PELAKSANAAN</span>';
    } else if (status === 'AJUKAN') {
      statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#78350F] whitespace-nowrap">MENUNGGU REVIEW</span>';
    } else if (status === 'LPJ_SELESAI') {
      statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-800 text-white whitespace-nowrap">LPJ SELESAI</span>';
    } else if (status === 'REJECTED') {
      statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-on-error-container whitespace-nowrap">DIKEMBALIKAN</span>';
    } else {
      statusBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-container text-on-surface whitespace-nowrap">${escapeHtml(status)}</span>`;
    }

    let actionsHtml = '';
    const isMyProker = user.role === 'superadmin' || (user.role === 'ketua_divisi' && p.divisiKode === user.divisi);
    const isMyTenant = user.isNationalExecutive || p.tenantId === user.tenantId;

    if (status === 'DISETUJUI' || status === 'PAGU_DISETUJUI') {
      if (Auth.hasPermission('dana:request') && isMyProker && isMyTenant) {
        actionsHtml = `
          <button type="button" ${isBusy ? 'disabled' : ''} data-ws-action="ajukan-pencairan-proker" data-id="${escapeHtml(p.id)}" class="min-h-[44px] px-3.5 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
            Ajukan Pencairan
          </button>
        `;
      } else if (user.role === 'ketua_divisi' && p.divisiKode !== user.divisi) {
        actionsHtml = `<span class="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant text-[11px] font-semibold whitespace-nowrap">Khusus ${escapeHtml(p.divisiNama)}</span>`;
      } else {
        actionsHtml = '<span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 text-[11px] font-semibold whitespace-nowrap">Pagu Siap Dicairkan</span>';
      }
    } else if (status === 'PENCAIRAN_PROSES') {
      actionsHtml = '<span class="px-2 py-0.5 rounded bg-primary-fixed text-primary text-[11px] font-semibold whitespace-nowrap">Menunggu Dual-Approval Kas</span>';
    } else if (status === 'PELAKSANAAN' || status === 'BERJALAN') {
      if (Auth.hasPermission('lpj:submit') && isMyProker && isMyTenant) {
        actionsHtml = `
          <div class="inline-flex flex-nowrap items-center justify-end gap-2">
            ${Auth.hasPermission('dana:request') ? `
              <button type="button" ${isBusy ? 'disabled' : ''} data-ws-action="ajukan-pencairan-proker" data-id="${escapeHtml(p.id)}" class="min-h-[44px] px-3.5 py-2 rounded border border-primary bg-surface-container-lowest hover:bg-emerald-50 text-primary font-bold text-xs whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
                Ajukan Pencairan
              </button>
            ` : ''}
            <button type="button" ${isBusy ? 'disabled' : ''} data-ws-action="unggah-lpj-proker" data-id="${escapeHtml(p.id)}" class="min-h-[44px] px-3.5 py-2 rounded bg-primary-container text-white font-bold text-xs hover:bg-primary shadow-sm whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
              Unggah LPJ
            </button>
          </div>
        `;
      } else if (user.role === 'ketua_divisi' && p.divisiKode !== user.divisi) {
        actionsHtml = `<span class="px-2 py-0.5 rounded bg-primary-fixed text-primary text-[11px] font-semibold whitespace-nowrap">Pelaksanaan (${escapeHtml(p.divisiNama)})</span>`;
      } else {
        actionsHtml = '<span class="px-2 py-0.5 rounded bg-primary-fixed text-primary text-[11px] font-semibold whitespace-nowrap">Sedang Dilaksanakan</span>';
      }
    } else if (status === 'AJUKAN') {
      if (Auth.hasPermission('proker:approve')) {
        actionsHtml = `
          <button type="button" ${isBusy ? 'disabled' : ''} data-ws-action="setujui-pagu-proker" data-id="${escapeHtml(p.id)}" class="min-h-[44px] px-3.5 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
            ${isBusy ? 'Memproses...' : 'Setujui Pagu'}
          </button>
        `;
      } else {
        actionsHtml = '<span class="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#78350F] text-[11px] font-semibold whitespace-nowrap">Menunggu Persetujuan Ketua</span>';
      }
    } else if (status === 'LPJ_SELESAI') {
      actionsHtml = '<span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 text-[11px] font-semibold whitespace-nowrap">Tuntas &amp; Terarsip</span>';
    } else if (status === 'REJECTED') {
      actionsHtml = '<span class="px-2 py-0.5 rounded bg-error-container text-on-error-container text-[11px] font-semibold whitespace-nowrap">Perlu Revisi RAB</span>';
    }

    const canEscalateDpp = Boolean(!Auth.isReadOnly() && user.tenantId && user.tenantId !== 'DPP_PUSAT' && ['ketua', 'sekretaris', 'ketua_divisi'].includes(user.role) && isMyTenant);
    const escalateBtnHtml = canEscalateDpp
      ? `<button type="button" data-proker-escalate="${escapeHtml(p.id)}" class="min-h-[44px] px-3 py-2 rounded border border-surface-container-highest bg-surface-container-low hover:bg-surface-container text-on-surface font-semibold text-xs whitespace-nowrap shrink-0">Eskalasi DPP</button>`
      : '';
    if (escalateBtnHtml) {
      actionsHtml = `<div class="inline-flex flex-nowrap items-center justify-end gap-2">${actionsHtml}${escalateBtnHtml}</div>`;
    }

    const activeStep = (status === 'LPJ_SELESAI' || status === 'PELAKSANAAN' || status === 'BERJALAN' || status === 'PENCAIRAN_PROSES')
      ? 3
      : ((status === 'DISETUJUI' || status === 'PAGU_DISETUJUI') ? 2 : 1);
    const nextActor = activeStep === 1 ? 'Ketua' : (activeStep === 2 ? 'Divisi & Bendahara' : (status === 'LPJ_SELESAI' ? 'Selesai' : 'Divisi'));
    const prokerStepperHtml = (typeof App !== 'undefined' && App.util && typeof App.util.renderWorkflowStepper === 'function' && status !== 'REJECTED')
      ? `<div class="mt-1">${App.util.renderWorkflowStepper(['Diajukan', 'Pagu Disetujui', 'Cair & LPJ'], activeStep, nextActor)}</div>`
      : '';

    return `
      <tr data-record-id="${escapeHtml(p.id)}" class="border-b border-surface-container hover:bg-surface-container-low transition-colors">
        <td class="px-4 py-3 text-xs font-bold text-on-surface whitespace-nowrap">${escapeHtml(p.divisiNama)}</td>
        <td class="px-4 py-3 text-xs text-on-surface font-medium min-w-[220px] max-w-xs">
          <span class="block">${escapeHtml(p.namaProgram)}</span>
          ${prokerStepperHtml}
        </td>
        <td class="tabular-nums px-4 py-3 text-right font-mono font-bold text-xs text-on-surface whitespace-nowrap">Rp ${Number(p.rabNominal || 0).toLocaleString('id-ID')}</td>
        <td class="tabular-nums px-4 py-3 text-right font-mono font-bold text-xs text-emerald-900 whitespace-nowrap">Rp ${Number(p.realisasiDana || 0).toLocaleString('id-ID')}</td>
        <td class="px-4 py-3 text-center whitespace-nowrap">${statusBadge}</td>
        <td class="px-4 py-3 text-right whitespace-nowrap">${actionsHtml}</td>
      </tr>
    `;
  }

  function renderProkerWorkspace() {
    bindDomEventsOnce();
    const user = Auth.getCurrentUser();
    if (!user) return;
    const tbody = ensureResponsiveProkerTable();
    if (!tbody) return;

    const btnTambahProker = document.getElementById('btn-tambah-proker');
    if (btnTambahProker) {
      btnTambahProker.classList.toggle('hidden', !Auth.hasPermission('proker:compose'));
    }

    const prokerNotice = document.getElementById('proker-role-notice');
    const prokerNoticeText = document.getElementById('proker-role-notice-text');
    if (prokerNotice && prokerNoticeText) {
      if (user.role === 'ketua') {
        prokerNotice.classList.remove('hidden');
        prokerNoticeText.innerHTML = '<strong>Mode Otorisasi Pimpinan Eksekutif:</strong> Usulan program kerja diajukan oleh masing-masing Ketua Divisi (ART Pasal 16). Kewenangan Anda adalah memeriksa kelayakan dan memberikan persetujuan pagu anggaran RAB.';
      } else if (user.role === 'bendahara') {
        prokerNotice.classList.remove('hidden');
        prokerNoticeText.innerHTML = '<strong>Mode Pemantauan Anggaran Keuangan:</strong> Pantau realisasi kas program kerja divisi dan permohonan pencairan dana berkala.';
      } else if (user.isPembinaReadOnly || user.isPengawasReadOnly) {
        prokerNotice.classList.remove('hidden');
        prokerNoticeText.innerHTML = '<strong>Mode Evaluasi Makro & Audit (Read-Only):</strong> Pemantauan realisasi proker 7 divisi resmi dan evaluasi serapan anggaran tanpa kewenangan mutasi data.';
      } else {
        prokerNotice.classList.add('hidden');
      }
    }

    const repoStatus = getRepoStatus();
    renderRepoStatusBanner(repoStatus);

    const isDivRole = (user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && !!user.divisi;
    const visibleProker = getCachedProker().filter(p =>
      App.util.isScopedRecordVisible(p.tenantId, isDivRole ? p.divisiKode : null)
    );

    if (repoStatus.state === 'loading' && visibleProker.length === 0) {
      updateProkerTableFooter(tbody, '');
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center text-xs text-on-surface-variant">
            Memuat daftar Program Kerja 7 Divisi dari server...
          </td>
        </tr>
      `;
      return;
    }

    if (repoStatus.state === 'error' && visibleProker.length === 0) {
      updateProkerTableFooter(tbody, '');
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center text-xs text-on-error-container">
            Data program kerja gagal dimuat. Periksa pemberitahuan galat di atas lalu tekan Coba Lagi.
          </td>
        </tr>
      `;
      return;
    }

    let rowsHtml = '';
    if (!isDivRole) {
      const divisions = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DIVISIONS)) ? CONFIG.DIVISIONS : [];
      const knownCodes = new Set();

      divisions.forEach((div) => {
        const code = String(div.code || '').toLowerCase();
        knownCodes.add(code);
        const divProgs = visibleProker.filter(p => String(p.divisiKode || '').toLowerCase() === code);
        if (divProgs.length === 0) {
          rowsHtml += `
            <tr data-divisi-kode="${escapeHtml(code)}" class="border-b border-surface-container bg-surface-container-low hover:bg-surface-container-low transition-colors">
              <td class="px-4 py-3 text-xs font-bold text-on-surface whitespace-nowrap">${escapeHtml(div.name)}</td>
              <td class="px-4 py-3 text-xs text-on-surface-variant italic min-w-[200px]">0 Program / Belum Diajukan</td>
              <td class="tabular-nums px-4 py-3 text-right font-mono font-semibold text-xs text-on-surface-variant whitespace-nowrap">Rp 0</td>
              <td class="tabular-nums px-4 py-3 text-right font-mono font-semibold text-xs text-on-surface-variant whitespace-nowrap">Rp 0</td>
              <td class="px-4 py-3 text-center whitespace-nowrap">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-container-high text-on-surface whitespace-nowrap">0% &bull; BELUM DIAJUKAN</span>
              </td>
              <td class="px-4 py-3 text-right whitespace-nowrap">
                <span class="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant text-[11px] font-medium whitespace-nowrap">Menunggu usulan divisi</span>
              </td>
            </tr>
          `;
        } else {
          divProgs.forEach((p) => {
            rowsHtml += buildProkerRowHtml(p, user);
          });
        }
      });

      visibleProker
        .filter(p => !knownCodes.has(String(p.divisiKode || '').toLowerCase()))
        .forEach((p) => {
          rowsHtml += buildProkerRowHtml(p, user);
        });

      const totalRab = visibleProker.reduce((sum, p) => sum + (Number(p.rabNominal) || 0), 0);
      const totalRealisasi = visibleProker.reduce((sum, p) => sum + (Number(p.realisasiDana) || 0), 0);
      const serapanPct = totalRab > 0 ? Math.round((totalRealisasi / totalRab) * 100) : 0;
      const sisaPagu = Math.max(0, totalRab - totalRealisasi);

      tbody.innerHTML = rowsHtml;
      updateProkerTableFooter(tbody, `
        <tr class="bg-surface-container border-t-2 border-surface-container-highest font-bold text-on-surface">
          <td colspan="2" class="px-4 py-3.5 text-xs uppercase tracking-wide">
            Total Pagu &amp; Serapan (${divisions.length} Divisi Resmi, ${visibleProker.length} Program)
          </td>
          <td class="tabular-nums px-4 py-3.5 text-right font-mono text-xs text-on-surface whitespace-nowrap">Rp ${totalRab.toLocaleString('id-ID')}</td>
          <td class="tabular-nums px-4 py-3.5 text-right font-mono text-xs text-primary whitespace-nowrap">Rp ${totalRealisasi.toLocaleString('id-ID')}</td>
          <td class="px-4 py-3.5 text-center whitespace-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary text-white whitespace-nowrap">${serapanPct}% Serapan</span>
          </td>
          <td class="tabular-nums px-4 py-3.5 text-right font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
            Sisa Pagu: Rp ${sisaPagu.toLocaleString('id-ID')}
          </td>
        </tr>
      `);
    } else {
      visibleProker.forEach((p) => {
        rowsHtml += buildProkerRowHtml(p, user);
      });
      updateProkerTableFooter(tbody, '');
      tbody.innerHTML = rowsHtml || `
        <tr>
          <td colspan="6" class="p-6 text-center text-xs text-on-surface-variant">
            Belum ada program kerja pada lingkup Anda. ${Auth.hasPermission('proker:compose') ? 'Gunakan tombol Usulkan Program Kerja di atas untuk mengajukan proposal baru.' : ''}
          </td>
        </tr>
      `;
    }

    if (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function') {
      const focusTarget = App.util.consumeFocusTarget('proker');
      if (focusTarget && focusTarget.recordId && typeof App.util.highlightFocusElement === 'function') {
        App.util.highlightFocusElement(focusTarget.recordId);
      }
    }
  }

  function ajukanPencairanProker(prokerId) {
    bindDomEventsOnce();
    if (!Auth.hasPermission('dana:request')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi yang berwenang mengajukan pencairan dana.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const proker = getCachedProker().find(p => p.id === prokerId);
    if (!proker) return;

    if (user.role === 'ketua_divisi' && proker.divisiKode !== user.divisi) {
      App.showToast(`Akses Ditolak: Anda adalah Ketua Divisi ${user.divisi}, tidak berwenang mengajukan pencairan dana proker milik ${proker.divisiNama}.`, 'error');
      return;
    }
    if (!user.isNationalExecutive && proker.tenantId !== user.tenantId) {
      App.showToast('Akses Ditolak: Program kerja ini berada di luar yurisdiksi wilayah kepengurusan Anda.', 'error');
      return;
    }

    const sisaPagu = Math.max(0, (Number(proker.rabNominal) || 0) - (Number(proker.realisasiDana) || 0));
    const defaultNominal = sisaPagu > 0 ? sisaPagu : (Number(proker.rabNominal) || 0);
    const limit = getBufferLimit();

    document.getElementById('proker-action-id').value = proker.id;
    document.getElementById('proker-action-mode').value = 'cairkan';
    document.getElementById('proker-action-title').textContent = 'Ajukan Pencairan Dana Program Kerja';
    document.getElementById('proker-action-nama').textContent = proker.namaProgram;
    document.getElementById('proker-action-info').textContent = `Pagu RAB: Rp ${Number(proker.rabNominal || 0).toLocaleString('id-ID')} | Sisa Pagu: Rp ${sisaPagu.toLocaleString('id-ID')}`;
    document.getElementById('proker-action-wallet-wrap')?.classList.remove('hidden');
    const walletEl = document.getElementById('proker-action-wallet');
    if (walletEl) walletEl.value = normalizeKantong(proker.kantongSyariah || 'INFAQ_DAKWAH');

    document.getElementById('proker-action-metode-wrap')?.classList.remove('hidden');
    const metodeEl = document.getElementById('proker-action-metode');
    if (metodeEl) metodeEl.value = defaultNominal > limit ? 'TRANSFER_BANK' : 'TUNAI';

    document.getElementById('proker-action-lpj-file-wrap')?.classList.add('hidden');
    document.getElementById('proker-action-nominal-label').textContent = 'Nominal Permohonan Pencairan (Rp) *';
    document.getElementById('proker-action-nominal').value = defaultNominal;
    document.getElementById('proker-action-catatan-wrap')?.classList.remove('hidden');
    document.getElementById('proker-action-catatan').value = '';
    document.getElementById('proker-action-submit-btn').textContent = 'Ajukan BKK ke Bendahara';
    setInlineError('proker-action-error', '');

    if (arguments.length > 1 && arguments[1] && typeof arguments[1] === 'object') {
      const bnd = App.util.resolveOfficerSafe('bendahara', proker.tenantId || user.tenantId);
      App.showWhatsAppRelayModal(bnd.name, bnd.roleLabel || bnd.role, bnd.phone, `Permohonan Pencairan Proker ${proker.namaProgram}`);
      return;
    }
    document.getElementById('modal-proker-action')?.classList.remove('hidden');
  }

  function unggahLpjProker(prokerId) {
    bindDomEventsOnce();
    if (!Auth.hasPermission('lpj:submit')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi yang berwenang mengunggah berkas LPJ.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const proker = getCachedProker().find(p => p.id === prokerId);
    if (!proker) return;

    if (user.role === 'ketua_divisi' && proker.divisiKode !== user.divisi) {
      App.showToast(`Akses Ditolak: Anda adalah Ketua Divisi ${user.divisi}, tidak berwenang mengunggah LPJ proker milik ${proker.divisiNama}.`, 'error');
      return;
    }
    if (!user.isNationalExecutive && proker.tenantId !== user.tenantId) {
      App.showToast('Akses Ditolak: Program kerja ini berada di luar yurisdiksi wilayah kepengurusan Anda.', 'error');
      return;
    }

    const rabNum = Number(proker.rabNominal) || 0;
    const realNum = Number(proker.realisasiDana) || 0;
    const defaultRealisasi = realNum > 0 ? realNum : rabNum;

    document.getElementById('proker-action-id').value = proker.id;
    document.getElementById('proker-action-mode').value = 'lpj';
    document.getElementById('proker-action-title').textContent = 'Unggah LPJ & Rekonsiliasi Sisa Kas';
    document.getElementById('proker-action-nama').textContent = proker.namaProgram;
    document.getElementById('proker-action-info').textContent = `Pagu RAB: Rp ${rabNum.toLocaleString('id-ID')} | Realisasi Kas Tercatat: Rp ${realNum.toLocaleString('id-ID')}`;
    document.getElementById('proker-action-wallet-wrap')?.classList.add('hidden');
    document.getElementById('proker-action-metode-wrap')?.classList.add('hidden');
    document.getElementById('proker-action-lpj-file-wrap')?.classList.remove('hidden');
    const lpjFileInput = document.getElementById('proker-action-lpj-file');
    if (lpjFileInput) lpjFileInput.value = '';
    pendingLpjUpload = null;
    setLpjFileInfo('');

    document.getElementById('proker-action-nominal-label').textContent = 'Total Realisasi Dana Terpakai (Rp) *';
    document.getElementById('proker-action-nominal').value = defaultRealisasi;
    document.getElementById('proker-action-catatan-wrap')?.classList.remove('hidden');
    document.getElementById('proker-action-catatan').value = '';
    document.getElementById('proker-action-submit-btn').textContent = 'Selesaikan LPJ & Rekonsiliasi';
    setInlineError('proker-action-error', '');

    if (arguments.length > 1 && arguments[1] && typeof arguments[1] === 'object') {
      const bnd = App.util.resolveOfficerSafe('bendahara', proker.tenantId || user.tenantId);
      App.showWhatsAppRelayModal(bnd.name, bnd.roleLabel || bnd.role, bnd.phone, `Pengumpulan LPJ Proker ${proker.namaProgram}`);
      return;
    }
    document.getElementById('modal-proker-action')?.classList.remove('hidden');
  }

  async function submitProkerAction() {
    if (isSubmittingAction) return;
    const prokerId = document.getElementById('proker-action-id')?.value;
    const mode = document.getElementById('proker-action-mode')?.value;
    const nominal = parseInt(document.getElementById('proker-action-nominal')?.value || '0', 10);
    const catatan = document.getElementById('proker-action-catatan')?.value?.trim() || '';
    const user = Auth.getCurrentUser();
    const proker = getCachedProker().find(p => p.id === prokerId);
    if (!proker || !user) return;

    setInlineError('proker-action-error', '');
    const submitBtn = document.getElementById('proker-action-submit-btn');
    const origBtnText = submitBtn ? submitBtn.textContent : 'Kirim';

    if (mode === 'cairkan') {
      const wallet = normalizeKantong(document.getElementById('proker-action-wallet')?.value || proker.kantongSyariah || 'INFAQ_DAKWAH');
      const metode = String(document.getElementById('proker-action-metode')?.value || (nominal > getBufferLimit() ? 'TRANSFER_BANK' : 'TUNAI')).toUpperCase().trim();
      if (!nominal || nominal <= 0) {
        const msg = 'Nominal pencairan harus lebih dari Rp 0.';
        setInlineError('proker-action-error', msg);
        App.showToast(msg, 'error');
        return;
      }

      isSubmittingAction = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Mengirim ke Server...';
      }

      let res;
      try {
        res = await Repo.call('requestProkerDisbursement', {
          program_id: proker.id,
          nominal,
          kantong_syariah: wallet,
          kategori: `Pencairan Proker: ${proker.namaProgram}`,
          keterangan: `Pencairan Proker ${proker.divisiNama}: ${proker.namaProgram} [${proker.id}]${catatan ? ' (' + catatan + ')' : ''}`,
          metode
        });
      } finally {
        isSubmittingAction = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origBtnText;
        }
      }

      if (!res || !res.ok) {
        const errMsg = (res && res.error) ? res.error : 'Gagal mengajukan pencairan dana proker.';
        setInlineError('proker-action-error', errMsg);
        App.showToast(errMsg, 'error');
        return;
      }

      const mod = getProkerHelper();
      const updatedProg = res.data && res.data.program && mod
        ? mod.upsertProgramInCache(res.data.program)
        : proker;
      const serverTrx = res.data && res.data.transaction;
      if (serverTrx && typeof window !== 'undefined' && window.KasModule && typeof window.KasModule.upsertTransactionInCache === 'function') {
        window.KasModule.upsertTransactionInCache(serverTrx);
      }

      App.closeModal('modal-proker-action');
      renderProkerWorkspace();
      const voucher = (serverTrx && serverTrx.no_voucher) || 'DRAFT-BKK';
      App.showToast((res.data && res.data.message) || `Draf BKK ${voucher} dikirim ke Bendahara!`);

      const targetBendahara = App.util.resolveOfficerSafe('bendahara', (updatedProg && updatedProg.tenantId) || user.tenantId);
      const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
        `*PERMOHONAN PENCAIRAN KAS PROGRAM KERJA DIVISI*\n\n` +
        `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
        `Yth. ${targetBendahara.name} (${targetBendahara.roleLabel})\n\n` +
        `Permohonan pencairan kas program kerja baru telah diajukan:\n` +
        `- *Nomor Voucher Draf:* ${voucher}\n` +
        `- *Program Kerja:* ${proker.namaProgram}\n` +
        `- *Kantong Syariah:* ${wallet}\n` +
        `- *Nominal Permohonan:* Rp ${nominal.toLocaleString('id-ID')}\n` +
        `- *Pemohon:* ${user.fullName}\n\n` +
        `Mohon verifikasi kas Tahap 1 pada menu Kas Syar'i di SIAP APII (Kode: ${voucher}).`;

      App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel, targetBendahara.phone, msg);
      return;
    }

    // Mode LPJ
    const realisasiDana = isNaN(nominal) ? -1 : nominal;
    if (realisasiDana < 0) {
      const msg = 'Nominal realisasi dana harus bernilai Rp 0 atau lebih.';
      setInlineError('proker-action-error', msg);
      App.showToast(msg, 'error');
      return;
    }

    isSubmittingAction = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = pendingLpjUpload ? 'Mengunggah Berkas LPJ...' : 'Menyimpan LPJ...';
    }

    const uploadedUrl = /^https?:\/\//i.test(catatan) ? catatan : '';
    try {
      if (submitBtn) submitBtn.textContent = 'Menyimpan Rekonsiliasi LPJ...';
      const lpjPayload = {
        program_id: proker.id,
        realisasi_dana: realisasiDana,
        lpj_drive_url: uploadedUrl,
        catatan_lpj: !uploadedUrl ? catatan : ''
      };
      if (pendingLpjUpload && pendingLpjUpload.base64) {
        lpjPayload.lpj_base64 = pendingLpjUpload.base64;
        lpjPayload.mime_type = pendingLpjUpload.mimeType;
        lpjPayload.file_name = pendingLpjUpload.fileName;
      }

      const lpjRes = await Repo.call('submitDivisiLPJ', lpjPayload, { timeoutMs: 30000 });

      if (!lpjRes || !lpjRes.ok) {
        const lpjErr = (lpjRes && lpjRes.error) ? lpjRes.error : 'Gagal menyimpan LPJ program kerja.';
        setInlineError('proker-action-error', lpjErr);
        App.showToast(lpjErr, 'error');
        return;
      }

      const mod = getProkerHelper();
      const updatedProg = lpjRes.data && lpjRes.data.program && mod
        ? mod.upsertProgramInCache(lpjRes.data.program)
        : proker;
      const refundTrx = lpjRes.data && lpjRes.data.refund_transaction;
      if (refundTrx && typeof window !== 'undefined' && window.KasModule && typeof window.KasModule.upsertTransactionInCache === 'function') {
        window.KasModule.upsertTransactionInCache(refundTrx);
      }

      const sisaAnggaran = Number(lpjRes.data && lpjRes.data.sisa_anggaran) || 0;
      pendingLpjUpload = null;
      App.closeModal('modal-proker-action');
      renderProkerWorkspace();
      App.showToast(
        (lpjRes.data && lpjRes.data.message) || (sisaAnggaran > 0
          ? `LPJ selesai & sisa Rp ${sisaAnggaran.toLocaleString('id-ID')} otomatis dicatat sebagai BKM Pengembalian!`
          : 'LPJ Program Kerja berhasil diselesaikan!')
      );

      const targetBendahara = App.util.resolveOfficerSafe('bendahara', (updatedProg && updatedProg.tenantId) || user.tenantId);
      const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
        `*LAPORAN PERTANGGUNGJAWABAN (LPJ) & REKONSILIASI KAS PROKER*\n\n` +
        `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
        `Yth. ${targetBendahara.name} (${targetBendahara.roleLabel})\n\n` +
        `Divisi *${proker.divisiNama}* telah menyelesaikan LPJ program kerja:\n` +
        `- *Nama Program:* ${proker.namaProgram}\n` +
        `- *Pagu RAB:* Rp ${Number(proker.rabNominal || 0).toLocaleString('id-ID')}\n` +
        `- *Realisasi Bersih:* Rp ${realisasiDana.toLocaleString('id-ID')}\n` +
        `- *Sisa Kas Dikembalikan:* Rp ${sisaAnggaran.toLocaleString('id-ID')}\n` +
        `- *Pelapor:* ${user.fullName}\n\n` +
        `Tinjau pembukuan PSAK 409 pada menu Kas Syar'i di SIAP APII.`;

      App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel, targetBendahara.phone, msg);
    } finally {
      isSubmittingAction = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origBtnText;
      }
    }
  }

  function setujuiPaguProker(prokerId) {
    if (!Auth.hasPermission('proker:approve')) {
      App.showToast('Akses ditolak: Hanya Ketua yang berwenang menyetujui pagu anggaran RAB program kerja.', 'error');
      return Promise.resolve(null);
    }
    if (!prokerId || busyProkerIds.has(prokerId)) return Promise.resolve(null);

    const user = Auth.getCurrentUser();
    return (async () => {
      busyProkerIds.add(prokerId);
      renderProkerWorkspace();

      let res;
      try {
        res = await Repo.call('approveDivisiProgram', {
          program_id: prokerId,
          is_approved: true
        });
      } finally {
        busyProkerIds.delete(prokerId);
      }

      if (!res || !res.ok) {
        const errMsg = (res && res.error) ? res.error : 'Gagal menyetujui pagu program kerja.';
        showWorkspaceInlineError(errMsg);
        App.showToast(errMsg, 'error');
        renderProkerWorkspace();
        return null;
      }

      const mod = getProkerHelper();
      const proker = res.data && res.data.program && mod
        ? mod.upsertProgramInCache(res.data.program)
        : getCachedProker().find(p => p.id === prokerId);

      renderProkerWorkspace();
      App.showToast((res.data && res.data.message) || `Pagu RAB ${(proker && proker.namaProgram) || ''} disetujui!`);

      if (proker) {
        const officer = App.util.resolveOfficerSafe('ketua_divisi', proker.tenantId || user.tenantId, proker.divisiKode);
        const targetRole = `Ketua ${proker.divisiNama}`;
        const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
          `*PENGESAHAN PAGU ANGGARAN PROGRAM KERJA DIVISI*\n\n` +
          `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
          `Yth. ${officer.name} (${targetRole})\n\n` +
          `Ketua telah menyetujui pagu anggaran usulan program kerja divisi Anda:\n` +
          `- *Nama Program:* ${proker.namaProgram}\n` +
          `- *Pagu RAB Disetujui:* Rp ${Number(proker.rabNominal || 0).toLocaleString('id-ID')}\n` +
          `- *Kantong Alokasi:* ${proker.kantongSyariah || 'INFAQ_DAKWAH'}\n` +
          `- *Disahkan Oleh:* ${user.fullName}\n` +
          `- *Catatan:* ${proker.catatanKetua || '-'}\n\n` +
          `Divisi Anda kini dapat mengajukan permohonan pencairan kas bertahap:\n` +
          getProkerLink(proker.id);

        App.showWhatsAppRelayModal(officer.name, targetRole, officer.phone, msg);
      }
      return res;
    })();
  }

  // Template Inspirasi Program Kerja Unggulan Berdasarkan 17 Inovasi APII (ART Pasal 16)
  const PROKER_TEMPLATES_BY_DIVISI = {
    dakwah: [
      {
        nama: 'Shelter Perlindungan & Program Kemandirian 10 Muallaf Binaan',
        latarBelakang: 'Memberikan perlindungan akidah, tempat tinggal sementara yang aman, dan modal usaha bagi muallaf yang rentan diintimidasi atau dikucilkan keluarga pasca bersyahadat.',
        targetSasaran: '10 Muallaf binaan aktif di wilayah percontohan dengan pendampingan dai tetap',
        rab: 25000000,
        kantong: 'ZAKAT'
      },
      {
        nama: 'Safari Dakwah & Dauroh Kristologi Komparatif Nasional 2026',
        latarBelakang: 'Pelatihan intensif metodologi dialog apologetika beradab dan penguatan akidah umat di wilayah kantong-kantong rawan pemurtadan.',
        targetSasaran: '500 Jamaah & 50 Kader Da\'i Muda bersertifikasi',
        rab: 18000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Bimbingan Mualaf Learning Center & Pendistribusian Al-Qur\'an Terjemah',
        latarBelakang: 'Penyediaan modul bimbingan shalat, wudhu, aqidah dasar, dan mushaf Al-Qur\'an terjemah bahasa daerah untuk muallaf pedalaman.',
        targetSasaran: '100 Muallaf baru di wilayah binaan',
        rab: 12000000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    litbang: [
      {
        nama: 'Penerbitan Buku Saku Standardisasi Argumentasi Teologi & Kristologi APII',
        latarBelakang: 'Kebutuhan standardisasi dalil shahih dan rujukan naskah kuno berbahasa Ibrani/Yunani agar dai APII memiliki rujukan ilmiah yang seragam.',
        targetSasaran: 'Cetak 1.000 eksemplar buku saku untuk seluruh dai dan pengurus DPW se-Indonesia',
        rab: 20000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Markaz Digitalisasi Manuskrip Kuno & Bibel Interlinear Apologetika',
        latarBelakang: 'Pengadaan lisensi software teks kuno dan perangkat scanner arsip untuk kurasi perpustakaan digital Maktabah APII.',
        targetSasaran: 'Database digital 200 manuskrip kuno dan referensi komparatif lintas agama',
        rab: 22000000,
        kantong: 'WAKAF'
      },
      {
        nama: 'Simposium Teologi Komparatif Nasional & Dialog Damai Antar-Tokoh',
        latarBelakang: 'Menyediakan ruang kajian akademik lintas teolog demi menjaga kerukunan beragama berbasis argumentasi ilmiah santun.',
        targetSasaran: '200 Peserta akademisi, ormas Islam, dan mahasiswa pascasarjana',
        rab: 15000000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    hukum: [
      {
        nama: 'Posko Siaga Advokasi Bantuan Hukum & Somasi Da\'i APII 24 Jam',
        latarBelakang: 'Maraknya laporan somasi pidana dan diskriminasi hukum terhadap da\'i yang berdialog ilmiah di ruang publik.',
        targetSasaran: 'Seluruh dai resmi APII yang menghadapi intimidasi hukum di 38 provinsi',
        rab: 30000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Penyuluhan Hukum Hak Konstitusi Kebebasan Beragama & Perlindungan Saksi',
        latarBelakang: 'Edukasi hak-hak hukum bagi muallaf yang mengalami perampasan hak waris, penahanan KTP, atau tekanan keluarga.',
        targetSasaran: '150 Muallaf dan kader LBH APII daerah',
        rab: 12500000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Kemitraan Strategis Advokasi dengan Komisi Fatwa MUI & Kemenag RI',
        latarBelakang: 'Penguatan payung hukum dakwah apologetika melalui koordinasi regulasi kebebasan berpendapat ilmiah.',
        targetSasaran: 'Dokumen rekomendasi kebijakan perlindungan dai apologetika nasional',
        rab: 10000000,
        kantong: 'AMIL_OPERASIONAL'
      }
    ],
    humas: [
      {
        nama: 'Media Center Hub & Siaran Pers Tabayyun Nasional APII',
        latarBelakang: 'Penyediaan ruang komunikasi cepat bagi jurnalis dan media nasional guna meluruskan framing berita yang menyudutkan dakwah Islam.',
        targetSasaran: '50 Wartawan media cetak/online dan rilis berkala 2x per bulan',
        rab: 14000000,
        kantong: 'AMIL_OPERASIONAL'
      },
      {
        nama: 'Silaturahmi Akbar Ormas Islam & Majelis Ulama se-Indonesia',
        latarBelakang: 'Mempererat ukhuwah islamiyah dan kolaborasi dakwah lapangan bersama ormas-ormas Islam arus utama.',
        targetSasaran: 'Pimpinan 25 Ormas Islam dan lembaga dakwah mitra',
        rab: 16000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Penerbitan Buletin Warta Dakwah APII Cetak & E-Magazine Bulanan',
        latarBelakang: 'Publikasi capaian advokasi, profil muallaf inspiratif, dan jadwal safari dakwah kepada jamaah donatur.',
        targetSasaran: '3.000 Pembaca digital dan 1.000 eksemplar cetak ke masjid mitra',
        rab: 8000000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    sosmed: [
      {
        nama: 'Radar Tabayyun Cyber Counter-Framing & Live Multi-Platform Broadcasting',
        latarBelakang: 'Monitoring 24 jam terhadap video potongan dakwah yang dipelintir akun provokatif serta kontra-narasi terstruktur dengan adab islami.',
        targetSasaran: 'Jangkauan warganet 1.000.000 viewers di YouTube, TikTok, dan Instagram',
        rab: 18000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Upgrade Perlengkapan Studio Multimedia Podcast & Siaran Langsung 4K',
        latarBelakang: 'Kebutuhan kamera broadcast, audio mixer, dan pencahayaan studio untuk menjamin kualitas tayangan dialog komparatif berstandar tinggi.',
        targetSasaran: 'Studio pusat APII dengan kapasitas siaran langsung harian',
        rab: 35000000,
        kantong: 'WAKAF'
      },
      {
        nama: 'Kampanye Literasi Digital: Etika Dialog Agama di Media Sosial',
        latarBelakang: 'Edukasi netizen muslim agar tidak mudah terpancing emosi dan selalu mengedepankan dalil shahih serta akhlak mulia.',
        targetSasaran: 'Konten mikro-animasi berseri 30 episode',
        rab: 9500000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    umum: [
      {
        nama: 'Standardisasi & Digitalisasi QR Tagging 100 Inventaris Aset Fisik',
        latarBelakang: 'Pencatatan barcode QR logam anti-rusak untuk seluruh perlengkapan dakwah (sound system, genset, kamera, mobil) demi akuntabilitas.',
        targetSasaran: '100 Unit aset operasional kantor pusat dan DPW Jabodetabek',
        rab: 7500000,
        kantong: 'AMIL_OPERASIONAL'
      },
      {
        nama: 'Pengadaan Paket Sound System Portable Outdoor & Genset Dakwah Pelosok',
        latarBelakang: 'Dukungan fasilitas audio bagi tim safari dakwah di daerah pelosok yang sering mengalami kendala pemadaman listrik.',
        targetSasaran: '2 Set Sound System Wireless 500W dan 1 unit Genset Silent 3 KVA',
        rab: 24000000,
        kantong: 'WAKAF'
      },
      {
        nama: 'Perawatan Berkala & Peremajaan Mobil Operasional Dakwah (HiAce APII)',
        latarBelakang: 'Servis rutin mesin, perpanjangan pajak/STNK, dan penggantian ban mobil operasional yang menempuh rute dakwah antarkota.',
        targetSasaran: '1 Unit Mobil Dakwah APII siap operasional 100%',
        rab: 12000000,
        kantong: 'AMIL_OPERASIONAL'
      }
    ],
    bisnis: [
      {
        nama: 'Inkubasi Wirausaha Mandiri Muallaf Preneur (Batch 1)',
        latarBelakang: 'Bantuan modal bergulir syariah dan pendampingan bisnis rintisan bagi muallaf yang kehilangan mata pencaharian setelah masuk Islam.',
        targetSasaran: '10 Pelaku UMKM Muallaf terbina dengan modal produktif',
        rab: 30000000,
        kantong: 'ZAKAT'
      },
      {
        nama: 'Produksi Merchandise Resmi Dakwah APII (Kemeja, Rompi, Buku, Atribut)',
        latarBelakang: 'Membangun sumber pendapatan mandiri (self-financing) yayasan melalui penjualan atribut resmi organisasi.',
        targetSasaran: '500 Pcs merchandise berkualitas tinggi',
        rab: 15000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Pelatihan Vokasi Digital & Sertifikasi Keterampilan Kerja Kader Muda',
        latarBelakang: 'Meningkatkan daya saing ekonomi anggota binaan melalui kursus desain grafis, video editing, dan digital marketing.',
        targetSasaran: '30 Pemuda muslim binaan APII',
        rab: 10500000,
        kantong: 'INFAQ_DAKWAH'
      }
    ]
  };

  function angkaTerbilang(angka) {
    const bilangan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    const n = Math.abs(parseInt(angka, 10));
    if (isNaN(n) || n === 0) return 'Nol Rupiah';

    function terbilangHelper(num) {
      if (num < 12) return bilangan[num];
      if (num < 20) return terbilangHelper(num - 10) + ' Belas';
      if (num < 100) return terbilangHelper(Math.floor(num / 10)) + ' Puluh ' + terbilangHelper(num % 10);
      if (num < 200) return 'Seratus ' + terbilangHelper(num - 100);
      if (num < 1000) return terbilangHelper(Math.floor(num / 100)) + ' Ratus ' + terbilangHelper(num % 100);
      if (num < 2000) return 'Seribu ' + terbilangHelper(num - 1000);
      if (num < 1000000) return terbilangHelper(Math.floor(num / 1000)) + ' Ribu ' + terbilangHelper(num % 1000);
      if (num < 1000000000) return terbilangHelper(Math.floor(num / 1000000)) + ' Juta ' + terbilangHelper(num % 1000000);
      if (num < 1000000000000) return terbilangHelper(Math.floor(num / 1000000000)) + ' Miliar ' + terbilangHelper(num % 1000000000);
      return 'Lebih dari Satu Triliun';
    }

    return terbilangHelper(n).replace(/\s+/g, ' ').trim() + ' Rupiah';
  }

  function renderProkerChips(divCode) {
    const container = document.getElementById('proker-form-chips-container');
    if (!container) return;

    const templates = PROKER_TEMPLATES_BY_DIVISI[divCode] || PROKER_TEMPLATES_BY_DIVISI.dakwah || [];
    container.innerHTML = templates.map((t, idx) => {
      return `
        <button type="button" data-ws-action="apply-proker-template" data-arg="${escapeHtml(divCode)}" data-arg2="${idx}" class="min-h-[44px] px-3 py-2 rounded-lg bg-primary-fixed hover:bg-surface-container text-on-surface text-[11px] font-semibold text-left transition-all border border-primary/30 flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">bookmark_add</span>
          <span>${escapeHtml(t.nama.length > 45 ? t.nama.substring(0, 42) + '...' : t.nama)}</span>
        </button>
      `;
    }).join('');
  }

  function applyProkerTemplate(divCode, index) {
    const templates = PROKER_TEMPLATES_BY_DIVISI[divCode] || PROKER_TEMPLATES_BY_DIVISI.dakwah || [];
    const t = templates[index];
    if (!t) return;

    const elNama = document.getElementById('proker-form-nama');
    const elLatar = document.getElementById('proker-form-latar-belakang');
    const elTarget = document.getElementById('proker-form-target');
    const elKantong = document.getElementById('proker-form-kantong');

    if (elNama) elNama.value = t.nama;
    if (elLatar) elLatar.value = t.latarBelakang;
    if (elTarget) elTarget.value = t.targetSasaran;
    if (elKantong && t.kantong) elKantong.value = t.kantong;

    setProkerRabChip(t.rab);
    App.showToast('Template program kerja diterapkan!');
  }

  function setProkerRabChip(amount) {
    const elRab = document.getElementById('proker-form-rab');
    const num = parseInt(amount, 10) || 0;
    if (elRab) {
      elRab.value = num.toLocaleString('id-ID');
    }
    updateRabPreview(num);
  }

  function onProkerRabInput(val) {
    const raw = String(val).replace(/\D/g, '');
    const num = parseInt(raw, 10) || 0;
    const elRab = document.getElementById('proker-form-rab');
    if (elRab) {
      elRab.value = num ? num.toLocaleString('id-ID') : '';
    }
    updateRabPreview(num);
  }

  function updateRabPreview(num) {
    const elPreview = document.getElementById('proker-form-rab-preview');
    const elTerbilang = document.getElementById('proker-form-rab-terbilang');
    if (elPreview) elPreview.textContent = 'Rp ' + (num || 0).toLocaleString('id-ID');
    if (elTerbilang) elTerbilang.textContent = 'Terbilang: ' + angkaTerbilang(num);
  }

  function onProkerDivisiChange(divCode) {
    renderProkerChips(divCode);
  }

  function openTambahProkerModal() {
    if (!Auth.hasPermission('proker:compose')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi atau Pimpinan yang berwenang mengusulkan program kerja divisi.', 'error');
      return;
    }

    const modal = document.getElementById('modal-tambah-proker');
    if (!modal) return;

    const user = Auth.getCurrentUser();
    const selectDiv = document.getElementById('proker-form-divisi-select');
    const lockedDiv = document.getElementById('proker-form-divisi-locked');
    const lockedDivNama = document.getElementById('proker-form-divisi-nama');
    const elPengusul = document.getElementById('proker-form-pengusul');
    const elTanggal = document.getElementById('proker-form-tanggal');

    let activeDivCode = 'dakwah';

    if (user.role === 'ketua_divisi') {
      activeDivCode = user.divisi || 'dakwah';
      const divObj = CONFIG.DIVISIONS.find(d => d.code === activeDivCode) || CONFIG.DIVISIONS[0];
      if (selectDiv) selectDiv.classList.add('hidden');
      if (lockedDiv) lockedDiv.classList.remove('hidden');
      if (lockedDivNama) lockedDivNama.textContent = divObj.name;
    } else {
      if (selectDiv) {
        selectDiv.classList.remove('hidden');
        selectDiv.innerHTML = CONFIG.DIVISIONS.map(d =>
          `<option value="${escapeHtml(d.code)}">${escapeHtml(d.label)}</option>`
        ).join('');
        activeDivCode = selectDiv.value || 'dakwah';
      }
      if (lockedDiv) lockedDiv.classList.add('hidden');
    }

    if (elPengusul) {
      const tenantLabel = user.tenantId === 'DPP_PUSAT' ? 'DPP APII Pusat' : (user.tenantId || 'DPW');
      elPengusul.value = `${user.fullName} (${user.role.toUpperCase()} - ${tenantLabel})`;
    }

    if (elTanggal) {
      const d = new Date(Date.now() + 14 * 86400000);
      elTanggal.value = App.util.formatTanggal(d);
    }

    const elNama = document.getElementById('proker-form-nama');
    const elLatar = document.getElementById('proker-form-latar-belakang');
    const elTarget = document.getElementById('proker-form-target');
    const elDrive = document.getElementById('proker-form-drive-url');

    if (elNama) elNama.value = '';
    if (elLatar) elLatar.value = '';
    if (elTarget) elTarget.value = '';
    if (elDrive) elDrive.value = '';
    setInlineError('proker-form-error', '');

    setProkerRabChip(15000000);
    renderProkerChips(activeDivCode);

    modal.classList.remove('hidden');
  }

  function closeTambahProkerModal() {
    const modal = document.getElementById('modal-tambah-proker');
    if (modal) modal.classList.add('hidden');
  }

  function submitTambahProkerModal() {
    if (!Auth.hasPermission('proker:compose')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi yang berwenang mengusulkan program kerja divisi.', 'error');
      return Promise.resolve(null);
    }
    if (isSubmittingProposal) return Promise.resolve(null);

    const user = Auth.getCurrentUser();
    let activeDivCode = user.divisi || 'dakwah';
    if (user.role !== 'ketua_divisi') {
      const selectDiv = document.getElementById('proker-form-divisi-select');
      if (selectDiv && selectDiv.value) activeDivCode = selectDiv.value;
    }

    const divDef = CONFIG.DIVISIONS.find(d => d.code === activeDivCode) || CONFIG.DIVISIONS[0];
    const nama = document.getElementById('proker-form-nama')?.value?.trim() || '';
    const latar = document.getElementById('proker-form-latar-belakang')?.value?.trim() || '';
    const target = document.getElementById('proker-form-target')?.value?.trim() || '';
    const rabStr = document.getElementById('proker-form-rab')?.value?.trim() || '';
    const rab = parseInt(rabStr.replace(/\D/g, ''), 10) || 0;
    const kantong = normalizeKantong(document.getElementById('proker-form-kantong')?.value || 'INFAQ_DAKWAH');
    const tanggal = document.getElementById('proker-form-tanggal')?.value?.trim() || App.util.formatTanggal();
    const driveUrl = document.getElementById('proker-form-drive-url')?.value?.trim() || '';

    setInlineError('proker-form-error', '');

    if (!nama) {
      const msg = 'Harap isi nama program kerja.';
      setInlineError('proker-form-error', msg);
      App.showToast(msg, 'error');
      document.getElementById('proker-form-nama')?.focus();
      return Promise.resolve(null);
    }
    if (!latar) {
      const msg = 'Harap jelaskan latar belakang dan urgensi program.';
      setInlineError('proker-form-error', msg);
      App.showToast(msg, 'error');
      document.getElementById('proker-form-latar-belakang')?.focus();
      return Promise.resolve(null);
    }
    if (!target) {
      const msg = 'Harap tentukan target sasaran atau KPI program.';
      setInlineError('proker-form-error', msg);
      App.showToast(msg, 'error');
      document.getElementById('proker-form-target')?.focus();
      return Promise.resolve(null);
    }
    if (rab <= 0) {
      const msg = 'Pagu anggaran RAB harus lebih dari Rp 0.';
      setInlineError('proker-form-error', msg);
      App.showToast(msg, 'error');
      document.getElementById('proker-form-rab')?.focus();
      return Promise.resolve(null);
    }

    return (async () => {
      const submitBtn = document.getElementById('btn-submit-tambah-proker');
      const origHtml = submitBtn ? submitBtn.innerHTML : '';
      isSubmittingProposal = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Mengirim Proposal...';
      }

      let res;
      try {
        res = await Repo.call('saveDivisiProgram', {
          wilayah_id: user.tenantId || 'DPP_PUSAT',
          divisi_kode: divDef.code,
          nama_program: nama,
          latar_belakang: latar,
          target_sasaran: target,
          rab_nominal: rab,
          tgl_pelaksanaan: tanggal,
          kantong_syariah: kantong,
          lpj_drive_url: driveUrl,
          status: 'AJUKAN'
        });
      } finally {
        isSubmittingProposal = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origHtml;
        }
      }

      if (!res || !res.ok) {
        const errMsg = (res && res.error) ? res.error : 'Gagal menyimpan usulan program kerja.';
        setInlineError('proker-form-error', errMsg);
        App.showToast(errMsg, 'error');
        return null;
      }

      const mod = getProkerHelper();
      const newProker = res.data && res.data.program && mod
        ? mod.upsertProgramInCache(res.data.program)
        : null;

      closeTambahProkerModal();
      renderProkerWorkspace();
      App.showToast((res.data && res.data.message) || `Proposal program kerja ${divDef.name} berhasil diajukan!`);

      const targetPejabat = App.util.resolveOfficerSafe('ketua', user.tenantId);
      const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
        `*NOTIFIKASI USULAN PROGRAM KERJA DIVISI BARU*\n\n` +
        `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
        `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel || targetPejabat.role})\n\n` +
        `Divisi *${divDef.name}* telah mengajukan proposal program kerja baru yang memerlukan otorisasi pagu anggaran Anda:\n` +
        `- *Nama Program:* ${(newProker && newProker.namaProgram) || nama}\n` +
        `- *Usulan Pagu RAB:* Rp ${((newProker && newProker.rabNominal) || rab).toLocaleString('id-ID')}\n` +
        `- *Rekomendasi Kantong:* ${(newProker && newProker.kantongSyariah) || kantong}\n` +
        `- *Target Sasaran:* ${(newProker && newProker.targetSasaran) || target}\n` +
        `- *Target Pelaksanaan:* ${(newProker && newProker.tglPelaksanaan) || tanggal}\n` +
        `- *Pengusul:* ${user.fullName}\n\n` +
        `Mohon tinjau dan setujui pagu anggaran pada menu Program Kerja di SIAP APII (ID: ${(newProker && newProker.id) || '-'}).`;

      App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel || targetPejabat.role, targetPejabat.phone, msg);
      return res;
    })();
  }

  return {
    init,
    resetTransientState,
    render: renderProkerWorkspace,
    ajukanPencairanProker,
    unggahLpjProker,
    submitProkerAction,
    setujuiPaguProker,
    openTambahProkerModal,
    closeTambahProkerModal,
    submitTambahProkerModal,
    onProkerDivisiChange,
    applyProkerTemplate,
    setProkerRabChip,
    onProkerRabInput
  };
})();
