/**
 * SIAP APII Enterprise v3.2.0 - Workspace 4: Kas Syar'i (4 Kantong, Dual-Approval, Cash Buffer Guard & Simulator)
 * Server-authoritative UI: reads from Repo-populated in-memory cache, writes via Repo.call(...).
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.kas = (() => {
  let isSubmittingForm = false;
  let isSubmittingClosing = false;
  const busyTrxIds = new Set();
  let pendingUpload = null;
  let boundEvents = false;
  let activeFocusRecordId = null;

  const ALLOWED_MIMES = ['image/webp', 'image/jpeg', 'image/png', 'application/pdf'];
  const MAX_IMAGE_BYTES = 512000;
  const MAX_PDF_BYTES = 5242880;

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getKasHelper() {
    return (typeof window !== 'undefined' && window.KasModule) ? window.KasModule : null;
  }

  function getBufferLimit() {
    const mod = getKasHelper();
    if (mod && typeof mod.getCashBufferLimit === 'function') {
      return mod.getCashBufferLimit();
    }
    return (typeof CONFIG !== 'undefined' && Number(CONFIG.CASH_BUFFER_LIMIT) > 0)
      ? Number(CONFIG.CASH_BUFFER_LIMIT)
      : 2000000;
  }

  function normalizeKantong(val) {
    const mod = getKasHelper();
    if (mod && typeof mod.normalizeKantong === 'function') {
      return mod.normalizeKantong(val);
    }
    const raw = String(val || '').toUpperCase().trim();
    return raw === 'OPERASIONAL' ? 'AMIL_OPERASIONAL' : (raw || 'INFAQ_DAKWAH');
  }

  function getCachedBalances(tenantId) {
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    const balMap = (db && db.kas && db.kas.balances) ? db.kas.balances : {};
    const raw = balMap[tenantId] || {};
    const mod = getKasHelper();
    if (mod && typeof mod.fromServerBalances === 'function') {
      return mod.fromServerBalances(raw);
    }
    return {
      AMIL_OPERASIONAL: Number(raw.AMIL_OPERASIONAL || raw.amil_operasional || 0),
      ZAKAT: Number(raw.ZAKAT || raw.zakat || 0),
      INFAQ_DAKWAH: Number(raw.INFAQ_DAKWAH || raw.infaq_dakwah || 0),
      WAKAF: Number(raw.WAKAF || raw.wakaf || 0)
    };
  }

  function getCachedTransactions() {
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    return (db && db.kas && Array.isArray(db.kas.transactions)) ? db.kas.transactions : [];
  }

  function getRepoStatus() {
    if (typeof Repo !== 'undefined' && typeof Repo.status === 'function') {
      return Repo.status('kas');
    }
    return { state: 'ready', error: null };
  }

  function renderRepoStatusBanner(repoStatus, visibleCount) {
    const banner = document.getElementById('kas-repo-status');
    if (!banner) return;

    if (repoStatus.state === 'loading') {
      banner.className = 'mb-3 p-3.5 rounded-lg border border-surface-container-highest bg-surface-container-low text-on-surface text-xs flex items-center gap-2.5';
      banner.innerHTML = `
        <span class="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0" aria-hidden="true">sync</span>
        <span>Memuat data Buku Kas Umum dan saldo 4 kantong syar'i dari server...</span>
      `;
      banner.classList.remove('hidden');
      return;
    }

    if (repoStatus.state === 'error') {
      const errMsg = escapeHtml(repoStatus.error || 'Gagal memuat data kas syar\'i dari server.');
      banner.className = 'mb-3 p-3.5 rounded-lg border border-tertiary/35 bg-error-container text-on-error-container text-xs flex flex-wrap items-center justify-between gap-3';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-start gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] text-on-error-container shrink-0" aria-hidden="true">error</span>
          <div>
            <p class="font-bold">Gagal memuat data kas syar'i</p>
            <p class="mt-0.5 leading-relaxed">${errMsg}</p>
          </div>
        </div>
        <button type="button" onclick="App.switchWorkspace('kas')" class="min-h-[44px] px-4 py-2 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs shrink-0 focus:outline-none focus:ring-2 focus:ring-tertiary focus:ring-offset-2">
          Coba Lagi
        </button>
      `;
      banner.classList.remove('hidden');
      return;
    }

    if (visibleCount === 0) {
      banner.className = 'hidden mb-3';
      banner.innerHTML = '';
      return;
    }

    banner.className = 'hidden mb-3';
    banner.innerHTML = '';
  }

  function showWorkspaceInlineError(msg) {
    const banner = document.getElementById('kas-repo-status');
    if (!banner || !msg) return;
    banner.className = 'mb-3 p-3.5 rounded-lg border border-tertiary/35 bg-error-container text-on-error-container text-xs flex flex-wrap items-center justify-between gap-3';
    banner.setAttribute('role', 'alert');
    banner.innerHTML = `
      <div class="flex items-start gap-2 min-w-0">
        <span class="material-symbols-outlined text-[18px] text-on-error-container shrink-0" aria-hidden="true">gpp_maybe</span>
        <div>
          <p class="font-bold">Tindakan Kas Ditolak</p>
          <p class="mt-0.5 leading-relaxed">${escapeHtml(msg)}</p>
        </div>
      </div>
      <button type="button" data-kas-dismiss-alert="1" class="min-h-[44px] px-3 py-2 rounded-lg border border-tertiary/35 bg-surface-container-lowest hover:bg-error-container text-on-error-container font-bold text-xs shrink-0">
        Tutup Pesan
      </button>
    `;
    banner.classList.remove('hidden');
  }

  function setFormErrorAlert(msg) {
    const errEl = document.getElementById('kas-form-error-alert');
    if (!errEl) return;
    if (msg) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    } else {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  }

  function setShariaAlert(msg) {
    const shariaEl = document.getElementById('kas-form-sharia-alert');
    if (!shariaEl) return;
    if (msg) {
      shariaEl.textContent = msg;
      shariaEl.classList.remove('hidden');
    } else {
      shariaEl.textContent = '';
      shariaEl.classList.add('hidden');
    }
  }

  function setUploadInfo(text, isError = false) {
    const infoEl = document.getElementById('kas-form-bukti-info');
    if (!infoEl) return;
    infoEl.textContent = text || '';
    infoEl.className = isError
      ? 'text-[11px] text-on-error-container font-semibold mt-1'
      : 'text-[11px] text-on-surface-variant mt-1';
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

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Berkas gambar tidak dapat diproses.'));
      img.src = src;
    });
  }

  async function compressImageToWebp(file) {
    const dataUrl = await readFileAsDataUrl(file);
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      const rawB64 = dataUrl.split(',')[1] || '';
      return { base64: rawB64, mimeType: file.type || 'image/webp', size: file.size || 0 };
    }
    const img = await loadImageElement(dataUrl);
    const canvas = document.createElement('canvas');
    const maxDim = 1400;
    let width = img.naturalWidth || img.width || 800;
    let height = img.naturalHeight || img.height || 600;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    let targetMime = 'image/webp';
    let bestDataUrl = '';
    const qualities = [0.85, 0.72, 0.58, 0.42, 0.3];

    for (let scaleStep = 0; scaleStep < 2; scaleStep++) {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const q of qualities) {
        let candidate = canvas.toDataURL('image/webp', q);
        if (!candidate.startsWith('data:image/webp')) {
          targetMime = 'image/jpeg';
          candidate = canvas.toDataURL('image/jpeg', q);
        }
        const b64 = candidate.split(',')[1] || '';
        const bytes = Math.floor((b64.length * 3) / 4);
        bestDataUrl = b64;
        if (bytes < MAX_IMAGE_BYTES) {
          return { base64: b64, mimeType: targetMime, size: bytes };
        }
      }
      width = Math.max(320, Math.round(width * 0.7));
      height = Math.max(240, Math.round(height * 0.7));
    }

    const finalBytes = Math.floor((bestDataUrl.length * 3) / 4);
    if (finalBytes >= MAX_IMAGE_BYTES) {
      throw new Error('Ukuran gambar bukti kas masih melebihi 500 KB setelah kompresi.');
    }
    return { base64: bestDataUrl, mimeType: targetMime, size: finalBytes };
  }

  async function handleBuktiFileChange(event) {
    const input = event && event.target;
    const file = input && input.files && input.files[0];
    pendingUpload = null;
    if (!file) {
      setUploadInfo('');
      return;
    }

    const mime = String(file.type || '').toLowerCase();
    if (!ALLOWED_MIMES.includes(mime)) {
      const msg = 'Format bukti kas harus WebP, JPEG, PNG, atau PDF.';
      setUploadInfo(msg, true);
      App.showToast(msg, 'error');
      input.value = '';
      return;
    }

    try {
      if (mime === 'application/pdf') {
        if (file.size > MAX_PDF_BYTES) {
          const msg = 'Ukuran berkas PDF melebihi batas maksimal 5 MB.';
          setUploadInfo(msg, true);
          App.showToast(msg, 'error');
          input.value = '';
          return;
        }
        setUploadInfo('Memproses berkas PDF...');
        const dataUrl = await readFileAsDataUrl(file);
        const b64 = dataUrl.split(',')[1] || '';
        pendingUpload = {
          base64: b64,
          mimeType: 'application/pdf',
          fileName: file.name || 'bukti-kas.pdf'
        };
        setUploadInfo(`PDF siap diunggah: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
      } else {
        setUploadInfo('Mengompres gambar bukti kas ke WebP (<500 KB)...');
        const compressed = await compressImageToWebp(file);
        const baseName = (file.name || 'bukti-kas').replace(/\.[^.]+$/, '');
        pendingUpload = {
          base64: compressed.base64,
          mimeType: compressed.mimeType,
          fileName: `${baseName}.${compressed.mimeType === 'image/jpeg' ? 'jpg' : 'webp'}`
        };
        setUploadInfo(`Gambar siap diunggah: ${pendingUpload.fileName} (${Math.max(1, Math.round(compressed.size / 1024))} KB)`);
      }
    } catch (err) {
      pendingUpload = null;
      const msg = (err && err.message) ? err.message : 'Gagal memproses berkas bukti kas.';
      setUploadInfo(msg, true);
      App.showToast(msg, 'error');
      input.value = '';
    }
  }

  function bindDomEventsOnce() {
    if (boundEvents || typeof document === 'undefined') return;
    boundEvents = true;

    const fileInput = document.getElementById('kas-form-bukti-file');
    if (fileInput) {
      fileInput.addEventListener('change', handleBuktiFileChange);
    }

    const tbody = document.getElementById('kas-table-body');
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const target = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-kas-reject]')
          : null;
        if (!target) return;
        const rejectStage = target.getAttribute('data-kas-reject');
        const trxId = target.getAttribute('data-kas-id');
        if (!trxId) return;
        const trx = getCachedTransactions().find(item => String(item.id) === String(trxId));
        if (!trx) {
          App.showToast('Transaksi tidak ditemukan. Muat ulang daftar sebelum menolak.', 'error');
          return;
        }
        const expectedState = { status: trx.statusApproval, nominal: trx.nominal, wilayahId: trx.tenantId };
        if (rejectStage === 'bendahara') {
          App.openConfirmDialog(
            'Tolak Pengajuan Kas (Bendahara)',
            `Voucher ${trx.noVoucher || trx.id} sebesar Rp ${Number(trx.nominal || 0).toLocaleString('id-ID')} akan ditolak pada Tahap 1 Verifikasi Bendahara.`,
            () => submitRejectBendahara(trxId, expectedState),
            { tenant: trx.tenantId, object: `${trx.noVoucher || trx.id} · ${trx.keterangan || trx.kategori}`, amount: trx.nominal, permission: 'kas:verify_dual', consequence: 'Pengajuan ditolak dan tidak dapat lanjut ke otorisasi Ketua.' }
          );
        } else if (rejectStage === 'ketua') {
          App.openConfirmDialog(
            'Tolak Pencairan Kas (Ketua)',
            `Voucher ${trx.noVoucher || trx.id} sebesar Rp ${Number(trx.nominal || 0).toLocaleString('id-ID')} akan ditolak pada Tahap 2 Otorisasi Ketua.`,
            () => submitRejectKetua(trxId, expectedState),
            { tenant: trx.tenantId, object: `${trx.noVoucher || trx.id} · ${trx.keterangan || trx.kategori}`, amount: trx.nominal, permission: 'kas:approve_dual', consequence: 'Pencairan ditolak dan saldo tidak berubah.' }
          );
        }
      });
    }

    const statusBanner = document.getElementById('kas-repo-status');
    if (statusBanner) {
      statusBanner.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('[data-kas-dismiss-alert]')
          : null;
        if (btn) {
          statusBanner.classList.add('hidden');
          statusBanner.innerHTML = '';
        }
      });
    }
  }

  function init() {
    bindDomEventsOnce();
  }

  function resetTransientState() {
    isSubmittingForm = false;
    isSubmittingClosing = false;
    busyTrxIds.clear();
    pendingUpload = null;
    activeFocusRecordId = null;
    setFormErrorAlert('');
    setShariaAlert('');
    setUploadInfo('');
    const fileInput = document.getElementById('kas-form-bukti-file');
    if (fileInput) fileInput.value = '';
    const submitBtn = document.getElementById('kas-form-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Simpan Transaksi';
    }
    const closingBtn = document.getElementById('btn-kas-closing-submit');
    if (closingBtn) {
      closingBtn.disabled = false;
      closingBtn.textContent = 'Segel Tutup Buku & Catat WORM';
    }
  }

  let paymentRequest = 0;
  function paymentLink(row) {
    const url = new URL('/', window.location.origin);
    if (Config.isDemoMode()) url.searchParams.set('demo', '1');
    url.searchParams.set('dpw', row.wilayah_id);
    url.searchParams.set('tujuan', row.id);
    url.hash = '/infaq';
    return url.href;
  }

  function setupPaymentRegistry(user) {
    const section = document.getElementById('kas-destinations');
    const panel = document.getElementById('kas-destinations-content');
    if (!section || !panel) return;
    const allowed = ['ketua', 'bendahara'].includes(user.role) && (!user.homeTenantId || user.homeTenantId === user.tenantId);
    section.classList.toggle('hidden', !allowed);
    const request = ++paymentRequest;
    panel.textContent = '';
    section.ontoggle = null;
    if (!allowed) return;
    const tenant = user.tenantId;
    const current = () => request === paymentRequest && Auth.getCurrentUser()?.tenantId === tenant && Auth.getCurrentUser()?.id === user.id;
    const load = async () => {
      if (!section.open || !current()) return;
      panel.textContent = 'Memuat tujuan dana…';
      const response = await Repo.call('getPaymentRegistry', { wilayah_id: tenant });
      if (!current()) return;
      if (!response.ok) { panel.textContent = response.error; return; }
      const rows = response.data.list;
      const status = { PENDING: 'Menunggu Ketua', ACTIVE: 'Disahkan', FROZEN: 'Dibekukan', REJECTED: 'Ditolak' };
      const field = 'border rounded-lg min-h-[44px] w-full px-3';
      const button = 'border rounded-lg min-h-[44px] px-3 font-semibold';
      const evidence = '<label>Nomor bukti atau alasan<input class="' + field + '" name="note" minlength="5" maxlength="160" required></label>';
      panel.innerHTML = `<p>Simulasi · ${escapeHtml(tenant)}. Gunakan data contoh. Tautan QRIS hanya menampilkan identitas merchant.</p>
        ${user.role === 'bendahara' ? `<form class="grid gap-3 sm:grid-cols-2">
          <label>Jenis<select name="tipe_akun" class="${field}"><option value="BANK">Rekening</option><option value="QRIS">QRIS</option></select></label>
          <label>Bank atau peruntukan<input name="nama_akun" class="${field}" required maxlength="100"></label>
          <label>Nomor rekening atau ID merchant<input name="no_rekening" class="${field}" required maxlength="40"></label>
          <label>Nama penerima<input name="atas_nama" class="${field}" required maxlength="100"></label>
          ${evidence}
          <button class="${button}" value="PROPOSE">Ajukan ke Ketua</button>
        </form>` : ''}
        ${rows.length ? rows.map((row, index) => `<div class="border-t py-3 space-y-2 break-words">
          <strong>${escapeHtml(row.nama_akun)} · ${status[row.status]}</strong>
          <p>${escapeHtml(row.tipe_akun)} · ${escapeHtml(row.no_rekening)} · ${escapeHtml(row.atas_nama)}</p>
          <p>Bukti pengajuan · ${escapeHtml(row.evidence)}</p>
          ${row.status === 'ACTIVE' ? `<a class="underline" href="${escapeHtml(paymentLink(row))}" target="_blank" rel="noopener">Buka tautan</a> <button class="${button}" data-copy-payment="${index}">Salin tautan</button>` : ''}
          ${row.status === 'ACTIVE' || (user.role === 'ketua' && row.status === 'PENDING') ? `<form class="flex flex-wrap items-end gap-2" data-index="${index}">
            ${evidence}
            ${row.status === 'ACTIVE' ? `<button class="${button}" value="FREEZE">Bekukan</button>` : `<button class="${button}" value="APPROVE">Sahkan</button><button class="${button}" value="REJECT">Tolak</button>`}
          </form>` : ''}
        </div>`).join('') : '<p>Belum ada pengajuan wilayah ini.</p>'}`;
      panel.onclick = async e => {
        const button = e.target.closest('[data-copy-payment]');
        if (!button || !current()) return;
        const url = paymentLink(rows[button.dataset.copyPayment]);
        try { await navigator.clipboard.writeText(url); App.showToast('Tautan disalin.'); }
        catch { button.textContent = url; }
      };
      panel.onsubmit = e => {
        e.preventDefault();
        const form = e.target;
        const row = rows[form.dataset.index];
        const action = e.submitter?.value;
        const data = { ...Object.fromEntries(new FormData(form)), wilayah_id: tenant, action_type: action, id: row?.id, version: row?.version };
        const save = async () => {
          if (!current() || form.dataset.busy) return;
          form.dataset.busy = '1';
          try {
            const result = await Repo.call('processPaymentDecision', data);
            if (!current()) return;
            App.showToast(result.ok ? 'Tujuan dana diperbarui.' : result.error, result.ok ? 'success' : 'error');
            if (result.ok || result.code === 'STALE_VERSION') await load();
          } finally { delete form.dataset.busy; }
        };
        if (row) App.openConfirmDialog(e.submitter.textContent + ' tujuan dana', row.nama_akun + ' · ' + row.no_rekening + ' · ' + row.atas_nama, save, { tenant });
        else save();
      };
    };
    section.ontoggle = load;
    if (section.open) load();
  }

  function renderKasWorkspace() {
    bindDomEventsOnce();
    const user = Auth.getCurrentUser();
    if (!user) return;
    setupPaymentRegistry(user);
    const tenantId = user.tenantId || 'DPP_PUSAT';
    const repoStatus = getRepoStatus();
    const balances = getCachedBalances(tenantId);

    const elOps = document.getElementById('kas-balance-ops');
    const elZakat = document.getElementById('kas-balance-zakat');
    const elInfaq = document.getElementById('kas-balance-infaq');
    const elWakaf = document.getElementById('kas-balance-wakaf');

    const opsBal = Number(balances.AMIL_OPERASIONAL || 0);
    const isInitialLoad = repoStatus.state === 'loading' && getCachedTransactions().length === 0;
    if (elOps) elOps.textContent = isInitialLoad ? 'Memuat...' : 'Rp ' + opsBal.toLocaleString('id-ID');
    if (elZakat) elZakat.textContent = isInitialLoad ? 'Memuat...' : 'Rp ' + Number(balances.ZAKAT || 0).toLocaleString('id-ID');
    if (elInfaq) elInfaq.textContent = isInitialLoad ? 'Memuat...' : 'Rp ' + Number(balances.INFAQ_DAKWAH || 0).toLocaleString('id-ID');
    if (elWakaf) elWakaf.textContent = isInitialLoad ? 'Memuat...' : 'Rp ' + Number(balances.WAKAF || 0).toLocaleString('id-ID');

    // Cash Buffer Limit Banner (Rp 2.000.000)
    const bufferBanner = document.getElementById('kas-cash-buffer-banner');
    if (bufferBanner) {
      const limit = getBufferLimit();
      bufferBanner.classList.remove('hidden');
      if (repoStatus.state === 'loading' && getCachedTransactions().length === 0) {
        bufferBanner.className = 'p-3.5 rounded-lg border border-surface-container bg-surface-container-low text-on-surface-variant text-xs flex items-center gap-2.5';
        bufferBanner.innerHTML = '<span class="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0" aria-hidden="true">hourglass_top</span><span>Memeriksa status Cash Buffer dan penjagaan 4 Kantong Syar\'i...</span>';
      } else if (opsBal < limit) {
        bufferBanner.className = 'p-3.5 rounded-lg border border-tertiary/35 bg-error-container text-on-error-container text-xs flex items-center gap-2.5';
        bufferBanner.innerHTML = `<span class="material-symbols-outlined text-[18px] text-on-error-container shrink-0" aria-hidden="true">warning</span><span><strong>PERINGATAN CASH BUFFER:</strong> Saldo Kas Operasional (<span class="tabular-nums font-bold">Rp ${opsBal.toLocaleString('id-ID')}</span>) berada di bawah batas aman <span class="tabular-nums font-bold">Rp ${limit.toLocaleString('id-ID')}</span>. Pengeluaran tunai di atas plafon Rp ${limit.toLocaleString('id-ID')} wajib via Transfer Bank Syariah.</span>`;
      } else {
        bufferBanner.className = 'p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-950 text-xs flex items-center gap-2.5';
        bufferBanner.innerHTML = `<span class="material-symbols-outlined text-[18px] text-emerald-800 shrink-0" aria-hidden="true">verified_user</span><span><strong>Cash Buffer Aman:</strong> Saldo Kas Operasional (<span class="tabular-nums font-bold">Rp ${opsBal.toLocaleString('id-ID')}</span>) memenuhi cadangan minimum <span class="tabular-nums font-bold">Rp ${limit.toLocaleString('id-ID')}</span>. Transaksi tunai dibatasi maksimal Rp ${limit.toLocaleString('id-ID')}.</span>`;
      }
    }

    // Role permission gating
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
        kasNoticeText.innerHTML = '<strong>Tugas Ketua (Tahap 2):</strong> Pencatatan BKM dan pengajuan BKK dilakukan oleh <strong>Bendahara</strong>. Anda memeriksa dan mengesahkan pencairan kas.';
      } else if (user.isPembinaReadOnly || user.isPengawasReadOnly) {
        kasNotice.classList.remove('hidden');
        kasNoticeText.innerHTML = '<strong>Mode Tinjauan &amp; Forensic Audit (Read-Only):</strong> Pemantauan saldo 4 kantong syar\'i, inspeksi bukti nota kwitansi, dan rekonsiliasi bulanan PSAK 409 tanpa kewenangan mutasi kas.';
      } else {
        kasNotice.classList.add('hidden');
      }
    }

    const initialTbody = document.getElementById('kas-table-body');
    const kasTable = initialTbody ? initialTbody.closest('table') : null;
    if (kasTable) {
      kasTable.querySelectorAll('thead th').forEach((th) => {
        th.classList.remove('px-4');
        th.classList.add('px-3', 'whitespace-nowrap');
      });
      if (!kasTable.closest('.responsive-table-scroll-wrap') && typeof App !== 'undefined' && App.util && typeof App.util.wrapResponsiveTable === 'function') {
        const scrollContainer = kasTable.closest('.responsive-table-scroll') || kasTable.parentElement;
        if (scrollContainer && scrollContainer.parentNode) {
          const prevHint = scrollContainer.previousElementSibling;
          if (prevHint && prevHint.tagName === 'P' && prevHint.textContent.includes('Geser tabel')) {
            prevHint.remove();
          }
          const holder = document.createElement('div');
          holder.innerHTML = App.util.wrapResponsiveTable(kasTable.outerHTML, 'Geser tabel ke kanan untuk melihat kolom lengkap.');
          const wrappedNode = holder.firstElementChild;
          if (wrappedNode) {
            scrollContainer.parentNode.replaceChild(wrappedNode, scrollContainer);
          }
        }
      }
    }

    const tbody = document.getElementById('kas-table-body');
    if (!tbody) return;

    const focusTarget = (typeof App !== 'undefined' && App.util && typeof App.util.consumeFocusTarget === 'function')
      ? App.util.consumeFocusTarget('kas')
      : null;
    if (focusTarget && focusTarget.recordId) {
      activeFocusRecordId = focusTarget.recordId;
    }

    const visibleTrx = getCachedTransactions().filter(t => App.util.isScopedRecordVisible(t.tenantId));
    renderRepoStatusBanner(repoStatus, visibleTrx.length);

    if (repoStatus.state === 'loading' && visibleTrx.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="p-6 text-center text-xs text-on-surface-variant">
            Memuat transaksi kas dari server...
          </td>
        </tr>
      `;
      return;
    }

    if (repoStatus.state === 'error' && visibleTrx.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="p-6 text-center text-xs text-on-error-container">
            Data kas gagal dimuat. Periksa pemberitahuan galat di atas lalu tekan Coba Lagi.
          </td>
        </tr>
      `;
      return;
    }

    const isSaldoAwalRow = (t) => String(t.noVoucher || '').startsWith('SALDO-AWAL-') || String(t.id || '').startsWith('SAW-');
    const sawRows = visibleTrx.filter(isSaldoAwalRow);
    const mutasiTrx = visibleTrx.filter(t => !isSaldoAwalRow(t));

    const walletTotal = Number(balances.AMIL_OPERASIONAL || 0) +
      Number(balances.ZAKAT || 0) +
      Number(balances.INFAQ_DAKWAH || 0) +
      Number(balances.WAKAF || 0);

    const approvedMutasiNet = mutasiTrx.reduce((sum, t) => {
      if (String(t.statusApproval || '').toUpperCase() !== 'APPROVED') return sum;
      const amt = Number(t.nominal || 0);
      return sum + (String(t.tipe || '').toUpperCase() === 'KELUAR' ? -amt : amt);
    }, 0);

    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    const saldoAwalMap = (db && db.kas && db.kas.saldoAwal) ? (db.kas.saldoAwal[tenantId] || null) : null;
    let saldoAwalTotal = 0;
    if (sawRows.length > 0) {
      saldoAwalTotal = sawRows.reduce((sum, t) => {
        if (String(t.statusApproval || '').toUpperCase() !== 'APPROVED') return sum;
        const amt = Number(t.nominal || 0);
        return sum + (String(t.tipe || '').toUpperCase() === 'KELUAR' ? -amt : amt);
      }, 0);
    } else if (saldoAwalMap) {
      saldoAwalTotal = (Number(saldoAwalMap.AMIL_OPERASIONAL) || 0) +
        (Number(saldoAwalMap.ZAKAT) || 0) +
        (Number(saldoAwalMap.INFAQ_DAKWAH) || 0) +
        (Number(saldoAwalMap.WAKAF) || 0);
    } else {
      saldoAwalTotal = Math.max(0, walletTotal - approvedMutasiNet);
    }
    const saldoAkhirTotal = saldoAwalTotal + approvedMutasiNet;

    let rowsHtml = `
      <tr class="bg-surface-container-low border-b-2 border-surface-container-highest font-semibold" data-kas-summary="saldo-awal">
        <td class="whitespace-nowrap tabular-nums px-3 py-2.5 text-xs text-on-surface-variant">Awal Periode</td>
        <td class="whitespace-nowrap tabular-nums px-3 py-2.5 font-mono font-bold text-xs text-on-surface">SALDO-AWAL</td>
        <td class="px-3 py-2.5 text-xs text-on-surface font-bold max-w-[200px] xl:max-w-[260px]">Saldo Awal Periode (4 Kantong Syar'i)</td>
        <td class="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-on-surface">4 KANTONG (${escapeHtml(tenantId)})</td>
        <td class="whitespace-nowrap tabular-nums px-3 py-2.5 text-right font-mono font-bold text-xs text-emerald-900">
          Rp ${saldoAwalTotal.toLocaleString('id-ID')}
        </td>
        <td class="whitespace-nowrap px-3 py-2.5 text-center">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">TERVERIFIKASI</span>
        </td>
        <td class="whitespace-nowrap px-3 py-2.5 text-right text-[11px] text-on-surface-variant font-medium">Pembukaan Buku</td>
      </tr>
    `;

    mutasiTrx.forEach((t) => {
      const status = String(t.statusApproval || '').toUpperCase();
      const isBusy = busyTrxIds.has(t.id);
      const isAwaitingKetua = status === 'VERIFIKASI_KETUM' ||
        status === 'VERIFIED_BENDAHARA' ||
        status === 'MENUNGGU_OTORISASI_KETUA';
      const isAwaitingBendahara = status === 'DRAFT' ||
        status === 'PENDING_BENDAHARA' ||
        status === 'VERIFIKASI_BENDAHARA';

      const isMasuk = String(t.tipe || '').toUpperCase() === 'MASUK';
      const isPublicDonationPending = Boolean(
        isMasuk &&
        isAwaitingBendahara &&
        (String(t.createdBy || '').toUpperCase() === 'PUBLIK' ||
          String(t.noVoucher || '').toUpperCase().startsWith('INV-') ||
          String(t.pihakTerkait || '').toLowerCase().includes('donatur publik') ||
          String(t.keterangan || '').toLowerCase().includes('infaq publik'))
      );

      let approvalBadge = '';
      if (status === 'APPROVED') {
        approvalBadge = '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">LUNAS / DISETUJUI</span>';
      } else if (status === 'REJECTED' || status === 'DITOLAK') {
        approvalBadge = '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#FCEAEA] text-[#9A2121] border border-[#B3261E]">DITOLAK</span>';
      } else if (isAwaitingKetua) {
        approvalBadge = '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#F8EAE2] text-[#9A3412] border border-[#9A3412]">TAHAP 1: BENDAHARA OK</span>';
      } else if (isPublicDonationPending) {
        approvalBadge = '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">DONASI PUBLIK (CEK MUTASI)</span>';
      } else if (isAwaitingBendahara) {
        approvalBadge = '<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]">TAHAP 1: MENUNGGU BENDAHARA</span>';
      } else {
        approvalBadge = `<span class="px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold bg-[#F3F5F3] text-[#1F2937] border border-[#D9E2DC]">${escapeHtml(status || 'PROSES')}</span>`;
      }

      let actionsHtml = '';
      if (status === 'APPROVED') {
        actionsHtml = `
          <button type="button" data-ws-action="open-kwitansi-modal" data-id="${escapeHtml(t.id)}" class="min-h-[44px] whitespace-nowrap px-2.5 py-2 rounded bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold text-on-surface">
            Cetak Kwitansi
          </button>
        `;
      } else if (status === 'REJECTED' || status === 'DITOLAK') {
        actionsHtml = '<span class="px-2 py-1 text-[11px] text-on-error-container font-semibold whitespace-nowrap">Pengajuan Ditolak</span>';
      } else if (isAwaitingKetua) {
        if (canApproveDual) {
          actionsHtml = `
            <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
              <button type="button" ${isBusy ? 'disabled' : ''} data-kas-trx="${escapeHtml(t.id)}" data-ws-action="approve-kas-ketua" data-id="${escapeHtml(t.id)}" class="min-h-[44px] whitespace-nowrap px-2.5 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                ${isBusy ? 'Memproses...' : 'Sahkan Kas (Ketua)'}
              </button>
              <button type="button" ${isBusy ? 'disabled' : ''} data-kas-reject="ketua" data-kas-id="${escapeHtml(t.id)}" class="min-h-[44px] whitespace-nowrap px-2.5 py-2 rounded border border-tertiary/35 bg-surface-container-lowest hover:bg-error-container text-on-error-container font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed">
                Tolak
              </button>
            </div>
          `;
        } else {
          actionsHtml = '<span class="px-2 py-1 text-[11px] text-[#78350F] font-semibold whitespace-nowrap">Menunggu Otorisasi Ketua</span>';
        }
      } else if (isAwaitingBendahara) {
        if (canVerifyDual) {
          const verifyLabel = isPublicDonationPending ? 'Cocokkan & Sahkan BKM' : 'Verifikasi Bendahara';
          actionsHtml = `
            <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
              <button type="button" ${isBusy ? 'disabled' : ''} data-kas-trx="${escapeHtml(t.id)}" data-ws-action="verify-kas-bendahara" data-id="${escapeHtml(t.id)}" class="min-h-[44px] whitespace-nowrap px-2.5 py-2 rounded bg-primary text-white font-bold text-xs hover:bg-primary-container shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                ${isBusy ? 'Memproses...' : verifyLabel}
              </button>
              <button type="button" ${isBusy ? 'disabled' : ''} data-kas-reject="bendahara" data-kas-id="${escapeHtml(t.id)}" class="min-h-[44px] whitespace-nowrap px-2.5 py-2 rounded border border-tertiary/35 bg-surface-container-lowest hover:bg-error-container text-on-error-container font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed">
                Tolak
              </button>
            </div>
          `;
        } else {
          actionsHtml = '<span class="px-2 py-1 text-[11px] text-primary font-semibold whitespace-nowrap">Menunggu Verifikasi Bendahara</span>';
        }
      }

      const safeTrxId = escapeHtml(t.id || '');
      const formattedDate = escapeHtml(App.util.formatTanggalDisplay(t.tanggal));
      const voucher = escapeHtml(t.noVoucher || '-');
      const ket = escapeHtml(t.keterangan || '-');
      const kantong = escapeHtml(t.kantongSyariah || 'INFAQ_DAKWAH');
      const tipeLabel = isMasuk ? 'Uang Masuk (BKM)' : 'Pengeluaran (BKK)';
      const stepHtml = (!status || status === 'APPROVED' || status === 'REJECTED' || status === 'DITOLAK')
        ? ''
        : (typeof App !== 'undefined' && App.util && typeof App.util.renderWorkflowStepper === 'function'
          ? `<div class="mt-1">${App.util.renderWorkflowStepper(
            isPublicDonationPending ? ['Konfirmasi Donatur', 'Cek Mutasi Bendahara', 'Kwitansi Resmi'] : ['Diajukan', 'Diperiksa Bendahara', 'Disahkan Ketua'],
            isAwaitingKetua ? 2 : 1,
            isAwaitingKetua ? 'Ketua' : 'Bendahara'
          )}</div>`
          : '');

      rowsHtml += `
        <tr id="kas-row-${safeTrxId}" data-record-id="${safeTrxId}" data-voucher="${voucher}" class="border-b border-surface-container hover:bg-surface-container-low transition-colors">
          <td class="whitespace-nowrap tabular-nums px-3 py-2.5 text-xs text-on-surface-variant">${formattedDate}</td>
          <td class="whitespace-nowrap tabular-nums px-3 py-2.5 font-mono font-bold text-xs text-on-surface">${voucher}</td>
          <td class="px-3 py-2.5 text-xs text-on-surface font-medium max-w-[240px] xl:max-w-[280px]">
            <span class="block truncate" title="${ket}">${ket}</span>
            <span class="text-[10px] text-on-surface-variant block">${tipeLabel}</span>
            ${stepHtml}
          </td>
          <td class="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-on-surface">${kantong}</td>
          <td class="whitespace-nowrap tabular-nums px-3 py-2.5 text-right font-mono font-bold text-xs ${isMasuk ? 'text-emerald-800' : 'text-on-error-container'}">
            ${isMasuk ? '+' : '-'} Rp ${Number(t.nominal || 0).toLocaleString('id-ID')}
          </td>
          <td class="whitespace-nowrap px-3 py-2.5 text-center">${approvalBadge}</td>
          <td class="px-3 py-2.5 text-right">${actionsHtml}</td>
        </tr>
      `;
    });

    if (mutasiTrx.length === 0) {
      rowsHtml += `
        <tr>
          <td colspan="7" class="p-4 text-center text-xs text-on-surface-variant">
            Belum ada mutasi kas berjalan pada periode ini di wilayah ${escapeHtml(tenantId)}.
          </td>
        </tr>
      `;
    }

    const mutasiSign = approvedMutasiNet >= 0 ? '+' : '-';
    rowsHtml += `
      <tr class="bg-emerald-50 border-t-2 border-emerald-700 font-bold" data-kas-summary="saldo-akhir">
        <td class="whitespace-nowrap tabular-nums px-3 py-3 text-xs text-emerald-950">Akhir Periode</td>
        <td class="whitespace-nowrap tabular-nums px-3 py-3 font-mono text-xs text-emerald-950">SALDO-AKHIR</td>
        <td class="px-3 py-3 text-xs text-emerald-950 max-w-[200px] xl:max-w-[260px]">
          Saldo Akhir Terkonsolidasi
          <span class="block text-[11px] font-medium text-emerald-900">Mutasi disetujui: ${mutasiSign} Rp ${Math.abs(approvedMutasiNet).toLocaleString('id-ID')}</span>
        </td>
        <td class="whitespace-nowrap px-3 py-3 text-xs font-bold text-emerald-950">4 KANTONG (${escapeHtml(tenantId)})</td>
        <td class="whitespace-nowrap tabular-nums px-3 py-3 text-right font-mono text-sm text-primary">
          Rp ${saldoAkhirTotal.toLocaleString('id-ID')}
        </td>
        <td class="whitespace-nowrap px-3 py-3 text-center">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary text-white">REKONSILIASI 100%</span>
        </td>
        <td class="whitespace-nowrap px-3 py-3 text-right text-[11px] font-bold text-emerald-950">Total 4 Kantong: Rp ${walletTotal.toLocaleString('id-ID')}</td>
      </tr>
    `;

    tbody.innerHTML = rowsHtml;

    if (activeFocusRecordId) {
      const targetTrx = mutasiTrx.find(t => t.id === activeFocusRecordId || t.noVoucher === activeFocusRecordId);
      if (targetTrx) {
        const rowEl = document.getElementById(`kas-row-${targetTrx.id}`) ||
          tbody.querySelector(`tr[data-record-id="${targetTrx.id}"]`) ||
          tbody.querySelector(`tr[data-voucher="${targetTrx.noVoucher}"]`);
        if (rowEl && typeof App !== 'undefined' && App.util && typeof App.util.highlightFocusElement === 'function') {
          App.util.highlightFocusElement(rowEl);
        }
        if (repoStatus.state !== 'loading') {
          activeFocusRecordId = null;
        }
      }
    }
  }

  function openKasFormModal(mode, prefillData = null) {
    bindDomEventsOnce();
    const modal = document.getElementById('modal-kas-form');
    if (!modal) return;
    const isOut = mode === 'OUT';
    const typeEl = document.getElementById('kas-form-type');
    const titleEl = document.getElementById('kas-form-title');
    if (typeEl) typeEl.value = isOut ? 'OUT' : 'IN';
    if (titleEl) {
      titleEl.textContent = isOut
        ? 'Ajukan Bukti Kas Keluar (BKK Dual-Approval)'
        : 'Catat Bukti Kas Masuk (BKM)';
    }
    const header = document.getElementById('kas-form-header');
    if (header) {
      header.className = isOut
        ? 'p-4 bg-tertiary text-white flex items-center justify-between'
        : 'p-4 bg-primary text-white flex items-center justify-between';
    }

    const walletEl = document.getElementById('kas-form-wallet');
    const katEl = document.getElementById('kas-form-kategori');
    const nomEl = document.getElementById('kas-form-nominal');
    const ketEl = document.getElementById('kas-form-keterangan');
    const metodeEl = document.getElementById('kas-form-metode');
    const chkEl = document.getElementById('kas-form-buffer-confirm');
    const fileInput = document.getElementById('kas-form-bukti-file');

    const hasPrefill = prefillData && typeof prefillData === 'object';
    const defaultNominal = hasPrefill && Number(prefillData.nominal) > 0
      ? Number(prefillData.nominal)
      : (isOut ? 1500000 : 5000000);
    const limit = getBufferLimit();

    if (walletEl) {
      walletEl.value = hasPrefill && prefillData.kantongSyariah
        ? normalizeKantong(prefillData.kantongSyariah)
        : (isOut ? 'AMIL_OPERASIONAL' : 'INFAQ_DAKWAH');
    }
    if (katEl) {
      katEl.value = (hasPrefill && prefillData.kategori)
        ? prefillData.kategori
        : (isOut ? 'Operasional Dakwah' : 'Infaq Dakwah');
    }
    if (nomEl) nomEl.value = String(defaultNominal);
    if (ketEl) ketEl.value = (hasPrefill && prefillData.keterangan) ? String(prefillData.keterangan) : '';
    if (metodeEl) {
      metodeEl.value = (hasPrefill && prefillData.metode)
        ? String(prefillData.metode).toUpperCase()
        : (defaultNominal > limit ? 'TRANSFER_BANK' : 'TUNAI');
    }
    if (chkEl) chkEl.checked = false;
    if (fileInput) fileInput.value = '';

    pendingUpload = null;
    setUploadInfo('');
    setFormErrorAlert('');
    setShariaAlert('');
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
    openKasFormModal('OUT', directData);
    if (directData && typeof directData === 'object' && directData.nominal > 0) {
      const user = Auth.getCurrentUser();
      const target = App.util.resolveOfficerSafe('bendahara', user.tenantId);
      App.showWhatsAppRelayModal(
        target.name,
        target.roleLabel || target.role,
        target.phone,
        `Draf BKK Rp ${Number(directData.nominal).toLocaleString('id-ID')}: ${directData.keterangan || ''}`
      );
    }
  }

  function evaluateKasFormGuards() {
    const mode = document.getElementById('kas-form-type')?.value || 'IN';
    const wallet = normalizeKantong(document.getElementById('kas-form-wallet')?.value || 'AMIL_OPERASIONAL');
    const kategori = document.getElementById('kas-form-kategori')?.value || '';
    const keterangan = document.getElementById('kas-form-keterangan')?.value || '';
    const nominal = parseInt(document.getElementById('kas-form-nominal')?.value || '0', 10) || 0;
    const metode = String(document.getElementById('kas-form-metode')?.value || (nominal > getBufferLimit() ? 'TRANSFER_BANK' : 'TUNAI')).toUpperCase().trim();

    const bufferEl = document.getElementById('kas-form-buffer-alert');
    const bufferTextEl = document.getElementById('kas-form-buffer-text');
    const confirmLabel = document.getElementById('kas-form-buffer-confirm')?.closest('label');

    let shariaBlocked = false;
    if (mode === 'OUT' && typeof State !== 'undefined' && typeof State.validateShariaExpense === 'function') {
      const check = State.validateShariaExpense(wallet, kategori, keterangan);
      if (check && check.valid === false) {
        shariaBlocked = true;
        setShariaAlert(`GUARD SYARIAH: ${check.error || check.reason || 'Pengeluaran tidak sesuai peruntukan akad kantong syariah ini.'}`);
      } else {
        setShariaAlert('');
      }
    } else {
      setShariaAlert('');
    }

    const user = Auth.getCurrentUser();
    const tenantId = (user && user.tenantId) || 'DPP_PUSAT';
    const balances = getCachedBalances(tenantId);
    const limit = getBufferLimit();
    const opsAfter = Number(balances.AMIL_OPERASIONAL || 0) - nominal;
    const cashCeilingViolation = (metode === 'TUNAI' || metode === 'CASH') && nominal > limit;
    const opsBelowFloor = mode === 'OUT' && wallet === 'AMIL_OPERASIONAL' && opsAfter < limit;
    const needsBufferConfirm = opsBelowFloor && !cashCeilingViolation;

    if (cashCeilingViolation) {
      setFormErrorAlert(`Aturan Cash Buffer: Transaksi tunai melebihi batas maksimal Rp ${limit.toLocaleString('id-ID')}. Ubah metode pembayaran ke Transfer Bank Syariah Resmi.`);
    } else {
      setFormErrorAlert('');
    }

    if (bufferEl) {
      if (opsBelowFloor) {
        bufferEl.classList.remove('hidden');
        if (bufferTextEl) {
          bufferTextEl.textContent = `Peringatan Cash Buffer: Setelah pengeluaran Rp ${nominal.toLocaleString('id-ID')}, sisa Kas Operasional menjadi Rp ${Math.max(0, opsAfter).toLocaleString('id-ID')} (di bawah batas aman Rp ${limit.toLocaleString('id-ID')}).`;
        }
        if (confirmLabel) confirmLabel.classList.remove('hidden');
      } else {
        bufferEl.classList.add('hidden');
      }
    }

    return {
      shariaBlocked,
      cashCeilingViolation,
      needsBufferConfirm
    };
  }

  async function submitKasForm() {
    if (isSubmittingForm) return;
    const mode = document.getElementById('kas-form-type')?.value || 'IN';
    const wallet = normalizeKantong(document.getElementById('kas-form-wallet')?.value || 'INFAQ_DAKWAH');
    const kategori = document.getElementById('kas-form-kategori')?.value?.trim() || 'Umum';
    const keterangan = document.getElementById('kas-form-keterangan')?.value?.trim() || '';
    const nominal = parseInt(document.getElementById('kas-form-nominal')?.value || '0', 10) || 0;
    const metode = String(document.getElementById('kas-form-metode')?.value || (nominal > getBufferLimit() ? 'TRANSFER_BANK' : 'TUNAI')).toUpperCase().trim();

    if (!nominal || nominal <= 0 || !keterangan) {
      const msg = 'Nominal dan uraian transaksi wajib diisi dengan benar.';
      setFormErrorAlert(msg);
      App.showToast(msg, 'error');
      return;
    }

    if (mode === 'IN' && !Auth.hasPermission('kas:record_bkm')) {
      App.showToast('Akses ditolak: Anda tidak berwenang mencatat kas masuk (BKM).', 'error');
      return;
    }
    if (mode === 'OUT' && !Auth.hasPermission('kas:submit_bkk')) {
      App.showToast('Akses ditolak: Anda tidak berwenang mengajukan kas keluar (BKK).', 'error');
      return;
    }

    const guards = evaluateKasFormGuards();
    if (guards.needsBufferConfirm && !document.getElementById('kas-form-buffer-confirm')?.checked) {
      const msg = 'Centang konfirmasi peringatan Cash Buffer sebelum melanjutkan.';
      setFormErrorAlert(msg);
      App.showToast(msg, 'warning');
      return;
    }

    const user = Auth.getCurrentUser();
    const tenantId = (user && user.tenantId) || 'DPP_PUSAT';
    const payload = {
      wilayah_id: tenantId,
      nominal,
      kantong_syariah: wallet,
      kategori,
      keterangan,
      tanggal: App.util.formatTanggal(),
      metode
    };
    if (pendingUpload && pendingUpload.base64) {
      payload.bukti_base64 = pendingUpload.base64;
      payload.mime_type = pendingUpload.mimeType;
      payload.file_name = pendingUpload.fileName;
    }

    const action = mode === 'IN' ? 'saveKasMasuk' : 'ajukanKasKeluar';
    const submitBtn = document.getElementById('kas-form-submit-btn');
    const origLabel = submitBtn ? submitBtn.textContent : 'Simpan Transaksi';
    isSubmittingForm = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan ke Server...';
    }

    let res;
    try {
      res = await Repo.call(action, payload, {
        timeoutMs: pendingUpload ? 30000 : 10000
      });
    } finally {
      isSubmittingForm = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origLabel;
      }
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal menyimpan transaksi kas ke server.';
      if (res && res.code === 'SHARIA_GUARD') {
        setShariaAlert(errMsg);
        setFormErrorAlert('');
      } else {
        setFormErrorAlert(errMsg);
      }
      App.showToast(errMsg, 'error');
      return;
    }

    const mod = getKasHelper();
    const serverTrx = res.data && res.data.transaction;
    const adaptedTrx = serverTrx && mod ? mod.upsertTransactionInCache(serverTrx) : null;
    if (res.data && res.data.balances && mod) {
      mod.updateBalancesInCache((adaptedTrx && adaptedTrx.tenantId) || tenantId, res.data.balances);
    }

    pendingUpload = null;
    App.closeModal('modal-kas-form');
    renderKasWorkspace();

    if (mode === 'IN') {
      App.showToast(
        (res.data && res.data.message) || `Kas masuk Rp ${nominal.toLocaleString('id-ID')} (${wallet}) berhasil dicatat!`
      );
      return;
    }

    const voucher = (adaptedTrx && adaptedTrx.noVoucher) || (serverTrx && serverTrx.no_voucher) || 'DRAFT-BKK';
    App.showToast(
      (res.data && res.data.message) || `Pengajuan kas keluar ${voucher} dicatat. Menunggu verifikasi Tahap 1 Bendahara.`
    );

    const bendaharaPejabat = App.util.resolveOfficerSafe('bendahara', tenantId);
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PERMOHONAN DUAL-APPROVAL KAS KELUAR TAHAP 1*\n\n` +
      `Kepada Yth: ${bendaharaPejabat.name} (${bendaharaPejabat.roleLabel})\n\n` +
      `Pengajuan kas keluar baru membutuhkan verifikasi Anda:\n` +
      `- *Kode Draf:* ${voucher}\n` +
      `- *Kantong Syariah:* ${wallet}\n` +
      `- *Nominal:* Rp ${nominal.toLocaleString('id-ID')}\n` +
      `- *Uraian:* ${keterangan}\n` +
      `- *Pemohon:* ${user.fullName}\n\n` +
      `Silakan verifikasi pada menu Kas Syar'i di SIAP APII (Kode: ${voucher}).`;

    App.showWhatsAppRelayModal(bendaharaPejabat.name, bendaharaPejabat.roleLabel, bendaharaPejabat.phone, msg);
  }

  async function performKasWorkflowCall(trxId, action, payload, opts = {}) {
    if (!trxId || busyTrxIds.has(trxId)) return null;
    busyTrxIds.add(trxId);
    renderKasWorkspace();

    let res;
    try {
      res = await Repo.call(action, payload);
    } finally {
      busyTrxIds.delete(trxId);
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : (opts.fallbackError || 'Gagal memproses transaksi kas.');
      showWorkspaceInlineError(errMsg);
      App.showToast(errMsg, 'error');
      renderKasWorkspace();
      return null;
    }

    const mod = getKasHelper();
    const serverTrx = res.data && res.data.transaction;
    const trx = serverTrx && mod ? mod.upsertTransactionInCache(serverTrx) : getCachedTransactions().find(t => t.id === trxId);
    if (res.data && res.data.balances && mod) {
      const user = Auth.getCurrentUser();
      const targetTenant = (trx && trx.tenantId) || (user && user.tenantId) || 'DPP_PUSAT';
      mod.updateBalancesInCache(targetTenant, res.data.balances);
    }
    renderKasWorkspace();
    return { res, trx };
  }

  function getKasPortalLink(trxId) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.buildPortalDeepLink === 'function') {
      return App.util.buildPortalDeepLink('kas', trxId);
    }
    return `#kas${trxId ? '?id=' + encodeURIComponent(trxId) : ''}`;
  }

  function verifyKasBendahara(trxId, confirmed = false, expected = null) {
    if (!Auth.hasPermission('kas:verify_dual')) {
      App.showToast('Akses ditolak: Hanya Bendahara yang berwenang melakukan Verifikasi Kas Tahap 1.', 'error');
      return Promise.resolve(null);
    }
    const existing = getCachedTransactions().find(t => t.id === trxId);
    if (!existing) {
      App.showToast('Transaksi kas tidak ditemukan. Muat ulang daftar sebelum memverifikasi.', 'error');
      return Promise.resolve(null);
    }
    const expectedState = expected || { status: existing.statusApproval, nominal: existing.nominal, wilayahId: existing.tenantId };
    if (!confirmed) {
      App.openConfirmDialog(
        'Verifikasi transaksi kas',
        `Transaksi ${existing.noVoucher || existing.id} sebesar Rp ${Number(existing.nominal || 0).toLocaleString('id-ID')} akan diverifikasi untuk ${existing.tipe === 'MASUK' ? 'pencatatan penerimaan' : 'diteruskan ke persetujuan Ketua'}.`,
        () => verifyKasBendahara(trxId, true, expectedState),
        { tenant: existing.tenantId, object: `${existing.noVoucher || existing.id} · ${existing.keterangan || existing.kategori}`, amount: existing.nominal, permission: 'kas:verify_dual', consequence: existing.tipe === 'MASUK' ? 'Penerimaan dicatat setelah pencocokan bukti.' : 'Voucher diteruskan ke tahap otorisasi Ketua.' }
      );
      return Promise.resolve(null);
    }
    const isPublicMasuk = Boolean(existing && String(existing.tipe || '').toUpperCase() === 'MASUK' &&
      (String(existing.createdBy || '').toUpperCase() === 'PUBLIK' || String(existing.noVoucher || '').toUpperCase().startsWith('INV-')));
    return (async () => {
      const out = await performKasWorkflowCall(trxId, 'verifyKasBendahara', {
        keuangan_id: trxId,
        is_verified: true,
        is_public_donation: isPublicMasuk,
        expected_status: expectedState.status,
        expected_nominal: expectedState.nominal,
        expected_wilayah_id: expectedState.wilayahId
      }, { fallbackError: 'Gagal memverifikasi voucher kas.' });
      if (!out) return null;

      const { res, trx } = out;
      App.showToast((res.data && res.data.message) || `Kas ${(trx && trx.noVoucher) || trxId} lolos verifikasi Bendahara!`);
      if (trx && String(trx.statusApproval || '').toUpperCase() !== 'APPROVED') {
        const ketumPejabat = App.util.resolveOfficerSafe('ketua', trx.tenantId || 'DPP_PUSAT');
        const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
          `*DUAL-APPROVAL KAS KELUAR TAHAP 2 (KETUA)*\n\n` +
          `Yth. ${ketumPejabat.name} (${ketumPejabat.roleLabel})\n\n` +
          `Bendahara telah memverifikasi pengeluaran kas:\n` +
          `- *Kode Voucher:* ${trx.noVoucher}\n` +
          `- *Kantong:* ${trx.kantongSyariah}\n` +
          `- *Nominal:* Rp ${Number(trx.nominal || 0).toLocaleString('id-ID')}\n` +
          `- *Uraian:* ${trx.keterangan}\n\n` +
          `Mohon otorisasi akhir pencairan dana pada menu Kas Syar'i di SIAP APII (Voucher: ${trx.noVoucher || trx.id}).`;
        App.showWhatsAppRelayModal(ketumPejabat.name, ketumPejabat.roleLabel, ketumPejabat.phone, msg);
      }
      return out.res;
    })();
  }

  async function submitRejectBendahara(trxId, expected = null) {
    if (!Auth.hasPermission('kas:verify_dual')) {
      App.showToast('Akses ditolak: Hanya Bendahara yang berwenang menolak verifikasi kas.', 'error');
      return null;
    }
    const current = getCachedTransactions().find(t => t.id === trxId);
    const expectedState = expected || (current ? { status: current.statusApproval, nominal: current.nominal, wilayahId: current.tenantId } : {});
    const out = await performKasWorkflowCall(trxId, 'verifyKasBendahara', {
      keuangan_id: trxId,
      is_verified: false,
      expected_status: expectedState.status,
      expected_nominal: expectedState.nominal,
      expected_wilayah_id: expectedState.wilayahId
    }, { fallbackError: 'Gagal menolak pengajuan kas.' });
    if (!out) return null;
    App.showToast((out.res.data && out.res.data.message) || 'Pengajuan kas keluar ditolak Bendahara.', 'warning');
    return out.res;
  }

  function approveKasKetua(trxId, confirmed = false, expected = null) {
    if (!Auth.hasPermission('kas:approve_dual')) {
      App.showToast('Akses ditolak: Hanya Ketua yang berwenang melakukan Pengesahan Pencairan Kas Tahap 2.', 'error');
      return Promise.resolve(null);
    }
    const user = Auth.getCurrentUser();
    const existing = getCachedTransactions().find(t => t.id === trxId);
    if (!existing) {
      App.showToast('Voucher kas tidak ditemukan. Muat ulang daftar sebelum mengambil keputusan.', 'error');
      return Promise.resolve(null);
    }
    const expectedState = expected || { status: existing.statusApproval, nominal: existing.nominal, wilayahId: existing.tenantId };
    if (!confirmed) {
      App.openConfirmDialog(
        'Sahkan pencairan kas Tahap 2',
        `Voucher ${existing.noVoucher || existing.id} sebesar Rp ${Number(existing.nominal || 0).toLocaleString('id-ID')} akan disahkan untuk pencairan.`,
        () => approveKasKetua(trxId, true, expectedState),
        { tenant: existing.tenantId, object: `${existing.noVoucher || existing.id} · ${existing.keterangan || existing.kategori}`, amount: existing.nominal, permission: 'kas:approve_dual', consequence: 'Voucher disahkan, saldo kantong kas diperbarui, dan transaksi dapat dicairkan.' }
      );
      return Promise.resolve(null);
    }
    return (async () => {
      const out = await performKasWorkflowCall(trxId, 'approveKasKetua', {
        keuangan_id: trxId,
        is_approved: true,
        expected_status: expectedState.status,
        expected_nominal: expectedState.nominal,
        expected_wilayah_id: expectedState.wilayahId
      }, { fallbackError: 'Gagal mengesahkan pencairan kas.' });
      if (!out) return null;

      const { res, trx } = out;
      App.showToast((res.data && res.data.message) || `Pengeluaran kas disahkan Ketua! Nomor ${(trx && trx.noVoucher) || ''} terbit.`);
      if (trx) {
        const targetBendahara = App.util.resolveOfficerSafe('bendahara', trx.tenantId || 'DPP_PUSAT');
        const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
          `*PENGESAHAN KAS KELUAR TAHAP 2 SELESAI (SIAP CAIR)*\n\n` +
          `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
          `Yth. ${targetBendahara.name} (${targetBendahara.roleLabel})\n\n` +
          `Ketua telah mengesahkan pengeluaran kas dinas (Dual-Approval Selesai):\n` +
          `- *Nomor Voucher BKK:* ${trx.noVoucher}\n` +
          `- *Nomor Kwitansi:* ${trx.noKwitansi}\n` +
          `- *Nominal:* Rp ${Number(trx.nominal || 0).toLocaleString('id-ID')}\n` +
          `- *Kantong Syariah:* ${trx.kantongSyariah}\n` +
          `- *Keperluan:* ${trx.keterangan || trx.kategori}\n` +
          `- *Disahkan Oleh:* ${user ? user.fullName : 'Ketua APII'}\n\n` +
          `Saldo pembukuan telah diperbarui. Silakan cetak kwitansi pada menu Kas Syar'i di SIAP APII (Voucher: ${trx.noVoucher || trx.id}).`;
        App.showWhatsAppRelayModal(targetBendahara.name, targetBendahara.roleLabel, targetBendahara.phone, msg);
      }
      return out.res;
    })();
  }

  async function submitRejectKetua(trxId, expected = null) {
    if (!Auth.hasPermission('kas:approve_dual')) {
      App.showToast('Akses ditolak: Hanya Ketua yang berwenang menolak pencairan kas.', 'error');
      return null;
    }
    const current = getCachedTransactions().find(t => t.id === trxId);
    const expectedState = expected || (current ? { status: current.statusApproval, nominal: current.nominal, wilayahId: current.tenantId } : {});
    const out = await performKasWorkflowCall(trxId, 'approveKasKetua', {
      keuangan_id: trxId,
      is_approved: false,
      expected_status: expectedState.status,
      expected_nominal: expectedState.nominal,
      expected_wilayah_id: expectedState.wilayahId
    }, { fallbackError: 'Gagal menolak pencairan kas.' });
    if (!out) return null;
    App.showToast((out.res.data && out.res.data.message) || 'Pencairan kas ditolak oleh Ketua.', 'warning');
    return out.res;
  }

  function recalculateKasSimulator() {
    const user = Auth.getCurrentUser();
    const balances = getCachedBalances((user && user.tenantId) || 'DPP_PUSAT');
    const burnOps = Math.max(1, parseInt(document.getElementById('sim-burn-ops')?.value || '5000000', 10) || 1);
    const inflowInfaq = Math.max(0, parseInt(document.getElementById('sim-inflow-infaq')?.value || '8000000', 10) || 0);
    const opsNow = Number(balances.AMIL_OPERASIONAL || 0);
    const zakatNow = Number(balances.ZAKAT || 0);
    const infaqNow = Number(balances.INFAQ_DAKWAH || 0);
    const wakafNow = Number(balances.WAKAF || 0);
    const runwayMonths = (opsNow / Math.max(1, burnOps)).toFixed(1);
    const infaq6M = infaqNow + (inflowInfaq * 6);

    const box = document.getElementById('sim-result-box');
    if (box) {
      box.innerHTML = `
        <div class="flex justify-between"><span>Ketahanan Kas Operasional:</span><strong class="tabular-nums text-on-surface">${runwayMonths} Bulan</strong></div>
        <div class="flex justify-between"><span>Saldo Zakat Siap Salur (8 Ashnaf):</span><strong class="tabular-nums text-amber-800">Rp ${zakatNow.toLocaleString('id-ID')}</strong></div>
        <div class="flex justify-between"><span>Proyeksi Infaq Dakwah (6 Bulan):</span><strong class="tabular-nums text-emerald-800">Rp ${infaq6M.toLocaleString('id-ID')}</strong></div>
        <div class="flex justify-between"><span>Saldo Wakaf Produktif (Aset Abadi):</span><strong class="tabular-nums text-primary">Rp ${wakafNow.toLocaleString('id-ID')}</strong></div>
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
    const user = Auth.getCurrentUser();
    const tenantId = (user && user.tenantId) || 'DPP_PUSAT';
    const balances = getCachedBalances(tenantId);
    const scopedTrx = getCachedTransactions().filter(t => App.util.isScopedRecordVisible(t.tenantId));
    const pendingCount = scopedTrx.filter(t => {
      const st = String(t.statusApproval || '').toUpperCase();
      return st !== 'APPROVED' && st !== 'REJECTED' && st !== 'DITOLAK';
    }).length;
    const totalSaldo = Number(balances.AMIL_OPERASIONAL || 0) +
      Number(balances.ZAKAT || 0) +
      Number(balances.INFAQ_DAKWAH || 0) +
      Number(balances.WAKAF || 0);
    const pengawas = App.util.resolveOfficerSafe('pengawas', tenantId);

    const box = document.getElementById('closing-psak-summary');
    if (box) {
      box.innerHTML = `
        <div class="p-3 rounded bg-surface-container-low border border-surface-container space-y-1.5">
          <div class="flex justify-between"><span>Wilayah Pembukuan:</span><strong>${escapeHtml(tenantId)}</strong></div>
          <div class="flex justify-between"><span>Total Transaksi Tercatat:</span><strong class="tabular-nums">${scopedTrx.length} Voucher</strong></div>
          <div class="flex justify-between"><span>Total Saldo 4 Kantong Syar'i:</span><strong class="tabular-nums text-emerald-900">Rp ${totalSaldo.toLocaleString('id-ID')}</strong></div>
          <div class="flex justify-between"><span>Antrean Pending Dual-Approval:</span><strong class="tabular-nums ${pendingCount > 0 ? 'text-[#78350F]' : 'text-emerald-800'}">${pendingCount} Berkas</strong></div>
          <div class="flex justify-between"><span>Pemeriksa Dewan Pengawas:</span><strong>${escapeHtml(pengawas.name)}</strong></div>
          <div class="flex justify-between"><span>Folder Arsip Drive Vault:</span><strong class="font-mono">03_BUKTI_KAS</strong></div>
        </div>
      `;
    }
    document.getElementById('modal-kas-closing')?.classList.remove('hidden');
  }

  async function executePsakClosing() {
    if (!Auth.hasPermission('keuangan:closing') || isSubmittingClosing) return;
    const user = Auth.getCurrentUser();
    const tenantId = (user && user.tenantId) || 'DPP_PUSAT';
    const closingBtn = document.getElementById('btn-kas-closing-submit');
    const origText = closingBtn ? closingBtn.textContent : 'Segel Tutup Buku & Catat WORM';

    isSubmittingClosing = true;
    if (closingBtn) {
      closingBtn.disabled = true;
      closingBtn.textContent = 'Menyegel Tutup Buku...';
    }

    let res;
    try {
      res = await Repo.call('generateMonthlyClosing', { wilayah_id: tenantId });
    } finally {
      isSubmittingClosing = false;
      if (closingBtn) {
        closingBtn.disabled = false;
        closingBtn.textContent = origText;
      }
    }

    if (!res || !res.ok) {
      const errMsg = (res && res.error) ? res.error : 'Gagal melakukan tutup buku PSAK 409.';
      App.showToast(errMsg, 'error');
      return;
    }

    const report = (res.data && res.data.closing_report) || {};
    const checksum = (typeof State !== 'undefined' && typeof State.computeSha256 === 'function')
      ? State.computeSha256(JSON.stringify(report))
      : '';
    App.closeModal('modal-kas-closing');
    App.showToast(
      `Rekonsiliasi PSAK 409 (${report.periode_bulan || 'Bulanan'}) disegel!${checksum ? ' SHA-256: ' + checksum.substring(0, 14) + '...' : ''}`
    );
  }

  function openKwitansiModal(trxId) {
    const trx = getCachedTransactions().find(t => t.id === trxId);
    if (!trx) {
      App.showToast('Data kwitansi transaksi tidak ditemukan pada cache saat ini.', 'error');
      return;
    }

    const bendahara = App.util.resolveOfficerSafe('bendahara', trx.tenantId || 'DPP_PUSAT');
    const ketua = App.util.resolveOfficerSafe('ketua', trx.tenantId || 'DPP_PUSAT');
    const nomFormatted = 'Rp ' + Number(trx.nominal || 0).toLocaleString('id-ID');
    const tglFormatted = App.util.formatTanggalDisplay(trx.tanggal);
    const mod = getKasHelper();
    const terbilangStr = (mod && typeof mod.formatTerbilang === 'function')
      ? mod.formatTerbilang(trx.nominal)
      : `${Number(trx.nominal || 0).toLocaleString('id-ID')} Rupiah`;

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    const isMasuk = String(trx.tipe || '').toUpperCase() === 'MASUK';
    const verifikator = trx.verifiedBendaharaBy || bendahara.name;
    const pengesah = trx.approvedKetuaBy || ketua.name;
    const matchedTenant = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS))
      ? CONFIG.TENANTS.find(t => t && t.code === trx.tenantId)
      : null;
    const matchedWilayah = (typeof State !== 'undefined' && typeof State.getWilayahById === 'function')
      ? State.getWilayahById(trx.tenantId)
      : null;
    const wilayahLabel = (matchedTenant && matchedTenant.name)
      || (matchedWilayah && matchedWilayah.nama)
      || (trx.tenantId === 'DPW_JABO' ? 'DPW Jabodetabek' : 'Dewan Pimpinan Pusat (Nasional)');

    setTxt('kwitansi-main-wilayah', wilayahLabel);

    setTxt('kwitansi-arsip-no', trx.noKwitansi || trx.noVoucher || '-');
    setTxt('kwitansi-arsip-tgl', tglFormatted);
    setTxt('kwitansi-arsip-wallet', trx.kantongSyariah || 'INFAQ_DAKWAH');
    setTxt('kwitansi-arsip-jenis', isMasuk ? 'BKM (Kas Masuk)' : 'BKK (Kas Keluar)');
    setTxt('kwitansi-arsip-nominal', nomFormatted);
    setTxt('kwitansi-arsip-ket', trx.keterangan || trx.kategori || '-');
    setTxt('kwitansi-arsip-bendahara', verifikator);

    setTxt('kwitansi-main-badge', isMasuk ? 'BUKTI KAS MASUK (BKM)' : 'BUKTI KAS KELUAR (BKK)');
    setTxt('kwitansi-main-no', `${trx.noKwitansi || trx.noVoucher || '-'} / ${trx.noVoucher || '-'}`);
    setTxt('kwitansi-main-tgl', tglFormatted);
    setTxt('kwitansi-main-wallet', trx.kantongSyariah || 'INFAQ_DAKWAH');
    setTxt('kwitansi-main-kat', trx.kategori || '-');
    setTxt('kwitansi-main-ket', trx.keterangan || '-');
    setTxt('kwitansi-main-nominal', nomFormatted);
    setTxt('kwitansi-main-terbilang', `Terbilang: ${terbilangStr}`);
    setTxt('kwitansi-main-approval', `${verifikator} & ${pengesah}`);
    setTxt('kwitansi-main-bendahara', verifikator);

    document.getElementById('modal-kwitansi-print')?.classList.remove('hidden');
  }

  return {
    init,
    resetTransientState,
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
