/**
 * SIAP APII Enterprise v3.2.0 - Workspace 7: Siaga Advokasi LBH APII & Radar Tabayyun
 * Fullstack server-authoritative UI: reads from Repo cache, writes via Repo.call,
 * renders R-27 loading/empty/error states with retry, and preserves divisional boundaries.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.advokasi = (() => {
  let repoUnsubscribe = null;
  let controlsBound = false;
  let formBusy = false;
  const busyAdvIds = new Set();

  function escapeHtml(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getAdvokasiItems() {
    if (typeof AdvokasiModule !== 'undefined' && typeof AdvokasiModule.getAdvokasiList === 'function') {
      return AdvokasiModule.getAdvokasiList();
    }
    return [];
  }

  function getTabayyunItems() {
    if (typeof AdvokasiModule !== 'undefined' && typeof AdvokasiModule.getTabayyunList === 'function') {
      return AdvokasiModule.getTabayyunList();
    }
    return [];
  }

  function getRepoStatus() {
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      return Repo.status('advokasi');
    }
    return { state: 'ready', error: null };
  }

  async function reloadAdvokasi() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const tenant = (user && user.tenantId) || (typeof CONFIG !== 'undefined' ? CONFIG.DEFAULT_TENANT : 'DPP_PUSAT');
    if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
      return Repo.loadWorkspace('advokasi', { tenant });
    }
    renderAdvokasiWorkspace();
    return { ok: true };
  }

  function updateStatusBanner(status) {
    const banner = document.getElementById('advokasi-status-banner');
    const reloadBtn = document.getElementById('btn-advokasi-reload');
    const isLoading = status && status.state === 'loading';

    if (reloadBtn) {
      reloadBtn.disabled = isLoading;
      reloadBtn.textContent = isLoading ? 'Memuat...' : 'Muat Ulang Data';
    }
    if (!banner) return;

    if (isLoading) {
      banner.className = 'p-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface text-xs font-semibold flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin text-primary" aria-hidden="true">progress_activity</span><span>Memuat data tiket LBH APII dan rilis Tabayyun dari server...</span>';
      banner.classList.remove('hidden');
      return;
    }

    if (status && status.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>${escapeHtml(status.error || 'Gagal memuat data advokasi dari server.')}</span>
        </div>
        <button type="button" data-advokasi-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-tertiary focus:ring-offset-2">
          Coba Lagi
        </button>
      `;
      banner.classList.remove('hidden');
      return;
    }

    banner.classList.add('hidden');
    banner.innerHTML = '';
  }

  function renderStateBox(kind, message) {
    if (kind === 'loading') {
      return `
        <div class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant flex items-center justify-center gap-2 font-semibold">
          <span class="material-symbols-outlined text-[18px] animate-spin text-primary" aria-hidden="true">progress_activity</span>
          <span>${escapeHtml(message)}</span>
        </div>
      `;
    }
    if (kind === 'error') {
      return `
        <div role="alert" class="p-6 rounded-lg bg-error-container border border-tertiary/35 text-xs text-on-error-container flex flex-col items-center gap-3 text-center">
          <p class="font-bold">Gagal memuat data dari server</p>
          <p class="text-on-surface">${escapeHtml(message)}</p>
          <button type="button" data-advokasi-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs">
            Coba Lagi
          </button>
        </div>
      `;
    }
    return `
      <div class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant flex flex-col items-center gap-3 text-center">
        <p class="font-semibold text-on-surface">${escapeHtml(message)}</p>
        <button type="button" data-advokasi-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
          Muat Ulang Data
        </button>
      </div>
    `;
  }

  function ensureExecutiveMonitorBanner(user, isRo) {
    const wsEl = document.getElementById('workspace-advokasi');
    if (!wsEl) return;
    let notice = document.getElementById('advokasi-role-notice');
    const isKetuaMonitor = Boolean(user && user.role === 'ketua');
    if (!isKetuaMonitor && !isRo) {
      if (notice) notice.classList.add('hidden');
      return;
    }
    if (!notice && typeof document.createElement === 'function') {
      notice = document.createElement('div');
      notice.id = 'advokasi-role-notice';
      const statusBanner = document.getElementById('advokasi-status-banner');
      if (statusBanner && statusBanner.parentNode) {
        statusBanner.parentNode.insertBefore(notice, statusBanner);
      } else {
        wsEl.prepend(notice);
      }
    }
    if (!notice) return;
    notice.className = 'p-3.5 rounded-xl bg-primary-fixed border border-primary/30 text-primary text-xs flex items-start gap-2';
    notice.innerHTML = isKetuaMonitor
      ? '<span class="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">visibility</span><div><strong>Mode Pantau (Hanya-Baca):</strong> Memantau tiket LBH APII dan rilis Tabayyun tanpa mengubah data divisi.</div>'
      : '<span class="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">visibility</span><div><strong>Mode Audit (Hanya-Baca):</strong> Memantau tiket LBH APII dan rilis Tabayyun tanpa mengubah data.</div>';
  }

  function getAdvokasiLink(recId) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.buildPortalDeepLink === 'function') {
      return App.util.buildPortalDeepLink('advokasi', recId);
    }
    return `#advokasi${recId ? '?id=' + encodeURIComponent(recId) : ''}`;
  }

  async function escalateAdvokasiToDpp(advId, btnEl) {
    const user = Auth.getCurrentUser();
    if (!user || !user.tenantId || user.tenantId === 'DPP_PUSAT') return;
    if (!['ketua', 'sekretaris', 'ketua_divisi'].includes(user.role)) return;
    const adv = getAdvokasiItems().find(a => a.id === advId);
    if (!adv) return;

    const run = async () => {
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Mengirim...'; }
      try {
        const res = await Repo.call('escalateToDpp', {
          entity: 'advokasi',
          record_id: adv.id,
          alasan: `Eskalasi darurat LBH dari ${user.tenantId}: ${adv.tiketNo || adv.id} (${adv.namaDai || '-'})`
        });
        if (!res || !res.ok) {
          App.showToast((res && res.error) || 'Gagal melakukan eskalasi ke DPP Pusat.', 'error');
          return;
        }
        const noAgenda = (res.data && res.data.no_agenda) || '';
        const dispId = (res.data && res.data.disposisi_id) || adv.id;
        App.showToast(`Eskalasi advokasi dikirim ke DPP Pusat (${noAgenda || dispId})!`);
        const dppKetua = App.util.resolveOfficerSafe('ketua', 'DPP_PUSAT');
        const msg = `*ESKALASI DARURAT WILAYAH KE DPP PUSAT*\n\n` +
          `Dari: ${user.fullName} (${user.tenantId})\n` +
          `Tiket LBH: ${adv.tiketNo || adv.id} - ${adv.namaDai || '-'}\n` +
          `No. Agenda DPP: ${noAgenda || '-'}\n` +
          `ID Disposisi: ${dispId}\n\n` +
          `Buka menu Disposisi di SIAP APII untuk menindaklanjuti.`;
        App.showWhatsAppRelayModal(dppKetua.name, dppKetua.roleLabel || 'Ketua Umum DPP', dppKetua.phone, msg);
      } finally {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Eskalasi ke DPP Pusat'; }
      }
    };

    if (typeof App !== 'undefined' && typeof App.openConfirmDialog === 'function') {
      App.openConfirmDialog(
        'Konfirmasi Eskalasi ke DPP Pusat',
        `Kasus LBH ${adv.tiketNo || adv.id} (${adv.namaDai || '-'}) akan dieskalasikan ke antrean Disposisi DPP Pusat. Lanjutkan?`,
        run
      );
    } else {
      await run();
    }
  }

  function buildAdvokasiWaMessage(updated, issuerName) {
    const kadivHukum = App.util.resolveOfficerSafe('ketua_divisi', updated.tenantId, 'hukum');
    const targetPhone = updated.kontak || kadivHukum.phone;
    const suratLine = updated.suratTugasNo ? `- *Nomor Surat Tugas:* ${updated.suratTugasNo}\n` : '';
    const msg = `*LEMBAGA BANTUAN HUKUM (LBH) YAYASAN APOLOGET ISLAM INDONESIA*\n` +
      `*PENERBITAN SURAT TUGAS PENDAMPINGAN ADVOKASI DARURAT*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${updated.namaDai},\n\n` +
      `Menindaklanjuti laporan krisis intake advokasi Anda (Nomor Tiket: *${updated.tiketNo}*), Divisi Hukum & Advokasi LBH APII telah menerbitkan *Surat Tugas Kuasa Pendampingan Advokat*.\n\n` +
      `- *Nomor Tiket LBH:* ${updated.tiketNo}\n` +
      suratLine +
      `- *Da'i Terlindungi:* ${updated.namaDai}\n` +
      `- *Lokasi Pendampingan:* ${updated.lokasi}\n` +
      `- *Urgensi:* ${updated.urgensi}\n` +
      `- *Penanggung Jawab LBH:* ${kadivHukum.name}\n` +
      `- *Diterbitkan Oleh:* ${issuerName}\n\n` +
      `Pantau perkembangan perkara pada menu Advokasi di SIAP APII (Tiket: ${updated.tiketNo}).\n\n` +
      `_LBH DPP Yayasan Apologet Islam Indonesia_`;
    return { targetPhone, msg };
  }

  function kirimUlangWaLbh(advId) {
    const user = Auth.getCurrentUser();
    if (!user) return;
    const adv = getAdvokasiItems().find(a => a.id === advId);
    if (!adv) return;
    const { targetPhone, msg } = buildAdvokasiWaMessage(adv, user.fullName || user.username);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(msg).catch(() => {});
    }
    App.showWhatsAppRelayModal(adv.namaDai, 'Da\'i Terlindungi / Klien LBH', targetPhone, msg);
  }

  function renderAdvokasiWorkspace() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const isRo = typeof Auth !== 'undefined' && Auth.isReadOnly();
    const isKetuaMonitor = Boolean(user && user.role === 'ketua');
    const canManageAdv = !isRo && !isKetuaMonitor && user && (Auth.hasPermission('advokasi:manage') || user.role === 'superadmin');
    const canCreateAdv = !isRo && !isKetuaMonitor && user && Auth.canAccessWorkspace('advokasi');
    const canBroadcast = !isRo && !isKetuaMonitor && user && (user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && (user.divisi === 'humas' || user.divisi === 'sosmed')));

    const btnTambahAdv = document.getElementById('btn-tambah-advokasi');
    const btnTambahTabayyun = document.getElementById('btn-tambah-tabayyun');
    if (btnTambahAdv) btnTambahAdv.classList.toggle('hidden', !canCreateAdv);
    if (btnTambahTabayyun) btnTambahTabayyun.classList.toggle('hidden', !canBroadcast);

    ensureExecutiveMonitorBanner(user, isRo);

    const status = getRepoStatus();
    updateStatusBanner(status);

    const containerLbh = document.getElementById('advokasi-tickets-list');
    const containerTabayyun = document.getElementById('tabayyun-releases-list');

    if (containerLbh) {
      const visibleAdv = getAdvokasiItems().filter(adv => App.util.isScopedRecordVisible(adv.tenantId));
      if (status.state === 'loading' && visibleAdv.length === 0) {
        containerLbh.innerHTML = renderStateBox('loading', 'Memuat tiket bantuan hukum LBH APII dari server...');
      } else if (status.state === 'error' && visibleAdv.length === 0) {
        containerLbh.innerHTML = renderStateBox('error', status.error || 'Terjadi gangguan saat memuat tiket advokasi.');
      } else if (visibleAdv.length === 0) {
        containerLbh.innerHTML = renderStateBox('empty', 'Belum ada tiket advokasi LBH APII pada wilayah ini.');
      } else {
        containerLbh.innerHTML = visibleAdv.map((adv) => {
          const safeId = escapeHtml(adv.id);
          const isBusy = busyAdvIds.has(adv.id);
          const suratTugasNo = String(adv.suratTugasNo || '').trim();
          const isIssued = Boolean(suratTugasNo) || adv.status === 'TERBIT_SURAT_TUGAS';
          const displaySuratNo = suratTugasNo || (`No. ${adv.tiketNo || adv.id}`);
          const urgClass = (adv.urgensi === 'KILAT_DARURAT' || adv.urgensi === 'KILAT')
            ? 'bg-[#FEE2E2] text-on-error-container'
            : 'bg-[#FEF3C7] text-[#78350F]';
          const statusLabel = escapeHtml(adv.status || 'MENUNGGU_DISPOSISI_LBH');
          return `
            <div data-record-id="${safeId}" class="p-5 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-surface-container">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="tabular-nums px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-surface-container-high text-on-surface">${escapeHtml(adv.tiketNo)}</span>
                  <span class="px-2 py-0.5 rounded text-[11px] font-bold ${urgClass}">${escapeHtml(adv.urgensi)}</span>
                  <span class="px-2 py-0.5 rounded-[3px] text-[11px] font-mono font-bold ${isIssued ? 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]' : 'bg-[#F3F5F3] text-[#1F2937] border border-[#D9E2DC]'}">${statusLabel}</span>
                  ${isIssued ? `
                    <span class="tabular-nums px-2.5 py-0.5 rounded-[3px] text-[11px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">
                      Surat Tugas Terbit: ${escapeHtml(displaySuratNo)}
                    </span>
                  ` : ''}
                </div>
                <span class="tabular-nums text-xs text-on-surface-variant">${escapeHtml(App.util.formatTanggalDisplay(adv.updatedAt))}</span>
              </div>
              <div>
                <h4 class="font-bold text-sm text-on-surface">Da'i: ${escapeHtml(adv.namaDai)} &bull; Lokasi: ${escapeHtml(adv.lokasi)}</h4>
                <p class="text-xs text-on-surface-variant mt-1 leading-relaxed">Kronologi: ${escapeHtml(adv.kronologi)}</p>
                <p class="text-xs text-primary font-semibold mt-2">Catatan LBH: ${escapeHtml(adv.catatanLbh || 'Menunggu telaah tim advokasi.')}</p>
                ${(typeof App !== 'undefined' && App.util && typeof App.util.renderWorkflowStepper === 'function')
                  ? `<div class="mt-2">${App.util.renderWorkflowStepper(['Laporan Masuk', 'Telaah LBH', 'Surat Tugas Terbit'], isIssued ? 3 : 2, isIssued ? 'Pendampingan Aktif' : 'Divisi Hukum')}</div>`
                  : ''}
              </div>
              ${(canManageAdv || (user && user.tenantId && user.tenantId !== 'DPP_PUSAT' && ['ketua', 'sekretaris', 'ketua_divisi'].includes(user.role))) ? `
                <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-surface-container">
                  ${(user && user.tenantId && user.tenantId !== 'DPP_PUSAT' && ['ketua', 'sekretaris', 'ketua_divisi'].includes(user.role) && !isRo) ? `
                    <button type="button" data-advokasi-action="escalate-dpp" data-adv-id="${safeId}" class="min-h-[44px] px-3.5 py-2 rounded border border-surface-container-highest bg-surface-container-low hover:bg-surface-container text-on-surface font-semibold text-xs whitespace-nowrap">
                      Eskalasi ke DPP Pusat
                    </button>
                  ` : ''}
                  ${canManageAdv ? (isIssued ? `
                    <button type="button" data-advokasi-action="resend-wa" data-adv-id="${safeId}" class="min-h-[44px] px-4 py-2 rounded border border-primary bg-surface-container-lowest hover:bg-emerald-50 text-primary font-bold text-xs flex items-center gap-1.5 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
                      <span class="material-symbols-outlined text-[16px]" aria-hidden="true">content_copy</span>
                      <span>Salin / Kirim Ulang Info WA</span>
                    </button>
                  ` : `
                    <button type="button" data-adv-issue-btn="${safeId}" ${isBusy ? 'disabled' : ''} data-ws-action="terbitkan-surat-tugas-lbh" data-id="${safeId}" class="min-h-[44px] px-4 py-2 rounded bg-tertiary text-white font-bold text-xs hover:bg-[#5F210D] disabled:opacity-60 disabled:cursor-not-allowed shadow-sm whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-tertiary focus:ring-offset-2">
                      ${isBusy ? 'Menerbitkan...' : 'Terbitkan Surat Tugas Advokat 1-Klik'}
                    </button>
                  `) : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('');
      }
    }

    if (containerTabayyun) {
      const visibleTby = getTabayyunItems().filter(tby => App.util.isScopedRecordVisible(tby.tenantId));
      if (status.state === 'loading' && visibleTby.length === 0) {
        containerTabayyun.innerHTML = renderStateBox('loading', 'Memuat rilis Radar Tabayyun dari server...');
      } else if (status.state === 'error' && visibleTby.length === 0) {
        containerTabayyun.innerHTML = renderStateBox('error', status.error || 'Terjadi gangguan saat memuat rilis Tabayyun.');
      } else if (visibleTby.length === 0) {
        containerTabayyun.innerHTML = renderStateBox('empty', 'Belum ada rilis Radar Tabayyun media pada wilayah ini.');
      } else {
        containerTabayyun.innerHTML = visibleTby.map((tby) => {
          const safeId = escapeHtml(tby.id);
          const humasOfficer = App.util.resolveOfficerSafe('ketua_divisi', tby.tenantId, 'humas');
          const cleanPhone = String((humasOfficer && humasOfficer.phone) || '').replace(/\D/g, '');
          const waPreviewUrl = cleanPhone ? `https://wa.me/${cleanPhone}` : 'https://wa.me/...';
          return `
            <div data-record-id="${safeId}" class="p-5 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-surface-container">
                <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-surface-container-high text-on-surface">${escapeHtml(tby.saluranMedia)}</span>
                <span class="tabular-nums text-xs text-on-surface-variant">${escapeHtml(App.util.formatTanggalDisplay(tby.tglRilis || tby.updatedAt))}</span>
              </div>
              <h4 class="font-bold text-sm text-on-surface">${escapeHtml(tby.judulKlarifikasi)}</h4>
              <p class="text-xs text-on-surface-variant leading-relaxed">${escapeHtml(tby.naskahKlarifikasi)}</p>
              ${canBroadcast ? `
                <div class="flex flex-col items-end gap-1.5 pt-2 border-t border-surface-container">
                  <button type="button" data-ws-action="siarkan-tabayyun-wa" data-id="${safeId}" class="min-h-[44px] px-4 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm flex items-center gap-1.5 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
                    <span class="material-symbols-outlined text-[16px]" aria-hidden="true">share</span>
                    <span>Siarkan ke Grup WhatsApp APII</span>
                  </button>
                  <p class="text-[11px] text-on-surface-variant text-right">
                    Buka pratinjau pesan WhatsApp (tujuan: <span class="font-mono text-on-surface">${escapeHtml(waPreviewUrl)}</span> / salin teks)
                  </p>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');
      }
    }

    if (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function') {
      const focusTarget = App.util.consumeFocusTarget('advokasi');
      if (focusTarget) {
        if (focusTarget.subTab) switchAdvokasiSubTab(focusTarget.subTab);
        if (focusTarget.recordId && typeof App.util.highlightFocusElement === 'function') {
          App.util.highlightFocusElement(focusTarget.recordId);
        }
      }
    }
  }

  function switchAdvokasiSubTab(tab) {
    const btnLbh = document.getElementById('tab-btn-advokasi');
    const btnTabayyun = document.getElementById('tab-btn-tabayyun');
    const subLbh = document.getElementById('subtab-lbh');
    const subTabayyun = document.getElementById('subtab-tabayyun');

    if (tab === 'lbh') {
      if (btnLbh) btnLbh.className = 'min-h-[44px] px-4 py-2 border border-[#1F2937] bg-[#1F2937] text-[#FFFFFF] font-bold text-xs transition-colors';
      if (btnTabayyun) btnTabayyun.className = 'min-h-[44px] px-4 py-2 border border-[#D9E2DC] bg-[#FFFFFF] text-[#1F2937] hover:bg-[#F3F5F3] font-semibold text-xs transition-colors';
      subLbh?.classList.remove('hidden');
      subTabayyun?.classList.add('hidden');
    } else {
      if (btnTabayyun) btnTabayyun.className = 'min-h-[44px] px-4 py-2 border border-[#1F2937] bg-[#1F2937] text-[#FFFFFF] font-bold text-xs transition-colors';
      if (btnLbh) btnLbh.className = 'min-h-[44px] px-4 py-2 border border-[#D9E2DC] bg-[#FFFFFF] text-[#1F2937] hover:bg-[#F3F5F3] font-semibold text-xs transition-colors';
      subTabayyun?.classList.remove('hidden');
      subLbh?.classList.add('hidden');
    }
  }

  async function terbitkanSuratTugasLbh(advId) {
    const user = Auth.getCurrentUser();
    if (!user) return { ok: false, code: 'AUTH_EXPIRED' };
    if (user.role === 'ketua_divisi' && user.divisi !== 'hukum') {
      App.showToast('Akses Ditolak: Hanya Ketua Divisi Hukum (LBH APII) yang berwenang menerbitkan Surat Tugas Advokat.', 'error');
      return { ok: false, code: 'DIVISION_FORBIDDEN' };
    }
    if (!Auth.hasPermission('advokasi:manage') && user.role !== 'superadmin') {
      App.showToast('Akses ditolak: Hanya Divisi Hukum/LBH APII yang berwenang menerbitkan Surat Tugas Advokat.', 'error');
      return { ok: false, code: 'FORBIDDEN_ROLE' };
    }

    const adv = getAdvokasiItems().find(a => a.id === advId);
    if (!adv) return { ok: false, code: 'NOT_FOUND' };
    if (adv.suratTugasNo || adv.status === 'TERBIT_SURAT_TUGAS') {
      App.showToast(`Surat Tugas sudah terbit (${adv.suratTugasNo || 'TERBIT_SURAT_TUGAS'}). Gunakan tombol Salin / Kirim Ulang Info WA.`, 'info');
      kirimUlangWaLbh(advId);
      return { ok: false, code: 'ALREADY_ISSUED' };
    }
    if (busyAdvIds.has(advId)) return { ok: false, code: 'BUSY' };

    busyAdvIds.add(advId);
    renderAdvokasiWorkspace();

    const catatanResmi = 'Surat Tugas Pendampingan Advokat resmi diterbitkan dengan kuasa penuh membela da\'i.';
    let res;
    try {
      res = await Repo.call('updateAdvokasiStatus', {
        id: advId,
        status: 'TERBIT_SURAT_TUGAS',
        catatan_lbh: catatanResmi
      });
    } finally {
      busyAdvIds.delete(advId);
    }

    if (!res || !res.ok) {
      App.showToast((res && res.error) || 'Gagal menerbitkan Surat Tugas Advokat.', 'error');
      renderAdvokasiWorkspace();
      return res;
    }

    if (typeof AdvokasiModule !== 'undefined' && typeof AdvokasiModule.applyMutationResult === 'function') {
      AdvokasiModule.applyMutationResult(res.data);
    }

    const updated = getAdvokasiItems().find(a => a.id === advId) || adv;
    App.showToast(`Surat Tugas Advokat untuk ${updated.namaDai} resmi diterbitkan!`);
    renderAdvokasiWorkspace();

    const { targetPhone, msg } = buildAdvokasiWaMessage(updated, user.fullName || user.username);
    App.showWhatsAppRelayModal(updated.namaDai, 'Da\'i Terlindungi / Klien LBH', targetPhone, msg);
    return res;
  }

  function siarkanTabayyunWa(tbyId) {
    const user = Auth.getCurrentUser();
    const canBroadcast = user && (user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && (user.divisi === 'humas' || user.divisi === 'sosmed')));
    if (!canBroadcast) {
      App.showToast('Akses Ditolak: Hanya Divisi Humas, Sosmed, atau Sekretariat yang berwenang menyiarkan rilis Tabayyun ke publik.', 'error');
      return;
    }

    const tby = getTabayyunItems().find(t => t.id === tbyId);
    if (!tby) return;

    const text = `*SIARAN PERS TABAYYUN & COUNTER-FRAMING YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n` +
      `*Judul Rilis:* ${tby.judulKlarifikasi}\n` +
      `*Tanggal:* ${tby.tglRilis}\n` +
      `*Saluran Media:* ${tby.saluranMedia}\n\n` +
      `*Isi Pernyataan Tabayyun Resmi:*\n${tby.naskahKlarifikasi}\n\n` +
      `- *Penanggung Jawab:* ${tby.penanggungJawab}\n` +
      `- *Kode Rilis:* ${tby.id}\n` +
      `- *Kontak Resmi:* sekretariat@apologetislamindonesia.org\n\n` +
      `_Divisi Humas & Sosmed Digital APII_`;

    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    App.showToast('Naskah rilis tabayyun disalin ke clipboard! Pratinjau WhatsApp (wa.me) dibuka.');

    const humasOfficer = App.util.resolveOfficerSafe('ketua_divisi', tby.tenantId, 'humas');
    App.showWhatsAppRelayModal(humasOfficer.name, 'Koordinator Publikasi & Pers APII', humasOfficer.phone, text);
  }

  function setFormError(msg) {
    const errEl = document.getElementById('advokasi-form-error');
    if (!errEl) return;
    if (!msg) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
      return;
    }
    errEl.textContent = msg;
    errEl.classList.remove('hidden');
  }

  function openTambahAdvokasiModal(mode = 'lbh') {
    if (Auth.isReadOnly()) {
      App.showToast('Mode Read-Only: Pembina/Pengawas tidak dapat membuat entri baru.', 'error');
      return;
    }
    setFormError('');
    const isTabayyun = mode === 'tabayyun';
    const modeEl = document.getElementById('advokasi-form-mode');
    if (modeEl) modeEl.value = isTabayyun ? 'tabayyun' : 'lbh';

    const titleEl = document.getElementById('advokasi-form-title');
    if (titleEl) {
      titleEl.textContent = isTabayyun
        ? 'Catat Rilis Radar Tabayyun Media'
        : 'Catat Laporan Kasus Darurat LBH APII';
    }
    const lblJudul = document.getElementById('advokasi-form-judul-label');
    if (lblJudul) lblJudul.textContent = isTabayyun ? 'Judul Klarifikasi Tabayyun *' : 'Nama Da\'i / Pihak Membutuhkan Bantuan Hukum *';
    const lblKat = document.getElementById('advokasi-form-kat-label');
    if (lblKat) lblKat.textContent = isTabayyun ? 'Saluran Media *' : 'Kategori Ancaman / Sengketa *';
    const lblLok = document.getElementById('advokasi-form-lok-label');
    if (lblLok) lblLok.textContent = isTabayyun ? 'Tautan Sumber Disinformasi' : 'Lokasi Kejadian *';
    const lblUraian = document.getElementById('advokasi-form-uraian-label');
    if (lblUraian) lblUraian.textContent = isTabayyun ? 'Naskah Klarifikasi Resmi *' : 'Kronologi Intimidasi / Sengketa *';

    const inpJudul = document.getElementById('advokasi-form-judul');
    const inpKat = document.getElementById('advokasi-form-kategori');
    const inpLok = document.getElementById('advokasi-form-lokasi');
    const inpUraian = document.getElementById('advokasi-form-uraian');
    if (inpJudul) inpJudul.value = '';
    if (inpKat) inpKat.value = isTabayyun ? 'Media Sosial & Portal Berita' : 'Pendampingan Hukum Dakwah';
    if (inpLok) inpLok.value = '';
    if (inpUraian) inpUraian.value = '';

    document.getElementById('modal-advokasi-form')?.classList.remove('hidden');
  }

  async function submitAdvokasiForm() {
    if (formBusy) return { ok: false, code: 'BUSY' };
    setFormError('');

    const mode = document.getElementById('advokasi-form-mode')?.value || 'lbh';
    const judul = document.getElementById('advokasi-form-judul')?.value?.trim();
    const kategori = document.getElementById('advokasi-form-kategori')?.value?.trim();
    const lokasi = document.getElementById('advokasi-form-lokasi')?.value?.trim();
    const uraian = document.getElementById('advokasi-form-uraian')?.value?.trim();

    if (!judul || !uraian) {
      const msg = 'Harap lengkapi judul dan uraian kasus.';
      setFormError(msg);
      App.showToast(msg, 'error');
      return { ok: false, code: 'VALIDATION' };
    }

    const user = Auth.getCurrentUser();
    const submitBtn = document.getElementById('btn-advokasi-submit');
    formBusy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan...';
    }

    let res;
    try {
      if (mode === 'tabayyun') {
        res = await Repo.call('saveTabayyun', {
          wilayah_id: user.tenantId,
          judul,
          kategori_isu: kategori || 'Media Sosial & Pers',
          klarifikasi: uraian,
          sumber_rujukan: lokasi || '-',
          status: 'TERVERIFIKASI'
        });
      } else {
        const kadivHukum = App.util.resolveOfficerSafe('ketua_divisi', user.tenantId, 'hukum');
        res = await Repo.call('submitAdvokasiIntake', {
          wilayah_id: user.tenantId,
          nama_dai: judul,
          kontak: kadivHukum.phone,
          lokasi: lokasi || 'Wilayah Dakwah APII',
          kronologi: `[${kategori || 'Urgent'}] ${uraian}`,
          urgensi: 'KILAT_DARURAT'
        });
      }
    } finally {
      formBusy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Simpan Laporan';
      }
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) || 'Gagal menyimpan laporan ke server.';
      setFormError(errMsg);
      App.showToast(errMsg, 'error');
      return res;
    }

    if (typeof AdvokasiModule !== 'undefined' && typeof AdvokasiModule.applyMutationResult === 'function') {
      AdvokasiModule.applyMutationResult(res.data);
    }

    App.closeModal('modal-advokasi-form');
    if (mode === 'tabayyun') {
      switchAdvokasiSubTab('tabayyun');
      App.showToast('Rilis Tabayyun Media berhasil dicatat!');
    } else {
      const tiket = (res.data && res.data.advokasi && res.data.advokasi.tiket_no) || '';
      App.showToast(`Tiket Darurat ${tiket} berhasil didaftarkan! Tim LBH disiagakan.`);
    }
    renderAdvokasiWorkspace();
    return res;
  }

  function init() {
    if (!repoUnsubscribe && typeof Repo !== 'undefined' && typeof Repo.subscribe === 'function') {
      repoUnsubscribe = Repo.subscribe((detail) => {
        if (detail && detail.workspace === 'advokasi' && detail.status === 'loading') {
          renderAdvokasiWorkspace();
        }
      });
    }
    if (!controlsBound && typeof document !== 'undefined') {
      controlsBound = true;
      const reloadBtn = document.getElementById('btn-advokasi-reload');
      if (reloadBtn) reloadBtn.addEventListener('click', () => reloadAdvokasi());

      const wsEl = document.getElementById('workspace-advokasi');
      if (wsEl) {
        wsEl.addEventListener('click', (e) => {
          const reloadTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-advokasi-action="reload"]')
            : null;
          if (reloadTarget) {
            reloadAdvokasi();
            return;
          }
          const resendTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-advokasi-action="resend-wa"]')
            : null;
          if (resendTarget) {
            const advId = resendTarget.getAttribute('data-adv-id');
            if (advId) kirimUlangWaLbh(advId);
            return;
          }
          const escalateTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-advokasi-action="escalate-dpp"]')
            : null;
          if (escalateTarget) {
            const advId = escalateTarget.getAttribute('data-adv-id');
            if (advId) escalateAdvokasiToDpp(advId, escalateTarget);
          }
        });
      }
    }
  }

  return {
    init,
    render: renderAdvokasiWorkspace,
    resetTransientState: () => {
      busyAdvIds.clear();
      formBusy = false;
      setFormError('');
      if (typeof AdvokasiModule !== 'undefined' && typeof AdvokasiModule.clearCache === 'function') {
        if (typeof Config === 'undefined' || !Config.isDemoMode()) {
          AdvokasiModule.clearCache();
        }
      }
    },
    switchAdvokasiSubTab,
    terbitkanSuratTugasLbh,
    kirimUlangWaLbh,
    siarkanTabayyunWa,
    openTambahAdvokasiModal,
    submitAdvokasiForm
  };
})();
