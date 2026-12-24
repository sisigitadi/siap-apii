/**
 * SIAP APII v3.0.0 Enterprise - dist_Code.gs (Bundled Distribution)
 * Single-File Distribution untuk Google Apps Script Web App
 * 
 * Tanggal Kompilasi: 2026-12-24T17:23:57.100Z
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Yayasan Apologet Islam Indonesia (APII)
 */


// ============================================================================
// BERKAS: ../portal/lib/wilayah.js
// ============================================================================

// Shared by the demo and the GAS bundle. Caller supplies the authenticated actor
// and the latest stored decision. No authority or status comes from the form.
var WilayahPolicy = (function () {
  function initial(active) {
    return { version: 0, phase: active ? 'LIVE' : 'DRAFT', status: 'IDLE' };
  }

  function profile(region) {
    return JSON.stringify([region.code, region.name, region.slug, region.address || '']);
  }

  function allowed(actor) {
    return actor && actor.id && actor.tenant === 'DPP_PUSAT' &&
      ['sekretaris', 'ketua', 'superadmin'].includes(actor.role);
  }

  function next(region, state, actor, input) {
    function deny(code, error) { return { ok: false, code: code, error: error }; }
    if (!allowed(actor) || !region || region.code === 'DPP_PUSAT') {
      return deny('FORBIDDEN_ROLE', 'Keputusan DPW hanya tersedia untuk petugas DPP.');
    }
    if (input.version !== state.version || !Number.isSafeInteger(state.version)) {
      return deny('STALE_VERSION', 'Keputusan telah berubah. Muat ulang wilayah.');
    }
    var action = String(input.action_type || '');
    var note = String(input.note || '').trim();
    var snapshot = profile(region);
    var result = Object.assign({}, state, {
      version: state.version + 1, actor: actor.id, action: action, at: new Date().toISOString()
    });
    if (note.length < 5 || note.length > 240 || /[<>\u0000-\u001f]/.test(note)) {
      return deny('VALIDATION', 'Isi alasan atau nomor keputusan sepanjang 5 sampai 240 karakter.');
    }
    result.note = note;
    if (action === 'PROPOSE' && actor.role === 'sekretaris') {
      if (state.phase === 'LIVE' || ['PENDING', 'APPROVED'].includes(state.status)) {
        return deny('INVALID_STATE', 'Wilayah sudah beroperasi atau pengajuan masih berjalan.');
      }
      Object.assign(result, {
        status: 'PENDING', target: state.phase === 'PORTAL' ? 'SITE' : 'PORTAL',
        proposer: actor.id, proposal: note, snapshot: snapshot, approver: '', reference: ''
      });
    } else if ((action === 'APPROVE' || action === 'RETURN') && actor.role === 'ketua') {
      if (state.status !== 'PENDING' || state.snapshot !== snapshot) return deny('STALE_VERSION', 'Periksa kembali versi pengajuan wilayah.');
      if (!state.proposer || state.proposer === actor.id) return deny('SELF_APPROVAL', 'Pengaju tidak dapat memutuskan pengajuannya sendiri.');
      Object.assign(result, {
        status: action === 'APPROVE' ? 'APPROVED' : 'RETURNED',
        approver: actor.id, reference: note
      });
    } else if (action === 'EXECUTE' && actor.role === 'superadmin') {
      if (state.status !== 'APPROVED' || state.snapshot !== snapshot ||
          !state.reference || !state.approver || !state.proposer ||
          new Set([state.approver, state.proposer, actor.id]).size !== 3 ||
          state.target !== (state.phase === 'PORTAL' ? 'SITE' : 'PORTAL')) {
        return deny('DECISION_REQUIRED', 'Diperlukan keputusan terpisah untuk versi dan pelaksana ini.');
      }
      result.phase = state.target === 'SITE' ? 'LIVE' : 'PORTAL';
      result.status = 'EXECUTED';
    } else if (action === 'PAUSE' && actor.role === 'superadmin' && state.phase === 'LIVE') {
      result.phase = 'PAUSED';
      result.status = 'IDLE';
    } else if (action === 'FREEZE' && actor.role === 'superadmin' && ['LIVE', 'PORTAL', 'PAUSED'].includes(state.phase)) {
      result.phase = 'FROZEN';
      result.status = 'IDLE';
    } else {
      return deny('FORBIDDEN_ROLE', 'Tindakan tidak tersedia untuk jabatan atau status ini.');
    }
    return { ok: true, state: result };
  }

  function revised(state) {
    return { phase: state.phase, version: state.version + 1, status: 'IDLE', action: 'EDIT', at: new Date().toISOString() };
  }
  return { initial: initial, allowed: allowed, next: next, revised: revised };
})();


// ============================================================================
// BERKAS: ../portal/lib/payment-destinations.js
// ============================================================================

// One event stream per tenant. The public DTO excludes private evidence and actor IDs.
var PaymentDestinations = (function () {
  function current(events) {
    var records = new Map();
    events.forEach(function(event) {
      var previous = records.get(event.id);
      if (event.version !== (previous ? previous.version + 1 : 1)) throw new Error('Versi tujuan dana tidak berurutan.');
      records.set(event.id, event);
    });
    return Array.from(records.values());
  }

  function published(events) {
    return current(events).filter(function(row) { return row.status === 'ACTIVE'; }).map(function(row) {
      return { id: row.id, wilayah_id: row.wilayah_id, nama_akun: row.nama_akun,
        no_rekening: row.no_rekening, atas_nama: row.atas_nama, tipe_akun: row.tipe_akun };
    });
  }

  function process(actor, input, events, newId) {
    function reject(code, error) { return { ok: false, code: code, error: error }; }
    if (!actor.id || !['bendahara', 'ketua'].includes(actor.role) || !actor.tenant || actor.tenant !== input.wilayah_id) {
      return reject('FORBIDDEN_ROLE', 'Gunakan jabatan Ketua atau Bendahara di wilayah sendiri.');
    }
    var rows = current(events);
    if (input.action_type === 'LIST') return { ok: true, data: { list: rows } };
    var note = String(input.note || '').trim();
    if (note.length < 5 || note.length > 160 || /[<>\u0000-\u001f]/.test(note)) return reject('VALIDATION', 'Cantumkan referensi bukti atau alasan 5 sampai 160 karakter.');
    var event;
    if (input.action_type === 'PROPOSE' && actor.role === 'bendahara') {
      var name = String(input.nama_akun || '').trim();
      var holder = String(input.atas_nama || '').trim();
      var number = String(input.no_rekening || '').trim();
      var type = input.tipe_akun;
      if (![name, holder].every(function(value) { return value.length >= 3 && value.length <= 100 && !/[<>\u0000-\u001f]/.test(value); }) ||
          !(type === 'BANK' ? /^\d{6,30}$/.test(number) : type === 'QRIS' && /^[A-Z0-9-]{6,40}$/.test(number))) {
        return reject('VALIDATION', 'Periksa nama penerima, bank, nomor rekening atau ID merchant simulasi.');
      }
      if (rows.some(function(row) { return row.tipe_akun === type && row.no_rekening === number && ['PENDING', 'ACTIVE'].includes(row.status); })) {
        return reject('DUPLICATE', 'Tujuan dana ini sudah diajukan atau aktif.');
      }
      event = { id: newId, version: 1, wilayah_id: actor.tenant, nama_akun: name, atas_nama: holder,
        no_rekening: number, tipe_akun: type, proposed_by: actor.id, evidence: note, status: 'PENDING' };
    } else {
      var previous = rows.find(function(row) { return row.id === input.id && row.wilayah_id === actor.tenant; });
      if (!previous || input.version !== previous.version) return reject('STALE_VERSION', 'Muat ulang daftar tujuan dana.');
      var status;
      if (input.action_type === 'FREEZE' && previous.status === 'ACTIVE') status = 'FROZEN';
      else if (['APPROVE', 'REJECT'].includes(input.action_type) && actor.role === 'ketua' && previous.status === 'PENDING') {
        if (previous.proposed_by === actor.id) return reject('SELF_APPROVAL', 'Pengaju dan pengesah harus berbeda.');
        status = input.action_type === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
      } else return reject('INVALID_STATE', 'Tindakan tidak tersedia untuk jabatan atau status ini.');
      event = Object.assign({}, previous, { version: previous.version + 1, status: status });
    }
    event.at = new Date().toISOString();
    event.actor = actor.id;
    event.note = note;
    return { ok: true, data: { event: event } };
  }
  return { process: process, published: published };
})();


// ============================================================================
// BERKAS: Database.gs
// ============================================================================

/**
 * SIAP APII v3.0.0 Enterprise - Database.gs
 * Database wrapper untuk 40 tabel Google Sheets dengan atomic lock dan pemetaan kolom berbasis indeks
 * 
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

// Konstanta Pemetaan Kolom Berbasis Indeks Integer (Index-Based Column Mapping)
// Mencegah kerapuhan referensi string header (Standar Rekayasa RetroBOT v3.0)

var COL_WILAYAH = { ID: 0, NAMA: 1, KODE: 2, SLUG: 3, ALAMAT: 4, IS_ACTIVE: 5 };
var COL_USERS = { USER_ID: 0, WILAYAH_ID: 1, USERNAME: 2, FULLNAME: 3, EMAIL: 4, PHONE: 5, PASSWORD_HASH: 6, ROLE: 7, PERMISSIONS: 8, IS_ACTIVE: 9, CREATED_AT: 10, DIVISI: 11, MUST_CHANGE_PASSWORD: 12 };
var COL_SESSIONS = { TOKEN: 0, USER_ID: 1, USERNAME: 2, ROLE: 3, WILAYAH_ID: 4, EXPIRES_AT: 5, DIVISI: 6, FULLNAME: 7, DEVICE: 8, IP_ADDRESS: 9, LOGIN_AT: 10, MANDATE_ID: 11, MANDATE_VERSION: 12 };
var COL_MANDATES = { ID: 0, USER_ID: 1, ROLE: 2, WILAYAH_ID: 3, DIVISI: 4, STATUS: 5, VALID_FROM: 6, VALID_UNTIL: 7, DECISION_ID: 8, PROPOSED_BY: 9, APPROVED_BY: 10, APPROVED_AT: 11, REVOKED_BY: 12, REVOKED_AT: 13, VERSION: 14, CREATED_AT: 15, UPDATED_AT: 16 };
var COL_MANDATE_DECISIONS = { ID: 0, REFERENCE_NO: 1, MEETING_DATE: 2, SUMMARY: 3, EVIDENCE_FILE_ID: 4, EVIDENCE_SHA256: 5, PROPOSED_BY: 6, STATUS: 7, CREATED_AT: 8, UPDATED_AT: 9 };
var COL_MANDATE_APPROVALS = { ID: 0, DECISION_ID: 1, MANDATE_ID: 2, APPROVER_USER_ID: 3, ACTION: 4, REASON: 5, CREATED_AT: 6 };
var COL_SETTINGS = { KEY: 0, VALUE: 1, WILAYAH_ID: 2, UPDATED_BY: 3, UPDATED_AT: 4 };
var COL_SETTINGS_AUDIT = { ID: 0, KEY: 1, OLD_VALUE: 2, NEW_VALUE: 3, CHANGED_BY: 4, TIMESTAMP: 5 };
var COL_SEQUENCES = { TENANT_ID: 0, COUNTER_TYPE: 1, CURRENT_VAL: 2, LAST_UPDATED: 3 };
var COL_AUDIT_LOGS = { ID: 0, TIMESTAMP: 1, USER_ID: 2, WILAYAH_ID: 3, ACTION: 4, ENTITY: 5, RECORD_ID: 6, DETAILS_JSON: 7, IP_ADDRESS: 8 };

var COL_SURAT_KELUAR = { ID: 0, WILAYAH_ID: 1, NOMOR_SURAT: 2, TIPE: 3, PERIHAL: 4, TUJUAN: 5, TANGGAL: 6, TANGGAL_HIJRIAH: 7, KONTEN_JSON: 8, STATUS: 9, SIGNED_BY: 10, HASH_SHA256: 11, PDF_DRIVE_URL: 12, CREATED_BY: 13, CREATED_AT: 14, CATATAN_REVISI: 15 };
var COL_SURAT_MASUK = { ID: 0, WILAYAH_ID: 1, NO_AGENDA: 2, ASAL_SURAT: 3, NO_SURAT_ASLI: 4, TGL_SURAT: 5, TGL_TERIMA: 6, PERIHAL: 7, RINGKASAN: 8, PDF_FILE_URL: 9, STATUS_DISPOSISI: 10, CREATED_AT: 11 };
var COL_DISPOSISI = { ID: 0, WILAYAH_ID: 1, SURAT_MASUK_ID: 2, DRAF_REKOMENDASI_SEKRETARIS: 3, INSTRUKSI_KETUA: 4, TUJUAN_DIVISI_PEJABAT: 5, TINGKAT_URGENSI: 6, BATAS_WAKTU: 7, CATATAN_TAMBAHAN: 8, PARAF_KETUA: 9, STATUS: 10, LAPORAN_TINDAK_LANJUT: 11, UPDATED_AT: 12, LAPORAN_PER_DIVISI: 13 };
var COL_TEMPLATES = { ID: 0, WILAYAH_ID: 1, KODE_TEMPLATE: 2, JUDUL: 3, STRUKTUR_JSON: 4, IS_DEFAULT: 5 };

var COL_KEUANGAN = { ID: 0, WILAYAH_ID: 1, NO_VOUCHER: 2, TIPE: 3, KANTONG_SYARIAH: 4, KATEGORI: 5, NOMINAL: 6, TANGGAL: 7, KETERANGAN: 8, BUKTI_URL: 9, STATUS_APPROVAL: 10, VERIFIED_BENDAHARA_BY: 11, APPROVED_KETUA_BY: 12, NO_KWITANSI: 13, CREATED_AT: 14, CREATED_BY: 15 };
var COL_ACCOUNTS = { ID: 0, WILAYAH_ID: 1, NAMA_AKUN: 2, NO_REKENING: 3, ATAS_NAMA: 4, TIPE_AKUN: 5, IS_ACTIVE: 6 };
var COL_WILAYAH_ALIASES = { SLUG: 0, WILAYAH_ID: 1, CREATED_AT: 2, CREATED_BY: 3, REASON: 4 };
var COL_KAS_SIMULATOR = { ID: 0, WILAYAH_ID: 1, NAMA_SIMULASI: 2, SCENARIO_JSON: 3, CREATED_BY: 4, CREATED_AT: 5 };
var COL_CAUSES = { ID: 0, WILAYAH_ID: 1, JUDUL_PROGRAM: 2, DIVISI_KODE: 3, TARGET_NOMINAL: 4, TERKUMPUL_NOMINAL: 5, DESKRIPSI: 6, BANNER_URL: 7, STATUS: 8, EXPIRES_AT: 9 };

var COL_DIVISI = { ID: 0, WILAYAH_ID: 1, DIVISI_KODE: 2, NAMA_PROGRAM: 3, LATAR_BELAKANG: 4, TARGET_SASARAN: 5, RAB_NOMINAL: 6, TGL_PELAKSANAAN: 7, STATUS: 8, CATATAN_KETUA: 9, LPJ_DRIVE_URL: 10, REALISASI_DANA: 11, CREATED_BY: 12, UPDATED_AT: 13, KANTONG_SYARIAH: 14 };
var COL_PENDAFTAR = { ID: 0, WILAYAH_ID: 1, NIK: 2, NAMA: 3, TEMPAT_LAHIR: 4, TGL_LAHIR: 5, GENDER: 6, ALAMAT: 7, NO_WA: 8, EMAIL: 9, DIVISI_MINAT: 10, KTP_WATERMARK_URL: 11, PASFOTO_URL: 12, STATUS: 13, VERIFIED_SEKRETARIS_AT: 14, APPROVED_KETUA_AT: 15, NIA_ASSIGNED: 16, PDP_CONSENT_ACCEPTED: 17, PDP_CONSENT_AT: 18, PDP_CONSENT_VERSION: 19 };
var COL_KTA_NASIONAL = { NIA: 0, WILAYAH_ID: 1, PENDAFTAR_ID: 2, NAMA_LENGKAP: 3, TINGKAT_LISENSI: 4, TGL_TERBIT: 5, TGL_KEDALUWARSA: 6, KODE_ETIK_VERSI: 7, KTA_DRIVE_URL: 8, QR_VERIFY_URL: 9, IS_ACTIVE: 10 };
var COL_ATTENDANCE = { ID: 0, WILAYAH_ID: 1, EVENT_NAMA: 2, TANGGAL: 3, NIA: 4, NAMA_ANGGOTA: 5, SCAN_TIMESTAMP: 6, VERIFIED_BY: 7 };

var COL_EDITORIAL_HISTORY = { ID: 0, WILAYAH_ID: 1, KATEGORI: 2, JUDUL: 3, KONTEN: 4, AUTHOR: 5, UPDATED_AT: 6, STATUS: 7, SLUG: 8 };
var COL_EDITORIAL_REVISIONS = { REVISION_ID: 0, CONTENT_ID: 1, WILAYAH_ID: 2, REVISION_NO: 3, KATEGORI: 4, JUDUL: 5, KONTEN: 6, AUTHOR: 7, UPDATED_AT: 8, STATUS: 9, SLUG: 10, CHANGED_BY: 11, CHANGE_REASON: 12, PUBLISH_AT: 13, EXPIRE_AT: 14, TIMEZONE: 15 };
var COL_EDITORIAL_SCHEDULE = { CONTENT_ID: 0, WILAYAH_ID: 1, PUBLISH_AT: 2, EXPIRE_AT: 3, TIMEZONE: 4, UPDATED_BY: 5, UPDATED_AT: 6, REVIEW_AT: 7, REVIEW_OWNER: 8, REVIEW_CYCLE: 9 };
var COL_EDITORIAL_DISTRIBUTION = { DISTRIBUTION_ID: 0, CONTENT_ID: 1, SOURCE_WILAYAH_ID: 2, TARGET_WILAYAH_ID: 3, STATUS: 4, APPROVED_BY: 5, APPROVED_AT: 6, WITHDRAWN_BY: 7, WITHDRAWN_AT: 8, REASON: 9, UPDATED_AT: 10 };
var COL_VISITORS = { ID: 0, WILAYAH_ID: 1, TIMESTAMP: 2, IP_HASH: 3, USER_AGENT: 4, PAGE_VIEWED: 5 };
var COL_VAULT_FILES = { ID: 0, FILE_ID: 1, WILAYAH_ID: 2, FOLDER: 3, NAME: 4, MIME_TYPE: 5, SIZE_BYTES: 6, ACCESS: 7, URL: 8, UPLOADED_BY: 9, UPLOADED_AT: 10 };
var COL_PUBLIC_HEALTH_TASKS = { ID: 0, WILAYAH_ID: 1, ISSUE_KEY: 2, ISSUE_TYPE: 3, TARGET_REF: 4, TITLE: 5, STATUS: 6, OWNER: 7, CREATED_AT: 8, UPDATED_AT: 9, CHECKED_AT: 10, RESOLUTION_NOTE: 11, UPDATED_BY: 12 };
var COL_AGENDA_RSVPS = { ID: 0, AGENDA_ID: 1, WILAYAH_ID: 2, NAMA: 3, WHATSAPP: 4, EMAIL: 5, JUMLAH_PESERTA: 6, CONFIRMATION_CODE: 7, CREATED_AT: 8, STATUS: 9, STATUS_UPDATED_AT: 10, CONFIRMATION_DEADLINE: 11 };
var COL_AGENDA_REGISTRATION = { AGENDA_ID: 0, WILAYAH_ID: 1, CAPACITY: 2, WAITLIST_CAPACITY: 3, REGISTRATION_CLOSES_AT: 4, UPDATED_BY: 5, UPDATED_AT: 6, PROMOTION_WINDOW_HOURS: 7, EVENT_START_AT: 8, EVENT_STATE: 9, EVENT_CHANGE_NOTE: 10, NOTICE_CYCLE: 11, NOTICE_COMPLETED_AT: 12, NOTICE_COMPLETED_BY: 13 };

var COL_ADVOKASI = { ID: 0, WILAYAH_ID: 1, TIKET_NO: 2, NAMA_DAI: 3, KONTAK: 4, LOKASI: 5, KRONOLOGI: 6, URGENSI: 7, BUKTI_URL: 8, STATUS: 9, CATATAN_LBH: 10, UPDATED_AT: 11 };
var COL_MUALLAF = { ID: 0, WILAYAH_ID: 1, REG_NO: 2, NAMA_ASLI: 3, NAMA_HIJRAH: 4, TGL_SYAHADAT: 5, PEMBIMBING: 6, SERTIFIKAT_URL: 7, STATUS_ZAKAT: 8, CREATED_AT: 9, STATUS: 10, HASH_SHA256: 11 };
var COL_ASSETS = { ID: 0, WILAYAH_ID: 1, KODE_ASET: 2, NAMA_BARANG: 3, KATEGORI: 4, KONDISI: 5, LOKASI_SIMPAN: 6, QR_URL: 7, CREATED_AT: 8 };
var COL_ASSET_LOANS = { ID: 0, WILAYAH_ID: 1, ASET_ID: 2, DIVISI_PEMINJAM: 3, PENANGGUNG_JAWAB: 4, TGL_PINJAM: 5, TGL_KEMBALI_RENCANA: 6, TGL_KEMBALI_AKTUAL: 7, STATUS: 8 };
var COL_CONSULTATIONS = { ID: 0, TOKEN_HASH: 1, TIKET_NO: 2, TOPIK: 3, PERTANYAAN: 4, JAWABAN: 5, STATUS: 6, CREATED_AT: 7, ANSWERED_AT: 8, WILAYAH_ID: 9 };
var COL_KNOWLEDGE_BASE = { ID: 0, KATEGORI: 1, TOPIK: 2, DALIL_TEXT: 3, SUMBER_REFERENSI: 4, KATA_KUNCI: 5, CURATED_BY: 6, UPDATED_AT: 7 };
var COL_MEETINGS = { ID: 0, WILAYAH_ID: 1, JUDUL_RAPAT: 2, TANGGAL: 3, NOTULEN_TEXT: 4, ACTION_ITEMS_JSON: 5, DOKUMENTASI_URL: 6, PARAF_PIMPINAN: 7, CREATED_BY: 8 };
var COL_TABAYYUN = { ID: 0, WILAYAH_ID: 1, JUDUL: 2, KATEGORI_ISU: 3, KLARIFIKASI: 4, SUMBER_RUJUKAN: 5, STATUS: 6, AUTHOR: 7, CREATED_AT: 8, UPDATED_AT: 9 };

// Definisi Skema Tabel Google Sheets
var TABLES_SCHEMA = {
  Sheet_Wilayah: ['id', 'nama', 'kode', 'slug', 'alamat', 'is_active'],
  Sheet_WilayahDecisions: ['wilayah_id', 'version', 'event_json'],
  Sheet_Wilayah_Aliases: ['slug', 'wilayah_id', 'created_at', 'created_by', 'reason'],
  Sheet_Users: ['user_id', 'wilayah_id', 'username', 'fullname', 'email', 'phone', 'password_hash', 'role', 'permissions', 'is_active', 'created_at', 'divisi', 'must_change_password'],
  Sheet_Sessions: ['token', 'user_id', 'username', 'role', 'wilayah_id', 'expires_at', 'divisi', 'fullname', 'device', 'ip_address', 'login_at', 'mandate_id', 'mandate_version'],
  Sheet_Mandates: ['mandate_id', 'user_id', 'role', 'wilayah_id', 'divisi', 'status', 'valid_from', 'valid_until', 'decision_id', 'proposed_by', 'approved_by', 'approved_at', 'revoked_by', 'revoked_at', 'version', 'created_at', 'updated_at'],
  Sheet_MandateDecisions: ['decision_id', 'reference_no', 'meeting_date', 'summary', 'evidence_file_id', 'evidence_sha256', 'proposed_by', 'status', 'created_at', 'updated_at'],
  Sheet_MandateApprovals: ['approval_id', 'decision_id', 'mandate_id', 'approver_user_id', 'action', 'reason', 'created_at'],
  Sheet_Settings: ['key', 'value', 'wilayah_id', 'updated_by', 'updated_at'],
  Sheet_Settings_Audit: ['id', 'key', 'old_value', 'new_value', 'changed_by', 'timestamp'],
  Sheet_Sequences: ['tenant_id', 'counter_type', 'current_val', 'last_updated'],
  Sheet_AuditLogs: ['id', 'timestamp', 'user_id', 'wilayah_id', 'action', 'entity', 'record_id', 'details_json', 'ip_address'],
  Sheet_Surat: ['id', 'wilayah_id', 'nomor_surat', 'tipe', 'perihal', 'tujuan', 'tanggal', 'tanggal_hijriah', 'konten_json', 'status', 'signed_by', 'hash_sha256', 'pdf_drive_url', 'created_by', 'created_at', 'catatan_revisi'],
  Sheet_Surat_Masuk: ['id', 'wilayah_id', 'no_agenda', 'asal_surat', 'no_surat_asli', 'tgl_surat', 'tgl_terima', 'perihal', 'ringkasan', 'pdf_file_url', 'status_disposisi', 'created_at'],
  Sheet_Disposisi: ['id', 'wilayah_id', 'surat_masuk_id', 'draf_rekomendasi_sekretaris', 'instruksi_ketua', 'tujuan_divisi_pejabat', 'tingkat_urgensi', 'batas_waktu', 'catatan_tambahan', 'paraf_ketua', 'status', 'laporan_tindak_lanjut', 'updated_at', 'laporan_per_divisi'],
  Sheet_Templates: ['id', 'wilayah_id', 'kode_template', 'judul', 'struktur_json', 'is_default'],
  Sheet_Keuangan: ['id', 'wilayah_id', 'no_voucher', 'tipe', 'kantong_syariah', 'kategori', 'nominal', 'tanggal', 'keterangan', 'bukti_url', 'status_approval', 'verified_bendahara_by', 'approved_ketua_by', 'no_kwitansi', 'created_at', 'created_by'],
  Sheet_PaymentDecisions: ['wilayah_id', 'destination_id', 'version', 'event_json'],
  Sheet_Accounts: ['id', 'wilayah_id', 'nama_akun', 'no_rekening', 'atas_nama', 'tipe_akun', 'is_active'],
  Sheet_Kas_Simulator: ['id', 'wilayah_id', 'nama_simulasi', 'scenario_json', 'created_by', 'created_at'],
  Sheet_Causes: ['id', 'wilayah_id', 'judul_program', 'divisi_kode', 'target_nominal', 'terkumpul_nominal', 'deskripsi', 'banner_url', 'status', 'expires_at'],
  Sheet_Divisi: ['id', 'wilayah_id', 'divisi_kode', 'nama_program', 'latar_belakang', 'target_sasaran', 'rab_nominal', 'tgl_pelaksanaan', 'status', 'catatan_ketua', 'lpj_drive_url', 'realisasi_dana', 'created_by', 'updated_at', 'kantong_syariah'],
  Sheet_Pendaftar: ['id', 'wilayah_id', 'nik', 'nama', 'tempat_lahir', 'tgl_lahir', 'gender', 'alamat', 'no_wa', 'email', 'divisi_minat', 'ktp_watermark_url', 'pasfoto_url', 'status', 'verified_sekretaris_at', 'approved_ketua_at', 'nia_assigned', 'pdp_consent_accepted', 'pdp_consent_at', 'pdp_consent_version'],
  Sheet_KTA_Nasional: ['nia', 'wilayah_id', 'pendaftar_id', 'nama_lengkap', 'tingkat_lisensi', 'tgl_terbit', 'tgl_kedaluwarsa', 'kode_etik_versi', 'kta_drive_url', 'qr_verify_url', 'is_active'],
  Sheet_Attendance: ['id', 'wilayah_id', 'event_nama', 'tanggal', 'nia', 'nama_anggota', 'scan_timestamp', 'verified_by'],
  Sheet_EditorialHistory: ['id', 'wilayah_id', 'kategori', 'judul', 'konten', 'author', 'updated_at', 'status', 'slug'],
  Sheet_EditorialRevisions: ['revision_id', 'content_id', 'wilayah_id', 'revision_no', 'kategori', 'judul', 'konten', 'author', 'updated_at', 'status', 'slug', 'changed_by', 'change_reason', 'publish_at', 'expire_at', 'timezone'],
  Sheet_EditorialSchedule: ['content_id', 'wilayah_id', 'publish_at', 'expire_at', 'timezone', 'updated_by', 'updated_at', 'review_at', 'review_owner', 'review_cycle'],
  Sheet_EditorialDistribution: ['distribution_id', 'content_id', 'source_wilayah_id', 'target_wilayah_id', 'status', 'approved_by', 'approved_at', 'withdrawn_by', 'withdrawn_at', 'reason', 'updated_at'],
  Sheet_Visitors: ['id', 'wilayah_id', 'timestamp', 'ip_hash', 'user_agent', 'page_viewed'],
  Sheet_Vault_Files: ['id', 'file_id', 'wilayah_id', 'folder', 'name', 'mime_type', 'size_bytes', 'access', 'url', 'uploaded_by', 'uploaded_at'],
  Sheet_PublicHealthTasks: ['id', 'wilayah_id', 'issue_key', 'issue_type', 'target_ref', 'title', 'status', 'owner', 'created_at', 'updated_at', 'checked_at', 'resolution_note', 'updated_by'],
  Sheet_Agenda_Rsvps: ['id', 'agenda_id', 'wilayah_id', 'nama', 'whatsapp', 'email', 'jumlah_peserta', 'confirmation_code', 'created_at', 'status', 'status_updated_at', 'confirmation_deadline'],
  Sheet_Agenda_Registration: ['agenda_id', 'wilayah_id', 'capacity', 'waitlist_capacity', 'registration_closes_at', 'updated_by', 'updated_at', 'promotion_window_hours', 'event_start_at', 'event_state', 'event_change_note', 'notice_cycle', 'notice_completed_at', 'notice_completed_by'],
  Sheet_Advokasi: ['id', 'wilayah_id', 'tiket_no', 'nama_dai', 'kontak', 'lokasi', 'kronologi', 'urgensi', 'bukti_url', 'status', 'catatan_lbh', 'updated_at'],
  Sheet_Muallaf: ['id', 'wilayah_id', 'reg_no', 'nama_asli', 'nama_hijrah', 'tgl_syahadat', 'pembimbing', 'sertifikat_url', 'status_zakat', 'created_at', 'status', 'hash_sha256'],
  Sheet_Assets: ['id', 'wilayah_id', 'kode_aset', 'nama_barang', 'kategori', 'kondisi', 'lokasi_simpan', 'qr_url', 'created_at'],
  Sheet_Asset_Loans: ['id', 'wilayah_id', 'aset_id', 'divisi_peminjam', 'penanggung_jawab', 'tgl_pinjam', 'tgl_kembali_rencana', 'tgl_kembali_aktual', 'status'],
  Sheet_Consultations: ['id', 'token_hash', 'tiket_no', 'topik', 'pertanyaan', 'jawaban', 'status', 'created_at', 'answered_at', 'wilayah_id'],
  Sheet_Knowledge_Base: ['id', 'kategori', 'topik', 'dalil_text', 'sumber_referensi', 'kata_kunci', 'curated_by', 'updated_at'],
  Sheet_Meetings: ['id', 'wilayah_id', 'judul_rapat', 'tanggal', 'notulen_text', 'action_items_json', 'dokumentasi_url', 'paraf_pimpinan', 'created_by'],
  Sheet_Tabayyun: ['id', 'wilayah_id', 'judul', 'kategori_isu', 'klarifikasi', 'sumber_rujukan', 'status', 'author', 'created_at', 'updated_at']
};

/**
 * Mendapatkan objek Spreadsheet aktif dengan proteksi
 */
function getDbSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan skrip terikat pada Google Sheets APII.');
  }
  return ss;
}

/**
 * Mendapatkan Sheet berdasarkan nama tabel
 */
function getTableSheet_(tableName) {
  var ss = getDbSpreadsheet_();
  var sheet = ss.getSheetByName(tableName);
  if (!sheet) {
    throw new Error('Tabel "' + tableName + '" tidak ditemukan. Jalankan setup() terlebih dahulu.');
  }
  return sheet;
}

/**
 * Operasi Pencarian Data dengan Filter Obyek (Read)
 * Mengembalikan array of array row values (raw data stabil tanpa pergeseran timezone)
 */
function dbFind(tableName, filterObj, limit) {
  var sheet = getTableSheet_(tableName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol <= 0) return [];

  // Gunakan getDisplayValues untuk stabilitas data tanggal dan format angka
  var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
  var schema = TABLES_SCHEMA[tableName] || [];

  var results = [];
  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var match = true;

    if (filterObj) {
      for (var key in filterObj) {
        if (!Object.prototype.hasOwnProperty.call(filterObj, key)) continue;
        var colIdx = schema.indexOf(key);
        if (colIdx === -1) {
          match = false;
          break;
        }
        if (String(row[colIdx]) !== String(filterObj[key])) {
          match = false;
          break;
        }
      }
    }

    if (match) {
      results.push(row);
      if (limit && results.length >= limit) break;
    }
  }

  return results;
}

/**
 * Pencarian Satu Baris Data (Find One)
 */
function dbFindOne(tableName, filterObj) {
  var res = dbFind(tableName, filterObj, 1);
  return res.length > 0 ? res[0] : null;
}

var __SCRIPT_LOCK_DEPTH = 0;

/**
 * Eksekusi Transaksi Atomik Re-Entrant Menggunakan ScriptLock
 * Aman dipanggil bersarang (nested) tanpa menyebabkan deadlock pada eksekutor yang sama.
 */
function withScriptLock_(fn, timeoutMs) {
  var isOuter = __SCRIPT_LOCK_DEPTH === 0;
  var lock = isOuter ? LockService.getScriptLock() : null;
  if (isOuter) {
    lock.waitLock(timeoutMs || 10000);
  }
  __SCRIPT_LOCK_DEPTH++;
  try {
    return fn();
  } finally {
    __SCRIPT_LOCK_DEPTH--;
    if (isOuter && lock) {
      try {
        lock.releaseLock();
      } catch (e) {
        Logger.log('withScriptLock_ release warning: ' + e.message);
      }
    }
  }
}

/**
 * Helper Kanonik Hash SHA-256 ke Hex String 64 Karakter Lowercase
 */
function sha256Hex_(input) {
  var rawBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input === undefined || input === null ? '' : input), Utilities.Charset.UTF_8);
  var hexStr = '';
  for (var i = 0; i < rawBytes.length; i++) {
    var byteVal = (rawBytes[i] < 0 ? rawBytes[i] + 256 : rawBytes[i]).toString(16);
    hexStr += (byteVal.length === 1 ? '0' : '') + byteVal;
  }
  return hexStr;
}

function sha256HexBytes_(inputBytes) {
  var rawBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, inputBytes || []);
  var hexStr = '';
  for (var i = 0; i < rawBytes.length; i++) {
    var byteVal = (rawBytes[i] < 0 ? rawBytes[i] + 256 : rawBytes[i]).toString(16);
    hexStr += (byteVal.length === 1 ? '0' : '') + byteVal;
  }
  return hexStr;
}

var SHEET_FORMULA_SAFE_COLUMNS_ = {
  password_hash: true,
  hash_sha256: true,
  token: true,
  token_hash: true,
  konten_json: true,
  struktur_json: true,
  action_items_json: true,
  laporan_per_divisi: true,
  details_json: true,
  scenario_json: true
};

/**
 * Netralisasi karakter awal pemicu formula Google Sheets/CSV (=, +, -, @, tab, CR).
 */
function sanitizeSheetCell_(val, colName) {
  if (typeof val !== 'string' || val === '') return val;
  if (colName && SHEET_FORMULA_SAFE_COLUMNS_[colName]) {
    var trimmedSafe = val.trim();
    if (colName === 'konten_json' || colName === 'struktur_json' || colName === 'action_items_json' || colName === 'laporan_per_divisi' || colName === 'details_json' || colName === 'scenario_json') {
      if (trimmedSafe && trimmedSafe.charAt(0) !== '{' && trimmedSafe.charAt(0) !== '[') {
        return '\'' + val;
      }
    }
    return val;
  }
  var first = val.charAt(0);
  if (first === '\'' || first === '{' || first === '[') return val;
  if (first === '=' || first === '@' || first === '\t' || first === '\r' || first === '\n') {
    return '\'' + val;
  }
  if ((first === '+' || first === '-') && !/^-$|^[+-]\d{1,15}(\.\d+)?$/.test(val)) {
    return '\'' + val;
  }
  return val;
}

function sanitizeSheetRow_(tableName, rowArray) {
  var schema = TABLES_SCHEMA[tableName] || [];
  var out = [];
  for (var i = 0; i < rowArray.length; i++) {
    out.push(sanitizeSheetCell_(rowArray[i], schema[i]));
  }
  return out;
}

/**
 * Operasi Penyisipan Baris Baru (Insert) dengan Atomic Mutex Lock
 */
function dbInsert(tableName, rowArray) {
  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_(tableName);
      var sanitized = sanitizeSheetRow_(tableName, rowArray);
      if (!sanitized.length) {
        sheet.appendRow(sanitized);
        SpreadsheetApp.flush();
        return true;
      }
      var nextRow = sheet.getLastRow() + 1;
      if (typeof sheet.getMaxRows === 'function' && nextRow > sheet.getMaxRows() && typeof sheet.insertRowsAfter === 'function') {
        sheet.insertRowsAfter(sheet.getMaxRows(), 100);
      }
      var targetRange = sheet.getRange(nextRow, 1, 1, sanitized.length);
      var formats = [];
      for (var c = 0; c < sanitized.length; c++) {
        formats.push(typeof sanitized[c] === 'string' ? '@' : 'General');
      }
      if (typeof targetRange.setNumberFormats === 'function') {
        targetRange.setNumberFormats([formats]);
      } else if (typeof targetRange.setNumberFormat === 'function') {
        for (var cf = 0; cf < sanitized.length; cf++) {
          if (typeof sanitized[cf] === 'string') {
            sheet.getRange(nextRow, cf + 1, 1, 1).setNumberFormat('@');
          }
        }
      }
      targetRange.setValues([sanitized]);
      SpreadsheetApp.flush();
      return true;
    } catch (err) {
      Logger.log('dbInsert Error [' + tableName + ']: ' + err.message);
      throw err;
    }
  }, 10000);
}

/**
 * Operasi Pembaruan Baris (Update Row)
 * Mendukung 4 argumen: (tableName, keyColIndex, keyValue, updatedColMap)
 * maupun 3 argumen: (tableName, filterObj, updatedColMap)
 */
function dbUpdate(tableName, keyColOrFilter, keyValOrMap, maybeUpdatedMap) {
  var isFilterMode = (typeof keyColOrFilter === 'object' && keyColOrFilter !== null);
  var filterObj = isFilterMode ? keyColOrFilter : null;
  var keyColIndex = isFilterMode ? -1 : keyColOrFilter;
  var keyValue = isFilterMode ? null : keyValOrMap;
  var updatedColMap = isFilterMode ? keyValOrMap : maybeUpdatedMap;

  if (!updatedColMap || typeof updatedColMap !== 'object') {
    return false;
  }

  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_(tableName);
      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();
      if (lastRow <= 1 || lastCol <= 0) return false;

      var schema = TABLES_SCHEMA[tableName] || [];
      if (!isFilterMode && typeof keyColIndex === 'string') {
        var resolvedKeyIdx = (!isNaN(Number(keyColIndex)) && String(Number(keyColIndex)) === String(keyColIndex).trim())
          ? Number(keyColIndex)
          : schema.indexOf(keyColIndex);
        keyColIndex = resolvedKeyIdx;
      }

      var range = sheet.getRange(2, 1, lastRow - 1, lastCol);
      var values = range.getValues();
      var updated = false;

      for (var i = 0; i < values.length; i++) {
        var isMatch = false;
        if (isFilterMode) {
          isMatch = true;
          var hasFilterKey = false;
          for (var fKey in filterObj) {
            hasFilterKey = true;
            var fColIdx = (!isNaN(Number(fKey)) && String(Number(fKey)) === String(fKey).trim())
              ? Number(fKey)
              : schema.indexOf(fKey);
            if (fColIdx === -1 || fColIdx >= values[i].length || String(values[i][fColIdx]) !== String(filterObj[fKey])) {
              isMatch = false;
              break;
            }
          }
          if (!hasFilterKey) isMatch = false;
        } else {
          isMatch = (keyColIndex >= 0 && keyColIndex < values[i].length && String(values[i][keyColIndex]) === String(keyValue));
        }

        if (isMatch) {
          var stringColsToFormat = [];
          for (var colKey in updatedColMap) {
            var trimmedKey = String(colKey).trim();
            var isNumKey = trimmedKey !== '' && !isNaN(Number(colKey)) && String(Number(colKey)) === trimmedKey;
            var targetColIdx = isNumKey ? Number(colKey) : schema.indexOf(colKey);
            if (targetColIdx !== -1 && (targetColIdx < lastCol || targetColIdx < schema.length)) {
              while (values[i].length <= targetColIdx) {
                values[i].push('');
              }
              values[i][targetColIdx] = sanitizeSheetCell_(updatedColMap[colKey], schema[targetColIdx]);
              if (typeof values[i][targetColIdx] === 'string') {
                stringColsToFormat.push(targetColIdx);
              }
            }
          }
          for (var sc = 0; sc < stringColsToFormat.length; sc++) {
            var cellRange = sheet.getRange(i + 2, stringColsToFormat[sc] + 1, 1, 1);
            if (typeof cellRange.setNumberFormat === 'function') {
              cellRange.setNumberFormat('@');
            }
          }
          sheet.getRange(i + 2, 1, 1, values[i].length).setValues([values[i]]);
          updated = true;
          break;
        }
      }

      if (updated) {
        SpreadsheetApp.flush();
      }
      return updated;
    } catch (err) {
      Logger.log('dbUpdate Error [' + tableName + ']: ' + err.message);
      throw err;
    }
  }, 10000);
}

/**
 * Operasi Penghapusan Baris (Delete Row)
 * Mendukung 3 argumen: (tableName, keyColIndex, keyValue)
 * maupun 2 argumen: (tableName, filterObj)
 */
function dbDelete(tableName, keyColOrFilter, keyValue) {
  var isFilterMode = (typeof keyColOrFilter === 'object' && keyColOrFilter !== null);
  var filterObj = isFilterMode ? keyColOrFilter : null;
  var keyColIndex = isFilterMode ? -1 : keyColOrFilter;

  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_(tableName);
      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();
      if (lastRow <= 1 || lastCol <= 0) return false;

      var schema = TABLES_SCHEMA[tableName] || [];
      if (!isFilterMode && typeof keyColIndex === 'string') {
        keyColIndex = (!isNaN(Number(keyColIndex)) && String(Number(keyColIndex)) === String(keyColIndex).trim())
          ? Number(keyColIndex)
          : schema.indexOf(keyColIndex);
      }

      var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
      var deletedCount = 0;

      for (var i = values.length - 1; i >= 0; i--) {
        var isMatch = false;
        if (isFilterMode) {
          isMatch = true;
          var hasFilterKey = false;
          for (var fKey in filterObj) {
            hasFilterKey = true;
            var fColIdx = (!isNaN(Number(fKey)) && String(Number(fKey)) === String(fKey).trim())
              ? Number(fKey)
              : schema.indexOf(fKey);
            if (fColIdx === -1 || fColIdx >= values[i].length || String(values[i][fColIdx]) !== String(filterObj[fKey])) {
              isMatch = false;
              break;
            }
          }
          if (!hasFilterKey) isMatch = false;
        } else {
          isMatch = (keyColIndex >= 0 && keyColIndex < values[i].length && String(values[i][keyColIndex]) === String(keyValue));
        }

        if (isMatch) {
          sheet.deleteRow(i + 2);
          deletedCount++;
        }
      }

      if (deletedCount > 0) {
        SpreadsheetApp.flush();
        return true;
      }
      return false;
    } catch (err) {
      Logger.log('dbDelete Error [' + tableName + ']: ' + err.message);
      throw err;
    }
  }, 10000);
}

/**
 * Generator Nomor Urut Sekuensial Atomic (Counter Anti-Loncat & Anti-Ganda)
 * Format counter_type: SURAT, BKM, BKK, AGENDA, NIA
 */
function getNextSequence(tenantId, counterType) {
  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_('Sheet_Sequences');
      var lastRow = sheet.getLastRow();
      var nowFormatted = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
      var currentNum = 1;

      if (lastRow > 1) {
        var data = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
        var foundRowIdx = -1;

        for (var i = 0; i < data.length; i++) {
          if (String(data[i][COL_SEQUENCES.TENANT_ID]) === String(tenantId) &&
              String(data[i][COL_SEQUENCES.COUNTER_TYPE]) === String(counterType)) {
            currentNum = Number(data[i][COL_SEQUENCES.CURRENT_VAL]) + 1;
            foundRowIdx = i + 2;
            break;
          }
        }

        if (foundRowIdx !== -1) {
          sheet.getRange(foundRowIdx, 3, 1, 2).setValues([[currentNum, nowFormatted]]);
        } else {
          sheet.appendRow([tenantId, counterType, currentNum, nowFormatted]);
        }
      } else {
        sheet.appendRow([tenantId, counterType, currentNum, nowFormatted]);
      }

      SpreadsheetApp.flush();
      return currentNum;
    } catch (err) {
      Logger.log('getNextSequence Error: ' + err.message);
      throw err;
    }
  }, 10000);
}

/**
 * Pencatatan audit aplikasi. Google Sheets tidak memberi jaminan WORM.
 */
function logAudit(userId, wilayahId, action, entity, recordId, detailsObj, ipAddress) {
  try {
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var detailsJson = detailsObj ? JSON.stringify(detailsObj) : '{}';
    var logId = 'LOG-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_AuditLogs', [
      logId,
      nowStr,
      userId || 'ANONYMOUS',
      wilayahId || 'DPP_PUSAT',
      action,
      entity,
      recordId || '',
      detailsJson,
      ipAddress || ''
    ]);
  } catch (e) {
    Logger.log('Gagal mencatat audit log: ' + e.message);
  }
}


/**
 * Helper Parsing Tanggal Mendukung format dd-MM-yyyy maupun yyyy-MM-dd
 */
function parseDateString_(str) {
  if (str === undefined || str === null) return null;
  if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
  var s = String(str).trim();
  if (!s) return null;

  function pad2(n) {
    return ('0' + Number(n)).slice(-2);
  }

  function buildIsoTime(timePart) {
    var t = String(timePart || '').trim();
    if (!t) return 'T00:00:00+07:00';
    var tzMatch = t.match(/([zZ]|[+-]\d{2}:\d{2})$/);
    var tz = tzMatch ? tzMatch[1].toUpperCase() : '+07:00';
    if (tzMatch) t = t.slice(0, -tzMatch[1].length).trim();
    t = t.replace(/^[tT]/, '').trim();
    var ampmMatch = t.match(/\s*(AM|PM)$/i);
    var ampm = ampmMatch ? ampmMatch[1].toUpperCase() : '';
    if (ampmMatch) t = t.slice(0, -ampmMatch[0].length).trim();
    var tm = t.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d+))?)?$/);
    if (!tm) return null;
    var hh = Number(tm[1]);
    var mm = Number(tm[2]);
    var ss = tm[3] !== undefined ? Number(tm[3]) : 0;
    if (ampm === 'AM' && hh === 12) hh = 0;
    if (ampm === 'PM' && hh < 12) hh += 12;
    if (hh > 23 || mm > 59 || ss > 59) return null;
    var frac = tm[4] ? '.' + tm[4] : '';
    return 'T' + pad2(hh) + ':' + pad2(mm) + ':' + pad2(ss) + frac + tz;
  }

  function makeDate(year, month, day, timePart) {
    var y = Number(year);
    var mo = Number(month);
    var d = Number(day);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var isoTime = buildIsoTime(timePart);
    if (!isoTime) return null;
    var parsed = new Date(String(y) + '-' + pad2(mo) + '-' + pad2(d) + isoTime);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  // 1. Canonical dash format: dd-MM-yyyy [H:mm[:ss]]
  var mDmy = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:[T ](.+))?$/);
  if (mDmy) {
    return makeDate(mDmy[3], mDmy[2], mDmy[1], mDmy[4]);
  }

  // 2. ISO / slash year-first format: yyyy-MM-dd or yyyy/MM/dd [H:mm[:ss]]
  var mYmd = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[T ](.+))?$/);
  if (mYmd) {
    return makeDate(mYmd[1], mYmd[2], mYmd[3], mYmd[4]);
  }

  // 3. Legacy Google Sheets auto-coerced slash format: M/d/yyyy or dd/MM/yyyy [H:mm[:ss] [AM|PM]]
  var mSlash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[T ](.+))?$/);
  if (mSlash) {
    var p1 = Number(mSlash[1]);
    var p2 = Number(mSlash[2]);
    // Disambiguate: p1 > 12 => dd/MM, p2 > 12 => MM/dd, otherwise default Sheets US locale MM/dd
    var month = p1 > 12 ? p2 : p1;
    var day = p1 > 12 ? p1 : p2;
    return makeDate(mSlash[3], month, day, mSlash[4]);
  }

  // 4. Explicit timezone fallback
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(s)) {
    var tzDate = new Date(s);
    return isNaN(tzDate.getTime()) ? null : tzDate;
  }
  var fallback = new Date((s.indexOf(' ') !== -1 ? s.replace(' ', 'T') : (s.indexOf('T') !== -1 ? s : s + 'T00:00:00')) + '+07:00');
  return isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Envelope Respon API Baku v3.2.0 ({ ok, data?, error?, code? })
 */
function apiOk_(data) {
  return { ok: true, data: data === undefined ? {} : data };
}

function apiErr_(code, error, data) {
  var response = {
    ok: false,
    code: code || 'VALIDATION',
    error: error || 'Terjadi kesalahan pada permintaan.'
  };
  if (data !== undefined) response.data = data;
  return response;
}

function isTrueFlag_(val) {
  var s = String(val === undefined || val === null ? '' : val).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

function sanitizeSafeUrl_(rawUrl) {
  var s = String(rawUrl || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|vault:\/\/|\/local-drive\/)/i.test(s)) return s;
  return '';
}

function generateRandomPassword_(length) {
  var len = Math.max(8, Number(length) || 16);
  var upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  var lower = 'abcdefghijkmnopqrstuvwxyz';
  var digits = '23456789';
  var specials = '!@#$%';
  var chars = upper + lower + digits + specials;
  var entropy = Utilities.getUuid() + ':' + Utilities.getUuid() + ':' + new Date().getTime();
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, entropy, Utilities.Charset.UTF_8);

  function ubyte(idx) {
    var b = digest[idx % digest.length];
    return b < 0 ? b + 256 : b;
  }

  var pool = [
    upper.charAt(ubyte(0) % upper.length),
    lower.charAt(ubyte(1) % lower.length),
    digits.charAt(ubyte(2) % digits.length),
    specials.charAt(ubyte(3) % specials.length)
  ];
  for (var i = 4; i < len; i++) {
    pool.push(chars.charAt(ubyte(i) % chars.length));
  }
  for (var j = pool.length - 1; j > 0; j--) {
    var swapIdx = ubyte(len + j) % (j + 1);
    var tmp = pool[j];
    pool[j] = pool[swapIdx];
    pool[swapIdx] = tmp;
  }
  return pool.join('');
}

function getCashBufferLimit_() {
  try {
    var row = dbFindOne('Sheet_Settings', { key: 'PLAFON_KAS_TUNAI' });
    if (!row) row = dbFindOne('Sheet_Settings', { key: 'plafon_kas_tunai' });
    if (!row) row = dbFindOne('Sheet_Settings', { key: 'plafonKasTunai' });
    if (row && Number(row[COL_SETTINGS.VALUE]) > 0) {
      return Number(row[COL_SETTINGS.VALUE]);
    }
  } catch (e) {
    Logger.log('getCashBufferLimit_ error: ' + e.message);
  }
  return 2000000;
}


// ============================================================================
// BERKAS: Wilayah.gs
// ============================================================================

function wilayahDecisionMap_() {
  var result = Object.create(null);
  dbFind('Sheet_WilayahDecisions', null).forEach(function(row) {
    var id = row[0];
    var event = JSON.parse(row[2]);
    var expected = result[id] ? result[id].version + 1 : 1;
    if (!id || Number(row[1]) !== expected || event.version !== expected ||
        ['DRAFT', 'PORTAL', 'LIVE', 'PAUSED', 'FROZEN'].indexOf(event.phase) < 0) {
      throw new Error('Riwayat keputusan wilayah perlu direkonsiliasi.');
    }
    result[id] = event;
  });
  return result;
}

function appendWilayahDecision_(id, event) {
  dbInsert('Sheet_WilayahDecisions', [id, event.version, JSON.stringify(event)]);
}

function isWilayahPortalOpen_(id) {
  var row = dbFindOne('Sheet_Wilayah', { id: id });
  if (!row || !isTrueFlag_(row[COL_WILAYAH.IS_ACTIVE])) return false;
  if (id === 'DPP_PUSAT') return true;
  var state = wilayahDecisionMap_()[id];
  return !state || state.phase === 'PORTAL' || state.phase === 'LIVE';
}

function wilayahActor_(session) {
  return { id: session.userId, role: session.role, tenant: session.wilayahId };
}

function handleWilayahRegistry_(session) {
  if (!WilayahPolicy.allowed(wilayahActor_(session))) return apiErr_('FORBIDDEN_ROLE', 'Register wilayah hanya untuk petugas DPP.');
  var decisions = wilayahDecisionMap_();
  return apiOk_({ list: dbFind('Sheet_Wilayah', null).map(function(row) {
    var dto = mapWilayahRow_(row);
    dto.decision = decisions[dto.id] || WilayahPolicy.initial(dto.is_active);
    return dto;
  }) });
}

function handleWilayahDecision_(session, payload) {
  if (typeof SIAP_SYNTHETIC_RUNTIME === 'undefined' || SIAP_SYNTHETIC_RUNTIME !== true) {
    return apiErr_('POLICY_PENDING', 'Kewenangan O01 dan cakupan O03 masih menunggu penetapan DPP.');
  }
  return withScriptLock_(function() {
    var actor = wilayahActor_(session);
    if (!WilayahPolicy.allowed(actor)) return apiErr_('FORBIDDEN_ROLE', 'Keputusan hanya untuk petugas DPP.');
    var id = String(payload.id || '');
    var row = dbFindOne('Sheet_Wilayah', { id: id });
    if (!row) return apiErr_('NOT_FOUND', 'Wilayah tidak ditemukan.');
    var dto = mapWilayahRow_(row);
    var state = wilayahDecisionMap_()[id] || WilayahPolicy.initial(dto.is_active);
    var region = { code: id, name: dto.nama, slug: dto.slug, address: dto.alamat };
    var next = WilayahPolicy.next(region, state, actor, payload);
    if (!next.ok) return next;
    var event = next.state;
    if (event.action === 'FREEZE' || event.action === 'PAUSE' || (event.action === 'EXECUTE' && event.phase === 'PORTAL')) {
      dbDelete('Sheet_Sessions', { wilayah_id: id });
      if (dbFindOne('Sheet_Sessions', { wilayah_id: id })) return apiErr_('SESSION_CONFLICT', 'Sesi wilayah belum dicabut.');
    }
    appendWilayahDecision_(id, event);
    if (event.action === 'FREEZE' || event.action === 'EXECUTE') {
      var changes = {};
      changes[COL_WILAYAH.IS_ACTIVE] = event.phase === 'FROZEN' ? 'FALSE' : 'TRUE';
      dbUpdate('Sheet_Wilayah', COL_WILAYAH.ID, id, changes);
    }
    logAudit(actor.id, 'DPP_PUSAT', 'WILAYAH_' + event.action, 'Wilayah', id,
      { version: event.version, phase: event.phase, status: event.status });
    var saved = mapWilayahRow_(dbFindOne('Sheet_Wilayah', { id: id }));
    saved.decision = event;
    return apiOk_({ wilayah: saved });
  }, 10000);
}


// ============================================================================
// BERKAS: Auth.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - Auth.gs
 * Manajemen Otentikasi, Kredensial SHA-256 + Per-User Salt, Token Hash, Rate Limiting & RBAC
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var __RATE_LIMIT_MEM_ = {};

function getPasswordSalt_() {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('APII_PASSWORD_SALT');
  if (salt) return salt;
  return withScriptLock_(function() {
    var existing = props.getProperty('APII_PASSWORD_SALT');
    if (existing) return existing;
    var created = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('APII_PASSWORD_SALT', created);
    return created;
  }, 5000);
}

function hashPassword_(plainPassword, perUserSalt) {
  var globalSalt = getPasswordSalt_();
  var userSalt = perUserSalt || Utilities.getUuid().replace(/-/g, '').substring(0, 16);
  var digest = sha256Hex_(userSalt + ':' + plainPassword + ':' + globalSalt);
  return 'v2$' + userSalt + '$' + digest;
}

function verifyPassword_(plainPassword, storedHash) {
  var rawStored = String(storedHash || '');
  if (rawStored.indexOf('v2$') === 0) {
    var parts = rawStored.split('$');
    if (parts.length === 3 && parts[1] && parts[2]) {
      return sha256Hex_(parts[1] + ':' + plainPassword + ':' + getPasswordSalt_()) === parts[2];
    }
    return false;
  }
  return sha256Hex_(plainPassword + ':' + getPasswordSalt_()) === rawStored;
}

function isStrongPassword_(pwd) {
  var s = String(pwd || '');
  return s.length >= 8 && /[A-Za-z]/.test(s) && /[0-9]/.test(s);
}

function hashSessionToken_(rawToken) {
  return sha256Hex_(String(rawToken || ''));
}

function getSessionIdFromHash_(tokenHash) {
  return String(tokenHash || '').substring(0, 16);
}

function checkRateLimit_(bucketKey, maxAttempts, windowSeconds, increment) {
  var key = 'RL_' + sha256Hex_(String(bucketKey || 'global')).substring(0, 24);
  var nowMs = new Date().getTime();
  var ttlMs = (windowSeconds || 600) * 1000;
  var state = null;

  try {
    if (typeof CacheService !== 'undefined' && typeof CacheService.getScriptCache === 'function') {
      var cached = CacheService.getScriptCache().get(key);
      if (cached) state = JSON.parse(cached);
    }
  } catch (e) {
    Logger.log('checkRateLimit_ cache read warning: ' + e.message);
  }
  if (!state && __RATE_LIMIT_MEM_[key]) {
    state = __RATE_LIMIT_MEM_[key];
  }

  if (!state || !state.expiresAt || nowMs > state.expiresAt) {
    state = { count: 0, expiresAt: nowMs + ttlMs };
  }
  if (state.count >= maxAttempts) {
    return { allowed: false, count: state.count };
  }

  if (increment) {
    state.count += 1;
    __RATE_LIMIT_MEM_[key] = state;
    try {
      if (typeof CacheService !== 'undefined' && typeof CacheService.getScriptCache === 'function') {
        CacheService.getScriptCache().put(key, JSON.stringify(state), windowSeconds || 600);
      }
    } catch (e2) {
      Logger.log('checkRateLimit_ cache write warning: ' + e2.message);
    }
  }
  return { allowed: true, count: state.count };
}

// Resolve a canonical tenant before applying the shared public-form ceiling.
function getPublicSubmissionTenantBucket_(payload) {
  var requested = String(payload && payload.wilayah_id || '').trim();
  if (!requested) return 'DPP_PUSAT';
  return resolvePublicWilayahId_(requested) || 'UNKNOWN';
}

function getPublicAgendaSubmissionTenantBucket_(agendaId) {
  var id = String(agendaId || '').trim();
  if (!id) return 'UNKNOWN';
  var row = dbFindOne('Sheet_EditorialHistory', { id: id });
  if (!row || String(row[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return 'UNKNOWN';
  return String(row[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT');
}

function allowPublicSubmission_(action, scope, bucketScope) {
  var windowSeconds = 600;
  var maxPerForm = 120;
  try {
    return withScriptLock_(function() {
      var properties = PropertiesService.getScriptProperties();
      var normalizedBucket = String(bucketScope || 'DPP_PUSAT').trim().toUpperCase() || 'DPP_PUSAT';
      var bucketHash = sha256Hex_(normalizedBucket).substring(0, 16);
      var key = 'PUBLIC_SUBMISSIONS_' + action + '_' + bucketHash;
      var now = Date.now();
      var recent = JSON.parse(properties.getProperty(key) || '[]').filter(function(timestamp) {
        return timestamp > now - windowSeconds * 1000;
      });
      if (recent.length >= maxPerForm) return false;
      if (!checkRateLimit_('pub_post:' + action + ':' + scope, 20, windowSeconds, true).allowed) return false;
      recent.push(now);
      properties.setProperty(key, JSON.stringify(recent));
      return true;
    }, 5000);
  } catch (e) {
    Logger.log('Public submission limit unavailable for ' + action);
    return false;
  }
}

function resetRateLimit_(bucketKey) {
  var key = 'RL_' + sha256Hex_(String(bucketKey || 'global')).substring(0, 24);
  delete __RATE_LIMIT_MEM_[key];
  try {
    if (typeof CacheService !== 'undefined' && typeof CacheService.getScriptCache === 'function') {
      CacheService.getScriptCache().remove(key);
    }
  } catch (e) {
    Logger.log('resetRateLimit_ warning: ' + e.message);
  }
}

function isReadOnlyRole_(role) {
  return role === 'pembina' || role === 'pengawas';
}

function assertAllowedRoles_(session, allowedRoles) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  }
  if (isReadOnlyRole_(session.role)) {
    return apiErr_('READ_ONLY_ROLE', 'Akses Ditolak: Peran "' + session.role + '" bersifat Read-Only (hanya baca) dan dilarang melakukan mutasi data.');
  }
  if (allowedRoles && allowedRoles.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Peran "' + session.role + '" tidak memiliki otoritas untuk aksi ini.');
  }
  return { ok: true };
}

function isNationalExecutive_(session) {
  if (!session) return false;
  if (session.role === 'superadmin') return true;
  return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].indexOf(session.role) !== -1 && session.wilayahId === 'DPP_PUSAT';
}

function assertAuthorizedWilayah_(session, requestedWilayahId) {
  var sessionWilayah = (session && session.wilayahId) ? String(session.wilayahId) : 'DPP_PUSAT';
  if (isNationalExecutive_(session)) {
    return { ok: true, wilayah_id: requestedWilayahId || sessionWilayah };
  }
  if (requestedWilayahId && String(requestedWilayahId) !== sessionWilayah) {
    return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Anda tidak memiliki hak akses terhadap data wilayah "' + requestedWilayahId + '".');
  }
  return { ok: true, wilayah_id: sessionWilayah };
}

function assertAuthorizedWriteWilayah_(session, requestedWilayahId) {
  var sessionWilayah = (session && session.wilayahId) ? String(session.wilayahId) : 'DPP_PUSAT';
  var rawReq = requestedWilayahId !== undefined && requestedWilayahId !== null ? String(requestedWilayahId).trim() : '';
  if (rawReq.toUpperCase() === 'ALL') {
    return apiErr_('VALIDATION', 'Wilayah target spesifik wajib dipilih untuk operasi perubahan data (tidak boleh "ALL").');
  }
  var check = assertAuthorizedWilayah_(session, rawReq);
  if (!check.ok) return check;
  var targetId = check.wilayah_id || sessionWilayah;
  if (String(targetId).toUpperCase() === 'ALL') {
    return apiErr_('VALIDATION', 'Wilayah target spesifik wajib dipilih untuk operasi perubahan data.');
  }
  var wilRow = dbFindOne('Sheet_Wilayah', { id: targetId });
  if (!wilRow) {
    return apiErr_('VALIDATION', 'Wilayah "' + targetId + '" tidak terdaftar di Master Wilayah.');
  }
  return { ok: true, wilayah_id: targetId };
}

function assertRecordTenantAccess_(session, recordWilayahId) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  if (isNationalExecutive_(session)) {
    return { ok: true };
  }
  if (!recordWilayahId || String(recordWilayahId) !== String(session.wilayahId)) {
    return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Anda tidak memiliki hak akses terhadap data wilayah "' + (recordWilayahId || 'UNKNOWN') + '".');
  }
  return { ok: true };
}

/**
 * Record-ID actions should not reveal whether another tenant owns the ID.
 * Explicit tenant-scope requests keep using assertRecordTenantAccess_ so the
 * caller can distinguish an invalid scope from a missing record.
 */
function assertExistingRecordTenantAccess_(session, recordWilayahId, notFoundMessage) {
  var guard = assertRecordTenantAccess_(session, recordWilayahId);
  if (guard.ok || guard.code !== 'FORBIDDEN_TENANT') return guard;
  return apiErr_('NOT_FOUND', notFoundMessage || 'Data tidak ditemukan.');
}

/**
 * Mutations on tenant-owned records stay within the actor's own tenant.
 * National executives may oversee cross-tenant data, but only Superadmin can
 * perform a cross-tenant write unless a handler defines a narrower delegation.
 */
function assertTenantRecordWriteAccess_(session, recordWilayahId, notFoundMessage) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  if (session.role === 'superadmin') return { ok: true };
  if (!recordWilayahId || String(recordWilayahId) !== String(session.wilayahId || '')) {
    return apiErr_('NOT_FOUND', notFoundMessage || 'Data tidak ditemukan.');
  }
  return { ok: true };
}

/**
 * Transitional guard for legacy tables without a wilayah_id column.
 * Keep these records in the DPP scope until their schema and migration add an
 * explicit tenant key. Superadmin remains the cross-tenant control plane.
 */
function assertLegacyDppScope_(session, resourceLabel) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  if (session.role === 'superadmin' || String(session.wilayahId || '') === 'DPP_PUSAT') {
    return { ok: true };
  }
  return apiErr_('FORBIDDEN_TENANT', 'Data ' + (resourceLabel || 'ini') + ' belum memiliki kolom wilayah dan sementara hanya dapat diakses dari lingkup DPP.');
}

function mapUserRow_(userRow) {
  var userRole = userRow[COL_USERS.ROLE] || 'anggota_divisi';
  var userWilayah = userRow[COL_USERS.WILAYAH_ID] || 'DPP_PUSAT';
  return {
    user_id: userRow[COL_USERS.USER_ID],
    wilayah_id: userWilayah,
    username: userRow[COL_USERS.USERNAME],
    fullname: userRow[COL_USERS.FULLNAME] || userRow[COL_USERS.USERNAME],
    email: userRow[COL_USERS.EMAIL] || '',
    phone: userRow[COL_USERS.PHONE] || '',
    role: userRole,
    permissions: userRow[COL_USERS.PERMISSIONS] || '',
    divisi: userRow[COL_USERS.DIVISI] || '',
    is_active: isTrueFlag_(userRow[COL_USERS.IS_ACTIVE]),
    must_change_password: isTrueFlag_(userRow[COL_USERS.MUST_CHANGE_PASSWORD]),
    is_national_executive: ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].indexOf(userRole) !== -1 && userWilayah === 'DPP_PUSAT',
    created_at: userRow[COL_USERS.CREATED_AT] || ''
  };
}

function getRolePermissionsMeta_(role, divisi) {
  var map = {
    superadmin: {
      permissions: ['*'],
      allowed_workspaces: ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'sistem']
    },
    ketua: {
      permissions: ['surat:approve', 'surat:reject', 'kas:approve_dual', 'kta:approve', 'disposisi:instruct', 'proker:approve', 'report:view_all', 'risalah:paraf'],
      allowed_workspaces: ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'maktabah', 'sistem']
    },
    sekretaris: {
      permissions: ['surat:compose', 'surat:revisi', 'sk:generate', 'surat_masuk:manage', 'disposisi:recommend', 'kta:verify', 'arsip:manage', 'cms:write', 'risalah:compose'],
      allowed_workspaces: ['dashboard', 'surat', 'disposisi', 'keanggotaan', 'maktabah', 'publikasi', 'sistem']
    },
    bendahara: {
      permissions: ['kas:record_bkm', 'kas:submit_bkk', 'kas:verify_dual', 'kwitansi:issue', 'keuangan:closing', 'lpj:audit', 'simulator:run', 'proker:view'],
      allowed_workspaces: ['dashboard', 'kas', 'maktabah']
    },
    pembina: {
      permissions: ['report:view_macro', 'policy:review', 'dashboard:inspect', 'audit:view_forensic'],
      allowed_workspaces: ['dashboard', 'kas', 'proker', 'keanggotaan', 'advokasi', 'maktabah', 'audit']
    },
    pengawas: {
      permissions: ['audit:view_forensic', 'kas:inspect_receipts', 'surat:inspect', 'log:read_all', 'psak409:audit'],
      allowed_workspaces: ['dashboard', 'surat', 'kas', 'proker', 'maktabah', 'audit']
    },
    ketua_divisi: {
      permissions: ['proker:compose', 'dana:request', 'lpj:submit', 'disposisi:report', 'aset:loan'],
      allowed_workspaces: ['dashboard', 'proker', 'disposisi', 'maktabah']
    },
    anggota_divisi: {
      permissions: ['profile:view', 'kta:download', 'maktabah:access', 'presensi:scan'],
      allowed_workspaces: ['dashboard', 'keanggotaan', 'maktabah']
    }
  };

  var base = map[role] || map.anggota_divisi;
  var perms = base.permissions.slice();
  var workspaces = base.allowed_workspaces.slice();
  var div = String(divisi || '').toLowerCase();

  if (role === 'ketua_divisi') {
    if (div === 'humas') {
      perms.push('cms:write');
      workspaces.push('publikasi');
    } else if (div === 'hukum') {
      perms.push('advokasi:manage');
      workspaces.push('advokasi');
    } else if (div === 'dakwah') {
      perms.push('muallaf:manage');
      workspaces.push('muallaf');
    }
  } else if (role === 'anggota_divisi' && div === 'dakwah') {
    workspaces.push('muallaf');
  }

  return { permissions: perms, allowed_workspaces: workspaces };
}

function getActiveMandatesForUser_(userId, now) {
  var spreadsheet = getDbSpreadsheet_();
  if (!spreadsheet || !spreadsheet.getSheetByName('Sheet_Mandates')) return [];
  var rows = dbFind('Sheet_Mandates', { user_id: userId }) || [];
  var currentTime = (now instanceof Date ? now : new Date()).getTime();
  return rows.filter(function(row) {
    if (String(row[COL_MANDATES.STATUS] || '').trim().toUpperCase() !== 'ACTIVE') return false;
    var role = String(row[COL_MANDATES.ROLE] || '').trim().toLowerCase();
    var tenantId = String(row[COL_MANDATES.WILAYAH_ID] || '').trim();
    var version = Number(row[COL_MANDATES.VERSION]);
    if (['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi'].indexOf(role) === -1 || !tenantId) return false;
    if (!Number.isInteger(version) || version < 1) return false;
    if (role === 'superadmin' && tenantId !== 'DPP_PUSAT') return false;
    var tenant = dbFindOne('Sheet_Wilayah', { id: tenantId });
    if (!tenant || !isTrueFlag_(tenant[COL_WILAYAH.IS_ACTIVE])) return false;
    var decisionId = String(row[COL_MANDATES.DECISION_ID] || '').trim();
    var decision = decisionId ? dbFindOne('Sheet_MandateDecisions', { decision_id: decisionId }) : null;
    if (!decision || String(decision[COL_MANDATE_DECISIONS.STATUS] || '').toUpperCase() !== 'APPROVED') return false;
    if (String(decision[COL_MANDATE_DECISIONS.PROPOSED_BY] || '') !== String(row[COL_MANDATES.PROPOSED_BY] || '')) return false;
    if (!String(decision[COL_MANDATE_DECISIONS.REFERENCE_NO] || '').trim() || !String(decision[COL_MANDATE_DECISIONS.MEETING_DATE] || '').trim() || !String(decision[COL_MANDATE_DECISIONS.SUMMARY] || '').trim() || !String(decision[COL_MANDATE_DECISIONS.EVIDENCE_FILE_ID] || '').trim() || !String(decision[COL_MANDATE_DECISIONS.EVIDENCE_SHA256] || '').trim()) return false;
    var evidence = dbFindOne('Sheet_Vault_Files', { file_id: decision[COL_MANDATE_DECISIONS.EVIDENCE_FILE_ID], wilayah_id: 'DPP_PUSAT' });
    if (!evidence || String(evidence[COL_VAULT_FILES.ACCESS] || '').toUpperCase() !== 'PRIVATE') return false;
    var liveEvidenceHash = getMandateEvidenceHash_(decision[COL_MANDATE_DECISIONS.EVIDENCE_FILE_ID]);
    if (!liveEvidenceHash || liveEvidenceHash !== String(decision[COL_MANDATE_DECISIONS.EVIDENCE_SHA256] || '')) return false;
    var approvals = dbFind('Sheet_MandateApprovals', { decision_id: decisionId, mandate_id: row[COL_MANDATES.ID], action: 'APPROVE' }) || [];
    var hasIndependentApproval = approvals.some(function(approval) {
      var approverId = String(approval[COL_MANDATE_APPROVALS.APPROVER_USER_ID] || '');
      return approverId && approverId !== String(userId) && approverId !== String(row[COL_MANDATES.PROPOSED_BY] || '') && approverId === String(row[COL_MANDATES.APPROVED_BY] || '');
    });
    if (!hasIndependentApproval) return false;
    var startText = String(row[COL_MANDATES.VALID_FROM] || '').trim();
    var endText = String(row[COL_MANDATES.VALID_UNTIL] || '').trim();
    var startDate = startText ? parseDateString_(startText) : null;
    var endDate = endText ? parseDateString_(endText) : null;
    if (startText && (!startDate || isNaN(startDate.getTime()) || startDate.getTime() > currentTime)) return false;
    if (endText) {
      if (!endDate || isNaN(endDate.getTime())) return false;
      var endBoundary = endDate.getTime();
      if (!/[T ]\d{2}:\d{2}/.test(endText)) endBoundary += 24 * 60 * 60 * 1000;
      if (endBoundary <= currentTime) return false;
    }
    return true;
  });
}

function userHasMandateGovernance_(userId) {
  var spreadsheet = getDbSpreadsheet_();
  if (!spreadsheet || !spreadsheet.getSheetByName('Sheet_Mandates')) return false;
  var rows = dbFind('Sheet_Mandates', { user_id: userId }) || [];
  return rows.some(function(row) {
    var status = String(row[COL_MANDATES.STATUS] || '').trim().toUpperCase();
    return ['ACTIVE', 'REVOKED', 'EXPIRED', 'SUSPENDED'].indexOf(status) !== -1;
  });
}

function mapLoginMandateOption_(row) {
  return {
    mandate_id: String(row[COL_MANDATES.ID] || ''),
    role: String(row[COL_MANDATES.ROLE] || ''),
    wilayah_id: String(row[COL_MANDATES.WILAYAH_ID] || ''),
    divisi: String(row[COL_MANDATES.DIVISI] || '')
  };
}

function handleLogin_(username, password, requestedWilayahId, meta, requestedMandateId) {
  if (!username || !password) {
    return apiErr_('VALIDATION', 'Username dan kata sandi wajib diisi.');
  }

  var loginKey = 'login_fail:' + String(username).trim().toLowerCase();
  var rlCheck = checkRateLimit_(loginKey, 8, 600, false);
  if (!rlCheck.allowed) {
    return apiErr_('RATE_LIMITED', 'Terlalu banyak percobaan masuk yang gagal. Silakan tunggu 10 menit sebelum mencoba lagi.');
  }

  var users = dbFind('Sheet_Users', { username: username });
  if (users.length === 0) {
    users = dbFind('Sheet_Users', { email: username });
  }

  if (users.length === 0) {
    checkRateLimit_(loginKey, 8, 600, true);
    return apiErr_('VALIDATION', 'Username atau kata sandi tidak sesuai. Silakan periksa kembali.');
  }

  var userRow = users[0];
  var canonicalKey = 'login_fail:' + String(userRow[COL_USERS.USERNAME] || '').trim().toLowerCase();
  if (canonicalKey !== loginKey && !checkRateLimit_(canonicalKey, 8, 600, false).allowed) {
    return apiErr_('RATE_LIMITED', 'Terlalu banyak percobaan masuk yang gagal. Silakan tunggu 10 menit sebelum mencoba lagi.');
  }

  if (!isTrueFlag_(userRow[COL_USERS.IS_ACTIVE])) {
    return apiErr_('AUTH_EXPIRED', 'Akun Anda dinonaktifkan oleh administrator. Silakan hubungi Sekretaris Jenderal atau Superadmin.');
  }

  var storedHash = userRow[COL_USERS.PASSWORD_HASH];
  if (!verifyPassword_(password, storedHash)) {
    checkRateLimit_(loginKey, 8, 600, true);
    if (canonicalKey !== loginKey) checkRateLimit_(canonicalKey, 8, 600, true);
    logAudit(username, requestedWilayahId || userRow[COL_USERS.WILAYAH_ID], 'LOGIN_FAILED', 'User', userRow[COL_USERS.USER_ID], { reason: 'Password salah' });
    return apiErr_('VALIDATION', 'Username atau kata sandi tidak sesuai. Silakan periksa kembali.');
  }

  resetRateLimit_(loginKey);
  if (canonicalKey !== loginKey) resetRateLimit_(canonicalKey);

  var activeMandates = getActiveMandatesForUser_(userRow[COL_USERS.USER_ID], new Date());
  var selectedMandate = null;
  if (requestedMandateId) {
    for (var mandateIndex = 0; mandateIndex < activeMandates.length; mandateIndex++) {
      if (String(activeMandates[mandateIndex][COL_MANDATES.ID]) === String(requestedMandateId)) {
        selectedMandate = activeMandates[mandateIndex];
        break;
      }
    }
    if (!selectedMandate) {
      if (activeMandates.length) {
        return apiErr_('MANDATE_SELECTION_REQUIRED', 'Mandat yang dipilih sudah berubah. Pilih konteks aktif yang tersedia.', {
          mandates: activeMandates.map(mapLoginMandateOption_)
        });
      }
      return apiErr_('MANDATE_INVALID', 'Mandat yang dipilih tidak aktif atau tidak lagi berlaku. Masuk ulang dan pilih mandat yang tersedia.');
    }
  } else if (activeMandates.length > 1) {
    return apiErr_('MANDATE_SELECTION_REQUIRED', 'Pilih satu jabatan dan wilayah untuk sesi ini.', {
      mandates: activeMandates.map(mapLoginMandateOption_)
    });
  } else if (activeMandates.length === 1) {
    selectedMandate = activeMandates[0];
  }

  if (!selectedMandate && userHasMandateGovernance_(userRow[COL_USERS.USER_ID])) {
    return apiErr_('MANDATE_REQUIRED', 'Tidak ada mandat aktif yang dapat dipakai. Hubungi sekretariat untuk memeriksa masa tugas atau keputusan terbaru.');
  }

  var userRole = selectedMandate ? String(selectedMandate[COL_MANDATES.ROLE] || '') : (userRow[COL_USERS.ROLE] || 'anggota_divisi');
  if (!userRole || userRole === 'kader_biasa') {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: akun atau mandat ini tidak memberikan akses pengurus.');
  }

  if (String(storedHash || '').indexOf('v2$') !== 0) {
    var upgradedHash = hashPassword_(password);
    var upgradeMap = {};
    upgradeMap[COL_USERS.PASSWORD_HASH] = upgradedHash;
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, userRow[COL_USERS.USER_ID], upgradeMap);
  }

  var token = Utilities.getUuid();
  var tokenHash = hashSessionToken_(token);
  var sessionId = getSessionIdFromHash_(tokenHash);
  var now = new Date();
  var expireDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  var loginAtStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var expireStr = Utilities.formatDate(expireDate, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

  var userWilayah = selectedMandate ? String(selectedMandate[COL_MANDATES.WILAYAH_ID] || '') : (userRow[COL_USERS.WILAYAH_ID] || 'DPP_PUSAT');
  if (!isWilayahPortalOpen_(userWilayah)) return apiErr_('PORTAL_CLOSED', 'Portal wilayah ini belum dibuka atau sedang dibekukan.');
  var userDivisi = selectedMandate ? String(selectedMandate[COL_MANDATES.DIVISI] || '') : (userRow[COL_USERS.DIVISI] || '');
  var userFullname = userRow[COL_USERS.FULLNAME] || userRow[COL_USERS.USERNAME];
  var deviceLabel = (meta && meta.device) ? meta.device : 'Web Portal Browser';
  var ipAddr = (meta && meta.ipAddress) ? meta.ipAddress : 'GAS-WebApp';

  dbInsert('Sheet_Sessions', [
    tokenHash,
    userRow[COL_USERS.USER_ID],
    userRow[COL_USERS.USERNAME],
    userRole,
    userWilayah,
    expireStr,
    userDivisi,
    userFullname,
    deviceLabel,
    ipAddr,
    loginAtStr,
    selectedMandate ? String(selectedMandate[COL_MANDATES.ID] || '') : '',
    selectedMandate ? String(selectedMandate[COL_MANDATES.VERSION] || '') : ''
  ]);

  purgeExpiredSessions_();

  logAudit(userRow[COL_USERS.USER_ID], userWilayah, 'LOGIN_SUCCESS', 'Session', sessionId, { role: userRole, divisi: userDivisi, mandate_id: selectedMandate ? String(selectedMandate[COL_MANDATES.ID] || '') : '' });

  var userDto = mapUserRow_(userRow);
  if (selectedMandate) {
    userDto.role = userRole;
    userDto.wilayah_id = userWilayah;
    userDto.divisi = userDivisi;
    userDto.mandate_id = String(selectedMandate[COL_MANDATES.ID] || '');
    userDto.is_national_executive = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].indexOf(userRole) !== -1 && userWilayah === 'DPP_PUSAT';
  }
  return apiOk_({
    token: token,
    session_id: sessionId,
    expires_at: expireStr,
    must_change_password: userDto.must_change_password,
    user: userDto
  });
}

function validateSession_(token) {
  if (!token) return { valid: false };

  var rawToken = String(token);
  var tokenHash = hashSessionToken_(rawToken);
  var session = dbFindOne('Sheet_Sessions', { token: tokenHash });
  var storedTokenKey = tokenHash;

  if (!session && !/^[a-f0-9]{64}$/i.test(rawToken)) {
    session = dbFindOne('Sheet_Sessions', { token: rawToken });
    storedTokenKey = rawToken;
  }
  if (!session) return { valid: false };

  var expireStr = session[COL_SESSIONS.EXPIRES_AT];
  var expireDate = parseDateString_(expireStr);
  var now = new Date();

  if (!expireDate || isNaN(expireDate.getTime()) || now > expireDate) {
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
    return { valid: false };
  }

  var userId = session[COL_SESSIONS.USER_ID];
  var userRow = dbFindOne('Sheet_Users', { user_id: userId });
  if (!userRow) {
    userRow = dbFindOne('Sheet_Users', { username: session[COL_SESSIONS.USERNAME] });
  }
  if (!userRow) {
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
    return { valid: false };
  }
  if (!isTrueFlag_(userRow[COL_USERS.IS_ACTIVE])) {
    revokeAllUserSessions_(userRow[COL_USERS.USER_ID]);
    return { valid: false, error: 'Akun telah dinonaktifkan (Demisioner).' };
  }

  var sessionMandateId = String(session[COL_SESSIONS.MANDATE_ID] || '').trim();
  var activeSessionMandate = null;
  if (sessionMandateId) {
    var activeMandates = getActiveMandatesForUser_(userRow[COL_USERS.USER_ID], now);
    for (var activeMandateIndex = 0; activeMandateIndex < activeMandates.length; activeMandateIndex++) {
      if (String(activeMandates[activeMandateIndex][COL_MANDATES.ID]) === sessionMandateId) {
        activeSessionMandate = activeMandates[activeMandateIndex];
        break;
      }
    }
    if (!activeSessionMandate) {
      dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
      return { valid: false, error: 'Mandat sesi sudah tidak aktif atau tidak berlaku.' };
    }
    if (String(session[COL_SESSIONS.MANDATE_VERSION] || '') !== String(activeSessionMandate[COL_MANDATES.VERSION] || '')) {
      dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
      return { valid: false, error: 'Versi mandat berubah. Masuk kembali untuk mengesahkan konteks terbaru.' };
    }
  } else if (userHasMandateGovernance_(userRow[COL_USERS.USER_ID])) {
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
    return { valid: false, error: 'Sesi lama tanpa konteks mandat tidak lagi berlaku.' };
  }

  var sessionTenant = activeSessionMandate ? activeSessionMandate[COL_MANDATES.WILAYAH_ID] : userRow[COL_USERS.WILAYAH_ID];
  if (!sessionTenant || sessionTenant !== session[COL_SESSIONS.WILAYAH_ID] || !isWilayahPortalOpen_(sessionTenant)) {
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
    return { valid: false, error: 'Akses wilayah berubah. Silakan masuk kembali.' };
  }
  return {
    valid: true,
    token: rawToken,
    tokenHash: tokenHash,
    sessionId: getSessionIdFromHash_(tokenHash),
    userId: userRow[COL_USERS.USER_ID],
    username: userRow[COL_USERS.USERNAME],
    fullname: userRow[COL_USERS.FULLNAME] || session[COL_SESSIONS.FULLNAME] || userRow[COL_USERS.USERNAME],
    role: activeSessionMandate ? String(activeSessionMandate[COL_MANDATES.ROLE] || '') : (userRow[COL_USERS.ROLE] || session[COL_SESSIONS.ROLE]),
    divisi: activeSessionMandate ? String(activeSessionMandate[COL_MANDATES.DIVISI] || '') : (userRow[COL_USERS.DIVISI] || session[COL_SESSIONS.DIVISI] || ''),
    wilayahId: activeSessionMandate ? String(activeSessionMandate[COL_MANDATES.WILAYAH_ID] || '') : (userRow[COL_USERS.WILAYAH_ID] || session[COL_SESSIONS.WILAYAH_ID]),
    mandateId: sessionMandateId,
    mustChangePassword: isTrueFlag_(userRow[COL_USERS.MUST_CHANGE_PASSWORD]),
    userRow: userRow
  };
}

function revokeAllUserSessions_(usernameOrUserId, exceptToken) {
  if (!usernameOrUserId) return 0;
  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_('Sheet_Sessions');
      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();
      if (lastRow <= 1 || lastCol <= 0) return 0;

      var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
      var target = String(usernameOrUserId);
      var exceptHash = exceptToken ? hashSessionToken_(exceptToken) : '';
      var removed = 0;

      for (var i = data.length - 1; i >= 0; i--) {
        var rowToken = String(data[i][COL_SESSIONS.TOKEN]);
        if ((exceptHash && rowToken === exceptHash) || (exceptToken && rowToken === String(exceptToken))) {
          continue;
        }
        if (String(data[i][COL_SESSIONS.USER_ID]) === target || String(data[i][COL_SESSIONS.USERNAME]) === target) {
          sheet.deleteRow(i + 2);
          removed++;
        }
      }
      if (removed > 0) {
        SpreadsheetApp.flush();
      }
      return removed;
    } catch (e) {
      Logger.log('revokeAllUserSessions_ error: ' + e.message);
      return 0;
    }
  }, 10000);
}

function purgeExpiredSessions_() {
  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_('Sheet_Sessions');
      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();
      if (lastRow <= 1 || lastCol <= 0) return;

      var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
      var now = new Date();
      var removed = 0;

      for (var i = data.length - 1; i >= 0; i--) {
        var expStr = data[i][COL_SESSIONS.EXPIRES_AT];
        var expDate = parseDateString_(expStr);
        if (!expStr || !expDate || isNaN(expDate.getTime()) || now > expDate) {
          sheet.deleteRow(i + 2);
          removed++;
        }
      }
      if (removed > 0) {
        SpreadsheetApp.flush();
      }
    } catch (e) {
      Logger.log('purgeExpiredSessions_ error: ' + e.message);
    }
  }, 10000);
}

function handleLogout_(token, session) {
  var userId = session && session.userId ? session.userId : '';
  var wilayahId = session && session.wilayahId ? session.wilayahId : 'DPP_PUSAT';
  var username = session && session.username ? session.username : '';
  var role = session && session.role ? session.role : '';

  if (token) {
    var tokenHash = hashSessionToken_(token);
    var sessRow = dbFindOne('Sheet_Sessions', { token: tokenHash });
    var deleteKey = tokenHash;
    if (!sessRow && !/^[a-f0-9]{64}$/i.test(String(token))) {
      sessRow = dbFindOne('Sheet_Sessions', { token: token });
      deleteKey = token;
    }
    if (!userId && sessRow) {
      userId = sessRow[COL_SESSIONS.USER_ID] || '';
      wilayahId = sessRow[COL_SESSIONS.WILAYAH_ID] || 'DPP_PUSAT';
      username = sessRow[COL_SESSIONS.USERNAME] || '';
      role = sessRow[COL_SESSIONS.ROLE] || '';
    }
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, deleteKey);
    logAudit(userId || 'SYSTEM', wilayahId, 'LOGOUT', 'Session', getSessionIdFromHash_(tokenHash), {
      username: username,
      role: role
    });
  }
  return apiOk_({ message: 'Berhasil keluar dari SIAP APII.' });
}

function handleRecordAuditNavigation_(session, payload) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  var workspace = (payload && (payload.workspace || payload.target_workspace || payload.to)) || 'dashboard';
  var fromWorkspace = (payload && (payload.from_workspace || payload.from)) || '';
  var recordId = (payload && payload.record_id) || workspace;
  logAudit(session.userId, session.wilayahId, 'NAVIGATE_WORKSPACE', 'Workspace', String(recordId), {
    workspace: String(workspace),
    from_workspace: String(fromWorkspace),
    username: session.username,
    role: session.role
  });
  return apiOk_({ recorded: true, workspace: String(workspace) });
}

function handleGetBootstrap_(session) {
  var userRow = session.userRow || dbFindOne('Sheet_Users', { user_id: session.userId });
  if (!userRow) {
    return apiErr_('AUTH_EXPIRED', 'Data pengguna tidak ditemukan.');
  }
  var userDto = mapUserRow_(userRow);
  if (session.mandateId) {
    userDto.role = session.role;
    userDto.wilayah_id = session.wilayahId;
    userDto.divisi = session.divisi || '';
    userDto.mandate_id = session.mandateId;
    userDto.is_national_executive = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].indexOf(session.role) !== -1 && session.wilayahId === 'DPP_PUSAT';
  }
  var meta = getRolePermissionsMeta_(userDto.role, userDto.divisi);

  var rawWilayah = dbFind('Sheet_Wilayah', { is_active: 'TRUE' });
  var wilayahList = rawWilayah.map(function(r) {
    return {
      id: r[COL_WILAYAH.ID],
      nama: r[COL_WILAYAH.NAMA],
      kode: r[COL_WILAYAH.KODE],
      slug: r[COL_WILAYAH.SLUG],
      alamat: r[COL_WILAYAH.ALAMAT],
      is_active: isTrueFlag_(r[COL_WILAYAH.IS_ACTIVE])
    };
  });

  var settingsRows = dbFind('Sheet_Settings', null);
  var settings = {};
  for (var i = 0; i < settingsRows.length; i++) {
    var settingKey = String(settingsRows[i][COL_SETTINGS.KEY] || '');
    var settingWilayahId = String(settingsRows[i][COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
    var tenantSettingMatch = settingKey.match(/^TENANT:([^:]+):/);
    if (session.role !== 'superadmin' && settingWilayahId !== String(session.wilayahId || 'DPP_PUSAT')) {
      continue;
    }
    if (tenantSettingMatch && session.role !== 'superadmin' && tenantSettingMatch[1] !== String(session.wilayahId || 'DPP_PUSAT')) {
      continue;
    }
    settings[settingKey] = settingsRows[i][COL_SETTINGS.VALUE];
  }

  return apiOk_({
    user: userDto,
    permissions: meta.permissions,
    allowed_workspaces: meta.allowed_workspaces,
    must_change_password: userDto.must_change_password,
    wilayah_list: wilayahList,
    settings: settings
  });
}

function handleChangePassword_(userId, oldPassword, newPassword, currentToken) {
  if (!oldPassword || !newPassword) {
    return apiErr_('VALIDATION', 'Kata sandi lama dan baru wajib diisi.');
  }
  if (!isStrongPassword_(newPassword)) {
    return apiErr_('VALIDATION', 'Kata sandi baru minimal 8 karakter dan wajib mengandung kombinasi huruf dan angka.');
  }
  if (String(newPassword) === String(oldPassword)) {
    return apiErr_('VALIDATION', 'Kata sandi baru tidak boleh sama dengan kata sandi lama.');
  }

  return withScriptLock_(function() {
    var user = dbFindOne('Sheet_Users', { user_id: userId });
    if (!user) {
      return apiErr_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    if (!verifyPassword_(oldPassword, user[COL_USERS.PASSWORD_HASH])) {
      return apiErr_('VALIDATION', 'Kata sandi lama tidak tepat.');
    }

    var newHash = hashPassword_(newPassword);
    var updateFields = {};
    updateFields[COL_USERS.PASSWORD_HASH] = newHash;
    updateFields[COL_USERS.MUST_CHANGE_PASSWORD] = 'FALSE';
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, userId, updateFields);

    revokeAllUserSessions_(userId, currentToken || null);
    var updatedUser = dbFindOne('Sheet_Users', { user_id: userId });

    logAudit(userId, user[COL_USERS.WILAYAH_ID], 'CHANGE_PASSWORD', 'User', userId, { sessions_revoked: true });
    return apiOk_({
      user: mapUserRow_(updatedUser),
      token: currentToken || '',
      must_change_password: false,
      message: 'Kata sandi berhasil diperbarui dan seluruh sesi perangkat lain telah dicabut.'
    });
  }, 10000);
}

function handleResetUserPassword_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetUserId = payload && (payload.target_user_id || payload.user_id);
  if (!targetUserId) {
    return apiErr_('VALIDATION', 'ID pengguna target wajib diisi.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_Users', { user_id: targetUserId });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Pengguna target tidak ditemukan.');
    }

    var temporaryPassword = (payload && payload.new_temporary_password) || generateRandomPassword_(12);
    if (!isStrongPassword_(temporaryPassword)) {
      return apiErr_('VALIDATION', 'Kata sandi sementara minimal 8 karakter alfanumerik (huruf dan angka).');
    }
    var newHash = hashPassword_(temporaryPassword);

    var updateFields = {};
    updateFields[COL_USERS.PASSWORD_HASH] = newHash;
    updateFields[COL_USERS.MUST_CHANGE_PASSWORD] = 'TRUE';
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, targetUserId, updateFields);

    revokeAllUserSessions_(targetUserId);
    var updatedUser = dbFindOne('Sheet_Users', { user_id: targetUserId });

    logAudit(session.userId, session.wilayahId, 'SUPERADMIN_RESET_PASSWORD', 'User', targetUserId, {
      action_by: 'Superadmin',
      sessions_revoked: true
    });

    return apiOk_({
      user: mapUserRow_(updatedUser),
      temp_password: temporaryPassword,
      message: 'Kata sandi pengguna berhasil direset menjadi kata sandi sementara dan seluruh sesi aktifnya dicabut.'
    });
  }, 10000);
}


// ============================================================================
// BERKAS: HijriEngine.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - HijriEngine.gs
 * Mesin Konversi Penanggalan Hijriah Otomatis Standar Kemenag RI / Ummul Qura
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var NAMA_BULAN_HIJRIAH = [
  'Muharram', 'Safar', 'Rabiul Awwal', 'Rabiul Akhir',
  'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Sya\'ban',
  'Ramadhan', 'Syawwal', 'Dzulqa\'dah', 'Dzulhijjah'
];

var NAMA_BULAN_MASEHI = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function getJakartaDateParts_(d) {
  if (typeof Utilities !== 'undefined' && typeof Utilities.formatDate === 'function') {
    var ymd = Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd').split('-');
    return {
      year: parseInt(ymd[0], 10),
      month: parseInt(ymd[1], 10),
      day: parseInt(ymd[2], 10)
    };
  }
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate()
  };
}

/**
 * Konversi Tanggal Gregorian (Masehi) ke Penanggalan Hijriah
 * Menggunakan Intl Ummul Qura (Asia/Jakarta) dengan fallback Kuwaiti tabular yang akurat.
 */
function getHijriDate(dateObj) {
  var d = dateObj ? new Date(dateObj) : new Date();
  if (isNaN(d.getTime())) d = new Date();

  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
      var fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Jakarta'
      });
      var parts = fmt.formatToParts(d);
      var hDay = 0;
      var hMonthNum = 0;
      var hYear = 0;
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'day') hDay = parseInt(parts[i].value, 10);
        else if (parts[i].type === 'month') hMonthNum = parseInt(parts[i].value, 10);
        else if (parts[i].type === 'year') hYear = parseInt(parts[i].value, 10);
      }
      if (hDay >= 1 && hDay <= 30 && hMonthNum >= 1 && hMonthNum <= 12 && hYear >= 1300 && hYear <= 1700) {
        var hMonthIdx = hMonthNum - 1;
        return {
          day: hDay,
          monthIndex: hMonthIdx,
          monthName: NAMA_BULAN_HIJRIAH[hMonthIdx],
          year: hYear,
          formatted: hDay + ' ' + NAMA_BULAN_HIJRIAH[hMonthIdx] + ' ' + hYear + ' H'
        };
      }
    }
  } catch (e) {
    if (typeof Logger !== 'undefined') {
      Logger.log('HijriEngine Intl fallback: ' + e.message);
    }
  }

  var g = getJakartaDateParts_(d);
  var m = g.month;
  var y = g.year;
  var day = g.day;
  if (m < 3) {
    y -= 1;
    m += 12;
  }
  var a = Math.floor(y / 100);
  var b = 2 - a + Math.floor(a / 4);
  if (y < 1583) b = 0;
  var jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;

  var l = jd - 1948440 + 10632;
  var n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  var j = (Math.floor((10985 - l) / 5316)) * (Math.floor((50 * l) / 17719)) +
    (Math.floor(l / 5670)) * (Math.floor((43 * l) / 15238));
  l = l - (Math.floor((30 - j) / 15)) * (Math.floor((17719 * j) / 50)) -
    (Math.floor(j / 16)) * (Math.floor((15238 * j) / 43)) + 29;
  var rawMonthNum = Math.floor((24 * l) / 709);
  var hMonthIdxFb = Math.max(0, Math.min(11, rawMonthNum - 1));
  var hDayFb = Math.max(1, Math.min(30, l - Math.floor((709 * (hMonthIdxFb + 1)) / 24)));
  var hYearFb = 30 * n + j - 30;

  return {
    day: hDayFb,
    monthIndex: hMonthIdxFb,
    monthName: NAMA_BULAN_HIJRIAH[hMonthIdxFb],
    year: hYearFb,
    formatted: hDayFb + ' ' + NAMA_BULAN_HIJRIAH[hMonthIdxFb] + ' ' + hYearFb + ' H'
  };
}

/**
 * Format Penanggalan Dwi-Kalender Resmi untuk KOP Naskah Dinas APII
 * Contoh: "Jakarta Pusat, 25 Jumadil Akhir 1448 H / 05 Desember 2026 M"
 */
function formatOfficialDateKop(kota, dateObj) {
  var d = dateObj ? new Date(dateObj) : new Date();
  if (isNaN(d.getTime())) d = new Date();
  var hijri = getHijriDate(d);
  var g = getJakartaDateParts_(d);
  var mDay = g.day;
  var mMonthName = NAMA_BULAN_MASEHI[g.month - 1];
  var mYear = g.year;
  var padDay = mDay < 10 ? '0' + mDay : '' + mDay;

  var kotaName = kota || 'Jakarta Pusat';
  return kotaName + ', ' + hijri.formatted + ' / ' + padDay + ' ' + mMonthName + ' ' + mYear + ' M';
}



// ============================================================================
// BERKAS: TemplateSuratDocs.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - TemplateSuratDocs.gs
 * Spesifikasi Layout Virtual A4, KOP Dinamis DPP/DPW & Stempel Basah Transparan Multiply
 * 
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

/**
 * Metadata KOP Surat Resmi DPP & DPW se-Indonesia
 */
function getKopMetadata(wilayahId) {
  var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  var isDPP = !wilayahId || wilayahId === 'DPP_PUSAT';

  if (isDPP) {
    return {
      tingkat: 'DEWAN PIMPINAN PUSAT',
      namaLembaga: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)',
      legalitas: 'DEWAN PIMPINAN PUSAT (NASIONAL)',
      alamat: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450',
      kontak: 'Email: sekretariat@apologetislamindonesia.org',
      kodeSuratTenant: 'DPP-APII',
      kotaKop: 'Jakarta Pusat'
    };
  } else {
    var namaWilayah = wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Wilayah';
    var kodeTenant = wilayahRow ? wilayahRow[COL_WILAYAH.KODE] : 'DPW';
    var alamatWilayah = wilayahRow ? wilayahRow[COL_WILAYAH.ALAMAT] : 'Sekretariat DPW APII';
    return {
      tingkat: 'DEWAN PIMPINAN WILAYAH (' + namaWilayah.toUpperCase() + ')',
      namaLembaga: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)',
      legalitas: '',
      alamat: alamatWilayah,
      kontak: 'Email: sekretariat@apologetislamindonesia.org',
      kodeSuratTenant: kodeTenant,
      kotaKop: namaWilayah.replace('DPW ', '')
    };
  }
}

/**
 * Konversi Bulan Integer (1-12) ke Format Romawi Baku Naskah Dinas Indonesia
 */
function toRomanMonth(monthNum) {
  var roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return roman[monthNum] || 'I';
}

/**
 * Struktur Konsideran Baku Surat Keputusan (SK) Pengesahan Kepengurusan
 */
function getKonsideranSKStruktur(wilayahNama, periodeTahun) {
  return {
    menimbang: [
      'Bahwa demi terwujudnya kesinambungan dakwah apologetika Islam yang berkesinambungan, transparan, dan akuntabel di tingkat ' + wilayahNama + ', dipandang perlu mengesahkan susunan kepengurusan definitif.',
      'Bahwa personil yang namanya tercantum dalam lampiran keputusan ini dipandang cakap, amanah, dan memenuhi syarat untuk memangku amanah kepengurusan organisasi.'
    ],
    mengingat: [
      'Undang-Undang Republik Indonesia Nomor 28 Tahun 2004 tentang Perubahan atas Undang-Undang Nomor 16 Tahun 2001 tentang Yayasan.',
      'Anggaran Dasar dan Anggaran Rumah Tangga (AD/ART) Yayasan Apologet Islam Indonesia.'
    ],
    memperhatikan: [
      'Hasil musyawarah mufakat pimpinan dan kader tertanggal ' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd MMMM yyyy') + '.'
    ],
    memutuskan: [
      'Mengesahkan Susunan Pengurus ' + wilayahNama + ' Masa Bakti ' + (periodeTahun || '2026-2031') + ' sebagaimana tercantum dalam lampiran yang merupakan bagian tidak terpisahkan dari keputusan ini.',
      'Surat Keputusan ini berlaku sejak tanggal ditetapkan dengan ketentuan apabila terdapat kekeliruan di kemudian hari akan diadakan perbaikan sebagaimana mestinya.'
    ]
  };
}



// ============================================================================
// BERKAS: Surat.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - Surat.gs
 * Alur Kerja Persuratan Keluar, Penomoran Sekuensial Atomic, Verifikasi Hash & Drive Vault
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function suratApprovalVersion_(row) {
  var parts = [COL_SURAT_KELUAR.ID, COL_SURAT_KELUAR.WILAYAH_ID, COL_SURAT_KELUAR.NOMOR_SURAT, COL_SURAT_KELUAR.TIPE, COL_SURAT_KELUAR.PERIHAL, COL_SURAT_KELUAR.TUJUAN, COL_SURAT_KELUAR.TANGGAL, COL_SURAT_KELUAR.KONTEN_JSON, COL_SURAT_KELUAR.STATUS, COL_SURAT_KELUAR.CREATED_BY].map(function(index) {
    return String(row[index] === undefined || row[index] === null ? '' : row[index]);
  });
  return sha256Hex_(parts.join('|')).substring(0, 32);
}

function mapSuratRow_(row) {
  return {
    id: row[COL_SURAT_KELUAR.ID],
    wilayah_id: row[COL_SURAT_KELUAR.WILAYAH_ID],
    nomor_surat: row[COL_SURAT_KELUAR.NOMOR_SURAT],
    tipe: row[COL_SURAT_KELUAR.TIPE],
    perihal: row[COL_SURAT_KELUAR.PERIHAL],
    tujuan: row[COL_SURAT_KELUAR.TUJUAN],
    tanggal: row[COL_SURAT_KELUAR.TANGGAL],
    tanggal_hijriah: row[COL_SURAT_KELUAR.TANGGAL_HIJRIAH],
    konten_json: row[COL_SURAT_KELUAR.KONTEN_JSON],
    status: row[COL_SURAT_KELUAR.STATUS],
    signed_by: row[COL_SURAT_KELUAR.SIGNED_BY] || '',
    hash_sha256: row[COL_SURAT_KELUAR.HASH_SHA256] || '',
    pdf_drive_url: row[COL_SURAT_KELUAR.PDF_DRIVE_URL] || '',
    created_by: row[COL_SURAT_KELUAR.CREATED_BY] || '',
    created_at: row[COL_SURAT_KELUAR.CREATED_AT] || '',
    version: suratApprovalVersion_(row),
    catatan_revisi: row[COL_SURAT_KELUAR.CATATAN_REVISI] || ''
  };
}

function handleGetSuratList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Surat', filter);
  return apiOk_({ list: rawList.map(mapSuratRow_) });
}

function handleSaveSurat_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var suratId = (payload && payload.id) || ('SRT-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
    var kopMeta = getKopMetadata(wilayahId);
    var now = new Date();
    var tglStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var hijriFormatted = formatOfficialDateKop(kopMeta.kotaKop, now);

    var status = String((payload && payload.status) || 'DRAFT').trim().toUpperCase();
    if (status !== 'DRAFT' && status !== 'AJUKAN') {
      status = 'AJUKAN';
    }

    var existing = dbFindOne('Sheet_Surat', { id: suratId });
    if (existing) {
      var tenantGuard = assertExistingRecordTenantAccess_(session, existing[COL_SURAT_KELUAR.WILAYAH_ID], 'Naskah surat tidak ditemukan.');
      if (!tenantGuard.ok) return tenantGuard;

      if (String(existing[COL_SURAT_KELUAR.STATUS] || '').toUpperCase() === 'APPROVED') {
        return apiErr_('VALIDATION', 'Surat yang telah disahkan (APPROVED) tidak dapat diubah kembali.');
      }

      var updateMap = {};
      if (payload.tipe !== undefined) updateMap[COL_SURAT_KELUAR.TIPE] = payload.tipe;
      if (payload.perihal !== undefined) updateMap[COL_SURAT_KELUAR.PERIHAL] = payload.perihal;
      if (payload.tujuan !== undefined) updateMap[COL_SURAT_KELUAR.TUJUAN] = payload.tujuan;
      if (payload.konten_json !== undefined) {
        var parsedKonten;
        try {
          parsedKonten = typeof payload.konten_json === 'string' ? JSON.parse(payload.konten_json || '{}') : (payload.konten_json || {});
        } catch (_parseErr) {
          return apiErr_('VALIDATION', 'Format konten_json surat tidak valid.');
        }
        updateMap[COL_SURAT_KELUAR.KONTEN_JSON] = JSON.stringify(parsedKonten);
      }
      updateMap[COL_SURAT_KELUAR.STATUS] = status;
      if (status === 'AJUKAN') {
        updateMap[COL_SURAT_KELUAR.CATATAN_REVISI] = '';
      }
      dbUpdate('Sheet_Surat', COL_SURAT_KELUAR.ID, suratId, updateMap);
    } else {
      var kontenStr = '{}';
      if (payload && payload.konten_json !== undefined) {
        var parsedNewKonten;
        try {
          parsedNewKonten = typeof payload.konten_json === 'string' ? JSON.parse(payload.konten_json || '{}') : (payload.konten_json || {});
        } catch (_parseErrNew) {
          return apiErr_('VALIDATION', 'Format konten_json surat tidak valid.');
        }
        kontenStr = JSON.stringify(parsedNewKonten);
      }

      dbInsert('Sheet_Surat', [
        suratId,
        wilayahId,
        (payload && payload.nomor_surat) || 'DRAFT / BELUM DITERBITKAN',
        (payload && payload.tipe) || 'Surat Tugas',
        (payload && payload.perihal) || 'Penugasan Dakwah',
        (payload && payload.tujuan) || 'Yang Dituju',
        tglStr,
        hijriFormatted,
        kontenStr,
        status,
        '',
        '',
        '',
        session.username,
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
        ''
      ]);
    }

    var savedRow = dbFindOne('Sheet_Surat', { id: suratId });
    logAudit(session.userId, wilayahId, 'SAVE_SURAT', 'SuratKeluar', suratId, { perihal: payload && payload.perihal, status: status });
    return apiOk_({
      surat: mapSuratRow_(savedRow),
      message: 'Draf surat berhasil disimpan.'
    });
  }, 10000);
}

function handleApproveSurat_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var suratId = payload && (payload.surat_id || payload.id);
  if (!suratId) {
    return apiErr_('VALIDATION', 'ID surat wajib disertakan.');
  }
  var isApproved = (payload.is_approved !== false) && (payload.approved !== false) && (payload.status !== 'REJECTED');
  var catatanRevisi = payload.catatan_revisi || payload.catatanRevisi || '';

  return withScriptLock_(function() {
    var suratRow = dbFindOne('Sheet_Surat', { id: suratId });
    if (!suratRow) {
      return apiErr_('NOT_FOUND', 'Naskah surat tidak ditemukan.');
    }

    var wilayahId = suratRow[COL_SURAT_KELUAR.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Naskah surat tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    if (payload && payload.expected_version && String(payload.expected_version) !== suratApprovalVersion_(suratRow)) return apiErr_('STALE_RECORD', 'Naskah berubah setelah konfirmasi dibuka. Muat ulang detail sebelum memutuskan.');
    var originalAuthor = String(suratRow[COL_SURAT_KELUAR.CREATED_BY] || '').trim();
    if (isApproved && session.role !== 'superadmin' && originalAuthor && originalAuthor === String(session.username || '')) return apiErr_('FORBIDDEN_ROLE', 'Pemisahan tugas: pembuat naskah tidak dapat mengesahkan naskah yang sama.');

    var curStatus = String(suratRow[COL_SURAT_KELUAR.STATUS] || '').toUpperCase();
    if (curStatus === 'APPROVED') {
      return apiErr_('VALIDATION', 'Surat ini sudah disahkan sebelumnya.');
    }
    if (isApproved && curStatus !== 'AJUKAN' && curStatus !== 'PENDING_KETUA') {
      return apiErr_('VALIDATION', 'Surat harus diajukan oleh Sekretaris terlebih dahulu sebelum disahkan (Status saat ini: ' + curStatus + ').');
    }

    var kopMeta = getKopMetadata(wilayahId);
    var now = new Date();

    if (!isApproved) {
      var rejectMap = {};
      rejectMap[COL_SURAT_KELUAR.STATUS] = 'REJECTED';
      rejectMap[COL_SURAT_KELUAR.CATATAN_REVISI] = catatanRevisi || 'Perlu perbaikan redaksi oleh Sekretariat.';
      dbUpdate('Sheet_Surat', COL_SURAT_KELUAR.ID, suratId, rejectMap);
      var rejectedRow = dbFindOne('Sheet_Surat', { id: suratId });
      logAudit(session.userId, wilayahId, 'REJECT_SURAT', 'SuratKeluar', suratId, { catatan_revisi: rejectMap[COL_SURAT_KELUAR.CATATAN_REVISI] });
      return apiOk_({
        surat: mapSuratRow_(rejectedRow),
        message: 'Naskah dikembalikan ke Sekretaris dengan catatan revisi.'
      });
    }

    var kodeTipe = 'ST';
    var tipe = String(suratRow[COL_SURAT_KELUAR.TIPE] || '');
    if (tipe.indexOf('Keputusan') !== -1 || /\bSK\b/i.test(tipe)) kodeTipe = 'SK';
    else if (tipe.indexOf('Mandat') !== -1 || /\bSM\b/i.test(tipe)) kodeTipe = 'SM';
    else if (tipe.indexOf('Undangan') !== -1 || /\bUND\b/i.test(tipe)) kodeTipe = 'UND';
    else if (tipe.indexOf('Rekomendasi') !== -1 || /\bREK\b|\bSR\b/i.test(tipe)) kodeTipe = 'REK';
    else if (tipe.indexOf('Maklumat') !== -1 || /\bMAK\b/i.test(tipe)) kodeTipe = 'MAK';
    else if (tipe.indexOf('Edaran') !== -1 || /\bSE\b/i.test(tipe)) kodeTipe = 'SE';

    var counterType = 'SURAT_' + kodeTipe;
    var seqNum = getNextSequence(wilayahId, counterType);
    var padSeq = String(seqNum).padStart(3, '0');
    var jktParts = getJakartaDateParts_(now);
    var romanMonth = toRomanMonth(jktParts.month);
    var year = jktParts.year;

    var nomorResmi = padSeq + '/' + kodeTipe + '-' + kopMeta.kodeSuratTenant + '/' + romanMonth + '/' + year;
    var rawToHash = nomorResmi + '|' + suratRow[COL_SURAT_KELUAR.PERIHAL] + '|' + suratRow[COL_SURAT_KELUAR.TANGGAL] + '|' + session.username;
    var hashSha256 = sha256Hex_(rawToHash);

    var approveMap = {};
    approveMap[COL_SURAT_KELUAR.NOMOR_SURAT] = nomorResmi;
    approveMap[COL_SURAT_KELUAR.STATUS] = 'APPROVED';
    approveMap[COL_SURAT_KELUAR.SIGNED_BY] = session.username;
    approveMap[COL_SURAT_KELUAR.HASH_SHA256] = hashSha256;
    approveMap[COL_SURAT_KELUAR.CATATAN_REVISI] = '';
    dbUpdate('Sheet_Surat', COL_SURAT_KELUAR.ID, suratId, approveMap);

    var approvedRow = dbFindOne('Sheet_Surat', { id: suratId });
    logAudit(session.userId, wilayahId, 'PUBLISH_SURAT', 'SuratKeluar', suratId, {
      nomor_surat: nomorResmi,
      hash_sha256: hashSha256
    });

    return apiOk_({
      surat: mapSuratRow_(approvedRow),
      message: 'Surat dinas resmi berhasil disahkan, ditandatangani, dan diterbitkan.'
    });
  }, 10000);
}

function handleGenerateSKKepengurusan_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  var namaWilayah = wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Wilayah';
  var konsideran = getKonsideranSKStruktur(namaWilayah, payload && payload.periode_tahun);

  if (payload && payload.menimbang) {
    konsideran.menimbang = Array.isArray(payload.menimbang) ? payload.menimbang : [String(payload.menimbang)];
  }
  if (payload && payload.memutuskan) {
    konsideran.memutuskan = Array.isArray(payload.memutuskan) ? payload.memutuskan : [String(payload.memutuskan)];
  }

  var perihal = (payload && (payload.perihal || payload.judul)) || ('Pengesahan Susunan Personalia Pengurus ' + namaWilayah);
  var tujuan = (payload && payload.tujuan) || ('Jajaran Pengurus & Anggota ' + namaWilayah);
  var kontenJson = {
    kode_perihal: 'SK',
    is_dual_signature: true,
    konsideran: konsideran,
    personalia: (payload && payload.personalia_list) || []
  };
  if (payload && payload.isi) {
    kontenJson.isi = payload.isi;
  }

  return handleSaveSurat_(session, {
    wilayah_id: wilayahId,
    tipe: 'Surat Keputusan (SK)',
    perihal: perihal,
    tujuan: tujuan,
    konten_json: kontenJson,
    status: 'AJUKAN'
  });
}


// ============================================================================
// BERKAS: SuratMasuk.gs
// ============================================================================

/**
 * SIAP APII v3.3.1 Enterprise - SuratMasuk.gs
 * Manajemen Buku Agenda Digital Surat Masuk & Registrasi Berkas Scan/PDF
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function normalizeLaporanPerDivisi_(rawVal, fallbackReporter, fallbackUpdatedAt) {
  var parsed = {};
  if (typeof rawVal === 'string') {
    var trimmed = rawVal.trim();
    if (trimmed) {
      try {
        parsed = JSON.parse(trimmed);
      } catch (e) {
        parsed = {};
      }
    }
  } else if (rawVal && typeof rawVal === 'object' && !Array.isArray(rawVal)) {
    parsed = rawVal;
  }

  var normalized = {};
  if (!parsed || typeof parsed !== 'object') return normalized;

  for (var rawKey in parsed) {
    if (!Object.prototype.hasOwnProperty.call(parsed, rawKey)) continue;
    var code = String(rawKey || '').trim().toLowerCase();
    var entry = parsed[rawKey];
    if (!code || !entry) continue;

    if (typeof entry === 'string') {
      var strText = String(entry).trim();
      var strReporter = String(fallbackReporter || 'Pengurus Divisi').trim();
      normalized[code] = {
        text: strText,
        laporan: strText,
        reporter_name: strReporter,
        reporter_role: 'ketua_divisi',
        reporter_divisi: code,
        reported_by: strReporter,
        updated_at: String(fallbackUpdatedAt || '').trim(),
        is_tuntas: Boolean(strText)
      };
      continue;
    }

    if (typeof entry === 'object') {
      var textVal = String(entry.text || entry.laporan || '').trim();
      var reporterVal = String(entry.reporter_name || entry.reporter || entry.reported_by || entry.reportedBy || entry.pelapor || '').trim();
      if (!reporterVal || reporterVal === '-') {
        reporterVal = String(fallbackReporter || 'Pengurus Divisi').trim();
      }
      var roleVal = String(entry.reporter_role || entry.reporterRole || '').trim() || 'ketua_divisi';
      var divVal = String(entry.reporter_divisi || entry.reporterDivisi || code).trim().toLowerCase();
      var atVal = String(entry.updated_at || entry.at || entry.tanggal || fallbackUpdatedAt || '').trim();
      var isTuntasVal = entry.is_tuntas !== undefined
        ? Boolean(entry.is_tuntas)
        : (entry.isTuntas !== undefined ? Boolean(entry.isTuntas) : Boolean(textVal));

      normalized[code] = {
        text: textVal,
        laporan: textVal,
        reporter_name: reporterVal,
        reporter_role: roleVal,
        reporter_divisi: divVal,
        reported_by: reporterVal,
        updated_at: atVal,
        is_tuntas: isTuntasVal
      };
    }
  }
  return normalized;
}

function mapDisposisiSummary_(dRow) {
  if (!dRow) return null;
  var laporanPerDivisi = normalizeLaporanPerDivisi_(
    dRow[COL_DISPOSISI.LAPORAN_PER_DIVISI],
    '',
    dRow[COL_DISPOSISI.UPDATED_AT] || ''
  );
  return {
    id: dRow[COL_DISPOSISI.ID],
    disposisi_id: dRow[COL_DISPOSISI.ID],
    wilayah_id: dRow[COL_DISPOSISI.WILAYAH_ID],
    surat_masuk_id: dRow[COL_DISPOSISI.SURAT_MASUK_ID],
    draf_rekomendasi_sekretaris: dRow[COL_DISPOSISI.DRAF_REKOMENDASI_SEKRETARIS] || '',
    instruksi_ketua: dRow[COL_DISPOSISI.INSTRUKSI_KETUA] || '',
    tujuan_divisi_pejabat: dRow[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '',
    target_divisi: String(dRow[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean),
    tingkat_urgensi: dRow[COL_DISPOSISI.TINGKAT_URGENSI] || 'Biasa',
    batas_waktu: dRow[COL_DISPOSISI.BATAS_WAKTU] || '',
    catatan_tambahan: dRow[COL_DISPOSISI.CATATAN_TAMBAHAN] || '',
    paraf_ketua: dRow[COL_DISPOSISI.PARAF_KETUA] || '',
    status: dRow[COL_DISPOSISI.STATUS] || '',
    laporan_tindak_lanjut: dRow[COL_DISPOSISI.LAPORAN_TINDAK_LANJUT] || '',
    laporan_per_divisi: laporanPerDivisi,
    updated_at: dRow[COL_DISPOSISI.UPDATED_AT] || ''
  };
}

function mapDisposisiSummaryForSession_(dRow, session) {
  var dto = mapDisposisiSummary_(dRow);
  if (!dto || !session || session.role !== 'ketua_divisi') return dto;
  var divisi = String(session.divisi || '').toLowerCase();
  var targetList = dto.target_divisi || [];
  if (!divisi || targetList.map(function(value) { return String(value).toLowerCase(); }).indexOf(divisi) === -1) return null;
  var ownReport = dto.laporan_per_divisi && dto.laporan_per_divisi[divisi] ? dto.laporan_per_divisi[divisi] : null;
  dto.laporan_per_divisi = ownReport ? (function() { var out = {}; out[divisi] = ownReport; return out; })() : {};
  dto.laporan_tindak_lanjut = ownReport ? String(ownReport.text || ownReport.laporan || '') : '';
  return dto;
}

function mapSuratMasukRow_(row, dispSummary) {
  var pdfUrl = row[COL_SURAT_MASUK.PDF_FILE_URL] || '';
  return {
    id: row[COL_SURAT_MASUK.ID],
    wilayah_id: row[COL_SURAT_MASUK.WILAYAH_ID],
    no_agenda: row[COL_SURAT_MASUK.NO_AGENDA],
    asal_surat: row[COL_SURAT_MASUK.ASAL_SURAT],
    no_surat_asli: row[COL_SURAT_MASUK.NO_SURAT_ASLI],
    tgl_surat: row[COL_SURAT_MASUK.TGL_SURAT],
    tgl_terima: row[COL_SURAT_MASUK.TGL_TERIMA],
    perihal: row[COL_SURAT_MASUK.PERIHAL],
    ringkasan: row[COL_SURAT_MASUK.RINGKASAN] || '',
    pdf_file_url: pdfUrl,
    pdf_file_id: extractDriveFileId_(pdfUrl),
    status_disposisi: row[COL_SURAT_MASUK.STATUS_DISPOSISI],
    created_at: row[COL_SURAT_MASUK.CREATED_AT] || '',
    disposisi: dispSummary || null
  };
}

function handleGetSuratMasukList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Surat_Masuk', filter);
  var rawDisposisi = dbFind('Sheet_Disposisi', filter);
  if (session.role === 'ketua_divisi') {
    var requestedDivisi = String(session.divisi || '').toLowerCase();
    if (!requestedDivisi) return apiErr_('DIVISION_FORBIDDEN', 'Akun Ketua Divisi belum terikat ke divisi kerja.');
    rawDisposisi = rawDisposisi.filter(function(row) {
      return String(row[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '').split(',').some(function(name) { return String(name).trim().toLowerCase() === requestedDivisi; });
    });
    var targetedIds = {};
    rawDisposisi.forEach(function(row) { targetedIds[String(row[COL_DISPOSISI.SURAT_MASUK_ID] || '')] = true; });
    rawList = rawList.filter(function(row) { return targetedIds[String(row[COL_SURAT_MASUK.ID] || '')] === true; });
  }

  var dispBySuratMasuk = {};
  for (var i = 0; i < rawDisposisi.length; i++) {
    var dRow = rawDisposisi[i];
    dispBySuratMasuk[dRow[COL_DISPOSISI.SURAT_MASUK_ID]] = mapDisposisiSummaryForSession_(dRow, session);
  }

  var list = rawList.map(function(row) {
    return mapSuratMasukRow_(row, dispBySuratMasuk[row[COL_SURAT_MASUK.ID]] || null);
  });

  return apiOk_({ list: list });
}

function handleSaveSuratMasuk_(session, payload) {
  var requestedTargetWilayah = payload && payload.target_wilayah_id ? String(payload.target_wilayah_id).trim() : '';
  var isDppAdmin = String(session && session.wilayahId || '') === 'DPP_PUSAT' &&
    ['superadmin', 'ketua', 'sekretaris'].indexOf(session.role) !== -1;

  var allowedRoles = (requestedTargetWilayah && isDppAdmin)
    ? ['superadmin', 'ketua', 'sekretaris']
    : ['superadmin', 'sekretaris'];
  var roleGuard = assertAllowedRoles_(session, allowedRoles);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId;
  var isDppInstruction = false;
  if (requestedTargetWilayah) {
    if (!isDppAdmin) {
      return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Hanya pimpinan DPP Pusat yang dapat mengarahkan instruksi ke wilayah lain.');
    }
    var targetWilRow = dbFindOne('Sheet_Wilayah', { id: requestedTargetWilayah });
    if (!targetWilRow || !isTrueFlag_(targetWilRow[COL_WILAYAH.IS_ACTIVE])) {
      return apiErr_('VALIDATION', 'Wilayah tujuan instruksi "' + requestedTargetWilayah + '" tidak terdaftar atau tidak aktif.');
    }
    wilayahId = requestedTargetWilayah;
    isDppInstruction = (requestedTargetWilayah !== 'DPP_PUSAT');
  } else {
    var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
    if (!wilGuard.ok) return wilGuard;
    wilayahId = wilGuard.wilayah_id;
  }

  var pdfFileUrl = sanitizeSafeUrl_(payload && (payload.pdf_file_url || payload.pdf_file_id || payload.file_id));
  var base64Upload = payload && (payload.pdf_base64 || payload.file_base64 || payload.base64_data);
  if (base64Upload) {
    var fileName = (payload && (payload.file_name || payload.fileName)) || ('surat-masuk-' + new Date().getTime() + '.pdf');
    var mimeType = (payload && (payload.mime_type || payload.mimeType)) || 'application/pdf';
    var validated = validateAndDecodeUpload_(base64Upload, mimeType, fileName, { category: '02_SURAT_MASUK' });
    if (!validated.ok) return validated;
    var savedFile = saveBase64FileToVault(wilayahId, '02_SURAT_MASUK', fileName, base64Upload, validated.mimeType, true, session.username);
    if (!savedFile.ok) return savedFile;
    pdfFileUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    // Surat masuk is create-only. Generate the ID server-side so callers cannot
    // collide with a private record or cause the response to read that record.
    var suratMasukId = 'SM-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var now = new Date();

    var seqAgenda = getNextSequence(wilayahId, 'AGENDA_MASUK');
    var jktSm = getJakartaDateParts_(now);
    var noAgenda = 'AGD-' + jktSm.year + '-' + ('000' + seqAgenda).slice(-4);
    var rawAsal = (payload && payload.asal_surat) || (isDppInstruction ? 'DPP Pusat APII' : 'Instansi / Perorangan Luar');
    var asalSurat = isDppInstruction && rawAsal.indexOf('[INSTRUKSI DPP PUSAT]') !== 0
      ? '[INSTRUKSI DPP PUSAT] ' + rawAsal
      : rawAsal;

    dbInsert('Sheet_Surat_Masuk', [
      suratMasukId,
      wilayahId,
      noAgenda,
      asalSurat,
      (payload && payload.no_surat_asli) || '-',
      (payload && payload.tgl_surat) || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      (payload && payload.tgl_terima) || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      (payload && payload.perihal) || 'Surat Masuk',
      (payload && payload.ringkasan) || '',
      pdfFileUrl,
      'MENUNGGU_DISPOSISI',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
    ]);

    var dispSummary = null;
    if (isDppInstruction || (payload && (payload.draf_rekomendasi || payload.tujuan_divisi))) {
      var disposisiId = 'DSP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
      var tujuanStr = Array.isArray(payload && payload.tujuan_divisi)
        ? payload.tujuan_divisi.join(',')
        : ((payload && payload.tujuan_divisi) || 'umum');
      var drafText = (payload && payload.draf_rekomendasi) ||
        (isDppInstruction ? ('Instruksi resmi dari DPP Pusat (' + (session.fullname || session.username) + '): ' + ((payload && (payload.ringkasan || payload.perihal)) || '')) : '');
      dbInsert('Sheet_Disposisi', [
        disposisiId,
        wilayahId,
        suratMasukId,
        drafText,
        isDppInstruction ? ('[INSTRUKSI DPP PUSAT] ' + ((payload && payload.ringkasan) || (payload && payload.perihal) || 'Segera ditindaklanjuti DPW.')) : '',
        tujuanStr,
        (payload && payload.tingkat_urgensi) || (isDppInstruction ? 'Segera' : 'Biasa'),
        (payload && payload.batas_waktu) || '',
        (payload && payload.catatan_tambahan) || '',
        '',
        'DRAF_SEKRETARIS',
        '',
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
        '{}'
      ]);
      var dispRow = dbFindOne('Sheet_Disposisi', { id: disposisiId });
      dispSummary = mapDisposisiSummary_(dispRow);
    }

    var savedSm = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    logAudit(session.userId, wilayahId, isDppInstruction ? 'SEND_DPP_INSTRUCTION' : 'REGISTER_SURAT_MASUK', 'SuratMasuk', suratMasukId, {
      no_agenda: noAgenda,
      target_wilayah_id: wilayahId,
      source_wilayah: session.wilayahId
    });

    return apiOk_({
      surat_masuk: mapSuratMasukRow_(savedSm, dispSummary),
      disposisi: dispSummary,
      message: isDppInstruction
        ? 'Instruksi DPP Pusat berhasil dikirimkan langsung ke kotak masuk ' + wilayahId + '.'
        : 'Surat masuk berhasil diregistrasi ke buku agenda digital.'
    });
  }, 10000);
}


// ============================================================================
// BERKAS: Disposisi.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - Disposisi.gs
 * Lembar Disposisi Digital Berjenjang, Rekomendasi Sekretaris & Distribusi Multi-Divisi
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function handleGetDisposisiList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawDisposisi = dbFind('Sheet_Disposisi', filter);
  if (session.role === 'ketua_divisi') {
    var requestedDivisi = String(session.divisi || '').toLowerCase();
    if (!requestedDivisi) return apiErr_('DIVISION_FORBIDDEN', 'Akun Ketua Divisi belum terikat ke divisi kerja.');
    rawDisposisi = rawDisposisi.filter(function(row) {
      return String(row[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '').split(',').some(function(name) { return String(name).trim().toLowerCase() === requestedDivisi; });
    });
  }
  var rawSm = dbFind('Sheet_Surat_Masuk', filter);

  var smById = {};
  for (var i = 0; i < rawSm.length; i++) {
    smById[rawSm[i][COL_SURAT_MASUK.ID]] = rawSm[i];
  }

  var list = rawDisposisi.map(function(dRow) {
    var dto = mapDisposisiSummaryForSession_(dRow, session);
    var sm = smById[dto.surat_masuk_id];
    if (sm) {
      dto.no_agenda = sm[COL_SURAT_MASUK.NO_AGENDA];
      dto.asal_surat = sm[COL_SURAT_MASUK.ASAL_SURAT];
      dto.perihal = sm[COL_SURAT_MASUK.PERIHAL];
    }
    return dto;
  });

  return apiOk_({ list: list });
}

function handleSaveDisposisi_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var suratMasukId = payload && (payload.surat_masuk_id || payload.id);
  if (!suratMasukId) {
    return apiErr_('VALIDATION', 'ID surat masuk wajib disertakan.');
  }

  return withScriptLock_(function() {
    var smRow = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    if (!smRow) {
      return apiErr_('NOT_FOUND', 'Agenda surat masuk tidak ditemukan.');
    }

    var wilayahId = smRow[COL_SURAT_MASUK.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Agenda surat masuk tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var disposisiId = 'DSP-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var rawDivisi = payload.tujuan_divisi_pejabat || payload.target_divisi || payload.targetDivisi;
    var targetDivisiStr = Array.isArray(rawDivisi) ? rawDivisi.join(',') : (rawDivisi || 'humas');
    var instruksi = payload.instruksi_ketua || payload.instruksiKetua || '[1] Tindak Lanjuti Sesuai Ketentuan';

    var existing = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    if (existing) {
      disposisiId = existing[COL_DISPOSISI.ID];
      var updateMap = {};
      updateMap[COL_DISPOSISI.INSTRUKSI_KETUA] = instruksi;
      updateMap[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] = targetDivisiStr;
      updateMap[COL_DISPOSISI.TINGKAT_URGENSI] = payload.tingkat_urgensi || existing[COL_DISPOSISI.TINGKAT_URGENSI] || 'Biasa';
      updateMap[COL_DISPOSISI.BATAS_WAKTU] = payload.batas_waktu || existing[COL_DISPOSISI.BATAS_WAKTU] || '';
      updateMap[COL_DISPOSISI.CATATAN_TAMBAHAN] = payload.catatan_tambahan || '';
      updateMap[COL_DISPOSISI.PARAF_KETUA] = session.username;
      updateMap[COL_DISPOSISI.STATUS] = 'DIDISPOSISIKAN';
      updateMap[COL_DISPOSISI.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_Disposisi', COL_DISPOSISI.SURAT_MASUK_ID, suratMasukId, updateMap);
    } else {
      dbInsert('Sheet_Disposisi', [
        disposisiId,
        wilayahId,
        suratMasukId,
        payload.draf_rekomendasi || '',
        instruksi,
        targetDivisiStr,
        payload.tingkat_urgensi || 'Biasa',
        payload.batas_waktu || '',
        payload.catatan_tambahan || '',
        session.username,
        'DIDISPOSISIKAN',
        '',
        nowStr,
        '{}'
      ]);
    }

    var smUpdate = {};
    smUpdate[COL_SURAT_MASUK.STATUS_DISPOSISI] = 'SUDAH_DIDISPOSISIKAN';
    dbUpdate('Sheet_Surat_Masuk', COL_SURAT_MASUK.ID, suratMasukId, smUpdate);

    var savedDisp = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    var savedSm = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    var dispDto = mapDisposisiSummary_(savedDisp);

    logAudit(session.userId, wilayahId, 'APPROVE_DISPOSISI', 'Disposisi', disposisiId, {
      surat_masuk_id: suratMasukId,
      instruksi: instruksi,
      tujuan: targetDivisiStr
    });

    return apiOk_({
      disposisi: dispDto,
      surat_masuk: mapSuratMasukRow_(savedSm, dispDto),
      message: 'Lembar disposisi resmi berhasil disahkan dan didistribusikan ke divisi terkait.'
    });
  }, 10000);
}

function handleUpdateDisposisiProgress_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var suratMasukId = payload && (payload.surat_masuk_id || payload.id);
  if (!suratMasukId) {
    return apiErr_('VALIDATION', 'ID surat masuk wajib disertakan.');
  }

  return withScriptLock_(function() {
    var dispRow = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    var smRow = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    if (!dispRow && !smRow) {
      return apiErr_('NOT_FOUND', 'Data disposisi atau surat masuk tidak ditemukan.');
    }

    var recordWilayah = dispRow ? dispRow[COL_DISPOSISI.WILAYAH_ID] : smRow[COL_SURAT_MASUK.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, recordWilayah, 'Data disposisi atau surat masuk tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var targetStr = dispRow ? String(dispRow[COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT] || '') : '';
    var targetList = targetStr.split(',').map(function(s) { return s.trim().toLowerCase(); }).filter(Boolean);

    var divisiKode = String(payload.divisi_kode || payload.divisi || session.divisi || '').toLowerCase();
    if (session.role === 'ketua_divisi') {
      if (!session.divisi) {
        return apiErr_('DIVISION_FORBIDDEN', 'Akses Ditolak: Akun Ketua Divisi belum terikat ke divisi kerja.');
      }
      divisiKode = String(session.divisi).toLowerCase();
      if (targetList.length > 0 && targetList.indexOf(divisiKode) === -1) {
        return apiErr_('DIVISION_FORBIDDEN', 'Akses Ditolak: Disposisi ini tidak ditujukan kepada divisi "' + divisiKode + '".');
      }
    }
    if (!divisiKode) {
      divisiKode = targetList[0] || 'umum';
    }
    if (dispRow && String(dispRow[COL_DISPOSISI.STATUS] || '').toUpperCase() === 'SELESAI_DITINDAKLANJUTI' && payload.is_tuntas === false) {
      return apiErr_('VALIDATION', 'Disposisi yang sudah berstatus SELESAI_DITINDAKLANJUTI tidak dapat diturunkan kembali ke DALAM_PROGRES.');
    }

    var laporanTindakLanjut = String(payload.laporan_tindak_lanjut || payload.laporan || payload.text || '').trim();
    if (!laporanTindakLanjut) {
      return apiErr_('VALIDATION', 'Laporan tindak lanjut divisi wajib diisi.');
    }
    var isTuntas = payload.is_tuntas !== false;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var userFullName = String(session.fullname || session.username || 'Pengurus Divisi').trim();

    var laporanPerDivisi = normalizeLaporanPerDivisi_(
      dispRow ? dispRow[COL_DISPOSISI.LAPORAN_PER_DIVISI] : '',
      '',
      dispRow ? (dispRow[COL_DISPOSISI.UPDATED_AT] || nowStr) : nowStr
    );

    laporanPerDivisi[divisiKode] = {
      text: laporanTindakLanjut,
      laporan: laporanTindakLanjut,
      reporter_name: userFullName,
      reporter_role: session.role || 'ketua_divisi',
      reporter_divisi: divisiKode,
      reported_by: userFullName,
      updated_at: nowStr,
      is_tuntas: isTuntas
    };

    var allDone = false;
    if (targetList.length > 0) {
      var completedCount = 0;
      for (var i = 0; i < targetList.length; i++) {
        var entry = laporanPerDivisi[targetList[i]];
        var hasText = entry && String(entry.text || entry.laporan || '').trim().length > 0;
        var hasReporter = entry && String(entry.reporter_name || '').trim().length > 0 && String(entry.reporter_name).trim() !== '-';
        var entryDone = Boolean(entry && (entry.is_tuntas === true || entry.isTuntas === true) && hasText && hasReporter);
        if (entryDone) {
          completedCount++;
        }
      }
      allDone = completedCount === targetList.length;
    } else {
      allDone = isTuntas && laporanTindakLanjut.length > 0 && userFullName.length > 0;
    }

    var status = allDone ? 'SELESAI_DITINDAKLANJUTI' : 'DALAM_PROGRES';

    if (dispRow) {
      var dispUpdate = {};
      dispUpdate[COL_DISPOSISI.STATUS] = status;
      dispUpdate[COL_DISPOSISI.LAPORAN_TINDAK_LANJUT] = laporanTindakLanjut;
      dispUpdate[COL_DISPOSISI.UPDATED_AT] = nowStr;
      dispUpdate[COL_DISPOSISI.LAPORAN_PER_DIVISI] = JSON.stringify(laporanPerDivisi);
      dbUpdate('Sheet_Disposisi', COL_DISPOSISI.SURAT_MASUK_ID, suratMasukId, dispUpdate);
    }

    var smUpdate = {};
    smUpdate[COL_SURAT_MASUK.STATUS_DISPOSISI] = allDone ? 'SELESAI' : 'DALAM_PROGRES';
    dbUpdate('Sheet_Surat_Masuk', COL_SURAT_MASUK.ID, suratMasukId, smUpdate);

    var savedDisp = dbFindOne('Sheet_Disposisi', { surat_masuk_id: suratMasukId });
    var savedSm = dbFindOne('Sheet_Surat_Masuk', { id: suratMasukId });
    var dispDto = savedDisp ? mapDisposisiSummaryForSession_(savedDisp, session) : null;

    logAudit(session.userId, recordWilayah, 'UPDATE_DISPOSISI_PROGRESS', 'Disposisi', suratMasukId, {
      divisi: divisiKode,
      status: status,
      all_done: allDone
    });

    return apiOk_({
      disposisi: dispDto,
      surat_masuk: savedSm ? mapSuratMasukRow_(savedSm, dispDto) : null,
      message: allDone ? 'Seluruh divisi tujuan telah menuntaskan laporan disposisi.' : 'Laporan progres divisi "' + divisiKode + '" berhasil dicatat (menunggu divisi lain).'
    });
  }, 10000);
}


// ============================================================================
// BERKAS: ShariaGuard.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - ShariaGuard.gs
 * Benteng Fiqih Kas & Validasi 4 Kantong Syariah (Zakat, Infaq Dakwah, Wakaf, Amil)
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var KANTONG_SYARIAH = {
  ZAKAT: 'ZAKAT',
  INFAQ_DAKWAH: 'INFAQ_DAKWAH',
  WAKAF: 'WAKAF',
  AMIL_OPERASIONAL: 'AMIL_OPERASIONAL'
};

function matchesWordBoundaryKeyword_(text, keyword) {
  var escaped = String(keyword || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^a-z0-9])' + escaped + '([^a-z0-9]|$)', 'i').test(String(text || ''));
}

function validateShariaDisbursement(kantongSyariah, kategoriPengeluaran, keperluanText) {
  var kantong = (kantongSyariah || '').toUpperCase();
  var teks = ((kategoriPengeluaran || '') + ' ' + (keperluanText || '')).toLowerCase();
  var kataKunciTerlarang = [
    'makan', 'makanan', 'minum', 'minuman', 'snack', 'bensin', 'bbm', 'pulsa',
    'honor', 'gaji', 'menggaji', 'listrik', 'atk', 'alat tulis kantor',
    'konsumsi', 'konsumtif', 'air mineral', 'internet', 'sewa server',
    'operasional kantor', 'operasional', 'rapat', 'aset umum'
  ];

  if (kantong === KANTONG_SYARIAH.ZAKAT) {
    var kataKunciAshnaf = ['muallaf', 'mualaf', 'fakir', 'miskin', 'santunan', 'bantuan dai', 'fi sabilillah', 'fisabilillah', 'ibnu sabil', 'gharimin', 'riqab', 'ashnaf', 'asnaf'];
    var lolosAshnaf = false;
    for (var i = 0; i < kataKunciAshnaf.length; i++) {
      if (matchesWordBoundaryKeyword_(teks, kataKunciAshnaf[i])) {
        lolosAshnaf = true;
        break;
      }
    }

    var terlarangZakat = false;
    for (var z = 0; z < kataKunciTerlarang.length; z++) {
      if (matchesWordBoundaryKeyword_(teks, kataKunciTerlarang[z])) {
        terlarangZakat = true;
        break;
      }
    }

    if (!lolosAshnaf || terlarangZakat) {
      return {
        valid: false,
        code: 'SHARIA_GUARD',
        error: 'PELANGGARAN SYARIAH: Dana Zakat hanya berhak disalurkan kepada 8 Ashnaf (termasuk Muallaf Care & Bantuan Da\'i Pedalaman). Tidak boleh digunakan untuk operasional kantor, konsumsi rapat, atau pembelian aset umum.'
      };
    }
  }

  if (kantong === KANTONG_SYARIAH.WAKAF) {
    for (var j = 0; j < kataKunciTerlarang.length; j++) {
      if (matchesWordBoundaryKeyword_(teks, kataKunciTerlarang[j])) {
        return {
          valid: false,
          code: 'SHARIA_GUARD',
          error: 'PELANGGARAN SYARIAH: Dana Wakaf terikat secara hukum syariat untuk pengadaan aset fisik permanen atau wakaf produktif, bukan biaya konsumtif habis pakai.'
        };
      }
    }
  }

  return { valid: true };
}


// ============================================================================
// BERKAS: KwitansiEngine.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - KwitansiEngine.gs
 * Generator Kwitansi Kas Dual-Slip (30% Bonggol : 70% Donatur) & Formula Terbilang Rupiah
 * 
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

/**
 * Formula Rekursif Terbilang Baku Bahasa Indonesia
 * Menangani angka dari satuan hingga miliaran Rupiah secara akurat
 */
function angkaKeTerbilang(nominal) {
  var bilangan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
  var n = Math.floor(Math.abs(Number(nominal) || 0));

  if (n === 0) return 'Nol Rupiah';

  function konversi(num) {
    if (num < 12) {
      return ' ' + bilangan[num];
    } else if (num < 20) {
      return konversi(num - 10) + ' Belas';
    } else if (num < 100) {
      return konversi(Math.floor(num / 10)) + ' Puluh' + konversi(num % 10);
    } else if (num < 200) {
      return ' Seratus' + konversi(num - 100);
    } else if (num < 1000) {
      return konversi(Math.floor(num / 100)) + ' Ratus' + konversi(num % 100);
    } else if (num < 2000) {
      return ' Seribu' + konversi(num - 1000);
    } else if (num < 1000000) {
      return konversi(Math.floor(num / 1000)) + ' Ribu' + konversi(num % 1000);
    } else if (num < 1000000000) {
      return konversi(Math.floor(num / 1000000)) + ' Juta' + konversi(num % 1000000);
    } else if (num < 1000000000000) {
      return konversi(Math.floor(num / 1000000000)) + ' Milyar' + konversi(num % 1000000000);
    } else {
      return konversi(Math.floor(num / 1000000000000)) + ' Triliun' + konversi(num % 1000000000000);
    }
  }

  var hasil = konversi(n).trim() + ' Rupiah';
  // Rapikan spasi ganda
  return hasil.replace(/\s+/g, ' ');
}

/**
 * Format Angka Rupiah Resmi
 * Contoh: Rp 2.500.000,-
 */
function formatRupiah(nominal) {
  var num = Number(nominal) || 0;
  var str = num.toString().replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
  return 'Rp ' + str + ',-';
}

/**
 * Metadata Kwitansi Dual-Slip Resmi APII
 */
function buildKwitansiData(keuanganRow, wilayahId) {
  var kop = getKopMetadata(wilayahId);
  var nominal = Number(keuanganRow[COL_KEUANGAN.NOMINAL]) || 0;

  return {
    lembaga: kop.namaLembaga,
    legalitas: kop.legalitas,
    tingkatWilayah: kop.tingkat,
    alamat: kop.alamat,
    noVoucher: keuanganRow[COL_KEUANGAN.NO_VOUCHER],
    noKwitansi: keuanganRow[COL_KEUANGAN.NO_KWITANSI],
    tipe: keuanganRow[COL_KEUANGAN.TIPE], // KAS_MASUK atau KAS_KELUAR
    kantongSyariah: keuanganRow[COL_KEUANGAN.KANTONG_SYARIAH],
    kategori: keuanganRow[COL_KEUANGAN.KATEGORI],
    nominalAngka: formatRupiah(nominal),
    nominalTerbilang: angkaKeTerbilang(nominal),
    tanggal: keuanganRow[COL_KEUANGAN.TANGGAL],
    keterangan: keuanganRow[COL_KEUANGAN.KETERANGAN],
    verifikatorBendahara: keuanganRow[COL_KEUANGAN.VERIFIED_BENDAHARA_BY],
    pengesahKetua: keuanganRow[COL_KEUANGAN.APPROVED_KETUA_BY]
  };
}



// ============================================================================
// BERKAS: Keuangan.gs
// ============================================================================

/**
 * SIAP APII v3.3.1 Enterprise - Keuangan.gs
 * Pembukuan Kas Syar'i 4 Kantong, Alur Dual-Approval, Batas Kas Tunai & Rekonsiliasi Bulanan
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function mapKeuanganRow_(row) {
  return {
    id: row[COL_KEUANGAN.ID],
    wilayah_id: row[COL_KEUANGAN.WILAYAH_ID],
    no_voucher: row[COL_KEUANGAN.NO_VOUCHER],
    tipe: row[COL_KEUANGAN.TIPE],
    kantong_syariah: row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH',
    kategori: row[COL_KEUANGAN.KATEGORI],
    nominal: Number(row[COL_KEUANGAN.NOMINAL]) || 0,
    tanggal: row[COL_KEUANGAN.TANGGAL],
    keterangan: row[COL_KEUANGAN.KETERANGAN],
    bukti_url: row[COL_KEUANGAN.BUKTI_URL] || '',
    status_approval: row[COL_KEUANGAN.STATUS_APPROVAL],
    verified_bendahara_by: row[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] || '',
    approved_ketua_by: row[COL_KEUANGAN.APPROVED_KETUA_BY] || '',
    no_kwitansi: row[COL_KEUANGAN.NO_KWITANSI] || '',
    created_at: row[COL_KEUANGAN.CREATED_AT] || '',
    created_by: row[COL_KEUANGAN.CREATED_BY] || ''
  };
}

function validateExpectedKasState_(row, payload) {
  if (!payload) return { ok: true };
  var checks = [
    ['expected_status', COL_KEUANGAN.STATUS_APPROVAL],
    ['expected_nominal', COL_KEUANGAN.NOMINAL],
    ['expected_wilayah_id', COL_KEUANGAN.WILAYAH_ID]
  ];
  for (var i = 0; i < checks.length; i++) {
    var key = checks[i][0];
    var col = checks[i][1];
    if (payload[key] === undefined || payload[key] === null || payload[key] === '') continue;
    var same = key === 'expected_nominal'
      ? Number(payload[key]) === Number(row[col] || 0)
      : String(payload[key]) === String(row[col] || '');
    if (!same) return apiErr_('STALE_RECORD', 'Transaksi berubah setelah konfirmasi dibuka. Muat ulang data sebelum memutuskan.');
  }
  return { ok: true };
}

function computeKasBalancesForRows_(rawRows) {
  var total = { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
  var byWilayah = {};

  function ensureW(wId) {
    if (!byWilayah[wId]) {
      byWilayah[wId] = { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
    }
  }

  for (var i = 0; i < rawRows.length; i++) {
    var row = rawRows[i];
    if (row[COL_KEUANGAN.STATUS_APPROVAL] !== 'APPROVED') continue;
    var wId = row[COL_KEUANGAN.WILAYAH_ID] || 'DPP_PUSAT';
    var nominal = Number(row[COL_KEUANGAN.NOMINAL]) || 0;
    var net = (row[COL_KEUANGAN.TIPE] === 'MASUK') ? nominal : -nominal;
    var kantong = row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';

    ensureW(wId);
    total.total += net;
    byWilayah[wId].total += net;

    if (kantong === 'ZAKAT') {
      total.zakat += net;
      byWilayah[wId].zakat += net;
    } else if (kantong === 'WAKAF') {
      total.wakaf += net;
      byWilayah[wId].wakaf += net;
    } else if (kantong === 'AMIL_OPERASIONAL') {
      total.amil_operasional += net;
      byWilayah[wId].amil_operasional += net;
    } else {
      total.infaq_dakwah += net;
      byWilayah[wId].infaq_dakwah += net;
    }
  }

  return { total: total, by_wilayah: byWilayah };
}

function validateCashBufferRule_(metode, nominal) {
  var cleanMethod = String(metode || '').toUpperCase().trim();
  var limit = getCashBufferLimit_();
  if (cleanMethod && ['TUNAI', 'CASH', 'TRANSFER', 'TRANSFER_BANK', 'QRIS', 'VA', 'GIRO'].indexOf(cleanMethod) === -1) {
    return apiErr_('VALIDATION', 'Metode pembayaran "' + metode + '" tidak dikenali. Gunakan TUNAI atau TRANSFER_BANK.');
  }
  if ((cleanMethod === 'TUNAI' || cleanMethod === 'CASH') && Number(nominal) > limit) {
    return apiErr_('VALIDATION', 'Aturan Cash Buffer: Transaksi tunai melebihi batas maksimal Rp ' + limit.toLocaleString('id-ID') + '. Transaksi di atas plafon wajib menggunakan TRANSFER_BANK resmi yayasan.');
  }
  return { ok: true, limit: limit };
}

function handleGetKeuanganList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Keuangan', filter);
  var computed = computeKasBalancesForRows_(rawList);
  var list = rawList.map(mapKeuanganRow_);

  return apiOk_({
    wilayah_id: targetWilayah,
    saldo: computed.total,
    list: list
  });
}

function handleGetKasBalances_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Keuangan', filter);
  var computed = computeKasBalancesForRows_(rawList);

  return apiOk_({
    wilayah_id: targetWilayah,
    balances: computed.total,
    cash_buffer_limit: getCashBufferLimit_(),
    by_wilayah: computed.by_wilayah
  });
}

function recordInternalKasMasuk_(wilayahId, nominal, kantong, kategori, keterangan, actorUsername, actorUserId, tanggal, buktiUrl, statusOverride) {
  return withScriptLock_(function() {
    var now = new Date();
    var numNominal = Number(nominal) || 0;
    if (!isFinite(numNominal) || numNominal <= 0) {
      return apiErr_('VALIDATION', 'Nominal kas masuk harus lebih besar dari 0.');
    }

    var seqBkm = getNextSequence(wilayahId, 'KAS_BKM');
    var padSeq = kasSequenceLabel_(wilayahId, seqBkm);
    var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
    var noVoucher = 'BKM-' + ym + '-' + padSeq;
    var finalStatus = statusOverride === 'VERIFIKASI_BENDAHARA' ? 'VERIFIKASI_BENDAHARA' : 'APPROVED';
    var noKwitansi = finalStatus === 'APPROVED' ? ('KW-IN-' + ym + '-' + padSeq) : '';
    var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    var rowArray = [
      id,
      wilayahId,
      noVoucher,
      'MASUK',
      kantong || 'INFAQ_DAKWAH',
      kategori || 'Infaq Dakwah Umum',
      numNominal,
      tanggal || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      keterangan || 'Penerimaan Infaq / Donasi Dakwah',
      sanitizeSafeUrl_(buktiUrl || ''),
      finalStatus,
      finalStatus === 'APPROVED' ? (actorUsername || 'SYSTEM') : '',
      finalStatus === 'APPROVED' ? (actorUsername || 'SYSTEM') : '',
      noKwitansi,
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      actorUsername || 'SYSTEM'
    ];

    dbInsert('Sheet_Keuangan', rowArray);
    var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
    var balRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var computed = computeKasBalancesForRows_(balRows);

    logAudit(actorUserId || 'SYSTEM', wilayahId, 'KAS_MASUK', 'Keuangan', id, { no_voucher: noVoucher, nominal: numNominal, kantong: kantong || 'INFAQ_DAKWAH' });

    return apiOk_({
      transaction: mapKeuanganRow_(savedRow),
      balances: computed.total,
      message: 'Kas masuk berhasil dibukukan dan kwitansi resmi siap dicetak.'
    });
  }, 10000);
}

function handleSaveKasMasuk_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var numNominal = Number(payload && payload.nominal) || 0;
  if (!isFinite(numNominal) || numNominal <= 0) {
    return apiErr_('VALIDATION', 'Nominal kas masuk harus lebih besar dari 0.');
  }
  var bufferGuard = validateCashBufferRule_(payload && payload.metode, numNominal);
  if (!bufferGuard.ok) return bufferGuard;

  var buktiUrl = sanitizeSafeUrl_(payload && (payload.bukti_url || payload.bukti_file_id || payload.file_id));
  if (payload && payload.bukti_base64) {
    var valUpload = validateAndDecodeUpload_(payload.bukti_base64, payload.mime_type, payload.file_name || 'bukti-kas.webp', { category: '03_BUKTI_KAS' });
    if (!valUpload.ok) return valUpload;
    var savedFile = saveBase64FileToVault(wilayahId, '03_BUKTI_KAS', payload.file_name || ('bkm-' + new Date().getTime() + '.webp'), payload.bukti_base64, valUpload.mimeType, true, session.username);
    if (!savedFile.ok) return savedFile;
    buktiUrl = savedFile.url;
  }

  return recordInternalKasMasuk_(
    wilayahId,
    numNominal,
    (payload && payload.kantong_syariah) || 'INFAQ_DAKWAH',
    (payload && payload.kategori) || 'Infaq Dakwah Umum',
    (payload && payload.keterangan) || 'Penerimaan Infaq / Donasi Dakwah',
    session.username,
    session.userId,
    payload && payload.tanggal,
    buktiUrl
  );
}

function handleAjukanKasKeluar_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  var nominal = Number(payload && payload.nominal) || 0;
  if (!isFinite(nominal) || nominal <= 0) {
    return apiErr_('VALIDATION', 'Nominal pengeluaran kas harus lebih besar dari 0.');
  }

  var bufferGuard = validateCashBufferRule_(payload && payload.metode, nominal);
  if (!bufferGuard.ok) return bufferGuard;

  var kantong = (payload && payload.kantong_syariah) || 'INFAQ_DAKWAH';
  var kategori = (payload && payload.kategori) || 'Operasional Kegiatan';
  var keterangan = (payload && payload.keterangan) || '';

  var shariaCheck = validateShariaDisbursement(kantong, kategori, keterangan);
  if (!shariaCheck.valid) {
    return apiErr_('SHARIA_GUARD', shariaCheck.error);
  }

  var buktiUrl = sanitizeSafeUrl_(payload && (payload.bukti_url || payload.bukti_file_id || payload.file_id));
  if (payload && payload.bukti_base64) {
    var valUpload = validateAndDecodeUpload_(payload.bukti_base64, payload.mime_type, payload.file_name || 'nota-bkk.webp', { category: '03_BUKTI_KAS' });
    if (!valUpload.ok) return valUpload;
    var savedFile = saveBase64FileToVault(wilayahId, '03_BUKTI_KAS', payload.file_name || ('bkk-' + new Date().getTime() + '.webp'), payload.bukti_base64, valUpload.mimeType, true, session.username);
    if (!savedFile.ok) return savedFile;
    buktiUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var now = new Date();
    var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var draftVoucher = 'DRAFT-BKK-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Keuangan', [
      id,
      wilayahId,
      draftVoucher,
      'KELUAR',
      kantong,
      kategori,
      nominal,
      (payload && payload.tanggal) || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      keterangan,
      buktiUrl,
      'VERIFIKASI_BENDAHARA',
      '',
      '',
      '',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      session.username
    ]);

    var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
    logAudit(session.userId, wilayahId, 'AJUKAN_KAS_KELUAR', 'Keuangan', id, { nominal: nominal, kantong: kantong });

    return apiOk_({
      transaction: mapKeuanganRow_(savedRow),
      message: 'Permohonan kas keluar berhasil diajukan untuk verifikasi nota oleh Bendahara.'
    });
  }, 10000);
}

function paymentDecisionEvents_(id) {
  return dbFind('Sheet_PaymentDecisions', { wilayah_id: id }).map(function(row) {
    var event = JSON.parse(row[3]);
    if (event.wilayah_id !== id || event.id !== row[1] || event.version !== Number(row[2])) throw new Error('Tujuan dana perlu direkonsiliasi.');
    return event;
  });
}

function handlePaymentRegistry_(session, payload, readOnly) {
  var guard = assertAllowedRoles_(session, ['ketua', 'bendahara']);
  if (!guard.ok) return guard;
  if (typeof SIAP_SYNTHETIC_RUNTIME === 'undefined' || SIAP_SYNTHETIC_RUNTIME !== true) return apiErr_('POLICY_PENDING', 'Simulasi lokal saja. Penetapan O05 dan O08 masih diperlukan.');
  var id = session.wilayahId;
  if (!id || id !== payload.wilayah_id) return apiErr_('FORBIDDEN_TENANT', 'Pilih wilayah mandat aktif.');
  return withScriptLock_(function() {
    if (!isWilayahPortalOpen_(id)) return apiErr_('PORTAL_CLOSED', 'Portal wilayah tidak aktif.');
    var input = readOnly ? { action_type: 'LIST', wilayah_id: id } : payload;
    var result = PaymentDestinations.process(wilayahActor_(session), input, paymentDecisionEvents_(id), 'PAY-' + Utilities.getUuid());
    if (!result.ok || !result.data.event) return result;
    var event = result.data.event;
    dbInsert('Sheet_PaymentDecisions', [id, event.id, event.version, JSON.stringify(event)]);
    logAudit(session.userId, id, 'DESTINATION_' + event.status, 'PaymentDestination', event.id, { version: event.version });
    return apiOk_(result.data);
  }, 10000);
}

function kasSequenceLabel_(wilayahId, sequence) {
  if (!wilayahId || !Number.isSafeInteger(sequence) || sequence < 1) throw new Error('Urutan kas tidak valid.');
  return (wilayahId === 'DPP_PUSAT' ? '' : wilayahId + '-') + String(sequence).padStart(3, '0');
}

function isOpenDonationCause_(row, wilayahId) {
  if (!row || row[COL_CAUSES.WILAYAH_ID] !== wilayahId || String(row[COL_CAUSES.STATUS]).toUpperCase() !== 'AKTIF') return false;
  var end = row[COL_CAUSES.EXPIRES_AT];
  if (!end) return true;
  // A date without a time is inclusive through the end of that WIB day.
  var date = String(end).trim().replace(/^(\d{2})-(\d{2})-(\d{4})$/, '$3-$2-$1');
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) date += 'T23:59:59.999+07:00';
  return new Date(date).getTime() >= Date.now();
}

function hasDonationBank_(wilayahId, destinationId) {
  var accounts = dbFind('Sheet_Accounts', { wilayah_id: wilayahId }) || [];
  return accounts.some(function(account) {
    return (!destinationId || account[COL_ACCOUNTS.ID] === destinationId) &&
      isTrueFlag_(account[COL_ACCOUNTS.IS_ACTIVE]) && String(account[COL_ACCOUNTS.TIPE_AKUN]).trim().toUpperCase() === 'BANK';
  }) || PaymentDestinations.published(paymentDecisionEvents_(wilayahId)).some(function(account) {
    return destinationId === account.id && account.tipe_akun === 'BANK';
  });
}

function handleSubmitPublicDonationIntent_(payload) {
  if (!payload) {
    return apiErr_('VALIDATION', 'Data konfirmasi donasi wajib diisi.');
  }
  var nominal = Number(payload.nominal) || 0;
  if (!Number.isSafeInteger(nominal) || nominal <= 0) {
    return apiErr_('VALIDATION', 'Nominal donasi harus berupa rupiah bulat positif.');
  }
  var donorName = String(payload.donor_name || payload.nama_donatur || payload.nama || '').trim();
  if (!donorName) {
    return apiErr_('VALIDATION', 'Nama donatur wajib diisi.');
  }

  var wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim();
  var wilRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilRow || !isTrueFlag_(wilRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah tujuan donasi "' + wilayahId + '" tidak terdaftar atau nonaktif.');
  }
  var publicConfig = getPublicPortalConfig_(wilayahId);
  if (!publicConfig.show_donasi) return apiErr_('FEATURE_DISABLED', 'Layanan donasi untuk wilayah ini sedang tidak tersedia.');
  if (publicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Penerimaan donasi publik wilayah ini sedang ditutup.');
  var validWallets = ['ZAKAT', 'INFAQ_DAKWAH', 'WAKAF', 'AMIL_OPERASIONAL'];
  var kantong = String(payload.kantong_syariah || 'INFAQ_DAKWAH').trim().toUpperCase();
  if (validWallets.indexOf(kantong) === -1) {
    return apiErr_('VALIDATION', 'Pos kantong syariah "' + kantong + '" tidak valid.');
  }

  var causeId = String(payload.cause_id || '').trim();
  if (causeId && !/^[A-Za-z0-9_-]+$/.test(causeId)) return apiErr_('CAUSE_UNAVAILABLE', 'Kode program tidak valid.');
  var catatan = String(payload.catatan || '').trim().replace(/\[(?:CAUSE:)?[A-Za-z0-9_-]+\]/gi, '');
  var idempotencyRef = String(payload.inv_id || '').trim();
  if (idempotencyRef.length > 120) return apiErr_('VALIDATION', 'Referensi donasi terlalu panjang.');

  return withScriptLock_(function() {
    var now = new Date();
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var id = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
    if (causeId) {
      var causePre = dbFindOne('Sheet_Causes', { id: causeId });
      if (!isOpenDonationCause_(causePre, wilayahId)) {
        return apiErr_('CAUSE_UNAVAILABLE', 'Program donasi tidak ditemukan, tidak aktif, atau berada di wilayah lain.');
      }
    }
    var destinationId = String(payload.destination_id || '').trim();
    var currentConfig = getPublicPortalConfig_(wilayahId);
    if (!currentConfig.show_donasi || currentConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Layanan donasi sedang ditutup.');
    if (!hasDonationBank_(wilayahId, destinationId)) return apiErr_('PAYMENT_DESTINATION_UNAVAILABLE', 'Rekening donasi tidak tersedia di wilayah ini.');
    var kategori = causeId ? ('Donasi Publik Program [' + causeId + ']') : 'Donasi Publik Portal';
    var keterangan = (destinationId ? '[DEST:' + destinationId + '] ' : '') + 'Donasi Publik a.n. ' + donorName + (causeId ? (' [CAUSE:' + causeId + ']') : '') + (catatan ? (' - ' + catatan) : '');
    var noVoucher = idempotencyRef
      ? 'PUB-DON-' + sha256Hex_(wilayahId + '|' + idempotencyRef).substring(0, 24).toUpperCase()
      : 'PUB-DON-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd') + '-' + uid;

    if (idempotencyRef) {
      var prior = dbFindOne('Sheet_Keuangan', { no_voucher: noVoucher });
      if (prior) {
        var sameIntent = Number(prior[COL_KEUANGAN.NOMINAL]) === nominal &&
          String(prior[COL_KEUANGAN.WILAYAH_ID] || '') === wilayahId &&
          String(prior[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH') === kantong &&
          String(prior[COL_KEUANGAN.KATEGORI] || '') === kategori &&
          String(prior[COL_KEUANGAN.KETERANGAN] || '') === keterangan &&
          String(prior[COL_KEUANGAN.CREATED_BY] || '').toUpperCase() === 'PUBLIK';
        if (!sameIntent) return apiErr_('IDEMPOTENCY_CONFLICT', 'Referensi donasi sudah digunakan untuk nominal atau isi yang berbeda.');
        return apiOk_({
          transaction: mapKeuanganRow_(prior),
          no_voucher: prior[COL_KEUANGAN.NO_VOUCHER],
          message: 'Konfirmasi donasi ini sudah tercatat dan dikembalikan tanpa membuat transaksi baru.'
        });
      }
    }

    dbInsert('Sheet_Keuangan', [
      id,
      wilayahId,
      noVoucher,
      'MASUK',
      kantong,
      kategori,
      nominal,
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      keterangan,
      '',
      'VERIFIKASI_BENDAHARA',
      '',
      '',
      '',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      'PUBLIK'
    ]);

    var savedRow = dbFindOne('Sheet_Keuangan', { id: id });
    logAudit('PUBLIC_DONOR', wilayahId, 'SUBMIT_PUBLIC_DONATION_INTENT', 'Keuangan', id, {
      no_voucher: noVoucher,
      nominal: nominal,
      kantong: kantong,
      cause_id: causeId
    });

    return apiOk_({
      transaction: mapKeuanganRow_(savedRow),
      no_voucher: savedRow[COL_KEUANGAN.NO_VOUCHER],
      message: 'Konfirmasi donasi Anda telah masuk ke antrean verifikasi Bendahara wilayah.'
    });
  }, 10000);
}

function handleVerifyKasBendahara_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara']);
  if (!roleGuard.ok) return roleGuard;

  var keuId = payload && (payload.keuangan_id || payload.id);
  if (!keuId) return apiErr_('VALIDATION', 'ID transaksi kas wajib diisi.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Keuangan', { id: keuId });
    if (!row) return apiErr_('NOT_FOUND', 'Voucher kas tidak ditemukan.');

    var wilayahId = row[COL_KEUANGAN.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Voucher kas tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var expectedState = validateExpectedKasState_(row, payload);
    if (!expectedState.ok) return expectedState;

    var currentStatus = row[COL_KEUANGAN.STATUS_APPROVAL];
    if (currentStatus !== 'VERIFIKASI_BENDAHARA') {
      return apiErr_('VALIDATION', 'Status voucher saat ini (' + currentStatus + ') tidak berada pada antrean verifikasi Bendahara.');
    }

    var submitter = String(row[COL_KEUANGAN.CREATED_BY] || '').trim();
    if (session.role !== 'superadmin' && submitter && submitter === session.username) {
      return apiErr_('FORBIDDEN_ROLE', 'Pemisahan Tugas (SoD): Pengaju transaksi kas tidak dapat memverifikasi pengajuannya sendiri.');
    }

    var isVerified = payload.is_verified !== false;
    var catatan = payload.catatan || '';
    var isPublicInbound = (row[COL_KEUANGAN.TIPE] === 'MASUK' && submitter.toUpperCase() === 'PUBLIK');

    if (isPublicInbound && (session.role !== 'bendahara' || session.wilayahId !== wilayahId)) {
      return apiErr_('FORBIDDEN_ROLE', 'Hanya Bendahara wilayah penerima yang dapat mencocokkan donasi.');
    }
    if (isVerified && isPublicInbound) {
      // The server owns the category. Free text and the review form cannot redirect funds.
      var category = String(row[COL_KEUANGAN.KATEGORI] || '');
      var match = category.match(/^Donasi Publik Program \[([A-Za-z0-9_-]+)\]$/);
      var targetCauseId = match ? match[1] : '';
      if ((!match && category !== 'Donasi Publik Portal') || (payload.cause_id && payload.cause_id !== targetCauseId)) {
        return apiErr_('CAUSE_UNAVAILABLE', 'Tujuan program perlu direkonsiliasi.');
      }
      var dest = String(row[COL_KEUANGAN.KETERANGAN] || '').match(/^\[DEST:([^\]]+)\] /);
      if (dest && !hasDonationBank_(wilayahId, dest[1])) {
        return apiErr_('PAYMENT_DESTINATION_UNAVAILABLE', 'Rekening berubah. Tinjau mutasi secara terpisah.');
      }
      var amount = Number(row[COL_KEUANGAN.NOMINAL]);
      if (!Number.isSafeInteger(amount) || amount <= 0) return apiErr_('VALIDATION', 'Periksa nominal donasi.');
      if (targetCauseId) {
        var causeRow = dbFindOne('Sheet_Causes', { id: targetCauseId });
        if (!isOpenDonationCause_(causeRow, wilayahId)) return apiErr_('CAUSE_UNAVAILABLE', 'Program telah berubah. Tinjau mutasi secara terpisah.');
        var nextCollected = Number(causeRow[COL_CAUSES.TERKUMPUL_NOMINAL] || 0) + amount;
        if (!Number.isSafeInteger(nextCollected)) return apiErr_('VALIDATION', 'Periksa jumlah donasi program.');
      }
      var now = new Date();
      var seqBkm = getNextSequence(wilayahId, 'KAS_BKM');
      var padSeq = kasSequenceLabel_(wilayahId, seqBkm);
      var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
      var noKwitansi = 'KW/BKM/' + ym + '/' + padSeq;
      var existingVoucher = String(row[COL_KEUANGAN.NO_VOUCHER] || '').trim();
      var finalVoucher = existingVoucher || ('BKM-' + ym + '-' + padSeq);

      var pubUpdate = {};
      pubUpdate[COL_KEUANGAN.NO_VOUCHER] = finalVoucher;
      pubUpdate[COL_KEUANGAN.STATUS_APPROVAL] = 'APPROVED';
      pubUpdate[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] = session.username;
      pubUpdate[COL_KEUANGAN.APPROVED_KETUA_BY] = 'Otomatis BKM Terverifikasi';
      pubUpdate[COL_KEUANGAN.NO_KWITANSI] = noKwitansi;
      dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, pubUpdate);

      if (targetCauseId) {
        dbUpdate('Sheet_Causes', COL_CAUSES.ID, targetCauseId, { terkumpul_nominal: nextCollected });
      }

      var verifiedPubRow = dbFindOne('Sheet_Keuangan', { id: keuId });
      var pubBalRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
      var pubComputed = computeKasBalancesForRows_(pubBalRows);

      logAudit(session.userId, wilayahId, 'VERIFY_PUBLIC_DONATION_BKM', 'Keuangan', keuId, {
        no_voucher: finalVoucher,
        no_kwitansi: noKwitansi,
        nominal: Number(row[COL_KEUANGAN.NOMINAL]) || 0,
        catatan: catatan
      });

      return apiOk_({
        transaction: mapKeuanganRow_(verifiedPubRow),
        balances: pubComputed.total,
        message: 'Mutasi donasi publik terverifikasi. Kwitansi resmi ' + noKwitansi + ' telah diterbitkan dan saldo kas diperbarui.'
      });
    }

    var status = isVerified ? 'VERIFIKASI_KETUM' : 'REJECTED';
    var updateMap = {};
    updateMap[COL_KEUANGAN.STATUS_APPROVAL] = status;
    updateMap[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] = session.username;
    dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, updateMap);

    var updatedRow = dbFindOne('Sheet_Keuangan', { id: keuId });
    logAudit(session.userId, wilayahId, 'VERIFY_KAS_BENDAHARA', 'Keuangan', keuId, { status: status, catatan: catatan });

    return apiOk_({
      transaction: mapKeuanganRow_(updatedRow),
      message: isVerified ? 'Voucher lolos verifikasi Bendahara, diteruskan ke Ketua.' : 'Pengajuan kas keluar ditolak Bendahara.'
    });
  }, 10000);
}

function handleApproveKasKetua_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var keuId = payload && (payload.keuangan_id || payload.id);
  if (!keuId) return apiErr_('VALIDATION', 'ID transaksi kas wajib diisi.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Keuangan', { id: keuId });
    if (!row) return apiErr_('NOT_FOUND', 'Voucher kas tidak ditemukan.');

    var wilayahId = row[COL_KEUANGAN.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Voucher kas tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var expectedState = validateExpectedKasState_(row, payload);
    if (!expectedState.ok) return expectedState;

    var currentStatus = row[COL_KEUANGAN.STATUS_APPROVAL];
    if (currentStatus === 'APPROVED') {
      return apiErr_('VALIDATION', 'Voucher kas ini sudah berstatus APPROVED sebelumnya.');
    }
    if (currentStatus !== 'VERIFIKASI_KETUM' && currentStatus !== 'VERIFIED_BENDAHARA') {
      return apiErr_('VALIDATION', 'Pengesahan Ketua wajib melewati verifikasi Bendahara terlebih dahulu (Status saat ini: ' + currentStatus + ').');
    }

    var submitter = String(row[COL_KEUANGAN.CREATED_BY] || '').trim();
    var verifier = String(row[COL_KEUANGAN.VERIFIED_BENDAHARA_BY] || '').trim();
    if (session.role !== 'superadmin' && ((submitter && submitter === session.username) || (verifier && verifier === session.username))) {
      return apiErr_('FORBIDDEN_ROLE', 'Pemisahan Tugas (SoD): Pengaju atau verifikator Bendahara tidak dapat mengesahkan pencairan kas yang sama.');
    }

    var isApproved = payload.is_approved !== false;
    var now = new Date();

    if (!isApproved) {
      var rejectMap = {};
      rejectMap[COL_KEUANGAN.STATUS_APPROVAL] = 'REJECTED';
      rejectMap[COL_KEUANGAN.APPROVED_KETUA_BY] = session.username;
      dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, rejectMap);
      var rejectedRow = dbFindOne('Sheet_Keuangan', { id: keuId });
      logAudit(session.userId, wilayahId, 'REJECT_KAS_KETUA', 'Keuangan', keuId, { reason: payload.catatan || '' });
      return apiOk_({
        transaction: mapKeuanganRow_(rejectedRow),
        message: 'Pencairan kas ditolak oleh Ketua.'
      });
    }

    var shariaCheck = validateShariaDisbursement(
      row[COL_KEUANGAN.KANTONG_SYARIAH],
      row[COL_KEUANGAN.KATEGORI],
      row[COL_KEUANGAN.KETERANGAN]
    );
    if (!shariaCheck.valid) {
      return apiErr_('SHARIA_GUARD', shariaCheck.error);
    }

    var keluarNominal = Number(row[COL_KEUANGAN.NOMINAL]) || 0;
    var keluarKantong = String(row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH').toUpperCase();
    var preBalRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var preComputed = computeKasBalancesForRows_(preBalRows);
    var balKeyMap = {
      ZAKAT: 'zakat',
      INFAQ_DAKWAH: 'infaq_dakwah',
      WAKAF: 'wakaf',
      AMIL_OPERASIONAL: 'amil_operasional'
    };
    var walletKey = balKeyMap[keluarKantong] || 'infaq_dakwah';
    var currentWalletBal = (preComputed && preComputed.total && preComputed.total[walletKey]) || 0;
    if (keluarNominal > currentWalletBal) {
      return apiErr_('VALIDATION', 'Saldo kantong ' + keluarKantong + ' wilayah "' + wilayahId + '" tidak mencukupi untuk pencairan Rp ' + keluarNominal + ' (Saldo tersedia: Rp ' + currentWalletBal + ').');
    }

    var seqBkk = getNextSequence(wilayahId, 'KAS_BKK');
    var padSeq = kasSequenceLabel_(wilayahId, seqBkk);
    var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
    var noVoucherResmi = 'BKK-' + ym + '-' + padSeq;
    var noKwitansi = 'KW-OUT-' + ym + '-' + padSeq;

    var approveMap = {};
    approveMap[COL_KEUANGAN.NO_VOUCHER] = noVoucherResmi;
    approveMap[COL_KEUANGAN.STATUS_APPROVAL] = 'APPROVED';
    approveMap[COL_KEUANGAN.APPROVED_KETUA_BY] = session.username;
    approveMap[COL_KEUANGAN.NO_KWITANSI] = noKwitansi;
    dbUpdate('Sheet_Keuangan', COL_KEUANGAN.ID, keuId, approveMap);

    var approvedRow = dbFindOne('Sheet_Keuangan', { id: keuId });
    var balRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var computed = computeKasBalancesForRows_(balRows);

    logAudit(session.userId, wilayahId, 'APPROVE_KAS_KETUA', 'Keuangan', keuId, { no_voucher: noVoucherResmi, no_kwitansi: noKwitansi });
    return apiOk_({
      transaction: mapKeuanganRow_(approvedRow),
      balances: computed.total,
      message: 'Pengeluaran kas telah disahkan resmi oleh Ketua. Saldo buku kas terpotong dan kwitansi dual-slip siap dicetak.'
    });
  }, 10000);
}

function handleGenerateMonthlyClosing_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'bendahara', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var keuRes = handleGetKeuanganList_(session, { wilayah_id: wilayahId });
  var keuData = keuRes.ok ? keuRes.data : { saldo: {}, list: [] };

  var closingReport = {
    wilayah_id: wilayahId,
    periode_bulan: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'MMMM yyyy'),
    saldo_akhir: keuData.saldo,
    total_mutasi: keuData.list.length,
    generated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
    generated_by: session.username
  };

  logAudit(session.userId, wilayahId, 'MONTHLY_CLOSING_GENERATED', 'Keuangan', 'CLOSING-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM'), closingReport);
  return apiOk_({
    closing_report: closingReport,
    message: 'Laporan rekonsiliasi kas bulanan berhasil digenerate untuk Dewan Pengawas.'
  });
}


// ============================================================================
// BERKAS: Divisi.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - Divisi.gs
 * Pengelolaan Program Kerja 7 Divisi Resmi (ART Pasal 16), RAB, & Pelaporan LPJ
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var KODE_7_DIVISI = ['humas', 'litbang', 'sosmed', 'dakwah', 'bisnis', 'hukum', 'umum'];

function mapDivisiProgramRow_(row) {
  var lpjUrl = row[COL_DIVISI.LPJ_DRIVE_URL] || '';
  return {
    id: row[COL_DIVISI.ID],
    wilayah_id: row[COL_DIVISI.WILAYAH_ID],
    divisi_kode: row[COL_DIVISI.DIVISI_KODE],
    nama_program: row[COL_DIVISI.NAMA_PROGRAM],
    latar_belakang: row[COL_DIVISI.LATAR_BELAKANG] || '',
    target_sasaran: row[COL_DIVISI.TARGET_SASARAN] || '',
    rab_nominal: Number(row[COL_DIVISI.RAB_NOMINAL]) || 0,
    tgl_pelaksanaan: row[COL_DIVISI.TGL_PELAKSANAAN] || '',
    status: row[COL_DIVISI.STATUS],
    catatan_ketua: row[COL_DIVISI.CATATAN_KETUA] || '',
    lpj_drive_url: lpjUrl,
    lpj_file_id: extractDriveFileId_(lpjUrl),
    realisasi_dana: Number(row[COL_DIVISI.REALISASI_DANA]) || 0,
    created_by: row[COL_DIVISI.CREATED_BY] || '',
    updated_at: row[COL_DIVISI.UPDATED_AT] || '',
    kantong_syariah: row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH'
  };
}

function handleGetDivisiPrograms_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Divisi', filter);
  if (session.role === 'ketua_divisi') {
    var requestedDivisi = String(session.divisi || '').toLowerCase();
    if (!requestedDivisi) return apiErr_('DIVISION_FORBIDDEN', 'Akun Ketua Divisi belum terikat ke divisi kerja.');
    rawList = rawList.filter(function(row) { return String(row[COL_DIVISI.DIVISI_KODE] || '').toLowerCase() === requestedDivisi; });
  }
  return apiOk_({ list: rawList.map(mapDivisiProgramRow_) });
}

function handleSaveDivisiProgram_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi', 'sekretaris', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  var divisiKode = String((payload && payload.divisi_kode) || session.divisi || 'dakwah').toLowerCase();
  var kantongSyariah = (payload && payload.kantong_syariah) || 'INFAQ_DAKWAH';

  if (session.role === 'ketua_divisi') {
    if (!session.divisi || divisiKode !== String(session.divisi).toLowerCase()) {
      return apiErr_('DIVISION_FORBIDDEN', 'Ketua Divisi hanya dapat mengajukan program kerja untuk divisinya sendiri (' + (session.divisi || 'tidak terdefinisi') + ').');
    }
  }

  return withScriptLock_(function() {
    var programId = (payload && payload.id) || ('PRG-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var reqStatus = String((payload && payload.status) || 'AJUKAN').trim().toUpperCase();
    var safeStatus = (reqStatus === 'DRAFT' || reqStatus === 'AJUKAN') ? reqStatus : 'AJUKAN';
    var existing = dbFindOne('Sheet_Divisi', { id: programId });
    if (existing) {
      var tenantGuard = assertExistingRecordTenantAccess_(session, existing[COL_DIVISI.WILAYAH_ID], 'Program kerja tidak ditemukan.');
      if (!tenantGuard.ok) return tenantGuard;

      if (session.role === 'ketua_divisi' && (!session.divisi || String(existing[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
        return apiErr_('DIVISION_FORBIDDEN', 'Anda tidak berwenang mengubah program kerja divisi lain.');
      }

      var curProgStatus = String(existing[COL_DIVISI.STATUS] || '').toUpperCase();
      if (session.role !== 'superadmin' && ['DISETUJUI', 'PELAKSANAAN', 'LPJ_SELESAI'].indexOf(curProgStatus) !== -1) {
        return apiErr_('VALIDATION', 'Program kerja yang sudah disetujui atau berjalan tidak dapat diubah langsung.');
      }

      var updateMap = {};
      updateMap[COL_DIVISI.DIVISI_KODE] = divisiKode;
      if (payload.nama_program !== undefined) updateMap[COL_DIVISI.NAMA_PROGRAM] = payload.nama_program;
      if (payload.latar_belakang !== undefined) updateMap[COL_DIVISI.LATAR_BELAKANG] = payload.latar_belakang;
      if (payload.target_sasaran !== undefined) updateMap[COL_DIVISI.TARGET_SASARAN] = payload.target_sasaran;
      if (payload.rab_nominal !== undefined) updateMap[COL_DIVISI.RAB_NOMINAL] = Number(payload.rab_nominal) || 0;
      if (payload.tgl_pelaksanaan !== undefined) updateMap[COL_DIVISI.TGL_PELAKSANAAN] = payload.tgl_pelaksanaan;
      updateMap[COL_DIVISI.STATUS] = safeStatus;
      if (payload.catatan_ketua !== undefined) updateMap[COL_DIVISI.CATATAN_KETUA] = payload.catatan_ketua || '';
      updateMap[COL_DIVISI.UPDATED_AT] = nowStr;
      updateMap[COL_DIVISI.KANTONG_SYARIAH] = kantongSyariah;
      dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, updateMap);
    } else {
      dbInsert('Sheet_Divisi', [
        programId,
        wilayahId,
        divisiKode,
        (payload && payload.nama_program) || 'Program Kerja Baru',
        (payload && payload.latar_belakang) || '',
        (payload && payload.target_sasaran) || '',
        Number(payload && payload.rab_nominal) || 0,
        (payload && payload.tgl_pelaksanaan) || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy'),
        safeStatus,
        '',
        '',
        0,
        session.username,
        nowStr,
        kantongSyariah
      ]);
    }

    var saved = dbFindOne('Sheet_Divisi', { id: programId });
    logAudit(session.userId, wilayahId, 'SAVE_PROGRAM_DIVISI', 'Divisi', programId, { divisi: divisiKode, kantong: kantongSyariah });
    return apiOk_({
      program: mapDivisiProgramRow_(saved),
      message: 'Usulan program kerja divisi berhasil disimpan.'
    });
  }, 10000);
}

function handleApproveDivisiProgram_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Divisi', { id: programId });
    if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

    var tenantGuard = assertExistingRecordTenantAccess_(session, row[COL_DIVISI.WILAYAH_ID], 'Program kerja tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var isApproved = payload.is_approved !== false;
    var newStatus = isApproved ? 'DISETUJUI' : 'REJECTED';
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var updateMap = {};
    updateMap[COL_DIVISI.STATUS] = newStatus;
    updateMap[COL_DIVISI.CATATAN_KETUA] = payload.catatan_ketua || (isApproved ? 'Disetujui Ketua' : 'Perlu penyesuaian RAB');
    if (payload.rab_nominal !== undefined && Number(payload.rab_nominal) > 0) {
      updateMap[COL_DIVISI.RAB_NOMINAL] = Number(payload.rab_nominal);
    }
    updateMap[COL_DIVISI.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, updateMap);

    var saved = dbFindOne('Sheet_Divisi', { id: programId });
    logAudit(session.userId, row[COL_DIVISI.WILAYAH_ID], 'APPROVE_PROGRAM_DIVISI', 'Divisi', programId, { status: newStatus });
    return apiOk_({
      program: mapDivisiProgramRow_(saved),
      message: isApproved ? 'Program kerja dan pagu RAB telah disetujui Ketua.' : 'Program kerja dikembalikan dengan catatan Ketua.'
    });
  }, 10000);
}

function handleRequestProkerDisbursement_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Divisi', { id: programId });
    if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

    var wilayahId = row[COL_DIVISI.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Program kerja tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    if (session.role === 'ketua_divisi' && (!session.divisi || String(row[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
      return apiErr_('DIVISION_FORBIDDEN', 'Anda tidak berwenang mencairkan anggaran divisi lain.');
    }

    var statusProker = row[COL_DIVISI.STATUS];
    if (statusProker !== 'DISETUJUI' && statusProker !== 'PELAKSANAAN') {
      return apiErr_('VALIDATION', 'Pencairan hanya dapat diajukan untuk program kerja berstatus DISETUJUI (Status saat ini: ' + statusProker + ').');
    }

    var nominal = (payload.nominal !== undefined && payload.nominal !== null && payload.nominal !== '')
      ? Number(payload.nominal)
      : Number(row[COL_DIVISI.RAB_NOMINAL]);
    if (!isFinite(nominal) || nominal <= 0) {
      return apiErr_('VALIDATION', 'Nominal pencairan harus berupa angka lebih besar dari 0.');
    }
    var rabPagu = Number(row[COL_DIVISI.RAB_NOMINAL]) || 0;
    var allTrxRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var alreadyRequested = 0;
    for (var d = 0; d < allTrxRows.length; d++) {
      var tr = allTrxRows[d];
      if (tr[COL_KEUANGAN.TIPE] === 'KELUAR' &&
          String(tr[COL_KEUANGAN.STATUS_APPROVAL] || '').toUpperCase() !== 'REJECTED' &&
          String(tr[COL_KEUANGAN.KETERANGAN] || '').indexOf('[' + programId + ']') !== -1) {
        alreadyRequested += Number(tr[COL_KEUANGAN.NOMINAL]) || 0;
      }
    }
    if (rabPagu > 0 && alreadyRequested + nominal > rabPagu) {
      return apiErr_('VALIDATION', 'Total pengajuan pencairan melebihi sisa pagu RAB program kerja (Sisa pagu: Rp ' + Math.max(0, rabPagu - alreadyRequested) + ').');
    }
    var bufferGuard = validateCashBufferRule_(payload.metode, nominal);
    if (!bufferGuard.ok) return bufferGuard;

    var kantong = payload.kantong_syariah || row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
    var kategori = payload.kategori || ('Pencairan Proker: ' + row[COL_DIVISI.NAMA_PROGRAM]);
    var rawKet = String((payload && payload.keterangan) || ('Realisasi program kerja ' + row[COL_DIVISI.NAMA_PROGRAM])).trim();
    var keterangan = rawKet.indexOf('[' + programId + ']') === -1 ? (rawKet + ' [' + programId + ']') : rawKet;

    var shariaCheck = validateShariaDisbursement(kantong, kategori, keterangan);
    if (!shariaCheck.valid) {
      return apiErr_('SHARIA_GUARD', shariaCheck.error);
    }

    var now = new Date();
    var keuId = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    var draftVoucher = 'DRAFT-BKK-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Keuangan', [
      keuId,
      wilayahId,
      draftVoucher,
      'KELUAR',
      kantong,
      kategori,
      nominal,
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      keterangan,
      sanitizeSafeUrl_(payload.bukti_url || ''),
      'VERIFIKASI_BENDAHARA',
      '',
      '',
      '',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      session.username
    ]);

    if (statusProker === 'DISETUJUI') {
      var progUpdate = {};
      progUpdate[COL_DIVISI.STATUS] = 'PELAKSANAAN';
      progUpdate[COL_DIVISI.UPDATED_AT] = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
      dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, progUpdate);
    }

    var savedProker = dbFindOne('Sheet_Divisi', { id: programId });
    var savedTrx = dbFindOne('Sheet_Keuangan', { id: keuId });
    logAudit(session.userId, wilayahId, 'REQUEST_PROKER_DISBURSEMENT', 'Divisi', programId, { keu_id: keuId, nominal: nominal, kantong: kantong });

    return apiOk_({
      program: mapDivisiProgramRow_(savedProker),
      transaction: mapKeuanganRow_(savedTrx),
      message: 'Permohonan pencairan dana program kerja telah dikirim ke antrean verifikasi Bendahara.'
    });
  }, 10000);
}

function handleSubmitDivisiLPJ_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var programId = payload && (payload.program_id || payload.id);
  if (!programId) return apiErr_('VALIDATION', 'ID program kerja wajib disertakan.');

  var preRow = dbFindOne('Sheet_Divisi', { id: programId });
  if (!preRow) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

  var preWilayahId = preRow[COL_DIVISI.WILAYAH_ID];
  var preTenantGuard = assertExistingRecordTenantAccess_(session, preWilayahId, 'Program kerja tidak ditemukan.');
  if (!preTenantGuard.ok) return preTenantGuard;

  if (session.role === 'ketua_divisi' && (!session.divisi || String(preRow[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
    return apiErr_('DIVISION_FORBIDDEN', 'Anda hanya dapat mengunggah LPJ untuk divisi sendiri.');
  }

  var preStatus = String(preRow[COL_DIVISI.STATUS] || '').toUpperCase();
  if (preStatus !== 'DISETUJUI' && preStatus !== 'PELAKSANAAN') {
    return apiErr_('VALIDATION', 'LPJ hanya dapat diserahkan untuk program kerja berstatus DISETUJUI atau PELAKSANAAN (Status saat ini: ' + preStatus + ').');
  }

  if (payload.realisasi_dana === undefined || payload.realisasi_dana === null || payload.realisasi_dana === '') {
    return apiErr_('VALIDATION', 'Nominal realisasi dana wajib diisi.');
  }
  var preRealisasi = Number(payload.realisasi_dana);
  if (!isFinite(preRealisasi) || preRealisasi < 0) {
    return apiErr_('VALIDATION', 'Nominal realisasi dana wajib berupa angka non-negatif yang valid.');
  }

  var lpjDriveUrl = sanitizeSafeUrl_((payload && (payload.lpj_drive_url || payload.lpj_file_id || payload.file_id)) || '');
  var lpjBase64 = payload && (payload.lpj_base64 || payload.file_base64 || payload.base64_data);
  if (lpjBase64) {
    var fileName = (payload && (payload.file_name || payload.fileName)) || ('LPJ-' + programId + '.pdf');
    var mimeType = (payload && (payload.mime_type || payload.mimeType)) || 'application/pdf';
    var validated = validateAndDecodeUpload_(lpjBase64, mimeType, fileName, { category: '04_LPJ_DIVISI' });
    if (!validated.ok) return validated;
    var savedFile = saveBase64FileToVault(preWilayahId, '04_LPJ_DIVISI', fileName, lpjBase64, validated.mimeType, true, session.username);
    if (!savedFile.ok) return savedFile;
    lpjDriveUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Divisi', { id: programId });
    if (!row) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');

    var wilayahId = row[COL_DIVISI.WILAYAH_ID];
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Program kerja tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    if (session.role === 'ketua_divisi' && (!session.divisi || String(row[COL_DIVISI.DIVISI_KODE]).toLowerCase() !== String(session.divisi).toLowerCase())) {
      return apiErr_('DIVISION_FORBIDDEN', 'Anda hanya dapat mengunggah LPJ untuk divisi sendiri.');
    }

    var rowStatus = String(row[COL_DIVISI.STATUS] || '').toUpperCase();
    if (rowStatus !== 'DISETUJUI' && rowStatus !== 'PELAKSANAAN') {
      return apiErr_('VALIDATION', 'LPJ tidak dapat diproses karena status program saat ini adalah ' + rowStatus + '.');
    }

    var realisasiDana = Number(payload.realisasi_dana);
    if (!isFinite(realisasiDana) || realisasiDana < 0) {
      return apiErr_('VALIDATION', 'Nominal realisasi dana wajib berupa angka non-negatif.');
    }
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var rabNominal = Number(row[COL_DIVISI.RAB_NOMINAL]) || 0;
    if (realisasiDana > rabNominal && rabNominal > 0) {
      return apiErr_('VALIDATION', 'Realisasi dana melebihi pagu RAB yang disetujui (Rp ' + rabNominal + ').');
    }
    var sisaAnggaran = rabNominal - realisasiDana;

    var updateMap = {};
    updateMap[COL_DIVISI.STATUS] = 'LPJ_SELESAI';
    updateMap[COL_DIVISI.LPJ_DRIVE_URL] = lpjDriveUrl;
    updateMap[COL_DIVISI.REALISASI_DANA] = realisasiDana;
    updateMap[COL_DIVISI.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Divisi', COL_DIVISI.ID, programId, updateMap);

    // Hitung pencairan BKK yang benar-benar sudah APPROVED untuk program ini
    var keuRows = dbFind('Sheet_Keuangan', { wilayah_id: wilayahId });
    var disbursedApproved = 0;
    for (var k = 0; k < keuRows.length; k++) {
      var kr = keuRows[k];
      if (kr[COL_KEUANGAN.TIPE] === 'KELUAR' &&
          kr[COL_KEUANGAN.STATUS_APPROVAL] === 'APPROVED' &&
          String(kr[COL_KEUANGAN.KETERANGAN] || '').indexOf('[' + programId + ']') !== -1) {
        disbursedApproved += Number(kr[COL_KEUANGAN.NOMINAL]) || 0;
      }
    }

    var refundRes = null;
    if (sisaAnggaran > 0) {
      var kantongAsal = row[COL_DIVISI.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
      // Always route leftover budget return through Bendahara verification so cash balance never mutates without physical confirmation.
      var refundStatus = 'VERIFIKASI_BENDAHARA';
      refundRes = recordInternalKasMasuk_(
        wilayahId,
        sisaAnggaran,
        kantongAsal,
        'Pengembalian Sisa Anggaran Divisi',
        'Pengembalian sisa dana kegiatan ' + row[COL_DIVISI.NAMA_PROGRAM] + ' [' + programId + ']',
        session.username,
        session.userId,
        undefined,
        undefined,
        refundStatus
      );
    }

    var savedProker = dbFindOne('Sheet_Divisi', { id: programId });
    var refundTrx = (refundRes && refundRes.ok && refundRes.data) ? refundRes.data.transaction : null;
    var refundVoucher = refundTrx ? refundTrx.no_voucher : null;

    logAudit(session.userId, wilayahId, 'SUBMIT_LPJ', 'Divisi', programId, {
      realisasi_dana: realisasiDana,
      sisa_anggaran: sisaAnggaran,
      refund_voucher: refundVoucher
    });

    return apiOk_({
      program: mapDivisiProgramRow_(savedProker),
      sisa_anggaran: sisaAnggaran,
      refund_transaction: refundTrx,
      refund_voucher: refundVoucher,
      message: 'LPJ program kerja berhasil diserahkan dan diverifikasi.' + (sisaAnggaran > 0 ? ' Sisa anggaran Rp ' + sisaAnggaran + ' otomatis dibukukan kembali ke kas yayasan.' : '')
    });
  }, 10000);
}


// ============================================================================
// BERKAS: Keanggotaan.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - Keanggotaan.gs
 * Registrasi Anggota Nasional 100% Bebas Biaya, Unggahan KTP/Pasfoto Privat, NIA Otomatis & KTA CR80
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function maskNikValue_(raw) {
  var s = String(raw || '');
  return s.length >= 8 ? s.substring(0, 4) + '********' + s.slice(-4) : s;
}

function normalizePhoneDigits_(phone) {
  var digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.indexOf('08') === 0) return '62' + digits.substring(1);
  if (digits.indexOf('0') === 0) return '62' + digits.substring(1);
  return digits;
}

function isPendaftarOwnedBySession_(pendaftarRow, session) {
  if (!pendaftarRow || !session) return false;
  var userRow = session.userRow || dbFindOne('Sheet_Users', { user_id: session.userId });
  var sessEmail = String((userRow && userRow[COL_USERS.EMAIL]) || '').trim().toLowerCase();
  var sessPhone = normalizePhoneDigits_(userRow ? userRow[COL_USERS.PHONE] : '');

  var recEmail = String(pendaftarRow[COL_PENDAFTAR.EMAIL] || '').trim().toLowerCase();
  var recPhone = normalizePhoneDigits_(pendaftarRow[COL_PENDAFTAR.NO_WA] || '');

  if (sessEmail && recEmail && sessEmail === recEmail) return true;
  if (sessPhone && recPhone && sessPhone === recPhone) return true;
  return false;
}

function mapPendaftarRow_(row) {
  var ktpUrl = row[COL_PENDAFTAR.KTP_WATERMARK_URL] || '';
  var pasfotoUrl = row[COL_PENDAFTAR.PASFOTO_URL] || '';
  return {
    id: row[COL_PENDAFTAR.ID],
    wilayah_id: row[COL_PENDAFTAR.WILAYAH_ID],
    nik_masked: maskNikValue_(row[COL_PENDAFTAR.NIK]),
    nama: row[COL_PENDAFTAR.NAMA],
    tempat_lahir: row[COL_PENDAFTAR.TEMPAT_LAHIR] || '',
    tgl_lahir: row[COL_PENDAFTAR.TGL_LAHIR] || '',
    gender: row[COL_PENDAFTAR.GENDER] || '',
    alamat: row[COL_PENDAFTAR.ALAMAT] || '',
    no_wa: row[COL_PENDAFTAR.NO_WA] || '',
    email: row[COL_PENDAFTAR.EMAIL] || '',
    divisi_minat: row[COL_PENDAFTAR.DIVISI_MINAT] || '',
    ktp_watermark_url: ktpUrl,
    ktp_file_id: extractDriveFileId_(ktpUrl),
    pasfoto_url: pasfotoUrl,
    pasfoto_file_id: extractDriveFileId_(pasfotoUrl),
    status: row[COL_PENDAFTAR.STATUS],
    verified_sekretaris_at: row[COL_PENDAFTAR.VERIFIED_SEKRETARIS_AT] || '',
    approved_ketua_at: row[COL_PENDAFTAR.APPROVED_KETUA_AT] || '',
    nia_assigned: row[COL_PENDAFTAR.NIA_ASSIGNED] || '',
    pdp_consent_accepted: isTrueFlag_(row[COL_PENDAFTAR.PDP_CONSENT_ACCEPTED]),
    pdp_consent_at: row[COL_PENDAFTAR.PDP_CONSENT_AT] || '',
    pdp_consent_version: row[COL_PENDAFTAR.PDP_CONSENT_VERSION] || ''
  };
}

function mapKtaRow_(row) {
  var driveUrl = row[COL_KTA_NASIONAL.KTA_DRIVE_URL] || '';
  return {
    nia: row[COL_KTA_NASIONAL.NIA],
    wilayah_id: row[COL_KTA_NASIONAL.WILAYAH_ID],
    pendaftar_id: row[COL_KTA_NASIONAL.PENDAFTAR_ID],
    nama_lengkap: row[COL_KTA_NASIONAL.NAMA_LENGKAP],
    tingkat_lisensi: row[COL_KTA_NASIONAL.TINGKAT_LISENSI],
    tgl_terbit: row[COL_KTA_NASIONAL.TGL_TERBIT],
    tgl_kedaluwarsa: row[COL_KTA_NASIONAL.TGL_KEDALUWARSA],
    kode_etik_versi: row[COL_KTA_NASIONAL.KODE_ETIK_VERSI],
    kta_drive_url: driveUrl,
    kta_file_id: extractDriveFileId_(driveUrl),
    qr_verify_url: row[COL_KTA_NASIONAL.QR_VERIFY_URL] || '',
    is_active: isTrueFlag_(row[COL_KTA_NASIONAL.IS_ACTIVE])
  };
}

function handleRegisterMember_(payload) {
  var requestedWilayah = String((payload && payload.wilayah_id) || 'DPW_JABO').trim();
  var pubCfg = getPublicPortalConfig_(requestedWilayah);
  if (pubCfg.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Pendaftaran publik wilayah ini sedang ditutup.');
  if (!pubCfg.show_daftar) {
    return apiErr_('FEATURE_DISABLED', 'Pendaftaran KTA sedang tidak tersedia.');
  }
  if (pubCfg.kta_status === 'PENDING') {
    return apiErr_('REGISTRATION_PENDING', pubCfg.kta_message || 'Pendaftaran KTA sedang ditunda sementara.');
  }
  if (pubCfg.kta_status === 'TUTUP') {
    return apiErr_('REGISTRATION_CLOSED', pubCfg.kta_message || 'Pendaftaran KTA saat ini ditutup.');
  }
  if (!payload || !payload.nama || !payload.nik || !payload.no_wa) {
    return apiErr_('VALIDATION', 'Nama lengkap, NIK, dan nomor WhatsApp wajib diisi.');
  }
  var cleanNik = String(payload.nik || '').replace(/\s+/g, '');
  if (!/^\d{16}$/.test(cleanNik)) {
    return apiErr_('VALIDATION', 'NIK wajib terdiri dari tepat 16 digit angka.');
  }
  payload.nik = cleanNik;
  if (payload.pdp_consent_accepted !== true) {
    return apiErr_('VALIDATION', 'Persetujuan pemrosesan data pribadi sesuai UU PDP No. 27/2022 wajib dicentang (pdp_consent_accepted).');
  }

  var wilayahId = requestedWilayah;
  var wilRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilRow || !isTrueFlag_(wilRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah pendaftaran "' + wilayahId + '" tidak terdaftar atau tidak aktif.');
  }

  var ktpBase64 = payload.ktp_base64 || payload.ktp_watermark_base64;
  var ktpName = payload.ktp_file_name || ('ktp-' + new Date().getTime() + '.webp');
  var ktpVal = null;
  if (ktpBase64) {
    var ktpMime = payload.ktp_mime_type || 'image/webp';
    ktpVal = validateAndDecodeUpload_(ktpBase64, ktpMime, ktpName, { category: '05_BERKAS_KTA', isKtp: true });
    if (!ktpVal.ok) return ktpVal;
  }

  var pasfotoBase64 = payload.pasfoto_base64;
  var fotoName = payload.pasfoto_file_name || ('pasfoto-' + new Date().getTime() + '.webp');
  var fotoVal = null;
  if (pasfotoBase64) {
    var fotoMime = payload.pasfoto_mime_type || 'image/webp';
    fotoVal = validateAndDecodeUpload_(pasfotoBase64, fotoMime, fotoName, { category: '05_BERKAS_KTA', isKtp: false });
    if (!fotoVal.ok) return fotoVal;
  }

  return withScriptLock_(function() {
    var existingNik = dbFindOne('Sheet_Pendaftar', { nik: payload.nik });
    if (existingNik) {
      return apiErr_('VALIDATION', 'NIK ' + maskNikValue_(payload.nik) + ' sudah terdaftar di sistem keanggotaan APII.');
    }

    var ktpUrl = sanitizeSafeUrl_(payload.ktp_watermark_url);
    if (ktpBase64 && ktpVal) {
      var ktpSaved = saveBase64FileToVault(wilayahId, '05_BERKAS_KTA', ktpName, ktpBase64, ktpVal.mimeType, true, payload.nama);
      if (!ktpSaved.ok) return ktpSaved;
      ktpUrl = ktpSaved.url;
    }

    var pasfotoUrl = sanitizeSafeUrl_(payload.pasfoto_url);
    if (pasfotoBase64 && fotoVal) {
      var fotoSaved = saveBase64FileToVault(wilayahId, '05_BERKAS_KTA', fotoName, pasfotoBase64, fotoVal.mimeType, true, payload.nama);
      if (!fotoSaved.ok) return fotoSaved;
      pasfotoUrl = fotoSaved.url;
    }

    var now = new Date();
    var consentAt = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var consentVersion = 'v1.0';
    var pendaftarId = 'REG-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Pendaftar', [
      pendaftarId,
      wilayahId,
      payload.nik,
      payload.nama,
      payload.tempat_lahir || '',
      payload.tgl_lahir || '',
      payload.gender || 'Laki-laki',
      payload.alamat || '',
      payload.no_wa,
      payload.email || '',
      payload.divisi_minat || 'dakwah',
      ktpUrl,
      pasfotoUrl,
      'MENUNGGU_VERIFIKASI',
      '',
      '',
      '',
      'TRUE',
      consentAt,
      consentVersion
    ]);

    var savedRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    logAudit('PUBLIC_APPLICANT', wilayahId, 'REGISTER_MEMBER', 'Pendaftar', pendaftarId, {
      pdp_consent_accepted: true,
      pdp_consent_at: consentAt,
      pdp_consent_version: consentVersion
    });

    return apiOk_({
      pendaftar: mapPendaftarRow_(savedRow),
      message: 'Pendaftaran anggota berhasil dikirimkan. Berkas Anda akan diverifikasi oleh Sekretariat Wilayah secara selektif.'
    });
  }, 10000);
}

function handleGetPendaftarList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  if (session && session.role === 'anggota_divisi') {
    var allRows = dbFind('Sheet_Pendaftar', null);
    var ownList = [];
    for (var j = 0; j < allRows.length; j++) {
      var candidate = allRows[j];
      if (String(candidate[COL_PENDAFTAR.WILAYAH_ID] || '') === String(targetWilayah) && isPendaftarOwnedBySession_(candidate, session)) {
        ownList.push(candidate);
      }
    }
    return apiOk_({ list: ownList.map(mapPendaftarRow_) });
  }

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Pendaftar', filter);
  return apiOk_({ list: rawList.map(mapPendaftarRow_) });
}

function handleGetKtaList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;

  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_KTA_Nasional', filter);
  if (session.role === 'anggota_divisi') {
    var ownedPendaftar = dbFind('Sheet_Pendaftar', null).filter(function(row) {
      return isPendaftarOwnedBySession_(row, session);
    });
    var ownedIds = {};
    ownedPendaftar.forEach(function(row) { ownedIds[String(row[COL_PENDAFTAR.ID] || '')] = true; });
    rawList = rawList.filter(function(row) { return ownedIds[String(row[COL_KTA_NASIONAL.PENDAFTAR_ID] || '')] === true; });
  }
  return apiOk_({ list: rawList.map(mapKtaRow_) });
}

function handleVerifyPendaftarSekretaris_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var pendaftarId = payload && (payload.pendaftar_id || payload.id);
  if (!pendaftarId) return apiErr_('VALIDATION', 'ID pendaftar wajib disertakan.');

  return withScriptLock_(function() {
    var pendaftarRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    if (!pendaftarRow) return apiErr_('NOT_FOUND', 'Data pendaftar tidak ditemukan.');

    var pendaftarWilayahId = String(pendaftarRow[COL_PENDAFTAR.WILAYAH_ID] || '');
    var tenantGuard = assertTenantRecordWriteAccess_(session, pendaftarWilayahId, 'Data pendaftar tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var isLolos = payload.is_lolos !== false;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var status = isLolos ? 'VERIFIED_SEKRETARIS' : 'REJECTED';

    var updateMap = {};
    updateMap[COL_PENDAFTAR.STATUS] = status;
    updateMap[COL_PENDAFTAR.VERIFIED_SEKRETARIS_AT] = nowStr;
    dbUpdate('Sheet_Pendaftar', COL_PENDAFTAR.ID, pendaftarId, updateMap);

    var updated = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    logAudit(session.userId, pendaftarRow[COL_PENDAFTAR.WILAYAH_ID], 'VERIFY_PENDAFTAR_SEKRETARIS', 'Pendaftar', pendaftarId, { status: status });
    return apiOk_({
      pendaftar: mapPendaftarRow_(updated),
      message: isLolos ? 'Berkas pendaftar lolos verifikasi Sekretaris, diajukan ke Ketua.' : 'Pendaftar ditolak.'
    });
  }, 10000);
}

function issueCanonicalNiaAndKta_(pendaftarRow, tingkatLisensi, ktaDriveUrl, actorUserId) {
  return withScriptLock_(function() {
    var pendaftarId = pendaftarRow[COL_PENDAFTAR.ID];
    var wilayahId = pendaftarRow[COL_PENDAFTAR.WILAYAH_ID] || 'DPW_JABO';
    var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
    var kodeWilayah;
    if (wilayahId === 'DPP_PUSAT') {
      kodeWilayah = 'PUSAT';
    } else {
      var rawKode = wilayahRow ? wilayahRow[COL_WILAYAH.KODE] : wilayahId;
      kodeWilayah = String(rawKode || 'JABO').replace(/^(DPW[_-]|DPP[_-])/i, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'PUSAT';
    }

    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var jktParts = getJakartaDateParts_(now);
    var tahunMasuk = jktParts.year;

    var expireDate = new Date(Date.UTC(jktParts.year + 5, jktParts.month - 1, jktParts.day, 12, 0, 0));
    var expireStr = Utilities.formatDate(expireDate, 'Asia/Jakarta', 'dd-MM-yyyy');
    var terbitStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');

    var seqNia = getNextSequence('NASIONAL', 'NIA_NASIONAL');
    var padNia = ('00000' + seqNia).slice(-5);
    var niaResmi = 'APII-' + kodeWilayah + '-' + tahunMasuk + '-' + padNia;

    var lisensi = tingkatLisensi || 'Tingkat 1 (Dai Muda)';

    var updateMap = {};
    updateMap[COL_PENDAFTAR.STATUS] = 'APPROVED';
    updateMap[COL_PENDAFTAR.APPROVED_KETUA_AT] = nowStr;
    updateMap[COL_PENDAFTAR.NIA_ASSIGNED] = niaResmi;
    dbUpdate('Sheet_Pendaftar', COL_PENDAFTAR.ID, pendaftarId, updateMap);

    dbInsert('Sheet_KTA_Nasional', [
      niaResmi,
      wilayahId,
      pendaftarId,
      pendaftarRow[COL_PENDAFTAR.NAMA],
      lisensi,
      terbitStr,
      expireStr,
      'Kode Etik APII v2026 (5 Butir)',
      ktaDriveUrl || '',
      'https://apologetislamindonesia.org/public/#/verifikasi?token=' + encodeURIComponent(niaResmi),
      'TRUE'
    ]);

    logAudit(actorUserId, wilayahId, 'APPROVE_ANGGOTA_KTA', 'KTA', niaResmi, {
      pendaftar_id: pendaftarId,
      nama: pendaftarRow[COL_PENDAFTAR.NAMA]
    });

    return {
      nia: niaResmi,
      terbitStr: terbitStr,
      expireStr: expireStr
    };
  }, 10000);
}

function handleApproveAnggotaKetua_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var pendaftarId = payload && (payload.pendaftar_id || payload.id);
  if (!pendaftarId) return apiErr_('VALIDATION', 'ID pendaftar wajib disertakan.');

  return withScriptLock_(function() {
    var pendaftarRow = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    if (!pendaftarRow) return apiErr_('NOT_FOUND', 'Data pendaftar tidak ditemukan.');

    var pendaftarWilayahId = String(pendaftarRow[COL_PENDAFTAR.WILAYAH_ID] || '');
    var tenantGuard = assertTenantRecordWriteAccess_(session, pendaftarWilayahId, 'Data pendaftar tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var pendStatus = String(pendaftarRow[COL_PENDAFTAR.STATUS] || '').toUpperCase();
    if (pendStatus === 'APPROVED' && pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED]) {
      var existingKta = dbFindOne('Sheet_KTA_Nasional', { nia: pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED] });
      return apiOk_({
        pendaftar: mapPendaftarRow_(pendaftarRow),
        kta: existingKta ? mapKtaRow_(existingKta) : null,
        nia: pendaftarRow[COL_PENDAFTAR.NIA_ASSIGNED],
        message: 'Anggota ini sudah disahkan sebelumnya.'
      });
    }
    if (pendStatus !== 'VERIFIED_SEKRETARIS') {
      return apiErr_('VALIDATION', 'Calon anggota wajib melewati verifikasi Sekretaris terlebih dahulu sebelum disahkan Ketua (Status saat ini: ' + pendStatus + ').');
    }

    var issued = issueCanonicalNiaAndKta_(pendaftarRow, payload.tingkat_lisensi, sanitizeSafeUrl_(payload.kta_drive_url), session.userId);
    var updatedPendaftar = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
    var createdKta = dbFindOne('Sheet_KTA_Nasional', { nia: issued.nia });

    return apiOk_({
      pendaftar: mapPendaftarRow_(updatedPendaftar),
      kta: createdKta ? mapKtaRow_(createdKta) : null,
      nia: issued.nia,
      masa_berlaku: '5 Tahun (s/d ' + issued.expireStr + ')',
      message: 'Anggota resmi telah disahkan Ketua. Kartu Tanda Anggota (KTA) Digital CR80 resmi aktif.'
    });
  }, 10000);
}


// ============================================================================
// BERKAS: InovasiDakwah.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - InovasiDakwah.gs
 * Backend Handlers untuk Rangkaian Fitur Inovasi Dakwah Unggulan
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function mapAdvokasiRow_(row) {
  return {
    id: row[COL_ADVOKASI.ID],
    wilayah_id: row[COL_ADVOKASI.WILAYAH_ID],
    tiket_no: row[COL_ADVOKASI.TIKET_NO],
    nama_dai: row[COL_ADVOKASI.NAMA_DAI],
    kontak: row[COL_ADVOKASI.KONTAK],
    lokasi: row[COL_ADVOKASI.LOKASI],
    kronologi: row[COL_ADVOKASI.KRONOLOGI],
    urgensi: row[COL_ADVOKASI.URGENSI],
    bukti_url: row[COL_ADVOKASI.BUKTI_URL] || '',
    status: row[COL_ADVOKASI.STATUS],
    catatan_lbh: row[COL_ADVOKASI.CATATAN_LBH] || '',
    updated_at: row[COL_ADVOKASI.UPDATED_AT] || ''
  };
}

function mapTabayyunRow_(row) {
  return {
    id: row[COL_TABAYYUN.ID],
    wilayah_id: row[COL_TABAYYUN.WILAYAH_ID],
    judul: row[COL_TABAYYUN.JUDUL],
    kategori_isu: row[COL_TABAYYUN.KATEGORI_ISU],
    klarifikasi: row[COL_TABAYYUN.KLARIFIKASI],
    sumber_rujukan: row[COL_TABAYYUN.SUMBER_RUJUKAN] || '',
    status: row[COL_TABAYYUN.STATUS],
    author: row[COL_TABAYYUN.AUTHOR] || '',
    created_at: row[COL_TABAYYUN.CREATED_AT] || '',
    updated_at: row[COL_TABAYYUN.UPDATED_AT] || ''
  };
}

function mapMuallafRow_(row) {
  return {
    id: row[COL_MUALLAF.ID],
    wilayah_id: row[COL_MUALLAF.WILAYAH_ID],
    reg_no: row[COL_MUALLAF.REG_NO],
    nama_asli: row[COL_MUALLAF.NAMA_ASLI],
    nama_hijrah: row[COL_MUALLAF.NAMA_HIJRAH],
    tgl_syahadat: row[COL_MUALLAF.TGL_SYAHADAT],
    pembimbing: row[COL_MUALLAF.PEMBIMBING],
    sertifikat_url: row[COL_MUALLAF.SERTIFIKAT_URL] || '',
    status_zakat: row[COL_MUALLAF.STATUS_ZAKAT],
    created_at: row[COL_MUALLAF.CREATED_AT] || '',
    status: row[COL_MUALLAF.STATUS] || 'APPROVED',
    hash_sha256: row[COL_MUALLAF.HASH_SHA256] || ''
  };
}

function mapAttendanceRow_(row) {
  return {
    id: row[COL_ATTENDANCE.ID],
    wilayah_id: row[COL_ATTENDANCE.WILAYAH_ID],
    event_nama: row[COL_ATTENDANCE.EVENT_NAMA],
    tanggal: row[COL_ATTENDANCE.TANGGAL],
    nia: row[COL_ATTENDANCE.NIA],
    nama_anggota: row[COL_ATTENDANCE.NAMA_ANGGOTA],
    scan_timestamp: row[COL_ATTENDANCE.SCAN_TIMESTAMP],
    verified_by: row[COL_ATTENDANCE.VERIFIED_BY]
  };
}

function mapConsultationRow_(row) {
  return {
    id: row[COL_CONSULTATIONS.ID],
    wilayah_id: row[COL_CONSULTATIONS.WILAYAH_ID] || 'DPP_PUSAT',
    tiket_no: row[COL_CONSULTATIONS.TIKET_NO],
    topik: row[COL_CONSULTATIONS.TOPIK],
    pertanyaan: row[COL_CONSULTATIONS.PERTANYAAN],
    jawaban: row[COL_CONSULTATIONS.JAWABAN] || '',
    status: row[COL_CONSULTATIONS.STATUS],
    created_at: row[COL_CONSULTATIONS.CREATED_AT] || '',
    answered_at: row[COL_CONSULTATIONS.ANSWERED_AT] || ''
  };
}

function mapMeetingRow_(row) {
  var items = [];
  try {
    items = row[COL_MEETINGS.ACTION_ITEMS_JSON] ? JSON.parse(row[COL_MEETINGS.ACTION_ITEMS_JSON]) : [];
  } catch (e) {
    items = [];
  }
  return {
    id: row[COL_MEETINGS.ID],
    wilayah_id: row[COL_MEETINGS.WILAYAH_ID],
    judul_rapat: row[COL_MEETINGS.JUDUL_RAPAT],
    tanggal: row[COL_MEETINGS.TANGGAL],
    notulen_text: row[COL_MEETINGS.NOTULEN_TEXT],
    action_items: items,
    dokumentasi_url: row[COL_MEETINGS.DOKUMENTASI_URL] || '',
    paraf_pimpinan: row[COL_MEETINGS.PARAF_PIMPINAN] || '',
    created_by: row[COL_MEETINGS.CREATED_BY] || ''
  };
}

// Modul Siaga Advokasi Da'i (LBH APII Crisis Intake)

function handleSubmitAdvokasiIntake_(payload) {
  if (!payload || !payload.kronologi) {
    return apiErr_('VALIDATION', 'Kronologi laporan advokasi wajib diisi.');
  }

  var wilayahId = payload.wilayah_id || 'DPP_PUSAT';
  var wilRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilRow || !isTrueFlag_(wilRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah laporan advokasi "' + wilayahId + '" tidak terdaftar atau tidak aktif.');
  }
  if (!getPublicPortalConfig_(wilayahId).show_advokasi) {
    return apiErr_('FEATURE_DISABLED', 'Layanan advokasi untuk wilayah ini sedang tidak tersedia.');
  }
  if (getPublicPortalConfig_(wilayahId).site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Penerimaan laporan publik wilayah ini sedang ditutup.');

  var buktiUrl = sanitizeSafeUrl_(payload.bukti_url || '');
  if (payload.bukti_base64) {
    var fName = payload.file_name || ('advokasi-' + new Date().getTime() + '.webp');
    var fMime = payload.mime_type || 'image/webp';
    var val = validateAndDecodeUpload_(payload.bukti_base64, fMime, fName, { category: '07_ADVOKASI_HUKUM' });
    if (!val.ok) return val;
    var savedFile = saveBase64FileToVault(wilayahId, '07_ADVOKASI_HUKUM', fName, payload.bukti_base64, val.mimeType, true, payload.nama_dai || 'CRISIS_INTAKE');
    if (!savedFile.ok) return savedFile;
    buktiUrl = savedFile.url;
  }

  return withScriptLock_(function() {
    var now = new Date();
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var tiketNo = 'LBH-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd') + '-' + uid.substring(0, 4);
    var id = 'ADV-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;

    dbInsert('Sheet_Advokasi', [
      id,
      wilayahId,
      tiketNo,
      payload.nama_dai || 'Anonim / Dai APII',
      payload.kontak || '',
      payload.lokasi || '',
      payload.kronologi || '',
      payload.urgensi || 'BIASA',
      buktiUrl,
      'MENUNGGU_DISPOSISI_LBH',
      '',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
    ]);

    var saved = dbFindOne('Sheet_Advokasi', { id: id });
    logAudit('CRISIS_INTAKE', wilayahId, 'SUBMIT_ADVOKASI', 'Advokasi', tiketNo, { urgensi: payload.urgensi || 'BIASA' });

    return apiOk_({
      advokasi: mapAdvokasiRow_(saved),
      message: 'Laporan krisis hukum berhasil diterima LBH APII. Tim advokasi segera menindaklanjuti.'
    });
  }, 10000);
}

function handleGetAdvokasiList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'pembina', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'hukum') {
    return apiErr_('DIVISION_FORBIDDEN', 'Daftar perkara advokasi hanya tersedia bagi Ketua Divisi Hukum.');
  }

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Advokasi', filter);
  return apiOk_({ list: rawList.map(mapAdvokasiRow_) });
}

function handleUpdateAdvokasiStatus_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'hukum') {
    return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Hukum & Advokasi yang berwenang memperbarui status perkara LBH.');
  }

  var id = payload && payload.id;
  if (!id) return apiErr_('VALIDATION', 'ID kasus advokasi wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Advokasi', { id: id });
    if (!row) return apiErr_('NOT_FOUND', 'Kasus advokasi tidak ditemukan.');

    var tenantGuard = assertExistingRecordTenantAccess_(session, row[COL_ADVOKASI.WILAYAH_ID], 'Kasus advokasi tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var status = payload.status || 'PENDAMPINGAN_BERJALAN';
    var catatanLbh = payload.catatan_lbh || '';
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var updateMap = {};
    updateMap[COL_ADVOKASI.STATUS] = status;
    updateMap[COL_ADVOKASI.CATATAN_LBH] = catatanLbh;
    updateMap[COL_ADVOKASI.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Advokasi', COL_ADVOKASI.ID, id, updateMap);

    var updated = dbFindOne('Sheet_Advokasi', { id: id });
    logAudit(session.userId, row[COL_ADVOKASI.WILAYAH_ID], 'UPDATE_ADVOKASI', 'Advokasi', id, { status: status });
    return apiOk_({
      advokasi: mapAdvokasiRow_(updated),
      message: 'Status pendampingan LBH APII berhasil diperbarui.'
    });
  }, 10000);
}

function handleGetTabayyunList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && ['humas', 'litbang', 'sosmed', 'hukum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) {
    return apiErr_('DIVISION_FORBIDDEN', 'Data Radar Tabayyun hanya tersedia bagi Divisi Humas, Litbang, Sosmed, atau Hukum.');
  }
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Tabayyun', filter);
  return apiOk_({ list: rawList.map(mapTabayyunRow_) });
}

function handleSaveTabayyun_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi') {
    var div = String(session.divisi || '').toLowerCase();
    if (['humas', 'litbang', 'sosmed', 'hukum'].indexOf(div) === -1) {
      return apiErr_('DIVISION_FORBIDDEN', 'Divisi Anda tidak berwenang merilis Radar Tabayyun.');
    }
  }

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var id = (payload && payload.id) || ('TBY-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 4).toUpperCase());

    var existing = dbFindOne('Sheet_Tabayyun', { id: id });
    if (existing) {
      var tenantGuard = assertExistingRecordTenantAccess_(session, existing[COL_TABAYYUN.WILAYAH_ID], 'Klarifikasi tidak ditemukan.');
      if (!tenantGuard.ok) return tenantGuard;

      var updateMap = {};
      if (payload.judul !== undefined) updateMap[COL_TABAYYUN.JUDUL] = payload.judul;
      if (payload.kategori_isu !== undefined) updateMap[COL_TABAYYUN.KATEGORI_ISU] = payload.kategori_isu;
      if (payload.klarifikasi !== undefined) updateMap[COL_TABAYYUN.KLARIFIKASI] = payload.klarifikasi;
      if (payload.sumber_rujukan !== undefined) updateMap[COL_TABAYYUN.SUMBER_RUJUKAN] = payload.sumber_rujukan;
      if (payload.status !== undefined) updateMap[COL_TABAYYUN.STATUS] = payload.status;
      updateMap[COL_TABAYYUN.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_Tabayyun', COL_TABAYYUN.ID, id, updateMap);
    } else {
      dbInsert('Sheet_Tabayyun', [
        id,
        wilayahId,
        (payload && payload.judul) || 'Klarifikasi Resmi APII',
        (payload && payload.kategori_isu) || 'Klarifikasi Isu Publik',
        (payload && payload.klarifikasi) || '',
        (payload && payload.sumber_rujukan) || '',
        (payload && payload.status) || 'TERVERIFIKASI',
        session.username,
        nowStr,
        nowStr
      ]);
    }

    var saved = dbFindOne('Sheet_Tabayyun', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_TABAYYUN', 'Tabayyun', id, { judul: payload && payload.judul });
    return apiOk_({
      tabayyun: mapTabayyunRow_(saved),
      message: 'Rilis Radar Tabayyun berhasil disimpan.'
    });
  }, 10000);
}

// Modul Muallaf Care & E-Sertifikat Ikrar Syahadat

function handleGetMuallafList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'ketua_divisi', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if ((session.role === 'ketua_divisi' || session.role === 'anggota_divisi') && String(session.divisi || '').toLowerCase() !== 'dakwah') {
    return apiErr_('DIVISION_FORBIDDEN', 'Data pembinaan Muallaf hanya tersedia bagi pengurus Divisi Dakwah.');
  }

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Muallaf', filter);
  return apiOk_({ list: rawList.map(mapMuallafRow_) });
}

function handleSaveMuallaf_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'dakwah') {
    return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Dakwah yang berwenang mencatat Muallaf binaan.');
  }

  var src = (payload && payload.muallaf) ? payload.muallaf : (payload || {});
  if (!src.nama_asli) {
    return apiErr_('VALIDATION', 'Nama asli muallaf wajib diisi.');
  }

  var wilGuard = assertAuthorizedWriteWilayah_(session, src.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var now = new Date();
    var seq = getNextSequence(wilayahId, 'MUALLAF_REG');
    var regNo = 'MLF-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyy') + '-' + ('000' + seq).slice(-4);
    var id = 'MLF-ID-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 4).toUpperCase();
    var nominalZakat = Number(src.nominal_zakat) || 0;
    var tglSyahadat = src.tgl_syahadat || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var pembimbing = src.pembimbing || session.username;
    var muallafStatus = src.status || 'APPROVED';
    var muallafHash = sha256Hex_(regNo + '|' + src.nama_asli + '|' + tglSyahadat + '|' + pembimbing);

    dbInsert('Sheet_Muallaf', [
      id,
      wilayahId,
      regNo,
      src.nama_asli,
      src.nama_hijrah || '-',
      tglSyahadat,
      pembimbing,
      sanitizeSafeUrl_(src.sertifikat_url || ''),
      src.status_zakat || (nominalZakat > 0 ? 'DIAJUKAN_BKK_ZAKAT' : 'MENUNGGU_PENYALURAN'),
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      muallafStatus,
      muallafHash
    ]);

    var zakatDraft = null;
    if (nominalZakat > 0) {
      var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
      var zakatDraftId = 'KEU-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
      dbInsert('Sheet_Keuangan', [
        zakatDraftId,
        wilayahId,
        'DRAFT-BKK-' + uid,
        'KELUAR',
        'ZAKAT',
        'Santunan Ashnaf Muallaf',
        nominalZakat,
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
        'Santunan Zakat Ashnaf Muallaf a.n. ' + (src.nama_hijrah || src.nama_asli) + ' (' + regNo + ')',
        '',
        'VERIFIKASI_BENDAHARA',
        '',
        '',
        '',
        Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
        session.username
      ]);
      var zakatRow = dbFindOne('Sheet_Keuangan', { id: zakatDraftId });
      if (zakatRow) zakatDraft = mapKeuanganRow_(zakatRow);
    }

    var saved = dbFindOne('Sheet_Muallaf', { id: id });
    logAudit(session.userId, wilayahId, 'REGISTER_MUALLAF', 'Muallaf', regNo, { zakat_draft_id: zakatDraft ? zakatDraft.id : null });

    return apiOk_({
      muallaf: mapMuallafRow_(saved),
      zakat_draft: zakatDraft,
      message: 'Data muallaf binaan & e-sertifikat syahadat berhasil diterbitkan.' + (zakatDraft ? ' Draf BKK Santunan Zakat otomatis dibuat.' : '')
    });
  }, 10000);
}

function handleUpdateMuallafProgress_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'dakwah') {
    return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Dakwah yang berwenang memperbarui pembinaan Muallaf.');
  }

  var targetId = payload && (payload.id || payload.reg_no);
  if (!targetId) return apiErr_('VALIDATION', 'ID atau nomor registrasi muallaf wajib disertakan.');

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Muallaf', { id: targetId });
    if (!row) row = dbFindOne('Sheet_Muallaf', { reg_no: targetId });
    if (!row) return apiErr_('NOT_FOUND', 'Data muallaf tidak ditemukan.');

    var tenantGuard = assertExistingRecordTenantAccess_(session, row[COL_MUALLAF.WILAYAH_ID], 'Data muallaf tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var updateMap = {};
    if (payload.status_zakat !== undefined) updateMap[COL_MUALLAF.STATUS_ZAKAT] = payload.status_zakat;
    if (payload.pembimbing !== undefined) updateMap[COL_MUALLAF.PEMBIMBING] = payload.pembimbing;
    if (payload.sertifikat_url !== undefined) updateMap[COL_MUALLAF.SERTIFIKAT_URL] = sanitizeSafeUrl_(payload.sertifikat_url);
    if (payload.status !== undefined) updateMap[COL_MUALLAF.STATUS] = payload.status;
    var nextPembimbing = payload.pembimbing !== undefined ? payload.pembimbing : row[COL_MUALLAF.PEMBIMBING];
    updateMap[COL_MUALLAF.HASH_SHA256] = sha256Hex_(row[COL_MUALLAF.REG_NO] + '|' + row[COL_MUALLAF.NAMA_ASLI] + '|' + row[COL_MUALLAF.TGL_SYAHADAT] + '|' + nextPembimbing);
    dbUpdate('Sheet_Muallaf', COL_MUALLAF.ID, row[COL_MUALLAF.ID], updateMap);

    var updated = dbFindOne('Sheet_Muallaf', { id: row[COL_MUALLAF.ID] });
    logAudit(session.userId, row[COL_MUALLAF.WILAYAH_ID], 'UPDATE_MUALLAF_PROGRESS', 'Muallaf', row[COL_MUALLAF.REG_NO], { status_zakat: payload.status_zakat });
    return apiOk_({
      muallaf: mapMuallafRow_(updated),
      message: 'Progres pembinaan & penyaluran muallaf berhasil diperbarui.'
    });
  }, 10000);
}

// Presensi Digital Acara Via Scan QR KTA

function handleGetAttendanceList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) {
    return apiErr_('DIVISION_FORBIDDEN', 'Daftar presensi hanya tersedia bagi Ketua Divisi Dakwah dan Umum.');
  }
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Attendance', filter);
  return apiOk_({ list: rawList.map(mapAttendanceRow_) });
}

function handleRecordEventAttendance_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var src = (payload && payload.attendance) ? payload.attendance : (payload || {});
  var nia = src.nia;
  if (!nia) return apiErr_('VALIDATION', 'NIA anggota wajib diisi.');

  var wilGuard = assertAuthorizedWriteWilayah_(session, src.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var eventNama = src.event_nama || 'Safari Dakwah APII';
    var now = new Date();
    var tglStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var scanTimeStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var ktaRow = dbFindOne('Sheet_KTA_Nasional', { nia: nia });
    var namaAnggota = ktaRow ? ktaRow[COL_KTA_NASIONAL.NAMA_LENGKAP] : (src.nama_anggota || 'Anggota Tamu');
    var isValid = false;
    if (ktaRow && isTrueFlag_(ktaRow[COL_KTA_NASIONAL.IS_ACTIVE])) {
      var expDate = parseDateString_(ktaRow[COL_KTA_NASIONAL.TGL_KEDALUWARSA]);
      isValid = !expDate || isNaN(expDate.getTime()) || expDate.getTime() >= now.getTime() - 86400000;
    }

    var dupAtt = dbFind('Sheet_Attendance', { wilayah_id: wilayahId, nia: nia, tanggal: tglStr });
    for (var da = 0; da < dupAtt.length; da++) {
      if (String(dupAtt[da][COL_ATTENDANCE.EVENT_NAMA] || '').trim().toLowerCase() === String(eventNama).trim().toLowerCase()) {
        return apiOk_({
          attendance: mapAttendanceRow_(dupAtt[da]),
          is_valid_kta: isValid,
          duplicate: true,
          message: 'Presensi ' + namaAnggota + ' (' + nia + ') sudah tercatat untuk acara ini hari ini.'
        });
      }
    }

    var id = 'ATT-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    dbInsert('Sheet_Attendance', [
      id,
      wilayahId,
      eventNama,
      tglStr,
      nia,
      namaAnggota,
      scanTimeStr,
      session.username
    ]);

    var saved = dbFindOne('Sheet_Attendance', { id: id });
    logAudit(session.userId, wilayahId, 'SCAN_ATTENDANCE', 'Attendance', nia, { event: eventNama, is_valid_kta: isValid });
    return apiOk_({
      attendance: mapAttendanceRow_(saved),
      is_valid_kta: isValid,
      message: 'Presensi digital berhasil dicatat: ' + namaAnggota + ' (' + nia + ')'
    });
  }, 10000);
}

// Pelacak Aset & Logistik Dakwah (Asset QR Tracker)

function mapAssetLoanRow_(row) {
  return {
    id: row[COL_ASSET_LOANS.ID],
    wilayah_id: row[COL_ASSET_LOANS.WILAYAH_ID],
    aset_id: row[COL_ASSET_LOANS.ASET_ID],
    divisi_peminjam: row[COL_ASSET_LOANS.DIVISI_PEMINJAM],
    penanggung_jawab: row[COL_ASSET_LOANS.PENANGGUNG_JAWAB],
    tgl_pinjam: row[COL_ASSET_LOANS.TGL_PINJAM],
    tgl_kembali_rencana: row[COL_ASSET_LOANS.TGL_KEMBALI_RENCANA],
    tgl_kembali_aktual: row[COL_ASSET_LOANS.TGL_KEMBALI_AKTUAL],
    status: row[COL_ASSET_LOANS.STATUS]
  };
}

function handleGetAssetsList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Assets', filter);
  var rawLoans = dbFind('Sheet_Asset_Loans', filter);
  var loans = rawLoans.map(mapAssetLoanRow_);

  var loansByAset = {};
  for (var i = 0; i < loans.length; i++) {
    var ln = loans[i];
    var key = String(ln.aset_id || '');
    if (!loansByAset[key]) loansByAset[key] = [];
    loansByAset[key].push(ln);
  }

  var list = rawList.map(function(row) {
    var asetId = row[COL_ASSETS.ID];
    var kodeAset = row[COL_ASSETS.KODE_ASET];
    var history = (loansByAset[asetId] || []).concat(loansByAset[kodeAset] || []);
    var activeLoan = null;
    for (var h = 0; h < history.length; h++) {
      if (history[h].status === 'DIPINJAM') {
        activeLoan = history[h];
        break;
      }
    }
    var latestLoan = activeLoan || (history.length > 0 ? history[history.length - 1] : null);
    return {
      id: asetId,
      wilayah_id: row[COL_ASSETS.WILAYAH_ID],
      kode_aset: kodeAset,
      nama_barang: row[COL_ASSETS.NAMA_BARANG],
      kategori: row[COL_ASSETS.KATEGORI],
      kondisi: row[COL_ASSETS.KONDISI],
      lokasi_simpan: row[COL_ASSETS.LOKASI_SIMPAN],
      qr_url: row[COL_ASSETS.QR_URL] || '',
      created_at: row[COL_ASSETS.CREATED_AT] || '',
      loan_status: activeLoan ? 'DIPINJAM' : (latestLoan ? latestLoan.status : 'TERSEDIA'),
      current_loan: activeLoan || latestLoan,
      loan_history: history
    };
  });

  return apiOk_({ list: list, loans: loans });
}

function handleSaveAssetLoan_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (!payload || !payload.aset_id) {
    return apiErr_('VALIDATION', 'ID aset wajib diisi.');
  }

  var wilGuard = assertAuthorizedWriteWilayah_(session, payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var reqAsetId = String(payload.aset_id);
    var assetRow = dbFindOne('Sheet_Assets', { id: reqAsetId }) || dbFindOne('Sheet_Assets', { kode_aset: reqAsetId });
    if (!assetRow) return apiErr_('NOT_FOUND', 'Aset logistik tidak ditemukan.');
    var assetTenantGuard = assertExistingRecordTenantAccess_(session, assetRow[COL_ASSETS.WILAYAH_ID], 'Aset logistik tidak ditemukan.');
    if (!assetTenantGuard.ok) return assetTenantGuard;
    var candidateIds = [reqAsetId];
    if (assetRow) {
      if (candidateIds.indexOf(String(assetRow[COL_ASSETS.ID])) === -1) candidateIds.push(String(assetRow[COL_ASSETS.ID]));
      if (candidateIds.indexOf(String(assetRow[COL_ASSETS.KODE_ASET])) === -1) candidateIds.push(String(assetRow[COL_ASSETS.KODE_ASET]));
    }
    var existingLoans = dbFind('Sheet_Asset_Loans', null);
    for (var i = 0; i < existingLoans.length; i++) {
      if (existingLoans[i][COL_ASSET_LOANS.STATUS] === 'DIPINJAM' && candidateIds.indexOf(String(existingLoans[i][COL_ASSET_LOANS.ASET_ID])) !== -1) {
        return apiErr_('VALIDATION', 'Aset logistik ini sedang berstatus DIPINJAM dan belum dikembalikan.');
      }
    }

    var now = new Date();
    var id = 'LOAN-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Asset_Loans', [
      id,
      wilayahId,
      assetRow[COL_ASSETS.ID],
      payload.divisi_peminjam || session.divisi || 'dakwah',
      payload.penanggung_jawab || session.username,
      payload.tgl_pinjam || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      payload.tgl_kembali_rencana || '',
      '',
      'DIPINJAM'
    ]);

    var saved = dbFindOne('Sheet_Asset_Loans', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_ASSET_LOAN', 'AssetLoan', id, { aset_id: payload.aset_id });
    return apiOk_({
      loan: mapAssetLoanRow_(saved),
      message: 'Peminjaman logistik dakwah berhasil dicatat.'
    });
  }, 10000);
}

function handleReturnAssetLoan_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var loanId = payload && (payload.loan_id || payload.id);
  var asetId = payload && payload.aset_id;
  if (!loanId && !asetId) {
    return apiErr_('VALIDATION', 'ID peminjaman atau ID aset wajib diisi.');
  }

  return withScriptLock_(function() {
    var loanRow = loanId ? dbFindOne('Sheet_Asset_Loans', { id: loanId }) : null;

    if (!loanRow && asetId) {
      var candidateAsetIds = [String(asetId)];
      var byKode = dbFindOne('Sheet_Assets', { kode_aset: String(asetId) });
      if (byKode && candidateAsetIds.indexOf(String(byKode[COL_ASSETS.ID])) === -1) {
        candidateAsetIds.push(String(byKode[COL_ASSETS.ID]));
      }
      var byAstId = dbFindOne('Sheet_Assets', { id: String(asetId) });
      if (byAstId && candidateAsetIds.indexOf(String(byAstId[COL_ASSETS.KODE_ASET])) === -1) {
        candidateAsetIds.push(String(byAstId[COL_ASSETS.KODE_ASET]));
      }

      var allLoans = dbFind('Sheet_Asset_Loans', null);
      for (var i = 0; i < allLoans.length; i++) {
        var row = allLoans[i];
        if (row[COL_ASSET_LOANS.STATUS] === 'DIPINJAM' && candidateAsetIds.indexOf(String(row[COL_ASSET_LOANS.ASET_ID])) !== -1) {
          loanRow = row;
          break;
        }
      }
    }

    if (!loanRow) {
      return apiErr_('NOT_FOUND', 'Data peminjaman aktif tidak ditemukan.');
    }

    var loanWilayah = loanRow[COL_ASSET_LOANS.WILAYAH_ID] || 'DPP_PUSAT';
    var tenantGuard = assertExistingRecordTenantAccess_(session, loanWilayah, 'Data peminjaman aktif tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var actualLoanId = loanRow[COL_ASSET_LOANS.ID];
    var tglKembaliAktual = (payload && payload.tgl_kembali_aktual) || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy');

    var updateMap = {};
    updateMap[COL_ASSET_LOANS.STATUS] = 'DIKEMBALIKAN';
    updateMap[COL_ASSET_LOANS.TGL_KEMBALI_AKTUAL] = tglKembaliAktual;
    dbUpdate('Sheet_Asset_Loans', COL_ASSET_LOANS.ID, actualLoanId, updateMap);

    var saved = dbFindOne('Sheet_Asset_Loans', { id: actualLoanId });
    logAudit(session.userId, loanWilayah, 'RETURN_ASSET_LOAN', 'AssetLoan', actualLoanId, {
      aset_id: loanRow[COL_ASSET_LOANS.ASET_ID],
      tgl_kembali_aktual: tglKembaliAktual
    });

    return apiOk_({
      loan: mapAssetLoanRow_(saved),
      message: 'Pengembalian aset logistik dakwah berhasil dicatat.'
    });
  }, 10000);
}

// Maktabah Apologetika & Bank Dalil Da'i

function handleSearchKnowledgeBase_(session, payload) {
  var query = ((payload && payload.query) || '').toLowerCase();
  var kategori = (payload && payload.kategori) || '';

  var rawList = dbFind('Sheet_Knowledge_Base', null);
  var filtered = rawList.filter(function(row) {
    var matchCat = !kategori || row[COL_KNOWLEDGE_BASE.KATEGORI] === kategori;
    var rowText = (row[COL_KNOWLEDGE_BASE.TOPIK] + ' ' + row[COL_KNOWLEDGE_BASE.DALIL_TEXT] + ' ' + row[COL_KNOWLEDGE_BASE.KATA_KUNCI]).toLowerCase();
    var matchQuery = !query || rowText.indexOf(query) !== -1;
    return matchCat && matchQuery;
  });

  var list = filtered.map(function(row) {
    return {
      id: row[COL_KNOWLEDGE_BASE.ID],
      kategori: row[COL_KNOWLEDGE_BASE.KATEGORI],
      topik: row[COL_KNOWLEDGE_BASE.TOPIK],
      dalil_text: row[COL_KNOWLEDGE_BASE.DALIL_TEXT],
      sumber_referensi: row[COL_KNOWLEDGE_BASE.SUMBER_REFERENSI],
      kata_kunci: row[COL_KNOWLEDGE_BASE.KATA_KUNCI],
      curated_by: row[COL_KNOWLEDGE_BASE.CURATED_BY] || '',
      updated_at: row[COL_KNOWLEDGE_BASE.UPDATED_AT] || ''
    };
  });

  return apiOk_({ list: list });
}

// Kanal Konsultasi Aqidah Rahasia (Anonymous Inquiry Desk)

function handleSubmitConsultation_(payload) {
  if (!payload || !payload.pertanyaan) {
    return apiErr_('VALIDATION', 'Pertanyaan konsultasi wajib diisi.');
  }
  var wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim();
  var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });
  if (!wilayahRow || !isTrueFlag_(wilayahRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('VALIDATION', 'Wilayah tujuan konsultasi tidak terdaftar atau tidak aktif.');
  }
  if (!getPublicPortalConfig_(wilayahId).show_konsultasi) {
    return apiErr_('FEATURE_DISABLED', 'Layanan konsultasi untuk wilayah ini sedang tidak tersedia.');
  }
  if (getPublicPortalConfig_(wilayahId).site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Penerimaan konsultasi publik wilayah ini sedang ditutup.');

  return withScriptLock_(function() {
    var now = new Date();
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var tiketNo = 'TKT-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd') + '-' + uid.substring(0, 4);
    var secretToken = Utilities.getUuid().substring(0, 8).toUpperCase();
    var tokenHash = sha256Hex_(secretToken + ':APII_CONSULT');
    var id = 'CNS-' + now.getTime() + '-' + uid;

    dbInsert('Sheet_Consultations', [
      id,
      tokenHash,
      tiketNo,
      payload.topik || 'Kajian Kristologi & Perbandingan Agama',
      payload.pertanyaan || '',
      '',
      'MENUNGGU_JAWABAN',
      Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'),
      '',
      wilayahId
    ]);

    var saved = dbFindOne('Sheet_Consultations', { id: id });
    return apiOk_({
      consultation: mapConsultationRow_(saved),
      secret_token: secretToken,
      message: 'Pertanyaan konsultasi aqidah rahasia berhasil dikirim. Simpan Nomor Tiket dan Kunci Rahasia Anda untuk mengecek jawaban privat dari Dewan Pakar.'
    });
  }, 10000);
}

function handleCheckConsultation_(ticketNo, secretToken) {
  if (!ticketNo || !secretToken) {
    return apiErr_('VALIDATION', 'Nomor tiket dan kunci rahasia wajib diisi.');
  }
  var row = dbFindOne('Sheet_Consultations', { tiket_no: ticketNo });
  if (!row) {
    return apiErr_('NOT_FOUND', 'Tiket konsultasi tidak ditemukan.');
  }

  var tokenHash = sha256Hex_(secretToken + ':APII_CONSULT');
  if (row[COL_CONSULTATIONS.TOKEN_HASH] !== tokenHash) {
    return apiErr_('VALIDATION', 'Kunci rahasia tiket tidak cocok.');
  }
  if (!getPublicPortalConfig_(row[COL_CONSULTATIONS.WILAYAH_ID] || 'DPP_PUSAT').show_konsultasi) {
    return apiErr_('FEATURE_DISABLED', 'Layanan konsultasi wilayah ini sedang tidak tersedia.');
  }

  return apiOk_(mapConsultationRow_(row));
}

function handleGetConsultationsList_(session, payload) {
  var allowedRead = ['superadmin', 'ketua', 'ketua_divisi', 'pembina', 'pengawas'];
  if (allowedRead.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Anda tidak memiliki akses ke Meja Konsultasi Aqidah.');
  }
  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId);
  if (!wilGuard.ok) return wilGuard;
  if (session.role === 'ketua_divisi') {
    var div = String(session.divisi || '').toLowerCase();
    if (div !== 'litbang' && div !== 'dakwah') {
      return apiErr_('DIVISION_FORBIDDEN', 'Meja Konsultasi Aqidah khusus untuk Divisi Litbang atau Dakwah.');
    }
  }

  var rawList;
  if (wilGuard.wilayah_id === 'ALL') {
    rawList = dbFind('Sheet_Consultations', null, 200);
  } else if (wilGuard.wilayah_id === 'DPP_PUSAT') {
    rawList = dbFind('Sheet_Consultations', null).filter(function(row) {
      return !row[COL_CONSULTATIONS.WILAYAH_ID] || String(row[COL_CONSULTATIONS.WILAYAH_ID]) === 'DPP_PUSAT';
    }).slice(0, 200);
  } else {
    rawList = dbFind('Sheet_Consultations', { wilayah_id: wilGuard.wilayah_id }, 200);
  }
  return apiOk_({ list: rawList.map(mapConsultationRow_) });
}

function handleAnswerConsultation_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  if (session.role === 'ketua_divisi') {
    var div = String(session.divisi || '').toLowerCase();
    if (div !== 'litbang' && div !== 'dakwah') {
      return apiErr_('DIVISION_FORBIDDEN', 'Hanya Dewan Pakar Litbang/Dakwah atau Ketua yang berwenang menjawab konsultasi.');
    }
  }

  var targetId = payload && (payload.id || payload.tiket_no);
  if (!targetId || !(payload && payload.jawaban)) {
    return apiErr_('VALIDATION', 'ID/Nomor tiket dan jawaban wajib diisi.');
  }

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Consultations', { id: targetId });
    if (!row) row = dbFindOne('Sheet_Consultations', { tiket_no: targetId });
    if (!row) {
      return apiErr_('NOT_FOUND', 'Tiket konsultasi tidak ditemukan.');
    }
    var consultationWilayahId = row[COL_CONSULTATIONS.WILAYAH_ID] || 'DPP_PUSAT';
    var tenantGuard = assertExistingRecordTenantAccess_(session, consultationWilayahId, 'Tiket konsultasi tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var updateMap = {};
    updateMap[COL_CONSULTATIONS.JAWABAN] = payload.jawaban;
    updateMap[COL_CONSULTATIONS.STATUS] = 'TERJAWAB';
    updateMap[COL_CONSULTATIONS.ANSWERED_AT] = nowStr;
    dbUpdate('Sheet_Consultations', COL_CONSULTATIONS.ID, row[COL_CONSULTATIONS.ID], updateMap);

    var updated = dbFindOne('Sheet_Consultations', { id: row[COL_CONSULTATIONS.ID] });
    logAudit(session.userId, consultationWilayahId, 'ANSWER_CONSULTATION', 'Consultation', row[COL_CONSULTATIONS.TIKET_NO], {});
    return apiOk_({
      consultation: mapConsultationRow_(updated),
      message: 'Jawaban konsultasi rahasia telah disimpan dan dapat diakses penanya melalui tiket.'
    });
  }, 10000);
}

// Risalah Musyawarah Digital (Digital Plenary Ledger)

function handleGetMeetingsList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_Meetings', filter);
  return apiOk_({ list: rawList.map(mapMeetingRow_) });
}

function handleSaveMeetingPlenary_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris']);
  if (!roleGuard.ok) return roleGuard;

  var src = (payload && payload.meeting) ? payload.meeting : (payload || {});
  var wilGuard = assertAuthorizedWriteWilayah_(session, src.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var now = new Date();
    var id = 'MTG-' + now.getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    dbInsert('Sheet_Meetings', [
      id,
      wilayahId,
      src.judul_rapat || 'Rapat Pleno BPH APII',
      src.tanggal || Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy'),
      src.notulen_text || '',
      JSON.stringify(src.action_items || []),
      src.dokumentasi_url || '',
      '',
      session.username
    ]);

    var saved = dbFindOne('Sheet_Meetings', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_MEETING', 'Meetings', id, { judul: src.judul_rapat });
    return apiOk_({
      meeting: mapMeetingRow_(saved),
      message: 'Risalah musyawarah pleno berhasil didokumentasikan.'
    });
  }, 10000);
}

function handleParafMeetingPlenary_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua']);
  if (!roleGuard.ok) return roleGuard;

  var meetingId = payload && (payload.id || payload.meeting_id);
  if (!meetingId) {
    return apiErr_('VALIDATION', 'ID risalah rapat wajib disertakan.');
  }

  return withScriptLock_(function() {
    var row = dbFindOne('Sheet_Meetings', { id: meetingId });
    if (!row) {
      return apiErr_('NOT_FOUND', 'Risalah rapat tidak ditemukan.');
    }

    var wilayahId = row[COL_MEETINGS.WILAYAH_ID] || 'DPP_PUSAT';
    var tenantGuard = assertExistingRecordTenantAccess_(session, wilayahId, 'Risalah rapat tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var parafText = String((payload && payload.paraf_ketua) || session.fullname || session.username || 'Ketua').trim();
    var updateMap = {};
    updateMap[COL_MEETINGS.PARAF_PIMPINAN] = parafText;
    dbUpdate('Sheet_Meetings', COL_MEETINGS.ID, meetingId, updateMap);

    var updated = dbFindOne('Sheet_Meetings', { id: meetingId });
    logAudit(session.userId, wilayahId, 'PARAF_MEETING_PLENARY', 'Meetings', meetingId, {
      paraf_ketua: parafText
    });

    return apiOk_({
      meeting: mapMeetingRow_(updated),
      message: 'Paraf eksekutif Ketua pada Risalah Rapat Pleno berhasil disimpan.'
    });
  }, 10000);
}


// ============================================================================
// BERKAS: NotificationDispatcher.gs
// ============================================================================

/**
 * SIAP APII v3.3.1 Enterprise - NotificationDispatcher.gs
 * Smart WhatsApp Handover & Request Relay, Notifikasi Internal & Siaran Grup Komunitas
 * 
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

/**
 * Format Nomor Telepon ke Standar Internasional E.164 Indonesia (+628...)
 */
function formatE164(phoneStr) {
  var clean = (phoneStr || '').replace(/[^\d+]/g, '');
  if (clean.indexOf('+62') === 0) return clean;
  if (clean.indexOf('62') === 0) return '+' + clean;
  if (clean.indexOf('08') === 0) return '+628' + clean.substring(2);
  return clean;
}

/**
 * Generator Naskah Berita WhatsApp Handover & Request Relay (Internal Antar-Pengurus)
 */
function buildWhatsAppHandoverMsg(tipe, payload) {
  if (tipe === 'DRAF_SURAT_SELESAI') {
    var kodeSurat = payload.nomorSurat || payload.suratId || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*ESTAFET PERSURATAN DINAS*\n' +
      'Kode Dokumen: ' + kodeSurat + '\n' +
      'Perihal: ' + (payload.perihal || 'Surat Dinas') + '\n' +
      'Konseptor: Sekretaris (' + (payload.sekretaris || 'Sekretariat') + ')\n' +
      'Tanggal: ' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy') + '\n\n' +
      'Tindakan: Mohon Ketua menelaah dan mengesahkan naskah dinas kode ' + kodeSurat + ' pada menu Persuratan.\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'DISPOSISI_TERBIT') {
    var kodeDisposisi = payload.disposisiId || payload.suratMasukId || payload.noAgenda || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*INSTRUKSI DISPOSISI PIMPINAN*\n' +
      'Kode Disposisi: ' + kodeDisposisi + '\n' +
      'No. Agenda: ' + (payload.noAgenda || '-') + '\n' +
      'Asal Surat: ' + (payload.asalSurat || '-') + '\n' +
      'Divisi Dituju: ' + (payload.divisiTujuan || '').toUpperCase() + '\n' +
      'Instruksi Ketua: ' + (payload.instruksi || '-') + '\n' +
      'Batas Waktu: ' + (payload.batasWaktu || 'Segera') + '\n\n' +
      'Tindakan: Mohon Ketua Divisi menindaklanjuti dan mengunggah laporan hasil pada menu Disposisi (kode ' + kodeDisposisi + ').\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'KAS_VERIFIKASI_KETUM') {
    var kodeKas = payload.noVoucher || payload.keuanganId || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*PERMOHONAN PENCAIRAN KAS (TAHAP 2)*\n' +
      'No. Voucher: ' + kodeKas + '\n' +
      'Nominal: Rp ' + (payload.nominal || '0') + '\n' +
      'Pos Kantong: ' + (payload.kantongSyariah || '-') + '\n' +
      'Keperluan: ' + (payload.keperluan || '-') + '\n' +
      'Status: Telah diperiksa oleh Bendahara.\n\n' +
      'Tindakan: Mohon Ketua mengesahkan pencairan dana untuk voucher ' + kodeKas + ' pada menu Kas Syariah.\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'PENDAFTAR_BARU_INTERNAL') {
    var kodeDaftar = payload.pendaftarId || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*PEMBERITAHUAN PENDAFTAR ANGGOTA BARU*\n' +
      'ID Pendaftar: ' + kodeDaftar + '\n' +
      'Nama: ' + (payload.nama || '-') + '\n' +
      'Wilayah Minat: ' + (payload.wilayah || '-') + '\n' +
      'Waktu Daftar: ' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm') + ' WIB\n\n' +
      'Tindakan: Mohon Sekretaris memeriksa berkas pendaftar ' + kodeDaftar + ' pada menu Keanggotaan.\n\n' +
      '(Catatan: Notifikasi internal khusus pengurus)';
  }

  if (tipe === 'ADVOKASI_MASUK' || tipe === 'ESKALASI_DPW_KE_DPP') {
    var kodeEskalasi = payload.disposisiId || payload.id || payload.tiketNo || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*ESKALASI LAPORAN WILAYAH KE DPP PUSAT*\n' +
      'Kode Perkara: ' + kodeEskalasi + '\n' +
      'Asal Wilayah: ' + (payload.wilayah || '-') + '\n' +
      'Entitas / Tiket: ' + (payload.title || payload.tiketNo || '-') + '\n' +
      'Alasan Eskalasi: ' + (payload.alasan || '-') + '\n\n' +
      'Tindakan: Mohon Pimpinan DPP menindaklanjuti berkas ' + kodeEskalasi + ' pada menu Surat Masuk dan Disposisi.\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'INSTRUKSI_DPP_KE_DPW') {
    var kodeInstruksi = payload.disposisiId || payload.suratMasukId || payload.noAgenda || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*INSTRUKSI RESMI DPP PUSAT KE WILAYAH*\n' +
      'Kode Instruksi: ' + kodeInstruksi + '\n' +
      'Wilayah Tujuan: ' + (payload.wilayahTujuan || '-') + '\n' +
      'Perihal: ' + (payload.perihal || '-') + '\n' +
      'No. Agenda: ' + (payload.noAgenda || '-') + '\n\n' +
      'Tindakan: Mohon Pimpinan DPW menindaklanjuti pada menu Surat Masuk dan Disposisi (kode ' + kodeInstruksi + ').\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'BROADCAST_AGENDA_KOMUNITAS') {
    var kodeAgenda = payload.agendaId || payload.id || '';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n' +
      '*AGENDA DAKWAH DAN KAJIAN ILMIAH*\n\n' +
      (kodeAgenda ? ('Kode Agenda: ' + kodeAgenda + '\n') : '') +
      'Judul Kajian: ' + (payload.judul || '-') + '\n' +
      'Pemateri: ' + (payload.pemateri || 'Dewan Pakar APII') + '\n' +
      'Hari / Tanggal: ' + (payload.tanggal || '-') + '\n' +
      'Waktu: ' + (payload.waktu || 'Ba\'da Isya s/d Selesai') + '\n' +
      'Tempat / Lokasi: ' + (payload.lokasi || '-') + '\n' +
      'Sifat: Terbuka untuk Umum / Gratis\n\n' +
      'Silakan catat jadwal kajian ini dan bagikan kepada jamaah.\n\n' +
      'Barakallahu fiikum.';
  }

  return 'Bismillah. Laporan SIAP APII: ' + JSON.stringify(payload);
}

/**
 * Pembangkit URI wa.me Siap Klik
 */
function createWhatsAppClickUri(phoneStr, messageText) {
  var cleanPhone = formatE164(phoneStr).replace('+', '');
  return 'https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(messageText);
}



// ============================================================================
// BERKAS: DriveVault.gs
// ============================================================================

/**
 * SIAP APII v3.3.0 Enterprise - DriveVault.gs
 * Manajemen Struktur Google Drive Vault 3-Tingkat Terisolasi, Validasi Upload Base64 & Pemantauan Kuota
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var VAULT_CATEGORIES = [
  '01_SURAT_KELUAR',
  '02_SURAT_MASUK',
  '03_BUKTI_KAS',
  '04_LPJ_DIVISI',
  '05_BERKAS_KTA',
  '06_ASSET_CMS',
  '07_ADVOKASI_HUKUM',
  '08_MUALLAF_CARE',
  '09_ASET_LOGISTIK',
  '10_RISALAH_RAPAT'
];

// Kategori sensitif wajib PRIVATE (UU PDP)
var PRIVATE_VAULT_CATEGORIES = [
  '02_SURAT_MASUK',
  '03_BUKTI_KAS',
  '04_LPJ_DIVISI',
  '05_BERKAS_KTA',
  '07_ADVOKASI_HUKUM',
  '08_MUALLAF_CARE',
  '10_RISALAH_RAPAT'
];

var ALLOWED_UPLOAD_MIMES = [
  'image/webp',
  'image/jpeg',
  'image/png',
  'application/pdf'
];

function getRootVaultFolder_() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('APII_ROOT_VAULT_ID');

  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      Logger.log('Folder ID lama tidak valid, membuat folder root baru...');
    }
  }

  return withScriptLock_(function() {
    var existingId = props.getProperty('APII_ROOT_VAULT_ID');
    if (existingId) {
      try {
        return DriveApp.getFolderById(existingId);
      } catch (e2) {}
    }
    var root = DriveApp.createFolder('VAULT_SIAP_APII_OFFICIAL');
    props.setProperty('APII_ROOT_VAULT_ID', root.getId());
    return root;
  }, 5000);
}

function getTenantFolder_(wilayahId) {
  var root = getRootVaultFolder_();
  var folderName = wilayahId || 'DPP_PUSAT';

  var folders = root.getFoldersByName(folderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return withScriptLock_(function() {
    var recheck = root.getFoldersByName(folderName);
    if (recheck.hasNext()) return recheck.next();
    return root.createFolder(folderName);
  }, 5000);
}

function getCategoryFolder_(wilayahId, categoryName) {
  var tenantFolder = getTenantFolder_(wilayahId);
  var folders = tenantFolder.getFoldersByName(categoryName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return withScriptLock_(function() {
    var recheck = tenantFolder.getFoldersByName(categoryName);
    if (recheck.hasNext()) return recheck.next();
    return tenantFolder.createFolder(categoryName);
  }, 5000);
}

function normalizeUploadMime_(mimeType, base64Data) {
  var raw = String(base64Data || '').trim();
  var dataUriMatch = raw.match(/^data:([^;]+);base64,/i);
  var inferred = dataUriMatch ? String(dataUriMatch[1]).trim().toLowerCase() : '';
  var declared = String(mimeType || '').trim().toLowerCase();
  var chosen = declared || inferred;
  if (chosen === 'image/jpg') chosen = 'image/jpeg';
  if (inferred && declared && inferred !== chosen && !(inferred === 'image/jpg' && chosen === 'image/jpeg')) {
    return { conflict: true, mime: chosen };
  }
  return { conflict: false, mime: chosen };
}

function sanitizeFileName_(rawName, fallbackName) {
  var cleaned = String(rawName || '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[/\\:*?"<>|]/g, '_')
    .replace(/\.{2,}/g, '.')
    .trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallbackName || 'dokumen';
  }
  return cleaned.length > 180 ? cleaned.substring(0, 180) : cleaned;
}

function verifyMagicBytes_(decodedBytes, mimeType) {
  if (!decodedBytes || decodedBytes.length < 4) return false;
  function u(idx) {
    var v = decodedBytes[idx];
    return v < 0 ? v + 256 : v;
  }
  if (mimeType === 'application/pdf') {
    return u(0) === 0x25 && u(1) === 0x50 && u(2) === 0x44 && u(3) === 0x46 && (decodedBytes.length >= 5 ? u(4) === 0x2D : true);
  }
  if (mimeType === 'image/jpeg') {
    return u(0) === 0xFF && u(1) === 0xD8 && u(2) === 0xFF;
  }
  if (mimeType === 'image/png') {
    return decodedBytes.length >= 8 &&
      u(0) === 0x89 && u(1) === 0x50 && u(2) === 0x4E && u(3) === 0x47 &&
      u(4) === 0x0D && u(5) === 0x0A && u(6) === 0x1A && u(7) === 0x0A;
  }
  if (mimeType === 'image/webp') {
    return decodedBytes.length >= 12 &&
      u(0) === 0x52 && u(1) === 0x49 && u(2) === 0x46 && u(3) === 0x46 &&
      u(8) === 0x57 && u(9) === 0x45 && u(10) === 0x42 && u(11) === 0x50;
  }
  return false;
}

function validateAndDecodeUpload_(base64Data, mimeType, fileName, options) {
  var opts = options || {};
  var raw = String(base64Data || '').trim();
  if (!raw) {
    return apiErr_('VALIDATION', 'Data berkas base64 wajib disertakan.');
  }

  var mimeCheck = normalizeUploadMime_(mimeType, raw);
  if (mimeCheck.conflict) {
    return apiErr_('VALIDATION', 'Tipe MIME deklarasi tidak sesuai dengan isi data URI berkas.');
  }
  var mime = mimeCheck.mime;
  if (ALLOWED_UPLOAD_MIMES.indexOf(mime) === -1) {
    return apiErr_('VALIDATION', 'Tipe berkas "' + (mime || 'kosong') + '" tidak diizinkan. Hanya image/webp, image/jpeg, image/png, dan application/pdf yang diterima.');
  }

  var cleanBase64 = raw.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return apiErr_('VALIDATION', 'Format string base64 berkas tidak valid.');
  }

  var decoded = Utilities.base64Decode(cleanBase64);
  if (!decoded || decoded.length === 0) {
    return apiErr_('VALIDATION', 'Isi berkas kosong.');
  }
  if (!verifyMagicBytes_(decoded, mime)) {
    return apiErr_('VALIDATION', 'Signature biner berkas (magic bytes) tidak cocok dengan tipe MIME "' + mime + '".');
  }

  var byteSize = decoded.length;
  var lowerName = String(fileName || '').toLowerCase();
  var isKtp = Boolean(opts.isKtp) || (opts.category === '05_BERKAS_KTA' && lowerName.indexOf('ktp') !== -1);

  if (mime === 'application/pdf') {
    if (isKtp) {
      return apiErr_('VALIDATION', 'Berkas KTP wajib berupa gambar (WebP/JPEG/PNG), bukan PDF.');
    }
    if (byteSize > 5 * 1024 * 1024) {
      return apiErr_('VALIDATION', 'Ukuran berkas PDF melebihi batas maksimal 5 MB (' + byteSize + ' bytes).');
    }
  } else if (isKtp) {
    if (byteSize >= 200 * 1024) {
      return apiErr_('VALIDATION', 'Ukuran foto KTP harus kurang dari 200 KB (' + byteSize + ' bytes). Silakan kompres gambar terlebih dahulu.');
    }
  } else {
    if (byteSize >= 500 * 1024) {
      return apiErr_('VALIDATION', 'Ukuran foto harus kurang dari 500 KB (' + byteSize + ' bytes). Silakan kompres gambar terlebih dahulu.');
    }
  }

  return {
    ok: true,
    decoded: decoded,
    mimeType: mime,
    size: byteSize
  };
}

var DRIVE_VAULT_LIMIT_BYTES = 15 * 1024 * 1024 * 1024;
var DRIVE_VAULT_LIMIT_MB = 15360;
var DRIVE_VAULT_LIMIT_GB = 15;

function saveBase64FileToVault(wilayahId, categoryName, fileName, base64Data, mimeType, forcePrivate, uploadedBy) {
  try {
    if (VAULT_CATEGORIES.indexOf(categoryName) === -1) {
      return apiErr_('VALIDATION', 'Kategori Drive Vault "' + categoryName + '" tidak valid.');
    }
    var targetWilayah = wilayahId || 'DPP_PUSAT';
    var folder = getCategoryFolder_(targetWilayah, categoryName);
    var safeFileName = sanitizeFileName_(fileName, 'dokumen-' + new Date().getTime());
    var cleanBase64 = String(base64Data || '').replace(/^data:[^;]+;base64,/i, '');
    var decoded = Utilities.base64Decode(cleanBase64);
    var blob = Utilities.newBlob(decoded, mimeType || 'application/octet-stream', safeFileName);

    var file = folder.createFile(blob);
    var isPrivate = Boolean(forcePrivate) || PRIVATE_VAULT_CATEGORIES.indexOf(categoryName) !== -1;

    if (isPrivate) {
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    } else {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }

    var accessStr = isPrivate ? 'PRIVATE' : 'ANYONE_WITH_LINK';
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var uploader = uploadedBy || 'SYSTEM';
    var fileSize = Number(file.getSize()) || decoded.length;
    var resolvedMime = file.getMimeType() || mimeType || 'application/octet-stream';

    try {
      dbInsert('Sheet_Vault_Files', [
        'VLT-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase(),
        file.getId(),
        targetWilayah,
        categoryName,
        file.getName(),
        resolvedMime,
        fileSize,
        accessStr,
        file.getUrl(),
        uploader,
        nowStr
      ]);
    } catch (sheetErr) {
      Logger.log('Sheet_Vault_Files sync warning: ' + sheetErr.message);
    }

    return {
      ok: true,
      fileId: file.getId(),
      name: file.getName(),
      category: categoryName,
      folder: categoryName,
      mimeType: resolvedMime,
      size: fileSize,
      sizeBytes: fileSize,
      access: accessStr,
      url: file.getUrl(),
      downloadUrl: file.getDownloadUrl(),
      uploadedBy: uploader,
      uploadedAt: nowStr
    };
  } catch (err) {
    Logger.log('saveBase64FileToVault Error: ' + err.message);
    return apiErr_('VALIDATION', err.message);
  }
}

function extractDriveFileId_(idOrUrl) {
  var raw = String(idOrUrl || '').trim();
  if (!raw) return '';
  if (raw.indexOf('vault://') === 0) return raw.substring(8);
  var mLocal = raw.match(/\/local-drive\/(?:file|download)\/([^/?#]+)/);
  if (mLocal) return mLocal[1];
  var mGoogle = raw.match(/\/file\/d\/([^/?#]+)/);
  if (mGoogle) return mGoogle[1];
  var mQuery = raw.match(/[?&]id=([^&]+)/);
  if (mQuery) return mQuery[1];
  return raw;
}

function resolveDriveFileContext_(file) {
  var category = '';
  var wilayahId = '';
  var inVault = false;
  try {
    var rootVault = getRootVaultFolder_();
    var rootId = rootVault ? rootVault.getId() : '';
    if (typeof file.getParents === 'function') {
      var parents = file.getParents();
      if (parents && parents.hasNext()) {
        var catFolder = parents.next();
        category = catFolder.getName();
        if (typeof catFolder.getParents === 'function') {
          var grandParents = catFolder.getParents();
          if (grandParents && grandParents.hasNext()) {
            var tenantFolder = grandParents.next();
            wilayahId = tenantFolder.getName();
            if (typeof tenantFolder.getParents === 'function') {
              var vaultParents = tenantFolder.getParents();
              while (vaultParents && vaultParents.hasNext()) {
                var vp = vaultParents.next();
                if (rootId && vp.getId() === rootId) {
                  inVault = true;
                  break;
                }
              }
            }
          }
        }
      }
    }
  } catch (e) {
    Logger.log('resolveDriveFileContext_ warning: ' + e.message);
  }
  return { category: category, wilayah_id: wilayahId, in_vault: inVault };
}

function getVaultMetadataByFileId_() {
  var map = {};
  try {
    var rows = dbFind('Sheet_Vault_Files', null);
    for (var i = 0; i < rows.length; i++) {
      var fid = String(rows[i][COL_VAULT_FILES.FILE_ID] || '').trim();
      if (fid) {
        map[fid] = {
          uploaded_by: rows[i][COL_VAULT_FILES.UPLOADED_BY] || '',
          uploaded_at: rows[i][COL_VAULT_FILES.UPLOADED_AT] || ''
        };
      }
    }
  } catch (e) {
    Logger.log('getVaultMetadataByFileId_ error: ' + e.message);
  }
  return map;
}

function resolveDriveTenantIds_(wilayahId) {
  if (wilayahId && wilayahId !== 'ALL') {
    return [wilayahId];
  }
  var ids = ['DPP_PUSAT'];
  try {
    var wRows = dbFind('Sheet_Wilayah', null);
    for (var i = 0; i < wRows.length; i++) {
      var id = String(wRows[i][COL_WILAYAH.ID] || '').trim();
      if (id && ids.indexOf(id) === -1) ids.push(id);
    }
  } catch (e) {
    Logger.log('resolveDriveTenantIds_ error: ' + e.message);
  }
  return ids;
}

function computeDriveVaultState_(wilayahId, filterCategory, session) {
  var tenantIds = resolveDriveTenantIds_(wilayahId);
  var metaMap = getVaultMetadataByFileId_();
  var allFiles = [];
  var folderStats = {};
  for (var c = 0; c < VAULT_CATEGORIES.length; c++) {
    folderStats[VAULT_CATEGORIES[c]] = { folder: VAULT_CATEGORIES[c], category: VAULT_CATEGORIES[c], file_count: 0, used_bytes: 0 };
  }

  var totalBytes = 0;
  var seenFileIds = {};

  for (var t = 0; t < tenantIds.length; t++) {
    var wId = tenantIds[t];
    for (var i = 0; i < VAULT_CATEGORIES.length; i++) {
      var cat = VAULT_CATEGORIES[i];
      try {
        var folder = getCategoryFolder_(wId, cat);
        var iter = folder.getFiles();
        while (iter.hasNext()) {
          var f = iter.next();
          if (typeof f.isTrashed === 'function' && f.isTrashed()) continue;
          var fid = f.getId();
          if (seenFileIds[fid]) continue;
          seenFileIds[fid] = true;

          var isPrivate = PRIVATE_VAULT_CATEGORIES.indexOf(cat) !== -1;
          var sizeBytes = Number(f.getSize()) || 0;
          var sheetMeta = metaMap[fid] || {};
          var dateCreatedStr = Utilities.formatDate(f.getDateCreated(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
          var uploadedAt = sheetMeta.uploaded_at || dateCreatedStr;
          var uploadedBy = sheetMeta.uploaded_by || 'Sistem / Pengurus';

          var fileItem = {
            id: fid,
            file_id: fid,
            wilayah_id: wId,
            name: f.getName(),
            category: cat,
            folder: cat,
            mime_type: f.getMimeType(),
            size: sizeBytes,
            size_bytes: sizeBytes,
            uploaded_by: uploadedBy,
            uploaded_at: uploadedAt,
            created_at: uploadedAt,
            url: f.getUrl(),
            access: isPrivate ? 'PRIVATE' : 'ANYONE_WITH_LINK'
          };
          if (!session || isVaultFileMetadataAccessible_(fileItem, session)) {
            totalBytes += sizeBytes;
            folderStats[cat].file_count++;
            folderStats[cat].used_bytes += sizeBytes;
            allFiles.push(fileItem);
          }
        }
      } catch (e) {
        Logger.log('computeDriveVaultState_ category error [' + wId + '/' + cat + ']: ' + e.message);
      }
    }
  }

  var folders = VAULT_CATEGORIES.map(function(catName) {
    return folderStats[catName];
  });
  var folderCounts = {};
  for (var k = 0; k < folders.length; k++) {
    folderCounts[folders[k].folder] = folders[k].file_count;
  }

  var filteredFiles = filterCategory
    ? allFiles.filter(function(item) { return item.folder === filterCategory; })
    : allFiles;

  var usedMb = Number((totalBytes / (1024 * 1024)).toFixed(4));
  var usedGb = Number((totalBytes / (1024 * 1024 * 1024)).toFixed(6));
  var pct = Math.min(100, Number(((totalBytes / DRIVE_VAULT_LIMIT_BYTES) * 100).toFixed(2)));

  var quota = {
    used_bytes: totalBytes,
    used_mb: usedMb,
    used_gb: usedGb,
    limit_bytes: DRIVE_VAULT_LIMIT_BYTES,
    limit_mb: DRIVE_VAULT_LIMIT_MB,
    limit_gb: DRIVE_VAULT_LIMIT_GB,
    pct: pct,
    total_files: allFiles.length,
    recycle_bin_retention_days: 30
  };

  return {
    wilayah_id: wilayahId || 'DPP_PUSAT',
    categories: VAULT_CATEGORIES.slice(),
    folders: folders,
    folder_counts: folderCounts,
    quota: quota,
    files: filteredFiles
  };
}

function handleListDriveFiles_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  var category = payload && payload.category ? String(payload.category) : '';
  if (category && VAULT_CATEGORIES.indexOf(category) === -1) {
    return apiErr_('VALIDATION', 'Kategori folder Drive Vault tidak dikenali.');
  }

  var state = computeDriveVaultState_(wilayahId, category, session);
  return apiOk_({
    wilayah_id: state.wilayah_id,
    categories: state.categories,
    folders: state.folders,
    folder_counts: state.folder_counts,
    quota: state.quota,
    files: state.files
  });
}

function handleGetDriveVaultSummary_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var state = computeDriveVaultState_(wilayahId, '', session);

  return apiOk_({
    wilayah_id: state.wilayah_id,
    categories: state.categories,
    folders: state.folders,
    folder_counts: state.folder_counts,
    quota: state.quota,
    files: state.files,
    used_bytes: state.quota.used_bytes,
    used_mb: state.quota.used_mb,
    used_gb: state.quota.used_gb,
    limit_mb: state.quota.limit_mb,
    limit_gb: state.quota.limit_gb,
    pct: state.quota.pct,
    total_files: state.quota.total_files
  });
}

/**
 * Pustaka media CMS hanya menampilkan gambar publik milik wilayah yang dipilih.
 * Dokumen privat dan berkas pada folder Vault lain tidak pernah dikembalikan.
 */
function handleGetCmsMediaLibrary_(session, payload) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (!isSuperadmin && !isHumasEditor) {
    return apiErr_('FORBIDDEN_ROLE', 'Pustaka media situs hanya tersedia bagi Superadmin dan Ketua Divisi Humas.');
  }
  var requested = payload && payload.wilayah_id ? String(payload.wilayah_id) : String(session.wilayahId || 'DPP_PUSAT');
  if (requested.toUpperCase() === 'ALL') return apiErr_('VALIDATION', 'Pilih satu wilayah untuk membuka pustaka media.');
  var guard = assertAuthorizedWilayah_(session, requested);
  if (!guard.ok) return guard;
  var wilayahId = String(guard.wilayah_id || requested);
  var rows = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
  var settingRows = dbFind('Sheet_Settings', { wilayah_id: wilayahId }) || [];
  var moduleSettings = settingRows.filter(function(row) { return ['PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT'].indexOf(String(row[COL_SETTINGS.KEY] || '').toUpperCase()) !== -1; });
  var editorialRows = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }) || [];
  var files = [];
  for (var i = 0; i < rows.length && files.length < 200; i++) {
    var row = rows[i];
    var category = String(row[COL_VAULT_FILES.FOLDER] || '');
    var mime = String(row[COL_VAULT_FILES.MIME_TYPE] || '').toLowerCase();
    var access = String(row[COL_VAULT_FILES.ACCESS] || '').toUpperCase();
    var fileId = String(row[COL_VAULT_FILES.FILE_ID] || '').trim();
    if (category !== '06_ASSET_CMS' || access !== 'ANYONE_WITH_LINK' || !/^image\/(?:jpeg|png|webp)$/.test(mime) || !fileId) continue;
    var usages = [];
    moduleSettings.forEach(function(settingRow) {
      var layout = null;
      try { layout = JSON.parse(String(settingRow[COL_SETTINGS.VALUE] || '')); } catch (_e) { layout = null; }
      var settingKey = String(settingRow[COL_SETTINGS.KEY] || '').toUpperCase();
      if (settingKey.indexOf('PUBLIC_BRANDING') === 0 && String(settingRow[COL_SETTINGS.VALUE] || '').indexOf(fileId) !== -1) {
        usages.push({ type: settingKey === 'PUBLIC_BRANDING_DRAFT' ? 'draf branding' : 'branding' });
        return;
      }
      var modules = Array.isArray(layout) ? layout : (layout && Array.isArray(layout.modules) ? layout.modules : []);
      modules.forEach(function(module) {
        if (!module || typeof module !== 'object') return;
        var moduleId = String(module.id || 'modul');
        if (String(module.image_url || '').indexOf(fileId) !== -1) usages.push({ type: String(settingRow[COL_SETTINGS.KEY]).toUpperCase() === 'PUBLIC_MODULE_LAYOUT_DRAFT' ? 'draf modul' : 'modul aktif', module_id: moduleId });
        (Array.isArray(module.items) ? module.items : []).forEach(function(item, itemIndex) {
          if (item && [item.media_url, item.image_url].some(function(url) { return String(url || '').indexOf(fileId) !== -1; })) usages.push({ type: String(settingRow[COL_SETTINGS.KEY]).toUpperCase() === 'PUBLIC_MODULE_LAYOUT_DRAFT' ? 'draf modul' : 'modul aktif', module_id: moduleId, item_index: itemIndex + 1 });
        });
      });
    });
    editorialRows.forEach(function(editorial) {
      if (String(editorial[COL_EDITORIAL_HISTORY.KONTEN] || '').indexOf(fileId) !== -1) usages.push({ type: 'konten editorial', content_id: String(editorial[COL_EDITORIAL_HISTORY.ID] || ''), title: String(editorial[COL_EDITORIAL_HISTORY.JUDUL] || '') });
    });
    files.push({
      file_id: fileId,
      wilayah_id: wilayahId,
      name: String(row[COL_VAULT_FILES.NAME] || 'Media CMS'),
      mime_type: mime,
      size_bytes: Number(row[COL_VAULT_FILES.SIZE_BYTES]) || 0,
      uploaded_by: String(row[COL_VAULT_FILES.UPLOADED_BY] || ''),
      uploaded_at: String(row[COL_VAULT_FILES.UPLOADED_AT] || ''),
      url: 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fileId),
      usage_count: usages.length,
      usages: usages.slice(0, 40)
    });
  }
  files.sort(function(a, b) { return String(b.uploaded_at).localeCompare(String(a.uploaded_at)); });
  return apiOk_({ wilayah_id: wilayahId, files: files });
}

function publicReferenceIssueKey_(wilayahId, issueType, targetRef) {
  return sha256Hex_(String(wilayahId) + '|' + String(issueType) + '|' + String(targetRef)).substring(0, 64).toUpperCase();
}

function scanPublicReferenceHealth_(wilayahId) {
  var issues = [];
  var manualChecks = [];
  var seen = {};
  var knownRoutes = { '#/': true, '#/beranda': true, '#/tentang': true, '#/profil': true, '#/warta': true, '#/agenda': true, '#/infaq': true, '#/daftar': true, '#/konsultasi': true, '#/advokasi': true, '#/verifikasi': true, '#/kontak': true, '#/privasi': true };
  var vaultRows = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
  var vaultById = {};
  vaultRows.forEach(function(row) {
    if (String(row[COL_VAULT_FILES.FOLDER] || '') !== '06_ASSET_CMS') return;
    vaultById[String(row[COL_VAULT_FILES.FILE_ID] || '')] = row;
  });
  function addIssue(type, target, title, location, fix) {
    var cleanTarget = String(target || '').substring(0, 1000);
    var key = type + '|' + cleanTarget;
    if (seen[key]) return;
    seen[key] = true;
    issues.push({ issue_key: publicReferenceIssueKey_(wilayahId, type, cleanTarget), issue_type: type, target_ref: cleanTarget, title: String(title || '').substring(0, 200), location: String(location || '').substring(0, 240), fix_hint: String(fix || '').substring(0, 300) });
  }
  function inspectUrl(rawUrl, title, location) {
    var value = String(rawUrl || '').trim().replace(/[),.;]+$/, '');
    if (!value) return;
    if (/^#\//.test(value)) {
      var route = value.split('?')[0];
      if (!knownRoutes[route]) addIssue('BROKEN_INTERNAL_ROUTE', route, title || 'Rute internal tidak dikenal', location, 'Pilih rute yang tersedia di situs publik lalu periksa kembali.');
      return;
    }
    if (/^(?:javascript|data|vbscript):/i.test(value) || /^(?:https?:)?\/\//i.test(value) && !/^https:\/\//i.test(value)) {
      addIssue('UNSAFE_URL', value, title || 'URL tidak aman', location, 'Ganti dengan tautan HTTPS tepercaya atau rute internal situs.');
      return;
    }
    if (/^https:\/\//i.test(value)) {
      var driveMatch = value.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/i) || value.match(/[?&]id=([A-Za-z0-9_-]{10,})/i);
      if (driveMatch) {
        var fileId = driveMatch[1];
        var vault = vaultById[fileId];
        if (!vault) addIssue('MEDIA_REFERENCE_MISSING', value, title || 'Referensi aset tidak tercatat', location, 'Unggah ulang aset ke pustaka media tenant atau ganti URL dengan aset yang tersedia.');
        else if (String(vault[COL_VAULT_FILES.ACCESS] || '').toUpperCase() !== 'ANYONE_WITH_LINK') addIssue('MEDIA_NOT_PUBLIC', value, title || 'Aset tidak dapat dibaca publik', location, 'Pastikan akses aset publik sesuai kebijakan sebelum menerbitkan ulang.');
        else {
          try {
            if (!DriveApp.getFileById(fileId).getName()) throw new Error('empty file');
          } catch (_driveError) {
            addIssue('MEDIA_FILE_MISSING', value, title || 'Berkas Drive tidak ditemukan', location, 'Pulihkan berkas atau ganti dengan media yang tersedia di pustaka tenant.');
          }
        }
      } else {
        var host = value.match(/^https:\/\/([^/?#]+)/i);
        manualChecks.push({ url: value.substring(0, 1000), host: host ? host[1].toLowerCase() : '', title: String(title || '').substring(0, 200), location: String(location || '').substring(0, 240), reason: 'Tautan eksternal tidak diperiksa dari server; verifikasi tujuan dan pengalihannya secara manual.' });
      }
      return;
    }
    if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+(?:\?[A-Za-z0-9._~!$&'()*+,;=:@%/?-]*)?$/.test(value) && !/(^|\/)\.\.(?:\/|$)/.test(value)) {
      var localPath = value.replace(/^\//, '').split('?')[0];
      if (localPath && localPath.replace(/^\.\//, '') !== 'logo_apii.png') {
        // Tenant content can use local routes only; filesystem paths are not fetched by GAS.
        addIssue('LOCAL_ASSET_NEEDS_REVIEW', value, title || 'Aset lokal perlu diperiksa', location, 'Pastikan berkas ada pada paket publik dan tidak memakai path privat workspace.');
      }
    }
  }
  function inspectValue(value, title, location) {
    if (typeof value !== 'string' || !value) return;
    var urls = value.match(/https?:\/\/[^\s"'<>]+|#\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\?[^\s"'<>]*)?|(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+/g) || [];
    var attributes = value.match(/(?:href|src)\s*=\s*["'][^"']+["']/gi) || [];
    attributes.forEach(function(attribute) {
      var match = attribute.match(/=["']([^"']+)["']/);
      if (match && /^(?:javascript|data|vbscript):/i.test(match[1])) urls.push(match[1]);
    });
    urls.forEach(function(url) { inspectUrl(url, title, location); });
  }

  var settingsRows = dbFind('Sheet_Settings', { wilayah_id: wilayahId }) || [];
  settingsRows.forEach(function(row) {
    var key = String(row[COL_SETTINGS.KEY] || '').toUpperCase();
    if (['PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT', 'PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT'].indexOf(key) === -1) return;
    var parsed = null;
    try { parsed = JSON.parse(String(row[COL_SETTINGS.VALUE] || '')); } catch (_e) { return; }
    inspectValue(String(row[COL_SETTINGS.VALUE] || ''), 'Media atau tautan identitas/modul', key);
    var modules = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.modules) ? parsed.modules : []);
    modules.forEach(function(module, index) {
      if (!module || typeof module !== 'object') return;
      inspectUrl(module.route, module.title || module.id || 'Rute modul', key + ' · modul ' + (module.id || index + 1));
      inspectValue(module.image_url, module.title || module.id || 'Gambar modul', key + ' · modul ' + (module.id || index + 1));
      (Array.isArray(module.items) ? module.items : []).forEach(function(item, itemIndex) {
        if (!item || typeof item !== 'object') return;
        inspectValue(item.media_url || item.image_url, item.title || 'Gambar item modul', key + ' · modul ' + (module.id || index + 1) + ' item ' + (itemIndex + 1));
      });
    });
  });
  (dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }) || []).forEach(function(row) {
    var title = String(row[COL_EDITORIAL_HISTORY.JUDUL] || 'Konten tanpa judul');
    var status = String(row[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED').toUpperCase();
    inspectValue(String(row[COL_EDITORIAL_HISTORY.KONTEN] || ''), title, 'Editorial ' + status + ' · ' + String(row[COL_EDITORIAL_HISTORY.ID] || ''));
  });
  return { issues: issues.slice(0, 200), manual_checks: manualChecks.slice(0, 100) };
}

function assertPublicHealthAccess_(session, requestedWilayah) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  var isHumas = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (String(session.role || '') !== 'superadmin' && !isHumas) return apiErr_('FORBIDDEN_ROLE', 'Audit tautan publik hanya tersedia bagi Superadmin dan Ketua Divisi Humas.');
  return assertAuthorizedWilayah_(session, requestedWilayah || session.wilayahId || 'DPP_PUSAT');
}

function handleAuditPublicReferences_(session, payload) {
  var requested = String(payload && payload.wilayah_id || session && session.wilayahId || 'DPP_PUSAT');
  var guard = assertPublicHealthAccess_(session, requested);
  if (!guard.ok) return guard;
  var wilayahId = String(guard.wilayah_id || requested);
  var scan = scanPublicReferenceHealth_(wilayahId);
  var tasks = dbFind('Sheet_PublicHealthTasks', { wilayah_id: wilayahId }) || [];
  var activeKeys = {};
  scan.issues.forEach(function(issue) { activeKeys[issue.issue_key] = true; });
  var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  tasks.forEach(function(task) {
    if (String(task[COL_PUBLIC_HEALTH_TASKS.STATUS] || '').toUpperCase() === 'RESOLVED') return;
    var update = { checked_at: now };
    if (!activeKeys[String(task[COL_PUBLIC_HEALTH_TASKS.ISSUE_KEY] || '')]) {
      update.status = 'RESOLVED';
      update.resolution_note = String(task[COL_PUBLIC_HEALTH_TASKS.RESOLUTION_NOTE] || '') || 'Referensi tidak lagi ditemukan saat pemeriksaan ulang.';
    }
    dbUpdate('Sheet_PublicHealthTasks', COL_PUBLIC_HEALTH_TASKS.ID, task[COL_PUBLIC_HEALTH_TASKS.ID], update);
  });
  var refreshedTasks = dbFind('Sheet_PublicHealthTasks', { wilayah_id: wilayahId }) || [];
  return apiOk_({ wilayah_id: wilayahId, checked_at: now, issues: scan.issues, manual_checks: scan.manual_checks, tasks: refreshedTasks.map(function(row) { return { id: row[COL_PUBLIC_HEALTH_TASKS.ID], issue_key: row[COL_PUBLIC_HEALTH_TASKS.ISSUE_KEY], issue_type: row[COL_PUBLIC_HEALTH_TASKS.ISSUE_TYPE], target_ref: row[COL_PUBLIC_HEALTH_TASKS.TARGET_REF], title: row[COL_PUBLIC_HEALTH_TASKS.TITLE], status: row[COL_PUBLIC_HEALTH_TASKS.STATUS], owner: row[COL_PUBLIC_HEALTH_TASKS.OWNER], checked_at: row[COL_PUBLIC_HEALTH_TASKS.CHECKED_AT], resolution_note: row[COL_PUBLIC_HEALTH_TASKS.RESOLUTION_NOTE] }; }) });
}

function handleSavePublicHealthTask_(session, payload) {
  payload = payload || {};
  var requested = String(payload.wilayah_id || session && session.wilayahId || 'DPP_PUSAT');
  var guard = assertPublicHealthAccess_(session, requested);
  if (!guard.ok) return guard;
  var wilayahId = String(guard.wilayah_id || requested);
  var issueKey = String(payload.issue_key || '').trim().toUpperCase();
  var issueType = String(payload.issue_type || '').trim().toUpperCase();
  var allowedTypes = ['BROKEN_INTERNAL_ROUTE', 'UNSAFE_URL', 'MEDIA_REFERENCE_MISSING', 'MEDIA_NOT_PUBLIC', 'MEDIA_FILE_MISSING', 'LOCAL_ASSET_NEEDS_REVIEW'];
  var targetRef = String(payload.target_ref || '').trim();
  var title = String(payload.title || '').replace(/[<>]/g, '').trim().substring(0, 200);
  var owner = String(payload.owner || '').trim();
  if (!/^[A-F0-9]{64}$/.test(issueKey) || allowedTypes.indexOf(issueType) === -1 || !targetRef || targetRef.length > 1000 || !title || !owner) return apiErr_('VALIDATION', 'Temuan, judul, dan pengurus penanggung jawab yang valid wajib dipilih.');
  var serverIssue = scanPublicReferenceHealth_(wilayahId).issues.filter(function(issue) { return issue.issue_key === issueKey; })[0];
  if (!serverIssue || serverIssue.issue_type !== issueType || serverIssue.target_ref !== targetRef) return apiErr_('VALIDATION', 'Temuan tidak lagi muncul pada audit tenant. Jalankan audit ulang sebelum membuat tugas.');
  var ownerRow = dbFindOne('Sheet_Users', { username: owner, wilayah_id: wilayahId });
  if (!ownerRow || !isTrueFlag_(ownerRow[COL_USERS.IS_ACTIVE])) return apiErr_('VALIDATION', 'Penanggung jawab harus pengurus aktif pada wilayah yang sama.');
  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_PublicHealthTasks', { issue_key: issueKey, wilayah_id: wilayahId });
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    if (existing && String(existing[COL_PUBLIC_HEALTH_TASKS.STATUS] || '').toUpperCase() !== 'RESOLVED') return apiErr_('DUPLICATE_TASK', 'Temuan ini sudah memiliki tugas tindak lanjut.');
    var id = existing ? existing[COL_PUBLIC_HEALTH_TASKS.ID] : ('PHT-' + Utilities.getUuid());
    var values = { issue_type: issueType, target_ref: targetRef, title: title, status: 'OPEN', owner: owner, updated_at: now, checked_at: now, resolution_note: '', updated_by: session.username };
    if (existing) dbUpdate('Sheet_PublicHealthTasks', COL_PUBLIC_HEALTH_TASKS.ID, id, values);
    else dbInsert('Sheet_PublicHealthTasks', [id, wilayahId, issueKey, issueType, targetRef, title, 'OPEN', owner, now, now, now, '', session.username]);
    logAudit(session.userId, wilayahId, existing ? 'REOPEN_PUBLIC_HEALTH_TASK' : 'CREATE_PUBLIC_HEALTH_TASK', 'PublicHealthTask', id, { issue_type: issueType, owner: owner });
    return apiOk_({ task: { id: id, wilayah_id: wilayahId, issue_key: issueKey, issue_type: issueType, target_ref: targetRef, title: title, status: 'OPEN', owner: owner }, message: 'Tugas kesehatan tautan publik ditetapkan kepada pengurus aktif wilayah.' });
  }, 10000);
}

function handleUpdatePublicHealthTask_(session, payload) {
  payload = payload || {};
  var taskId = String(payload.task_id || '').trim();
  var scopeGuard = assertPublicHealthAccess_(session, session && session.wilayahId || 'DPP_PUSAT');
  if (!scopeGuard.ok) return scopeGuard;
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var task = dbFindOne('Sheet_PublicHealthTasks', { id: taskId });
  if (!task || (!isSuperadmin && String(task[COL_PUBLIC_HEALTH_TASKS.WILAYAH_ID] || '') !== String(scopeGuard.wilayah_id || ''))) {
    return apiErr_('NOT_FOUND', 'Tugas pemeriksaan tautan publik tidak ditemukan.');
  }
  var status = String(payload.status || '').trim().toUpperCase();
  if (['OPEN', 'IN_PROGRESS'].indexOf(status) === -1) return apiErr_('VALIDATION', 'Status tugas hanya dapat diubah menjadi OPEN atau IN_PROGRESS. Tugas selesai ditetapkan melalui pemeriksaan ulang.');
  var owner = String(payload.owner || task[COL_PUBLIC_HEALTH_TASKS.OWNER] || '').trim();
  var ownerRow = dbFindOne('Sheet_Users', { username: owner, wilayah_id: task[COL_PUBLIC_HEALTH_TASKS.WILAYAH_ID] });
  if (!ownerRow || !isTrueFlag_(ownerRow[COL_USERS.IS_ACTIVE])) return apiErr_('VALIDATION', 'Penanggung jawab harus pengurus aktif pada wilayah yang sama.');
  return withScriptLock_(function() {
    var current = dbFindOne('Sheet_PublicHealthTasks', { id: taskId });
    if (!current) return apiErr_('NOT_FOUND', 'Tugas pemeriksaan tautan publik tidak ditemukan.');
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    dbUpdate('Sheet_PublicHealthTasks', COL_PUBLIC_HEALTH_TASKS.ID, taskId, { status: status, owner: owner, updated_at: now, updated_by: session.username });
    logAudit(session.userId, task[COL_PUBLIC_HEALTH_TASKS.WILAYAH_ID], 'UPDATE_PUBLIC_HEALTH_TASK', 'PublicHealthTask', taskId, { status: status, owner: owner });
    return apiOk_({ task_id: taskId, status: status, owner: owner, message: 'Tugas diperbarui. Jalankan audit ulang setelah perbaikan untuk memastikan tautan pulih.' });
  }, 10000);
}

function getCmsTenantSettingDescriptor_(row) {
  var storedKey = String(row && row[COL_SETTINGS.KEY] || '');
  var rowWilayah = String(row && row[COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
  var match = storedKey.match(/^TENANT:([^:]+):(.+)$/i);
  return {
    stored_key: storedKey,
    row_wilayah_id: rowWilayah,
    wilayah_id: match ? String(match[1]).toUpperCase() : rowWilayah,
    setting_key: match ? String(match[2]).toUpperCase() : storedKey.toUpperCase(),
    scope_mismatch: Boolean(match && String(match[1]).toUpperCase() !== rowWilayah.toUpperCase())
  };
}

function handleReplaceCmsMediaReferences_(session, payload) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (!isSuperadmin && !isHumasEditor) return apiErr_('FORBIDDEN_ROLE', 'Penggantian aset CMS hanya tersedia bagi Superadmin dan Ketua Divisi Humas.');
  var wilayahId = String(payload && payload.wilayah_id || session.wilayahId || 'DPP_PUSAT');
  var tenantGuard = assertAuthorizedWilayah_(session, wilayahId);
  if (!tenantGuard.ok) return tenantGuard;
  wilayahId = String(tenantGuard.wilayah_id || wilayahId);
  var sourceId = String(payload && payload.source_file_id || '').trim();
  var targetId = String(payload && payload.target_file_id || '').trim();
  if (!/^[A-Za-z0-9_-]{8,200}$/.test(sourceId) || !/^[A-Za-z0-9_-]{8,200}$/.test(targetId) || sourceId === targetId) return apiErr_('VALIDATION', 'Pilih dua aset CMS berbeda yang memiliki ID valid.');
  var assets = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
  function isPublicCmsAsset(row, id) {
    return String(row[COL_VAULT_FILES.FILE_ID] || '') === id && String(row[COL_VAULT_FILES.FOLDER] || '') === '06_ASSET_CMS' && String(row[COL_VAULT_FILES.ACCESS] || '').toUpperCase() === 'ANYONE_WITH_LINK' && /^image\/(?:jpeg|png|webp)$/i.test(String(row[COL_VAULT_FILES.MIME_TYPE] || ''));
  }
  if (!assets.some(function(row) { return isPublicCmsAsset(row, sourceId); }) || !assets.some(function(row) { return isPublicCmsAsset(row, targetId); })) return apiErr_('MEDIA_NOT_AVAILABLE', 'Aset sumber dan pengganti harus berupa gambar publik CMS dari wilayah yang sama.');
  var targetUrl = 'https://drive.google.com/uc?export=view&id=' + targetId;
  var sourcePattern = new RegExp('https://drive\\.google\\.com/(?:uc\\?export=view&id=|file/d/|open\\?id=)' + sourceId + '(?:/view)?', 'g');
  return withScriptLock_(function() {
    var changedSettings = 0, changedEditorial = 0;
    var settings = [];
    var tenantSettingRows = dbFind('Sheet_Settings', null) || [];
    for (var settingIndex = 0; settingIndex < tenantSettingRows.length; settingIndex++) {
      var settingRow = tenantSettingRows[settingIndex];
      var settingDescriptor = getCmsTenantSettingDescriptor_(settingRow);
      if (settingDescriptor.scope_mismatch && settingDescriptor.setting_key.indexOf('PUBLIC_') === 0 && String(settingRow[COL_SETTINGS.VALUE] || '').indexOf(sourceId) !== -1) return apiErr_('DATA_INTEGRITY', 'Cakupan kunci pengaturan publik yang memakai aset tidak cocok dengan tenant; penggantian dibatalkan.');
      if (settingDescriptor.wilayah_id === wilayahId && ['PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT'].indexOf(settingDescriptor.setting_key) !== -1) {
        settings.push({ row: settingRow, descriptor: settingDescriptor });
      }
    }
    var seenKeys = {};
    for (var i = 0; i < settings.length; i++) {
      var setting = settings[i];
      var key = setting.descriptor.setting_key;
      if (seenKeys[key]) return apiErr_('DATA_INTEGRITY', 'Pengaturan tata letak modul ganda ditemukan; penggantian dibatalkan tanpa perubahan.');
      seenKeys[key] = true;
      var raw = String(setting.row[COL_SETTINGS.VALUE] || '');
      if (raw.indexOf(sourceId) === -1) continue;
      var layout;
      try { layout = JSON.parse(raw); } catch (_e) { return apiErr_('DATA_INTEGRITY', 'Tata letak modul wilayah tidak dapat dibaca; penggantian dibatalkan tanpa perubahan.'); }
      if (!layout || typeof layout !== 'object') return apiErr_('DATA_INTEGRITY', 'Pengaturan media wilayah tidak sesuai skema; penggantian dibatalkan tanpa perubahan.');
      var replaceDeep = function(value) {
        if (typeof value === 'string') return value.replace(sourcePattern, targetUrl);
        if (Array.isArray(value)) return value.map(replaceDeep);
        if (value && typeof value === 'object') { Object.keys(value).forEach(function(childKey) { value[childKey] = replaceDeep(value[childKey]); }); }
        return value;
      };
      layout = replaceDeep(layout);
      dbUpdate('Sheet_Settings', { key: setting.descriptor.stored_key, wilayah_id: setting.descriptor.row_wilayah_id }, { value: JSON.stringify(layout), updated_by: session.username, updated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss') });
      changedSettings++;
    }
    var editorialRows = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }) || [];
    editorialRows.forEach(function(row) {
      var oldContent = String(row[COL_EDITORIAL_HISTORY.KONTEN] || '');
      if (oldContent.indexOf(sourceId) === -1) return;
      appendEditorialRevision_(row, session, 'Penggantian aset media CMS');
      dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, row[COL_EDITORIAL_HISTORY.ID], {
        konten: oldContent.replace(sourcePattern, targetUrl),
        updated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
      });
      changedEditorial++;
    });
    if (changedSettings || changedEditorial) logAudit(session.userId, wilayahId, 'REPLACE_CMS_MEDIA_REFERENCES', 'CmsMedia', sourceId, { target_file_id: targetId, setting_records: changedSettings, editorial_records: changedEditorial });
    return apiOk_({ wilayah_id: wilayahId, source_file_id: sourceId, target_file_id: targetId, changed_settings: changedSettings, changed_editorial: changedEditorial, message: (changedSettings + changedEditorial) ? 'Pemakaian aset pada modul dan konten editorial wilayah diganti.' : 'Tidak ada pemakaian aset aktif/draf di wilayah ini.' });
  }, 10000);
}

function handleRevokeCmsMediaPublicAccess_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;
  var wilayahId = String(payload && payload.wilayah_id || '').trim();
  var fileId = String(payload && payload.file_id || '').trim();
  if (!wilayahId || wilayahId.toUpperCase() === 'ALL' || !/^[A-Za-z0-9_-]{8,200}$/.test(fileId)) return apiErr_('VALIDATION', 'Satu wilayah dan ID aset CMS yang valid wajib dipilih.');
  var tenantGuard = assertAuthorizedWilayah_(session, wilayahId);
  if (!tenantGuard.ok) return tenantGuard;
  wilayahId = String(tenantGuard.wilayah_id || wilayahId);
  return withScriptLock_(function() {
    var refs = [];
    (dbFind('Sheet_Settings', null) || []).forEach(function(row) {
      var descriptor = getCmsTenantSettingDescriptor_(row);
      if (['PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT'].indexOf(descriptor.setting_key) !== -1 && String(row[COL_SETTINGS.VALUE] || '').indexOf(fileId) !== -1) refs.push({ type: descriptor.setting_key, wilayah_id: descriptor.wilayah_id, row_wilayah_id: descriptor.row_wilayah_id, scope_mismatch: descriptor.scope_mismatch });
    });
    (dbFind('Sheet_EditorialHistory', null) || []).forEach(function(row) {
      if (String(row[COL_EDITORIAL_HISTORY.KONTEN] || '').indexOf(fileId) !== -1) refs.push({ type: 'EDITORIAL', wilayah_id: row[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT', content_id: row[COL_EDITORIAL_HISTORY.ID] });
    });
    if (refs.length) return apiErr_('MEDIA_IN_USE', 'Akses tidak dicabut karena aset masih dipakai. Ganti seluruh pemakaian terkontrol terlebih dahulu.', { usage_count: refs.length, usages: refs.slice(0, 40) });
    var rows = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
    var asset = rows.find(function(row) { return String(row[COL_VAULT_FILES.FILE_ID] || '') === fileId && String(row[COL_VAULT_FILES.FOLDER] || '') === '06_ASSET_CMS'; });
    if (!asset || String(asset[COL_VAULT_FILES.ACCESS] || '').toUpperCase() !== 'ANYONE_WITH_LINK') return apiErr_('MEDIA_NOT_AVAILABLE', 'Aset publik CMS tidak ditemukan di wilayah ini.');
    try {
      DriveApp.getFileById(fileId).setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    } catch (err) {
      return apiErr_('DRIVE_PERMISSION_UPDATE_FAILED', 'Akses Drive tidak berubah. Periksa izin file dan coba kembali.');
    }
    dbUpdate('Sheet_Vault_Files', { file_id: fileId, wilayah_id: wilayahId }, { access: 'PRIVATE' });
    logAudit(session.userId, wilayahId, 'REVOKE_CMS_MEDIA_PUBLIC_ACCESS', 'CmsMedia', fileId, { affected_active_references: 0 });
    return apiOk_({ file_id: fileId, wilayah_id: wilayahId, access: 'PRIVATE', message: 'Akses publik aset dicabut setelah pemeriksaan seluruh pemakaian terkontrol.' });
  }, 10000);
}

function handleUploadDriveFile_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  if (wilayahId === 'ALL') wilayahId = session.wilayahId || 'DPP_PUSAT';

  var category = payload && payload.category ? String(payload.category) : '';
  var humasBrandingEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (String(session.role || '') !== 'superadmin' && (!humasBrandingEditor || category !== '06_ASSET_CMS')) {
    return apiErr_('FORBIDDEN_ROLE', 'Ketua Divisi Humas hanya dapat mengunggah aset branding wilayah pada folder aset CMS.');
  }
  var fileName = (payload && (payload.file_name || payload.fileName)) || ('dokumen-' + new Date().getTime());
  var base64Data = payload && (payload.base64_data || payload.base64Data);
  var mimeType = payload && (payload.mime_type || payload.mimeType);

  if (!category || VAULT_CATEGORIES.indexOf(category) === -1) {
    return apiErr_('VALIDATION', 'Kategori folder Drive Vault wajib valid (01_SURAT_KELUAR s.d. 10_RISALAH_RAPAT).');
  }

  var validated = validateAndDecodeUpload_(base64Data, mimeType, fileName, {
    category: category,
    isKtp: Boolean(payload && payload.is_ktp)
  });
  if (!validated.ok) return validated;
  if (humasBrandingEditor && (String(validated.mimeType || '').indexOf('image/') !== 0 || Number(validated.size || 0) >= 500 * 1024)) {
    return apiErr_('VALIDATION', 'Aset branding Humas hanya boleh berupa gambar maksimal 500 KB.');
  }

  var forcePrivate = Boolean(payload && payload.is_private);
  var uploader = session.fullname || session.username || session.userId;
  var res = saveBase64FileToVault(wilayahId, category, fileName, base64Data, validated.mimeType, forcePrivate, uploader);
  if (!res.ok) return res;

  logAudit(session.userId, wilayahId, 'UPLOAD_DRIVE_FILE', 'DriveVault', res.fileId, {
    category: category,
    file_name: fileName,
    access: res.access,
    size: res.size
  });

  var updatedState = computeDriveVaultState_(wilayahId, '', session);
  return apiOk_({
    file: {
      id: res.fileId,
      file_id: res.fileId,
      name: res.name,
      category: res.category,
      folder: res.folder,
      mime_type: res.mimeType,
      size: res.size,
      size_bytes: res.sizeBytes,
      access: res.access,
      url: res.url,
      download_url: res.downloadUrl,
      uploaded_by: res.uploadedBy,
      uploaded_at: res.uploadedAt,
      wilayah_id: wilayahId
    },
    quota: updatedState.quota
  });
}

function isVaultKtaFileOwnedBySession_(fileId, session) {
  if (!fileId || !session) return false;
  var pRows = dbFind('Sheet_Pendaftar', null);
  for (var i = 0; i < pRows.length; i++) {
    var r = pRows[i];
    var ktpId = extractDriveFileId_(r[COL_PENDAFTAR.KTP_WATERMARK_URL]);
    var fotoId = extractDriveFileId_(r[COL_PENDAFTAR.PASFOTO_URL]);
    if ((ktpId && ktpId === fileId) || (fotoId && fotoId === fileId)) {
      if (isPendaftarOwnedBySession_(r, session)) return true;
    }
  }
  var kRows = dbFind('Sheet_KTA_Nasional', null);
  for (var k = 0; k < kRows.length; k++) {
    var kr = kRows[k];
    var ktaId = extractDriveFileId_(kr[COL_KTA_NASIONAL.KTA_DRIVE_URL]);
    if (ktaId && ktaId === fileId) {
      var pendId = kr[COL_KTA_NASIONAL.PENDAFTAR_ID];
      if (pendId) {
        var pendRow = dbFindOne('Sheet_Pendaftar', { id: pendId });
        if (pendRow && isPendaftarOwnedBySession_(pendRow, session)) return true;
      }
    }
  }
  return false;
}

function isVaultCategoryRoleAllowed_(category, session) {
  if (!session || !session.valid) return false;
  var role = session.role;
  var div = String(session.divisi || '').toLowerCase();
  if (role === 'superadmin') return true;
  if (category === '07_ADVOKASI_HUKUM') {
    return ['ketua', 'pembina', 'pengawas'].indexOf(role) !== -1 || (role === 'ketua_divisi' && div === 'hukum');
  }
  if (category === '08_MUALLAF_CARE') {
    return ['ketua', 'sekretaris', 'pembina', 'pengawas'].indexOf(role) !== -1 ||
      ((role === 'ketua_divisi' || role === 'anggota_divisi') && div === 'dakwah');
  }
  if (category === '03_BUKTI_KAS') {
    return ['ketua', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi'].indexOf(role) !== -1;
  }
  if (category === '04_LPJ_DIVISI' || category === '02_SURAT_MASUK') {
    return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi'].indexOf(role) !== -1;
  }
  if (category === '10_RISALAH_RAPAT') {
    return ['ketua', 'sekretaris', 'pembina', 'pengawas'].indexOf(role) !== -1;
  }
  return true;
}

function isVaultFileMetadataAccessible_(file, session) {
  if (!file || !session || !session.valid) return false;
  var category = String(file.category || file.folder || '');
  var wilayahId = String(file.wilayah_id || '');
  if (!wilayahId || (!isNationalExecutive_(session) && String(session.wilayahId || '') !== wilayahId)) return false;

  var fileNameLower = String(file.name || '').toLowerCase();
  var isKtpOrKta = category === '05_BERKAS_KTA' || fileNameLower.indexOf('ktp') !== -1;
  if (isKtpOrKta) {
    if (session.role === 'superadmin') return true;
    if (['ketua', 'sekretaris', 'bendahara'].indexOf(session.role) !== -1) {
      return String(session.wilayahId || '') === wilayahId;
    }
    return session.role === 'anggota_divisi' && isVaultKtaFileOwnedBySession_(file.file_id || file.id, session);
  }

  return isVaultCategoryRoleAllowed_(category, session);
}

function handleGetDriveFile_(session, payload) {
  var rawRef = payload && (payload.file_id || payload.id || payload.url);
  var fileId = extractDriveFileId_(rawRef);
  if (!fileId) {
    return apiErr_('VALIDATION', 'ID berkas Drive wajib disertakan.');
  }

  var file;
  try {
    file = DriveApp.getFileById(fileId);
  } catch (e) {
    return apiErr_('NOT_FOUND', 'Berkas tidak ditemukan di Google Drive Vault.');
  }

  if (!file || (typeof file.isTrashed === 'function' && file.isTrashed())) {
    return apiErr_('NOT_FOUND', 'Berkas tidak ditemukan atau telah dihapus.');
  }

  var ctx = resolveDriveFileContext_(file);
  var vaultRecord = dbFindOne('Sheet_Vault_Files', { file_id: fileId });
  if (!ctx.in_vault || VAULT_CATEGORIES.indexOf(ctx.category) === -1 || !ctx.wilayah_id || !vaultRecord) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Berkas berada di luar struktur Drive Vault resmi APII.');
  }

  var fileWilayah = String(vaultRecord[COL_VAULT_FILES.WILAYAH_ID] || ctx.wilayah_id || '');
  var category = String(vaultRecord[COL_VAULT_FILES.FOLDER] || ctx.category || '');
  var fileNameLower = String(file.getName() || '').toLowerCase();
  var isKtpOrKta = category === '05_BERKAS_KTA' || fileNameLower.indexOf('ktp') !== -1;

  if (isKtpOrKta) {
    if (session.role === 'superadmin') {
      // Superadmin diizinkan penuh
    } else if (['ketua', 'sekretaris', 'bendahara'].indexOf(session.role) !== -1) {
      if (String(session.wilayahId || '') !== fileWilayah) {
        return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Berkas KTP/KTA hanya dapat diakses oleh BPH wilayah "' + fileWilayah + '".');
      }
    } else if (session.role === 'anggota_divisi') {
      if (!isVaultKtaFileOwnedBySession_(fileId, session)) {
        return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Anggota hanya diizinkan mengakses berkas KTP/KTA miliknya sendiri.');
      }
    } else {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Berkas KTP/KTA hanya dapat diakses oleh Superadmin, BPH wilayah terkait, atau pemilik berkas.');
    }
  } else {
    var tenantGuard = assertRecordTenantAccess_(session, fileWilayah);
    if (!tenantGuard.ok) return tenantGuard;

    if (!isVaultCategoryRoleAllowed_(category, session)) {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Peran Anda tidak berwenang mengakses berkas pada folder "' + category + '".');
    }
  }

  var blob = file.getBlob();
  var mime = blob.getContentType() || file.getMimeType() || 'application/octet-stream';
  var b64 = Utilities.base64Encode(blob.getBytes());

  return apiOk_({
    file_id: file.getId(),
    name: file.getName(),
    mime_type: mime,
    size: file.getSize(),
    category: category,
    wilayah_id: fileWilayah,
    access: typeof file.getSharingAccess === 'function' ? file.getSharingAccess() : 'PRIVATE',
    base64_data: b64,
    data_url: 'data:' + mime + ';base64,' + b64
  });
}


// ============================================================================
// BERKAS: Setup.gs
// ============================================================================

/**
 * SIAP APII v3.3.1 Enterprise - Setup.gs
 * Inisialisasi Idempoten (setup), Fixture Dev/Demo (seedDevFixtures_), Public API & Superadmin Handlers
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan skrip terpasang di Google Sheets.');
  }

  // Validate every existing table before creating or changing any sheet. The
  // index-based database layer cannot safely tolerate an old/reordered header.
  // This guard prevents a partial setup from appending headers and then reading
  // the wrong values as tenant IDs or other fields.
  validateSetupSchemaPreflight_(ss);

  Logger.log('=== MEMULAI SETUP IDEMPOTEN SIAP APII v3.2.0 ENTERPRISE ===');

  // Inisialisasi dan migrasi kolom tabel Google Sheets
  for (var tableName in TABLES_SCHEMA) {
    var sheet = ss.getSheetByName(tableName);
    var cols = TABLES_SCHEMA[tableName];

    if (!sheet) {
      sheet = ss.insertSheet(tableName);
      sheet.appendRow(cols);
      var headerRange = sheet.getRange(1, 1, 1, cols.length);
      headerRange.setBackground('#064E3B');
      headerRange.setFontColor('#FFFFFF');
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
      Logger.log('[NEW TABLE] ' + tableName + ' (' + cols.length + ' kolom)');
    } else if (sheet.getLastRow() === 0) {
      sheet.appendRow(cols);
      var emptyHeaderRange = sheet.getRange(1, 1, 1, cols.length);
      emptyHeaderRange.setBackground('#064E3B');
      emptyHeaderRange.setFontColor('#FFFFFF');
      emptyHeaderRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else {
      var currentLastCol = sheet.getLastColumn();
      var currentHeaders = currentLastCol > 0 ? sheet.getRange(1, 1, 1, currentLastCol).getValues()[0] : [];
      while (currentHeaders.length > 0 && String(currentHeaders[currentHeaders.length - 1] || '').trim() === '') {
        currentHeaders.pop();
      }
      var nextHeaderCol = currentHeaders.length + 1;
      for (var c = 0; c < cols.length; c++) {
        if (currentHeaders.indexOf(cols[c]) === -1) {
          var targetCell = sheet.getRange(1, nextHeaderCol);
          targetCell.setValue(cols[c]);
          targetCell.setBackground('#064E3B');
          targetCell.setFontColor('#FFFFFF');
          targetCell.setFontWeight('bold');
          currentHeaders.push(cols[c]);
          nextHeaderCol++;
        }
      }
    }
  }

  // Inisialisasi Master Data Wilayah (DPP Pusat & Pilot DPW Jabodetabek)
  var sheetWilayah = ss.getSheetByName('Sheet_Wilayah');
  if (sheetWilayah.getLastRow() <= 1) {
    sheetWilayah.appendRow(['DPP_PUSAT', 'Dewan Pimpinan Pusat (DPP)', 'DPP-APII', 'pusat', 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450', 'TRUE']);
    sheetWilayah.appendRow(['DPW_JABO', 'DPW Jabodetabek (Pilot Percontohan)', 'DPW-JABO', 'jabodetabek', 'Graha Dakwah DPW Jabodetabek, Jl. TB Simatupang No. 18, Jakarta Selatan 12560', 'TRUE']);
    Logger.log('[SEED WILAYAH] 2 Wilayah Awal (DPP Pusat & DPW Jabodetabek) Berhasil Ditambahkan');
  }

  // Inisialisasi 1 Akun Superadmin dengan sandi acak kriptografis
  var sheetUsers = ss.getSheetByName('Sheet_Users');
  var superadminCreated = false;
  var createdTempPass = null;
  if (sheetUsers.getLastRow() <= 1) {
    var randomPass = generateRandomPassword_(16);
    var passHash = hashPassword_(randomPass);
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    sheetUsers.appendRow([
      'USR-SUPERADMIN-01',
      'DPP_PUSAT',
      'admin',
      'Super Administrator Nasional',
      'admin@apologetislamindonesia.org',
      '6281300000001',
      passHash,
      'superadmin',
      'ALL_PERMISSIONS',
      'TRUE',
      nowStr,
      '',
      'TRUE'
    ]);

    superadminCreated = true;
    createdTempPass = randomPass;
    Logger.log('[SETUP SUPERADMIN] Akun superadmin "admin" dibuat dengan sandi acak sementara (diserahkan pada return setup() dan wajib diganti saat login pertama).');
  }

  // Inisialisasi Rekening Bank Resmi
  var sheetAcc = ss.getSheetByName('Sheet_Accounts');
  if (sheetAcc.getLastRow() <= 1) {
    sheetAcc.appendRow(['ACC-01', 'DPP_PUSAT', 'Bank Syariah Indonesia (BSI)', '7770001497', 'Yayasan Apologet Islam Indonesia', 'BANK', 'TRUE']);
    sheetAcc.appendRow(['ACC-02', 'DPP_PUSAT', 'QRIS Kas Masuk Dakwah Nasional', 'NMID-APII-PUSAT', 'Yayasan Apologet Islam Indonesia', 'QRIS', 'TRUE']);
    sheetAcc.appendRow(['ACC-03', 'DPP_PUSAT', 'Kasir Tunai Kesekretariatan (Batas Rp 2 Juta)', 'CASH-BUFFER-PUSAT', 'Bendahara Umum', 'CASH', 'TRUE']);
  }

  // Inisialisasi Master Settings Awal
  var sheetSettings = ss.getSheetByName('Sheet_Settings');
  if (sheetSettings.getLastRow() <= 1) {
    var setNow = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    sheetSettings.appendRow(['PLAFON_KAS_TUNAI', '2000000', 'DPP_PUSAT', 'SYSTEM', setNow]);
    sheetSettings.appendRow(['KOP_BARIS_1', 'YAYASAN APOLOGET ISLAM INDONESIA (APII)', 'DPP_PUSAT', 'SYSTEM', setNow]);
    sheetSettings.appendRow(['KOP_ALAMAT', 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450', 'DPP_PUSAT', 'SYSTEM', setNow]);
  }

  // Inisialisasi Bank Dalil Awal (Knowledge Base)
  var sheetKb = ss.getSheetByName('Sheet_Knowledge_Base');
  if (sheetKb.getLastRow() <= 1) {
    sheetKb.appendRow([
      'KB-01',
      'Kristologi & Teologi Komparatif',
      'Ketuhanan Yesus dalam Perspektif Al-Qur\'an',
      'QS. Al-Ma\'idah: 72 - "Sesungguhnya telah kafirlah orang-orang yang berkata: Sesungguhnya Allah ialah Al-Masih putra Maryam..."',
      'Tafsir Ibnu Katsir Jilid 3 Hal 150',
      'Yesus, Nabi Isa, Ketuhanan, Tritunggal, Al-Maidah 72',
      'Divisi Litbang APII',
      Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
    ]);
  }

  SpreadsheetApp.flush();
  Logger.log('=== SETUP PARIPURNA SELESAI DENGAN SUKSES ===');
  var setupRes = {
    superadmin_created: superadminCreated,
    message: 'Setup tabel Google Sheets dan inisialisasi master data SIAP APII berhasil dilaksanakan.'
  };
  if (createdTempPass) {
    setupRes.temp_password = createdTempPass;
  }
  return apiOk_(setupRes);
}

/**
 * Read-only schema gate for setup(). Existing columns must match the declared
 * schema at the same positions. Trailing columns are tolerated for forward
 * compatibility, but missing/reordered/renamed required columns stop setup
 * before the first workbook mutation.
 */
function validateSetupSchemaPreflight_(ss) {
  var issues = [];
  for (var tableName in TABLES_SCHEMA) {
    if (!Object.prototype.hasOwnProperty.call(TABLES_SCHEMA, tableName)) continue;
    var sheet = ss.getSheetByName(tableName);
    if (!sheet || sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) continue;

    var expected = TABLES_SCHEMA[tableName];
    var actual = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
    for (var i = 0; i < expected.length; i++) {
      var got = String(actual[i] || '').trim().toLowerCase();
      var want = String(expected[i]).trim().toLowerCase();
      if (got !== want) {
        issues.push(tableName + ' kolom ' + (i + 1) + ': mengharapkan "' + want + '", menemukan "' + (got || '(kosong)') + '"');
        break;
      }
    }
  }

  if (issues.length) {
    throw new Error(
      'SETUP_SCHEMA_MISMATCH: setup() dibatalkan sebelum perubahan apa pun. ' +
      'Header workbook tidak cocok dengan skema kode. Periksa salinan, lalu siapkan migrasi eksplisit. ' +
      issues.slice(0, 8).join('; ')
    );
  }
  return { ok: true, checked: true };
}

/**
 * Migrasi terarah untuk menambahkan kolom tenant konsultasi pada workbook lama.
 * Tidak mengubah atau mengisi ulang baris lama; wilayah kosong tetap dibaca sebagai DPP.
 * Jalankan hanya setelah header workbook diperiksa pada salinan yang berizin.
 */
function migrateConsultationTenantColumn_() {
  var sheet = getTableSheet_('Sheet_Consultations');
  var expectedLegacyHeaders = [
    'id', 'token_hash', 'tiket_no', 'topik', 'pertanyaan',
    'jawaban', 'status', 'created_at', 'answered_at'
  ];
  var lastCol = sheet.getLastColumn();
  var headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0] : [];

  if (headers.indexOf('wilayah_id') === 9) {
    return { ok: true, changed: false, message: 'Kolom wilayah_id sudah tersedia pada posisi yang diharapkan.' };
  }
  if (headers.indexOf('wilayah_id') !== -1) {
    throw new Error('Migrasi dibatalkan: header wilayah_id sudah ada pada posisi yang tidak sesuai. Periksa workbook secara manual.');
  }
  if (lastCol !== expectedLegacyHeaders.length) {
    throw new Error('Migrasi dibatalkan: jumlah kolom Sheet_Consultations tidak cocok dengan skema lama 9 kolom.');
  }
  for (var i = 0; i < expectedLegacyHeaders.length; i++) {
    if (String(headers[i] || '').trim().toLowerCase() !== expectedLegacyHeaders[i]) {
      throw new Error('Migrasi dibatalkan: header Sheet_Consultations berbeda pada kolom ' + (i + 1) + '.');
    }
  }

  var target = sheet.getRange(1, 10);
  target.setValue('wilayah_id');
  target.setBackground('#064E3B');
  target.setFontColor('#FFFFFF');
  target.setFontWeight('bold');
  SpreadsheetApp.flush();
  return { ok: true, changed: true, message: 'Kolom wilayah_id ditambahkan di akhir skema konsultasi.' };
}

function relativeDateObj_(daysOffset) {
  return new Date(new Date().getTime() + (daysOffset || 0) * 86400000);
}

function relativeDateStr_(daysOffset, withTime) {
  var d = relativeDateObj_(daysOffset);
  return Utilities.formatDate(d, 'Asia/Jakarta', withTime ? 'dd-MM-yyyy HH:mm:ss' : 'dd-MM-yyyy');
}

function formatIndoDateStr_(daysOffset) {
  var d = relativeDateObj_(daysOffset);
  var dayNum = d.getDate();
  var monthName = (typeof NAMA_BULAN_MASEHI !== 'undefined' && NAMA_BULAN_MASEHI[d.getMonth()])
    ? NAMA_BULAN_MASEHI[d.getMonth()]
    : Utilities.formatDate(d, 'Asia/Jakarta', 'MM');
  return dayNum + ' ' + monthName + ' ' + d.getFullYear();
}

/**
 * Seeding Fixture Dev/Demo (21 Akun Roster Demo123 + Data Sampel)
 * HANYA dipanggil secara eksplisit oleh dev-server atau test harness, TIDAK pernah oleh setup().
 */
function seedDevFixtures_() {
  var allowDevSeed = PropertiesService.getScriptProperties().getProperty('ALLOW_DEV_SEED');
  if (allowDevSeed !== 'TRUE') {
    throw new Error('FORBIDDEN: seedDevFixtures_() ditolak karena ScriptProperty ALLOW_DEV_SEED tidak bernilai TRUE.');
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss || !ss.getSheetByName('Sheet_Users')) {
    setup();
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }

  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var demoPass = 'Demo123';
  var demoHash = '';

  var d0 = relativeDateStr_(0, false);
  var d0Time = relativeDateStr_(0, true);
  var dMinus1 = relativeDateStr_(-1, false);
  var dMinus1Time = relativeDateStr_(-1, true);
  var dMinus2 = relativeDateStr_(-2, false);
  var dMinus2Time = relativeDateStr_(-2, true);
  var dMinus3 = relativeDateStr_(-3, false);
  var dMinus3Time = relativeDateStr_(-3, true);
  var dPlus5 = relativeDateStr_(5, false);
  var dPlus7 = relativeDateStr_(7, false);

  var roster = [
    ['USR-SUPERADMIN-01', 'DPP_PUSAT', 'admin', 'Super Administrator Nasional', 'admin@apologetislamindonesia.org', '6281300000001', demoHash, 'superadmin', 'ALL_PERMISSIONS', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-002', 'DPP_PUSAT', 'ketua', 'Ketua Umum DPP', 'ketua@apologetislamindonesia.org', '6281358575678', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-003', 'DPP_PUSAT', 'sekretaris', 'Sekretaris Umum DPP', 'sekretaris@apologetislamindonesia.org', '6281298765432', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-004', 'DPP_PUSAT', 'bendahara', 'Bendahara Umum DPP', 'bendahara@apologetislamindonesia.org', '6281287654321', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-005', 'DPP_PUSAT', 'pembina', 'Dewan Pembina DPP', 'pembina@apologetislamindonesia.org', '628111222333', demoHash, 'pembina', 'READ_ONLY_MACRO', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-006', 'DPP_PUSAT', 'pengawas', 'Dewan Pengawas DPP', 'pengawas@apologetislamindonesia.org', '628111444555', demoHash, 'pengawas', 'READ_ONLY_AUDIT', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-007', 'DPP_PUSAT', 'kadiv_humas', 'Ketua Divisi Humas DPP', 'humas@apologetislamindonesia.org', '6281234567801', demoHash, 'ketua_divisi', 'DIVISI_HUMAS', 'TRUE', nowStr, 'humas', 'FALSE'],
    ['USR-008', 'DPP_PUSAT', 'kadiv_litbang', 'Ketua Divisi Litbang DPP', 'litbang@apologetislamindonesia.org', '6281234567802', demoHash, 'ketua_divisi', 'DIVISI_LITBANG', 'TRUE', nowStr, 'litbang', 'FALSE'],
    ['USR-009', 'DPP_PUSAT', 'kadiv_sosmed', 'Ketua Divisi Sosmed dan Digital DPP', 'sosmed@apologetislamindonesia.org', '6281234567803', demoHash, 'ketua_divisi', 'DIVISI_SOSMED', 'TRUE', nowStr, 'sosmed', 'FALSE'],
    ['USR-010', 'DPP_PUSAT', 'kadiv_dakwah', 'Ketua Divisi Dakwah dan Pendidikan DPP', 'dakwah@apologetislamindonesia.org', '6281234567804', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-011', 'DPP_PUSAT', 'kadiv_bisnis', 'Ketua Divisi Bisnis dan Kaderisasi DPP', 'bisnis@apologetislamindonesia.org', '6281234567805', demoHash, 'ketua_divisi', 'DIVISI_BISNIS', 'TRUE', nowStr, 'bisnis', 'FALSE'],
    ['USR-012', 'DPP_PUSAT', 'kadiv_hukum', 'Ketua Divisi Hukum dan Advokasi DPP', 'hukum@apologetislamindonesia.org', '6281234567806', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-013', 'DPP_PUSAT', 'kadiv_umum', 'Ketua Divisi Umum dan Aset DPP', 'umum@apologetislamindonesia.org', '6281234567807', demoHash, 'ketua_divisi', 'DIVISI_UMUM', 'TRUE', nowStr, 'umum', 'FALSE'],
    ['USR-014', 'DPP_PUSAT', 'anggota', 'Anggota Divisi Dakwah DPP', 'zulkifli@apologetislamindonesia.org', '6281234567899', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-015', 'DPW_JABO', 'ketua_jabo', 'Ketua DPW Jabodetabek', 'ketua.jabo@apologetislamindonesia.org', '6281234567891', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-016', 'DPW_JABO', 'sekretaris_jabo', 'Sekretaris DPW Jabodetabek', 'sekretaris.jabo@apologetislamindonesia.org', '6281234567898', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-017', 'DPW_JABO', 'bendahara_jabo', 'Bendahara DPW Jabodetabek', 'bendahara.jabo@apologetislamindonesia.org', '6281234567897', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-018', 'DPW_JABO', 'kadiv_dakwah_jabo', 'Ketua Divisi Dakwah DPW Jabodetabek', 'dakwah.jabo@apologetislamindonesia.org', '6281234567895', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-019', 'DPW_JABO', 'kadiv_hukum_jabo', 'Ketua Divisi Hukum DPW Jabodetabek', 'hukum.jabo@apologetislamindonesia.org', '6281234567894', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-020', 'DPW_JABO', 'anggota_jabo', 'Anggota Divisi Dakwah DPW Jabodetabek', 'anggota.jabo@apologetislamindonesia.org', '6281234567896', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['KAD-001', 'DPW_JABO', 'kader_ahmad', 'Kader Umum DPW Jabodetabek', 'ahmad.fauzan@gmail.com', '6281299998888', demoHash, 'kader_biasa', 'NONE', 'TRUE', nowStr, '', 'FALSE']
  ];

  var sheetUsers = ss.getSheetByName('Sheet_Users');
  for (var u = 0; u < roster.length; u++) {
    var acc = roster[u];
    var userPassHash = hashPassword_(demoPass);
    acc[COL_USERS.PASSWORD_HASH] = userPassHash;
    var byUsername = dbFindOne('Sheet_Users', { username: acc[2] });
    if (byUsername) {
      var upd = {};
      upd[COL_USERS.FULLNAME] = acc[3];
      upd[COL_USERS.EMAIL] = acc[4];
      upd[COL_USERS.PHONE] = acc[5];
      upd[COL_USERS.PASSWORD_HASH] = userPassHash;
      upd[COL_USERS.MUST_CHANGE_PASSWORD] = 'FALSE';
      upd[COL_USERS.IS_ACTIVE] = 'TRUE';
      dbUpdate('Sheet_Users', COL_USERS.USERNAME, acc[2], upd);
    } else {
      sheetUsers.appendRow(acc);
    }
  }

  // Seed Surat Keluar
  var sheetSurat = ss.getSheetByName('Sheet_Surat');
  if (sheetSurat.getLastRow() <= 1) {
    var srt1Hash = sha256Hex_('005/SM-DPP-APII/XI/2026|Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026|' + dMinus1 + '|ketua');
    var srt3Hash = sha256Hex_('002/UND-DPW-JABO/XI/2026|Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek|' + dMinus3 + '|ketua_jabo');
    sheetSurat.appendRow(['SRT-001', 'DPP_PUSAT', '005/SM-DPP-APII/XI/2026', 'Surat Mandat', 'Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026', 'Ust. Dani Ramadhan, M.Ag.', dMinus1, formatOfficialDateKop('Jakarta Pusat', relativeDateObj_(-1)), JSON.stringify({ isi: 'Memberikan mandat penuh kepada nama tertera di atas.' }), 'APPROVED', 'ketua', srt1Hash, '', 'sekretaris', dMinus1Time, '']);
    sheetSurat.appendRow(['SRT-002', 'DPP_PUSAT', 'DRAFT / BELUM DITERBITKAN', 'Surat Keputusan (SK)', 'Surat Keputusan Pengesahan Susunan Pengurus DPW APII Jabodetabek 2026-2031', 'Dewan Pengurus Wilayah APII Jabodetabek', dMinus2, formatOfficialDateKop('Jakarta Pusat', relativeDateObj_(-2)), JSON.stringify({ isi: 'Menimbang, Mengingat AD/ART APII.' }), 'AJUKAN', '', '', '', 'sekretaris', dMinus2Time, '']);
    sheetSurat.appendRow(['SRT-003', 'DPW_JABO', '002/UND-DPW-JABO/XI/2026', 'Surat Undangan', 'Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek', 'Seluruh Pembina & Relawan Muallaf APII Jabodetabek', dMinus3, formatOfficialDateKop('Jakarta Selatan', relativeDateObj_(-3)), JSON.stringify({ isi: 'Mengharap kehadiran seluruh kader.' }), 'APPROVED', 'ketua_jabo', srt3Hash, '', 'sekretaris_jabo', dMinus3Time, '']);
  }

  // Seed Surat Masuk & Disposisi (F-04, F-09 dynamic relative dates + full reporter metadata)
  var sheetSm = ss.getSheetByName('Sheet_Surat_Masuk');
  if (sheetSm.getLastRow() <= 1) {
    sheetSm.appendRow(['SMK-001', 'DPP_PUSAT', 'AGD-2026-0018', 'Kementerian Agama RI - Ditjen Bimas Islam', 'B-421/Setjen/BimasIslam/XI/2026', dMinus2, dMinus1, 'Permohonan Narasumber Dialog Literasi Apologetika & Kerukunan', 'Permohonan kehadiran narasumber pakar teologi komparatif.', '', 'MENUNGGU_DISPOSISI', dMinus1Time]);
    sheetSm.appendRow(['SMK-002', 'DPP_PUSAT', 'AGD-2026-0017', 'Majelis Ulama Indonesia (MUI) Prov. DKI Jakarta', '102/MUI-DKI/Kom-Ukhuwah/XI/2026', dMinus3, dMinus2, 'Undangan Rapat Koordinasi Penanganan Pemurtadan & Perlindungan Muallaf', 'Koordinasi penanganan kasus pemurtadan terselubung.', '', 'SELESAI', dMinus2Time]);
  }

  var sheetDisp = ss.getSheetByName('Sheet_Disposisi');
  if (sheetDisp.getLastRow() <= 1) {
    sheetDisp.appendRow(['DSP-001', 'DPP_PUSAT', 'SMK-001', 'Hadiri dan tugaskan Kadiv Litbang & Humas.', '', 'litbang,humas', 'Segera', dPlus5, '', '', 'DRAF_SEKRETARIS', '', dMinus1Time, '{}']);
    sheetDisp.appendRow([
      'DSP-002',
      'DPP_PUSAT',
      'SMK-002',
      'Dihadiri oleh Kadiv Dakwah & LBH APII.',
      'TINDAK_LANJUTI, WAKILKAN_HADIRI',
      'dakwah,hukum',
      'Penting',
      dPlus7,
      'Siapkan resume pendampingan.',
      'ketua',
      'SELESAI_DITINDAKLANJUTI',
      'Telah dihadiri dan diserahkan ke komisi fatwa MUI.',
      d0Time,
      JSON.stringify({
        dakwah: {
          text: 'Telah dihadiri oleh Ust. Yohanes Fachruddin dan memaparkan 10 kasus dampingan muallaf.',
          laporan: 'Telah dihadiri oleh Ust. Yohanes Fachruddin dan memaparkan 10 kasus dampingan muallaf.',
          reporter_name: 'Ust. Yohanes Fachruddin',
          reporter_role: 'ketua_divisi',
          reporter_divisi: 'dakwah',
          reported_by: 'Ust. Yohanes Fachruddin',
          updated_at: dMinus1Time,
          is_tuntas: true
        },
        hukum: {
          text: 'Adv. M. Rizqi, S.H., M.H. menyerahkan resume pendampingan hukum ke komisi fatwa MUI.',
          laporan: 'Adv. M. Rizqi, S.H., M.H. menyerahkan resume pendampingan hukum ke komisi fatwa MUI.',
          reporter_name: 'Adv. M. Rizqi, S.H., M.H.',
          reporter_role: 'ketua_divisi',
          reporter_divisi: 'hukum',
          reported_by: 'Adv. M. Rizqi, S.H., M.H.',
          updated_at: d0Time,
          is_tuntas: true
        }
      })
    ]);
  }

  // Seed Keuangan (F-08, W-10: Saldo Awal + Transaksi Terverifikasi = Rp336.150.000 DPP & Rp90.000.000 DPW)
  var sheetKeu = ss.getSheetByName('Sheet_Keuangan');
  if (sheetKeu.getLastRow() <= 1) {
    sheetKeu.appendRow(['SAW-DPP-INF', 'DPP_PUSAT', 'SALDO-AWAL-DPP-INF', 'MASUK', 'INFAQ_DAKWAH', 'Saldo Awal', 48100000, dMinus3, 'Saldo Awal Kas Infaq Dakwah DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-001', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['SAW-DPP-ZKT', 'DPP_PUSAT', 'SALDO-AWAL-DPP-ZKT', 'MASUK', 'ZAKAT', 'Saldo Awal', 85200000, dMinus3, 'Saldo Awal Kas Zakat Maal DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-002', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['SAW-DPP-WKF', 'DPP_PUSAT', 'SALDO-AWAL-DPP-WKF', 'MASUK', 'WAKAF', 'Saldo Awal', 145000000, dMinus3, 'Saldo Awal Kas Wakaf Produktif Studio DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-003', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['SAW-DPP-AML', 'DPP_PUSAT', 'SALDO-AWAL-DPP-AML', 'MASUK', 'AMIL_OPERASIONAL', 'Saldo Awal', 46350000, dMinus3, 'Saldo Awal Kas Operasional Amil DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-004', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['TRX-001', 'DPP_PUSAT', 'BKM-202611-001', 'MASUK', 'INFAQ_DAKWAH', 'Infaq Dakwah Tematik', 15000000, dMinus1, 'Penerimaan Infaq Program Safari Dakwah Kristologi Komparatif', '', 'APPROVED', 'bendahara', 'ketua', 'KW-IN-202611-001', dMinus1Time, 'bendahara']);
    sheetKeu.appendRow(['TRX-005', 'DPP_PUSAT', 'BKK-202611-001', 'KELUAR', 'AMIL_OPERASIONAL', 'Operasional Server & Digitalisasi', 3500000, dMinus2, 'Biaya Sewa Server Cloud, Domain & Zoom Pro Dakwah', '', 'APPROVED', 'bendahara', 'ketua', 'KW-OUT-202611-001', dMinus2Time, 'bendahara']);
    sheetKeu.appendRow(['TRX-006', 'DPP_PUSAT', 'DRAFT-BKK-006', 'KELUAR', 'ZAKAT', 'Santunan Muallaf & Fisabilillah', 7500000, d0, 'Bantuan Darurat Biaya Hidup & Hukum Muallaf', '', 'VERIFIKASI_BENDAHARA', '', '', '', d0Time, 'sekretaris']);

    sheetKeu.appendRow(['SAW-JABO-ZKT', 'DPW_JABO', 'SALDO-AWAL-JABO-ZKT', 'MASUK', 'ZAKAT', 'Saldo Awal', 24000000, dMinus3, 'Saldo Awal Kas Zakat DPW Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-SAW-JABO-001', dMinus3Time, 'bendahara_jabo']);
    sheetKeu.appendRow(['SAW-JABO-WKF', 'DPW_JABO', 'SALDO-AWAL-JABO-WKF', 'MASUK', 'WAKAF', 'Saldo Awal', 35000000, dMinus3, 'Saldo Awal Kas Wakaf DPW Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-SAW-JABO-002', dMinus3Time, 'bendahara_jabo']);
    sheetKeu.appendRow(['SAW-JABO-AML', 'DPW_JABO', 'SALDO-AWAL-JABO-AML', 'MASUK', 'AMIL_OPERASIONAL', 'Saldo Awal', 12500000, dMinus3, 'Saldo Awal Kas Operasional Amil DPW Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-SAW-JABO-003', dMinus3Time, 'bendahara_jabo']);
    sheetKeu.appendRow(['TRX-007', 'DPW_JABO', 'BKM-202611-101', 'MASUK', 'INFAQ_DAKWAH', 'Infaq Dakwah Wilayah', 18500000, dMinus1, 'Penerimaan Infaq Safari Dakwah Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-IN-202611-101', dMinus1Time, 'bendahara_jabo']);
  }

  // Seed Causes
  var sheetCauses = ss.getSheetByName('Sheet_Causes');
  if (sheetCauses.getLastRow() <= 1) {
    sheetCauses.appendRow(['CSE-001', 'DPP_PUSAT', 'Pembangunan Studio Multimedia Dakwah & Pusat Riset Manuskrip Kuno APII', 'WAKAF', 250000000, 178450000, 'Pengadaan studio multimedia dakwah & pusat riset manuskrip kuno.', '', 'AKTIF', relativeDateStr_(30, false)]);
    sheetCauses.appendRow(['CSE-002', 'DPW_JABO', 'Operasional Shelter Darurat & Pembinaan 50 Muallaf Urban Jabodetabek', 'ZAKAT', 120000000, 84500000, 'Perlindungan dan pembinaan ekonomi muallaf binaan di Jabodetabek.', '', 'AKTIF', relativeDateStr_(30, false)]);
  }

  // Seed Divisi Proker
  var sheetDiv = ss.getSheetByName('Sheet_Divisi');
  if (sheetDiv.getLastRow() <= 1) {
    sheetDiv.appendRow(['PRK-001', 'DPP_PUSAT', 'litbang', 'Penyusunan Modul & Silabus Kristologi Komparatif untuk 500 Da\'i', 'Standardisasi argumentasi ilmiah apologetika Islam.', '500 Dai Muda', 25000000, dPlus5, 'DISETUJUI', 'Disetujui Ketua Umum.', '', 18500000, 'kadiv_litbang', dMinus1Time, 'INFAQ_DAKWAH']);
    sheetDiv.appendRow(['PRK-002', 'DPP_PUSAT', 'hukum', 'Posko Siaga Bantuan Hukum 24 Jam Kasus Diskriminasi & Somasi Da\'i', 'Pendampingan hukum dai di lapangan.', 'Seluruh dai APII', 35000000, dPlus7, 'PELAKSANAAN', 'Sangat mendesak.', '', 12000000, 'kadiv_hukum', dMinus1Time, 'INFAQ_DAKWAH']);
    sheetDiv.appendRow(['PRK-003', 'DPP_PUSAT', 'dakwah', 'Shelter Perlindungan & Kemandirian Ekonomi 10 Muallaf Binaan', 'Perlindungan tempat tinggal muallaf.', '10 Muallaf binaan', 40000000, relativeDateStr_(21, false), 'AJUKAN', '', '', 0, 'kadiv_dakwah', d0Time, 'ZAKAT']);
  }

  // Seed Pendaftar & KTA (F-14: Zulkifli DPP_PUSAT APII-PUSAT-2026-00127 + MBR-004 DPW_JABO VERIFIED_SEKRETARIS)
  var sheetPend = ss.getSheetByName('Sheet_Pendaftar');
  if (sheetPend.getLastRow() <= 1) {
    sheetPend.appendRow(['MBR-001', 'DPP_PUSAT', '3171010101850001', 'Ust. Dani Ramadhan, M.Ag.', 'Jakarta', '01-01-1985', 'Laki-laki', 'Jakarta Pusat', '6281234567802', 'litbang@apologetislamindonesia.org', 'litbang', '', '', 'APPROVED', '14-01-2026 10:00:00', '15-01-2026 08:30:00', 'APII-PUSAT-2026-00125', 'TRUE', '14-01-2026 09:00:00', 'v1.0']);
    sheetPend.appendRow(['MBR-002', 'DPP_PUSAT', '3275020202880002', 'Ilham Kurniawan, S.I.Kom.', 'Bekasi', '02-02-1988', 'Laki-laki', 'Bekasi', '6281234567801', 'humas@apologetislamindonesia.org', 'humas', '', '', 'APPROVED', '09-02-2026 11:00:00', '10-02-2026 09:15:00', 'APII-PUSAT-2026-00126', 'TRUE', '09-02-2026 10:00:00', 'v1.0']);
    sheetPend.appendRow(['MBR-003', 'DPP_PUSAT', '3674030303920003', 'Ust. Zulkifli, S.Th.I.', 'Tangerang', '03-03-1992', 'Laki-laki', 'Jakarta Pusat', '6281234567899', 'zulkifli@apologetislamindonesia.org', 'dakwah', '', '', 'APPROVED', dMinus3Time, dMinus2Time, 'APII-PUSAT-2026-00127', 'TRUE', dMinus3Time, 'v1.0']);
    sheetPend.appendRow(['MBR-004', 'DPW_JABO', '3175040404930004', 'Ahmad Kurniawan', 'Bekasi', '04-04-1993', 'Laki-laki', 'Bekasi Barat', '6281234567888', 'ahmad.kurniawan@apologetislamindonesia.org', 'dakwah', '', '', 'VERIFIED_SEKRETARIS', dMinus1Time, '', '', 'TRUE', dMinus2Time, 'v1.0']);
  }

  var sheetKta = ss.getSheetByName('Sheet_KTA_Nasional');
  if (sheetKta.getLastRow() <= 1) {
    sheetKta.appendRow(['APII-PUSAT-2026-00125', 'DPP_PUSAT', 'MBR-001', 'Ust. Dani Ramadhan, M.Ag.', 'Tingkat 3 (Dewan Pakar Senior)', '15-01-2026', '15-01-2031', 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.org/public/#/verifikasi?token=APII-PUSAT-2026-00125', 'TRUE']);
    sheetKta.appendRow(['APII-PUSAT-2026-00126', 'DPP_PUSAT', 'MBR-002', 'Ilham Kurniawan, S.I.Kom.', 'Tingkat 2 (Dai Madya)', '10-02-2026', '10-02-2031', 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.org/public/#/verifikasi?token=APII-PUSAT-2026-00126', 'TRUE']);
    sheetKta.appendRow(['APII-PUSAT-2026-00127', 'DPP_PUSAT', 'MBR-003', 'Ust. Zulkifli, S.Th.I.', 'Tingkat 1 (Dai Muda)', dMinus2, relativeDateStr_(1825, false), 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.org/public/#/verifikasi?token=APII-PUSAT-2026-00127', 'TRUE']);
  }

  var sheetSeq = ss.getSheetByName('Sheet_Sequences');
  if (sheetSeq && sheetSeq.getLastRow() <= 1) {
    sheetSeq.appendRow(['NASIONAL', 'NIA_NASIONAL', 127, nowStr]);
  }

  // Seed Attendance
  var sheetAtt = ss.getSheetByName('Sheet_Attendance');
  if (sheetAtt.getLastRow() <= 1) {
    sheetAtt.appendRow(['ATT-001', 'DPP_PUSAT', 'Dauroh Kristologi Komparatif Nasional 2026', dMinus1, 'APII-PUSAT-2026-00125', 'Ust. Dani Ramadhan, M.Ag.', dMinus1Time, 'kadiv_dakwah']);
  }

  // Seed Editorial CMS (Warta & Upcoming/Past Agenda W-08)
  var sheetCms = ss.getSheetByName('Sheet_EditorialHistory');
  if (sheetCms.getLastRow() <= 1) {
    sheetCms.appendRow(['CMS-001', 'DPP_PUSAT', 'WARTA', 'Maklumat DPP APII tentang Standar Verifikasi Syariah dan Tata Kelola Dakwah', 'Penegasan integritas kelembagaan Yayasan Apologet Islam Indonesia dalam tata kelola dakwah, persuratan, dan keuangan syariah.', 'sekretaris', dMinus1Time, 'PUBLISHED', 'maklumat-dpp-apii-verifikasi-syariah']);
    sheetCms.appendRow(['CMS-002', 'DPP_PUSAT', 'WARTA', 'Kajian Komparatif: Membedah Otentisitas Manuskrip Kuno & Argumentasi Teologis Islam', 'Telaah kritis terhadap naskah Sinaiticus, Vaticanus, dan papirus awal dibandingkan tradisi mutawatir Al-Quran.', 'kadiv_litbang', dMinus2Time, 'PUBLISHED', 'kajian-komparatif-manuskrip-kuno']);
    sheetCms.appendRow(['CMS-003', 'DPP_PUSAT', 'AGENDA', 'Dialog Teologi & Kristologi Komparatif Nasional', 'Auditorium Jakarta Islamic Centre (JIC), Koja | Pemateri: Ust. Dani Ramadhan, M.Ag. | ' + formatIndoDateStr_(7), 'sekretaris', d0Time, 'PUBLISHED', 'dialog-teologi-kristologi-nasional']);
    sheetCms.appendRow(['CMS-004', 'DPW_JABO', 'AGENDA', 'Kupas Tuntas Syubhat Akidah Modern & Teologi Rasional', 'Masjid Nurul Hidayah SCBD Sudirman, Jakarta Selatan | Pemateri: Ust. Bambang Hidayat, M.Si. | ' + formatIndoDateStr_(14), 'sekretaris_jabo', d0Time, 'PUBLISHED', 'kupas-tuntas-syubhat-akidah-modern']);
    sheetCms.appendRow(['CMS-005', 'DPP_PUSAT', 'AGENDA', 'Seminar Nasional Metodologi Dakwah Apologetika (Arsip)', 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat | Pemateri: Ustadz Dio Pratama | ' + formatIndoDateStr_(-10), 'sekretaris', relativeDateStr_(-10, true), 'PUBLISHED', 'seminar-nasional-metodologi-dakwah-arsip']);
  }

  // Seed Advokasi, Tabayyun, Muallaf, Assets & Asset Loans (F-17), Consultations, Meetings
  var sheetAdv = ss.getSheetByName('Sheet_Advokasi');
  if (sheetAdv.getLastRow() <= 1) {
    sheetAdv.appendRow(['ADV-001', 'DPP_PUSAT', 'LBH-20261109-001', 'Ust. Dani Ramadhan, M.Ag.', '6281234567802', 'Bekasi Timur', 'Somasi terkait kajian ilmiah tertutup.', 'KILAT', '', 'TERBIT_SURAT_TUGAS', 'Telah diterbitkan Surat Tugas Advokat No. 012/ST-LBH-APII/XI/2026. Adv. M. Rizqi, S.H., M.H. ditunjuk sebagai kuasa pendamping.', dMinus1Time]);
    sheetAdv.appendRow(['ADV-002', 'DPW_JABO', 'LBH-20261109-002', 'Ust. Bambang Hidayat, M.Si.', '6281234567891', 'Jakarta Selatan', 'Perlindungan saksi untuk muallaf baru.', 'BIASA', '', 'MENUNGGU_DISPOSISI_LBH', 'Berkas masuk.', d0Time]);
  }

  var sheetTby = ss.getSheetByName('Sheet_Tabayyun');
  if (sheetTby.getLastRow() <= 1) {
    sheetTby.appendRow(['TBY-001', 'DPP_PUSAT', 'Klarifikasi Resmi DPP APII atas Potongan Video Kajian Al-Maidah 72', 'Counter-Framing Media', 'Video yang beredar telah dipotong secara sengaja; kajian aslinya adalah bedah naskah tafsir ilmiah.', 'https://apologetislamindonesia.org/tabayyun/001', 'TERVERIFIKASI', 'kadiv_sosmed', dMinus1Time, dMinus1Time]);
  }

  var sheetMlf = ss.getSheetByName('Sheet_Muallaf');
  if (sheetMlf.getLastRow() <= 1) {
    var mlfHash = sha256Hex_('MLF-2026-0045|Christian Robertus Sihombing|' + dMinus3 + '|Ust. Yohanes Fachruddin');
    sheetMlf.appendRow(['MLF-001', 'DPP_PUSAT', 'MLF-2026-0045', 'Christian Robertus Sihombing', 'Muhammad Zayd Abdullah', dMinus3, 'Ust. Yohanes Fachruddin', '', 'TERIMA_SANTUNAN_ZAKAT', dMinus3Time, 'APPROVED', mlfHash]);
  }

  var sheetAst = ss.getSheetByName('Sheet_Assets');
  if (sheetAst.getLastRow() <= 1) {
    sheetAst.appendRow(['AST-001', 'DPP_PUSAT', 'AST-PUSAT-SND-01', 'Sound System Portable Wireless 500W', 'Perlengkapan Acara', 'Baik', 'Gudang Logistik Lt. 1', '', '10-01-2026 09:00:00']);
    sheetAst.appendRow(['AST-002', 'DPP_PUSAT', 'AST-PUSAT-MOB-01', 'Mobil Operasional Dakwah & Advokasi APII (Toyota HiAce)', 'Kendaraan Dakwah', 'Baik / Servis Rutin', 'Garasi Gedung Pusat Dakwah APII', '', '10-01-2026 09:15:00']);
  }

  var sheetLoans = ss.getSheetByName('Sheet_Asset_Loans');
  if (sheetLoans && sheetLoans.getLastRow() <= 1) {
    sheetLoans.appendRow(['LON-001', 'DPP_PUSAT', 'AST-001', 'dakwah', 'Ust. Yohanes Fachruddin', dMinus2, dPlus5, '', 'DIPINJAM']);
    sheetLoans.appendRow(['LON-002', 'DPP_PUSAT', 'AST-002', 'hukum', 'Adv. M. Rizqi, S.H., M.H.', relativeDateStr_(-7, false), dMinus3, dMinus2, 'DIKEMBALIKAN']);
  }

  var sheetCns = ss.getSheetByName('Sheet_Consultations');
  if (sheetCns.getLastRow() <= 1) {
    sheetCns.appendRow(['CSL-001', sha256Hex_('DEMO1234:APII_CONSULT'), 'TKT-20261108-001', 'Ketuhanan Yesus & Naskah Yohanes 1:1', 'Bagaimana kajian bahasa Yunani asli pada Yohanes 1:1?', 'Dalam teks Yunani kuno, Theos kedua tanpa artikel penentu menunjukkan kualitas ilahi.', 'TERJAWAB', dMinus2Time, dMinus1Time, 'DPP_PUSAT']);
  }

  var sheetMtg = ss.getSheetByName('Sheet_Meetings');
  if (sheetMtg.getLastRow() <= 1) {
    sheetMtg.appendRow(['MTG-001', 'DPP_PUSAT', 'Rapat Pleno BPH DPP APII: Peluncuran SIAP APII v3.2', dMinus2, 'Rapat pleno memutuskan pengesahan SK DPW percontohan.', JSON.stringify([{ task: 'Terbitkan SK DPW', pic: 'sekretaris', deadline: dPlus5, status: 'SELESAI' }]), '', 'ketua', 'sekretaris']);
  }

  // Seed 3 sample files in Drive Vault & Sheet_Vault_Files (F-05)
  var sheetVault = ss.getSheetByName('Sheet_Vault_Files');
  if (sheetVault && sheetVault.getLastRow() <= 1) {
    var seedSamples = [
      {
        folder: '10_RISALAH_RAPAT',
        name: 'Risalah_Pleno_BPH_DPP_APII_v32.pdf',
        content: '%PDF-1.4\n%SIAP APII - Risalah Rapat Pleno BPH DPP APII\n%Lokasi: Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Jakarta Pusat\n%%EOF\n',
        uploadedBy: 'Ust. M. Ridwan, S.Pd.I.'
      },
      {
        folder: '03_BUKTI_KAS',
        name: 'Laporan_PSAK409_Bukti_Kas_DPP.pdf',
        content: '%PDF-1.4\n%SIAP APII - Laporan Kas Syari 4 Kantong PSAK 409 DPP Pusat\n%Total Saldo: Rp336.150.000\n%%EOF\n',
        uploadedBy: 'H. Syamsuddin, S.E., Ak.'
      },
      {
        folder: '07_ADVOKASI_HUKUM',
        name: 'Surat_Tugas_Advokasi_LBH_001.pdf',
        content: '%PDF-1.4\n%SIAP APII - Surat Tugas Pendampingan Hukum LBH APII\n%Tim Kuasa: Divisi Hukum dan Advokasi\n%%EOF\n',
        uploadedBy: 'Adv. M. Rizqi, S.H., M.H.'
      }
    ];
    for (var sIdx = 0; sIdx < seedSamples.length; sIdx++) {
      var smp = seedSamples[sIdx];
      var b64Sample = Utilities.base64Encode(smp.content);
      saveBase64FileToVault('DPP_PUSAT', smp.folder, smp.name, b64Sample, 'application/pdf', true, smp.uploadedBy);
    }
  }

  SpreadsheetApp.flush();
  Logger.log('[SEED DEV FIXTURES] 21 akun Demo123 dan data sampel berhasil di-seed.');
  return apiOk_({
    seeded_users: roster.length,
    message: 'Fixture dev/demo SIAP APII berhasil di-seed.'
  });
}

// Handler Fungsi Publik & CMS

function getJakartaTodayStart_() {
  var todayDmy = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy');
  return parseDateString_(todayDmy) || new Date();
}

function slugify_(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'konten-apii';
}

function extractAgendaEventDate_(row) {
  if (!row) return null;
  var konten = String(row[COL_EDITORIAL_HISTORY.KONTEN] || '');
  var monthsMap = {
    januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5,
    juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11
  };
  var mIndo = konten.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})\b/i);
  if (mIndo) {
    var dNum = parseInt(mIndo[1], 10);
    var mIdx = monthsMap[mIndo[2].toLowerCase()];
    var yNum = parseInt(mIndo[3], 10);
    var dt = new Date(yNum + '-' + ('0' + (mIdx + 1)).slice(-2) + '-' + ('0' + dNum).slice(-2) + 'T00:00:00+07:00');
    var jktCheck = !isNaN(dt.getTime()) ? getJakartaDateParts_(dt) : null;
    if (jktCheck && jktCheck.year === yNum && jktCheck.month === (mIdx + 1) && jktCheck.day === dNum) return dt;
  }
  var mDmy = konten.match(/\b(\d{2})-(\d{2})-(\d{4})\b/);
  if (mDmy) {
    return parseDateString_(mDmy[0]);
  }
  var mYmd = konten.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (mYmd) {
    return parseDateString_(mYmd[0]);
  }
  // Do not treat an editorial edit timestamp as an event date. Agenda records
  // without an explicit date stay undated until an editor supplies one.
  return null;
}

function editorialTimestamp_(row) {
  var value = row && row[COL_EDITORIAL_HISTORY.UPDATED_AT];
  var date = value ? parseDateString_(value) : null;
  return date && !isNaN(date.getTime()) ? date.getTime() : 0;
}

function sortPublishedEditorialRows_(rows, isAgenda) {
  return rows.slice().sort(function(a, b) {
    if (isAgenda) {
      var dateA = extractAgendaEventDate_(a);
      var dateB = extractAgendaEventDate_(b);
      var timeA = dateA && !isNaN(dateA.getTime()) ? dateA.getTime() : Number.MAX_SAFE_INTEGER;
      var timeB = dateB && !isNaN(dateB.getTime()) ? dateB.getTime() : Number.MAX_SAFE_INTEGER;
      if (timeA !== timeB) return timeA - timeB;
    }
    var updatedDelta = editorialTimestamp_(b) - editorialTimestamp_(a);
    if (updatedDelta) return updatedDelta;
    return String(b[COL_EDITORIAL_HISTORY.ID] || '').localeCompare(String(a[COL_EDITORIAL_HISTORY.ID] || ''));
  });
}

function mapPublicContentRow_(r, scheduleMap) {
  var kategori = r[COL_EDITORIAL_HISTORY.KATEGORI] || 'WARTA';
  var status = r[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED';
  var slug = r[COL_EDITORIAL_HISTORY.SLUG] || slugify_(r[COL_EDITORIAL_HISTORY.JUDUL] || r[COL_EDITORIAL_HISTORY.ID]);
  var dto = {
    id: r[COL_EDITORIAL_HISTORY.ID],
    wilayah_id: r[COL_EDITORIAL_HISTORY.WILAYAH_ID],
    kategori: kategori,
    judul: r[COL_EDITORIAL_HISTORY.JUDUL],
    konten: r[COL_EDITORIAL_HISTORY.KONTEN],
    author: r[COL_EDITORIAL_HISTORY.AUTHOR],
    updated_at: r[COL_EDITORIAL_HISTORY.UPDATED_AT],
    status: status,
    slug: slug
  };
  var contentSchedule = scheduleMap && scheduleMap[String(r[COL_EDITORIAL_HISTORY.ID] || '')];
  if (contentSchedule && !contentSchedule.ambiguous) {
    dto.publish_at = contentSchedule.publish_at || '';
    dto.expire_at = contentSchedule.expire_at || '';
    dto.timezone = contentSchedule.timezone || 'Asia/Jakarta';
  } else {
    dto.publish_at = '';
    dto.expire_at = '';
    dto.timezone = 'Asia/Jakarta';
  }
  if (String(kategori).toUpperCase() === 'AGENDA') {
    var evDate = extractAgendaEventDate_(r);
    var todayStart = getJakartaTodayStart_();
    if (evDate && !isNaN(evDate.getTime())) {
      dto.event_date = Utilities.formatDate(evDate, 'Asia/Jakarta', 'dd-MM-yyyy');
      dto.is_past = evDate.getTime() < todayStart.getTime();
    } else {
      dto.event_date = '';
      dto.is_past = false;
    }
  }
  return dto;
}

function mapCauseRow_(r) {
  return {
    id: r[COL_CAUSES.ID],
    wilayah_id: r[COL_CAUSES.WILAYAH_ID],
    judul_program: r[COL_CAUSES.JUDUL_PROGRAM],
    divisi_kode: r[COL_CAUSES.DIVISI_KODE],
    target_nominal: Number(r[COL_CAUSES.TARGET_NOMINAL]) || 0,
    terkumpul_nominal: Number(r[COL_CAUSES.TERKUMPUL_NOMINAL]) || 0,
    deskripsi: r[COL_CAUSES.DESKRIPSI] || '',
    banner_url: r[COL_CAUSES.BANNER_URL] || '',
    status: r[COL_CAUSES.STATUS] || 'AKTIF',
    expires_at: r[COL_CAUSES.EXPIRES_AT] || ''
  };
}

function mapWilayahRow_(r) {
  return {
    id: r[COL_WILAYAH.ID],
    nama: r[COL_WILAYAH.NAMA],
    kode: r[COL_WILAYAH.KODE],
    slug: r[COL_WILAYAH.SLUG],
    alamat: r[COL_WILAYAH.ALAMAT],
    is_active: isTrueFlag_(r[COL_WILAYAH.IS_ACTIVE])
  };
}

function resolvePublicWilayahId_(wilayahParam) {
  var param = String(wilayahParam || '').trim();
  if (!param) return 'DPP_PUSAT';
  var bySlug = dbFindOne('Sheet_Wilayah', { slug: param });
  if (bySlug && isTrueFlag_(bySlug[COL_WILAYAH.IS_ACTIVE])) return bySlug[COL_WILAYAH.ID];
  var byId = dbFindOne('Sheet_Wilayah', { id: param });
  if (byId && isTrueFlag_(byId[COL_WILAYAH.IS_ACTIVE])) return byId[COL_WILAYAH.ID];
  var alias = dbFindOne('Sheet_Wilayah_Aliases', { slug: param.toLowerCase() });
  if (alias) {
    var aliasTenant = dbFindOne('Sheet_Wilayah', { id: alias[COL_WILAYAH_ALIASES.WILAYAH_ID] });
    if (aliasTenant && isTrueFlag_(aliasTenant[COL_WILAYAH.IS_ACTIVE])) return aliasTenant[COL_WILAYAH.ID];
  }
  return '';
}

function verifyPendingErr_(errorMsg, dataObj) {
  return {
    ok: false,
    code: 'VALIDATION',
    error: errorMsg,
    data: Object.assign({ is_valid: false }, dataObj || {})
  };
}

function handleVerifyPublicDoc_(token, expectedHash) {
  if (!token) {
    return apiErr_('VALIDATION', 'Token verifikasi tidak valid atau kosong.');
  }
  var cleanToken = String(token).trim();

  var kta = dbFindOne('Sheet_KTA_Nasional', { nia: cleanToken });
  if (kta) {
    if (!getPublicPortalConfig_(kta[COL_KTA_NASIONAL.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
    if (!isTrueFlag_(kta[COL_KTA_NASIONAL.IS_ACTIVE])) {
      return verifyPendingErr_('KTA Anggota tidak aktif atau telah dicabut.', {
        tipe: 'KTA_ANGGOTA',
        nia: kta[COL_KTA_NASIONAL.NIA],
        status: 'DICABUT'
      });
    }
    var pendaftarId = kta[COL_KTA_NASIONAL.PENDAFTAR_ID];
    if (pendaftarId) {
      var pend = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
      if (pend && pend[COL_PENDAFTAR.STATUS] !== 'APPROVED') {
        return verifyPendingErr_('Status pendaftaran anggota belum berstatus APPROVED (MENUNGGU_PENGESAHAN).', {
          tipe: 'KTA_ANGGOTA',
          id: pendaftarId,
          status: 'MENUNGGU_PENGESAHAN',
          raw_status: pend[COL_PENDAFTAR.STATUS]
        });
      }
    }
    var expStr = kta[COL_KTA_NASIONAL.TGL_KEDALUWARSA];
    if (expStr) {
      var expDate = parseDateString_(expStr);
      var todayStart = getJakartaTodayStart_();
      if (expDate && !isNaN(expDate.getTime()) && expDate < todayStart) {
        return verifyPendingErr_('KTA Anggota telah kedaluwarsa pada ' + expStr + '.', {
          tipe: 'KTA_ANGGOTA',
          nia: kta[COL_KTA_NASIONAL.NIA],
          status: 'KEDALUWARSA'
        });
      }
    }
    var wilayahRow = dbFindOne('Sheet_Wilayah', { id: kta[COL_KTA_NASIONAL.WILAYAH_ID] });
    return apiOk_({
      is_valid: true,
      tipe: 'KTA_ANGGOTA',
      nia: kta[COL_KTA_NASIONAL.NIA],
      nama: kta[COL_KTA_NASIONAL.NAMA_LENGKAP],
      tingkat_lisensi: kta[COL_KTA_NASIONAL.TINGKAT_LISENSI],
      wilayah: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Wilayah APII',
      tgl_terbit: kta[COL_KTA_NASIONAL.TGL_TERBIT],
      tgl_kedaluwarsa: expStr,
      status: 'APPROVED',
      status_keaktifan: 'AKTIF RESMI',
      kode_etik: kta[COL_KTA_NASIONAL.KODE_ETIK_VERSI]
    });
  }

  var pendPending = dbFindOne('Sheet_Pendaftar', { id: cleanToken });
  if (pendPending && pendPending[COL_PENDAFTAR.STATUS] !== 'APPROVED') {
    if (!getPublicPortalConfig_(pendPending[COL_PENDAFTAR.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
    return verifyPendingErr_('KTA anggota belum disahkan Ketua (Status saat ini: MENUNGGU_PENGESAHAN).', {
      tipe: 'KTA_ANGGOTA',
      id: pendPending[COL_PENDAFTAR.ID],
      nama: pendPending[COL_PENDAFTAR.NAMA],
      status: 'MENUNGGU_PENGESAHAN',
      raw_status: pendPending[COL_PENDAFTAR.STATUS]
    });
  }

  var surat = dbFindOne('Sheet_Surat', { nomor_surat: cleanToken });
  if (!surat) surat = dbFindOne('Sheet_Surat', { hash_sha256: cleanToken });
  if (!surat) surat = dbFindOne('Sheet_Surat', { id: cleanToken });

  if (surat) {
    if (!getPublicPortalConfig_(surat[COL_SURAT_KELUAR.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
    var suratStatus = surat[COL_SURAT_KELUAR.STATUS];
    if (suratStatus !== 'APPROVED') {
      var mappedSuratStatus = (suratStatus === 'AJUKAN' || suratStatus === 'PENDING_KETUA' || suratStatus === 'DRAFT')
        ? 'MENUNGGU_PENGESAHAN'
        : suratStatus;
      return verifyPendingErr_('Dokumen belum disahkan atau menunggu pengesahan Ketua (Status saat ini: ' + mappedSuratStatus + ').', {
        tipe: 'SURAT_DINAS',
        id: surat[COL_SURAT_KELUAR.ID],
        nomor_surat: surat[COL_SURAT_KELUAR.NOMOR_SURAT],
        perihal: surat[COL_SURAT_KELUAR.PERIHAL],
        status: mappedSuratStatus,
        raw_status: suratStatus
      });
    }

    var storedHash = String(surat[COL_SURAT_KELUAR.HASH_SHA256] || '').trim().toLowerCase();
    var expectedDeterministic = sha256Hex_(
      surat[COL_SURAT_KELUAR.NOMOR_SURAT] + '|' +
      surat[COL_SURAT_KELUAR.PERIHAL] + '|' +
      surat[COL_SURAT_KELUAR.TANGGAL] + '|' +
      surat[COL_SURAT_KELUAR.SIGNED_BY]
    );

    var isTampered = false;
    if (!storedHash || !/^[a-f0-9]{64}$/.test(storedHash)) {
      isTampered = true;
    } else if (storedHash !== expectedDeterministic) {
      isTampered = true;
    } else if (expectedHash && String(expectedHash).trim().toLowerCase() !== storedHash) {
      isTampered = true;
    }

    if (isTampered) {
      return verifyPendingErr_('PERINGATAN: DOKUMEN TIDAK VALID / TELAH DIMANIPULASI!', {
        tipe: 'SURAT_DINAS',
        nomor_surat: surat[COL_SURAT_KELUAR.NOMOR_SURAT],
        status: 'TAMPERED'
      });
    }

    var wilayahRow2 = dbFindOne('Sheet_Wilayah', { id: surat[COL_SURAT_KELUAR.WILAYAH_ID] });
    return apiOk_({
      is_valid: true,
      tipe: 'SURAT_DINAS',
      nomor_surat: surat[COL_SURAT_KELUAR.NOMOR_SURAT],
      jenis_surat: surat[COL_SURAT_KELUAR.TIPE],
      perihal: surat[COL_SURAT_KELUAR.PERIHAL],
      penerbit: wilayahRow2 ? wilayahRow2[COL_WILAYAH.NAMA] : 'Yayasan APII',
      tanggal: surat[COL_SURAT_KELUAR.TANGGAL_HIJRIAH] || surat[COL_SURAT_KELUAR.TANGGAL],
      penandatangan: surat[COL_SURAT_KELUAR.SIGNED_BY],
      status: suratStatus,
      hash_sha256: storedHash,
      keabsahan: '100% ASLI & TERDAFTAR DI GOOGLE DRIVE VAULT RESMI APII'
    });
  }

  var muallaf = dbFindOne('Sheet_Muallaf', { reg_no: cleanToken });
  if (muallaf) {
    if (!getPublicPortalConfig_(muallaf[COL_MUALLAF.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
    var mlfStatus = String(muallaf[COL_MUALLAF.STATUS] || 'APPROVED').toUpperCase();
    if (mlfStatus === 'REJECTED' || mlfStatus === 'REVOKED' || mlfStatus === 'DICABUT') {
      return verifyPendingErr_('Piagam Ikrar Syahadat Muallaf tidak aktif atau dicabut.', {
        tipe: 'PIAGAM_SYAHADAT',
        reg_no: muallaf[COL_MUALLAF.REG_NO],
        status: 'DICABUT',
        raw_status: mlfStatus
      });
    }
    var storedMlfHash = String(muallaf[COL_MUALLAF.HASH_SHA256] || '').trim().toLowerCase();
    if (storedMlfHash) {
      var expectedMlfHash = sha256Hex_(
        muallaf[COL_MUALLAF.REG_NO] + '|' +
        muallaf[COL_MUALLAF.NAMA_ASLI] + '|' +
        muallaf[COL_MUALLAF.TGL_SYAHADAT] + '|' +
        muallaf[COL_MUALLAF.PEMBIMBING]
      );
      if (storedMlfHash !== expectedMlfHash || (expectedHash && String(expectedHash).trim().toLowerCase() !== storedMlfHash)) {
        return verifyPendingErr_('PERINGATAN: DATA PIAGAM SYAHADAT TIDAK VALID / TELAH DIMANIPULASI!', {
          tipe: 'PIAGAM_SYAHADAT',
          reg_no: muallaf[COL_MUALLAF.REG_NO],
          status: 'TAMPERED'
        });
      }
    }
    var expectedHashValid = Boolean(expectedHash && storedMlfHash && String(expectedHash).trim().toLowerCase() === storedMlfHash);
    var namaAsliRaw = String(muallaf[COL_MUALLAF.NAMA_ASLI] || '');
    var namaAsliOut = expectedHashValid ? namaAsliRaw : (namaAsliRaw ? namaAsliRaw.charAt(0) + '***' : '');
    return apiOk_({
      is_valid: true,
      tipe: 'PIAGAM_SYAHADAT',
      reg_no: muallaf[COL_MUALLAF.REG_NO],
      nama_asli: namaAsliOut,
      nama_hijrah: muallaf[COL_MUALLAF.NAMA_HIJRAH],
      tgl_syahadat: muallaf[COL_MUALLAF.TGL_SYAHADAT],
      pembimbing: muallaf[COL_MUALLAF.PEMBIMBING],
      status: 'APPROVED',
      hash_sha256: storedMlfHash,
      keabsahan: 'SAH TERCATAT DI DIVISI DAKWAH & PEMBINAAN MUALLAF APII'
    });
  }

  var matchesKas = dbFind('Sheet_Keuangan', null).filter(function(record) {
    return [COL_KEUANGAN.NO_VOUCHER, COL_KEUANGAN.NO_KWITANSI, COL_KEUANGAN.ID].some(function(key) {
      return cleanToken && record[key] === cleanToken;
    });
  });
  if (matchesKas.length > 1) return apiErr_('AMBIGUOUS_REFERENCE', 'Referensi perlu diperiksa oleh Bendahara.');
  var kas = matchesKas[0];
  if (kas) {
    if (!getPublicPortalConfig_(kas[COL_KEUANGAN.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
    var kasStatus = kas[COL_KEUANGAN.STATUS_APPROVAL];
    if (kasStatus !== 'APPROVED') {
      if (kasStatus === 'REJECTED' || kasStatus === 'DITOLAK') {
        return verifyPendingErr_('Bukti transaksi kas berstatus DITOLAK dan tidak sah.', {
          tipe: 'KWITANSI_KAS',
          id: kas[COL_KEUANGAN.ID],
          no_voucher: kas[COL_KEUANGAN.NO_VOUCHER],
          status: 'REJECTED',
          raw_status: kasStatus
        });
      }
      return verifyPendingErr_('Bukti transaksi kas belum berstatus APPROVED (Status saat ini: MENUNGGU_PENGESAHAN).', {
        tipe: 'KWITANSI_KAS',
        id: kas[COL_KEUANGAN.ID],
        no_voucher: kas[COL_KEUANGAN.NO_VOUCHER],
        status: 'MENUNGGU_PENGESAHAN',
        raw_status: kasStatus
      });
    }
    var safeKet = String(kas[COL_KEUANGAN.KETERANGAN] || '').replace(/\b(a\.n\.?|atas\s+nama)\s+[^|(\n]+/gi, '$1 Hamba Allah');
    return apiOk_({
      is_valid: true,
      tipe: 'KWITANSI_KAS',
      no_voucher: kas[COL_KEUANGAN.NO_VOUCHER],
      no_kwitansi: kas[COL_KEUANGAN.NO_KWITANSI],
      kantong_syariah: kas[COL_KEUANGAN.KANTONG_SYARIAH],
      nominal: Number(kas[COL_KEUANGAN.NOMINAL]) || 0,
      tanggal: kas[COL_KEUANGAN.TANGGAL],
      keterangan: safeKet,
      status: kasStatus,
      keabsahan: 'BUKTI KAS RESMI TERCATAT DI BUKU KAS UMUM (BKU) APII'
    });
  }

  return apiErr_('NOT_FOUND', 'Nomor atau kode verifikasi tidak ditemukan di basis data resmi Yayasan APII.');
}

function parseEditorialDateTime_(value) {
  var raw = String(value || '').trim();
  if (!raw) return { ok: true, date: null };
  var match = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  var date;
  if (match) {
    var y = Number(match[1]), mo = Number(match[2]), d = Number(match[3]), h = Number(match[4]), mi = Number(match[5]);
    var check = new Date(Date.UTC(y, mo - 1, d, h, mi));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== mo || check.getUTCDate() !== d || h > 23 || mi > 59) {
      return { ok: false, error: 'Tanggal atau jam publikasi tidak valid.' };
    }
    date = new Date(y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2) + 'T' + ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2) + ':00+07:00');
  } else {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(raw)) return { ok: false, error: 'Gunakan tanggal dan jam ISO atau waktu lokal Asia/Jakarta.' };
    date = new Date(raw);
  }
  return date && !isNaN(date.getTime()) ? { ok: true, date: date } : { ok: false, error: 'Tanggal atau jam publikasi tidak valid.' };
}

function getEditorialScheduleMap_(wilayahId) {
  var filter = wilayahId ? { wilayah_id: wilayahId } : null;
  var rows = dbFind('Sheet_EditorialSchedule', filter);
  var map = {};
  rows.forEach(function(row) {
    var id = String(row[COL_EDITORIAL_SCHEDULE.CONTENT_ID] || '');
    if (!id) return;
    if (map[id]) {
      map[id] = { ambiguous: true };
      return;
    }
    map[id] = {
      publish_at: row[COL_EDITORIAL_SCHEDULE.PUBLISH_AT] || '',
      expire_at: row[COL_EDITORIAL_SCHEDULE.EXPIRE_AT] || '',
      timezone: row[COL_EDITORIAL_SCHEDULE.TIMEZONE] || 'Asia/Jakarta',
      review_at: row[COL_EDITORIAL_SCHEDULE.REVIEW_AT] || '',
      review_owner: row[COL_EDITORIAL_SCHEDULE.REVIEW_OWNER] || '',
      review_cycle: Number(row[COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 0
    };
  });
  return map;
}

function upsertEditorialSchedule_(contentId, wilayahId, payload, session) {
  var shouldAssignOwner = !!(payload && String(payload.status || '').toUpperCase() === 'PUBLISHED');
  if (!payload || (!shouldAssignOwner && payload.publish_at === undefined && payload.expire_at === undefined && payload.timezone === undefined && payload.review_at === undefined)) return { ok: true };
  var hasPublish = payload.publish_at !== undefined;
  var hasExpire = payload.expire_at !== undefined;
  var rows = dbFind('Sheet_EditorialSchedule', { content_id: contentId });
  if (rows.length > 1) return apiErr_('DATA_INTEGRITY', 'Jadwal konten memiliki lebih dari satu rekaman. Minta Superadmin memeriksa data sebelum menyimpan.');
  var publish = hasPublish ? parseEditorialDateTime_(payload.publish_at) : { ok: true, date: null };
  var expire = hasExpire ? parseEditorialDateTime_(payload.expire_at) : { ok: true, date: null };
  if (!publish.ok) return apiErr_('VALIDATION', publish.error);
  if (!expire.ok) return apiErr_('VALIDATION', expire.error);
  var timezone = String(payload.timezone || (rows.length ? rows[0][COL_EDITORIAL_SCHEDULE.TIMEZONE] : '') || 'Asia/Jakarta');
  if (timezone !== 'Asia/Jakarta') return apiErr_('VALIDATION', 'Zona waktu publikasi untuk situs APII harus Asia/Jakarta.');
  var priorPublish = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.PUBLISH_AT] || '') : '';
  var priorExpire = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.EXPIRE_AT] || '') : '';
  var priorReviewOwner = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.REVIEW_OWNER] || '') : '';
  var priorReviewOwnerUser = priorReviewOwner ? dbFindOne('Sheet_Users', { username: priorReviewOwner, wilayah_id: wilayahId }) : null;
  var priorReviewOwnerActive = !!(priorReviewOwnerUser && isTrueFlag_(priorReviewOwnerUser[COL_USERS.IS_ACTIVE]));
  var publishAt = hasPublish ? (publish.date ? publish.date.toISOString() : '') : priorPublish;
  var expireAt = hasExpire ? (expire.date ? expire.date.toISOString() : '') : priorExpire;
  var publishInstant = publishAt ? new Date(publishAt).getTime() : NaN;
  var expireInstant = expireAt ? new Date(expireAt).getTime() : NaN;
  if (isFinite(publishInstant) && isFinite(expireInstant) && publishInstant >= expireInstant) {
    return apiErr_('VALIDATION', 'Waktu akhir publikasi harus lebih lambat dari waktu mulai.');
  }
  var hasReview = payload.review_at !== undefined;
  var review = hasReview ? parseEditorialDateTime_(payload.review_at) : { ok: true, date: null };
  if (!review.ok) return apiErr_('VALIDATION', review.error);
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var priorReviewAt = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.REVIEW_AT] || '') : '';
  var reviewAt = hasReview ? (review.date ? review.date.toISOString() : '') : priorReviewAt;
  var reviewCycle = rows.length ? (Number(rows[0][COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 0) : 0;
  if (hasReview && reviewAt && reviewAt !== priorReviewAt) reviewCycle += 1;
  if (hasReview && !reviewAt) reviewCycle = 0;
  var values = {
    publish_at: publishAt,
    expire_at: expireAt,
    timezone: timezone,
    updated_by: session.username,
    updated_at: nowStr,
    review_at: reviewAt,
    review_owner: hasReview ? (reviewAt ? (rows.length && priorReviewAt === reviewAt && priorReviewOwnerActive ? priorReviewOwner : session.username) : '') : (priorReviewOwnerActive ? priorReviewOwner : String(session.username || '')),
    review_cycle: reviewCycle
  };
  if (!hasReview && rows.length && !shouldAssignOwner) {
    delete values.review_at;
    delete values.review_owner;
  }
  if (rows.length) {
    dbUpdate('Sheet_EditorialSchedule', COL_EDITORIAL_SCHEDULE.CONTENT_ID, contentId, values);
  } else {
    dbInsert('Sheet_EditorialSchedule', [contentId, wilayahId, values.publish_at, values.expire_at, values.timezone, values.updated_by, values.updated_at, values.review_at, values.review_owner, values.review_cycle]);
  }
  return { ok: true, schedule: values };
}

function validateEditorialSchedulePayload_(payload) {
  if (!payload || (payload.publish_at === undefined && payload.expire_at === undefined && payload.timezone === undefined && payload.review_at === undefined)) return { ok: true };
  var publish = parseEditorialDateTime_(payload.publish_at);
  var expire = parseEditorialDateTime_(payload.expire_at);
  if (!publish.ok) return apiErr_('VALIDATION', publish.error);
  if (!expire.ok) return apiErr_('VALIDATION', expire.error);
  if (payload.review_at !== undefined) {
    var review = parseEditorialDateTime_(payload.review_at);
    if (!review.ok) return apiErr_('VALIDATION', review.error);
  }
  if (payload.timezone !== undefined && String(payload.timezone) !== 'Asia/Jakarta') return apiErr_('VALIDATION', 'Zona waktu publikasi untuk situs APII harus Asia/Jakarta.');
  if (publish.date && expire.date && publish.date.getTime() >= expire.date.getTime()) return apiErr_('VALIDATION', 'Waktu akhir publikasi harus lebih lambat dari waktu mulai.');
  return { ok: true };
}

function validateEditorialScheduleStorage_(contentId, payload) {
  if (!payload || (payload.publish_at === undefined && payload.expire_at === undefined && payload.timezone === undefined && payload.review_at === undefined)) return { ok: true };
  var rows = dbFind('Sheet_EditorialSchedule', { content_id: contentId });
  return rows.length > 1 ? apiErr_('DATA_INTEGRITY', 'Jadwal konten memiliki lebih dari satu rekaman. Minta Superadmin memeriksa data sebelum menyimpan.') : { ok: true };
}

function isPublicPublishedRow_(r, scheduleMap) {
  var st = String(r[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED').toUpperCase();
  if (st === 'UNPUBLISHED' || st === 'DRAFT') return false;
  var id = String(r[COL_EDITORIAL_HISTORY.ID] || '');
  var schedule = scheduleMap ? scheduleMap[id] : null;
  if (!schedule && !scheduleMap) {
    var scheduleRows = dbFind('Sheet_EditorialSchedule', { content_id: id });
    if (scheduleRows.length > 1) return false;
    if (scheduleRows.length === 1) schedule = {
      publish_at: scheduleRows[0][COL_EDITORIAL_SCHEDULE.PUBLISH_AT],
      expire_at: scheduleRows[0][COL_EDITORIAL_SCHEDULE.EXPIRE_AT]
    };
  }
  if (schedule && schedule.ambiguous) return false;
  var now = Date.now();
  if (schedule && schedule.publish_at) {
    var publishAt = new Date(schedule.publish_at).getTime();
    if (!publishAt || isNaN(publishAt) || now < publishAt) return false;
  }
  if (schedule && schedule.expire_at) {
    var expireAt = new Date(schedule.expire_at).getTime();
    if (!expireAt || isNaN(expireAt) || now >= expireAt) return false;
  }
  return true;
}

function parseBoolSetting_(rawVal, defaultVal) {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    return Boolean(defaultVal);
  }
  var s = String(rawVal).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'ya' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'tidak' || s === 'off') return false;
  return Boolean(defaultVal);
}

function getPublicPortalConfig_(wilayahId) {
  var rows;
  try {
    rows = dbFind('Sheet_Settings', null);
  } catch (e) {
    throw new Error('Pengaturan layanan publik belum dapat dimuat. Silakan coba lagi.');
  }
  var globalMap = {};
  var tenantMap = {};
  var targetWilayah = String(wilayahId || 'DPP_PUSAT');
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][COL_SETTINGS.KEY] || '').trim().toUpperCase();
    var rowWilayah = String(rows[i][COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
    if (k) {
      var tenantMatch = k.match(/^TENANT:([^:]+):(.+)$/);
      if (tenantMatch) {
        if (tenantMatch[1] === targetWilayah) tenantMap[tenantMatch[2]] = rows[i][COL_SETTINGS.VALUE];
      } else if (rowWilayah !== 'DPP_PUSAT' && k.indexOf('PUBLIC_') === 0) {
        // Before tenant prefixes existed, public controls were stored as flat keys with a wilayah_id.
        if (rowWilayah === targetWilayah) tenantMap[k] = rows[i][COL_SETTINGS.VALUE];
      } else if (rowWilayah === 'DPP_PUSAT') {
        globalMap[k] = rows[i][COL_SETTINGS.VALUE];
      }
    }
  }
  // Tenant values override national defaults. Missing local settings follow DPP.
  var map = Object.assign({}, globalMap, tenantMap);
  // DPP settings are the national availability ceiling. A DPW can hide an
  // available feature locally, but cannot reopen a feature disabled by DPP.
  if (targetWilayah !== 'DPP_PUSAT') {
    var publicFeatureCaps = [
      ['PUBLIC_SHOW_VERIFIKASI', false], ['PUBLIC_SHOW_PROFIL', true], ['PUBLIC_SHOW_WARTA', true],
      ['PUBLIC_SHOW_AGENDA', true], ['PUBLIC_SHOW_INFAQ', true], ['PUBLIC_SHOW_DONASI', true],
      ['PUBLIC_SHOW_TRANSPARANSI', true], ['PUBLIC_SHOW_DAFTAR', true], ['PUBLIC_SHOW_PETA', true],
      ['PUBLIC_SHOW_KONSULTASI', true], ['PUBLIC_SHOW_ADVOKASI', true], ['PUBLIC_SHOW_KONTAK', true]
    ];
    publicFeatureCaps.forEach(function(item) {
      if (!parseBoolSetting_(globalMap[item[0]], item[1])) map[item[0]] = 'FALSE';
    });
  }

  var rawStatus = String(map['PUBLIC_KTA_STATUS'] || 'BUKA').trim().toUpperCase();
  var ktaStatus = (rawStatus === 'BUKA' || rawStatus === 'PENDING' || rawStatus === 'TUTUP') ? rawStatus : 'BUKA';

  var sectionCopy = {};
  if (map['PUBLIC_SECTION_COPY']) {
    var normalizedCopy = normalizePublicSectionCopySetting_(map['PUBLIC_SECTION_COPY']);
    if (normalizedCopy.ok) sectionCopy = normalizedCopy.data.copy;
  }
  var allowedSectionOrder = ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
  var sectionOrder = [];
  if (map['PUBLIC_SECTION_ORDER']) {
    try {
      var rawSectionOrder = typeof map['PUBLIC_SECTION_ORDER'] === 'string' ? JSON.parse(map['PUBLIC_SECTION_ORDER']) : map['PUBLIC_SECTION_ORDER'];
      if (Array.isArray(rawSectionOrder)) {
        for (var soi = 0; soi < rawSectionOrder.length; soi++) {
          var sectionKey = String(rawSectionOrder[soi] || '').trim().toLowerCase();
          if (allowedSectionOrder.indexOf(sectionKey) !== -1 && sectionOrder.indexOf(sectionKey) === -1) sectionOrder.push(sectionKey);
        }
      }
    } catch (eOrder) { sectionOrder = []; }
  }
  for (var soDefault = 0; soDefault < allowedSectionOrder.length; soDefault++) {
    if (sectionOrder.indexOf(allowedSectionOrder[soDefault]) === -1) sectionOrder.push(allowedSectionOrder[soDefault]);
  }

  var defaultModules = getDefaultPublicModuleLayout_();
  var dppModules = normalizePublicModuleLayoutSetting_(globalMap.PUBLIC_MODULE_LAYOUT, 'DPP_PUSAT');
  var localModules = normalizePublicModuleLayoutSetting_(map.PUBLIC_MODULE_LAYOUT, targetWilayah);
  var dppModuleById = {};
  var localModuleById = {};
  (dppModules.ok ? dppModules.data.modules : defaultModules).forEach(function(item) { dppModuleById[item.id] = item; });
  (localModules.ok ? localModules.data.modules : (targetWilayah === 'DPP_PUSAT' ? defaultModules : (dppModules.ok ? dppModules.data.modules : defaultModules))).forEach(function(item) { localModuleById[item.id] = item; });
  var moduleLayout = defaultModules.map(function(defaultItem) {
    var localItem = localModuleById[defaultItem.id] || defaultItem;
    var nationalItem = dppModuleById[defaultItem.id] || defaultItem;
    var sourceMode = String(localItem.source || 'tenant');
    if (targetWilayah === 'DPP_PUSAT') return localItem;
    if (!nationalItem.visible) {
      localItem = Object.assign({}, localItem, { visible: false });
    }
    if (sourceMode === 'follow_dpp' || sourceMode === 'locked') {
      return Object.assign({}, nationalItem, {
        id: localItem.id,
        visible: sourceMode === 'locked' ? Boolean(nationalItem.visible) : Boolean(localItem.visible && nationalItem.visible),
        source: sourceMode,
        after: localItem.after || nationalItem.after
      });
    }
    if (sourceMode === 'combined') {
      return Object.assign({}, localItem, {
        visible: Boolean(localItem.visible && nationalItem.visible),
        title: String(localItem.title || nationalItem.title || ''),
        body: [nationalItem.body, localItem.body].filter(Boolean).join('\n\n'),
        image_url: localItem.image_url || nationalItem.image_url,
        image_alt: localItem.image_alt || nationalItem.image_alt
      });
    }
    return Object.assign({}, localItem, { visible: Boolean(localItem.visible && nationalItem.visible) });
  });

  var branding = {};
  if (map['PUBLIC_BRANDING']) {
    try {
      var parsedBranding = typeof map['PUBLIC_BRANDING'] === 'string'
        ? JSON.parse(map['PUBLIC_BRANDING'])
        : map['PUBLIC_BRANDING'];
      if (parsedBranding && typeof parsedBranding === 'object' && !Array.isArray(parsedBranding)) {
        branding = parsedBranding;
      }
    } catch (e3) {
      branding = {};
    }
  }
  var globalBranding = {};
  if (globalMap.PUBLIC_BRANDING) {
    try {
      var parsedGlobalBranding = typeof globalMap.PUBLIC_BRANDING === 'string'
        ? JSON.parse(globalMap.PUBLIC_BRANDING)
        : globalMap.PUBLIC_BRANDING;
      if (parsedGlobalBranding && typeof parsedGlobalBranding === 'object' && !Array.isArray(parsedGlobalBranding)) globalBranding = parsedGlobalBranding;
    } catch (e5) { globalBranding = {}; }
  }
  var pendingBrandDraft = String(targetWilayah === 'DPP_PUSAT'
    ? (map.PUBLIC_BRANDING_DRAFT || '')
    : (tenantMap.PUBLIC_BRANDING_DRAFT || '')).trim();
  function safeBrandColor_(value, fallback) {
    var color = String(value || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(color) ? color.toUpperCase() : fallback;
  }
  function safeBrandLogo_(value) {
    var logo = String(value || '').trim();
    if (!logo || logo.length > 1000 || /[\u0000-\u001f\u007f]/.test(logo)) return '';
    if (/^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(logo)) return logo;
    if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(logo) && !/(^|\/)\.\.(?:\/|$)/.test(logo) && !logo.startsWith('//')) return logo;
    return '';
  }
  var faviconUrl = safeBrandLogo_(branding.favicon_url || branding.faviconUrl) ||
    (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.favicon_url || globalBranding.faviconUrl) : '') ||
    safeBrandLogo_(branding.logo_url || branding.logoUrl) || './logo_apii.png';
  var logoDarkUrl = safeBrandLogo_(branding.logo_dark_url || branding.logoDarkUrl) ||
    (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.logo_dark_url || globalBranding.logoDarkUrl) : '') || '';
  var heroImageUrl = safeBrandLogo_(branding.hero_image_url || branding.heroImageUrl) ||
    (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.hero_image_url || globalBranding.heroImageUrl) : '') || '';
  var heroImageAlt = String(branding.hero_image_alt || branding.heroImageAlt || (targetWilayah !== 'DPP_PUSAT' ? (globalBranding.hero_image_alt || globalBranding.heroImageAlt || '') : '')).replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 200);
  var secondaryColor = safeBrandColor_(branding.secondary_color || branding.secondaryColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.secondary_color || globalBranding.secondaryColor, '#0F4A2E') : '#0F4A2E');
  var fontFamily = ['Jost', 'Source Serif 4'].indexOf(String(branding.font_family || branding.fontFamily || '')) !== -1
    ? String(branding.font_family || branding.fontFamily) : (targetWilayah !== 'DPP_PUSAT' && ['Jost', 'Source Serif 4'].indexOf(String(globalBranding.font_family || globalBranding.fontFamily || '')) !== -1 ? String(globalBranding.font_family || globalBranding.fontFamily) : 'Jost');

  var legacyInfaq = parseBoolSetting_(map.PUBLIC_SHOW_INFAQ, true);
  var donasi = parseBoolSetting_(map.PUBLIC_SHOW_DONASI, legacyInfaq);
  var transparansi = parseBoolSetting_(map.PUBLIC_SHOW_TRANSPARANSI, legacyInfaq);
  var siteStatus = String(map.PUBLIC_SITE_STATUS || 'ACTIVE').trim().toUpperCase();
  if (['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].indexOf(siteStatus) === -1) siteStatus = 'ACTIVE';
  if (targetWilayah !== 'DPP_PUSAT') {
    var regionRow = dbFindOne('Sheet_Wilayah', { id: targetWilayah });
    var regionState = wilayahDecisionMap_()[targetWilayah];
    if (!regionRow || !isTrueFlag_(regionRow[COL_WILAYAH.IS_ACTIVE])) siteStatus = 'FROZEN';
    else if (regionState && !['LIVE', 'PAUSED'].includes(regionState.phase)) siteStatus = 'PREPARATION';
  }
  var paused = regionState && regionState.phase === 'PAUSED';
  if (paused) donasi = false;
  return {
    site_status: siteStatus,
    site_status_message: String(map.PUBLIC_SITE_STATUS_MESSAGE || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 240),
    show_verifikasi: siteStatus === 'ACTIVE' && parseBoolSetting_(map['PUBLIC_SHOW_VERIFIKASI'], false),
    show_profil: parseBoolSetting_(map['PUBLIC_SHOW_PROFIL'], true),
    show_warta: parseBoolSetting_(map['PUBLIC_SHOW_WARTA'], true),
    show_agenda: !paused && parseBoolSetting_(map['PUBLIC_SHOW_AGENDA'], true),
    show_infaq: donasi || transparansi,
    show_donasi: donasi,
    show_transparansi: transparansi,
    show_daftar: !paused && parseBoolSetting_(map['PUBLIC_SHOW_DAFTAR'], true),
    show_peta: parseBoolSetting_(map['PUBLIC_SHOW_PETA'], true),
    show_konsultasi: !paused && parseBoolSetting_(map['PUBLIC_SHOW_KONSULTASI'], true),
    show_advokasi: !paused && parseBoolSetting_(map['PUBLIC_SHOW_ADVOKASI'], true),
    show_kontak: parseBoolSetting_(map['PUBLIC_SHOW_KONTAK'], true),
    kta_status: ktaStatus,
    kta_message: String(map['PUBLIC_KTA_MESSAGE'] || ''),
    section_copy: sectionCopy,
    section_order: sectionOrder,
    module_layout: moduleLayout,
    branding_review_status: pendingBrandDraft ? 'PENDING_REVIEW' : 'APPROVED',
    branding: {
      logo_url: safeBrandLogo_(branding.logo_url || branding.logoUrl) || (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.logo_url || globalBranding.logoUrl) : '') || './logo_apii.png',
      logo_dark_url: logoDarkUrl,
      favicon_url: faviconUrl,
      hero_image_url: heroImageUrl,
      hero_image_alt: heroImageAlt,
      primary_color: safeBrandColor_(branding.primary_color || branding.primaryColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.primary_color || globalBranding.primaryColor, '#155C39') : '#155C39'),
      secondary_color: secondaryColor,
      accent_color: safeBrandColor_(branding.accent_color || branding.accentColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.accent_color || globalBranding.accentColor, '#C7A34A') : '#C7A34A'),
      surface_color: safeBrandColor_(branding.surface_color || branding.surfaceColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.surface_color || globalBranding.surfaceColor, '#FAFAF7') : '#FAFAF7'),
      font_family: fontFamily
    }
  };
}

function getDefaultPublicModuleLayout_() {
  var ids = ['kepala_halaman', 'navigasi', 'foto_utama', 'sorotan_kegiatan', 'kaki_halaman', 'profil', 'visi_misi', 'empat_pilar', 'pengurus', 'sambutan_ketua', 'statistik', 'peta_wilayah', 'mitra', 'kontak', 'media_sosial', 'berita', 'maklumat', 'agenda', 'artikel_ilmiah', 'kajian', 'galeri_foto', 'galeri_video', 'program', 'unduhan', 'faq', 'halaman_khusus', 'kta', 'donasi', 'transparansi', 'konsultasi', 'advokasi', 'verifikasi', 'rsvp', 'privasi'];
  var after = ['kontak', 'kontak', 'beranda', 'agenda', 'kontak', 'profil', 'profil', 'profil', 'profil', 'profil', 'peta', 'peta', 'kontak', 'kontak', 'kontak', 'warta', 'warta', 'agenda', 'warta', 'agenda', 'beranda', 'beranda', 'infaq', 'kontak', 'kontak', 'kontak', 'daftar', 'infaq', 'infaq', 'layanan', 'layanan', 'verifikasi', 'agenda', 'kontak'];
  return ids.map(function(id, index) {
    return { id: id, order: index, visible: false, source: 'tenant', layout: 'standard', after: after[index], title: '', body: '', image_url: '', image_alt: '' };
  });
}

function normalizePublicModuleLayoutSetting_(value, wilayahId) {
  var raw = value;
  if (raw === undefined || raw === null || raw === '') return { ok: true, data: { modules: getDefaultPublicModuleLayout_() } };
  if (typeof raw === 'string') {
    if (raw.length > 48000) return apiErr_('VALIDATION', 'Konfigurasi modul publik melebihi batas ukuran.');
    try { raw = JSON.parse(raw); } catch (_parseError) { return apiErr_('VALIDATION', 'Format konfigurasi modul publik tidak valid.'); }
  }
  var rows = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.modules) ? raw.modules : null);
  if (!rows || rows.length !== 34) return apiErr_('VALIDATION', 'Konfigurasi harus memuat tepat 34 modul publik.');
  var defaults = getDefaultPublicModuleLayout_();
  var allowedIds = defaults.map(function(item) { return item.id; });
  var allowedAfter = ['beranda', 'profil', 'peta', 'warta', 'agenda', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
  var allowedLayouts = ['standard', 'feature', 'cards', 'list'];
  var allowedSources = wilayahId === 'DPP_PUSAT' ? ['tenant', 'follow_dpp', 'combined', 'locked'] : ['tenant', 'follow_dpp', 'combined'];
  var repeatableModuleIds = ['sorotan_kegiatan', 'galeri_foto', 'galeri_video', 'program'];
  var seen = {};
  var result = [];
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || typeof row !== 'object' || Array.isArray(row)) return apiErr_('VALIDATION', 'Setiap modul harus berupa objek konfigurasi.');
    var id = String(row.id || '');
    if (allowedIds.indexOf(id) === -1 || seen[id]) return apiErr_('VALIDATION', 'ID modul tidak dikenal atau duplikat.');
    seen[id] = true;
    var source = String(row.source || 'tenant');
    var layout = String(row.layout || 'standard');
    var targetSection = String(row.after || defaults[i].after);
    var moduleOrder = Number(row.order !== undefined ? row.order : i);
    var title = String(row.title || '').trim();
    var body = String(row.body || '').trim();
    var imageUrl = String(row.image_url || '').trim();
    var imageAlt = String(row.image_alt || '').trim();
    var rawItems = row.items === undefined || row.items === null ? [] : row.items;
    if (!Array.isArray(rawItems)) return apiErr_('VALIDATION', 'Daftar konten berulang harus berupa daftar item.');
    if (repeatableModuleIds.indexOf(id) === -1 && rawItems.length) return apiErr_('VALIDATION', 'Modul ini tidak mendukung beberapa rekaman konten.');
    if (rawItems.length > 8) return apiErr_('VALIDATION', 'Setiap modul berulang dapat memuat paling banyak 8 rekaman.');
    if (allowedSources.indexOf(source) === -1) return apiErr_('VALIDATION', 'Sumber modul tidak diizinkan untuk wilayah ini.');
    if (allowedLayouts.indexOf(layout) === -1 || allowedAfter.indexOf(targetSection) === -1 || !isFinite(moduleOrder) || Math.floor(moduleOrder) !== moduleOrder || moduleOrder < 0 || moduleOrder > 33) return apiErr_('VALIDATION', 'Tata letak atau posisi modul tidak dikenal.');
    if (title.length > 140 || body.length > 1200 || imageAlt.length > 200 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(title + body + imageAlt)) return apiErr_('VALIDATION', 'Teks modul melebihi batas atau memuat karakter kontrol.');
    if (imageUrl.length > 1000 || (imageUrl && !(/^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(imageUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(imageUrl) && !/(^|\/)\.\.(?:\/|$)/.test(imageUrl) && !imageUrl.startsWith('//'))))) return apiErr_('VALIDATION', 'Gambar modul harus memakai URL HTTPS atau path lokal aman.');
    var items = [];
    for (var itemIndex = 0; itemIndex < rawItems.length; itemIndex++) {
      var rawItem = rawItems[itemIndex];
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) return apiErr_('VALIDATION', 'Setiap rekaman modul harus berupa objek.');
      var itemTitle = String(rawItem.title || '').trim();
      var itemBody = String(rawItem.body || '').trim();
      var itemMediaUrl = String(rawItem.media_url || rawItem.image_url || '').trim();
      var itemAlt = String(rawItem.image_alt || rawItem.alt || '').trim();
      if (!itemTitle || itemTitle.length > 140 || itemBody.length > 1200 || itemAlt.length > 200 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(itemTitle + itemBody + itemAlt)) return apiErr_('VALIDATION', 'Judul, isi, atau teks alternatif rekaman tidak valid.');
      if (itemMediaUrl.length > 1000 || (itemMediaUrl && !(/^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(itemMediaUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(itemMediaUrl) && !/(^|\/)\.\.(?:\/|$)/.test(itemMediaUrl) && !itemMediaUrl.startsWith('//'))))) return apiErr_('VALIDATION', 'Media rekaman harus memakai URL HTTPS atau path lokal aman.');
      items.push({ title: itemTitle, body: itemBody, media_url: itemMediaUrl, image_alt: itemAlt });
    }
    result.push({ id: id, order: moduleOrder, visible: row.visible === true || String(row.visible).toUpperCase() === 'TRUE', source: source, layout: layout, after: targetSection, title: title, body: body, image_url: imageUrl, image_alt: imageAlt, items: items });
  }
  if (result.length !== allowedIds.length) return apiErr_('VALIDATION', 'Ada modul yang hilang dari konfigurasi.');
  var orderValues = result.map(function(item) { return item.order; }).sort(function(a, b) { return a - b; });
  for (var orderIndex = 0; orderIndex < 34; orderIndex++) {
    if (orderValues[orderIndex] !== orderIndex) return apiErr_('VALIDATION', 'Urutan setiap modul harus unik dari 0 sampai 33.');
  }
  var encoded = JSON.stringify({ version: 1, modules: result });
  if (encoded.length > 48000) return apiErr_('VALIDATION', 'Total konten modul melebihi batas penyimpanan.');
  return apiOk_({ modules: result, value: encoded });
}

function normalizePublicSectionCopySetting_(value) {
  var raw = value;
  if (typeof raw === 'string') {
    if (raw.length > 12000) return apiErr_('VALIDATION', 'Teks halaman publik melebihi batas ukuran.');
    try { raw = JSON.parse(raw); } catch (_parseError) { return apiErr_('VALIDATION', 'Format teks halaman publik tidak valid.'); }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return apiErr_('VALIDATION', 'Teks halaman publik harus berupa objek bidang teks.');

  var limits = {
    ticker: 180,
    hero_title: 180,
    hero_subtitle: 600,
    profil_heading: 100,
    peta_heading: 100,
    warta_heading: 100,
    agenda_heading: 100,
    infaq_heading: 100,
    daftar_heading: 100,
    konsultasi_heading: 100,
    advokasi_heading: 100,
    verifikasi_heading: 100,
    kontak_heading: 100
  };
  var result = {};
  for (var key in raw) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) continue;
    if (!Object.prototype.hasOwnProperty.call(limits, key)) return apiErr_('VALIDATION', 'Bidang teks halaman publik tidak dikenal: ' + String(key).slice(0, 60));
    if (typeof raw[key] !== 'string' && typeof raw[key] !== 'number') return apiErr_('VALIDATION', 'Nilai teks halaman publik harus berupa teks.');
    var text = String(raw[key]).trim();
    if (text.length > limits[key] || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) {
      return apiErr_('VALIDATION', 'Teks ' + key + ' melebihi batas atau memuat karakter kontrol.');
    }
    result[key] = text;
  }
  return apiOk_({ copy: result, value: JSON.stringify(result) });
}

function getActiveEditorialDistributionsForTarget_(wilayahId) {
  var rows = [];
  try { rows = dbFind('Sheet_EditorialDistribution', { target_wilayah_id: wilayahId }) || []; } catch (distributionReadError) {
    Logger.log('Editorial distribution read warning: ' + distributionReadError.message);
    return [];
  }
  var byContent = Object.create(null);
  rows.forEach(function(row) {
    if (String(row[COL_EDITORIAL_DISTRIBUTION.STATUS] || '').toUpperCase() !== 'ACTIVE') return;
    var contentId = String(row[COL_EDITORIAL_DISTRIBUTION.CONTENT_ID] || '');
    if (!contentId) return;
    if (!byContent[contentId]) byContent[contentId] = [];
    byContent[contentId].push(row);
  });
  return Object.keys(byContent).filter(function(id) { return byContent[id].length === 1; }).map(function(id) { return byContent[id][0]; });
}

function editorialDistributionDto_(row) {
  return {
    distribution_id: row[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID],
    content_id: row[COL_EDITORIAL_DISTRIBUTION.CONTENT_ID],
    source_wilayah_id: row[COL_EDITORIAL_DISTRIBUTION.SOURCE_WILAYAH_ID],
    target_wilayah_id: row[COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID],
    status: row[COL_EDITORIAL_DISTRIBUTION.STATUS],
    approved_by: row[COL_EDITORIAL_DISTRIBUTION.APPROVED_BY],
    approved_at: row[COL_EDITORIAL_DISTRIBUTION.APPROVED_AT],
    withdrawn_by: row[COL_EDITORIAL_DISTRIBUTION.WITHDRAWN_BY],
    withdrawn_at: row[COL_EDITORIAL_DISTRIBUTION.WITHDRAWN_AT],
    reason: row[COL_EDITORIAL_DISTRIBUTION.REASON],
    updated_at: row[COL_EDITORIAL_DISTRIBUTION.UPDATED_AT]
  };
}

function mapDistributedEditorialRow_(row, distribution, scheduleMap) {
  var dto = mapPublicContentRow_(row, scheduleMap);
  dto.shared_readonly = true;
  dto.source_wilayah_id = row[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT';
  dto.distribution_id = distribution[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID];
  dto.distribution_status = 'ACTIVE';
  dto.target_wilayah_id = distribution[COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID];
  return dto;
}

function editorialDtoTimestamp_(dto) {
  var date = dto && dto.updated_at ? parseDateString_(dto.updated_at) : null;
  return date && !isNaN(date.getTime()) ? date.getTime() : 0;
}

function editorialDtoEventTimestamp_(dto) {
  var date = dto && dto.event_start_at ? parseDateString_(dto.event_start_at) : (dto && dto.event_date ? parseDateString_(dto.event_date) : null);
  return date && !isNaN(date.getTime()) ? date.getTime() : Number.MAX_SAFE_INTEGER;
}

function getDistributedEditorialDtosForTarget_(wilayahId, kategori) {
  if (!wilayahId || wilayahId === 'DPP_PUSAT' || wilayahId === 'ALL') return [];
  var activeRows = getActiveEditorialDistributionsForTarget_(wilayahId);
  if (!activeRows.length) return [];
  var scheduleMap = getEditorialScheduleMap_('DPP_PUSAT');
  var rows = [];
  activeRows.forEach(function(distribution) {
    if (String(distribution[COL_EDITORIAL_DISTRIBUTION.SOURCE_WILAYAH_ID] || '') !== 'DPP_PUSAT') return;
    var source = dbFindOne('Sheet_EditorialHistory', { id: distribution[COL_EDITORIAL_DISTRIBUTION.CONTENT_ID] });
    if (!source || String(source[COL_EDITORIAL_HISTORY.WILAYAH_ID] || '') !== 'DPP_PUSAT') return;
    var sourceCategory = String(source[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase();
    if (['WARTA', 'AGENDA'].indexOf(sourceCategory) === -1 || (kategori && sourceCategory !== kategori)) return;
    if (!isPublicPublishedRow_(source, scheduleMap)) return;
    rows.push(mapDistributedEditorialRow_(source, distribution, scheduleMap));
  });
  return rows;
}

function handleGetPublicContent_(wilayahSlug) {
  var slug = wilayahSlug || 'pusat';
  var wilayahId = resolvePublicWilayahId_(slug);
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });

  var config = getPublicPortalConfig_(wilayahId);
  if (config.site_status !== 'ACTIVE') {
    return apiOk_({ wilayah: { id: wilayahId, nama: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'APII', slug: wilayahRow ? wilayahRow[COL_WILAYAH.SLUG] : slug }, warta_maklumat: [], public_config: config });
  }
  var scheduleMap = getEditorialScheduleMap_(wilayahId);
  function publishedWarta(id) {
    var rows = dbFind('Sheet_EditorialHistory', { wilayah_id: id }).filter(function(row) {
      return String(row[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase() !== 'AGENDA' && isPublicPublishedRow_(row, scheduleMap);
    });
    return sortPublishedEditorialRows_(rows, false).slice(0, 100);
  }
  // Public sites are tenant-owned. National content must be explicitly
  // republished to a tenant instead of silently appearing as a fallback.
  var wartaList = config.show_warta ? publishedWarta(wilayahId) : [];
  var wartaDtos = wartaList.map(function(row) { return mapPublicContentRow_(row, scheduleMap); });
  if (config.show_warta && wilayahId !== 'DPP_PUSAT') {
    wartaDtos = wartaDtos.concat(getDistributedEditorialDtosForTarget_(wilayahId, 'WARTA'));
    wartaDtos.sort(function(a, b) { return editorialDtoTimestamp_(b) - editorialDtoTimestamp_(a); });
    wartaDtos = wartaDtos.slice(0, 100);
  }

  return apiOk_({
    wilayah: {
      id: wilayahId,
      nama: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Dewan Pimpinan Pusat (DPP)',
      slug: wilayahRow ? wilayahRow[COL_WILAYAH.SLUG] : slug,
      alamat: wilayahRow ? wilayahRow[COL_WILAYAH.ALAMAT] : 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450'
    },
    warta_maklumat: wartaDtos,
    public_config: config
  });
}

function handleGetPublicCauses_(wilayahParam) {
  var filterWilayah = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!filterWilayah) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var causesConfig = getPublicPortalConfig_(filterWilayah);
  if (causesConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Situs wilayah sedang tidak melayani permintaan publik.');
  if (!causesConfig.show_donasi) return apiErr_('FEATURE_DISABLED', 'Informasi donasi sedang tidak tersedia.');
  var raw = dbFind('Sheet_Causes', { wilayah_id: filterWilayah });
  var list = [];
  for (var i = 0; i < raw.length; i++) {
    var row = raw[i];
    if (!isOpenDonationCause_(row, filterWilayah)) continue;
    list.push(mapCauseRow_(row));
    if (list.length === 200) break;
  }
  return apiOk_({ list: list });
}

function handleGetPublicPaymentAccounts_(wilayahParam) {
  var wilayahId = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var config = getPublicPortalConfig_(wilayahId);
  if (config.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Informasi pembayaran wilayah sedang tidak tersedia.');
  if (!config.show_donasi) return apiErr_('FEATURE_DISABLED', 'Informasi donasi sedang tidak tersedia.');
  var rows = dbFind('Sheet_Accounts', { wilayah_id: wilayahId }) || [];
  var accounts = rows.filter(function(row) {
    var type = String(row[COL_ACCOUNTS.TIPE_AKUN] || '').trim().toUpperCase();
    return isTrueFlag_(row[COL_ACCOUNTS.IS_ACTIVE]) && (type === 'BANK' || type === 'QRIS');
  }).map(function(row) {
    return {
      id: String(row[COL_ACCOUNTS.ID] || ''),
      wilayah_id: wilayahId,
      nama_akun: String(row[COL_ACCOUNTS.NAMA_AKUN] || ''),
      no_rekening: String(row[COL_ACCOUNTS.NO_REKENING] || ''),
      atas_nama: String(row[COL_ACCOUNTS.ATAS_NAMA] || ''),
      tipe_akun: String(row[COL_ACCOUNTS.TIPE_AKUN] || '').toUpperCase()
    };
  });
  accounts = accounts.concat(PaymentDestinations.published(paymentDecisionEvents_(wilayahId)));
  accounts.sort(function(a, b) { return a.nama_akun.localeCompare(b.nama_akun, 'id'); });
  return apiOk_({ wilayah_id: wilayahId, accounts: accounts });
}

function handleGetPublicAgenda_(wilayahParam) {
  var wilayahId = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var agendaPublicConfig = getPublicPortalConfig_(wilayahId);
  if (agendaPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Situs wilayah sedang tidak melayani permintaan publik.');
  if (!agendaPublicConfig.show_agenda) return apiErr_('FEATURE_DISABLED', 'Agenda publik sedang tidak tersedia.');
  var raw = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId });
  var scheduleMap = getEditorialScheduleMap_(wilayahId);
  var agendaRows = raw.filter(function(r) {
    return String(r[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase() === 'AGENDA' && isPublicPublishedRow_(r, scheduleMap);
  });
  agendaRows = sortPublishedEditorialRows_(agendaRows, true).slice(0, 100);
  var agendaDtos = agendaRows.map(function(row) { return addAgendaRegistrationSummary_(mapPublicContentRow_(row, scheduleMap)); });
  agendaDtos = agendaDtos.concat(getDistributedEditorialDtosForTarget_(wilayahId, 'AGENDA'));
  agendaDtos = agendaDtos.map(addAgendaRegistrationSummary_);
  agendaDtos.sort(function(a, b) {
    return editorialDtoEventTimestamp_(a) - editorialDtoEventTimestamp_(b) || editorialDtoTimestamp_(b) - editorialDtoTimestamp_(a);
  });
  agendaDtos = agendaDtos.slice(0, 100);
  return apiOk_({
    wilayah_id: wilayahId,
    list: agendaDtos
  });
}

function getAgendaRegistrationSettings_(agendaId) {
  var rows = dbFind('Sheet_Agenda_Registration', { agenda_id: agendaId });
  if (rows.length > 1) return { ok: false, error: apiErr_('DATA_INTEGRITY', 'Konfigurasi pendaftaran agenda ganda ditemukan.') };
  var row = rows[0] || null;
  return { ok: true, row: row, settings: {
    capacity: row ? Math.max(0, Number(row[COL_AGENDA_REGISTRATION.CAPACITY]) || 0) : 0,
    waitlist_capacity: row ? Math.max(0, Number(row[COL_AGENDA_REGISTRATION.WAITLIST_CAPACITY]) || 0) : 0,
    registration_closes_at: row ? String(row[COL_AGENDA_REGISTRATION.REGISTRATION_CLOSES_AT] || '') : '',
    promotion_window_hours: row ? Math.min(168, Math.max(1, Number(row[COL_AGENDA_REGISTRATION.PROMOTION_WINDOW_HOURS]) || 24)) : 24,
    event_start_at: row ? String(row[COL_AGENDA_REGISTRATION.EVENT_START_AT] || '') : '',
    event_state: row ? String(row[COL_AGENDA_REGISTRATION.EVENT_STATE] || 'SCHEDULED').toUpperCase() : 'SCHEDULED',
    event_change_note: row ? String(row[COL_AGENDA_REGISTRATION.EVENT_CHANGE_NOTE] || '') : '',
    notice_cycle: row ? Math.max(0, Number(row[COL_AGENDA_REGISTRATION.NOTICE_CYCLE]) || 0) : 0,
    notice_completed_at: row ? String(row[COL_AGENDA_REGISTRATION.NOTICE_COMPLETED_AT] || '') : '',
    notice_completed_by: row ? String(row[COL_AGENDA_REGISTRATION.NOTICE_COMPLETED_BY] || '') : ''
  } };
}

function promoteAgendaWaitlist_(agendaId) {
  var config = getAgendaRegistrationSettings_(agendaId);
  if (!config.ok) return config;
  var now = new Date();
  var nowIso = now.toISOString();
  var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
  var expiredIds = [];
  rows.forEach(function(row) {
    if (String(row[COL_AGENDA_RSVPS.STATUS] || '').toUpperCase() !== 'PROMOTED_PENDING') return;
    var deadline = String(row[COL_AGENDA_RSVPS.CONFIRMATION_DEADLINE] || '');
    var deadlineInstant = deadline ? new Date(deadline).getTime() : NaN;
    if (isFinite(deadlineInstant) && deadlineInstant <= now.getTime()) {
      dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, row[COL_AGENDA_RSVPS.ID], { status: 'CANCELLED', status_updated_at: nowIso, confirmation_deadline: '' });
      expiredIds.push(String(row[COL_AGENDA_RSVPS.ID]));
    }
  });
  rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
  if (config.settings.event_state !== 'SCHEDULED') return { ok: true, promoted: [], expired: expiredIds, settings: config.settings };
  var reservedSeats = 0;
  rows.forEach(function(row) {
    var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') reservedSeats += Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
  });
  var available = config.settings.capacity > 0 ? Math.max(0, config.settings.capacity - reservedSeats) : Number.MAX_SAFE_INTEGER;
  var waitlisted = rows.filter(function(row) { return String(row[COL_AGENDA_RSVPS.STATUS] || '').toUpperCase() === 'WAITLISTED'; });
  waitlisted.sort(function(a, b) {
    var aDate = parseDateString_(a[COL_AGENDA_RSVPS.CREATED_AT]);
    var bDate = parseDateString_(b[COL_AGENDA_RSVPS.CREATED_AT]);
    return (aDate && !isNaN(aDate.getTime()) ? aDate.getTime() : 0) - (bDate && !isNaN(bDate.getTime()) ? bDate.getTime() : 0);
  });
  var promoted = [];
  var deadlineIso = new Date(now.getTime() + config.settings.promotion_window_hours * 60 * 60 * 1000).toISOString();
  for (var i = 0; i < waitlisted.length; i++) {
    var partySize = Math.max(1, Number(waitlisted[i][COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    if (partySize > available) break;
    dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, waitlisted[i][COL_AGENDA_RSVPS.ID], { status: 'PROMOTED_PENDING', status_updated_at: nowIso, confirmation_deadline: deadlineIso });
    available -= partySize;
    promoted.push(String(waitlisted[i][COL_AGENDA_RSVPS.ID]));
  }
  return { ok: true, promoted: promoted, expired: expiredIds, settings: config.settings };
}

function addAgendaRegistrationSummary_(dto) {
  if (!dto || String(dto.kategori || '').toUpperCase() !== 'AGENDA') return dto;
  var config = getAgendaRegistrationSettings_(dto.id);
  if (!config.ok) { dto.registration_open = false; dto.registration_integrity_error = true; return dto; }
  var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: dto.id });
  var confirmedSeats = 0, waitlistedSeats = 0;
  rows.forEach(function(row) {
    var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    var count = Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') confirmedSeats += count;
    else if (status === 'WAITLISTED') waitlistedSeats += count;
  });
  var closesAt = config.settings.registration_closes_at;
  var closeInstant = closesAt ? new Date(closesAt).getTime() : NaN;
  var isClosedByTime = isFinite(closeInstant) && Date.now() >= closeInstant;
  dto.registration_settings = config.settings;
  dto.event_start_at = config.settings.event_start_at;
  dto.event_state = config.settings.event_state;
  dto.event_change_note = config.settings.event_change_note;
  dto.participant_notice_pending = config.settings.notice_cycle > 0 && !config.settings.notice_completed_at;
  dto.participant_notice_cycle = config.settings.notice_cycle;
  dto.registration_summary = { confirmed_seats: confirmedSeats, pending_confirmation_seats: rows.filter(function(row) { return String(row[COL_AGENDA_RSVPS.STATUS] || '').toUpperCase() === 'PROMOTED_PENDING'; }).reduce(function(sum, row) { return sum + Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1); }, 0), waitlisted_seats: waitlistedSeats, remaining_seats: config.settings.capacity > 0 ? Math.max(0, config.settings.capacity - confirmedSeats) : null };
  dto.registration_open = !dto.is_past && !isClosedByTime && !config.settings.registration_integrity_error && config.settings.event_state === 'SCHEDULED' && String(dto.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED';
  return dto;
}

function handleUpdatePublicAgendaRegistrationSettings_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) return apiErr_('FORBIDDEN_ROLE', 'Pengaturan RSVP hanya tersedia bagi pengurus Dakwah atau Umum.');
  var agendaId = String(payload && payload.agenda_id || '').trim();
  if (!agendaId) return apiErr_('VALIDATION', 'ID agenda wajib disertakan.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda tidak ditemukan.');
  var tenantGuard = assertPublicEditorialTenant_(session, null, agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) return tenantGuard;
  var capacity = Number(payload.capacity), waitlist = Number(payload.waitlist_capacity);
  if (!isFinite(capacity) || Math.floor(capacity) !== capacity || capacity < 0 || capacity > 10000 || !isFinite(waitlist) || Math.floor(waitlist) !== waitlist || waitlist < 0 || waitlist > 5000) return apiErr_('VALIDATION', 'Kapasitas harus 0–10.000 dan daftar tunggu 0–5.000 orang. Angka 0 berarti tanpa batas untuk kapasitas atau tanpa daftar tunggu.');
  var closeRaw = String(payload.registration_closes_at || '').trim();
  var close = parseEditorialDateTime_(closeRaw);
  if (!close.ok) return apiErr_('VALIDATION', 'Waktu penutupan pendaftaran harus berupa waktu Asia/Jakarta yang valid.');
  var closeValue = close.date ? close.date.toISOString() : '';
  return withScriptLock_(function() {
    var current = getAgendaRegistrationSettings_(agendaId);
    if (!current.ok) return current.error;
    var promotionWindow = payload.promotion_window_hours === undefined ? current.settings.promotion_window_hours : Number(payload.promotion_window_hours);
    if (!isFinite(promotionWindow) || Math.floor(promotionWindow) !== promotionWindow || promotionWindow < 1 || promotionWindow > 168) return apiErr_('VALIDATION', 'Batas konfirmasi daftar tunggu harus 1–168 jam.');
    var eventStartAt = current.settings.event_start_at;
    if (payload.event_start_at !== undefined) {
      var eventStart = parseEditorialDateTime_(payload.event_start_at);
      if (!eventStart.ok) return apiErr_('VALIDATION', 'Waktu acara harus berupa waktu Asia/Jakarta yang valid.');
      eventStartAt = eventStart.date ? eventStart.date.toISOString() : '';
    }
    var eventState = String(payload.event_state === undefined ? current.settings.event_state : payload.event_state || 'SCHEDULED').toUpperCase();
    if (['SCHEDULED', 'POSTPONED', 'CANCELLED'].indexOf(eventState) === -1) return apiErr_('VALIDATION', 'Status agenda harus terjadwal, ditunda, atau dibatalkan.');
    var eventChangeNote = String(payload.event_change_note === undefined ? current.settings.event_change_note : payload.event_change_note || '').trim();
    if (eventChangeNote.length > 500) return apiErr_('VALIDATION', 'Catatan perubahan agenda maksimal 500 karakter.');
    var hasPriorEventCycle = current.settings.notice_cycle > 0 || Boolean(current.settings.event_start_at) || current.settings.event_state !== 'SCHEDULED' || Boolean(current.settings.event_change_note);
    var eventChanged = hasPriorEventCycle
      ? (eventStartAt !== current.settings.event_start_at || eventState !== current.settings.event_state || eventChangeNote !== current.settings.event_change_note)
      : (eventState !== 'SCHEDULED' || Boolean(eventChangeNote));
    if (eventChanged && !eventChangeNote) return apiErr_('VALIDATION', 'Tambahkan catatan perubahan agar pengurus dapat memberi tahu peserta dengan jelas.');
    var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
    var confirmedSeats = 0, waitlistedSeats = 0;
    rows.forEach(function(row) {
      var count = Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
      var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
      if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') confirmedSeats += count;
      else if (status === 'WAITLISTED') waitlistedSeats += count;
    });
    if ((capacity > 0 && confirmedSeats > capacity) || waitlistedSeats > waitlist) return apiErr_('VALIDATION', 'Kapasitas baru lebih kecil daripada pendaftar yang sudah tercatat. Tidak ada perubahan yang diterapkan.');
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var noticeCycle = current.settings.notice_cycle + (eventChanged ? 1 : 0);
    var values = { capacity: capacity, waitlist_capacity: waitlist, registration_closes_at: closeValue, updated_by: session.username, updated_at: now, promotion_window_hours: promotionWindow, event_start_at: eventStartAt, event_state: eventState, event_change_note: eventChangeNote, notice_cycle: noticeCycle, notice_completed_at: eventChanged ? '' : current.settings.notice_completed_at, notice_completed_by: eventChanged ? '' : current.settings.notice_completed_by };
    if (current.row) dbUpdate('Sheet_Agenda_Registration', COL_AGENDA_REGISTRATION.AGENDA_ID, agendaId, values);
    else dbInsert('Sheet_Agenda_Registration', [agendaId, tenantGuard.wilayah_id, capacity, waitlist, closeValue, session.username, now, promotionWindow, eventStartAt, eventState, eventChangeNote, noticeCycle, '', '']);
    logAudit(session.userId, tenantGuard.wilayah_id, 'UPDATE_AGENDA_REGISTRATION', 'AgendaRegistration', agendaId, values);
    return apiOk_({ agenda_id: agendaId, settings: values, participant_notice_pending: noticeCycle > 0 && !values.notice_completed_at, message: eventChanged ? 'Perubahan agenda dicatat. Buat dan serahkan pemberitahuan peserta di panel RSVP.' : 'Kapasitas dan batas pendaftaran agenda diperbarui.' });
  }, 10000);
}

function handleRecordPublicAgendaRsvp_(payload) {
  var agendaId = payload && (payload.agenda_id || payload.id);
  var nama = payload && (payload.nama || payload.name) ? String(payload.nama || payload.name).trim() : '';
  var whatsapp = payload && (payload.whatsapp || payload.no_wa || payload.phone)
    ? String(payload.whatsapp || payload.no_wa || payload.phone).trim()
    : '';
  if (!agendaId || !nama || !whatsapp) {
    return apiErr_('VALIDATION', 'ID agenda, nama lengkap, dan nomor WhatsApp wajib diisi untuk RSVP.');
  }
  var waDigits = whatsapp.replace(/\D/g, '');
  if (waDigits.length < 8) {
    return apiErr_('VALIDATION', 'Nomor WhatsApp tidak valid (minimal 8 digit).');
  }

  var agendaRow = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agendaRow || String(agendaRow[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') {
    return apiErr_('NOT_FOUND', 'Agenda kajian tidak ditemukan.');
  }
  var agendaWilayahId = agendaRow[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT';
  var agendaWilayahRow = dbFindOne('Sheet_Wilayah', { id: agendaWilayahId });
  if (!agendaWilayahRow || !isTrueFlag_(agendaWilayahRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('NOT_FOUND', 'Wilayah agenda tidak ditemukan atau tidak aktif.');
  }
  var agendaPublicConfig = getPublicPortalConfig_(agendaWilayahId);
  if (agendaPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Pendaftaran publik untuk wilayah ini sedang ditutup.');
  if (!agendaPublicConfig.show_agenda) {
    return apiErr_('FEATURE_DISABLED', 'Pendaftaran agenda ini sedang tidak tersedia.');
  }
  if (!isPublicPublishedRow_(agendaRow)) {
    return apiErr_('VALIDATION', 'Agenda kajian ini tidak terbuka atau belum dipublikasikan.');
  }

  var evDate = extractAgendaEventDate_(agendaRow);
  var todayStart = getJakartaTodayStart_();
  if (evDate && !isNaN(evDate.getTime()) && evDate.getTime() < todayStart.getTime()) {
    return apiErr_('VALIDATION', 'Pendaftaran RSVP ditolak karena agenda kajian telah berlalu (' + Utilities.formatDate(evDate, 'Asia/Jakarta', 'dd-MM-yyyy') + ').');
  }

  return withScriptLock_(function() {
    var lockedAgenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
    if (!lockedAgenda || String(lockedAgenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA' || !isPublicPublishedRow_(lockedAgenda)) return apiErr_('VALIDATION', 'Agenda tidak lagi tersedia untuk pendaftaran.');
    var lockedWilayahId = lockedAgenda[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT';
    var lockedPublicConfig = getPublicPortalConfig_(lockedWilayahId);
    if (lockedPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Pendaftaran publik untuk wilayah ini sedang ditutup.');
    if (!lockedPublicConfig.show_agenda) return apiErr_('FEATURE_DISABLED', 'Pendaftaran agenda ini sedang tidak tersedia.');
    var queueResult = promoteAgendaWaitlist_(agendaId);
    if (!queueResult.ok) return queueResult.error;
    var now = new Date();
    var wilayahId = lockedWilayahId;
    var rawPeserta = Number(payload.jumlah_peserta);
    var jumlahPeserta = (!isFinite(rawPeserta) || rawPeserta < 1) ? 1 : Math.min(20, Math.floor(rawPeserta));
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var normalizedWhatsapp = waDigits;
    var priorRsvps = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
    for (var duplicateIndex = 0; duplicateIndex < priorRsvps.length; duplicateIndex++) {
      var priorPhone = String(priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.WHATSAPP] || '').replace(/\D/g, '');
      if (priorPhone && priorPhone === normalizedWhatsapp && String(priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase() !== 'CANCELLED') {
        var priorStatus = String(priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
        return apiOk_({ confirmation_code: priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.CONFIRMATION_CODE], registration_status: priorStatus, duplicate: true, message: 'Pendaftaran dengan nomor WhatsApp ini sudah tercatat.' });
      }
    }
    var settingsCheck = getAgendaRegistrationSettings_(agendaId);
    if (!settingsCheck.ok) return settingsCheck.error;
    if (settingsCheck.settings.event_state !== 'SCHEDULED') return apiErr_('AGENDA_NOT_OPEN', settingsCheck.settings.event_state === 'CANCELLED' ? 'Agenda dibatalkan dan pendaftaran RSVP ditutup.' : 'Agenda ditunda. Pendaftaran RSVP akan dibuka kembali setelah jadwal ditetapkan.');
    var confirmedSeats = 0, waitlistedSeats = 0;
    priorRsvps.forEach(function(row) {
      var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
      var count = Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
      if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') confirmedSeats += count;
      else if (status === 'WAITLISTED') waitlistedSeats += count;
    });
    var settings = settingsCheck.settings;
    var closeInstant = settings.registration_closes_at ? new Date(settings.registration_closes_at).getTime() : NaN;
    if (isFinite(closeInstant) && now.getTime() >= closeInstant) return apiErr_('REGISTRATION_CLOSED', 'Pendaftaran agenda ini sudah ditutup.');
    var registrationStatus = 'CONFIRMED';
    if (settings.capacity > 0 && confirmedSeats + jumlahPeserta > settings.capacity) {
      if (settings.waitlist_capacity <= 0 || waitlistedSeats + jumlahPeserta > settings.waitlist_capacity) return apiErr_('REGISTRATION_FULL', 'Kuota agenda dan daftar tunggu sudah penuh.');
      registrationStatus = 'WAITLISTED';
    }
    var rsvpUid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var rsvpId = 'RSVP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + rsvpUid;
    var confirmationCode = 'APII-RSVP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyMMdd') + '-' + rsvpUid;

    dbInsert('Sheet_Agenda_Rsvps', [
      rsvpId,
      agendaId,
      wilayahId,
      nama,
      whatsapp,
      String(payload.email || '').trim(),
      jumlahPeserta,
      confirmationCode,
      nowStr,
      registrationStatus,
      now.toISOString(),
      ''
    ]);

    logAudit('PUBLIC_RSVP', wilayahId, 'RECORD_AGENDA_RSVP', 'AgendaRsvp', rsvpId, {
      agenda_id: agendaId,
      jumlah_peserta: jumlahPeserta,
      registration_status: registrationStatus
    });

    return apiOk_({
      confirmation_code: confirmationCode,
      rsvp: {
        id: rsvpId,
        agenda_id: agendaId,
        wilayah_id: wilayahId,
        nama: nama,
        whatsapp: whatsapp,
        email: String(payload.email || '').trim(),
        jumlah_peserta: jumlahPeserta,
        confirmation_code: confirmationCode,
        created_at: nowStr,
        registration_status: registrationStatus,
        status_updated_at: now.toISOString(),
        confirmation_deadline: ''
      },
      registration_status: registrationStatus,
      message: registrationStatus === 'WAITLISTED' ? 'Anda masuk daftar tunggu. Simpan kode konfirmasi untuk pemeriksaan berikutnya.' : 'Konfirmasi kehadiran (RSVP) berhasil dicatat. Simpan kode konfirmasi Anda.'
    });
  }, 10000);
}

function handleGetPublicAgendaRsvps_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) {
    return apiErr_('DIVISION_FORBIDDEN', 'Daftar peserta hanya tersedia untuk pengurus presensi.');
  }
  var scope = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!scope.ok) return scope;
  var agendaId = (payload && payload.agenda_id) || '';
  var filter = {};
  if (agendaId) filter.agenda_id = agendaId;
  if (scope.wilayah_id !== 'ALL') filter.wilayah_id = scope.wilayah_id;
  var rows = dbFind('Sheet_Agenda_Rsvps', filter);
  var titles = Object.create(null);
  if (rows.length) {
    dbFind('Sheet_EditorialHistory', { kategori: 'AGENDA' }).forEach(function(row) {
      titles[row[COL_EDITORIAL_HISTORY.ID]] = row[COL_EDITORIAL_HISTORY.JUDUL];
    });
  }

  var totalPeserta = 0;
  var totalConfirmedPeserta = 0;
  var totalWaitlistedPeserta = 0;
  var list = rows.map(function(r) {
    var count = Math.max(1, Number(r[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    var status = String(r[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    if (status === 'CONFIRMED') { totalConfirmedPeserta += count; totalPeserta += count; }
    if (status === 'WAITLISTED') totalWaitlistedPeserta += count;
    var agendaConfig = getAgendaRegistrationSettings_(r[COL_AGENDA_RSVPS.AGENDA_ID]);
    var agendaSettings = agendaConfig.ok ? agendaConfig.settings : {};
    return {
      id: r[COL_AGENDA_RSVPS.ID],
      agenda_id: r[COL_AGENDA_RSVPS.AGENDA_ID],
      agenda_judul: titles[r[COL_AGENDA_RSVPS.AGENDA_ID]] || r[COL_AGENDA_RSVPS.AGENDA_ID],
      wilayah_id: r[COL_AGENDA_RSVPS.WILAYAH_ID],
      nama: r[COL_AGENDA_RSVPS.NAMA],
      whatsapp: r[COL_AGENDA_RSVPS.WHATSAPP],
      jumlah_peserta: count,
      status: status,
      created_at: r[COL_AGENDA_RSVPS.CREATED_AT],
      confirmation_deadline: r[COL_AGENDA_RSVPS.CONFIRMATION_DEADLINE] || '',
      agenda_event_state: agendaSettings.event_state || 'SCHEDULED',
      agenda_event_start_at: agendaSettings.event_start_at || '',
      agenda_change_note: agendaSettings.event_change_note || '',
      agenda_notice_cycle: agendaSettings.notice_cycle || 0,
      agenda_notice_pending: Boolean(agendaSettings.notice_cycle && !agendaSettings.notice_completed_at)
    };
  });

  return apiOk_({
    agenda_id: agendaId || 'ALL',
    total_rsvp: list.length,
    total_peserta: totalPeserta,
    total_waitlisted_peserta: totalWaitlistedPeserta,
    list: list
  });
}

function handleCancelPublicAgendaRsvp_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) return apiErr_('DIVISION_FORBIDDEN', 'Pengelolaan RSVP hanya tersedia bagi pengurus presensi.');
  var rsvpId = String(payload && (payload.rsvp_id || payload.id) || '').trim();
  if (!rsvpId) return apiErr_('VALIDATION', 'ID RSVP wajib disertakan.');
  var initial = dbFindOne('Sheet_Agenda_Rsvps', { id: rsvpId });
  if (!initial) return apiErr_('NOT_FOUND', 'Pendaftaran RSVP tidak ditemukan.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: initial[COL_AGENDA_RSVPS.AGENDA_ID] });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda asal pendaftaran tidak ditemukan.');
  var tenantGuard = assertPublicEditorialTenant_(session, null, agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) return tenantGuard;
  return withScriptLock_(function() {
    var current = dbFindOne('Sheet_Agenda_Rsvps', { id: rsvpId });
    if (!current) return apiErr_('NOT_FOUND', 'Pendaftaran RSVP tidak ditemukan.');
    var currentStatus = String(current[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    var alreadyCancelled = currentStatus === 'CANCELLED';
    if (!alreadyCancelled && currentStatus !== 'CONFIRMED' && currentStatus !== 'WAITLISTED') return apiErr_('VALIDATION', 'Status RSVP ini tidak dapat dibatalkan melalui jalur ini.');
    if (!alreadyCancelled) dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, rsvpId, { status: 'CANCELLED', status_updated_at: new Date().toISOString(), confirmation_deadline: '' });
    var queueResult = promoteAgendaWaitlist_(current[COL_AGENDA_RSVPS.AGENDA_ID]);
    if (!queueResult.ok) return queueResult.error;
    var promoted = queueResult.promoted;
    if (!alreadyCancelled) logAudit(session.userId, tenantGuard.wilayah_id, 'CANCEL_PUBLIC_AGENDA_RSVP', 'AgendaRsvp', rsvpId, { prior_status: currentStatus, promoted_rsvp_ids: promoted });
    return apiOk_({ rsvp_id: rsvpId, status: 'CANCELLED', promoted_rsvp_ids: promoted, message: promoted.length ? promoted.length + ' pendaftaran berikutnya dipromosikan dari daftar tunggu.' : (alreadyCancelled ? 'Pendaftaran sudah dibatalkan dan antrean diperiksa kembali.' : 'Pendaftaran RSVP dibatalkan.') });
  }, 10000);
}

function handleConfirmAgendaRsvpPromotion_(payload) {
  var agendaId = String(payload && payload.agenda_id || '').trim();
  var confirmationCode = String(payload && payload.confirmation_code || '').trim();
  var whatsapp = String(payload && (payload.whatsapp || payload.no_wa) || '').replace(/\\D/g, '');
  if (!agendaId || !confirmationCode || whatsapp.length < 8) return apiErr_('VALIDATION', 'ID agenda, kode konfirmasi, dan nomor WhatsApp valid wajib diisi.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda tidak ditemukan.');
  if (!isPublicPublishedRow_(agenda)) return apiErr_('REGISTRATION_CLOSED', 'Agenda sedang tidak tersedia untuk konfirmasi kursi.');
  var agendaSettings = getAgendaRegistrationSettings_(agendaId);
  if (!agendaSettings.ok) return agendaSettings.error;
  if (getPublicPortalConfig_(agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT').site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Konfirmasi kursi sedang tidak tersedia.');
  if (agendaSettings.settings.event_state !== 'SCHEDULED') return apiErr_('AGENDA_NOT_OPEN', agendaSettings.settings.event_state === 'CANCELLED' ? 'Agenda dibatalkan; tawaran kursi tidak dapat dikonfirmasi.' : 'Agenda ditunda; tawaran kursi belum dapat dikonfirmasi.');
  return withScriptLock_(function() {
    var lockedAgenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
    if (!lockedAgenda || String(lockedAgenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA' || !isPublicPublishedRow_(lockedAgenda)) return apiErr_('REGISTRATION_CLOSED', 'Agenda sedang tidak tersedia untuk konfirmasi kursi.');
    var lockedPublicConfig = getPublicPortalConfig_(lockedAgenda[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT');
    if (lockedPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Konfirmasi kursi sedang tidak tersedia.');
    if (!lockedPublicConfig.show_agenda) return apiErr_('FEATURE_DISABLED', 'Konfirmasi kursi sedang tidak tersedia.');
    var queueResult = promoteAgendaWaitlist_(agendaId);
    if (!queueResult.ok) return queueResult.error;
    if (queueResult.settings.event_state !== 'SCHEDULED') return apiErr_('AGENDA_NOT_OPEN', queueResult.settings.event_state === 'CANCELLED' ? 'Agenda dibatalkan; tawaran kursi tidak dapat dikonfirmasi.' : 'Agenda ditunda; tawaran kursi belum dapat dikonfirmasi.');
    var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
    var match = null;
    rows.forEach(function(row) {
      var rowCode = String(row[COL_AGENDA_RSVPS.CONFIRMATION_CODE] || '');
      var rowPhone = String(row[COL_AGENDA_RSVPS.WHATSAPP] || '').replace(/\\D/g, '');
      if (rowCode === confirmationCode && rowPhone === whatsapp) match = row;
    });
    if (!match) return apiErr_('NOT_FOUND', 'Kode konfirmasi dan nomor WhatsApp tidak cocok.');
    if (queueResult.expired.indexOf(String(match[COL_AGENDA_RSVPS.ID])) !== -1) return apiErr_('PROMOTION_EXPIRED', 'Batas konfirmasi kursi telah berakhir.');
    var status = String(match[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    if (status === 'CONFIRMED') return apiOk_({ agenda_id: agendaId, status: status, message: 'Kursi sudah dikonfirmasi.' });
    if (status !== 'PROMOTED_PENDING') return apiErr_(status === 'CANCELLED' ? 'REGISTRATION_CANCELLED' : 'PROMOTION_NOT_AVAILABLE', status === 'WAITLISTED' ? 'Pendaftaran masih dalam antrean; belum mendapat tawaran kursi.' : 'Tawaran konfirmasi kursi tidak tersedia.');
    var deadline = String(match[COL_AGENDA_RSVPS.CONFIRMATION_DEADLINE] || '');
    if (!deadline || new Date(deadline).getTime() <= Date.now()) return apiErr_('PROMOTION_EXPIRED', 'Batas konfirmasi kursi telah berakhir.');
    var nowIso = new Date().toISOString();
    dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, match[COL_AGENDA_RSVPS.ID], { status: 'CONFIRMED', status_updated_at: nowIso, confirmation_deadline: '' });
    return apiOk_({ agenda_id: agendaId, status: 'CONFIRMED', message: 'Kursi berhasil dikonfirmasi.' });
  }, 10000);
}

function handleCompleteAgendaChangeNotice_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) return apiErr_('DIVISION_FORBIDDEN', 'Pemberitahuan perubahan agenda hanya dapat ditangani pengurus Dakwah atau Umum.');
  var agendaId = String(payload && payload.agenda_id || '').trim();
  var cycle = Number(payload && payload.notice_cycle);
  if (!agendaId || !Number.isInteger(cycle) || cycle < 1) return apiErr_('VALIDATION', 'ID agenda dan siklus pemberitahuan valid wajib disertakan.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda tidak ditemukan.');
  var tenantGuard = assertPublicEditorialTenant_(session, null, agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) return tenantGuard;
  return withScriptLock_(function() {
    var config = getAgendaRegistrationSettings_(agendaId);
    if (!config.ok) return config.error;
    if (cycle !== config.settings.notice_cycle) return apiErr_('STALE_NOTICE_CYCLE', 'Agenda berubah lagi. Muat ulang daftar dan siapkan pemberitahuan terbaru.');
    if (config.settings.notice_completed_at) return apiOk_({ agenda_id: agendaId, notice_cycle: cycle, already_completed: true, message: 'Pemberitahuan untuk siklus ini sudah dicatat sebelumnya.' });
    if (!config.settings.event_change_note) return apiErr_('VALIDATION', 'Catatan perubahan agenda belum tersedia.');
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var values = { notice_completed_at: now, notice_completed_by: session.username, updated_by: session.username, updated_at: now };
    dbUpdate('Sheet_Agenda_Registration', COL_AGENDA_REGISTRATION.AGENDA_ID, agendaId, values);
    logAudit(session.userId, tenantGuard.wilayah_id, 'COMPLETE_AGENDA_CHANGE_NOTICE', 'AgendaRegistration', agendaId, { notice_cycle: cycle });
    return apiOk_({ agenda_id: agendaId, notice_cycle: cycle, completed_at: now, message: 'Serah-terima pemberitahuan peserta dicatat untuk siklus perubahan ini.' });
  }, 10000);
}

function handleGetKasTransparency_(wilayahParam) {
  var targetWilayah = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!targetWilayah) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var kasPublicConfig = getPublicPortalConfig_(targetWilayah);
  if (kasPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Situs wilayah sedang tidak melayani permintaan publik.');
  if (!kasPublicConfig.show_transparansi) return apiErr_('FEATURE_DISABLED', 'Transparansi kas sedang tidak tersedia.');
  var raw = dbFind('Sheet_Keuangan', { wilayah_id: targetWilayah });
  var byWilayah = {};
  var saldoAwalByWilayah = {};

  function emptyBal() {
    return { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
  }

  function addToWallet(obj, kantong, delta) {
    obj.total += delta;
    if (kantong === 'ZAKAT') obj.zakat += delta;
    else if (kantong === 'WAKAF') obj.wakaf += delta;
    else if (kantong === 'AMIL_OPERASIONAL') obj.amil_operasional += delta;
    else obj.infaq_dakwah += delta;
  }

  var overall = emptyBal();
  var saldoAwalOverall = emptyBal();
  var receipts = [];

  for (var i = 0; i < raw.length; i++) {
    var row = raw[i];
    if (row[COL_KEUANGAN.STATUS_APPROVAL] !== 'APPROVED') continue;
    var wId = row[COL_KEUANGAN.WILAYAH_ID] || 'DPP_PUSAT';
    var nominal = Number(row[COL_KEUANGAN.NOMINAL]) || 0;
    var tipe = row[COL_KEUANGAN.TIPE] || 'MASUK';
    var mult = (tipe === 'MASUK') ? 1 : -1;
    var net = nominal * mult;
    var kantong = row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
    var kategori = String(row[COL_KEUANGAN.KATEGORI] || '');
    var noVoucher = String(row[COL_KEUANGAN.NO_VOUCHER] || '');
    var isOpening = kategori.toLowerCase() === 'saldo awal' || noVoucher.indexOf('SALDO-AWAL') === 0;

    if (!byWilayah[wId]) byWilayah[wId] = emptyBal();
    if (!saldoAwalByWilayah[wId]) saldoAwalByWilayah[wId] = emptyBal();

    addToWallet(byWilayah[wId], kantong, net);
    if (isOpening) {
      addToWallet(saldoAwalByWilayah[wId], kantong, net);
    }

    if (targetWilayah === wId) {
      addToWallet(overall, kantong, net);
      if (isOpening) {
        addToWallet(saldoAwalOverall, kantong, net);
      }
      receipts.push({
        id: row[COL_KEUANGAN.ID],
        wilayah_id: wId,
        no_voucher: noVoucher,
        no_kwitansi: row[COL_KEUANGAN.NO_KWITANSI] || '',
        tipe: tipe,
        kantong_syariah: kantong,
        kategori: kategori,
        nominal: nominal,
        signed_nominal: net,
        tanggal: row[COL_KEUANGAN.TANGGAL] || '',
        keterangan: row[COL_KEUANGAN.KETERANGAN] || '',
        is_opening_balance: isOpening
      });
    }
  }

  return apiOk_({
    wilayah_id: targetWilayah || 'ALL',
    balances: overall,
    saldo_awal: saldoAwalOverall,
    by_wilayah: byWilayah,
    saldo_awal_by_wilayah: saldoAwalByWilayah,
    receipts: receipts
  });
}

function handleGetCausesList_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_Causes', filter);
  return apiOk_({ list: raw.map(mapCauseRow_) });
}

function assertPublicEditorialRole_(session) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'humas') {
    return apiErr_('FORBIDDEN_ROLE', 'Ruang Publikasi hanya tersedia bagi Ketua Divisi Humas.');
  }
  return { ok: true };
}

function assertPublicEditorialTenant_(session, requestedWilayahId, recordWilayahId, allowAll) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var sessionWilayah = String(session.wilayahId || 'DPP_PUSAT');
  var targetWilayah = String(requestedWilayahId || sessionWilayah);

  if (recordWilayahId !== undefined && recordWilayahId !== null) {
    var recordTenant = String(recordWilayahId || 'DPP_PUSAT');
    if (session.role !== 'superadmin' && recordTenant !== sessionWilayah) {
      return apiErr_('FORBIDDEN_TENANT', 'Konten berada di luar wilayah kerja Anda.');
    }
    return { ok: true, wilayah_id: recordTenant };
  }

  if (session.role !== 'superadmin' && targetWilayah !== sessionWilayah) {
    return apiErr_('FORBIDDEN_TENANT', 'Editor hanya dapat membuka konten wilayah tugasnya.');
  }
  if (allowAll && session.role === 'superadmin' && targetWilayah === 'ALL') {
    return { ok: true, wilayah_id: 'ALL' };
  }
  return assertAuthorizedWriteWilayah_(session, targetWilayah);
}

function getPublicEditorialForSession_(session, contentId) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return { ok: false, error: roleGuard };
  var id = String(contentId || '').trim();
  if (!id) return { ok: false, error: apiErr_('VALIDATION', 'ID konten wajib disertakan.') };
  var content = dbFindOne('Sheet_EditorialHistory', { id: id });
  if (!content) return { ok: false, error: apiErr_('NOT_FOUND', 'Konten publik tidak ditemukan.') };
  var tenantGuard = assertPublicEditorialTenant_(session, null, content[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) {
    if (tenantGuard.code === 'FORBIDDEN_TENANT') return { ok: false, error: apiErr_('NOT_FOUND', 'Konten publik tidak ditemukan.') };
    return { ok: false, error: tenantGuard };
  }
  return { ok: true, content: content, wilayah_id: tenantGuard.wilayah_id };
}

function handleGetPublicContentList_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertPublicEditorialTenant_(session, reqWilayah, null, true);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_EditorialHistory', filter);
  if (session.role !== 'superadmin') {
    raw = raw.filter(function(row) {
      return ['WARTA', 'AGENDA'].indexOf(String(row[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase()) !== -1;
    });
  }
  var scheduleMap = targetWilayah === 'ALL' ? getEditorialScheduleMap_() : getEditorialScheduleMap_(targetWilayah);
  var list = sortPublishedEditorialRows_(raw, false).map(function(row) {
  var dto = mapPublicContentRow_(row, scheduleMap);
    var editorialSchedule = scheduleMap[String(row[COL_EDITORIAL_HISTORY.ID] || '')];
    if (editorialSchedule && !editorialSchedule.ambiguous && editorialSchedule.review_at) {
      var reviewOwner = String(editorialSchedule.review_owner || '');
      var ownerUser = reviewOwner ? dbFindOne('Sheet_Users', { username: reviewOwner, wilayah_id: row[COL_EDITORIAL_HISTORY.WILAYAH_ID] }) : null;
      var ownerActive = !!(ownerUser && isTrueFlag_(ownerUser[COL_USERS.IS_ACTIVE]));
      var reviewDue = new Date(editorialSchedule.review_at).getTime() <= Date.now();
      var isEditorialManager = session.role === 'superadmin' || session.role === 'sekretaris' || (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas');
      dto.review_at = editorialSchedule.review_at;
      dto.review_cycle = editorialSchedule.review_cycle || 1;
      dto.review_owner = reviewOwner;
      dto.review_due = reviewDue;
      dto.review_task_for_you = reviewDue && (reviewOwner === String(session.username || '') || session.role === 'superadmin' || (!ownerActive && isEditorialManager));
      dto.review_handoff_needed = reviewDue && !ownerActive;
    }
    if (String(row[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA') {
      var registration = getAgendaRegistrationSettings_(row[COL_EDITORIAL_HISTORY.ID]);
      if (registration.ok) dto.registration_settings = registration.settings;
    }
    if (session.role === 'superadmin' && targetWilayah === 'DPP_PUSAT') {
      try {
        dto.distribution_targets = (dbFind('Sheet_EditorialDistribution', { content_id: row[COL_EDITORIAL_HISTORY.ID] }) || []).map(editorialDistributionDto_);
      } catch (_distributionError) { dto.distribution_targets = []; }
    }
    return dto;
  });
  if (targetWilayah !== 'DPP_PUSAT' && targetWilayah !== 'ALL') {
    var sharedDtos = getDistributedEditorialDtosForTarget_(targetWilayah);
    sharedDtos = sharedDtos.filter(function(dto) {
      return ['WARTA', 'AGENDA'].indexOf(String(dto.kategori || '').toUpperCase()) !== -1;
    });
    list = list.concat(sharedDtos);
  }
  return apiOk_({ list: list });
}

function handleAcknowledgeEditorialReview_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var contentId = String(payload && payload.content_id || '').trim();
  if (!contentId) return apiErr_('VALIDATION', 'ID konten wajib disertakan.');
  var contentAccess = getPublicEditorialForSession_(session, contentId);
  if (!contentAccess.ok) return contentAccess.error;
  var content = contentAccess.content;
  var tenantGuard = { ok: true, wilayah_id: contentAccess.wilayah_id };
  return withScriptLock_(function() {
    var schedules = dbFind('Sheet_EditorialSchedule', { content_id: contentId });
    if (schedules.length !== 1) return apiErr_(schedules.length ? 'DATA_INTEGRITY' : 'NOT_FOUND', schedules.length ? 'Jadwal tinjau ganda ditemukan.' : 'Jadwal tinjau belum diatur.');
    var row = schedules[0];
    var reviewAt = String(row[COL_EDITORIAL_SCHEDULE.REVIEW_AT] || '');
    if (!reviewAt || new Date(reviewAt).getTime() > Date.now()) return apiErr_('REVIEW_NOT_DUE', 'Konten belum masuk waktu tinjau.');
    var owner = String(row[COL_EDITORIAL_SCHEDULE.REVIEW_OWNER] || '');
    var ownerUser = owner ? dbFindOne('Sheet_Users', { username: owner, wilayah_id: content[COL_EDITORIAL_HISTORY.WILAYAH_ID] }) : null;
    var ownerActive = !!(ownerUser && isTrueFlag_(ownerUser[COL_USERS.IS_ACTIVE]));
    var isEditorialManager = session.role === 'superadmin' || session.role === 'sekretaris' || (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas');
    if (ownerActive && owner !== String(session.username || '') && session.role !== 'superadmin') return apiErr_('FORBIDDEN_REVIEW_OWNER', 'Pengingat ini ditugaskan kepada pengurus lain yang masih aktif.');
    if (!ownerActive && !isEditorialManager) return apiErr_('FORBIDDEN_ROLE', 'Tinjauan perlu dialihkan ke pengurus publikasi aktif.');
    var nextReview = parseEditorialDateTime_(payload.next_review_at || '');
    if (!nextReview.ok) return apiErr_('VALIDATION', nextReview.error);
    if (nextReview.date && nextReview.date.getTime() <= Date.now()) return apiErr_('VALIDATION', 'Jadwal tinjau berikutnya harus berada di masa depan.');
    var cycle = (Number(row[COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 1) + 1;
    var values = { review_at: nextReview.date ? nextReview.date.toISOString() : '', review_owner: nextReview.date ? session.username : '', review_cycle: nextReview.date ? cycle : 0, updated_by: session.username, updated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss') };
    dbUpdate('Sheet_EditorialSchedule', COL_EDITORIAL_SCHEDULE.CONTENT_ID, contentId, values);
    logAudit(session.userId, tenantGuard.wilayah_id, 'ACKNOWLEDGE_EDITORIAL_REVIEW', 'EditorialCMS', contentId, { prior_cycle: Number(row[COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 1, next_review_at: values.review_at, next_owner: values.review_owner });
    return apiOk_({ content_id: contentId, review_at: values.review_at, review_cycle: values.review_cycle, message: values.review_at ? 'Tinjauan dicatat; pengingat berikutnya dijadwalkan.' : 'Tinjauan selesai dan pengingat berikutnya dihentikan.' });
  }, 10000);
}

function handlePreviewLegacyPublicContentMigration_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;
  var targetWilayah = String(payload && payload.wilayah_id || 'DPP_PUSAT').trim();
  var tenant = dbFindOne('Sheet_Wilayah', { id: targetWilayah });
  if (!tenant || !isTrueFlag_(tenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('VALIDATION', 'Wilayah tujuan tidak terdaftar atau tidak aktif.');
  var records = payload && payload.records;
  if (!Array.isArray(records) || !records.length || records.length > 200) return apiErr_('VALIDATION', 'Pratinjau memerlukan 1–200 rekaman sintetis atau hasil ekspor yang sudah diizinkan.');
  var seenSourceIds = Object.create(null);
  var seenSlugs = Object.create(null);
  var preview = [];
  var readyCount = 0;
  records.forEach(function(source, index) {
    var issues = [];
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      preview.push({ source_index: index + 1, ready: false, issues: ['Baris bukan objek konten.'] });
      return;
    }
    var sourceId = String(source.id || source.content_id || source.post_id || '').trim().substring(0, 120);
    var title = String(source.judul || source.title || source.name || '').trim();
    var content = String(source.konten || source.content || source.body || source.isi || source.description || '').trim();
    var rawCategory = String(source.kategori || source.category || source.type || '').trim().toUpperCase();
    var category = /AGENDA|EVENT|KEGIATAN/.test(rawCategory) ? 'AGENDA' : (/WARTA|NEWS|BERITA|ARTICLE/.test(rawCategory) ? 'WARTA' : '');
    var rawStatus = String(source.status || source.state || '').trim().toUpperCase();
    var status = /^(PUBLISHED|PUBLISH|PUBLISHED_PUBLIC|TERBIT|AKTIF)$/.test(rawStatus) ? 'PUBLISHED' : (/^(UNPUBLISHED|WITHDRAWN|DITARIK|NONAKTIF)$/.test(rawStatus) ? 'UNPUBLISHED' : (/^(DRAFT|DRAF|PENDING)$/.test(rawStatus) ? 'DRAFT' : 'DRAFT'));
    var knownStatus = /^(PUBLISHED|PUBLISH|PUBLISHED_PUBLIC|TERBIT|AKTIF|UNPUBLISHED|WITHDRAWN|DITARIK|NONAKTIF|DRAFT|DRAF|PENDING)$/.test(rawStatus);
    if (!title || title.length > 180) issues.push('Judul kosong atau lebih dari 180 karakter.');
    if (!content || content.length > 20000) issues.push('Isi kosong atau lebih dari 20.000 karakter.');
    if (!category) issues.push('Kategori lama belum dipetakan ke WARTA/AGENDA; tahan untuk peninjauan.');
    if (!rawStatus) issues.push('Status lama kosong; dipetakan sebagai DRAFT untuk ditinjau.');
    else if (!knownStatus) issues.push('Status lama tidak dikenali; dipetakan sebagai DRAFT untuk ditinjau.');
    if (sourceId && seenSourceIds[sourceId]) issues.push('ID sumber ganda dalam masukan.');
    if (sourceId) seenSourceIds[sourceId] = true;
    var slugBase = slugify_(String(source.slug || source.permalink || title || 'konten-lama')) || ('konten-' + String(index + 1));
    var slug = slugBase;
    var slugSuffix = 0;
    var slugConflict = false;
    while (seenSlugs[slug] || dbFindOne('Sheet_EditorialHistory', { slug: slug, wilayah_id: targetWilayah })) {
      slugSuffix++;
      slug = slugBase + '-legacy-' + String(index + 1) + (slugSuffix > 1 ? '-' + slugSuffix : '');
      slugConflict = true;
    }
    if (slugConflict) issues.push('Slug sudah digunakan atau ganda dan diberi sufiks pratinjau.');
    seenSlugs[slug] = true;
    var publishRaw = source.publish_at || source.publishAt || '';
    var expireRaw = source.expire_at || source.expireAt || '';
    var publish = parseEditorialDateTime_(publishRaw), expire = parseEditorialDateTime_(expireRaw);
    if (!publish.ok || !expire.ok || (publish.date && expire.date && publish.date.getTime() >= expire.date.getTime())) issues.push('Jendela publikasi tidak valid; jadwal harus diperiksa.');
    var sourceTenant = String(source.wilayah_id || source.tenant_id || source.tenantId || '').trim();
    if (!sourceTenant) issues.push('ID tenant sumber kosong; karantina untuk pencocokan asal dan kepemilikan sebelum migrasi.');
    else if (sourceTenant !== targetWilayah) issues.push('Tenant sumber berbeda dari tujuan pratinjau; karantina untuk pencocokan asal dan kepemilikan.');
    var mapped = {
      wilayah_id: targetWilayah,
      kategori: category,
      judul: title.substring(0, 180),
      konten: content.substring(0, 20000),
      status: status,
      slug: slug,
      publish_at: publish.ok && publish.date ? publish.date.toISOString() : '',
      expire_at: expire.ok && expire.date ? expire.date.toISOString() : '',
      timezone: 'Asia/Jakarta'
    };
    var ready = issues.length === 0;
    if (ready) readyCount++;
    preview.push({ source_index: index + 1, source_id: sourceId, ready: ready, issues: issues, mapped: mapped });
  });
  return apiOk_({ wilayah_id: targetWilayah, source_count: records.length, ready_count: readyCount, review_count: records.length - readyCount, preview: preview, writes_performed: 0, message: 'Pratinjau selesai. Tidak ada data yang ditulis.' });
}

function getEditorialDistributionRowsForContent_(contentId) {
  try { return dbFind('Sheet_EditorialDistribution', { content_id: contentId }) || []; } catch (_distributionReadError) { return []; }
}

function withdrawEditorialDistributionsForContent_(contentId, session, reason) {
  var rows = getEditorialDistributionRowsForContent_(contentId);
  var active = rows.filter(function(row) { return String(row[COL_EDITORIAL_DISTRIBUTION.STATUS] || '').toUpperCase() === 'ACTIVE'; });
  if (!active.length) return { ok: true, withdrawn: 0 };
  var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var actor = String(session && (session.fullname || session.username || session.userId) || 'SYSTEM');
  var completed = [];
  try {
    active.forEach(function(row) {
      dbUpdate('Sheet_EditorialDistribution', COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID, row[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID], {
        status: 'WITHDRAWN', withdrawn_by: actor, withdrawn_at: now, reason: String(reason || 'Sumber konten tidak lagi terbit').substring(0, 240), updated_at: now
      });
      completed.push(String(row[COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID] || ''));
    });
    return { ok: true, withdrawn: completed.length };
  } catch (withdrawError) {
    Logger.log('Editorial distribution withdrawal failed: ' + withdrawError.message);
    return { ok: false, withdrawn: completed.length, targets: completed, error: apiErr_('PARTIAL_WRITE', 'Sebagian distribusi berhasil ditarik. Ulangi perubahan konten untuk menyelesaikan penarikan.') };
  }
}

function validateDppDistributableContent_(contentId) {
  var content = dbFindOne('Sheet_EditorialHistory', { id: contentId });
  if (!content) return { ok: false, error: apiErr_('NOT_FOUND', 'Konten sumber tidak ditemukan.') };
  if (String(content[COL_EDITORIAL_HISTORY.WILAYAH_ID] || '') !== 'DPP_PUSAT') return { ok: false, error: apiErr_('FORBIDDEN_TENANT', 'Distribusi nasional hanya dapat memakai konten milik DPP Pusat.') };
  if (['WARTA', 'AGENDA'].indexOf(String(content[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase()) === -1) return { ok: false, error: apiErr_('FORBIDDEN_ROLE', 'Kategori konten ini tidak dapat didistribusikan ke situs wilayah.') };
  var scheduleMap = getEditorialScheduleMap_('DPP_PUSAT');
  if (!isPublicPublishedRow_(content, scheduleMap)) return { ok: false, error: apiErr_('VALIDATION', 'Konten harus berstatus publik dan berada dalam jendela publikasi aktif sebelum dapat dibagikan.') };
  return { ok: true, content: content };
}

function handleGetPublicContentDistribution_(session, payload) {
  if (!session || !session.valid || String(session.role || '') !== 'superadmin') return apiErr_('FORBIDDEN_ROLE', 'Pengelolaan distribusi konten hanya tersedia bagi Superadmin DPP.');
  var contentId = String(payload && payload.content_id || '').trim();
  if (!contentId) return apiErr_('VALIDATION', 'ID konten sumber wajib disertakan.');
  var check = validateDppDistributableContent_(contentId);
  if (!check.ok) return check.error;
  return apiOk_({ content_id: contentId, source_wilayah_id: 'DPP_PUSAT', distributions: getEditorialDistributionRowsForContent_(contentId).map(editorialDistributionDto_) });
}

function handleUpdatePublicContentDistribution_(session, payload) {
  if (!session || !session.valid || String(session.role || '') !== 'superadmin') return apiErr_('FORBIDDEN_ROLE', 'Pengelolaan distribusi konten hanya tersedia bagi Superadmin DPP.');
  var contentId = String(payload && payload.content_id || '').trim();
  var reason = String(payload && payload.reason || '').trim();
  var rawTargets = payload && payload.target_ids;
  if (!contentId || !Array.isArray(rawTargets) || rawTargets.length > 50 || reason.length < 8 || reason.length > 240) return apiErr_('VALIDATION', 'ID konten, daftar wilayah (maks. 50), dan alasan 8–240 karakter wajib disertakan.');
  var check = validateDppDistributableContent_(contentId);
  if (!check.ok) return check.error;
  var targets = [];
  for (var targetIndex = 0; targetIndex < rawTargets.length; targetIndex++) {
    var targetId = String(rawTargets[targetIndex] || '').trim();
    if (!targetId || targetId === 'DPP_PUSAT' || targets.indexOf(targetId) !== -1) return apiErr_('VALIDATION', 'Wilayah tujuan tidak valid, ganda, atau menunjuk kembali ke DPP.');
    var tenant = dbFindOne('Sheet_Wilayah', { id: targetId });
    if (!tenant || !isTrueFlag_(tenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('VALIDATION', 'Wilayah tujuan tidak terdaftar atau tidak aktif: ' + targetId);
    targets.push(targetId);
  }
  return withScriptLock_(function() {
    var lockedCheck = validateDppDistributableContent_(contentId);
    if (!lockedCheck.ok) return lockedCheck.error;
    var existing = getEditorialDistributionRowsForContent_(contentId);
    var byTarget = Object.create(null);
    for (var i = 0; i < existing.length; i++) {
      var existingTarget = String(existing[i][COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID] || '');
      if (!existingTarget || byTarget[existingTarget]) return apiErr_('DATA_INTEGRITY', 'Distribusi ganda ditemukan. Tidak ada perubahan yang diterapkan.');
      byTarget[existingTarget] = existing[i];
    }
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var actor = String(session.fullname || session.username || session.userId || 'Superadmin');
    var changedTargets = [];
    try {
      Object.keys(byTarget).forEach(function(targetId) {
        if (targets.indexOf(targetId) !== -1) return;
        var oldRow = byTarget[targetId];
        if (String(oldRow[COL_EDITORIAL_DISTRIBUTION.STATUS] || '').toUpperCase() !== 'ACTIVE') return;
        dbUpdate('Sheet_EditorialDistribution', COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID, oldRow[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID], {
          status: 'WITHDRAWN', withdrawn_by: actor, withdrawn_at: now, reason: reason, updated_at: now
        });
        changedTargets.push(targetId);
      });
      targets.forEach(function(targetId) {
        var oldRow = byTarget[targetId];
        if (oldRow) {
          dbUpdate('Sheet_EditorialDistribution', COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID, oldRow[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID], {
            status: 'ACTIVE', approved_by: actor, approved_at: now, withdrawn_by: '', withdrawn_at: '', reason: reason, updated_at: now
          });
          changedTargets.push(targetId);
        } else {
          var distributionId = 'ECD-' + Utilities.getUuid().replace(/-/g, '').substring(0, 18).toUpperCase();
          dbInsert('Sheet_EditorialDistribution', [distributionId, contentId, 'DPP_PUSAT', targetId, 'ACTIVE', actor, now, '', '', reason, now]);
          changedTargets.push(targetId);
        }
      });
      logAudit(session.userId, 'DPP_PUSAT', 'UPDATE_PUBLIC_CONTENT_DISTRIBUTION', 'EditorialDistribution', contentId, { target_ids: targets, reason: reason });
    } catch (distributionWriteError) {
      Logger.log('Editorial distribution update failed: ' + distributionWriteError.message);
      return apiErr_('PARTIAL_WRITE', 'Distribusi mungkin tersimpan sebagian pada wilayah: ' + changedTargets.join(', ') + '. Ulangi simpan dengan daftar tujuan final untuk menyelaraskan data. Periksa struktur Sheet_EditorialDistribution jika berulang.');
    }
    return apiOk_({ content_id: contentId, source_wilayah_id: 'DPP_PUSAT', distributions: getEditorialDistributionRowsForContent_(contentId).map(editorialDistributionDto_), message: 'Distribusi wilayah diperbarui. Situs tujuan membaca versi sumber DPP dan penarikan berlaku pada pemuatan berikutnya.' });
  }, 10000);
}

function appendEditorialRevision_(row, session, reason) {
  if (!row) return null;
  var prior = dbFind('Sheet_EditorialRevisions', { content_id: row[COL_EDITORIAL_HISTORY.ID] });
  var revisionNo = 1;
  var schedule = dbFindOne('Sheet_EditorialSchedule', { content_id: row[COL_EDITORIAL_HISTORY.ID] });
  for (var i = 0; i < prior.length; i++) {
    revisionNo = Math.max(revisionNo, (Number(prior[i][COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0) + 1);
  }
  var revisionId = 'EDR-' + Utilities.getUuid().replace(/-/g, '').substring(0, 18).toUpperCase();
  dbInsert('Sheet_EditorialRevisions', [
    revisionId,
    row[COL_EDITORIAL_HISTORY.ID],
    row[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT',
    revisionNo,
    row[COL_EDITORIAL_HISTORY.KATEGORI] || 'WARTA',
    row[COL_EDITORIAL_HISTORY.JUDUL] || '',
    row[COL_EDITORIAL_HISTORY.KONTEN] || '',
    row[COL_EDITORIAL_HISTORY.AUTHOR] || '',
    row[COL_EDITORIAL_HISTORY.UPDATED_AT] || '',
    row[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED',
    row[COL_EDITORIAL_HISTORY.SLUG] || '',
    session && session.username || 'SYSTEM',
    String(reason || 'Sebelum perubahan konten').trim().substring(0, 240),
    schedule ? schedule[COL_EDITORIAL_SCHEDULE.PUBLISH_AT] || '' : '',
    schedule ? schedule[COL_EDITORIAL_SCHEDULE.EXPIRE_AT] || '' : '',
    schedule ? schedule[COL_EDITORIAL_SCHEDULE.TIMEZONE] || 'Asia/Jakarta' : 'Asia/Jakarta'
  ]);
  return revisionId;
}

function mapEditorialRevisionRow_(row) {
  return {
    revision_id: row[COL_EDITORIAL_REVISIONS.REVISION_ID],
    content_id: row[COL_EDITORIAL_REVISIONS.CONTENT_ID],
    wilayah_id: row[COL_EDITORIAL_REVISIONS.WILAYAH_ID],
    revision_no: Number(row[COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0,
    kategori: row[COL_EDITORIAL_REVISIONS.KATEGORI],
    judul: row[COL_EDITORIAL_REVISIONS.JUDUL],
    konten: row[COL_EDITORIAL_REVISIONS.KONTEN],
    author: row[COL_EDITORIAL_REVISIONS.AUTHOR],
    updated_at: row[COL_EDITORIAL_REVISIONS.UPDATED_AT],
    status: row[COL_EDITORIAL_REVISIONS.STATUS],
    slug: row[COL_EDITORIAL_REVISIONS.SLUG],
    changed_by: row[COL_EDITORIAL_REVISIONS.CHANGED_BY],
    change_reason: row[COL_EDITORIAL_REVISIONS.CHANGE_REASON],
    publish_at: row[COL_EDITORIAL_REVISIONS.PUBLISH_AT] || '',
    expire_at: row[COL_EDITORIAL_REVISIONS.EXPIRE_AT] || '',
    timezone: row[COL_EDITORIAL_REVISIONS.TIMEZONE] || 'Asia/Jakarta'
  };
}

function handleGetPublicContentRevisions_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var id = payload && payload.id;
  if (!id) return apiErr_('VALIDATION', 'ID konten wajib disertakan.');
  var contentAccess = getPublicEditorialForSession_(session, id);
  if (!contentAccess.ok) return contentAccess.error;
  var content = contentAccess.content;
  if (session.role !== 'superadmin' && ['WARTA', 'AGENDA'].indexOf(String(content[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase()) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Riwayat kategori konten ini hanya dapat dibuka Superadmin.');
  }
  var rows = dbFind('Sheet_EditorialRevisions', { content_id: id, wilayah_id: contentAccess.wilayah_id });
  if (session.role !== 'superadmin') {
    rows = rows.filter(function(row) {
      return ['WARTA', 'AGENDA'].indexOf(String(row[COL_EDITORIAL_REVISIONS.KATEGORI] || '').trim().toUpperCase()) !== -1;
    });
  }
  rows.sort(function(a, b) { return (Number(b[COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0) - (Number(a[COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0); });
  return apiOk_({ content_id: id, current: mapPublicContentRow_(content), revisions: rows.map(mapEditorialRevisionRow_) });
}

function handleRestorePublicContentRevision_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var revisionId = payload && payload.revision_id;
  if (!revisionId) return apiErr_('VALIDATION', 'ID revisi wajib disertakan.');
  var reason = String(payload && payload.reason || '').trim();
  if (reason.length < 8 || reason.length > 240) return apiErr_('VALIDATION', 'Alasan pemulihan wajib 8–240 karakter.');

  return withScriptLock_(function() {
    var revision = dbFindOne('Sheet_EditorialRevisions', { revision_id: revisionId });
    if (!revision) return apiErr_('NOT_FOUND', 'Revisi konten tidak ditemukan.');
    var existingAccess = getPublicEditorialForSession_(session, revision[COL_EDITORIAL_REVISIONS.CONTENT_ID]);
    if (!existingAccess.ok) return apiErr_('NOT_FOUND', 'Revisi konten tidak ditemukan.');
    var existing = existingAccess.content;
    if (String(revision[COL_EDITORIAL_REVISIONS.WILAYAH_ID]) !== String(existing[COL_EDITORIAL_HISTORY.WILAYAH_ID])) {
      return apiErr_('NOT_FOUND', 'Revisi konten tidak ditemukan.');
    }
    var title = String(revision[COL_EDITORIAL_REVISIONS.JUDUL] || '').trim();
    var content = String(revision[COL_EDITORIAL_REVISIONS.KONTEN] || '').trim();
    var category = String(revision[COL_EDITORIAL_REVISIONS.KATEGORI] || 'WARTA').toUpperCase();
    var checked = validateEditorialPayload_(session, { kategori: category, judul: title, konten: content, status: 'DRAFT' }, existing[COL_EDITORIAL_HISTORY.KATEGORI]);
    if (!checked.ok) return checked;
    var schedulePayload = {
      publish_at: revision[COL_EDITORIAL_REVISIONS.PUBLISH_AT] || '',
      expire_at: revision[COL_EDITORIAL_REVISIONS.EXPIRE_AT] || '',
      timezone: revision[COL_EDITORIAL_REVISIONS.TIMEZONE] || 'Asia/Jakarta'
    };
    var scheduleCheck = validateEditorialSchedulePayload_(schedulePayload);
    if (!scheduleCheck.ok) return scheduleCheck;
    var scheduleStorageCheck = validateEditorialScheduleStorage_(existing[COL_EDITORIAL_HISTORY.ID], schedulePayload);
    if (!scheduleStorageCheck.ok) return scheduleStorageCheck;
    var slugResult = ensureUniqueContentSlug_(slugify_(revision[COL_EDITORIAL_REVISIONS.SLUG] || title), existing[COL_EDITORIAL_HISTORY.ID], existingAccess.wilayah_id, false);
    if (!slugResult.ok) return slugResult.error;

    appendEditorialRevision_(existing, session, 'Sebelum pemulihan revisi ' + revision[COL_EDITORIAL_REVISIONS.REVISION_NO] + ': ' + reason);
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var updateMap = {};
    updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = category;
    updateMap[COL_EDITORIAL_HISTORY.JUDUL] = title;
    updateMap[COL_EDITORIAL_HISTORY.KONTEN] = content;
    updateMap[COL_EDITORIAL_HISTORY.STATUS] = 'DRAFT';
    updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugResult.slug;
    updateMap[COL_EDITORIAL_HISTORY.AUTHOR] = session.username;
    updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, existing[COL_EDITORIAL_HISTORY.ID], updateMap);
    var distributionWithdrawal = withdrawEditorialDistributionsForContent_(existing[COL_EDITORIAL_HISTORY.ID], session, 'Revisi dipulihkan sebagai draf');
    if (!distributionWithdrawal.ok) return distributionWithdrawal.error;
    var scheduleResult = upsertEditorialSchedule_(existing[COL_EDITORIAL_HISTORY.ID], existingAccess.wilayah_id, schedulePayload, session);
    if (!scheduleResult.ok) return scheduleResult;
    var saved = dbFindOne('Sheet_EditorialHistory', { id: existing[COL_EDITORIAL_HISTORY.ID] });
    logAudit(session.userId, existingAccess.wilayah_id, 'RESTORE_PUBLIC_CONTENT_REVISION', 'EditorialCMS', saved[COL_EDITORIAL_HISTORY.ID], {
      revision_id: revisionId,
      revision_no: revision[COL_EDITORIAL_REVISIONS.REVISION_NO],
      reason: reason,
      status_after_restore: 'DRAFT'
    });
    return apiOk_({ content: mapPublicContentRow_(saved), revision_id: revisionId, message: 'Revisi dipulihkan sebagai draf untuk ditinjau sebelum terbit.' });
  }, 10000);
}

function ensureUniqueContentSlug_(candidateSlug, currentId, wilayahId, isExplicitSlug) {
  var existingBySlug = dbFind('Sheet_EditorialHistory', { slug: candidateSlug, wilayah_id: wilayahId });
  for (var i = 0; i < existingBySlug.length; i++) {
    if (String(existingBySlug[i][COL_EDITORIAL_HISTORY.ID]) !== String(currentId)) {
      if (isExplicitSlug) {
        return { ok: false, error: apiErr_('VALIDATION', 'Slug "' + candidateSlug + '" sudah digunakan oleh konten lain.') };
      }
      return { ok: true, slug: candidateSlug + '-' + String(currentId).slice(-5).toLowerCase() };
    }
  }
  return { ok: true, slug: candidateSlug };
}

function validateEditorialPayload_(session, payload, existingCategory) {
  var category = String((payload && payload.kategori) || existingCategory || 'WARTA').trim().toUpperCase();
  var title = payload && payload.judul !== undefined ? String(payload.judul).trim() : '';
  var content = payload && payload.konten !== undefined ? String(payload.konten).trim() : '';
  if (session.role !== 'superadmin' && ['WARTA', 'AGENDA'].indexOf(category) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Editor wilayah hanya dapat mengelola berita dan agenda rutin. Materi lain perlu ditangani melalui proses penelaahan khusus.');
  }
  if (payload && payload.judul !== undefined && (!title || title.length > 180)) {
    return apiErr_('VALIDATION', 'Judul wajib diisi dan maksimal 180 karakter.');
  }
  if (payload && payload.konten !== undefined && content.length > 20000) {
    return apiErr_('VALIDATION', 'Isi konten maksimal 20.000 karakter.');
  }
  if (payload && payload.status !== undefined && ['DRAFT', 'PUBLISHED', 'UNPUBLISHED'].indexOf(String(payload.status).trim().toUpperCase()) === -1) {
    return apiErr_('VALIDATION', 'Status publikasi tidak dikenal.');
  }
  var scheduleCheck = validateEditorialSchedulePayload_(payload);
  if (!scheduleCheck.ok) return scheduleCheck;
  if (payload && payload.change_reason !== undefined && String(payload.change_reason).trim().length > 240) return apiErr_('VALIDATION', 'Catatan perubahan maksimal 240 karakter.');
  return { ok: true };
}

function handleSavePublicContent_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;

  if (!payload || !String(payload.wilayah_id || '').trim()) return apiErr_('VALIDATION', 'Unit wilayah konten wajib dipilih sebelum disimpan atau diterbitkan.');

  var wilGuard = assertPublicEditorialTenant_(session, payload && payload.wilayah_id, null, false);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var contentGuard = validateEditorialPayload_(session, payload, 'WARTA');
  if (!contentGuard.ok) return contentGuard;
  if (!String(payload && payload.judul || '').trim() || !String(payload && payload.konten || '').trim()) {
    return apiErr_('VALIDATION', 'Judul dan isi konten wajib diisi.');
  }

  return withScriptLock_(function() {
    var id = (payload && payload.id) || ('CMS-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 4).toUpperCase());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var statusVal = (payload && payload.status) ? String(payload.status).toUpperCase() : 'PUBLISHED';
    if (statusVal !== 'UNPUBLISHED' && statusVal !== 'DRAFT') statusVal = 'PUBLISHED';
    var judulVal = (payload && payload.judul) || 'Maklumat Resmi APII';
    var hasExplicitSlug = Boolean(payload && payload.slug);
    var rawSlug = hasExplicitSlug ? slugify_(payload.slug) : slugify_(judulVal);
    var slugCheck = ensureUniqueContentSlug_(rawSlug, id, wilayahId, hasExplicitSlug);
    if (!slugCheck.ok) return slugCheck.error;
    var slugVal = slugCheck.slug;

    var existing = dbFindOne('Sheet_EditorialHistory', { id: id });
    if (existing) {
      var existingAccess = getPublicEditorialForSession_(session, id);
      if (!existingAccess.ok) return existingAccess.error;
      existing = existingAccess.content;
      if (String(existing[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT') !== String(wilayahId)) {
        return apiErr_('FORBIDDEN_TENANT', 'Konten yang sudah ada tidak dapat dipindahkan wilayah melalui penyimpanan biasa.');
      }
      var scheduleStorageCheck = validateEditorialScheduleStorage_(id, payload);
      if (!scheduleStorageCheck.ok) return scheduleStorageCheck;

      var updateMap = {};
      appendEditorialRevision_(existing, session, payload.change_reason || 'Pembaruan konten');
      if (payload.kategori !== undefined) updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = payload.kategori;
      if (payload.judul !== undefined) updateMap[COL_EDITORIAL_HISTORY.JUDUL] = payload.judul;
      if (payload.konten !== undefined) updateMap[COL_EDITORIAL_HISTORY.KONTEN] = payload.konten;
      if (payload.status !== undefined) updateMap[COL_EDITORIAL_HISTORY.STATUS] = statusVal;
      if (payload.slug !== undefined) updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugVal;
      updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id, updateMap);
      if (String((updateMap[COL_EDITORIAL_HISTORY.STATUS] || existing[COL_EDITORIAL_HISTORY.STATUS]) || '').toUpperCase() !== 'PUBLISHED') {
        var saveDistributionWithdrawal = withdrawEditorialDistributionsForContent_(id, session, 'Sumber konten tidak berstatus terbit');
        if (!saveDistributionWithdrawal.ok) return saveDistributionWithdrawal.error;
      }
      var updateSchedule = upsertEditorialSchedule_(id, wilayahId, payload, session);
      if (!updateSchedule.ok) return updateSchedule;
    } else {
      dbInsert('Sheet_EditorialHistory', [
        id,
        wilayahId,
        (payload && payload.kategori) || 'WARTA',
        judulVal,
        (payload && payload.konten) || '',
        session.username,
        nowStr,
        statusVal,
        slugVal
      ]);
      var createSchedule = upsertEditorialSchedule_(id, wilayahId, payload, session);
      if (!createSchedule.ok) return createSchedule;
    }

    var saved = dbFindOne('Sheet_EditorialHistory', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_PUBLIC_CONTENT', 'EditorialCMS', id, { judul: judulVal, status: statusVal, slug: slugVal });
    return apiOk_({
      content: mapPublicContentRow_(saved),
      message: 'Konten warta/agenda publik berhasil disimpan.'
    });
  }, 10000);
}

function handleUpdatePublicContent_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;

  var id = payload && payload.id;
  if (!id) {
    return apiErr_('VALIDATION', 'ID konten publik wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existingAccess = getPublicEditorialForSession_(session, id);
    if (!existingAccess.ok) return existingAccess.error;
    var existing = existingAccess.content;
    var targetWilayah = String(existing[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT');
    if (payload.wilayah_id !== undefined && String(payload.wilayah_id) !== targetWilayah) {
      return apiErr_('FORBIDDEN_TENANT', 'Pemindahan konten lintas wilayah memerlukan alur khusus dan tidak dapat dilakukan lewat pembaruan biasa.');
    }
    var contentGuard = validateEditorialPayload_(session, payload, existing[COL_EDITORIAL_HISTORY.KATEGORI]);
    if (!contentGuard.ok) return contentGuard;
    var scheduleStorageCheck = validateEditorialScheduleStorage_(id, payload);
    if (!scheduleStorageCheck.ok) return scheduleStorageCheck;

    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var updateMap = {};
    appendEditorialRevision_(existing, session, payload.change_reason || 'Pembaruan konten');
    if (payload.kategori !== undefined) updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = payload.kategori;
    if (payload.judul !== undefined) updateMap[COL_EDITORIAL_HISTORY.JUDUL] = payload.judul;
    if (payload.konten !== undefined) updateMap[COL_EDITORIAL_HISTORY.KONTEN] = payload.konten;
    if (payload.status !== undefined) {
      var st = String(payload.status).toUpperCase();
      updateMap[COL_EDITORIAL_HISTORY.STATUS] = (st === 'UNPUBLISHED' || st === 'DRAFT') ? st : 'PUBLISHED';
    }
    if (payload.slug !== undefined) {
      var cleanSlug = slugify_(payload.slug);
      var slugCheck = ensureUniqueContentSlug_(cleanSlug, id, targetWilayah, true);
      if (!slugCheck.ok) return slugCheck.error;
      updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugCheck.slug;
    }
    updateMap[COL_EDITORIAL_HISTORY.AUTHOR] = session.username;
    updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;

    dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id, updateMap);
    if (String((updateMap[COL_EDITORIAL_HISTORY.STATUS] || existing[COL_EDITORIAL_HISTORY.STATUS]) || '').toUpperCase() !== 'PUBLISHED') {
      var updateDistributionWithdrawal = withdrawEditorialDistributionsForContent_(id, session, 'Sumber konten tidak berstatus terbit');
      if (!updateDistributionWithdrawal.ok) return updateDistributionWithdrawal.error;
    }
    var scheduleResult = upsertEditorialSchedule_(id, targetWilayah, payload, session);
    if (!scheduleResult.ok) return scheduleResult;
    var saved = dbFindOne('Sheet_EditorialHistory', { id: id });
    logAudit(session.userId, saved[COL_EDITORIAL_HISTORY.WILAYAH_ID], 'UPDATE_PUBLIC_CONTENT', 'EditorialCMS', id, {
      judul: saved[COL_EDITORIAL_HISTORY.JUDUL],
      status: saved[COL_EDITORIAL_HISTORY.STATUS]
    });

    return apiOk_({
      content: mapPublicContentRow_(saved),
      message: 'Konten publik berhasil diperbarui.'
    });
  }, 10000);
}

function handleDeletePublicContent_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var id = payload && payload.id;
  if (!id) {
    return apiErr_('VALIDATION', 'ID konten publik wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_EditorialHistory', { id: id });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Konten publik tidak ditemukan.');
    }
    var tenantGuard = assertPublicEditorialTenant_(session, null, existing[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
    if (!tenantGuard.ok) return tenantGuard;

    var deleteDistributionWithdrawal = withdrawEditorialDistributionsForContent_(id, session, 'Konten sumber dihapus');
    if (!deleteDistributionWithdrawal.ok) return deleteDistributionWithdrawal.error;

    var deleted = dbDelete('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id);
    if (!deleted) {
      return apiErr_('NOT_FOUND', 'Konten publik gagal dihapus.');
    }

    logAudit(session.userId, existing[COL_EDITORIAL_HISTORY.WILAYAH_ID], 'DELETE_PUBLIC_CONTENT', 'EditorialCMS', id, {
      judul: existing[COL_EDITORIAL_HISTORY.JUDUL]
    });

    return apiOk_({
      deleted: true,
      id: id,
      message: 'Konten publik berhasil dihapus.'
    });
  }, 10000);
}

function handleGetWilayahList_() {
  var decisions = wilayahDecisionMap_();
  var raw = dbFind('Sheet_Wilayah', { is_active: 'TRUE' }).filter(function(row) {
    var state = decisions[row[COL_WILAYAH.ID]];
    return !state || state.phase === 'LIVE' || state.phase === 'PAUSED';
  });
  var aliases = dbFind('Sheet_Wilayah_Aliases', null) || [];
  return apiOk_({ list: raw.map(function(row) {
    var dto = mapWilayahRow_(row);
    dto.slug_aliases = aliases.filter(function(alias) { return String(alias[COL_WILAYAH_ALIASES.WILAYAH_ID] || '') === String(row[COL_WILAYAH.ID]); }).map(function(alias) { return String(alias[COL_WILAYAH_ALIASES.SLUG] || '').toLowerCase(); });
    return dto;
  }) });
}

function handleRecordVisitor_(payload) {
  var requestedWilayah = payload && payload.wilayah_id ? String(payload.wilayah_id) : 'DPP_PUSAT';
  var wilayahId = resolvePublicWilayahId_(requestedWilayah);
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var rawPage = String((payload && payload.page_viewed) || '/').split('?')[0].replace(/[\u0000-\u001F\u007F]/g, '').substring(0, 120);
  if (rawPage.charAt(0) !== '/' && rawPage.charAt(0) !== '#') rawPage = '/';
  var ua = String((payload && payload.user_agent) || '');
  var agentFamily = /Edg\//i.test(ua) ? 'Edge'
    : /Firefox\//i.test(ua) ? 'Firefox'
      : /(Chrome|CriOS)\//i.test(ua) ? 'Chrome'
        : /(Safari|Mobile)\//i.test(ua) ? 'Safari'
          : 'Lainnya';
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  dbInsert('Sheet_Visitors', [
    'VIS-' + Utilities.getUuid(),
    wilayahId,
    nowStr,
    'anon',
    agentFamily,
    rawPage
  ]);
  return apiOk_({ recorded: true });
}

function handleGetDashboardStats_(session, targetWilayah) {
  var wilGuard = assertAuthorizedWilayah_(session, targetWilayah);
  if (!wilGuard.ok) return wilGuard;
  var wil = wilGuard.wilayah_id;

  var filter = wil === 'ALL' ? null : { wilayah_id: wil };
  var suratCount = dbFind('Sheet_Surat', filter).length;
  var suratMasukCount = dbFind('Sheet_Surat_Masuk', filter).length;
  var pendaftarCount = dbFind('Sheet_Pendaftar', filter).length;
  var keuangan = handleGetKeuanganList_(session, { wilayah_id: wil });
  var saldoObj = keuangan.ok && keuangan.data ? keuangan.data.saldo : { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
  var driveState = computeDriveVaultState_(wil, '', session);

  return apiOk_({
    stats: {
      surat_keluar_count: suratCount,
      surat_masuk_count: suratMasukCount,
      pendaftar_count: pendaftarCount,
      saldo_kas: saldoObj,
      drive_quota: driveState.quota,
      drive_files_count: driveState.quota.total_files
    }
  });
}

function handleGetNationalOverview_(session) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  var nationalRoles = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'];
  if (nationalRoles.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Hanya pimpinan atau dewan pengawas nasional yang berwenang melihat ikhtisar seluruh wilayah.');
  }
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') {
    return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Ikhtisar Nasional hanya dapat diakses oleh pengurus tingkat DPP_PUSAT.');
  }

  var wilayahRows = dbFind('Sheet_Wilayah', { is_active: 'TRUE' });
  var keuRows = dbFind('Sheet_Keuangan', null);
  var suratRows = dbFind('Sheet_Surat', null);
  var pendaftarRows = dbFind('Sheet_Pendaftar', null);
  var smRows = dbFind('Sheet_Surat_Masuk', null);
  var dispRows = dbFind('Sheet_Disposisi', null);
  var advRows = dbFind('Sheet_Advokasi', null);
  var ktaRows = dbFind('Sheet_KTA_Nasional', null);
  var cmsRows = dbFind('Sheet_EditorialHistory', null);
  var rsvpRows = dbFind('Sheet_Agenda_Rsvps', null);

  var byId = {};
  var order = [];
  for (var i = 0; i < wilayahRows.length; i++) {
    var wId = String(wilayahRows[i][COL_WILAYAH.ID] || '');
    if (!wId) continue;
    byId[wId] = {
      wilayah_id: wId,
      nama: wilayahRows[i][COL_WILAYAH.NAMA] || wId,
      kode: wilayahRows[i][COL_WILAYAH.KODE] || wId,
      slug: wilayahRows[i][COL_WILAYAH.SLUG] || '',
      saldo_total: 0,
      pending_surat: 0,
      pending_kas: 0,
      pending_kta: 0,
      pending_disposisi: 0,
      active_advokasi: 0,
      active_anggota: 0,
      upcoming_rsvp_count: 0
    };
    order.push(wId);
  }

  for (var k = 0; k < keuRows.length; k++) {
    var kr = keuRows[k];
    var kw = byId[kr[COL_KEUANGAN.WILAYAH_ID]];
    if (!kw) continue;
    var ks = String(kr[COL_KEUANGAN.STATUS_APPROVAL] || '');
    if (ks === 'APPROVED') {
      var nom = Number(kr[COL_KEUANGAN.NOMINAL]) || 0;
      kw.saldo_total += (kr[COL_KEUANGAN.TIPE] === 'MASUK' ? nom : -nom);
    } else if (ks === 'VERIFIKASI_BENDAHARA' || ks === 'VERIFIED_BENDAHARA' || ks === 'VERIFIKASI_KETUM') {
      kw.pending_kas += 1;
    }
  }

  for (var s = 0; s < suratRows.length; s++) {
    var sr = suratRows[s];
    var sw = byId[sr[COL_SURAT_KELUAR.WILAYAH_ID]];
    if (!sw) continue;
    var ss = String(sr[COL_SURAT_KELUAR.STATUS] || '');
    if (ss === 'DRAFT' || ss === 'AJUKAN' || ss === 'PENDING_KETUA') {
      sw.pending_surat += 1;
    }
  }

  for (var p = 0; p < pendaftarRows.length; p++) {
    var pr = pendaftarRows[p];
    var pw = byId[pr[COL_PENDAFTAR.WILAYAH_ID]];
    if (!pw) continue;
    var ps = String(pr[COL_PENDAFTAR.STATUS] || '');
    if (ps === 'MENUNGGU_VERIFIKASI' || ps === 'VERIFIED_SEKRETARIS') {
      pw.pending_kta += 1;
    }
  }

  var smWithDisp = {};
  for (var d = 0; d < dispRows.length; d++) {
    var dr = dispRows[d];
    smWithDisp[String(dr[COL_DISPOSISI.SURAT_MASUK_ID] || '')] = true;
    var dw = byId[dr[COL_DISPOSISI.WILAYAH_ID]];
    if (!dw) continue;
    var ds = String(dr[COL_DISPOSISI.STATUS] || '');
    if (ds !== 'SELESAI_DITINDAKLANJUTI' && ds !== 'SELESAI') {
      dw.pending_disposisi += 1;
    }
  }
  for (var m = 0; m < smRows.length; m++) {
    var smr = smRows[m];
    if (smWithDisp[String(smr[COL_SURAT_MASUK.ID] || '')]) continue;
    var mw = byId[smr[COL_SURAT_MASUK.WILAYAH_ID]];
    if (!mw) continue;
    if (String(smr[COL_SURAT_MASUK.STATUS_DISPOSISI] || '') === 'MENUNGGU_DISPOSISI') {
      mw.pending_disposisi += 1;
    }
  }

  for (var a = 0; a < advRows.length; a++) {
    var ar = advRows[a];
    var aw = byId[ar[COL_ADVOKASI.WILAYAH_ID]];
    if (!aw) continue;
    var ast = String(ar[COL_ADVOKASI.STATUS] || '').toUpperCase();
    if (ast !== 'SELESAI' && ast !== 'DITUTUP' && ast !== 'CLOSED') {
      aw.active_advokasi += 1;
    }
  }

  for (var t = 0; t < ktaRows.length; t++) {
    var tr = ktaRows[t];
    var tw = byId[tr[COL_KTA_NASIONAL.WILAYAH_ID]];
    if (tw && isTrueFlag_(tr[COL_KTA_NASIONAL.IS_ACTIVE])) {
      tw.active_anggota += 1;
    }
  }

  var todayStart = getJakartaTodayStart_();
  var upcomingAgendaIds = {};
  var editorialScheduleMap = getEditorialScheduleMap_();
  for (var c = 0; c < cmsRows.length; c++) {
    var cr = cmsRows[c];
    if (String(cr[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA' && isPublicPublishedRow_(cr, editorialScheduleMap)) {
      var evDate = extractAgendaEventDate_(cr);
      if (!evDate || isNaN(evDate.getTime()) || evDate.getTime() >= todayStart.getTime()) {
        upcomingAgendaIds[String(cr[COL_EDITORIAL_HISTORY.ID] || '')] = true;
      }
    }
  }
  for (var r = 0; r < rsvpRows.length; r++) {
    var rr = rsvpRows[r];
    if (!upcomingAgendaIds[String(rr[COL_AGENDA_RSVPS.AGENDA_ID] || '')]) continue;
    var rw = byId[rr[COL_AGENDA_RSVPS.WILAYAH_ID]];
    if (rw) {
      rw.upcoming_rsvp_count += Math.max(1, Number(rr[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    }
  }

  var result = [];
  for (var idx = 0; idx < order.length; idx++) {
    result.push(byId[order[idx]]);
  }
  return apiOk_({ wilayah: result });
}

function handleEscalateToDpp_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var entity = String((payload && payload.entity) || '').trim().toLowerCase();
  var recordId = String((payload && (payload.record_id || payload.id)) || '').trim();
  var alasan = String((payload && payload.alasan) || '').trim();

  if (['advokasi', 'proker', 'surat'].indexOf(entity) === -1) {
    return apiErr_('VALIDATION', 'Entitas eskalasi wajib berupa advokasi, proker, atau surat.');
  }
  if (!recordId) {
    return apiErr_('VALIDATION', 'ID rekod target eskalasi wajib diisi.');
  }
  if (!alasan) {
    return apiErr_('VALIDATION', 'Alasan eskalasi wajib diisi.');
  }

  return withScriptLock_(function() {
    var recWilayah = '';
    var title = '';
    var tujuanDivisi = 'umum';

    if (entity === 'advokasi') {
      var adv = dbFindOne('Sheet_Advokasi', { id: recordId });
      if (!adv) return apiErr_('NOT_FOUND', 'Perkara advokasi tidak ditemukan.');
      if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'hukum') {
        return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Hukum yang berwenang mengeskalasi perkara advokasi.');
      }
      recWilayah = adv[COL_ADVOKASI.WILAYAH_ID];
      title = (adv[COL_ADVOKASI.TIKET_NO] || recordId) + ' - ' + (adv[COL_ADVOKASI.NAMA_DAI] || 'Dai APII');
      tujuanDivisi = 'hukum';
    } else if (entity === 'proker') {
      var prk = dbFindOne('Sheet_Divisi', { id: recordId });
      if (!prk) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');
      if (session.role === 'ketua_divisi' && (!session.divisi || String(prk[COL_DIVISI.DIVISI_KODE] || '').toLowerCase() !== String(session.divisi).toLowerCase())) {
        return apiErr_('DIVISION_FORBIDDEN', 'Anda hanya dapat mengeskalasi program kerja divisi sendiri.');
      }
      recWilayah = prk[COL_DIVISI.WILAYAH_ID];
      title = prk[COL_DIVISI.NAMA_PROGRAM] || recordId;
      tujuanDivisi = String(prk[COL_DIVISI.DIVISI_KODE] || 'dakwah').toLowerCase();
    } else {
      var srt = dbFindOne('Sheet_Surat', { id: recordId });
      if (!srt) return apiErr_('NOT_FOUND', 'Surat tidak ditemukan.');
      if (session.role === 'ketua_divisi') {
        return apiErr_('FORBIDDEN_ROLE', 'Ketua Divisi tidak berwenang mengeskalasi surat keluar.');
      }
      recWilayah = srt[COL_SURAT_KELUAR.WILAYAH_ID];
      title = (srt[COL_SURAT_KELUAR.NOMOR_SURAT] || recordId) + ' - ' + (srt[COL_SURAT_KELUAR.PERIHAL] || 'Surat Dinas');
      tujuanDivisi = 'umum';
    }

    var tenantGuard = assertExistingRecordTenantAccess_(session, recWilayah, 'Rekod eskalasi tidak ditemukan.');
    if (!tenantGuard.ok) return tenantGuard;

    var existingEsk = dbFindOne('Sheet_Surat_Masuk', { no_surat_asli: recordId, wilayah_id: 'DPP_PUSAT' });
    if (existingEsk) {
      return apiErr_('VALIDATION', 'Rekod "' + recordId + '" sudah pernah dieskalasi ke DPP Pusat (' + existingEsk[COL_SURAT_MASUK.NO_AGENDA] + ').');
    }

    var now = new Date();
    var jktEsk = getJakartaDateParts_(now);
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var seqAgenda = getNextSequence('DPP_PUSAT', 'AGENDA_MASUK');
    var noAgenda = 'AGD-' + jktEsk.year + '-' + ('000' + seqAgenda).slice(-4);
    var suratMasukId = 'SM-ESK-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
    var disposisiId = 'DSP-ESK-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
    var asalSurat = '[ESKALASI ' + recWilayah + '] ' + title;
    var urgensi = entity === 'advokasi' ? 'DARURAT' : 'SEGERA';
    var drafText = 'Eskalasi ' + entity.toUpperCase() + ' (' + recordId + ') dari ' + recWilayah + ' oleh ' + (session.fullname || session.username) + ': ' + alasan;
    var nowDate = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var nowTime = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    dbInsert('Sheet_Surat_Masuk', [
      suratMasukId,
      'DPP_PUSAT',
      noAgenda,
      asalSurat,
      recordId,
      nowDate,
      nowDate,
      asalSurat,
      alasan,
      '',
      'MENUNGGU_DISPOSISI',
      nowTime
    ]);

    dbInsert('Sheet_Disposisi', [
      disposisiId,
      'DPP_PUSAT',
      suratMasukId,
      drafText,
      '',
      tujuanDivisi,
      urgensi,
      '',
      alasan,
      '',
      'DRAF_SEKRETARIS',
      '',
      nowTime,
      '{}'
    ]);

    logAudit(session.userId, recWilayah, 'ESCALATE_TO_DPP', entity.toUpperCase(), recordId, {
      disposisi_id: disposisiId,
      no_agenda: noAgenda,
      alasan: alasan
    });

    return apiOk_({
      disposisi_id: disposisiId,
      surat_masuk_id: suratMasukId,
      no_agenda: noAgenda,
      target_wilayah: 'DPP_PUSAT',
      deep_link: '#disposisi?id=' + disposisiId,
      message: 'Eskalasi berhasil dikirim ke meja pimpinan DPP Pusat.'
    });
  }, 10000);
}

function handleGetUsersList_(session) {
  if (session.role !== 'superadmin') {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin yang berwenang melihat daftar seluruh pengguna.');
  }
  var raw = dbFind('Sheet_Users', null, 200);
  return apiOk_({ list: raw.map(mapUserRow_) });
}

function handleSaveUser_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  if (!payload) {
    return apiErr_('VALIDATION', 'Payload pengguna wajib diisi.');
  }

  return withScriptLock_(function() {
    var userId = payload.user_id || ('USR-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var isActiveStr = (payload.is_active === false || String(payload.is_active).toUpperCase() === 'FALSE' || String(payload.is_active) === '0')
      ? 'FALSE'
      : 'TRUE';

    var ALLOWED_USER_ROLES = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi', 'kader_biasa'];
    if (payload.role !== undefined && ALLOWED_USER_ROLES.indexOf(String(payload.role)) === -1) {
      return apiErr_('VALIDATION', 'Peran "' + payload.role + '" tidak valid.');
    }
    if (payload.wilayah_id !== undefined) {
      var targetWilCheck = dbFindOne('Sheet_Wilayah', { id: payload.wilayah_id });
      if (!targetWilCheck) {
        return apiErr_('VALIDATION', 'Wilayah "' + payload.wilayah_id + '" tidak terdaftar.');
      }
    }

    var existing = dbFindOne('Sheet_Users', { user_id: userId });
    var tempPassword = null;

    // Role/tenant/division currently live as one mutable tuple on Sheet_Users.
    // Do not let a Superadmin grant or transfer authority through profile CRUD:
    // the approved design requires a separately approved, auditable mandate.
    if (!existing) {
      return apiErr_('MANDATE_APPROVAL_REQUIRED', 'Akun baru dengan jabatan atau wilayah belum dapat dibuat melalui pengelolaan pengguna. Tunggu alur mandat dengan keputusan dan pengesahan resmi.');
    }
    var currentRole = String(existing[COL_USERS.ROLE] || 'anggota_divisi').trim().toLowerCase();
    var currentWilayah = String(existing[COL_USERS.WILAYAH_ID] || 'DPP_PUSAT').trim().toUpperCase();
    var currentDivisi = String(existing[COL_USERS.DIVISI] || '').trim().toLowerCase();
    var requestedRole = payload.role !== undefined ? String(payload.role || '').trim().toLowerCase() : currentRole;
    var requestedWilayah = payload.wilayah_id !== undefined ? String(payload.wilayah_id || '').trim().toUpperCase() : currentWilayah;
    var requestedDivisi = payload.divisi !== undefined ? String(payload.divisi || '').trim().toLowerCase() : currentDivisi;
    if (requestedRole !== currentRole || requestedWilayah !== currentWilayah || requestedDivisi !== currentDivisi) {
      return apiErr_('MANDATE_APPROVAL_REQUIRED', 'Perubahan jabatan, divisi, atau wilayah memerlukan mandat dengan keputusan dan pengesahan resmi. Perubahan kewenangan belum dapat dilakukan dari pengelolaan profil.');
    }

    var updateMap = {};
    if (payload.wilayah_id !== undefined) updateMap[COL_USERS.WILAYAH_ID] = payload.wilayah_id;
    if (payload.username !== undefined) {
      var dupOnEdit = dbFindOne('Sheet_Users', { username: payload.username });
      if (dupOnEdit && String(dupOnEdit[COL_USERS.USER_ID]) !== String(userId)) {
        return apiErr_('VALIDATION', 'Username "' + payload.username + '" sudah digunakan pengguna lain.');
      }
      updateMap[COL_USERS.USERNAME] = payload.username;
    }
    if (payload.fullname !== undefined || payload.full_name !== undefined) {
      updateMap[COL_USERS.FULLNAME] = payload.fullname !== undefined ? payload.fullname : payload.full_name;
    }
    if (payload.email !== undefined) updateMap[COL_USERS.EMAIL] = payload.email;
    if (payload.phone !== undefined) updateMap[COL_USERS.PHONE] = payload.phone;
    if (payload.role !== undefined) updateMap[COL_USERS.ROLE] = payload.role;
    if (payload.divisi !== undefined) updateMap[COL_USERS.DIVISI] = payload.divisi;
    if (payload.is_active !== undefined) updateMap[COL_USERS.IS_ACTIVE] = isActiveStr;

    if (payload.reset_password === true || payload.password) {
      if (payload.password) {
        var updPwdStr = String(payload.password);
        if (updPwdStr.length < 6 || !/[A-Za-z]/.test(updPwdStr) || !/[0-9]/.test(updPwdStr)) {
          return apiErr_('VALIDATION', 'Kata sandi sementara minimal 6 karakter alfanumerik (huruf dan angka).');
        }
      }
      tempPassword = payload.password || generateRandomPassword_(12);
      updateMap[COL_USERS.PASSWORD_HASH] = hashPassword_(tempPassword);
      updateMap[COL_USERS.MUST_CHANGE_PASSWORD] = 'TRUE';
      revokeAllUserSessions_(userId);
      revokeAllUserSessions_(existing[COL_USERS.USERNAME]);
    }

    dbUpdate('Sheet_Users', COL_USERS.USER_ID, userId, updateMap);

    if (payload.is_active !== undefined && isActiveStr === 'FALSE') {
      revokeAllUserSessions_(userId);
      revokeAllUserSessions_(existing[COL_USERS.USERNAME]);
    }

    var savedUser = dbFindOne('Sheet_Users', { user_id: userId });
    logAudit(session.userId, session.wilayahId, 'SAVE_USER', 'User', userId, {
      role: savedUser ? savedUser[COL_USERS.ROLE] : payload.role,
      is_active: isActiveStr
    });

    var responseData = {
      user: mapUserRow_(savedUser),
      message: 'Data pengguna pengurus berhasil disimpan.'
    };
    if (tempPassword !== null) {
      responseData.temp_password = tempPassword;
    }
    return apiOk_(responseData);
  }, 10000);
}

function getMandateEvidenceHash_(fileId) {
  var id = String(fileId || '').trim();
  if (!id) return null;
  var vault = dbFindOne('Sheet_Vault_Files', { file_id: id, wilayah_id: 'DPP_PUSAT' });
  if (!vault || String(vault[COL_VAULT_FILES.ACCESS] || '').toUpperCase() !== 'PRIVATE' || (Number(vault[COL_VAULT_FILES.SIZE_BYTES]) || 0) > 5 * 1024 * 1024) return null;
  try {
    var bytes = DriveApp.getFileById(id).getBlob().getBytes();
    return sha256HexBytes_(bytes);
  } catch (err) {
    return null;
  }
}

function mapMandateRow_(row) {
  var user = row ? dbFindOne('Sheet_Users', { user_id: row[COL_MANDATES.USER_ID] }) : null;
  return {
    mandate_id: row[COL_MANDATES.ID],
    user_id: row[COL_MANDATES.USER_ID],
    fullname: user ? (user[COL_USERS.FULLNAME] || user[COL_USERS.USERNAME]) : '',
    username: user ? user[COL_USERS.USERNAME] : '',
    role: row[COL_MANDATES.ROLE],
    wilayah_id: row[COL_MANDATES.WILAYAH_ID],
    divisi: row[COL_MANDATES.DIVISI] || '',
    status: row[COL_MANDATES.STATUS],
    valid_from: row[COL_MANDATES.VALID_FROM] || '',
    valid_until: row[COL_MANDATES.VALID_UNTIL] || '',
    decision_id: row[COL_MANDATES.DECISION_ID],
    proposed_by: row[COL_MANDATES.PROPOSED_BY],
    approved_by: row[COL_MANDATES.APPROVED_BY] || '',
    approved_at: row[COL_MANDATES.APPROVED_AT] || '',
    version: row[COL_MANDATES.VERSION]
  };
}

function handleGetMandates_(session) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  var isManager = session.role === 'superadmin' || (session.wilayahId === 'DPP_PUSAT' && (session.role === 'ketua' || session.role === 'sekretaris'));
  if (!isManager) return apiErr_('FORBIDDEN_ROLE', 'Daftar mandat hanya dapat diakses Superadmin dan pimpinan DPP yang ditunjuk.');
  var rows = dbFind('Sheet_Mandates', null, 1000);
  return apiOk_({ list: rows.map(mapMandateRow_) });
}

function handleProposeMandate_(session, payload) {
  var guard = assertAllowedRoles_(session, ['superadmin']);
  if (!guard.ok) return guard;
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') return apiErr_('FORBIDDEN_TENANT', 'Usulan mandat hanya dapat diajukan dari ruang kerja DPP Pusat.');
  var userId = String(payload && payload.user_id || '').trim();
  var role = String(payload && payload.role || '').trim().toLowerCase();
  var tenantId = String(payload && payload.wilayah_id || '').trim();
  var divisi = String(payload && payload.divisi || '').trim().toLowerCase();
  var validFrom = String(payload && payload.valid_from || '').trim();
  var validUntil = String(payload && payload.valid_until || '').trim();
  var referenceNo = String(payload && payload.reference_no || '').trim();
  var meetingDate = String(payload && payload.meeting_date || '').trim();
  var summary = String(payload && payload.summary || '').trim();
  var evidenceFileId = String(payload && payload.evidence_file_id || '').trim();
  var allowedRoles = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi'];
  var allowedDivisions = ['humas', 'litbang', 'sosmed', 'dakwah', 'bisnis', 'hukum', 'umum'];
  if (!userId || allowedRoles.indexOf(role) === -1 || !tenantId || !validFrom || !referenceNo || !meetingDate || !summary || !evidenceFileId) {
    return apiErr_('VALIDATION', 'Orang, jabatan, wilayah, tanggal mulai, nomor keputusan, tanggal rapat, ringkasan, dan bukti privat wajib diisi.');
  }
  var meetingDateValue = parseDateString_(meetingDate);
  if (!meetingDateValue || isNaN(meetingDateValue.getTime()) || referenceNo.length > 120 || summary.length > 1000) return apiErr_('VALIDATION', 'Tanggal rapat, nomor keputusan, atau ringkasan tidak valid/panjang.');
  if ((role === 'ketua_divisi' || role === 'anggota_divisi') && allowedDivisions.indexOf(divisi) === -1) return apiErr_('VALIDATION', 'Divisi mandat tidak dikenal.');
  if (role !== 'ketua_divisi' && role !== 'anggota_divisi') divisi = '';
  if (role === 'superadmin' && tenantId !== 'DPP_PUSAT') return apiErr_('VALIDATION', 'Mandat Superadmin hanya berlaku pada DPP Pusat.');
  var startDate = parseDateString_(validFrom);
  var endDate = validUntil ? parseDateString_(validUntil) : null;
  if (!startDate || isNaN(startDate.getTime()) || (validUntil && (!endDate || isNaN(endDate.getTime()) || endDate.getTime() < startDate.getTime()))) {
    return apiErr_('VALIDATION', 'Rentang masa mandat tidak valid. Gunakan tanggal dd-MM-yyyy atau ISO.');
  }
  var targetUser = dbFindOne('Sheet_Users', { user_id: userId });
  var targetTenant = dbFindOne('Sheet_Wilayah', { id: tenantId });
  if (!targetUser || !isTrueFlag_(targetUser[COL_USERS.IS_ACTIVE])) return apiErr_('NOT_FOUND', 'Akun aktif untuk penerima mandat tidak ditemukan.');
  if (!targetTenant || !isTrueFlag_(targetTenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('TENANT_INACTIVE', 'Wilayah mandat tidak aktif.');
  var evidenceHash = getMandateEvidenceHash_(evidenceFileId);
  if (!evidenceHash) return apiErr_('MANDATE_EVIDENCE_INVALID', 'Bukti keputusan harus berada di Vault DPP dengan akses privat dan dapat dibaca.');

  return withScriptLock_(function() {
    var existing = dbFind('Sheet_Mandates', { user_id: userId }) || [];
    var duplicate = existing.some(function(row) {
      var status = String(row[COL_MANDATES.STATUS] || '').toUpperCase();
      return ['PENDING_APPROVAL', 'ACTIVE'].indexOf(status) !== -1 && String(row[COL_MANDATES.ROLE] || '').toLowerCase() === role && String(row[COL_MANDATES.WILAYAH_ID] || '') === tenantId && String(row[COL_MANDATES.DIVISI] || '').toLowerCase() === divisi;
    });
    if (duplicate) return apiErr_('MANDATE_DUPLICATE', 'Mandat yang sama sudah aktif atau sedang menunggu pengesahan.');
    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var decisionId = 'MDEC-' + Utilities.getUuid().replace(/-/g, '').substring(0, 16).toUpperCase();
    var mandateId = 'MND-' + Utilities.getUuid().replace(/-/g, '').substring(0, 16).toUpperCase();
    dbInsert('Sheet_MandateDecisions', [decisionId, referenceNo, meetingDate, summary, evidenceFileId, evidenceHash, session.userId, 'PENDING_APPROVAL', nowStr, nowStr]);
    dbInsert('Sheet_Mandates', [mandateId, userId, role, tenantId, divisi, 'PENDING_APPROVAL', validFrom, validUntil, decisionId, session.userId, '', '', '', '', '1', nowStr, nowStr]);
    logAudit(session.userId, 'DPP_PUSAT', 'MANDATE_PROPOSED', 'Mandate', mandateId, { role: role, wilayah_id: tenantId, decision_id: decisionId });
    return apiOk_({ mandate: mapMandateRow_(dbFindOne('Sheet_Mandates', { mandate_id: mandateId })), message: 'Usulan mandat dicatat dan menunggu pengesahan pimpinan DPP.' });
  }, 10000);
}

function handleDecideMandate_(session, payload) {
  var guard = assertAllowedRoles_(session, ['ketua', 'sekretaris']);
  if (!guard.ok) return guard;
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') return apiErr_('FORBIDDEN_TENANT', 'Pengesahan mandat hanya dapat dilakukan dari DPP Pusat.');
  var decisionId = String(payload && payload.decision_id || '').trim();
  var mandateId = String(payload && payload.mandate_id || '').trim();
  var action = String(payload && payload.action || '').trim().toUpperCase();
  var reason = String(payload && payload.reason || '').trim();
  if (!decisionId || !mandateId || ['APPROVE', 'REJECT'].indexOf(action) === -1 || (action === 'REJECT' && !reason)) return apiErr_('VALIDATION', 'Keputusan, mandat, tindakan, dan alasan penolakan yang jelas wajib diisi.');
  var outcome = withScriptLock_(function() {
    var decision = dbFindOne('Sheet_MandateDecisions', { decision_id: decisionId });
    var mandate = dbFindOne('Sheet_Mandates', { mandate_id: mandateId });
    if (!decision || !mandate || String(mandate[COL_MANDATES.DECISION_ID]) !== decisionId) return apiErr_('NOT_FOUND', 'Usulan mandat tidak ditemukan.');
    var decisionStatus = String(decision[COL_MANDATE_DECISIONS.STATUS] || '').toUpperCase();
    var mandateStatus = String(mandate[COL_MANDATES.STATUS] || '').toUpperCase();
    var recipientId = String(mandate[COL_MANDATES.USER_ID] || '');
    var proposerId = String(mandate[COL_MANDATES.PROPOSED_BY] || '');
    if (!session.userId || String(session.userId) === recipientId || String(session.userId) === proposerId) return apiErr_('MANDATE_APPROVAL_CONFLICT', 'Pengesah harus berbeda dari pengaju dan penerima mandat.');
    var approvalId = 'MAPR-' + sha256Hex_(decisionId + '|' + mandateId + '|' + session.userId).substring(0, 20).toUpperCase();
    var existingApproval = dbFindOne('Sheet_MandateApprovals', { approval_id: approvalId });
    var finalDecisionStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    var finalMandateStatus = action === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
    if (decisionStatus !== 'PENDING_APPROVAL' && mandateStatus !== 'PENDING_APPROVAL') {
      if (decisionStatus === finalDecisionStatus && mandateStatus === finalMandateStatus && existingApproval && String(existingApproval[COL_MANDATE_APPROVALS.ACTION] || '').toUpperCase() === action) {
        return apiOk_({ mandate_id: mandateId, status: finalMandateStatus, message: action === 'APPROVE' ? 'Mandat sudah disahkan.' : 'Usulan mandat sudah ditolak.' });
      }
      return apiErr_('STALE_RECORD', 'Usulan mandat sudah diputuskan. Muat ulang daftar.');
    }
    if ((decisionStatus !== 'PENDING_APPROVAL' && decisionStatus !== finalDecisionStatus) || (mandateStatus !== 'PENDING_APPROVAL' && mandateStatus !== finalMandateStatus)) return apiErr_('STALE_RECORD', 'Usulan mandat sudah diputuskan atau berubah. Muat ulang daftar.');
    var currentHash = getMandateEvidenceHash_(decision[COL_MANDATE_DECISIONS.EVIDENCE_FILE_ID]);
    if (!currentHash || currentHash !== String(decision[COL_MANDATE_DECISIONS.EVIDENCE_SHA256] || '')) return apiErr_('MANDATE_EVIDENCE_INVALID', 'Bukti keputusan hilang, berubah, atau tidak lagi privat.');
    var targetUser = dbFindOne('Sheet_Users', { user_id: recipientId });
    var targetTenant = dbFindOne('Sheet_Wilayah', { id: mandate[COL_MANDATES.WILAYAH_ID] });
    if (!targetUser || !isTrueFlag_(targetUser[COL_USERS.IS_ACTIVE]) || !targetTenant || !isTrueFlag_(targetTenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('STALE_RECORD', 'Akun penerima atau wilayah sudah tidak aktif.');
    if (existingApproval && String(existingApproval[COL_MANDATE_APPROVALS.ACTION] || '').toUpperCase() !== action) return apiErr_('STALE_RECORD', 'Keputusan pengesah sebelumnya tidak dapat diganti.');
    if (!existingApproval) dbInsert('Sheet_MandateApprovals', [approvalId, decisionId, mandateId, session.userId, action, reason, Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')]);
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var nextDecisionStatus = finalDecisionStatus;
    var nextMandateStatus = finalMandateStatus;
    if (mandateStatus === 'PENDING_APPROVAL') {
      var mandateUpdate = {};
      mandateUpdate[COL_MANDATES.STATUS] = nextMandateStatus;
      mandateUpdate[COL_MANDATES.APPROVED_BY] = action === 'APPROVE' ? session.userId : '';
      mandateUpdate[COL_MANDATES.APPROVED_AT] = action === 'APPROVE' ? nowStr : '';
      mandateUpdate[COL_MANDATES.VERSION] = String((Number(mandate[COL_MANDATES.VERSION]) || 1) + 1);
      mandateUpdate[COL_MANDATES.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_Mandates', COL_MANDATES.ID, mandateId, mandateUpdate);
    }
    var decisionUpdate = {};
    if (decisionStatus === 'PENDING_APPROVAL') {
      decisionUpdate[COL_MANDATE_DECISIONS.STATUS] = nextDecisionStatus;
      decisionUpdate[COL_MANDATE_DECISIONS.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_MandateDecisions', COL_MANDATE_DECISIONS.ID, decisionId, decisionUpdate);
    }
    logAudit(session.userId, 'DPP_PUSAT', action === 'APPROVE' ? 'MANDATE_APPROVED' : 'MANDATE_REJECTED', 'Mandate', mandateId, { decision_id: decisionId, recipient_user_id: recipientId });
    return apiOk_({ mandate_id: mandateId, status: nextMandateStatus, message: action === 'APPROVE' ? 'Mandat disahkan. Pengguna perlu masuk ulang untuk memakai mandat tersebut.' : 'Usulan mandat ditolak.' });
  }, 10000);
  if (outcome && outcome.ok && outcome.data && outcome.data.status === 'ACTIVE') {
    var approvedMandate = dbFindOne('Sheet_Mandates', { mandate_id: mandateId });
    if (approvedMandate) revokeAllUserSessions_(approvedMandate[COL_MANDATES.USER_ID]);
  }
  return outcome;
}

function handleRevokeMandate_(session, payload) {
  var guard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris']);
  if (!guard.ok) return guard;
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') return apiErr_('FORBIDDEN_TENANT', 'Pencabutan mandat hanya dapat dilakukan dari DPP Pusat.');
  var mandateId = String(payload && payload.mandate_id || '').trim();
  var reason = String(payload && payload.reason || '').trim();
  if (!mandateId || reason.length < 8 || reason.length > 500) return apiErr_('VALIDATION', 'ID mandat dan alasan pencabutan 8–500 karakter wajib diisi.');
  var outcome = withScriptLock_(function() {
    var mandate = dbFindOne('Sheet_Mandates', { mandate_id: mandateId });
    if (!mandate) return apiErr_('NOT_FOUND', 'Mandat tidak ditemukan.');
    if (String(mandate[COL_MANDATES.STATUS] || '').toUpperCase() !== 'ACTIVE') return apiErr_('STALE_RECORD', 'Mandat tidak aktif atau sudah dicabut.');
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var approvalId = 'MREV-' + sha256Hex_(mandateId + '|' + session.userId + '|' + nowStr).substring(0, 20).toUpperCase();
    dbInsert('Sheet_MandateApprovals', [approvalId, mandate[COL_MANDATES.DECISION_ID], mandateId, session.userId, 'REVOKE', reason, nowStr]);
    var update = {};
    update[COL_MANDATES.STATUS] = 'REVOKED';
    update[COL_MANDATES.REVOKED_BY] = session.userId;
    update[COL_MANDATES.REVOKED_AT] = nowStr;
    update[COL_MANDATES.VERSION] = String((Number(mandate[COL_MANDATES.VERSION]) || 1) + 1);
    update[COL_MANDATES.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Mandates', COL_MANDATES.ID, mandateId, update);
    logAudit(session.userId, 'DPP_PUSAT', 'MANDATE_REVOKED', 'Mandate', mandateId, { decision_id: mandate[COL_MANDATES.DECISION_ID], reason: reason });
    return apiOk_({ mandate_id: mandateId, status: 'REVOKED', user_id: mandate[COL_MANDATES.USER_ID], message: 'Mandat dicabut dan semua sesi pengguna akan diminta masuk ulang.' });
  }, 10000);
  if (outcome && outcome.ok && outcome.data && outcome.data.user_id) revokeAllUserSessions_(outcome.data.user_id);
  return outcome;
}

function handleToggleUserStatus_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetUserId = payload && (payload.user_id || payload.target_user_id || payload.id);
  if (!targetUserId) {
    return apiErr_('VALIDATION', 'ID pengguna wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_Users', { user_id: targetUserId });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    var currentActive = isTrueFlag_(existing[COL_USERS.IS_ACTIVE]);
    var nextActive = (payload.is_active !== undefined) ? Boolean(payload.is_active === true || String(payload.is_active).toUpperCase() === 'TRUE' || String(payload.is_active) === '1') : !currentActive;
    if (String(targetUserId) === String(session.userId) && !nextActive) {
      return apiErr_('VALIDATION', 'Tidak dapat menonaktifkan akun Superadmin yang sedang digunakan.');
    }

    var nextStr = nextActive ? 'TRUE' : 'FALSE';
    var updateMap = {};
    updateMap[COL_USERS.IS_ACTIVE] = nextStr;
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, targetUserId, updateMap);

    if (!nextActive) {
      revokeAllUserSessions_(targetUserId);
      revokeAllUserSessions_(existing[COL_USERS.USERNAME]);
    }

    var updatedUser = dbFindOne('Sheet_Users', { user_id: targetUserId });
    logAudit(session.userId, session.wilayahId, 'TOGGLE_USER_STATUS', 'User', targetUserId, {
      username: existing[COL_USERS.USERNAME],
      is_active: nextActive
    });

    return apiOk_({
      user: mapUserRow_(updatedUser),
      is_active: nextActive,
      message: nextActive ? 'Akun pengguna berhasil diaktifkan kembali.' : 'Akun pengguna dinonaktifkan (Demisioner) dan seluruh sesinya dicabut.'
    });
  }, 10000);
}

function handleRegisterNewWilayah_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  return withScriptLock_(function() {
    var rawKode = (payload && (payload.kode || payload.code)) || 'NEW';
    var cleanCode = String(rawKode).toUpperCase().replace(/^(DPW[_-])/i, '').replace(/[^A-Z0-9]/g, '');
    var id = 'DPW_' + (cleanCode || 'NEW');
    var existing = dbFindOne('Sheet_Wilayah', { id: id });
    if (existing) {
      return apiErr_('VALIDATION', 'Kode wilayah ' + id + ' sudah terdaftar.');
    }

    var nama = (payload && (payload.nama || payload.name)) || ('DPW ' + cleanCode);
    var kode = (payload && (payload.kode || payload.code)) || ('DPW-' + cleanCode);
    var slug = String((payload && payload.slug) || cleanCode).trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 63) return apiErr_('VALIDATION', 'Slug wilayah hanya boleh berisi huruf kecil, angka dan tanda hubung.');
    var dupSlug = dbFindOne('Sheet_Wilayah', { slug: slug });
    var reservedSlug = dbFindOne('Sheet_Wilayah_Aliases', { slug: slug });
    if (dupSlug || reservedSlug) {
      return apiErr_('VALIDATION', 'Slug wilayah "' + slug + '" sudah digunakan wilayah lain.');
    }
    var alamat = (payload && (payload.alamat || payload.address)) || (payload && payload.city ? ('Sekretariat DPW APII, ' + payload.city) : '');

    dbInsert('Sheet_Wilayah', [
      id,
      nama,
      kode,
      slug,
      alamat,
      'FALSE'
    ]);

    var saved = dbFindOne('Sheet_Wilayah', { id: id });
    logAudit(session.userId, 'DPP_PUSAT', 'REGISTER_TENANT_WILAYAH', 'Wilayah', id, { nama: nama, slug: slug });
    return apiOk_({
      wilayah: mapWilayahRow_(saved),
      message: 'Draf DPW disimpan. Sekretaris DPP dapat mengajukan pembukaan portal.'
    });
  }, 10000);
}

function handleAddNewTenantWilayah_(session, payload) {
  return handleRegisterNewWilayah_(session, payload);
}

function handleUpdateWilayah_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetId = payload && (payload.id || payload.wilayah_id);
  if (!targetId) {
    return apiErr_('VALIDATION', 'ID wilayah wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_Wilayah', { id: targetId });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Data wilayah "' + targetId + '" tidak ditemukan.');
    }

    if (payload.is_active !== undefined || payload.isActive !== undefined) {
      return apiErr_('DECISION_REQUIRED', 'Gunakan alur keputusan wilayah untuk mengubah status.');
    }
    var updateMap = {};
    if (payload.nama !== undefined || payload.name !== undefined) {
      updateMap[COL_WILAYAH.NAMA] = payload.nama !== undefined ? payload.nama : payload.name;
    }
    if (payload.slug !== undefined) {
      var cleanUpdSlug = String(payload.slug).trim().toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanUpdSlug) || cleanUpdSlug.length > 63) return apiErr_('VALIDATION', 'Slug wilayah hanya boleh berisi huruf kecil, angka dan tanda hubung.');
      var dupUpdSlug = dbFindOne('Sheet_Wilayah', { slug: cleanUpdSlug });
      if (dupUpdSlug && String(dupUpdSlug[COL_WILAYAH.ID]) !== String(targetId)) {
        return apiErr_('VALIDATION', 'Slug wilayah "' + cleanUpdSlug + '" sudah digunakan wilayah lain.');
      }
      var reservedUpdSlug = dbFindOne('Sheet_Wilayah_Aliases', { slug: cleanUpdSlug });
      if (reservedUpdSlug && String(reservedUpdSlug[COL_WILAYAH_ALIASES.WILAYAH_ID]) !== String(targetId)) return apiErr_('VALIDATION', 'Slug wilayah "' + cleanUpdSlug + '" telah dipakai sebagai alamat lama wilayah lain.');
      var previousSlug = String(existing[COL_WILAYAH.SLUG] || '').trim().toLowerCase();
      if (previousSlug && previousSlug !== cleanUpdSlug) {
        var aliasAlready = dbFindOne('Sheet_Wilayah_Aliases', { slug: previousSlug });
        if (aliasAlready && String(aliasAlready[COL_WILAYAH_ALIASES.WILAYAH_ID]) !== String(targetId)) return apiErr_('VALIDATION', 'Alamat lama wilayah sudah terikat ke wilayah lain.');
        if (!aliasAlready) {
          dbInsert('Sheet_Wilayah_Aliases', [previousSlug, targetId, Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'), session.username, 'Perubahan alamat wilayah; alias tetap menunjuk langsung ke ID wilayah kanonis.']);
        }
      }
      updateMap[COL_WILAYAH.SLUG] = cleanUpdSlug;
    }
    if (payload.alamat !== undefined || payload.address !== undefined) {
      updateMap[COL_WILAYAH.ALAMAT] = payload.alamat !== undefined ? payload.alamat : payload.address;
    }
    if (targetId !== 'DPP_PUSAT') {
      var previous = wilayahDecisionMap_()[targetId] || WilayahPolicy.initial(isTrueFlag_(existing[COL_WILAYAH.IS_ACTIVE]));
      var revised = WilayahPolicy.revised(previous);
      revised.actor = session.userId;
      appendWilayahDecision_(targetId, revised);
    }
    dbUpdate('Sheet_Wilayah', COL_WILAYAH.ID, targetId, updateMap);
    var saved = dbFindOne('Sheet_Wilayah', { id: targetId });
    logAudit(session.userId, 'DPP_PUSAT', 'UPDATE_WILAYAH', 'Wilayah', targetId, {
      nama: saved[COL_WILAYAH.NAMA],
      slug: saved[COL_WILAYAH.SLUG]
    });

    return apiOk_({
      wilayah: mapWilayahRow_(saved),
      message: 'Data wilayah berhasil diperbarui.'
    });
  }, 10000);
}

function handleDeleteWilayah_(session, payload) {
  return apiErr_('DECISION_REQUIRED', 'Gunakan pembekuan wilayah. Kode, alamat lama dan riwayat tetap disimpan.');
}

function handleGetAuditLogs_(session, payload) {
  if (['superadmin', 'pengawas', 'pembina'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Dewan Pengawas, Pembina, atau Superadmin yang berwenang meninjau log audit.');
  }

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = (session.role === 'superadmin' || session.role === 'pengawas') && targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_AuditLogs', filter);
  rawList.reverse();

  var offset = Math.max(0, Number(payload && payload.offset) || 0);
  var limitVal = payload && payload.limit !== undefined ? Number(payload.limit) : 200;
  var pageLimit = (!isNaN(limitVal) && limitVal > 0) ? Math.min(1000, limitVal) : rawList.length;
  var paged = rawList.slice(offset, offset + pageLimit);

  var list = paged.map(function(r) {
    return {
      id: r[COL_AUDIT_LOGS.ID],
      timestamp: r[COL_AUDIT_LOGS.TIMESTAMP],
      user_id: r[COL_AUDIT_LOGS.USER_ID],
      wilayah_id: r[COL_AUDIT_LOGS.WILAYAH_ID],
      action: r[COL_AUDIT_LOGS.ACTION],
      entity: r[COL_AUDIT_LOGS.ENTITY],
      record_id: r[COL_AUDIT_LOGS.RECORD_ID],
      details_json: r[COL_AUDIT_LOGS.DETAILS_JSON],
      ip_address: r[COL_AUDIT_LOGS.IP_ADDRESS]
    };
  });

  return apiOk_({
    list: list,
    total: rawList.length,
    offset: offset,
    limit: pageLimit
  });
}

function handleGetSettings_(session) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var rows = dbFind('Sheet_Settings', null);
  var settings = {};
  var tenants = {};
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][COL_SETTINGS.KEY] || '');
    var v = rows[i][COL_SETTINGS.VALUE];
    var rowWilayah = String(rows[i][COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
    if (!k) continue;
    var tm = k.match(/^TENANT:([^:]+):(.+)$/);
    if (tm) {
      var tId = tm[1];
      var subKey = tm[2];
      if (!tenants[tId]) tenants[tId] = {};
      tenants[tId][subKey] = v;
    } else if (rowWilayah !== 'DPP_PUSAT' && String(k).toUpperCase().indexOf('PUBLIC_') === 0) {
      if (!tenants[rowWilayah]) tenants[rowWilayah] = {};
      tenants[rowWilayah][k] = v;
    } else {
      settings[k] = v;
    }
  }
  settings.tenants = tenants;
  return apiOk_({ settings: settings });
}

function handleGetPublicBrandingSettings_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (String(session.role || '') !== 'superadmin' && !isHumasEditor) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin atau Ketua Divisi Humas yang dapat melihat pengaturan identitas website.');
  }
  var scopeGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!scopeGuard.ok) return scopeGuard;
  var scope = String(scopeGuard.wilayah_id || 'DPP_PUSAT');
  if (isHumasEditor && scope !== String(session.wilayahId || 'DPP_PUSAT')) {
    return apiErr_('FORBIDDEN_TENANT', 'Ketua Divisi Humas hanya dapat melihat identitas wilayah tugasnya.');
  }
  var rows = dbFind('Sheet_Settings', null);
  var effectivePublic = getPublicPortalConfig_(scope);
  var publicFlagMap = {
    PUBLIC_SHOW_VERIFIKASI: 'show_verifikasi', PUBLIC_SHOW_PROFIL: 'show_profil', PUBLIC_SHOW_WARTA: 'show_warta',
    PUBLIC_SHOW_AGENDA: 'show_agenda', PUBLIC_SHOW_INFAQ: 'show_infaq', PUBLIC_SHOW_DONASI: 'show_donasi',
    PUBLIC_SHOW_TRANSPARANSI: 'show_transparansi', PUBLIC_SHOW_DAFTAR: 'show_daftar', PUBLIC_SHOW_PETA: 'show_peta',
    PUBLIC_SHOW_KONSULTASI: 'show_konsultasi', PUBLIC_SHOW_ADVOKASI: 'show_advokasi', PUBLIC_SHOW_KONTAK: 'show_kontak'
  };
  var result = { PUBLIC_BRANDING: '', PUBLIC_BRANDING_DRAFT: '', PUBLIC_SECTION_ORDER: JSON.stringify(effectivePublic.section_order || []), PUBLIC_MODULE_LAYOUT: JSON.stringify({ version: 1, modules: effectivePublic.module_layout || getDefaultPublicModuleLayout_() }), PUBLIC_MODULE_LAYOUT_DRAFT: '', PUBLIC_SITE_STATUS: effectivePublic.site_status || 'ACTIVE', PUBLIC_SITE_STATUS_MESSAGE: effectivePublic.site_status_message || '' };
  Object.keys(publicFlagMap).forEach(function(key) { result[key] = effectivePublic[publicFlagMap[key]] ? 'TRUE' : 'FALSE'; });
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i][COL_SETTINGS.KEY] || '');
    var rowScope = String(rows[i][COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
    var match = key.match(/^TENANT:([^:]+):(.+)$/);
    var settingScope = match ? match[1] : rowScope;
    var settingKey = match ? match[2] : key;
    if (settingScope === scope && (settingKey === 'PUBLIC_BRANDING' || settingKey === 'PUBLIC_BRANDING_DRAFT' || settingKey === 'PUBLIC_SECTION_ORDER' || settingKey === 'PUBLIC_MODULE_LAYOUT' || settingKey === 'PUBLIC_MODULE_LAYOUT_DRAFT' || settingKey === 'PUBLIC_SITE_STATUS' || settingKey === 'PUBLIC_SITE_STATUS_MESSAGE' || Object.prototype.hasOwnProperty.call(publicFlagMap, settingKey))) {
      result[settingKey] = rows[i][COL_SETTINGS.VALUE] || '';
    }
  }
  if (!result.PUBLIC_SECTION_ORDER) {
    try { result.PUBLIC_SECTION_ORDER = JSON.stringify(getPublicPortalConfig_(scope).section_order || []); } catch (_eOrder) { result.PUBLIC_SECTION_ORDER = ''; }
  }
  return apiOk_({ wilayah_id: scope, settings: { tenants: (function() { var tenants = {}; tenants[scope] = result; return tenants; })() } });
}

function handleGetSettingsAudit_(session, payload) {
  if (['superadmin', 'pengawas', 'pembina'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Dewan Pengawas, Pembina, atau Superadmin yang berwenang melihat riwayat perubahan pengaturan sistem.');
  }
  var scopeGuard = assertLegacyDppScope_(session, 'riwayat pengaturan');
  if (!scopeGuard.ok) return scopeGuard;
  var rows = dbFind('Sheet_Settings_Audit', null, 200);
  var list = rows.map(function(r) {
    var rawKey = String(r[COL_SETTINGS_AUDIT.KEY] || '');
    var tenantMatch = rawKey.match(/^TENANT:([^:]+):(.+)$/i);
    return {
      id: r[COL_SETTINGS_AUDIT.ID],
      key: tenantMatch ? tenantMatch[2] : rawKey,
      wilayah_id: tenantMatch ? tenantMatch[1] : 'DPP_PUSAT',
      old_value: r[COL_SETTINGS_AUDIT.OLD_VALUE],
      new_value: r[COL_SETTINGS_AUDIT.NEW_VALUE],
      changed_by: r[COL_SETTINGS_AUDIT.CHANGED_BY],
      timestamp: r[COL_SETTINGS_AUDIT.TIMESTAMP]
    };
  });
  return apiOk_({ list: list });
}

function normalizePublicBrandingSetting_(value) {
  var brandingValue = value;
  if (typeof brandingValue === 'string') {
    try { brandingValue = JSON.parse(brandingValue); } catch (brandParseError) { return apiErr_('VALIDATION', 'Pengaturan identitas publik harus berupa data JSON yang valid.'); }
  }
  if (!brandingValue || typeof brandingValue !== 'object' || Array.isArray(brandingValue)) return apiErr_('VALIDATION', 'Pengaturan identitas publik tidak valid.');
  var logoUrl = String(brandingValue.logo_url || brandingValue.logoUrl || '').trim();
  var logoDarkUrl = String(brandingValue.logo_dark_url || brandingValue.logoDarkUrl || '').trim();
  var faviconUrl = String(brandingValue.favicon_url || brandingValue.faviconUrl || '').trim();
  var heroImageUrl = String(brandingValue.hero_image_url || brandingValue.heroImageUrl || '').trim();
  var heroImageAlt = String(brandingValue.hero_image_alt || brandingValue.heroImageAlt || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 200);
  var safeLogo = !logoUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(logoUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(logoUrl) && !/(^|\/)\.\.(?:\/|$)/.test(logoUrl) && !logoUrl.startsWith('//'));
  if (!safeLogo || logoUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(logoUrl)) return apiErr_('VALIDATION', 'Logo harus memakai URL HTTPS atau path lokal aman.');
  var safeDarkLogo = !logoDarkUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(logoDarkUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(logoDarkUrl) && !/(^|\/)\.\.(?:\/|$)/.test(logoDarkUrl) && !logoDarkUrl.startsWith('//'));
  if (!safeDarkLogo || logoDarkUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(logoDarkUrl)) return apiErr_('VALIDATION', 'Logo latar gelap harus memakai URL HTTPS atau path lokal aman.');
  var safeFavicon = !faviconUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(faviconUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(faviconUrl) && !/(^|\/)\.\.(?:\/|$)/.test(faviconUrl) && !faviconUrl.startsWith('//'));
  if (!safeFavicon || faviconUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(faviconUrl)) return apiErr_('VALIDATION', 'Favicon harus memakai URL HTTPS atau path lokal aman.');
  var safeHeroImage = !heroImageUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(heroImageUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(heroImageUrl) && !/(^|\/)\.\.(?:\/|$)/.test(heroImageUrl) && !heroImageUrl.startsWith('//'));
  if (!safeHeroImage || heroImageUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(heroImageUrl)) return apiErr_('VALIDATION', 'Foto hero beranda harus memakai URL HTTPS atau path lokal aman.');
  var primaryColor = String(brandingValue.primary_color || brandingValue.primaryColor || '').trim();
  var accentColor = String(brandingValue.accent_color || brandingValue.accentColor || '').trim();
  var surfaceColor = String(brandingValue.surface_color || brandingValue.surfaceColor || '').trim();
  var secondaryColor = String(brandingValue.secondary_color || brandingValue.secondaryColor || '').trim();
  if ((primaryColor && !/^#[0-9a-fA-F]{6}$/.test(primaryColor)) || (secondaryColor && !/^#[0-9a-fA-F]{6}$/.test(secondaryColor)) || (accentColor && !/^#[0-9a-fA-F]{6}$/.test(accentColor)) || (surfaceColor && !/^#[0-9a-fA-F]{6}$/.test(surfaceColor))) {
    return apiErr_('VALIDATION', 'Warna identitas harus berformat #RRGGBB.');
  }
  var fontFamily = String(brandingValue.font_family || brandingValue.fontFamily || 'Jost');
  if (['Jost', 'Source Serif 4'].indexOf(fontFamily) === -1) return apiErr_('VALIDATION', 'Tipografi harus dipilih dari katalog nasional yang tersedia.');
  function luminance(hex) {
    var channels = [1, 3, 5].map(function(offset) {
      var value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }
  function ratio(first, second) {
    var a = luminance(first);
    var b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  var effectivePrimary = (primaryColor || '#155C39').toUpperCase();
  var effectiveSurface = (surfaceColor || '#FAFAF7').toUpperCase();
  var effectiveSecondary = (secondaryColor || '#0F4A2E').toUpperCase();
  if (ratio(effectivePrimary, effectiveSurface) < 4.5 || ratio('#FFFFFF', effectivePrimary) < 4.5 || ratio('#FFFFFF', effectiveSecondary) < 4.5) {
    return apiErr_('VALIDATION', 'Kontras teks pada bidang serta teks putih pada warna utama dan sekunder harus minimal 4,5:1.');
  }
  return apiOk_({ value: JSON.stringify({
    logo_url: logoUrl,
    logo_dark_url: logoDarkUrl,
    favicon_url: faviconUrl,
    hero_image_url: heroImageUrl,
    hero_image_alt: heroImageAlt,
    primary_color: primaryColor.toUpperCase(),
    secondary_color: secondaryColor.toUpperCase(),
    accent_color: accentColor.toUpperCase(),
    surface_color: surfaceColor.toUpperCase(),
    font_family: fontFamily
  }) });
}

function handleSaveSettings_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var rawSettings = (payload && payload.settings) || {};
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (!isSuperadmin && !isHumasEditor) return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin atau Ketua Divisi Humas yang dapat mengatur identitas website.');
  if (!isSuperadmin) {
    var submittedKeys = Object.keys(rawSettings).map(function(k) { return String(k).trim().toUpperCase(); });
    var humasPublicKeys = ['PUBLIC_BRANDING_DRAFT', 'PUBLIC_SECTION_ORDER', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_SHOW_VERIFIKASI', 'PUBLIC_SHOW_PROFIL', 'PUBLIC_SHOW_WARTA', 'PUBLIC_SHOW_AGENDA', 'PUBLIC_SHOW_INFAQ', 'PUBLIC_SHOW_DONASI', 'PUBLIC_SHOW_TRANSPARANSI', 'PUBLIC_SHOW_DAFTAR', 'PUBLIC_SHOW_PETA', 'PUBLIC_SHOW_KONSULTASI', 'PUBLIC_SHOW_ADVOKASI', 'PUBLIC_SHOW_KONTAK'];
    if (!submittedKeys.length || submittedKeys.some(function(k) { return humasPublicKeys.indexOf(k) === -1; })) {
      return apiErr_('FORBIDDEN_ROLE', 'Ketua Divisi Humas hanya dapat mengatur fitur publik, urutan beranda, serta mengirim draf identitas dan modul untuk wilayah tugasnya.');
    }
  }
  var targetScope = String((payload && payload.wilayah_id) || rawSettings.scope || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
  var scopeGuard = assertAuthorizedWriteWilayah_(session, targetScope);
  if (!scopeGuard.ok) return scopeGuard;
  targetScope = scopeGuard.wilayah_id;
  var normalizedSettings = {};
  for (var sKey in rawSettings) {
    if (!Object.prototype.hasOwnProperty.call(rawSettings, sKey)) continue;
    var val = rawSettings[sKey];
    var upperKey = String(sKey).trim().toUpperCase();
    if (upperKey === 'PUBLIC_KTA_STATUS') {
      var ktaStatusVal = String(val || '').trim().toUpperCase();
      if (['BUKA', 'PENDING', 'TUTUP'].indexOf(ktaStatusVal) === -1) {
        return apiErr_('VALIDATION', 'Nilai PUBLIC_KTA_STATUS tidak valid. Pilihan: BUKA, PENDING, atau TUTUP.');
      }
      val = ktaStatusVal;
    } else if (upperKey === 'PUBLIC_SITE_STATUS') {
      if (!isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin DPP yang dapat mengubah status situs publik.');
      var siteStatusVal = String(val || '').trim().toUpperCase();
      if (['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].indexOf(siteStatusVal) === -1) {
        return apiErr_('VALIDATION', 'Nilai PUBLIC_SITE_STATUS tidak valid. Pilihan: ACTIVE, PREPARATION, MAINTENANCE, atau FROZEN.');
      }
      val = siteStatusVal;
    } else if (upperKey === 'PUBLIC_SITE_STATUS_MESSAGE') {
      if (!isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin DPP yang dapat mengubah pesan status situs publik.');
      val = String(val || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 240);
    } else if (upperKey === 'PLAFON_KAS_TUNAI') {
      var plafonNum = Number(val);
      if (!isFinite(plafonNum) || plafonNum <= 0) {
        return apiErr_('VALIDATION', 'Plafon kas tunai harus berupa nominal positif.');
      }
      val = String(plafonNum);
    } else if (upperKey === 'PUBLIC_BRANDING' || upperKey === 'PUBLIC_BRANDING_DRAFT') {
      if (upperKey === 'PUBLIC_BRANDING' && !isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Draf identitas harus ditinjau Superadmin sebelum diterapkan.');
      if (upperKey === 'PUBLIC_BRANDING_DRAFT' && (val === null || val === undefined || String(val).trim() === '')) {
        val = '';
      } else {
        var normalizedBranding = normalizePublicBrandingSetting_(val);
        if (!normalizedBranding.ok) return normalizedBranding;
        val = normalizedBranding.data.value;
      }
    } else if (upperKey === 'PUBLIC_SECTION_ORDER') {
      var orderValue = val;
      if (typeof orderValue === 'string') {
        try { orderValue = JSON.parse(orderValue); } catch (orderParseError) { return apiErr_('VALIDATION', 'Urutan bagian publik tidak valid.'); }
      }
      var allowedOrder = ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
      var normalizedOrder = Array.isArray(orderValue)
        ? orderValue.map(function(item) { return String(item || '').trim().toLowerCase(); })
        : [];
      var uniqueOrder = normalizedOrder.filter(function(item, index, list) { return list.indexOf(item) === index; });
      if (!Array.isArray(orderValue) || normalizedOrder.length !== allowedOrder.length || uniqueOrder.length !== allowedOrder.length || normalizedOrder.some(function(item) { return allowedOrder.indexOf(item) === -1; })) {
        return apiErr_('VALIDATION', 'Urutan bagian publik harus memuat setiap bagian yang tersedia tepat satu kali.');
      }
      val = JSON.stringify(normalizedOrder);
    } else if (upperKey === 'PUBLIC_SECTION_COPY') {
      var normalizedCopySetting = normalizePublicSectionCopySetting_(val);
      if (!normalizedCopySetting.ok) return normalizedCopySetting;
      val = normalizedCopySetting.data.value;
    } else if (upperKey === 'PUBLIC_MODULE_LAYOUT') {
      if (!isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Modul publik wilayah hanya dapat diterbitkan Superadmin setelah meninjau draf.');
      var normalizedModuleLayout = normalizePublicModuleLayoutSetting_(val, targetScope);
      if (!normalizedModuleLayout.ok) return normalizedModuleLayout;
      if (targetScope !== 'DPP_PUSAT') {
        var dppModuleControls = getPublicPortalConfig_('DPP_PUSAT').module_layout || [];
        var dppModulesById = {};
        dppModuleControls.forEach(function(item) { dppModulesById[item.id] = item; });
        for (var moduleIndex = 0; moduleIndex < normalizedModuleLayout.data.modules.length; moduleIndex++) {
          var moduleItem = normalizedModuleLayout.data.modules[moduleIndex];
          var nationalItem = dppModulesById[moduleItem.id];
          if (moduleItem.visible && nationalItem && !nationalItem.visible) return apiErr_('FEATURE_LOCKED_BY_DPP', 'Modul ' + moduleItem.id + ' dinonaktifkan DPP dan tidak dapat ditampilkan di wilayah.');
        }
      }
      val = normalizedModuleLayout.data.value;
    } else if (upperKey === 'PUBLIC_MODULE_LAYOUT_DRAFT') {
      if (val === null || val === undefined || String(val).trim() === '') {
        val = '';
      } else {
        var normalizedModuleDraft = normalizePublicModuleLayoutSetting_(val, targetScope);
        if (!normalizedModuleDraft.ok) return normalizedModuleDraft;
        if (!isSuperadmin && normalizedModuleDraft.data.modules.some(function(item) { return item.source === 'locked'; })) return apiErr_('FORBIDDEN_ROLE', 'Humas tidak dapat mengunci modul saat mengirim draf.');
        if (targetScope !== 'DPP_PUSAT') {
          var dppDraftCaps = getPublicPortalConfig_('DPP_PUSAT').module_layout || [];
          var dppDraftById = {};
          dppDraftCaps.forEach(function(item) { dppDraftById[item.id] = item; });
          for (var draftIndex = 0; draftIndex < normalizedModuleDraft.data.modules.length; draftIndex++) {
            var draftItem = normalizedModuleDraft.data.modules[draftIndex];
            if (draftItem.visible && dppDraftById[draftItem.id] && !dppDraftById[draftItem.id].visible) return apiErr_('FEATURE_LOCKED_BY_DPP', 'Modul ' + draftItem.id + ' dinonaktifkan DPP dan tidak dapat ditampilkan di wilayah.');
          }
        }
        val = normalizedModuleDraft.data.value;
      }
    } else if (/^PUBLIC_SHOW_(VERIFIKASI|PROFIL|WARTA|AGENDA|INFAQ|DONASI|TRANSPARANSI|DAFTAR|PETA|KONSULTASI|ADVOKASI|KONTAK)$/.test(upperKey)) {
      var publicFlag = String(val === null || val === undefined ? '' : val).trim().toLowerCase();
      if (['true', '1', 'yes', 'ya', 'on'].indexOf(publicFlag) !== -1) publicFlag = 'TRUE';
      else if (['false', '0', 'no', 'tidak', 'off'].indexOf(publicFlag) !== -1) publicFlag = 'FALSE';
      else return apiErr_('VALIDATION', 'Sakelar fitur publik harus bernilai TRUE atau FALSE.');
      if (!isSuperadmin && publicFlag === 'TRUE') {
        var fieldByPublicKey = {
          PUBLIC_SHOW_VERIFIKASI: 'show_verifikasi', PUBLIC_SHOW_PROFIL: 'show_profil', PUBLIC_SHOW_WARTA: 'show_warta',
          PUBLIC_SHOW_AGENDA: 'show_agenda', PUBLIC_SHOW_INFAQ: 'show_infaq', PUBLIC_SHOW_DONASI: 'show_donasi',
          PUBLIC_SHOW_TRANSPARANSI: 'show_transparansi', PUBLIC_SHOW_DAFTAR: 'show_daftar', PUBLIC_SHOW_PETA: 'show_peta',
          PUBLIC_SHOW_KONSULTASI: 'show_konsultasi', PUBLIC_SHOW_ADVOKASI: 'show_advokasi', PUBLIC_SHOW_KONTAK: 'show_kontak'
        };
        var dppPublicConfig = getPublicPortalConfig_('DPP_PUSAT');
        if (!dppPublicConfig[fieldByPublicKey[upperKey]]) return apiErr_('FEATURE_LOCKED_BY_DPP', 'Fitur ini dinonaktifkan oleh DPP dan tidak dapat diaktifkan dari wilayah.');
      }
      val = publicFlag;
    } else if (val !== null && typeof val === 'object') {
      val = JSON.stringify(val);
    }
    var storageKey = targetScope !== 'DPP_PUSAT' ? ('TENANT:' + targetScope + ':' + sKey) : sKey;
    normalizedSettings[storageKey] = val;
  }

  return withScriptLock_(function() {
    var newSettings = normalizedSettings;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var changedKeys = [];
    for (var key in newSettings) {
      if (!Object.prototype.hasOwnProperty.call(newSettings, key)) continue;
      var matchingSettingRows = dbFind('Sheet_Settings', { key: key });
      var existingRow = null;
      var existingScopeFilter = null;
      var oldVal = '';
      for (var msi = 0; msi < matchingSettingRows.length; msi++) {
        var storedScope = String(matchingSettingRows[msi][COL_SETTINGS.WILAYAH_ID] || '');
        if (storedScope === targetScope || (!storedScope && targetScope === 'DPP_PUSAT')) {
          existingRow = matchingSettingRows[msi];
          existingScopeFilter = { key: key, wilayah_id: storedScope };
          oldVal = String(existingRow[COL_SETTINGS.VALUE] || '');
          break;
        }
      }
      var newVal = String(newSettings[key] === undefined || newSettings[key] === null ? '' : newSettings[key]);
      if (oldVal !== newVal) {
        var auditId = 'SET-AUD-' + Utilities.getUuid().substring(0, 6).toUpperCase();
        dbInsert('Sheet_Settings_Audit', [
          auditId,
          key.toUpperCase(),
          oldVal,
          newVal,
          session.userId,
          nowStr
        ]);

        if (existingRow) {
          dbUpdate('Sheet_Settings', existingScopeFilter, {
            value: newVal,
            updated_by: session.userId,
            updated_at: nowStr
          });
        } else {
          dbInsert('Sheet_Settings', [
            key,
            newVal,
            targetScope,
            session.userId,
            nowStr
          ]);
        }
        changedKeys.push(key);
      }
    }

    logAudit(session.userId, targetScope, 'UPDATE_SETTINGS', 'Settings', 'MASTER_SETTINGS', { changed_keys: changedKeys, scope: targetScope });
    var updatedSettingsRes = handleGetSettings_(session);
    return apiOk_({
      settings: updatedSettingsRes.ok ? updatedSettingsRes.data.settings : {},
      changed_count: changedKeys.length,
      message: 'Master Pengaturan Yayasan berhasil disinkronkan.'
    });
  }, 10000);
}

function handleGetActiveSessions_(session) {
  if (['superadmin', 'ketua', 'sekretaris'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Ketua, Sekretaris, atau Superadmin yang berwenang memantau sesi login multi-device.');
  }

  var userLookup = {};
  var userRows = dbFind('Sheet_Users', null);
  for (var u = 0; u < userRows.length; u++) {
    userLookup[userRows[u][COL_USERS.USER_ID]] = userRows[u];
  }

  var filter = isNationalExecutive_(session) ? null : { wilayah_id: session.wilayahId };
  var rows = dbFind('Sheet_Sessions', filter);
  var now = new Date();
  var currentToken = session && session.token ? String(session.token) : '';
  var currentHash = session && session.tokenHash ? String(session.tokenHash) : (currentToken ? hashSessionToken_(currentToken) : '');

  var sessions = [];
  for (var sIdx = 0; sIdx < rows.length; sIdx++) {
    var r = rows[sIdx];
    var rowRole = String(r[COL_SESSIONS.ROLE] || '');
    if (session.role !== 'superadmin' && rowRole === 'superadmin') {
      continue;
    }

    var uRow = userLookup[r[COL_SESSIONS.USER_ID]];
    var fullName = r[COL_SESSIONS.FULLNAME] || (uRow ? uRow[COL_USERS.FULLNAME] : r[COL_SESSIONS.USERNAME]);
    var divisi = r[COL_SESSIONS.DIVISI] || (uRow ? (uRow[COL_USERS.DIVISI] || '') : '');
    var expStr = r[COL_SESSIONS.EXPIRES_AT];
    var expDate = expStr ? parseDateString_(expStr) : null;
    var isExpired = Boolean(!expDate || isNaN(expDate.getTime()) || expDate.getTime() < now.getTime());
    var rowToken = String(r[COL_SESSIONS.TOKEN] || '');
    var normalizedHash = /^[a-f0-9]{64}$/i.test(rowToken) ? rowToken.toLowerCase() : hashSessionToken_(rowToken);
    var sessionId = getSessionIdFromHash_(normalizedHash);
    var tokenMasked = 'ses_' + sessionId.substring(0, 4) + '****' + normalizedHash.slice(-6);

    sessions.push({
      session_id: sessionId,
      token_masked: tokenMasked,
      user_id: r[COL_SESSIONS.USER_ID],
      username: r[COL_SESSIONS.USERNAME],
      full_name: fullName,
      fullname: fullName,
      role: rowRole,
      wilayah_id: r[COL_SESSIONS.WILAYAH_ID],
      divisi: divisi,
      device: r[COL_SESSIONS.DEVICE] || 'Web Portal Browser',
      ip_address: r[COL_SESSIONS.IP_ADDRESS] || '-',
      login_at: r[COL_SESSIONS.LOGIN_AT] || '-',
      expires_at: expStr,
      status: isExpired ? 'EXPIRED' : 'AKTIF',
      is_current: Boolean((currentHash && normalizedHash === currentHash) || (currentToken && rowToken === currentToken))
    });
  }

  return apiOk_({ sessions: sessions });
}

function handleRevokeSession_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetSessionId = payload && (payload.session_id || payload.id) ? String(payload.session_id || payload.id).trim() : '';
  var rawToken = payload && payload.token ? String(payload.token).trim() : '';
  if (!targetSessionId && !rawToken) {
    return apiErr_('VALIDATION', 'ID sesi (session_id) wajib disertakan.');
  }

  return withScriptLock_(function() {
    var rows = dbFind('Sheet_Sessions', null);
    var rawTokenHash = rawToken ? hashSessionToken_(rawToken) : '';
    var matchedRow = null;
    var matchedStoredToken = '';
    var matchedSessionId = '';

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var rowToken = String(r[COL_SESSIONS.TOKEN] || '');
      var normalizedHash = /^[a-f0-9]{64}$/i.test(rowToken) ? rowToken.toLowerCase() : hashSessionToken_(rowToken);
      var rowSessionId = getSessionIdFromHash_(normalizedHash);

      if ((targetSessionId && rowSessionId === targetSessionId) ||
          (rawToken && (rowToken === rawTokenHash || rowToken === rawToken))) {
        matchedRow = r;
        matchedStoredToken = rowToken;
        matchedSessionId = rowSessionId;
        break;
      }
    }

    if (!matchedRow) {
      return apiErr_('NOT_FOUND', 'Sesi target tidak ditemukan.');
    }
    if (session.role !== 'superadmin' && matchedRow[COL_SESSIONS.ROLE] === 'superadmin') {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Anda tidak berwenang mencabut sesi Superadmin.');
    }

    var deleted = dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, matchedStoredToken);
    if (!deleted) {
      return apiErr_('NOT_FOUND', 'Sesi target gagal dicabut.');
    }
    logAudit(session.userId, 'DPP_PUSAT', 'REVOKE_SESSION', 'Session', matchedSessionId, { revoked_by: session.userId });
    return apiOk_({
      revoked: true,
      session_id: matchedSessionId,
      message: 'Izin sesi perangkat berhasil dicabut.'
    });
  }, 10000);
}

function handleGetDeadlockQueue_(session, payload) {
  if (session.role !== 'superadmin') {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin Nasional yang berwenang melihat antrean Deadlock Breaker.');
  }

  var queue = [];

  var suratRows = dbFind('Sheet_Surat', null);
  for (var i = 0; i < suratRows.length; i++) {
    var sr = suratRows[i];
    if (sr[COL_SURAT_KELUAR.STATUS] === 'AJUKAN' || sr[COL_SURAT_KELUAR.STATUS] === 'DRAFT') {
      queue.push({
        type: 'surat',
        id: sr[COL_SURAT_KELUAR.ID],
        wilayah_id: sr[COL_SURAT_KELUAR.WILAYAH_ID],
        title: sr[COL_SURAT_KELUAR.PERIHAL],
        status: sr[COL_SURAT_KELUAR.STATUS],
        created_at: sr[COL_SURAT_KELUAR.CREATED_AT]
      });
    }
  }

  var kasRows = dbFind('Sheet_Keuangan', null);
  for (var k = 0; k < kasRows.length; k++) {
    var kr = kasRows[k];
    var ks = kr[COL_KEUANGAN.STATUS_APPROVAL];
    if (kr[COL_KEUANGAN.TIPE] === 'KELUAR' && (ks === 'VERIFIKASI_BENDAHARA' || ks === 'VERIFIED_BENDAHARA' || ks === 'VERIFIKASI_KETUM')) {
      queue.push({
        type: 'kas',
        id: kr[COL_KEUANGAN.ID],
        wilayah_id: kr[COL_KEUANGAN.WILAYAH_ID],
        title: kr[COL_KEUANGAN.KETERANGAN] + ' (' + formatRupiah(kr[COL_KEUANGAN.NOMINAL]) + ')',
        status: ks,
        created_at: kr[COL_KEUANGAN.CREATED_AT]
      });
    }
  }

  var smRows = dbFind('Sheet_Surat_Masuk', null);
  for (var m = 0; m < smRows.length; m++) {
    var sm = smRows[m];
    if (sm[COL_SURAT_MASUK.STATUS_DISPOSISI] === 'MENUNGGU_DISPOSISI') {
      queue.push({
        type: 'disposisi',
        id: sm[COL_SURAT_MASUK.ID],
        wilayah_id: sm[COL_SURAT_MASUK.WILAYAH_ID],
        title: sm[COL_SURAT_MASUK.NO_AGENDA] + ' - ' + sm[COL_SURAT_MASUK.PERIHAL],
        status: sm[COL_SURAT_MASUK.STATUS_DISPOSISI],
        created_at: sm[COL_SURAT_MASUK.CREATED_AT]
      });
    }
  }

  var penRows = dbFind('Sheet_Pendaftar', null);
  for (var p = 0; p < penRows.length; p++) {
    var pr = penRows[p];
    if (pr[COL_PENDAFTAR.STATUS] === 'MENUNGGU_VERIFIKASI' || pr[COL_PENDAFTAR.STATUS] === 'VERIFIED_SEKRETARIS') {
      queue.push({
        type: 'kta',
        id: pr[COL_PENDAFTAR.ID],
        wilayah_id: pr[COL_PENDAFTAR.WILAYAH_ID],
        title: 'Calon Anggota: ' + pr[COL_PENDAFTAR.NAMA],
        status: pr[COL_PENDAFTAR.STATUS],
        created_at: ''
      });
    }
  }

  return apiOk_({ queue: queue });
}

function handleExecuteDeadlockBreaker_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var nowPre = new Date();
  var jktPre = getJakartaDateParts_(nowPre);
  var docType = payload && (payload.doc_type || payload.docType);
  var docId = payload && (payload.doc_id || payload.docId);
  var reason = payload && payload.reason;
  var docRef = (payload && (payload.doc_ref || payload.docRef)) || ('SK-DPP/PLENO-DARURAT/' + toRomanMonth(jktPre.month) + '/' + jktPre.year);

  if (!docType || !docId) {
    return apiErr_('VALIDATION', 'Tipe dokumen dan ID dokumen wajib diisi.');
  }
  if (!reason || String(reason).length < 15) {
    return apiErr_('VALIDATION', 'Alasan kedaruratan wajib minimal 15 karakter.');
  }

  return withScriptLock_(function() {
    var now = new Date();
    var jktNow = getJakartaDateParts_(now);
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var resolvedItem = null;

    if (docType === 'surat') {
      var surat = dbFindOne('Sheet_Surat', { id: docId });
      if (surat) {
        if (String(surat[COL_SURAT_KELUAR.STATUS] || '').toUpperCase() === 'APPROVED') {
          return apiErr_('VALIDATION', 'Surat keluar ini sudah disahkan (APPROVED) dan tidak dapat di-override ulang.');
        }
        var wilSurat = surat[COL_SURAT_KELUAR.WILAYAH_ID];
        var nomorResmi = surat[COL_SURAT_KELUAR.NOMOR_SURAT];
        if (!nomorResmi || nomorResmi.indexOf('DRAFT') !== -1 || nomorResmi.indexOf('BELUM') !== -1) {
          var kopMeta = getKopMetadata(wilSurat);
          var kodeTipe = 'ST';
          var tipeSurat = String(surat[COL_SURAT_KELUAR.TIPE] || '');
          if (tipeSurat.indexOf('Keputusan') !== -1 || /\bSK\b/i.test(tipeSurat)) kodeTipe = 'SK';
          else if (tipeSurat.indexOf('Mandat') !== -1 || /\bSM\b/i.test(tipeSurat)) kodeTipe = 'SM';
          else if (tipeSurat.indexOf('Undangan') !== -1 || /\bUND\b/i.test(tipeSurat)) kodeTipe = 'UND';
          else if (tipeSurat.indexOf('Rekomendasi') !== -1 || /\bREK\b|\bSR\b/i.test(tipeSurat)) kodeTipe = 'REK';
          else if (tipeSurat.indexOf('Maklumat') !== -1 || /\bMAK\b/i.test(tipeSurat)) kodeTipe = 'MAK';
          else if (tipeSurat.indexOf('Edaran') !== -1 || /\bSE\b/i.test(tipeSurat)) kodeTipe = 'SE';
          var seqNum = getNextSequence(wilSurat, 'SURAT_' + kodeTipe);
          var padSeq = String(seqNum).padStart(3, '0');
          nomorResmi = padSeq + '/' + kodeTipe + '-' + kopMeta.kodeSuratTenant + '/' + toRomanMonth(jktNow.month) + '/' + jktNow.year;
        }
        var signer = session.userId + ' [SUPERADMIN DEADLOCK OVERRIDE]';
        var hashSha = sha256Hex_(nomorResmi + '|' + surat[COL_SURAT_KELUAR.PERIHAL] + '|' + surat[COL_SURAT_KELUAR.TANGGAL] + '|' + signer);
        dbUpdate('Sheet_Surat', { id: docId }, {
          nomor_surat: nomorResmi,
          status: 'APPROVED',
          signed_by: signer,
          hash_sha256: hashSha
        });
        resolvedItem = { id: docId, type: 'Surat Keluar', nomor_surat: nomorResmi };
      }
    } else if (docType === 'kas') {
      var kas = dbFindOne('Sheet_Keuangan', { id: docId });
      if (kas) {
        if (String(kas[COL_KEUANGAN.STATUS_APPROVAL] || '').toUpperCase() === 'APPROVED') {
          return apiErr_('VALIDATION', 'Transaksi kas ini sudah berstatus APPROVED dan tidak dapat di-override ulang.');
        }
        if (kas[COL_KEUANGAN.TIPE] !== 'KELUAR' || ['DRAFT', 'VERIFIKASI_BENDAHARA', 'VERIFIKASI_KETUM'].indexOf(kas[COL_KEUANGAN.STATUS_APPROVAL]) === -1) {
          return apiErr_('VALIDATION', 'Hanya pengeluaran tertunda yang dapat ditangani.');
        }
        var kasNominal = Number(kas[COL_KEUANGAN.NOMINAL]) || 0;
        var wilayahKas = kas[COL_KEUANGAN.WILAYAH_ID];
        var wallet = String(kas[COL_KEUANGAN.KANTONG_SYARIAH]).toLowerCase();
        var saldoKas = computeKasBalancesForRows_(dbFind('Sheet_Keuangan', { wilayah_id: wilayahKas })).total;
        if (!wilayahKas || !Number.isSafeInteger(kasNominal) || kasNominal <= 0 ||
            !Number.isSafeInteger(saldoKas[wallet]) || saldoKas[wallet] < kasNominal) {
          return apiErr_('VALIDATION', 'Periksa nominal dan kecukupan saldo kantong wilayah ini.');
        }
        var bufferGuard = validateCashBufferRule_(payload && payload.metode, kasNominal);
        if (!bufferGuard.ok) return bufferGuard;

        if (String(kas[COL_KEUANGAN.TIPE] || '').toUpperCase() === 'KELUAR') {
          var shariaCheck = validateShariaDisbursement(
            kas[COL_KEUANGAN.KANTONG_SYARIAH],
            kas[COL_KEUANGAN.KATEGORI],
            kas[COL_KEUANGAN.KETERANGAN]
          );
          if (!shariaCheck.valid) {
            return apiErr_('SHARIA_GUARD', shariaCheck.error);
          }
        }

        var wilKas = kas[COL_KEUANGAN.WILAYAH_ID];
        var noVoucher = kas[COL_KEUANGAN.NO_VOUCHER];
        var noKwitansi = kas[COL_KEUANGAN.NO_KWITANSI];
        if (!noVoucher || noVoucher.indexOf('DRAFT') !== -1) {
          var seqBkk = getNextSequence(wilKas, 'KAS_BKK');
          var padSeqBkk = kasSequenceLabel_(wilKas, seqBkk);
          var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
          noVoucher = 'BKK-' + ym + '-' + padSeqBkk;
          noKwitansi = 'KW-OUT-' + ym + '-' + padSeqBkk;
        }
        dbUpdate('Sheet_Keuangan', { id: docId }, {
          no_voucher: noVoucher,
          status_approval: 'APPROVED',
          approved_ketua_by: session.userId + ' [SUPERADMIN DEADLOCK OVERRIDE]',
          no_kwitansi: noKwitansi
        });
        resolvedItem = { id: docId, type: 'Kas Keluar', no_voucher: noVoucher };
      }
    } else if (docType === 'disposisi') {
      var disp = dbFindOne('Sheet_Disposisi', { id: docId });
      if (!disp) {
        disp = dbFindOne('Sheet_Disposisi', { surat_masuk_id: docId });
      }
      var smRow = dbFindOne('Sheet_Surat_Masuk', { id: disp ? disp[COL_DISPOSISI.SURAT_MASUK_ID] : docId });
      var smId = smRow ? smRow[COL_SURAT_MASUK.ID] : (disp ? disp[COL_DISPOSISI.SURAT_MASUK_ID] : null);
      if (disp) {
        dbUpdate('Sheet_Disposisi', { id: disp[COL_DISPOSISI.ID] }, {
          status: 'DIDISPOSISIKAN',
          paraf_ketua: 'PARAF_SUPERADMIN_DEADLOCK',
          instruksi_ketua: 'Instruksi Pengesahan Darurat Superadmin: ' + reason,
          updated_at: nowStr
        });
      } else if (smRow) {
        dbInsert('Sheet_Disposisi', [
          'DSP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase(),
          smRow[COL_SURAT_MASUK.WILAYAH_ID],
          smId,
          '',
          'Instruksi Pengesahan Darurat Superadmin: ' + reason,
          'umum',
          'Segera',
          '',
          '',
          'PARAF_SUPERADMIN_DEADLOCK',
          'DIDISPOSISIKAN',
          '',
          nowStr,
          '{}'
        ]);
      }
      if (smId) {
        dbUpdate('Sheet_Surat_Masuk', { id: smId }, {
          status_disposisi: 'SUDAH_DIDISPOSISIKAN'
        });
        resolvedItem = { id: docId, surat_masuk_id: smId, type: 'Disposisi' };
      }
    } else if (docType === 'kta') {
      var pendaftar = dbFindOne('Sheet_Pendaftar', { id: docId });
      if (pendaftar) {
        if (String(pendaftar[COL_PENDAFTAR.STATUS] || '').toUpperCase() === 'APPROVED' && pendaftar[COL_PENDAFTAR.NIA_ASSIGNED]) {
          return apiErr_('VALIDATION', 'Pendaftar KTA ini sudah disahkan sebelumnya (' + pendaftar[COL_PENDAFTAR.NIA_ASSIGNED] + ').');
        }
        var issued = issueCanonicalNiaAndKta_(pendaftar, payload.tingkat_lisensi, '', session.userId);
        resolvedItem = { id: docId, nia: issued.nia, type: 'KTA Anggota' };
      }
    }

    if (!resolvedItem) {
      return apiErr_('NOT_FOUND', 'Dokumen target tidak ditemukan di sistem.');
    }

    logAudit(session.userId, 'DPP_PUSAT', 'SUPERADMIN_OVERRIDE', docType.toUpperCase(), docId, {
      reason: reason,
      risalah_ref: docRef,
      resolved_item: resolvedItem
    });

    return apiOk_({
      resolved_item: resolvedItem,
      message: 'Deadlock Breaker Berhasil: Pengesahan darurat telah dieksekusi dan dicatat pada jejak audit aplikasi.'
    });
  }, 10000);
}


// ============================================================================
// BERKAS: Code.gs
// ============================================================================

/**
 * SIAP APII v3.3.1 Enterprise - Code.gs
 * Central HTTP Gateway (doGet & doPost) dengan Envelope Baku, Forced Password Gate & Action Router Aman
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function createJsonResponse_(dataObj) {
  var output = ContentService.createTextOutput(JSON.stringify(dataObj));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

function doGet(e) {
  try {
    var params = e && e.parameter ? e.parameter : {};
    var action = params.action || 'ping';

    if (action === 'ping') {
      return createJsonResponse_(apiOk_({
        system: 'SIAP APII v3.6.0 Enterprise',
        organisasi: 'Yayasan Apologet Islam Indonesia (APII)',
        status: 'ONLINE',
        timestamp: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
      }));
    }

    if (action === 'verifyPublic' || action === 'verifyDocument') {
      var vTok = params.token || params.hash || params.id || '';
      var vBucket = 'pub_get:verifyPublic:' + sha256Hex_(String(vTok || 'anon')).substring(0, 12);
      if (!checkRateLimit_(vBucket, 60, 600, true).allowed) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Terlalu banyak permintaan verifikasi. Silakan coba lagi beberapa saat.'));
      }
      return createJsonResponse_(handleVerifyPublicDoc_(vTok, params.hash || ''));
    }

    if (action === 'getPublicContent') {
      var wilayahSlug = params.wilayah || 'pusat';
      return createJsonResponse_(handleGetPublicContent_(wilayahSlug));
    }

    if (action === 'getPublicCauses') {
      return createJsonResponse_(handleGetPublicCauses_(params.wilayah || ''));
    }

    if (action === 'getPublicPaymentAccounts') {
      return createJsonResponse_(handleGetPublicPaymentAccounts_(params.wilayah || ''));
    }

    if (action === 'getPublicAgenda') {
      return createJsonResponse_(handleGetPublicAgenda_(params.wilayah || 'pusat'));
    }

    if (action === 'getPublicAgendaRsvps') {
      return createJsonResponse_(apiErr_('UNAUTHORIZED', 'Daftar peserta hanya tersedia di Portal Pengurus.'));
    }

    if (action === 'getKasTransparency') {
      return createJsonResponse_(handleGetKasTransparency_(params.wilayah || ''));
    }

    if (action === 'getWilayahList') {
      return createJsonResponse_(handleGetWilayahList_());
    }

    if (action === 'checkConsultation') {
      var ticketNo = params.ticket || '';
      var secretToken = params.token || '';
      var consultRl = checkRateLimit_('consult_check:' + String(ticketNo).toLowerCase(), 20, 600, false);
      if (!consultRl.allowed) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Terlalu banyak percobaan akses konsultasi. Silakan tunggu 10 menit.'));
      }
      var consultRes = handleCheckConsultation_(ticketNo, secretToken);
      if (!consultRes.ok) {
        checkRateLimit_('consult_check:' + String(ticketNo).toLowerCase(), 20, 600, true);
      } else {
        resetRateLimit_('consult_check:' + String(ticketNo).toLowerCase());
      }
      return createJsonResponse_(consultRes);
    }

    if (action === 'getNationalOverview') {
      var getSession = validateSession_(params.token || '');
      if (!getSession.valid) {
        return createJsonResponse_(apiErr_('AUTH_EXPIRED', getSession.error || 'Sesi pengurus tidak valid.'));
      }
      if (getSession.mustChangePassword) {
        return createJsonResponse_(apiErr_('PASSWORD_CHANGE_REQUIRED', 'Kata sandi sementara wajib diganti terlebih dahulu sebelum mengakses fitur sistem.'));
      }
      return createJsonResponse_(handleGetNationalOverview_(getSession));
    }

    return createJsonResponse_(apiErr_('NOT_FOUND', 'Aksi GET "' + action + '" tidak dikenali.'));
  } catch (err) {
    Logger.log('doGet Error: ' + err.message);
    return createJsonResponse_(apiErr_('VALIDATION', err.message));
  }
}

var READ_ONLY_POST_ACTIONS_ = [
  'logout',
  'changePassword',
  'recordAuditNavigation',
  'getBootstrap',
  'getDashboardStats',
  'getNationalOverview',
  'getSuratList',
  'getSuratMasukList',
  'getDisposisiList',
  'getKeuanganList',
  'getKasBalances',
  'getDivisiPrograms',
  'getPendaftarList',
  'getKtaList',
  'getAttendanceList',
  'getAdvokasiList',
  'getTabayyunList',
  'getMuallafList',
  'getAssetsList',
  'getMeetingsList',
  'getCausesList',
  'getPublicContentList',
  'getPublicContentRevisions',
  'getPublicContentDistribution',
  'getPublicAgendaRsvps',
  'searchKnowledgeBase',
  'getConsultationsList',
  'getAuditLogs',
  'getSettings',
  'getPublicBrandingSettings',
  'getSettingsAudit',
  'listDriveFiles',
  'getDriveVaultSummary',
  'getCmsMediaLibrary',
  'auditPublicReferences',
  'getDriveFile',
  'getUsers',
  'getUsersList',
  'getActiveSessions',
  'getSessions'
];

var PASSWORD_CHANGE_EXEMPT_ACTIONS_ = [
  'changePassword',
  'logout',
  'getBootstrap'
];

function assertRouterRoles_(session, allowedRoles) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  if (allowedRoles && allowedRoles.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Peran "' + session.role + '" tidak memiliki otoritas untuk aksi ini.');
  }
  return { ok: true };
}

function doPost(e) {
  try {
    var rawPost = e && e.postData ? e.postData.contents : '';
    if (!rawPost) {
      return createJsonResponse_(apiErr_('VALIDATION', 'Payload POST kosong.'));
    }

    var request = JSON.parse(rawPost);
    var action = request.action || '';
    var token = request.token || '';
    var payload = request.payload || {};

    if (action === 'login') {
      return createJsonResponse_(handleLogin_(payload.username, payload.password, payload.wilayah_id, payload.meta, payload.mandate_id));
    }
    if (action === 'verifyDocument' || action === 'verifyPublic') {
      var postVerifScope = sha256Hex_(String(payload.token || payload.id || payload.hash || 'anon')).substring(0, 12);
      if (!checkRateLimit_('pub_post:verifyPublic:' + postVerifScope, 60, 600, true).allowed) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Terlalu banyak permintaan verifikasi. Silakan coba lagi beberapa saat.'));
      }
      return createJsonResponse_(handleVerifyPublicDoc_(payload.token || payload.id || '', payload.hash || ''));
    }
    if (action === 'registerMember') {
      var regScope = sha256Hex_(String(payload.nik || payload.no_wa || payload.email || 'anon')).substring(0, 12);
      var regBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('registerMember', regScope, regBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pendaftaran tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleRegisterMember_(payload));
    }
    if (action === 'submitAdvokasiIntake') {
      var advScope = sha256Hex_(String(payload.kontak || payload.nama_dai || 'anon')).substring(0, 12);
      var advBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('submitAdvokasiIntake', advScope, advBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pengajuan advokasi tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleSubmitAdvokasiIntake_(payload));
    }
    if (action === 'submitConsultation') {
      var conScope = sha256Hex_(String(payload.pertanyaan || payload.topik || 'anon').substring(0, 80)).substring(0, 12);
      var conBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('submitConsultation', conScope, conBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pengajuan konsultasi tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleSubmitConsultation_(payload));
    }
    if (action === 'recordVisitor') {
      var visScope = sha256Hex_(String(payload.ip_hash || payload.user_agent || payload.wilayah_id || 'anon')).substring(0, 12);
      if (!checkRateLimit_('pub_post:recordVisitor:' + visScope, 60, 600, true).allowed) {
        return createJsonResponse_(apiOk_({ recorded: false }));
      }
      return createJsonResponse_(handleRecordVisitor_(payload));
    }
    if (action === 'recordPublicAgendaRsvp') {
      var rsvpScope = sha256Hex_(String(payload.agenda_id || '') + ':' + String(payload.whatsapp || 'anon')).substring(0, 12);
      var rsvpBucket = getPublicAgendaSubmissionTenantBucket_(payload.agenda_id);
      if (!allowPublicSubmission_('recordPublicAgendaRsvp', rsvpScope, rsvpBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara pengiriman RSVP tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleRecordPublicAgendaRsvp_(payload));
    }
    if (action === 'confirmAgendaRsvpPromotion') {
      var confirmScope = sha256Hex_(String(payload.agenda_id || '') + ':' + String(payload.confirmation_code || '') + ':' + String(payload.whatsapp || payload.no_wa || '')).substring(0, 12);
      var confirmBucket = getPublicAgendaSubmissionTenantBucket_(payload.agenda_id);
      if (!allowPublicSubmission_('confirmAgendaRsvpPromotion', confirmScope, confirmBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara konfirmasi kursi tercapai. Silakan coba lagi nanti.'));
      }
      return createJsonResponse_(handleConfirmAgendaRsvpPromotion_(payload));
    }
    if (action === 'submitPublicDonationIntent') {
      var donScope = sha256Hex_(String(payload.wilayah_id || '') + ':' + String(payload.donor_name || 'anon')).substring(0, 12);
      var donBucket = getPublicSubmissionTenantBucket_(payload);
      if (!allowPublicSubmission_('submitPublicDonationIntent', donScope, donBucket)) {
        return createJsonResponse_(apiErr_('RATE_LIMITED', 'Batas sementara konfirmasi donasi publik tercapai. Silakan coba lagi beberapa saat.'));
      }
      return createJsonResponse_(handleSubmitPublicDonationIntent_(payload));
    }
    if (action === 'getPublicPaymentAccounts') {
      return createJsonResponse_(handleGetPublicPaymentAccounts_(payload.wilayah || ''));
    }

    var session = validateSession_(token);
    if (!session.valid) {
      return createJsonResponse_(apiErr_('AUTH_EXPIRED', session.error || 'Sesi pengurus telah kedaluwarsa. Silakan login kembali.'));
    }

    if (session.mustChangePassword && PASSWORD_CHANGE_EXEMPT_ACTIONS_.indexOf(action) === -1) {
      return createJsonResponse_(apiErr_('PASSWORD_CHANGE_REQUIRED', 'Kata sandi sementara wajib diganti terlebih dahulu sebelum mengakses fitur sistem.'));
    }

    var currentUserId = session.userId;
    var currentRole = session.role;

    if (isReadOnlyRole_(currentRole) && READ_ONLY_POST_ACTIONS_.indexOf(action) === -1) {
      return createJsonResponse_(apiErr_('READ_ONLY_ROLE', 'Akses Ditolak: Peran "' + currentRole + '" bersifat Read-Only dan tidak diizinkan melakukan mutasi (' + action + ').'));
    }

    switch (action) {
      // Sesi, Bootstrap & Profil Pengurus
      case 'getBootstrap':
        return createJsonResponse_(handleGetBootstrap_(session));
      case 'logout':
        return createJsonResponse_(handleLogout_(token, session));
      case 'recordAuditNavigation':
        return createJsonResponse_(handleRecordAuditNavigation_(session, payload));
      case 'changePassword':
        return createJsonResponse_(handleChangePassword_(currentUserId, payload.old_password, payload.new_password, token));
      case 'getDashboardStats':
        return createJsonResponse_(handleGetDashboardStats_(session, payload.target_wilayah || payload.wilayah_id));
      case 'getNationalOverview':
        return createJsonResponse_(handleGetNationalOverview_(session));
      case 'escalateToDpp':
        return createJsonResponse_(handleEscalateToDpp_(session, payload));

      // Modul 2: Persuratan Keluar & Naskah Dinas
      case 'getSuratList':
        return createJsonResponse_(handleGetSuratList_(session, payload));
      case 'saveSurat':
        return createJsonResponse_(handleSaveSurat_(session, payload));
      case 'approveSurat':
        return createJsonResponse_(handleApproveSurat_(session, payload));
      case 'rejectSurat':
        return createJsonResponse_(handleApproveSurat_(session, Object.assign({}, payload, { is_approved: false, approved: false, status: 'REJECTED' })));
      case 'generateSKKepengurusan':
        return createJsonResponse_(handleGenerateSKKepengurusan_(session, payload));

      // Modul 3: Agenda Surat Masuk & Lembar Disposisi Multi-Divisi
      case 'getSuratMasukList':
        return createJsonResponse_(handleGetSuratMasukList_(session, payload));
      case 'getDisposisiList':
        return createJsonResponse_(handleGetDisposisiList_(session, payload));
      case 'saveSuratMasuk':
        return createJsonResponse_(handleSaveSuratMasuk_(session, payload));
      case 'saveDisposisi':
        return createJsonResponse_(handleSaveDisposisi_(session, payload));
      case 'updateDisposisiProgress':
        return createJsonResponse_(handleUpdateDisposisiProgress_(session, payload));

      // Modul 4: Keuangan Kas Syar'i (4 Kantong & Dual-Approval)
      case 'getKeuanganList':
        return createJsonResponse_(handleGetKeuanganList_(session, payload));
      case 'getPaymentRegistry':
        return createJsonResponse_(handlePaymentRegistry_(session, payload, true));
      case 'processPaymentDecision':
        return createJsonResponse_(handlePaymentRegistry_(session, payload, false));
      case 'getKasBalances':
        return createJsonResponse_(handleGetKasBalances_(session, payload));
      case 'saveKasMasuk':
        return createJsonResponse_(handleSaveKasMasuk_(session, payload));
      case 'ajukanKasKeluar':
        return createJsonResponse_(handleAjukanKasKeluar_(session, payload));
      case 'verifyKasBendahara':
        return createJsonResponse_(handleVerifyKasBendahara_(session, payload));
      case 'approveKasKetua':
        return createJsonResponse_(handleApproveKasKetua_(session, payload));
      case 'generateMonthlyClosing':
        return createJsonResponse_(handleGenerateMonthlyClosing_(session, payload));

      // Modul 5: Program Kerja 7 Divisi Resmi
      case 'getDivisiPrograms':
        return createJsonResponse_(handleGetDivisiPrograms_(session, payload));
      case 'saveDivisiProgram':
        return createJsonResponse_(handleSaveDivisiProgram_(session, payload));
      case 'approveDivisiProgram':
        return createJsonResponse_(handleApproveDivisiProgram_(session, payload));
      case 'requestProkerDisbursement':
        return createJsonResponse_(handleRequestProkerDisbursement_(session, payload));
      case 'submitDivisiLPJ':
        return createJsonResponse_(handleSubmitDivisiLPJ_(session, payload));

      // Modul 6: Keanggotaan Nasional & KTA Digital CR80
      case 'getPendaftarList':
        return createJsonResponse_(handleGetPendaftarList_(session, payload));
      case 'getKtaList':
        return createJsonResponse_(handleGetKtaList_(session, payload));
      case 'verifyPendaftarSekretaris':
        return createJsonResponse_(handleVerifyPendaftarSekretaris_(session, payload));
      case 'approveAnggotaKetua':
        return createJsonResponse_(handleApproveAnggotaKetua_(session, payload));

      // Modul 7 s/d 9: Rangkaian Inovasi Dakwah, Crowdfunding & CMS
      case 'getAdvokasiList':
        return createJsonResponse_(handleGetAdvokasiList_(session, payload));
      case 'updateAdvokasiStatus':
        return createJsonResponse_(handleUpdateAdvokasiStatus_(session, payload));
      case 'getTabayyunList':
        return createJsonResponse_(handleGetTabayyunList_(session, payload));
      case 'saveTabayyun':
        return createJsonResponse_(handleSaveTabayyun_(session, payload));
      case 'getMuallafList':
        return createJsonResponse_(handleGetMuallafList_(session, payload));
      case 'saveMuallaf':
        return createJsonResponse_(handleSaveMuallaf_(session, payload));
      case 'updateMuallafProgress':
        return createJsonResponse_(handleUpdateMuallafProgress_(session, payload));
      case 'getAttendanceList':
        return createJsonResponse_(handleGetAttendanceList_(session, payload));
      case 'recordEventAttendance':
        return createJsonResponse_(handleRecordEventAttendance_(session, payload));
      case 'getAssetsList':
        return createJsonResponse_(handleGetAssetsList_(session, payload));
      case 'saveAssetLoan':
        return createJsonResponse_(handleSaveAssetLoan_(session, payload));
      case 'returnAssetLoan':
        return createJsonResponse_(handleReturnAssetLoan_(session, payload));
      case 'searchKnowledgeBase':
        return createJsonResponse_(handleSearchKnowledgeBase_(session, payload));
      case 'getConsultationsList':
        return createJsonResponse_(handleGetConsultationsList_(session, payload));
      case 'answerConsultation':
        return createJsonResponse_(handleAnswerConsultation_(session, payload));
      case 'getMeetingsList':
        return createJsonResponse_(handleGetMeetingsList_(session, payload));
      case 'saveMeetingPlenary':
        return createJsonResponse_(handleSaveMeetingPlenary_(session, payload));
      case 'parafMeetingPlenary':
        return createJsonResponse_(handleParafMeetingPlenary_(session, payload));
      case 'getCausesList':
        return createJsonResponse_(handleGetCausesList_(session, payload));
      case 'getPublicContentList':
        return createJsonResponse_(handleGetPublicContentList_(session, payload));
      case 'previewLegacyPublicContentMigration':
        return createJsonResponse_(handlePreviewLegacyPublicContentMigration_(session, payload));
      case 'getPublicContentRevisions':
        return createJsonResponse_(handleGetPublicContentRevisions_(session, payload));
      case 'getPublicContentDistribution':
        return createJsonResponse_(handleGetPublicContentDistribution_(session, payload));
      case 'getPublicAgendaRsvps':
        return createJsonResponse_(handleGetPublicAgendaRsvps_(session, payload));
      case 'cancelPublicAgendaRsvp':
        return createJsonResponse_(handleCancelPublicAgendaRsvp_(session, payload));
      case 'completeAgendaChangeNotice':
        return createJsonResponse_(handleCompleteAgendaChangeNotice_(session, payload));
      case 'updatePublicAgendaRegistrationSettings':
        return createJsonResponse_(handleUpdatePublicAgendaRegistrationSettings_(session, payload));
      case 'acknowledgeEditorialReview':
        return createJsonResponse_(handleAcknowledgeEditorialReview_(session, payload));
      case 'savePublicContent': {
        var pubSaveGuard = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
        if (!pubSaveGuard.ok) return createJsonResponse_(pubSaveGuard);
        return createJsonResponse_(handleSavePublicContent_(session, payload));
      }
      case 'updatePublicContent': {
        var pubUpdGuard = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
        if (!pubUpdGuard.ok) return createJsonResponse_(pubUpdGuard);
        return createJsonResponse_(handleUpdatePublicContent_(session, payload));
      }
      case 'restorePublicContentRevision': {
        var pubRestoreGuard = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
        if (!pubRestoreGuard.ok) return createJsonResponse_(pubRestoreGuard);
        return createJsonResponse_(handleRestorePublicContentRevision_(session, payload));
      }
      case 'updatePublicContentDistribution': {
        var pubDistributionGuard = assertRouterRoles_(session, ['superadmin']);
        if (!pubDistributionGuard.ok) return createJsonResponse_(pubDistributionGuard);
        return createJsonResponse_(handleUpdatePublicContentDistribution_(session, payload));
      }
      case 'deletePublicContent': {
        var pubDelGuard = assertRouterRoles_(session, ['superadmin']);
        if (!pubDelGuard.ok) return createJsonResponse_(pubDelGuard);
        return createJsonResponse_(handleDeletePublicContent_(session, payload));
      }

      // Modul 10: Pengaturan Sistem, Drive Vault, IAM & Superadmin
      case 'listDriveFiles':
        return createJsonResponse_(handleListDriveFiles_(session, payload));
      case 'getDriveVaultSummary':
        return createJsonResponse_(handleGetDriveVaultSummary_(session, payload));
      case 'getCmsMediaLibrary':
        return createJsonResponse_(handleGetCmsMediaLibrary_(session, payload));
      case 'auditPublicReferences':
        return createJsonResponse_(handleAuditPublicReferences_(session, payload));
      case 'savePublicHealthTask':
        return createJsonResponse_(handleSavePublicHealthTask_(session, payload));
      case 'updatePublicHealthTask':
        return createJsonResponse_(handleUpdatePublicHealthTask_(session, payload));
      case 'replaceCmsMediaReferences':
        return createJsonResponse_(handleReplaceCmsMediaReferences_(session, payload));
      case 'revokeCmsMediaPublicAccess':
        return createJsonResponse_(handleRevokeCmsMediaPublicAccess_(session, payload));
      case 'uploadDriveFile': {
        var upGuard = assertRouterRoles_(session, ['superadmin', 'ketua_divisi']);
        if (!upGuard.ok) return createJsonResponse_(upGuard);
        return createJsonResponse_(handleUploadDriveFile_(session, payload));
      }
      case 'getDriveFile':
        return createJsonResponse_(handleGetDriveFile_(session, payload));
      case 'getUsers':
      case 'getUsersList': {
        var usrListGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrListGuard.ok) return createJsonResponse_(usrListGuard);
        return createJsonResponse_(handleGetUsersList_(session));
      }
      case 'saveUser': {
        var usrSaveGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrSaveGuard.ok) return createJsonResponse_(usrSaveGuard);
        return createJsonResponse_(handleSaveUser_(session, payload));
      }
      case 'getMandates':
        return createJsonResponse_(handleGetMandates_(session));
      case 'proposeMandate': {
        var mandateProposeGuard = assertRouterRoles_(session, ['superadmin']);
        if (!mandateProposeGuard.ok) return createJsonResponse_(mandateProposeGuard);
        return createJsonResponse_(handleProposeMandate_(session, payload));
      }
      case 'decideMandate': {
        var mandateDecideGuard = assertRouterRoles_(session, ['ketua', 'sekretaris']);
        if (!mandateDecideGuard.ok) return createJsonResponse_(mandateDecideGuard);
        return createJsonResponse_(handleDecideMandate_(session, payload));
      }
      case 'revokeMandate': {
        var mandateRevokeGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris']);
        if (!mandateRevokeGuard.ok) return createJsonResponse_(mandateRevokeGuard);
        return createJsonResponse_(handleRevokeMandate_(session, payload));
      }
      case 'toggleUserStatus': {
        var usrToggleGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrToggleGuard.ok) return createJsonResponse_(usrToggleGuard);
        return createJsonResponse_(handleToggleUserStatus_(session, payload));
      }
      case 'resetUserPassword': {
        var usrResetGuard = assertRouterRoles_(session, ['superadmin']);
        if (!usrResetGuard.ok) return createJsonResponse_(usrResetGuard);
        return createJsonResponse_(handleResetUserPassword_(session, payload));
      }
      case 'getWilayahRegistry':
        return createJsonResponse_(handleWilayahRegistry_(session));
      case 'processWilayahDecision':
        return createJsonResponse_(handleWilayahDecision_(session, payload));
      case 'saveWilayah':
      case 'addNewTenantWilayah':
      case 'registerNewWilayah': {
        var wilSaveGuard = assertRouterRoles_(session, ['superadmin']);
        if (!wilSaveGuard.ok) return createJsonResponse_(wilSaveGuard);
        return createJsonResponse_(handleRegisterNewWilayah_(session, payload));
      }
      case 'updateWilayah': {
        var wilUpdGuard = assertRouterRoles_(session, ['superadmin']);
        if (!wilUpdGuard.ok) return createJsonResponse_(wilUpdGuard);
        return createJsonResponse_(handleUpdateWilayah_(session, payload));
      }
      case 'deleteWilayah': {
        var wilDelGuard = assertRouterRoles_(session, ['superadmin']);
        if (!wilDelGuard.ok) return createJsonResponse_(wilDelGuard);
        return createJsonResponse_(handleDeleteWilayah_(session, payload));
      }
      case 'getAuditLogs': {
        var audGuard = assertRouterRoles_(session, ['superadmin', 'pengawas', 'pembina']);
        if (!audGuard.ok) return createJsonResponse_(audGuard);
        return createJsonResponse_(handleGetAuditLogs_(session, payload));
      }
      case 'getSettings':
        return createJsonResponse_(handleGetSettings_(session));
      case 'getPublicBrandingSettings':
        return createJsonResponse_(handleGetPublicBrandingSettings_(session, payload));
      case 'getSettingsAudit': {
        var setAudGuard = assertRouterRoles_(session, ['superadmin', 'pengawas', 'pembina']);
        if (!setAudGuard.ok) return createJsonResponse_(setAudGuard);
        return createJsonResponse_(handleGetSettingsAudit_(session, payload));
      }
      case 'saveSettings': {
        var setSaveGuard = assertRouterRoles_(session, ['superadmin', 'ketua_divisi']);
        if (!setSaveGuard.ok) return createJsonResponse_(setSaveGuard);
        return createJsonResponse_(handleSaveSettings_(session, payload));
      }
      case 'getActiveSessions':
      case 'getSessions':
        return createJsonResponse_(handleGetActiveSessions_(session));
      case 'revokeSession':
        return createJsonResponse_(handleRevokeSession_(session, payload));
      case 'getDeadlockQueue': {
        var dlqGuard = assertRouterRoles_(session, ['superadmin']);
        if (!dlqGuard.ok) return createJsonResponse_(dlqGuard);
        return createJsonResponse_(handleGetDeadlockQueue_(session, payload));
      }
      case 'executeDeadlockOverride':
      case 'executeDeadlockBreaker': {
        var dloGuard = assertRouterRoles_(session, ['superadmin']);
        if (!dloGuard.ok) return createJsonResponse_(dloGuard);
        return createJsonResponse_(handleExecuteDeadlockBreaker_(session, payload));
      }

      default:
        return createJsonResponse_(apiErr_('NOT_FOUND', 'Aksi POST "' + action + '" tidak dikenali di sistem.'));
    }
  } catch (err) {
    Logger.log('doPost Error: ' + err.message);
    return createJsonResponse_(apiErr_('VALIDATION', 'Terjadi kesalahan sistem: ' + err.message));
  }
}

