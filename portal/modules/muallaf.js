/**
 * SIAP APII Enterprise v3.2.0 - Module: Muallaf Care, Presensi Scan QR & Aset QR
 * Server adapters (Sheet_Muallaf, Sheet_Attendance, Sheet_Assets),
 * Repo loader registration, in-memory cache (UU PDP), and DemoBackend handlers.
 */
window.AppModules = window.AppModules || {};

const MuallafModule = (() => {
  const cache = {
    muallaf: [],
    attendance: [],
    assets: [],
    assetLoans: [],
    loadedTenant: null
  };

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function normalizeDate(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateDDMMYYYY === 'function') {
      return Adapters.normalizeDateDDMMYYYY(val);
    }
    return String(val).trim();
  }

  function normalizeDateTime(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateTimeDDMMYYYY === 'function') {
      return Adapters.normalizeDateTimeDDMMYYYY(val);
    }
    return String(val).trim();
  }

  function fromServerMuallaf(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      regNo: raw.reg_no || raw.regNo || '',
      namaAsli: raw.nama_asli || raw.namaAsli || '',
      namaHijrah: raw.nama_hijrah || raw.namaHijrah || '',
      tglSyahadat: normalizeDate(raw.tgl_syahadat || raw.tglSyahadat || ''),
      pembimbing: raw.pembimbing || '',
      sertifikatUrl: raw.sertifikat_url || raw.sertifikatUrl || '',
      statusZakat: raw.status_zakat || raw.statusZakat || 'MENUNGGU_PENYALURAN',
      nominalSantunan: Number(raw.nominal_santunan !== undefined ? raw.nominal_santunan : (raw.nominalSantunan !== undefined ? raw.nominalSantunan : 0)) || 0,
      createdAt: normalizeDateTime(raw.created_at || raw.createdAt || '')
    };
  }

  function toServerMuallaf(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      reg_no: rec.regNo || '',
      nama_asli: rec.namaAsli || '',
      nama_hijrah: rec.namaHijrah || '',
      tgl_syahadat: normalizeDate(rec.tglSyahadat || ''),
      pembimbing: rec.pembimbing || '',
      sertifikat_url: rec.sertifikatUrl || '',
      status_zakat: rec.statusZakat || 'MENUNGGU_PENYALURAN',
      nominal_santunan: Number(rec.nominalSantunan) || 0,
      created_at: normalizeDateTime(rec.createdAt || '')
    };
  }

  function fromServerAttendance(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      eventNama: raw.event_nama || raw.eventNama || '',
      tanggal: normalizeDate(raw.tanggal || ''),
      nia: raw.nia || '',
      namaAnggota: raw.nama_anggota || raw.namaAnggota || '',
      scanTimestamp: normalizeDateTime(raw.scan_timestamp || raw.scanTimestamp || ''),
      verifiedBy: raw.verified_by || raw.verifiedBy || ''
    };
  }

  function toServerAttendance(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      event_nama: rec.eventNama || '',
      tanggal: normalizeDate(rec.tanggal || ''),
      nia: rec.nia || '',
      nama_anggota: rec.namaAnggota || '',
      scan_timestamp: normalizeDateTime(rec.scanTimestamp || ''),
      verified_by: rec.verifiedBy || ''
    };
  }

  function fromServerAsset(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      kodeAset: raw.kode_aset || raw.kodeAset || '',
      namaBarang: raw.nama_barang || raw.namaBarang || '',
      kategori: raw.kategori || '',
      kondisi: raw.kondisi || '',
      lokasiSimpan: raw.lokasi_simpan || raw.lokasiSimpan || '',
      qrUrl: raw.qr_url || raw.qrUrl || '',
      createdAt: normalizeDateTime(raw.created_at || raw.createdAt || '')
    };
  }

  function toServerAsset(rec) {
    if (!rec || typeof rec !== 'object') return null;
    return {
      id: rec.id || '',
      wilayah_id: rec.tenantId || rec.wilayahId || 'DPP_PUSAT',
      kode_aset: rec.kodeAset || '',
      nama_barang: rec.namaBarang || '',
      kategori: rec.kategori || '',
      kondisi: rec.kondisi || '',
      lokasi_simpan: rec.lokasiSimpan || '',
      qr_url: rec.qrUrl || '',
      created_at: normalizeDateTime(rec.createdAt || '')
    };
  }

  function syncStateCache() {
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.patchDb === 'function') {
      State.patchDb({
        muallaf: cache.muallaf.slice(),
        attendance: cache.attendance.slice(),
        assets: cache.assets.slice(),
        assetLoans: cache.assetLoans.slice()
      });
    }
  }

  function applyMuallafResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.muallaf = rawList.map(fromServerMuallaf).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.muallaf;
  }

  function applyAttendanceResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.attendance = rawList.map(fromServerAttendance).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.attendance;
  }

  function applyAssetsResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.assets = rawList.map(fromServerAsset).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    syncStateCache();
    return cache.assets;
  }

  function upsertInList(list, item) {
    const idx = list.findIndex(x => x.id === item.id);
    if (idx >= 0) list[idx] = Object.assign({}, list[idx], item);
    else list.unshift(item);
  }

  function applyMutationResult(data) {
    if (!data || typeof data !== 'object') return;
    if (data.muallaf) {
      const adapted = fromServerMuallaf(data.muallaf);
      if (adapted) upsertInList(cache.muallaf, adapted);
    }
    if (data.attendance) {
      const adapted = fromServerAttendance(data.attendance);
      if (adapted) upsertInList(cache.attendance, adapted);
    }
    if (data.loan) {
      cache.assetLoans.unshift(data.loan);
    }
    syncStateCache();
  }

  function getMuallafList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.muallaf)) return db.muallaf.slice();
    }
    return cache.muallaf.slice();
  }

  function getAttendanceList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.attendance)) return db.attendance.slice();
    }
    return cache.attendance.slice();
  }

  function getAssetsList() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && Array.isArray(db.assets)) return db.assets.slice();
    }
    return cache.assets.slice();
  }

  function getProkerOptions() {
    if (typeof window !== 'undefined' && window.AppModules && window.AppModules.proker && typeof window.AppModules.proker.getProkerList === 'function') {
      return window.AppModules.proker.getProkerList();
    }
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      return (db && Array.isArray(db.proker)) ? db.proker : [];
    }
    return [];
  }

  function clearCache() {
    cache.muallaf = [];
    cache.attendance = [];
    cache.assets = [];
    cache.assetLoans = [];
    cache.loadedTenant = null;
  }

  function getDemoAuthorizedWilayah(session, requestedWilayah) {
    const user = session && session.user;
    if (!user) return 'DPP_PUSAT';
    const isNat = Boolean(user.isNationalExecutive) || user.role === 'superadmin';
    if (isNat) return requestedWilayah || user.tenantId || 'DPP_PUSAT';
    return user.tenantId || 'DPP_PUSAT';
  }

  function validateDemoRoles(session, allowedRoles, requiredDiv = null) {
    if (!session || !session.user) {
      return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid atau telah kedaluwarsa.' };
    }
    const role = session.user.role;
    if (role === 'pembina' || role === 'pengawas') {
      return { ok: false, code: 'READ_ONLY_ROLE', error: `Akses Ditolak: Peran "${role}" bersifat Read-Only dan dilarang melakukan mutasi data.` };
    }
    if (allowedRoles && !allowedRoles.includes(role)) {
      return { ok: false, code: 'FORBIDDEN_ROLE', error: `Akses Ditolak: Peran "${role}" tidak memiliki otoritas untuk aksi ini.` };
    }
    if (role === 'ketua_divisi' && requiredDiv && String(session.user.divisi || '').toLowerCase() !== requiredDiv) {
      return { ok: false, code: 'DIVISION_FORBIDDEN', error: `Hanya Ketua Divisi ${requiredDiv} yang berwenang melakukan tindakan ini.` };
    }
    return { ok: true };
  }

  function validateDemoTenant(session, recordWilayah) {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
    if (user.role === 'superadmin' || user.isNationalExecutive) return { ok: true };
    if (recordWilayah && recordWilayah !== user.tenantId) {
      return { ok: false, code: 'FORBIDDEN_TENANT', error: `Akses Tenant Ditolak: Data milik wilayah "${recordWilayah}".` };
    }
    return { ok: true };
  }

  function registerModuleAndDemoHandlers() {
    if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
      Repo.registerModule('muallaf', {
        loaders: [
          {
            action: 'getMuallafList',
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyMuallafResponse(data, ctx && ctx.tenant)
          },
          {
            action: 'getAttendanceList',
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyAttendanceResponse(data, ctx && ctx.tenant)
          },
          {
            action: 'getAssetsList',
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyAssetsResponse(data, ctx && ctx.tenant)
          }
        ],
        adapters: {
          fromServerMuallaf,
          toServerMuallaf,
          fromServerAttendance,
          toServerAttendance,
          fromServerAsset,
          toServerAsset
        }
      });
    }

    if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
      DemoBackend.register('getMuallafList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        const db = ctx.getDb() || { muallaf: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const list = (db.muallaf || [])
          .filter(m => target === 'ALL' || !m.tenantId || m.tenantId === target)
          .map(toServerMuallaf);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('saveMuallaf', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'ketua_divisi'], 'dakwah');
        if (!guard.ok) return guard;

        const src = (payload && payload.muallaf) ? payload.muallaf : (payload || {});
        const namaAsli = src.nama_asli || src.namaAsli;
        const namaHijrah = src.nama_hijrah || src.namaHijrah || '-';
        if (!namaAsli) {
          return { ok: false, code: 'VALIDATION', error: 'Nama asli muallaf wajib diisi.' };
        }

        const db = ctx.getDb() || { muallaf: [], kas: { transactions: [] } };
        if (!Array.isArray(db.muallaf)) db.muallaf = [];
        const wilayahId = getDemoAuthorizedWilayah(session, src.wilayah_id);
        const now = new Date();
        const tglStr = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function')
          ? State.formatTanggal(now)
          : normalizeDate(now);
        const waktuStr = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function')
          ? State.formatWaktu(now)
          : normalizeDateTime(now);

        const newReg = `APII-SYH-${now.getFullYear()}-${String(db.muallaf.length + 47).padStart(4, '0')}`;
        const newId = 'MLF-' + Math.random().toString(36).substring(2, 7).toUpperCase();
        const nominalZakat = Math.max(0, Number(src.nominal_zakat || src.nominalSantunan) || 0);

        const newMlf = {
          id: newId,
          tenantId: wilayahId,
          regNo: newReg,
          namaAsli,
          namaHijrah,
          tglSyahadat: src.tgl_syahadat || tglStr,
          tempatSyahadat: 'Sekretariat APII',
          pembimbing: src.pembimbing || session.user.fullName || session.user.username,
          saksi1: 'Ust. Dani Ramadhan, M.Ag.',
          saksi2: 'Bendahara APII',
          sertifikatUrl: src.sertifikat_url || '#',
          statusZakat: nominalZakat > 0 ? 'DRAFT_BKK_ZAKAT' : 'TANPA_SANTUNAN',
          nominalSantunan: nominalZakat,
          createdAt: waktuStr
        };
        db.muallaf.unshift(newMlf);

        let zakatDraft = null;
        if (nominalZakat > 0 && db.kas && Array.isArray(db.kas.transactions)) {
          const noBkk = 'BKK-ZKT-' + String(db.kas.transactions.length + 101).padStart(4, '0');
          const settings = (typeof State !== 'undefined' && typeof State.getTenantSettings === 'function')
            ? State.getTenantSettings(wilayahId)
            : { plafonKasTunai: 2000000 };
          const limit = Number(settings.plafonKasTunai) || 2000000;
          const trx = {
            id: 'TRX-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
            tenantId: wilayahId,
            tanggal: tglStr,
            tipe: 'KELUAR',
            kantongSyariah: 'ZAKAT',
            kategori: 'Ashnaf Muallaf',
            nominal: nominalZakat,
            noVoucher: noBkk,
            noKwitansi: 'PENDING',
            keterangan: `Santunan Awal Muallaf Baru: ${namaHijrah} (${newReg})`,
            pihakTerkait: namaHijrah,
            metode: nominalZakat > limit ? 'TRANSFER_BANK' : 'TUNAI',
            statusApproval: 'DRAFT',
            verifiedBendaharaBy: null,
            approvedKetuaBy: null,
            buktiUrl: '#',
            linkType: 'MUALLAF',
            linkId: newId
          };
          db.kas.transactions.unshift(trx);
          zakatDraft = {
            id: trx.id,
            wilayah_id: wilayahId,
            no_voucher: noBkk,
            tipe: 'KELUAR',
            kantong_syariah: 'ZAKAT',
            nominal: nominalZakat,
            status_approval: 'DRAFT'
          };
        }

        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('RECORD_MUALLAF', 'Muallaf', newMlf.id, { reg: newReg, nama: namaHijrah, nominalSantunan: nominalZakat });
        }
        return {
          ok: true,
          data: {
            muallaf: toServerMuallaf(newMlf),
            zakat_draft: zakatDraft,
            message: 'Data muallaf binaan berhasil diterbitkan.'
          }
        };
      });

      DemoBackend.register('updateMuallafProgress', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'ketua_divisi'], 'dakwah');
        if (!guard.ok) return guard;
        const targetId = payload.id || payload.reg_no;
        if (!targetId) return { ok: false, code: 'VALIDATION', error: 'ID atau nomor registrasi muallaf wajib disertakan.' };

        const db = ctx.getDb() || { muallaf: [] };
        const mlf = (db.muallaf || []).find(m => m.id === targetId || m.regNo === targetId);
        if (!mlf) return { ok: false, code: 'NOT_FOUND', error: 'Data muallaf tidak ditemukan.' };
        const tGuard = validateDemoTenant(session, mlf.tenantId);
        if (!tGuard.ok) return tGuard;

        if (payload.status_zakat !== undefined) mlf.statusZakat = payload.status_zakat;
        if (payload.pembimbing !== undefined) mlf.pembimbing = payload.pembimbing;
        if (payload.sertifikat_url !== undefined) mlf.sertifikatUrl = payload.sertifikat_url;
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('UPDATE_MUALLAF_PROGRESS', 'Muallaf', mlf.regNo, { status_zakat: mlf.statusZakat });
        }
        return {
          ok: true,
          data: {
            muallaf: toServerMuallaf(mlf),
            message: 'Progres pembinaan muallaf berhasil diperbarui.'
          }
        };
      });

      DemoBackend.register('getAttendanceList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        const db = ctx.getDb() || { attendance: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const list = (db.attendance || [])
          .filter(att => target === 'ALL' || !att.tenantId || att.tenantId === target)
          .map(toServerAttendance);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('recordEventAttendance', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
        if (!guard.ok) return guard;
        const src = (payload && payload.attendance) ? payload.attendance : (payload || {});
        const niaInput = String(src.nia || '').trim();
        if (!niaInput) return { ok: false, code: 'VALIDATION', error: 'NIA anggota wajib diisi.' };

        const db = ctx.getDb() || { attendance: [], anggota: [] };
        if (!Array.isArray(db.attendance)) db.attendance = [];
        const anggota = (db.anggota || []).find(a => a.nia && a.nia.toLowerCase() === niaInput.toLowerCase());
        const isValidKta = Boolean(anggota && anggota.status === 'APPROVED');
        const namaAnggota = anggota ? anggota.namaLengkap : (src.nama_anggota || niaInput);
        const niaVal = anggota ? anggota.nia : niaInput;
        const wilayahId = getDemoAuthorizedWilayah(session, src.wilayah_id);

        const now = new Date();
        const newAtt = {
          id: 'ATT-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
          tenantId: wilayahId,
          eventNama: src.event_nama || 'Kajian Nasional APII',
          tanggal: (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal(now) : normalizeDate(now),
          nia: niaVal,
          namaAnggota,
          scanTimestamp: (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') ? State.formatWaktu(now) : normalizeDateTime(now),
          verifiedBy: `${session.user.fullName || session.user.username} (Presensi QR)`
        };
        db.attendance.unshift(newAtt);
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('RECORD_ATTENDANCE', 'Attendance', newAtt.id, { nia: niaVal, event: newAtt.eventNama });
        }
        return {
          ok: true,
          data: {
            attendance: toServerAttendance(newAtt),
            is_valid_kta: isValidKta,
            message: `Presensi digital berhasil dicatat: ${namaAnggota} (${niaVal})`
          }
        };
      });

      DemoBackend.register('getAssetsList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        const db = ctx.getDb() || { assets: [] };
        const target = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const list = (db.assets || [])
          .filter(ast => target === 'ALL' || !ast.tenantId || ast.tenantId === target)
          .map(toServerAsset);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('saveAssetLoan', (payload = {}, session, ctx) => {
        const guard = validateDemoRoles(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
        if (!guard.ok) return guard;
        if (!payload.aset_id) return { ok: false, code: 'VALIDATION', error: 'ID aset wajib diisi.' };

        const db = ctx.getDb() || { assetLoans: [] };
        if (!Array.isArray(db.assetLoans)) db.assetLoans = [];
        const wilayahId = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const now = new Date();
        const tglPinjam = payload.tgl_pinjam || ((typeof State !== 'undefined' && typeof State.formatTanggal === 'function') ? State.formatTanggal(now) : normalizeDate(now));
        const newLoan = {
          id: 'LOAN-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
          tenantId: wilayahId,
          asetId: payload.aset_id,
          divisiPeminjam: payload.divisi_peminjam || session.user.divisi || 'dakwah',
          penanggungJawab: payload.penanggung_jawab || session.user.fullName || session.user.username,
          tglPinjam,
          tglKembaliRencana: payload.tgl_kembali_rencana || '',
          tglKembaliAktual: '',
          status: 'DIPINJAM'
        };
        db.assetLoans.unshift(newLoan);
        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('SAVE_ASSET_LOAN', 'AssetLoan', newLoan.id, { aset_id: payload.aset_id });
        }
        return {
          ok: true,
          data: {
            loan: {
              id: newLoan.id,
              wilayah_id: wilayahId,
              aset_id: newLoan.asetId,
              divisi_peminjam: newLoan.divisiPeminjam,
              penanggung_jawab: newLoan.penanggungJawab,
              tgl_pinjam: newLoan.tglPinjam,
              tgl_kembali_rencana: newLoan.tglKembaliRencana,
              tgl_kembali_aktual: '',
              status: 'DIPINJAM'
            },
            message: 'Peminjaman logistik dakwah berhasil dicatat.'
          }
        };
      });
    }
  }

  registerModuleAndDemoHandlers();

  return {
    fromServerMuallaf,
    toServerMuallaf,
    fromServerAttendance,
    toServerAttendance,
    fromServerAsset,
    toServerAsset,
    applyMuallafResponse,
    applyAttendanceResponse,
    applyAssetsResponse,
    applyMutationResult,
    getMuallafList,
    getAttendanceList,
    getAssetsList,
    getProkerOptions,
    clearCache
  };
})();

if (typeof window !== 'undefined') {
  window.AppModules.muallaf = MuallafModule;
  window.MuallafModule = MuallafModule;
}
