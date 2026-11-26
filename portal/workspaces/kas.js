/**
 * SIAP APII Enterprise - Workspace 4: Kas Syar'i (4 Kantong, Dual-Approval, Cash Buffer Guard & Simulator)
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.kas = (() => {
  function renderKasWorkspace() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const tenantId = user.tenantId;
    const balances = db.kas.balances[tenantId] || db.kas.balances['DPP_PUSAT'] || {};

    const elOps = document.getElementById('kas-balance-ops');
    const elZakat = document.getElementById('kas-balance-zakat');
    const elInfaq = document.getElementById('kas-balance-infaq');
    const elWakaf = document.getElementById('kas-balance-wakaf');

    const opsBal = Number(balances.AMIL_OPERASIONAL || 0);
    if (elOps) elOps.textContent = 'Rp ' + opsBal.toLocaleString('id-ID');
    if (elZakat) elZakat.textContent = 'Rp ' + Number(balances.ZAKAT || 0).toLocaleString('id-ID');
    if (elInfaq) elInfaq.textContent = 'Rp ' + Number(balances.INFAQ_DAKWAH || 0).toLocaleString('id-ID');
    if (elWakaf) elWakaf.textContent = 'Rp ' + Number(balances.WAKAF || 0).toLocaleString('id-ID');

    // Cash Buffer Limit Banner (Rp 2.000.000)
    const bufferBanner = document.getElementById('kas-cash-buffer-banner');
    if (bufferBanner) {
      const limit = CONFIG.CASH_BUFFER_LIMIT || 2000000;
      bufferBanner.classList.remove('hidden');
      if (opsBal < limit) {
        bufferBanner.className = 'p-3.5 rounded-lg border border-red-300 bg-red-50 text-red-900 text-xs flex items-center gap-2.5';
        bufferBanner.innerHTML = `<span class="material-symbols-outlined text-[18px] text-red-700 shrink-0">warning</span><span><strong>PERINGATAN CASH BUFFER:</strong> Saldo Kas Operasional (<span class="tabular-nums font-bold">Rp ${opsBal.toLocaleString('id-ID')}</span>) berada di bawah batas aman <span class="tabular-nums font-bold">Rp ${limit.toLocaleString('id-ID')}</span>. Pengeluaran operasional baru memerlukan persetujuan ekstra.</span>`;
      } else {
        bufferBanner.className = 'p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-950 text-xs flex items-center gap-2.5';
        bufferBanner.innerHTML = `<span class="material-symbols-outlined text-[18px] text-emerald-800 shrink-0">verified_user</span><span><strong>Cash Buffer Aman:</strong> Saldo Kas Operasional (<span class="tabular-nums font-bold">Rp ${opsBal.toLocaleString('id-ID')}</span>) memenuhi cadangan minimum <span class="tabular-nums font-bold">Rp ${limit.toLocaleString('id-ID')}</span>. Penjagaan 4 Kantong Syar'i aktif.</span>`;
      }
    }

    // Gating Tombol Kas Berdasarkan Kewenangan Bendahara
    const canRecordBkm = Auth.hasPermission('kas:record_bkm');
    const canSubmitBkk = Auth.hasPermission('kas:submit_bkk');
    const canSimulate = Auth.hasPermission('simulator:run');
    const canClose = Auth.hasPermission('keuangan:closing');
    const canVerifyDual = Auth.hasPermission('kas:verify_dual');
    const canApproveDual = Auth.hasPermission('kas:approve_dual');

    const btnBkm = document.getElementById('btn-tambah-bkm');
    const btnBkk = document.getElementById('btn-tambah-bkk');
    const btnSim = document.getElementById('btn-kas-simulator');
    const btnClose = document.getElementById('btn-kas-closing');

    if (btnBkm) btnBkm.classList.toggle('hidden', !canRecordBkm);
    if (btnBkk) btnBkk.classList.toggle('hidden', !canSubmitBkk);
    if (btnSim) btnSim.classList.toggle('hidden', !canSimulate);
    if (btnClose) btnClose.classList.toggle('hidden', !canClose);

    const kasNotice = document.getElementById('kas-role-notice');
    const kasNoticeText = document.getElementById('kas-role-notice-text');
    if (kasNotice && kasNoticeText) {
      if (user.role === 'ketua') {
        kasNotice.classList.remove('hidden');
        kasNoticeText.innerHTML = '<strong>Mode Otorisasi Pimpinan Eksekutif (Dual-Approval Tahap 2):</strong> Pencatatan BKM dan Pengajuan BKK adalah wewenang eksklusif <strong>Bendahara Umum / Bendahara DPW</strong> (PRD Bab 2.2). Kewenangan Anda adalah memeriksa dan memberikan pengesahan pengeluaran kas (Tahap 2) sebelum dana dicairkan.';
      } else if (user.isPembinaReadOnly || user.isPengawasReadOnly) {
        kasNotice.classList.remove('hidden');
        kasNoticeText.innerHTML = '<strong>Mode Tinjauan &amp; Forensic Audit (Read-Only):</strong> Pemantauan saldo 4 kantong syar\'i, inspeksi bukti nota kwitansi, dan rekonsiliasi bulanan PSAK 409 tanpa kewenangan mutasi kas.';
      } else {
        kasNotice.classList.add('hidden');
      }
    }

    const tbody = document.getElementById('kas-table-body');
    if (!tbody) return;

    let rowsHtml = '';
    const visibleTrx = db.kas.transactions.filter(t => App.util.isScopedRecordVisible(t.tenantId));
    visibleTrx.forEach(t => {
      let approvalBadge = '';
      if (t.statusApproval === 'APPROVED') {
        approvalBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">LUNAS / DISETUJUI</span>';
      } else if (t.statusApproval === 'VERIFIKASI_BENDAHARA') {
        approvalBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">TAHAP 1: BENDAHARA OK</span>';
      } else {
        approvalBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">DRAF PENGAJUAN</span>';
      }

      let actionsHtml = '';
      if (t.statusApproval === 'APPROVED') {
        actionsHtml = `
          <button type="button" onclick="App.openKwitansiModal('${t.id}')" class="px-2.5 py-1.5 rounded bg-slate-200 hover:bg-slate-300 text-xs font-semibold text-slate-900">
            Cetak Kwitansi Dual-Slip
          </button>
        `;
      } else if (t.statusApproval === 'VERIFIKASI_BENDAHARA') {
        if (canApproveDual) {
          actionsHtml = `
            <button type="button" onclick="App.approveKasKetua('${t.id}')" class="px-2.5 py-1.5 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm">
              Sahkan Kas (Ketua)
            </button>
          `;
        } else {
          actionsHtml = `<span class="px-2 py-1 text-[11px] text-amber-800 font-semibold italic">Menunggu Otorisasi Ketua</span>`;
        }
      } else if (t.statusApproval === 'DRAFT') {
        if (canVerifyDual) {
          actionsHtml = `
            <button type="button" onclick="App.verifyKasBendahara('${t.id}')" class="px-2.5 py-1.5 rounded bg-blue-800 text-white font-bold text-xs hover:bg-blue-900 shadow-sm">
              Verifikasi Bendahara
            </button>
          `;
        } else {
          actionsHtml = `<span class="px-2 py-1 text-[11px] text-blue-800 font-semibold italic">Menunggu Verifikasi Bendahara</span>`;
        }
      }

      rowsHtml += `
        <tr class="border-b border-slate-200 hover:bg-slate-50 transition-colors">
          <td class="tabular-nums px-4 py-3 text-xs text-slate-600">${App.util.formatTanggalDisplay(t.tanggal)}</td>
          <td class="tabular-nums px-4 py-3 font-mono font-bold text-xs text-slate-900">${t.noVoucher}</td>
          <td class="px-4 py-3 text-xs text-slate-900 font-medium max-w-xs truncate">${t.keterangan}</td>
          <td class="px-4 py-3 text-xs font-semibold text-slate-800">${t.kantongSyariah}</td>
          <td class="tabular-nums px-4 py-3 text-right font-mono font-bold text-xs ${t.tipe === 'MASUK' ? 'text-emerald-800' : 'text-red-700'}">
            ${t.tipe === 'MASUK' ? '+' : '-'} Rp ${Number(t.nominal || 0).toLocaleString('id-ID')}
          </td>
          <td class="px-4 py-3 text-center">${approvalBadge}</td>
          <td class="px-4 py-3 text-right">${actionsHtml}</td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml || '<tr><td colspan="7" class="p-4 text-center text-xs text-slate-600">Belum ada transaksi kas pada wilayah ini.</td></tr>';
  }

  function openKasFormModal(mode) {
    const modal = document.getElementById('modal-kas-form');
    if (!modal) return;
    const isOut = mode === 'OUT';
    document.getElementById('kas-form-type').value = isOut ? 'OUT' : 'IN';
    document.getElementById('kas-form-title').textContent = isOut
      ? 'Ajukan Bukti Kas Keluar (BKK Dual-Approval)'
      : 'Catat Bukti Kas Masuk (BKM)';
    const header = document.getElementById('kas-form-header');
    if (header) {
      header.className = isOut
        ? 'p-4 bg-red-800 text-white flex items-center justify-between'
        : 'p-4 bg-[#064E3B] text-white flex items-center justify-between';
    }
    const walletEl = document.getElementById('kas-form-wallet');
    const katEl = document.getElementById('kas-form-kategori');
    const nomEl = document.getElementById('kas-form-nominal');
    const ketEl = document.getElementById('kas-form-keterangan');
    const chkEl = document.getElementById('kas-form-buffer-confirm');
    if (walletEl) walletEl.value = isOut ? 'AMIL_OPERASIONAL' : 'INFAQ_DAKWAH';
    if (katEl) katEl.value = isOut ? 'Operasional Dakwah' : 'Infaq Dakwah';
    if (nomEl) nomEl.value = isOut ? '1500000' : '5000000';
    if (ketEl) ketEl.value = '';
    if (chkEl) chkEl.checked = false;

    evaluateKasFormGuards();
    modal.classList.remove('hidden');
  }

  function openTambahBkmModal() {
    if (!Auth.hasPermission('kas:record_bkm')) {
      App.showToast('Akses ditolak: Hanya Bendahara Umum / DPW yang berwenang mencatat kas masuk (BKM).', 'error');
      return;
    }
    openKasFormModal('IN');
  }

  function openTambahBkkModal(directData = null) {
    if (!Auth.hasPermission('kas:submit_bkk')) {
      App.showToast('Akses ditolak: Hanya Bendahara Umum / DPW yang berwenang mengajukan kas keluar (BKK).', 'error');
      return;
    }
    openKasFormModal('OUT');
    if (directData && typeof directData === 'object' && directData.nominal > 0) {
      const user = Auth.getCurrentUser();
      const target = App.util.resolveOfficerSafe('bendahara', user.tenantId);
      App.showWhatsAppRelayModal(target.name, target.roleLabel || target.role, target.phone, `Draf BKK Rp ${Number(directData.nominal).toLocaleString('id-ID')}: ${directData.keterangan || ''}`);
    }
  }

  function evaluateKasFormGuards() {
    const mode = document.getElementById('kas-form-type')?.value || 'IN';
    const wallet = document.getElementById('kas-form-wallet')?.value || 'AMIL_OPERASIONAL';
    const kategori = document.getElementById('kas-form-kategori')?.value || '';
    const keterangan = document.getElementById('kas-form-keterangan')?.value || '';
    const nominal = parseInt(document.getElementById('kas-form-nominal')?.value || '0', 10) || 0;

    const shariaEl = document.getElementById('kas-form-sharia-alert');
    const bufferEl = document.getElementById('kas-form-buffer-alert');
    const bufferTextEl = document.getElementById('kas-form-buffer-text');
    const submitBtn = document.getElementById('kas-form-submit-btn');

    let shariaBlocked = false;
    if (mode === 'OUT' && typeof State.validateShariaExpense === 'function') {
      const check = State.validateShariaExpense(wallet, kategori, keterangan);
      if (check && check.valid === false) {
        shariaBlocked = true;
        if (shariaEl) {
          shariaEl.classList.remove('hidden');
          shariaEl.textContent = `GUARD SYARIAH: ${check.reason || 'Pengeluaran tidak sesuai peruntukan akad kantong syariah ini.'}`;
        }
      } else if (shariaEl) {
        shariaEl.classList.add('hidden');
      }
    } else if (shariaEl) {
      shariaEl.classList.add('hidden');
    }

    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const balances = db.kas.balances[user.tenantId] || db.kas.balances['DPP_PUSAT'] || {};
    const limit = CONFIG.CASH_BUFFER_LIMIT || 2000000;
    const opsAfter = Number(balances.AMIL_OPERASIONAL || 0) - nominal;
    const needsBufferConfirm = mode === 'OUT' && ((wallet === 'AMIL_OPERASIONAL' && opsAfter < limit) || nominal > limit);

    if (bufferEl) {
      if (needsBufferConfirm) {
        bufferEl.classList.remove('hidden');
        if (bufferTextEl) {
          bufferTextEl.textContent = opsAfter < limit && wallet === 'AMIL_OPERASIONAL'
            ? `Peringatan Cash Buffer: Setelah pengeluaran Rp ${nominal.toLocaleString('id-ID')}, sisa Kas Operasional menjadi Rp ${Math.max(0, opsAfter).toLocaleString('id-ID')} (di bawah batas Rp ${limit.toLocaleString('id-ID')}).`
            : `Peringatan Cash Buffer: Pengeluaran Rp ${nominal.toLocaleString('id-ID')} melebihi batas tunai kasir Rp ${limit.toLocaleString('id-ID')} dan wajib menggunakan Transfer Bank Syariah.`;
        }
      } else {
        bufferEl.classList.add('hidden');
      }
    }

    if (submitBtn) {
      submitBtn.disabled = shariaBlocked;
      submitBtn.classList.toggle('opacity-40', shariaBlocked);
      submitBtn.classList.toggle('cursor-not-allowed', shariaBlocked);
    }
    return { shariaBlocked, needsBufferConfirm };
  }

  function submitKasForm() {
    const mode = document.getElementById('kas-form-type')?.value || 'IN';
    const wallet = document.getElementById('kas-form-wallet')?.value || 'INFAQ_DAKWAH';
    const kategori = document.getElementById('kas-form-kategori')?.value?.trim() || 'Umum';
    const keterangan = document.getElementById('kas-form-keterangan')?.value?.trim();
    const nominal = parseInt(document.getElementById('kas-form-nominal')?.value || '0', 10) || 0;

    if (!nominal || nominal <= 0 || !keterangan) {
      App.showToast('Nominal dan uraian transaksi wajib diisi dengan benar.', 'error');
      return;
    }

    const guards = evaluateKasFormGuards();
    if (guards.shariaBlocked) {
      App.showToast('Transaksi diblokir oleh Sharia Wallet Guard.', 'error');
      return;
    }
    if (guards.needsBufferConfirm && !document.getElementById('kas-form-buffer-confirm')?.checked) {
      App.showToast('Centang konfirmasi peringatan Cash Buffer sebelum melanjutkan.', 'warning');
      return;
    }

    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const balances = db.kas.balances[user.tenantId] || db.kas.balances['DPP_PUSAT'];
    const limit = CONFIG.CASH_BUFFER_LIMIT || 2000000;

    if (mode === 'IN') {
      if (!Auth.hasPermission('kas:record_bkm')) return;
      const newVoucher = 'BKM-202611-' + (db.kas.transactions.length + 1).toString().padStart(3, '0');
      const ketum = App.util.resolveOfficerSafe('ketua', user.tenantId);
      const newTrx = {
        id: 'TRX-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: user.tenantId,
        tanggal: App.util.formatTanggal(),
        tipe: 'MASUK',
        kantongSyariah: wallet,
        kategori: kategori,
        nominal: nominal,
        noVoucher: newVoucher,
        noKwitansi: 'KWT-' + newVoucher,
        keterangan: keterangan,
        pihakTerkait: 'Jamaah / Donatur',
        metode: 'TRANSFER_BANK',
        statusApproval: 'APPROVED',
        verifiedBendaharaBy: user.fullName,
        approvedKetuaBy: ketum.name,
        buktiUrl: '#'
      };
      db.kas.transactions.unshift(newTrx);
      balances[wallet] = (balances[wallet] || 0) + nominal;
      State.saveDatabase();
      State.logAudit('RECORD_BKM', 'Keuangan', newTrx.id, { voucher: newVoucher, wallet, nominal });
      App.util.syncApiSafe('saveKasMasuk', newTrx);

      App.closeModal('modal-kas-form');
      App.showToast(`Kas masuk Rp ${nominal.toLocaleString('id-ID')} (${wallet}) berhasil dicatat!`);
      renderKasWorkspace();
      return;
    }

    // Mode OUT (BKK)
    if (!Auth.hasPermission('kas:submit_bkk')) return;
    if ((balances[wallet] || 0) < nominal) {
      App.showToast(`Saldo kantong ${wallet} tidak mencukupi (tersedia Rp ${(balances[wallet] || 0).toLocaleString('id-ID')}).`, 'error');
      return;
    }

    const newVoucher = 'DRAFT-KEU-' + (db.kas.transactions.length + 1).toString().padStart(3, '0');
    const newTrx = {
      id: 'TRX-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: user.tenantId,
      tanggal: App.util.formatTanggal(),
      tipe: 'KELUAR',
      kantongSyariah: wallet,
      kategori: kategori,
      nominal: nominal,
      noVoucher: newVoucher,
      noKwitansi: 'PENDING',
      keterangan: keterangan,
      pihakTerkait: 'Divisi Pelaksana',
      metode: nominal > limit ? 'TRANSFER_BANK' : 'TUNAI',
      statusApproval: 'DRAFT',
      verifiedBendaharaBy: null,
      approvedKetuaBy: null,
      buktiUrl: '#'
    };

    db.kas.transactions.unshift(newTrx);
    State.saveDatabase();
    State.logAudit('SUBMIT_BKK_DRAFT', 'Keuangan', newTrx.id, { voucher: newVoucher, wallet, nominal });
    App.util.syncApiSafe('ajukanKasKeluar', newTrx);

    App.closeModal('modal-kas-form');
    App.showToast(`Pengajuan kas keluar ${newVoucher} dicatat. Menunggu verifikasi Tahap 1 Bendahara.`);
    renderKasWorkspace();

    const bendaharaPejabat = App.util.resolveOfficerSafe('bendahara', user.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PERMOHONAN DUAL-APPROVAL KAS KELUAR TAHAP 1*\n\n` +
      `Kepada Yth: ${bendaharaPejabat.name} (${bendaharaPejabat.roleLabel})\n\n` +
      `Pengajuan kas keluar baru membutuhkan verifikasi Anda:\n` +
      `• *Kode Draf:* ${newVoucher}\n` +
      `• *Kantong Syariah:* ${wallet}\n` +
      `• *Nominal:* Rp ${nominal.toLocaleString('id-ID')}\n` +
      `• *Uraian:* ${newTrx.keterangan}\n` +
      `• *Pemohon:* ${user.fullName}\n\n` +
      `Silakan verifikasi melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#kas`;

    App.showWhatsAppRelayModal(bendaharaPejabat.name, bendaharaPejabat.roleLabel, bendaharaPejabat.phone, msg);
  }

  function verifyKasBendahara(trxId) {
    if (!Auth.hasPermission('kas:verify_dual')) {
      App.showToast('Akses ditolak: Hanya Bendahara yang berwenang melakukan Verifikasi Kas Tahap 1.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const trx = db.kas.transactions.find(t => t.id === trxId);
    if (!trx) return;

    trx.statusApproval = 'VERIFIKASI_BENDAHARA';
    trx.verifiedBendaharaBy = user.fullName;
    State.saveDatabase();
    State.logAudit('VERIFY_KAS_BENDAHARA', 'Keuangan', trxId, { voucher: trx.noVoucher });
    App.util.syncApiSafe('verifyKasBendahara', { id: trxId, verifiedBy: user.fullName });

    App.showToast(`Kas ${trx.noVoucher} lolos verifikasi Bendahara! Menunggu otorisasi Ketua.`);
    renderKasWorkspace();

    const ketumPejabat = App.util.resolveOfficerSafe('ketua', trx.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*DUAL-APPROVAL KAS KELUAR TAHAP 2 (KETUA)*\n\n` +
      `Yth. ${ketumPejabat.name} (${ketumPejabat.roleLabel})\n\n` +
      `Bendahara telah memverifikasi pengeluaran kas:\n` +
      `• *Kode Voucher:* ${trx.noVoucher}\n` +
      `• *Kantong:* ${trx.kantongSyariah}\n` +
      `• *Nominal:* Rp ${trx.nominal.toLocaleString('id-ID')}\n` +
      `• *Uraian:* ${trx.keterangan}\n\n` +
      `Mohon otorisasi akhir pencairan dana:\n` +
      `https://apologetislamindonesia.or.id/portal/#kas`;

    App.showWhatsAppRelayModal(ketumPejabat.name, ketumPejabat.roleLabel, ketumPejabat.phone, msg);
  }

  function approveKasKetua(trxId) {
    if (!Auth.hasPermission('kas:approve_dual')) {
      App.showToast('Akses ditolak: Hanya Ketua yang berwenang melakukan Pengesahan Pencairan Kas Tahap 2.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const trx = db.kas.transactions.find(t => t.id === trxId);
    if (!trx) return;

    if (typeof State.validateShariaExpense === 'function' && trx.tipe === 'KELUAR') {
      const check = State.validateShariaExpense(trx.kantongSyariah, trx.kategori, trx.keterangan);
      if (check && check.valid === false) {
        App.showToast(`Diblokir Sharia Guard: ${check.reason}`, 'error');
        return;
      }
    }

    trx.statusApproval = 'APPROVED';
    trx.approvedKetuaBy = user.fullName;
    trx.noVoucher = trx.noVoucher.replace('DRAFT-KEU', 'BKK-202611');
    trx.noKwitansi = 'KWT-' + trx.noVoucher;

    const balances = db.kas.balances[trx.tenantId] || db.kas.balances['DPP_PUSAT'];
    balances[trx.kantongSyariah] = Math.max(0, (balances[trx.kantongSyariah] || 0) - trx.nominal);

    // Increment realisasiDana program kerja ONLY when linked BKK is APPROVED
    if (trx.prokerId && Array.isArray(db.proker)) {
      const linkedProker = db.proker.find(p => p.id === trx.prokerId);
      if (linkedProker) {
        linkedProker.realisasiDana = (linkedProker.realisasiDana || 0) + trx.nominal;
        if (linkedProker.status === 'PAGU_DISETUJUI' || linkedProker.status === 'PENCAIRAN_PROSES') {
          linkedProker.status = 'BERJALAN';
        }
      }
    }

    State.saveDatabase();
    State.logAudit('APPROVE_KAS_KETUA', 'Keuangan', trxId, { voucher: trx.noVoucher, nominal: trx.nominal, prokerId: trx.prokerId || null });
    App.util.syncApiSafe('approveKasKetua', { id: trxId, approvedBy: user.fullName });

    App.showToast(`Pengeluaran kas disahkan Ketua! Saldo dipotong dan nomor ${trx.noVoucher} terbit.`);
    renderKasWorkspace();

    const targetBendahara = App.util.resolveOfficerSafe('bendahara', trx.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGESAHAN KAS KELUAR TAHAP 2 SELESAI (SIAP CAIR)*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetBendahara.name} (${targetBendahara.roleLabel})\n\n` +
      `Ketua telah mengesahkan pengeluaran kas dinas (Dual-Approval Selesai):\n` +
      `• *Nomor Voucher BKK:* ${trx.noVoucher}\n` +
      `• *Nomor Kwitansi:* ${trx.noKwitansi}\n` +
      `• *Nominal:* Rp ${trx.nominal.toLocaleString('id-ID')}\n` +
      `• *Kantong Syariah:* ${trx.kantongSyariah}\n` +
      `• *Keperluan:* ${trx.keterangan || trx.kategori}\n` +
      `• *Disahkan Oleh:* ${user.fullName}\n\n` +
      `Saldo pembukuan resmi telah dipotong. Silakan cetak kwitansi dual-slip:\n` +
      `https://apologetislamindonesia.or.id/portal/#kas\n\n` +
      `_Pesan otomatis SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel, targetBendahara.phone, msg);
  }

  function recalculateKasSimulator() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const balances = db.kas.balances[user.tenantId] || db.kas.balances['DPP_PUSAT'] || {};
    const burnOps = parseInt(document.getElementById('sim-burn-ops')?.value || '5000000', 10) || 1;
    const inflowInfaq = parseInt(document.getElementById('sim-inflow-infaq')?.value || '8000000', 10) || 0;
    const opsNow = Number(balances.AMIL_OPERASIONAL || 0);
    const zakatNow = Number(balances.ZAKAT || 0);
    const infaqNow = Number(balances.INFAQ_DAKWAH || 0);
    const wakafNow = Number(balances.WAKAF || 0);
    const runwayMonths = (opsNow / Math.max(1, burnOps)).toFixed(1);
    const infaq6M = infaqNow + (inflowInfaq * 6);

    const box = document.getElementById('sim-result-box');
    if (box) {
      box.innerHTML = `
        <div class="flex justify-between"><span>Ketahanan Kas Operasional:</span><strong class="tabular-nums text-slate-900">${runwayMonths} Bulan</strong></div>
        <div class="flex justify-between"><span>Saldo Zakat Siap Salur (8 Ashnaf):</span><strong class="tabular-nums text-amber-800">Rp ${zakatNow.toLocaleString('id-ID')}</strong></div>
        <div class="flex justify-between"><span>Proyeksi Infaq Dakwah (6 Bulan):</span><strong class="tabular-nums text-emerald-800">Rp ${infaq6M.toLocaleString('id-ID')}</strong></div>
        <div class="flex justify-between"><span>Saldo Wakaf Produktif (Aset Abadi):</span><strong class="tabular-nums text-blue-800">Rp ${wakafNow.toLocaleString('id-ID')}</strong></div>
      `;
    }
  }

  function openKasSimulatorModal() {
    if (!Auth.hasPermission('simulator:run')) {
      App.showToast('Akses ditolak: Simulator kas hanya dapat dijalankan oleh Bendahara atau Administrator.', 'error');
      return;
    }
    recalculateKasSimulator();
    document.getElementById('modal-kas-simulator')?.classList.remove('hidden');
  }

  function openClosingModal() {
    if (!Auth.hasPermission('keuangan:closing')) {
      App.showToast('Akses ditolak: Tutup buku PSAK 409 hanya dapat dijalankan oleh Bendahara.', 'error');
      return;
    }
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const balances = db.kas.balances[user.tenantId] || db.kas.balances['DPP_PUSAT'] || {};
    const scopedTrx = db.kas.transactions.filter(t => App.util.isScopedRecordVisible(t.tenantId));
    const pendingCount = scopedTrx.filter(t => t.statusApproval !== 'APPROVED').length;
    const totalSaldo = Number(balances.AMIL_OPERASIONAL || 0) + Number(balances.ZAKAT || 0) + Number(balances.INFAQ_DAKWAH || 0) + Number(balances.WAKAF || 0);
    const pengawas = App.util.resolveOfficerSafe('pengawas', user.tenantId);

    const box = document.getElementById('closing-psak-summary');
    if (box) {
      box.innerHTML = `
        <div class="p-3 rounded bg-slate-50 border border-slate-200 space-y-1.5">
          <div class="flex justify-between"><span>Wilayah Pembukuan:</span><strong>${user.tenantId}</strong></div>
          <div class="flex justify-between"><span>Total Transaksi Tercatat:</span><strong class="tabular-nums">${scopedTrx.length} Voucher</strong></div>
          <div class="flex justify-between"><span>Total Saldo 4 Kantong Syar'i:</span><strong class="tabular-nums text-emerald-900">Rp ${totalSaldo.toLocaleString('id-ID')}</strong></div>
          <div class="flex justify-between"><span>Antrean Pending Dual-Approval:</span><strong class="tabular-nums ${pendingCount > 0 ? 'text-amber-800' : 'text-emerald-800'}">${pendingCount} Berkas</strong></div>
          <div class="flex justify-between"><span>Pemeriksa Dewan Pengawas:</span><strong>${pengawas.name}</strong></div>
          <div class="flex justify-between"><span>Folder Arsip Drive Vault:</span><strong class="font-mono">04_BUKTI_KAS_KWITANSI</strong></div>
        </div>
      `;
    }
    document.getElementById('modal-kas-closing')?.classList.remove('hidden');
  }

  function executePsakClosing() {
    if (!Auth.hasPermission('keuangan:closing')) return;
    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const balances = db.kas.balances[user.tenantId] || db.kas.balances['DPP_PUSAT'] || {};
    const checksum = State.computeSha256(JSON.stringify(balances) + App.util.formatWaktu());
    State.logAudit('CLOSING_PSAK_409', 'Keuangan', user.tenantId, {
      closedBy: user.fullName,
      checksum: checksum,
      folder: '04_BUKTI_KAS_KWITANSI'
    });
    App.util.syncApiSafe('generateMonthlyClosing', { tenantId: user.tenantId, checksum });
    App.closeModal('modal-kas-closing');
    App.showToast(`Rekonsiliasi PSAK 409 disegel! Checksum SHA-256: ${checksum.substring(0, 14)}...`);
  }

  function openKwitansiModal(trxId) {
    const db = State.getDb();
    const trx = db.kas.transactions.find(t => t.id === trxId);
    if (!trx) return;

    const bendahara = App.util.resolveOfficerSafe('bendahara', trx.tenantId);
    const nomFormatted = 'Rp ' + Number(trx.nominal || 0).toLocaleString('id-ID');
    const tglFormatted = App.util.formatTanggalDisplay(trx.tanggal);
    const terbilangStr = (typeof State.formatTerbilang === 'function')
      ? State.formatTerbilang(trx.nominal)
      : `${Number(trx.nominal || 0).toLocaleString('id-ID')} Rupiah`;

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('kwitansi-arsip-no', trx.noKwitansi || trx.noVoucher);
    setTxt('kwitansi-arsip-tgl', tglFormatted);
    setTxt('kwitansi-arsip-wallet', trx.kantongSyariah);
    setTxt('kwitansi-arsip-jenis', trx.tipe === 'MASUK' ? 'BKM (Kas Masuk)' : 'BKK (Kas Keluar)');
    setTxt('kwitansi-arsip-nominal', nomFormatted);
    setTxt('kwitansi-arsip-ket', trx.keterangan || trx.kategori);
    setTxt('kwitansi-arsip-bendahara', trx.verifiedBendaharaBy || bendahara.name);

    setTxt('kwitansi-main-badge', trx.tipe === 'MASUK' ? 'BUKTI KAS MASUK (BKM)' : 'BUKTI KAS KELUAR (BKK)');
    setTxt('kwitansi-main-no', `${trx.noKwitansi || trx.noVoucher} / ${trx.noVoucher}`);
    setTxt('kwitansi-main-tgl', tglFormatted);
    setTxt('kwitansi-main-wallet', trx.kantongSyariah);
    setTxt('kwitansi-main-kat', trx.kategori || '-');
    setTxt('kwitansi-main-ket', trx.keterangan || '-');
    setTxt('kwitansi-main-nominal', nomFormatted);
    setTxt('kwitansi-main-terbilang', `Terbilang: ${terbilangStr}`);
    setTxt('kwitansi-main-approval', `${trx.verifiedBendaharaBy || bendahara.name} & ${trx.approvedKetuaBy || 'Ketua APII'}`);
    setTxt('kwitansi-main-bendahara', trx.verifiedBendaharaBy || bendahara.name);

    document.getElementById('modal-kwitansi-print')?.classList.remove('hidden');
  }

  return {
    render: renderKasWorkspace,
    openTambahBkmModal,
    openTambahBkkModal,
    evaluateKasFormGuards,
    submitKasForm,
    verifyKasBendahara,
    approveKasKetua,
    openKasSimulatorModal,
    recalculateKasSimulator,
    openClosingModal,
    executePsakClosing,
    openKwitansiModal
  };
})();
