/**
 * SIAP APII Enterprise v3.2.0 - Workspace 2: Persuratan Dinas & Generator SK 1-Klik
 * Server-authoritative UI: reads from in-memory cache populated by Repo.loadWorkspace('surat')
 * and writes exclusively via Repo.call(...). Never mutates State.getDb() or persists localStorage directly.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.surat = (() => {
  let editingSuratId = null;
  let activeFocusRecordId = null;
  let isSubmittingComposer = false;
  let isSubmittingReject = false;
  let isSubmittingSk = false;
  const busySuratIds = new Set();

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function escapeHtml(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCachedSuratList() {
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : null;
    const rawList = (db && Array.isArray(db.surat)) ? db.surat : [];
    return rawList.map((item) => {
      if (item && (item.wilayah_id !== undefined || item.nomor_surat !== undefined) && typeof SuratModule !== 'undefined') {
        return SuratModule.fromServer(item);
      }
      return item;
    }).filter(Boolean);
  }

  function getEditingSurat() {
    if (!editingSuratId) return null;
    return getCachedSuratList().find(s => s.id === editingSuratId) || null;
  }

  function applyServerSuratToCache(rawRecord) {
    if (!rawRecord) return null;
    if (typeof SuratModule !== 'undefined' && typeof SuratModule.upsertCacheRecord === 'function') {
      return SuratModule.upsertCacheRecord(rawRecord);
    }
    return rawRecord;
  }

  function ensureInlineBanner(containerId, anchorEl, defaultClass) {
    if (typeof document === 'undefined' || !anchorEl || !anchorEl.parentNode) return null;
    let banner = document.getElementById(containerId);
    if (!banner && typeof document.createElement === 'function') {
      banner = document.createElement('div');
      banner.id = containerId;
      banner.setAttribute('role', 'alert');
      banner.className = defaultClass || 'hidden p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-2';
      anchorEl.parentNode.insertBefore(banner, anchorEl);
    }
    return banner;
  }

  function showInlineActionError(message) {
    const tableBody = document.getElementById('surat-table-body');
    const anchor = tableBody ? tableBody.closest('.rounded-2xl') || tableBody : document.getElementById('workspace-surat');
    const banner = ensureInlineBanner(
      'surat-action-error-banner',
      anchor,
      'p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-2'
    );
    if (!banner) return;
    if (!message) {
      banner.classList.add('hidden');
      banner.innerHTML = '';
      return;
    }
    banner.classList.remove('hidden');
    banner.innerHTML = `
      <div class="flex items-start gap-2 min-w-0">
        <span class="material-symbols-outlined text-[18px] text-on-error-container shrink-0" aria-hidden="true">error</span>
        <span class="leading-snug">${escapeHtml(message)}</span>
      </div>
      <button type="button" id="btn-dismiss-surat-error" class="min-h-[44px] px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-tertiary/35 text-on-error-container hover:bg-error-container font-bold text-xs">
        Tutup
      </button>
    `;
    const dismissBtn = document.getElementById('btn-dismiss-surat-error');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => showInlineActionError(''));
    }
  }

  function reloadSuratWorkspace() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const tenant = user?.tenantId || 'DPP_PUSAT';
    showInlineActionError('');
    if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
      return Repo.loadWorkspace('surat', { tenant });
    }
    renderSuratWorkspace();
    return Promise.resolve({ ok: true });
  }

  function setButtonBusy(btn, busy, busyText, idleHtml) {
    if (!btn) return;
    btn.disabled = Boolean(busy);
    if (busy) {
      btn.classList.add('opacity-60', 'cursor-not-allowed');
      if (btn.dataset) btn.dataset.idleHtml = btn.innerHTML;
      btn.textContent = busyText || 'Memproses...';
    } else {
      btn.classList.remove('opacity-60', 'cursor-not-allowed');
      if (idleHtml !== undefined) {
        btn.innerHTML = idleHtml;
      } else if (btn.dataset && btn.dataset.idleHtml) {
        btn.innerHTML = btn.dataset.idleHtml;
      }
    }
  }

  function mapJenisToServer(jenis) {
    if (typeof SuratModule !== 'undefined' && typeof SuratModule.mapJenisToServerTipe === 'function') {
      return SuratModule.mapJenisToServerTipe(jenis);
    }
    return jenis || 'SM';
  }

  async function submitSuratComposer() {
    const user = Auth.getCurrentUser();
    if (!Auth.hasPermission('surat:compose')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum atau Sekretaris DPW yang berwenang menyusun dan mengajukan naskah surat dinas.', 'error');
      return;
    }
    if (isSubmittingComposer) return;

    const perihal = document.getElementById('composer-perihal')?.value?.trim();
    const tujuan = document.getElementById('composer-tujuan')?.value?.trim();
    const isi = document.getElementById('composer-isi')?.value?.trim();
    const jenis = document.getElementById('composer-jenis')?.value || 'SM';
    const lampiran = document.getElementById('composer-lampiran')?.value?.trim() || '-';
    const selectKop = document.getElementById('composer-kop');
    const selectedTenantEl = document.getElementById('composer-wilayah') || document.getElementById('composer-dpw');
    const kopTenantId = (selectKop?.value === 'DPP')
      ? 'DPP_PUSAT'
      : ((selectedTenantEl && selectedTenantEl.value) || (user.tenantId && user.tenantId !== 'DPP_PUSAT' ? user.tenantId : 'DPW_JABO'));
    const targetTenant = user.role === 'superadmin' ? kopTenantId : (selectKop?.value === 'DPP' ? 'DPP_PUSAT' : (user.tenantId || 'DPW_JABO'));

    if (!perihal || !tujuan || !isi) {
      const errMsg = 'Harap lengkapi perihal, tujuan, dan isi naskah surat.';
      showInlineActionError(errMsg);
      App.showToast(errMsg, 'error');
      return;
    }

    showInlineActionError('');
    const btnSubmit = document.getElementById('btn-submit-surat');
    const idleText = btnSubmit ? btnSubmit.innerHTML : 'Ajukan Surat Dinas';
    isSubmittingComposer = true;
    setButtonBusy(btnSubmit, true, 'Mengajukan...', idleText);

    const payload = {
      wilayah_id: targetTenant,
      tipe: mapJenisToServer(jenis),
      perihal,
      tujuan,
      status: 'AJUKAN',
      konten_json: {
        isi,
        lampiran,
        kode_perihal: jenis,
        klasifikasi: jenis === 'SK' ? 'Sangat Penting' : 'Penting'
      }
    };
    if (editingSuratId) {
      payload.id = editingSuratId;
    }

    let res;
    try {
      res = await Repo.call('saveSurat', payload);
    } finally {
      isSubmittingComposer = false;
      setButtonBusy(btnSubmit, false, '', idleText);
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal mengajukan naskah surat dinas ke server.';
      showInlineActionError(errMsg);
      App.showToast(errMsg, 'error');
      return;
    }

    editingSuratId = null;
    const savedSurat = applyServerSuratToCache(res.data && res.data.surat);
    const nomorDisplay = (savedSurat && savedSurat.nomorSurat) || 'DRAFT / BELUM DITERBITKAN';

    App.showToast(res.data?.message || `Surat dinas (${nomorDisplay}) berhasil diajukan. Menunggu pengesahan Ketua.`);
    renderSuratWorkspace();
    if (savedSurat) {
      const printableSheet = document.getElementById('printable-a4-sheet');
      if (printableSheet && typeof A4Lib !== 'undefined') {
        printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(savedSurat, savedSurat.tenantId);
      }
    }

    // Trigger Smart WhatsApp Relay Modal ke Ketua via Auth.resolveOfficerContact
    const targetPejabat = App.util.resolveOfficerSafe('ketua', targetTenant);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*NOTIFIKASI PENGAJUAN SURAT DINAS*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel})\n\n` +
      `Naskah dinas baru menunggu persetujuan dan tanda tangan elektronik Anda:\n` +
      `* Nomor Surat: ${nomorDisplay}\n` +
      `* Perihal: ${(savedSurat && savedSurat.perihal) || perihal}\n` +
      `* Tujuan: ${(savedSurat && savedSurat.tujuan) || tujuan}\n` +
      `* Diajukan Oleh: ${user.fullName}\n\n` +
      `Silakan tinjau dan sahkan pada menu Persuratan di SIAP APII (ID: ${(savedSurat && savedSurat.id) || nomorDisplay}).`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
  }

  function renderSuratWorkspace() {
    const user = Auth.getCurrentUser();
    const tbody = document.getElementById('surat-table-body');
    if (!tbody || !user) return;

    // Toggle Tombol SK Generator (Hanya Sekretaris & Superadmin)
    const btnSk = document.getElementById('btn-sk-generator');
    if (btnSk) {
      if (Auth.hasPermission('sk:generate')) {
        btnSk.classList.remove('hidden');
      } else {
        btnSk.classList.add('hidden');
      }
    }

    // Ensure "Muat Ulang" button exists in header actions alongside btnSk
    const headerActions = btnSk ? btnSk.parentElement : null;
    if (headerActions && !document.getElementById('btn-surat-refresh')) {
      const refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.id = 'btn-surat-refresh';
      refreshBtn.className = 'min-h-[44px] px-4 py-2 rounded-xl border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors';
      refreshBtn.innerHTML = '<span class="material-symbols-outlined text-[16px]" aria-hidden="true">refresh</span><span>Muat Ulang</span>';
      refreshBtn.addEventListener('click', reloadSuratWorkspace);
      headerActions.insertBefore(refreshBtn, btnSk);
    }

    // Gating Composer Form Berdasarkan Kewenangan Sekretaris
    const canCompose = Auth.hasPermission('surat:compose');
    const composerPanel = document.getElementById('surat-composer-panel');
    const previewPanel = document.getElementById('surat-preview-panel');
    const execBanner = document.getElementById('surat-executive-banner');
    const execBannerText = document.getElementById('surat-executive-banner-text');
    const suratTitle = document.getElementById('surat-workspace-title');
    const suratSubtitle = document.getElementById('surat-workspace-subtitle');
    const composerNotice = document.getElementById('composer-role-notice');
    const composerNoticeText = document.getElementById('composer-role-notice-text');
    const btnSubmitSurat = document.getElementById('btn-submit-surat');

    if (composerPanel) {
      composerPanel.classList.toggle('hidden', !canCompose);
    }
    if (previewPanel) {
      previewPanel.classList.toggle('lg:col-span-7', canCompose);
      previewPanel.classList.toggle('lg:col-span-12', !canCompose);
    }
    if (suratTitle) {
      suratTitle.textContent = canCompose
        ? 'Persuratan Dinas & Generator SK'
        : (user.role === 'ketua' ? 'Pengesahan Surat Dinas' : 'Arsip Persuratan Dinas');
    }
    if (suratSubtitle) {
      suratSubtitle.textContent = canCompose
        ? 'Format A4, KOP berstempel digital, penomoran otomatis, dan kalender Hijriah.'
        : 'Periksa draf naskah A4 dari Sekretariat, lalu sahkan atau kembalikan untuk revisi.';
    }
    if (execBanner && execBannerText) {
      if (!canCompose) {
        execBanner.classList.remove('hidden');
        execBannerText.innerHTML = user.role === 'ketua'
          ? '<strong>Tugas Ketua:</strong> Periksa naskah pada daftar atau pratinjau, lalu klik <strong>Sahkan (TTD)</strong> atau <strong>Tolak / Revisi</strong>.'
          : '<strong>Mode Hanya-Baca:</strong> Penyusunan naskah oleh Sekretaris dan pengesahan oleh Ketua.';
      } else {
        execBanner.classList.add('hidden');
      }
    }

    ['composer-kop', 'composer-jenis', 'composer-perihal', 'composer-tujuan', 'composer-lampiran', 'composer-isi'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = !canCompose;
    });

    if (btnSubmitSurat && !isSubmittingComposer) {
      if (canCompose) {
        btnSubmitSurat.disabled = false;
        btnSubmitSurat.classList.remove('opacity-40', 'cursor-not-allowed');
      } else {
        btnSubmitSurat.disabled = true;
        btnSubmitSurat.classList.add('opacity-40', 'cursor-not-allowed');
      }
    }

    if (composerNotice && composerNoticeText) {
      if (!canCompose) {
        composerNotice.classList.remove('hidden');
        composerNoticeText.innerHTML = `<strong>Info Wewenang:</strong> Penyusunan naskah hanya oleh <strong>Sekretaris</strong>. Peran Anda (<strong>${escapeHtml(CONFIG.ROLES[user.role]?.label || user.role)}</strong>) dapat memeriksa atau mengesahkan naskah.`;
      } else {
        composerNotice.classList.add('hidden');
      }
    }

    const repoStatus = (typeof Repo !== 'undefined' && typeof Repo.status === 'function')
      ? Repo.status('surat')
      : { state: 'ready', error: null };

    const refreshBtnEl = document.getElementById('btn-surat-refresh');
    if (refreshBtnEl) {
      refreshBtnEl.disabled = repoStatus.state === 'loading';
      refreshBtnEl.classList.toggle('opacity-60', repoStatus.state === 'loading');
    }

    const allSurat = getCachedSuratList();
    const visibleSurat = allSurat.filter(s => App.util.isScopedRecordVisible(s.tenantId));

    if (repoStatus.state === 'loading' && visibleSurat.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center text-xs text-on-surface-variant" role="status" aria-live="polite">
            <div class="inline-flex items-center gap-2 font-semibold text-on-surface">
              <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">hourglass_top</span>
              <span>Memuat daftar naskah surat dinas dari server...</span>
            </div>
          </td>
        </tr>
      `;
    } else if (repoStatus.state === 'error' && visibleSurat.length === 0) {
      const errText = repoStatus.error || 'Gagal memuat daftar naskah surat dari server.';
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center">
            <div class="max-w-md mx-auto p-4 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container flex flex-col items-center gap-3" role="alert">
              <div class="flex items-center gap-2 text-xs font-bold">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">cloud_off</span>
                <span>Gagal Memuat Persuratan Dinas</span>
              </div>
              <p class="text-xs text-on-error-container leading-relaxed">${escapeHtml(errText)}</p>
              <button type="button" id="btn-surat-retry" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs">
                Muat Ulang
              </button>
            </div>
          </td>
        </tr>
      `;
      const retryBtn = document.getElementById('btn-surat-retry');
      if (retryBtn) retryBtn.addEventListener('click', reloadSuratWorkspace);
    } else if (visibleSurat.length === 0) {
      const emptyReason = canCompose
        ? 'Belum ada naskah surat keluar pada wilayah ini. Susun naskah baru melalui Composer di atas atau gunakan tombol Buat SK Kepengurusan.'
        : 'Belum ada naskah surat keluar pada wilayah ini. Naskah yang diajukan Sekretaris akan muncul di daftar ini.';
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="p-6 text-center">
            <div class="max-w-md mx-auto flex flex-col items-center gap-3 text-on-surface-variant">
              <span class="material-symbols-outlined text-[28px] text-on-surface-variant" aria-hidden="true">mail_outline</span>
              <p class="text-xs leading-relaxed">${escapeHtml(emptyReason)}</p>
              <button type="button" id="btn-surat-empty-reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
                Muat Ulang
              </button>
            </div>
          </td>
        </tr>
      `;
      const emptyReloadBtn = document.getElementById('btn-surat-empty-reload');
      if (emptyReloadBtn) emptyReloadBtn.addEventListener('click', reloadSuratWorkspace);
    } else {
      if (repoStatus.state === 'error' && repoStatus.error) {
        showInlineActionError(repoStatus.error);
      }

      let rowsHtml = '';
      visibleSurat.forEach((s) => {
        const isRowBusy = busySuratIds.has(s.id);
        let statusBadge = '';
        if (s.status === 'APPROVED') {
          statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">DISAHKAN (FINAL)</span>';
        } else if (s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') {
          statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">MENUNGGU PENGESAHAN</span>';
        } else if (s.status === 'REJECTED' || s.status === 'DRAFT_REVISI') {
          statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-on-error-container">PERLU REVISI</span>';
        } else {
          statusBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-container text-on-surface">${escapeHtml(s.status)}</span>`;
        }

        const safeId = escapeHtml(s.id);
        const disabledAttr = isRowBusy ? 'disabled' : '';
        const busyCls = isRowBusy ? ' opacity-60 cursor-not-allowed' : '';
        let actionsHtml = '';

        if ((s.status === 'REJECTED' || s.status === 'DRAFT_REVISI') && canCompose) {
          actionsHtml = `
            <div class="flex flex-wrap items-center justify-end gap-1.5">
              <button type="button" data-ws-action="preview-surat-a4" data-id="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold text-on-surface">
                Lihat A4
              </button>
              <button type="button" ${disabledAttr} data-ws-action="revisi-surat" data-id="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800${busyCls}">
                Muat ke Composer
              </button>
            </div>
          `;
        } else if ((s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') && Auth.hasPermission('surat:approve')) {
          actionsHtml = `
            <div class="flex flex-wrap items-center justify-end gap-1.5">
              <button type="button" data-ws-action="preview-surat-a4" data-id="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold text-on-surface">
                Lihat A4
              </button>
              <button type="button" ${disabledAttr} data-ws-action="approve-surat" data-id="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded bg-primary text-white text-xs font-bold hover:bg-primary-container${busyCls}">
                ${isRowBusy ? 'Mengesahkan...' : 'Sahkan (TTD)'}
              </button>
              <button type="button" ${disabledAttr} data-ws-action="reject-surat" data-id="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded bg-tertiary text-white text-xs font-semibold hover:bg-tertiary${busyCls}">
                Tolak / Revisi
              </button>
            </div>
          `;
        } else if ((s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') && user.role === 'sekretaris') {
          actionsHtml = `
            <div class="flex flex-wrap items-center justify-end gap-1.5">
              <span class="whitespace-nowrap px-2.5 py-1 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">Menunggu TTD Ketua</span>
              <button type="button" data-ws-action="preview-surat-a4" data-id="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold text-on-surface">
                Lihat A4
              </button>
            </div>
          `;
        } else {
          actionsHtml = `
            <button type="button" data-ws-action="preview-surat-a4" data-id="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold text-on-surface">
              Lihat Naskah A4
            </button>
          `;
        }

        const canEscalateDpp = Boolean(!Auth.isReadOnly() && user.tenantId && user.tenantId !== 'DPP_PUSAT' && ['ketua', 'sekretaris'].includes(user.role));
        const escalateBtn = canEscalateDpp
          ? `<button type="button" data-surat-escalate="${safeId}" class="min-h-[44px] whitespace-nowrap px-3 py-2 rounded border border-surface-container-highest bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold">Eskalasi DPP</button>`
          : '';
        if (escalateBtn) {
          actionsHtml = `<div class="inline-flex flex-wrap items-center justify-end gap-1.5">${actionsHtml}${escalateBtn}</div>`;
        }

        const revisiNoteHtml = s.catatanRevisi
          ? `<p class="text-[11px] text-on-error-container mt-0.5">Catatan Ketua: ${escapeHtml(s.catatanRevisi)}</p>`
          : '';
        const suratStepIdx = s.status === 'APPROVED' ? 3 : ((s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') ? 2 : 1);
        const suratNext = suratStepIdx === 1 ? 'Sekretaris' : (suratStepIdx === 2 ? 'Ketua' : 'Selesai');
        const suratStepperHtml = (typeof App !== 'undefined' && App.util && typeof App.util.renderWorkflowStepper === 'function' && s.status !== 'REJECTED')
          ? `<div class="mt-1">${App.util.renderWorkflowStepper(['Konsep', 'TTD Ketua', 'Sah & Arsip'], suratStepIdx, suratNext)}</div>`
          : '';

        rowsHtml += `
          <tr id="surat-row-${safeId}" data-record-id="${safeId}" class="border-b border-surface-container hover:bg-surface-container-low transition-colors">
            <td class="whitespace-nowrap tabular-nums px-4 py-3 font-mono font-bold text-xs text-on-surface">${escapeHtml(s.nomorSurat)}</td>
            <td class="px-4 py-3 font-medium text-xs text-on-surface min-w-[200px] max-w-xs">
              <div class="truncate">${escapeHtml(s.perihal)}</div>
              ${revisiNoteHtml}
              ${suratStepperHtml}
            </td>
            <td class="px-4 py-3 text-xs text-on-surface-variant min-w-[140px]">${escapeHtml(s.tujuan)}</td>
            <td class="whitespace-nowrap tabular-nums px-4 py-3 text-xs text-on-surface-variant">${escapeHtml(App.util.formatTanggalDisplay(s.tanggalMasehi))}</td>
            <td class="whitespace-nowrap px-4 py-3 text-center">${statusBadge}</td>
            <td class="px-4 py-3 text-right">${actionsHtml}</td>
          </tr>
        `;
      });

      tbody.innerHTML = rowsHtml;
    }

    if (typeof A4Lib !== 'undefined' && typeof A4Lib.syncPreview === 'function' && !editingSuratId) {
      A4Lib.syncPreview();
    }

    const focusTarget = (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function')
      ? App.util.consumeFocusTarget('surat')
      : null;
    if (focusTarget && focusTarget.recordId) {
      activeFocusRecordId = focusTarget.recordId;
    }

    if (typeof A4Lib !== 'undefined' && typeof A4Lib.setupA4Composer === 'function') {
      A4Lib.setupA4Composer();
    }

    const focusedSurat = activeFocusRecordId
      ? visibleSurat.find(s => s.id === activeFocusRecordId || s.nomorSurat === activeFocusRecordId)
      : null;

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet && typeof A4Lib !== 'undefined') {
      if (focusedSurat) {
        printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(focusedSurat, focusedSurat.tenantId);
      } else if (!canCompose && visibleSurat.length > 0) {
        const targetSurat = visibleSurat.find(s => s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') || visibleSurat[0];
        printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(targetSurat, targetSurat.tenantId);
      } else {
        const selectKop = document.getElementById('composer-kop');
        if (selectKop) {
          selectKop.value = (user?.tenantId && user.tenantId !== 'DPP_PUSAT') ? 'DPW' : 'DPP';
        }
        A4Lib.syncPreview();
      }
    }

    if (focusedSurat) {
      const rowEl = document.getElementById(`surat-row-${focusedSurat.id}`) ||
        document.querySelector(`#surat-table-body tr[data-record-id="${focusedSurat.id}"]`);
      if (rowEl && typeof App !== 'undefined' && App.util && typeof App.util.highlightFocusElement === 'function') {
        App.util.highlightFocusElement(rowEl);
      }
      if (repoStatus.state !== 'loading') {
        activeFocusRecordId = null;
      }
    }
  }

  async function approveSurat(suratId, confirmed = false, expectedVersion = '') {
    if (!Auth.hasPermission('surat:approve')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum atau Ketua DPW yang berwenang mengesahkan surat dinas.', 'error');
      return;
    }
    if (busySuratIds.has(suratId)) return;

    const user = Auth.getCurrentUser();
    const existing = getCachedSuratList().find(s => s.id === suratId);
    if (!existing) {
      App.showToast('Naskah surat tidak ditemukan di daftar.', 'error');
      return;
    }
    if (!confirmed) {
      App.openConfirmDialog(
        'Sahkan naskah surat',
        `Naskah ${existing.nomorSurat || existing.id} · ${existing.perihal || '(tanpa perihal)'} akan disahkan dan memperoleh nomor resmi serta tanda tangan digital.`,
        () => approveSurat(suratId, true, existing.version || ''),
        { tenant: existing.tenantId, object: `${existing.nomorSurat || existing.id} · ${existing.perihal || '(tanpa perihal)'}`, permission: 'surat:approve', consequence: 'Naskah menjadi resmi dan tidak dapat disahkan ulang.' }
      );
      return;
    }

    showInlineActionError('');
    busySuratIds.add(suratId);
    renderSuratWorkspace();

    let res;
    try {
      res = await Repo.call('approveSurat', { surat_id: suratId, is_approved: true, expected_version: expectedVersion || existing.version || '' });
    } finally {
      busySuratIds.delete(suratId);
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal mengesahkan surat dinas di server.';
      showInlineActionError(errMsg);
      App.showToast(errMsg, 'error');
      renderSuratWorkspace();
      return;
    }

    const approvedSurat = applyServerSuratToCache(res.data && res.data.surat) || existing;
    App.showToast(res.data?.message || `Surat ${approvedSurat.nomorSurat} resmi disahkan dan stempel digital dibubuhkan.`);
    renderSuratWorkspace();

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet && typeof A4Lib !== 'undefined') {
      printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(approvedSurat, approvedSurat.tenantId);
    }

    const targetPejabat = App.util.resolveOfficerSafe('sekretaris', approvedSurat.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*SURAT DINAS TELAH DISAHKAN*\n\n` +
      `Naskah dinas resmi telah ditandatangani dan distempel digital oleh ${user.fullName}:\n` +
      `* Nomor: ${approvedSurat.nomorSurat}\n` +
      `* Perihal: ${approvedSurat.perihal}\n` +
      `* Status: SAH (Arsip 01_SURAT_KELUAR)\n` +
      `* Kode Dokumen: ${approvedSurat.nomorSurat}\n\n` +
      `Silakan unduh atau cetak arsip resmi melalui menu Persuratan di SIAP APII.`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
  }

  async function rejectSurat(suratId, directCatatan = null) {
    if (!Auth.hasPermission('surat:reject')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum atau Ketua DPW yang berwenang menolak draf surat dinas.', 'error');
      return;
    }
    const surat = getCachedSuratList().find(s => s.id === suratId);
    if (!surat) {
      App.showToast('Naskah surat tidak ditemukan di daftar.', 'error');
      return;
    }

    const idEl = document.getElementById('reject-surat-id');
    const titleEl = document.getElementById('reject-surat-subject') || document.getElementById('reject-surat-title');
    const catEl = document.getElementById('reject-surat-catatan');
    if (idEl) idEl.value = surat.id;
    if (titleEl) titleEl.textContent = `${surat.nomorSurat} - ${surat.perihal}`;
    if (catEl) catEl.value = directCatatan || surat.catatanRevisi || '';

    if (typeof directCatatan === 'string' && directCatatan.trim()) {
      const ok = await submitRejectSurat();
      if (ok) {
        const targetSekretaris = App.util.resolveOfficerSafe('sekretaris', surat.tenantId);
        App.showWhatsAppRelayModal(targetSekretaris.name, targetSekretaris.roleLabel || targetSekretaris.role, targetSekretaris.phone, `Revisi Surat ${surat.nomorSurat}: ${directCatatan.trim()}`);
      }
      return;
    }

    const modal = document.getElementById('modal-reject-surat');
    if (modal) modal.classList.remove('hidden');
  }

  async function submitRejectSurat() {
    if (!Auth.hasPermission('surat:reject')) return false;
    if (isSubmittingReject) return false;

    const suratId = document.getElementById('reject-surat-id')?.value;
    const catatan = document.getElementById('reject-surat-catatan')?.value?.trim();
    if (!catatan) {
      App.showToast('Harap isi catatan revisi untuk Sekretaris.', 'error');
      return false;
    }

    const user = Auth.getCurrentUser();
    const existing = getCachedSuratList().find(s => s.id === suratId);
    if (!existing) {
      App.showToast('Naskah surat tidak ditemukan.', 'error');
      return false;
    }

    const modal = document.getElementById('modal-reject-surat');
    const submitBtn = modal ? modal.querySelector('button[type="submit"]') : null;
    const idleHtml = submitBtn ? submitBtn.innerHTML : 'Kirim Revisi ke Sekretaris';

    isSubmittingReject = true;
    busySuratIds.add(suratId);
    setButtonBusy(submitBtn, true, 'Mengirim Revisi...', idleHtml);

    let res;
    try {
      res = await Repo.call('rejectSurat', { surat_id: suratId, catatan_revisi: catatan });
    } finally {
      isSubmittingReject = false;
      busySuratIds.delete(suratId);
      setButtonBusy(submitBtn, false, '', idleHtml);
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal mengirim catatan revisi ke server.';
      showInlineActionError(errMsg);
      App.showToast(errMsg, 'error');
      renderSuratWorkspace();
      return false;
    }

    const rejectedSurat = applyServerSuratToCache(res.data && res.data.surat) || existing;
    App.closeModal('modal-reject-surat');
    App.showToast(res.data?.message || `Surat ${rejectedSurat.nomorSurat} dikembalikan ke Sekretaris dengan catatan revisi.`);
    renderSuratWorkspace();

    const targetSekretaris = App.util.resolveOfficerSafe('sekretaris', rejectedSurat.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*REVISI NASKAH SURAT DINAS*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetSekretaris.name} (${targetSekretaris.roleLabel})\n\n` +
      `Ketua mengembalikan draf surat berikut untuk diperbaiki:\n` +
      `* Nomor Surat: ${rejectedSurat.nomorSurat}\n` +
      `* Perihal: ${rejectedSurat.perihal}\n` +
      `* Catatan Revisi: "${catatan}"\n` +
      `* Penelaah: ${user.fullName}\n\n` +
      `Silakan perbaiki dan ajukan ulang melalui menu Persuratan di SIAP APII (ID: ${rejectedSurat.id}).`;

    App.showWhatsAppRelayModal(targetSekretaris.name, targetSekretaris.roleLabel, targetSekretaris.phone, msg);
    return true;
  }

  function revisiSurat(suratId) {
    if (!Auth.hasPermission('surat:compose')) {
      App.showToast('Akses ditolak: Hanya Sekretaris yang berwenang merevisi draf surat dinas.', 'error');
      return;
    }

    const surat = getCachedSuratList().find(s => s.id === suratId);
    if (!surat) return;

    editingSuratId = surat.id;

    const inputPerihal = document.getElementById('composer-perihal');
    const inputTujuan = document.getElementById('composer-tujuan');
    const inputLampiran = document.getElementById('composer-lampiran');
    const inputIsi = document.getElementById('composer-isi');
    const selectKop = document.getElementById('composer-kop');
    const selectJenis = document.getElementById('composer-jenis');
    const composerNomor = document.getElementById('composer-nomor-display');

    if (inputPerihal) inputPerihal.value = surat.perihal || '';
    if (inputTujuan) inputTujuan.value = surat.tujuan || '';
    if (inputLampiran) inputLampiran.value = surat.lampiran || '-';
    if (inputIsi) inputIsi.value = surat.isiSurat || '';
    if (selectKop) selectKop.value = (surat.tenantId === 'DPP_PUSAT') ? 'DPP' : 'DPW';
    if (selectJenis && surat.kodePerihal) selectJenis.value = surat.kodePerihal;
    if (composerNomor) composerNomor.textContent = surat.nomorSurat || 'DRAFT / BELUM DITERBITKAN';

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet && typeof A4Lib !== 'undefined') {
      printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(surat, surat.tenantId);
    }

    App.showToast('Naskah dimuat ke Composer untuk diperbaiki. Klik "Ajukan Surat Dinas" setelah selesai.');
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 180, behavior: 'smooth' });
    }
  }

  function previewSuratA4(suratId) {
    const surat = getCachedSuratList().find(s => s.id === suratId);
    if (!surat) return;

    const inputPerihal = document.getElementById('composer-perihal');
    const inputTujuan = document.getElementById('composer-tujuan');
    const inputLampiran = document.getElementById('composer-lampiran');
    const inputIsi = document.getElementById('composer-isi');
    const selectKop = document.getElementById('composer-kop');
    const selectJenis = document.getElementById('composer-jenis');
    const composerNomor = document.getElementById('composer-nomor-display');

    if (inputPerihal) inputPerihal.value = surat.perihal || '';
    if (inputTujuan) inputTujuan.value = surat.tujuan || '';
    if (inputLampiran) inputLampiran.value = surat.lampiran || '-';
    if (inputIsi) inputIsi.value = surat.isiSurat || '';
    if (selectKop) selectKop.value = (surat.tenantId === 'DPP_PUSAT') ? 'DPP' : 'DPW';
    if (selectJenis && surat.kodePerihal) selectJenis.value = surat.kodePerihal;
    if (composerNomor) composerNomor.textContent = surat.nomorSurat || 'DRAFT / BELUM DITERBITKAN';

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet && typeof A4Lib !== 'undefined') {
      printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(surat, surat.tenantId);
    }

    App.showToast(`Menampilkan pratinjau A4 untuk ${surat.nomorSurat || surat.perihal}`);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 200, behavior: 'smooth' });
    }
  }

  // One-click SK Kepengurusan generator
  function openSkGeneratorModal() {
    if (!Auth.hasPermission('sk:generate')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum atau Sekretaris DPW yang berwenang menerbitkan SK Kepengurusan.', 'error');
      return;
    }
    const modal = document.getElementById('modal-sk-generator');
    if (!modal) return;

    const wilayahList = App.util.getWilayahOptionsSafe();
    const selectWilayah = document.getElementById('sk-form-wilayah');
    const inputNomor = document.getElementById('sk-form-nomor');
    const selectTemplate = document.getElementById('sk-form-template');
    const inputJudul = document.getElementById('sk-form-judul');
    const inputMenimbang = document.getElementById('sk-form-menimbang');
    const inputMemutuskan = document.getElementById('sk-form-memutuskan');

    if (selectWilayah && Array.isArray(wilayahList) && wilayahList.length > 0) {
      const currentVal = selectWilayah.value || 'DPW_JABO';
      selectWilayah.innerHTML = wilayahList.map((w) => {
        const code = escapeHtml(w.code || w.id || '');
        const name = escapeHtml(w.name || w.nama || code);
        return `<option value="${code}" ${code === currentVal ? 'selected' : ''}>${name}</option>`;
      }).join('');
    }

    function updateSkNumberAndTemplate() {
      const wil = selectWilayah?.value || 'DPW_JABO';
      const tpl = selectTemplate?.value || 'SK_PENGESAHAN_DPW';
      const wilObj = (wilayahList || []).find(w => (w.code || w.id) === wil);
      const wilName = wilObj ? (wilObj.name || wilObj.nama) : 'DPW APII';

      if (inputNomor) {
        if (typeof SuratModule !== 'undefined' && typeof SuratModule.getPreviewNomorSurat === 'function') {
          inputNomor.value = SuratModule.getPreviewNomorSurat('SK', wil);
        } else {
          inputNomor.value = 'DITERBITKAN SERVER SAAT PENGESAHAN KETUA';
        }
      }

      if (tpl === 'SK_PENGESAHAN_DPW') {
        if (inputJudul) inputJudul.value = `PENGESAHAN SUSUNAN PERSONALIA DEWAN PENGURUS WILAYAH (${wilName.toUpperCase()}) MASA KHIDMAT 2026-2031`;
        if (inputMenimbang) inputMenimbang.value = 'Bahwa demi kelancaran koordinasi dakwah apologetika Islam di tingkat wilayah, dipandang perlu mengesahkan susunan definitif personalia pengurus.';
        if (inputMemutuskan) inputMemutuskan.value = 'PERTAMA: Mengesahkan susunan Dewan Pengurus Wilayah masa khidmat 2026-2031.\nKEDUA: Menugaskan personalia terlampir untuk menjalankan amanah dakwah sesuai AD/ART.\nKETIGA: Keputusan ini berlaku sejak tanggal ditetapkan.';
      } else if (tpl === 'SK_DAI_PEMBINA') {
        if (inputJudul) inputJudul.value = `PENGANGKATAN DA'I TETAP & PEMBINA MUALLAF WILAYAH (${wilName.toUpperCase()})`;
        if (inputMenimbang) inputMenimbang.value = 'Bahwa peningkatan populasi muallaf membutuhkan pendampingan akidah berkesinambungan oleh da\'i bersertifikasi teologi komparatif.';
        if (inputMemutuskan) inputMemutuskan.value = 'PERTAMA: Mengangkat nama asatidz terlampir sebagai Da\'i Pembina Muallaf Tetap APII.\nKEDUA: Memberikan hak honorarium kafalah dakwah syar\'i dari Kantong Infaq Dakwah.\nKETIGA: Menugaskan pelaporan berkala santunan muallaf setiap bulan ke Divisi Dakwah.';
      } else if (tpl === 'SK_PANITIA_RAKERNAS') {
        if (inputJudul) inputJudul.value = `PENETAPAN PANITIA PELAKSANA MUSYAWARAH KERJA WILAYAH (${wilName.toUpperCase()}) TAHUN 2026`;
        if (inputMenimbang) inputMenimbang.value = 'Bahwa untuk merumuskan target program kerja dakwah tahunan, perlu dibentuk kepanitiaan musyawarah kerja yang solid dan berdedikasi.';
        if (inputMemutuskan) inputMemutuskan.value = 'PERTAMA: Membentuk dan menetapkan susunan panitia pelaksana Mukerwil 2026.\nKEDUA: Mengamanahkan penyusunan Rencana Anggaran Biaya (RAB) dan jadwal kegiatan.\nKETIGA: Panitia wajib menyerahkan LPJ selambat-lambatnya 14 hari pasca acara.';
      }
    }

    if (selectWilayah && !selectWilayah._hasListener) {
      selectWilayah.addEventListener('change', updateSkNumberAndTemplate);
      selectWilayah._hasListener = true;
    }
    if (selectTemplate && !selectTemplate._hasListener) {
      selectTemplate.addEventListener('change', updateSkNumberAndTemplate);
      selectTemplate._hasListener = true;
    }

    updateSkNumberAndTemplate();
    modal.classList.remove('hidden');
  }

  async function submitSkGenerator() {
    if (!Auth.hasPermission('sk:generate')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum atau Sekretaris DPW yang berwenang menerbitkan SK Kepengurusan.', 'error');
      return;
    }
    if (isSubmittingSk) return;

    const wilayah = document.getElementById('sk-form-wilayah')?.value || 'DPW_JABO';
    const template = document.getElementById('sk-form-template')?.value || 'SK_PENGESAHAN_DPW';
    const judul = document.getElementById('sk-form-judul')?.value?.trim();
    const menimbang = document.getElementById('sk-form-menimbang')?.value?.trim() || '';
    const memutuskan = document.getElementById('sk-form-memutuskan')?.value?.trim() || '';
    const user = Auth.getCurrentUser();

    if (!judul) {
      App.showToast('Judul SK wajib diisi.', 'error');
      return;
    }

    const modal = document.getElementById('modal-sk-generator');
    const submitBtn = document.getElementById('btn-submit-sk-generator') || (modal ? modal.querySelector('button[onclick*="submitSkGenerator"]') : null);
    const idleHtml = submitBtn ? submitBtn.innerHTML : 'Terbitkan SK Resmi A4';

    isSubmittingSk = true;
    setButtonBusy(submitBtn, true, 'Menyusun SK...', idleHtml);

    const targetTenant = wilayah.startsWith('DPW') ? wilayah : 'DPP_PUSAT';
    let res;
    try {
      res = await Repo.call('generateSKKepengurusan', {
        wilayah_id: targetTenant,
        periode_tahun: '2026-2031',
        template,
        judul,
        perihal: judul,
        menimbang,
        memutuskan,
        personalia_list: []
      });
    } finally {
      isSubmittingSk = false;
      setButtonBusy(submitBtn, false, '', idleHtml);
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal menyusun SK Kepengurusan di server.';
      showInlineActionError(errMsg);
      App.showToast(errMsg, 'error');
      return;
    }

    const newSk = applyServerSuratToCache(res.data && res.data.surat);
    if (modal) modal.classList.add('hidden');

    const nomorDisplay = (newSk && newSk.nomorSurat) || 'DRAFT / BELUM DITERBITKAN';
    App.showToast(res.data?.message || `Draf SK (${nomorDisplay}) berhasil disusun. Menunggu pengesahan dan TTD Ketua Umum.`);
    renderSuratWorkspace();

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet && newSk && typeof A4Lib !== 'undefined') {
      printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(newSk, newSk.tenantId);
    }

    const targetKetum = App.util.resolveOfficerSafe('ketua', targetTenant);
    const hashPreview = (newSk && newSk.hashSha256) ? `${newSk.hashSha256.substring(0, 16)}...` : 'Diterbitkan server saat disahkan';
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGAJUAN SK KEPENGURUSAN BARU*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetKetum.name} (${targetKetum.roleLabel})\n\n` +
      `Draf SK berikut disiapkan oleh ${user.fullName} dan menunggu pengesahan:\n` +
      `* Nomor SK: ${nomorDisplay}\n` +
      `* Tentang: ${(newSk && newSk.perihal) || judul}\n` +
      `* Status: MENUNGGU PENGESAHAN KETUA\n` +
      `* SHA-256: ${hashPreview}\n\n` +
      `Silakan tinjau dan bubuhkan tanda tangan elektronik pada menu Persuratan di SIAP APII.`;

    App.showWhatsAppRelayModal(targetKetum.name, targetKetum.roleLabel, targetKetum.phone, msg);
  }

  async function escalateSuratToDpp(suratId, btnEl) {
    const user = Auth.getCurrentUser();
    if (!user || !user.tenantId || user.tenantId === 'DPP_PUSAT') return;
    const surat = getCachedSuratList().find(s => s.id === suratId);
    if (!surat) return;

    const run = async () => {
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Mengirim...'; }
      try {
        const res = await Repo.call('escalateToDpp', {
          entity: 'surat',
          record_id: surat.id,
          alasan: `Eskalasi koordinasi surat dari ${user.tenantId}: ${surat.nomorSurat || surat.perihal}`
        });
        if (!res || !res.ok) {
          App.showToast((res && res.error) || 'Gagal melakukan eskalasi surat ke DPP Pusat.', 'error');
          return;
        }
        const noAgenda = (res.data && res.data.no_agenda) || '';
        const dispId = (res.data && res.data.disposisi_id) || surat.id;
        App.showToast(`Surat dieskalasi ke DPP Pusat (${noAgenda || dispId})!`);
        const dppKetua = App.util.resolveOfficerSafe('ketua', 'DPP_PUSAT');
        const msg = `*ESKALASI SURAT WILAYAH KE DPP PUSAT*\n\n` +
          `Dari: ${user.fullName} (${user.tenantId})\n` +
          `Surat: ${surat.nomorSurat} - ${surat.perihal}\n` +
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
        `Naskah "${surat.nomorSurat || surat.perihal}" akan dieskalasikan ke antrean Disposisi DPP Pusat. Lanjutkan?`,
        run
      );
    } else {
      await run();
    }
  }

  if (typeof document !== 'undefined') {
    const bindSuratEscalate = () => {
      const ws = document.getElementById('workspace-surat');
      if (ws && (!ws.dataset || ws.dataset.boundSuratEscalate !== '1')) {
        if (ws.dataset) ws.dataset.boundSuratEscalate = '1';
        ws.addEventListener('click', (e) => {
          const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-surat-escalate]') : null;
          if (btn) {
            const sid = btn.getAttribute('data-surat-escalate');
            if (sid) escalateSuratToDpp(sid, btn);
          }
        });
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindSuratEscalate);
    else bindSuratEscalate();
  }

  return {
    render: renderSuratWorkspace,
    resetTransientState: () => {
      editingSuratId = null;
      activeFocusRecordId = null;
      isSubmittingComposer = false;
      isSubmittingReject = false;
      isSubmittingSk = false;
      busySuratIds.clear();
      showInlineActionError('');
    },
    getEditingSurat,
    reload: reloadSuratWorkspace,
    submitSuratComposer,
    approveSurat,
    rejectSurat,
    submitRejectSurat,
    revisiSurat,
    previewSuratA4,
    openSkGeneratorModal,
    submitSkGenerator
  };
})();
