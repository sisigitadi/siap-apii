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
      banner.className = 'p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-900 text-xs font-semibold flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin text-[#064E3B]" aria-hidden="true">progress_activity</span><span>Memuat data tiket LBH APII dan rilis Tabayyun dari server...</span>';
      banner.classList.remove('hidden');
      return;
    }

    if (status && status.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-[#FEF2F2] border border-red-300 text-[#991B1B] text-xs font-medium flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>${escapeHtml(status.error || 'Gagal memuat data advokasi dari server.')}</span>
        </div>
        <button type="button" data-advokasi-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-red-900 text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#991B1B] focus:ring-offset-2">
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
          <button type="button" data-advokasi-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs">
            Coba Lagi
          </button>
        </div>
      `;
    }
    return `
      <div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 flex flex-col items-center gap-3 text-center">
        <p class="font-semibold text-slate-900">${escapeHtml(message)}</p>
        <button type="button" data-advokasi-action="reload" class="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs">
          Muat Ulang Data
        </button>
      </div>
    `;
  }

  function renderAdvokasiWorkspace() {
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const isRo = typeof Auth !== 'undefined' && Auth.isReadOnly();
    const canManageAdv = !isRo && user && (Auth.hasPermission('advokasi:manage') || user.role === 'superadmin');
    const canBroadcast = !isRo && user && (user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && (user.divisi === 'humas' || user.divisi === 'sosmed')));

    const btnTambahAdv = document.getElementById('btn-tambah-advokasi');
    const btnTambahTabayyun = document.getElementById('btn-tambah-tabayyun');
    if (btnTambahAdv) btnTambahAdv.classList.toggle('hidden', isRo || !Auth.canAccessWorkspace('advokasi'));
    if (btnTambahTabayyun) btnTambahTabayyun.classList.toggle('hidden', !canBroadcast);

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
          const isIssued = adv.status === 'TERBIT_SURAT_TUGAS';
          const urgClass = (adv.urgensi === 'KILAT_DARURAT' || adv.urgensi === 'KILAT')
            ? 'bg-[#FEE2E2] text-[#991B1B]'
            : 'bg-[#FEF3C7] text-[#78350F]';
          const statusLabel = escapeHtml(adv.status || 'MENUNGGU_DISPOSISI_LBH');
          return `
            <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="tabular-nums px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-slate-200 text-slate-900">${escapeHtml(adv.tiketNo)}</span>
                  <span class="px-2 py-0.5 rounded text-[11px] font-bold ${urgClass}">${escapeHtml(adv.urgensi)}</span>
                  <span class="px-2 py-0.5 rounded text-[11px] font-bold ${isIssued ? 'bg-[#D1FAE5] text-[#065F46]' : 'bg-slate-100 text-slate-800'}">${statusLabel}</span>
                </div>
                <span class="tabular-nums text-xs text-slate-700">${escapeHtml(App.util.formatTanggalDisplay(adv.updatedAt))}</span>
              </div>
              <div>
                <h4 class="font-bold text-sm text-slate-900">Da'i: ${escapeHtml(adv.namaDai)} &bull; Lokasi: ${escapeHtml(adv.lokasi)}</h4>
                <p class="text-xs text-slate-700 mt-1 leading-relaxed">Kronologi: ${escapeHtml(adv.kronologi)}</p>
                <p class="text-xs text-[#064E3B] font-semibold mt-2">Catatan LBH: ${escapeHtml(adv.catatanLbh || 'Menunggu telaah tim advokasi.')}</p>
              </div>
              ${canManageAdv ? `
                <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                  <button type="button" data-adv-issue-btn="${safeId}" ${isBusy ? 'disabled' : ''} onclick="App.terbitkanSuratTugasLbh('${safeId}')" class="min-h-[44px] px-4 py-2 rounded bg-[#991B1B] text-white font-bold text-xs hover:bg-red-900 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm focus:outline-none focus:ring-2 focus:ring-[#991B1B] focus:ring-offset-2">
                    ${isBusy ? 'Menerbitkan...' : (isIssued ? 'Terbitkan Ulang / Kirim WA' : 'Terbitkan Surat Tugas Advokat 1-Klik')}
                  </button>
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
          return `
            <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-200 text-slate-900">${escapeHtml(tby.saluranMedia)}</span>
                <span class="tabular-nums text-xs text-slate-700">${escapeHtml(App.util.formatTanggalDisplay(tby.tglRilis || tby.updatedAt))}</span>
              </div>
              <h4 class="font-bold text-sm text-slate-900">${escapeHtml(tby.judulKlarifikasi)}</h4>
              <p class="text-xs text-slate-700 leading-relaxed">${escapeHtml(tby.naskahKlarifikasi)}</p>
              ${canBroadcast ? `
                <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                  <button type="button" onclick="App.siarkanTabayyunWa('${safeId}')" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-[#064E3B] focus:ring-offset-2">
                    <span class="material-symbols-outlined text-[16px]">share</span>
                    <span>Siarkan ke Grup WhatsApp APII</span>
                  </button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');
      }
    }
  }

  function switchAdvokasiSubTab(tab) {
    const btnLbh = document.getElementById('tab-btn-advokasi');
    const btnTabayyun = document.getElementById('tab-btn-tabayyun');
    const subLbh = document.getElementById('subtab-lbh');
    const subTabayyun = document.getElementById('subtab-tabayyun');

    if (tab === 'lbh') {
      if (btnLbh) btnLbh.className = 'min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs';
      if (btnTabayyun) btnTabayyun.className = 'min-h-[44px] px-4 py-2 rounded bg-slate-200 text-slate-900 font-semibold text-xs';
      subLbh?.classList.remove('hidden');
      subTabayyun?.classList.add('hidden');
    } else {
      if (btnTabayyun) btnTabayyun.className = 'min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs';
      if (btnLbh) btnLbh.className = 'min-h-[44px] px-4 py-2 rounded bg-slate-200 text-slate-900 font-semibold text-xs';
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

    const kadivHukum = App.util.resolveOfficerSafe('ketua_divisi', updated.tenantId, 'hukum');
    const targetPhone = updated.kontak || kadivHukum.phone;
    const msg = `*LEMBAGA BANTUAN HUKUM (LBH) YAYASAN APOLOGET ISLAM INDONESIA*\n` +
      `*PENERBITAN SURAT TUGAS PENDAMPINGAN ADVOKASI DARURAT*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${updated.namaDai},\n\n` +
      `Menindaklanjuti laporan krisis intake advokasi Anda (Nomor Tiket: *${updated.tiketNo}*), Divisi Hukum & Advokasi LBH APII telah menerbitkan *Surat Tugas Kuasa Pendampingan Advokat*.\n\n` +
      `- *Nomor Tiket LBH:* ${updated.tiketNo}\n` +
      `- *Da'i Terlindungi:* ${updated.namaDai}\n` +
      `- *Lokasi Pendampingan:* ${updated.lokasi}\n` +
      `- *Urgensi:* ${updated.urgensi}\n` +
      `- *Penanggung Jawab LBH:* ${kadivHukum.name}\n` +
      `- *Diterbitkan Oleh:* ${user.fullName}\n\n` +
      `Pantau perkembangan perkara melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#advokasi\n\n` +
      `_LBH DPP Yayasan Apologet Islam Indonesia_`;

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
      `- *Website Resmi:* https://apologetislamindonesia.or.id\n` +
      `- *Portal Informasi:* https://apologetislamindonesia.or.id/portal/#advokasi\n\n` +
      `_Disiarkan oleh Divisi Humas & Sosmed Digital APII_`;

    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    App.showToast('Naskah rilis tabayyun disalin ke clipboard!');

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
          const target = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('[data-advokasi-action="reload"]')
            : null;
          if (target) reloadAdvokasi();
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
    siarkanTabayyunWa,
    openTambahAdvokasiModal,
    submitAdvokasiForm
  };
})();
