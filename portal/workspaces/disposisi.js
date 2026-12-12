/**
 * SIAP APII Enterprise v3.2.0 - Workspace 3: Surat Masuk & Disposisi Multi-Divisi
 * Server-authoritative via Repo.loadWorkspace('disposisi') and Repo.call(...).
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.disposisi = (() => {
  const MAX_PDF_BYTES = 5 * 1024 * 1024;
  const MAX_IMAGE_BYTES = 500 * 1024;
  const ALLOWED_MIMES = ['image/webp', 'image/jpeg', 'image/png', 'application/pdf'];
  let initialized = false;
  let activeFocusRecordId = null;

  function getDisposisiPortalLink(recId) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.buildPortalDeepLink === 'function') {
      return App.util.buildPortalDeepLink('disposisi', recId);
    }
    return `#disposisi${recId ? '?id=' + encodeURIComponent(recId) : ''}`;
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getModule() {
    return (typeof window !== 'undefined' && window.AppModules && window.AppModules.disposisi)
      ? window.AppModules.disposisi
      : null;
  }

  function getCachedSuratMasuk() {
    const mod = getModule();
    if (mod && typeof mod.getSuratMasukList === 'function') {
      return mod.getSuratMasukList();
    }
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      return Array.isArray(db.suratMasuk) ? db.suratMasuk : [];
    }
    return [];
  }

  function getRepoStatus() {
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      return Repo.status('disposisi');
    }
    return { state: 'ready', error: null };
  }

  function isPendingKetuaStatus(status) {
    const s = String(status || '').toUpperCase();
    return s === 'PENDING_KETUA' || s === 'DRAFT_DISPOSISI' || s === 'MENUNGGU_DISPOSISI' || s === 'DRAF_SEKRETARIS';
  }

  function sanitizePreviewMediaUrl(rawUrl, mimeHint) {
    const clean = String(rawUrl || '').trim();
    if (!clean) return { url: '', mime: '' };
    const normMime = String(mimeHint || '').toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : String(mimeHint || '').toLowerCase().trim();
    const safeMimes = new Set(['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);
    const dataMatch = clean.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (dataMatch) {
      const m = dataMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataMatch[1].toLowerCase();
      if (!safeMimes.has(m)) return { url: '', mime: '' };
      return { url: `data:${m};base64,${dataMatch[2].replace(/\s+/g, '')}`, mime: m };
    }
    if (/^https?:\/\//i.test(clean) && (!normMime || safeMimes.has(normMime))) {
      return { url: clean, mime: normMime };
    }
    return { url: '', mime: '' };
  }

  function buildSafePreviewUrl(dataUrl, mime) {
    const sanitized = sanitizePreviewMediaUrl(dataUrl, mime);
    if (!sanitized.url) return '';
    if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && sanitized.url.startsWith('data:')) {
      try {
        const b64 = sanitized.url.split(',')[1] || '';
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: sanitized.mime });
        return URL.createObjectURL(blob);
      } catch (_e) {
        return sanitized.url;
      }
    }
    return sanitized.url;
  }

  function formatSizeLabel(bytes) {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function normalizeMimeType(file) {
    if (!file) return '';
    let mime = String(file.type || '').trim().toLowerCase();
    if (mime === 'image/jpg') mime = 'image/jpeg';
    if (!mime && file.name) {
      const lower = String(file.name).toLowerCase();
      if (lower.endsWith('.pdf')) mime = 'application/pdf';
      else if (lower.endsWith('.webp')) mime = 'image/webp';
      else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mime = 'image/jpeg';
      else if (lower.endsWith('.png')) mime = 'image/png';
    }
    return mime;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (typeof FileReader === 'undefined') {
        reject(new Error('FileReader tidak tersedia pada peramban ini.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca berkas dari perangkat.'));
      reader.readAsDataURL(file);
    });
  }

  function loadImageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      if (typeof Image === 'undefined') {
        reject(new Error('Konverter gambar tidak tersedia pada lingkungan ini.'));
        return;
      }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Berkas gambar rusak atau tidak dapat dibaca.'));
      img.src = dataUrl;
    });
  }

  function estimateDataUrlBytes(dataUrl) {
    const clean = String(dataUrl || '').replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    if (!clean) return 0;
    const pad = clean.endsWith('==') ? 2 : (clean.endsWith('=') ? 1 : 0);
    return Math.max(0, Math.floor((clean.length * 3) / 4) - pad);
  }

  async function compressImageToWebP(file, maxBytes = MAX_IMAGE_BYTES) {
    const rawDataUrl = await readFileAsDataUrl(file);
    const mime = normalizeMimeType(file);
    const baseName = String(file.name || 'lampiran').replace(/\.[^.]+$/, '') || 'lampiran';

    if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof Image === 'undefined') {
      const rawBytes = estimateDataUrlBytes(rawDataUrl);
      if (rawBytes >= maxBytes) {
        throw new Error('Ukuran gambar melebihi 500 KB dan tidak dapat dikompres di lingkungan ini.');
      }
      return {
        fileName: baseName + (mime === 'image/webp' ? '.webp' : ''),
        mimeType: mime,
        base64Data: rawDataUrl.replace(/^data:[^;]+;base64,/i, ''),
        dataUrl: rawDataUrl,
        sizeBytes: rawBytes
      };
    }

    const img = await loadImageFromDataUrl(rawDataUrl);
    const canvas = document.createElement('canvas');
    const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx) {
      throw new Error('Kanvas kompresi gambar tidak tersedia pada peramban ini.');
    }

    const maxDims = [1600, 1280, 960, 720, 540];
    const qualities = [0.85, 0.72, 0.58, 0.45, 0.35];

    for (let dIdx = 0; dIdx < maxDims.length; dIdx++) {
      const limit = maxDims[dIdx];
      let w = img.naturalWidth || img.width || 800;
      let h = img.naturalHeight || img.height || 600;
      if (w > limit || h > limit) {
        const scale = limit / Math.max(w, h);
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
      }
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (let qIdx = 0; qIdx < qualities.length; qIdx++) {
        const q = qualities[qIdx];
        const outUrl = canvas.toDataURL('image/webp', q);
        if (!outUrl.startsWith('data:image/webp;base64,')) {
          break;
        }
        const outBytes = estimateDataUrlBytes(outUrl);
        if (outBytes > 0 && outBytes < maxBytes) {
          return {
            fileName: `${baseName}.webp`,
            mimeType: 'image/webp',
            base64Data: outUrl.replace(/^data:[^;]+;base64,/i, ''),
            dataUrl: outUrl,
            sizeBytes: outBytes
          };
        }
      }
    }

    // Fallback check if input was already under 500KB and valid MIME
    const fallbackBytes = estimateDataUrlBytes(rawDataUrl);
    if (fallbackBytes > 0 && fallbackBytes < maxBytes && ALLOWED_MIMES.includes(mime)) {
      return {
        fileName: file.name || `${baseName}.webp`,
        mimeType: mime,
        base64Data: rawDataUrl.replace(/^data:[^;]+;base64,/i, ''),
        dataUrl: rawDataUrl,
        sizeBytes: fallbackBytes
      };
    }

    throw new Error('Gambar gagal dikompres di bawah batas 500 KB. Pilih berkas beresolusi lebih kecil.');
  }

  async function prepareAttachmentForUpload(file) {
    if (!file) return null;
    const mime = normalizeMimeType(file);
    if (!ALLOWED_MIMES.includes(mime)) {
      throw new Error('Format lampiran tidak diizinkan. Gunakan gambar (WebP, JPEG, PNG) atau PDF.');
    }
    if (mime === 'application/pdf') {
      if (file.size > MAX_PDF_BYTES) {
        throw new Error(`Ukuran dokumen PDF (${formatSizeLabel(file.size)}) melebihi batas maksimal 5 MB.`);
      }
      const dataUrl = await readFileAsDataUrl(file);
      const base64Data = dataUrl.replace(/^data:[^;]+;base64,/i, '');
      const decodedBytes = estimateDataUrlBytes(dataUrl);
      if (decodedBytes > MAX_PDF_BYTES) {
        throw new Error('Ukuran dokumen PDF melebihi batas maksimal 5 MB.');
      }
      return {
        fileName: file.name || 'surat-masuk.pdf',
        mimeType: 'application/pdf',
        base64Data,
        dataUrl,
        sizeBytes: decodedBytes || file.size
      };
    }
    return compressImageToWebP(file, MAX_IMAGE_BYTES);
  }

  function ensureModalFeedbackNodes() {
    if (typeof document === 'undefined') return {};
    let errEl = document.getElementById('sm-form-error');
    let fileStatusEl = document.getElementById('sm-form-file-status');
    const modal = document.getElementById('modal-tambah-surat-masuk');
    if (modal) {
      const fileInput = document.getElementById('sm-form-file');
      if (!fileStatusEl && fileInput && fileInput.parentNode && typeof document.createElement === 'function') {
        fileStatusEl = document.createElement('div');
        fileStatusEl.id = 'sm-form-file-status';
        fileStatusEl.className = 'text-[11px] text-on-surface-variant mt-1';
        fileInput.parentNode.appendChild(fileStatusEl);
      }
      if (!errEl && fileInput && fileInput.parentNode && fileInput.parentNode.parentNode && typeof document.createElement === 'function') {
        errEl = document.createElement('div');
        errEl.id = 'sm-form-error';
        errEl.setAttribute('role', 'alert');
        errEl.className = 'hidden p-3 rounded-lg bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium';
        fileInput.parentNode.parentNode.appendChild(errEl);
      }
    }
    return { errEl, fileStatusEl };
  }

  function setModalError(message) {
    const { errEl } = ensureModalFeedbackNodes();
    if (!errEl) return;
    if (message) {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    } else {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  }

  function ensureAttachmentModal() {
    if (typeof document === 'undefined') return null;
    let modal = document.getElementById('modal-disposisi-attachment');
    if (modal) return modal;
    if (!document.body || typeof document.createElement !== 'function') return null;

    modal = document.createElement('div');
    modal.id = 'modal-disposisi-attachment';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'disposisi-attachment-title');
    modal.className = 'fixed inset-0 z-50 bg-[#1B1712]/65 hidden flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="diwan-modal-card bg-[#FAF6EC] max-w-3xl w-full shadow-float border-2 border-[#1B1712] overflow-hidden flex flex-col max-h-[90vh]">
        <div class="p-4 bg-[#C49A6C] text-[#241A0E] border-b border-[#1B1712] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-[20px] text-[#9A3412]" aria-hidden="true">attachment</span>
            <h3 id="disposisi-attachment-title" class="font-display font-bold text-sm truncate">Pratinjau Lampiran Surat Masuk</h3>
          </div>
          <button type="button" onclick="App.closeModal('modal-disposisi-attachment')" class="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#1B1712]/10 text-[#241A0E]" aria-label="Tutup pratinjau lampiran">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div id="disposisi-attachment-body" class="p-5 overflow-y-auto flex-1 bg-[#F2ECDC]"></div>
        <div class="p-3 bg-[#FAF6EC] border-t border-[#1B1712] flex justify-end">
          <button type="button" onclick="App.closeModal('modal-disposisi-attachment')" class="min-h-[44px] px-4 py-2 border border-[#1B1712] bg-[#F2ECDC] hover:bg-[#DCD5C2] text-[#1B1712] font-semibold text-xs">Tutup</button>
        </div>
      </div>
    `;
    modal.addEventListener('click', (e) => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-action="retry-attachment"]') : null;
      if (!btn) return;
      previewAttachment(btn.getAttribute('data-file-id'), btn.getAttribute('data-title'));
    });
    if (modal.dataset) modal.dataset.boundRetry = '1';
    document.body.appendChild(modal);
    return modal;
  }

  async function previewAttachment(fileId, title) {
    if (!fileId) {
      App.showToast('Berkas lampiran belum tersedia di Drive Vault.', 'warning');
      return;
    }
    const modal = ensureAttachmentModal();
    const titleEl = document.getElementById('disposisi-attachment-title');
    const bodyEl = document.getElementById('disposisi-attachment-body');
    if (titleEl) {
      titleEl.textContent = title ? `Lampiran: ${title}` : 'Pratinjau Lampiran Surat Masuk';
    }
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="p-6 rounded-lg bg-surface-container-lowest border border-surface-container text-center text-xs text-on-surface-variant">
          <p class="font-semibold text-on-surface">Mengambil berkas privat dari Drive Vault...</p>
          <p class="mt-1 text-on-surface-variant">Memverifikasi hak akses wilayah dan peran pengurus.</p>
        </div>
      `;
    }
    if (modal) modal.classList.remove('hidden');

    const res = await Repo.call('getDriveFile', { file_id: fileId });
    if (!bodyEl) return;

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal memuat lampiran dari Drive Vault.';
      bodyEl.innerHTML = `
        <div role="alert" class="p-5 rounded-lg bg-error-container border border-tertiary/35 text-on-error-container text-xs flex flex-col gap-3">
          <div>
            <p class="font-bold">Lampiran tidak dapat ditampilkan</p>
            <p class="mt-1">${escapeHtml(errMsg)}</p>
          </div>
          <div>
            <button type="button" data-action="retry-attachment" data-file-id="${escapeHtml(fileId)}" data-title="${escapeHtml(title || '')}" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs">
              Coba Lagi
            </button>
          </div>
        </div>
      `;
      return;
    }

    const fileData = res.data || {};
    const rawMime = String(fileData.mime_type || 'application/octet-stream').toLowerCase().trim();
    const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const rawDataUrl = fileData.data_url || (fileData.base64_data ? `data:${mime};base64,${fileData.base64_data}` : '');
    const safeName = escapeHtml(fileData.name || 'lampiran-surat-masuk');
    const sizeText = formatSizeLabel(Number(fileData.size || 0));
    const safeUrlObj = sanitizePreviewMediaUrl(rawDataUrl, mime);

    if (!rawDataUrl) {
      bodyEl.innerHTML = `<p class="text-xs text-on-surface-variant">Data pratinjau berkas tidak tersedia.</p>`;
      return;
    }

    if (!safeUrlObj.url) {
      bodyEl.innerHTML = `
        <div role="alert" class="p-4 rounded-lg bg-error-container border border-tertiary/35 text-on-error-container text-xs flex flex-col gap-2">
          <p class="font-bold">Format berkas tidak aman untuk pratinjau</p>
          <p>Berkas (${escapeHtml(safeName)}, tipe: ${escapeHtml(mime)}) ditolak karena hanya WebP, JPEG, PNG, dan PDF yang diizinkan.</p>
        </div>
      `;
      return;
    }

    const previewHref = escapeHtml(buildSafePreviewUrl(safeUrlObj.url, safeUrlObj.mime || mime));

    if (mime === 'image/webp' || mime === 'image/jpeg' || mime === 'image/png') {
      bodyEl.innerHTML = `
        <div class="flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span class="font-mono font-semibold text-on-surface">${safeName} (${escapeHtml(sizeText)})</span>
            <a href="${previewHref}" download="${safeName}" class="min-h-[44px] px-3 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs inline-flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px]">download</span>
              <span>Unduh Gambar</span>
            </a>
          </div>
          <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center justify-center">
            <img src="${previewHref}" alt="${safeName}" class="max-w-full max-h-[60vh] object-contain rounded"/>
          </div>
        </div>
      `;
      return;
    }

    if (mime === 'application/pdf') {
      bodyEl.innerHTML = `
        <div class="flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span class="font-mono font-semibold text-on-surface">${safeName} (${escapeHtml(sizeText)})</span>
            <a href="${previewHref}" download="${safeName}" class="min-h-[44px] px-3 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs inline-flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px]">download</span>
              <span>Unduh PDF</span>
            </a>
          </div>
          <iframe src="${previewHref}" title="${safeName}" class="w-full h-[60vh] rounded-lg border border-surface-container-highest bg-surface-container-lowest"></iframe>
        </div>
      `;
      return;
    }
  }

  async function reloadDisposisiWorkspace() {
    const user = Auth.getCurrentUser();
    if (!user || typeof Repo === 'undefined' || typeof Repo.loadWorkspace !== 'function') return;
    await Repo.loadWorkspace('disposisi', { tenant: user.tenantId });
  }

  function renderDisposisiWorkspace() {
    const user = Auth.getCurrentUser();
    const container = document.getElementById('disposisi-list');
    if (!container || !user) return;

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
        dispNoticeText.innerHTML = '<strong>Kewenangan Pimpinan Eksekutif:</strong> Sekretariat bertugas mencatat surat masuk agenda dinas &amp; telaah rekomendasi. Kewenangan Anda adalah memilih 5 instruksi baku definitif &amp; memberikan paraf digital.';
      } else if (user.role === 'ketua_divisi') {
        dispNotice.classList.remove('hidden');
        dispNoticeText.innerHTML = `<strong>Kewenangan Divisi Pelaksana (${escapeHtml(user.category || user.divisi || '')}):</strong> Tinjau instruksi Ketua dan laporkan tindak lanjut divisi setelah tugas selesai dilaksanakan.`;
      } else if (user.isPembinaReadOnly || user.isPengawasReadOnly) {
        dispNotice.classList.remove('hidden');
        dispNoticeText.innerHTML = '<strong>Mode Tinjauan / Audit (Read-Only):</strong> Pemantauan arus surat masuk, alur disposisi, dan pelaporan tindak lanjut divisi.';
      } else {
        dispNotice.classList.add('hidden');
      }
    }

    const repoStatus = getRepoStatus();
    const allSm = getCachedSuratMasuk();
    const isDivRole = (user.role === 'ketua_divisi' || user.role === 'anggota_divisi') && !!user.divisi;
    const visibleSm = allSm.filter(sm =>
      App.util.isScopedRecordVisible(sm.tenantId, isDivRole ? sm.targetDivisi : null)
    );

    // Loading state when no data has been cached yet
    if (repoStatus.state === 'loading' && visibleSm.length === 0) {
      container.innerHTML = `
        <div role="status" aria-live="polite" class="p-6 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-2 text-xs text-on-surface-variant">
          <p class="font-bold text-sm text-on-surface">Memuat Agenda Surat Masuk dan Lembar Disposisi...</p>
          <p>Menyelaraskan daftar surat masuk dan progres tindak lanjut divisi untuk wilayah aktif.</p>
        </div>
      `;
      return;
    }

    // Error state with Retry button (antislop R-27)
    if (repoStatus.state === 'error' && visibleSm.length === 0) {
      container.innerHTML = `
        <div role="alert" class="p-6 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container flex flex-col gap-3 text-xs">
          <div>
            <h3 class="font-display font-bold text-sm text-red-950">Gagal Memuat Surat Masuk &amp; Disposisi</h3>
            <p class="mt-1 leading-relaxed">${escapeHtml(repoStatus.error || 'Terjadi gangguan koneksi ke server saat memuat agenda disposisi.')}</p>
          </div>
          <div>
            <button type="button" data-action="reload-disposisi" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs">
              Coba Lagi
            </button>
          </div>
        </div>
      `;
      return;
    }

    let statusBannerHtml = '';
    if (repoStatus.state === 'loading') {
      statusBannerHtml = `
        <div role="status" aria-live="polite" class="p-3 rounded-lg bg-surface-container border border-surface-container-highest text-on-surface text-xs font-medium">
          Memperbarui data surat masuk dan disposisi dari server...
        </div>
      `;
    } else if (repoStatus.state === 'error') {
      statusBannerHtml = `
        <div role="alert" class="p-3 rounded-lg bg-error-container border border-tertiary/35 text-on-error-container text-xs flex flex-wrap items-center justify-between gap-2">
          <span><strong>Gagal menyegarkan data:</strong> ${escapeHtml(repoStatus.error || 'Koneksi bermasalah.')}</span>
          <button type="button" data-action="reload-disposisi" class="min-h-[44px] px-3 py-1.5 rounded bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs">Coba Lagi</button>
        </div>
      `;
    }

    if (visibleSm.length === 0) {
      const canCreateSm = Auth.hasPermission('surat_masuk:manage');
      const emptyDesc = canCreateSm
        ? 'Belum ada surat masuk tercatat pada wilayah ini. Catat surat masuk pertama untuk menerbitkan nomor agenda dan draf disposisi.'
        : (isDivRole
          ? 'Belum ada lembar disposisi yang ditujukan ke divisi Anda pada wilayah aktif.'
          : 'Belum ada agenda surat masuk yang tercatat pada wilayah ini.');
      container.innerHTML = statusBannerHtml + `
        <div class="p-6 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3 text-xs text-on-surface-variant">
          <div>
            <h3 class="font-display font-bold text-sm text-on-surface">Belum Ada Surat Masuk &amp; Disposisi</h3>
            <p class="mt-1">${escapeHtml(emptyDesc)}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${canCreateSm ? `
              <button type="button" onclick="App.openTambahSuratMasukModal()" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs">
                Catat Surat Masuk Baru
              </button>
            ` : ''}
            <button type="button" data-action="reload-disposisi" class="min-h-[44px] px-4 py-2 rounded-lg border border-surface-container-highest bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs">
              Muat Ulang
            </button>
          </div>
        </div>
      `;
      return;
    }

    let html = statusBannerHtml;
    const focusTarget = (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function')
      ? App.util.consumeFocusTarget('disposisi')
      : null;
    if (focusTarget && focusTarget.recordId) {
      activeFocusRecordId = focusTarget.recordId;
    }

    const mod = getModule();
    const isValidReport = (entry) => {
      if (mod && typeof mod.isValidDivisiReport === 'function') {
        return mod.isValidDivisiReport(entry);
      }
      if (!entry || typeof entry !== 'object') return false;
      const t = String(entry.text || entry.laporan || '').trim();
      const r = String(entry.reporter || entry.reporterName || entry.reporter_name || entry.reported_by || entry.reportedBy || entry.pelapor || '').trim();
      return Boolean(t && t !== '-' && t.toLowerCase() !== 'undefined' && r && r !== '-' && r.toLowerCase() !== 'undefined');
    };

    visibleSm.forEach((sm) => {
      const isPendingKetua = isPendingKetuaStatus(sm.statusDisposisi);
      const targetDivs = Array.isArray(sm.targetDivisi) ? sm.targetDivisi : [];
      const rawLaporan = sm.laporanPerDivisi;
      const laporanMap = (mod && typeof mod.parseLaporanPerDivisi === 'function')
        ? mod.parseLaporanPerDivisi(rawLaporan)
        : (typeof Adapters !== 'undefined' && typeof Adapters.normalizeLaporanPerDivisi === 'function'
          ? Adapters.normalizeLaporanPerDivisi(rawLaporan)
          : (rawLaporan && typeof rawLaporan === 'object' ? rawLaporan : {}));
      const reportedDivs = targetDivs.filter(code => isValidReport(laporanMap[code]));

      const targetDivisiBadges = targetDivs.map((code) => {
        const divDef = CONFIG.DIVISIONS.find(d => d.code === code);
        const done = isValidReport(laporanMap[code]);
        return `<span class="px-2 py-0.5 rounded text-[11px] font-bold ${done ? 'bg-emerald-800 text-white' : 'bg-on-surface text-surface-container-lowest'}">${escapeHtml(divDef ? divDef.name : code)}${done ? ' (Selesai)' : ''}</span>`;
      }).join(' ');

      const attachmentFileId = sm.pdfFileId || (mod && mod.extractDriveFileId ? mod.extractDriveFileId(sm.pdfFileUrl) : '');
      const hasAttachment = Boolean(attachmentFileId) || (sm.pdfFileUrl && sm.pdfFileUrl !== '#');
      let attachmentHtml = '';
      if (hasAttachment || sm.attachmentName) {
        const sizeLabel = sm.attachmentSizeKb ? ` (${sm.attachmentSizeKb} KB)` : '';
        const nameLabel = sm.attachmentName || 'Berkas Scan Surat Masuk';
        attachmentHtml = `
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <span class="text-xs text-emerald-950 font-medium">Lampiran: <span class="font-mono font-bold">${escapeHtml(nameLabel)}</span>${escapeHtml(sizeLabel)}</span>
            ${attachmentFileId ? `
              <button type="button" data-action="preview-attachment" data-file-id="${escapeHtml(attachmentFileId)}" data-title="${escapeHtml(sm.perihal || 'Lampiran Surat Masuk')}" class="min-h-[44px] px-3 py-1.5 rounded-lg border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px]">visibility</span>
                <span>Lihat Lampiran</span>
              </button>
            ` : ''}
          </div>
        `;
      }

      const userDivCode = user.divisi || (user.role === 'superadmin' ? targetDivs.find(c => !isValidReport(laporanMap[c])) : null);
      const userCanReportHere = Auth.hasPermission('disposisi:report') && !isPendingKetua &&
        (user.role === 'superadmin'
          ? reportedDivs.length < targetDivs.length
          : (user.role === 'ketua_divisi' && targetDivs.includes(user.divisi) && !isValidReport(laporanMap[user.divisi])));

      const laporanListHtml = targetDivs.map((code) => {
        const divDef = CONFIG.DIVISIONS.find(d => d.code === code);
        const entry = laporanMap[code];
        if (isValidReport(entry)) {
          const entryText = String(entry.text || entry.laporan || '').trim();
          const entryReporter = String(entry.reporter || entry.reporterName || entry.reporter_name || entry.reported_by || entry.reportedBy || entry.pelapor || '').trim();
          const entryRole = String(entry.reporterRole || '').trim();
          const entryAt = String(entry.at || entry.tanggal || '').trim();
          const metaParts = [entryReporter];
          if (entryRole) metaParts.push(entryRole);
          const atSuffix = entryAt ? ` (${entryAt})` : '';
          return `<div class="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
            <strong>${escapeHtml(divDef ? divDef.name : code)}:</strong> ${escapeHtml(entryText)}
            <span class="block text-[11px] text-emerald-900 mt-0.5">Dilaporkan oleh ${escapeHtml(metaParts.join(' - '))}${escapeHtml(atSuffix)}</span>
          </div>`;
        }
        return `<div class="p-2.5 rounded bg-surface-container-low border border-surface-container text-xs text-on-surface-variant">
          <strong>${escapeHtml(divDef ? divDef.name : code)}:</strong> Menunggu laporan tindak lanjut divisi.
        </div>`;
      }).join('');

      const safeSmId = escapeHtml(sm.id || '');
      const safeNoAgenda = escapeHtml(sm.noAgenda || '-');
      const safeUrgensi = escapeHtml(sm.tingkatUrgensi || 'Biasa');
      const safePerihal = escapeHtml(sm.perihal || '-');
      const safeAsal = escapeHtml(sm.asalSurat || '-');
      const safeNoAsli = escapeHtml(sm.noSuratAsli || '-');
      const safeTglTerima = escapeHtml(App.util.formatTanggalDisplay(sm.tglTerima) || '-');
      const safeStatusDisp = escapeHtml(sm.statusDisposisi || 'PENDING_KETUA');

      html += `
        <div id="disp-card-${safeSmId}" data-record-id="${safeSmId}" class="p-5 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-4">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-surface-container">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="tabular-nums px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-surface-container-high text-on-surface">${safeNoAgenda}</span>
                <span class="px-2 py-0.5 rounded text-[11px] font-bold ${
                  sm.tingkatUrgensi === 'SANGAT_RAHASIA_PENTING' ? 'bg-red-100 text-on-error-container' : 'bg-amber-100 text-amber-950'
                }">${safeUrgensi}</span>
              </div>
              <h3 class="font-display font-bold text-base text-on-surface mt-1">${safePerihal}</h3>
              <p class="text-xs text-on-surface-variant font-medium">Asal Surat: <strong>${safeAsal}</strong> &bull; No. Asli: <span class="font-mono">${safeNoAsli}</span></p>
              ${attachmentHtml}
            </div>
            <div class="text-left md:text-right">
              <span class="tabular-nums text-xs text-on-surface-variant">Diterima: ${safeTglTerima}</span>
            </div>
          </div>

          <!-- Tahap 1: Rekomendasi Telaah Sekretaris -->
          <div class="p-3.5 rounded-lg bg-surface-container-low border border-surface-container flex flex-col gap-1.5">
            <span class="text-[11px] uppercase font-bold text-emerald-900">1. Draf Rekomendasi Sekretariat</span>
            <p class="text-xs text-on-surface">${escapeHtml(sm.drafRekomendasiSekretaris || 'Menunggu telaah draf sekretariat.')}</p>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              <span class="text-xs text-on-surface-variant font-medium">Divisi Tujuan:</span>
              ${targetDivisiBadges || '<span class="text-xs text-on-surface-variant">Belum dipilih</span>'}
            </div>
          </div>

          <!-- Tahap 2: Otorisasi & 5 Instruksi Baku Ketua (Plus Penyesuaian Target Divisi) -->
          <div class="p-3.5 rounded-lg ${isPendingKetua ? 'bg-amber-50 border border-amber-200' : 'bg-emerald-50 border border-emerald-200'} flex flex-col gap-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] uppercase font-bold ${isPendingKetua ? 'text-amber-950' : 'text-emerald-900'}">
                2. Otorisasi &amp; 5 Instruksi Baku Pimpinan
              </span>
              <span class="text-xs font-semibold ${isPendingKetua ? 'text-amber-950' : 'text-emerald-900'}">
                Status: ${safeStatusDisp}
              </span>
            </div>

            ${isPendingKetua ? `
              ${Auth.hasPermission('disposisi:instruct') ? `
                <div class="flex flex-col gap-2.5 pt-1">
                  <div>
                    <label class="text-xs font-semibold text-on-surface block mb-1">Sesuaikan Target Divisi Pelaksana:</label>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                      ${CONFIG.DIVISIONS.map(div => `
                        <label class="min-h-[44px] flex items-center gap-2 px-2 py-1 rounded border border-amber-200/80 bg-surface-container-lowest/80 text-xs text-on-surface cursor-pointer">
                          <input type="checkbox" name="disp-div-${escapeHtml(sm.id)}" value="${escapeHtml(div.code)}" ${targetDivs.includes(div.code) ? 'checked' : ''} class="rounded text-emerald-800"/>
                          <span>${escapeHtml(div.name)}</span>
                        </label>
                      `).join('')}
                    </div>
                  </div>
                  <div>
                    <label class="text-xs font-semibold text-on-surface block mb-1">Pilih 5 Instruksi Baku Pimpinan:</label>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      ${CONFIG.DISPOSISI_INSTRUCTIONS.map(inst => `
                        <label class="min-h-[44px] flex items-center gap-2 px-2 py-1 rounded border border-amber-200/80 bg-surface-container-lowest/80 text-xs text-on-surface cursor-pointer">
                          <input type="checkbox" name="disp-inst-${escapeHtml(sm.id)}" value="${escapeHtml(inst.code)}" class="rounded text-emerald-800"/>
                          <span>${escapeHtml(inst.label)}</span>
                        </label>
                      `).join('')}
                    </div>
                  </div>
                  <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input type="text" id="disp-catatan-${escapeHtml(sm.id)}" placeholder="Catatan tambahan pimpinan..." aria-label="Catatan tambahan pimpinan" class="min-h-[44px] flex-1 px-3 py-2 rounded border border-surface-container-highest bg-surface-container-lowest text-xs text-on-surface"/>
                    <button type="button" id="btn-approve-disp-${escapeHtml(sm.id)}" onclick="App.approveDisposisiKetua('${escapeHtml(sm.id)}')" class="min-h-[44px] px-4 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm disabled:opacity-60 disabled:cursor-not-allowed">
                      Paraf &amp; Terbitkan Disposisi
                    </button>
                  </div>
                </div>
              ` : `
                <p class="text-xs text-amber-950 italic">Menunggu arahan 5 instruksi baku &amp; paraf definitif dari Ketua Umum / Ketua DPW.</p>
              `}
            ` : `
              <div class="text-xs text-emerald-950 flex flex-col gap-1">
                <p><strong>Instruksi Ketua:</strong> ${escapeHtml(sm.instruksiKetua || '-')}</p>
                <p><strong>Catatan:</strong> ${escapeHtml(sm.catatanTambahan || '-')}</p>
                <p><strong>Paraf Pimpinan:</strong> ${escapeHtml(sm.parafKetua || '-')} (Tenggat: ${escapeHtml(sm.batasWaktu || '-')})</p>
              </div>
            `}
          </div>

          <!-- Tahap 3: Laporan Tindak Lanjut Per-Divisi Pelaksana -->
          ${!isPendingKetua ? `
            <div class="p-3.5 rounded-lg bg-surface-container-low border border-surface-container flex flex-col gap-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] uppercase font-bold text-on-surface">3. Progres Tindak Lanjut Per-Divisi</span>
                <span class="tabular-nums text-xs font-bold text-emerald-900">${reportedDivs.length} / ${targetDivs.length || 1} Divisi Selesai</span>
              </div>
              ${laporanListHtml || `<p class="text-xs text-on-surface-variant">${escapeHtml(sm.laporanTindakLanjut || 'Belum ada laporan tindak lanjut.')}</p>`}
              ${userCanReportHere ? `
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <input type="text" id="laporan-disp-${escapeHtml(sm.id)}" placeholder="Tuliskan tindak lanjut Divisi ${escapeHtml((userDivCode || '').toUpperCase())}..." aria-label="Laporan tindak lanjut divisi" class="min-h-[44px] flex-1 px-3 py-2 rounded border border-surface-container-highest bg-surface-container-lowest text-xs text-on-surface"/>
                  <button type="button" id="btn-report-disp-${escapeHtml(sm.id)}" onclick="App.submitLaporanDisposisi('${escapeHtml(sm.id)}')" class="min-h-[44px] px-4 py-2 rounded bg-primary-container text-white font-bold text-xs hover:bg-primary shadow-sm disabled:opacity-60 disabled:cursor-not-allowed">
                    Kirim Laporan Divisi
                  </button>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
    });

    container.innerHTML = html;

    if (activeFocusRecordId) {
      const targetSm = visibleSm.find(s => s.id === activeFocusRecordId || s.noAgenda === activeFocusRecordId);
      if (targetSm) {
        const cardEl = document.getElementById(`disp-card-${targetSm.id}`) ||
          document.querySelector(`#disposisi-list [data-record-id="${targetSm.id}"]`);
        if (cardEl && typeof App !== 'undefined' && App.util && typeof App.util.highlightFocusElement === 'function') {
          App.util.highlightFocusElement(cardEl);
        }
        if (repoStatus.state !== 'loading') {
          activeFocusRecordId = null;
        }
      }
    }
  }

  async function approveDisposisiKetua(smId) {
    if (!Auth.hasPermission('disposisi:instruct')) {
      App.showToast('Akses ditolak: Hanya Ketua Umum / DPW yang berwenang memberikan instruksi dan paraf disposisi.', 'error');
      return null;
    }

    const user = Auth.getCurrentUser();
    const sm = getCachedSuratMasuk().find(s => s.id === smId);
    if (!sm) return null;

    const selectedDivs = Array.from(document.querySelectorAll(`input[name="disp-div-${smId}"]:checked`)).map(c => c.value);
    const targetDivisi = selectedDivs.length > 0
      ? selectedDivs
      : (Array.isArray(sm.targetDivisi) && sm.targetDivisi.length > 0 ? sm.targetDivisi : ['humas']);

    const checkedInst = Array.from(document.querySelectorAll(`input[name="disp-inst-${smId}"]:checked`)).map(c => c.value);
    const catatan = document.getElementById(`disp-catatan-${smId}`)?.value?.trim() || 'Segera tindak lanjuti.';
    const instruksiKetua = checkedInst.join(', ') || 'TINDAK_LANJUTI';

    const btn = document.getElementById(`btn-approve-disp-${smId}`);
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Mengesahkan...';
    }

    let res;
    try {
      res = await Repo.call('saveDisposisi', {
        surat_masuk_id: smId,
        disposisi_id: sm.disposisiId || undefined,
        tujuan_divisi_pejabat: targetDivisi.join(','),
        target_divisi: targetDivisi,
        instruksi_ketua: instruksiKetua,
        tingkat_urgensi: sm.tingkatUrgensi || 'Biasa',
        batas_waktu: sm.batasWaktu || '',
        catatan_tambahan: catatan,
        draf_rekomendasi: sm.drafRekomendasiSekretaris || ''
      });
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }

    if (!res || !res.ok) {
      App.showToast((res && res.error) ? res.error : 'Gagal menerbitkan lembar disposisi.', 'error');
      return res || null;
    }

    const mod = getModule();
    const updatedSm = (mod && typeof mod.upsertFromServerResponse === 'function')
      ? (mod.upsertFromServerResponse(res.data) || sm)
      : sm;

    App.showToast('Lembar disposisi resmi diterbitkan berparaf digital Ketua!');
    renderDisposisiWorkspace();

    const targets = (updatedSm.targetDivisi && updatedSm.targetDivisi.length > 0) ? updatedSm.targetDivisi : targetDivisi;
    const resolvedContacts = targets.map((divCode) => {
      const divDef = CONFIG.DIVISIONS.find(d => d.code === divCode);
      const contact = App.util.resolveOfficerSafe('ketua_divisi', updatedSm.tenantId, divCode);
      return { divCode, divName: divDef ? divDef.name : divCode, ...contact };
    });
    const primaryContact = resolvedContacts[0];
    const targetLines = resolvedContacts.map(c => `- ${c.divName}: ${c.name} (WA: ${c.phone})`).join('\n');

    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*LEMBAR DISPOSISI RESMI KETUA UMUM*\n\n` +
      `Ditujukan kepada Ketua Divisi Pelaksana:\n${targetLines}\n\n` +
      `Surat masuk telah didisposisikan oleh ${user.fullName}:\n` +
      `- *No. Agenda:* ${updatedSm.noAgenda}\n` +
      `- *Perihal:* ${updatedSm.perihal}\n` +
      `- *Instruksi:* ${updatedSm.instruksiKetua}\n` +
      `- *Catatan:* ${updatedSm.catatanTambahan || catatan}\n` +
      `- *Tenggat Waktu:* ${updatedSm.batasWaktu || '-'}\n\n` +
      `Silakan buka menu Disposisi di SIAP APII untuk melaporkan tindak lanjut divisi (No. Agenda: ${updatedSm.noAgenda || updatedSm.id}).`;

    App.showWhatsAppRelayModal(primaryContact.name, `${primaryContact.divName} (${targets.length} Divisi)`, primaryContact.phone, msg);
    return res;
  }

  async function submitLaporanDisposisi(smId) {
    if (!Auth.hasPermission('disposisi:report')) {
      App.showToast('Akses ditolak: Hanya Ketua Divisi pelaksana yang berwenang mengirimkan laporan tindak lanjut.', 'error');
      return null;
    }

    const user = Auth.getCurrentUser();
    const sm = getCachedSuratMasuk().find(s => s.id === smId);
    if (!sm) return null;

    if (user.role === 'ketua_divisi') {
      if (!sm.targetDivisi || !sm.targetDivisi.includes(user.divisi)) {
        const targetNames = (sm.targetDivisi || []).map(code => CONFIG.DIVISIONS.find(d => d.code === code)?.name || code).join(', ');
        App.showToast(`Akses Ditolak: Disposisi ini ditujukan untuk ${targetNames}, bukan untuk divisi Anda (${user.divisi}).`, 'error');
        return null;
      }
    }

    if (!user.isNationalExecutive && sm.tenantId !== user.tenantId) {
      App.showToast('Akses Ditolak: Disposisi ini berada di luar yurisdiksi wilayah kepengurusan Anda.', 'error');
      return null;
    }

    const text = document.getElementById(`laporan-disp-${smId}`)?.value?.trim();
    if (!text) {
      App.showToast('Harap tuliskan laporan tindak lanjut.', 'error');
      return null;
    }

    const targetDivs = Array.isArray(sm.targetDivisi) && sm.targetDivisi.length > 0 ? sm.targetDivisi : ['umum'];
    const currentLaporan = sm.laporanPerDivisi || {};
    const divKey = user.divisi || targetDivs.find(c => !currentLaporan[c]) || targetDivs[0];
    const divLabel = divKey ? `Divisi ${divKey.toUpperCase()}` : user.category;

    const btn = document.getElementById(`btn-report-disp-${smId}`);
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
    }

    let res;
    try {
      res = await Repo.call('updateDisposisiProgress', {
        surat_masuk_id: smId,
        divisi_kode: divKey,
        laporan_tindak_lanjut: text,
        is_tuntas: true
      });
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }

    if (!res || !res.ok) {
      App.showToast((res && res.error) ? res.error : 'Gagal menyimpan laporan tindak lanjut divisi.', 'error');
      return res || null;
    }

    const mod = getModule();
    const updatedSm = (mod && typeof mod.upsertFromServerResponse === 'function')
      ? (mod.upsertFromServerResponse(res.data) || sm)
      : sm;

    const allDone = updatedSm.statusDisposisi === 'SELESAI' || updatedSm.statusDisposisi === 'SELESAI_DITINDAKLANJUTI';
    App.showToast(allDone
      ? 'Seluruh divisi telah melapor. Disposisi resmi berstatus SELESAI!'
      : `Laporan ${divLabel} tersimpan. Menunggu divisi tujuan lainnya.`
    );
    renderDisposisiWorkspace();

    const targetPejabat = App.util.resolveOfficerSafe('ketua', updatedSm.tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*LAPORAN PELAKSANAAN DISPOSISI (${allDone ? 'SELESAI PENUH' : 'PARSIAL'})*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel})\n\n` +
      `Divisi *${divLabel}* telah melaporkan tindak lanjut disposisi surat masuk:\n` +
      `- *No. Agenda:* ${updatedSm.noAgenda}\n` +
      `- *Pengirim:* ${updatedSm.asalSurat}\n` +
      `- *Perihal:* ${updatedSm.perihal}\n` +
      `- *Laporan Hasil:* "${text}"\n` +
      `- *Pelapor:* ${user.fullName}\n` +
      `- *Status Disposisi:* ${updatedSm.statusDisposisi}\n\n` +
      `Tinjau riwayat lengkap pada menu Disposisi di SIAP APII (No. Agenda: ${updatedSm.noAgenda || updatedSm.id}).`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
    return res;
  }

  function openTambahSuratMasukModal() {
    if (!Auth.hasPermission('surat_masuk:manage')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang mencatat agenda surat masuk.', 'error');
      return;
    }
    const modal = document.getElementById('modal-tambah-surat-masuk');
    if (!modal) return;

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
    const elFile = document.getElementById('sm-form-file');

    if (elAgendaDisplay) {
      elAgendaDisplay.textContent = (typeof Config !== 'undefined' && Config.isDemoMode())
        ? 'Otomatis saat disimpan (Mode Demo)'
        : 'Otomatis saat disimpan (LockService Server)';
    }
    if (elAsal) elAsal.value = '';
    if (elNoAsli) elNoAsli.value = '';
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
    if (elFile) elFile.value = '';

    const targetWrap = document.getElementById('sm-target-wilayah-wrap');
    const targetSel = document.getElementById('sm-target-wilayah');
    const curUser = typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function' ? Auth.getCurrentUser() : null;
    const canTargetDpw = Boolean(curUser && (!curUser.tenantId || curUser.tenantId === 'DPP_PUSAT') && ['superadmin', 'ketua', 'sekretaris'].includes(curUser.role));
    if (targetWrap && targetSel) {
      if (canTargetDpw && typeof App !== 'undefined' && App.util && typeof App.util.getWilayahOptionsSafe === 'function') {
        const dpws = App.util.getWilayahOptionsSafe().filter(w => w && w.code && w.code !== 'DPP_PUSAT' && w.isActive !== false);
        targetSel.innerHTML = `<option value="">DPP Pusat (Agenda Internal DPP)</option>` +
          dpws.map(w => `<option value="${escapeHtml(w.code)}">Instruksi Langsung ke ${escapeHtml(w.name || w.code)} (${escapeHtml(w.code)})</option>`).join('');
        targetSel.value = '';
        targetWrap.classList.remove('hidden');
      } else {
        targetSel.value = '';
        targetWrap.classList.add('hidden');
      }
    }

    setModalError('');
    const { fileStatusEl } = ensureModalFeedbackNodes();
    if (fileStatusEl) {
      fileStatusEl.textContent = 'Format yang diizinkan: WebP/JPEG/PNG (kompres otomatis ke WebP < 500 KB) atau PDF (maks. 5 MB).';
      fileStatusEl.className = 'text-[11px] text-on-surface-variant mt-1';
    }

    modal.classList.remove('hidden');
  }

  function closeTambahSuratMasukModal() {
    const modal = document.getElementById('modal-tambah-surat-masuk');
    if (modal) modal.classList.add('hidden');
    setModalError('');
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

  function getSubmitSuratMasukButton() {
    return document.getElementById('btn-submit-surat-masuk') ||
      document.querySelector('#modal-tambah-surat-masuk button[onclick*="submitTambahSuratMasukModal"]');
  }

  async function submitTambahSuratMasukModal() {
    if (!Auth.hasPermission('surat_masuk:manage')) {
      App.showToast('Akses ditolak: Hanya Sekretaris Umum / DPW yang berwenang mencatat agenda surat masuk.', 'error');
      return null;
    }

    setModalError('');
    const asal = document.getElementById('sm-form-asal')?.value?.trim();
    const perihal = document.getElementById('sm-form-perihal')?.value?.trim();

    if (!asal) {
      const msg = 'Harap isi asal / instansi pengirim surat.';
      setModalError(msg);
      App.showToast(msg, 'error');
      document.getElementById('sm-form-asal')?.focus();
      return null;
    }

    if (!perihal) {
      const msg = 'Harap isi perihal pokok surat masuk.';
      setModalError(msg);
      App.showToast(msg, 'error');
      document.getElementById('sm-form-perihal')?.focus();
      return null;
    }

    const user = Auth.getCurrentUser();
    const checkedDivisions = Array.from(document.querySelectorAll('input[name="sm_target_divisi"]:checked'))
      .map(cb => cb.value);
    const targetDivisi = checkedDivisions.length > 0 ? checkedDivisions : ['litbang', 'humas'];

    const noSuratAsli = document.getElementById('sm-form-no-asli')?.value?.trim() || '-';
    const tglSurat = document.getElementById('sm-form-tgl-surat')?.value?.trim() || App.util.formatTanggal();
    const tglTerima = document.getElementById('sm-form-tgl-terima')?.value?.trim() || App.util.formatTanggal();
    const ringkasan = document.getElementById('sm-form-ringkasan')?.value?.trim() || ('Surat dinas resmi dari ' + asal);
    const urgensi = document.getElementById('sm-form-urgensi')?.value || 'SEGERA';
    const rekomendasi = document.getElementById('sm-form-rekomendasi')?.value?.trim() || 'Rekomendasi Sekretaris: Kaji secara mendalam dan tugaskan divisi pelaksana terkait.';
    const deadline = document.getElementById('sm-form-deadline')?.value?.trim() || App.util.formatTanggal(new Date(Date.now() + 7 * 86400000));
    const catatan = document.getElementById('sm-form-catatan')?.value?.trim() || '';
    const targetWilayahVal = document.getElementById('sm-target-wilayah')?.value?.trim() || '';
    const fileInput = document.getElementById('sm-form-file');
    const attachedFile = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

    const submitBtn = getSubmitSuratMasukButton();
    const origHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = attachedFile ? 'Mengunggah & Menyimpan...' : 'Menyimpan...';
    }

    let prepared = null;
    let saveRes = null;

    try {
      if (attachedFile) {
        prepared = await prepareAttachmentForUpload(attachedFile);
      }

      const savePayload = {
        wilayah_id: user.tenantId,
        asal_surat: asal,
        no_surat_asli: noSuratAsli,
        tgl_surat: tglSurat,
        tgl_terima: tglTerima,
        perihal,
        ringkasan,
        tingkat_urgensi: urgensi,
        draf_rekomendasi: rekomendasi,
        tujuan_divisi: targetDivisi,
        batas_waktu: deadline,
        catatan_tambahan: catatan
      };
      if (targetWilayahVal && targetWilayahVal !== 'DPP_PUSAT') {
        savePayload.target_wilayah_id = targetWilayahVal;
      }
      if (prepared) {
        savePayload.pdf_base64 = prepared.base64Data;
        savePayload.file_name = prepared.fileName;
        savePayload.mime_type = prepared.mimeType;
        savePayload.attachment_name = prepared.fileName;
        savePayload.attachment_type = prepared.mimeType;
        savePayload.attachment_size_kb = Math.max(1, Math.round(prepared.sizeBytes / 1024));
      }

      saveRes = await Repo.call('saveSuratMasuk', savePayload, { timeoutMs: 30000 });
    } catch (err) {
      const msg = (err && err.message) ? err.message : 'Terjadi kesalahan saat memproses lampiran surat masuk.';
      setModalError(msg);
      App.showToast(msg, 'error');
      return null;
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origHtml;
      }
    }

    if (!saveRes || !saveRes.ok) {
      const errMsg = (saveRes && saveRes.error) ? saveRes.error : 'Gagal menyimpan surat masuk ke server.';
      setModalError(errMsg);
      App.showToast(errMsg, 'error');
      return saveRes || null;
    }

    const mod = getModule();
    const savedSm = (mod && typeof mod.upsertFromServerResponse === 'function')
      ? mod.upsertFromServerResponse(saveRes.data)
      : null;
    const displaySm = savedSm || {
      noAgenda: (saveRes.data && saveRes.data.surat_masuk && saveRes.data.surat_masuk.no_agenda) || '-',
      asalSurat: asal,
      noSuratAsli,
      perihal,
      tingkatUrgensi: urgensi,
      drafRekomendasiSekretaris: rekomendasi,
      batasWaktu: deadline
    };

    closeTambahSuratMasukModal();
    App.showToast(`Surat masuk berhasil dicatat ke agenda resmi: ${displaySm.noAgenda}`);
    renderDisposisiWorkspace();

    const notifyWilayah = (savedSm && savedSm.tenantId) || (targetWilayahVal && targetWilayahVal !== 'DPP_PUSAT' ? targetWilayahVal : user.tenantId);
    const targetPejabat = App.util.resolveOfficerSafe('ketua', notifyWilayah);
    const targetDivNames = targetDivisi.map(cd => CONFIG.DIVISIONS.find(d => d.code === cd)?.name || cd).join(', ');

    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*NOTIFIKASI SURAT MASUK & REKOMENDASI DISPOSISI*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetPejabat.name} (${targetPejabat.roleLabel})\n\n` +
      `Sekretariat telah meregistrasi surat dinas masuk baru ke Buku Agenda Digital:\n` +
      `- *No. Agenda:* ${displaySm.noAgenda}\n` +
      `- *Pengirim:* ${displaySm.asalSurat}\n` +
      `- *No. Surat Asli:* ${displaySm.noSuratAsli}\n` +
      `- *Perihal:* ${displaySm.perihal}\n` +
      `- *Urgensi:* ${displaySm.tingkatUrgensi}\n` +
      `- *Rekomendasi Sekretaris:* ${displaySm.drafRekomendasiSekretaris}\n` +
      `- *Rekomendasi Divisi:* ${targetDivNames}\n` +
      `- *Tenggat Waktu:* ${displaySm.batasWaktu}\n\n` +
      `Mohon Ketua memberikan instruksi dan paraf digital pada menu Disposisi di SIAP APII (No. Agenda: ${displaySm.noAgenda || (savedSm && savedSm.id) || '-'}).`;

    App.showWhatsAppRelayModal(targetPejabat.name, targetPejabat.roleLabel, targetPejabat.phone, msg);
    return saveRes;
  }

  function bindFileValidationListener() {
    if (typeof document === 'undefined') return;
    const fileInput = document.getElementById('sm-form-file');
    if (!fileInput || (fileInput.dataset && fileInput.dataset.boundDisposisiFile === '1')) return;
    if (fileInput.dataset) fileInput.dataset.boundDisposisiFile = '1';

    fileInput.addEventListener('change', () => {
      const { fileStatusEl } = ensureModalFeedbackNodes();
      setModalError('');
      const f = fileInput.files && fileInput.files[0];
      if (!f) {
        if (fileStatusEl) {
          fileStatusEl.textContent = 'Format yang diizinkan: WebP/JPEG/PNG (kompres otomatis ke WebP < 500 KB) atau PDF (maks. 5 MB).';
          fileStatusEl.className = 'text-[11px] text-on-surface-variant mt-1';
        }
        return;
      }
      const mime = normalizeMimeType(f);
      if (!ALLOWED_MIMES.includes(mime)) {
        const msg = 'Format lampiran tidak diizinkan. Pilih berkas WebP, JPEG, PNG, atau PDF.';
        if (fileStatusEl) {
          fileStatusEl.textContent = msg;
          fileStatusEl.className = 'text-[11px] text-on-error-container font-semibold mt-1';
        }
        setModalError(msg);
        return;
      }
      if (mime === 'application/pdf' && f.size > MAX_PDF_BYTES) {
        const msg = `Ukuran PDF (${formatSizeLabel(f.size)}) melebihi batas maksimal 5 MB.`;
        if (fileStatusEl) {
          fileStatusEl.textContent = msg;
          fileStatusEl.className = 'text-[11px] text-on-error-container font-semibold mt-1';
        }
        setModalError(msg);
        return;
      }
      if (fileStatusEl) {
        fileStatusEl.textContent = mime === 'application/pdf'
          ? `Siap unggah PDF: ${f.name} (${formatSizeLabel(f.size)}).`
          : `Siap kompres ke WebP (< 500 KB): ${f.name} (awal ${formatSizeLabel(f.size)}).`;
        fileStatusEl.className = 'text-[11px] text-emerald-900 font-semibold mt-1';
      }
    });
  }

  function bindDelegatedActions() {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('disposisi-list');
    if (container && (!container.dataset || container.dataset.boundActions !== '1')) {
      if (container.dataset) container.dataset.boundActions = '1';
      container.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-action]') : null;
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        if (action === 'reload-disposisi') {
          reloadDisposisiWorkspace();
        } else if (action === 'preview-attachment') {
          const fid = btn.getAttribute('data-file-id');
          const title = btn.getAttribute('data-title');
          previewAttachment(fid, title);
        }
      });
    }

    const attachModal = document.getElementById('modal-disposisi-attachment');
    if (attachModal && (!attachModal.dataset || attachModal.dataset.boundRetry !== '1')) {
      if (attachModal.dataset) attachModal.dataset.boundRetry = '1';
      attachModal.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-action="retry-attachment"]') : null;
        if (!btn) return;
        previewAttachment(btn.getAttribute('data-file-id'), btn.getAttribute('data-title'));
      });
    }

    const reloadBtn = document.getElementById('btn-disposisi-reload');
    if (reloadBtn && (!reloadBtn.dataset || reloadBtn.dataset.boundReload !== '1')) {
      if (reloadBtn.dataset) reloadBtn.dataset.boundReload = '1';
      reloadBtn.addEventListener('click', () => {
        reloadDisposisiWorkspace();
      });
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    bindFileValidationListener();
    bindDelegatedActions();
  }

  function resetTransientState() {
    activeFocusRecordId = null;
    closeTambahSuratMasukModal();
    if (typeof App !== 'undefined' && typeof App.closeModal === 'function') {
      App.closeModal('modal-disposisi-attachment');
    }
    const mod = getModule();
    if (mod && typeof mod.resetCache === 'function') {
      mod.resetCache();
    }
  }

  return {
    init,
    resetTransientState,
    render: renderDisposisiWorkspace,
    reload: reloadDisposisiWorkspace,
    previewAttachment,
    approveDisposisiKetua,
    submitLaporanDisposisi,
    openTambahSuratMasukModal,
    closeTambahSuratMasukModal,
    setSmAsalChip,
    setSmRekomendasiChip,
    submitTambahSuratMasukModal
  };
})();
