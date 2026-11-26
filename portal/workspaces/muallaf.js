/**
 * SIAP APII Enterprise - Workspace 8: Muallaf Care, Presensi Scan QR & Aset QR
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.muallaf = (() => {
  function renderMuallafWorkspace() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const isRo = Auth.isReadOnly();
    const cMuallaf = document.getElementById('subtab-muallaf-content');
    const cPresensi = document.getElementById('subtab-presensi-content');
    const cAset = document.getElementById('subtab-aset-content');

    const btnTambahMlf = document.getElementById('btn-tambah-muallaf');
    if (btnTambahMlf) {
      const canManageMuallaf = user.role === 'superadmin' || (user.role === 'ketua_divisi' && user.divisi === 'dakwah');
      if (canManageMuallaf && !isRo) {
        btnTambahMlf.classList.remove('hidden');
      } else {
        btnTambahMlf.classList.add('hidden');
      }
    }

    const btnScanPresensi = document.getElementById('btn-scan-presensi');
    if (btnScanPresensi) {
      if (isRo) btnScanPresensi.classList.add('hidden');
      else btnScanPresensi.classList.remove('hidden');
    }

    const scopedMuallaf = (db.muallaf || []).filter(m => App.util.isScopedRecordVisible(m.tenantId, 'dakwah'));
    const scopedAttendance = (db.attendance || []).filter(att => App.util.isScopedRecordVisible(att.tenantId));
    const scopedAssets = (db.assets || []).filter(ast => App.util.isScopedRecordVisible(ast.tenantId));

    if (cMuallaf) {
      if (scopedMuallaf.length === 0) {
        cMuallaf.innerHTML = `<div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 text-center">Belum ada data pembinaan muallaf pada yurisdiksi ini.</div>`;
      } else {
        cMuallaf.innerHTML = scopedMuallaf.map(m => `
          <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="tabular-nums px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-800 border border-slate-200">${m.regNo}</span>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900">ISLAM</span>
              </div>
              <h4 class="font-bold text-sm text-slate-900 mt-1.5">${m.namaHijrah} <span class="text-xs font-normal text-slate-600">(${m.namaAsli})</span></h4>
              <p class="text-xs text-slate-600 mt-0.5">Ikrar: ${App.util.formatTanggalDisplay(m.tglSyahadat)} &bull; Pembimbing: ${m.pembimbing}</p>
              <p class="tabular-nums text-xs text-amber-800 font-semibold mt-1">Status Zakat: ${m.statusZakat || 'PROSES_PENGAJUAN'} (Rp ${(Number(m.nominalSantunan) || 0).toLocaleString('id-ID')})</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" onclick="App.openSyahadatModal('${m.id}')" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm transition-colors">
                Lihat Piagam A4 ber-QR
              </button>
            </div>
          </div>
        `).join('');
      }
    }

    if (cPresensi) {
      if (scopedAttendance.length === 0) {
        cPresensi.innerHTML = `<div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 text-center">Belum ada catatan presensi kegiatan pada yurisdiksi ini.</div>`;
      } else {
        cPresensi.innerHTML = scopedAttendance.map(att => `
          <div class="p-4 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-3 text-xs">
            <div>
              <span class="font-bold text-slate-900 block">${att.namaAnggota}</span>
              <span class="tabular-nums font-mono text-slate-600">${att.nia} &bull; ${att.eventNama}</span>
            </div>
            <span class="tabular-nums text-emerald-900 font-semibold shrink-0">${App.util.formatTanggalDisplay(att.scanTimestamp)}</span>
          </div>
        `).join('');
      }
    }

    if (cAset) {
      if (scopedAssets.length === 0) {
        cAset.innerHTML = `<div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 text-center">Belum ada aset inventaris pada yurisdiksi ini.</div>`;
      } else {
        cAset.innerHTML = scopedAssets.map(ast => `
          <div class="p-4 rounded-lg bg-white border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
            <div>
              <span class="tabular-nums font-mono font-bold text-slate-900">${ast.kodeAset}</span>
              <h4 class="font-bold text-slate-900 mt-0.5">${ast.namaBarang}</h4>
              <span class="text-slate-600">Lokasi: ${ast.lokasiSimpan} &bull; Kondisi: ${ast.kondisi}</span>
            </div>
            <button type="button" onclick="App.openAssetQrModal('${ast.id}')" class="min-h-[44px] px-3.5 py-2 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-900 border border-slate-200 transition-colors">
              Cetak Stiker QR
            </button>
          </div>
        `).join('');
      }
    }
  }

  function switchMuallafSubTab(tab) {
    const map = [
      { key: 'muallaf', btn: 'tab-btn-muallaf', pane: 'subtab-muallaf-content' },
      { key: 'presensi', btn: 'tab-btn-presensi', pane: 'subtab-presensi-content' },
      { key: 'aset', btn: 'tab-btn-aset', pane: 'subtab-aset-content' }
    ];
    map.forEach(item => {
      const b = document.getElementById(item.btn);
      const p = document.getElementById(item.pane);
      if (item.key === tab) {
        b?.classList.remove('bg-slate-200', 'text-slate-900', 'font-semibold');
        b?.classList.add('bg-[#064E3B]', 'text-white', 'font-bold');
        p?.classList.remove('hidden');
      } else {
        b?.classList.remove('bg-[#064E3B]', 'text-white', 'font-bold');
        b?.classList.add('bg-slate-200', 'text-slate-900', 'font-semibold');
        p?.classList.add('hidden');
      }
    });
  }

  function openSyahadatModal(muallafId) {
    const db = State.getDb();
    const m = db.muallaf.find(x => x.id === muallafId);
    if (!m) return;

    const elReg = document.getElementById('syahadat-preview-reg');
    const elAsli = document.getElementById('syahadat-preview-nama-asli');
    const elHijrah = document.getElementById('syahadat-preview-nama-hijrah');
    const elTgl = document.getElementById('syahadat-preview-tgl');
    const elPem = document.getElementById('syahadat-preview-pembimbing');

    if (elReg) elReg.textContent = 'NO. REG: ' + m.regNo;
    if (elAsli) elAsli.textContent = m.namaAsli;
    if (elHijrah) elHijrah.textContent = m.namaHijrah;
    if (elTgl) elTgl.textContent = m.tglSyahadat;
    if (elPem) elPem.textContent = m.pembimbing;

    const modal = document.getElementById('modal-syahadat-preview');
    if (modal) modal.classList.remove('hidden');
  }

  function openAssetQrModal(assetId) {
    const db = State.getDb();
    const ast = (db.assets || []).find(a => a.id === assetId);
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

  function openTambahMuallafModal() {
    const user = Auth.getCurrentUser();
    const canManageMuallaf = user.role === 'superadmin' || (user.role === 'ketua_divisi' && user.divisi === 'dakwah');
    if (!canManageMuallaf) {
      App.showToast('Akses Ditolak: Pendaftaran Ikrar Syahadat & Pembimbingan Muallaf merupakan wewenang khusus Divisi Dakwah & Pendidikan.', 'error');
      return;
    }

    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only tidak berwenang menambahkan data muallaf.', 'error');
      return;
    }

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

  function submitMuallafForm() {
    const user = Auth.getCurrentUser();
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return;
    }

    const namaAsli = document.getElementById('muallaf-form-asli')?.value.trim();
    const namaHijrah = document.getElementById('muallaf-form-hijrah')?.value.trim();
    const pembimbing = document.getElementById('muallaf-form-pembimbing')?.value.trim() || user.fullName;
    const nominalSantunan = Math.max(0, Number(document.getElementById('muallaf-form-santunan')?.value) || 0);

    if (!namaAsli || !namaHijrah) {
      App.showToast('Nama Asli dan Nama Hijrah wajib diisi!', 'error');
      return;
    }

    const db = State.getDb();
    const newReg = 'APII-SYH-2026-' + (db.muallaf.length + 47).toString().padStart(4, '0');
    const newId = 'MLF-' + Math.random().toString(36).substring(2, 7).toUpperCase();

    const newMlf = {
      id: newId,
      tenantId: user.tenantId,
      regNo: newReg,
      namaAsli: namaAsli,
      namaHijrah: namaHijrah,
      tglSyahadat: App.util.formatTanggal(),
      tempatSyahadat: 'Sekretariat APII',
      pembimbing: pembimbing,
      saksi1: 'Ust. Dani Ramadhan, M.Ag.',
      saksi2: App.util.resolveOfficerSafe('bendahara', user.tenantId).name,
      sertifikatUrl: '#',
      statusZakat: nominalSantunan > 0 ? 'DRAFT_BKK_ZAKAT' : 'TANPA_SANTUNAN',
      nominalSantunan: nominalSantunan,
      createdAt: App.util.formatWaktu()
    };

    db.muallaf.unshift(newMlf);

    // Otomatis buat draf BKK Kantong Zakat (Ashnaf Muallaf) bila nominal santunan > 0
    if (nominalSantunan > 0 && db.kas && Array.isArray(db.kas.transactions)) {
      const noBkk = 'BKK-ZKT-' + (db.kas.transactions.length + 101).toString().padStart(4, '0');
      const settings = State.getTenantSettings ? State.getTenantSettings(user.tenantId) : { plafonKasTunai: 2000000 };
      const limit = Number(settings.plafonKasTunai) || 2000000;
      db.kas.transactions.unshift({
        id: 'TRX-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: user.tenantId,
        tanggal: App.util.formatTanggal(),
        tipe: 'KELUAR',
        kantongSyariah: 'ZAKAT',
        kategori: 'Ashnaf Muallaf',
        nominal: nominalSantunan,
        noVoucher: noBkk,
        noKwitansi: 'PENDING',
        keterangan: `Santunan Awal Muallaf Baru: ${namaHijrah} (${newReg})`,
        pihakTerkait: namaHijrah,
        metode: nominalSantunan > limit ? 'TRANSFER_BANK' : 'TUNAI',
        statusApproval: 'DRAFT',
        verifiedBendaharaBy: null,
        approvedKetuaBy: null,
        buktiUrl: '#',
        linkType: 'MUALLAF',
        linkId: newId
      });
    }

    State.saveDatabase();
    State.logAudit('RECORD_MUALLAF', 'Muallaf', newMlf.id, { reg: newReg, nama: namaHijrah, nominalSantunan });
    App.util.syncApiSafe('saveMuallaf', { muallaf: newMlf });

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
        `• *Nomor Registrasi:* ${newReg}\n` +
        `• *Nama Hijrah:* ${newMlf.namaHijrah}\n` +
        `• *Tanggal Ikrar:* ${newMlf.tglSyahadat}\n` +
        `• *Pembimbing:* ${newMlf.pembimbing}\n` +
        `• *Santunan Zakat (Draf BKK):* Rp ${nominalSantunan.toLocaleString('id-ID')}\n\n` +
        `Mohon verifikasi nota dan teruskan persetujuan Ketua melalui Portal Pengurus SIAP APII:\n` +
        `https://apologetislamindonesia.or.id/portal/#kas\n\n` +
        `_Divisi Dakwah & Pendidikan Yayasan APII_`;

      App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel || targetBendahara.role, targetBendahara.phone, msg);
    }
  }

  function openScannerPresensiModal() {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only tidak dapat mencatat presensi.', 'error');
      return;
    }

    const db = State.getDb();
    const agendaSel = document.getElementById('presensi-form-agenda');
    const pesertaInput = document.getElementById('presensi-form-peserta');

    if (agendaSel) {
      const activeProker = (db.proker || []).filter(p => App.util.isScopedRecordVisible(p.tenantId));
      const baseAgendas = [
        'Dauroh Kristologi Komparatif Nasional 2026',
        'Rapat Koordinasi Pengurus & Kader',
        'Kajian Aqidah & Pembinaan Muallaf Pekanan'
      ];
      const allOptions = [...baseAgendas, ...activeProker.map(p => p.namaProgram)];
      agendaSel.innerHTML = allOptions.map(a => `<option value="${a}">${a}</option>`).join('');
    }
    if (pesertaInput) pesertaInput.value = 'APII-PUSAT-2026-00125';

    document.getElementById('modal-scanner-presensi')?.classList.remove('hidden');
  }

  function submitScannerPresensi() {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const eventNama = document.getElementById('presensi-form-agenda')?.value || 'Kajian Nasional APII';
    const rawPeserta = document.getElementById('presensi-form-peserta')?.value.trim();
    if (!rawPeserta) {
      App.showToast('Nomor NIA atau Nama Kader wajib diisi!', 'error');
      return;
    }

    const db = State.getDb();
    const anggota = (db.anggota || []).find(a => a.nia && a.nia.toLowerCase() === rawPeserta.toLowerCase());
    const nama = anggota ? anggota.namaLengkap : rawPeserta;
    const niaVal = anggota ? anggota.nia : rawPeserta;

    const newAtt = {
      id: 'ATT-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: user.tenantId || 'DPP_PUSAT',
      eventNama: eventNama,
      tanggal: App.util.formatTanggal(),
      nia: niaVal,
      namaAnggota: nama,
      scanTimestamp: App.util.formatWaktu(),
      verifiedBy: `${user.fullName} (Presensi QR)`
    };

    db.attendance.unshift(newAtt);
    State.saveDatabase();
    State.logAudit('RECORD_ATTENDANCE', 'Attendance', newAtt.id, { nia: niaVal, event: eventNama });
    App.util.syncApiSafe('recordEventAttendance', { attendance: newAtt });

    App.closeModal('modal-scanner-presensi');
    App.showToast(`Presensi berhasil dicatat untuk: ${nama}!`);
    renderMuallafWorkspace();
  }

  return {
    render: renderMuallafWorkspace,
    switchMuallafSubTab,
    openSyahadatModal,
    openAssetQrModal,
    openTambahMuallafModal,
    submitMuallafForm,
    openScannerPresensiModal,
    submitScannerPresensi
  };
})();
