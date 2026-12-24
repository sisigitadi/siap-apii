/**
 * Portal Publikasi Situs Wilayah.
 * Editor hanya melihat konten tenant aktif dan tidak dapat memindahkannya.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.publikasi = (() => {
  let initialized = false;
  let loading = false;
  let busy = false;
  let items = [];
  let error = '';
  let formError = '';
  let loaded = false;
  let loadGeneration = 0;
  let tenantList = [];
  let tenantListLoaded = false;
  let editing = null;
  let activeTenant = '';
  let historyForId = '';
  let revisionHistory = [];
  let historyBusy = false;
  let distributionForId = '';
  let distributionBusy = false;
  let legacyPreviewOpen = false;
  let legacyPreviewBusy = false;
  let legacyPreview = null;
  let legacyPreviewError = '';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function user() {
    return typeof Auth !== 'undefined' ? Auth.getCurrentUser() : null;
  }

  function root() {
    return document.getElementById('publikasi-workspace-content');
  }

  function tenantScope() {
    const currentUser = user();
    return currentUser && currentUser.role === 'superadmin'
      ? (activeTenant || currentUser.tenantId || 'DPP_PUSAT')
      : ((currentUser && currentUser.tenantId) || 'DPP_PUSAT');
  }

  function tenantOptions() {
    const currentUser = user();
    if (!currentUser || currentUser.role !== 'superadmin') return '';
    const list = tenantList.length
      ? tenantList
      : (typeof State !== 'undefined' && State.getDb ? (State.getDb().wilayah || []) : []);
    const options = new Map([[currentUser.tenantId || 'DPP_PUSAT', 'DPP Pusat']]);
    list.forEach(row => {
      const id = row.id || row.code || row.wilayah_id;
      if (id) options.set(String(id), row.nama || row.name || String(id));
    });
    return `<label class="text-sm font-semibold text-[#1F2937]">Pilih wilayah
      <select data-pub-tenant class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-white px-3 sm:min-w-56">${Array.from(options, ([id, name]) => `<option value="${esc(id)}" ${String(id) === tenantScope() ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
    </label>`;
  }

  function statusLabel(status) {
    const value = String(status || 'DRAFT').toUpperCase();
    if (value === 'PUBLISHED') return 'Terbit';
    if (value === 'UNPUBLISHED') return 'Ditarik';
    return 'Draf';
  }

  function canManageAgendaRegistration() {
    const currentUser = user();
    return Boolean(currentUser && (currentUser.role === 'superadmin' || currentUser.role === 'sekretaris' || (currentUser.role === 'ketua_divisi' && ['dakwah', 'umum'].includes(String(currentUser.divisi || '').toLowerCase()))));
  }

  function toJakartaDateTimeInput(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(date).reduce((map, part) => { map[part.type] = part.value; return map; }, {});
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }

  function render() {
    const host = root();
    if (!host) return;
    const currentUser = user();
    if (!currentUser || !Auth.canAccessWorkspace('publikasi')) {
      host.innerHTML = '<div class="p-5 rounded-xl border border-rose-300 bg-rose-50 text-sm text-rose-900">Ruang publikasi tidak tersedia untuk mandat akun ini.</div>';
      return;
    }

    if (!activeTenant) activeTenant = currentUser.tenantId || 'DPP_PUSAT';
    const tenant = esc(tenantScope());
    host.innerHTML = `
      <header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p class="text-xs font-bold uppercase tracking-wide text-emerald-800">Situs wilayah · ${tenant}</p>
          <h2 class="mt-1 font-display text-2xl font-bold text-[#1F2937]">Publikasi situs</h2>
          <p class="mt-1 max-w-2xl text-sm text-[#4B5563]">Kelola berita dan agenda milik wilayah ini. Konten DPP tidak otomatis muncul pada situs DPW.</p>
        </div>
        <div class="flex shrink-0 flex-col gap-2 sm:flex-row">
          ${tenantOptions()}
          ${currentUser.role === 'superadmin' ? '<button type="button" data-pub-action="legacy-preview-toggle" class="min-h-[44px] rounded-lg border border-sky-800 px-3 text-sm font-semibold text-sky-950">Pratinjau konten lama</button>' : ''}
          <button type="button" data-pub-action="reload" class="min-h-[44px] rounded-lg border border-[#1F2937] bg-[#FFFFFF] px-3 text-sm font-semibold">Muat ulang</button>
          <button type="button" data-pub-action="new" class="min-h-[44px] rounded-lg bg-emerald-800 px-4 text-sm font-bold text-white">Tulis konten</button>
        </div>
      </header>
      <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
        Konten dapat langsung diterbitkan sebagai berita atau agenda rutin. Materi sensitif dan pernyataan lintas wilayah mengikuti penelaahan organisasi sebelum diterbitkan.
      </div>
      ${legacyPreviewOpen ? renderLegacyPreviewPanel() : ''}
      <div id="publikasi-form-wrap" class="${editing ? '' : 'hidden'}"></div>
      <div id="publikasi-list-wrap" aria-live="polite"></div>
    `;
    renderForm();
    renderList();
    if (!loaded && !loading) load();
  }

  function renderLegacyPreviewPanel() {
    const rows = legacyPreview && Array.isArray(legacyPreview.preview) ? legacyPreview.preview : [];
    return `<section class="rounded-xl border border-sky-200 bg-sky-50 p-4 sm:p-5" aria-label="Pratinjau migrasi konten lama">
      <h3 class="font-display text-lg font-bold text-sky-950">Pratinjau konversi konten lama</h3>
      <p class="mt-1 max-w-3xl text-sm text-sky-900">Tempel JSON berupa daftar objek hasil ekspor yang sudah diizinkan. Fitur ini hanya membaca masukan pratinjau dan tidak menulis ke konten situs. Baris tanpa status/kategori jelas tetap ditahan untuk pemeriksaan.</p>
      <form data-legacy-preview-form class="mt-3 grid gap-3">
        <label class="text-sm font-semibold text-sky-950">JSON rekaman lama
          <textarea name="records" rows="7" spellcheck="false" class="mt-1 w-full rounded-lg border border-sky-300 bg-white p-3 font-mono text-xs" placeholder='[{"id":"OLD-1","title":"Judul","content":"Isi","category":"NEWS","status":"PUBLISHED"}]'></textarea>
        </label>
        ${legacyPreviewError ? `<p role="alert" class="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">${esc(legacyPreviewError)}</p>` : ''}
        ${legacyPreview ? `<div class="rounded-lg border border-sky-200 bg-white p-3 text-sm"><strong>Hasil:</strong> ${esc(legacyPreview.ready_count)} siap ditinjau sebagai pemetaan · ${esc(legacyPreview.review_count)} perlu koreksi · ${esc(legacyPreview.writes_performed)} penulisan dilakukan.${rows.length ? `<div class="mt-3 grid gap-2">${rows.map(row => `<article class="rounded-md border border-[#D9E2DC] p-3"><p class="font-semibold">Baris ${esc(row.source_index)} · ${esc(row.mapped?.judul || 'Tanpa judul')} · ${row.ready ? 'Perlu persetujuan impor' : 'Tahan untuk ditinjau'}</p>${row.issues?.length ? `<ul class="mt-1 list-disc pl-5 text-xs">${row.issues.map(issue => `<li>${esc(issue)}</li>`).join('')}</ul>` : `<p class="mt-1 text-xs">${esc(row.mapped?.kategori)} · ${esc(row.mapped?.status)} · ${esc(row.mapped?.slug)}</p>`}</article>`).join('')}</div>` : ''}</div>` : ''}
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" data-pub-action="legacy-preview-toggle" class="min-h-[44px] rounded-lg border border-sky-800 px-4 text-sm font-semibold text-sky-950">Tutup</button>
          <button type="submit" ${legacyPreviewBusy ? 'disabled' : ''} class="min-h-[44px] rounded-lg bg-sky-900 px-4 text-sm font-bold text-white disabled:opacity-60">${legacyPreviewBusy ? 'Memeriksa…' : 'Buat pratinjau'}</button>
        </div>
      </form>
    </section>`;
  }

  async function previewLegacy(form) {
    if (legacyPreviewBusy) return;
    let records;
    try { records = JSON.parse(String(new FormData(form).get('records') || '')); } catch (_e) {
      legacyPreviewError = 'JSON tidak valid. Tempel daftar objek JSON lalu coba lagi.';
      render();
      return;
    }
    legacyPreviewBusy = true;
    legacyPreviewError = '';
    legacyPreview = null;
    render();
    try {
      const response = await Repo.call('previewLegacyPublicContentMigration', { wilayah_id: tenantScope(), records });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Pratinjau gagal dibuat.');
      legacyPreview = response.data;
    } catch (err) {
      legacyPreviewError = err && err.message ? err.message : 'Pratinjau gagal dibuat.';
    } finally {
      legacyPreviewBusy = false;
      render();
    }
  }

  function renderForm() {
    const host = document.getElementById('publikasi-form-wrap');
    if (!host || !editing) return;
    const item = editing;
    const knownCategory = ['WARTA', 'AGENDA'].includes(String(item.kategori || '').toUpperCase())
      ? String(item.kategori).toUpperCase() : 'WARTA';
    host.classList.remove('hidden');
    host.innerHTML = `
      <form data-pub-form class="rounded-xl border border-[#D9E2DC] bg-white p-4 sm:p-5">
        <h3 class="font-display text-lg font-bold text-[#1F2937]">${item.id ? 'Edit konten' : 'Konten baru'}</h3>
        <p class="mt-1 text-xs text-[#4B5563]">Pemilik: ${esc(tenantScope())}</p>
        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <label class="block text-sm font-semibold text-[#1F2937]">Jenis konten
            <select name="kategori" class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] px-3" required>
              <option value="WARTA" ${knownCategory === 'WARTA' ? 'selected' : ''}>Berita</option>
              <option value="AGENDA" ${knownCategory === 'AGENDA' ? 'selected' : ''}>Agenda</option>
            </select>
          </label>
          <label class="block text-sm font-semibold text-[#1F2937]">Status
            <select name="status" class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] px-3" required>
              <option value="DRAFT" ${String(item.status || 'DRAFT').toUpperCase() === 'DRAFT' ? 'selected' : ''}>Simpan sebagai draf</option>
              <option value="PUBLISHED" ${String(item.status || '').toUpperCase() === 'PUBLISHED' ? 'selected' : ''}>Terbitkan</option>
              <option value="UNPUBLISHED" ${String(item.status || '').toUpperCase() === 'UNPUBLISHED' ? 'selected' : ''}>Tarik dari publik</option>
            </select>
          </label>
        </div>
        <label class="mt-4 block text-sm font-semibold text-[#1F2937]">Judul
          <input name="judul" maxlength="180" value="${esc(item.judul || '')}" required class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] px-3" />
        </label>
        <label class="mt-4 block text-sm font-semibold text-[#1F2937]">Isi
          <textarea name="konten" rows="8" maxlength="20000" required class="mt-1 w-full rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] p-3">${esc(item.konten || item.ringkasan || '')}</textarea>
        </label>
        <label class="mt-4 block text-sm font-semibold text-[#1F2937]">Catatan perubahan <span class="font-normal text-[#6B6257]">(opsional, untuk jejak revisi)</span>
          <input name="change_reason" maxlength="240" value="" class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] px-3" />
        </label>
        <fieldset class="mt-4 rounded-lg border border-[#D9E2DC] p-3">
          <legend class="px-1 text-sm font-semibold text-[#1F2937]">Jadwal publikasi · Asia/Jakarta</legend>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="block text-sm font-semibold">Mulai tampil
              <input type="datetime-local" name="publish_at" value="${esc(toJakartaDateTimeInput(item.publish_at))}" class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] px-3" />
            </label>
            <label class="block text-sm font-semibold">Berhenti tampil (opsional)
              <input type="datetime-local" name="expire_at" value="${esc(toJakartaDateTimeInput(item.expire_at))}" class="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] px-3" />
            </label>
          </div>
          <p class="mt-2 text-xs text-[#6B6257]">Kosongkan waktu mulai untuk terbit langsung. Setelah waktu akhir, konten otomatis hilang dari daftar publik dan RSVP agenda ditutup.</p>
        </fieldset>
        ${canManageAgendaRegistration() && knownCategory === 'AGENDA' ? `<fieldset class="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-3">
          <legend class="px-1 text-sm font-semibold text-sky-950">Pendaftaran agenda</legend>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="block text-sm font-semibold text-sky-950">Kuota peserta <span class="font-normal">(0 = tanpa batas)</span>
              <input type="number" name="rsvp_capacity" min="0" max="10000" step="1" value="${esc(item.registration_settings?.capacity ?? 0)}" class="mt-1 min-h-[44px] w-full rounded-lg border border-sky-300 bg-white px-3" />
            </label>
            <label class="block text-sm font-semibold text-sky-950">Kuota daftar tunggu
              <input type="number" name="rsvp_waitlist_capacity" min="0" max="5000" step="1" value="${esc(item.registration_settings?.waitlist_capacity ?? 0)}" class="mt-1 min-h-[44px] w-full rounded-lg border border-sky-300 bg-white px-3" />
            </label>
            <label class="block text-sm font-semibold text-sky-950 sm:col-span-2">Tutup pendaftaran pada (opsional)
              <input type="datetime-local" name="rsvp_closes_at" value="${esc(toJakartaDateTimeInput(item.registration_settings?.registration_closes_at))}" class="mt-1 min-h-[44px] w-full rounded-lg border border-sky-300 bg-white px-3" />
            </label>
            <label class="block text-sm font-semibold text-sky-950">Batas konfirmasi kursi (jam)
              <input type="number" name="rsvp_promotion_window_hours" min="1" max="168" step="1" value="${esc(item.registration_settings?.promotion_window_hours ?? 24)}" class="mt-1 min-h-[44px] w-full rounded-lg border border-sky-300 bg-white px-3" />
            </label>
            <label class="block text-sm font-semibold text-sky-950">Jadwal acara · Asia/Jakarta
              <input type="datetime-local" name="event_start_at" value="${esc(toJakartaDateTimeInput(item.registration_settings?.event_start_at || item.event_start_at || item.event_date))}" class="mt-1 min-h-[44px] w-full rounded-lg border border-sky-300 bg-white px-3" />
            </label>
            <label class="block text-sm font-semibold text-sky-950">Status acara
              <select name="event_state" class="mt-1 min-h-[44px] w-full rounded-lg border border-sky-300 bg-white px-3">
                <option value="SCHEDULED" ${String(item.registration_settings?.event_state || 'SCHEDULED').toUpperCase() === 'SCHEDULED' ? 'selected' : ''}>Terjadwal</option>
                <option value="POSTPONED" ${String(item.registration_settings?.event_state || '').toUpperCase() === 'POSTPONED' ? 'selected' : ''}>Ditunda</option>
                <option value="CANCELLED" ${String(item.registration_settings?.event_state || '').toUpperCase() === 'CANCELLED' ? 'selected' : ''}>Dibatalkan</option>
              </select>
            </label>
            <label class="block text-sm font-semibold text-sky-950 sm:col-span-2">Catatan perubahan untuk peserta
              <textarea name="event_change_note" rows="2" maxlength="500" class="mt-1 w-full rounded-lg border border-sky-300 bg-white p-3">${esc(item.registration_settings?.event_change_note || '')}</textarea>
            </label>
          </div>
          <p class="mt-2 text-xs text-sky-900">Pendaftaran satu nomor WhatsApp hanya dicatat sekali untuk satu agenda. Perubahan jadwal/status mempertahankan ID agenda dan membuat tugas pemberitahuan peserta di panel RSVP. Sistem tidak mengirim pesan otomatis.</p>
        </fieldset>` : ''}
        <p data-pub-form-error role="alert" class="mt-3 ${formError ? '' : 'hidden'} rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">${esc(formError)}</p>
        <div class="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" data-pub-action="cancel" class="min-h-[44px] rounded-lg border border-[#1F2937] px-4 text-sm font-semibold">Batal</button>
          <button type="submit" ${busy ? 'disabled' : ''} class="min-h-[44px] rounded-lg bg-emerald-800 px-4 text-sm font-bold text-white disabled:opacity-60">${busy ? 'Menyimpan…' : 'Simpan konten'}</button>
        </div>
      </form>`;
  }

  function renderList() {
    const host = document.getElementById('publikasi-list-wrap');
    if (!host) return;
    if (loading) {
      host.innerHTML = '<div class="rounded-xl border border-[#D9E2DC] bg-white p-5 text-sm text-[#4B5563]">Memuat konten wilayah…</div>';
      return;
    }
    if (error) {
      host.innerHTML = `<div class="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">${esc(error)}</div>`;
      return;
    }
    if (!items.length) {
      host.innerHTML = '<div class="rounded-xl border border-dashed border-[#D9E2DC] bg-white p-6 text-center"><p class="font-semibold text-[#1F2937]">Belum ada konten wilayah</p><p class="mt-1 text-sm text-[#4B5563]">Tuliskan berita atau agenda pertama situs ini.</p></div>';
      return;
    }
    host.innerHTML = `<div class="grid gap-3">${items.map(item => {
      const state = String(item.status || 'DRAFT').toUpperCase();
      const category = String(item.kategori || 'WARTA').toUpperCase();
      const canManage = ['WARTA', 'AGENDA'].includes(category) && !item.shared_readonly;
      const canDistribute = user()?.role === 'superadmin' && item.wilayah_id === 'DPP_PUSAT' && ['WARTA', 'AGENDA'].includes(category) && String(item.status || '').toUpperCase() === 'PUBLISHED';
      const activeDistributionCount = (Array.isArray(item.distribution_targets) ? item.distribution_targets : []).filter(row => String(row.status || '').toUpperCase() === 'ACTIVE').length;
      const scheduled = state === 'PUBLISHED' && item.publish_at && new Date(item.publish_at).getTime() > Date.now();
      const expired = state === 'PUBLISHED' && item.expire_at && new Date(item.expire_at).getTime() <= Date.now();
      const displayStatus = scheduled ? 'Terjadwal' : expired ? 'Kedaluwarsa' : statusLabel(state);
      const badge = state === 'PUBLISHED' && !scheduled && !expired ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900';
      return `<article class="rounded-xl border border-[#D9E2DC] bg-white p-4 sm:p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wide">
              <span class="rounded-full border border-[#D9E2DC] px-2.5 py-1 text-[#4B5563]">${esc(item.kategori || 'WARTA')}</span>
              <span class="rounded-full border px-2.5 py-1 ${badge}">${displayStatus}</span>
              ${item.shared_readonly ? '<span class="rounded-full border border-sky-300 bg-sky-50 px-2.5 py-1 text-sky-900">Dari DPP · hanya baca</span>' : ''}
              ${canDistribute && activeDistributionCount ? `<span class="rounded-full border border-blue-300 bg-blue-50 px-2.5 py-1 text-blue-900">Dibagikan ke ${activeDistributionCount} wilayah</span>` : ''}
            </div>
            <h3 class="mt-2 text-lg font-bold text-[#1F2937]">${esc(item.judul || 'Tanpa judul')}</h3>
            <p class="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-[#4B5563]">${esc(item.konten || item.ringkasan || '')}</p>
            <p class="mt-2 text-xs text-[#6B6257]">${esc(item.updated_at || item.tanggal || '')}${item.author ? ` · pembuat awal ${esc(item.author)}` : ''}${item.review_owner ? ` · penanggung jawab ${esc(item.review_owner)}` : ''}</p>
          </div>
          ${canManage ? `<div class="flex shrink-0 flex-wrap gap-2">
            <button type="button" data-pub-action="edit" data-id="${esc(item.id)}" class="min-h-[44px] rounded-lg border border-[#1F2937] px-3 text-sm font-semibold">Edit</button>
            <button type="button" data-pub-action="history" data-id="${esc(item.id)}" class="min-h-[44px] rounded-lg border border-[#1F2937] px-3 text-sm font-semibold">Riwayat</button>
            <button type="button" data-pub-action="toggle" data-id="${esc(item.id)}" data-next="${state === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED'}" class="min-h-[44px] rounded-lg bg-emerald-800 px-3 text-sm font-bold text-white">${state === 'PUBLISHED' ? 'Tarik' : 'Terbitkan'}</button>
            ${canDistribute ? `<button type="button" data-pub-action="distribution" data-id="${esc(item.id)}" class="min-h-[44px] rounded-lg border border-sky-700 px-3 text-sm font-semibold text-sky-900">Distribusi</button>` : ''}
          </div>` : '<p class="text-xs text-[#6B6257]">Tinjauan saja · kategori ini dikelola Superadmin.</p>'}
        </div>
        ${distributionForId === String(item.id) ? renderDistributionEditor(item) : ''}
        ${historyForId === String(item.id) ? renderHistory() : ''}
      </article>`;
    }).join('')}</div>`;
  }

  function renderDistributionEditor(item) {
    const records = Array.isArray(item.distribution_targets) ? item.distribution_targets : [];
    const active = new Set(records.filter(row => String(row.status || '').toUpperCase() === 'ACTIVE').map(row => String(row.target_wilayah_id || '')));
    const tenants = tenantList.filter(row => {
      const id = String(row.id || row.code || row.wilayah_id || '');
      const status = String(row.is_active === undefined ? row.status || 'TRUE' : row.is_active).toUpperCase();
      return id && id !== 'DPP_PUSAT' && ['TRUE', '1', 'ACTIVE', 'AKTIF'].includes(status);
    });
    return `<section class="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-4" aria-label="Distribusi konten nasional">
      <h4 class="font-bold text-sky-950">Bagikan konten DPP ke situs wilayah</h4>
      <p class="mt-1 text-xs text-sky-900">Situs tujuan membaca sumber DPP secara langsung. Penarikan di sini segera menghentikan penayangan pada tujuan. Editor DPW menerima konten hanya baca.</p>
      ${tenants.length ? `<fieldset class="mt-3 grid gap-2 sm:grid-cols-2"><legend class="mb-2 text-xs font-semibold text-sky-950">Wilayah yang boleh menampilkan</legend>${tenants.map(row => {
        const id = String(row.id || row.code || row.wilayah_id);
        const label = row.nama || row.name || id;
        return `<label class="flex min-h-[44px] items-center gap-2 rounded-md border border-sky-200 bg-white px-3 text-sm"><input type="checkbox" data-pub-distribution-target="${esc(id)}" ${active.has(id) ? 'checked' : ''} ${distributionBusy ? 'disabled' : ''} />${esc(label)}</label>`;
      }).join('')}</fieldset>` : '<p class="mt-3 rounded-md bg-white p-3 text-sm text-sky-900">Belum ada wilayah DPW aktif yang dapat dipilih.</p>'}
      <label class="mt-3 block text-xs font-semibold text-sky-950">Alasan persetujuan/perubahan (8–240 karakter)
        <input data-pub-distribution-reason maxlength="240" class="mt-1 min-h-[44px] w-full rounded-lg border border-sky-300 bg-white px-3 text-sm" placeholder="Contoh: Maklumat nasional berlaku untuk wilayah aktif" />
      </label>
      <div class="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" data-pub-action="distribution-cancel" class="min-h-[44px] rounded-lg border border-sky-800 px-4 text-sm font-semibold text-sky-950">Tutup</button>
        <button type="button" data-pub-action="distribution-save" data-id="${esc(item.id)}" ${distributionBusy ? 'disabled' : ''} class="min-h-[44px] rounded-lg bg-sky-900 px-4 text-sm font-bold text-white disabled:opacity-60">${distributionBusy ? 'Menyimpan…' : 'Simpan distribusi'}</button>
      </div>
    </section>`;
  }

  async function saveDistribution(button) {
    if (distributionBusy) return;
    const contentId = String(button.dataset.id || '');
    const article = button.closest('article');
    const reason = String(article?.querySelector('[data-pub-distribution-reason]')?.value || '').trim();
    const targetIds = Array.from(article?.querySelectorAll('[data-pub-distribution-target]:checked') || []).map(input => String(input.dataset.pubDistributionTarget || '')).filter(Boolean);
    if (reason.length < 8 || reason.length > 240) {
      App.showToast('Tulis alasan distribusi 8–240 karakter.', 'error');
      return;
    }
    distributionBusy = true;
    renderList();
    try {
      const response = await Repo.call('updatePublicContentDistribution', { content_id: contentId, target_ids: targetIds, reason });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Distribusi konten gagal disimpan.');
      distributionForId = '';
      await load();
      App.showToast(response.data?.message || 'Distribusi konten diperbarui.');
    } catch (err) {
      App.showToast(err && err.message ? err.message : 'Distribusi konten gagal disimpan.', 'error');
    } finally {
      distributionBusy = false;
      renderList();
    }
  }

  async function acknowledgeReview(contentId) {
    const item = items.find(row => String(row.id) === String(contentId));
    if (!item || busy) return;
    busy = true;
    renderList();
    try {
      const next = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
      const response = await Repo.call('acknowledgeEditorialReview', { content_id: contentId, next_review_at: next, wilayah_id: tenantScope() });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Tinjauan gagal dicatat.');
      await load();
      App.showToast(response.data?.message || 'Tinjauan dicatat.');
    } catch (error) {
      App.showToast(error && error.message ? error.message : 'Tinjauan gagal dicatat.', 'error');
    } finally {
      busy = false;
      render();
    }
  }

  function renderHistory() {
    if (historyBusy) return '<div class="mt-4 rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] p-4 text-sm">Memuat riwayat revisi…</div>';
    if (!revisionHistory.length) return '<div class="mt-4 rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] p-4 text-sm">Belum ada versi sebelumnya. Versi pertama tercatat ketika konten diperbarui.</div>';
    return `<section class="mt-4 rounded-lg border border-[#D9E2DC] bg-[#FFFFFF] p-4" aria-label="Riwayat revisi">
      <h4 class="font-bold text-[#1F2937]">Riwayat versi</h4>
      <div class="mt-3 grid gap-3">${revisionHistory.map(row => `<article class="rounded-lg border border-[#D9E2DC] bg-white p-3">
        <p class="text-sm font-semibold">Versi ${esc(row.revision_no)} · ${esc(row.judul || '')}</p>
        <p class="mt-1 text-xs text-[#6B6257]">${esc(row.updated_at || '')} · oleh ${esc(row.changed_by || '')} · status saat itu: ${esc(row.status || '')}</p>
        <p class="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-[#4B5563]">${esc(row.konten || '')}</p>
        <label class="mt-3 block text-xs font-semibold">Alasan pemulihan (8–240 karakter)
          <input data-pub-restore-reason="${esc(row.revision_id)}" maxlength="240" class="mt-1 min-h-[40px] w-full rounded-lg border border-[#D9E2DC] px-3 text-sm" />
        </label>
        <button type="button" data-pub-action="restore" data-revision-id="${esc(row.revision_id)}" class="mt-2 min-h-[40px] rounded-lg border border-emerald-800 px-3 text-sm font-bold text-emerald-900">Pulihkan sebagai draf</button>
      </article>`).join('')}</div>
    </section>`;
  }

  async function load() {
    const currentUser = user();
    if (!currentUser) return;
    const requestedTenant = tenantScope();
    const generation = ++loadGeneration;
    loading = true;
    error = '';
    renderList();
    try {
      if (currentUser.role === 'superadmin' && !tenantListLoaded) {
        const tenantResponse = await Repo.call('getWilayahList', {});
        if (tenantResponse && tenantResponse.ok && Array.isArray(tenantResponse.data?.list)) {
          tenantList = tenantResponse.data.list;
        }
        tenantListLoaded = true;
        if (generation !== loadGeneration) return;
        render();
      }
      const response = await Repo.call('getPublicContentList', { wilayah_id: requestedTenant });
      if (generation !== loadGeneration || requestedTenant !== tenantScope()) return;
      if (!response || !response.ok) throw new Error((response && response.error) || 'Konten tidak dapat dimuat.');
      items = Array.isArray(response.data?.list) ? response.data.list : [];
      loaded = true;
    } catch (err) {
      if (generation === loadGeneration && requestedTenant === tenantScope()) {
        error = err && err.message ? err.message : 'Konten tidak dapat dimuat.';
      }
    } finally {
      if (generation === loadGeneration) {
        loading = false;
        renderList();
      }
    }
  }

  function showForm(item) {
    editing = item ? Object.assign({}, item) : {};
    formError = '';
    renderForm();
    document.getElementById('publikasi-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function save(form) {
    if (busy) return;
    const currentUser = user();
    if (!currentUser || !Auth.hasPermission('cms:write')) return;
    const data = new FormData(form);
    const payload = {
      wilayah_id: tenantScope(),
      kategori: String(data.get('kategori') || 'WARTA').toUpperCase(),
      status: String(data.get('status') || 'DRAFT').toUpperCase(),
      judul: String(data.get('judul') || '').trim(),
      konten: String(data.get('konten') || '').trim()
    };
    payload.change_reason = String(data.get('change_reason') || '').trim();
    payload.publish_at = String(data.get('publish_at') || '').trim();
    payload.expire_at = String(data.get('expire_at') || '').trim();
    payload.timezone = 'Asia/Jakarta';
    const canManageRegistration = canManageAgendaRegistration();
    if (payload.kategori === 'AGENDA' && canManageRegistration) {
      payload.rsvp_capacity = Number(data.get('rsvp_capacity') || 0);
      payload.rsvp_waitlist_capacity = Number(data.get('rsvp_waitlist_capacity') || 0);
    }
    if (!payload.judul || !payload.konten) return;
    if (editing && editing.id) payload.id = editing.id;
    busy = true;
    renderForm();
    try {
      const action = payload.id ? 'updatePublicContent' : 'savePublicContent';
      const response = await Repo.call(action, payload);
      if (!response || !response.ok) throw new Error((response && response.error) || 'Konten gagal disimpan.');
      let registrationWarning = '';
      if (payload.kategori === 'AGENDA' && canManageRegistration) {
        const registrationResponse = await Repo.call('updatePublicAgendaRegistrationSettings', {
          agenda_id: response.data?.content?.id || payload.id,
          wilayah_id: tenantScope(),
          capacity: payload.rsvp_capacity,
          waitlist_capacity: payload.rsvp_waitlist_capacity,
          registration_closes_at: String(data.get('rsvp_closes_at') || '').trim(),
          promotion_window_hours: Number(data.get('rsvp_promotion_window_hours') || 24),
          event_start_at: String(data.get('event_start_at') || '').trim(),
          event_state: String(data.get('event_state') || 'SCHEDULED').trim(),
          event_change_note: String(data.get('event_change_note') || '').trim()
        });
        if (!registrationResponse || !registrationResponse.ok) registrationWarning = (registrationResponse && registrationResponse.error) || 'Konten tersimpan, tetapi pengaturan kuota belum tersimpan.';
      }
      editing = null;
      await load();
      render();
      if (registrationWarning) App.showToast('Konten tersimpan; pengaturan RSVP gagal: ' + registrationWarning, 'error');
      else App.showToast(payload.status === 'PUBLISHED' ? 'Konten wilayah sudah terbit.' : 'Konten wilayah tersimpan.');
    } catch (err) {
      formError = err && err.message ? err.message : 'Konten gagal disimpan.';
      const errNode = form.querySelector('[data-pub-form-error]') || document.querySelector('[data-pub-form-error]');
      if (errNode) {
        errNode.textContent = formError;
        errNode.classList.remove('hidden');
      } else {
        App.showToast(formError, 'error');
      }
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = false;
      busy = false;
      return;
    } finally {
      if (busy) {
        busy = false;
        renderForm();
      }
    }
  }

  async function showHistory(id) {
    if (historyForId === String(id)) {
      historyForId = '';
      revisionHistory = [];
      renderList();
      return;
    }
    historyForId = String(id);
    revisionHistory = [];
    historyBusy = true;
    renderList();
    try {
      const response = await Repo.call('getPublicContentRevisions', { id: historyForId });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Riwayat tidak dapat dimuat.');
      revisionHistory = Array.isArray(response.data?.revisions) ? response.data.revisions : [];
    } catch (err) {
      error = err && err.message ? err.message : 'Riwayat tidak dapat dimuat.';
    } finally {
      historyBusy = false;
      renderList();
    }
  }

  async function restoreRevision(button) {
    if (busy) return;
    const revisionId = button.dataset.revisionId;
    const input = root()?.querySelector(`[data-pub-restore-reason="${CSS.escape(revisionId)}"]`);
    const reason = String(input?.value || '').trim();
    if (!revisionId || reason.length < 8 || reason.length > 240) {
      App.showToast('Tulis alasan pemulihan antara 8 dan 240 karakter.', 'error');
      return;
    }
    busy = true;
    try {
      const response = await Repo.call('restorePublicContentRevision', { revision_id: revisionId, reason });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Revisi gagal dipulihkan.');
      historyForId = '';
      revisionHistory = [];
      await load();
      App.showToast('Versi dipulihkan sebagai draf. Periksa lalu terbitkan kembali bila sudah disetujui.');
    } catch (err) {
      App.showToast(err && err.message ? err.message : 'Revisi gagal dipulihkan.', 'error');
    } finally {
      busy = false;
      renderList();
    }
  }

  async function toggleStatus(id, nextStatus) {
    if (busy) return;
    const item = items.find(row => String(row.id) === String(id));
    const currentUser = user();
    if (!item || !currentUser || !Auth.hasPermission('cms:write')) return;
    busy = true;
    try {
      const response = await Repo.call('updatePublicContent', {
        id: item.id,
        wilayah_id: tenantScope(),
        status: nextStatus
      });
      if (!response || !response.ok) throw new Error((response && response.error) || 'Status konten gagal diubah.');
      await load();
      App.showToast(nextStatus === 'PUBLISHED' ? 'Konten sudah diterbitkan.' : 'Konten ditarik dari publik.');
    } catch (err) {
      App.showToast(err && err.message ? err.message : 'Status konten gagal diubah.', 'error');
    } finally {
      busy = false;
    }
  }

  function bind() {
    const host = root();
    if (!host || host._publikasiBound) return;
    host._publikasiBound = true;
    host.addEventListener('click', event => {
      const button = event.target.closest('[data-pub-action]');
      if (!button) return;
      const action = button.dataset.pubAction;
      if (action === 'reload') load();
      if (action === 'new') showForm(null);
      if (action === 'cancel') { editing = null; render(); }
      if (action === 'edit') showForm(items.find(row => String(row.id) === String(button.dataset.id)) || null);
      if (action === 'toggle') toggleStatus(button.dataset.id, button.dataset.next);
      if (action === 'history') showHistory(button.dataset.id);
      if (action === 'restore') restoreRevision(button);
      if (action === 'distribution') {
        distributionForId = distributionForId === String(button.dataset.id || '') ? '' : String(button.dataset.id || '');
        renderList();
      }
      if (action === 'distribution-cancel') { distributionForId = ''; renderList(); }
      if (action === 'distribution-save') saveDistribution(button);
      if (action === 'legacy-preview-toggle') { legacyPreviewOpen = !legacyPreviewOpen; legacyPreview = null; legacyPreviewError = ''; render(); }
    });
    host.addEventListener('submit', event => {
      if (event.target.matches('[data-legacy-preview-form]')) {
        event.preventDefault();
        previewLegacy(event.target);
        return;
      }
      if (!event.target.matches('[data-pub-form]')) return;
      event.preventDefault();
      save(event.target);
    });
    host.addEventListener('change', event => {
      if (!event.target.matches('[data-pub-tenant]')) return;
      activeTenant = String(event.target.value || 'DPP_PUSAT');
      editing = null;
      formError = '';
      loaded = false;
      items = [];
      loading = false;
      loadGeneration++;
      render();
    });
  }

  function init() {
    bind();
  }

  function resetTransientState() {
    editing = null;
    formError = '';
    loaded = false;
    loadGeneration++;
    items = [];
    error = '';
    activeTenant = '';
    tenantList = [];
    tenantListLoaded = false;
    legacyPreviewOpen = false;
    legacyPreview = null;
    legacyPreviewError = '';
  }

  return { init, render, reload: load, resetTransientState };
})();
