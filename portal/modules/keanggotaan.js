/**
 * SIAP APII Enterprise v3.2.0 - Module: Keanggotaan Nasional & KTA CR80
 * Server adapters (Sheet_Pendaftar & Sheet_KTA_Nasional), Repo loader registration,
 * in-memory cache (UU PDP compliant), and DemoBackend handlers.
 */
window.AppModules = window.AppModules || {};

const KeanggotaanModule = (() => {
  const cache = {
    pendaftar: [],
    kta: [],
    anggota: [],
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

  function maskNikSafe(nik) {
    if (typeof State !== 'undefined' && typeof State.maskNik === 'function') {
      return State.maskNik(nik);
    }
    const clean = String(nik || '').replace(/\s+/g, '').trim();
    if (!clean) return '-';
    if (clean.length <= 4) return '*'.repeat(clean.length);
    if (clean.length <= 8) {
      return clean.slice(0, 2) + '*'.repeat(clean.length - 4) + clean.slice(-2);
    }
    const midLen = Math.max(4, clean.length - 8);
    return clean.slice(0, 4) + '*'.repeat(midLen) + clean.slice(-4);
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
    if (/^[A-Za-z0-9_-]{6,}$/.test(raw)) return raw;
    return '';
  }

  function parseLicenseLevel(raw) {
    if (typeof raw === 'number' && [1, 2, 3].includes(raw)) return raw;
    const str = String(raw || '').trim();
    if (!str) return 1;
    const direct = Number(str);
    if ([1, 2, 3].includes(direct)) return direct;
    const match = str.match(/tingkat\s*([123])/i) || str.match(/\b([123])\b/);
    return match ? Number(match[1]) : 1;
  }

  function formatLicenseServerLabel(levelOrLabel) {
    const level = parseLicenseLevel(levelOrLabel);
    if (level === 3) return 'Tingkat 3 (Dewan Pakar Senior)';
    if (level === 2) return 'Tingkat 2 (Dai Madya)';
    return 'Tingkat 1 (Dai Muda)';
  }

  function resolveWilayahName(tenantId) {
    const code = String(tenantId || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
    let pool = [];
    if (typeof State !== 'undefined' && typeof State.getWilayahList === 'function') {
      pool = State.getWilayahList();
    } else if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) {
      pool = CONFIG.TENANTS;
    }
    const found = pool.find(w => w.code === code || w.id === code);
    if (found && found.name) return found.name;
    if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) {
      const cfgFound = CONFIG.TENANTS.find(w => w.code === code);
      if (cfgFound && cfgFound.name) return cfgFound.name;
    }
    return code === 'DPP_PUSAT' ? 'DPP Pusat (Nasional)' : code.replace(/^DPW_/, 'DPW ');
  }

  function resolveDivisionSkill(divisiKode) {
    const code = String(divisiKode || '').trim().toLowerCase();
    if (!code) return '-';
    if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DIVISIONS)) {
      const div = CONFIG.DIVISIONS.find(d => d.code === code);
      if (div) return div.name;
    }
    return 'Divisi ' + code.toUpperCase();
  }

  function getMonogramAvatar(name, role = 'anggota_divisi') {
    if (typeof State !== 'undefined' && typeof State.createMonogramAvatar === 'function') {
      return State.createMonogramAvatar(name, role);
    }
    return '';
  }

  function isSafeDisplayImage(url) {
    const raw = String(url || '').trim();
    if (!raw || raw === '#') return false;
    if (raw.includes('unsplash.com') || raw.includes('dummyimage.com')) return false;
    return raw.startsWith('data:image/') || raw.startsWith('./') || raw.startsWith('blob:');
  }

  function fromServerPendaftar(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPW_JABO';
    const nama = raw.nama || raw.nama_lengkap || raw.namaLengkap || '';
    const ktpUrl = raw.ktp_watermark_url || raw.ktpWatermarkUrl || '';
    const pasfotoUrl = raw.pasfoto_url || raw.pasfotoUrl || raw.fotoUrl || '';
    const divisiMinat = raw.divisi_minat || raw.divisiMinat || '';
    const rawNik = raw.nik_masked || raw.nikMasked || raw.nik || '';
    const maskedNik = rawNik ? maskNikSafe(rawNik) : '-';

    return {
      id: raw.id || '',
      tenantId,
      wilayahId: tenantId,
      wilayah: raw.wilayah || resolveWilayahName(tenantId),
      nik: maskedNik,
      nikMasked: maskedNik,
      namaLengkap: nama,
      tempatLahir: raw.tempat_lahir || raw.tempatLahir || '',
      tglLahir: normalizeDate(raw.tgl_lahir || raw.tglLahir || ''),
      gender: raw.gender || '',
      alamat: raw.alamat || '',
      kota: raw.kota || raw.alamat || '',
      telepon: raw.no_wa || raw.noWa || raw.telepon || '',
      noWa: raw.no_wa || raw.noWa || raw.telepon || '',
      email: raw.email || '',
      divisiMinat,
      keahlian: raw.keahlian || resolveDivisionSkill(divisiMinat),
      ktpWatermarkUrl: ktpUrl,
      ktpFileId: raw.ktp_file_id || raw.ktpFileId || extractDriveFileId(ktpUrl),
      pasfotoUrl,
      pasfotoFileId: raw.pasfoto_file_id || raw.pasfotoFileId || extractDriveFileId(pasfotoUrl),
      fotoUrl: isSafeDisplayImage(pasfotoUrl) ? pasfotoUrl : getMonogramAvatar(nama),
      status: raw.status || 'MENUNGGU_VERIFIKASI',
      verifiedSekretarisAt: normalizeDateTime(raw.verified_sekretaris_at || raw.verifiedSekretarisAt || ''),
      approvedKetuaAt: normalizeDateTime(raw.approved_ketua_at || raw.approvedKetuaAt || ''),
      nia: raw.nia_assigned || raw.niaAssigned || raw.nia || '',
      tingkatLisensi: parseLicenseLevel(raw.tingkat_lisensi || raw.tingkatLisensi || 1),
      kodeEtikVersi: raw.kode_etik_versi || raw.kodeEtikVersi || 'Kode Etik APII v2026 (5 Butir)'
    };
  }

  function fromServerKta(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const tenantId = raw.wilayah_id || raw.wilayahId || raw.tenantId || 'DPP_PUSAT';
    const namaLengkap = raw.nama_lengkap || raw.namaLengkap || raw.nama || '';
    const driveUrl = raw.kta_drive_url || raw.ktaDriveUrl || '';
    const isActive = (typeof Adapters !== 'undefined' && typeof Adapters.toBoolean === 'function')
      ? Adapters.toBoolean(raw.is_active !== undefined ? raw.is_active : raw.isActive, true)
      : (raw.is_active !== false && raw.is_active !== 'FALSE');

    return {
      id: raw.pendaftar_id || raw.pendaftarId || raw.nia || '',
      pendaftarId: raw.pendaftar_id || raw.pendaftarId || '',
      nia: raw.nia || '',
      tenantId,
      wilayahId: tenantId,
      wilayah: raw.wilayah || resolveWilayahName(tenantId),
      namaLengkap,
      tingkatLisensi: parseLicenseLevel(raw.tingkat_lisensi || raw.tingkatLisensi || 1),
      tingkatLisensiLabel: raw.tingkat_lisensi || raw.tingkatLisensi || formatLicenseServerLabel(1),
      tglTerbit: normalizeDate(raw.tgl_terbit || raw.tglTerbit || ''),
      tglKedaluwarsa: normalizeDate(raw.tgl_kedaluwarsa || raw.tglKedaluwarsa || ''),
      kodeEtikVersi: raw.kode_etik_versi || raw.kodeEtikVersi || 'Kode Etik APII v2026 (5 Butir)',
      ktaDriveUrl: driveUrl,
      ktaFileId: raw.kta_file_id || raw.ktaFileId || extractDriveFileId(driveUrl),
      qrVerifyUrl: raw.qr_verify_url || raw.qrVerifyUrl || '',
      isActive,
      status: isActive ? 'APPROVED' : 'INACTIVE',
      fotoUrl: getMonogramAvatar(namaLengkap)
    };
  }

  function toServerPendaftar(rec) {
    if (!rec || typeof rec !== 'object') return null;
    const tenantId = rec.tenantId || rec.wilayahId || 'DPW_JABO';
    const ktpUrl = rec.ktpWatermarkUrl || rec.ktp_watermark_url || '';
    const pasfotoUrl = rec.pasfotoUrl || rec.pasfoto_url || rec.fotoUrl || '';
    return {
      id: rec.id || '',
      wilayah_id: tenantId,
      nik_masked: maskNikSafe(rec.nik || rec.nikMasked || ''),
      nama: rec.namaLengkap || rec.nama || '',
      tempat_lahir: rec.tempatLahir || '',
      tgl_lahir: normalizeDate(rec.tglLahir || ''),
      gender: rec.gender || 'Laki-laki',
      alamat: rec.alamat || rec.kota || '',
      no_wa: rec.telepon || rec.noWa || '',
      email: rec.email || '',
      divisi_minat: rec.divisiMinat || '',
      keahlian: rec.keahlian || '',
      ktp_watermark_url: ktpUrl,
      ktp_file_id: rec.ktpFileId || extractDriveFileId(ktpUrl),
      pasfoto_url: pasfotoUrl,
      pasfoto_file_id: rec.pasfotoFileId || extractDriveFileId(pasfotoUrl),
      status: rec.status || 'MENUNGGU_VERIFIKASI',
      verified_sekretaris_at: normalizeDateTime(rec.verifiedSekretarisAt || ''),
      approved_ketua_at: normalizeDateTime(rec.approvedKetuaAt || ''),
      nia_assigned: rec.nia && rec.nia !== 'MENUNGGU_PENGESAHAN' ? rec.nia : ''
    };
  }

  function toServerKta(rec) {
    if (!rec || typeof rec !== 'object') return null;
    const tenantId = rec.tenantId || rec.wilayahId || 'DPP_PUSAT';
    const nia = rec.nia || '';
    const driveUrl = rec.ktaDriveUrl || rec.kta_drive_url || '';
    return {
      nia,
      wilayah_id: tenantId,
      pendaftar_id: rec.pendaftarId || rec.id || '',
      nama_lengkap: rec.namaLengkap || rec.nama || '',
      tingkat_lisensi: formatLicenseServerLabel(rec.tingkatLisensi),
      tgl_terbit: normalizeDate(rec.tglTerbit || ''),
      tgl_kedaluwarsa: normalizeDate(rec.tglKedaluwarsa || ''),
      kode_etik_versi: rec.kodeEtikVersi || 'Kode Etik APII v2026 (5 Butir)',
      kta_drive_url: driveUrl,
      kta_file_id: rec.ktaFileId || extractDriveFileId(driveUrl),
      qr_verify_url: rec.qrVerifyUrl || `#/verifikasi?token=${encodeURIComponent(nia || rec.id)}`,
      is_active: rec.isActive !== false
    };
  }

  function mergeAnggotaRecords(pendaftarList, ktaList) {
    const ktaByPendaftar = new Map();
    const ktaByNia = new Map();

    (Array.isArray(ktaList) ? ktaList : []).forEach((k) => {
      if (!k) return;
      if (k.pendaftarId) ktaByPendaftar.set(k.pendaftarId, k);
      if (k.nia) ktaByNia.set(k.nia, k);
    });

    const consumedKtaNias = new Set();
    const merged = [];

    (Array.isArray(pendaftarList) ? pendaftarList : []).forEach((p) => {
      if (!p) return;
      const kta = ktaByPendaftar.get(p.id) || (p.nia ? ktaByNia.get(p.nia) : null);
      if (kta) {
        if (kta.nia) consumedKtaNias.add(kta.nia);
        merged.push(Object.assign({}, p, {
          nia: kta.nia || p.nia,
          tingkatLisensi: kta.tingkatLisensi || p.tingkatLisensi || 1,
          tingkatLisensiLabel: kta.tingkatLisensiLabel || formatLicenseServerLabel(p.tingkatLisensi),
          tglTerbit: kta.tglTerbit || p.tglTerbit || '',
          tglKedaluwarsa: kta.tglKedaluwarsa || p.tglKedaluwarsa || '',
          kodeEtikVersi: kta.kodeEtikVersi || p.kodeEtikVersi,
          ktaDriveUrl: kta.ktaDriveUrl || '',
          ktaFileId: kta.ktaFileId || '',
          qrVerifyUrl: kta.qrVerifyUrl || '',
          isActive: kta.isActive !== false,
          status: p.status === 'REJECTED' ? 'REJECTED' : (kta.isActive === false ? 'INACTIVE' : 'APPROVED')
        }));
      } else {
        merged.push(Object.assign({}, p));
      }
    });

    (Array.isArray(ktaList) ? ktaList : []).forEach((k) => {
      if (!k || (k.nia && consumedKtaNias.has(k.nia))) return;
      merged.push(Object.assign({
        nik: '-',
        nikMasked: '-',
        kota: k.wilayah,
        keahlian: '-',
        telepon: '-',
        noWa: '-',
        ktpWatermarkUrl: '',
        ktpFileId: '',
        pasfotoUrl: '',
        pasfotoFileId: ''
      }, k));
    });

    return merged;
  }

  function syncStateCache() {
    cache.anggota = mergeAnggotaRecords(cache.pendaftar, cache.kta);
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.patchDb === 'function') {
      State.patchDb({ anggota: cache.anggota });
    }
    return cache.anggota;
  }

  function applyPendaftarResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.pendaftar = rawList.map(fromServerPendaftar).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    return syncStateCache();
  }

  function applyKtaResponse(data, tenant) {
    const rawList = (data && Array.isArray(data.list)) ? data.list : (Array.isArray(data) ? data : []);
    cache.kta = rawList.map(fromServerKta).filter(Boolean);
    if (tenant) cache.loadedTenant = tenant;
    return syncStateCache();
  }

  function upsertInList(list, item, matchFn) {
    const idx = list.findIndex(matchFn);
    if (idx >= 0) {
      list[idx] = Object.assign({}, list[idx], item);
    } else {
      list.unshift(item);
    }
  }

  function applyMutationResult(data) {
    if (!data || typeof data !== 'object') return cache.anggota;
    if (data.pendaftar) {
      const adaptedPend = fromServerPendaftar(data.pendaftar);
      if (adaptedPend) {
        upsertInList(cache.pendaftar, adaptedPend, p => p.id === adaptedPend.id);
      }
    }
    if (data.kta) {
      const adaptedKta = fromServerKta(data.kta);
      if (adaptedKta) {
        upsertInList(
          cache.kta,
          adaptedKta,
          k => (adaptedKta.nia && k.nia === adaptedKta.nia) || (adaptedKta.pendaftarId && k.pendaftarId === adaptedKta.pendaftarId)
        );
      }
    }
    return syncStateCache();
  }

  function getAnggotaList() {
    if (isDemoMode()) {
      const db = typeof State !== 'undefined' && typeof State.getDb === 'function' ? State.getDb() : null;
      if (db && Array.isArray(db.anggota)) {
        return db.anggota.map((item) => {
          if (cache.anggota.length > 0) {
            const cached = cache.anggota.find(c => c.id === item.id || (item.nia && c.nia === item.nia));
            if (cached) {
              return Object.assign({}, cached, item, {
                nik: maskNikSafe(item.nik || cached.nik)
              });
            }
          }
          return Object.assign({}, item, {
            nik: maskNikSafe(item.nik || item.nikMasked || ''),
            wilayah: item.wilayah || resolveWilayahName(item.tenantId || item.wilayahId),
            ktpFileId: item.ktpFileId || extractDriveFileId(item.ktpWatermarkUrl),
            pasfotoFileId: item.pasfotoFileId || extractDriveFileId(item.pasfotoUrl || item.fotoUrl)
          });
        });
      }
    }
    return cache.anggota.slice();
  }

  function getById(anggotaId) {
    const id = String(anggotaId || '').trim();
    if (!id) return null;
    return getAnggotaList().find(a => a.id === id || a.nia === id) || null;
  }

  function clearCache() {
    cache.pendaftar = [];
    cache.kta = [];
    cache.anggota = [];
    cache.loadedTenant = null;
  }

  function getDemoAuthorizedWilayah(session, requestedWilayah) {
    const user = session && session.user;
    if (!user) return 'DPP_PUSAT';
    const isNat = Boolean(user.isNationalExecutive) || user.role === 'superadmin';
    if (isNat) {
      return requestedWilayah || user.tenantId || 'DPP_PUSAT';
    }
    return user.tenantId || 'DPP_PUSAT';
  }

  function validateDemoSessionAndRole(session, allowedRoles) {
    if (!session || !session.user) {
      return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid atau telah kedaluwarsa.' };
    }
    const role = session.user.role;
    if (allowedRoles) {
      if (role === 'pembina' || role === 'pengawas') {
        return {
          ok: false,
          code: 'READ_ONLY_ROLE',
          error: `Akses Ditolak: Peran "${role}" bersifat Read-Only dan dilarang melakukan mutasi data.`
        };
      }
      if (!allowedRoles.includes(role)) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          error: `Akses Ditolak: Peran "${role}" tidak memiliki otoritas untuk aksi ini.`
        };
      }
    }
    return { ok: true };
  }

  function validateDemoTenant(session, recordWilayahId) {
    const user = session && session.user;
    if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
    if (user.role === 'superadmin' || user.isNationalExecutive) {
      return { ok: true };
    }
    if (recordWilayahId && recordWilayahId !== user.tenantId) {
      return {
        ok: false,
        code: 'FORBIDDEN_TENANT',
        error: `Akses Tenant Ditolak: Anda tidak memiliki hak akses terhadap data wilayah "${recordWilayahId}".`
      };
    }
    return { ok: true };
  }

  function isMemberOwnedByUser(rec, user) {
    if (!rec || !user) return false;
    const uEmail = String(user.email || '').trim().toLowerCase();
    const rEmail = String(rec.email || '').trim().toLowerCase();
    if (uEmail && rEmail && uEmail === rEmail) return true;
    const uPhone = String(user.phone || '').replace(/\D/g, '');
    const rPhone = String(rec.telepon || rec.noWa || '').replace(/\D/g, '');
    if (uPhone && rPhone && uPhone === rPhone) return true;
    const uName = String(user.fullName || '').trim().toLowerCase();
    const rName = String(rec.namaLengkap || rec.nama || '').trim().toLowerCase();
    if (uName && rName && uName === rName) return true;
    return false;
  }

  function getPublicKtaGate(scope) {
    let status = 'BUKA';
    let message = '';
    if (typeof State !== 'undefined') {
      if (typeof State.getPublicControls === 'function') {
        const ctrl = State.getPublicControls(scope) || {};
        status = ctrl.ktaStatus || ctrl.kta_status || ctrl.PUBLIC_KTA_STATUS || status;
        message = ctrl.ktaMessage || ctrl.kta_message || ctrl.PUBLIC_KTA_MESSAGE || message;
      } else if (typeof State.getDb === 'function') {
        const db = State.getDb() || {};
        const s = db.settings || {};
        const ctrl = s.publicControls || {};
        status = ctrl.ktaStatus || ctrl.kta_status || ctrl.PUBLIC_KTA_STATUS || s.PUBLIC_KTA_STATUS || status;
        message = ctrl.ktaMessage || ctrl.kta_message || ctrl.PUBLIC_KTA_MESSAGE || s.PUBLIC_KTA_MESSAGE || message;
      }
    }
    const normStatus = String(status || 'BUKA').trim().toUpperCase();
    const cleanMsg = String(message || '').trim();
    if (normStatus === 'PENDING') {
      return {
        ok: false,
        code: 'REGISTRATION_PENDING',
        status: 'PENDING',
        error: cleanMsg || 'Pendaftaran KTA sedang ditunda sementara.'
      };
    }
    if (normStatus === 'TUTUP') {
      return {
        ok: false,
        code: 'REGISTRATION_CLOSED',
        status: 'TUTUP',
        error: cleanMsg || 'Pendaftaran KTA saat ini ditutup.'
      };
    }
    return { ok: true, status: 'BUKA' };
  }

  function registerModuleAndDemoHandlers() {
    if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
      Repo.registerModule('keanggotaan', {
        loaders: [
          {
            action: 'getPendaftarList',
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyPendaftarResponse(data, ctx && ctx.tenant)
          },
          {
            action: 'getKtaList',
            payload: ({ tenant, session }) => {
              const user = session && session.user;
              if (user && user.isNationalExecutive && (!tenant || tenant === 'DPP_PUSAT')) {
                return { wilayah_id: 'ALL' };
              }
              return { wilayah_id: tenant || 'DPP_PUSAT' };
            },
            apply: (data, _db, ctx) => applyKtaResponse(data, ctx && ctx.tenant)
          }
        ],
        adapters: {
          fromServerPendaftar,
          fromServerKta,
          toServerPendaftar,
          toServerKta,
          mergeAnggotaRecords
        }
      });
    }

    if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
      DemoBackend.register('registerMember', (payload = {}, _session, ctx) => {
        const gate = getPublicKtaGate(payload.wilayah_id || 'DPP_PUSAT');
        if (!gate.ok) return gate;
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
        const db = (ctx && typeof ctx.getDb === 'function' ? ctx.getDb() : (typeof State !== 'undefined' && State.getDb ? State.getDb() : null)) || {};
        if (!Array.isArray(db.anggota)) db.anggota = [];
        const masked = maskNikSafe(nik);
        const dup = db.anggota.some(a => a.nikRaw === nik || a.nik === masked);
        if (dup) {
          return { ok: false, code: 'VALIDATION', error: 'NIK sudah terdaftar sebelumnya.' };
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
          fotoUrl: getMonogramAvatar(nama, 'anggota_divisi'),
          ktpWatermarkUrl: payload.ktp_watermark_url || '#',
          pdpConsentAccepted: true,
          pdpConsentVersion: 'v1.0',
          pdpConsentAt: nowStr,
          kodeEtikVersi: 'APII-ETIK-2026-V1'
        };
        db.anggota.unshift(rec);
        if (ctx && typeof ctx.saveDb === 'function') ctx.saveDb();
        else if (typeof State !== 'undefined' && typeof State.saveDatabase === 'function') State.saveDatabase();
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
            message: 'Pendaftaran kader berhasil dikirim.'
          }
        };
      });

      DemoBackend.register('getPendaftarList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        if (!['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi'].includes(session.user.role)) {
          return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang membaca data pendaftar.' };
        }
        const db = ctx.getDb() || { anggota: [] };
        const targetWilayah = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        const all = Array.isArray(db.anggota) ? db.anggota : [];
        let matched = all.filter(a => targetWilayah === 'ALL' || String(a.tenantId || 'DPP_PUSAT') === targetWilayah);
        if (session && session.user && session.user.role === 'anggota_divisi') {
          matched = matched.filter(candidate => isMemberOwnedByUser(candidate, session.user));
        }
        return { ok: true, data: { list: matched.map(toServerPendaftar) } };
      });

      DemoBackend.register('getKtaList', (payload = {}, session, ctx) => {
        if (!session || !session.user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak valid.' };
        if (!['superadmin', 'ketua', 'sekretaris', 'pembina', 'anggota_divisi'].includes(session.user.role)) {
          return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang membaca data KTA.' };
        }
        const db = ctx.getDb() || { anggota: [] };
        const targetWilayah = getDemoAuthorizedWilayah(session, payload.wilayah_id);
        let records = (db.anggota || [])
          .filter(a => a.status === 'APPROVED' && (targetWilayah === 'ALL' || String(a.tenantId || 'DPP_PUSAT') === targetWilayah));
        if (session.user.role === 'anggota_divisi') records = records.filter(a => isMemberOwnedByUser(a, session.user));
        const list = records
          .map(toServerKta);
        return { ok: true, data: { list } };
      });

      DemoBackend.register('verifyPendaftarSekretaris', (payload = {}, session, ctx) => {
        const roleCheck = validateDemoSessionAndRole(session, ['superadmin', 'sekretaris']);
        if (!roleCheck.ok) return roleCheck;

        const targetId = payload.pendaftar_id || payload.id;
        if (!targetId) {
          return { ok: false, code: 'VALIDATION', error: 'ID pendaftar wajib disertakan.' };
        }

        const db = ctx.getDb() || { anggota: [] };
        const anggota = (db.anggota || []).find(a => a.id === targetId);
        if (!anggota) {
          return { ok: false, code: 'NOT_FOUND', error: 'Data pendaftar tidak ditemukan.' };
        }

        const tenantCheck = validateDemoTenant(session, anggota.tenantId);
        if (!tenantCheck.ok) return tenantCheck;

        const isLolos = payload.is_lolos !== false;
        anggota.status = isLolos ? 'VERIFIED_SEKRETARIS' : 'REJECTED';
        anggota.verifiedSekretarisAt = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function')
          ? State.formatWaktu(new Date())
          : normalizeDateTime(new Date());

        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('VERIFY_KTA_SEKRETARIS', 'KTA', targetId, { nama: anggota.namaLengkap, status: anggota.status });
        }

        return {
          ok: true,
          data: {
            pendaftar: toServerPendaftar(anggota),
            message: isLolos
              ? 'Berkas pendaftar lolos verifikasi Sekretaris, diajukan ke Ketua.'
              : 'Berkas pendaftar ditolak oleh Sekretaris.'
          }
        };
      });

      DemoBackend.register('approveAnggotaKetua', (payload = {}, session, ctx) => {
        const roleCheck = validateDemoSessionAndRole(session, ['superadmin', 'ketua']);
        if (!roleCheck.ok) return roleCheck;

        const targetId = payload.pendaftar_id || payload.id;
        if (!targetId) {
          return { ok: false, code: 'VALIDATION', error: 'ID pendaftar wajib disertakan.' };
        }

        const db = ctx.getDb() || { anggota: [] };
        const anggota = (db.anggota || []).find(a => a.id === targetId);
        if (!anggota) {
          return { ok: false, code: 'NOT_FOUND', error: 'Data pendaftar tidak ditemukan.' };
        }

        const tenantCheck = validateDemoTenant(session, anggota.tenantId);
        if (!tenantCheck.ok) return tenantCheck;

        const hasOfficialNia = anggota.nia &&
          anggota.nia !== 'MENUNGGU_PENGESAHAN' &&
          !String(anggota.nia).includes('DRAFT') &&
          !String(anggota.nia).includes('PENDING');

        if (anggota.status === 'APPROVED' && hasOfficialNia) {
          return {
            ok: true,
            data: {
              pendaftar: toServerPendaftar(anggota),
              kta: toServerKta(anggota),
              nia: anggota.nia,
              message: 'Anggota ini sudah disahkan sebelumnya.'
            }
          };
        }

        if (!hasOfficialNia) {
          if (typeof State !== 'undefined' && typeof State.generateNextNia === 'function') {
            anggota.nia = State.generateNextNia(anggota.tenantId || 'DPP_PUSAT');
          } else {
            const rawTenant = String(anggota.tenantId || 'DPP_PUSAT').toUpperCase();
            const prefix = rawTenant === 'DPP_PUSAT'
              ? 'PUSAT'
              : (rawTenant.replace(/^DPW[_-]/i, '').replace(/^DPP[_-]/i, '').replace(/[^A-Z0-9]/g, '') || 'PUSAT');
            anggota.nia = `APII-${prefix}-${new Date().getFullYear()}-${String((db.anggota || []).length + 101).padStart(5, '0')}`;
          }
        }

        if (payload.tingkat_lisensi) {
          anggota.tingkatLisensi = parseLicenseLevel(payload.tingkat_lisensi);
        } else if (!anggota.tingkatLisensi) {
          anggota.tingkatLisensi = 1;
        }

        const now = new Date();
        const expDate = new Date(now.getFullYear() + 5, now.getMonth(), now.getDate());
        anggota.status = 'APPROVED';
        anggota.approvedKetuaAt = (typeof State !== 'undefined' && typeof State.formatWaktu === 'function')
          ? State.formatWaktu(now)
          : normalizeDateTime(now);
        anggota.tglTerbit = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function')
          ? State.formatTanggal(now)
          : normalizeDate(now);
        anggota.tglKedaluwarsa = (typeof State !== 'undefined' && typeof State.formatTanggal === 'function')
          ? State.formatTanggal(expDate)
          : normalizeDate(expDate);
        anggota.kodeEtikVersi = anggota.kodeEtikVersi || 'Kode Etik APII v2026 (5 Butir)';
        if (payload.kta_drive_url) {
          anggota.ktaDriveUrl = payload.kta_drive_url;
        }

        ctx.saveDb();
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('APPROVE_KTA_KETUA', 'KTA', targetId, { nia: anggota.nia, nama: anggota.namaLengkap });
        }

        return {
          ok: true,
          data: {
            pendaftar: toServerPendaftar(anggota),
            kta: toServerKta(anggota),
            nia: anggota.nia,
            masa_berlaku: `5 Tahun (s/d ${anggota.tglKedaluwarsa})`,
            message: 'Anggota resmi telah disahkan Ketua. Kartu Tanda Anggota (KTA) Digital CR80 resmi aktif.'
          }
        };
      });

      if (typeof DemoBackend.has === 'function' && !DemoBackend.has('getDriveFile')) {
        DemoBackend.register('getDriveFile', (payload = {}, session, ctx) => {
          const authCheck = validateDemoSessionAndRole(session, null);
          if (!authCheck.ok) return authCheck;

          const ref = payload.file_id || payload.id || payload.url || '';
          const fileId = extractDriveFileId(ref) || String(ref).trim();
          if (!fileId) {
            return { ok: false, code: 'VALIDATION', error: 'ID berkas Drive wajib disertakan.' };
          }

          const db = ctx.getDb() || {};
          const driveEntry = (db.drive || []).find(f => f.id === fileId || f.file_id === fileId || f.url === ref);
          const memberMatch = (db.anggota || []).find(a =>
            a.ktpFileId === fileId ||
            a.ktpWatermarkUrl === ref ||
            extractDriveFileId(a.ktpWatermarkUrl) === fileId ||
            a.pasfotoFileId === fileId ||
            a.pasfotoUrl === ref
          );

          const fileWilayah = (driveEntry && (driveEntry.wilayah_id || driveEntry.tenantId)) ||
            (memberMatch && memberMatch.tenantId) ||
            payload.wilayah_id || '';

          if (fileWilayah) {
            const tenantCheck = validateDemoTenant(session, fileWilayah);
            if (!tenantCheck.ok) return tenantCheck;
          }

          const isKtpOrKta = (driveEntry && driveEntry.category === '05_BERKAS_KTA') ||
            (memberMatch && (memberMatch.ktpFileId === fileId || extractDriveFileId(memberMatch.ktpWatermarkUrl) === fileId || memberMatch.ktpWatermarkUrl === ref)) ||
            fileId.toLowerCase().includes('ktp');

          if (isKtpOrKta) {
            const isBphSameTenant = ['ketua', 'sekretaris', 'bendahara'].includes(session.user.role) && (!fileWilayah || fileWilayah === session.user.tenantId);
            const isOwner = isMemberOwnedByUser(memberMatch, session.user);
            if (session.user.role !== 'superadmin' && !isBphSameTenant && !isOwner) {
              return {
                ok: false,
                code: 'FORBIDDEN_ROLE',
                error: 'Akses Ditolak (UU PDP): Berkas KTP/KTA hanya dapat diakses oleh Superadmin, BPH wilayah terkait, atau pemilik berkas.'
              };
            }
          }

          const dataUrl = (driveEntry && (driveEntry.data_url || driveEntry.dataUrl)) ||
            (memberMatch && memberMatch.ktpWatermarkUrl && String(memberMatch.ktpWatermarkUrl).startsWith('data:') ? memberMatch.ktpWatermarkUrl : '') ||
            (memberMatch && memberMatch.pasfotoUrl && String(memberMatch.pasfotoUrl).startsWith('data:') ? memberMatch.pasfotoUrl : '');

          if (!dataUrl) {
            return { ok: false, code: 'NOT_FOUND', error: 'Berkas tidak ditemukan di Google Drive Vault.' };
          }

          const m = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
          const mime = m ? m[1] : 'image/webp';
          const b64 = m ? m[2] : '';

          return {
            ok: true,
            data: {
              file_id: fileId,
              name: (driveEntry && driveEntry.name) || 'berkas-ktp.webp',
              mime_type: mime,
              size: b64.length,
              category: (driveEntry && driveEntry.category) || '05_BERKAS_KTA',
              wilayah_id: fileWilayah || session.user.tenantId,
              access: 'PRIVATE',
              base64_data: b64,
              data_url: dataUrl
            }
          };
        });
      }
    }
  }

  registerModuleAndDemoHandlers();

  return {
    fromServerPendaftar,
    fromServerKta,
    toServerPendaftar,
    toServerKta,
    mergeAnggotaRecords,
    applyPendaftarResponse,
    applyKtaResponse,
    applyMutationResult,
    getAnggotaList,
    getById,
    clearCache,
    parseLicenseLevel,
    formatLicenseServerLabel,
    extractDriveFileId,
    maskNikSafe,
    getPublicKtaGate
  };
})();

if (typeof window !== 'undefined') {
  window.AppModules.keanggotaan = KeanggotaanModule;
  window.KeanggotaanModule = KeanggotaanModule;
}
