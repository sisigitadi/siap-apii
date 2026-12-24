/**
 * SIAP APII Enterprise v3.2.0 - Workspace 8: Muallaf Care, Presensi Scan QR & Aset QR
 * Fullstack server-authoritative UI: reads from Repo cache, writes via Repo.call,
 * renders R-27 loading/empty/error states with retry, and preserves divisional boundaries.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.muallaf = (() => {
  let repoUnsubscribe = null;
  let controlsBound = false;
  let muallafFormBusy = false;
  let presensiFormBusy = false;
  let selectedRsvpAgendaFilter = 'ALL';
  const busyAssetIds = new Set();
  const busyRsvpIds = new Set();

  function escapeHtml(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getMuallafItems() {
    return (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getMuallafList === 'function')
      ? MuallafModule.getMuallafList()
      : [];
  }

  function getAttendanceItems() {
    return (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getAttendanceList === 'function')
      ? MuallafModule.getAttendanceList()
      : [];
  }

  function getAssetItems() {
    return (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getAssetsList === 'function')
      ? MuallafModule.getAssetsList()
      : [];
  }

  function getAssetLoans() {
    return (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getAssetLoansList === 'function')
      ? MuallafModule.getAssetLoansList()
      : [];
  }

  function getAttendanceMembers() {
    return (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getMembersForAttendance === 'function')
      ? MuallafModule.getMembersForAttendance()
      : [];
  }

  function resolveActiveMuallafSubTab() {
    const panes = [
      { key: 'muallaf', id: 'subtab-muallaf-content' },
      { key: 'presensi', id: 'subtab-presensi-content' },
      { key: 'aset', id: 'subtab-aset-content' }
    ];
    for (let i = 0; i < panes.length; i++) {
      const el = document.getElementById(panes[i].id);
      if (el && !el.classList.contains('hidden')) return panes[i].key;
    }
    return 'muallaf';
  }

  function applyMuallafSubTabStyles(activeTab) {
    const map = [
      { key: 'muallaf', btn: 'tab-btn-muallaf', pane: 'subtab-muallaf-content' },
      { key: 'presensi', btn: 'tab-btn-presensi', pane: 'subtab-presensi-content' },
      { key: 'aset', btn: 'tab-btn-aset', pane: 'subtab-aset-content' }
    ];
    map.forEach((item) => {
      const b = document.getElementById(item.btn);
      const p = document.getElementById(item.pane);
      if (item.key === activeTab) {
        if (b) {
          b.className = 'min-h-[44px] px-4 py-2 border border-[#1F2937] bg-[#1F2937] text-[#FFFFFF] font-bold text-xs transition-colors';
          b.setAttribute('aria-selected', 'true');
        }
        p?.classList.remove('hidden');
      } else {
        if (b) {
          b.className = 'min-h-[44px] px-4 py-2 border border-[#D9E2DC] bg-[#FFFFFF] text-[#1F2937] font-semibold text-xs hover:bg-[#F3F5F3] transition-colors';
          b.setAttribute('aria-selected', 'false');
        }
        p?.classList.add('hidden');
      }
    });
  }

  function getRepoStatus() {
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      return Repo.status('muallaf');
    }
    return { state: 'ready', error: null };
  }

  async function reloadMuallaf() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const tenant = (user && user.tenantId) || (typeof CONFIG !== 'undefined' ? CONFIG.DEFAULT_TENANT : 'DPP_PUSAT');
    if (typeof Repo !== 'undefined' && typeof Repo.loadWorkspace === 'function') {
      return Repo.loadWorkspace('muallaf', { tenant });
    }
    renderMuallafWorkspace();
    return { ok: true };
  }

  function updateStatusBanner(status) {
    const banner = document.getElementById('muallaf-status-banner');
    const reloadBtn = document.getElementById('btn-muallaf-reload');
    const isLoading = status && status.state === 'loading';

    if (reloadBtn) {
      reloadBtn.disabled = isLoading;
      reloadBtn.textContent = isLoading ? 'Memuat...' : 'Muat Ulang Data';
    }
    if (!banner) return;

    if (isLoading) {
      banner.className = 'p-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface text-xs font-semibold flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin text-primary" aria-hidden="true">progress_activity</span><span>Memuat data muallaf binaan, presensi acara, dan aset logistik dari server...</span>';
      banner.classList.remove('hidden');
      return;
    }

    if (status && status.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>${escapeHtml(status.error || 'Gagal memuat data Muallaf & Logistik dari server.')}</span>
        </div>
        <button type="button" data-muallaf-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-tertiary focus:ring-offset-2">
          Coba Lagi
        </button>
      `;
      banner.classList.remove('hidden');
      return;
    }

    banner.classList.add('hidden');
    banner.innerHTML = '';
  }

  function renderStateCard(kind, message) {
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
          <button type="button" data-muallaf-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs">
            Coba Lagi
          </button>
        </div>
      `;
    }
    return `
      <div class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant flex flex-col items-center gap-3 text-center">
        <p class="font-semibold text-on-surface">${escapeHtml(message)}</p>
        <button type="button" data-muallaf-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
          Muat Ulang Data
        </button>
      </div>
    `;
  }

  function renderMuallafWorkspace() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const isRo = typeof Auth !== 'undefined' && Auth.isReadOnly();
    const cMuallaf = document.getElementById('subtab-muallaf-content');
    const cPresensi = document.getElementById('subtab-presensi-content');
    const cAset = document.getElementById('subtab-aset-content');

    applyMuallafSubTabStyles(resolveActiveMuallafSubTab());

    const btnTambahMlf = document.getElementById('btn-tambah-muallaf');
    if (btnTambahMlf) {
      const canManageMuallaf = user && (user.role === 'superadmin' || (user.role === 'ketua_divisi' && user.divisi === 'dakwah'));
      btnTambahMlf.classList.toggle('hidden', !canManageMuallaf || isRo);
    }

    const btnScanPresensi = document.getElementById('btn-scan-presensi');
    if (btnScanPresensi) {
      const canScanPresensi = user && ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'].includes(user.role);
      btnScanPresensi.classList.toggle('hidden', !canScanPresensi || isRo);
    }

    const status = getRepoStatus();
    updateStatusBanner(status);

    const scopedMuallaf = getMuallafItems().filter(m => App.util.isScopedRecordVisible(m.tenantId, 'dakwah'));
    const scopedAttendance = getAttendanceItems().filter(att => App.util.isScopedRecordVisible(att.tenantId));
    const scopedAssets = getAssetItems().filter(ast => App.util.isScopedRecordVisible(ast.tenantId));
    const allLoans = getAssetLoans().filter(ln => App.util.isScopedRecordVisible(ln.tenantId));
    const scopedMembers = getAttendanceMembers().filter(mbr => App.util.isScopedRecordVisible(mbr.tenantId));

    const canLoanAsset = !isRo && user && ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'].includes(user.role);

    if (cMuallaf) {
      if (status.state === 'loading' && scopedMuallaf.length === 0) {
        cMuallaf.innerHTML = renderStateCard('loading', 'Memuat daftar muallaf binaan dari server...');
      } else if (status.state === 'error' && scopedMuallaf.length === 0) {
        cMuallaf.innerHTML = renderStateCard('error', status.error || 'Gagal memuat data muallaf binaan.');
      } else if (scopedMuallaf.length === 0) {
        cMuallaf.innerHTML = renderStateCard('empty', 'Belum ada data pembinaan muallaf pada yurisdiksi ini.');
      } else {
        cMuallaf.innerHTML = scopedMuallaf.map((m) => `
          <div data-record-id="${escapeHtml(m.id)}" class="p-5 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="tabular-nums px-2 py-0.5 rounded-[3px] text-[11px] font-mono font-bold bg-[#F3F5F3] text-[#1F2937] border border-[#D9E2DC]">${escapeHtml(m.regNo)}</span>
                <span class="px-2 py-0.5 rounded-[3px] text-[11px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">ISLAM</span>
              </div>
              <h4 class="font-bold text-sm text-on-surface mt-1.5">${escapeHtml(m.namaHijrah)} <span class="text-xs font-normal text-on-surface-variant">(${escapeHtml(m.namaAsli)})</span></h4>
              <p class="text-xs text-on-surface-variant mt-0.5">Ikrar: ${escapeHtml(App.util.formatTanggalDisplay(m.tglSyahadat))} &bull; Pembimbing: ${escapeHtml(m.pembimbing)}</p>
              <p class="tabular-nums text-xs text-[#78350F] font-semibold mt-1">Status Zakat: ${escapeHtml(m.statusZakat || 'PROSES_PENGAJUAN')} (Rp ${(Number(m.nominalSantunan) || 0).toLocaleString('id-ID')})</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" data-ws-action="open-syahadat-modal" data-id="${escapeHtml(m.id)}" class="min-h-[44px] px-4 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm transition-colors whitespace-nowrap">
                Lihat Piagam A4 ber-QR
              </button>
            </div>
          </div>
        `).join('');
      }
    }

    if (cPresensi) {
      const scannedNias = new Set(scopedAttendance.map(a => String(a.nia || '').trim().toUpperCase()).filter(Boolean));
      const scannedNames = new Set(scopedAttendance.map(a => String(a.namaAnggota || '').trim().toLowerCase()).filter(Boolean));
      const unscannedMembers = scopedMembers.filter((mbr) => {
        const mStatus = String(mbr.status || '').toUpperCase();
        if (mStatus === 'INACTIVE' || mStatus === 'REJECTED') return false;
        const mNia = String(mbr.nia || '').trim().toUpperCase();
        const mName = String(mbr.namaLengkap || mbr.nama || '').trim().toLowerCase();
        if (mNia && mNia !== 'MENUNGGU_PENGESAHAN' && scannedNias.has(mNia)) return false;
        if (mName && scannedNames.has(mName)) return false;
        return true;
      });

      if (status.state === 'loading' && scopedAttendance.length === 0 && unscannedMembers.length === 0) {
        cPresensi.innerHTML = renderStateCard('loading', 'Memuat log presensi acara dakwah dari server...');
      } else if (status.state === 'error' && scopedAttendance.length === 0 && unscannedMembers.length === 0) {
        cPresensi.innerHTML = renderStateCard('error', status.error || 'Gagal memuat log presensi acara.');
      } else if (scopedAttendance.length === 0 && unscannedMembers.length === 0) {
        cPresensi.innerHTML = renderStateCard('empty', 'Belum ada catatan presensi kegiatan pada yurisdiksi ini.');
      } else {
        const scannedHtml = scopedAttendance.length === 0
          ? '<p class="text-xs text-on-surface-variant p-4 rounded-lg bg-surface-container-lowest border border-surface-container">Belum ada anggota yang melakukan scan QR kehadiran pada kegiatan ini.</p>'
          : scopedAttendance.map((att) => `
            <div data-record-id="${escapeHtml(att.id)}" class="p-4 rounded-lg bg-surface-container-lowest border border-surface-container flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-bold text-[#1F2937]">${escapeHtml(att.namaAnggota)}</span>
                  <span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">HADIR (TERSCAN)</span>
                </div>
                <span class="tabular-nums font-mono text-on-surface-variant block mt-0.5">${escapeHtml(att.nia)} &bull; ${escapeHtml(att.eventNama)}</span>
              </div>
              <span class="tabular-nums text-primary font-semibold shrink-0">${escapeHtml(App.util.formatTanggalDisplay(att.scanTimestamp))}</span>
            </div>
          `).join('');

        const unscannedHtml = unscannedMembers.length > 0 ? `
          <div class="mt-2 pt-3 border-t border-surface-container flex flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <h4 class="font-bold text-xs text-on-surface uppercase tracking-wide">Daftar Kader Aktif / Pending Belum Scan (${unscannedMembers.length})</h4>
            </div>
            ${unscannedMembers.map((mbr) => {
              const displayNia = mbr.nia && mbr.nia !== 'MENUNGGU_PENGESAHAN' ? mbr.nia : 'KTA Belum Terbit';
              return `
                <div class="p-3.5 rounded-lg bg-surface-container-low border border-surface-container flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span class="font-bold text-on-surface block">${escapeHtml(mbr.namaLengkap || mbr.nama || '-')}</span>
                    <span class="tabular-nums font-mono text-on-surface-variant">${escapeHtml(displayNia)} &bull; Status Keanggotaan: ${escapeHtml(mbr.status || 'AKTIF')}</span>
                  </div>
                  <span class="px-2.5 py-1 rounded text-[11px] font-bold bg-[#FEF3C7] text-[#78350F] border border-amber-300 shrink-0">
                    Belum Scan / Belum Hadir
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        ` : '';

        cPresensi.innerHTML = scannedHtml + unscannedHtml;
      }

      renderPublicRsvpPanel(cPresensi, status);
    }

    if (cAset) {
      if (status.state === 'loading' && scopedAssets.length === 0) {
        cAset.innerHTML = renderStateCard('loading', 'Memuat inventaris aset logistik dari server...');
      } else if (status.state === 'error' && scopedAssets.length === 0) {
        cAset.innerHTML = renderStateCard('error', status.error || 'Gagal memuat inventaris aset logistik.');
      } else if (scopedAssets.length === 0) {
        cAset.innerHTML = renderStateCard('empty', 'Belum ada aset inventaris pada yurisdiksi ini.');
      } else {
        cAset.innerHTML = scopedAssets.map((ast) => {
          const safeId = escapeHtml(ast.id);
          const isBusy = busyAssetIds.has(ast.id);
          const loanMap = new Map();
          (Array.isArray(ast.loanHistory) ? ast.loanHistory : []).forEach((l) => {
            if (l && l.id) loanMap.set(l.id, l);
          });
          allLoans
            .filter(l => l.asetId === ast.id || l.asetId === ast.kodeAset)
            .forEach((l) => {
              if (l && l.id) loanMap.set(l.id, l);
            });
          const history = Array.from(loanMap.values());
          const activeLoan = history.find(l => String(l.status || '').toUpperCase() === 'DIPINJAM') ||
            (ast.currentLoan && String(ast.currentLoan.status || '').toUpperCase() === 'DIPINJAM' ? ast.currentLoan : null);
          const isBorrowed = Boolean(activeLoan) || String(ast.loanStatus || '').toUpperCase() === 'DIPINJAM';
          const statusLabel = isBorrowed ? 'DIPINJAM' : 'TERSEDIA';
          const statusClass = isBorrowed
            ? 'bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]'
            : 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]';

          const historyHtml = history.length === 0
            ? '<p class="text-[11px] text-on-surface-variant italic">Belum ada riwayat peminjaman tercatat.</p>'
            : `<ul class="flex flex-col gap-1.5">${history.map((ln) => {
              const lnStatus = String(ln.status || '').toUpperCase();
              const lnBadge = lnStatus === 'DIPINJAM'
                ? 'bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]'
                : 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]';
              return `
                <li class="flex flex-wrap items-center justify-between gap-2 p-2 rounded bg-surface-container-low border border-surface-container text-[11px]">
                  <div>
                    <span class="font-bold text-on-surface">${escapeHtml(ln.penanggungJawab || '-')}</span>
                    <span class="text-on-surface-variant"> (Divisi: ${escapeHtml(ln.divisiPeminjam || '-')})</span>
                    <span class="tabular-nums text-on-surface-variant block sm:inline sm:ml-2">Pinjam: ${escapeHtml(App.util.formatTanggalDisplay(ln.tglPinjam))}${ln.tglKembaliAktual ? ' | Kembali: ' + escapeHtml(App.util.formatTanggalDisplay(ln.tglKembaliAktual)) : (ln.tglKembaliRencana ? ' | Rencana Kembali: ' + escapeHtml(App.util.formatTanggalDisplay(ln.tglKembaliRencana)) : '')}</span>
                  </div>
                  <span class="px-2 py-0.5 rounded font-bold text-[10px] ${lnBadge}">${escapeHtml(lnStatus)}</span>
                </li>
              `;
            }).join('')}</ul>`;

          return `
            <div data-record-id="${safeId}" class="p-4 rounded-lg bg-surface-container-lowest border border-surface-container flex flex-col gap-3 text-xs">
              <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="tabular-nums font-mono font-bold text-on-surface">${escapeHtml(ast.kodeAset)}</span>
                    <span class="px-2.5 py-0.5 rounded text-[11px] font-bold ${statusClass}">${statusLabel}</span>
                  </div>
                  <h4 class="font-bold text-sm text-on-surface mt-1">${escapeHtml(ast.namaBarang)}</h4>
                  <span class="text-on-surface-variant">Lokasi: ${escapeHtml(ast.lokasiSimpan)} &bull; Kondisi: ${escapeHtml(ast.kondisi)}</span>
                  ${activeLoan ? `
                    <p class="mt-1.5 text-xs font-semibold text-[#78350F]">
                      Dipinjam oleh: ${escapeHtml(activeLoan.penanggungJawab || '-')} (Divisi ${escapeHtml(activeLoan.divisiPeminjam || '-')}) sejak ${escapeHtml(App.util.formatTanggalDisplay(activeLoan.tglPinjam))}
                    </p>
                  ` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  ${canLoanAsset ? (isBorrowed ? `
                    <button type="button" data-muallaf-action="return-asset" data-asset-id="${safeId}" data-loan-id="${escapeHtml((activeLoan && activeLoan.id) || '')}" ${isBusy ? 'disabled' : ''} class="min-h-[44px] px-3.5 py-2 rounded bg-[#B45309] hover:bg-amber-800 text-white font-bold text-xs disabled:opacity-60 transition-colors whitespace-nowrap">
                      ${isBusy ? 'Memproses...' : 'Tandai Dikembalikan'}
                    </button>
                  ` : `
                    <button type="button" data-muallaf-action="loan-asset" data-asset-id="${safeId}" ${isBusy ? 'disabled' : ''} class="min-h-[44px] px-3.5 py-2 rounded bg-primary hover:bg-primary-container text-white font-bold text-xs disabled:opacity-60 transition-colors whitespace-nowrap">
                      ${isBusy ? 'Mencatat...' : 'Pinjam Logistik'}
                    </button>
                  `) : ''}
                  <button type="button" data-ws-action="open-asset-qr-modal" data-id="${safeId}" class="min-h-[44px] px-3.5 py-2 rounded bg-surface-container hover:bg-surface-container-high font-semibold text-on-surface border border-surface-container-highest transition-colors whitespace-nowrap">
                    Cetak Stiker QR
                  </button>
                </div>
              </div>
              <div class="pt-2.5 border-t border-surface-container">
                <p class="text-[11px] font-bold text-on-surface mb-1.5 uppercase tracking-wide">Status Pinjam &amp; Riwayat Peminjaman (${history.length})</p>
                ${historyHtml}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    if (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function') {
      const focusTarget = App.util.consumeFocusTarget('muallaf');
      if (focusTarget) {
        if (focusTarget.subTab) switchMuallafSubTab(focusTarget.subTab);
        if (focusTarget.recordId && typeof App.util.highlightFocusElement === 'function') {
          App.util.highlightFocusElement(focusTarget.recordId);
        }
      }
    }
  }

  function switchMuallafSubTab(tab) {
    applyMuallafSubTabStyles(tab);
  }

  function renderPublicRsvpPanel(cPresensi, status) {
    let rsvpBox = document.getElementById('public-rsvp-list-container');
    if (!rsvpBox && cPresensi && cPresensi.parentNode && typeof document.createElement === 'function') {
      rsvpBox = document.createElement('div');
      rsvpBox.id = 'public-rsvp-list-container';
      rsvpBox.className = 'mt-4';
      cPresensi.parentNode.appendChild(rsvpBox);
    }
    if (!rsvpBox) return;
    const allowed = typeof MuallafModule !== 'undefined' && MuallafModule.canReadRsvps(Auth.getCurrentUser());
    rsvpBox.hidden = !allowed;
    if (!allowed) {
      rsvpBox.textContent = '';
      return;
    }

    const allRsvps = (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getAgendaRsvpsList === 'function')
      ? MuallafModule.getAgendaRsvpsList()
      : [];
    const scopedRsvps = allRsvps.filter(r => !r.wilayahId || App.util.isScopedRecordVisible(r.wilayahId));
    const agendaOptions = Array.from(new Set(scopedRsvps.map(r => r.agendaJudul).filter(Boolean)));
    const filteredRsvps = selectedRsvpAgendaFilter === 'ALL'
      ? scopedRsvps
      : scopedRsvps.filter(r => r.agendaJudul === selectedRsvpAgendaFilter);

    const canRecord = !Auth.isReadOnly() && ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi'].includes(Auth.getCurrentUser()?.role || '');
    const currentUser = Auth.getCurrentUser();
    const canCancelRsvp = Boolean(currentUser && !Auth.isReadOnly() && (['superadmin', 'ketua', 'sekretaris'].includes(currentUser.role) || (currentUser.role === 'ketua_divisi' && ['dakwah', 'umum'].includes(String(currentUser.divisi || '').toLowerCase()))));
    const canManageChangeNotice = canCancelRsvp;
    const noticeGroups = new Map();
    scopedRsvps.filter(r => r.noticePending && Number(r.noticeCycle) > 0).forEach(r => {
      const key = `${r.agendaId}|${r.noticeCycle}`;
      if (!noticeGroups.has(key)) noticeGroups.set(key, { agendaId: r.agendaId, agendaTitle: r.agendaJudul, cycle: Number(r.noticeCycle), eventState: r.eventState, eventStartAt: r.eventStartAt, note: r.changeNote, participants: [] });
      if (!['CANCELLED'].includes(String(r.status || '').toUpperCase())) noticeGroups.get(key).participants.push(r);
    });

    rsvpBox.innerHTML = `
      <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-surface-container">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">event_available</span>
            <h4 class="font-display font-bold text-sm text-on-surface">Daftar Pendaftar Agenda (RSVP)</h4>
            <span class="px-2 py-0.5 rounded-[3px] text-[11px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E] tabular-nums">${filteredRsvps.length} Pendaftar</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="rsvp-agenda-filter" aria-label="Filter agenda RSVP" class="min-h-[44px] px-3 py-1.5 rounded-lg border border-surface-container-highest bg-surface-container-lowest text-on-surface text-xs font-semibold">
              <option value="ALL">Semua Agenda (${scopedRsvps.length})</option>
              ${agendaOptions.map(ag => `<option value="${escapeHtml(ag)}" ${selectedRsvpAgendaFilter === ag ? 'selected' : ''}>${escapeHtml(ag)}</option>`).join('')}
            </select>
            ${filteredRsvps.length > 0 ? `
              <button type="button" data-muallaf-action="copy-rsvp-wa" class="min-h-[44px] px-3 py-1.5 rounded-lg border border-primary/40 bg-surface-container-lowest hover:bg-primary-fixed text-primary font-bold text-xs flex items-center gap-1.5 whitespace-nowrap">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">content_copy</span>
                <span>Salin Daftar WA</span>
              </button>
            ` : ''}
          </div>
        </div>
        ${noticeGroups.size ? `<section class="rounded-lg border border-amber-400 bg-amber-50 p-3" aria-label="Tugas pemberitahuan perubahan agenda">
          <h5 class="font-bold text-sm text-amber-950">Perlu diberitahukan kepada peserta</h5>
          <p class="mt-1 text-xs text-amber-900">Salin draf, kirim lewat kanal yang dipilih pengurus, lalu catat selesai. Portal tidak mengirim pesan otomatis.</p>
          <div class="mt-2 grid gap-2">${Array.from(noticeGroups.values()).map(task => `<article class="rounded-md border border-amber-300 bg-white p-3">
            <p class="font-semibold text-sm">${escapeHtml(task.agendaTitle)} · ${task.eventState === 'CANCELLED' ? 'Dibatalkan' : task.eventState === 'POSTPONED' ? 'Ditunda' : 'Jadwal diperbarui'}</p>
            <p class="mt-1 text-xs">${task.eventStartAt ? `Jadwal: ${escapeHtml(new Date(task.eventStartAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))} · ` : ''}${task.participants.length} peserta perlu dihubungi</p>
            ${task.note ? `<p class="mt-1 text-xs text-on-surface-variant">${escapeHtml(task.note)}</p>` : ''}
            <div class="mt-2 flex flex-wrap gap-2">
              <button type="button" data-muallaf-action="copy-agenda-notice" data-agenda-id="${escapeHtml(task.agendaId)}" data-notice-cycle="${task.cycle}" class="min-h-[44px] px-3 rounded border border-primary/40 text-primary font-bold text-xs">Salin draf pemberitahuan</button>
              ${canManageChangeNotice ? `<button type="button" data-muallaf-action="complete-agenda-notice" data-agenda-id="${escapeHtml(task.agendaId)}" data-notice-cycle="${task.cycle}" class="min-h-[44px] px-3 rounded bg-primary text-white font-bold text-xs">Catat sudah diberitahukan</button>` : ''}
            </div>
          </article>`).join('')}</div>
        </section>` : ''}
        ${status.state === 'loading' && scopedRsvps.length === 0
          ? '<p class="text-xs text-on-surface-variant">Memuat daftar pendaftar RSVP...</p>'
          : (filteredRsvps.length === 0
            ? '<p class="text-xs text-on-surface-variant">Belum ada peserta yang mendaftar RSVP.</p>'
            : `<div class="flex flex-col gap-2">${filteredRsvps.map((r) => {
              const safeId = escapeHtml(r.id || r.nama);
              const isBusy = busyRsvpIds.has(r.id || r.nama);
              return `
                <div class="p-3 rounded-lg bg-surface-container-low border border-surface-container flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span class="font-bold text-on-surface block">${escapeHtml(r.nama)}</span>
                    <span class="text-[11px] text-on-surface-variant">${escapeHtml(r.agendaJudul)} &bull; WA: ${escapeHtml(r.noWa || '-')}${r.nia ? ' &bull; NIA: ' + escapeHtml(r.nia) : ''}</span>
                  </div>
                  ${canRecord && String(r.status || 'CONFIRMED').toUpperCase() === 'CONFIRMED' ? `
                    <button type="button" ${isBusy ? 'disabled' : ''} data-muallaf-action="mark-rsvp-present" data-rsvp-id="${safeId}" data-rsvp-name="${escapeHtml(r.nama)}" data-rsvp-nia="${escapeHtml(r.nia || r.nama)}" data-rsvp-event="${escapeHtml(r.agendaJudul)}" class="min-h-[44px] px-3 py-1.5 rounded bg-primary hover:bg-primary-container text-white font-bold text-xs whitespace-nowrap disabled:opacity-50">
                      ${isBusy ? 'Mencatat...' : 'Tandai Hadir'}
                    </button>
                  ` : `<span class="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant text-[11px] font-semibold">${String(r.status || 'CONFIRMED').toUpperCase() === 'WAITLISTED' ? 'Daftar tunggu' : String(r.status || '').toUpperCase() === 'PROMOTED_PENDING' ? 'Tawaran kursi · menunggu konfirmasi' : String(r.status || '').toUpperCase() === 'CANCELLED' ? 'Dibatalkan' : 'Terdaftar'}</span>`}
                  ${String(r.status || '').toUpperCase() === 'PROMOTED_PENDING' && r.confirmation_deadline ? `<span class="text-[11px] text-on-surface-variant">Konfirmasi sebelum ${escapeHtml(new Date(r.confirmation_deadline).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))}</span>` : ''}
                  ${canCancelRsvp && ['CONFIRMED', 'WAITLISTED'].includes(String(r.status || 'CONFIRMED').toUpperCase()) ? `<button type="button" ${isBusy ? 'disabled' : ''} data-muallaf-action="cancel-rsvp" data-rsvp-id="${safeId}" class="min-h-[44px] px-3 py-1.5 rounded border border-rose-700 text-rose-800 font-bold text-xs whitespace-nowrap disabled:opacity-50">${isBusy ? 'Memproses...' : 'Batalkan RSVP'}</button>` : ''}
                </div>
              `;
            }).join('')}</div>`)
        }
      </div>
    `;

    const sel = document.getElementById('rsvp-agenda-filter');
    if (sel && (!sel.dataset || sel.dataset.boundRsvpFilter !== '1')) {
      if (sel.dataset) sel.dataset.boundRsvpFilter = '1';
      sel.addEventListener('change', (e) => {
        selectedRsvpAgendaFilter = e.target.value || 'ALL';
        renderPublicRsvpPanel(cPresensi, status);
      });
    }
  }

  async function markRsvpPresent(btn) {
    const user = Auth.getCurrentUser();
    if (!user || Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return;
    }
    const rsvpId = btn.getAttribute('data-rsvp-id') || '';
    if (!rsvpId || busyRsvpIds.has(rsvpId)) return;
    const nia = btn.getAttribute('data-rsvp-nia') || btn.getAttribute('data-rsvp-name') || 'PESERTA-PUBLIK';
    const nama = btn.getAttribute('data-rsvp-name') || nia;
    const eventNama = btn.getAttribute('data-rsvp-event') || 'Kajian Nasional APII';

    busyRsvpIds.add(rsvpId);
    renderMuallafWorkspace();
    try {
      const res = await Repo.call('recordEventAttendance', {
        nia,
        nama_anggota: nama,
        event_nama: eventNama,
        wilayah_id: user.tenantId || 'DPP_PUSAT'
      });
      if (!res || !res.ok) {
        App.showToast((res && res.error) || 'Gagal mencatat kehadiran peserta.', 'error');
        return;
      }
      if (typeof MuallafModule !== 'undefined' && typeof MuallafModule.applyMutationResult === 'function') {
        MuallafModule.applyMutationResult(res.data);
      }
      App.showToast(`Kehadiran tercatat: ${nama}`);
    } finally {
      busyRsvpIds.delete(rsvpId);
      renderMuallafWorkspace();
    }
  }

  async function cancelRsvp(btn) {
    const user = Auth.getCurrentUser();
    const rsvpId = btn.getAttribute('data-rsvp-id') || '';
    if (!user || Auth.isReadOnly() || !rsvpId || busyRsvpIds.has(rsvpId)) return;
    busyRsvpIds.add(rsvpId);
    renderMuallafWorkspace();
    try {
      const response = await Repo.call('cancelPublicAgendaRsvp', { rsvp_id: rsvpId, wilayah_id: user.tenantId || 'DPP_PUSAT' });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Pembatalan RSVP gagal.');
      await reloadMuallaf();
      App.showToast(response.data?.message || 'RSVP dibatalkan.');
    } catch (error) {
      App.showToast(error && error.message ? error.message : 'Pembatalan RSVP gagal.', 'error');
    } finally {
      busyRsvpIds.delete(rsvpId);
      renderMuallafWorkspace();
    }
  }

  function copyRsvpWaRoster() {
    const allRsvps = (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getAgendaRsvpsList === 'function')
      ? MuallafModule.getAgendaRsvpsList()
      : [];
    const list = (selectedRsvpAgendaFilter === 'ALL'
      ? allRsvps
      : allRsvps.filter(r => r.agendaJudul === selectedRsvpAgendaFilter)
    ).filter(r => (!r.wilayahId || App.util.isScopedRecordVisible(r.wilayahId)) && String(r.status || 'CONFIRMED').toUpperCase() === 'CONFIRMED');
    if (list.length === 0) {
      App.showToast('Belum ada daftar peserta untuk disalin.', 'warning');
      return;
    }
    const header = `*DAFTAR PESERTA RSVP AGENDA APII (${list.length} Orang)*\n` +
      (selectedRsvpAgendaFilter !== 'ALL' ? `Agenda: ${selectedRsvpAgendaFilter}\n\n` : '\n');
    const body = list.map((r, i) => `${i + 1}. ${r.nama} (${r.noWa || '-'})${selectedRsvpAgendaFilter === 'ALL' ? ' - ' + r.agendaJudul : ''}`).join('\n');
    const text = header + body;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(() => {
        App.showToast('Daftar pendaftar WA berhasil disalin!');
      }).catch(() => App.showToast('Gagal menyalin daftar.', 'warning'));
    } else {
      App.showToast(`Total ${list.length} peserta siap disalin.`, 'success');
    }
  }

  function copyAgendaChangeNotice(btn) {
    const agendaId = btn.getAttribute('data-agenda-id') || '';
    const cycle = Number(btn.getAttribute('data-notice-cycle'));
    const all = (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getAgendaRsvpsList === 'function') ? MuallafModule.getAgendaRsvpsList() : [];
    const participants = all.filter(r => r.agendaId === agendaId && Number(r.noticeCycle) === cycle && r.noticePending && !['CANCELLED'].includes(String(r.status || '').toUpperCase()));
    if (!participants.length) return App.showToast('Tidak ada peserta aktif pada siklus pemberitahuan ini.', 'warning');
    const first = participants[0];
    const when = first.eventStartAt ? `\nJadwal: ${new Date(first.eventStartAt).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })}` : '';
    const state = first.eventState === 'CANCELLED' ? 'dibatalkan' : first.eventState === 'POSTPONED' ? 'ditunda' : 'diperbarui';
    const draft = `Assalamu'alaikum ${first.nama},\n\nKami informasikan agenda *${first.agendaJudul}* ${state}.${when}\n\n${first.changeNote || ''}\n\nMohon maaf atas perubahan ini. Informasi ini disampaikan oleh pengurus APII.`;
    const roster = participants.map(r => `${r.nama} | ${r.noWa || '-'}`).join('\n');
    const text = `DAFTAR PENERIMA (${participants.length})\n${roster}\n\nDRAF PESAN (kirim secara personal agar data kontak peserta tidak tersebar):\n${draft}`;
    if (!navigator.clipboard?.writeText) return App.showToast('Clipboard tidak tersedia pada perangkat ini.', 'warning');
    navigator.clipboard.writeText(text).then(() => App.showToast('Draf dan daftar penerima disalin. Kirim secara personal melalui kanal yang disetujui.')).catch(() => App.showToast('Gagal menyalin draf pemberitahuan.', 'error'));
  }

  async function completeAgendaChangeNotice(btn) {
    const agendaId = btn.getAttribute('data-agenda-id') || '';
    const noticeCycle = Number(btn.getAttribute('data-notice-cycle'));
    if (!agendaId || !noticeCycle) return;
    btn.disabled = true;
    try {
      const response = await Repo.call('completeAgendaChangeNotice', { agenda_id: agendaId, notice_cycle: noticeCycle, wilayah_id: Auth.getCurrentUser()?.tenantId || 'DPP_PUSAT' });
      if (!response || !response.ok) throw new Error(response?.error || 'Pencatatan pemberitahuan gagal.');
      await reloadMuallaf();
      App.showToast(response.data?.message || 'Pemberitahuan dicatat.');
    } catch (error) {
      App.showToast(error?.message || 'Pencatatan pemberitahuan gagal.', 'error');
    } finally {
      btn.disabled = false;
    }
  }

  function openSyahadatModal(muallafId) {
    const m = getMuallafItems().find(x => x.id === muallafId);
    if (!m) return;

    const elReg = document.getElementById('syahadat-preview-reg');
    const elAsli = document.getElementById('syahadat-preview-nama-asli');
    const elHijrah = document.getElementById('syahadat-preview-nama-hijrah');
    const elTgl = document.getElementById('syahadat-preview-tgl');
    const elPem = document.getElementById('syahadat-preview-pembimbing');
    const elSignPem = document.getElementById('syahadat-preview-sign-pembimbing');
    const elKetumLabel = document.getElementById('syahadat-preview-ketum-label');
    const elKetumName = document.getElementById('syahadat-preview-ketum-name');
    const elHash = document.getElementById('syahadat-preview-hash');

    const ketum = App.util.resolveOfficerSafe('ketua', m.tenantId || 'DPP_PUSAT');
    const hashVal = m.hashSha256 || (typeof State !== 'undefined' && typeof State.computeSha256 === 'function'
      ? State.computeSha256(`${m.regNo || ''}|${m.namaAsli || ''}|${m.tglSyahadat || ''}|${m.pembimbing || ''}`)
      : '');

    if (elReg) elReg.textContent = 'NO. REG: ' + (m.regNo || '-');
    if (elAsli) elAsli.textContent = m.namaAsli || '-';
    if (elHijrah) elHijrah.textContent = m.namaHijrah || '-';
    if (elTgl) elTgl.textContent = App.util.formatTanggalDisplay(m.tglSyahadat);
    if (elPem) elPem.textContent = m.pembimbing || '-';
    if (elSignPem) elSignPem.textContent = m.pembimbing || '-';
    if (elKetumLabel) elKetumLabel.textContent = (!m.tenantId || m.tenantId === 'DPP_PUSAT') ? 'Ketua Umum DPP,' : `Ketua ${m.tenantId},`;
    if (elKetumName) elKetumName.textContent = ketum.name || 'Ustadz Dio Pratama';
    if (elHash) elHash.textContent = hashVal ? `SHA-256: ${String(hashVal).slice(0, 24)}...` : '';

    document.getElementById('modal-syahadat-preview')?.classList.remove('hidden');
  }

  function openAssetQrModal(assetId) {
    const ast = getAssetItems().find(a => a.id === assetId);
    if (!ast) return;
    const codeEl = document.getElementById('aset-qr-code-text');
    const nameEl = document.getElementById('aset-qr-name-text');
    const locEl = document.getElementById('aset-qr-loc-text');
    const canvas = document.getElementById('aset-qr-canvas');
    if (codeEl) codeEl.textContent = ast.kodeAset;
    if (nameEl) nameEl.textContent = ast.namaBarang;
    if (locEl) locEl.textContent = `${ast.lokasiSimpan} (${ast.kondisi})`;
    if (canvas) App.util.drawQrMatrix(canvas, `APII-ASSET:${ast.kodeAset}:${ast.id}`);
    document.getElementById('modal-asset-qr')?.classList.remove('hidden');
  }

  function setInlineError(elId, msg) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!msg) {
      el.textContent = '';
      el.classList.add('hidden');
      return;
    }
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function openTambahMuallafModal() {
    const user = Auth.getCurrentUser();
    const canManageMuallaf = user && (user.role === 'superadmin' || (user.role === 'ketua_divisi' && user.divisi === 'dakwah'));
    if (!canManageMuallaf) {
      App.showToast('Akses Ditolak: Pendaftaran Ikrar Syahadat & Pembimbingan Muallaf merupakan wewenang khusus Divisi Dakwah & Pendidikan.', 'error');
      return;
    }

    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only tidak berwenang menambahkan data muallaf.', 'error');
      return;
    }

    setInlineError('muallaf-form-error', '');
    const asliInput = document.getElementById('muallaf-form-asli');
    const hijrahInput = document.getElementById('muallaf-form-hijrah');
    const pembimbingInput = document.getElementById('muallaf-form-pembimbing');
    const santunanInput = document.getElementById('muallaf-form-santunan');
    if (asliInput) asliInput.value = '';
    if (hijrahInput) hijrahInput.value = '';
    if (pembimbingInput) pembimbingInput.value = user.fullName || '';
    if (santunanInput) santunanInput.value = '1500000';

    if (arguments.length > 0 && arguments[0] && typeof arguments[0] === 'object') {
      const bnd = App.util.resolveOfficerSafe('bendahara', user.tenantId);
      App.showWhatsAppRelayModal(bnd.name, bnd.roleLabel || bnd.role, bnd.phone, `Registrasi Muallaf Baru: ${arguments[0].namaHijrah || ''}`);
      return;
    }
    document.getElementById('modal-muallaf-form')?.classList.remove('hidden');
  }

  async function submitMuallafForm() {
    if (muallafFormBusy) return { ok: false, code: 'BUSY' };
    const user = Auth.getCurrentUser();
    if (!user || Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return { ok: false, code: 'READ_ONLY_ROLE' };
    }

    setInlineError('muallaf-form-error', '');
    const namaAsli = document.getElementById('muallaf-form-asli')?.value.trim();
    const namaHijrah = document.getElementById('muallaf-form-hijrah')?.value.trim();
    const pembimbing = document.getElementById('muallaf-form-pembimbing')?.value.trim() || user.fullName;
    const nominalSantunan = Math.max(0, Number(document.getElementById('muallaf-form-santunan')?.value) || 0);

    if (!namaAsli || !namaHijrah) {
      const msg = 'Nama Asli dan Nama Hijrah wajib diisi!';
      setInlineError('muallaf-form-error', msg);
      App.showToast(msg, 'error');
      return { ok: false, code: 'VALIDATION' };
    }

    const submitBtn = document.getElementById('btn-muallaf-submit');
    muallafFormBusy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menerbitkan...';
    }

    let res;
    try {
      res = await Repo.call('saveMuallaf', {
        wilayah_id: user.tenantId,
        nama_asli: namaAsli,
        nama_hijrah: namaHijrah,
        tgl_syahadat: App.util.formatTanggal(),
        pembimbing,
        nominal_zakat: nominalSantunan,
        status_zakat: nominalSantunan > 0 ? 'DIAJUKAN_BKK_ZAKAT' : 'TANPA_SANTUNAN'
      });
    } finally {
      muallafFormBusy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Terbitkan Piagam Syahadat';
      }
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) || 'Gagal menyimpan registrasi muallaf ke server.';
      setInlineError('muallaf-form-error', errMsg);
      App.showToast(errMsg, 'error');
      return res;
    }

    if (typeof MuallafModule !== 'undefined' && typeof MuallafModule.applyMutationResult === 'function') {
      MuallafModule.applyMutationResult(res.data);
    }

    const saved = (res.data && res.data.muallaf) || {};
    const newReg = saved.reg_no || '-';

    App.closeModal('modal-muallaf-form');
    App.showToast(`Ikrar Syahadat ${namaHijrah} berhasil didaftarkan${nominalSantunan > 0 ? ' & Draf BKK Zakat diterbitkan!' : '!'}`);
    renderMuallafWorkspace();

    if (nominalSantunan > 0) {
      const targetBendahara = App.util.resolveOfficerSafe('bendahara', user.tenantId);
      const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
        `*NOTIFIKASI REGISTRASI IKRAR SYAHADAT & DRAF BKK ZAKAT MUALLAF*\n\n` +
        `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
        `Yth. ${targetBendahara.name} (${targetBendahara.roleLabel || targetBendahara.role})\n\n` +
        `Alhamdulillah, telah terlaksana ikrar syahadat saudara/i baru kita dan Draf BKK Zakat Ashnaf Muallaf telah dibuat otomatis:\n` +
        `- *Nomor Registrasi:* ${newReg}\n` +
        `- *Nama Hijrah:* ${namaHijrah}\n` +
        `- *Tanggal Ikrar:* ${saved.tgl_syahadat || App.util.formatTanggal()}\n` +
        `- *Pembimbing:* ${pembimbing}\n` +
        `- *Santunan Zakat (Draf BKK):* Rp ${nominalSantunan.toLocaleString('id-ID')}\n\n` +
        `Mohon verifikasi nota dan teruskan persetujuan Ketua pada menu Kas Syar'i di SIAP APII (Reg: ${newReg}).\n\n` +
        `_Divisi Dakwah & Pendidikan Yayasan APII_`;

      App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel || targetBendahara.role, targetBendahara.phone, msg);
    }
    return res;
  }

  function openScannerPresensiModal() {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only tidak dapat mencatat presensi.', 'error');
      return;
    }

    setInlineError('presensi-form-error', '');
    const agendaSel = document.getElementById('presensi-form-agenda');
    const pesertaInput = document.getElementById('presensi-form-peserta');

    if (agendaSel) {
      const prokerPool = (typeof MuallafModule !== 'undefined' && typeof MuallafModule.getProkerOptions === 'function')
        ? MuallafModule.getProkerOptions()
        : [];
      const activeProker = prokerPool.filter(p => App.util.isScopedRecordVisible(p.tenantId));
      const baseAgendas = [
        'Dauroh Kristologi Komparatif Nasional 2026',
        'Rapat Koordinasi Pengurus & Kader',
        'Kajian Aqidah & Pembinaan Muallaf Pekanan'
      ];
      const allOptions = [...baseAgendas, ...activeProker.map(p => p.namaProgram).filter(Boolean)];
      agendaSel.innerHTML = allOptions.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
    }
    if (pesertaInput) pesertaInput.value = 'APII-PUSAT-2026-00125';

    document.getElementById('modal-scanner-presensi')?.classList.remove('hidden');
  }

  async function submitScannerPresensi() {
    if (presensiFormBusy) return { ok: false, code: 'BUSY' };
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return { ok: false, code: 'READ_ONLY_ROLE' };
    }

    setInlineError('presensi-form-error', '');
    const user = Auth.getCurrentUser();
    const eventNama = document.getElementById('presensi-form-agenda')?.value || 'Kajian Nasional APII';
    const rawPeserta = document.getElementById('presensi-form-peserta')?.value.trim();
    if (!rawPeserta) {
      const msg = 'Nomor NIA atau Nama Kader wajib diisi!';
      setInlineError('presensi-form-error', msg);
      App.showToast(msg, 'error');
      return { ok: false, code: 'VALIDATION' };
    }

    const submitBtn = document.getElementById('btn-presensi-submit');
    presensiFormBusy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan...';
    }

    let res;
    try {
      res = await Repo.call('recordEventAttendance', {
        nia: rawPeserta,
        event_nama: eventNama,
        nama_anggota: rawPeserta,
        wilayah_id: (user && user.tenantId) || 'DPP_PUSAT'
      });
    } finally {
      presensiFormBusy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Simpan Kehadiran';
      }
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) || 'Gagal mencatat presensi acara ke server.';
      setInlineError('presensi-form-error', errMsg);
      App.showToast(errMsg, 'error');
      return res;
    }

    if (typeof MuallafModule !== 'undefined' && typeof MuallafModule.applyMutationResult === 'function') {
      MuallafModule.applyMutationResult(res.data);
    }

    const nama = (res.data && res.data.attendance && res.data.attendance.nama_anggota) || rawPeserta;
    App.closeModal('modal-scanner-presensi');
    App.showToast(`Presensi berhasil dicatat untuk: ${nama}!`);
    renderMuallafWorkspace();
    return res;
  }

  async function requestAssetLoan(assetId) {
    const user = Auth.getCurrentUser();
    if (!user || Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return { ok: false, code: 'READ_ONLY_ROLE' };
    }
    const ast = getAssetItems().find(a => a.id === assetId);
    if (!ast || busyAssetIds.has(assetId)) return;

    busyAssetIds.add(assetId);
    renderMuallafWorkspace();

    let res;
    try {
      res = await Repo.call('saveAssetLoan', {
        wilayah_id: ast.tenantId || user.tenantId,
        aset_id: ast.kodeAset || ast.id,
        divisi_peminjam: user.divisi || 'dakwah',
        penanggung_jawab: user.fullName || user.username,
        tgl_pinjam: App.util.formatTanggal()
      });
    } finally {
      busyAssetIds.delete(assetId);
    }

    if (!res || !res.ok) {
      App.showToast((res && res.error) || 'Gagal mencatat peminjaman aset.', 'error');
      renderMuallafWorkspace();
      return res;
    }

    if (typeof MuallafModule !== 'undefined' && typeof MuallafModule.applyMutationResult === 'function') {
      MuallafModule.applyMutationResult(res.data);
    }
    App.showToast(`Peminjaman aset ${ast.namaBarang} berhasil dicatat!`);
    renderMuallafWorkspace();
    return res;
  }

  async function returnAssetLoan(assetId, loanId) {
    const user = Auth.getCurrentUser();
    if (!user || Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return { ok: false, code: 'READ_ONLY_ROLE' };
    }
    const ast = getAssetItems().find(a => a.id === assetId);
    if (!ast || busyAssetIds.has(assetId)) return;

    busyAssetIds.add(assetId);
    renderMuallafWorkspace();

    let res;
    try {
      res = await Repo.call('returnAssetLoan', {
        wilayah_id: ast.tenantId || user.tenantId,
        loan_id: loanId || '',
        aset_id: ast.kodeAset || ast.id,
        tgl_kembali_aktual: App.util.formatTanggal()
      });
    } finally {
      busyAssetIds.delete(assetId);
    }

    if (!res || !res.ok) {
      const msg = (res && res.code === 'UNKNOWN_ACTION')
        ? 'Pengembalian aset perlu dicatat oleh admin pada Sheet_Asset_Loans server.'
        : ((res && res.error) || 'Gagal mencatat pengembalian aset.');
      App.showToast(msg, 'error');
      renderMuallafWorkspace();
      return res;
    }

    if (typeof MuallafModule !== 'undefined' && typeof MuallafModule.applyMutationResult === 'function') {
      MuallafModule.applyMutationResult(res.data);
    }
    App.showToast(`Aset ${ast.namaBarang} telah ditandai dikembalikan.`);
    renderMuallafWorkspace();
    return res;
  }

  function init() {
    if (!repoUnsubscribe && typeof Repo !== 'undefined' && typeof Repo.subscribe === 'function') {
      repoUnsubscribe = Repo.subscribe((detail) => {
        if (detail && detail.workspace === 'muallaf' && detail.status === 'loading') {
          renderMuallafWorkspace();
        }
      });
    }
    if (!controlsBound && typeof document !== 'undefined') {
      controlsBound = true;
      const reloadBtn = document.getElementById('btn-muallaf-reload');
      if (reloadBtn) reloadBtn.addEventListener('click', () => reloadMuallaf());

      const wsEl = document.getElementById('workspace-muallaf');
      if (wsEl) {
        wsEl.addEventListener('click', (e) => {
          const reloadTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-muallaf-action="reload"]')
            : null;
          if (reloadTarget) {
            reloadMuallaf();
            return;
          }
          const loanTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-muallaf-action="loan-asset"]')
            : null;
          if (loanTarget) {
            const astId = loanTarget.getAttribute('data-asset-id');
            if (astId) requestAssetLoan(astId);
            return;
          }
          const returnTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-muallaf-action="return-asset"]')
            : null;
          if (returnTarget) {
            const astId = returnTarget.getAttribute('data-asset-id');
            const loanId = returnTarget.getAttribute('data-loan-id');
            if (astId) returnAssetLoan(astId, loanId);
            return;
          }
          const markPresentTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-muallaf-action="mark-rsvp-present"]')
            : null;
          if (markPresentTarget) {
            markRsvpPresent(markPresentTarget);
            return;
          }
          const cancelRsvpTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-muallaf-action="cancel-rsvp"]')
            : null;
          if (cancelRsvpTarget) {
            cancelRsvp(cancelRsvpTarget);
            return;
          }
          const copyRsvpTarget = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-muallaf-action="copy-rsvp-wa"]')
            : null;
          if (copyRsvpTarget) {
            copyRsvpWaRoster();
            return;
          }
          const copyNoticeTarget = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-muallaf-action="copy-agenda-notice"]') : null;
          if (copyNoticeTarget) {
            copyAgendaChangeNotice(copyNoticeTarget);
            return;
          }
          const completeNoticeTarget = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-muallaf-action="complete-agenda-notice"]') : null;
          if (completeNoticeTarget) {
            completeAgendaChangeNotice(completeNoticeTarget);
          }
        });
      }
    }
  }

  return {
    init,
    render: renderMuallafWorkspace,
    resetTransientState: () => {
      muallafFormBusy = false;
      presensiFormBusy = false;
      busyAssetIds.clear();
      setInlineError('muallaf-form-error', '');
      setInlineError('presensi-form-error', '');
      if (typeof MuallafModule !== 'undefined' && typeof MuallafModule.clearCache === 'function') {
        if (typeof Config === 'undefined' || !Config.isDemoMode()) {
          MuallafModule.clearCache();
        }
      }
    },
    switchMuallafSubTab,
    openSyahadatModal,
    openAssetQrModal,
    openTambahMuallafModal,
    submitMuallafForm,
    openScannerPresensiModal,
    submitScannerPresensi
  };
})();
