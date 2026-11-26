/**
 * SIAP APII Enterprise - Workspace 3: Surat Masuk & Disposisi Multi-Divisi
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.disposisi = (() => {
  function renderDisposisiWorkspace() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const container = document.getElementById('disposisi-list');
    if (!container) return;

    // Toggle Tombol Catat Surat Masuk (Hanya Sekretaris & Superadmin)
    const btnTambahSm = document.getElementById('btn-tambah-surat-masuk');
    if (btnTambahSm) {
      if (Auth.hasPermission('surat_masuk:manage')) {
        btnTambahSm.classList.remove('hidden');
      } else {
        btnTambahSm.classList.add('hidden');
      }
    }

    // Notice Peran & Kewenangan
    const dispNotice = document.getElementById('disposisi-role-notice');
    const dispNoticeText = document.getElementById('disposisi-role-notice-text');
    if (dispNotice && dispNoticeText) {
      if (user.role === 'ketua') {
        dispNotice.classList.remove('hidden');
        dispNoticeText.innerHTML = '<strong>Kewenangan Pimpinan Eksekutif:</strong> Sekretariat bertugas mencatat surat masuk agenda dinas & telaah rekomendasi. Kewenangan Anda adalah memilih 5 instruksi baku definitif & memberikan paraf digital.';
      } else if (user.role === 'ketua_divisi') {
        dispNotice.classList.remove('hidden');
        dispNoticeText.innerHTML = `<strong>Kewenangan Divisi Pelaksana (${user.category}):</strong> Tinjau instruksi Ketua dan laporkan tindak lanjut divisi setelah tugas selesai dilaksanakan.`;
      } else if (user.isPembinaReadOnly || user.isPengawasReadOnly) {
        dispNotice.classList.remove('hidden');
        dispNoticeText.innerHTML = '<strong>Mode Tinjauan / Audit (Read-Only):</strong> Pemantauan arus surat masuk, alur disposisi, dan pelaporan tindak lanjut divisi.';
      } else {
        dispNotice.classList.add('hidden');
      }
    }

    let html = '';
    const isDivRole = (user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && !!user.divisi;
    const visibleSm = db.suratMasuk.filter(sm =>
      App.util.isScopedRecordVisible(sm.tenantId, isDivRole ? sm.targetDivisi : null)
    );

    visibleSm.forEach(sm => {
      const isPendingKetua = sm.statusDisposisi === 'PENDING_KETUA' || sm.statusDisposisi === 'DRAFT_DISPOSISI';
      const targetDivs = Array.isArray(sm.targetDivisi) ? sm.targetDivisi : [];
      const laporanMap = sm.laporanPerDivisi && typeof sm.laporanPerDivisi === 'object' ? sm.laporanPerDivisi : {};
      const reportedDivs = targetDivs.filter(code => Boolean(laporanMap[code]));

      const targetDivisiBadges = targetDivs.map(code => {
        const divDef = CONFIG.DIVISIONS.find(d => d.code === code);
        const done = Boolean(laporanMap[code]);
        return `<span class="px-2 py-0.5 rounded text-[10px] font-bold ${done ? 'bg-emerald-800 text-white' : 'bg-slate-800 text-white'}">${divDef ? divDef.name : code}${done ? ' (Selesai)' : ''}</span>`;
      }).join(' ');

      const attachmentBadge = sm.attachmentName
        ? `<p class="text-[11px] text-emerald-900 font-medium mt-1">Lampiran Berkas: <span class="font-mono font-bold">${sm.attachmentName}</span> (${sm.attachmentSizeKb || 0} KB)</p>`
        : '';

      const userDivCode = user.divisi || (user.role === 'superadmin' ? targetDivs.find(c => !laporanMap[c]) : null);
      const userCanReportHere = Auth.hasPermission('disposisi:report') && !isPendingKetua &&
        (user.role === 'superadmin' ? reportedDivs.length < targetDivs.length : (user.role === 'ketua_divisi' && targetDivs.includes(user.divisi) && !laporanMap[user.divisi]));

      const laporanListHtml = targetDivs.map(code => {
        const divDef = CONFIG.DIVISIONS.find(d => d.code === code);
        const entry = laporanMap[code];
        if (entry) {
          return `<div class="p-2 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
            <strong>${divDef ? divDef.name : code}:</strong> ${entry.text}
            <span class="block text-[10px] text-emerald-800 mt-0.5">Dilaporkan oleh ${entry.reporter} (${entry.at})</span>
          </div>`;
        }
        return `<div class="p-2 rounded bg-slate-50 border border-slate-200 text-xs text-slate-600">
          <strong>${divDef ? divDef.name : code}:</strong> Menunggu laporan tindak lanjut divisi.
        </div>`;
      }).join('');

      html += `
        <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-4">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <div class="flex items-center gap-2">
                <span class="tabular-nums px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-200 text-slate-900">${sm.noAgenda}</span>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                  sm.tingkatUrgensi === 'SANGAT_RAHASIA_PENTING' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'
                }">${sm.tingkatUrgensi}</span>
              </div>
              <h3 class="font-display font-bold text-base text-slate-900 mt-1">${sm.perihal}</h3>
              <p class="text-xs text-slate-600 font-medium">Asal Surat: <strong>${sm.asalSurat}</strong> &bull; No. Asli: <span class="font-mono">${sm.noSuratAsli}</span></p>
              ${attachmentBadge}
            </div>
            <div class="text-right">
              <span class="tabular-nums text-xs text-slate-600">Diterima: ${App.util.formatTanggalDisplay(sm.tglTerima)}</span>
            </div>
          </div>

          <!-- Tahap 1: Rekomendasi Telaah Sekretaris -->
          <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col gap-1.5">
            <span class="text-[10px] uppercase font-bold text-emerald-900">1. Draf Rekomendasi Sekretariat</span>
            <p class="text-xs text-slate-800">${sm.drafRekomendasiSekretaris || 'Menunggu telaah draf sekretariat.'}</p>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              <span class="text-[11px] text-slate-600 font-medium">Divisi Tujuan:</span>
              ${targetDivisiBadges || '<span class="text-xs text-slate-600">Belum dipilih</span>'}
            </div>
          </div>

          <!-- Tahap 2: Otorisasi & 5 Instruksi Baku Ketua (Plus Penyesuaian Target Divisi) -->
          <div class="p-3.5 rounded-lg ${isPendingKetua ? 'bg-amber-50 border border-amber-200' : 'bg-emerald-50 border border-emerald-200'} flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <span class="text-[10px] uppercase font-bold ${isPendingKetua ? 'text-amber-900' : 'text-emerald-900'}">
                2. Otorisasi &amp; 5 Instruksi Baku Pimpinan
              </span>
              <span class="text-xs font-semibold ${isPendingKetua ? 'text-amber-900' : 'text-emerald-900'}">
                Status: ${sm.statusDisposisi}
              </span>
            </div>

            ${isPendingKetua ? `
              ${Auth.hasPermission('disposisi:instruct') ? `
                <div class="flex flex-col gap-2.5 pt-1">
                  <div>
                    <label class="text-xs font-semibold text-slate-900 block mb-1">Sesuaikan Target Divisi Pelaksana:</label>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      ${CONFIG.DIVISIONS.map(div => `
                        <label class="flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                          <input type="checkbox" name="disp-div-${sm.id}" value="${div.code}" ${targetDivs.includes(div.code) ? 'checked' : ''} class="rounded text-emerald-800"/>
                          <span>${div.name}</span>
                        </label>
                      `).join('')}
                    </div>
                  </div>
                  <div>
                    <label class="text-xs font-semibold text-slate-900 block mb-1">Pilih 5 Instruksi Baku Pimpinan:</label>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      ${CONFIG.DISPOSISI_INSTRUCTIONS.map(inst => `
                        <label class="flex items-center gap-1.5 text-xs text-slate-900 cursor-pointer">
                          <input type="checkbox" name="disp-inst-${sm.id}" value="${inst.code}" class="rounded text-emerald-800"/>
                          <span>${inst.label}</span>
                        </label>
                      `).join('')}
                    </div>
                  </div>
                  <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input type="text" id="disp-catatan-${sm.id}" placeholder="Catatan tambahan pimpinan..." class="flex-1 px-3 py-2 rounded border border-slate-300 bg-white text-xs"/>
                    <button type="button" onclick="App.approveDisposisiKetua('${sm.id}')" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm">
                      Paraf &amp; Terbitkan Disposisi
                    </button>
                  </div>
                </div>
              ` : `
                <p class="text-xs text-amber-950 italic">Menunggu arahan 5 instruksi baku &amp; paraf definitif dari Ketua Umum / Ketua DPW.</p>
              `}
            ` : `
              <div class="text-xs text-emerald-950 flex flex-col gap-1">
                <p><strong>Instruksi Ketua:</strong> ${sm.instruksiKetua}</p>
                <p><strong>Catatan:</strong> ${sm.catatanTambahan || '-'}</p>
                <p><strong>Paraf Pimpinan:</strong> ${sm.parafKetua} (Tenggat: ${sm.batasWaktu})</p>
              </div>
            `}
          </div>

          <!-- Tahap 3: Laporan Tindak Lanjut Per-Divisi Pelaksana -->
          ${!isPendingKetua ? `
            <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <span class="text-[10px] uppercase font-bold text-slate-900">3. Progres Tindak Lanjut Per-Divisi</span>
                <span class="tabular-nums text-[11px] font-bold text-emerald-900">${reportedDivs.length} / ${targetDivs.length || 1} Divisi Selesai</span>
              </div>
              ${laporanListHtml || `<p class="text-xs text-slate-700">${sm.laporanTindakLanjut || 'Belum ada laporan tindak lanjut.'}</p>`}
              ${userCanReportHere ? `
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <input type="text" id="laporan-disp-${sm.id}" placeholder="Tuliskan tindak lanjut Divisi ${(userDivCode || '').toUpperCase()}..." class="flex-1 px-3 py-2 rounded border border-slate-300 bg-white text-xs"/>
                  <button type="button" onclick="App.submitLaporanDisposisi('${sm.id}')" class="min-h-[44px] px-4 py-2 rounded bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 shadow-sm">
                    Kirim Laporan Divisi
                  </button>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    });

    container.innerHTML = html || '<p class="text-xs text-slate-600">Tidak ada surat masuk yang tercatat pada wilayah / divisi Anda.</p>';
  }

  function approveDisposisiKetua(smId) {
    if (!Auth.hasPermission('disposisi:instruct')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum / DPW yang berwenang memberikan instruksi dan paraf disposisi.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const sm = db.suratMasuk.find(s => s.id === smId);
    if (!sm) return;

    const selectedDivs = Array.from(document.querySelectorAll(`input[name="disp-div-${smId}"]:checked`)).map(c => c.value);
    if (selectedDivs.length > 0) {
      sm.targetDivisi = selectedDivs;
    }

    const checkedInst = Array.from(document.querySelectorAll(`input[name="disp-inst-${smId}"]:checked`)).map(c => c.value);
    const catatan = document.getElementById(`disp-catatan-${smId}`)?.value || 'Segera tindak lanjuti.';

    sm.instruksiKetua = checkedInst.join(', ') || 'TINDAK_LANJUTI';
    sm.catatanTambahan = catatan;
    sm.parafKetua = user.fullName;
    sm.statusDisposisi = 'IN_PROGRESS';
    sm.laporanPerDivisi = sm.laporanPerDivisi || {};
    State.saveDatabase();
    State.logAudit('APPROVE_DISPOSISI', 'Disposisi', smId, { instruksi: sm.instruksiKetua, targetDivisi: sm.targetDivisi });
    App.util.syncApiSafe('saveDisposisi', { id: smId, targetDivisi: sm.targetDivisi, instruksiKetua: sm.instruksiKetua, catatan });

    App.showToast('Lembar disposisi resmi diterbitkan berparaf digital Ketua!');
    renderDisposisiWorkspace();

    const targets = (sm.targetDivisi && sm.targetDivisi.length > 0) ? sm.targetDivisi : ['dakwah'];
    const resolvedContacts = targets.map(divCode => {
      const divDef = CONFIG.DIVISIONS.find(d => d.code === divCode);
      const contact = App.util.resolveOfficerSafe('ketua_divisi', sm.tenantId, divCode);
      return { divCode, divName: divDef ? divDef.name : divCode, ...contact };
    });
    const primaryContact = resolvedContacts[0];
    const targetLines = resolvedContacts.map(c => `• ${c.divName}: ${c.name} (WA: ${c.phone})`).join('\n');

    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*LEMBAR DISPOSISI RESMI KETUA UMUM*\n\n` +
      `Ditujukan kepada Ketua Divisi Pelaksana:\n${targetLines}\n\n` +
      `Surat masuk telah didisposisikan oleh ${user.fullName}:\n` +
      `• *No. Agenda:* ${sm.noAgenda}\n` +
      `• *Perihal:* ${sm.perihal}\n` +
      `• *Instruksi:* ${sm.instruksiKetua}\n` +
      `• *Catatan:* ${sm.catatanTambahan}\n` +
      `• *Tenggat Waktu:* ${sm.batasWaktu}\n\n` +
      `Silakan buka portal dan laporkan progres tindak lanjut divisi masing-masing:\n` +
      `https://apologetislamindonesia.or.id/portal/#disposisi`;

    App.showWhatsAppRelayModal(primaryContact.name, `${primaryContact.divName} (${targets.length} Divisi)`, primaryContact.phone, msg);
  }

  function submitLaporanDisposisi(smId) {
    if (!Auth.hasPermission('disposisi:report')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi pelaksana yang berwenang mengirimkan laporan tindak lanjut.', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const sm = db.suratMasuk.find(s => s.id === smId);
    if (!sm) return;

    if (user.role === 'ketua_divisi') {
      if (!sm.targetDivisi || !sm.targetDivisi.includes(user.divisi)) {
        const targetNames = (sm.targetDivisi || []).map(code => CONFIG.DIVISIONS.find(d => d.code === code)?.name || code).join(', ');
        App.showToast(`Akses Ditolak: Disposisi ini ditujukan untuk ${targetNames}, bukan untuk divisi Anda (${user.divisi}).`, 'error');
        return;
      }
    }

    if (!user.isNationalExecutive && sm.tenantId !== user.tenantId) {
      App.showToast('Akses Ditolak: Disposisi ini berada di luar yurisdiksi wilayah kepengurusan Anda.', 'error');
      return;
    }

    const text = document.getElementById(`laporan-disp-${smId}`)?.value?.trim();
    if (!text) {
      App.showToast('Harap tuliskan laporan tindak lanjut.', 'error');
      return;
    }

    sm.laporanPerDivisi = sm.laporanPerDivisi || {};
    const targetDivs = Array.isArray(sm.targetDivisi) && sm.targetDivisi.length > 0 ? sm.targetDivisi : ['umum'];
    const divKey = user.divisi || targetDivs.find(c => !sm.laporanPerDivisi[c]) || targetDivs[0];
    const divLabel = divKey ? `Divisi ${divKey.toUpperCase()}` : user.category;

    sm.laporanPerDivisi[divKey] = {
      text: text,
      reporter: user.fullName,
      at: App.util.formatWaktu()
    };

    const allDone = targetDivs.every(code => Boolean(sm.laporanPerDivisi[code]));
    sm.statusDisposisi = allDone ? 'SELESAI' : 'IN_PROGRESS';
    sm.laporanTindakLanjut = targetDivs
      .filter(c => sm.laporanPerDivisi[c])
      .map(c => `[${c.toUpperCase()}] ${sm.laporanPerDivisi[c].text} (${sm.laporanPerDivisi[c].reporter})`)
      .join(' | ');

    State.saveDatabase();
    State.logAudit('SUBMIT_LAPORAN_DISPOSISI', 'Disposisi', smId, { laporan: text, divisi: divKey, allDone });
    App.util.syncApiSafe('updateDisposisiProgress', { id: smId, divisi: divKey, laporan: text, statusDisposisi: sm.statusDisposisi });

    App.showToast(allDone
      ? 'Seluruh divisi telah melapor. Disposisi resmi berstatus SELESAI!'
      : `Laporan ${divLabel} tersimpan. Menunggu divisi tujuan lainnya.`
    );
    renderDisposisiWorkspace();

    const targetPejabat = App.util.resolveOfficerSafe('ketua', sm.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*LAPORAN PELAKSANAAN DISPOSISI (${allDone ? 'SELESAI PENUH' : 'PARSIAL'})*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel})\n\n` +
      `Divisi *${divLabel}* telah melaporkan tindak lanjut disposisi surat masuk:\n` +
      `• *No. Agenda:* ${sm.noAgenda}\n` +
      `• *Pengirim:* ${sm.asalSurat}\n` +
      `• *Perihal:* ${sm.perihal}\n` +
      `• *Laporan Hasil:* "${text}"\n` +
      `• *Pelapor:* ${user.fullName}\n` +
      `• *Status Disposisi:* ${sm.statusDisposisi}\n\n` +
      `Tinjau riwayat lengkap pada portal:\n` +
      `https://apologetislamindonesia.or.id/portal/#disposisi\n\n` +
      `_Pesan otomatis SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
  }

  function openTambahSuratMasukModal() {
    if (!Auth.hasPermission('surat_masuk:manage')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang mencatat agenda surat masuk.', 'error');
      return;
    }
    const modal = document.getElementById('modal-tambah-surat-masuk');
    if (!modal) return;

    const user = Auth.getCurrentUser();
    const nextAgenda = State.generateNextNomorAgenda(user.tenantId);

    const elAgendaDisplay = document.getElementById('sm-form-no-agenda-display');
    const elAsal = document.getElementById('sm-form-asal');
    const elNoAsli = document.getElementById('sm-form-no-asli');
    const elTglSurat = document.getElementById('sm-form-tgl-surat');
    const elTglTerima = document.getElementById('sm-form-tgl-terima');
    const elPerihal = document.getElementById('sm-form-perihal');
    const elRingkasan = document.getElementById('sm-form-ringkasan');
    const elUrgensi = document.getElementById('sm-form-urgensi');
    const elRekomendasi = document.getElementById('sm-form-rekomendasi');
    const elDeadline = document.getElementById('sm-form-deadline');
    const elCatatan = document.getElementById('sm-form-catatan');

    if (elAgendaDisplay) elAgendaDisplay.textContent = nextAgenda;
    if (elAsal) elAsal.value = '';
    if (elNoAsli) elNoAsli.value = 'B-' + Math.floor(100 + Math.random() * 900) + '/SETJEN/XI/2026';
    if (elTglSurat) elTglSurat.value = App.util.formatTanggal();
    if (elTglTerima) elTglTerima.value = App.util.formatTanggal();
    if (elPerihal) elPerihal.value = '';
    if (elRingkasan) elRingkasan.value = '';
    if (elUrgensi) elUrgensi.value = 'SEGERA';
    if (elRekomendasi) elRekomendasi.value = 'Rekomendasi Sekretaris: Kaji secara mendalam dan tugaskan divisi pelaksana terkait untuk penanganan segera.';
    if (elDeadline) {
      const d = new Date(Date.now() + 7 * 86400000);
      elDeadline.value = App.util.formatTanggal(d);
    }
    if (elCatatan) elCatatan.value = '';

    modal.classList.remove('hidden');
  }

  function closeTambahSuratMasukModal() {
    const modal = document.getElementById('modal-tambah-surat-masuk');
    if (modal) modal.classList.add('hidden');
  }

  function setSmAsalChip(asalText) {
    const elAsal = document.getElementById('sm-form-asal');
    if (elAsal) {
      elAsal.value = asalText;
      elAsal.focus();
    }
  }

  function setSmRekomendasiChip(rekText) {
    const elRekomendasi = document.getElementById('sm-form-rekomendasi');
    if (elRekomendasi) {
      elRekomendasi.value = rekText;
      elRekomendasi.focus();
    }
  }

  function submitTambahSuratMasukModal() {
    if (!Auth.hasPermission('surat_masuk:manage')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang mencatat agenda surat masuk.', 'error');
      return;
    }

    const asal = document.getElementById('sm-form-asal')?.value?.trim();
    const perihal = document.getElementById('sm-form-perihal')?.value?.trim();

    if (!asal) {
      App.showToast('Harap isi asal / instansi pengirim surat.', 'error');
      document.getElementById('sm-form-asal')?.focus();
      return;
    }

    if (!perihal) {
      App.showToast('Harap isi perihal pokok surat masuk.', 'error');
      document.getElementById('sm-form-perihal')?.focus();
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const newAgenda = State.generateNextNomorAgenda(user.tenantId);

    // Dapatkan target divisi terpilih dari checklist
    const checkedDivisions = Array.from(document.querySelectorAll('input[name="sm_target_divisi"]:checked'))
      .map(cb => cb.value);
    const targetDivisi = checkedDivisions.length > 0 ? checkedDivisions : ['litbang', 'humas'];

    const noSuratAsli = document.getElementById('sm-form-no-asli')?.value?.trim() || ('B-' + Math.floor(100 + Math.random() * 900) + '/APII/XI/2026');
    const tglSurat = document.getElementById('sm-form-tgl-surat')?.value?.trim() || App.util.formatTanggal();
    const tglTerima = document.getElementById('sm-form-tgl-terima')?.value?.trim() || App.util.formatTanggal();
    const ringkasan = document.getElementById('sm-form-ringkasan')?.value?.trim() || ('Surat dinas resmi dari ' + asal);
    const urgensi = document.getElementById('sm-form-urgensi')?.value || 'SEGERA';
    const rekomendasi = document.getElementById('sm-form-rekomendasi')?.value?.trim() || 'Rekomendasi Sekretaris: Kaji secara mendalam dan tugaskan divisi pelaksana terkait.';
    const deadline = document.getElementById('sm-form-deadline')?.value?.trim() || App.util.formatTanggal(new Date(Date.now() + 7 * 86400000));
    const catatan = document.getElementById('sm-form-catatan')?.value?.trim() || '';
    const fileInput = document.getElementById('sm-form-file');
    const attachedFile = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

    const newSm = {
      id: 'SMK-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: user.tenantId,
      noAgenda: newAgenda,
      asalSurat: asal,
      noSuratAsli: noSuratAsli,
      tglSurat: tglSurat,
      tglTerima: tglTerima,
      perihal: perihal,
      ringkasan: ringkasan,
      pdfFileUrl: '#',
      attachmentName: attachedFile ? attachedFile.name : '',
      attachmentType: attachedFile ? attachedFile.type : '',
      attachmentSizeKb: attachedFile ? Math.max(1, Math.round(attachedFile.size / 1024)) : 0,
      statusDisposisi: 'PENDING_KETUA',
      drafRekomendasiSekretaris: rekomendasi,
      targetDivisi: targetDivisi,
      tingkatUrgensi: urgensi,
      instruksiKetua: '',
      batasWaktu: deadline,
      catatanTambahan: catatan,
      parafKetua: null,
      laporanPerDivisi: {},
      laporanTindakLanjut: ''
    };

    db.suratMasuk.unshift(newSm);
    State.saveDatabase();
    State.logAudit('RECORD_SURAT_MASUK', 'SuratMasuk', newSm.id, { agenda: newAgenda, perihal: perihal, asal: asal });
    App.util.syncApiSafe('saveSuratMasuk', newSm);

    closeTambahSuratMasukModal();
    App.showToast(`Surat masuk berhasil dicatat ke agenda resmi: ${newAgenda}`);
    renderDisposisiWorkspace();

    const targetPejabat = App.util.resolveOfficerSafe('ketua', user.tenantId);
    const targetDivNames = targetDivisi.map(cd => CONFIG.DIVISIONS.find(d => d.code === cd)?.name || cd).join(', ');

    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*NOTIFIKASI SURAT MASUK & REKOMENDASI DISPOSISI*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel})\n\n` +
      `Sekretariat telah meregistrasi surat dinas masuk baru ke Buku Agenda Digital:\n` +
      `• *No. Agenda:* ${newSm.noAgenda}\n` +
      `• *Pengirim:* ${newSm.asalSurat}\n` +
      `• *No. Surat Asli:* ${newSm.noSuratAsli}\n` +
      `• *Perihal:* ${newSm.perihal}\n` +
      `• *Urgensi:* ${newSm.tingkatUrgensi}\n` +
      `• *Rekomendasi Sekretaris:* ${newSm.drafRekomendasiSekretaris}\n` +
      `• *Rekomendasi Divisi:* ${targetDivNames}\n` +
      `• *Tenggat Waktu:* ${newSm.batasWaktu}\n\n` +
      `Mohon perkenan Ketua memberikan instruksi baku definitif & paraf digital melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#disposisi\n\n` +
      `_Pesan otomatis Buku Agenda Digital SIAP APII Enterprise v3.1_`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
  }

  return {
    render: renderDisposisiWorkspace,
    approveDisposisiKetua,
    submitLaporanDisposisi,
    openTambahSuratMasukModal,
    closeTambahSuratMasukModal,
    setSmAsalChip,
    setSmRekomendasiChip,
    submitTambahSuratMasukModal
  };
})();
