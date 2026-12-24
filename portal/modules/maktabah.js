/**
 * SIAP APII Enterprise v3.2.0 - Module Maktabah, Konsultasi Aqidah & Risalah Pleno
 * Adapters (Sheet_Knowledge_Base, Sheet_Consultations, Sheet_Meetings), Repo registration, and DemoBackend handlers.
 */
const MaktabahModule = (() => {
  let cache = {
    knowledgeBase: [],
    consultations: [],
    consultationsRestricted: false,
    meetings: [],
    tenant: null,
    loaded: false
  };

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function formatDateDDMMYYYY(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateDDMMYYYY === 'function') {
      return Adapters.normalizeDateDDMMYYYY(val);
    }
    return String(val);
  }

  function formatDateTimeDDMMYYYY(d = new Date()) {
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateTimeDDMMYYYY === 'function') {
      return Adapters.normalizeDateTimeDDMMYYYY(d);
    }
    if (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') {
      return State.formatWaktu(d);
    }
    return String(d);
  }

  function canAccessConsultations(user) {
    if (!user) return false;
    if (['superadmin', 'ketua', 'pembina', 'pengawas'].includes(user.role)) return true;
    if (user.role === 'ketua_divisi') {
      const div = String(user.divisi || '').toLowerCase();
      return div === 'litbang' || div === 'dakwah';
    }
    return false;
  }

  function parseActionItems(raw) {
    let items = [];
    if (Array.isArray(raw)) {
      items = raw;
    } else if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) items = parsed;
      } catch (e) {
        items = [];
      }
    }
    return items.map((a) => {
      if (!a || typeof a !== 'object') {
        return { task: String(a || ''), pic: 'Divisi Terkait', deadline: '', status: 'PROGRES', dispatchedTo: null };
      }
      return {
        task: a.task || '',
        pic: a.pic || 'Divisi Terkait',
        deadline: formatDateDDMMYYYY(a.deadline),
        status: a.status || 'PROGRES',
        dispatchedTo: a.dispatchedTo || a.dispatched_to || null,
        disposisiId: a.disposisiId || a.disposisi_id || '',
        disposisiNo: a.disposisiNo || a.disposisi_no || ''
      };
    });
  }

  const fromServer = {
    knowledgeBase(row) {
      if (!row || typeof row !== 'object') return null;
      return {
        id: row.id || '',
        kategori: row.kategori || 'Umum',
        topik: row.topik || '',
        dalilText: row.dalil_text || row.dalilText || '',
        sumberReferensi: row.sumber_referensi || row.sumberReferensi || '-',
        kataKunci: row.kata_kunci || row.kataKunci || '',
        curatedBy: row.curated_by || row.curatedBy || 'Tim Litbang APII',
        updatedAt: formatDateDDMMYYYY(row.updated_at || row.updatedAt)
      };
    },

    consultation(row) {
      if (!row || typeof row !== 'object') return null;
      return {
        id: row.id || '',
        tokenHash: row.token_hash || row.tokenHash || 'TERENKRIPSI_SHA256',
        tiketNo: row.tiket_no || row.tiketNo || '',
        topik: row.topik || '',
        pertanyaan: row.pertanyaan || '',
        jawaban: row.jawaban || '',
        status: row.status || 'MENUNGGU_JAWABAN',
        createdAt: formatDateDDMMYYYY(row.created_at || row.createdAt),
        answeredAt: formatDateDDMMYYYY(row.answered_at || row.answeredAt),
        curatedBy: row.curated_by || row.curatedBy || 'Tim Pakar APII'
      };
    },

    meeting(row) {
      if (!row || typeof row !== 'object') return null;
      const parafPimpinan = row.paraf_pimpinan || row.parafPimpinan || '';
      const explicitKetua = row.paraf_ketua || row.parafKetua || '';
      const inferredKetua = explicitKetua || (/ketua|dio pratama/i.test(parafPimpinan) ? parafPimpinan : '');
      return {
        id: row.id || '',
        tenantId: row.wilayah_id || row.tenant_id || row.tenantId || 'DPP_PUSAT',
        wilayahId: row.wilayah_id || row.tenant_id || row.tenantId || 'DPP_PUSAT',
        judulRapat: row.judul_rapat || row.judulRapat || '',
        tanggal: formatDateDDMMYYYY(row.tanggal),
        notulenText: row.notulen_text || row.notulenText || '',
        actionItems: parseActionItems(row.action_items || row.actionItems || row.action_items_json),
        dokumentasiUrl: row.dokumentasi_url || row.dokumentasiUrl || '#',
        pimpinanRapat: row.pimpinan_rapat || row.pimpinanRapat || parafPimpinan || row.created_by || 'Pimpinan Rapat',
        parafPimpinan,
        parafKetua: inferredKetua,
        parafAt: formatDateDDMMYYYY(row.paraf_at || row.parafAt || ''),
        peserta: row.peserta || '',
        createdBy: row.created_by || row.createdBy || ''
      };
    }
  };

  function syncStateCache() {
    if (!isDemoMode() && typeof State !== 'undefined' && typeof State.patchDb === 'function') {
      State.patchDb({
        knowledgeBase: cache.knowledgeBase.slice(),
        consultations: cache.consultations.slice(),
        meetings: cache.meetings.slice()
      });
    }
  }

  function upsertConsultation(rawConsultation) {
    const adapted = fromServer.consultation(rawConsultation);
    if (!adapted) return null;
    const idx = cache.consultations.findIndex(c => c.id === adapted.id || c.tiketNo === adapted.tiketNo);
    if (idx >= 0) cache.consultations[idx] = adapted;
    else cache.consultations.unshift(adapted);
    syncStateCache();
    return adapted;
  }

  function upsertMeeting(rawMeeting) {
    const adapted = fromServer.meeting(rawMeeting);
    if (!adapted) return null;
    const idx = cache.meetings.findIndex(m => m.id === adapted.id);
    if (idx >= 0) cache.meetings[idx] = adapted;
    else cache.meetings.unshift(adapted);
    syncStateCache();
    return adapted;
  }

  function markMeetingItemDispatched(meetingId, itemIdx, dispatchedLabel, linkMeta = {}) {
    const updateItems = (list) => {
      const m = (list || []).find(x => x.id === meetingId);
      if (m && Array.isArray(m.actionItems) && m.actionItems[itemIdx]) {
        m.actionItems[itemIdx].dispatchedTo = dispatchedLabel;
        if (linkMeta && linkMeta.disposisiId) {
          m.actionItems[itemIdx].disposisiId = linkMeta.disposisiId;
        }
        if (linkMeta && linkMeta.disposisiNo) {
          m.actionItems[itemIdx].disposisiNo = linkMeta.disposisiNo;
        }
      }
    };
    updateItems(cache.meetings);
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      updateItems(db.meetings);
      if (typeof State.saveDatabase === 'function') State.saveDatabase();
    } else {
      syncStateCache();
    }
  }

  function getKnowledgeBase() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      return Array.isArray(db.knowledgeBase) ? db.knowledgeBase.slice() : [];
    }
    return cache.knowledgeBase.slice();
  }

  function getConsultations() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      return Array.isArray(db.consultations) ? db.consultations.slice() : [];
    }
    return cache.consultations.slice();
  }

  function isConsultationsRestricted() {
    return Boolean(cache.consultationsRestricted);
  }

  function getMeetings() {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.getDb === 'function') {
      const db = State.getDb();
      return Array.isArray(db.meetings) ? db.meetings.slice() : [];
    }
    return cache.meetings.slice();
  }

  function resetCache() {
    cache = {
      knowledgeBase: [],
      consultations: [],
      consultationsRestricted: false,
      meetings: [],
      tenant: null,
      loaded: false
    };
  }

  // Demo backend handlers (active only in Demo Mode)
  function isNationalExec(user) {
    if (!user) return false;
    if (user.role === 'superadmin') return true;
    if (user.isNationalExecutive) return true;
    return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role) && user.tenantId === 'DPP_PUSAT';
  }

  function resolveAuthorizedWilayah(session, reqWilayah) {
    const user = session && session.user;
    const baseTenant = (user && user.tenantId) || 'DPP_PUSAT';
    if (isNationalExec(user)) {
      return reqWilayah || baseTenant;
    }
    return baseTenant;
  }

  function isReadOnly(user) {
    return Boolean(user && (user.role === 'pembina' || user.role === 'pengawas'));
  }

  function toSnakeKb(kb) {
    return {
      id: kb.id,
      kategori: kb.kategori || '',
      topik: kb.topik || '',
      dalil_text: kb.dalilText || '',
      sumber_referensi: kb.sumberReferensi || '',
      kata_kunci: kb.kataKunci || '',
      curated_by: kb.curatedBy || '',
      updated_at: kb.updatedAt || ''
    };
  }

  function toSnakeConsultation(c) {
    return {
      id: c.id,
      wilayah_id: c.tenantId || c.wilayahId || 'DPP_PUSAT',
      tiket_no: c.tiketNo || '',
      topik: c.topik || '',
      pertanyaan: c.pertanyaan || '',
      jawaban: c.jawaban || '',
      status: c.status || 'MENUNGGU_JAWABAN',
      created_at: c.createdAt || '',
      answered_at: c.answeredAt || '',
      curated_by: c.curatedBy || ''
    };
  }

  function toSnakeMeeting(m) {
    return {
      id: m.id,
      wilayah_id: m.tenantId || 'DPP_PUSAT',
      judul_rapat: m.judulRapat || '',
      tanggal: m.tanggal || '',
      notulen_text: m.notulenText || '',
      action_items: Array.isArray(m.actionItems) ? m.actionItems : [],
      dokumentasi_url: m.dokumentasiUrl || '',
      paraf_pimpinan: m.parafPimpinan || m.pimpinanRapat || '',
      paraf_ketua: m.parafKetua || (/ketua|dio pratama/i.test(m.parafPimpinan || '') ? m.parafPimpinan : ''),
      paraf_at: m.parafAt || '',
      pimpinan_rapat: m.pimpinanRapat || '',
      peserta: m.peserta || '',
      created_by: m.createdBy || ''
    };
  }

  function registerDemoHandlers() {
    if (typeof DemoBackend === 'undefined' || typeof DemoBackend.register !== 'function') return;

    DemoBackend.register('searchKnowledgeBase', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };

      const q = String(payload.query || '').trim().toLowerCase();
      const kat = String(payload.kategori || '').trim();
      const db = ctx.getDb();
      const list = (db.knowledgeBase || [])
        .filter((kb) => {
          const matchCat = !kat || kb.kategori === kat;
          const hay = `${kb.topik || ''} ${kb.dalilText || ''} ${kb.kataKunci || ''} ${kb.kategori || ''}`.toLowerCase();
          const matchQ = !q || hay.includes(q);
          return matchCat && matchQ;
        })
        .map(toSnakeKb);
      return { ok: true, data: { list } };
    });

    DemoBackend.register('getConsultationsList', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (!canAccessConsultations(user)) {
        const isDiv = user.role === 'ketua_divisi';
        return {
          ok: false,
          code: isDiv ? 'DIVISION_FORBIDDEN' : 'FORBIDDEN_ROLE',
          error: isDiv
            ? 'Meja Konsultasi Aqidah khusus untuk Divisi Litbang atau Dakwah.'
            : 'Anda tidak memiliki akses ke Meja Konsultasi Aqidah.'
        };
      }
      const db = ctx.getDb();
      const targetWilayah = resolveAuthorizedWilayah(session, payload.wilayah_id);
      const list = (db.consultations || [])
        .filter(c => targetWilayah === 'ALL' || (c.tenantId || c.wilayahId || 'DPP_PUSAT') === targetWilayah)
        .map(toSnakeConsultation);
      return { ok: true, data: { list } };
    });

    DemoBackend.register('answerConsultation', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (isReadOnly(user)) {
        return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang menjawab konsultasi.' };
      }
      if (!['superadmin', 'ketua', 'ketua_divisi'].includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Anda tidak memiliki otoritas menjawab konsultasi.' };
      }
      if (user.role === 'ketua_divisi') {
        const div = String(user.divisi || '').toLowerCase();
        if (div !== 'litbang' && div !== 'dakwah') {
          return { ok: false, code: 'DIVISION_FORBIDDEN', error: 'Hanya Dewan Pakar Litbang/Dakwah atau Ketua yang berwenang menjawab konsultasi.' };
        }
      }

      const targetId = payload.id || payload.tiket_no;
      const jawaban = String(payload.jawaban || '').trim();
      if (!targetId || !jawaban) {
        return { ok: false, code: 'VALIDATION', error: 'ID tiket dan jawaban wajib diisi.' };
      }
      if (jawaban.length < 15) {
        return { ok: false, code: 'VALIDATION', error: 'Jawaban konsultasi wajib diisi minimal 15 karakter!' };
      }

      const db = ctx.getDb();
      const ticket = (db.consultations || []).find(c => c.id === targetId || c.tiketNo === targetId);
      if (!ticket) {
        return { ok: false, code: 'NOT_FOUND', error: 'Tiket konsultasi tidak ditemukan.' };
      }
      if (!isNationalExec(user) && (ticket.tenantId || ticket.wilayahId || 'DPP_PUSAT') !== user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda tidak berwenang menjawab konsultasi wilayah lain.' };
      }

      ticket.jawaban = jawaban;
      ticket.status = 'TERJAWAB';
      ticket.answeredAt = formatDateTimeDDMMYYYY(new Date());
      const roleLabel = (typeof CONFIG !== 'undefined' && CONFIG.ROLES && CONFIG.ROLES[user.role]?.label) || user.role;
      ticket.curatedBy = `${user.fullName} (${roleLabel})`;

      ctx.saveDb();
      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('ANSWER_CONSULTATION', 'Consultation', ticket.id, { tiketNo: ticket.tiketNo });
      }

      return {
        ok: true,
        data: {
          consultation: toSnakeConsultation(ticket),
          message: 'Jawaban konsultasi rahasia telah disimpan.'
        }
      };
    });

    DemoBackend.register('getMeetingsList', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (!['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi'].includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Peran Anda tidak berwenang melihat risalah rapat.' };
      }
      const targetWilayah = resolveAuthorizedWilayah(session, payload.wilayah_id);
      const db = ctx.getDb();
      const list = (db.meetings || [])
        .filter(m => targetWilayah === 'ALL' || !m.tenantId || m.tenantId === targetWilayah)
        .map(toSnakeMeeting);
      return { ok: true, data: { list } };
    });

    DemoBackend.register('saveMeetingPlenary', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (isReadOnly(user)) {
        return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang mencatat risalah pleno.' };
      }
      if (!['superadmin', 'ketua', 'sekretaris'].includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Sekretaris, Ketua, atau Superadmin yang mencatat risalah pleno.' };
      }

      const src = (payload && payload.meeting) ? payload.meeting : (payload || {});
      const judul = String(src.judul_rapat || src.judulRapat || '').trim();
      const notulen = String(src.notulen_text || src.notulenText || '').trim();
      if (!judul || !notulen) {
        return { ok: false, code: 'VALIDATION', error: 'Judul rapat dan poin keputusan wajib diisi!' };
      }

      const wilayahId = resolveAuthorizedWilayah(session, src.wilayah_id || src.tenantId);
      const pimpinan = String(src.pimpinan_rapat || src.pimpinanRapat || '').trim() || user.fullName;
      const newMeeting = {
        id: 'MTG-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: wilayahId,
        judulRapat: judul,
        tanggal: formatDateDDMMYYYY(src.tanggal) || formatDateDDMMYYYY(new Date()),
        pimpinanRapat: pimpinan,
        peserta: String(src.peserta || 'Pengurus BPH').trim(),
        notulenText: notulen,
        actionItems: parseActionItems(src.action_items || src.actionItems || []),
        parafPimpinan: `${pimpinan} & ${user.fullName}`,
        parafKetua: (user.role === 'ketua' || user.role === 'superadmin') ? user.fullName : '',
        parafAt: (user.role === 'ketua' || user.role === 'superadmin') ? formatDateDDMMYYYY(new Date()) : '',
        dokumentasiUrl: src.dokumentasi_url || '#',
        createdBy: user.username
      };

      const db = ctx.getDb();
      if (!Array.isArray(db.meetings)) db.meetings = [];
      db.meetings.unshift(newMeeting);
      ctx.saveDb();
      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('CREATE_MEETING_MINUTES', 'Meeting', newMeeting.id, { judul });
      }

      return {
        ok: true,
        data: {
          meeting: toSnakeMeeting(newMeeting),
          message: 'Risalah musyawarah pleno berhasil didokumentasikan.'
        }
      };
    });

    DemoBackend.register('parafMeetingPlenary', (payload = {}, session, ctx) => {
      const user = session && session.user;
      if (!user) return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus tidak aktif.' };
      if (isReadOnly(user)) {
        return { ok: false, code: 'READ_ONLY_ROLE', error: 'Peran read-only tidak berwenang memberikan paraf risalah.' };
      }
      if (!['superadmin', 'ketua'].includes(user.role)) {
        return { ok: false, code: 'FORBIDDEN_ROLE', error: 'Hanya Ketua atau Superadmin yang berwenang memberikan paraf eksekutif risalah.' };
      }

      const targetId = payload.id || payload.meeting_id;
      if (!targetId) {
        return { ok: false, code: 'VALIDATION', error: 'ID risalah rapat wajib disertakan.' };
      }

      const db = ctx.getDb();
      const meeting = (db.meetings || []).find(m => m.id === targetId);
      if (!meeting) {
        return { ok: false, code: 'NOT_FOUND', error: 'Risalah rapat tidak ditemukan.' };
      }
      if (!isNationalExec(user) && meeting.tenantId && meeting.tenantId !== user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Anda tidak berwenang memaraf risalah wilayah lain.' };
      }

      const parafDate = formatDateDDMMYYYY(new Date());
      meeting.parafKetua = `${user.fullName} (Ketua)`;
      meeting.parafAt = parafDate;
      meeting.parafPimpinan = meeting.parafPimpinan && !/ketua/i.test(meeting.parafPimpinan)
        ? `${user.fullName} (Ketua) & ${meeting.parafPimpinan}`
        : `${user.fullName} (Ketua)`;

      ctx.saveDb();
      if (typeof State !== 'undefined' && typeof State.logAudit === 'function') {
        State.logAudit('PARAF_RISALAH_KETUA', 'Meeting', meeting.id, { paraf_ketua: meeting.parafKetua });
      }

      return {
        ok: true,
        data: {
          meeting: toSnakeMeeting(meeting),
          message: 'Paraf eksekutif Ketua pada risalah pleno berhasil dicatat.'
        }
      };
    });
  }

  function registerRepoModule() {
    if (typeof Repo === 'undefined' || typeof Repo.registerModule !== 'function') return;

    Repo.registerModule('maktabah', {
      adapters: {
        fromServer
      },
      loaders: [
        {
          action: 'searchKnowledgeBase',
          payload: () => ({ query: '', kategori: '' }),
          apply(data, _db, meta) {
            const list = (data && Array.isArray(data.list)) ? data.list : [];
            cache.knowledgeBase = list.map(row => fromServer.knowledgeBase(row)).filter(Boolean);
            cache.tenant = (meta && meta.tenant) || cache.tenant;
            cache.loaded = true;
            syncStateCache();
          }
        },
        {
          action: 'getMeetingsList',
          apply(data, _db, meta) {
            const list = (data && Array.isArray(data.list)) ? data.list : [];
            cache.meetings = list.map(row => fromServer.meeting(row)).filter(Boolean);
            cache.tenant = (meta && meta.tenant) || cache.tenant;
            cache.loaded = true;
            syncStateCache();
          }
        },
        async ({ call, tenant }) => {
          const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function')
            ? Auth.getCurrentUser()
            : null;
          if (!canAccessConsultations(user)) {
            cache.consultations = [];
            cache.consultationsRestricted = true;
            syncStateCache();
            return { ok: true, data: { list: [], restricted: true } };
          }
          const res = await call('getConsultationsList', { wilayah_id: tenant });
          if (res && res.ok) {
            const list = (res.data && Array.isArray(res.data.list)) ? res.data.list : [];
            cache.consultations = list.map(row => fromServer.consultation(row)).filter(Boolean);
            cache.consultationsRestricted = false;
            syncStateCache();
          } else if (res && (res.code === 'FORBIDDEN_ROLE' || res.code === 'DIVISION_FORBIDDEN')) {
            cache.consultations = [];
            cache.consultationsRestricted = true;
            syncStateCache();
            return { ok: true, data: { list: [], restricted: true } };
          }
          return res;
        }
      ]
    });
  }

  registerDemoHandlers();
  registerRepoModule();

  return {
    fromServer,
    canAccessConsultations,
    upsertConsultation,
    upsertMeeting,
    markMeetingItemDispatched,
    getKnowledgeBase,
    getConsultations,
    isConsultationsRestricted,
    getMeetings,
    resetCache
  };
})();

if (typeof window !== 'undefined') {
  window.AppModules = window.AppModules || {};
  window.AppModules.maktabah = MaktabahModule;
}
