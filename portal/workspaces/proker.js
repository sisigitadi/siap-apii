/**
 * SIAP APII Enterprise - Workspace 5: Program Kerja 7 Divisi Resmi (ART Pasal 16)
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.proker = (() => {
  function renderProkerWorkspace() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const tbody = document.getElementById('proker-table-body');
    if (!tbody) return;

    // Toggle Tombol Usulkan Proker (Hanya Ketua Divisi & Superadmin)
    const btnTambahProker = document.getElementById('btn-tambah-proker');
    if (btnTambahProker) {
      if (Auth.hasPermission('proker:compose')) {
        btnTambahProker.classList.remove('hidden');
      } else {
        btnTambahProker.classList.add('hidden');
      }
    }

    // Notice Peran & Kewenangan Proker
    const prokerNotice = document.getElementById('proker-role-notice');
    const prokerNoticeText = document.getElementById('proker-role-notice-text');
    if (prokerNotice && prokerNoticeText) {
      if (user.role === 'ketua') {
        prokerNotice.classList.remove('hidden');
        prokerNoticeText.innerHTML = '<strong>Mode Otorisasi Pimpinan Eksekutif:</strong> Usulan program kerja diajukan oleh masing-masing Ketua Divisi (ART Pasal 16). Kewenangan Anda adalah memeriksa kelayakan dan memberikan persetujuan pagu anggaran RAB.';
      } else if (user.role === 'bendahara') {
        prokerNotice.classList.remove('hidden');
        prokerNoticeText.innerHTML = '<strong>Mode Pemantauan Anggaran Keuangan:</strong> Pantau realisasi kas program kerja divisi dan permohonan pencairan dana berkala.';
      } else if (user.isPembinaReadOnly || user.isPengawasReadOnly) {
        prokerNotice.classList.remove('hidden');
        prokerNoticeText.innerHTML = '<strong>Mode Evaluasi Makro & Audit (Read-Only):</strong> Pemantauan realisasi proker 7 divisi resmi dan evaluasi serapan anggaran tanpa kewenangan mutasi data.';
      } else {
        prokerNotice.classList.add('hidden');
      }
    }

    let rowsHtml = '';
    const isDivRole = (user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && !!user.divisi;
    const visibleProker = db.proker.filter(p =>
      App.util.isScopedRecordVisible(p.tenantId, isDivRole ? p.divisiKode : null)
    );

    visibleProker.forEach(p => {
      let statusBadge = '';
      if (p.status === 'DISETUJUI' || p.status === 'PAGU_DISETUJUI') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">PAGU DISETUJUI</span>';
      } else if (p.status === 'PENCAIRAN_PROSES') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">MENUNGGU CAIR KAS</span>';
      } else if (p.status === 'PELAKSANAAN' || p.status === 'BERJALAN') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">PELAKSANAAN</span>';
      } else if (p.status === 'AJUKAN') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">MENUNGGU REVIEW</span>';
      } else if (p.status === 'LPJ_SELESAI') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-800 text-white">LPJ SELESAI</span>';
      } else {
        statusBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">${p.status}</span>`;
      }

      let actionsHtml = '';
      const isMyProker = user.role === 'superadmin' || (user.role === 'ketua_divisi' && p.divisiKode === user.divisi);
      const isMyTenant = user.isNationalExecutive || p.tenantId === user.tenantId;

      if (p.status === 'DISETUJUI' || p.status === 'PAGU_DISETUJUI') {
        if (Auth.hasPermission('dana:request') && isMyProker && isMyTenant) {
          actionsHtml = `
            <button type="button" onclick="App.ajukanPencairanProker('${p.id}')" class="px-2.5 py-1.5 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm">
              Ajukan Pencairan Dana
            </button>
          `;
        } else if (user.role === 'ketua_divisi' && p.divisiKode !== user.divisi) {
          actionsHtml = `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-semibold">Khusus ${p.divisiNama}</span>`;
        } else {
          actionsHtml = `<span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 text-[11px] font-semibold">Pagu Siap Dicairkan</span>`;
        }
      } else if (p.status === 'PENCAIRAN_PROSES') {
        actionsHtml = `<span class="px-2 py-0.5 rounded bg-blue-50 text-blue-900 text-[11px] font-semibold">Menunggu Dual-Approval Kas</span>`;
      } else if (p.status === 'PELAKSANAAN' || p.status === 'BERJALAN') {
        if (Auth.hasPermission('lpj:submit') && isMyProker && isMyTenant) {
          actionsHtml = `
            <button type="button" onclick="App.unggahLpjProker('${p.id}')" class="px-2.5 py-1.5 rounded bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 shadow-sm">
              Unggah LPJ &amp; Rekonsiliasi
            </button>
          `;
        } else if (user.role === 'ketua_divisi' && p.divisiKode !== user.divisi) {
          actionsHtml = `<span class="px-2 py-0.5 rounded bg-blue-50 text-blue-900 text-[11px] font-semibold">Pelaksanaan (${p.divisiNama})</span>`;
        } else {
          actionsHtml = `<span class="px-2 py-0.5 rounded bg-blue-50 text-blue-900 text-[11px] font-semibold">Sedang Dilaksanakan</span>`;
        }
      } else if (p.status === 'AJUKAN') {
        if (Auth.hasPermission('proker:approve')) {
          actionsHtml = `
            <button type="button" onclick="App.setujuiPaguProker('${p.id}')" class="px-2.5 py-1.5 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm">
              Setujui Pagu RAB
            </button>
          `;
        } else {
          actionsHtml = `<span class="px-2 py-0.5 rounded bg-amber-50 text-amber-900 text-[11px] font-semibold">Menunggu Persetujuan Ketua</span>`;
        }
      } else if (p.status === 'LPJ_SELESAI') {
        actionsHtml = `<span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 text-[11px] font-semibold">Tuntas &amp; Terarsip</span>`;
      }

      rowsHtml += `
        <tr class="border-b border-slate-200 hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3 text-xs font-bold text-slate-900">${p.divisiNama}</td>
          <td class="px-4 py-3 text-xs text-slate-900 font-medium max-w-xs truncate">${p.namaProgram}</td>
          <td class="tabular-nums px-4 py-3 text-right font-mono font-bold text-xs text-slate-900">Rp ${Number(p.rabNominal || 0).toLocaleString('id-ID')}</td>
          <td class="tabular-nums px-4 py-3 text-right font-mono font-bold text-xs text-emerald-900">Rp ${Number(p.realisasiDana || 0).toLocaleString('id-ID')}</td>
          <td class="px-4 py-3 text-center">${statusBadge}</td>
          <td class="px-4 py-3 text-right">${actionsHtml}</td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml || '<tr><td colspan="6" class="p-4 text-center text-xs text-slate-600">Belum ada program kerja pada lingkup Anda.</td></tr>';
  }

  function ajukanPencairanProker(prokerId) {
    if (!Auth.hasPermission('dana:request')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi yang berwenang mengajukan pencairan dana.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const proker = db.proker.find(p => p.id === prokerId);
    if (!proker) return;

    if (user.role === 'ketua_divisi' && proker.divisiKode !== user.divisi) {
      App.showToast(`Akses Ditolak: Anda adalah Ketua Divisi ${user.divisi}, tidak berwenang mengajukan pencairan dana proker milik ${proker.divisiNama}.`, 'error');
      return;
    }
    if (!user.isNationalExecutive && proker.tenantId !== user.tenantId) {
      App.showToast('Akses Ditolak: Program kerja ini berada di luar yurisdiksi wilayah kepengurusan Anda.', 'error');
      return;
    }

    const sisaPagu = Math.max(0, (proker.rabNominal || 0) - (proker.realisasiDana || 0));
    document.getElementById('proker-action-id').value = proker.id;
    document.getElementById('proker-action-mode').value = 'cairkan';
    document.getElementById('proker-action-title').textContent = 'Ajukan Pencairan Dana Program Kerja';
    document.getElementById('proker-action-nama').textContent = proker.namaProgram;
    document.getElementById('proker-action-info').textContent = `Pagu RAB: Rp ${proker.rabNominal.toLocaleString('id-ID')} | Sisa Pagu: Rp ${sisaPagu.toLocaleString('id-ID')}`;
    document.getElementById('proker-action-wallet-wrap').classList.remove('hidden');
    document.getElementById('proker-action-wallet').value = proker.kantongSyariah || 'INFAQ_DAKWAH';
    document.getElementById('proker-action-nominal-label').textContent = 'Nominal Permohonan Pencairan (Rp) *';
    document.getElementById('proker-action-nominal').value = sisaPagu;
    document.getElementById('proker-action-catatan-wrap').classList.remove('hidden');
    document.getElementById('proker-action-catatan').value = '';
    document.getElementById('proker-action-submit-btn').textContent = 'Ajukan BKK ke Bendahara';

    if (arguments.length > 1 && arguments[1] && typeof arguments[1] === 'object') {
      const bnd = App.util.resolveOfficerSafe('bendahara', proker.tenantId || user.tenantId);
      App.showWhatsAppRelayModal(bnd.name, bnd.roleLabel || bnd.role, bnd.phone, `Permohonan Pencairan Proker ${proker.namaProgram}`);
      return;
    }
    document.getElementById('modal-proker-action')?.classList.remove('hidden');
  }

  function unggahLpjProker(prokerId) {
    if (!Auth.hasPermission('lpj:submit')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi yang berwenang mengunggah berkas LPJ.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const proker = db.proker.find(p => p.id === prokerId);
    if (!proker) return;

    if (user.role === 'ketua_divisi' && proker.divisiKode !== user.divisi) {
      App.showToast(`Akses Ditolak: Anda adalah Ketua Divisi ${user.divisi}, tidak berwenang mengunggah LPJ proker milik ${proker.divisiNama}.`, 'error');
      return;
    }
    if (!user.isNationalExecutive && proker.tenantId !== user.tenantId) {
      App.showToast('Akses Ditolak: Program kerja ini berada di luar yurisdiksi wilayah kepengurusan Anda.', 'error');
      return;
    }

    document.getElementById('proker-action-id').value = proker.id;
    document.getElementById('proker-action-mode').value = 'lpj';
    document.getElementById('proker-action-title').textContent = 'Unggah LPJ & Rekonsiliasi Sisa Kas';
    document.getElementById('proker-action-nama').textContent = proker.namaProgram;
    document.getElementById('proker-action-info').textContent = `Pagu RAB: Rp ${proker.rabNominal.toLocaleString('id-ID')} | Realisasi Kas: Rp ${proker.realisasiDana.toLocaleString('id-ID')}`;
    document.getElementById('proker-action-wallet-wrap').classList.add('hidden');
    document.getElementById('proker-action-nominal-label').textContent = 'Sisa Kas Dikembalikan ke Bendahara (Rp, 0 jika habis) *';
    document.getElementById('proker-action-nominal').value = 0;
    document.getElementById('proker-action-catatan-wrap').classList.remove('hidden');
    document.getElementById('proker-action-catatan').value = '';
    document.getElementById('proker-action-submit-btn').textContent = 'Selesaikan LPJ & Rekonsiliasi';

    if (arguments.length > 1 && arguments[1] && typeof arguments[1] === 'object') {
      const bnd = App.util.resolveOfficerSafe('bendahara', proker.tenantId || user.tenantId);
      App.showWhatsAppRelayModal(bnd.name, bnd.roleLabel || bnd.role, bnd.phone, `Pengumpulan LPJ Proker ${proker.namaProgram}`);
      return;
    }
    document.getElementById('modal-proker-action')?.classList.remove('hidden');
  }

  function submitProkerAction() {
    const prokerId = document.getElementById('proker-action-id')?.value;
    const mode = document.getElementById('proker-action-mode')?.value;
    const nominal = parseInt(document.getElementById('proker-action-nominal')?.value || '0', 10) || 0;
    const catatan = document.getElementById('proker-action-catatan')?.value?.trim() || '';
    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const proker = db.proker.find(p => p.id === prokerId);
    if (!proker) return;

    if (mode === 'cairkan') {
      const wallet = document.getElementById('proker-action-wallet')?.value || proker.kantongSyariah || 'INFAQ_DAKWAH';
      if (nominal <= 0) {
        App.showToast('Nominal pencairan harus lebih dari Rp 0.', 'error');
        return;
      }
      if (typeof State.validateShariaExpense === 'function') {
        const check = State.validateShariaExpense(wallet, 'Pencairan Proker Divisi', proker.namaProgram);
        if (check && check.valid === false) {
          App.showToast(`Diblokir Sharia Guard: ${check.reason}`, 'error');
          return;
        }
      }

      const newVoucher = 'DRAFT-KEU-PRK-' + (db.kas.transactions.length + 1);
      const newTrx = {
        id: 'TRX-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: proker.tenantId || user.tenantId,
        prokerId: proker.id,
        tanggal: App.util.formatTanggal(),
        tipe: 'KELUAR',
        kantongSyariah: wallet,
        kategori: 'Pencairan Proker Divisi',
        nominal: nominal,
        noVoucher: newVoucher,
        noKwitansi: 'PENDING',
        keterangan: `Pencairan Proker ${proker.divisiNama}: ${proker.namaProgram}${catatan ? ' (' + catatan + ')' : ''}`,
        pihakTerkait: proker.divisiNama,
        metode: nominal > (CONFIG.CASH_BUFFER_LIMIT || 2000000) ? 'TRANSFER_BANK' : 'TUNAI',
        statusApproval: 'DRAFT',
        verifiedBendaharaBy: null,
        approvedKetuaBy: null,
        buktiUrl: '#'
      };

      db.kas.transactions.unshift(newTrx);
      proker.kantongSyariah = wallet;
      proker.status = 'PENCAIRAN_PROSES';
      // Note: proker.realisasiDana ONLY increments when linked BKK is APPROVED in approveKasKetua()

      State.saveDatabase();
      State.logAudit('PENCAIRAN_PROKER', 'Proker', prokerId, { voucher: newVoucher, wallet, nominal, divisi: user.divisi });
      App.util.syncApiSafe('requestProkerDisbursement', newTrx);

      App.closeModal('modal-proker-action');
      App.showToast(`Draf BKK ${newVoucher} dibuat! Realisasi dana bertambah setelah Dual-Approval selesai.`);
      renderProkerWorkspace();

      const targetBendahara = App.util.resolveOfficerSafe('bendahara', proker.tenantId || user.tenantId);
      const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
        `*PERMOHONAN PENCAIRAN KAS PROGRAM KERJA DIVISI*\n\n` +
        `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
        `Yth. ${targetBendahara.name} (${targetBendahara.roleLabel})\n\n` +
        `Permohonan pencairan kas program kerja baru telah diajukan:\n` +
        `• *Nomor Voucher Draf:* ${newVoucher}\n` +
        `• *Program Kerja:* ${proker.namaProgram}\n` +
        `• *Kantong Syariah:* ${wallet}\n` +
        `• *Nominal Permohonan:* Rp ${nominal.toLocaleString('id-ID')}\n` +
        `• *Pemohon:* ${user.fullName}\n\n` +
        `Mohon verifikasi kas Tahap 1 melalui Portal Pengurus SIAP APII:\n` +
        `https://apologetislamindonesia.or.id/portal/#kas\n\n` +
        `_Pesan otomatis SIAP APII Enterprise v3.1_`;

      App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel, targetBendahara.phone, msg);
      return;
    }

    // Mode LPJ
    proker.status = 'LPJ_SELESAI';
    proker.statusLpj = 'LPJ_SELESAI';
    proker.sisaDanaDikembalikan = nominal;
    if (catatan) proker.catatanLpj = catatan;

    // Auto-create BKM refund entry when unspent funds > 0
    if (nominal > 0) {
      const targetWallet = proker.kantongSyariah || 'INFAQ_DAKWAH';
      const refundVoucher = 'BKM-REF-' + (db.kas.transactions.length + 1).toString().padStart(3, '0');
      const ketum = App.util.resolveOfficerSafe('ketua', proker.tenantId || user.tenantId);
      const refundTrx = {
        id: 'TRX-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: proker.tenantId || user.tenantId,
        prokerId: proker.id,
        tanggal: App.util.formatTanggal(),
        tipe: 'MASUK',
        kantongSyariah: targetWallet,
        kategori: 'Pengembalian Sisa Kas Proker',
        nominal: nominal,
        noVoucher: refundVoucher,
        noKwitansi: 'KWT-' + refundVoucher,
        keterangan: `Pengembalian sisa dana LPJ Proker: ${proker.namaProgram}`,
        pihakTerkait: proker.divisiNama,
        metode: 'TRANSFER_BANK',
        statusApproval: 'APPROVED',
        verifiedBendaharaBy: user.fullName,
        approvedKetuaBy: ketum.name,
        buktiUrl: '#'
      };
      db.kas.transactions.unshift(refundTrx);
      const balances = db.kas.balances[proker.tenantId || user.tenantId] || db.kas.balances['DPP_PUSAT'];
      balances[targetWallet] = (balances[targetWallet] || 0) + nominal;
      proker.realisasiDana = Math.max(0, (proker.realisasiDana || 0) - nominal);
    }

    State.saveDatabase();
    State.logAudit('SUBMIT_LPJ', 'Proker', prokerId, { status: 'LPJ_SELESAI', divisi: user.divisi, sisa: nominal });
    App.util.syncApiSafe('submitDivisiLPJ', { id: prokerId, sisa: nominal, catatan });

    App.closeModal('modal-proker-action');
    App.showToast(nominal > 0
      ? `LPJ selesai & sisa Rp ${nominal.toLocaleString('id-ID')} otomatis dicatat sebagai BKM Pengembalian!`
      : 'LPJ Program Kerja berhasil diselesaikan!'
    );
    renderProkerWorkspace();

    const targetBendahara = App.util.resolveOfficerSafe('bendahara', proker.tenantId || user.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*LAPORAN PERTANGGUNGJAWABAN (LPJ) & REKONSILIASI KAS PROKER*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetBendahara.name} (${targetBendahara.roleLabel})\n\n` +
      `Divisi *${proker.divisiNama}* telah menyelesaikan LPJ program kerja:\n` +
      `• *Nama Program:* ${proker.namaProgram}\n` +
      `• *Pagu RAB:* Rp ${proker.rabNominal.toLocaleString('id-ID')}\n` +
      `• *Realisasi Bersih:* Rp ${proker.realisasiDana.toLocaleString('id-ID')}\n` +
      `• *Sisa Kas Dikembalikan:* Rp ${nominal.toLocaleString('id-ID')}\n` +
      `• *Pelapor:* ${user.fullName}\n\n` +
      `Tinjau pembukuan PSAK 409 di Portal Pengurus:\n` +
      `https://apologetislamindonesia.or.id/portal/#kas\n\n` +
      `_Pesan otomatis SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel, targetBendahara.phone, msg);
  }

  function setujuiPaguProker(prokerId) {
    if (!Auth.hasPermission('proker:approve')) {
      App.showToast('Akses ditolak: Hanya Ketua yang berwenang menyetujui pagu anggaran RAB program kerja.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const proker = db.proker.find(p => p.id === prokerId);
    if (!proker) return;

    proker.status = 'DISETUJUI';
    proker.catatanKetua = 'Pagu RAB disetujui. Silakan koordinasikan pencairan berkala.';
    State.saveDatabase();
    State.logAudit('APPROVE_PROKER_PAGU', 'Proker', prokerId, { rab: proker.rabNominal });
    App.util.syncApiSafe('approveDivisiProgram', { id: prokerId });

    App.showToast(`Pagu RAB ${proker.namaProgram} disetujui!`);
    renderProkerWorkspace();

    const officer = App.util.resolveOfficerSafe('ketua_divisi', proker.tenantId || user.tenantId, proker.divisiKode);
    const targetRole = `Ketua ${proker.divisiNama}`;

    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGESAHAN PAGU ANGGARAN PROGRAM KERJA DIVISI*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${officer.name} (${targetRole})\n\n` +
      `Ketua telah menyetujui pagu anggaran usulan program kerja divisi Anda:\n` +
      `• *Nama Program:* ${proker.namaProgram}\n` +
      `• *Pagu RAB Disetujui:* Rp ${proker.rabNominal.toLocaleString('id-ID')}\n` +
      `• *Kantong Alokasi:* ${proker.kantongSyariah || 'INFAQ_DAKWAH'}\n` +
      `• *Disahkan Oleh:* ${user.fullName}\n` +
      `• *Catatan:* ${proker.catatanKetua}\n\n` +
      `Divisi Anda kini dapat mengajukan permohonan pencairan kas bertahap:\n` +
      `https://apologetislamindonesia.or.id/portal/#proker\n\n` +
      `_Pesan otomatis SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(officer.name, targetRole, officer.phone, msg);
  }

  // Template Inspirasi Program Kerja Unggulan Berdasarkan 17 Inovasi APII (ART Pasal 16)
  const PROKER_TEMPLATES_BY_DIVISI = {
    dakwah: [
      {
        nama: 'Shelter Perlindungan & Program Kemandirian 10 Muallaf Binaan',
        latarBelakang: 'Memberikan perlindungan akidah, tempat tinggal sementara yang aman, dan modal usaha bagi muallaf yang rentan diintimidasi atau dikucilkan keluarga pasca bersyahadat.',
        targetSasaran: '10 Muallaf binaan aktif di wilayah percontohan dengan pendampingan dai tetap',
        rab: 25000000,
        kantong: 'ZAKAT'
      },
      {
        nama: 'Safari Dakwah & Dauroh Kristologi Komparatif Nasional 2026',
        latarBelakang: 'Pelatihan intensif metodologi dialog apologetika beradab dan penguatan akidah umat di wilayah kantong-kantong rawan pemurtadan.',
        targetSasaran: '500 Jamaah & 50 Kader Da\'i Muda bersertifikasi',
        rab: 18000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Bimbingan Mualaf Learning Center & Pendistribusian Al-Qur\'an Terjemah',
        latarBelakang: 'Penyediaan modul bimbingan shalat, wudhu, aqidah dasar, dan mushaf Al-Qur\'an terjemah bahasa daerah untuk muallaf pedalaman.',
        targetSasaran: '100 Muallaf baru di wilayah binaan',
        rab: 12000000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    litbang: [
      {
        nama: 'Penerbitan Buku Saku Standardisasi Argumentasi Teologi & Kristologi APII',
        latarBelakang: 'Kebutuhan standardisasi dalil shahih dan rujukan naskah kuno berbahasa Ibrani/Yunani agar dai APII memiliki rujukan ilmiah yang seragam.',
        targetSasaran: 'Cetak 1.000 eksemplar buku saku untuk seluruh dai dan pengurus DPW se-Indonesia',
        rab: 20000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Markaz Digitalisasi Manuskrip Kuno & Bibel Interlinear Apologetika',
        latarBelakang: 'Pengadaan lisensi software teks kuno dan perangkat scanner arsip untuk kurasi perpustakaan digital Maktabah APII.',
        targetSasaran: 'Database digital 200 manuskrip kuno dan referensi komparatif lintas agama',
        rab: 22000000,
        kantong: 'WAKAF'
      },
      {
        nama: 'Simposium Teologi Komparatif Nasional & Dialog Damai Antar-Tokoh',
        latarBelakang: 'Menyediakan ruang kajian akademik lintas teolog demi menjaga kerukunan beragama berbasis argumentasi ilmiah santun.',
        targetSasaran: '200 Peserta akademisi, ormas Islam, dan mahasiswa pascasarjana',
        rab: 15000000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    hukum: [
      {
        nama: 'Posko Siaga Advokasi Bantuan Hukum & Somasi Da\'i APII 24 Jam',
        latarBelakang: 'Maraknya laporan somasi pidana dan diskriminasi hukum terhadap da\'i yang berdialog ilmiah di ruang publik.',
        targetSasaran: 'Seluruh dai resmi APII yang menghadapi intimidasi hukum di 38 provinsi',
        rab: 30000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Penyuluhan Hukum Hak Konstitusi Kebebasan Beragama & Perlindungan Saksi',
        latarBelakang: 'Edukasi hak-hak hukum bagi muallaf yang mengalami perampasan hak waris, penahanan KTP, atau tekanan keluarga.',
        targetSasaran: '150 Muallaf dan kader LBH APII daerah',
        rab: 12500000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Kemitraan Strategis Advokasi dengan Komisi Fatwa MUI & Kemenag RI',
        latarBelakang: 'Penguatan payung hukum dakwah apologetika melalui koordinasi regulasi kebebasan berpendapat ilmiah.',
        targetSasaran: 'Dokumen rekomendasi kebijakan perlindungan dai apologetika nasional',
        rab: 10000000,
        kantong: 'AMIL_OPERASIONAL'
      }
    ],
    humas: [
      {
        nama: 'Media Center Hub & Siaran Pers Tabayyun Nasional APII',
        latarBelakang: 'Penyediaan ruang komunikasi cepat bagi jurnalis dan media nasional guna meluruskan framing berita yang menyudutkan dakwah Islam.',
        targetSasaran: '50 Wartawan media cetak/online dan rilis berkala 2x per bulan',
        rab: 14000000,
        kantong: 'AMIL_OPERASIONAL'
      },
      {
        nama: 'Silaturahmi Akbar Ormas Islam & Majelis Ulama se-Indonesia',
        latarBelakang: 'Mempererat ukhuwah islamiyah dan kolaborasi dakwah lapangan bersama ormas-ormas Islam arus utama.',
        targetSasaran: 'Pimpinan 25 Ormas Islam dan lembaga dakwah mitra',
        rab: 16000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Penerbitan Buletin Warta Dakwah APII Cetak & E-Magazine Bulanan',
        latarBelakang: 'Publikasi capaian advokasi, profil muallaf inspiratif, dan jadwal safari dakwah kepada jamaah donatur.',
        targetSasaran: '3.000 Pembaca digital dan 1.000 eksemplar cetak ke masjid mitra',
        rab: 8000000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    sosmed: [
      {
        nama: 'Radar Tabayyun Cyber Counter-Framing & Live Multi-Platform Broadcasting',
        latarBelakang: 'Monitoring 24 jam terhadap video potongan dakwah yang dipelintir akun provokatif serta kontra-narasi terstruktur dengan adab islami.',
        targetSasaran: 'Jangkauan warganet 1.000.000 viewers di YouTube, TikTok, dan Instagram',
        rab: 18000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Upgrade Perlengkapan Studio Multimedia Podcast & Siaran Langsung 4K',
        latarBelakang: 'Kebutuhan kamera broadcast, audio mixer, dan pencahayaan studio untuk menjamin kualitas tayangan dialog komparatif berstandar tinggi.',
        targetSasaran: 'Studio pusat APII dengan kapasitas siaran langsung harian',
        rab: 35000000,
        kantong: 'WAKAF'
      },
      {
        nama: 'Kampanye Literasi Digital: Etika Dialog Agama di Media Sosial',
        latarBelakang: 'Edukasi netizen muslim agar tidak mudah terpancing emosi dan selalu mengedepankan dalil shahih serta akhlak mulia.',
        targetSasaran: 'Konten mikro-animasi berseri 30 episode',
        rab: 9500000,
        kantong: 'INFAQ_DAKWAH'
      }
    ],
    umum: [
      {
        nama: 'Standardisasi & Digitalisasi QR Tagging 100 Inventaris Aset Fisik',
        latarBelakang: 'Pencatatan barcode QR logam anti-rusak untuk seluruh perlengkapan dakwah (sound system, genset, kamera, mobil) demi akuntabilitas.',
        targetSasaran: '100 Unit aset operasional kantor pusat dan DPW Jabodetabek',
        rab: 7500000,
        kantong: 'AMIL_OPERASIONAL'
      },
      {
        nama: 'Pengadaan Paket Sound System Portable Outdoor & Genset Dakwah Pelosok',
        latarBelakang: 'Dukungan fasilitas audio bagi tim safari dakwah di daerah pelosok yang sering mengalami kendala pemadaman listrik.',
        targetSasaran: '2 Set Sound System Wireless 500W dan 1 unit Genset Silent 3 KVA',
        rab: 24000000,
        kantong: 'WAKAF'
      },
      {
        nama: 'Perawatan Berkala & Peremajaan Mobil Operasional Dakwah (HiAce APII)',
        latarBelakang: 'Servis rutin mesin, perpanjangan pajak/STNK, dan penggantian ban mobil operasional yang menempuh rute dakwah antarkota.',
        targetSasaran: '1 Unit Mobil Dakwah APII siap operasional 100%',
        rab: 12000000,
        kantong: 'AMIL_OPERASIONAL'
      }
    ],
    bisnis: [
      {
        nama: 'Inkubasi Wirausaha Mandiri Muallaf Preneur (Batch 1)',
        latarBelakang: 'Bantuan modal bergulir syariah dan pendampingan bisnis rintisan bagi muallaf yang kehilangan mata pencaharian setelah masuk Islam.',
        targetSasaran: '10 Pelaku UMKM Muallaf terbina dengan modal produktif',
        rab: 30000000,
        kantong: 'ZAKAT'
      },
      {
        nama: 'Produksi Merchandise Resmi Dakwah APII (Kemeja, Rompi, Buku, Atribut)',
        latarBelakang: 'Membangun sumber pendapatan mandiri (self-financing) yayasan melalui penjualan atribut resmi organisasi.',
        targetSasaran: '500 Pcs merchandise berkualitas tinggi',
        rab: 15000000,
        kantong: 'INFAQ_DAKWAH'
      },
      {
        nama: 'Pelatihan Vokasi Digital & Sertifikasi Keterampilan Kerja Kader Muda',
        latarBelakang: 'Meningkatkan daya saing ekonomi anggota binaan melalui kursus desain grafis, video editing, dan digital marketing.',
        targetSasaran: '30 Pemuda muslim binaan APII',
        rab: 10500000,
        kantong: 'INFAQ_DAKWAH'
      }
    ]
  };

  // Helper konversi angka rupiah ke terbilang bahasa Indonesia
  function angkaTerbilang(angka) {
    const bilangan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    let n = Math.abs(parseInt(angka, 10));
    if (isNaN(n) || n === 0) return 'Nol Rupiah';

    function terbilangHelper(num) {
      if (num < 12) return bilangan[num];
      if (num < 20) return terbilangHelper(num - 10) + ' Belas';
      if (num < 100) return terbilangHelper(Math.floor(num / 10)) + ' Puluh ' + terbilangHelper(num % 10);
      if (num < 200) return 'Seratus ' + terbilangHelper(num - 100);
      if (num < 1000) return terbilangHelper(Math.floor(num / 100)) + ' Ratus ' + terbilangHelper(num % 100);
      if (num < 2000) return 'Seribu ' + terbilangHelper(num - 1000);
      if (num < 1000000) return terbilangHelper(Math.floor(num / 1000)) + ' Ribu ' + terbilangHelper(num % 1000);
      if (num < 1000000000) return terbilangHelper(Math.floor(num / 1000000)) + ' Juta ' + terbilangHelper(num % 1000000);
      if (num < 1000000000000) return terbilangHelper(Math.floor(num / 1000000000)) + ' Miliar ' + terbilangHelper(num % 1000000000);
      return 'Lebih dari Satu Triliun';
    }

    const res = terbilangHelper(n).replace(/\s+/g, ' ').trim();
    return res + ' Rupiah';
  }

  function renderProkerChips(divCode) {
    const container = document.getElementById('proker-form-chips-container');
    if (!container) return;

    const templates = PROKER_TEMPLATES_BY_DIVISI[divCode] || PROKER_TEMPLATES_BY_DIVISI['dakwah'] || [];
    container.innerHTML = templates.map((t, idx) => {
      return `
        <button type="button" onclick="App.applyProkerTemplate('${divCode}', ${idx})" class="px-2.5 py-1 rounded-lg bg-teal-100/70 hover:bg-teal-200 text-teal-950 text-[11px] font-semibold text-left transition-all border border-teal-300/60 flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[14px] text-teal-800">bookmark_add</span>
          <span>${t.nama.length > 45 ? t.nama.substring(0, 42) + '...' : t.nama}</span>
        </button>
      `;
    }).join('');
  }

  function applyProkerTemplate(divCode, index) {
    const templates = PROKER_TEMPLATES_BY_DIVISI[divCode] || PROKER_TEMPLATES_BY_DIVISI['dakwah'] || [];
    const t = templates[index];
    if (!t) return;

    const elNama = document.getElementById('proker-form-nama');
    const elLatar = document.getElementById('proker-form-latar-belakang');
    const elTarget = document.getElementById('proker-form-target');
    const elKantong = document.getElementById('proker-form-kantong');

    if (elNama) elNama.value = t.nama;
    if (elLatar) elLatar.value = t.latarBelakang;
    if (elTarget) elTarget.value = t.targetSasaran;
    if (elKantong && t.kantong) elKantong.value = t.kantong;

    setProkerRabChip(t.rab);
    App.showToast('Template program kerja diterapkan!');
  }

  function setProkerRabChip(amount) {
    const elRab = document.getElementById('proker-form-rab');
    const num = parseInt(amount, 10) || 0;
    if (elRab) {
      elRab.value = num.toLocaleString('id-ID');
    }
    updateRabPreview(num);
  }

  function onProkerRabInput(val) {
    const raw = String(val).replace(/\D/g, '');
    const num = parseInt(raw, 10) || 0;
    const elRab = document.getElementById('proker-form-rab');
    if (elRab) {
      elRab.value = num ? num.toLocaleString('id-ID') : '';
    }
    updateRabPreview(num);
  }

  function updateRabPreview(num) {
    const elPreview = document.getElementById('proker-form-rab-preview');
    const elTerbilang = document.getElementById('proker-form-rab-terbilang');
    if (elPreview) elPreview.textContent = 'Rp ' + (num || 0).toLocaleString('id-ID');
    if (elTerbilang) elTerbilang.textContent = 'Terbilang: ' + angkaTerbilang(num);
  }

  function onProkerDivisiChange(divCode) {
    renderProkerChips(divCode);
  }

  function openTambahProkerModal() {
    if (!Auth.hasPermission('proker:compose')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi atau Pimpinan yang berwenang mengusulkan program kerja divisi.', 'error');
      return;
    }

    const modal = document.getElementById('modal-tambah-proker');
    if (!modal) return;

    const user = Auth.getCurrentUser();
    const selectDiv = document.getElementById('proker-form-divisi-select');
    const lockedDiv = document.getElementById('proker-form-divisi-locked');
    const lockedDivNama = document.getElementById('proker-form-divisi-nama');
    const elPengusul = document.getElementById('proker-form-pengusul');
    const elTanggal = document.getElementById('proker-form-tanggal');

    let activeDivCode = 'dakwah';

    if (user.role === 'ketua_divisi') {
      activeDivCode = user.divisi || 'dakwah';
      const divObj = CONFIG.DIVISIONS.find(d => d.code === activeDivCode) || CONFIG.DIVISIONS[0];
      if (selectDiv) selectDiv.classList.add('hidden');
      if (lockedDiv) lockedDiv.classList.remove('hidden');
      if (lockedDivNama) lockedDivNama.textContent = divObj.name;
    } else {
      // Superadmin / Ketua: Bisa memilih divisi tujuan
      if (selectDiv) {
        selectDiv.classList.remove('hidden');
        selectDiv.innerHTML = CONFIG.DIVISIONS.map(d =>
          `<option value="${d.code}">${d.label}</option>`
        ).join('');
        activeDivCode = selectDiv.value || 'dakwah';
      }
      if (lockedDiv) lockedDiv.classList.add('hidden');
    }

    if (elPengusul) {
      const tenantLabel = user.tenantId === 'DPP_PUSAT' ? 'DPP APII Pusat' : (user.tenantId || 'DPW');
      elPengusul.value = `${user.fullName} (${user.role.toUpperCase()} • ${tenantLabel})`;
    }

    // Default target tanggal pelaksanaan 14 hari dari sekarang
    if (elTanggal) {
      const d = new Date(Date.now() + 14 * 86400000);
      elTanggal.value = App.util.formatTanggal(d);
    }

    // Reset Form Fields
    const elNama = document.getElementById('proker-form-nama');
    const elLatar = document.getElementById('proker-form-latar-belakang');
    const elTarget = document.getElementById('proker-form-target');
    const elDrive = document.getElementById('proker-form-drive-url');

    if (elNama) elNama.value = '';
    if (elLatar) elLatar.value = '';
    if (elTarget) elTarget.value = '';
    if (elDrive) elDrive.value = '';

    setProkerRabChip(15000000);
    renderProkerChips(activeDivCode);

    modal.classList.remove('hidden');
  }

  function closeTambahProkerModal() {
    const modal = document.getElementById('modal-tambah-proker');
    if (modal) modal.classList.add('hidden');
  }

  function submitTambahProkerModal() {
    if (!Auth.hasPermission('proker:compose')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi yang berwenang mengusulkan program kerja divisi.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    let activeDivCode = user.divisi || 'dakwah';
    if (user.role !== 'ketua_divisi') {
      const selectDiv = document.getElementById('proker-form-divisi-select');
      if (selectDiv) activeDivCode = selectDiv.value;
    }

    const divDef = CONFIG.DIVISIONS.find(d => d.code === activeDivCode) || CONFIG.DIVISIONS[0];
    const nama = document.getElementById('proker-form-nama')?.value?.trim();
    const latar = document.getElementById('proker-form-latar-belakang')?.value?.trim();
    const target = document.getElementById('proker-form-target')?.value?.trim();
    const rabStr = document.getElementById('proker-form-rab')?.value?.trim() || '';
    const rab = parseInt(rabStr.replace(/\D/g, ''), 10) || 0;
    const kantong = document.getElementById('proker-form-kantong')?.value || 'INFAQ_DAKWAH';
    const tanggal = document.getElementById('proker-form-tanggal')?.value?.trim() || App.util.formatTanggal();
    const driveUrl = document.getElementById('proker-form-drive-url')?.value?.trim() || '#';

    if (!nama) {
      App.showToast('Harap isi nama program kerja.', 'error');
      document.getElementById('proker-form-nama')?.focus();
      return;
    }

    if (!latar) {
      App.showToast('Harap jelaskan latar belakang & urgensi program.', 'error');
      document.getElementById('proker-form-latar-belakang')?.focus();
      return;
    }

    if (!target) {
      App.showToast('Harap tentukan target sasaran / KPI program.', 'error');
      document.getElementById('proker-form-target')?.focus();
      return;
    }

    if (rab <= 0) {
      App.showToast('Pagu anggaran RAB harus lebih dari Rp 0.', 'error');
      document.getElementById('proker-form-rab')?.focus();
      return;
    }

    const db = State.getDb();
    const newProker = {
      id: 'PRK-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: user.tenantId,
      divisiKode: divDef.code,
      divisiNama: divDef.name,
      namaProgram: nama,
      latarBelakang: latar,
      targetSasaran: target,
      rabNominal: rab,
      kantongSyariah: kantong,
      realisasiDana: 0,
      tglPelaksanaan: tanggal,
      status: 'AJUKAN',
      catatanKetua: 'Menunggu telaah dan otorisasi pagu oleh Ketua.',
      lpjDriveUrl: driveUrl,
      statusLpj: 'BELUM_MULAI',
      createdBy: `${user.fullName} (${divDef.name})`,
      createdAt: App.util.formatWaktu()
    };

    db.proker.unshift(newProker);
    State.saveDatabase();
    State.logAudit('SUBMIT_PROKER', 'Proker', newProker.id, {
      nama: nama,
      rab: rab,
      divisi: divDef.code,
      kantong: kantong
    });

    closeTambahProkerModal();
    App.showToast(`Proposal program kerja ${divDef.name} berhasil diajukan!`);
    renderProkerWorkspace();

    // Trigger Smart WhatsApp Relay Modal ke Ketua
    const targetPejabat = App.util.resolveOfficerSafe('ketua', user.tenantId);

    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*NOTIFIKASI USULAN PROGRAM KERJA DIVISI BARU*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel || targetPejabat.role})\n\n` +
      `Divisi *${divDef.name}* telah mengajukan proposal program kerja baru yang memerlukan otorisasi pagu anggaran Anda:\n` +
      `• *Nama Program:* ${newProker.namaProgram}\n` +
      `• *Usulan Pagu RAB:* Rp ${newProker.rabNominal.toLocaleString('id-ID')}\n` +
      `• *Rekomendasi Kantong:* ${newProker.kantongSyariah}\n` +
      `• *Target Sasaran:* ${newProker.targetSasaran}\n` +
      `• *Target Pelaksanaan:* ${newProker.tglPelaksanaan}\n` +
      `• *Pengusul:* ${newProker.createdBy}\n\n` +
      `Mohon telaah dan berikan persetujuan pagu melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#proker\n\n` +
      `_Pesan otomatis SIAP APII Enterprise_`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel || targetPejabat.role, targetPejabat.phone, msg);
  }

  return {
    render: renderProkerWorkspace,
    ajukanPencairanProker,
    unggahLpjProker,
    submitProkerAction,
    setujuiPaguProker,
    openTambahProkerModal,
    closeTambahProkerModal,
    submitTambahProkerModal,
    onProkerDivisiChange,
    applyProkerTemplate,
    setProkerRabChip,
    onProkerRabInput
  };
})();
