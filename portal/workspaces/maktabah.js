/**
 * SIAP APII Enterprise - Workspace 9: Maktabah Apologetika, Konsultasi Aqidah & Risalah Musyawarah Pleno
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.maktabah = (() => {
  let maktabahSearchQuery = '';

  function copyMaktabahDalil(kbId) {
    const db = State.getDb();
    const kb = (db.knowledgeBase || []).find(k => k.id === kbId);
    if (!kb) return;
    const text = `${kb.topik}\n${kb.dalilText}\n(Sumber: ${kb.sumberReferensi})`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(() => {
        App.showToast('Dalil berhasil disalin untuk bahan ceramah mimbar!');
      }).catch(() => {
        App.showToast('Gagal mengakses clipboard peramban.', 'warning');
      });
    } else {
      App.showToast('Fitur clipboard tidak tersedia pada peramban ini.', 'warning');
    }
  }

  function renderMaktabahWorkspace() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    const isRo = Auth.isReadOnly();
    const containerMaktabah = document.getElementById('maktabah-cards-list');
    const containerKonsultasi = document.getElementById('subtab-konsultasi-content');
    const containerRisalah = document.getElementById('subtab-risalah-content');

    if (containerMaktabah) {
      const q = (maktabahSearchQuery || '').trim().toLowerCase();
      const filteredKb = (db.knowledgeBase || []).filter(kb => {
        if (!q) return true;
        return (
          (kb.topik || '').toLowerCase().includes(q) ||
          (kb.dalilText || '').toLowerCase().includes(q) ||
          (kb.kategori || '').toLowerCase().includes(q) ||
          (kb.kataKunci || '').toLowerCase().includes(q) ||
          (kb.sumberReferensi || '').toLowerCase().includes(q)
        );
      });

      if (filteredKb.length === 0) {
        containerMaktabah.innerHTML = `<div class="col-span-full p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 text-center">Tidak ada entri dalil yang cocok dengan kata kunci pencarian.</div>`;
      } else {
        containerMaktabah.innerHTML = filteredKb.map(kb => `
          <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col justify-between gap-3">
            <div>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900">${kb.kategori}</span>
              <h4 class="font-bold text-sm text-slate-900 mt-2">${kb.topik}</h4>
              <p class="text-xs text-slate-800 leading-relaxed mt-1.5 bg-slate-50 p-3 rounded border border-slate-200">${kb.dalilText}</p>
              <p class="text-[11px] text-slate-600 italic mt-2">Sumber: ${kb.sumberReferensi}</p>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-slate-200 text-[11px]">
              <span class="text-slate-600">Kata Kunci: ${kb.kataKunci}</span>
              <button type="button" onclick="App.copyMaktabahDalil('${kb.id}')" class="min-h-[44px] px-3 py-1.5 text-xs font-bold text-[#064E3B] hover:underline">
                Salin Dalil &rarr;
              </button>
            </div>
          </div>
        `).join('');
      }
    }

    if (containerKonsultasi) {
      const tickets = db.consultations || [];
      const canAnswer = !isRo && (
        user.role === 'superadmin' ||
        ((user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && (user.divisi === 'litbang' || user.divisi === 'dakwah'))
      );

      let htmlK = `
        <div class="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-sm text-slate-900">Meja Konsultasi Aqidah Rahasia (${tickets.length} Tiket)</h3>
            <p class="text-xs text-slate-600 mt-0.5">Identitas penanya dirahasiakan secara kriptografis melalui SHA-256 Token Hash untuk menjaga privasi penuh jamaah &amp; pemohon.</p>
          </div>
        </div>
      `;

      if (tickets.length === 0) {
        htmlK += `<div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 text-center">Belum ada tiket konsultasi masuk.</div>`;
      } else {
        htmlK += tickets.map(t => {
          const isAnswered = t.status === 'TERJAWAB' && t.jawaban;
          return `
            <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div class="flex items-center gap-2">
                  <span class="tabular-nums font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">${t.tiketNo}</span>
                  <span class="font-mono text-[10px] text-slate-600">Hash: ${(t.tokenHash || '').substring(0, 14)}...</span>
                </div>
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold ${isAnswered ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-800'}">
                  ${t.status || 'MENUNGGU_JAWABAN'}
                </span>
              </div>
              <div>
                <h4 class="font-bold text-sm text-slate-900">${t.topik}</h4>
                <p class="text-xs text-slate-700 mt-1.5 leading-relaxed bg-slate-50 p-3 rounded border border-slate-200">${t.pertanyaan}</p>
              </div>
              ${isAnswered ? `
                <div class="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs">
                  <span class="font-bold text-emerald-950 block mb-1">Jawaban Resmi (${t.curatedBy || 'Tim Litbang APII'} &bull; ${App.util.formatTanggalDisplay(t.answeredAt)}):</span>
                  <p class="text-slate-800 leading-relaxed">${t.jawaban}</p>
                </div>
              ` : ''}
              ${canAnswer ? `
                <div class="flex flex-col gap-2 pt-2 border-t border-slate-200">
                  <label for="consult-reply-${t.id}" class="text-[11px] font-bold text-slate-700">${isAnswered ? 'Perbarui Jawaban Ilmiah:' : 'Tulis Jawaban Resmi & Ilmiah:'}</label>
                  <textarea id="consult-reply-${t.id}" rows="2" placeholder="Tuliskan jawaban apologetika berbasis dalil Al-Qur'an, Hadits, dan manuskrip..." class="w-full px-3 py-2 rounded border border-slate-300 text-xs">${t.jawaban || ''}</textarea>
                  <div class="flex justify-end">
                    <button type="button" onclick="App.answerConsultation('${t.id}')" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs">
                      ${isAnswered ? 'Perbarui Jawaban Tiket' : 'Kirim Jawaban Tiket'}
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');
      }
      containerKonsultasi.innerHTML = htmlK;
    }

    if (containerRisalah) {
      const scopedMeetings = (db.meetings || []).filter(m => App.util.isScopedRecordVisible(m.tenantId));
      const canCreateRisalah = !isRo && (user.role === 'superadmin' || user.role === 'sekretaris');
      let html2 = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p class="text-xs text-slate-600">Dokumentasi keputusan rapat pleno beserta pelacakan tindak lanjut ke Disposisi &amp; Program Kerja.</p>
          ${canCreateRisalah ? `
            <button type="button" onclick="App.openTambahRisalahModal()" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs shadow-sm shrink-0">
              + Catat Risalah Rapat Pleno
            </button>
          ` : ''}
        </div>
      `;

      scopedMeetings.forEach(m => {
        html2 += `
          <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div>
                <h4 class="font-bold text-sm text-slate-900">${m.judulRapat}</h4>
                <span class="text-xs text-slate-600">Tanggal: ${App.util.formatTanggalDisplay(m.tanggal)} &bull; Pimpinan: ${m.pimpinanRapat}${m.peserta ? ' &bull; Peserta: ' + m.peserta : ''}</span>
              </div>
              <span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 font-bold text-xs">BERPARAF DIGITAL</span>
            </div>
            <p class="text-xs text-slate-800 leading-relaxed">${m.notulenText}</p>
            <div class="p-3 rounded bg-slate-50 border border-slate-200 flex flex-col gap-2 text-xs">
              <span class="font-bold text-slate-900">Ekstraksi Action Items ke Divisi:</span>
              ${(m.actionItems || []).map((a, idx) => `
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-200 last:border-none">
                  <div>
                    <span class="text-slate-900 font-medium">&bull; ${a.task}</span>
                    <span class="text-[11px] text-slate-600 block sm:inline sm:ml-2">(PIC: <strong>${a.pic || 'Divisi Terkait'}</strong>${a.dispatchedTo ? ' &bull; Terkait: ' + a.dispatchedTo : ''})</span>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    ${(!a.dispatchedTo && canCreateRisalah) ? `
                      <button type="button" onclick="App.dispatchRisalahAction('${m.id}', ${idx}, 'disposisi')" class="min-h-[36px] px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-[11px] font-semibold">
                        &rarr; Disposisi
                      </button>
                      <button type="button" onclick="App.dispatchRisalahAction('${m.id}', ${idx}, 'proker')" class="min-h-[36px] px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-semibold">
                        &rarr; Proker
                      </button>
                    ` : ''}
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${a.status === 'SELESAI' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-800'}">${a.status}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      });
      containerRisalah.innerHTML = html2;
    }
  }

  function answerConsultation(ticketId) {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return;
    }
    const db = State.getDb();
    const ticket = (db.consultations || []).find(c => c.id === ticketId);
    if (!ticket) return;

    const replyText = document.getElementById(`consult-reply-${ticketId}`)?.value.trim();
    if (!replyText || replyText.length < 15) {
      App.showToast('Jawaban konsultasi wajib diisi minimal 15 karakter!', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    ticket.jawaban = replyText;
    ticket.status = 'TERJAWAB';
    ticket.answeredAt = App.util.formatWaktu();
    ticket.curatedBy = `${user.fullName} (${CONFIG.ROLES[user.role]?.label || user.role})`;

    State.saveDatabase();
    State.logAudit('ANSWER_CONSULTATION', 'Consultation', ticket.id, { tiketNo: ticket.tiketNo });
    App.util.syncApiSafe('answerConsultation', { id: ticket.id, jawaban: replyText, curatedBy: ticket.curatedBy });

    App.showToast(`Jawaban tiket ${ticket.tiketNo} berhasil dipublikasikan ke kanal verifikasi penanya!`);
    renderMaktabahWorkspace();
  }

  function openTambahRisalahModal() {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return;
    }
    const user = Auth.getCurrentUser();
    if (user.role !== 'superadmin' && user.role !== 'ketua' && user.role !== 'sekretaris') {
      App.showToast('Akses ditolak: Hanya Sekretaris, Ketua, atau Superadmin yang mencatat risalah pleno.', 'error');
      return;
    }

    const jEl = document.getElementById('risalah-form-judul');
    const pEl = document.getElementById('risalah-form-pimpinan');
    const psEl = document.getElementById('risalah-form-peserta');
    const kEl = document.getElementById('risalah-form-keputusan');
    if (jEl) jEl.value = '';
    if (pEl) pEl.value = App.util.resolveOfficerSafe('ketua', user.tenantId).name;
    if (psEl) psEl.value = '';
    if (kEl) kEl.value = '';

    document.getElementById('modal-risalah-form')?.classList.remove('hidden');
  }

  function submitRisalahForm() {
    if (Auth.isReadOnly()) return;
    const judul = document.getElementById('risalah-form-judul')?.value.trim();
    const pimpinan = document.getElementById('risalah-form-pimpinan')?.value.trim();
    const peserta = document.getElementById('risalah-form-peserta')?.value.trim();
    const keputusanRaw = document.getElementById('risalah-form-keputusan')?.value.trim();

    if (!judul || !pimpinan || !keputusanRaw) {
      App.showToast('Judul rapat, pimpinan, dan poin keputusan wajib diisi!', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const lines = keputusanRaw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const newMeeting = {
      id: 'MTG-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: user.tenantId,
      judulRapat: judul,
      tanggal: App.util.formatTanggal(),
      pimpinanRapat: pimpinan,
      peserta: peserta || 'Pengurus BPH',
      notulenText: lines.join(' '),
      actionItems: lines.map(line => ({
        task: line.replace(/^\d+[\.\)]\s*/, ''),
        pic: 'sekretaris',
        deadline: App.util.formatTanggal(),
        status: 'PROGRES',
        dispatchedTo: null
      })),
      parafPimpinan: `${pimpinan} & ${user.fullName}`,
      dokumentasiUrl: '#'
    };

    db.meetings.unshift(newMeeting);
    State.saveDatabase();
    State.logAudit('CREATE_MEETING_MINUTES', 'Meeting', newMeeting.id, { judul });
    App.util.syncApiSafe('saveMeetingPlenary', { meeting: newMeeting });

    App.closeModal('modal-risalah-form');
    App.showToast('Risalah Rapat Pleno berhasil disimpan dengan Paraf Digital!');
    renderMaktabahWorkspace();
  }

  function dispatchRisalahAction(meetingId, itemIdx, targetType) {
    if (Auth.isReadOnly()) return;
    const db = State.getDb();
    const meeting = (db.meetings || []).find(m => m.id === meetingId);
    if (!meeting || !meeting.actionItems || !meeting.actionItems[itemIdx]) return;

    const item = meeting.actionItems[itemIdx];
    const user = Auth.getCurrentUser();

    if (targetType === 'disposisi') {
      const noAgenda = State.generateNextNomorAgenda ? State.generateNextNomorAgenda(user.tenantId) : 'AGENDA-' + ((db.suratMasuk?.length || 0) + 11);
      const newSm = {
        id: 'SMK-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: user.tenantId,
        noAgenda: noAgenda,
        asalSurat: `Risalah Rapat: ${meeting.judulRapat}`,
        noSuratAsli: meeting.id,
        tglSurat: meeting.tanggal || App.util.formatTanggal(),
        tglTerima: App.util.formatTanggal(),
        perihal: item.task,
        ringkasan: `Tindak lanjut keputusan rapat pleno (${meeting.tanggal}).`,
        pdfFileUrl: '#',
        statusDisposisi: 'PENDING_KETUA',
        drafRekomendasiSekretaris: 'Mohon arahan Ketua untuk eksekusi tindak lanjut hasil rapat.',
        targetDivisi: ['dakwah'],
        tingkatUrgensi: 'NORMAL',
        instruksiKetua: '',
        batasWaktu: App.util.formatTanggal(new Date(Date.now() + 7 * 86400000)),
        catatanTambahan: '',
        parafKetua: null,
        laporanPerDivisi: {},
        laporanTindakLanjut: ''
      };
      if (!Array.isArray(db.suratMasuk)) db.suratMasuk = [];
      db.suratMasuk.unshift(newSm);
      item.dispatchedTo = `Disposisi ${noAgenda}`;
    } else {
      const divDef = (CONFIG.DIVISIONS || []).find(d => d.code === 'dakwah') || { code: 'dakwah', name: 'Divisi Dakwah & Pendidikan' };
      const newPrk = {
        id: 'PRK-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: user.tenantId,
        divisiKode: divDef.code,
        divisiNama: divDef.name,
        namaProgram: item.task,
        latarBelakang: `Amanat Risalah Rapat: ${meeting.judulRapat}`,
        targetSasaran: 'Kader & Jamaah APII',
        rabNominal: 5000000,
        kantongSyariah: 'INFAQ',
        realisasiDana: 0,
        tglPelaksanaan: App.util.formatTanggal(new Date(Date.now() + 14 * 86400000)),
        status: 'AJUKAN',
        catatanKetua: 'Usulan turunan langsung dari Risalah Rapat Pleno.',
        lpjDriveUrl: '#',
        statusLpj: 'BELUM_MULAI',
        createdBy: user.fullName,
        createdAt: App.util.formatWaktu()
      };
      db.proker.unshift(newPrk);
      item.dispatchedTo = `Proker ${newPrk.id}`;
    }

    State.saveDatabase();
    State.logAudit('DISPATCH_MEETING_ACTION', 'Meeting', meeting.id, { targetType, itemIdx, dispatchedTo: item.dispatchedTo });
    App.showToast(`Action item berhasil dikirim ke ${item.dispatchedTo}!`);
    renderMaktabahWorkspace();
  }

  function switchMaktabahSubTab(tab) {
    const map = [
      { key: 'maktabah', btn: 'tab-btn-maktabah', pane: 'subtab-maktabah-content' },
      { key: 'konsultasi', btn: 'tab-btn-konsultasi', pane: 'subtab-konsultasi-content' },
      { key: 'risalah', btn: 'tab-btn-risalah', pane: 'subtab-risalah-content' }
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

  function init() {
    const maktabahInput = document.getElementById('maktabah-search-input');
    if (maktabahInput && !maktabahInput._hasSearchListener) {
      maktabahInput.addEventListener('input', (e) => {
        maktabahSearchQuery = e.target.value || '';
        renderMaktabahWorkspace();
      });
      maktabahInput._hasSearchListener = true;
    }
  }

  return {
    render: renderMaktabahWorkspace,
    init,
    resetTransientState: () => {
      maktabahSearchQuery = '';
      const maktabahInput = document.getElementById('maktabah-search-input');
      if (maktabahInput) maktabahInput.value = '';
    },
    switchMaktabahSubTab,
    copyMaktabahDalil,
    answerConsultation,
    openTambahRisalahModal,
    submitRisalahForm,
    dispatchRisalahAction
  };
})();
