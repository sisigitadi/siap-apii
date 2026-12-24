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
      errEl.className = 'hidden p-3 rounded-lg bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium';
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
      banner.className = 'p-3.5 rounded-lg bg-surface-container border border-surface-container-highest text-on-surface text-xs font-medium';
      banner.setAttribute('role', 'status');
      banner.innerHTML = hasAnyData
        ? 'Memperbarui data Maktabah, Konsultasi Aqidah, dan Risalah Pleno dari server...'
        : 'Memuat data Maktabah Apologetika, Konsultasi Aqidah, dan Risalah Musyawarah...';
      return;
    }
    if (repoStatus.state === 'error') {
      banner.className = 'p-4 rounded-lg bg-error-container border border-tertiary/35 text-on-error-container text-xs flex flex-wrap items-center justify-between gap-2';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div>
          <strong class="block font-bold">Gagal Memuat Data Maktabah</strong>
          <span>${escapeHtml(repoStatus.error || 'Terjadi gangguan jaringan saat mengambil data dari server.')}</span>
        </div>
        <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs">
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
          <div role="status" class="col-span-full p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant">
            <strong class="block text-on-surface text-sm mb-1">Memuat Bank Dalil Maktabah...</strong>
            <span>Mengambil koleksi dalil Al-Qur'an, Hadits, dan referensi manuskrip dari server.</span>
          </div>
        `;
      } else if (repoStatus.state === 'error' && kbList.length === 0) {
        containerMaktabah.innerHTML = `
          <div role="alert" class="col-span-full p-6 rounded-lg bg-error-container border border-tertiary/35 text-xs text-on-error-container flex flex-col gap-3">
            <div>
              <strong class="block text-sm">Bank Dalil Tidak Dapat Dimuat</strong>
              <p class="mt-1">${escapeHtml(repoStatus.error || 'Gagal menghubungi server API.')}</p>
            </div>
            <div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs">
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
            <div class="col-span-full p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant flex flex-col items-start gap-3">
              <div>
                <strong class="block text-sm text-on-surface">Data Maktabah Kosong</strong>
                <p class="mt-1">${escapeHtml(emptyMsg)}</p>
              </div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
                Muat Ulang
              </button>
            </div>
          `;
        } else {
          containerMaktabah.innerHTML = filteredKb.map(kb => `
            <div class="p-5 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col justify-between gap-3">
              <div>
                <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-900">${escapeHtml(kb.kategori)}</span>
                <h4 class="font-bold text-sm text-on-surface mt-2">${escapeHtml(kb.topik)}</h4>
                <p class="text-xs text-on-surface leading-relaxed mt-1.5 bg-surface-container-low p-3 rounded border border-surface-container">${escapeHtml(kb.dalilText)}</p>
                <p class="text-[11px] text-on-surface-variant italic mt-2">Sumber: ${escapeHtml(kb.sumberReferensi)}</p>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-container text-xs">
                <span class="text-[11px] text-on-surface-variant">Kata Kunci: ${escapeHtml(kb.kataKunci)}</span>
                <button type="button" data-ws-action="copy-maktabah-dalil" data-id="${escapeHtml(kb.id)}" class="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold text-primary hover:bg-emerald-50">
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
        <div class="p-4 rounded-lg bg-surface-container-low border border-surface-container flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-sm text-on-surface">Meja Konsultasi Aqidah Rahasia (${tickets.length} Tiket)</h3>
            <p class="text-xs text-on-surface-variant mt-0.5">Identitas penanya dirahasiakan secara kriptografis melalui SHA-256 Token Hash untuk menjaga privasi penuh jamaah &amp; pemohon.</p>
          </div>
          <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-3 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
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
        htmlK += `<div role="status" class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant">Memuat tiket konsultasi aqidah rahasia dari server...</div>`;
      } else if (repoStatus.state === 'error' && tickets.length === 0) {
        htmlK += `
          <div role="alert" class="p-6 rounded-lg bg-error-container border border-tertiary/35 text-xs text-on-error-container flex flex-col gap-3">
            <p>${escapeHtml(repoStatus.error || 'Gagal memuat daftar konsultasi aqidah.')}</p>
            <div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs">Coba Lagi</button>
            </div>
          </div>
        `;
      } else if (tickets.length === 0) {
        htmlK += `<div class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant">Belum ada tiket konsultasi aqidah yang masuk.</div>`;
      } else {
        htmlK += tickets.map(t => {
          const isAnswered = t.status === 'TERJAWAB' && t.jawaban;
          return `
            <div data-record-id="${escapeHtml(t.id)}" class="p-5 bg-[#FFFFFF] border border-[#1F2937] flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-surface-container">
                <div class="flex items-center gap-2">
                  <span class="tabular-nums font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-surface-container text-on-surface border border-surface-container">${escapeHtml(t.tiketNo)}</span>
                  <span class="font-mono text-[11px] text-on-surface-variant">Hash: ${escapeHtml((t.tokenHash || '').substring(0, 14))}...</span>
                </div>
                <span class="px-2.5 py-0.5 rounded text-[11px] font-bold ${isAnswered ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}">
                  ${escapeHtml(t.status || 'MENUNGGU_JAWABAN')}
                </span>
              </div>
              <div>
                <h4 class="font-bold text-sm text-on-surface">${escapeHtml(t.topik)}</h4>
                <p class="text-xs text-on-surface mt-1.5 leading-relaxed bg-surface-container-low p-3 rounded border border-surface-container">${escapeHtml(t.pertanyaan)}</p>
              </div>
              ${isAnswered ? `
                <div class="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs">
                  <span class="font-bold text-emerald-950 block mb-1">Jawaban Resmi (${escapeHtml(t.curatedBy || 'Tim Litbang APII')} &bull; ${escapeHtml(App.util.formatTanggalDisplay(t.answeredAt))}):</span>
                  <p class="text-on-surface leading-relaxed">${escapeHtml(t.jawaban)}</p>
                </div>
              ` : ''}
              ${canAnswer ? `
                <div class="flex flex-col gap-2 pt-2 border-t border-surface-container">
                  <label for="consult-reply-${escapeHtml(t.id)}" class="text-xs font-bold text-on-surface">${isAnswered ? 'Perbarui Jawaban Ilmiah:' : 'Tulis Jawaban Resmi &amp; Ilmiah:'}</label>
                  <textarea id="consult-reply-${escapeHtml(t.id)}" rows="2" placeholder="Tuliskan jawaban apologetika berbasis dalil Al-Qur'an, Hadits, dan manuskrip..." class="w-full px-3 py-2 rounded border border-surface-container-highest text-xs text-on-surface">${escapeHtml(t.jawaban || '')}</textarea>
                  <div class="flex justify-end">
                    <button type="button" id="btn-answer-consult-${escapeHtml(t.id)}" data-ws-action="answer-consultation" data-id="${escapeHtml(t.id)}" class="min-h-[44px] px-4 py-2 rounded bg-primary hover:bg-primary-container text-white font-bold text-xs disabled:opacity-60 disabled:cursor-not-allowed">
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
          <p class="text-xs text-on-surface-variant">Dokumentasi keputusan rapat pleno beserta pelacakan tindak lanjut ke Disposisi &amp; Program Kerja.</p>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-3 py-2 rounded border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
              Muat Ulang
            </button>
            ${canCreateRisalah ? `
              <button type="button" onclick="App.openTambahRisalahModal()" class="min-h-[44px] px-4 py-2 rounded bg-primary hover:bg-primary-container text-white font-bold text-xs shadow-sm">
                + Catat Risalah Rapat Pleno
              </button>
            ` : ''}
          </div>
        </div>
      `;

      if (repoStatus.state === 'loading' && scopedMeetings.length === 0) {
        html2 += `<div role="status" class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant">Memuat risalah musyawarah digital dari server...</div>`;
      } else if (repoStatus.state === 'error' && scopedMeetings.length === 0) {
        html2 += `
          <div role="alert" class="p-6 rounded-lg bg-error-container border border-tertiary/35 text-xs text-on-error-container flex flex-col gap-3">
            <p>${escapeHtml(repoStatus.error || 'Gagal memuat risalah musyawarah pleno.')}</p>
            <div>
              <button type="button" data-action="reload-maktabah" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs">Coba Lagi</button>
            </div>
          </div>
        `;
      } else if (scopedMeetings.length === 0) {
        html2 += `
          <div class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-xs text-on-surface-variant">
            <strong class="block text-sm text-on-surface mb-1">Belum Ada Risalah Rapat Pleno</strong>
            <p>${canCreateRisalah ? 'Klik Catat Risalah Rapat Pleno untuk mencatat keputusan musyawarah.' : 'Belum ada risalah rapat pleno pada wilayah ini.'}</p>
          </div>
        `;
      } else {
        const canParafRisalah = !isRo && (user.role === 'superadmin' || user.role === 'ketua');
        const canCreateDisposisi = !isRo && ['superadmin', 'ketua', 'sekretaris'].includes(user.role);
        const canOpenDisposisi = typeof Auth !== 'undefined' && typeof Auth.canAccessWorkspace === 'function'
          ? Auth.canAccessWorkspace('disposisi')
          : true;

        scopedMeetings.forEach(m => {
          const hasKetuaParaf = Boolean(m.parafKetua) || /ketua|dio pratama/i.test(m.parafPimpinan || '');
          const parafBadgeHtml = hasKetuaParaf
            ? `<span class="px-2.5 py-1 rounded-[3px] bg-[#EAF3E0] text-[#143D17] font-mono font-bold text-xs border border-[#1E6B2E]">PARAF KETUA: ${escapeHtml(m.parafKetua || m.parafPimpinan)}</span>`
            : `<span class="px-2.5 py-1 rounded-[3px] bg-[#FCF1DF] text-[#7A4B12] font-mono font-bold text-xs border border-[#D9E2DC]">MENUNGGU PARAF KETUA</span>`;

          html2 += `
            <div data-record-id="${escapeHtml(m.id)}" class="p-5 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-4">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-surface-container">
                <div>
                  <h4 class="font-bold text-sm text-on-surface">${escapeHtml(m.judulRapat)}</h4>
                  <span class="text-xs text-on-surface-variant">Tanggal: ${escapeHtml(App.util.formatTanggalDisplay(m.tanggal))} &bull; Pimpinan: ${escapeHtml(m.pimpinanRapat)}${m.peserta ? ' &bull; Peserta: ' + escapeHtml(m.peserta) : ''}</span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  ${parafBadgeHtml}
                  ${(!hasKetuaParaf && canParafRisalah) ? `
                    <button type="button" data-action="paraf-risalah" data-meeting-id="${escapeHtml(m.id)}" class="min-h-[44px] px-3.5 py-2 rounded bg-primary hover:bg-primary-container text-white font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm">
                      <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
                      <span>Berikan Paraf Eksekutif Ketua</span>
                    </button>
                  ` : ''}
                </div>
              </div>
              <p class="text-xs text-on-surface leading-relaxed">${escapeHtml(m.notulenText)}</p>
              <div class="p-3 rounded bg-surface-container-low border border-surface-container flex flex-col gap-2 text-xs">
                <span class="font-bold text-on-surface">Ekstraksi Action Items ke Divisi:</span>
                ${(m.actionItems || []).length === 0
                  ? '<p class="text-xs text-on-surface-variant">Tidak ada item tindak lanjut terpisah.</p>'
                  : (m.actionItems || []).map((a, idx) => {
                    const linkedDisposisiId = a.disposisiId || '';
                    const linkedDisposisiNo = a.disposisiNo || '';
                    const isLinkedDisposisi = Boolean(linkedDisposisiId || linkedDisposisiNo);
                    const navTargetId = linkedDisposisiId || linkedDisposisiNo;
                    const disposisiLabel = linkedDisposisiNo || linkedDisposisiId;
                    let disposisiBtnHtml = '';
                    if (isLinkedDisposisi) {
                      if (canOpenDisposisi) {
                        disposisiBtnHtml = `
                          <button type="button" id="btn-open-disposisi-${escapeHtml(m.id)}-${idx}" data-action="open-disposisi" data-record-id="${escapeHtml(navTargetId)}" class="min-h-[44px] px-3 py-1.5 rounded bg-primary hover:bg-primary-container text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm">
                            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
                            <span>Buka Disposisi ${escapeHtml(disposisiLabel)}</span>
                          </button>
                        `;
                      } else {
                        disposisiBtnHtml = `<span class="px-2.5 py-1 rounded-[3px] bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E] text-[11px] font-mono font-bold">Disposisi Terkait: ${escapeHtml(disposisiLabel)}</span>`;
                      }
                    } else if (canCreateDisposisi) {
                      disposisiBtnHtml = `
                        <button type="button" id="btn-dispatch-${escapeHtml(m.id)}-${idx}-disposisi" data-ws-action="dispatch-risalah-action" data-id="${escapeHtml(m.id)}" data-arg="${idx}" data-arg2="disposisi" class="min-h-[44px] px-3 py-1.5 rounded bg-surface-container hover:bg-surface-container-high text-on-surface border border-surface-container-highest text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed">
                          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">add_task</span>
                          <span>Buat Disposisi Baru</span>
                        </button>
                      `;
                    }

                    const prokerBtnHtml = (!a.dispatchedTo && canCreateRisalah)
                      ? `
                        <button type="button" id="btn-dispatch-${escapeHtml(m.id)}-${idx}-proker" data-ws-action="dispatch-risalah-action" data-id="${escapeHtml(m.id)}" data-arg="${idx}" data-arg2="proker" class="min-h-[44px] px-3 py-1.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 text-xs font-semibold whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed">
                          Kirim ke Proker
                        </button>
                      `
                      : '';

                    return `
                      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-surface-container last:border-none">
                        <div>
                          <span class="text-on-surface font-medium">&bull; ${escapeHtml(a.task)}</span>
                          <span class="text-[11px] text-on-surface-variant block sm:inline sm:ml-2">(PIC: <strong>${escapeHtml(a.pic || 'Divisi Terkait')}</strong>${a.dispatchedTo ? ' &bull; Terkait: ' + escapeHtml(a.dispatchedTo) : ''})</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-2 shrink-0">
                          ${disposisiBtnHtml}
                          ${prokerBtnHtml}
                          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${a.status === 'SELESAI' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}">${escapeHtml(a.status)}</span>
                        </div>
                      </div>
                    `;
                  }).join('')}
              </div>
            </div>
          `;
        });
      }
      containerRisalah.innerHTML = html2;
    }

    if (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function') {
      const focusTarget = App.util.consumeFocusTarget('maktabah');
      if (focusTarget) {
        if (focusTarget.subTab) switchMaktabahSubTab(focusTarget.subTab);
        if (focusTarget.recordId && typeof App.util.highlightFocusElement === 'function') {
          App.util.highlightFocusElement(focusTarget.recordId);
        }
      }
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

    App.showToast(`Jawaban tiket ${ticket.tiketNo} berhasil dikirim ke penanya.`);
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

  async function executeDispatchRisalahAction(meeting, item, meetingId, itemIdx, targetType) {
    const user = Auth.getCurrentUser();
    const btn = document.getElementById(`btn-dispatch-${meetingId}-${itemIdx}-${targetType}`);
    const origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
    }

    let res;
    try {
      if (targetType === 'disposisi') {
        const homeTenant = user.homeTenantId || user.tenantId || 'DPP_PUSAT';
        const isDppCrossTarget = homeTenant === 'DPP_PUSAT' && user.tenantId && user.tenantId !== 'DPP_PUSAT';
        res = await Repo.call('saveSuratMasuk', {
          source: 'maktabah_risalah',
          wilayah_id: user.tenantId,
          target_wilayah_id: isDppCrossTarget ? user.tenantId : undefined,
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
        btn.innerHTML = origHtml;
      }
    }

    if (!res || !res.ok) {
      App.showToast((res && res.error) ? res.error : 'Gagal mengirim action item rapat.', 'error');
      return res || null;
    }

    let dispatchedLabel = '';
    const linkMeta = {};
    if (targetType === 'disposisi') {
      const sm = (res.data && res.data.surat_masuk) || {};
      const disp = (res.data && res.data.disposisi) || sm.disposisi || {};
      const noAgenda = sm.no_agenda || '';
      const dispId = sm.id || disp.id || noAgenda;
      dispatchedLabel = `Disposisi ${noAgenda || dispId || 'Baru'}`;
      linkMeta.disposisiId = dispId;
      linkMeta.disposisiNo = noAgenda || dispId;
      if (typeof window !== 'undefined' && window.AppModules?.disposisi?.upsertFromServerResponse) {
        window.AppModules.disposisi.upsertFromServerResponse(res.data);
      }
    } else {
      const prkId = (res.data && res.data.program && res.data.program.id) || '';
      dispatchedLabel = `Proker ${prkId || 'Baru'}`;
      const prokerUpsert = (typeof window !== 'undefined' && (window.ProkerModule?.upsertProgramInCache || window.AppModules?.proker?.upsertProgramInCache || window.AppModules?.proker?.upsertFromServerResponse)) || null;
      if (typeof prokerUpsert === 'function') {
        prokerUpsert(res.data && res.data.program ? res.data.program : res.data);
      }
    }

    const mod = getModule();
    if (mod && typeof mod.markMeetingItemDispatched === 'function') {
      mod.markMeetingItemDispatched(meetingId, itemIdx, dispatchedLabel, linkMeta);
    }

    App.showToast(`Action item berhasil dikirim ke ${dispatchedLabel}!`);
    renderMaktabahWorkspace();
    return res;
  }

  async function dispatchRisalahAction(meetingId, itemIdx, targetType) {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return null;
    }
    const user = Auth.getCurrentUser();
    if (!user) return null;
    const meeting = getMeetingsList().find(m => m.id === meetingId);
    if (!meeting || !meeting.actionItems || !meeting.actionItems[itemIdx]) return null;

    const item = meeting.actionItems[itemIdx];
    if (targetType === 'disposisi') {
      if (item.disposisiId || item.disposisiNo) {
        App.switchWorkspace('disposisi', { recordId: item.disposisiId || item.disposisiNo });
        return null;
      }
      if (!['superadmin', 'ketua', 'sekretaris'].includes(user.role)) {
        App.showToast('Akses ditolak: Hanya Superadmin, Ketua, atau Sekretaris yang berwenang membuat disposisi baru.', 'error');
        return null;
      }
      if (typeof App !== 'undefined' && typeof App.openConfirmDialog === 'function') {
        App.openConfirmDialog(
          'Konfirmasi Buat Disposisi Baru',
          `Tindak lanjut "${item.task}" akan dicatat sebagai agenda Surat Masuk dan draf Disposisi baru. Lanjutkan?`,
          () => executeDispatchRisalahAction(meeting, item, meetingId, itemIdx, 'disposisi')
        );
        return null;
      }
    }

    return executeDispatchRisalahAction(meeting, item, meetingId, itemIdx, targetType);
  }

  async function parafRisalahKetua(meetingId) {
    if (Auth.isReadOnly()) {
      App.showToast('Akses ditolak: Akun peninjau / read-only.', 'error');
      return null;
    }
    const user = Auth.getCurrentUser();
    if (!user || !['superadmin', 'ketua'].includes(user.role)) {
      App.showToast('Akses ditolak: Hanya Ketua atau Superadmin yang berwenang memberikan paraf eksekutif.', 'error');
      return null;
    }
    const res = await Repo.call('parafMeetingPlenary', {
      id: meetingId,
      paraf_ketua: user.fullName
    });
    if (!res || !res.ok) {
      const msg = (res && res.code === 'UNKNOWN_ACTION')
        ? 'Endpoint paraf risalah belum tersedia di server GAS aktif.'
        : ((res && res.error) || 'Gagal menyimpan paraf eksekutif Ketua.');
      App.showToast(msg, 'error');
      return res || null;
    }
    const mod = getModule();
    if (mod && typeof mod.upsertMeeting === 'function' && res.data && res.data.meeting) {
      mod.upsertMeeting(res.data.meeting);
    }
    App.showToast('Paraf eksekutif Ketua pada Risalah Rapat Pleno berhasil disimpan!');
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
        b?.classList.remove('bg-slate-200', 'bg-surface-container', 'bg-surface-container-high', 'bg-[#FFFFFF]', 'text-slate-900', 'text-on-surface', 'text-[#1F2937]', 'border-[#D9E2DC]', 'font-semibold');
        b?.classList.add('bg-[#1F2937]', 'text-[#FFFFFF]', 'border-[#1F2937]', 'font-bold');
        p?.classList.remove('hidden');
      } else {
        b?.classList.remove('bg-[#064E3B]', 'bg-primary', 'bg-[#1F2937]', 'text-white', 'text-[#FFFFFF]', 'border-[#1F2937]', 'font-bold');
        b?.classList.add('bg-[#FFFFFF]', 'text-[#1F2937]', 'border-[#D9E2DC]', 'font-semibold');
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
        const reloadBtn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-action="reload-maktabah"]')
          : null;
        if (reloadBtn) {
          reloadMaktabahWorkspace();
          return;
        }
        const openDispBtn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-action="open-disposisi"]')
          : null;
        if (openDispBtn) {
          const recId = openDispBtn.getAttribute('data-record-id') || '';
          if (typeof App !== 'undefined' && typeof App.switchWorkspace === 'function') {
            App.switchWorkspace('disposisi', { recordId: recId });
          }
          return;
        }
        const parafBtn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-action="paraf-risalah"]')
          : null;
        if (parafBtn) {
          const mtgId = parafBtn.getAttribute('data-meeting-id');
          if (mtgId) parafRisalahKetua(mtgId);
        }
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
    dispatchRisalahAction,
    parafRisalahKetua
  };
})();
