/**
 * SIAP APII Enterprise v3.2.0 - Module: Program Kerja 7 Divisi Resmi (ART Pasal 16)
 * Adapter snake_case <-> camelCase untuk Sheet_Divisi, registrasi Repo ('proker'),
 * dan handler DemoBackend untuk mode simulasi lokal.
 */
(() => {
  const DEFAULT_CASH_BUFFER_LIMIT = 2000000;

  function getBufferLimit() {
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && db.kas && Number(db.kas.cashBufferLimit) > 0) return Number(db.kas.cashBufferLimit);
      if (db && db.settings && Number(db.settings.plafonKasTunai) > 0) return Number(db.settings.plafonKasTunai);
    }
    if (typeof CONFIG !== 'undefined' && Number(CONFIG.CASH_BUFFER_LIMIT) > 0) {
      return Number(CONFIG.CASH_BUFFER_LIMIT);
    }
    return DEFAULT_CASH_BUFFER_LIMIT;
  }

  function normalizeKantong(val) {
    const raw = String(val || '').toUpperCase().trim();
    if (raw === 'OPERASIONAL' || raw === 'KAS_OPERASIONAL' || raw === 'AMIL' || raw === 'AMIL_OPERASIONAL') {
      return 'AMIL_OPERASIONAL';
    }
    if (raw === 'ZAKAT') return 'ZAKAT';
    if (raw === 'WAKAF') return 'WAKAF';
    if (raw === 'INFAQ' || raw === 'INFAQ_DAKWAH') return 'INFAQ_DAKWAH';
    return 'INFAQ_DAKWAH';
  }

  function resolveDivisionName(divCode) {
    const code = String(divCode || 'dakwah').toLowerCase().trim();
    if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.DIVISIONS)) {
      const found = CONFIG.DIVISIONS.find(d => d.code === code);
      if (found) return found.name;
    }
    return `Divisi ${code.charAt(0).toUpperCase() + code.slice(1)}`;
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

  function fromServerProgram(row) {
    const r = row && typeof row === 'object' ? row : {};
    const wilayahId = r.wilayah_id || r.wilayahId || r.tenant_id || r.tenantId || 'DPP_PUSAT';
    const divisiKode = String(r.divisi_kode || r.divisiKode || 'dakwah').toLowerCase().trim();
    const divisiNama = r.divisi_nama || r.divisiNama || resolveDivisionName(divisiKode);
    const status = String(r.status || 'AJUKAN').toUpperCase().trim();
    const realisasiDana = Number(r.realisasi_dana !== undefined ? r.realisasi_dana : r.realisasiDana) || 0;
    const rabNominal = Number(r.rab_nominal !== undefined ? r.rab_nominal : r.rabNominal) || 0;

    return {
      id: r.id || '',
      tenantId: wilayahId,
      wilayahId,
      divisiKode,
      divisiNama,
      namaProgram: r.nama_program || r.namaProgram || '',
      latarBelakang: r.latar_belakang || r.latarBelakang || '',
      targetSasaran: r.target_sasaran || r.targetSasaran || '',
      rabNominal,
      tglPelaksanaan: normalizeDate(r.tgl_pelaksanaan || r.tglPelaksanaan || '').split(' ')[0],
      status,
      catatanKetua: r.catatan_ketua || r.catatanKetua || '',
      lpjDriveUrl: r.lpj_drive_url || r.lpjDriveUrl || '',
      lpjFileId: r.lpj_file_id || r.lpjFileId || '',
      realisasiDana,
      createdBy: r.created_by || r.createdBy || '',
      updatedAt: normalizeDateTime(r.updated_at || r.updatedAt || ''),
      kantongSyariah: normalizeKantong(r.kantong_syariah || r.kantongSyariah),
      statusLpj: r.status_lpj || r.statusLpj || (status === 'LPJ_SELESAI' ? 'LPJ_SELESAI' : (realisasiDana > 0 ? 'PROGRES' : 'BELUM_MULAI'))
    };
  }

  function toServerProgram(prog) {
    const p = prog && typeof prog === 'object' ? prog : {};
    return {
      id: p.id || '',
      wilayah_id: p.tenantId || p.wilayahId || 'DPP_PUSAT',
      divisi_kode: String(p.divisiKode || 'dakwah').toLowerCase(),
      nama_program: p.namaProgram || '',
      latar_belakang: p.latarBelakang || '',
      target_sasaran: p.targetSasaran || '',
      rab_nominal: Number(p.rabNominal) || 0,
      tgl_pelaksanaan: p.tglPelaksanaan || '',
      status: p.status || 'AJUKAN',
      catatan_ketua: p.catatanKetua || '',
      lpj_drive_url: p.lpjDriveUrl || '',
      lpj_file_id: p.lpjFileId || '',
      realisasi_dana: Number(p.realisasiDana) || 0,
      created_by: p.createdBy || '',
      updated_at: p.updatedAt || '',
      kantong_syariah: normalizeKantong(p.kantongSyariah)
    };
  }

  function ensureProkerList(db) {
    if (!Array.isArray(db.proker)) db.proker = [];
    return db.proker;
  }

  function upsertProgramInCache(rawProgram) {
    if (typeof State === 'undefined' || typeof State.getDb !== 'function' || !rawProgram) return null;
    const db = State.getDb();
    const list = ensureProkerList(db);
    const norm = fromServerProgram(rawProgram);
    const idx = list.findIndex(item => item.id === norm.id);
    if (idx !== -1) {
      list[idx] = Object.assign({}, list[idx], norm);
    } else {
      list.unshift(norm);
    }
    return norm;
  }

  // Register module 'proker' with Repo
  if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
    Repo.registerModule('proker', {
      adapters: {
        fromServer: fromServerProgram,
        toServer: toServerProgram
      },
      loaders: [
        {
          action: 'getDivisiPrograms',
          apply(data, db, ctx) {
            const list = ensureProkerList(db);
            const targetW = (data && data.wilayah_id) || (ctx && ctx.tenant) || 'DPP_PUSAT';
            const mapped = Array.isArray(data && data.list) ? data.list.map(fromServerProgram) : [];
            if (targetW === 'ALL') {
              db.proker = mapped;
            } else {
              const others = list.filter(p => p.tenantId && p.tenantId !== targetW);
              db.proker = [...mapped, ...others];
            }
          }
        }
      ]
    });
  }

  // Register DemoBackend handlers for offline/demo mode
  if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
    function requireDemoSession(session) {
      if (!session || !session.user) {
        return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi demo tidak ditemukan. Silakan masuk kembali.' };
      }
      if (session.user.role === 'kader_biasa' || session.user.isPengurus === false) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Kader biasa tidak berwenang mengakses modul program kerja.' };
      }
      return { ok: true, user: session.user };
    }

    function resolveDemoWilayah(user, requestedWilayah) {
      if (user && user.isNationalExecutive) {
        return requestedWilayah || user.tenantId || 'DPP_PUSAT';
      }
      return (user && user.tenantId) || 'DPP_PUSAT';
    }

    function assertDemoMutationRoles(user, allowedRoles, deniedMessage) {
      if (user.role === 'pembina' || user.role === 'pengawas') {
        return {
          ok: false,
          code: 'READ_ONLY_ROLE',
          error: 'Peran Pembina/Pengawas bersifat Read-Only dan tidak diizinkan mengubah program kerja.'
        };
      }
      if (!allowedRoles.includes(user.role)) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          error: deniedMessage || 'Peran Anda tidak memiliki wewenang untuk tindakan program kerja ini.'
        };
      }
      return { ok: true };
    }

    function formatToday() {
      if (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') {
        return State.formatTanggal(new Date());
      }
      return normalizeDate(new Date());
    }

    function formatNow() {
      if (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') {
        return State.formatWaktu(new Date());
      }
      return normalizeDateTime(new Date());
    }

    if (!DemoBackend.has('uploadDriveFile')) {
      DemoBackend.register('uploadDriveFile', (payload = {}, session) => {
        const auth = requireDemoSession(session);
        if (!auth.ok) return auth;
        const roleGuard = assertDemoMutationRoles(
          auth.user,
          ['superadmin'],
          'Hanya Superadmin yang berwenang memanggil uploadDriveFile secara langsung.'
        );
        if (!roleGuard.ok) return roleGuard;

        const base64Data = String(payload.base64_data || payload.base64Data || '').replace(/^data:[^;]+;base64,/, '');
        const mimeType = String(payload.mime_type || payload.mimeType || 'application/pdf').toLowerCase();
        const fileName = String(payload.file_name || payload.fileName || 'lpj-proker.pdf');
        if (!['image/webp', 'image/jpeg', 'image/png', 'application/pdf'].includes(mimeType)) {
          return { ok: false, code: 'VALIDATION', error: 'Format berkas harus WebP, JPEG, PNG, atau PDF.' };
        }
        const approxBytes = Math.floor((base64Data.length * 3) / 4);
        if (mimeType === 'application/pdf' && approxBytes > 5242880) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran PDF melebihi batas 5 MB.' };
        }
        if (mimeType !== 'application/pdf' && approxBytes >= 512000) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran gambar melebihi batas 500 KB.' };
        }
        const fileId = 'FILE-DEMO-' + Date.now().toString(36).toUpperCase();
        return {
          ok: true,
          data: {
            file: {
              file_id: fileId,
              name: fileName,
              category: payload.category || '04_LPJ_DIVISI',
              mime_type: mimeType,
              size: approxBytes,
              access: 'PRIVATE',
              url: `https://drive.google.com/file/d/${fileId}/view`,
              wilayah_id: resolveDemoWilayah(auth.user, payload.wilayah_id)
            }
          }
        };
      });
    }

    DemoBackend.register('getDivisiPrograms', (payload = {}, session, { getDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const allowedRoles = ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi'];
      if (!allowedRoles.includes(auth.user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang melihat program kerja divisi.' };
      }
      const db = getDb();
      const list = ensureProkerList(db);
      const targetW = resolveDemoWilayah(auth.user, payload.wilayah_id);
      if (auth.user.role === 'ketua_divisi' && !String(auth.user.divisi || '').trim()) {
        return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Akun Ketua Divisi belum terikat ke divisi kerja.' };
      }

      const filtered = list.filter((p) => {
        const tenantMatch = targetW === 'ALL' || !p.tenantId || p.tenantId === targetW;
        if (!tenantMatch) return false;
        if (auth.user.role === 'ketua_divisi' && auth.user.divisi) {
          return String(p.divisiKode || '').toLowerCase() === String(auth.user.divisi).toLowerCase();
        }
        return true;
      });

      return {
        ok: true,
        data: {
          wilayah_id: targetW,
          list: filtered.map(toServerProgram)
        }
      };
    });

    DemoBackend.register('saveDivisiProgram', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'ketua_divisi', 'sekretaris', 'ketua'],
        'Hanya Ketua Divisi atau Pimpinan yang berwenang mengusulkan program kerja.'
      );
      if (!roleGuard.ok) return roleGuard;

      const namaProgram = String(payload.nama_program || '').trim();
      const rabNominal = Number(payload.rab_nominal) || 0;
      if (!namaProgram || rabNominal <= 0) {
        return { ok: false, code: 'VALIDATION', error: 'Nama program kerja dan pagu RAB (> 0) wajib diisi.' };
      }

      const divisiKode = String(payload.divisi_kode || auth.user.divisi || 'dakwah').toLowerCase().trim();
      if (auth.user.role === 'ketua_divisi' && auth.user.divisi && divisiKode !== String(auth.user.divisi).toLowerCase()) {
        return {
          ok: false,
          code: 'DIVISION_FORBIDDEN',
          error: `Ketua Divisi hanya dapat mengajukan program kerja untuk divisinya sendiri (${auth.user.divisi}).`
        };
      }

      const db = getDb();
      const list = ensureProkerList(db);
      const wilayahId = resolveDemoWilayah(auth.user, payload.wilayah_id);
      const kantong = normalizeKantong(payload.kantong_syariah || 'INFAQ_DAKWAH');
      const divisiNama = resolveDivisionName(divisiKode);
      const nowStr = formatNow();

      let program = payload.id ? list.find(p => p.id === payload.id) : null;
      if (program) {
        if (!auth.user.isNationalExecutive && program.tenantId !== auth.user.tenantId) {
          return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda tidak berwenang mengubah program kerja wilayah lain.' };
        }
        program.divisiKode = divisiKode;
        program.divisiNama = divisiNama;
        program.namaProgram = namaProgram;
        program.latarBelakang = String(payload.latar_belakang || program.latarBelakang || '');
        program.targetSasaran = String(payload.target_sasaran || program.targetSasaran || '');
        program.rabNominal = rabNominal;
        program.tglPelaksanaan = normalizeDate(payload.tgl_pelaksanaan) || program.tglPelaksanaan || formatToday();
        program.kantongSyariah = kantong;
        program.status = payload.status || 'AJUKAN';
        program.updatedAt = nowStr;
      } else {
        program = {
          id: 'PRG-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          tenantId: wilayahId,
          wilayahId,
          divisiKode,
          divisiNama,
          namaProgram,
          latarBelakang: String(payload.latar_belakang || ''),
          targetSasaran: String(payload.target_sasaran || ''),
          rabNominal,
          realisasiDana: 0,
          tglPelaksanaan: normalizeDate(payload.tgl_pelaksanaan) || formatToday(),
          status: payload.status || 'AJUKAN',
          catatanKetua: 'Menunggu telaah dan otorisasi pagu oleh Ketua.',
          lpjDriveUrl: String(payload.lpj_drive_url || ''),
          statusLpj: 'BELUM_MULAI',
          createdBy: `${auth.user.fullName || auth.user.username} (${divisiNama})`,
          updatedAt: nowStr,
          kantongSyariah: kantong
        };
        list.unshift(program);
      }

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('SUBMIT_PROKER', 'Proker', program.id, { nama: namaProgram, rab: rabNominal, divisi: divisiKode, kantong });
      }
      saveDb();

      return {
        ok: true,
        data: {
          program: toServerProgram(program),
          message: 'Usulan program kerja divisi berhasil disimpan.'
        }
      };
    });

    DemoBackend.register('approveDivisiProgram', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'ketua'],
        'Hanya Ketua yang berwenang menyetujui pagu anggaran RAB program kerja.'
      );
      if (!roleGuard.ok) return roleGuard;

      const programId = payload.program_id || payload.id;
      if (!programId) return { ok: false, code: 'VALIDATION', error: 'ID program kerja wajib disertakan.' };

      const db = getDb();
      const list = ensureProkerList(db);
      const program = list.find(p => p.id === programId);
      if (!program) return { ok: false, code: 'NOT_FOUND', error: 'Program kerja tidak ditemukan.' };
      if (!auth.user.isNationalExecutive && program.tenantId !== auth.user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda tidak berwenang menyetujui program kerja wilayah lain.' };
      }

      const isApproved = payload.is_approved !== false;
      program.status = isApproved ? 'DISETUJUI' : 'REJECTED';
      program.catatanKetua = payload.catatan_ketua || (isApproved
        ? 'Pagu RAB disetujui Ketua. Silakan koordinasikan pencairan berkala.'
        : 'Program kerja dikembalikan untuk penyesuaian RAB.');
      if (Number(payload.rab_nominal) > 0) {
        program.rabNominal = Number(payload.rab_nominal);
      }
      program.updatedAt = formatNow();

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('APPROVE_PROKER_PAGU', 'Proker', programId, { rab: program.rabNominal, status: program.status });
      }
      saveDb();

      return {
        ok: true,
        data: {
          program: toServerProgram(program),
          message: isApproved ? 'Program kerja dan pagu RAB telah disetujui Ketua.' : 'Program kerja dikembalikan dengan catatan Ketua.'
        }
      };
    });

    DemoBackend.register('requestProkerDisbursement', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'ketua_divisi', 'ketua'],
        'Hanya Ketua Divisi atau Ketua yang berwenang mengajukan pencairan dana proker.'
      );
      if (!roleGuard.ok) return roleGuard;

      const programId = payload.program_id || payload.id;
      if (!programId) return { ok: false, code: 'VALIDATION', error: 'ID program kerja wajib disertakan.' };

      const db = getDb();
      const list = ensureProkerList(db);
      const program = list.find(p => p.id === programId);
      if (!program) return { ok: false, code: 'NOT_FOUND', error: 'Program kerja tidak ditemukan.' };
      if (!auth.user.isNationalExecutive && program.tenantId !== auth.user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Program kerja ini berada di luar yurisdiksi wilayah Anda.' };
      }
      if (auth.user.role === 'ketua_divisi' && auth.user.divisi && String(program.divisiKode).toLowerCase() !== String(auth.user.divisi).toLowerCase()) {
        return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Anda tidak berwenang mencairkan anggaran divisi lain.' };
      }
      if (!['DISETUJUI', 'PAGU_DISETUJUI', 'PELAKSANAAN'].includes(program.status)) {
        return { ok: false, code: 'VALIDATION', error: `Pencairan hanya dapat diajukan untuk proker berstatus DISETUJUI (status saat ini: ${program.status}).` };
      }

      const nominal = Number(payload.nominal) || Number(program.rabNominal) || 0;
      if (nominal <= 0) {
        return { ok: false, code: 'VALIDATION', error: 'Nominal pencairan harus lebih besar dari Rp 0.' };
      }

      const limit = getBufferLimit();
      const metode = String(payload.metode || (nominal > limit ? 'TRANSFER_BANK' : 'TUNAI')).toUpperCase().trim();
      if ((metode === 'TUNAI' || metode === 'CASH') && nominal > limit) {
        return {
          ok: false,
          code: 'VALIDATION',
          error: `Aturan Cash Buffer: Pencairan tunai melebihi batas maksimal Rp ${limit.toLocaleString('id-ID')}. Gunakan metode TRANSFER_BANK.`
        };
      }

      const kantong = normalizeKantong(payload.kantong_syariah || program.kantongSyariah || 'INFAQ_DAKWAH');
      const kategori = String(payload.kategori || `Pencairan Proker: ${program.namaProgram}`);
      const keterangan = String(payload.keterangan || `Realisasi program kerja ${program.namaProgram} [${programId}]`);

      if (typeof State !== 'undefined' && typeof State.validateShariaExpense === 'function') {
        const sharia = State.validateShariaExpense(kantong, kategori, keterangan);
        if (sharia && sharia.valid === false) {
          return {
            ok: false,
            code: 'SHARIA_GUARD',
            error: sharia.error || sharia.reason || 'PELANGGARAN SYARIAH: Pencairan tidak sesuai akad kantong syariah.'
          };
        }
      }

      if (!db.kas) db.kas = { balances: {}, transactions: [], closings: [] };
      if (!Array.isArray(db.kas.transactions)) db.kas.transactions = [];

      const keuId = 'KEU-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
      const draftVoucher = 'DRAFT-BKK-' + String(db.kas.transactions.length + 1).padStart(3, '0');
      const newTrx = {
        id: keuId,
        tenantId: program.tenantId || auth.user.tenantId,
        wilayahId: program.tenantId || auth.user.tenantId,
        prokerId: program.id,
        tanggal: formatToday(),
        tipe: 'KELUAR',
        kantongSyariah: kantong,
        kategori,
        nominal,
        noVoucher: draftVoucher,
        noKwitansi: '',
        keterangan,
        pihakTerkait: program.divisiNama || resolveDivisionName(program.divisiKode),
        metode,
        statusApproval: 'VERIFIKASI_BENDAHARA',
        verifiedBendaharaBy: '',
        approvedKetuaBy: '',
        buktiUrl: payload.bukti_url || '',
        createdAt: formatNow()
      };

      db.kas.transactions.unshift(newTrx);
      program.kantongSyariah = kantong;
      if (program.status === 'DISETUJUI' || program.status === 'PAGU_DISETUJUI') {
        program.status = 'PELAKSANAAN';
      }
      program.updatedAt = formatNow();

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('PENCAIRAN_PROKER', 'Proker', programId, { voucher: draftVoucher, wallet: kantong, nominal, divisi: program.divisiKode });
      }
      saveDb();

      const txSnake = (typeof window !== 'undefined' && window.KasModule && typeof window.KasModule.toServerTransaction === 'function')
        ? window.KasModule.toServerTransaction(newTrx)
        : {
          id: newTrx.id,
          wilayah_id: newTrx.tenantId,
          no_voucher: newTrx.noVoucher,
          tipe: newTrx.tipe,
          kantong_syariah: newTrx.kantongSyariah,
          kategori: newTrx.kategori,
          nominal: newTrx.nominal,
          tanggal: newTrx.tanggal,
          keterangan: newTrx.keterangan,
          bukti_url: newTrx.buktiUrl,
          status_approval: newTrx.statusApproval,
          verified_bendahara_by: '',
          approved_ketua_by: '',
          no_kwitansi: '',
          created_at: newTrx.createdAt
        };

      return {
        ok: true,
        data: {
          program: toServerProgram(program),
          transaction: txSnake,
          message: 'Permohonan pencairan dana program kerja telah dikirim ke antrean verifikasi Bendahara.'
        }
      };
    });

    DemoBackend.register('submitDivisiLPJ', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'ketua_divisi'],
        'Hanya Ketua Divisi atau Superadmin yang berwenang mengunggah LPJ program kerja.'
      );
      if (!roleGuard.ok) return roleGuard;

      const programId = payload.program_id || payload.id;
      if (!programId) return { ok: false, code: 'VALIDATION', error: 'ID program kerja wajib disertakan.' };

      const db = getDb();
      const list = ensureProkerList(db);
      const program = list.find(p => p.id === programId);
      if (!program) return { ok: false, code: 'NOT_FOUND', error: 'Program kerja tidak ditemukan.' };
      if (!auth.user.isNationalExecutive && program.tenantId !== auth.user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Program kerja ini berada di luar yurisdiksi wilayah Anda.' };
      }
      if (auth.user.role === 'ketua_divisi' && auth.user.divisi && String(program.divisiKode).toLowerCase() !== String(auth.user.divisi).toLowerCase()) {
        return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Anda hanya dapat mengunggah LPJ untuk divisi sendiri.' };
      }

      const realisasiDana = Number(payload.realisasi_dana);
      if (isNaN(realisasiDana) || realisasiDana < 0) {
        return { ok: false, code: 'VALIDATION', error: 'Nominal realisasi dana wajib berupa angka >= 0.' };
      }

      const rabNominal = Number(program.rabNominal) || 0;
      const sisaAnggaran = Math.max(0, rabNominal - realisasiDana);
      let lpjUrl = String(payload.lpj_drive_url || payload.lpj_file_id || payload.file_id || program.lpjDriveUrl || '');
      let lpjFileId = String(payload.lpj_file_id || payload.file_id || program.lpjFileId || '');
      const inlineBase64 = String(payload.lpj_base64 || payload.file_base64 || payload.base64_data || '').replace(/^data:[^;]+;base64,/, '');
      if (inlineBase64) {
        const mimeType = String(payload.mime_type || payload.mimeType || 'application/pdf').toLowerCase();
        if (!['image/webp', 'image/jpeg', 'image/png', 'application/pdf'].includes(mimeType)) {
          return { ok: false, code: 'VALIDATION', error: 'Format berkas LPJ harus WebP, JPEG, PNG, atau PDF.' };
        }
        const approxBytes = Math.floor((inlineBase64.length * 3) / 4);
        if (mimeType === 'application/pdf' && approxBytes > 5242880) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran PDF LPJ melebihi batas 5 MB.' };
        }
        if (mimeType !== 'application/pdf' && approxBytes >= 512000) {
          return { ok: false, code: 'VALIDATION', error: 'Ukuran gambar LPJ melebihi batas 500 KB.' };
        }
        lpjFileId = 'DRV-LPJ-' + Date.now().toString(36).toUpperCase();
        lpjUrl = `vault://${lpjFileId}`;
      }

      program.status = 'LPJ_SELESAI';
      program.statusLpj = 'LPJ_SELESAI';
      program.realisasiDana = realisasiDana;
      program.lpjDriveUrl = lpjUrl;
      program.lpjFileId = lpjFileId;
      program.updatedAt = formatNow();

      let refundTrx = null;
      let refundVoucher = null;
      if (sisaAnggaran > 0) {
        if (!db.kas) db.kas = { balances: {}, transactions: [], closings: [] };
        if (!Array.isArray(db.kas.transactions)) db.kas.transactions = [];
        if (!db.kas.balances) db.kas.balances = {};
        const wilayahId = program.tenantId || auth.user.tenantId || 'DPP_PUSAT';
        if (!db.kas.balances[wilayahId]) {
          db.kas.balances[wilayahId] = { ZAKAT: 0, INFAQ_DAKWAH: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
        }
        const kantong = normalizeKantong(program.kantongSyariah || 'INFAQ_DAKWAH');
        const now = new Date();
        const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
        const seq = String(db.kas.transactions.length + 1).padStart(3, '0');
        refundVoucher = `BKM-${ym}-${seq}`;
        refundTrx = {
          id: 'KEU-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          tenantId: wilayahId,
          wilayahId,
          prokerId: program.id,
          tanggal: formatToday(),
          tipe: 'MASUK',
          kantongSyariah: kantong,
          kategori: 'Pengembalian Sisa Anggaran Divisi',
          nominal: sisaAnggaran,
          noVoucher: refundVoucher,
          noKwitansi: `KW-IN-${ym}-${seq}`,
          keterangan: `Pengembalian sisa dana kegiatan ${program.namaProgram}`,
          pihakTerkait: program.divisiNama || resolveDivisionName(program.divisiKode),
          metode: 'TRANSFER_BANK',
          statusApproval: 'APPROVED',
          verifiedBendaharaBy: auth.user.username,
          approvedKetuaBy: auth.user.username,
          buktiUrl: lpjUrl,
          createdAt: formatNow()
        };
        db.kas.transactions.unshift(refundTrx);
        db.kas.balances[wilayahId][kantong] = (Number(db.kas.balances[wilayahId][kantong]) || 0) + sisaAnggaran;
      }

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('SUBMIT_LPJ', 'Proker', programId, {
          realisasi_dana: realisasiDana,
          sisa_anggaran: sisaAnggaran,
          refund_voucher: refundVoucher
        });
      }
      saveDb();

      const refundSnake = refundTrx && typeof window !== 'undefined' && window.KasModule && typeof window.KasModule.toServerTransaction === 'function'
        ? window.KasModule.toServerTransaction(refundTrx)
        : (refundTrx ? {
          id: refundTrx.id,
          wilayah_id: refundTrx.tenantId,
          no_voucher: refundTrx.noVoucher,
          tipe: refundTrx.tipe,
          kantong_syariah: refundTrx.kantongSyariah,
          kategori: refundTrx.kategori,
          nominal: refundTrx.nominal,
          tanggal: refundTrx.tanggal,
          keterangan: refundTrx.keterangan,
          bukti_url: refundTrx.buktiUrl,
          status_approval: refundTrx.statusApproval,
          verified_bendahara_by: refundTrx.verifiedBendaharaBy,
          approved_ketua_by: refundTrx.approvedKetuaBy,
          no_kwitansi: refundTrx.noKwitansi,
          created_at: refundTrx.createdAt
        } : null);

      return {
        ok: true,
        data: {
          program: toServerProgram(program),
          sisa_anggaran: sisaAnggaran,
          refund_transaction: refundSnake,
          refund_voucher: refundVoucher,
          message: 'LPJ program kerja berhasil diserahkan dan diverifikasi.' +
            (sisaAnggaran > 0 ? ` Sisa anggaran Rp ${sisaAnggaran.toLocaleString('id-ID')} otomatis dibukukan kembali ke kas yayasan.` : '')
        }
      };
    });
  }

  const ProkerModule = {
    normalizeKantong,
    resolveDivisionName,
    fromServerProgram,
    toServerProgram,
    upsertProgramInCache
  };

  if (typeof window !== 'undefined') {
    window.ProkerModule = ProkerModule;
  }
})();
