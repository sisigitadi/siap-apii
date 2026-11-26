/**
 * SIAP APII Enterprise v3.2.0 - Workspace 1: Dashboard Eksekutif & Action Inbox
 * Reads from Repo-populated in-memory cache with R-27 loading, empty, and error states.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.dashboard = (() => {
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

  function renderRepoBanner() {
    const banner = document.getElementById('dash-repo-status');
    if (!banner) return { state: 'ready' };

    const st = (typeof Repo !== 'undefined' && typeof Repo.status === 'function')
      ? Repo.status('dashboard')
      : { state: 'ready', error: null };

    if (st.state === 'loading') {
      banner.className = 'p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 text-xs font-medium flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px]">sync</span><span>Memuat ringkasan eksekutif dan antrean tindakan dari server...</span>';
      banner.classList.remove('hidden');
    } else if (st.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-red-50 border border-red-300 text-[#991B1B] text-xs font-medium flex flex-wrap items-center justify-between gap-2';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] shrink-0">error</span>
          <span>Gagal memuat data dashboard: ${esc(st.error || 'Terjadi gangguan koneksi server.')}</span>
        </div>
        <button type="button" onclick="App.switchWorkspace('dashboard')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-[#991B1B] hover:bg-red-900 text-white font-bold text-xs shrink-0">Coba Lagi</button>
      `;
      banner.classList.remove('hidden');
    } else {
      banner.innerHTML = '';
      banner.classList.add('hidden');
    }
    return st;
  }

  function renderDashboard() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    if (!user) return;

    const repoState = renderRepoBanner();
    const tenantId = user.tenantId || 'DPP_PUSAT';
    const isDivRole = (user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && !!user.divisi;

    const suratList = Array.isArray(db.surat) ? db.surat : [];
    const suratMasukList = Array.isArray(db.suratMasuk) ? db.suratMasuk : [];
    const kasTrxList = (db.kas && Array.isArray(db.kas.transactions)) ? db.kas.transactions : [];
    const anggotaList = Array.isArray(db.anggota) ? db.anggota : [];

    const pendingSurat = suratList.filter(s =>
      (s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') &&
      App.util.isScopedRecordVisible(s.tenantId)
    );
    const pendingDisposisi = suratMasukList.filter(s => {
      if (!App.util.isScopedRecordVisible(s.tenantId, isDivRole ? s.targetDivisi : null)) return false;
      if (isDivRole) {
        const isDone = s.statusDisposisi === 'SELESAI' || s.statusDisposisi === 'SELESAI_DITINDAKLANJUTI';
        return !isDone && (!s.laporanPerDivisi || !s.laporanPerDivisi[user.divisi]);
      }
      return s.statusDisposisi === 'PENDING_KETUA' || s.statusDisposisi === 'DRAFT_DISPOSISI' || s.statusDisposisi === 'MENUNGGU_ARAHAN_KETUA';
    });
    const pendingKas = kasTrxList.filter(t =>
      t.statusApproval !== 'APPROVED' && App.util.isScopedRecordVisible(t.tenantId)
    );
    const pendingKta = anggotaList.filter(a =>
      a.status !== 'APPROVED' && App.util.isScopedRecordVisible(a.tenantId)
    );

    let urgentCount = 0;
    if (Auth.canAccessWorkspace('surat')) urgentCount += pendingSurat.length;
    if (Auth.canAccessWorkspace('disposisi')) urgentCount += pendingDisposisi.length;
    if (Auth.canAccessWorkspace('kas')) urgentCount += pendingKas.length;
    if (Auth.canAccessWorkspace('keanggotaan')) urgentCount += pendingKta.length;

    const badgeEl = document.getElementById('dash-urgent-count');
    if (badgeEl) badgeEl.textContent = urgentCount;

    const btnDashSurat = document.getElementById('dash-btn-surat');
    if (btnDashSurat) {
      if (Auth.canAccessWorkspace('surat') && !Auth.isReadOnly()) {
        btnDashSurat.classList.remove('hidden');
        btnDashSurat.textContent = user.role === 'ketua' ? 'Pengesahan Surat' : '+ Buat Surat A4';
      } else {
        btnDashSurat.classList.add('hidden');
      }
    }

    const btnDashKas = document.getElementById('dash-btn-kas');
    if (btnDashKas) {
      if (Auth.canAccessWorkspace('kas')) {
        btnDashKas.classList.remove('hidden');
        btnDashKas.textContent = user.role === 'ketua' ? 'Otorisasi Kas Tahap 2' : 'Buka Kas Syar\'i';
      } else {
        btnDashKas.classList.add('hidden');
      }
    }

    const inboxContainer = document.getElementById('dashboard-action-inbox');
    if (inboxContainer) {
      let cardsHtml = '';

      if (pendingSurat.length > 0 && Auth.canAccessWorkspace('surat')) {
        cardsHtml += `
          <div class="p-4 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">OTORISASI SURAT DINAS</span>
                <span class="text-xs font-mono text-slate-600">${esc(pendingSurat[0].jenisSurat || pendingSurat[0].tipe || 'DINAS')}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${esc(pendingSurat[0].perihal)}</h3>
              <p class="tabular-nums text-xs text-slate-600 font-mono mt-1">${esc(pendingSurat[0].nomorSurat || '-')}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="tabular-nums text-xs font-semibold text-slate-600">${pendingSurat.length} Menunggu Pengesahan</span>
              <button type="button" onclick="App.switchWorkspace('surat')" class="min-h-[44px] px-2 text-xs font-bold text-emerald-900 hover:underline">Tinjau Surat &rarr;</button>
            </div>
          </div>
        `;
      }

      if (pendingDisposisi.length > 0 && Auth.canAccessWorkspace('disposisi')) {
        cardsHtml += `
          <div class="p-4 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-900">URGENSI DISPOSISI</span>
                <span class="text-xs text-slate-600">${esc(pendingDisposisi[0].tingkatUrgensi || 'Normal')}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${esc(pendingDisposisi[0].asalSurat)}</h3>
              <p class="text-xs text-slate-600 mt-1 line-clamp-2">${esc(pendingDisposisi[0].perihal)}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="tabular-nums text-xs font-semibold text-slate-600">${pendingDisposisi.length} Menunggu Arahan/Laporan</span>
              <button type="button" onclick="App.switchWorkspace('disposisi')" class="min-h-[44px] px-2 text-xs font-bold text-emerald-900 hover:underline">Buka Disposisi &rarr;</button>
            </div>
          </div>
        `;
      }

      if (pendingKas.length > 0 && Auth.canAccessWorkspace('kas')) {
        cardsHtml += `
          <div class="p-4 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">DUAL-APPROVAL KAS</span>
                <span class="text-xs text-slate-600">${esc(pendingKas[0].kantongSyariah)}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${esc(pendingKas[0].keterangan)}</h3>
              <p class="tabular-nums text-xs text-emerald-800 font-extrabold mt-1">Rp ${Number(pendingKas[0].nominal || 0).toLocaleString('id-ID')}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-600">Status: ${esc(pendingKas[0].statusApproval)}</span>
              <button type="button" onclick="App.switchWorkspace('kas')" class="min-h-[44px] px-2 text-xs font-bold text-emerald-900 hover:underline">Verifikasi Kas &rarr;</button>
            </div>
          </div>
        `;
      }

      if (pendingKta.length > 0 && Auth.canAccessWorkspace('keanggotaan')) {
        cardsHtml += `
          <div class="p-4 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">VERIFIKASI KTA</span>
                <span class="text-xs text-slate-600">Lisensi Tingkat ${esc(pendingKta[0].tingkatLisensi || 1)}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${esc(pendingKta[0].namaLengkap || pendingKta[0].nama || 'Pendaftar')}</h3>
              <p class="text-xs text-slate-600 mt-1">${esc(pendingKta[0].kota || '-')} &bull; Keahlian: ${esc(pendingKta[0].keahlian || '-')}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="tabular-nums text-xs font-semibold text-slate-600">${pendingKta.length} Pendaftar Baru</span>
              <button type="button" onclick="App.switchWorkspace('keanggotaan')" class="min-h-[44px] px-2 text-xs font-bold text-emerald-900 hover:underline">Verifikasi &rarr;</button>
            </div>
          </div>
        `;
      }

      if (!cardsHtml) {
        if (repoState.state === 'loading') {
          cardsHtml = `
            <div class="col-span-3 p-6 text-center rounded-lg bg-white border border-slate-200">
              <span class="material-symbols-outlined text-slate-600 text-[32px]">sync</span>
              <h4 class="font-bold text-sm text-slate-900 mt-2">Memuat Kotak Masuk Tindakan...</h4>
              <p class="text-xs text-slate-600">Menunggu sinkronisasi data terbaru dari server.</p>
            </div>
          `;
        } else {
          cardsHtml = `
            <div class="col-span-3 p-6 text-center rounded-lg bg-white border border-slate-200">
              <span class="material-symbols-outlined text-emerald-700 text-[36px]">check_circle</span>
              <h4 class="font-bold text-sm text-slate-900 mt-2">Semua Tindakan Mandat Selesai</h4>
              <p class="text-xs text-slate-600">Tidak ada berkas yang membutuhkan persetujuan peran ${esc(CONFIG.ROLES[user.role]?.label || user.role)} saat ini.</p>
            </div>
          `;
        }
      }

      inboxContainer.innerHTML = cardsHtml;
    }

    const balMap = (db.kas && db.kas.balances) ? db.kas.balances : {};
    const balances = balMap[tenantId] || balMap.DPP_PUSAT || {};
    const computedKas = (Number(balances.AMIL_OPERASIONAL) || 0) + (Number(balances.ZAKAT) || 0) + (Number(balances.INFAQ_DAKWAH) || 0) + (Number(balances.WAKAF) || 0);
    const totalKas = computedKas || Number(db.dashboardStats?.saldoKas || 0);
    const totalKasEl = document.getElementById('dash-total-kas');
    if (totalKasEl) totalKasEl.textContent = 'Rp ' + totalKas.toLocaleString('id-ID');

    const scopedSuratCount = suratList.filter(s => App.util.isScopedRecordVisible(s.tenantId)).length || Number(db.dashboardStats?.suratKeluarCount || 0);
    const totalSuratEl = document.getElementById('dash-total-surat');
    if (totalSuratEl) totalSuratEl.textContent = scopedSuratCount + ' Naskah';

    const scopedAnggotaCount = anggotaList.filter(a => App.util.isScopedRecordVisible(a.tenantId)).length || Number(db.dashboardStats?.pendaftarCount || 0);
    const totalAnggotaEl = document.getElementById('dash-total-anggota');
    if (totalAnggotaEl) totalAnggotaEl.textContent = scopedAnggotaCount + ' Kader';

    const wilayahList = App.util.getWilayahOptionsSafe();
    const dpwList = wilayahList.filter(w => w.code !== 'DPP_PUSAT' && w.id !== 'DPP_PUSAT');
    const totalWilayahEl = document.getElementById('dash-total-wilayah');
    const wilayahCaptionEl = document.getElementById('dash-wilayah-caption');
    if (totalWilayahEl) totalWilayahEl.textContent = `${dpwList.length} DPW`;
    if (wilayahCaptionEl) {
      wilayahCaptionEl.textContent = dpwList.length > 0
        ? dpwList.map(w => w.name).slice(0, 2).join(', ')
        : 'DPP Pusat (Nasional)';
    }

    const saSummaryEl = document.getElementById('dash-superadmin-summary');
    if (saSummaryEl) {
      if (user.role === 'superadmin') {
        const quota = db.driveQuota || {};
        const driveUsed = quota.usedGb !== undefined
          ? Number(quota.usedGb)
          : Number(((Number(quota.usedMb || 0)) / 1024).toFixed(2));
        const driveMax = quota.totalGb !== undefined
          ? Number(quota.totalGb)
          : Number(((Number(quota.limitMb || 15360)) / 1024).toFixed(0));
        const drivePct = driveMax > 0 ? Math.min(100, Math.round((driveUsed / driveMax) * 100)) : 0;
        const deadlockTotal = pendingSurat.length + pendingDisposisi.length + pendingKas.length + pendingKta.length;
        saSummaryEl.classList.remove('hidden');
        saSummaryEl.innerHTML = `
          <div class="p-4 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-between gap-4">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Google Drive Vault Quota</span>
              <h4 class="tabular-nums font-display font-bold text-base text-slate-900 mt-0.5">${driveUsed} GB / ${driveMax} GB (${drivePct}%)</h4>
              <p class="text-[11px] ${drivePct >= 80 ? 'text-red-700 font-bold' : 'text-slate-600'} mt-0.5">
                ${drivePct >= 90 ? 'Kritis (>= 90%): Segera arsipkan atau bersihkan Recycle Bin!' : (drivePct >= 80 ? 'Peringatan (>= 80%): Mendekati batas kapasitas.' : 'Kapasitas Vault Nasional dalam batas aman.')}
              </p>
            </div>
            <button type="button" onclick="App.switchWorkspace('sistem'); App.switchSistemSubTab('drive');" class="min-h-[44px] px-3 py-2 rounded bg-slate-900 text-white text-xs font-bold shrink-0">Buka Vault</button>
          </div>
          <div class="p-4 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-between gap-4">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Antrean Deadlock Breaker</span>
              <h4 class="tabular-nums font-display font-bold text-base text-slate-900 mt-0.5">${deadlockTotal} Berkas Tertunda</h4>
              <p class="text-[11px] text-slate-600 mt-0.5">Hak prerogatif pengambilalihan darurat Superadmin Nasional.</p>
            </div>
            <button type="button" onclick="App.switchWorkspace('sistem'); App.switchSistemSubTab('deadlock');" class="min-h-[44px] px-3 py-2 rounded bg-amber-800 text-white text-xs font-bold shrink-0">Panel Deadlock</button>
          </div>
        `;
      } else {
        saSummaryEl.classList.add('hidden');
        saSummaryEl.innerHTML = '';
      }
    }
  }

  return {
    render: renderDashboard
  };
})();
