/**
 * SIAP APII Enterprise v3.2.0 - Workspace 9: Maktabah Apologetika, Konsultasi Aqidah & Risalah Musyawarah Pleno
 * Server-authoritative via Repo.loadWorkspace('maktabah') and Repo.call(...).
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.maktabah = (() => {
  let maktabahSearchQuery = '';
  let initialized = false;

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getModule() {
    return (typeof window !== 'undefined' && window.AppModules && window.AppModules.maktabah)
      ? window.AppModules.maktabah
      : null;
  }

  function getKnowledgeBaseList() {
    const mod = getModule();
    if (mod && typeof mod.getKnowledgeBase === 'function') return mod.getKnowledgeBase();
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      return Array.isArray(State.getDb().knowledgeBase) ? State.getDb().knowledgeBase : [];
    }
    return [];
  }

  function getConsultationsList() {
    const mod = getModule();
    if (mod && typeof mod.getConsultations === 'function') return mod.getConsultations();
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      return Array.isArray(State.getDb().consultations) ? State.getDb().consultations : [];
    }
    return [];
  }

  function getMeetingsList() {
    const mod = getModule();
    if (mod && typeof mod.getMeetings === 'function') return mod.getMeetings();
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      return Array.isArray(State.getDb().meetings) ? State.getDb().meetings : [];
    }
    return [];
  }

  function getRepoStatus() {
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      return Repo.status('maktabah');
    }
    return { state: 'ready', error: null };
  }

  function ensureStatusBanner() {
    if (typeof document === 'undefined') return null;
    let banner = document.getElementById('maktabah-repo-status');
    if (banner) return banner;
    const subtabMaktabah = document.getElementById('subtab-maktabah-content');
    if (subtabMaktabah && subtabMaktabah.parentNode && typeof document.createElement === 'function') {
      banner = document.createElement('div');
      banner.id = 'maktabah-repo-status';
      banner.className = 'hidden';
      banner.setAttribute('aria-live', 'polite');
      subtabMaktabah.parentNode.insertBefore(banner, subtabMaktabah);
    }
    return banner;
  }

  function ensureRisalahErrorNode() {
    if (typeof document === 'undefined') return null;
    let errEl = document.getElementById('risalah-form-error');
    if (errEl) return errEl;
    const keputusanEl = document.getElementById('risalah-form-keputusan');
    if (keputusanEl && keputusanEl.parentNode && keputusanEl.parentNode.parentNode && typeof document.createElement === 'function') {
      errEl = document.createElement('div');
      errEl.id = 'risalah-form-error';
      errEl.setAttribute('role', 'alert');
      errEl.className = 'hidden p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 text-xs font-medium';
      keputusanEl.parentNode.parentNode.insertBefore(errEl, keputusanEl.parentNode.nextSibling);
    }
    return errEl;
  }

  function setRisalahFormError(message) {
    const errEl = ensureRisalahErrorNode();
    if (!errEl) return;
    if (message) {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    } else {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  }

  function reloadMaktabahWorkspace() {
    const user = Auth.getCurrentUser();
    if (!user || typeof Repo === 'undefined' || typeof Repo.loadWorkspace !== 'function') return;
    return Repo.loadWorkspace('maktabah', { tenant: user.tenantId });
  }

  function copyMaktabahDalil(kbId) {
    const kb = getKnowledgeBaseList().find(k => k.id === kbId);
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

  function renderStatusBanner(repoStatus, hasAnyData) {
    const banner = ensureStatusBanner();
    if (!banner) return;
    if (repoStatus.state === 'loading') {
      banner.className = 'p-3.5 rounded-lg bg-slate-100 border border-slate-300 text-slate-800 text-xs font-medium';
      banner.setAttribute('role', 'status');
      banner.innerHTML = hasAnyData
        ? 'Memperbarui data Maktabah, Konsultasi Aqidah, dan Risalah Pleno dari server...'
        : 'Memuat data Maktabah Apologetika, Konsultasi Aqidah, dan Risalah Musyawarah...';
      return;
    }
    if (repoStatus.state === 'error') {
      banner.className = 'p-4 rounded-lg bg-red-50 border border-red-300 text-red-900 text-xs flex flex-wrap items-center justify-between gap-2';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div>
          <strong class="block font-bold">Gagal Memuat Data Maktabah</strong>
          <span>${escapeHtml(repoStatus.error || 'Terjadi gangguan jaringan saat mengambil data dari server.')}</span>
        </div>
        <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold text-xs">
          Coba Lagi
        </button>
      `;
      return;
    }
    banner.className = 'hidden';
    banner.innerHTML = '';
  }

  function renderMaktabahWorkspace() {
    const user = Auth.getCurrentUser();
    if (!user) return;
    const isRo = Auth.isReadOnly();
    const containerMaktabah = document.getElementById('maktabah-cards-list');
    const containerKonsultasi = document.getElementById('subtab-konsultasi-content');
    const containerRisalah = document.getElementById('subtab-risalah-content');

    const repoStatus = getRepoStatus();
    const kbList = getKnowledgeBaseList();
    const tickets = getConsultationsList();
    const meetings = getMeetingsList();
    const hasAnyData = kbList.length > 0 || tickets.length > 0 || meetings.length > 0;

    renderStatusBanner(repoStatus, hasAnyData);

    if (containerMaktabah) {
      if (repoStatus.state === 'loading' && kbList.length === 0) {
        containerMaktabah.innerHTML = `
          <div role="status" class="col-span-full p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
            <strong class="block text-slate-900 text-sm mb-1">Memuat Bank Dalil Maktabah...</strong>
            <span>Mengambil koleksi dalil Al-Qur'an, Hadits, dan referensi manuskrip dari server.</span>
          </div>
        `;
      } else if (repoStatus.state === 'error' && kbList.length === 0) {
        containerMaktabah.innerHTML = `
          <div role="alert" class="col-span-full p-6 rounded-lg bg-red-50 border border-red-300 text-xs text-red-900 flex flex-col gap-3">
            <div>
              <strong class="block text-sm">Bank Dalil Tidak Dapat Dimuat</strong>
              <p class="mt-1">${escapeHtml(repoStatus.error || 'Gagal menghubungi server API.')}</p>
            </div>
            <div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold text-xs">
                Coba Lagi
              </button>
            </div>
          </div>
        `;
      } else {
        const q = (maktabahSearchQuery || '').trim().toLowerCase();
        const filteredKb = kbList.filter(kb => {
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
          const emptyMsg = q
            ? 'Tidak ada entri dalil yang cocok dengan kata kunci pencarian. Coba hapus kata kunci atau muat ulang.'
            : 'Belum ada entri dalil tercatat di Maktabah Apologetika.';
          containerMaktabah.innerHTML = `
            <div class="col-span-full p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 flex flex-col items-start gap-3">
              <div>
                <strong class="block text-sm text-slate-900">Data Maktabah Kosong</strong>
                <p class="mt-1">${escapeHtml(emptyMsg)}</p>
              </div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs">
                Muat Ulang
              </button>
            </div>
          `;
        } else {
          containerMaktabah.innerHTML = filteredKb.map(kb => `
            <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col justify-between gap-3">
              <div>
                <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-900">${escapeHtml(kb.kategori)}</span>
                <h4 class="font-bold text-sm text-slate-900 mt-2">${escapeHtml(kb.topik)}</h4>
                <p class="text-xs text-slate-800 leading-relaxed mt-1.5 bg-slate-50 p-3 rounded border border-slate-200">${escapeHtml(kb.dalilText)}</p>
                <p class="text-[11px] text-slate-700 italic mt-2">Sumber: ${escapeHtml(kb.sumberReferensi)}</p>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
                <span class="text-[11px] text-slate-700">Kata Kunci: ${escapeHtml(kb.kataKunci)}</span>
                <button type="button" onclick="App.copyMaktabahDalil('${escapeHtml(kb.id)}')" class="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold text-[#064E3B] hover:bg-emerald-50">
                  Salin Dalil
                </button>
              </div>
            </div>
          `).join('');
        }
      }
    }

    if (containerKonsultasi) {
      const mod = getModule();
      const restricted = mod && typeof mod.isConsultationsRestricted === 'function'
        ? mod.isConsultationsRestricted()
        : (mod && typeof mod.canAccessConsultations === 'function' ? !mod.canAccessConsultations(user) : false);

      const canAnswer = !isRo && (
        user.role === 'superadmin' ||
        user.role === 'ketua' ||
        (user.role === 'ketua_divisi' && (user.divisi === 'litbang' || user.divisi === 'dakwah'))
      );

      let htmlK = `
        <div class="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-sm text-slate-900">Meja Konsultasi Aqidah Rahasia (${tickets.length} Tiket)</h3>
            <p class="text-xs text-slate-700 mt-0.5">Identitas penanya dirahasiakan secara kriptografis melalui SHA-256 Token Hash untuk menjaga privasi penuh jamaah &amp; pemohon.</p>
          </div>
          <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs">
            Muat Ulang
          </button>
        </div>
      `;

      if (restricted) {
        htmlK += `
          <div class="p-6 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
            <strong class="block text-sm mb-1">Akses Khusus Dewan Pakar &amp; Pimpinan</strong>
            <p>Meja Konsultasi Aqidah Rahasia hanya dapat diakses oleh Pimpinan, Dewan Pembina/Pengawas, serta Ketua Divisi Litbang dan Dakwah.</p>
          </div>
        `;
      } else if (repoStatus.state === 'loading' && tickets.length === 0) {
        htmlK += `<div role="status" class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">Memuat tiket konsultasi aqidah rahasia dari server...</div>`;
      } else if (repoStatus.state === 'error' && tickets.length === 0) {
        htmlK += `
          <div role="alert" class="p-6 rounded-lg bg-red-50 border border-red-300 text-xs text-red-900 flex flex-col gap-3">
            <p>${escapeHtml(repoStatus.error || 'Gagal memuat daftar konsultasi aqidah.')}</p>
            <div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold text-xs">Coba Lagi</button>
            </div>
          </div>
        `;
      } else if (tickets.length === 0) {
        htmlK += `<div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">Belum ada tiket konsultasi aqidah rahasia yang masuk.</div>`;
      } else {
        htmlK += tickets.map(t => {
          const isAnswered = t.status === 'TERJAWAB' && t.jawaban;
          return `
            <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div class="flex items-center gap-2">
                  <span class="tabular-nums font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-200">${escapeHtml(t.tiketNo)}</span>
                  <span class="font-mono text-[11px] text-slate-700">Hash: ${escapeHtml((t.tokenHash || '').substring(0, 14))}...</span>
                </div>
                <span class="px-2.5 py-0.5 rounded text-[11px] font-bold ${isAnswered ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}">
                  ${escapeHtml(t.status || 'MENUNGGU_JAWABAN')}
                </span>
              </div>
              <div>
                <h4 class="font-bold text-sm text-slate-900">${escapeHtml(t.topik)}</h4>
                <p class="text-xs text-slate-800 mt-1.5 leading-relaxed bg-slate-50 p-3 rounded border border-slate-200">${escapeHtml(t.pertanyaan)}</p>
              </div>
              ${isAnswered ? `
                <div class="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs">
                  <span class="font-bold text-emerald-950 block mb-1">Jawaban Resmi (${escapeHtml(t.curatedBy || 'Tim Litbang APII')} &bull; ${escapeHtml(App.util.formatTanggalDisplay(t.answeredAt))}):</span>
                  <p class="text-slate-900 leading-relaxed">${escapeHtml(t.jawaban)}</p>
                </div>
              ` : ''}
              ${canAnswer ? `
                <div class="flex flex-col gap-2 pt-2 border-t border-slate-200">
                  <label for="consult-reply-${escapeHtml(t.id)}" class="text-xs font-bold text-slate-800">${isAnswered ? 'Perbarui Jawaban Ilmiah:' : 'Tulis Jawaban Resmi &amp; Ilmiah:'}</label>
                  <textarea id="consult-reply-${escapeHtml(t.id)}" rows="2" placeholder="Tuliskan jawaban apologetika berbasis dalil Al-Qur'an, Hadits, dan manuskrip..." class="w-full px-3 py-2 rounded border border-slate-300 text-xs text-slate-900">${escapeHtml(t.jawaban || '')}</textarea>
                  <div class="flex justify-end">
                    <button type="button" id="btn-answer-consult-${escapeHtml(t.id)}" onclick="App.answerConsultation('${escapeHtml(t.id)}')" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs disabled:opacity-60 disabled:cursor-not-allowed">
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
      const scopedMeetings = meetings.filter(m => App.util.isScopedRecordVisible(m.tenantId));
      const canCreateRisalah = !isRo && (user.role === 'superadmin' || user.role === 'sekretaris' || user.role === 'ketua');
      let html2 = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p class="text-xs text-slate-700">Dokumentasi keputusan rapat pleno beserta pelacakan tindak lanjut ke Disposisi &amp; Program Kerja.</p>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-3 py-2 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs">
              Muat Ulang
            </button>
            ${canCreateRisalah ? `
              <button type="button" onclick="App.openTambahRisalahModal()" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] hover:bg-[#003527] text-white font-bold text-xs shadow-sm">
                + Catat Risalah Rapat Pleno
              </button>
            ` : ''}
          </div>
        </div>
      `;

      if (repoStatus.state === 'loading' && scopedMeetings.length === 0) {
        html2 += `<div role="status" class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">Memuat risalah musyawarah digital dari server...</div>`;
      } else if (repoStatus.state === 'error' && scopedMeetings.length === 0) {
        html2 += `
          <div role="alert" class="p-6 rounded-lg bg-red-50 border border-red-300 text-xs text-red-900 flex flex-col gap-3">
            <p>${escapeHtml(repoStatus.error || 'Gagal memuat risalah musyawarah pleno.')}</p>
            <div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold text-xs">Coba Lagi</button>
            </div>
          </div>
        `;
      } else if (scopedMeetings.length === 0) {
        html2 += `
          <div class="p-6 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
            <strong class="block text-sm text-slate-900 mb-1">Belum Ada Risalah Rapat Pleno</strong>
            <p>${canCreateRisalah ? 'Klik Catat Risalah Rapat Pleno untuk mendokumentasikan keputusan musyawarah pertama.' : 'Belum ada risalah rapat pleno pada wilayah ini.'}</p>
          </div>
        `;
      } else {
        scopedMeetings.forEach(m => {
          html2 += `
            <div class="p-5 rounded-lg bg-white border border-slate-200 shadow-sm flex flex-col gap-4">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <h4 class="font-bold text-sm text-slate-900">${escapeHtml(m.judulRapat)}</h4>
                  <span class="text-xs text-slate-700">Tanggal: ${escapeHtml(App.util.formatTanggalDisplay(m.tanggal))} &bull; Pimpinan: ${escapeHtml(m.pimpinanRapat)}${m.peserta ? ' &bull; Peserta: ' + escapeHtml(m.peserta) : ''}</span>
                </div>
                <span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 font-bold text-xs">BERPARAF DIGITAL</span>
              </div>
              <p class="text-xs text-slate-800 leading-relaxed">${escapeHtml(m.notulenText)}</p>
              <div class="p-3 rounded bg-slate-50 border border-slate-200 flex flex-col gap-2 text-xs">
                <span class="font-bold text-slate-900">Ekstraksi Action Items ke Divisi:</span>
                ${(m.actionItems || []).length === 0
                  ? '<p class="text-xs text-slate-700">Tidak ada item tindak lanjut terpisah.</p>'
                  : (m.actionItems || []).map((a, idx) => `
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-200 last:border-none">
                    <div>
                      <span class="text-slate-900 font-medium">&bull; ${escapeHtml(a.task)}</span>
                      <span class="text-[11px] text-slate-700 block sm:inline sm:ml-2">(PIC: <strong>${escapeHtml(a.pic || 'Divisi Terkait')}</strong>${a.dispatchedTo ? ' &bull; Terkait: ' + escapeHtml(a.dispatchedTo) : ''})</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                      ${(!a.dispatchedTo && canCreateRisalah) ? `
                        <button type="button" id="btn-dispatch-${escapeHtml(m.id)}-${idx}-disposisi" onclick="App.dispatchRisalahAction('${escapeHtml(m.id)}', ${idx}, 'disposisi')" class="min-h-[44px] px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed">
                          Kirim ke Disposisi
                        </button>
                        <button type="button" id="btn-dispatch-${escapeHtml(m.id)}-${idx}-proker" onclick="App.dispatchRisalahAction('${escapeHtml(m.id)}', ${idx}, 'proker')" class="min-h-[44px] px-3 py-1.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed">
                          Kirim ke Proker
                        </button>
                      ` : ''}
                      <span class="px-2 py-0.5 rounded text-[11px] font-bold ${a.status === 'SELESAI' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}">${escapeHtml(a.status)}</span>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        });
      }
      containerRisalah.innerHTML = html2;
    }
  }

  async function answerConsultation(ticketId) {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return null;
    }
    const ticket = getConsultationsList().find(c => c.id === ticketId);
    if (!ticket) return null;

    const replyText = document.getElementById(`consult-reply-${ticketId}`)?.value.trim();
    if (!replyText || replyText.length < 15) {
      App.showToast('Jawaban konsultasi wajib diisi minimal 15 karakter!', 'error');
      return null;
    }

    const btn = document.getElementById(`btn-answer-consult-${ticketId}`);
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
    }

    let res;
    try {
      res = await Repo.call('answerConsultation', {
        id: ticket.id,
        tiket_no: ticket.tiketNo,
        jawaban: replyText
      });
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }

    if (!res || !res.ok) {
      App.showToast((res && res.error) ? res.error : 'Gagal mengirim jawaban konsultasi.', 'error');
      return res || null;
    }

    const mod = getModule();
    if (mod && typeof mod.upsertConsultation === 'function' && res.data && res.data.consultation) {
      mod.upsertConsultation(res.data.consultation);
    }

    App.showToast(`Jawaban tiket ${ticket.tiketNo} berhasil dipublikasikan ke kanal verifikasi penanya!`);
    renderMaktabahWorkspace();
    return res;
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
    setRisalahFormError('');

    document.getElementById('modal-risalah-form')?.classList.remove('hidden');
  }

  function getSubmitRisalahButton() {
    return document.getElementById('btn-submit-risalah') ||
      document.querySelector('#modal-risalah-form button[type="submit"]');
  }

  async function submitRisalahForm() {
    if (Auth.isReadOnly()) return null;
    setRisalahFormError('');

    const judul = document.getElementById('risalah-form-judul')?.value.trim();
    const pimpinan = document.getElementById('risalah-form-pimpinan')?.value.trim();
    const peserta = document.getElementById('risalah-form-peserta')?.value.trim();
    const keputusanRaw = document.getElementById('risalah-form-keputusan')?.value.trim();

    if (!judul || !pimpinan || !keputusanRaw) {
      const msg = 'Judul rapat, pimpinan, dan poin keputusan wajib diisi!';
      setRisalahFormError(msg);
      App.showToast(msg, 'error');
      return null;
    }

    const user = Auth.getCurrentUser();
    const lines = keputusanRaw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const tanggal = App.util.formatTanggal();
    const actionItems = lines.map(line => ({
      task: line.replace(/^\d+[\.\)]\s*/, ''),
      pic: 'sekretaris',
      deadline: tanggal,
      status: 'PROGRES',
      dispatchedTo: null
    }));

    const submitBtn = getSubmitRisalahButton();
    const origText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan...';
    }

    let res;
    try {
      res = await Repo.call('saveMeetingPlenary', {
        wilayah_id: user.tenantId,
        judul_rapat: judul,
        tanggal,
        pimpinan_rapat: pimpinan,
        peserta: peserta || 'Pengurus BPH',
        notulen_text: lines.join(' '),
        action_items: actionItems,
        dokumentasi_url: ''
      });
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal menyimpan risalah rapat pleno.';
      setRisalahFormError(errMsg);
      App.showToast(errMsg, 'error');
      return res || null;
    }

    const mod = getModule();
    if (mod && typeof mod.upsertMeeting === 'function' && res.data && res.data.meeting) {
      const m = mod.upsertMeeting(res.data.meeting);
      if (m) {
        if (!m.pimpinanRapat || m.pimpinanRapat === user.username) m.pimpinanRapat = pimpinan;
        if (!m.peserta && peserta) m.peserta = peserta;
      }
    }

    App.closeModal('modal-risalah-form');
    App.showToast('Risalah Rapat Pleno berhasil disimpan dengan Paraf Digital!');
    renderMaktabahWorkspace();
    return res;
  }

  async function dispatchRisalahAction(meetingId, itemIdx, targetType) {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return null;
    }
    const meeting = getMeetingsList().find(m => m.id === meetingId);
    if (!meeting || !meeting.actionItems || !meeting.actionItems[itemIdx]) return null;

    const item = meeting.actionItems[itemIdx];
    const user = Auth.getCurrentUser();
    const btn = document.getElementById(`btn-dispatch-${meetingId}-${itemIdx}-${targetType}`);
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
    }

    let res;
    try {
      if (targetType === 'disposisi') {
        res = await Repo.call('saveSuratMasuk', {
          wilayah_id: user.tenantId,
          asal_surat: `Risalah Rapat: ${meeting.judulRapat}`,
          no_surat_asli: meeting.id,
          tgl_surat: meeting.tanggal || App.util.formatTanggal(),
          tgl_terima: App.util.formatTanggal(),
          perihal: item.task,
          ringkasan: `Tindak lanjut keputusan rapat pleno (${meeting.tanggal}).`,
          draf_rekomendasi: 'Mohon arahan Ketua untuk eksekusi tindak lanjut hasil rapat.',
          tujuan_divisi: ['dakwah'],
          tingkat_urgensi: 'Biasa',
          batas_waktu: App.util.formatTanggal(new Date(Date.now() + 7 * 86400000))
        }, { timeoutMs: 30000 });
      } else {
        res = await Repo.call('saveDivisiProgram', {
          wilayah_id: user.tenantId,
          divisi_kode: 'dakwah',
          nama_program: item.task,
          latar_belakang: `Amanat Risalah Rapat: ${meeting.judulRapat}`,
          target_sasaran: 'Kader & Jamaah APII',
          rab_nominal: 5000000,
          tgl_pelaksanaan: App.util.formatTanggal(new Date(Date.now() + 14 * 86400000)),
          kantong_syariah: 'INFAQ_DAKWAH',
          status: 'AJUKAN'
        });
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }

    if (!res || !res.ok) {
      App.showToast((res && res.error) ? res.error : 'Gagal mengirim action item rapat.', 'error');
      return res || null;
    }

    let dispatchedLabel = '';
    if (targetType === 'disposisi') {
      const noAgenda = (res.data && res.data.surat_masuk && res.data.surat_masuk.no_agenda) || '';
      dispatchedLabel = `Disposisi ${noAgenda || 'Baru'}`;
      if (typeof window !== 'undefined' && window.AppModules?.disposisi?.upsertFromServerResponse) {
        window.AppModules.disposisi.upsertFromServerResponse(res.data);
      }
    } else {
      const prkId = (res.data && res.data.program && res.data.program.id) || '';
      dispatchedLabel = `Proker ${prkId || 'Baru'}`;
      if (typeof window !== 'undefined' && window.AppModules?.proker?.upsertFromServerResponse) {
        window.AppModules.proker.upsertFromServerResponse(res.data);
      }
    }

    const mod = getModule();
    if (mod && typeof mod.markMeetingItemDispatched === 'function') {
      mod.markMeetingItemDispatched(meetingId, itemIdx, dispatchedLabel);
    }

    App.showToast(`Action item berhasil dikirim ke ${dispatchedLabel}!`);
    renderMaktabahWorkspace();
    return res;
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

  function bindDelegatedActions() {
    if (typeof document === 'undefined') return;
    const wsPane = document.getElementById('workspace-maktabah');
    if (wsPane && (!wsPane.dataset || wsPane.dataset.boundMaktabahReload !== '1')) {
      if (wsPane.dataset) wsPane.dataset.boundMaktabahReload = '1';
      wsPane.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-action="reload-maktabah"]')
          : null;
        if (btn) reloadMaktabahWorkspace();
      });
    }
  }

  function init() {
    if (!initialized) {
      initialized = true;
      bindDelegatedActions();
    }
    const maktabahInput = document.getElementById('maktabah-search-input');
    if (maktabahInput && !maktabahInput._hasSearchListener) {
      maktabahInput.addEventListener('input', (e) => {
        maktabahSearchQuery = e.target.value || '';
        renderMaktabahWorkspace();
      });
      maktabahInput._hasSearchListener = true;
    }
  }

  function resetTransientState() {
    maktabahSearchQuery = '';
    const maktabahInput = document.getElementById('maktabah-search-input');
    if (maktabahInput) maktabahInput.value = '';
    setRisalahFormError('');
    if (typeof App !== 'undefined' && typeof App.closeModal === 'function') {
      App.closeModal('modal-risalah-form');
    }
    const mod = getModule();
    if (mod && typeof mod.resetCache === 'function') {
      mod.resetCache();
    }
  }

  return {
    render: renderMaktabahWorkspace,
    init,
    resetTransientState,
    reload: reloadMaktabahWorkspace,
    switchMaktabahSubTab,
    copyMaktabahDalil,
    answerConsultation,
    openTambahRisalahModal,
    submitRisalahForm,
    dispatchRisalahAction
  };
})();
