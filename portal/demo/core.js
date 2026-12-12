/**
 * SIAP APII Enterprise v3.2.1 - Demo Backend Dispatcher & Core Parity Handlers
 * Active ONLY when Config.isDemoMode() is true. Wraps State's localStorage db.
 */

const DemoBackend = (() => {
  const handlers = new Map();

  function register(action, fn) {
    if (!action || typeof fn !== 'function') {
      throw new Error('DemoBackend.register memerlukan nama action dan fungsi handler.');
    }
    handlers.set(String(action), fn);
  }

  function has(action) {
    return handlers.has(String(action || ''));
  }

  function listActions() {
    return Array.from(handlers.keys());
  }

  function isDemoEnabled() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function getDb() {
    if (!isDemoEnabled()) {
      return null;
    }
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      return State.getDb();
    }
    return null;
  }

  function saveDb() {
    if (!isDemoEnabled()) return;
    if (typeof State !== 'undefined' && typeof State.saveDatabase === 'function') {
      State.saveDatabase();
    }
  }

  function isReadOnlyUser(user) {
    return Boolean(user && (user.role === 'pembina' || user.role === 'pengawas'));
  }

  function isNationalExec(user) {
    if (!user) return false;
    if (user.role === 'superadmin' || user.isNationalExecutive) return true;
    return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role) && user.tenantId === 'DPP_PUSAT';
  }

  function extractDriveFileId(rawRef) {
    const raw = String(rawRef || '').trim();
    if (!raw || raw === '#') return '';
    if (raw.indexOf('vault://') === 0) return raw.slice(8);
    const mLocal = raw.match(/\/local-drive\/(?:file|download)\/([^/?#]+)/);
    if (mLocal) return mLocal[1];
    const mGoogle = raw.match(/\/file\/d\/([^/?#]+)/);
    if (mGoogle) return mGoogle[1];
    const mQuery = raw.match(/[?&]id=([^&]+)/);
    if (mQuery) return mQuery[1];
    return raw;
  }

  function toBase64Text(str) {
    try {
      if (typeof btoa === 'function') {
        return btoa(unescape(encodeURIComponent(String(str || ''))));
      }
      if (typeof Buffer !== 'undefined') {
        return Buffer.from(String(str || ''), 'utf8').toString('base64');
      }
    } catch (e) {}
    return '';
  }

  function enforceStrictKtaTenant(action, payload, session) {
    if (action !== 'verifyPendaftarSekretaris' && action !== 'approveAnggotaKetua') return null;
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid atau telah kedaluwarsa.' };
    if (user.role === 'superadmin') return null;
    const targetId = payload && (payload.pendaftar_id || payload.id);
    if (!targetId) return null;
    const db = getDb();
    const anggota = (db && Array.isArray(db.anggota)) ? db.anggota.find(a => a.id === targetId) : null;
    if (anggota && anggota.tenantId && anggota.tenantId !== user.tenantId) {
      return {
        ok: false,
        code: 'FORBIDDEN_TENANT',
        error: `Akses Tenant Ditolak: Verifikasi dan pengesahan KTA wilayah "${anggota.tenantId}" hanya dapat dilakukan oleh pengurus wilayah tersebut atau Superadmin.`
      };
    }
    return null;
  }

  function toDemoTransactionDto(trx) {
    return {
      id: trx.id,
      wilayah_id: trx.tenantId || 'DPP_PUSAT',
      no_voucher: trx.noVoucher || '',
      no_kwitansi: trx.noKwitansi || '',
      tanggal: trx.tanggal || '',
      tipe: trx.tipe || 'MASUK',
      kantong_syariah: trx.kantongSyariah || trx.kategori || 'INFAQ_DAKWAH',
      kategori_kas: trx.kategori || 'INFAQ_DAKWAH',
      nominal: Number(trx.nominal || 0),
      keterangan: trx.keterangan || '',
      pihak_terkait: trx.pihakTerkait || '',
      status_approval: trx.statusApproval || 'DRAFT',
      verified_bendahara_by: trx.verifiedBendaharaBy || '',
      approved_ketua_by: trx.approvedKetuaBy || '',
      created_by: trx.createdBy || '',
      cause_id: trx.causeId || ''
    };
  }

  function applyDppTargetWilayahPostHook(payload, session, result) {
    if (!result || !result.ok) return result;
    const user = session && session.user;
    const targetW = String(payload.target_wilayah_id || payload.targetWilayahId || '').trim().toUpperCase();
    if (!user || !targetW) return result;
    if (targetW !== user.tenantId && (user.tenantId !== 'DPP_PUSAT' || !['superadmin', 'ketua', 'sekretaris'].includes(user.role))) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Hanya pimpinan DPP Pusat yang berwenang mengirim instruksi lintas wilayah.' };
    }

    const db = getDb();
    if (!db) return result;
    const targetWilayah = (db.wilayah || []).find(w => (w.code === targetW || w.id === targetW) && w.isActive !== false);
    if (!targetWilayah) {
      return { ok: false, code: 'VALIDATION', error: `Wilayah tujuan "${targetW}" tidak aktif atau tidak ditemukan.` };
    }
    if (targetW === 'DPP_PUSAT') return result;

    const smId = result.data && result.data.surat_masuk && result.data.surat_masuk.id;
    const sm = Array.isArray(db.suratMasuk) ? db.suratMasuk.find(s => s.id === smId) : null;
    if (sm) {
      sm.tenantId = targetW;
      if (!String(sm.asalSurat || '').startsWith('[INSTRUKSI DPP PUSAT]')) {
        sm.asalSurat = `[INSTRUKSI DPP PUSAT] ${sm.asalSurat || ''}`.trim();
      }
      if (typeof State !== 'undefined' && typeof State.generateNextNomorAgenda === 'function') {
        sm.noAgenda = State.generateNextNomorAgenda(targetW);
      }
      saveDb();
      if (result.data && result.data.surat_masuk) {
        result.data.surat_masuk.wilayah_id = targetW;
        result.data.surat_masuk.asal_surat = sm.asalSurat;
        result.data.surat_masuk.no_agenda = sm.noAgenda;
      }
      if (result.data && result.data.disposisi) {
        result.data.disposisi.wilayah_id = targetW;
        result.data.disposisi.no_agenda = sm.noAgenda;
      }
    }
    return result;
  }

  function applyPublicDonationVerifyPostHook(payload, session, result) {
    if (!result || !result.ok || payload.is_verified === false) return result;
    const db = getDb();
    if (!db || !db.kas || !Array.isArray(db.kas.transactions)) return result;
    const keuId = payload.keuangan_id || payload.id;
    const trx = db.kas.transactions.find(t => t.id === keuId);
    if (!trx || trx.tipe !== 'MASUK' || (trx.createdBy !== 'PUBLIK' && !trx.isPublicDonation)) {
      return result;
    }

    const nowDate = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal() : '';
    const nowDt = new Date();
    const yyyyMM = `${nowDt.getFullYear()}${String(nowDt.getMonth() + 1).padStart(2, '0')}`;
    const seqNum = db.kas.transactions.filter(t => t.noKwitansi).length + 1;
    trx.statusApproval = 'APPROVED';
    trx.verifiedBendaharaBy = (session && session.user && (session.user.username || session.user.fullName)) || trx.verifiedBendaharaBy || 'bendahara';
    trx.approvedKetuaBy = 'Otomatis BKM Terverifikasi';
    trx.noKwitansi = trx.noKwitansi || `KW/BKM/${yyyyMM}/${String(seqNum).padStart(3, '0')}`;
    trx.approvedAt = nowDate;

    if (!db.kas.balances || typeof db.kas.balances !== 'object') db.kas.balances = {};
    const tenantId = trx.tenantId || 'DPP_PUSAT';
    if (!db.kas.balances[tenantId]) {
      db.kas.balances[tenantId] = { ZAKAT: 0, INFAQ_DAKWAH: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
    }
    const kat = trx.kategori || 'INFAQ_DAKWAH';
    db.kas.balances[tenantId][kat] = Number(db.kas.balances[tenantId][kat] || 0) + Number(trx.nominal || 0);

    const causeMatch = String(trx.keterangan || '').match(/\[CAUSE:([^\]]+)\]/);
    const effCauseId = payload.cause_id || trx.causeId || (causeMatch ? causeMatch[1] : '');
    if (effCauseId && Array.isArray(db.causes)) {
      const cause = db.causes.find(c => c.id === effCauseId || String(trx.keterangan || '').includes(c.id));
      if (cause) {
        cause.terkumpulNominal = Number(cause.terkumpulNominal || 0) + Number(trx.nominal || 0);
        if (cause.current !== undefined) {
          cause.current = Number(cause.current || 0) + Number(trx.nominal || 0);
        }
      }
    }

    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('VERIFY_PUBLIC_DONATION_BKM', 'Keuangan', trx.id, {
        no_kwitansi: trx.noKwitansi,
        nominal: trx.nominal,
        wilayah_id: tenantId
      });
    }
    saveDb();
    return {
      ok: true,
      data: {
        transaction: toDemoTransactionDto(trx),
        balances: Object.assign({}, db.kas.balances[tenantId]),
        no_kwitansi: trx.noKwitansi,
        message: `Mutasi donasi publik terkonfirmasi dan kwitansi ${trx.noKwitansi} diterbitkan.`
      }
    };
  }

  async function handle(action, payload = {}, session = null) {
    if (!isDemoEnabled()) {
      return {
        ok: false,
        code: 'FORBIDDEN_DEMO',
        error: 'Handler mode demo tidak diizinkan pada mode server.'
      };
    }

    const actionName = String(action || '');
    const fn = handlers.get(actionName);
    if (!fn) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: `Aksi demo "${action}" belum terdaftar pada DemoBackend.`
      };
    }

    const ktaGuard = enforceStrictKtaTenant(actionName, payload || {}, session);
    if (ktaGuard) return ktaGuard;

    try {
      let result = await fn(payload || {}, session || null, { getDb, saveDb });
      if (result && typeof result === 'object' && typeof result.ok === 'boolean') {
        if (actionName === 'saveSuratMasuk') {
          result = applyDppTargetWilayahPostHook(payload || {}, session, result);
        } else if (actionName === 'verifyKasBendahara') {
          result = applyPublicDonationVerifyPostHook(payload || {}, session, result);
        }
        return result;
      }
      return {
        ok: true,
        data: result
      };
    } catch (err) {
      return {
        ok: false,
        code: 'VALIDATION',
        error: (err && err.message) ? err.message : 'Terjadi kesalahan pada eksekusi demo.'
      };
    }
  }

  // Register core parity demo handlers
  register('recordAuditNavigation', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const ws = String(payload.workspace || 'dashboard').trim();
    const subTab = String(payload.sub_tab || payload.subTab || '').trim();
    const wilayahId = String(payload.wilayah_id || user.tenantId || 'DPP_PUSAT').trim();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('NAVIGATE_WORKSPACE', 'Workspace', ws, {
        workspace: ws,
        sub_tab: subTab,
        wilayah_id: wilayahId,
        username: user.username
      });
    }
    return { ok: true, data: { recorded: true, workspace: ws } };
  });

  register('getDriveVaultSummary', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const db = getDb() || {};
    const targetWilayah = isNationalExec(user) ? (payload.wilayah_id || 'ALL') : user.tenantId;
    const allFiles = Array.isArray(db.drive) ? db.drive : [];
    const scopedFiles = allFiles.filter(f => targetWilayah === 'ALL' || !f.tenantId || f.tenantId === targetWilayah);
    const categories = (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DRIVE_SUBFOLDERS))
      ? CONFIG.DRIVE_SUBFOLDERS.slice()
      : ['01_SURAT_KELUAR', '02_SURAT_MASUK', '03_BUKTI_KAS', '04_LPJ_DIVISI', '05_BERKAS_KTA', '06_ASSET_CMS', '07_ADVOKASI_HUKUM', '08_MUALLAF_CARE', '09_ASET_LOGISTIK', '10_RISALAH_RAPAT'];
    const folderCounts = {};
    categories.forEach(cat => { folderCounts[cat] = 0; });
    scopedFiles.forEach(f => {
      const folder = f.folder || '01_SURAT_KELUAR';
      folderCounts[folder] = (folderCounts[folder] || 0) + 1;
    });
    const q = (typeof State !== 'undefined' && typeof State.computeDriveQuota === 'function')
      ? State.computeDriveQuota({ drive: scopedFiles, driveQuota: db.driveQuota })
      : { usedBytes: 0, usedMb: 0, usedGb: 0, limitMb: 15360, limitGb: 15, pct: 0 };

    return {
      ok: true,
      data: {
        wilayah_id: targetWilayah,
        quota: {
          used_bytes: q.usedBytes,
          used_mb: q.usedMb,
          used_gb: q.usedGb,
          limit_mb: q.limitMb,
          limit_gb: q.limitGb,
          pct: q.pct
        },
        categories,
        folder_counts: folderCounts,
        files: scopedFiles.map(f => ({
          file_id: f.fileId || f.id,
          name: f.nama,
          folder: f.folder,
          category: f.folder,
          size_bytes: Number(f.sizeBytes) || 0,
          size: f.ukuran || '',
          mime_type: f.mimeType || 'application/pdf',
          uploaded_by: f.diunggahOleh || 'Pengurus APII',
          uploaded_at: f.tanggal || '',
          wilayah_id: f.tenantId || 'DPP_PUSAT',
          access: f.access || 'PRIVATE'
        }))
      }
    };
  });

  register('getDriveFile', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const ref = payload.file_id || payload.id || payload.url || '';
    const fileId = extractDriveFileId(ref);
    if (!fileId) return { ok: false, code: 'VALIDATION', error: 'ID berkas Drive wajib disertakan.' };

    const db = getDb() || {};
    const store = db.driveVaultFiles || {};
    const uploadedRec = store[fileId] || null;
    const driveEntry = (db.drive || []).find(f => f.id === fileId || f.fileId === fileId || f.url === ref) || null;
    const memberMatch = (db.anggota || []).find(a =>
      a.ktpFileId === fileId ||
      a.ktpWatermarkUrl === ref ||
      extractDriveFileId(a.ktpWatermarkUrl) === fileId ||
      a.pasfotoFileId === fileId ||
      a.pasfotoUrl === ref
    ) || null;

    const fileWilayah = (uploadedRec && uploadedRec.wilayah_id) ||
      (driveEntry && (driveEntry.wilayah_id || driveEntry.tenantId)) ||
      (memberMatch && memberMatch.tenantId) ||
      payload.wilayah_id || '';

    if (fileWilayah && !isNationalExec(user) && fileWilayah !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Anda tidak memiliki izin melihat berkas wilayah lain.' };
    }

    const category = (uploadedRec && uploadedRec.category) || (driveEntry && driveEntry.folder) || (memberMatch ? '05_BERKAS_KTA' : '');
    const fileName = (uploadedRec && uploadedRec.name) || (driveEntry && driveEntry.nama) || 'berkas-vault';
    const isKtpOrKta = category === '05_BERKAS_KTA' || String(fileName).toLowerCase().includes('ktp');
    if (isKtpOrKta) {
      const isBphSameTenant = ['ketua', 'sekretaris', 'bendahara'].includes(user.role) && (!fileWilayah || fileWilayah === user.tenantId);
      const isApplicantOwner = Boolean(memberMatch && (
        (user.email && memberMatch.email && user.email.toLowerCase() === memberMatch.email.toLowerCase()) ||
        (user.phone && memberMatch.telepon && user.phone.replace(/\D/g, '') === memberMatch.telepon.replace(/\D/g, '')) ||
        (user.fullName && memberMatch.namaLengkap && user.fullName.toLowerCase() === memberMatch.namaLengkap.toLowerCase())
      ));
      if (user.role !== 'superadmin' && !isBphSameTenant && !isApplicantOwner) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          error: 'Akses Ditolak (UU PDP): Berkas KTP pada 05_BERKAS_KTA hanya dapat diakses oleh Superadmin, BPH wilayah terkait, atau pemilik berkas.'
        };
      }
    }

    if (uploadedRec) {
      return { ok: true, data: Object.assign({}, uploadedRec) };
    }

    const dataUrl = (driveEntry && (driveEntry.dataUrl || driveEntry.data_url)) ||
      (memberMatch && memberMatch.ktpWatermarkUrl && String(memberMatch.ktpWatermarkUrl).startsWith('data:') ? memberMatch.ktpWatermarkUrl : '') ||
      (memberMatch && memberMatch.pasfotoUrl && String(memberMatch.pasfotoUrl).startsWith('data:') ? memberMatch.pasfotoUrl : '');

    if (dataUrl) {
      const m = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
      const mime = m ? m[1] : 'image/webp';
      const b64 = m ? m[2] : '';
      return {
        ok: true,
        data: {
          file_id: fileId,
          name: fileName,
          mime_type: mime,
          size: b64.length,
          category: category || '05_BERKAS_KTA',
          wilayah_id: fileWilayah || user.tenantId,
          access: 'PRIVATE',
          base64_data: b64,
          data_url: dataUrl
        }
      };
    }

    if (driveEntry) {
      const sampleText = `%PDF-1.4\n% SIAP APII Vault Preview: ${driveEntry.nama} (${driveEntry.folder})`;
      const b64 = toBase64Text(sampleText);
      return {
        ok: true,
        data: {
          file_id: driveEntry.fileId || driveEntry.id,
          name: driveEntry.nama,
          mime_type: driveEntry.mimeType || 'application/pdf',
          size: Number(driveEntry.sizeBytes) || sampleText.length,
          category: driveEntry.folder,
          wilayah_id: driveEntry.tenantId || 'DPP_PUSAT',
          access: driveEntry.access || 'PRIVATE',
          base64_data: b64,
          data_url: b64 ? `data:${driveEntry.mimeType || 'application/pdf'};base64,${b64}` : ''
        }
      };
    }

    return { ok: false, code: 'NOT_FOUND', error: 'Berkas tidak ditemukan di Google Drive Vault.' };
  });

  register('updateWilayah', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only dilarang mengubah wilayah.' };
    if (user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin Nasional yang berwenang memperbarui wilayah.' };
    const code = String(payload.kode || payload.code || '').toUpperCase().trim();
    if (!code) return { ok: false, code: 'VALIDATION', error: 'Kode wilayah wajib diisi.' };
    const db = getDb();
    const target = (db.wilayah || []).find(w => w.code === code);
    if (!target) return { ok: false, code: 'NOT_FOUND', error: 'Wilayah tidak ditemukan.' };
    if (payload.nama || payload.name) target.name = String(payload.nama || payload.name).trim();
    if (payload.slug) target.slug = String(payload.slug).trim().toLowerCase();
    if (payload.city || payload.kota) target.city = String(payload.city || payload.kota).trim();
    if (payload.phone !== undefined) target.phone = String(payload.phone).trim();
    if (payload.alamat !== undefined || payload.address !== undefined) target.address = String(payload.alamat !== undefined ? payload.alamat : payload.address).trim();
    if (payload.is_active !== undefined) target.isActive = Boolean(payload.is_active);
    if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) {
      const tCfg = CONFIG.TENANTS.find(t => t.code === code);
      if (tCfg) Object.assign(tCfg, { name: target.name, slug: target.slug, city: target.city, phone: target.phone, address: target.address });
    }
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('UPDATE_WILAYAH', 'Wilayah', code, { name: target.name, city: target.city });
    }
    return { ok: true, data: { wilayah: target, message: 'Data wilayah berhasil diperbarui.' } };
  });

  register('deleteWilayah', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only dilarang menghapus wilayah.' };
    if (user.role !== 'superadmin') return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin Nasional yang berwenang menghapus wilayah.' };
    const code = String(payload.kode || payload.code || '').toUpperCase().trim();
    if (!code) return { ok: false, code: 'VALIDATION', error: 'Kode wilayah wajib diisi.' };
    if (code === 'DPP_PUSAT') return { ok: false, code: 'VALIDATION', error: 'DPP_PUSAT tidak dapat dihapus.' };
    const db = getDb();
    const idx = (db.wilayah || []).findIndex(w => w.code === code);
    if (idx === -1) return { ok: false, code: 'NOT_FOUND', error: 'Wilayah tidak ditemukan.' };
    db.wilayah.splice(idx, 1);
    if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) {
      const cIdx = CONFIG.TENANTS.findIndex(t => t.code === code);
      if (cIdx !== -1) CONFIG.TENANTS.splice(cIdx, 1);
    }
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('DELETE_WILAYAH', 'Wilayah', code, { deleted: true });
    }
    return { ok: true, data: { deleted: true, code, message: 'Wilayah DPW berhasil dihapus.' } };
  });

  register('updatePublicContent', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only dilarang mengubah konten CMS.' };
    if (user.role !== 'superadmin') {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin yang berwenang memperbarui konten Mini-CMS.' };
    }
    const id = String(payload.id || '').trim();
    if (!id) return { ok: false, code: 'VALIDATION', error: 'ID konten wajib disertakan.' };
    const db = getDb();
    const item = (db.cms || []).find(c => c.id === id);
    if (!item) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
    if (!isNationalExec(user) && item.tenantId && item.tenantId !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Konten milik wilayah lain.' };
    }
    if (payload.judul !== undefined) item.judul = String(payload.judul).trim();
    if (payload.kategori !== undefined) item.kategori = String(payload.kategori).trim();
    if (payload.ringkasan !== undefined) item.ringkasan = String(payload.ringkasan).trim();
    if (payload.konten !== undefined) item.konten = String(payload.konten).trim();
    if (payload.slug !== undefined) item.slug = String(payload.slug).trim().toLowerCase();
    if (payload.status !== undefined) {
      const st = String(payload.status).toUpperCase();
      if (st === 'PUBLISHED' || st === 'UNPUBLISHED') item.status = st;
    }
    if (payload.visibility !== undefined) item.visibility = String(payload.visibility).toUpperCase();
    item.tanggal = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal() : item.tanggal;
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('UPDATE_CMS', 'CMS', item.id, { judul: item.judul, status: item.status });
    }
    return { ok: true, data: { content: item, message: 'Konten publik berhasil diperbarui.' } };
  });

  register('deletePublicContent', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only dilarang menghapus konten CMS.' };
    if (user.role !== 'superadmin') {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Superadmin yang berwenang menghapus konten Mini-CMS.' };
    }
    const id = String(payload.id || '').trim();
    if (!id) return { ok: false, code: 'VALIDATION', error: 'ID konten wajib disertakan.' };
    const db = getDb();
    const idx = (db.cms || []).findIndex(c => c.id === id);
    if (idx === -1) return { ok: false, code: 'NOT_FOUND', error: 'Konten publik tidak ditemukan.' };
    const item = db.cms[idx];
    if (!isNationalExec(user) && item.tenantId && item.tenantId !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Konten milik wilayah lain.' };
    }
    db.cms.splice(idx, 1);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('DELETE_CMS', 'CMS', id, { judul: item.judul });
    }
    return { ok: true, data: { deleted: true, id, message: 'Konten publik berhasil dihapus.' } };
  });

  register('recordPublicAgendaRsvp', (payload = {}) => {
    const nama = String(payload.nama || payload.name || '').trim();
    const whatsapp = String(payload.whatsapp || payload.no_wa || payload.phone || '').replace(/\D/g, '');
    const agendaId = String(payload.agenda_id || payload.id || '').trim();
    if (!nama || !whatsapp) {
      return { ok: false, code: 'VALIDATION', error: 'Nama peserta dan nomor WhatsApp wajib diisi untuk konfirmasi kehadiran.' };
    }
    const db = getDb() || {};
    const agendaPool = [...(Array.isArray(db.cms) ? db.cms : []), ...(Array.isArray(db.agenda) ? db.agenda : [])];
    const agenda = agendaId ? agendaPool.find(a => a.id === agendaId) : null;
    if (agenda && (agenda.eventDate || agenda.tanggalAcara || agenda.tanggal)) {
      const dateStr = agenda.eventDate || agenda.tanggalAcara || agenda.tanggal;
      const parsed = (typeof State !== 'undefined' && typeof State.parseDate === 'function') ? State.parseDate(dateStr) : new Date(dateStr);
      const todayMidnight = new Date();
      todayMidnight.setHours(0, 0, 0, 0);
      if (!isNaN(parsed.getTime()) && parsed.getTime() < todayMidnight.getTime()) {
        return { ok: false, code: 'VALIDATION', error: 'Agenda dakwah ini sudah berlalu dan pendaftaran RSVP telah ditutup.' };
      }
    }
    if (!Array.isArray(db.agendaRsvps)) db.agendaRsvps = [];
    const confirmationCode = 'RSVP-' + new Date().getFullYear() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    const rsvp = {
      id: 'RSV-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      agendaId: agendaId || 'AGENDA-UMUM',
      agendaJudul: (agenda && (agenda.judul || agenda.title)) || 'Agenda Dakwah APII',
      wilayahId: String((agenda && agenda.tenantId) || payload.wilayah_id || 'DPP_PUSAT').trim(),
      nama,
      whatsapp,
      confirmationCode,
      statusKehadiran: 'TERDAFTAR',
      createdAt: (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu(new Date()) : new Date().toISOString()
    };
    db.agendaRsvps.unshift(rsvp);
    saveDb();
    return { ok: true, data: { rsvp, confirmation_code: confirmationCode, message: 'Konfirmasi kehadiran agenda berhasil tercatat.' } };
  });

  register('registerMember', (payload = {}) => {
    if (payload.pdp_consent_accepted !== true) {
      return {
        ok: false,
        code: 'VALIDATION',
        error: 'Persetujuan Pelindungan Data Pribadi (UU PDP No. 27/2022) wajib dicentang sebelum mendaftar.'
      };
    }
    const nama = String(payload.nama || payload.namaLengkap || '').trim();
    const nik = String(payload.nik || '').replace(/\s+/g, '').trim();
    const noWa = String(payload.no_wa || payload.telepon || '').replace(/\D/g, '');
    if (!nama || nik.length < 16 || !noWa) {
      return { ok: false, code: 'VALIDATION', error: 'Nama lengkap, NIK 16 digit, dan nomor WhatsApp wajib diisi.' };
    }
    const db = getDb() || {};
    if (!Array.isArray(db.anggota)) db.anggota = [];
    const masked = (typeof State !== 'undefined' && typeof State.maskNik === 'function') ? State.maskNik(nik) : nik;
    const dup = db.anggota.some(a => a.nikRaw === nik || a.nik === masked);
    if (dup) {
      return { ok: false, code: 'VALIDATION', error: 'NIK sudah terdaftar sebelumnya dalam sistem keanggotaan APII.' };
    }
    const wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
    const nowStr = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu(new Date()) : '';
    const newId = 'MBR-' + String(db.anggota.length + 1).padStart(3, '0') + '-' + Math.random().toString(36).substring(2, 5).toUpperCase();
    const rec = {
      id: newId,
      tenantId: wilayahId,
      nia: 'MENUNGGU_PENGESAHAN',
      namaLengkap: nama,
      nik: masked,
      nikRaw: nik,
      kota: payload.alamat || payload.kota || 'Indonesia',
      wilayah: wilayahId,
      divisiMinat: payload.divisi_minat || 'dakwah',
      tingkatLisensi: 1,
      keahlian: payload.keahlian || 'Kader Dakwah APII',
      status: 'MENUNGGU_VERIFIKASI',
      telepon: noWa,
      email: payload.email || '',
      fotoUrl: (typeof State !== 'undefined' && typeof State.createMonogramAvatar === 'function') ? State.createMonogramAvatar(nama, 'anggota_divisi') : '',
      ktpWatermarkUrl: payload.ktp_watermark_url || '#',
      pdpConsentAccepted: true,
      pdpConsentVersion: 'v1.0',
      pdpConsentAt: nowStr,
      kodeEtikVersi: 'APII-ETIK-2026-V1'
    };
    db.anggota.unshift(rec);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('REGISTER_MEMBER_PDP_CONSENT', 'Pendaftar', newId, { wilayah_id: wilayahId, pdp_consent_version: 'v1.0' });
    }
    return {
      ok: true,
      data: {
        pendaftar: {
          id: rec.id,
          wilayah_id: rec.tenantId,
          nik_masked: rec.nik,
          nama: rec.namaLengkap,
          no_wa: rec.telepon,
          email: rec.email,
          divisi_minat: rec.divisiMinat,
          status: rec.status,
          pdp_consent_version: 'v1.0',
          pdp_consent_at: nowStr
        },
        message: 'Pendaftaran kader berhasil dikirim dengan persetujuan UU PDP.'
      }
    };
  });

  register('submitPublicDonationIntent', (payload = {}) => {
    const db = getDb() || {};
    const wilayahId = String(payload.wilayah_id || 'DPP_PUSAT').trim().toUpperCase();
    const validWilayah = (db.wilayah || []).find(w => (w.code === wilayahId || w.id === wilayahId) && w.isActive !== false);
    if (!validWilayah) {
      return { ok: false, code: 'VALIDATION', error: `Wilayah "${wilayahId}" tidak aktif atau tidak ditemukan.` };
    }
    const nominal = Number(payload.nominal || 0);
    if (!Number.isFinite(nominal) || nominal <= 0) {
      return { ok: false, code: 'VALIDATION', error: 'Nominal donasi harus lebih dari Rp 0.' };
    }
    const kantong = String(payload.kantong_syariah || payload.kategori_kas || 'INFAQ_DAKWAH').trim().toUpperCase();
    const validWallets = ['ZAKAT', 'INFAQ_DAKWAH', 'WAKAF', 'AMIL_OPERASIONAL'];
    if (!validWallets.includes(kantong)) {
      return { ok: false, code: 'VALIDATION', error: 'Kantong syariah tidak valid.' };
    }
    const donorName = String(payload.donor_name || payload.nama || '').trim();
    if (!donorName) {
      return { ok: false, code: 'VALIDATION', error: 'Nama donatur wajib diisi.' };
    }
    if (!db.kas || typeof db.kas !== 'object') db.kas = { balances: {}, transactions: [] };
    if (!Array.isArray(db.kas.transactions)) db.kas.transactions = [];

    const nowDate = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal() : '';
    const newId = 'TRX-PUB-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    const noVoucher = String(payload.inv_id || '').trim() || ('INV-QRIS-' + new Date().getFullYear() + '-' + String(db.kas.transactions.length + 1).padStart(4, '0'));
    const causeId = String(payload.cause_id || '').trim();
    const noteBase = String(payload.catatan || '').trim();
    const keterangan = causeId && !noteBase.includes(causeId)
      ? `Donasi QRIS Publik [${causeId}] ${noteBase || donorName}`.trim()
      : (noteBase || `Donasi QRIS Publik (${donorName})`);

    const trx = {
      id: newId,
      tenantId: wilayahId,
      noVoucher,
      tanggal: nowDate,
      tipe: 'MASUK',
      kantongSyariah: kantong,
      kategori: kantong,
      nominal,
      keterangan,
      pihakTerkait: donorName,
      statusApproval: 'VERIFIKASI_BENDAHARA',
      createdBy: 'PUBLIK',
      isPublicDonation: true,
      causeId
    };
    db.kas.transactions.unshift(trx);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('SUBMIT_PUBLIC_DONATION_INTENT', 'Keuangan', newId, {
        no_voucher: noVoucher,
        nominal,
        kantong,
        wilayah_id: wilayahId
      });
    }
    return {
      ok: true,
      data: {
        transaction: toDemoTransactionDto(trx),
        no_voucher: noVoucher,
        message: 'Konfirmasi donasi tercatat di antrean Bendahara wilayah.'
      }
    };
  });

  register('getNationalOverview', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (user.tenantId !== 'DPP_PUSAT') {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Ringkasan nasional hanya tersedia pada scope DPP_PUSAT.' };
    }
    if (!['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang melihat ikhtisar nasional.' };
    }
    const db = getDb() || {};
    const wilayahList = (db.wilayah || []).filter(w => w.isActive !== false);
    const rsvps = Array.isArray(db.agendaRsvps) ? db.agendaRsvps : [];

    const overview = wilayahList.map(w => {
      const wid = w.code || w.id;
      const bal = (db.kas && db.kas.balances && db.kas.balances[wid]) || {};
      const saldoTotal = ['ZAKAT', 'INFAQ_DAKWAH', 'WAKAF', 'AMIL_OPERASIONAL']
        .reduce((sum, k) => sum + Number(bal[k] || 0), 0);
      const pendingSurat = (db.surat || []).filter(s => (s.tenantId || 'DPP_PUSAT') === wid && ['AJUKAN', 'PENDING_KETUA'].includes(s.status || s.statusSignature)).length;
      const pendingKas = ((db.kas && db.kas.transactions) || []).filter(t => (t.tenantId || 'DPP_PUSAT') === wid && ['DRAFT', 'VERIFIKASI_BENDAHARA', 'VERIFIED_BENDAHARA', 'VERIFIKASI_KETUM'].includes(t.statusApproval)).length;
      const pendingKta = (db.anggota || []).filter(a => (a.tenantId || a.wilayah || 'DPP_PUSAT') === wid && ['MENUNGGU_VERIFIKASI', 'VERIFIED_SEKRETARIS'].includes(a.status)).length;
      const pendingDisposisi = (db.suratMasuk || []).filter(sm => (sm.tenantId || 'DPP_PUSAT') === wid && ['PENDING_KETUA', 'IN_PROGRESS', 'DISPOSISI_BERJALAN'].includes(sm.statusDisposisi)).length;
      const activeAdvokasi = (db.advokasi || []).filter(ad => (ad.tenantId || 'DPP_PUSAT') === wid && ad.status !== 'SELESAI').length;
      const activeAnggota = (db.anggota || []).filter(a => (a.tenantId || a.wilayah || 'DPP_PUSAT') === wid && (a.status === 'APPROVED' || a.status === 'ACTIVE')).length;
      const upcomingRsvpCount = rsvps.filter(r => (r.wilayahId || r.tenantId || 'DPP_PUSAT') === wid).length;

      return {
        wilayah_id: wid,
        nama: w.name || wid,
        kode: w.code || wid,
        slug: w.slug || String(wid).toLowerCase(),
        saldo_total: saldoTotal,
        pending_surat: pendingSurat,
        pending_kas: pendingKas,
        pending_kta: pendingKta,
        pending_disposisi: pendingDisposisi,
        active_advokasi: activeAdvokasi,
        active_anggota: activeAnggota,
        upcoming_rsvp_count: upcomingRsvpCount
      };
    });
    return { ok: true, data: { wilayah: overview } };
  });

  register('escalateToDpp', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    if (isReadOnlyUser(user)) return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang mengekskalasi berkas.' };
    if (!['ketua', 'sekretaris', 'ketua_divisi', 'superadmin'].includes(user.role)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang mengekskalasi berkas ke DPP.' };
    }
    const entity = String(payload.entity || '').trim().toLowerCase();
    const recordId = String(payload.record_id || payload.id || '').trim();
    const alasan = String(payload.alasan || '').trim();
    if (!['advokasi', 'proker', 'surat'].includes(entity) || !recordId) {
      return { ok: false, code: 'VALIDATION', error: 'Jenis entitas dan ID berkas eskalasi wajib valid.' };
    }

    const db = getDb() || {};
    const pool = entity === 'advokasi' ? (db.advokasi || []) : (entity === 'proker' ? (db.proker || []) : (db.surat || []));
    const rec = pool.find(item => item.id === recordId);
    if (!rec) return { ok: false, code: 'NOT_FOUND', error: 'Berkas sumber eskalasi tidak ditemukan.' };
    const recTenant = rec.tenantId || rec.wilayah || 'DPP_PUSAT';
    if (user.role !== 'superadmin' && recTenant !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak: Berkas bukan milik wilayah Anda.' };
    }

    const title = rec.judul || rec.perihal || rec.namaProgram || rec.nomorSurat || recordId;
    const smId = 'SMK-ESK-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    const noAgenda = (typeof State !== 'undefined' && typeof State.generateNextNomorAgenda === 'function')
      ? State.generateNextNomorAgenda('DPP_PUSAT')
      : ('AGD/ESK/' + recordId);
    const nowDate = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal() : '';
    const deadlineDefault = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function')
      ? State.formatTanggal(new Date(Date.now() + 3 * 86400000))
      : nowDate;

    const newSm = {
      id: smId,
      tenantId: 'DPP_PUSAT',
      noAgenda,
      asalSurat: `[ESKALASI ${recTenant}] ${title}`,
      noSuratAsli: rec.nomorSurat || rec.kodeProker || recordId,
      tglSurat: nowDate,
      tglTerima: nowDate,
      perihal: `Eskalasi ${entity.toUpperCase()}: ${title}`,
      ringkasan: alasan || `Permohonan atensi dan dukungan DPP Pusat atas berkas ${recordId} dari ${recTenant}.`,
      pdfFileUrl: '#',
      pdfFileId: '',
      statusDisposisi: 'PENDING_KETUA',
      drafRekomendasiSekretaris: `Mohon arahan Ketua Umum DPP atas eskalasi dari ${recTenant}.`,
      targetDivisi: entity === 'advokasi' ? ['hukum'] : ['dakwah'],
      tingkatUrgensi: entity === 'advokasi' ? 'DARURAT' : 'SEGERA',
      instruksiKetua: '',
      batasWaktu: deadlineDefault,
      catatanTambahan: `Sumber: ${entity}#${recordId}`,
      parafKetua: null,
      laporanPerDivisi: {},
      laporanTindakLanjut: '',
      createdAt: (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu() : ''
    };
    if (!Array.isArray(db.suratMasuk)) db.suratMasuk = [];
    db.suratMasuk.unshift(newSm);
    saveDb();
    if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
      State.logAudit('ESCALATE_TO_DPP', entity, recordId, { disposisi_id: smId, no_agenda: noAgenda, source_wilayah: recTenant });
    }
    return {
      ok: true,
      data: {
        disposisi_id: smId,
        surat_masuk_id: smId,
        no_agenda: noAgenda,
        target_wilayah: 'DPP_PUSAT',
        deep_link: `#disposisi?id=${encodeURIComponent(smId)}`,
        message: 'Berkas berhasil dieskalasi ke antrean Pimpinan DPP Pusat.'
      }
    };
  });

  register('getPublicAgendaRsvps', (payload = {}, session) => {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
    const db = getDb() || {};
    if (!Array.isArray(db.agendaRsvps)) db.agendaRsvps = [];
    if (db.agendaRsvps.length === 0) {
      const nowStr = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu() : '';
      db.agendaRsvps.push(
        {
          id: 'RSV-SEED-001',
          agendaId: 'CMS-002',
          agendaJudul: 'Kajian Kristologi Terbuka & Pembinaan Muallaf',
          wilayahId: 'DPP_PUSAT',
          nama: 'Hendra Wijaya',
          whatsapp: '6281290001122',
          confirmationCode: 'RSVP-2026-A101',
          statusKehadiran: 'TERDAFTAR',
          createdAt: nowStr
        },
        {
          id: 'RSV-SEED-002',
          agendaId: 'CMS-002',
          agendaJudul: 'Kajian Kristologi Terbuka & Pembinaan Muallaf',
          wilayahId: 'DPW_JABO',
          nama: 'Nadia Kartika',
          whatsapp: '6281390003344',
          confirmationCode: 'RSVP-2026-B204',
          statusKehadiran: 'TERDAFTAR',
          createdAt: nowStr
        }
      );
      saveDb();
    }
    const filterWilayah = isNationalExec(user) ? (payload.wilayah_id || '') : user.tenantId;
    const list = db.agendaRsvps
      .filter(r => !filterWilayah || !r.wilayahId || r.wilayahId === filterWilayah)
      .map(r => ({
        id: r.id,
        agenda_id: r.agendaId || 'AGENDA-UMUM',
        agenda_judul: r.agendaJudul || 'Agenda Dakwah APII',
        wilayah_id: r.wilayahId || 'DPP_PUSAT',
        nama: r.nama || '',
        whatsapp: r.whatsapp || '',
        confirmation_code: r.confirmationCode || '',
        status_kehadiran: r.statusKehadiran || 'TERDAFTAR',
        created_at: r.createdAt || ''
      }));
    return { ok: true, data: { rsvps: list, list } };
  });

  return {
    register,
    has,
    listActions,
    isDemoEnabled,
    getDb,
    saveDb,
    handle
  };
})();

if (typeof window !== 'undefined') {
  window.DemoBackend = DemoBackend;
}
