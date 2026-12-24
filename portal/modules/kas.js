/**
 * SIAP APII Enterprise v3.2.0 - Module: Keuangan Kas Syar'i (4 Kantong, Dual-Approval & Cash Buffer)
 * Menyediakan adapter snake_case <-> camelCase, terbilang rupiah, registrasi Repo ('kas'),
 * dan handler DemoBackend untuk mode simulasi lokal.
 */
(() => {
  const DEFAULT_CASH_BUFFER_LIMIT = 2000000;
  const ALLOWED_UPLOAD_MIMES = ['image/webp', 'image/jpeg', 'image/png', 'application/pdf'];
  const MAX_IMAGE_BYTES = 512000;
  const MAX_PDF_BYTES = 5242880;

  function getCashBufferLimit() {
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      if (db && db.kas && Number(db.kas.cashBufferLimit) > 0) {
        return Number(db.kas.cashBufferLimit);
      }
      if (db && db.settings && Number(db.settings.plafonKasTunai) > 0) {
        return Number(db.settings.plafonKasTunai);
      }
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

  function formatTerbilang(nominal) {
    const bilangan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    const n = Math.floor(Math.abs(Number(nominal) || 0));
    if (!n) return 'Nol Rupiah';

    function konversi(num) {
      if (num < 12) return ' ' + bilangan[num];
      if (num < 20) return konversi(num - 10) + ' Belas';
      if (num < 100) return konversi(Math.floor(num / 10)) + ' Puluh' + konversi(num % 10);
      if (num < 200) return ' Seratus' + konversi(num - 100);
      if (num < 1000) return konversi(Math.floor(num / 100)) + ' Ratus' + konversi(num % 100);
      if (num < 2000) return ' Seribu' + konversi(num - 1000);
      if (num < 1000000) return konversi(Math.floor(num / 1000)) + ' Ribu' + konversi(num % 1000);
      if (num < 1000000000) return konversi(Math.floor(num / 1000000)) + ' Juta' + konversi(num % 1000000);
      if (num < 1000000000000) return konversi(Math.floor(num / 1000000000)) + ' Miliar' + konversi(num % 1000000000);
      return konversi(Math.floor(num / 1000000000000)) + ' Triliun' + konversi(num % 1000000000000);
    }

    return (konversi(n).trim() + ' Rupiah').replace(/\s+/g, ' ');
  }

  function fromServerBalances(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const zakat = Number(src.zakat !== undefined ? src.zakat : src.ZAKAT) || 0;
    const infaqDakwah = Number(
      src.infaq_dakwah !== undefined ? src.infaq_dakwah
        : (src.infaqDakwah !== undefined ? src.infaqDakwah : src.INFAQ_DAKWAH)
    ) || 0;
    const wakaf = Number(src.wakaf !== undefined ? src.wakaf : src.WAKAF) || 0;
    const amilOperasional = Number(
      src.amil_operasional !== undefined ? src.amil_operasional
        : (src.amilOperasional !== undefined ? src.amilOperasional : src.AMIL_OPERASIONAL)
    ) || 0;
    const total = src.total !== undefined ? (Number(src.total) || 0) : (zakat + infaqDakwah + wakaf + amilOperasional);
    return {
      ZAKAT: zakat,
      INFAQ_DAKWAH: infaqDakwah,
      WAKAF: wakaf,
      AMIL_OPERASIONAL: amilOperasional,
      total
    };
  }

  function toServerBalances(bal) {
    const norm = fromServerBalances(bal);
    return {
      total: norm.ZAKAT + norm.INFAQ_DAKWAH + norm.WAKAF + norm.AMIL_OPERASIONAL,
      zakat: norm.ZAKAT,
      infaq_dakwah: norm.INFAQ_DAKWAH,
      wakaf: norm.WAKAF,
      amil_operasional: norm.AMIL_OPERASIONAL
    };
  }

  function fromServerTransaction(row) {
    const r = row && typeof row === 'object' ? row : {};
    const limit = getCashBufferLimit();
    const nominal = Number(r.nominal) || 0;
    const wilayahId = r.wilayah_id || r.wilayahId || r.tenant_id || r.tenantId || 'DPP_PUSAT';
    const tanggal = normalizeDate(r.tanggal || r.created_at || r.createdAt || '');
    const createdAt = normalizeDateTime(r.created_at || r.createdAt || '');
    return {
      id: r.id || '',
      tenantId: wilayahId,
      wilayahId,
      noVoucher: r.no_voucher || r.noVoucher || '',
      tipe: String(r.tipe || 'MASUK').toUpperCase(),
      kantongSyariah: normalizeKantong(r.kantong_syariah || r.kantongSyariah),
      kategori: r.kategori || '-',
      nominal,
      tanggal: tanggal ? tanggal.split(' ')[0] : '',
      keterangan: r.keterangan || '-',
      buktiUrl: r.bukti_url || r.buktiUrl || '',
      statusApproval: r.status_approval || r.statusApproval || 'VERIFIKASI_BENDAHARA',
      verifiedBendaharaBy: r.verified_bendahara_by || r.verifiedBendaharaBy || '',
      approvedKetuaBy: r.approved_ketua_by || r.approvedKetuaBy || '',
      noKwitansi: r.no_kwitansi || r.noKwitansi || '',
      createdAt,
      pihakTerkait: r.pihak_terkait || r.pihakTerkait || '',
      metode: r.metode || (nominal > limit ? 'TRANSFER_BANK' : 'TUNAI'),
      prokerId: r.proker_id || r.prokerId || null,
      createdBy: r.created_by || r.createdBy || ''
    };
  }

  function toServerTransaction(trx) {
    const t = trx && typeof trx === 'object' ? trx : {};
    return {
      id: t.id || '',
      wilayah_id: t.tenantId || t.wilayahId || 'DPP_PUSAT',
      no_voucher: t.noVoucher || '',
      tipe: t.tipe || 'MASUK',
      kantong_syariah: normalizeKantong(t.kantongSyariah),
      kategori: t.kategori || '',
      nominal: Number(t.nominal) || 0,
      tanggal: t.tanggal || '',
      keterangan: t.keterangan || '',
      bukti_url: t.buktiUrl || '',
      status_approval: t.statusApproval || 'VERIFIKASI_BENDAHARA',
      verified_bendahara_by: t.verifiedBendaharaBy || '',
      approved_ketua_by: t.approvedKetuaBy || '',
      no_kwitansi: t.noKwitansi || '',
      created_at: t.createdAt || t.tanggal || '',
      created_by: t.createdBy || ''
    };
  }

  function ensureKasBucket(db) {
    if (!db.kas || typeof db.kas !== 'object') {
      db.kas = { balances: {}, transactions: [], closings: [] };
    }
    if (!db.kas.balances || typeof db.kas.balances !== 'object') db.kas.balances = {};
    if (!Array.isArray(db.kas.transactions)) db.kas.transactions = [];
    if (!Array.isArray(db.kas.closings)) db.kas.closings = [];
    return db.kas;
  }

  function upsertTransactionInCache(trx) {
    if (typeof State === 'undefined' || typeof State.getDb !== 'function' || !trx) return;
    const db = State.getDb();
    const kas = ensureKasBucket(db);
    const norm = fromServerTransaction(trx);
    const idx = kas.transactions.findIndex(item => item.id === norm.id);
    if (idx !== -1) {
      kas.transactions[idx] = Object.assign({}, kas.transactions[idx], norm);
    } else {
      kas.transactions.unshift(norm);
    }
    return norm;
  }

  function updateBalancesInCache(wilayahId, rawBalances) {
    if (typeof State === 'undefined' || typeof State.getDb !== 'function' || !rawBalances) return;
    const db = State.getDb();
    const kas = ensureKasBucket(db);
    const targetW = wilayahId || 'DPP_PUSAT';
    kas.balances[targetW] = fromServerBalances(rawBalances);
    return kas.balances[targetW];
  }

  // Register module 'kas' with Repo
  if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
    Repo.registerModule('kas', {
      adapters: {
        fromServer: fromServerTransaction,
        fromServerBalances,
        toServer: toServerTransaction
      },
      loaders: [
        {
          action: 'getKeuanganList',
          apply(data, db, ctx) {
            const kas = ensureKasBucket(db);
            const targetW = (data && data.wilayah_id) || (ctx && ctx.tenant) || 'DPP_PUSAT';
            const list = Array.isArray(data && data.list) ? data.list.map(fromServerTransaction) : [];
            if (targetW === 'ALL') {
              kas.transactions = list;
            } else {
              const others = kas.transactions.filter(t => t.tenantId && t.tenantId !== targetW);
              kas.transactions = [...list, ...others];
            }
            if (data && data.saldo && targetW !== 'ALL') {
              kas.balances[targetW] = fromServerBalances(data.saldo);
            }
            if (!kas.saldoAwal || typeof kas.saldoAwal !== 'object') {
              kas.saldoAwal = {};
            }
            if (data && data.saldo_awal && targetW !== 'ALL') {
              kas.saldoAwal[targetW] = fromServerBalances(data.saldo_awal);
            }
            if (data && data.saldo_awal_by_wilayah && typeof data.saldo_awal_by_wilayah === 'object') {
              Object.keys(data.saldo_awal_by_wilayah).forEach((wKey) => {
                kas.saldoAwal[wKey] = fromServerBalances(data.saldo_awal_by_wilayah[wKey]);
              });
            }
          }
        },
        {
          action: 'getKasBalances',
          apply(data, db, ctx) {
            const kas = ensureKasBucket(db);
            const targetW = (data && data.wilayah_id) || (ctx && ctx.tenant) || 'DPP_PUSAT';
            if (data && data.balances && targetW !== 'ALL') {
              kas.balances[targetW] = fromServerBalances(data.balances);
            }
            if (data && data.by_wilayah && typeof data.by_wilayah === 'object') {
              Object.keys(data.by_wilayah).forEach((wKey) => {
                kas.balances[wKey] = fromServerBalances(data.by_wilayah[wKey]);
              });
            }
            if (!kas.saldoAwal || typeof kas.saldoAwal !== 'object') {
              kas.saldoAwal = {};
            }
            if (data && data.saldo_awal && targetW !== 'ALL') {
              kas.saldoAwal[targetW] = fromServerBalances(data.saldo_awal);
            }
            if (data && data.saldo_awal_by_wilayah && typeof data.saldo_awal_by_wilayah === 'object') {
              Object.keys(data.saldo_awal_by_wilayah).forEach((wKey) => {
                kas.saldoAwal[wKey] = fromServerBalances(data.saldo_awal_by_wilayah[wKey]);
              });
            }
            if (data && Number(data.cash_buffer_limit) > 0) {
              kas.cashBufferLimit = Number(data.cash_buffer_limit);
              if (typeof CONFIG !== 'undefined') {
                CONFIG.CASH_BUFFER_LIMIT = Number(data.cash_buffer_limit);
              }
            }
          }
        }
      ]
    });
  }

  // Register DemoBackend handlers for offline/demo mode
  if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
    function handlePayment(payload, session, readOnly) {
      const user = session?.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi berakhir.' };
      const actor = { id: user.id, tenant: user.homeTenantId || user.tenantId, role: user.role };
      const db = State.getDb();
      const events = (db.paymentDecisions || []).filter(item => item.wilayah_id === actor.tenant);
      const input = readOnly ? { wilayah_id: payload.wilayah_id, action_type: 'LIST' } : payload;
      const result = PaymentDestinations.process(actor, input, events, 'PAY-' + Date.now() + '-' + Math.random().toString(36).slice(2));
      if (result.ok && result.data.event) {
        const event = result.data.event;
        (db.paymentDecisions ||= []).push(event);
        State.saveDatabase();
        State.logAudit('DESTINATION_' + event.status, 'PaymentDestination', event.id, { version: event.version });
      }
      return result;
    }
    DemoBackend.register('getPaymentRegistry', (payload, session) => handlePayment(payload, session, true));
    DemoBackend.register('processPaymentDecision', (payload, session) => handlePayment(payload, session, false));

    function requireDemoSession(session) {
      if (!session || !session.user) {
        return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi demo tidak ditemukan. Silakan masuk kembali.' };
      }
      if (session.user.role === 'kader_biasa' || session.user.isPengurus === false) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Kader biasa tidak berwenang mengakses modul keuangan pengurus.' };
      }
      return { ok: true, user: session.user };
    }

    function resolveDemoWilayah(user, requestedWilayah) {
      if (!user) return 'DPP_PUSAT';
      if (user.isNationalExecutive) {
        return requestedWilayah || user.tenantId || 'DPP_PUSAT';
      }
      return user.tenantId || 'DPP_PUSAT';
    }

    function assertDemoMutationRoles(user, allowedRoles, deniedMessage) {
      if (user.role === 'pembina' || user.role === 'pengawas') {
        return {
          ok: false,
          code: 'READ_ONLY_ROLE',
          error: 'Peran Pembina/Pengawas bersifat Read-Only dan tidak diizinkan melakukan mutasi kas.'
        };
      }
      if (!allowedRoles.includes(user.role)) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          error: deniedMessage || 'Peran Anda tidak memiliki wewenang untuk tindakan keuangan ini.'
        };
      }
      return { ok: true };
    }

    function assertDemoReadRoles(user) {
      const allowedRoles = ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas'];
      if (!allowedRoles.includes(String(user && user.role || ''))) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          error: 'Peran Anda tidak berwenang membaca data kas.'
        };
      }
      return { ok: true };
    }

    function validateCashBufferRule(metode, nominal) {
      const cleanMethod = String(metode || '').toUpperCase().trim();
      const limit = getCashBufferLimit();
      if ((cleanMethod === 'TUNAI' || cleanMethod === 'CASH') && Number(nominal) > limit) {
        return {
          ok: false,
          code: 'VALIDATION',
          error: `Aturan Cash Buffer: Transaksi tunai melebihi batas maksimal Rp ${limit.toLocaleString('id-ID')}. Transaksi di atas plafon wajib menggunakan TRANSFER_BANK resmi yayasan.`
        };
      }
      return { ok: true, limit };
    }

    function validateShariaRule(kantong, kategori, keterangan) {
      if (typeof State !== 'undefined' && typeof State.validateShariaExpense === 'function') {
        const res = State.validateShariaExpense(kantong, kategori, keterangan);
        if (res && res.valid === false) {
          return {
            ok: false,
            code: 'SHARIA_GUARD',
            error: res.error || res.reason || 'PELANGGARAN SYARIAH: Pengeluaran tidak sesuai akad kantong syariah.'
          };
        }
      }
      return { ok: true };
    }

    function validateDemoAttachment(payload) {
      if (!payload || !payload.bukti_base64) return { ok: true, url: payload && payload.bukti_url ? String(payload.bukti_url) : '' };
      const mime = String(payload.mime_type || '').toLowerCase().trim();
      if (!ALLOWED_UPLOAD_MIMES.includes(mime)) {
        return {
          ok: false,
          code: 'VALIDATION',
          error: 'Format bukti kas tidak didukung. Gunakan WebP, JPEG, PNG, atau PDF.'
        };
      }
      const b64 = String(payload.bukti_base64).replace(/^data:[^;]+;base64,/, '');
      const approxBytes = Math.floor((b64.length * 3) / 4);
      const maxBytes = mime === 'application/pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
      if (approxBytes > maxBytes) {
        return {
          ok: false,
          code: 'VALIDATION',
          error: mime === 'application/pdf'
            ? 'Ukuran berkas PDF melebihi batas maksimal 5 MB.'
            : 'Ukuran gambar bukti kas melebihi batas maksimal 500 KB.'
        };
      }
      return {
        ok: true,
        url: `https://drive.google.com/apii/03_BUKTI_KAS/${encodeURIComponent(payload.file_name || 'bukti-kas')}`
      };
    }

    function nextDemoVoucherSeq(transactions, prefix) {
      let maxSeq = 0;
      (transactions || []).forEach((t) => {
        const v = String(t.noVoucher || '');
        if (v.startsWith(prefix)) {
          const tail = parseInt(v.slice(prefix.length).replace(/^\D+/, ''), 10);
          if (!isNaN(tail) && tail > maxSeq) maxSeq = tail;
        }
      });
      return String(maxSeq + 1).padStart(3, '0');
    }

    function getCurrentYm() {
      const now = new Date();
      return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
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

    DemoBackend.register('getKeuanganList', (payload = {}, session, { getDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoReadRoles(auth.user);
      if (!roleGuard.ok) return roleGuard;
      const db = getDb();
      const kas = ensureKasBucket(db);
      const targetW = resolveDemoWilayah(auth.user, payload.wilayah_id);

      const list = targetW === 'ALL'
        ? kas.transactions.slice()
        : kas.transactions.filter(t => !t.tenantId || t.tenantId === targetW);
      const bal = kas.balances[targetW] || {};

      return {
        ok: true,
        data: {
          wilayah_id: targetW,
          saldo: toServerBalances(bal),
          list: list.map(toServerTransaction)
        }
      };
    });

    DemoBackend.register('getKasBalances', (payload = {}, session, { getDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoReadRoles(auth.user);
      if (!roleGuard.ok) return roleGuard;
      const db = getDb();
      const kas = ensureKasBucket(db);
      const targetW = resolveDemoWilayah(auth.user, payload.wilayah_id);
      const byWilayah = {};
      Object.keys(kas.balances).forEach((wKey) => {
        if (targetW === 'ALL' || wKey === targetW) {
          byWilayah[wKey] = toServerBalances(kas.balances[wKey]);
        }
      });
      const targetBal = kas.balances[targetW] || { ZAKAT: 0, INFAQ_DAKWAH: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
      return {
        ok: true,
        data: {
          wilayah_id: targetW,
          balances: toServerBalances(targetBal),
          cash_buffer_limit: getCashBufferLimit(),
          by_wilayah: byWilayah
        }
      };
    });

    DemoBackend.register('getCausesList', (payload = {}, session, { getDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      if (!['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas'].includes(auth.user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang melihat daftar program donasi internal.' };
      }
      const db = getDb() || {};
      const targetW = resolveDemoWilayah(auth.user, payload.wilayah_id);
      const causes = Array.isArray(db.causes) ? db.causes : [];
      const list = causes
        .filter(cause => targetW === 'ALL' || !cause.tenantId || cause.tenantId === targetW)
        .map(cause => ({
          id: cause.id || '',
          wilayah_id: cause.tenantId || 'DPP_PUSAT',
          judul_program: cause.title || cause.judulProgram || '',
          divisi_kode: cause.divisiKode || cause.kantongSyariah || '',
          target_nominal: Number(cause.target || cause.targetNominal) || 0,
          terkumpul_nominal: Number(cause.current || cause.terkumpulNominal) || 0,
          deskripsi: cause.description || cause.deskripsi || '',
          banner_url: cause.bannerUrl || cause.banner_url || '',
          status: cause.status || (cause.isActive === false ? 'NONAKTIF' : 'AKTIF'),
          expires_at: cause.expiresAt || cause.expires_at || ''
        }));
      return { ok: true, data: { list } };
    });

    DemoBackend.register('saveKasMasuk', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'bendahara', 'ketua'],
        'Hanya Bendahara Umum / DPW atau Ketua yang berwenang mencatat kas masuk (BKM).'
      );
      if (!roleGuard.ok) return roleGuard;

      const nominal = Number(payload.nominal) || 0;
      const keterangan = String(payload.keterangan || '').trim();
      if (nominal <= 0 || !keterangan) {
        return { ok: false, code: 'VALIDATION', error: 'Nominal (> 0) dan uraian transaksi kas masuk wajib diisi.' };
      }

      const metode = String(payload.metode || 'TRANSFER_BANK').toUpperCase().trim();
      const bufferGuard = validateCashBufferRule(metode, nominal);
      if (!bufferGuard.ok) return bufferGuard;

      const uploadGuard = validateDemoAttachment(payload);
      if (!uploadGuard.ok) return uploadGuard;

      const db = getDb();
      const kas = ensureKasBucket(db);
      const wilayahId = resolveDemoWilayah(auth.user, payload.wilayah_id);
      const kantong = normalizeKantong(payload.kantong_syariah || 'INFAQ_DAKWAH');
      const kategori = String(payload.kategori || 'Infaq Dakwah Umum').trim();
      const ym = getCurrentYm();
      const seq = nextDemoVoucherSeq(kas.transactions, `BKM-${ym}-`);
      const noVoucher = `BKM-${ym}-${seq}`;
      const noKwitansi = `KW-IN-${ym}-${seq}`;
      const actorName = auth.user.fullName || auth.user.username;

      let ketuaName = actorName;
      if (typeof Auth !== 'undefined' && typeof Auth.resolveOfficerContact === 'function') {
        const k = Auth.resolveOfficerContact('ketua', wilayahId);
        if (k && k.name) ketuaName = k.name;
      }

      const newTrx = {
        id: 'KEU-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        tenantId: wilayahId,
        wilayahId,
        tanggal: normalizeDate(payload.tanggal) || formatToday(),
        tipe: 'MASUK',
        kantongSyariah: kantong,
        kategori,
        nominal,
        noVoucher,
        noKwitansi,
        keterangan,
        pihakTerkait: 'Jamaah / Donatur',
        metode,
        statusApproval: 'APPROVED',
        verifiedBendaharaBy: actorName,
        approvedKetuaBy: ketuaName,
        buktiUrl: uploadGuard.url || '#',
        createdAt: formatNow()
      };

      kas.transactions.unshift(newTrx);
      if (!kas.balances[wilayahId]) {
        kas.balances[wilayahId] = { ZAKAT: 0, INFAQ_DAKWAH: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
      }
      kas.balances[wilayahId][kantong] = (Number(kas.balances[wilayahId][kantong]) || 0) + nominal;

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('RECORD_BKM', 'Keuangan', newTrx.id, { voucher: noVoucher, wallet: kantong, nominal });
      }
      saveDb();

      return {
        ok: true,
        data: {
          transaction: toServerTransaction(newTrx),
          balances: toServerBalances(kas.balances[wilayahId]),
          message: 'Kas masuk berhasil dibukukan dan kwitansi resmi siap dicetak.'
        }
      };
    });

    DemoBackend.register('ajukanKasKeluar', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'bendahara', 'ketua', 'sekretaris', 'ketua_divisi'],
        'Peran Anda tidak berwenang mengajukan permohonan kas keluar (BKK).'
      );
      if (!roleGuard.ok) return roleGuard;

      const nominal = Number(payload.nominal) || 0;
      const keterangan = String(payload.keterangan || '').trim();
      if (nominal <= 0 || !keterangan) {
        return { ok: false, code: 'VALIDATION', error: 'Nominal (> 0) dan uraian pengeluaran kas wajib diisi.' };
      }

      const metode = String(payload.metode || (nominal > getCashBufferLimit() ? 'TRANSFER_BANK' : 'TUNAI')).toUpperCase().trim();
      const bufferGuard = validateCashBufferRule(metode, nominal);
      if (!bufferGuard.ok) return bufferGuard;

      const kantong = normalizeKantong(payload.kantong_syariah || 'INFAQ_DAKWAH');
      const kategori = String(payload.kategori || 'Operasional Kegiatan').trim();
      const shariaGuard = validateShariaRule(kantong, kategori, keterangan);
      if (!shariaGuard.ok) return shariaGuard;

      const uploadGuard = validateDemoAttachment(payload);
      if (!uploadGuard.ok) return uploadGuard;

      const db = getDb();
      const kas = ensureKasBucket(db);
      const wilayahId = resolveDemoWilayah(auth.user, payload.wilayah_id);
      const bal = kas.balances[wilayahId] || {};
      if ((Number(bal[kantong]) || 0) < nominal) {
        return {
          ok: false,
          code: 'VALIDATION',
          error: `Saldo kantong ${kantong} tidak mencukupi (tersedia Rp ${(Number(bal[kantong]) || 0).toLocaleString('id-ID')}).`
        };
      }

      const seq = nextDemoVoucherSeq(kas.transactions, 'DRAFT-BKK-');
      const draftVoucher = `DRAFT-BKK-${seq}`;
      const newTrx = {
        id: 'KEU-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        tenantId: wilayahId,
        wilayahId,
        tanggal: normalizeDate(payload.tanggal) || formatToday(),
        tipe: 'KELUAR',
        kantongSyariah: kantong,
        kategori,
        nominal,
        noVoucher: draftVoucher,
        noKwitansi: '',
        keterangan,
        pihakTerkait: auth.user.fullName || 'Divisi Pelaksana',
        metode,
        statusApproval: 'VERIFIKASI_BENDAHARA',
        verifiedBendaharaBy: '',
        approvedKetuaBy: '',
        buktiUrl: uploadGuard.url || '#',
        createdAt: formatNow()
      };

      kas.transactions.unshift(newTrx);
      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('SUBMIT_BKK_DRAFT', 'Keuangan', newTrx.id, { voucher: draftVoucher, wallet: kantong, nominal });
      }
      saveDb();

      return {
        ok: true,
        data: {
          transaction: toServerTransaction(newTrx),
          message: 'Permohonan kas keluar berhasil diajukan untuk verifikasi nota oleh Bendahara.'
        }
      };
    });

    DemoBackend.register('verifyKasBendahara', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'bendahara'],
        'Hanya Bendahara yang berwenang melakukan Verifikasi Kas Tahap 1.'
      );
      if (!roleGuard.ok) return roleGuard;

      const keuId = payload.keuangan_id || payload.id;
      if (!keuId) {
        return { ok: false, code: 'VALIDATION', error: 'ID transaksi kas wajib diisi.' };
      }

      const db = getDb();
      const kas = ensureKasBucket(db);
      const trx = kas.transactions.find(t => t.id === keuId);
      if (!trx) {
        return { ok: false, code: 'NOT_FOUND', error: 'Voucher kas tidak ditemukan.' };
      }
      if (!auth.user.isNationalExecutive && trx.tenantId !== auth.user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda tidak berwenang memverifikasi transaksi wilayah lain.' };
      }

      const awaitingStage1 = trx.statusApproval === 'DRAFT' ||
        trx.statusApproval === 'PENDING_BENDAHARA' ||
        trx.statusApproval === 'VERIFIKASI_BENDAHARA';
      if (!awaitingStage1 && trx.statusApproval !== 'VERIFIED_BENDAHARA') {
        return {
          ok: false,
          code: 'VALIDATION',
          error: `Status voucher saat ini (${trx.statusApproval}) tidak berada pada antrean verifikasi Bendahara.`
        };
      }

      const isVerified = payload.is_verified !== false;
      const isPublicDonation = Boolean(
        String(trx.tipe || '').toUpperCase() === 'MASUK' &&
        (String(trx.createdBy || '').toUpperCase() === 'PUBLIK' ||
          String(trx.noVoucher || '').toUpperCase().startsWith('INV-') ||
          trx.isPublicDonation)
      );

      if (isPublicDonation && (auth.user.role !== 'bendahara' || (auth.user.homeTenantId || auth.user.tenantId) !== trx.tenantId)) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Hanya Bendahara wilayah penerima yang dapat mencocokkan donasi.' };
      }
      if (isVerified && isPublicDonation) {
        if (trx.destinationId && !PaymentDestinations.published((db.paymentDecisions || []).filter(e => e.wilayah_id === trx.tenantId))
          .some(a => a.id === trx.destinationId && a.tipe_akun === 'BANK')) {
          return { ok: false, code: 'PAYMENT_DESTINATION_UNAVAILABLE', error: 'Rekening berubah. Periksa mutasi secara terpisah.' };
        }
        const cause = trx.causeId && (db.causes || []).find(c => c.id === trx.causeId && c.tenantId === trx.tenantId);
        if (trx.causeId && (!cause || !['ACTIVE', 'AKTIF'].includes(String(cause.status || 'AKTIF').toUpperCase()))) return { ok: false, code: 'CAUSE_UNAVAILABLE', error: 'Program perlu ditinjau sebelum pencatatan.' };
        const ym = getCurrentYm();
        const seq = nextDemoVoucherSeq(kas.transactions.map(item => ({ noVoucher: item.noKwitansi || '' })), `KW/BKM/${ym}/`);
        const wilayahId = trx.tenantId || 'DPP_PUSAT';
        if (!kas.balances[wilayahId]) {
          kas.balances[wilayahId] = { ZAKAT: 0, INFAQ_DAKWAH: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
        }
        const kantong = normalizeKantong(trx.kantongSyariah);
        trx.statusApproval = 'APPROVED';
        trx.verifiedBendaharaBy = auth.user.fullName || auth.user.username;
        trx.approvedAt = State.formatTanggal(new Date());
        if (cause) {
          cause.current = Number(cause.current || cause.terkumpulNominal || 0) + Number(trx.nominal);
          cause.terkumpulNominal = cause.current;
          cause.donorsCount = Number(cause.donorsCount || 0) + 1;
        }
        trx.noKwitansi = `KW/BKM/${ym}/${seq}`;
        kas.balances[wilayahId][kantong] = (Number(kas.balances[wilayahId][kantong]) || 0) + Number(trx.nominal || 0);

        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('VERIFY_PUBLIC_DONATION_BKM', 'Keuangan', keuId, {
            voucher: trx.noVoucher,
            kwitansi: trx.noKwitansi,
            nominal: trx.nominal
          });
        }
        saveDb();
        return {
          ok: true,
          data: {
            transaction: toServerTransaction(trx),
            balances: toServerBalances(kas.balances[wilayahId]),
            message: `Mutasi infaq publik cocok! Kwitansi resmi ${trx.noKwitansi} terbit.`
          }
        };
      }

      trx.statusApproval = isVerified ? 'VERIFIKASI_KETUM' : 'REJECTED';
      trx.verifiedBendaharaBy = auth.user.fullName || auth.user.username;

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('VERIFY_KAS_BENDAHARA', 'Keuangan', keuId, {
          voucher: trx.noVoucher,
          status: trx.statusApproval,
          catatan: payload.catatan || ''
        });
      }
      saveDb();

      return {
        ok: true,
        data: {
          transaction: toServerTransaction(trx),
          message: isVerified
            ? 'Voucher lolos verifikasi Bendahara, diteruskan ke Ketua.'
            : 'Pengajuan kas keluar ditolak Bendahara.'
        }
      };
    });

    DemoBackend.register('approveKasKetua', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'ketua'],
        'Hanya Ketua yang berwenang melakukan Pengesahan Pencairan Kas Tahap 2.'
      );
      if (!roleGuard.ok) return roleGuard;

      const keuId = payload.keuangan_id || payload.id;
      if (!keuId) {
        return { ok: false, code: 'VALIDATION', error: 'ID transaksi kas wajib diisi.' };
      }

      const db = getDb();
      const kas = ensureKasBucket(db);
      const trx = kas.transactions.find(t => t.id === keuId);
      if (!trx) {
        return { ok: false, code: 'NOT_FOUND', error: 'Voucher kas tidak ditemukan.' };
      }
      if (!auth.user.isNationalExecutive && trx.tenantId !== auth.user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda tidak berwenang mengesahkan transaksi wilayah lain.' };
      }
      if (trx.statusApproval === 'APPROVED') {
        return { ok: false, code: 'VALIDATION', error: 'Voucher kas ini sudah berstatus APPROVED sebelumnya.' };
      }

      const isApproved = payload.is_approved !== false;
      if (!isApproved) {
        trx.statusApproval = 'REJECTED';
        trx.approvedKetuaBy = auth.user.fullName || auth.user.username;
        if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
          State.logAudit('REJECT_KAS_KETUA', 'Keuangan', keuId, { reason: payload.catatan || '' });
        }
        saveDb();
        return {
          ok: true,
          data: {
            transaction: toServerTransaction(trx),
            message: 'Pencairan kas ditolak oleh Ketua.'
          }
        };
      }

      if (trx.tipe === 'KELUAR') {
        const shariaGuard = validateShariaRule(trx.kantongSyariah, trx.kategori, trx.keterangan);
        if (!shariaGuard.ok) return shariaGuard;

        const bufferGuard = validateCashBufferRule(trx.metode, trx.nominal);
        if (!bufferGuard.ok) return bufferGuard;
      }

      const wilayahId = trx.tenantId || 'DPP_PUSAT';
      if (!kas.balances[wilayahId]) {
        kas.balances[wilayahId] = { ZAKAT: 0, INFAQ_DAKWAH: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
      }
      const kantong = normalizeKantong(trx.kantongSyariah);
      const bal = kas.balances[wilayahId];
      if (trx.tipe === 'KELUAR' && (Number(bal[kantong]) || 0) < Number(trx.nominal || 0)) {
        return {
          ok: false,
          code: 'VALIDATION',
          error: `Saldo kantong ${kantong} tidak mencukupi untuk pencairan ini.`
        };
      }

      const ym = getCurrentYm();
      const seq = nextDemoVoucherSeq(kas.transactions, `BKK-${ym}-`);
      trx.statusApproval = 'APPROVED';
      trx.approvedKetuaBy = auth.user.fullName || auth.user.username;
      trx.noVoucher = `BKK-${ym}-${seq}`;
      trx.noKwitansi = `KW-OUT-${ym}-${seq}`;

      if (trx.tipe === 'KELUAR') {
        bal[kantong] = Math.max(0, (Number(bal[kantong]) || 0) - Number(trx.nominal || 0));
      }

      if (trx.prokerId && Array.isArray(db.proker)) {
        const linkedProker = db.proker.find(p => p.id === trx.prokerId);
        if (linkedProker) {
          linkedProker.realisasiDana = (Number(linkedProker.realisasiDana) || 0) + Number(trx.nominal || 0);
          if (linkedProker.status === 'PAGU_DISETUJUI' || linkedProker.status === 'PENCAIRAN_PROSES') {
            linkedProker.status = 'BERJALAN';
          }
        }
      }

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('APPROVE_KAS_KETUA', 'Keuangan', keuId, {
          voucher: trx.noVoucher,
          nominal: trx.nominal,
          prokerId: trx.prokerId || null
        });
      }
      saveDb();

      return {
        ok: true,
        data: {
          transaction: toServerTransaction(trx),
          balances: toServerBalances(bal),
          message: 'Pengeluaran kas telah disahkan resmi oleh Ketua. Saldo buku kas terpotong dan kwitansi dual-slip siap dicetak.'
        }
      };
    });

    DemoBackend.register('generateMonthlyClosing', (payload = {}, session, { getDb, saveDb }) => {
      const auth = requireDemoSession(session);
      if (!auth.ok) return auth;
      const roleGuard = assertDemoMutationRoles(
        auth.user,
        ['superadmin', 'bendahara', 'ketua'],
        'Tutup buku PSAK 409 hanya dapat dijalankan oleh Bendahara atau Ketua.'
      );
      if (!roleGuard.ok) return roleGuard;

      const db = getDb();
      const kas = ensureKasBucket(db);
      const wilayahId = resolveDemoWilayah(auth.user, payload.wilayah_id);
      const bal = kas.balances[wilayahId] || { ZAKAT: 0, INFAQ_DAKWAH: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
      const scopedTrx = kas.transactions.filter(t => !t.tenantId || t.tenantId === wilayahId);
      const now = new Date();
      const monthsId = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      const periodeBulan = `${monthsId[now.getMonth()]} ${now.getFullYear()}`;
      const generatedAt = formatNow();
      const closingReport = {
        wilayah_id: wilayahId,
        periode_bulan: periodeBulan,
        saldo_akhir: toServerBalances(bal),
        total_mutasi: scopedTrx.length,
        generated_at: generatedAt,
        generated_by: auth.user.username
      };

      kas.closings.unshift({
        id: 'CLS-' + now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0'),
        tenantId: wilayahId,
        periode: periodeBulan,
        tanggalClosing: formatToday(),
        saldoAkhir: closingReport.saldo_akhir.total,
        statusPsak409: 'RECONCILED_AUDITED',
        auditedBy: auth.user.fullName || auth.user.username
      });

      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('MONTHLY_CLOSING_GENERATED', 'Keuangan', wilayahId, closingReport);
      }
      saveDb();

      return {
        ok: true,
        data: {
          closing_report: closingReport,
          message: 'Laporan rekonsiliasi kas bulanan berhasil digenerate untuk Dewan Pengawas.'
        }
      };
    });
  }

  const KasModule = {
    DEFAULT_CASH_BUFFER_LIMIT,
    getCashBufferLimit,
    normalizeKantong,
    formatTerbilang,
    fromServerBalances,
    toServerBalances,
    fromServerTransaction,
    toServerTransaction,
    upsertTransactionInCache,
    updateBalancesInCache
  };

  if (typeof window !== 'undefined') {
    window.KasModule = KasModule;
  }
})();
