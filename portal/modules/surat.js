/**
 * SIAP APII Enterprise v3.2.0 - Module: Persuratan Keluar & Generator SK
 * Provides server-to-client adapters, Repo module registration, and DemoBackend handlers.
 */
const SuratModule = (() => {
  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function normalizeDate(val) {
    if (!val) return '';
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeDateDDMMYYYY === 'function') {
      return Adapters.normalizeDateDDMMYYYY(val);
    }
    return String(val);
  }

  function inferKodePerihal(tipe, nomorSurat) {
    const numStr = String(nomorSurat || '').trim();
    const numMatch = numStr.match(/^\d+\/([A-Z]+)-/i);
    if (numMatch && !numStr.toUpperCase().startsWith('DRAFT')) {
      const code = numMatch[1].toUpperCase();
      return code === 'REK' ? 'SR' : code;
    }

    const t = String(tipe || '').toUpperCase();
    if (t.includes('KEPUTUSAN') || t === 'SK' || t.includes('(SK)') || t.includes('SK_')) return 'SK';
    if (t.includes('MANDAT') || t === 'SM' || t.includes('(SM)')) return 'SM';
    if (t.includes('UNDANGAN') || t === 'UND' || t.includes('(UND)')) return 'UND';
    if (t.includes('EDARAN') || t === 'SE' || t.includes('(SE)')) return 'SE';
    if (t.includes('TUGAS') || t === 'ST' || t.includes('(ST)')) return 'ST';
    if (t.includes('REKOMENDASI') || t === 'SR' || t === 'REK' || t.includes('(SR)') || t.includes('(REK)')) return 'SR';
    if (t.includes('MAKLUMAT') || t === 'MAK' || t.includes('(MAK)')) return 'MAK';
    return 'SM';
  }

  function parseKontenJson(rawKonten) {
    if (!rawKonten) return {};
    if (typeof rawKonten === 'object') return rawKonten;
    if (typeof rawKonten === 'string') {
      const trimmed = rawKonten.trim();
      if (!trimmed) return {};
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          return (parsed && typeof parsed === 'object') ? parsed : { isi: trimmed };
        } catch (e) {
          return { isi: trimmed };
        }
      }
      return { isi: trimmed };
    }
    return {};
  }

  function formatKonsideranText(konsideran, personalia) {
    if (!konsideran || typeof konsideran !== 'object') return '';
    const sections = [];
    if (Array.isArray(konsideran.menimbang) && konsideran.menimbang.length > 0) {
      sections.push('MENIMBANG:\n' + konsideran.menimbang.map((item, idx) => `${idx + 1}. ${item}`).join('\n'));
    }
    if (Array.isArray(konsideran.mengingat) && konsideran.mengingat.length > 0) {
      sections.push('MENGINGAT:\n' + konsideran.mengingat.map((item, idx) => `${idx + 1}. ${item}`).join('\n'));
    }
    if (Array.isArray(konsideran.memperhatikan) && konsideran.memperhatikan.length > 0) {
      sections.push('MEMPERHATIKAN:\n' + konsideran.memperhatikan.map((item, idx) => `${idx + 1}. ${item}`).join('\n'));
    }
    if (Array.isArray(konsideran.memutuskan) && konsideran.memutuskan.length > 0) {
      sections.push('MEMUTUSKAN:\n' + konsideran.memutuskan.map((item, idx) => `${idx + 1}. ${item}`).join('\n'));
    }
    if (Array.isArray(personalia) && personalia.length > 0) {
      sections.push('SUSUNAN PERSONALIA:\n' + personalia.map((p, idx) => {
        if (typeof p === 'string') return `${idx + 1}. ${p}`;
        return `${idx + 1}. ${p.nama || p.fullname || '-'} (${p.jabatan || p.role || '-'})`;
      }).join('\n'));
    }
    return sections.join('\n\n');
  }

  function fromServer(row) {
    if (!row || typeof row !== 'object') return null;

    const kontenObj = parseKontenJson(row.konten_json !== undefined ? row.konten_json : row.kontenJson);
    const tenantId = row.wilayah_id || row.tenant_id || row.tenantId || 'DPP_PUSAT';
    const nomorSurat = row.nomor_surat || row.nomorSurat || 'DRAFT / BELUM DITERBITKAN';
    const tipe = row.tipe || 'SM';
    const kodePerihal = row.kode_perihal || row.kodePerihal || kontenObj.kode_perihal || kontenObj.kodePerihal || inferKodePerihal(tipe, nomorSurat);

    let isiSurat = row.isi_surat || row.isiSurat || kontenObj.isi || kontenObj.isi_surat || kontenObj.isiSurat || row.konten || '';
    if (!isiSurat && kontenObj.konsideran) {
      isiSurat = formatKonsideranText(kontenObj.konsideran, kontenObj.personalia);
    }

    const rawStatus = String(row.status || 'DRAFT').toUpperCase();
    let statusSignature = row.status_signature || row.statusSignature || '';
    if (!statusSignature) {
      if (rawStatus === 'APPROVED') statusSignature = 'APPROVED';
      else if (rawStatus === 'AJUKAN' || rawStatus === 'PENDING_KETUA') statusSignature = 'PENDING_KETUA';
      else if (rawStatus === 'REJECTED' || rawStatus === 'DRAFT_REVISI') statusSignature = rawStatus;
      else statusSignature = rawStatus;
    }

    return {
      id: row.id || '',
      tenantId,
      wilayahId: tenantId,
      nomorSurat,
      tipe,
      kodePerihal,
      perihal: row.perihal || '',
      tujuan: row.tujuan || '',
      tanggalMasehi: normalizeDate(row.tanggal || row.tanggal_masehi || row.tanggalMasehi || ''),
      tanggalHijriah: row.tanggal_hijriah || row.tanggalHijriah || '',
      klasifikasi: row.klasifikasi || kontenObj.klasifikasi || (kodePerihal === 'SK' ? 'Sangat Penting' : 'Penting'),
      tingkatKeamanan: row.tingkat_keamanan || row.tingkatKeamanan || kontenObj.tingkat_keamanan || 'Biasa',
      lampiran: row.lampiran || kontenObj.lampiran || '-',
      isiSurat,
      kontenJson: kontenObj,
      status: rawStatus,
      statusSignature,
      signedBy: row.signed_by || row.signedBy || '',
      signedAt: normalizeDate(row.signed_at || row.signedAt || '') || null,
      catatanRevisi: row.catatan_revisi || row.catatanRevisi || '',
      hashSha256: row.hash_sha256 || row.hashSha256 || '',
      pdfDriveUrl: row.pdf_drive_url || row.pdfDriveUrl || '#',
      createdBy: row.created_by || row.createdBy || '',
      createdAt: normalizeDate(row.created_at || row.createdAt || ''),
      version: row.version || '',
      isDualSignature: Boolean(row.is_dual_signature || row.isDualSignature || kontenObj.is_dual_signature || kodePerihal === 'SK')
    };
  }

  function toServer(item) {
    if (!item || typeof item !== 'object') return null;
    const tenantId = item.tenantId || item.wilayahId || item.wilayah_id || 'DPP_PUSAT';
    const kodePerihal = item.kodePerihal || inferKodePerihal(item.tipe, item.nomorSurat);
    const kontenObj = Object.assign({}, item.kontenJson || {}, {
      isi: item.isiSurat || item.isi || '',
      lampiran: item.lampiran || '-',
      kode_perihal: kodePerihal,
      klasifikasi: item.klasifikasi || 'Penting',
      tingkat_keamanan: item.tingkatKeamanan || 'Biasa',
      is_dual_signature: Boolean(item.isDualSignature || kodePerihal === 'SK')
    });
    return {
      id: item.id || '',
      wilayah_id: tenantId,
      nomor_surat: item.nomorSurat || 'DRAFT / BELUM DITERBITKAN',
      tipe: item.tipe || 'SM',
      perihal: item.perihal || '',
      tujuan: item.tujuan || '',
      tanggal: normalizeDate(item.tanggalMasehi || item.tanggal || ''),
      tanggal_hijriah: item.tanggalHijriah || '',
      konten_json: JSON.stringify(kontenObj),
      status: item.status || 'AJUKAN',
      signed_by: item.signedBy || '',
      signed_at: item.signedAt || '',
      hash_sha256: item.hashSha256 || '',
      pdf_drive_url: item.pdfDriveUrl || '#',
      created_by: item.createdBy || '',
      created_at: normalizeDate(item.createdAt || item.tanggalMasehi || ''),
      catatan_revisi: item.catatanRevisi || ''
    };
  }

  function upsertCacheRecord(rawRecord) {
    if (!rawRecord || typeof State === 'undefined' || typeof State.getDb !== 'function') {
      return null;
    }
    const adapted = rawRecord.wilayah_id !== undefined || rawRecord.nomor_surat !== undefined
      ? fromServer(rawRecord)
      : fromServer(toServer(rawRecord));
    if (!adapted || !adapted.id) return adapted;

    const db = State.getDb();
    const list = Array.isArray(db.surat) ? db.surat.slice() : [];
    const idx = list.findIndex(s => s.id === adapted.id);
    if (idx !== -1) {
      list[idx] = Object.assign({}, list[idx], adapted);
    } else {
      list.unshift(adapted);
    }
    if (typeof State.patchDb === 'function') {
      State.patchDb({ surat: list });
    }
    return adapted;
  }

  function mapJenisToServerTipe(jenis) {
    const code = String(jenis || 'SM').toUpperCase().trim();
    const map = {
      SM: 'Surat Mandat (SM)',
      SK: 'Surat Keputusan (SK)',
      UND: 'Surat Undangan (UND)',
      SE: 'Surat Edaran (SE)',
      ST: 'Surat Tugas (ST)',
      SR: 'Surat Rekomendasi (SR)',
      REK: 'Surat Rekomendasi (REK)',
      MAK: 'Maklumat Resmi (MAK)'
    };
    return map[code] || code;
  }

  function isNationalExec(user) {
    if (!user) return false;
    if (user.isNationalExecutive) return true;
    return user.role === 'superadmin' || (
      ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role) &&
      (user.tenantId === 'DPP_PUSAT' || user.wilayahId === 'DPP_PUSAT')
    );
  }

  function formatDateNow() {
    if (typeof State !== 'undefined' && typeof State.formatTanggal === 'function') {
      return State.formatTanggal(new Date());
    }
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  }

  function formatDateTimeNow() {
    if (typeof State !== 'undefined' && typeof State.formatWaktu === 'function') {
      return State.formatWaktu(new Date());
    }
    return formatDateNow();
  }

  // Register module 'surat' with Repo
  if (typeof Repo !== 'undefined' && typeof Repo.registerModule === 'function') {
    Repo.registerModule('surat', {
      adapters: {
        fromServer,
        toServer
      },
      loaders: [
        {
          action: 'getSuratList',
          payload: ({ tenant, session }) => {
            const user = session && session.user;
            if (isNationalExec(user) && (!tenant || tenant === 'DPP_PUSAT')) {
              return { wilayah_id: 'ALL' };
            }
            return { wilayah_id: tenant || (user && user.tenantId) || 'DPP_PUSAT' };
          },
          apply: (data, db) => {
            const rows = Array.isArray(data && data.list) ? data.list : [];
            const adapted = rows.map(fromServer).filter(Boolean);
            if (isDemoMode() && Array.isArray(db && db.surat)) {
              const byId = new Map(adapted.map(item => [item.id, item]));
              const merged = adapted.slice();
              db.surat.forEach((existing) => {
                if (existing && !byId.has(existing.id)) {
                  merged.push(existing);
                }
              });
              if (typeof State !== 'undefined' && typeof State.patchDb === 'function') {
                State.patchDb({ surat: merged });
              }
            } else if (typeof State !== 'undefined' && typeof State.patchDb === 'function') {
              State.patchDb({ surat: adapted });
            }
          }
        }
      ]
    });
  }

  // Register DemoBackend handlers (only active when Config.isDemoMode() is true)
  if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.register === 'function') {
    function assertDemoSession(session) {
      if (!session || !session.user) {
        return { ok: false, code: 'AUTH_EXPIRED', error: 'Sesi pengurus telah berakhir. Silakan masuk kembali.' };
      }
      return { ok: true, user: session.user };
    }

    function assertDemoRoles(user, allowedRoles) {
      if (user.role === 'pembina' || user.role === 'pengawas' || user.isPembinaReadOnly || user.isPengawasReadOnly) {
        return {
          ok: false,
          code: 'READ_ONLY_ROLE',
          error: `Akses Ditolak: Peran "${user.role}" bersifat Read-Only dan tidak diizinkan melakukan mutasi persuratan.`
        };
      }
      if (Array.isArray(allowedRoles) && !allowedRoles.includes(user.role)) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          error: `Akses Ditolak: Peran "${user.role}" tidak memiliki kewenangan untuk tindakan ini.`
        };
      }
      return { ok: true };
    }

    DemoBackend.register('getSuratList', (payload = {}, session, { getDb }) => {
      const authCheck = assertDemoSession(session);
      if (!authCheck.ok) return authCheck;
      const user = authCheck.user;
      const db = getDb() || {};
      const allSurat = Array.isArray(db.surat) ? db.surat : [];

      const natExec = isNationalExec(user);
      const requested = payload.wilayah_id || user.tenantId || 'DPP_PUSAT';
      const filtered = allSurat.filter((item) => {
        if (natExec) {
          if (requested === 'ALL') return true;
          return !item.tenantId || item.tenantId === requested;
        }
        return !item.tenantId || item.tenantId === user.tenantId;
      });

      return {
        ok: true,
        data: {
          list: filtered.map(toServer)
        }
      };
    });

    DemoBackend.register('saveSurat', (payload = {}, session, { getDb, saveDb }) => {
      const authCheck = assertDemoSession(session);
      if (!authCheck.ok) return authCheck;
      const user = authCheck.user;
      const roleCheck = assertDemoRoles(user, ['superadmin', 'sekretaris']);
      if (!roleCheck.ok) return roleCheck;

      const db = getDb();
      if (!db) return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Basis data demo tidak tersedia.' };
      if (!Array.isArray(db.surat)) db.surat = [];

      const kontenObj = parseKontenJson(payload.konten_json);
      const perihal = String(payload.perihal || '').trim();
      const tujuan = String(payload.tujuan || '').trim();
      const isi = String(kontenObj.isi || payload.isi_surat || payload.isi || '').trim();
      const lampiran = String(kontenObj.lampiran || payload.lampiran || '-').trim() || '-';
      const jenis = String(kontenObj.kode_perihal || inferKodePerihal(payload.tipe, '') || 'SM').toUpperCase();
      const tipeLabel = payload.tipe || mapJenisToServerTipe(jenis);

      if (!perihal || !tujuan || !isi) {
        return { ok: false, code: 'VALIDATION', error: 'Harap lengkapi perihal, tujuan, dan isi naskah surat.' };
      }

      const natExec = isNationalExec(user);
      const targetTenant = natExec ? (payload.wilayah_id || user.tenantId || 'DPP_PUSAT') : (user.tenantId || 'DPP_PUSAT');

      let record = null;
      if (payload.id) {
        record = db.surat.find(s => s.id === payload.id);
        if (!record) {
          return { ok: false, code: 'NOT_FOUND', error: 'Naskah surat yang akan direvisi tidak ditemukan.' };
        }
        if (!natExec && record.tenantId && record.tenantId !== user.tenantId) {
          return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak untuk surat wilayah lain.' };
        }
        if (record.status === 'APPROVED') {
          return { ok: false, code: 'VALIDATION', error: 'Surat yang sudah disahkan (APPROVED) tidak dapat diubah kembali.' };
        }

        record.tipe = tipeLabel;
        record.kodePerihal = jenis;
        record.perihal = perihal;
        record.tujuan = tujuan;
        record.lampiran = lampiran;
        record.isiSurat = isi;
        record.kontenJson = Object.assign({}, record.kontenJson || {}, kontenObj, {
          isi,
          lampiran,
          kode_perihal: jenis
        });
        record.status = payload.status === 'DRAFT' ? 'DRAFT' : 'AJUKAN';
        record.statusSignature = record.status === 'AJUKAN' ? 'PENDING_KETUA' : record.status;
        record.signedBy = 'Diajukan ulang oleh ' + (user.fullName || user.username);
        record.catatanRevisi = '';
        record.hashSha256 = State.computeSha256(record.nomorSurat + perihal + isi);
      } else {
        const nomorSurat = State.generateNextNomorSurat(jenis, targetTenant);
        const hash = State.computeSha256(nomorSurat + perihal + isi);
        record = {
          id: 'SRT-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
          tenantId: targetTenant,
          wilayahId: targetTenant,
          nomorSurat,
          tipe: tipeLabel,
          kodePerihal: jenis,
          perihal,
          tujuan,
          tanggalMasehi: formatDateNow(),
          tanggalHijriah: State.getHijriDate(),
          klasifikasi: kontenObj.klasifikasi || (jenis === 'SK' ? 'Sangat Penting' : 'Penting'),
          tingkatKeamanan: kontenObj.tingkat_keamanan || 'Biasa',
          lampiran,
          isiSurat: isi,
          kontenJson: Object.assign({}, kontenObj, { isi, lampiran, kode_perihal: jenis }),
          status: payload.status === 'DRAFT' ? 'DRAFT' : 'AJUKAN',
          statusSignature: payload.status === 'DRAFT' ? 'DRAFT' : 'PENDING_KETUA',
          signedBy: 'Diajukan oleh ' + (user.fullName || user.username),
          signedAt: null,
          catatanRevisi: '',
          hashSha256: hash,
          pdfDriveUrl: '#',
          createdBy: user.fullName || user.username,
          createdAt: formatDateTimeNow(),
          isDualSignature: jenis === 'SK'
        };
        db.surat.unshift(record);
      }

      saveDb();
      State.logAudit('SUBMIT_SURAT', 'Surat', record.id, { nomor: record.nomorSurat, perihal });
      return {
        ok: true,
        data: {
          surat: toServer(record),
          message: `Surat dinas ${record.nomorSurat} berhasil diajukan. Menunggu pengesahan Ketua.`
        }
      };
    });

    DemoBackend.register('approveSurat', (payload = {}, session, { getDb, saveDb }) => {
      const authCheck = assertDemoSession(session);
      if (!authCheck.ok) return authCheck;
      const user = authCheck.user;
      const roleCheck = assertDemoRoles(user, ['superadmin', 'ketua']);
      if (!roleCheck.ok) return roleCheck;

      const suratId = payload.surat_id || payload.id;
      if (!suratId) {
        return { ok: false, code: 'VALIDATION', error: 'ID surat wajib disertakan.' };
      }

      const db = getDb();
      if (!db || !Array.isArray(db.surat)) {
        return { ok: false, code: 'NOT_FOUND', error: 'Data persuratan tidak ditemukan.' };
      }

      const surat = db.surat.find(s => s.id === suratId);
      if (!surat) {
        return { ok: false, code: 'NOT_FOUND', error: 'Naskah surat tidak ditemukan.' };
      }

      const natExec = isNationalExec(user);
      if (!natExec && surat.tenantId && surat.tenantId !== user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak untuk pengesahan surat wilayah lain.' };
      }

      if (surat.status === 'APPROVED') {
        return { ok: false, code: 'VALIDATION', error: 'Surat ini sudah disahkan sebelumnya.' };
      }

      const isApproved = (payload.is_approved !== false) && (payload.approved !== false) && (payload.status !== 'REJECTED');
      if (!isApproved) {
        const catatan = String(payload.catatan_revisi || payload.catatanRevisi || '').trim();
        if (!catatan) {
          return { ok: false, code: 'VALIDATION', error: 'Harap isi catatan revisi untuk Sekretaris.' };
        }
        surat.status = 'REJECTED';
        surat.statusSignature = 'REJECTED';
        surat.catatanRevisi = catatan;
        saveDb();
        State.logAudit('REJECT_SURAT', 'Surat', suratId, { nomor: surat.nomorSurat, catatanRevisi: catatan });
        return {
          ok: true,
          data: {
            surat: toServer(surat),
            message: `Surat ${surat.nomorSurat} dikembalikan ke Sekretaris dengan catatan revisi.`
          }
        };
      }

      if (!surat.nomorSurat || String(surat.nomorSurat).toUpperCase().includes('DRAFT')) {
        const kode = surat.kodePerihal || inferKodePerihal(surat.tipe, '');
        surat.nomorSurat = State.generateNextNomorSurat(kode, surat.tenantId || 'DPP_PUSAT');
      }

      surat.status = 'APPROVED';
      surat.statusSignature = 'APPROVED';
      surat.signedBy = user.fullName || user.username;
      surat.signedAt = formatDateTimeNow();
      surat.catatanRevisi = '';
      surat.hashSha256 = State.computeSha256(
        `${surat.nomorSurat}|${surat.perihal}|${surat.tanggalMasehi || formatDateNow()}|${user.username || surat.signedBy}`
      );

      saveDb();
      State.logAudit('APPROVE_SURAT', 'Surat', suratId, { nomor: surat.nomorSurat, signedBy: surat.signedBy });
      return {
        ok: true,
        data: {
          surat: toServer(surat),
          message: `Surat ${surat.nomorSurat} resmi disahkan dan stempel digital dibubuhkan.`
        }
      };
    });

    DemoBackend.register('rejectSurat', (payload = {}, session, { getDb, saveDb }) => {
      const authCheck = assertDemoSession(session);
      if (!authCheck.ok) return authCheck;
      const user = authCheck.user;
      const roleCheck = assertDemoRoles(user, ['superadmin', 'ketua']);
      if (!roleCheck.ok) return roleCheck;

      const suratId = payload.surat_id || payload.id;
      const catatan = String(payload.catatan_revisi || payload.catatanRevisi || '').trim();
      if (!suratId) {
        return { ok: false, code: 'VALIDATION', error: 'ID surat wajib disertakan.' };
      }
      if (!catatan) {
        return { ok: false, code: 'VALIDATION', error: 'Harap isi catatan revisi untuk Sekretaris.' };
      }

      const db = getDb();
      const surat = (db && Array.isArray(db.surat)) ? db.surat.find(s => s.id === suratId) : null;
      if (!surat) {
        return { ok: false, code: 'NOT_FOUND', error: 'Naskah surat tidak ditemukan.' };
      }

      const natExec = isNationalExec(user);
      if (!natExec && surat.tenantId && surat.tenantId !== user.tenantId) {
        return { ok: false, code: 'FORBIDDEN_TENANT', error: 'Akses Tenant Ditolak untuk penolakan surat wilayah lain.' };
      }

      if (surat.status === 'APPROVED') {
        return { ok: false, code: 'VALIDATION', error: 'Surat yang sudah disahkan tidak dapat ditolak.' };
      }

      surat.status = 'REJECTED';
      surat.statusSignature = 'REJECTED';
      surat.catatanRevisi = catatan;
      saveDb();
      State.logAudit('REJECT_SURAT', 'Surat', suratId, { nomor: surat.nomorSurat, catatanRevisi: catatan });

      return {
        ok: true,
        data: {
          surat: toServer(surat),
          message: `Surat ${surat.nomorSurat} dikembalikan ke Sekretaris dengan catatan revisi.`
        }
      };
    });

    DemoBackend.register('generateSKKepengurusan', (payload = {}, session, { getDb, saveDb }) => {
      const authCheck = assertDemoSession(session);
      if (!authCheck.ok) return authCheck;
      const user = authCheck.user;
      const roleCheck = assertDemoRoles(user, ['superadmin', 'sekretaris']);
      if (!roleCheck.ok) return roleCheck;

      const db = getDb();
      if (!db) return { ok: false, code: 'FORBIDDEN_DEMO', error: 'Basis data demo tidak tersedia.' };
      if (!Array.isArray(db.surat)) db.surat = [];

      const natExec = isNationalExec(user);
      const wilayah = natExec ? (payload.wilayah_id || user.tenantId || 'DPW_JABO') : (user.tenantId || 'DPW_JABO');
      const targetTenant = wilayah.startsWith('DPW') ? wilayah : 'DPP_PUSAT';

      const judul = String(payload.judul || payload.perihal || '').trim();
      if (!judul) {
        return { ok: false, code: 'VALIDATION', error: 'Judul SK Kepengurusan wajib diisi.' };
      }

      const menimbang = String(payload.menimbang || 'Bahwa demi kelancaran koordinasi dakwah apologetika Islam, dipandang perlu menetapkan susunan personalia pengurus.').trim();
      const memutuskan = String(payload.memutuskan || 'PERTAMA: Mengesahkan susunan pengurus.\nKEDUA: Keputusan ini berlaku sejak tanggal ditetapkan.').trim();

      const nomor = State.generateNextNomorSurat('SK', wilayah);
      const tglMasehi = formatDateNow();
      const tglHijriah = State.getHijriDate();
      const isiSk = `SURAT KEPUTUSAN DEWAN PENGURUS PUSAT APII\n` +
        `TENTANG: ${judul}\n\n` +
        `MENIMBANG:\n${menimbang}\n\n` +
        `MENGINGAT:\n1. Anggaran Dasar dan Anggaran Rumah Tangga (AD/ART) Yayasan APII.\n\n` +
        `MEMUTUSKAN:\n${memutuskan}\n\n` +
        `Ditetapkan di: Jakarta\nPada Tanggal: ${tglMasehi} M / ${tglHijriah}`;

      const newSk = {
        id: 'SRT-SK-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        tenantId: targetTenant,
        wilayahId: targetTenant,
        nomorSurat: nomor,
        tipe: 'SK_KEPENGURUSAN',
        kodePerihal: 'SK',
        perihal: judul,
        tujuan: 'Seluruh Personalia Wilayah ' + wilayah,
        tanggalMasehi: tglMasehi,
        tanggalHijriah: tglHijriah,
        klasifikasi: 'Sangat Penting',
        tingkatKeamanan: 'Biasa',
        lampiran: '1 Lembar Susunan Personalia',
        isiSurat: isiSk,
        kontenJson: {
          isi: isiSk,
          lampiran: '1 Lembar Susunan Personalia',
          kode_perihal: 'SK',
          klasifikasi: 'Sangat Penting',
          is_dual_signature: true,
          periode_tahun: payload.periode_tahun || '2026-2031',
          personalia: payload.personalia_list || []
        },
        isDualSignature: true,
        status: 'AJUKAN',
        statusSignature: 'PENDING_KETUA',
        signedBy: 'Diajukan oleh ' + (user.fullName || user.username) + ' (Menunggu TTD Ketum + Sekum)',
        signedAt: null,
        catatanRevisi: '',
        hashSha256: State.computeSha256(nomor + judul + isiSk),
        pdfDriveUrl: '#',
        createdBy: user.fullName || user.username,
        createdAt: formatDateTimeNow()
      };

      db.surat.unshift(newSk);
      saveDb();
      State.logAudit('GENERATE_SK', 'Surat', newSk.id, { nomor, judul, status: 'AJUKAN' });

      return {
        ok: true,
        data: {
          surat: toServer(newSk),
          message: `Draf SK ${nomor} berhasil disusun. Menunggu pengesahan dan TTD Ketua Umum.`
        }
      };
    });
  }

  function getPreviewNomorSurat(kode, tenantId) {
    const targetTenant = tenantId || 'DPP_PUSAT';
    const tenantCode = (targetTenant === 'DPP_PUSAT' || !targetTenant)
      ? 'DPP-APII'
      : String(targetTenant).replace(/_/g, '-');
    let tipeCode = String(kode || 'SM').toUpperCase().trim();
    if (tipeCode === 'SURAT_MANDAT') tipeCode = 'SM';
    else if (tipeCode === 'SK_KEPENGURUSAN') tipeCode = 'SK';
    else if (tipeCode === 'SURAT_UNDANGAN') tipeCode = 'UND';
    else if (tipeCode === 'SURAT_EDARAN') tipeCode = 'SE';
    else if (tipeCode === 'SURAT_TUGAS') tipeCode = 'ST';
    else if (tipeCode === 'SURAT_REKOMENDASI') tipeCode = 'SR';

    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : null;
    const suratList = (db && Array.isArray(db.surat)) ? db.surat : [];
    const now = new Date();
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const romanMonth = roman[now.getMonth()] || 'XI';
    let latestYear = now.getFullYear();
    let maxSeq = 0;

    suratList.forEach((s) => {
      const rawNum = String((s && (s.nomorSurat || s.nomor_surat)) || '').trim();
      if (!rawNum || rawNum.toUpperCase().startsWith('DRAFT')) return;
      const parts = rawNum.split('/');
      if (parts.length < 4) return;
      const middlePart = parts[1] || '';
      const sameTenant = (s.tenantId && s.tenantId === targetTenant) || middlePart.endsWith(tenantCode);
      if (!sameTenant) return;
      const seq = parseInt(parts[0], 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
        const parsedYear = parseInt(parts[3], 10);
        if (!isNaN(parsedYear) && parsedYear >= 2020) {
          latestYear = parsedYear;
        }
      }
    });

    if (maxSeq > 0) {
      const padSeq = String(maxSeq + 1).padStart(3, '0');
      return `${padSeq}/${tipeCode}-${tenantCode}/${romanMonth}/${latestYear}`;
    }
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.generateNextNomorSurat === 'function') {
      return State.generateNextNomorSurat(tipeCode, targetTenant);
    }
    return 'DRAFT / DITERBITKAN SERVER SAAT DISAHKAN';
  }

  function getPreviewHash(nomorSurat, perihal, isi) {
    if (isDemoMode() && typeof State !== 'undefined' && typeof State.computeSha256 === 'function') {
      return 'SHA256: ' + State.computeSha256(String(nomorSurat || '') + String(perihal || '') + String(isi || '')).substring(0, 24) + '...';
    }
    return 'Menunggu pengesahan Ketua (SHA-256 diterbitkan server)';
  }

  return {
    fromServer,
    toServer,
    upsertCacheRecord,
    mapJenisToServerTipe,
    inferKodePerihal,
    getPreviewNomorSurat,
    getPreviewHash
  };
})();

if (typeof window !== 'undefined') {
  window.SuratModule = SuratModule;
}
