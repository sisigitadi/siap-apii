/**
 * SIAP APII Enterprise - Workspace 1: Dashboard Eksekutif & Action Inbox
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.dashboard = (() => {
  function renderDashboard() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const tenantId = user.tenantId;
    const isDivRole = (user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && !!user.divisi;

    // Filter data sesuai yurisdiksi tenant dan divisi
    const pendingSurat = db.surat.filter(s =>
      (s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') &&
      App.util.isScopedRecordVisible(s.tenantId)
    );
    const pendingDisposisi = db.suratMasuk.filter(s => {
      if (!App.util.isScopedRecordVisible(s.tenantId, isDivRole ? s.targetDivisi : null)) return false;
      if (isDivRole) return s.statusDisposisi === 'IN_PROGRESS' && (!s.laporanPerDivisi || !s.laporanPerDivisi[user.divisi]);
      return s.statusDisposisi === 'PENDING_KETUA' || s.statusDisposisi === 'DRAFT_DISPOSISI';
    });
    const pendingKas = db.kas.transactions.filter(t =>
      t.statusApproval !== 'APPROVED' && App.util.isScopedRecordVisible(t.tenantId)
    );
    const pendingKta = db.anggota.filter(a =>
      a.status !== 'APPROVED' && App.util.isScopedRecordVisible(a.tenantId)
    );

    // Update Counter Urgent (Hanya hitung antrean ruang kerja mandat resmi pengguna)
    let urgentCount = 0;
    if (Auth.canAccessWorkspace('surat')) urgentCount += pendingSurat.length;
    if (Auth.canAccessWorkspace('disposisi')) urgentCount += pendingDisposisi.length;
    if (Auth.canAccessWorkspace('kas')) urgentCount += pendingKas.length;
    if (Auth.canAccessWorkspace('keanggotaan')) urgentCount += pendingKta.length;

    const badgeEl = document.getElementById('dash-urgent-count');
    if (badgeEl) badgeEl.textContent = urgentCount;

    // Toggle Tombol Tindakan Cepat di Hero Banner sesuai wewenang peran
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

    // Render ALL 4 Action Inbox types
    const inboxContainer = document.getElementById('dashboard-action-inbox');
    if (inboxContainer) {
      let cardsHtml = '';

      if (pendingSurat.length > 0 && Auth.canAccessWorkspace('surat')) {
        cardsHtml += `
          <div class="p-4 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">OTORISASI SURAT DINAS</span>
                <span class="text-xs font-mono text-slate-600">${pendingSurat[0].jenisSurat || 'DINAS'}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${pendingSurat[0].perihal}</h3>
              <p class="tabular-nums text-xs text-slate-600 font-mono mt-1">${pendingSurat[0].nomorSurat}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="tabular-nums text-xs font-semibold text-slate-600">${pendingSurat.length} Menunggu Pengesahan</span>
              <button type="button" onclick="App.switchWorkspace('surat')" class="text-xs font-bold text-emerald-900 hover:underline">Tinjau Surat &rarr;</button>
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
                <span class="text-xs text-slate-600">${pendingDisposisi[0].tingkatUrgensi || 'Normal'}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${pendingDisposisi[0].asalSurat}</h3>
              <p class="text-xs text-slate-600 mt-1 line-clamp-2">${pendingDisposisi[0].perihal}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="tabular-nums text-xs font-semibold text-slate-600">${pendingDisposisi.length} Menunggu Arahan/Laporan</span>
              <button type="button" onclick="App.switchWorkspace('disposisi')" class="text-xs font-bold text-emerald-900 hover:underline">Buka Disposisi &rarr;</button>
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
                <span class="text-xs text-slate-600">${pendingKas[0].kantongSyariah}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${pendingKas[0].keterangan}</h3>
              <p class="tabular-nums text-xs text-emerald-800 font-extrabold mt-1">Rp ${Number(pendingKas[0].nominal || 0).toLocaleString('id-ID')}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-600">Status: ${pendingKas[0].statusApproval}</span>
              <button type="button" onclick="App.switchWorkspace('kas')" class="text-xs font-bold text-emerald-900 hover:underline">Verifikasi Kas &rarr;</button>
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
                <span class="text-xs text-slate-600">Lisensi Tingkat ${pendingKta[0].tingkatLisensi}</span>
              </div>
              <h3 class="font-bold text-sm text-slate-900">${pendingKta[0].namaLengkap}</h3>
              <p class="text-xs text-slate-600 mt-1">${pendingKta[0].kota} &bull; Keahlian: ${pendingKta[0].keahlian}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="tabular-nums text-xs font-semibold text-slate-600">${pendingKta.length} Pendaftar Baru</span>
              <button type="button" onclick="App.switchWorkspace('keanggotaan')" class="text-xs font-bold text-emerald-900 hover:underline">Verifikasi &rarr;</button>
            </div>
          </div>
        `;
      }

      if (!cardsHtml) {
        cardsHtml = `
          <div class="col-span-3 p-6 text-center rounded-lg bg-white border border-slate-200">
            <span class="material-symbols-outlined text-emerald-700 text-[36px]">check_circle</span>
            <h4 class="font-bold text-sm text-slate-900 mt-2">Semua Tindakan Mandat Selesai</h4>
            <p class="text-xs text-slate-600">Tidak ada berkas yang membutuhkan persetujuan peran ${CONFIG.ROLES[user.role]?.label || user.role} saat ini.</p>
          </div>
        `;
      }

      inboxContainer.innerHTML = cardsHtml;
    }

    // Update Totals (tenant-isolated when !isNationalExecutive)
    const balances = db.kas.balances[tenantId] || db.kas.balances['DPP_PUSAT'] || {};
    const totalKas = (balances.AMIL_OPERASIONAL || 0) + (balances.ZAKAT || 0) + (balances.INFAQ_DAKWAH || 0) + (balances.WAKAF || 0);
    const totalKasEl = document.getElementById('dash-total-kas');
    if (totalKasEl) totalKasEl.textContent = 'Rp ' + totalKas.toLocaleString('id-ID');

    const scopedSuratCount = db.surat.filter(s => App.util.isScopedRecordVisible(s.tenantId)).length;
    const totalSuratEl = document.getElementById('dash-total-surat');
    if (totalSuratEl) totalSuratEl.textContent = scopedSuratCount + ' Naskah';

    const scopedAnggotaCount = db.anggota.filter(a => App.util.isScopedRecordVisible(a.tenantId)).length;
    const totalAnggotaEl = document.getElementById('dash-total-anggota');
    if (totalAnggotaEl) totalAnggotaEl.textContent = scopedAnggotaCount + ' Kader';

    // Dynamic Wilayah Counter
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

    // Superadmin Governance Summary (Drive Quota & Deadlock Queue)
    const saSummaryEl = document.getElementById('dash-superadmin-summary');
    if (saSummaryEl) {
      if (user.role === 'superadmin') {
        const driveUsed = db.driveQuota ? Number(db.driveQuota.usedGb || 0) : 4.2;
        const driveMax = db.driveQuota ? Number(db.driveQuota.totalGb || 15) : 15;
        const drivePct = Math.min(100, Math.round((driveUsed / driveMax) * 100));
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
