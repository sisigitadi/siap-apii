/**
 * SIAP APII Enterprise - Workspace 6: Keanggotaan Nasional & KTA CR80 2-Sisi
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.keanggotaan = (() => {
  let currentKtaSide = 'front'; // 'front' | 'back'
  let currentKtaAnggota = null;

  function maskNikSafe(nik) {
    if (typeof State.maskNik === 'function') return State.maskNik(nik);
    if (!nik) return '-';
    const s = String(nik).trim();
    if (s.length < 10) return s;
    return s.slice(0, 6) + '******' + s.slice(-4);
  }

  function getMonogramText(name) {
    if (typeof State.createMonogramAvatar === 'function') {
      const res = State.createMonogramAvatar(name);
      if (res && typeof res === 'object' && res.initials) return res.initials;
      if (typeof res === 'string' && !res.startsWith('<')) return res;
    }
    const parts = String(name || 'AP').replace(/[^A-Za-z\s]/g, '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || 'AP').slice(0, 2).toUpperCase();
  }

  function renderKeanggotaanWorkspace() {
    const db = State.getDb();
    const tbody = document.getElementById('anggota-table-body');
    if (!tbody) return;

    let rowsHtml = '';
    const visibleAnggota = db.anggota.filter(a => App.util.isScopedRecordVisible(a.tenantId));
    visibleAnggota.forEach(a => {
      let statusBadge = '';
      if (a.status === 'APPROVED') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">KTA AKTIF RESMI</span>';
      } else if (a.status === 'VERIFIED_SEKRETARIS') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">LOLOS VERIFIKASI SEKRETARIS</span>';
      } else {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">MENUNGGU VERIFIKASI</span>';
      }

      let actionsHtml = '';
      if (a.status === 'APPROVED') {
        actionsHtml = `
          <div class="flex items-center justify-end gap-1.5">
            <button type="button" onclick="App.openKtpViewerModal('${a.id}')" class="px-2 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs">
              Berkas KTP
            </button>
            <button type="button" onclick="App.openKtaModal('${a.id}')" class="px-2.5 py-1.5 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm">
              Lihat KTA CR80 2-Sisi
            </button>
          </div>
        `;
      } else if (a.status === 'VERIFIED_SEKRETARIS') {
        if (Auth.hasPermission('kta:approve')) {
          actionsHtml = `
            <div class="flex items-center justify-end gap-1.5">
              <button type="button" onclick="App.openKtpViewerModal('${a.id}')" class="px-2 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs">
                Cek KTP
              </button>
              <button type="button" onclick="App.approveKtaKetua('${a.id}')" class="px-2.5 py-1.5 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm">
                Sahkan KTA (Ketua)
              </button>
            </div>
          `;
        } else {
          actionsHtml = `<span class="px-2 py-0.5 rounded bg-amber-50 text-amber-900 text-[11px] font-semibold">Menunggu Pengesahan Ketua</span>`;
        }
      } else if (a.status !== 'APPROVED') {
        if (Auth.hasPermission('kta:verify')) {
          actionsHtml = `
            <button type="button" onclick="App.openKtpViewerModal('${a.id}')" class="px-2.5 py-1.5 rounded bg-blue-800 text-white font-bold text-xs hover:bg-blue-900 shadow-sm">
              Tinjau KTP &amp; Verifikasi
            </button>
          `;
        } else {
          actionsHtml = `<span class="px-2 py-0.5 rounded bg-blue-50 text-blue-900 text-[11px] font-semibold">Menunggu Verifikasi Sekretariat</span>`;
        }
      }

      const licDef = CONFIG.DAI_LICENSES.find(l => l.level === a.tingkatLisensi) || CONFIG.DAI_LICENSES[0];
      const hasValidPhoto = a.fotoUrl && !String(a.fotoUrl).includes('unsplash.com') && !String(a.fotoUrl).includes('dummyimage');
      const avatarHtml = hasValidPhoto
        ? `<img src="${a.fotoUrl}" alt="Foto" class="w-9 h-9 rounded-full object-cover border border-emerald-700 shrink-0"/>`
        : `<div class="w-9 h-9 rounded-full bg-[#064E3B] text-white flex items-center justify-center font-display font-bold text-xs shrink-0">${getMonogramText(a.namaLengkap)}</div>`;

      rowsHtml += `
        <tr class="border-b border-slate-200 hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3 flex items-center gap-3">
            ${avatarHtml}
            <div>
              <span class="font-bold text-xs text-slate-900 block">${a.namaLengkap}</span>
              <span class="tabular-nums text-[10px] text-slate-600 font-mono">NIK: ${maskNikSafe(a.nik)}</span>
            </div>
          </td>
          <td class="tabular-nums px-4 py-3 font-mono font-bold text-xs text-emerald-900">${a.nia || 'DRAFT'}</td>
          <td class="px-4 py-3 text-xs">
            <span class="px-2 py-0.5 rounded text-[10px] font-extrabold text-white" style="background-color: ${licDef.badgeColor}">
              ${licDef.name}
            </span>
          </td>
          <td class="px-4 py-3 text-xs text-slate-600">${a.wilayah}</td>
          <td class="px-4 py-3 text-center">${statusBadge}</td>
          <td class="px-4 py-3 text-right">${actionsHtml}</td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml || '<tr><td colspan="6" class="p-4 text-center text-xs text-slate-600">Belum ada data keanggotaan pada wilayah ini.</td></tr>';
  }

  function openKtpViewerModal(anggotaId) {
    const db = State.getDb();
    const a = db.anggota.find(m => m.id === anggotaId);
    if (!a) return;

    document.getElementById('ktp-viewer-anggota-id').value = a.id;
    document.getElementById('ktp-viewer-nama').textContent = a.namaLengkap;
    document.getElementById('ktp-viewer-nik').textContent = maskNikSafe(a.nik);
    document.getElementById('ktp-viewer-wilayah').textContent = a.wilayah || a.kota;
    document.getElementById('ktp-viewer-keahlian').textContent = a.keahlian || '-';
    document.getElementById('ktp-viewer-wa').textContent = a.telepon || a.noWa || '-';

    A4Lib.renderWatermarkOverlay('ktp-internal-watermark', false);

    const approveBtn = document.getElementById('ktp-viewer-approve-btn');
    if (approveBtn) {
      const canStage1 = Auth.hasPermission('kta:verify') && a.status !== 'APPROVED' && a.status !== 'VERIFIED_SEKRETARIS';
      approveBtn.classList.toggle('hidden', !canStage1);
    }
    document.getElementById('modal-ktp-viewer')?.classList.remove('hidden');
  }

  function approveKtaFromViewer() {
    const id = document.getElementById('ktp-viewer-anggota-id')?.value;
    App.closeModal('modal-ktp-viewer');
    if (id) verifyKtaSekretaris(id);
  }

  function verifyKtaSekretaris(anggotaId) {
    if (!Auth.hasPermission('kta:verify')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang melakukan Verifikasi KTP Tahap 1.', 'error');
      return;
    }

    const db = State.getDb();
    const anggota = db.anggota.find(a => a.id === anggotaId);
    if (!anggota) return;

    anggota.status = 'VERIFIED_SEKRETARIS';
    anggota.verifiedSekretarisAt = App.util.formatWaktu();
    State.saveDatabase();
    State.logAudit('VERIFY_KTA_SEKRETARIS', 'KTA', anggotaId, { nama: anggota.namaLengkap });
    App.util.syncApiSafe('verifyPendaftarSekretaris', { id: anggotaId });

    App.showToast(`KTP ${anggota.namaLengkap} lolos verifikasi UU PDP! Siap disahkan Ketua.`);
    renderKeanggotaanWorkspace();

    const ketumPejabat = App.util.resolveOfficerSafe('ketua', anggota.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGAJUAN PENGESAHAN KTA DIGITAL CR80*\n\n` +
      `Yth. ${ketumPejabat.name} (${ketumPejabat.roleLabel})\n\n` +
      `Pendaftaran anggota baru telah diverifikasi lengkap oleh Sekretariat:\n` +
      `• *Nama:* ${anggota.namaLengkap}\n` +
      `• *Keahlian:* ${anggota.keahlian}\n` +
      `• *Rekomendasi Lisensi:* Tingkat ${anggota.tingkatLisensi}\n\n` +
      `Mohon pengesahan penerbitan NIA & KTA Digital:\n` +
      `https://apologetislamindonesia.or.id/portal/#keanggotaan`;

    App.showWhatsAppRelayModal(ketumPejabat.name, ketumPejabat.roleLabel, ketumPejabat.phone, msg);
  }

  function approveKtaKetua(anggotaId) {
    if (!Auth.hasPermission('kta:approve')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum / DPW yang berwenang melakukan Pengesahan KTA Tahap 2.', 'error');
      return;
    }

    const db = State.getDb();
    const anggota = db.anggota.find(a => a.id === anggotaId);
    if (!anggota) return;

    if (!anggota.nia || anggota.nia === 'MENUNGGU_PENGESAHAN' || anggota.nia.includes('DRAFT') || anggota.nia.includes('PENDING')) {
      if (typeof State.generateNextNia === 'function') {
        anggota.nia = State.generateNextNia(anggota.tenantId || 'DPP_PUSAT');
      } else {
        const prefix = (anggota.tenantId === 'DPP_PUSAT') ? 'PUSAT' : (anggota.tenantId || 'DPW').replace('DPW_', '');
        anggota.nia = `APII-${prefix}-${new Date().getFullYear()}-${String(db.anggota.length + 101).padStart(5, '0')}`;
      }
    }

    anggota.status = 'APPROVED';
    anggota.approvedKetuaAt = App.util.formatWaktu();
    State.saveDatabase();
    State.logAudit('APPROVE_KTA_KETUA', 'KTA', anggotaId, { nia: anggota.nia, nama: anggota.namaLengkap });
    App.util.syncApiSafe('approveAnggotaKetua', { id: anggotaId, nia: anggota.nia });

    App.showToast(`KTA ${anggota.namaLengkap} (${anggota.nia}) resmi aktif 5 tahun!`);
    renderKeanggotaanWorkspace();

    // PRD 5.1: Internal WA relay ke Sekretaris untuk penerbitan & distribusi KTA
    const sekretarisPejabat = App.util.resolveOfficerSafe('sekretaris', anggota.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGESAHAN KTA DIGITAL CR80 & NOMOR INDUK ANGGOTA (NIA)*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${sekretarisPejabat.name} (${sekretarisPejabat.roleLabel})\n\n` +
      `Ketua telah mengesahkan penerbitan KTA Digital CR80 atas nama *${anggota.namaLengkap}*:\n` +
      `• *NIA Resmi:* ${anggota.nia}\n` +
      `• *Wilayah Penugasan:* ${anggota.wilayah}\n` +
      `• *Tingkat Lisensi:* Tingkat ${anggota.tingkatLisensi}\n` +
      `• *Masa Berlaku:* 5 Tahun (Hingga ${anggota.tglKedaluwarsa || '2031'})\n` +
      `• *Kontak Kader:* ${anggota.telepon || '-'}\n\n` +
      `Mohon Sekretariat memproses pengarsipan ke folder 06_KTA_KEANGGOTAAN dan meneruskan file PNG HD CR80 kepada kader bersangkutan:\n` +
      `https://apologetislamindonesia.or.id/portal/#keanggotaan\n\n` +
      `_SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(sekretarisPejabat.name, sekretarisPejabat.roleLabel, sekretarisPejabat.phone, msg);
  }

  function openKtaModal(anggotaId) {
    const db = State.getDb();
    const a = db.anggota.find(m => m.id === anggotaId);
    if (!a) return;
    currentKtaAnggota = a;

    const elName = document.getElementById('kta-card-name');
    const elNia = document.getElementById('kta-card-nia');
    const elRegion = document.getElementById('kta-card-region');
    const elSkill = document.getElementById('kta-card-skill');
    const elPhoto = document.getElementById('kta-card-photo');
    const elMonogram = document.getElementById('kta-card-monogram');
    const elBadge = document.getElementById('kta-card-license-badge');
    const elKetum = document.getElementById('kta-card-ketum');

    if (elName) elName.textContent = a.namaLengkap;
    if (elNia) elNia.textContent = a.nia;
    if (elRegion) elRegion.textContent = a.wilayah;
    if (elSkill) elSkill.textContent = a.keahlian;
    if (elKetum) elKetum.textContent = App.util.resolveOfficerSafe('ketua', a.tenantId).name;

    const hasValidPhoto = a.fotoUrl && !String(a.fotoUrl).includes('unsplash.com') && !String(a.fotoUrl).includes('dummyimage');
    if (hasValidPhoto && elPhoto) {
      elPhoto.src = a.fotoUrl;
      elPhoto.classList.remove('hidden');
      elMonogram?.classList.add('hidden');
    } else {
      elPhoto?.classList.add('hidden');
      if (elMonogram) {
        elMonogram.textContent = getMonogramText(a.namaLengkap);
        elMonogram.classList.remove('hidden');
      }
    }

    const licDef = CONFIG.DAI_LICENSES.find(l => l.level === a.tingkatLisensi) || CONFIG.DAI_LICENSES[0];
    if (elBadge) {
      elBadge.textContent = licDef.name.toUpperCase();
      elBadge.style.backgroundColor = licDef.badgeColor;
    }

    const qrCanvas = document.getElementById('kta-qr-canvas');
    const verifUrl = `https://apologetislamindonesia.or.id/public/#/verifikasi?token=${encodeURIComponent(a.nia || a.id)}`;
    App.util.drawQrMatrix(qrCanvas, verifUrl);

    currentKtaSide = 'front';
    const sideFront = document.getElementById('kta-side-front');
    const sideBack = document.getElementById('kta-side-back');
    if (sideFront) sideFront.classList.remove('hidden');
    if (sideBack) sideBack.classList.add('hidden');

    const modal = document.getElementById('modal-kta-preview');
    if (modal) modal.classList.remove('hidden');
  }

  function downloadKtaPngHd() {
    if (!currentKtaAnggota) return;
    const a = currentKtaAnggota;
    const canvas = document.createElement('canvas');
    // 300 DPI CR80 (85.6mm x 53.98mm -> 1012 x 638 px)
    canvas.width = 1012;
    canvas.height = 638;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1012, 638);
    grad.addColorStop(0, '#022c22');
    grad.addColorStop(0.55, '#064e3b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1012, 638);

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 976, 602);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('YAYASAN APOLOGET ISLAM INDONESIA', 44, 72);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.fillText('KARTU TANDA ANGGOTA RESMI (CR80 300 DPI)', 44, 102);

    ctx.fillStyle = '#065f46';
    ctx.fillRect(44, 150, 190, 230);
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 150, 190, 230);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(getMonogramText(a.namaLengkap), 139, 288);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(a.namaLengkap || '-', 264, 196);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(a.nia || '-', 264, 246);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px Inter, sans-serif';
    ctx.fillText(a.wilayah || 'DPP Pusat', 264, 294);
    ctx.fillText(a.keahlian || '-', 264, 336);

    const licDef = CONFIG.DAI_LICENSES.find(l => l.level === a.tingkatLisensi) || CONFIG.DAI_LICENSES[0];
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(264, 360, 280, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px Inter, sans-serif';
    ctx.fillText(licDef.name.toUpperCase(), 280, 388);

    // Draw QR inside white frame
    const qrTmp = document.createElement('canvas');
    qrTmp.width = 168;
    qrTmp.height = 168;
    App.util.drawQrMatrix(qrTmp, `https://apologetislamindonesia.or.id/public/#/verifikasi?token=${encodeURIComponent(a.nia || a.id)}`);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(800, 420, 168, 168);
    ctx.drawImage(qrTmp, 800, 420);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = '18px monospace';
    ctx.fillText('ISO/IEC 7810 CR80 | MASA BERLAKU 5 TAHUN', 44, 576);

    const link = document.createElement('a');
    link.download = `KTA-${a.nia || a.id}-300DPI.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    App.showToast(`PNG HD (1012x638 / 300 DPI) untuk ${a.namaLengkap} diunduh!`);
  }

  function flipKtaCard() {
    currentKtaSide = currentKtaSide === 'front' ? 'back' : 'front';
    const sideFront = document.getElementById('kta-side-front');
    const sideBack = document.getElementById('kta-side-back');

    if (currentKtaSide === 'front') {
      sideFront?.classList.remove('hidden');
      sideBack?.classList.add('hidden');
    } else {
      sideFront?.classList.add('hidden');
      sideBack?.classList.remove('hidden');
    }
  }

  return {
    render: renderKeanggotaanWorkspace,
    resetTransientState: () => {
      currentKtaSide = 'front';
      currentKtaAnggota = null;
    },
    verifyKtaSekretaris,
    approveKtaKetua,
    openKtpViewerModal,
    approveKtaFromViewer,
    openKtaModal,
    flipKtaCard,
    downloadKtaPngHd
  };
})();
