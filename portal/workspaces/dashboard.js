/**
 * SIAP APII Enterprise v3.2.1 - Workspace 1: Dashboard Eksekutif & Action Inbox
 * Reads from Repo-populated in-memory cache with R-27 loading, empty, and error states.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.dashboard = (() => {
  let activeAbsenceWindow = null;
  function esc(val) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.escapeHtml === 'function') {
      return App.util.escapeHtml(val);
    }
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isInUserTenant(recTenantId, user) {
    const targetTenant = (user && user.tenantId) || 'DPP_PUSAT';
    return targetTenant === 'ALL' || (user.role === 'superadmin' && targetTenant === 'DPP_PUSAT') || (recTenantId || 'DPP_PUSAT') === targetTenant;
  }

  function getNormalizedLaporanMap(raw) {
    if (typeof Adapters !== 'undefined' && typeof Adapters.normalizeLaporanPerDivisi === 'function') {
      return Adapters.normalizeLaporanPerDivisi(raw);
    }
    if (typeof window !== 'undefined' && window.AppModules && window.AppModules.disposisi && typeof window.AppModules.disposisi.parseLaporanPerDivisi === 'function') {
      return window.AppModules.disposisi.parseLaporanPerDivisi(raw);
    }
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }

  function isValidDivisiReport(entry) {
    if (!entry || typeof entry !== 'object') return false;
    const text = String(entry.text || entry.laporan || '').trim();
    const reporter = String(
      entry.reporter || entry.reporterName || entry.reporter_name || entry.reported_by || entry.reportedBy || entry.pelapor || ''
    ).trim();
    if (!text || text === '-' || text.toLowerCase() === 'undefined') return false;
    if (!reporter || reporter === '-' || reporter.toLowerCase() === 'undefined') return false;
    return true;
  }

  function absenceStorageKey(user) {
    return `siap_apii_dashboard_last_visit_v1:${encodeURIComponent(user.id || user.username || '')}:${encodeURIComponent(user.tenantId || 'DPP_PUSAT')}:${encodeURIComponent(user.role || '')}`;
  }

  function beginVisit(user) {
    if (!user) return;
    const key = absenceStorageKey(user);
    const now = Date.now();
    let previous = 0;
    try { previous = Number(sessionStorage.getItem(key)) || 0; } catch (e) {}
    activeAbsenceWindow = { key, since: previous && now - previous >= 12 * 60 * 60 * 1000 ? previous : 0 };
    try { sessionStorage.setItem(key, String(now)); } catch (e) {}
  }

  function buildAbsenceGroups(items, user) {
    const key = absenceStorageKey(user);
    if (!activeAbsenceWindow || activeAbsenceWindow.key !== key || !activeAbsenceWindow.since) return null;
    const now = Date.now();
    const overdue = [];
    const changed = [];
    const followUp = [];
    const seen = new Set();
    const parseDate = value => {
      if (!value) return 0;
      const text = String(value).trim();
      const parsed = Date.parse(text);
      if (Number.isFinite(parsed)) return parsed;
      const local = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
      if (!local) return 0;
      const [, day, month, year, hour = '0', minute = '0', second = '0'] = local;
      const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
      return Number.isFinite(date.getTime()) ? date.getTime() : 0;
    };
    items.forEach(item => {
      const itemKey = `${item.workspace}:${item.id}`;
      if (seen.has(itemKey)) return;
      seen.add(itemKey);
      const due = parseDate(item.dueAt);
      const changedAt = parseDate(item.changedAt);
      if (due && due < now) overdue.push(item);
      else if (changedAt > activeAbsenceWindow.since) changed.push(item);
      else followUp.push(item);
    });
    return { since: activeAbsenceWindow.since, overdue, changed, followUp };
  }

  function renderRepoBanner() {
    const banner = document.getElementById('dash-repo-status');
    if (!banner) return { state: 'ready' };

    const st = (typeof Repo !== 'undefined' && typeof Repo.status === 'function')
      ? Repo.status('dashboard')
      : { state: 'ready', error: null };

    if (st.state === 'loading') {
      banner.className = 'p-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface text-xs font-medium flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">sync</span><span>Memuat ringkasan eksekutif dan antrean tindakan dari server...</span>';
      banner.classList.remove('hidden');
    } else if (st.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-error-container border border-tertiary/35 text-on-error-container text-xs font-medium flex flex-wrap items-center justify-between gap-2';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
          <span>Gagal memuat data dashboard: ${esc(st.error || 'Terjadi gangguan koneksi server.')}</span>
        </div>
        <button type="button" onclick="App.switchWorkspace('dashboard')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-tertiary hover:bg-[#5F210D] text-white font-bold text-xs shrink-0">Coba Lagi</button>
      `;
      banner.classList.remove('hidden');
    } else {
      banner.innerHTML = '';
      banner.classList.add('hidden');
    }
    return st;
  }

  function buildRoleActionItems(user, db) {
    const suratList = Array.isArray(db.surat) ? db.surat : [];
    const suratMasukList = Array.isArray(db.suratMasuk) ? db.suratMasuk : [];
    const kasTrxList = (db.kas && Array.isArray(db.kas.transactions)) ? db.kas.transactions : [];
    const anggotaList = Array.isArray(db.anggota) ? db.anggota : [];
    const prokerList = Array.isArray(db.proker) ? db.proker : [];
    const advokasiList = Array.isArray(db.advokasi) ? db.advokasi : [];
    const consultationsList = Array.isArray(db.consultations) ? db.consultations : [];

    const role = user.role;
    const items = [];
    const countsBySource = { surat: 0, disposisi: 0, kas: 0, proker: 0, kta: 0, advokasi: 0, konsultasi: 0 };

    const finish = (isReadOnlySummary = false) => {
      const sourceByWorkspace = {
        surat: suratList, disposisi: suratMasukList, kas: kasTrxList, proker: prokerList,
        keanggotaan: anggotaList, advokasi: advokasiList, maktabah: consultationsList
      };
      const unique = new Map();
      items.forEach(item => {
        const id = String(item.id || '').trim();
        const key = `${item.workspace || ''}:${id}`;
        if (!id || unique.has(key)) return;
        const record = (sourceByWorkspace[item.workspace] || []).find(row => String(row.id || row.tiketNo || row.noVoucher || '') === id) || {};
        const assignee = String(record.assigned_to || record.assignedTo || record.assignee || record.assignee_id || record.assigneeId || record.penanggung_jawab || '').trim().toLowerCase();
        const me = [user.id, user.username, user.fullName].filter(Boolean).map(x => String(x).trim().toLowerCase());
        if (assignee && !me.includes(assignee)) return;
        item.dueAt = record.due_at || record.dueAt || record.deadline || record.tenggat || record.batasWaktu || record.tanggal_tenggat || '';
        item.changedAt = record.updated_at || record.updatedAt || record.modified_at || record.last_changed_at || '';
        item.tenantId = record.tenantId || record.wilayah_id || user.tenantId || 'DPP_PUSAT';
        unique.set(key, item);
      });
      const cleanItems = Array.from(unique.values());
      Object.keys(countsBySource).forEach(key => { countsBySource[key] = 0; });
      const sourceByWorkspaceKey = { surat: 'surat', disposisi: 'disposisi', kas: 'kas', proker: 'proker', keanggotaan: 'kta', advokasi: 'advokasi', maktabah: 'konsultasi' };
      cleanItems.forEach(item => { const key = sourceByWorkspaceKey[item.workspace]; if (key) countsBySource[key]++; });
      return { items: cleanItems, countsBySource, isReadOnlySummary, absenceGroups: buildAbsenceGroups(cleanItems, user) };
    };

    if (role === 'pembina' || role === 'pengawas' || role === 'anggota_divisi') {
      return finish(true);
    }

    const pushPendingAdvokasi = () => {
      advokasiList.forEach((a) => {
        const st = String(a.status || '').toUpperCase();
        const isPending = !a.suratTugasNo && ['BARU', 'DARURAT', 'KILAT', 'KILAT_DARURAT', 'PROSES', 'MENUNGGU_TELAAH', 'MENUNGGU_DISPOSISI_LBH'].includes(st);
        if (isInUserTenant(a.tenantId, user) && isPending) {
          countsBySource.advokasi++;
          items.push({
            id: a.id,
            workspace: 'advokasi',
            badge: 'ADVOKASI LBH MASUK',
            badgeCls: 'bg-error-container text-on-error-container',
            meta: a.urgensi || a.tiketNo || 'LBH',
            title: `${a.namaDai || 'Da\'i APII'} (${a.lokasi || '-'})`,
            subtitle: a.tiketNo || a.id,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Tangani Kasus'
          });
        }
      });
    };

    const pushPendingConsultations = () => {
      consultationsList.forEach((c) => {
        const st = String(c.status || '').toUpperCase();
        const hasReply = Boolean(c.jawaban || c.jawabanUstadz);
        const isPending = !hasReply && ['BELUM_DIJAWAB', 'MENUNGGU_JAWABAN', 'MENUNGGU', 'BARU', 'OPEN', 'PENDING'].includes(st);
        if (isInUserTenant(c.tenantId, user) && isPending) {
          countsBySource.konsultasi++;
          items.push({
            id: c.id,
            workspace: 'maktabah',
            subTab: 'konsultasi',
            badge: 'KONSULTASI SYARIAH',
            badgeCls: 'bg-primary-fixed text-primary',
            meta: c.kategori || c.tiketNo || 'Konsultasi',
            title: c.topik || c.pertanyaan || 'Pertanyaan Jamaah',
            subtitle: c.penanya || c.namaPenanya ? `Penanya: ${c.penanya || c.namaPenanya}` : `Tiket: ${c.tiketNo || c.id}`,
            footerLeft: `Status: ${st || 'MENUNGGU_JAWABAN'}`,
            btnLabel: 'Jawab di Maktabah'
          });
        }
      });
    };

    if (role === 'superadmin') {
      const deadlockQueue = (typeof App !== 'undefined' && App.util && typeof App.util.getDeadlockQueue === 'function')
        ? App.util.getDeadlockQueue(user).filter(item => isInUserTenant(item.tenantId, user))
        : [];
      deadlockQueue.forEach((dq) => {
        const ws = dq.workspace || (dq.type === 'kta' ? 'keanggotaan' : (dq.type || 'dashboard'));
        if (dq.type && countsBySource[dq.type] !== undefined) {
          countsBySource[dq.type]++;
        }
        items.push({
          id: dq.id,
          workspace: ws,
          badge: String(dq.label || dq.type || 'DEADLOCK').toUpperCase(),
          badgeCls: 'bg-amber-100 text-amber-950',
          meta: dq.tenantId || 'DPP_PUSAT',
          title: dq.title || dq.perihal || 'Berkas Menunggu Otorisasi',
          subtitle: `${dq.nomor || dq.id}${dq.nominal ? ' | Rp ' + Number(dq.nominal).toLocaleString('id-ID') : ''}`,
          footerLeft: dq.stuckReason || `Status: ${dq.status || 'PENDING'}`,
          btnLabel: 'Tinjau Berkas'
        });
      });
      pushPendingAdvokasi();
      pushPendingConsultations();
      return finish(false);
    }

    if (role === 'bendahara') {
      kasTrxList.forEach((t) => {
        const st = String(t.statusApproval || '').toUpperCase();
        if (isInUserTenant(t.tenantId, user) && (st === 'PENDING_BENDAHARA' || st === 'VERIFIKASI_BENDAHARA' || (st === 'DRAFT' && String(t.tipe || '').toUpperCase() === 'KELUAR'))) {
          countsBySource.kas++;
          const isPublicMasuk = String(t.tipe || '').toUpperCase() === 'MASUK';
          items.push({
            id: t.id,
            workspace: 'kas',
            badge: isPublicMasuk ? 'DONASI PUBLIK MASUK' : 'VERIFIKASI KAS TAHAP 1',
            badgeCls: isPublicMasuk ? 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]' : 'bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]',
            meta: t.kantongSyariah || 'INFAQ_DAKWAH',
            title: t.keterangan || t.noVoucher || (isPublicMasuk ? 'Donasi Masuk' : 'Pengajuan BKK'),
            subtitle: `Rp ${Number(t.nominal || 0).toLocaleString('id-ID')} (${t.noVoucher || t.id})`,
            footerLeft: `Status: ${st}`,
            btnLabel: isPublicMasuk ? 'Cocokkan Mutasi' : 'Verifikasi Kas'
          });
        }
      });
      prokerList.forEach((p) => {
        const st = String(p.status || '').toUpperCase();
        if (isInUserTenant(p.tenantId, user) && (st === 'PENCAIRAN_PROSES' || st === 'PELAKSANAAN')) {
          countsBySource.proker++;
          items.push({
            id: p.id,
            workspace: 'proker',
            badge: 'PENCAIRAN DANA PROKER',
            badgeCls: 'bg-primary-fixed text-primary',
            meta: p.divisiNama || p.divisiKode || 'Divisi',
            title: p.namaProgram || 'Permohonan Pencairan Proker',
            subtitle: `RAB: Rp ${Number(p.rabNominal || 0).toLocaleString('id-ID')}`,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Cek Pencairan'
          });
        }
      });
      return finish(false);
    }

    if (role === 'sekretaris') {
      suratList.forEach((s) => {
        const st = String(s.status || '').toUpperCase();
        if (isInUserTenant(s.tenantId, user) && (st === 'DRAFT_REVISI' || st === 'REJECTED')) {
          countsBySource.surat++;
          items.push({
            id: s.id,
            workspace: 'surat',
            badge: 'REVISI SURAT DINAS',
            badgeCls: 'bg-red-100 text-on-error-container',
            meta: s.jenisSurat || s.kodePerihal || 'DINAS',
            title: s.perihal || 'Naskah Perlu Revisi',
            subtitle: s.nomorSurat || s.id,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Revisi Surat'
          });
        }
      });
      anggotaList.forEach((a) => {
        const st = String(a.status || '').toUpperCase();
        if (isInUserTenant(a.tenantId, user) && (st === 'PENDING_SEKRETARIS' || st === 'PENDING' || st === 'MENUNGGU_VERIFIKASI')) {
          countsBySource.kta++;
          items.push({
            id: a.id,
            workspace: 'keanggotaan',
            badge: 'VERIFIKASI BERKAS KTA',
            badgeCls: 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]',
            meta: `Lisensi ${a.tingkatLisensi || 1}`,
            title: a.namaLengkap || a.nama || 'Pendaftar KTA',
            subtitle: `${a.kota || '-'} | ${a.keahlian || '-'}`,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Verifikasi KTA'
          });
        }
      });
      return finish(false);
    }

    if (role === 'ketua') {
      suratList.forEach((s) => {
        const st = String(s.status || '').toUpperCase();
        if (isInUserTenant(s.tenantId, user) && (st === 'AJUKAN' || st === 'PENDING_KETUA')) {
          countsBySource.surat++;
          items.push({
            id: s.id,
            workspace: 'surat',
            badge: 'OTORISASI SURAT DINAS',
            badgeCls: 'bg-amber-100 text-amber-950',
            meta: s.jenisSurat || s.kodePerihal || 'DINAS',
            title: s.perihal || 'Naskah Menunggu Pengesahan',
            subtitle: s.nomorSurat || s.id,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Tinjau Surat'
          });
        }
      });

      suratMasukList.forEach((d) => {
        const st = String(d.statusDisposisi || '').toUpperCase();
        if (isInUserTenant(d.tenantId, user) && (st === 'PENDING_KETUA' || st === 'DRAFT_DISPOSISI' || st === 'MENUNGGU_ARAHAN_KETUA' || st === 'MENUNGGU_DISPOSISI' || st === 'DRAF_SEKRETARIS')) {
          countsBySource.disposisi++;
          const asalRaw = String(d.asalSurat || '');
          const isInstruksiDpp = /^\[INSTRUKSI DPP PUSAT\]/i.test(asalRaw);
          const isEskalasi = /^\[ESKALASI\b/i.test(asalRaw);
          items.push({
            id: d.id,
            workspace: 'disposisi',
            badge: isInstruksiDpp ? 'INSTRUKSI DPP PUSAT' : (isEskalasi ? 'ESKALASI WILAYAH' : 'ARAHAN DISPOSISI'),
            badgeCls: isInstruksiDpp ? 'bg-tertiary text-white' : (isEskalasi ? 'bg-amber-100 text-amber-950' : 'bg-red-100 text-on-error-container'),
            meta: d.tingkatUrgensi || 'Normal',
            title: d.asalSurat || 'Surat Masuk',
            subtitle: d.perihal || d.noAgenda || d.id,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Buka Disposisi'
          });
        }
      });

      kasTrxList.forEach((t) => {
        const st = String(t.statusApproval || '').toUpperCase();
        if (isInUserTenant(t.tenantId, user) && (st === 'VERIFIED_BENDAHARA' || st === 'MENUNGGU_OTORISASI_KETUA' || st === 'VERIFIKASI_KETUM')) {
          countsBySource.kas++;
          items.push({
            id: t.id,
            workspace: 'kas',
            badge: 'OTORISASI KAS TAHAP 2',
            badgeCls: 'bg-amber-100 text-amber-950',
            meta: t.kantongSyariah || 'INFAQ_DAKWAH',
            title: t.keterangan || t.noVoucher || 'Pencairan Kas',
            subtitle: `Rp ${Number(t.nominal || 0).toLocaleString('id-ID')} (${t.noVoucher || t.id})`,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Sahkan Kas'
          });
        }
      });

      prokerList.forEach((p) => {
        const st = String(p.status || '').toUpperCase();
        if (isInUserTenant(p.tenantId, user) && (st === 'MENUNGGU_REVIEW' || st === 'AJUKAN' || st === 'PENDING_KETUA')) {
          countsBySource.proker++;
          items.push({
            id: p.id,
            workspace: 'proker',
            badge: 'OTORISASI PROKER DIVISI',
            badgeCls: 'bg-primary-fixed text-primary',
            meta: p.divisiNama || p.divisiKode || 'Divisi',
            title: p.namaProgram || p.judul || 'Proposal Proker',
            subtitle: `RAB: Rp ${Number(p.rabNominal || 0).toLocaleString('id-ID')}`,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Review Proker'
          });
        }
      });

      anggotaList.forEach((a) => {
        const st = String(a.status || '').toUpperCase();
        if (isInUserTenant(a.tenantId, user) && st === 'VERIFIED_SEKRETARIS') {
          countsBySource.kta++;
          items.push({
            id: a.id,
            workspace: 'keanggotaan',
            badge: 'PENGESAHAN KTA TAHAP 2',
            badgeCls: 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]',
            meta: `Lisensi ${a.tingkatLisensi || 1}`,
            title: a.namaLengkap || a.nama || 'Calon Kader',
            subtitle: `${a.kota || '-'} | ${a.keahlian || '-'}`,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Sahkan KTA'
          });
        }
      });

      pushPendingAdvokasi();
      pushPendingConsultations();

      return finish(false);
    }

    if (role === 'ketua_divisi' && user.divisi) {
      const divCode = String(user.divisi).toLowerCase();
      suratMasukList.forEach((d) => {
        if (!isInUserTenant(d.tenantId, user)) return;
        const st = String(d.statusDisposisi || '').toUpperCase();
        const isPendingKetua = ['PENDING_KETUA', 'DRAFT_DISPOSISI', 'MENUNGGU_ARAHAN_KETUA', 'MENUNGGU_DISPOSISI', 'DRAF_SEKRETARIS'].includes(st);
        const isDone = st === 'SELESAI' || st === 'SELESAI_DITINDAKLANJUTI';
        if (isPendingKetua || isDone) return;
        const targetDivs = Array.isArray(d.targetDivisi) ? d.targetDivisi.map(c => String(c).toLowerCase()) : [];
        if (!targetDivs.includes(divCode)) return;
        const lapMap = getNormalizedLaporanMap(d.laporanPerDivisi);
        if (isValidDivisiReport(lapMap[divCode])) return;

        countsBySource.disposisi++;
        const asalRaw = String(d.asalSurat || '');
        const isInstruksiDpp = /^\[INSTRUKSI DPP PUSAT\]/i.test(asalRaw);
        items.push({
          id: d.id,
          workspace: 'disposisi',
          badge: isInstruksiDpp ? 'INSTRUKSI DPP PUSAT' : 'TINDAK LANJUT DISPOSISI',
          badgeCls: isInstruksiDpp ? 'bg-tertiary text-white' : 'bg-amber-100 text-amber-950',
          meta: d.tingkatUrgensi || 'Normal',
          title: d.perihal || d.asalSurat || 'Disposisi Divisi',
          subtitle: `${d.noAgenda || d.id} | ${d.asalSurat || '-'}`,
          footerLeft: `Target: Divisi ${divCode.toUpperCase()}`,
          btnLabel: 'Laporkan Progres'
        });
      });

      prokerList.forEach((p) => {
        if (!isInUserTenant(p.tenantId, user) || String(p.divisiKode || '').toLowerCase() !== divCode) return;
        const st = String(p.status || '').toUpperCase();
        if (st === 'PAGU_DISETUJUI' || st === 'DISETUJUI') {
          countsBySource.proker++;
          items.push({
            id: p.id,
            workspace: 'proker',
            badge: 'PROKER SIAP DICAIRKAN',
            badgeCls: 'bg-primary-fixed text-primary',
            meta: p.divisiNama || divCode.toUpperCase(),
            title: p.namaProgram || 'Program Kerja Disetujui',
            subtitle: `Pagu RAB: Rp ${Number(p.rabNominal || 0).toLocaleString('id-ID')}`,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Ajukan Pencairan'
          });
        } else if ((st === 'BERJALAN' || st === 'PELAKSANAAN') && (!p.lpjDriveUrl || p.lpjDriveUrl === '#') && p.statusLpj !== 'LPJ_SELESAI') {
          countsBySource.proker++;
          items.push({
            id: p.id,
            workspace: 'proker',
            badge: 'UNGGAH LPJ PROKER',
            badgeCls: 'bg-amber-100 text-amber-950',
            meta: p.divisiNama || divCode.toUpperCase(),
            title: p.namaProgram || 'Program Kerja Berjalan',
            subtitle: `Realisasi: Rp ${Number(p.realisasiDana || 0).toLocaleString('id-ID')}`,
            footerLeft: `Status: ${st}`,
            btnLabel: 'Unggah LPJ'
          });
        }
      });

      if (divCode === 'hukum') pushPendingAdvokasi();
      if (divCode === 'dakwah' || divCode === 'litbang') pushPendingConsultations();

      return finish(false);
    }

    return finish(false);
  }

  function buildBellBreakdownText(user, urgentCount, countsBySource, scopeLabel) {
    const roleLabel = (typeof CONFIG !== 'undefined' && CONFIG.ROLES && CONFIG.ROLES[user.role]?.label) || user.role;
    if (user.role === 'pembina' || user.role === 'pengawas') {
      return `Lonceng (${urgentCount}) untuk ${roleLabel}: peran pengawasan bersifat read-only sehingga tidak ada antrean otorisasi mutasi.`;
    }
    if (user.role === 'anggota_divisi') {
      return `Lonceng (${urgentCount}) untuk ${roleLabel}: kader/anggota tidak memiliki antrean persetujuan struktural.`;
    }
    const parts = [];
    if (countsBySource.surat > 0) parts.push(`${countsBySource.surat} Surat`);
    if (countsBySource.disposisi > 0) parts.push(`${countsBySource.disposisi} Disposisi`);
    if (countsBySource.kas > 0) parts.push(`${countsBySource.kas} Kas`);
    if (countsBySource.proker > 0) parts.push(`${countsBySource.proker} Proker`);
    if (countsBySource.kta > 0) parts.push(`${countsBySource.kta} KTA`);
    if (countsBySource.advokasi > 0) parts.push(`${countsBySource.advokasi} Advokasi`);
    if (countsBySource.konsultasi > 0) parts.push(`${countsBySource.konsultasi} Konsultasi`);
    const detail = parts.length > 0 ? parts.join(', ') : '0 antrean tertunda';
    return `Antrean (${urgentCount}) untuk ${roleLabel} [${scopeLabel}]: ${detail}.`;
  }

  function renderRoleGuideBanner(user) {
    const guideEl = document.getElementById('dashboard-role-guide');
    if (!guideEl || !user) return;
    const guides = {
      superadmin: 'Pantau seluruh wilayah DPP dan DPW, tangani berkas tertunda, dan kelola akun serta konten publik.',
      ketua: 'Periksa usulan surat keluar, lembar disposisi, pengesahan anggaran kas & proker, serta aktifasi KTA.',
      sekretaris: 'Catat surat masuk & risalah rapat, susun surat keluar resmi, serta periksa berkas pendaftar KTA baru.',
      bendahara: 'Cocokkan bukti donasi infaq publik ke kas BKM dan periksa kelengkapan nota pengajuan pengeluaran kas.',
      ketua_divisi: 'Jalankan program kerja divisi Anda, tindak lanjuti disposisi pimpinan, dan laporkan progres atau LPJ.',
      pembina: 'Mode pantau eksekutif (hanya-baca): tinjau ringkasan nasional, transparansi kas, dan jejak audit sistem.',
      pengawas: 'Mode pantau forensik (hanya-baca): periksa log audit WORM, kepatuhan kas syariah, dan pengawasan wilayah.',
      anggota_divisi: 'Lihat kartu KTA digital pribadi, catat kehadiran kajian QR, dan pelajari materi di Maktabah.'
    };
    const roleLabel = (typeof CONFIG !== 'undefined' && CONFIG.ROLES && CONFIG.ROLES[user.role]?.label) || user.role;
    const msg = guides[user.role] || 'Pilih menu di samping atau tekan kartu tugas hari ini untuk mulai bekerja.';
    guideEl.className = 'p-4 rounded-xl bg-primary-fixed border border-primary/25 text-primary text-xs flex items-start gap-2.5';
    guideEl.innerHTML = `<span class="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">tips_and_updates</span><div><strong class="font-bold">Panduan Ringkas (${esc(roleLabel)}):</strong> ${esc(msg)}</div>`;
    guideEl.classList.remove('hidden');
  }

  function renderSimpleDashboardContext(user, tenantName) {
    const host = document.getElementById('dashboard-simple-context');
    if (!host) return;
    const simpleMode = Boolean(user && user.role !== 'superadmin');
    host.classList.toggle('hidden', !simpleMode);
    if (!simpleMode) {
      host.innerHTML = '';
      return;
    }
    const roleLabel = CONFIG.ROLES[user.role]?.label || user.role || 'Pengurus';
    const position = user.jabatan || user.position || roleLabel;
    host.innerHTML = `
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0">
          <p class="text-[11px] font-bold uppercase tracking-wide text-emerald-900">Beranda tugas Anda</p>
          <h2 class="mt-1 text-base font-bold text-[#1F2937]">${esc(user.fullName || user.fullname || user.username || 'Pengurus')}</h2>
        </div>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:min-w-[360px]">
          <div class="rounded-lg border border-emerald-800/15 bg-white px-3 py-2">
            <span class="block text-[10px] font-bold uppercase tracking-wide text-[#6B6257]">Wilayah aktif</span>
            <span class="mt-0.5 block text-sm font-semibold text-[#1F2937]">${esc(tenantName)}</span>
          </div>
          <div class="rounded-lg border border-emerald-800/15 bg-white px-3 py-2">
            <span class="block text-[10px] font-bold uppercase tracking-wide text-[#6B6257]">Jabatan aktif</span>
            <span class="mt-0.5 block text-sm font-semibold text-[#1F2937]">${esc(position)}</span>
          </div>
        </div>
      </div>`;
  }

  function renderDailyOfficerActions(user, tenantName) {
    const section = document.getElementById('dashboard-daily-actions');
    const content = document.getElementById('dashboard-daily-actions-content');
    if (!section || !content) return;
    const actions = {
      ketua: { title: 'Satu langkah tambahan untuk Ketua', text: 'Periksa persetujuan surat, kas, dan agenda yang menunggu keputusan Anda.', workspace: 'surat', label: 'Buka antrean keputusan' },
      sekretaris: { title: 'Satu langkah tambahan untuk Sekretaris', text: 'Rapikan surat masuk dan lanjutkan dokumen yang perlu diteruskan kepada pimpinan.', workspace: 'disposisi', label: 'Buka surat dan disposisi' },
      bendahara: { title: 'Satu langkah tambahan untuk Bendahara', text: 'Cocokkan bukti masuk dan periksa permohonan kas wilayah sebelum disahkan.', workspace: 'kas', label: 'Buka buku kas' }
    };
    const item = user && actions[user.role];
    section.classList.toggle('hidden', !item);
    if (!item) {
      content.innerHTML = '';
      return;
    }
    content.innerHTML = `<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p class="text-[10px] font-bold uppercase tracking-wide text-emerald-900">${esc(tenantName)}</p><h2 class="mt-1 text-base font-bold text-[#1F2937]">${esc(item.title)}</h2><p class="mt-1 text-sm text-[#4B5563]">${esc(item.text)}</p></div><button type="button" data-ws-action="switch-workspace" data-workspace="${esc(item.workspace)}" class="min-h-[44px] shrink-0 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-bold text-white">${esc(item.label)}</button></div>`;
  }

  function renderNationalOverviewPanel(user, db, wilayahList) {
    const panel = document.getElementById('dashboard-national-overview');
    if (!panel) return;
    const homeTenant = (user && (user.homeTenantId || user.tenantId)) || 'DPP_PUSAT';
    const isDppExec = user && homeTenant === 'DPP_PUSAT'
      && ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].includes(user.role);
    if (!isDppExec) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }

    let rows = Array.isArray(db.nationalOverview) && db.nationalOverview.length > 0 ? db.nationalOverview : null;
    if (!rows) {
      const balMap = (db.kas && db.kas.balances) ? db.kas.balances : {};
      const suratList = Array.isArray(db.surat) ? db.surat : [];
      const kasTrx = (db.kas && Array.isArray(db.kas.transactions)) ? db.kas.transactions : [];
      const anggotaList = Array.isArray(db.anggota) ? db.anggota : [];
      const smList = Array.isArray(db.suratMasuk) ? db.suratMasuk : [];
      const advList = Array.isArray(db.advokasi) ? db.advokasi : [];
      const rsvpList = Array.isArray(db.agendaRsvps) ? db.agendaRsvps : [];

      rows = wilayahList.map((w) => {
        const wCode = w.code || w.id;
        const bal = balMap[wCode] || {};
        const saldoTotal = (Number(bal.AMIL_OPERASIONAL) || 0) + (Number(bal.ZAKAT) || 0) + (Number(bal.INFAQ_DAKWAH) || 0) + (Number(bal.WAKAF) || 0);
        return {
          wilayah_id: wCode,
          kode: wCode,
          nama: w.name || wCode,
          saldo_total: saldoTotal,
          pending_surat: suratList.filter(s => (s.tenantId || 'DPP_PUSAT') === wCode && ['AJUKAN', 'PENDING_KETUA', 'DRAFT_REVISI'].includes(String(s.status || '').toUpperCase())).length,
          pending_kas: kasTrx.filter(t => (t.tenantId || 'DPP_PUSAT') === wCode && ['VERIFIKASI_BENDAHARA', 'VERIFIKASI_KETUM', 'VERIFIED_BENDAHARA'].includes(String(t.statusApproval || '').toUpperCase())).length,
          pending_kta: anggotaList.filter(a => (a.tenantId || 'DPP_PUSAT') === wCode && ['MENUNGGU_VERIFIKASI', 'PENDING', 'VERIFIED_SEKRETARIS'].includes(String(a.status || '').toUpperCase())).length,
          pending_disposisi: smList.filter(d => (d.tenantId || 'DPP_PUSAT') === wCode && ['PENDING_KETUA', 'MENUNGGU_DISPOSISI', 'DRAF_SEKRETARIS', 'IN_PROGRESS'].includes(String(d.statusDisposisi || '').toUpperCase())).length,
          active_advokasi: advList.filter(a => (a.tenantId || 'DPP_PUSAT') === wCode && a.status !== 'SELESAI').length,
          active_anggota: anggotaList.filter(a => (a.tenantId || 'DPP_PUSAT') === wCode && String(a.status || '').toUpperCase() === 'APPROVED').length,
          upcoming_rsvp_count: rsvpList.filter(r => !r.wilayahId || r.wilayahId === wCode).length
        };
      });
    }

    const wrapFn = (typeof App !== 'undefined' && App.util && typeof App.util.wrapResponsiveTable === 'function')
      ? App.util.wrapResponsiveTable
      : (h => `<div class="overflow-x-auto">${h}</div>`);

    const tableHtml = `
      <table class="w-full min-w-[760px] text-left text-xs">
        <thead class="bg-surface-container font-bold text-on-surface border-b border-surface-container-high">
          <tr>
            <th class="px-4 py-3">Wilayah Kepengurusan</th>
            <th class="px-4 py-3 text-right">Saldo 4 Kantong</th>
            <th class="px-4 py-3 text-center">Antrean Tertunda</th>
            <th class="px-4 py-3 text-center">Advokasi LBH</th>
            <th class="px-4 py-3 text-center">Kader Aktif</th>
            <th class="px-4 py-3 text-center">RSVP Kajian</th>
            <th class="px-4 py-3 text-right">Akses Cepat</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-surface-container bg-surface-container-lowest">
          ${rows.map((w) => {
            const wCode = w.wilayah_id || w.kode || 'DPP_PUSAT';
            const totalPending = (Number(w.pending_surat) || 0) + (Number(w.pending_kas) || 0) + (Number(w.pending_kta) || 0) + (Number(w.pending_disposisi) || 0);
            return `
              <tr class="hover:bg-surface-container-low transition-colors">
                <td class="px-4 py-3">
                  <span class="font-bold text-on-surface block">${esc(w.nama || wCode)}</span>
                  <span class="text-[10px] font-mono text-on-surface-variant">${esc(wCode)}</span>
                </td>
                <td class="px-4 py-3 text-right font-mono font-bold text-primary tabular-nums whitespace-nowrap">Rp ${Number(w.saldo_total || 0).toLocaleString('id-ID')}</td>
                <td class="px-4 py-3 text-center tabular-nums">
                  <span class="px-2 py-0.5 rounded-[3px] text-[11px] font-mono font-bold ${totalPending > 0 ? 'bg-[#FCF1DF] text-[#7A4B12] border border-[#D9E2DC]' : 'bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]'}">${totalPending} Berkas</span>
                </td>
                <td class="px-4 py-3 text-center font-semibold text-on-surface tabular-nums">${Number(w.active_advokasi || 0)}</td>
                <td class="px-4 py-3 text-center font-semibold text-on-surface tabular-nums">${Number(w.active_anggota || 0)}</td>
                <td class="px-4 py-3 text-center font-semibold text-on-surface tabular-nums">${Number(w.upcoming_rsvp_count || 0)}</td>
                <td class="px-4 py-3 text-right">
                  <button type="button" data-ws-action="switch-tenant" data-arg="${esc(wCode)}" class="min-h-[44px] px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-white font-bold text-xs whitespace-nowrap transition-colors">Buka Wilayah</button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;

    panel.innerHTML = `
      <div class="rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm p-4 flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-display font-bold text-base text-primary">Pantauan Nasional Seluruh Wilayah (${rows.length})</h3>
            <p class="text-xs text-on-surface-variant">Ringkasan saldo kas, antrean persetujuan, layanan LBH, dan RSVP kegiatan setiap wilayah.</p>
          </div>
        </div>
        ${wrapFn(tableHtml, 'Geser tabel ke kanan untuk membuka pintasan wilayah.')}
      </div>
    `;
    panel.classList.remove('hidden');
  }

  function renderDashboard() {
    const db = State.getDb();
    const user = Auth.getCurrentUser();
    if (!user) return;

    const repoState = renderRepoBanner();
    renderRoleGuideBanner(user);
    const tenantId = user.tenantId || 'DPP_PUSAT';
    const wilayahList = App.util.getWilayahOptionsSafe();
    const activeWilayahMeta = wilayahList.find(w => w.code === tenantId || w.id === tenantId);
    const scopeLabel = user.role === 'superadmin' && tenantId === 'DPP_PUSAT'
      ? 'Nasional (Semua Wilayah)'
      : (activeWilayahMeta ? activeWilayahMeta.name : tenantId);
    const simpleMode = user.role !== 'superadmin';
    const advancedSummary = document.getElementById('dashboard-advanced-summary');
    if (advancedSummary) advancedSummary.open = !simpleMode;
    renderSimpleDashboardContext(user, scopeLabel);
    renderDailyOfficerActions(user, scopeLabel);

    const suratList = Array.isArray(db.surat) ? db.surat : [];
    const suratMasukList = Array.isArray(db.suratMasuk) ? db.suratMasuk : [];
    const kasTrxList = (db.kas && Array.isArray(db.kas.transactions)) ? db.kas.transactions : [];
    const anggotaList = Array.isArray(db.anggota) ? db.anggota : [];

    const { items: actionItems, countsBySource, isReadOnlySummary, absenceGroups } = buildRoleActionItems(user, db);
    const urgentCount = actionItems.length;
    const visibleActionItems = simpleMode ? actionItems.slice(0, 3) : actionItems;
    const priorityTitle = document.getElementById('dashboard-priority-title');
    const priorityCaption = document.getElementById('dashboard-priority-caption');
    if (priorityTitle) priorityTitle.textContent = simpleMode ? 'Prioritas utama Anda' : 'Tugas Anda Hari Ini';
    if (priorityCaption) priorityCaption.textContent = simpleMode ? 'Tiga prioritas teratas untuk jabatan aktif' : 'Membutuhkan persetujuan otoritas';

    const absenceEl = document.getElementById('dashboard-absence-summary');
    if (absenceEl) {
      if (absenceGroups && !isReadOnlySummary) {
        const days = Math.max(1, Math.floor((Date.now() - absenceGroups.since) / (24 * 60 * 60 * 1000)));
        const groups = [
          { title: 'Terlambat', items: absenceGroups.overdue, tone: 'border-[#9A3412] bg-[#FCF1DF]' },
          { title: 'Berubah sejak terakhir dibuka', items: absenceGroups.changed, tone: 'border-[#1E6B2E] bg-[#EAF3E0]' },
          { title: 'Tindak lanjut', items: absenceGroups.followUp, tone: 'border-[#D9E2DC] bg-[#FFFFFF]' }
        ];
        absenceEl.innerHTML = `<div class="md:col-span-3 text-[11px] text-on-surface-variant">Ringkasan sejak Anda membuka dashboard ${days} hari lalu. Tugas yang sudah selesai atau dialihkan tidak ditampilkan.</div>${groups.map(group => `
          <div class="rounded-lg border ${group.tone} px-3 py-2.5">
            <div class="flex items-center justify-between gap-2"><span class="text-xs font-bold">${esc(group.title)}</span><span class="text-sm font-bold tabular-nums">${group.items.length}</span></div>
            ${group.items.length ? `<ul class="mt-1.5 space-y-1 text-[11px]">${group.items.slice(0, 2).map(item => `<li class="truncate">${esc(item.title)}</li>`).join('')}</ul>` : '<p class="mt-1 text-[11px] text-on-surface-variant">Tidak ada</p>'}
          </div>`).join('')}`;
        absenceEl.classList.remove('hidden');
      } else {
        absenceEl.classList.add('hidden');
        absenceEl.innerHTML = '';
      }
    }

    const badgeEl = document.getElementById('dash-urgent-count');
    if (badgeEl) badgeEl.textContent = urgentCount;

    const bellBreakdownText = buildBellBreakdownText(user, urgentCount, countsBySource, scopeLabel);
    const bellBtn = badgeEl ? badgeEl.closest('button') : null;
    if (bellBtn) {
      bellBtn.setAttribute('title', bellBreakdownText);
      bellBtn.setAttribute('aria-label', bellBreakdownText);
    }

    const btnDashSurat = document.getElementById('dash-btn-surat');
    if (btnDashSurat) {
      if (Auth.canAccessWorkspace('surat') && !Auth.isReadOnly()) {
        btnDashSurat.classList.remove('hidden');
        btnDashSurat.textContent = user.role === 'ketua' ? 'Pengesahan Surat' : '+ Buat Surat A4';
      } else {
        btnDashSurat.classList.add('hidden');
      }
    }

    const hasStage2BkkKetua = kasTrxList.some(t => {
      const st = String(t.statusApproval || '').toUpperCase();
      return isInUserTenant(t.tenantId, user) &&
        (st === 'VERIFIED_BENDAHARA' || st === 'MENUNGGU_OTORISASI_KETUA' || st === 'VERIFIKASI_KETUM');
    });
    const btnDashKas = document.getElementById('dash-btn-kas');
    if (btnDashKas) {
      if (Auth.canAccessWorkspace('kas')) {
        btnDashKas.classList.remove('hidden');
        if (user.role === 'ketua') {
          btnDashKas.textContent = hasStage2BkkKetua ? 'Otorisasi Kas Tahap 2' : 'Buka Buku Kas';
        } else {
          btnDashKas.textContent = 'Buka Buku Kas';
        }
      } else {
        btnDashKas.classList.add('hidden');
      }
    }

    const inboxContainer = document.getElementById('dashboard-action-inbox');
    if (inboxContainer) {
      let captionEl = document.getElementById('dash-bell-breakdown');
      if (!captionEl && inboxContainer.parentNode && typeof document.createElement === 'function') {
        captionEl = document.createElement('p');
        captionEl.id = 'dash-bell-breakdown';
        captionEl.className = 'text-xs text-on-surface-variant mb-3';
        inboxContainer.parentNode.insertBefore(captionEl, inboxContainer);
      }
      if (captionEl) {
        captionEl.textContent = bellBreakdownText;
      }

      let cardsHtml = '';
      if (isReadOnlySummary) {
        if (user.role === 'anggota_divisi') {
          const myProkerCount = Array.isArray(db.proker)
            ? db.proker.filter(p => isInUserTenant(p.tenantId, user) && (!user.divisi || p.divisiKode === user.divisi)).length
            : 0;
          cardsHtml = `
            <div class="md:col-span-3 p-5 bg-[#FFFFFF] border border-[#1F2937] border-l-[5px] border-l-[#1E6B2E]  flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span class="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-[3px] bg-[#EAF3E0] text-[#143D17] border border-[#1E6B2E]">RINGKASAN KADER DIVISI</span>
                <h3 class="font-bold text-sm text-on-surface mt-2">Tidak Ada Antrean Persetujuan Struktural</h3>
                <p class="text-xs text-on-surface-variant mt-1">Peran Anggota Divisi berfokus pada kartu keanggotaan (${myProkerCount} program kerja divisi tercatat) dan pembelajaran di Maktabah.</p>
              </div>
              <button type="button" data-ws-action="switch-workspace" data-workspace="keanggotaan" class="min-h-[44px] px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-white text-xs font-bold shrink-0">Buka Keanggotaan</button>
            </div>
          `;
        } else {
          cardsHtml = `
            <div class="md:col-span-3 p-5 bg-[#FFFFFF] border border-[#1F2937] border-l-[5px] border-l-[#9A3412]  flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span class="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-[3px] bg-[#F3F5F3] text-[#1F2937] border border-[#1F2937]">RINGKASAN PENGAWASAN (READ-ONLY)</span>
                <h3 class="font-bold text-sm text-[#1F2937] mt-2">Mode Tinjauan dan Audit Forensik</h3>
                <p class="text-xs text-[#4B5563] mt-1">Peran ${esc(CONFIG.ROLES[user.role]?.label || user.role)} tidak memiliki antrean persetujuan atau mutasi. Gunakan panel Audit untuk inspeksi log WORM dan kepatuhan.</p>
              </div>
              <button type="button" onclick="App.switchWorkspace('audit')" class="min-h-[44px] px-4 py-2 border border-[#1F2937] bg-[#1F2937] hover:bg-[#312B23] text-[#FFFFFF] text-xs font-bold shadow-btn shrink-0">Buka Panel Audit</button>
            </div>
          `;
        }
      } else if (visibleActionItems.length > 0) {
        cardsHtml = visibleActionItems.map((item) => `
          <div class="p-4 bg-[#FFFFFF] border border-[#1F2937] border-l-[5px] border-l-[#9A3412]  flex flex-col justify-between" data-inbox-id="${esc(item.id)}">
            <div>
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-[3px] ${item.badgeCls}">${esc(item.badge)}</span>
                <span class="text-xs font-mono text-[#4B5563] truncate">${esc(item.meta)}</span>
              </div>
              <h3 class="font-bold text-sm text-[#1F2937]">${esc(item.title)}</h3>
              <p class="tabular-nums text-xs text-[#4B5563] font-medium mt-1">${esc(item.subtitle)}</p>
            </div>
            <div class="mt-4 pt-3 border-t border-[#D9E2DC] flex items-center justify-between gap-2">
              <span class="tabular-nums text-xs font-semibold text-[#4B5563] truncate">${esc(item.footerLeft)}</span>
              <button type="button" data-ws-action="switch-workspace" data-workspace="${esc(item.workspace)}" data-id="${esc(item.id)}" data-subtab="${esc(item.subTab || '')}" class="min-h-[44px] px-2.5 text-xs font-bold text-[#9A3412] hover:underline whitespace-nowrap shrink-0">${esc(item.btnLabel)} &rarr;</button>
            </div>
          </div>
        `).join('');
        if (simpleMode && actionItems.length > visibleActionItems.length) {
          cardsHtml += `<p class="md:col-span-3 rounded-lg border border-[#D9E2DC] bg-white px-4 py-3 text-xs text-[#4B5563]">Menampilkan 3 prioritas teratas. Ada ${actionItems.length - visibleActionItems.length} tugas lain; buka ruang kerja terkait dari menu untuk melihat semuanya.</p>`;
        }
      } else if (repoState.state === 'loading') {
        cardsHtml = `
          <div class="md:col-span-3 p-6 text-center rounded-lg bg-surface-container-lowest border border-surface-container">
            <span class="material-symbols-outlined text-on-surface-variant text-[32px]" aria-hidden="true">sync</span>
            <h4 class="font-bold text-sm text-on-surface mt-2">Memuat Kotak Masuk Tindakan...</h4>
            <p class="text-xs text-on-surface-variant">Menunggu sinkronisasi data terbaru dari server.</p>
          </div>
        `;
      } else {
        cardsHtml = `
          <div class="md:col-span-3 p-6 text-center bg-[#FFFFFF] border border-[#1F2937] ">
            <span class="material-symbols-outlined text-[#1E6B2E] text-[36px]" aria-hidden="true">check_circle</span>
            <h4 class="font-bold text-sm text-on-surface mt-2">Semua Tindakan Mandat Selesai</h4>
            <p class="text-xs text-on-surface-variant">Tidak ada berkas yang membutuhkan persetujuan peran ${esc(CONFIG.ROLES[user.role]?.label || user.role)} pada wilayah ini saat ini.</p>
          </div>
        `;
      }

      inboxContainer.innerHTML = cardsHtml;
    }

    const balMap = (db.kas && db.kas.balances) ? db.kas.balances : {};
    const isNationalCashScope = tenantId === 'ALL' || (user.role === 'superadmin' && (!tenantId || tenantId === 'DPP_PUSAT'));
    const balances = isNationalCashScope
      ? Object.entries(balMap).filter(([code]) => code !== 'ALL').map(([, value]) => value)
      : [balMap[tenantId]].filter(Boolean);
    const totalKas = balances.reduce((sum, value) => sum + (Number(value.AMIL_OPERASIONAL) || 0)
      + (Number(value.ZAKAT) || 0) + (Number(value.INFAQ_DAKWAH) || 0) + (Number(value.WAKAF) || 0), 0);
    const totalKasEl = document.getElementById('dash-total-kas');
    if (totalKasEl) totalKasEl.textContent = balances.length ? 'Rp ' + totalKas.toLocaleString('id-ID') : 'Belum tersedia';

    const scopedSurat = suratList.filter(s => isInUserTenant(s.tenantId, user) && App.util.isScopedRecordVisible(s.tenantId));
    const hasSuratData = repoState.state === 'ready' || suratList.length > 0;
    const scopedSuratCount = hasSuratData
      ? scopedSurat.length
      : Number(db.dashboardStats?.suratKeluarCount || 0);
    const finalSuratCount = scopedSurat.filter(s => String(s.status || '').toUpperCase() === 'APPROVED').length;
    const draftPendingSuratCount = Math.max(0, scopedSuratCount - finalSuratCount);
    const totalSuratEl = document.getElementById('dash-total-surat');
    if (totalSuratEl) {
      totalSuratEl.textContent = scopedSuratCount + ' Naskah';
      if (totalSuratEl.nextElementSibling) {
        totalSuratEl.nextElementSibling.textContent = `Termasuk draft/pending (${draftPendingSuratCount}) vs Hanya final/aktif (${finalSuratCount}) | Lingkup wilayah: ${scopeLabel}`;
      }
    }

    const scopedAnggota = anggotaList.filter(a => isInUserTenant(a.tenantId, user) && App.util.isScopedRecordVisible(a.tenantId));
    const hasAnggotaData = repoState.state === 'ready' || anggotaList.length > 0;
    const scopedAnggotaCount = hasAnggotaData
      ? scopedAnggota.length
      : Number(db.dashboardStats?.pendaftarCount || 0);
    const activeKaderCount = scopedAnggota.filter(a => String(a.status || '').toUpperCase() === 'APPROVED').length;
    const applicantKtaCount = Math.max(0, scopedAnggotaCount - activeKaderCount);
    const totalAnggotaEl = document.getElementById('dash-total-anggota');
    if (totalAnggotaEl) {
      totalAnggotaEl.textContent = scopedAnggotaCount + ' Kader';
      if (totalAnggotaEl.nextElementSibling) {
        totalAnggotaEl.nextElementSibling.textContent = `Pendaftar KTA (${applicantKtaCount}) vs Roster aktif (${activeKaderCount}) | Lingkup wilayah: ${scopeLabel}`;
      }
    }

    const dpwList = wilayahList.filter(w => (w.code || w.id) !== 'DPP_PUSAT' && (tenantId === 'DPP_PUSAT' || tenantId === 'ALL' || (w.code || w.id) === tenantId));
    const totalWilayahEl = document.getElementById('dash-total-wilayah');
    const wilayahCaptionEl = document.getElementById('dash-wilayah-caption');
    if (totalWilayahEl) totalWilayahEl.textContent = `${dpwList.length} DPW`;
    if (wilayahCaptionEl) {
      const dpwNames = dpwList.length > 0 ? dpwList.map(w => w.name).slice(0, 2).join(', ') : 'DPP Pusat (Nasional)';
      wilayahCaptionEl.textContent = `Lingkup wilayah: ${scopeLabel} (${dpwNames})`;
    }

    const saSummaryEl = document.getElementById('dash-superadmin-summary');
    if (saSummaryEl) {
      if (user.role === 'superadmin' || user.role === 'ketua') {
        const deadlockQueue = (typeof App !== 'undefined' && App.util && typeof App.util.getDeadlockQueue === 'function')
          ? App.util.getDeadlockQueue(user).filter(item => isInUserTenant(item.tenantId, user))
          : [];
        const deadlockTotal = deadlockQueue.length;
        const firstDeadlock = deadlockQueue[0] || null;
        const deadlockBtnHtml = user.role === 'superadmin'
          ? `<button type="button" data-ws-action="switch-workspace-subtab" data-workspace="sistem" data-subtab="deadlock" class="min-h-[44px] px-3 py-2 rounded bg-[#B45309] hover:bg-amber-800 text-white text-xs font-bold shrink-0">Panel Deadlock</button>`
          : (firstDeadlock
            ? `<button type="button" data-ws-action="switch-workspace" data-workspace="${esc(firstDeadlock.workspace || 'surat')}" data-id="${esc(firstDeadlock.id)}" class="min-h-[44px] px-3 py-2 rounded bg-primary hover:bg-primary-container text-white text-xs font-bold shrink-0">Tinjau Antrean</button>`
            : `<button type="button" data-ws-action="switch-workspace" data-workspace="surat" class="min-h-[44px] px-3 py-2 rounded bg-primary-container hover:bg-primary text-white text-xs font-bold shrink-0">Semua Tuntas</button>`);

        let summaryCardsHtml = '';
        if (user.role === 'superadmin') {
          const quota = (typeof State !== 'undefined' && typeof State.computeDriveQuota === 'function')
            ? State.computeDriveQuota(db)
            : (db.driveQuota || {});
          const usedMb = Number(quota.usedMb || 0);
          const driveUsedStr = (usedMb / 1024).toFixed(2);
          const driveMax = Number(quota.limitGb || quota.totalGb || Math.round((Number(quota.limitMb || 15360)) / 1024));
          const drivePct = Number(quota.pct !== undefined ? quota.pct : (driveMax > 0 ? Math.min(100, Math.round((usedMb / (driveMax * 1024)) * 100)) : 0));
          const fileCount = Number(quota.fileCount !== undefined ? quota.fileCount : (Array.isArray(db.drive) ? db.drive.length : 0));
          summaryCardsHtml += `
            <div class="p-4 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex items-center justify-between gap-4">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Google Drive Vault Quota</span>
                <h4 class="tabular-nums font-display font-bold text-base text-on-surface mt-0.5">${driveUsedStr} GB / ${driveMax} GB (${drivePct}%)</h4>
                <p class="text-[11px] ${drivePct >= 80 ? 'text-on-error-container font-bold' : 'text-on-surface-variant'} mt-0.5">
                  ${drivePct >= 90 ? 'Kritis (>= 90%): Segera arsipkan atau bersihkan Recycle Bin!' : (drivePct >= 80 ? 'Peringatan (>= 80%): Mendekati batas kapasitas.' : `Kapasitas Vault Nasional aman (${fileCount} berkas terindeks).`)}
                </p>
              </div>
              <button type="button" data-ws-action="switch-workspace-subtab" data-workspace="sistem" data-subtab="drive" class="min-h-[44px] px-3 py-2 rounded bg-primary-container hover:bg-primary text-white text-xs font-bold shrink-0">Buka Vault</button>
            </div>
          `;
        }

        summaryCardsHtml += `
          <div class="p-4 rounded-lg bg-surface-container-lowest border border-surface-container shadow-sm flex items-center justify-between gap-4 ${user.role === 'ketua' ? 'md:col-span-2' : ''}">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Antrean Deadlock Breaker</span>
              <h4 class="tabular-nums font-display font-bold text-base text-on-surface mt-0.5">${deadlockTotal} Berkas Tertunda</h4>
              <p class="text-[11px] text-on-surface-variant mt-0.5">Daftar berkas tertunda lintas modul (${esc(scopeLabel)}).</p>
            </div>
            ${deadlockBtnHtml}
          </div>
        `;

        saSummaryEl.classList.remove('hidden');
        saSummaryEl.innerHTML = summaryCardsHtml;
      } else {
        saSummaryEl.classList.add('hidden');
        saSummaryEl.innerHTML = '';
      }
    }

    renderNationalOverviewPanel(user, db, wilayahList);
  }

  return {
    render: renderDashboard,
    beginVisit,
    buildRoleActionItems
  };
})();
