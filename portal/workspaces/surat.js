/**
 * SIAP APII Enterprise - Workspace 2: Persuratan Dinas & Generator SK 1-Klik
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.surat = (() => {
  let editingSuratId = null;

  function submitSuratComposer() {
    const user = Auth.getCurrentUser();
    if (!Auth.hasPermission('surat:compose')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang menyusun dan mengajukan naskah surat dinas.', 'error');
      return;
    }

    const perihal = document.getElementById('composer-perihal')?.value?.trim();
    const tujuan = document.getElementById('composer-tujuan')?.value?.trim();
    const isi = document.getElementById('composer-isi')?.value?.trim();
    const jenis = document.getElementById('composer-jenis')?.value || 'SM';
    const lampiran = document.getElementById('composer-lampiran')?.value || '-';
    const selectKop = document.getElementById('composer-kop');
    const targetTenant = (selectKop?.value === 'DPP') ? 'DPP_PUSAT' : (user.tenantId || 'DPW_JABO');

    if (!perihal || !tujuan || !isi) {
      App.showToast('Harap lengkapi perihal, tujuan, dan isi naskah surat.', 'error');
      return;
    }

    const db = State.getDb();
    let submittedSurat = null;

    if (editingSuratId) {
      const existing = db.surat.find(s => s.id === editingSuratId);
      if (existing) {
        existing.perihal = perihal;
        existing.tujuan = tujuan;
        existing.lampiran = lampiran;
        existing.isiSurat = isi;
        existing.status = 'AJUKAN';
        existing.statusSignature = 'PENDING_KETUA';
        existing.signedBy = 'Diajukan ulang oleh ' + user.fullName;
        existing.catatanRevisi = '';
        existing.hashSha256 = State.computeSha256(existing.nomorSurat + perihal + isi);
        submittedSurat = existing;
      }
      editingSuratId = null;
    }

    if (!submittedSurat) {
      const nomorSurat = State.generateNextNomorSurat(jenis, targetTenant);
      const hash = State.computeSha256(nomorSurat + perihal + isi);

      submittedSurat = {
        id: 'SRT-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: targetTenant,
        nomorSurat: nomorSurat,
        tipe: jenis,
        kodePerihal: jenis,
        perihal: perihal,
        tujuan: tujuan,
        tanggalMasehi: App.util.formatTanggal(),
        tanggalHijriah: State.getHijriDate(),
        klasifikasi: 'Penting',
        tingkatKeamanan: 'Biasa',
        lampiran: lampiran,
        isiSurat: isi,
        status: 'AJUKAN',
        statusSignature: 'PENDING_KETUA',
        signedBy: 'Diajukan oleh ' + user.fullName,
        signedAt: null,
        hashSha256: hash,
        pdfDriveUrl: '#',
        createdBy: user.fullName
      };
      db.surat.unshift(submittedSurat);
    }

    State.saveDatabase();
    State.logAudit('SUBMIT_SURAT', 'Surat', submittedSurat.id, { nomor: submittedSurat.nomorSurat, perihal: perihal });
    App.util.syncApiSafe('saveSurat', submittedSurat);

    App.showToast(`Surat dinas ${submittedSurat.nomorSurat} berhasil diajukan! Menunggu pengesahan Ketua.`);
    renderSuratWorkspace();
    A4Lib.setupA4Composer();

    // Trigger Smart WhatsApp Relay Modal ke Ketua via Auth.resolveOfficerContact
    const targetPejabat = App.util.resolveOfficerSafe('ketua', targetTenant);

    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*NOTIFIKASI ESTAFET SURAT DINAS MASUK*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel})\n\n` +
      `Naskah dinas baru telah diajukan dan membutuhkan persetujuan / tanda tangan elektronik Anda:\n` +
      `• *Nomor Surat:* ${submittedSurat.nomorSurat}\n` +
      `• *Perihal:* ${submittedSurat.perihal}\n` +
      `• *Tujuan:* ${submittedSurat.tujuan}\n` +
      `• *Diajukan Oleh:* ${user.fullName}\n\n` +
      `Silakan telaah dan sahkan melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#surat\n\n` +
      `_Pesan otomatis SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
  }

  function renderSuratWorkspace() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const tbody = document.getElementById('surat-table-body');
    if (!tbody) return;

    // Toggle Tombol SK Generator (Hanya Sekretaris & Superadmin)
    const btnSk = document.getElementById('btn-sk-generator');
    if (btnSk) {
      if (Auth.hasPermission('sk:generate')) {
        btnSk.classList.remove('hidden');
      } else {
        btnSk.classList.add('hidden');
      }
    }

    // Gating Composer Form Berdasarkan Kewenangan Sekretaris (Ketua fokus pengesahan, tanpa form penyusunan)
    const canCompose = Auth.hasPermission('surat:compose');
    const composerPanel = document.getElementById('surat-composer-panel');
    const previewPanel = document.getElementById('surat-preview-panel');
    const execBanner = document.getElementById('surat-executive-banner');
    const execBannerText = document.getElementById('surat-executive-banner-text');
    const suratTitle = document.getElementById('surat-workspace-title');
    const suratSubtitle = document.getElementById('surat-workspace-subtitle');
    const composerNotice = document.getElementById('composer-role-notice');
    const composerNoticeText = document.getElementById('composer-role-notice-text');
    const btnSubmitSurat = document.getElementById('btn-submit-surat');

    if (composerPanel) {
      composerPanel.classList.toggle('hidden', !canCompose);
    }
    if (previewPanel) {
      previewPanel.classList.toggle('lg:col-span-7', canCompose);
      previewPanel.classList.toggle('lg:col-span-12', !canCompose);
    }
    if (suratTitle) {
      suratTitle.textContent = canCompose
        ? 'Persuratan Dinas & Generator SK 1-Klik'
        : (user.role === 'ketua' ? 'Pengesahan Surat Dinas Resmi (Ketua)' : 'Inspeksi Arsip Persuratan Dinas');
    }
    if (suratSubtitle) {
      suratSubtitle.textContent = canCompose
        ? 'Format kertas A4, KOP resmi berstempel digital, penomoran urut otomatis, dan Auto-Hijri Kemenag RI.'
        : 'Tinjau pratinjau naskah A4 resmi yang diajukan Sekretariat, lalu berikan pengesahan TTE & stempel basah digital atau kembalikan revisi.';
    }
    if (execBanner && execBannerText) {
      if (!canCompose) {
        execBanner.classList.remove('hidden');
        execBannerText.innerHTML = user.role === 'ketua'
          ? '<strong>Fokus Kewenangan Ketua (PRD Bab 2.2):</strong> Penyusunan draf &amp; Generator SK merupakan tugas Sekretaris. Anda cukup memeriksa isi naskah pada daftar/pratinjau lalu klik <strong>Sahkan &amp; Stempel</strong> atau <strong>Tolak Revisi</strong>.'
          : '<strong>Mode Audit Persuratan (Read-Only):</strong> Penyusunan naskah hanya oleh Sekretaris dan pengesahan oleh Ketua.';
      } else {
        execBanner.classList.add('hidden');
      }
    }

    ['composer-kop', 'composer-jenis', 'composer-perihal', 'composer-tujuan', 'composer-lampiran', 'composer-isi'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = !canCompose;
    });

    if (btnSubmitSurat) {
      if (canCompose) {
        btnSubmitSurat.disabled = false;
        btnSubmitSurat.classList.remove('opacity-40', 'cursor-not-allowed');
      } else {
        btnSubmitSurat.disabled = true;
        btnSubmitSurat.classList.add('opacity-40', 'cursor-not-allowed');
      }
    }

    if (composerNotice && composerNoticeText) {
      if (!canCompose) {
        composerNotice.classList.remove('hidden');
        composerNoticeText.innerHTML = `<strong>Mode Otorisasi / Audit (PRD Bab 2.2):</strong> Penyusunan naskah dinas adalah wewenang eksklusif <strong>Sekretaris Umum / Sekretaris DPW</strong>. Peran Anda (<strong>${CONFIG.ROLES[user.role]?.label || user.role}</strong>) bertindak memeriksa, mengesahkan (Ketua), atau auditor (Pengawas).`;
      } else {
        composerNotice.classList.add('hidden');
      }
    }

    let rowsHtml = '';
    const visibleSurat = db.surat.filter(s => App.util.isScopedRecordVisible(s.tenantId));
    visibleSurat.forEach(s => {
      let statusBadge = '';
      if (s.status === 'APPROVED') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">DISAHKAN (FINAL)</span>';
      } else if (s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">MENUNGGU PENGESAHAN</span>';
      } else if (s.status === 'REJECTED' || s.status === 'DRAFT_REVISI') {
        statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-900">PERLU REVISI</span>';
      } else {
        statusBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">${s.status}</span>`;
      }

      let actionsHtml = '';
      if ((s.status === 'REJECTED' || s.status === 'DRAFT_REVISI') && canCompose) {
        actionsHtml = `
          <button type="button" onclick="App.revisiSurat('${s.id}')" class="whitespace-nowrap px-2.5 py-1.5 rounded bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800">
            Muat ke Composer
          </button>
        `;
      } else if ((s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') && Auth.hasPermission('surat:approve')) {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-1.5">
            <button type="button" onclick="App.previewSuratA4('${s.id}')" class="whitespace-nowrap px-2.5 py-1.5 rounded bg-slate-200 hover:bg-slate-300 text-xs font-semibold text-slate-900">
              Lihat A4
            </button>
            <button type="button" onclick="App.approveSurat('${s.id}')" class="whitespace-nowrap px-2.5 py-1.5 rounded bg-[#064E3B] text-white text-xs font-bold hover:bg-[#003527]">
              Sahkan (TTD)
            </button>
            <button type="button" onclick="App.rejectSurat('${s.id}')" class="whitespace-nowrap px-2.5 py-1.5 rounded bg-red-700 text-white text-xs font-semibold hover:bg-red-800">
              Tolak / Revisi
            </button>
          </div>
        `;
      } else if ((s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') && user.role === 'sekretaris') {
        actionsHtml = `
          <div class="flex flex-wrap items-center justify-end gap-1">
            <span class="whitespace-nowrap px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">Menunggu TTD Ketua</span>
            <button type="button" onclick="App.previewSuratA4('${s.id}')" class="whitespace-nowrap px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-xs font-semibold text-slate-900">
              Lihat
            </button>
          </div>
        `;
      } else {
        actionsHtml = `
          <button type="button" onclick="App.previewSuratA4('${s.id}')" class="whitespace-nowrap px-2.5 py-1.5 rounded bg-slate-200 hover:bg-slate-300 text-xs font-semibold text-slate-900">
            Lihat Naskah A4
          </button>
        `;
      }

      const revisiNoteHtml = s.catatanRevisi
        ? `<p class="text-[11px] text-red-800 mt-0.5">Catatan Ketua: ${s.catatanRevisi}</p>`
        : '';

      rowsHtml += `
        <tr class="border-b border-slate-200 hover:bg-slate-50 transition-colors">
          <td class="whitespace-nowrap tabular-nums px-4 py-3 font-mono font-bold text-xs text-slate-900">${s.nomorSurat}</td>
          <td class="px-4 py-3 font-medium text-xs text-slate-900 min-w-[180px] max-w-xs">
            <div class="truncate">${s.perihal}</div>
            ${revisiNoteHtml}
          </td>
          <td class="px-4 py-3 text-xs text-slate-600 min-w-[140px]">${s.tujuan}</td>
          <td class="whitespace-nowrap tabular-nums px-4 py-3 text-xs text-slate-600">${App.util.formatTanggalDisplay(s.tanggalMasehi)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-center">${statusBadge}</td>
          <td class="px-4 py-3 text-right">${actionsHtml}</td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml || '<tr><td colspan="6" class="p-4 text-center text-xs text-slate-600">Belum ada naskah surat keluar pada wilayah ini.</td></tr>';

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet) {
      if (!canCompose && visibleSurat.length > 0) {
        const targetSurat = visibleSurat.find(s => s.status === 'AJUKAN' || s.status === 'PENDING_KETUA') || visibleSurat[0];
        printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(targetSurat, targetSurat.tenantId);
      } else {
        const selectKop = document.getElementById('composer-kop');
        if (selectKop) {
          selectKop.value = (user?.tenantId && user.tenantId !== 'DPP_PUSAT') ? 'DPW' : 'DPP';
        }
        const perihal = document.getElementById('composer-perihal')?.value || 'Surat Mandat Delegasi Dialog Teologi';
        const tujuan = document.getElementById('composer-tujuan')?.value || 'Ust. Dani Ramadhan, M.Ag.';
        const lampiran = document.getElementById('composer-lampiran')?.value || '1 Berkas TOR';
        const isi = document.getElementById('composer-isi')?.value || 'Memberikan mandat penuh kepada nama tertera di atas untuk mewakili Dewan Pengurus Pusat Yayasan Apologet Islam Indonesia dalam forum Dialog Teologi dan Kristologi Komparatif Nasional 2026 di Jakarta Islamic Centre.';
        const jenis = document.getElementById('composer-jenis')?.value || 'SM';
        const targetTenant = (selectKop?.value === 'DPP') ? 'DPP_PUSAT' : (user?.tenantId || 'DPW_JABO');
        const nomorGen = State.generateNextNomorSurat(jenis, targetTenant);
        const composerNomorDisplay = document.getElementById('composer-nomor-display');
        if (composerNomorDisplay) composerNomorDisplay.textContent = nomorGen;
        printableSheet.innerHTML = A4Lib.buildA4DocumentHtml({
          nomorSurat: nomorGen,
          perihal,
          tujuan,
          lampiran,
          isiSurat: isi,
          tanggalHijriah: State.getHijriDate(),
          hashSha256: State.computeSha256(nomorGen + perihal + isi)
        }, targetTenant);
      }
    }
  }

  function approveSurat(suratId) {
    if (!Auth.hasPermission('surat:approve')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum / DPW yang berwenang mengesahkan surat dinas.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const surat = db.surat.find(s => s.id === suratId);
    if (!surat) return;

    surat.status = 'APPROVED';
    surat.statusSignature = 'APPROVED';
    surat.signedBy = user.fullName;
    surat.signedAt = App.util.formatWaktu();
    surat.catatanRevisi = '';
    State.saveDatabase();
    State.logAudit('APPROVE_SURAT', 'Surat', suratId, { nomor: surat.nomorSurat, signedBy: user.fullName });
    App.util.syncApiSafe('approveSurat', { id: suratId, signedBy: user.fullName });

    App.showToast(`Surat ${surat.nomorSurat} resmi disahkan & stempel digital dibubuhkan!`);
    renderSuratWorkspace();

    const targetPejabat = App.util.resolveOfficerSafe('sekretaris', surat.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PEMBERITAHUAN SURAT DINAS TELAH DISAHKAN*\n\n` +
      `Naskah dinas resmi telah ditandatangani dan dibubuhi stempel digital basah oleh ${user.fullName}:\n` +
      `• *Nomor:* ${surat.nomorSurat}\n` +
      `• *Perihal:* ${surat.perihal}\n` +
      `• *Status:* SAH & TERVERIFIKASI DI VAULT DRIVE (01_SURAT_KELUAR)\n\n` +
      `Tautan verifikasi publik:\n` +
      `https://apologetislamindonesia.or.id/public/#/verifikasi?token=${encodeURIComponent(surat.nomorSurat)}`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
  }

  function rejectSurat(suratId, directCatatan = null) {
    if (!Auth.hasPermission('surat:reject')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum / DPW yang berwenang menolak draf surat dinas.', 'error');
      return;
    }
    const db = State.getDb();
    const surat = db.surat.find(s => s.id === suratId);
    if (!surat) return;

    const idEl = document.getElementById('reject-surat-id');
    const titleEl = document.getElementById('reject-surat-title');
    const catEl = document.getElementById('reject-surat-catatan');
    if (idEl) idEl.value = surat.id;
    if (titleEl) titleEl.textContent = `${surat.nomorSurat} - ${surat.perihal}`;
    if (catEl) catEl.value = directCatatan || surat.catatanRevisi || '';

    if (typeof directCatatan === 'string' && directCatatan.trim()) {
      submitRejectSurat();
      const targetSekretaris = App.util.resolveOfficerSafe('sekretaris', surat.tenantId);
      App.showWhatsAppRelayModal(targetSekretaris.name, targetSekretaris.roleLabel || targetSekretaris.role, targetSekretaris.phone, `Revisi Surat ${surat.nomorSurat}: ${directCatatan.trim()}`);
      return;
    }

    const modal = document.getElementById('modal-reject-surat');
    if (modal) modal.classList.remove('hidden');
  }

  function submitRejectSurat() {
    if (!Auth.hasPermission('surat:reject')) return;
    const suratId = document.getElementById('reject-surat-id')?.value;
    const catatan = document.getElementById('reject-surat-catatan')?.value?.trim();
    if (!catatan) {
      App.showToast('Harap isi catatan revisi untuk Sekretaris.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const surat = db.surat.find(s => s.id === suratId);
    if (!surat) return;

    surat.status = 'REJECTED';
    surat.statusSignature = 'REJECTED';
    surat.catatanRevisi = catatan;
    State.saveDatabase();
    State.logAudit('REJECT_SURAT', 'Surat', suratId, { nomor: surat.nomorSurat, catatanRevisi: catatan });
    App.util.syncApiSafe('rejectSurat', { id: suratId, catatanRevisi: catatan });

    App.closeModal('modal-reject-surat');
    App.showToast(`Surat ${surat.nomorSurat} dikembalikan ke Sekretaris dengan catatan revisi.`);
    renderSuratWorkspace();

    const targetSekretaris = App.util.resolveOfficerSafe('sekretaris', surat.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*NOTIFIKASI REVISI NASKAH SURAT DINAS*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetSekretaris.name} (${targetSekretaris.roleLabel})\n\n` +
      `Ketua telah menelaah naskah surat dinas berikut dan mengembalikan draf untuk diperbaiki:\n` +
      `• *Nomor Surat:* ${surat.nomorSurat}\n` +
      `• *Perihal:* ${surat.perihal}\n` +
      `• *Catatan Revisi:* "${catatan}"\n` +
      `• *Penelaah:* ${user.fullName}\n\n` +
      `Silakan periksa dan ajukan ulang melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#surat\n\n` +
      `_Pesan otomatis SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(targetSekretaris.name, targetSekretaris.roleLabel, targetSekretaris.phone, msg);
  }

  function revisiSurat(suratId) {
    if (!Auth.hasPermission('surat:compose')) {
      App.showToast('Akses ditolak: Hanya Sekretaris yang berwenang merevisi draf surat dinas.', 'error');
      return;
    }

    const db = State.getDb();
    const surat = db.surat.find(s => s.id === suratId);
    if (!surat) return;

    editingSuratId = surat.id;
    surat.status = 'DRAFT_REVISI';
    surat.statusSignature = 'DRAFT_REVISI';

    const inputPerihal = document.getElementById('composer-perihal');
    const inputTujuan = document.getElementById('composer-tujuan');
    const inputLampiran = document.getElementById('composer-lampiran');
    const inputIsi = document.getElementById('composer-isi');
    const composerNomor = document.getElementById('composer-nomor-display');

    if (inputPerihal) inputPerihal.value = surat.perihal;
    if (inputTujuan) inputTujuan.value = surat.tujuan;
    if (inputLampiran) inputLampiran.value = surat.lampiran || '-';
    if (inputIsi) inputIsi.value = surat.isiSurat;
    if (composerNomor) composerNomor.textContent = surat.nomorSurat;

    State.saveDatabase();
    renderSuratWorkspace();
    App.showToast('Naskah dimuat ke Composer dalam status Revisi. Klik "Ajukan Surat Dinas" setelah selesai diperbaiki.');
    window.scrollTo({ top: 180, behavior: 'smooth' });
  }

  function previewSuratA4(suratId) {
    const db = State.getDb();
    const surat = db.surat.find(s => s.id === suratId);
    if (!surat) return;

    const inputPerihal = document.getElementById('composer-perihal');
    const inputTujuan = document.getElementById('composer-tujuan');
    const inputLampiran = document.getElementById('composer-lampiran');
    const inputIsi = document.getElementById('composer-isi');
    const selectKop = document.getElementById('composer-kop');

    if (inputPerihal) inputPerihal.value = surat.perihal;
    if (inputTujuan) inputTujuan.value = surat.tujuan;
    if (inputLampiran) inputLampiran.value = surat.lampiran || '-';
    if (inputIsi) inputIsi.value = surat.isiSurat;
    if (selectKop) selectKop.value = (surat.tenantId === 'DPP_PUSAT') ? 'DPP' : 'DPW';

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet) {
      printableSheet.innerHTML = A4Lib.buildA4DocumentHtml(surat, surat.tenantId);
    }

    App.showToast(`Menampilkan pratinjau A4 untuk ${surat.nomorSurat}`);
    window.scrollTo({ top: 200, behavior: 'smooth' });
  }

  // =========================================================================
  // ONE-CLICK SK GENERATOR
  // =========================================================================
  function openSkGeneratorModal() {
    if (!Auth.hasPermission('sk:generate')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang menerbitkan SK Kepengurusan.', 'error');
      return;
    }
    const modal = document.getElementById('modal-sk-generator');
    if (!modal) return;

    const db = State.getDb();
    const selectWilayah = document.getElementById('sk-form-wilayah');
    const inputNomor = document.getElementById('sk-form-nomor');
    const selectTemplate = document.getElementById('sk-form-template');
    const inputJudul = document.getElementById('sk-form-judul');
    const inputMenimbang = document.getElementById('sk-form-menimbang');
    const inputMemutuskan = document.getElementById('sk-form-memutuskan');

    // Isi daftar wilayah secara dinamis jika ada di db
    if (selectWilayah && db.wilayah && db.wilayah.length > 0) {
      const currentVal = selectWilayah.value || 'DPW_JABO';
      selectWilayah.innerHTML = db.wilayah.map(w =>
        `<option value="${w.code}" ${w.code === currentVal ? 'selected' : ''}>${w.name}</option>`
      ).join('');
    }

    function updateSkNumberAndTemplate() {
      const wil = selectWilayah?.value || 'DPW_JABO';
      const tpl = selectTemplate?.value || 'SK_PENGESAHAN_DPW';
      const wilObj = (db.wilayah || []).find(w => w.code === wil);
      const wilName = wilObj ? wilObj.name : 'DPW APII';

      // Auto-numbering SK resmi anti-loncat
      const nextNomor = State.generateNextNomorSurat('SK', wil);
      if (inputNomor) inputNomor.value = nextNomor;

      if (tpl === 'SK_PENGESAHAN_DPW') {
        if (inputJudul) inputJudul.value = `PENGESAHAN SUSUNAN PERSONALIA DEWAN PENGURUS WILAYAH (${wilName.toUpperCase()}) MASA KHIDMAT 2026-2031`;
        if (inputMenimbang) inputMenimbang.value = `Bahwa demi kelancaran koordinasi dakwah apologetika Islam di tingkat wilayah, dipandang perlu mengesahkan susunan definitif personalia pengurus.`;
        if (inputMemutuskan) inputMemutuskan.value = `PERTAMA: Mengesahkan susunan Dewan Pengurus Wilayah masa khidmat 2026-2031.\nKEDUA: Menugaskan personalia terlampir untuk menjalankan amanah dakwah sesuai AD/ART.\nKETIGA: Keputusan ini berlaku sejak tanggal ditetapkan.`;
      } else if (tpl === 'SK_DAI_PEMBINA') {
        if (inputJudul) inputJudul.value = `PENGANGKATAN DA'I TETAP & PEMBINA MUALLAF WILAYAH (${wilName.toUpperCase()})`;
        if (inputMenimbang) inputMenimbang.value = `Bahwa peningkatan populasi muallaf membutuhkan pendampingan akidah berkesinambungan oleh da'i bersertifikasi teologi komparatif.`;
        if (inputMemutuskan) inputMemutuskan.value = `PERTAMA: Mengangkat nama asatidz terlampir sebagai Da'i Pembina Muallaf Tetap APII.\nKEDUA: Memberikan hak honorarium kafalah dakwah syar'i dari Kantong Infaq Dakwah.\nKETIGA: Menugaskan pelaporan berkala santunan muallaf setiap bulan ke Divisi Dakwah.`;
      } else if (tpl === 'SK_PANITIA_RAKERNAS') {
        if (inputJudul) inputJudul.value = `PENETAPAN PANITIA PELAKSANA MUSYAWARAH KERJA WILAYAH (${wilName.toUpperCase()}) TAHUN 2026`;
        if (inputMenimbang) inputMenimbang.value = `Bahwa untuk merumuskan target program kerja dakwah tahunan, perlu dibentuk kepanitiaan musyawarah kerja yang solid dan berdedikasi.`;
        if (inputMemutuskan) inputMemutuskan.value = `PERTAMA: Membentuk dan menetapkan susunan panitia pelaksana Mukerwil 2026.\nKEDUA: Mengamanahkan penyusunan Rencana Anggaran Biaya (RAB) dan jadwal kegiatan.\nKETIGA: Panitia wajib menyerahkan LPJ selambat-lambatnya 14 hari pasca acara.`;
      }
    }

    if (selectWilayah && !selectWilayah._hasListener) {
      selectWilayah.addEventListener('change', updateSkNumberAndTemplate);
      selectWilayah._hasListener = true;
    }
    if (selectTemplate && !selectTemplate._hasListener) {
      selectTemplate.addEventListener('change', updateSkNumberAndTemplate);
      selectTemplate._hasListener = true;
    }

    updateSkNumberAndTemplate();
    modal.classList.remove('hidden');
  }

  function submitSkGenerator() {
    if (!Auth.hasPermission('sk:generate')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang menerbitkan SK Kepengurusan.', 'error');
      return;
    }
    const wilayah = document.getElementById('sk-form-wilayah')?.value || 'DPW_JABO';
    const nomor = State.generateNextNomorSurat('SK', wilayah);
    const judul = document.getElementById('sk-form-judul')?.value;
    const menimbang = document.getElementById('sk-form-menimbang')?.value;
    const memutuskan = document.getElementById('sk-form-memutuskan')?.value;
    const user = Auth.getCurrentUser();

    if (!nomor || !judul) {
      App.showToast('Nomor SK dan Judul wajib diisi.', 'error');
      return;
    }

    const isiSk = `SURAT KEPUTUSAN DEWAN PENGURUS PUSAT APII\n` +
      `TENTANG: ${judul}\n\n` +
      `MENIMBANG:\n${menimbang}\n\n` +
      `MENGINGAT:\n1. Anggaran Dasar & Anggaran Rumah Tangga (AD/ART) Yayasan APII 16 Bab.\n2. Keputusan Kemenkumham RI No. AHU-0014970.AH.01.04.Tahun 2023.\n\n` +
      `MEMUTUSKAN:\n${memutuskan}\n\n` +
      `Ditetapkan di: Jakarta\nPada Tanggal: ${App.util.formatTanggal()} M / ${State.getHijriDate()}`;

    const targetTenant = wilayah.startsWith('DPW') ? wilayah : 'DPP_PUSAT';
    const db = State.getDb();
    const newSk = {
      id: 'SRT-SK-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: targetTenant,
      nomorSurat: nomor,
      tipe: 'SK_KEPENGURUSAN',
      kodePerihal: 'SK',
      perihal: judul,
      tujuan: 'Seluruh Personalia Wilayah ' + wilayah,
      tanggalMasehi: App.util.formatTanggal(),
      tanggalHijriah: State.getHijriDate(),
      klasifikasi: 'Sangat Penting',
      tingkatKeamanan: 'Biasa',
      lampiran: '1 Lembar Susunan Personalia',
      isiSurat: isiSk,
      isDualSignature: true,
      status: 'AJUKAN',
      statusSignature: 'PENDING_KETUA',
      signedBy: 'Diajukan oleh ' + user.fullName + ' (Menunggu TTD Ketum + Sekum)',
      signedAt: null,
      hashSha256: State.computeSha256(nomor + judul + isiSk),
      pdfDriveUrl: '#',
      createdBy: user.fullName
    };

    db.surat.unshift(newSk);
    State.saveDatabase();
    State.logAudit('GENERATE_SK', 'Surat', newSk.id, { nomor: nomor, judul: judul, status: 'AJUKAN' });
    App.util.syncApiSafe('generateSKKepengurusan', newSk);

    document.getElementById('modal-sk-generator')?.classList.add('hidden');
    App.showToast(`Draf SK ${nomor} berhasil disusun! Menunggu pengesahan & TTD Ketua Umum.`);
    renderSuratWorkspace();

    const targetKetum = App.util.resolveOfficerSafe('ketua', targetTenant);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PENGAJUAN OTORISASI SURAT KEPUTUSAN (SK) BARU*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetKetum.name} (${targetKetum.roleLabel})\n\n` +
      `Draf Surat Keputusan (SK) 1-Klik telah disiapkan oleh ${user.fullName} dan menunggu pengesahan Dual-TTD Anda:\n` +
      `• *Nomor SK:* ${newSk.nomorSurat}\n` +
      `• *Tentang:* ${newSk.perihal}\n` +
      `• *Status:* MENUNGGU PENGESAHAN KETUA (AJUKAN)\n` +
      `• *Integritas SHA-256:* ${newSk.hashSha256.substring(0, 16)}...\n\n` +
      `Silakan tinjau dan bubuhkan TTD Elektronik di Portal Pengurus:\n` +
      `https://apologetislamindonesia.or.id/portal/#surat\n\n` +
      `_Pesan otomatis SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(targetKetum.name, targetKetum.roleLabel, targetKetum.phone, msg);
  }

  return {
    render: renderSuratWorkspace,
    resetTransientState: () => { editingSuratId = null; },
    submitSuratComposer,
    approveSurat,
    rejectSurat,
    submitRejectSurat,
    revisiSurat,
    previewSuratA4,
    openSkGeneratorModal,
    submitSkGenerator
  };
})();
