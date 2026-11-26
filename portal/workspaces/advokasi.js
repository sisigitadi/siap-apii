/**
 * SIAP APII Enterprise - Workspace 7: Siaga Advokasi LBH APII & Radar Tabayyun
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.advokasi = (() => {
  function renderAdvokasiWorkspace() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const isRo = Auth.isReadOnly();
    const canManageAdv = !isRo && (Auth.hasPermission('advokasi:manage') || user.role === 'superadmin');
    const canBroadcast = !isRo && (user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && (user.divisi === 'humas' || user.divisi === 'sosmed')));

    const btnTambahAdv = document.getElementById('btn-tambah-advokasi');
    const btnTambahTabayyun = document.getElementById('btn-tambah-tabayyun');
    if (btnTambahAdv) btnTambahAdv.classList.toggle('hidden', isRo || !Auth.canAccessWorkspace('advokasi'));
    if (btnTambahTabayyun) btnTambahTabayyun.classList.toggle('hidden', !canBroadcast);

    const containerLbh = document.getElementById('advokasi-tickets-list');
    const containerTabayyun = document.getElementById('tabayyun-releases-list');

    if (containerLbh) {
      let html = '';
      const visibleAdv = db.advokasi.filter(adv => App.util.isScopedRecordVisible(adv.tenantId));
      visibleAdv.forEach(adv => {
        html += `
          <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-3">
            <div class="flex items-center justify-between pb-2 border-b border-slate-200">
              <div class="flex items-center gap-2">
                <span class="tabular-nums px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-200 text-slate-900">${adv.tiketNo}</span>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                  adv.urgensi === 'KILAT_DARURAT' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'
                }">${adv.urgensi}</span>
              </div>
              <span class="tabular-nums text-xs text-slate-600">${App.util.formatTanggalDisplay(adv.updatedAt)}</span>
            </div>
            <div>
              <h4 class="font-bold text-sm text-slate-900">Da'i: ${adv.namaDai} &bull; Lokasi: ${adv.lokasi}</h4>
              <p class="text-xs text-slate-700 mt-1 leading-relaxed">Kronologi: ${adv.kronologi}</p>
              <p class="text-xs text-emerald-900 font-semibold mt-2">Catatan LBH: ${adv.catatanLbh}</p>
            </div>
            ${canManageAdv ? `
              <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button type="button" onclick="App.terbitkanSuratTugasLbh('${adv.id}')" class="min-h-[44px] px-3 py-1.5 rounded bg-red-700 text-white font-bold text-xs hover:bg-red-800 shadow-sm">
                  Terbitkan Surat Tugas Advokat 1-Klik
                </button>
              </div>
            ` : ''}
          </div>
        `;
      });
      containerLbh.innerHTML = html || '<p class="text-xs text-slate-600">Tidak ada tiket advokasi pada wilayah ini.</p>';
    }

    if (containerTabayyun) {
      let html2 = '';
      const visibleTby = db.tabayyun.filter(tby => App.util.isScopedRecordVisible(tby.tenantId));
      visibleTby.forEach(tby => {
        html2 += `
          <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-3">
            <div class="flex items-center justify-between pb-2 border-b border-slate-200">
              <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-900">${tby.saluranMedia}</span>
              <span class="tabular-nums text-xs text-slate-600">${App.util.formatTanggalDisplay(tby.tglRilis)}</span>
            </div>
            <h4 class="font-bold text-sm text-slate-900">${tby.judulKlarifikasi}</h4>
            <p class="text-xs text-slate-700 leading-relaxed">${tby.naskahKlarifikasi}</p>
            ${canBroadcast ? `
              <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button type="button" onclick="App.siarkanTabayyunWa('${tby.id}')" class="min-h-[44px] px-3 py-1.5 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm flex items-center gap-1">
                  <span class="material-symbols-outlined text-[16px]">share</span>
                  <span>Siarkan ke Grup WhatsApp APII</span>
                </button>
              </div>
            ` : ''}
          </div>
        `;
      });
      containerTabayyun.innerHTML = html2 || '<p class="text-xs text-slate-600">Belum ada rilis tabayyun media.</p>';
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

  function terbitkanSuratTugasLbh(advId) {
    const user = Auth.getCurrentUser();
    if (user.role === 'ketua_divisi' && user.divisi !== 'hukum') {
      App.showToast('Akses Ditolak: Hanya Ketua Divisi Hukum (LBH APII) yang berwenang menerbitkan Surat Tugas Advokat.', 'error');
      return;
    }
    if (!Auth.hasPermission('advokasi:manage') && user.role !== 'superadmin') {
      App.showToast('Akses ditolak: Hanya Divisi Hukum/LBH APII yang berwenang menerbitkan Surat Tugas Advokat.', 'error');
      return;
    }

    const db = State.getDb();
    const adv = db.advokasi.find(a => a.id === advId);
    if (!adv) return;

    adv.status = 'TERBIT_SURAT_TUGAS';
    adv.catatanLbh = 'Surat Tugas Pendampingan Advokat resmi diterbitkan dengan kuasa penuh membela da\'i.';
    State.saveDatabase();
    State.logAudit('TERBIT_SURAT_TUGAS_LBH', 'Advokasi', advId, { tiket: adv.tiketNo, dai: adv.namaDai });
    App.util.syncApiSafe('updateAdvokasiStatus', { id: advId });

    App.showToast(`Surat Tugas Advokat untuk ${adv.namaDai} resmi diterbitkan!`);
    renderAdvokasiWorkspace();

    const kadivHukum = App.util.resolveOfficerSafe('ketua_divisi', adv.tenantId, 'hukum');
    const targetPhone = adv.kontak || kadivHukum.phone;
    const msg = `*LEMBAGA BANTUAN HUKUM (LBH) YAYASAN APOLOGET ISLAM INDONESIA*\n` +
      `*PENERBITAN SURAT TUGAS PENDAMPINGAN ADVOKASI DARURAT*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${adv.namaDai},\n\n` +
      `Menindaklanjuti laporan krisis intake advokasi Anda (Nomor Tiket: *${adv.tiketNo}*), Divisi Hukum & Advokasi LBH APII telah menerbitkan *Surat Tugas Kuasa Pendampingan Advokat*.\n\n` +
      `• *Nomor Tiket LBH:* ${adv.tiketNo}\n` +
      `• *Da'i Terlindungi:* ${adv.namaDai}\n` +
      `• *Lokasi Pendampingan:* ${adv.lokasi}\n` +
      `• *Urgensi:* ${adv.urgensi}\n` +
      `• *Penanggung Jawab LBH:* ${kadivHukum.name}\n` +
      `• *Diterbitkan Oleh:* ${user.fullName}\n\n` +
      `Pantau perkembangan perkara melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#advokasi\n\n` +
      `_LBH DPP Yayasan Apologet Islam Indonesia_`;

    App.showWhatsAppRelayModal(adv.namaDai, 'Da\'i Terlindungi / Klien LBH', targetPhone, msg);
  }

  function siarkanTabayyunWa(tbyId) {
    const user = Auth.getCurrentUser();
    const canBroadcast = user.role === 'superadmin' || user.role === 'sekretaris' || (user.role === 'ketua_divisi' && (user.divisi === 'humas' || user.divisi === 'sosmed'));
    if (!canBroadcast) {
      App.showToast('Akses Ditolak: Hanya Divisi Humas, Sosmed, atau Sekretariat yang berwenang menyiarkan rilis Tabayyun ke publik.', 'error');
      return;
    }

    const db = State.getDb();
    const tby = db.tabayyun.find(t => t.id === tbyId);
    if (!tby) return;

    const text = `*SIARAN PERS TABAYYUN & COUNTER-FRAMING YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n` +
      `*Judul Rilis:* ${tby.judulKlarifikasi}\n` +
      `*Tanggal:* ${tby.tglRilis}\n` +
      `*Saluran Media:* ${tby.saluranMedia}\n\n` +
      `*Isi Pernyataan Tabayyun Resmi:*\n${tby.naskahKlarifikasi}\n\n` +
      `• *Penanggung Jawab:* ${tby.penanggungJawab}\n` +
      `• *Website Resmi:* https://apologetislamindonesia.or.id\n` +
      `• *Portal Informasi:* https://apologetislamindonesia.or.id/portal/#advokasi\n\n` +
      `_Disiarkan oleh Divisi Humas & Sosmed Digital APII_`;

    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    App.showToast('Naskah rilis tabayyun disalin ke clipboard!');

    const humasOfficer = App.util.resolveOfficerSafe('ketua_divisi', tby.tenantId, 'humas');
    App.showWhatsAppRelayModal(humasOfficer.name, 'Koordinator Publikasi & Pers APII', humasOfficer.phone, text);
  }

  function openTambahAdvokasiModal(mode = 'lbh') {
    if (Auth.isReadOnly()) {
      App.showToast('Mode Read-Only: Pembina/Pengawas tidak dapat membuat entri baru.', 'error');
      return;
    }
    const isTabayyun = mode === 'tabayyun';
    document.getElementById('advokasi-form-mode').value = isTabayyun ? 'tabayyun' : 'lbh';
    document.getElementById('advokasi-form-title').textContent = isTabayyun
      ? 'Catat Rilis Radar Tabayyun Media'
      : 'Catat Laporan Kasus Darurat LBH APII';
    document.getElementById('advokasi-form-judul-label').textContent = isTabayyun
      ? 'Judul Klarifikasi Tabayyun *'
      : 'Nama Da\'i / Pihak Membutuhkan Bantuan Hukum *';
    document.getElementById('advokasi-form-kat-label').textContent = isTabayyun
      ? 'Saluran Media *'
      : 'Kategori Ancaman / Sengketa *';
    document.getElementById('advokasi-form-lok-label').textContent = isTabayyun
      ? 'Tautan Sumber Disinformasi'
      : 'Lokasi Kejadian *';
    document.getElementById('advokasi-form-uraian-label').textContent = isTabayyun
      ? 'Naskah Klarifikasi Resmi *'
      : 'Kronologi Intimidasi / Sengketa *';

    document.getElementById('advokasi-form-judul').value = '';
    document.getElementById('advokasi-form-kategori').value = isTabayyun ? 'Media Sosial & Portal Berita' : 'Pendampingan Hukum Dakwah';
    document.getElementById('advokasi-form-lokasi').value = '';
    document.getElementById('advokasi-form-uraian').value = '';

    document.getElementById('modal-advokasi-form')?.classList.remove('hidden');
  }

  function submitAdvokasiForm() {
    const mode = document.getElementById('advokasi-form-mode')?.value || 'lbh';
    const judul = document.getElementById('advokasi-form-judul')?.value?.trim();
    const kategori = document.getElementById('advokasi-form-kategori')?.value?.trim();
    const lokasi = document.getElementById('advokasi-form-lokasi')?.value?.trim();
    const uraian = document.getElementById('advokasi-form-uraian')?.value?.trim();

    if (!judul || !uraian) {
      App.showToast('Harap lengkapi judul dan uraian kasus.', 'error');
      return;
    }

    const db = State.getDb();
    const user = Auth.getCurrentUser();

    if (mode === 'tabayyun') {
      const newTby = {
        id: 'TBY-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: user.tenantId,
        tglRilis: App.util.formatTanggal(),
        saluranMedia: kategori || 'Media Sosial & Pers',
        judulKlarifikasi: judul,
        naskahKlarifikasi: uraian,
        sumberUrl: lokasi || '-',
        penanggungJawab: user.fullName
      };
      db.tabayyun.unshift(newTby);
      State.saveDatabase();
      State.logAudit('CREATE_TABAYYUN', 'Advokasi', newTby.id, { judul });
      App.util.syncApiSafe('saveTabayyun', newTby);
      App.closeModal('modal-advokasi-form');
      switchAdvokasiSubTab('tabayyun');
      renderAdvokasiWorkspace();
      App.showToast('Rilis Tabayyun Media berhasil dicatat!');
      return;
    }

    const newTiket = 'TIKET-LBH-202611-' + (db.advokasi.length + 1).toString().padStart(3, '0');
    const kadivHukum = App.util.resolveOfficerSafe('ketua_divisi', user.tenantId, 'hukum');
    const newAdv = {
      id: 'ADV-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: user.tenantId,
      tiketNo: newTiket,
      namaDai: judul,
      kontak: kadivHukum.phone,
      lokasi: lokasi || 'Wilayah Dakwah APII',
      kronologi: `[${kategori || 'Urgent'}] ${uraian}`,
      urgensi: 'KILAT_DARURAT',
      buktiUrl: '#',
      status: 'MENUNGGU_TELAAH',
      catatanLbh: 'Laporan baru masuk via Crisis Intake.',
      updatedAt: App.util.formatWaktu()
    };

    db.advokasi.unshift(newAdv);
    State.saveDatabase();
    State.logAudit('INTAKE_ADVOKASI', 'Advokasi', newAdv.id, { tiket: newTiket, namaDai: judul });
    App.util.syncApiSafe('submitAdvokasiIntake', newAdv);

    App.closeModal('modal-advokasi-form');
    App.showToast(`Tiket Darurat ${newTiket} berhasil didaftarkan! Tim LBH disiagakan.`);
    renderAdvokasiWorkspace();
  }

  return {
    render: renderAdvokasiWorkspace,
    switchAdvokasiSubTab,
    terbitkanSuratTugasLbh,
    siarkanTabayyunWa,
    openTambahAdvokasiModal,
    submitAdvokasiForm
  };
})();
