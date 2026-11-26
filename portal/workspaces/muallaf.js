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
  const busyAssetIds = new Set();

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
      banner.className = 'p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 text-xs font-semibold flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin text-[#064E3B]" aria-hidden="true">progress_activity</span><span>Memuat data muallaf binaan, presensi acara, dan aset logistik dari server...</span>';
      banner.classList.remove('hidden');
      return;
    }

    if (status && status.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-[#FEF2F2] border border-red-300 text-[#991B1B] text-xs font-medium flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>${escapeHtml(status.error || 'Gagal memuat data Muallaf & Logistik dari server.')}</span>
        </div>
        <button type="button" data-muallaf-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-red-900 text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#991B1B] focus:ring-offset-2">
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
        <div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 flex items-center justify-center gap-2 font-semibold">
          <span class="material-symbols-outlined text-[18px] animate-spin text-[#064E3B]" aria-hidden="true">progress_activity</span>
          <span>${escapeHtml(message)}</span>
        </div>
      `;
    }
    if (kind === 'error') {
      return `
        <div role="alert" class="p-6 rounded-lg bg-[#FEF2F2] border border-red-300 text-xs text-[#991B1B] flex flex-col items-center gap-3 text-center">
          <p class="font-bold">Gagal memuat data dari server</p>
          <p class="text-slate-800">${escapeHtml(message)}</p>
          <button type="button" data-muallaf-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs">
            Coba Lagi
          </button>
        </div>
      `;
    }
    return `
      <div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 flex flex-col items-center gap-3 text-center">
        <p class="font-semibold text-slate-900">${escapeHtml(message)}</p>
        <button type="button" data-muallaf-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs">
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

    const btnTambahMlf = document.getElementById('btn-tambah-muallaf');
    if (btnTambahMlf) {
      const canManageMuallaf = user && (user.role === 'superadmin' || (user.role === 'ketua_divisi' && user.divisi === 'dakwah'));
      btnTambahMlf.classList.toggle('hidden', !canManageMuallaf || isRo);
    }

    const btnScanPresensi = document.getElementById('btn-scan-presensi');
    if (btnScanPresensi) {
      btnScanPresensi.classList.toggle('hidden', isRo);
    }

    const status = getRepoStatus();
    updateStatusBanner(status);

    const scopedMuallaf = getMuallafItems().filter(m => App.util.isScopedRecordVisible(m.tenantId, 'dakwah'));
    const scopedAttendance = getAttendanceItems().filter(att => App.util.isScopedRecordVisible(att.tenantId));
    const scopedAssets = getAssetItems().filter(ast => App.util.isScopedRecordVisible(ast.tenantId));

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
          <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="tabular-nums px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-slate-100 text-slate-900 border border-slate-200">${escapeHtml(m.regNo)}</span>
                <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-[#D1FAE5] text-[#065F46]">ISLAM</span>
              </div>
              <h4 class="font-bold text-sm text-slate-900 mt-1.5">${escapeHtml(m.namaHijrah)} <span class="text-xs font-normal text-slate-700">(${escapeHtml(m.namaAsli)})</span></h4>
              <p class="text-xs text-slate-700 mt-0.5">Ikrar: ${escapeHtml(App.util.formatTanggalDisplay(m.tglSyahadat))} &bull; Pembimbing: ${escapeHtml(m.pembimbing)}</p>
              <p class="tabular-nums text-xs text-[#78350F] font-semibold mt-1">Status Zakat: ${escapeHtml(m.statusZakat || 'PROSES_PENGAJUAN')} (Rp ${(Number(m.nominalSantunan) || 0).toLocaleString('id-ID')})</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" onclick="App.openSyahadatModal('${escapeHtml(m.id)}')" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm transition-colors">
                Lihat Piagam A4 ber-QR
              </button>
            </div>
          </div>
        `).join('');
      }
    }

    if (cPresensi) {
      if (status.state === 'loading' && scopedAttendance.length === 0) {
        cPresensi.innerHTML = renderStateCard('loading', 'Memuat log presensi acara dakwah dari server...');
      } else if (status.state === 'error' && scopedAttendance.length === 0) {
        cPresensi.innerHTML = renderStateCard('error', status.error || 'Gagal memuat log presensi acara.');
      } else if (scopedAttendance.length === 0) {
        cPresensi.innerHTML = renderStateCard('empty', 'Belum ada catatan presensi kegiatan pada yurisdiksi ini.');
      } else {
        cPresensi.innerHTML = scopedAttendance.map((att) => `
          <div class="p-4 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-3 text-xs">
            <div>
              <span class="font-bold text-slate-900 block">${escapeHtml(att.namaAnggota)}</span>
              <span class="tabular-nums font-mono text-slate-700">${escapeHtml(att.nia)} &bull; ${escapeHtml(att.eventNama)}</span>
            </div>
            <span class="tabular-nums text-[#064E3B] font-semibold shrink-0">${escapeHtml(App.util.formatTanggalDisplay(att.scanTimestamp))}</span>
          </div>
        `).join('');
      }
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
          return `
            <div class="p-4 rounded-lg bg-white border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div>
                <span class="tabular-nums font-mono font-bold text-slate-900">${escapeHtml(ast.kodeAset)}</span>
                <h4 class="font-bold text-slate-900 mt-0.5">${escapeHtml(ast.namaBarang)}</h4>
                <span class="text-slate-700">Lokasi: ${escapeHtml(ast.lokasiSimpan)} &bull; Kondisi: ${escapeHtml(ast.kondisi)}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                ${canLoanAsset ? `
                  <button type="button" data-muallaf-action="loan-asset" data-asset-id="${safeId}" ${isBusy ? 'disabled' : ''} class="min-h-[44px] px-3.5 py-2 rounded bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs disabled:opacity-60 transition-colors">
                    ${isBusy ? 'Mencatat...' : 'Pinjam Logistik'}
                  </button>
                ` : ''}
                <button type="button" onclick="App.openAssetQrModal('${safeId}')" class="min-h-[44px] px-3.5 py-2 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-900 border border-slate-300 transition-colors">
                  Cetak Stiker QR
                </button>
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  function switchMuallafSubTab(tab) {
    const map = [
      { key: 'muallaf', btn: 'tab-btn-muallaf', pane: 'subtab-muallaf-content' },
      { key: 'presensi', btn: 'tab-btn-presensi', pane: 'subtab-presensi-content' },
      { key: 'aset', btn: 'tab-btn-aset', pane: 'subtab-aset-content' }
    ];
    map.forEach((item) => {
      const b = document.getElementById(item.btn);
      const p = document.getElementById(item.pane);
      if (item.key === tab) {
        b?.classList.remove('bg-slate-200', 'bg-surface-container', 'text-slate-900', 'text-on-surface', 'font-semibold');
        b?.classList.add('bg-[#064E3B]', 'text-white', 'font-bold');
        p?.classList.remove('hidden');
      } else {
        b?.classList.remove('bg-[#064E3B]', 'bg-primary', 'text-white', 'font-bold');
        b?.classList.add('bg-slate-200', 'text-slate-900', 'font-semibold');
        p?.classList.add('hidden');
      }
    });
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

    if (elReg) elReg.textContent = 'NO. REG: ' + (m.regNo || '-');
    if (elAsli) elAsli.textContent = m.namaAsli || '-';
    if (elHijrah) elHijrah.textContent = m.namaHijrah || '-';
    if (elTgl) elTgl.textContent = App.util.formatTanggalDisplay(m.tglSyahadat);
    if (elPem) elPem.textContent = m.pembimbing || '-';
    if (elSignPem) elSignPem.textContent = m.pembimbing || '-';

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
        `Mohon verifikasi nota dan teruskan persetujuan Ketua melalui Portal Pengurus SIAP APII:\n` +
        `https://apologetislamindonesia.or.id/portal/#kas\n\n` +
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
