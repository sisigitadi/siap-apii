/**
 * SIAP APII Enterprise - Workspace 10: Sistem, IAM, Sessions, Deadlock Breaker, Master Settings, Federasi, Mini-CMS, Drive & Audit WORM
 * Pure move extraction from portal/app.js (Phase A)
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.sistem = (() => {
  let currentSettingsScope = 'DPP_PUSAT';
  let currentAuditFilter = 'ALL';
  let currentActiveSistemTab = 'iam';
  let auditSearchQuery = '';
  let currentIamView = 'users'; // 'users' | 'matrix' | 'sod'

  function renderSistemWorkspace() {
    renderIamSubTab();
    renderSessionsSubTab();
    renderDeadlockBreakerSubTab();
    renderSettingsSubTab();
    renderWilayahSubTab();
    renderCmsSubTab();
    renderDriveSubTab();
    renderAuditSubTab();
  }

  function switchSistemSubTab(tab) {
    currentActiveSistemTab = tab;
    const tabs = ['iam', 'sessions', 'deadlock', 'settings', 'wilayah', 'minicms', 'drive', 'audit'];
    tabs.forEach(t => {
      const btn = document.getElementById(`tab-btn-${t}`);
      const pane = document.getElementById(`subtab-${t}-content`);
      if (t === tab) {
        btn?.classList.remove('bg-surface-container', 'text-on-surface', 'font-semibold');
        btn?.classList.add('bg-primary', 'text-white', 'font-bold');
        pane?.classList.remove('hidden');
      } else {
        btn?.classList.remove('bg-primary', 'text-white', 'font-bold');
        btn?.classList.add('bg-surface-container', 'text-on-surface', 'font-semibold');
        pane?.classList.add('hidden');
      }
    });

    if (tab === 'iam') renderIamSubTab();
    if (tab === 'sessions') renderSessionsSubTab();
    if (tab === 'deadlock') renderDeadlockBreakerSubTab();
    if (tab === 'settings') renderSettingsSubTab();
    if (tab === 'wilayah') renderWilayahSubTab();
    if (tab === 'minicms') renderCmsSubTab();
    if (tab === 'drive') renderDriveSubTab();
    if (tab === 'audit') renderAuditSubTab();
  }

  // --- SUBTAB 1: IAM, AKUN PENGURUS & MATRIKS 8-ROLE RBAC PARIPURNA ---
  function switchIamView(view) {
    currentIamView = view;
    renderIamSubTab();
  }

  function renderRoleBadge(role, divisi, tenantId) {
    const isDpw = tenantId && tenantId.startsWith('DPW_');
    const suffix = isDpw ? ' (DPW)' : '';

    switch (role) {
      case 'superadmin':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-950 border border-amber-300">SUPERADMIN</span>';
      case 'ketua':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-100 text-emerald-950 border border-emerald-300">KETUA${suffix} (BPH)</span>`;
      case 'sekretaris':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-blue-100 text-blue-950 border border-blue-300">SEKRETARIS${suffix} (BPH)</span>`;
      case 'bendahara':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-cyan-100 text-cyan-950 border border-cyan-300">BENDAHARA${suffix} (BPH)</span>`;
      case 'pembina':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-purple-100 text-purple-950 border border-purple-300">PEMBINA (READ-ONLY)</span>';
      case 'pengawas':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-orange-100 text-orange-950 border border-orange-300">PENGAWAS (FORENSIK)</span>';
      case 'ketua_divisi':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-teal-100 text-teal-950 border border-teal-300">KADIV: ${(divisi || 'DIVISI').toUpperCase()}${suffix}</span>`;
      case 'anggota_divisi':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-100 text-indigo-950 border border-indigo-300">ANGGOTA (${(divisi || 'DAKWAH').toUpperCase()})${suffix}</span>`;
      case 'kader_biasa':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-100 text-rose-950 border border-rose-300">KADER (NON-PENGURUS)</span>';
      default:
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-surface-container text-on-surface">${(role || 'PENGURUS').toUpperCase()}</span>`;
    }
  }

  function renderIamSubTab() {
    const cIam = document.getElementById('subtab-iam-content');
    if (!cIam) return;

    const accounts = Auth.getAllAccounts();
    const totalCount = accounts.length;
    const pengurusList = accounts.filter(u => u.isPengurus !== false && u.role !== 'kader_biasa');
    const activeCount = pengurusList.filter(u => u.isActive !== false).length;
    const demisionerCount = pengurusList.length - activeCount;

    // View Navigation Bar (Users vs Matrix vs SoD)
    let html = `
      <div class="flex items-center gap-2 border-b border-surface-container pb-2 mb-2">
        <button type="button" onclick="App.switchIamView('users')" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'users' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Daftar ${totalCount} Akun (Pengurus & Simulasi)
        </button>
        <button type="button" onclick="App.switchIamView('matrix')" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'matrix' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Matriks Hak Akses 8 Peran RBAC (PRD Bab 2.2)
        </button>
        <button type="button" onclick="App.switchIamView('sod')" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'sod' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Pemisahan Tugas & Batasan Wewenang (SoD)
        </button>
      </div>
    `;

    if (currentIamView === 'users') {
      html += `
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-2">
          <div class="p-3.5 rounded-xl bg-surface-container border border-surface-container-high flex items-center justify-between">
            <div>
              <span class="text-xs text-on-surface-variant font-medium">Total Akun Roster</span>
              <h4 class="font-display font-bold text-lg text-primary">${totalCount} Akun Roster</h4>
            </div>
            <span class="material-symbols-outlined text-primary text-[28px]">manage_accounts</span>
          </div>
          <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div>
              <span class="text-xs text-emerald-800 font-medium">Pengurus Aktif Menjabat</span>
              <h4 class="font-display font-bold text-lg text-emerald-900">${activeCount} Pejabat</h4>
            </div>
            <span class="material-symbols-outlined text-emerald-700 text-[28px]">verified_user</span>
          </div>
          <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
            <div>
              <span class="text-xs text-rose-800 font-medium">Demisioner / Nonaktif</span>
              <h4 class="font-display font-bold text-lg text-rose-900">${demisionerCount} Akun</h4>
            </div>
            <span class="material-symbols-outlined text-rose-700 text-[28px]">person_off</span>
          </div>
          <div class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
            <div>
              <span class="text-xs text-indigo-800 font-medium">Peran Baku RBAC</span>
              <h4 class="font-display font-bold text-lg text-indigo-900">8 Peran Baku</h4>
            </div>
            <span class="material-symbols-outlined text-indigo-700 text-[28px]">shield_person</span>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
          <div>
            <h3 class="font-display font-bold text-sm text-primary">Roster 20 Akun Pengurus Resmi (DPP Pusat & DPW Jabodetabek) + 1 Simulasi Kader</h3>
            <p class="text-xs text-on-surface-variant">Sesuai PRD Bab 2.3.1: Hak prerogatif Superadmin mengelola mandat, reset kata sandi, dan status demisioner seketika. Kader biasa tanpa SK diblokir dari Portal Pengurus.</p>
          </div>
          <button type="button" onclick="App.openUserModal()" class="px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 shrink-0 transition-all">
            <span class="material-symbols-outlined text-[16px]">person_add</span>
            <span>+ Tambah Pengurus Baru</span>
          </button>
        </div>

        <div class="overflow-x-auto rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
          <table class="w-full text-left text-xs">
            <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
              <tr>
                <th class="px-4 py-3">Nama Pengurus</th>
                <th class="px-4 py-3">Username & Kontak</th>
                <th class="px-4 py-3">Peran Jabatan (RBAC)</th>
                <th class="px-4 py-3">Yurisdiksi Wilayah</th>
                <th class="px-4 py-3 text-center">Status</th>
                <th class="px-4 py-3 text-right">Aksi Superadmin</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">
              ${accounts.map(u => {
                const isActive = u.isActive !== false;
                const isNonPengurus = u.isPengurus === false || u.role === 'kader_biasa';
                const roleBadge = renderRoleBadge(u.role, u.divisi, u.tenantId);
                const initial = (u.fullName || u.username).substring(0, 2).toUpperCase();
                const designation = Auth.getRoleTitleByYurisdiksi ? Auth.getRoleTitleByYurisdiksi(u.role, u.tenantId, u.divisi) : (u.category || u.role.toUpperCase());

                return `
                  <tr class="hover:bg-surface-container-low transition-colors ${!isActive ? 'opacity-60 bg-gray-50' : isNonPengurus ? 'bg-rose-50/20' : ''}">
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2.5">
                        <div class="w-8 h-8 rounded-full ${isNonPengurus ? 'bg-rose-700' : 'bg-primary'} text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                          ${initial}
                        </div>
                        <div>
                          <span class="font-bold text-primary block leading-tight">${u.fullName}</span>
                          <span class="text-[10px] ${isNonPengurus ? 'text-rose-800' : 'text-emerald-800'} font-semibold block">${designation}</span>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-3">
                      <span class="font-mono text-gray-700 block">${u.username}</span>
                      <span class="text-[11px] text-on-surface-variant">${u.phone ? '+' + u.phone : '-'}</span>
                    </td>
                    <td class="px-4 py-3">
                      ${roleBadge}
                    </td>
                    <td class="px-4 py-3">
                      <span class="font-medium text-gray-700">${u.tenantId || 'DPP_PUSAT'}</span>
                    </td>
                    <td class="px-4 py-3 text-center">
                      ${isNonPengurus
                        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">Kader Biasa (Akses Ditolak)</span>'
                        : (isActive
                          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">Aktif Menjabat</span>'
                          : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">Demisioner / Nonaktif</span>')
                      }
                    </td>
                    <td class="px-4 py-3 text-right">
                      <div class="flex items-center justify-end gap-1.5">
                        <button type="button" onclick="App.openUserModal('${u.id}')" title="Edit Akun" class="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary transition-all">
                          <span class="material-symbols-outlined text-[16px]">edit</span>
                        </button>
                        <button type="button" onclick="App.openResetPasswordModal('${u.id}')" title="Reset Kata Sandi" class="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-all">
                          <span class="material-symbols-outlined text-[16px]">lock_reset</span>
                        </button>
                        ${!isNonPengurus ? (isActive
                          ? `<button type="button" onclick="App.toggleUserStatus('${u.id}', false)" title="Tandai Demisioner & Cabut Sesi" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-bold transition-all">
                              Nonaktifkan
                            </button>`
                          : `<button type="button" onclick="App.toggleUserStatus('${u.id}', true)" title="Aktifkan Kembali Pengurus" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold transition-all">
                              Aktifkan
                            </button>`
                        ) : `<span class="text-[10px] text-slate-600 italic">Non-Pengurus</span>`}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (currentIamView === 'matrix') {
      // 8-Role RBAC Specification & Access Matrix per PRD Bab 2.2
      const rolesData = [
        {
          id: 'superadmin',
          label: 'Superadmin Nasional',
          category: 'Administrator Utama',
          workspaces: '10 Ruang Kerja (Akses Mutlak Global)',
          desc: 'Administrator sistem pusat. Mengelola seluruh tenant DPP & DPW se-Indonesia, manajemen akun user, master wilayah federasi, konfigurasi global, audit log forensik WORM, dan pemulihan kedaruratan.',
          approval: 'Bypass darurat teknis & pemecah kebuntuan birokrasi (Deadlock Breaker) dengan logging permanen SUPERADMIN_OVERRIDE.',
          sod: 'Diawasi langsung oleh sistem audit trail WORM permanen. Seluruh tindakan override tidak dapat diedit atau dihapus.',
          badgeColor: 'bg-amber-100 text-amber-950 border border-amber-300'
        },
        {
          id: 'ketua',
          label: 'Ketua Umum (DPP) / Ketua DPW',
          category: 'Pimpinan Eksekutif (BPH)',
          workspaces: '9 Ruang Kerja Mandat (DPP Lintas-DPW; DPW Yurisdiksi Wilayah)',
          desc: 'Pemimpin tertinggi, pemutus kebijakan eksekutif organisasi, penandatangan naskah dinas keputusan/rekomendasi berstempel basah digital, pengesah program kerja divisi, dan penanggung jawab tertinggi tata kelola yayasan.',
          approval: '1. Sahkan Surat Dinas Keluar<br>2. Dual-Approval Kas Keluar Tahap 2 (Ketum Approval)<br>3. Otorisasi Lembar Disposisi (5 Instruksi Baku & Paraf Digital)<br>4. Otorisasi Pagu Anggaran Program Kerja Divisi<br>5. Pengesahan Akhir KTA Anggota 5 Tahun',
          sod: 'Dilarang mencairkan kas keluar sebelum nota diverifikasi sah oleh Bendahara (Dual-Approval Tahap 1 wajib dilewati). Dilarang membuat nota keuangan sepihak. Ruang Kerja Sistem/IAM merupakan ranah teknis Superadmin.',
          badgeColor: 'bg-emerald-100 text-emerald-950 border border-emerald-300'
        },
        {
          id: 'sekretaris',
          label: 'Sekretaris Umum / Sekretaris DPW',
          category: 'Pimpinan Kesekretariatan (BPH)',
          workspaces: '5 Ruang Kerja Mandat (Dashboard, Persuratan, Disposisi, Keanggotaan, Maktabah)',
          desc: 'Gerbang administrasi persuratan dinas naskah A4, pengelola agenda surat masuk & berkas PDF, verifikator berkas pendaftaran KTA, dan penyusun risalah musyawarah.',
          approval: '1. Konseptor & Penerbit Surat Keluar A4<br>2. Generator SK Kepengurusan 1-Klik<br>3. Penerbit Draf Rekomendasi Disposisi Surat Masuk<br>4. Verifikasi Tahap 1 Berkas KTP Pendaftar KTA',
          sod: 'STRICT TERKUNCI: Dilarang keras mencatat buku kas masuk (BKM), dilarang mengajukan kas keluar (BKK), dan dilarang mencairkan kas (Pencegahan benturan kepentingan administrasi vs keuangan). Ruang Kerja Kas & Sistem tidak tampil.',
          badgeColor: 'bg-blue-100 text-blue-950 border border-blue-300'
        },
        {
          id: 'bendahara',
          label: 'Bendahara Umum / Bendahara DPW',
          category: 'Pimpinan Keuangan (BPH)',
          workspaces: '3 Ruang Kerja Mandat (Dashboard, Kas Syar\'i, Maktabah)',
          desc: 'Penjaga perbendaharaan syar\'i 4 kantong kas (Amil, Zakat, Infaq, Wakaf), simulator arus kas, pengawal batas brankas tunai Rp 2 Juta (Cash Buffer Limit), rekonsiliasi bulanan PSAK 409, dan penatausaha rekening kas/bank yayasan.',
          approval: '1. Verifikasi Tahap 1 Kas Keluar (Pemeriksaan Nota & Struk Belanja)<br>2. Otoritas Mutlak Kas Masuk (Infaq/Donasi/Zakat)<br>3. Penerbit Kwitansi Resmi Dual-Slip A5 Ber-QR',
          sod: 'STRICT TERKUNCI: Dilarang keras membuat surat dinas, dilarang mencatat surat masuk/disposisi, dan dilarang mengesahkan KTA (Pencegahan pencatatan dan pengeluaran anggaran sepihak). Ruang Kerja Persuratan, Disposisi, Keanggotaan & Sistem tidak tampil.',
          badgeColor: 'bg-cyan-100 text-cyan-950 border border-cyan-300'
        },
        {
          id: 'pembina',
          label: 'Dewan Pembina Yayasan',
          category: 'Dewan Pimpinan Tinggi',
          workspaces: '6 Ruang Kerja Mandat (Dashboard, Kas, Proker, Keanggotaan, Advokasi, Maktabah) - Mode Executive Read-Only',
          desc: 'Pengarah visi dakwah jangka panjang, maklumat akidah, peninjau laporan makro nasional sebaran da\'i dan kesehatan kas yayasan.',
          approval: 'Pemantauan makro, evaluasi syar\'i dakwah, dan tinjauan kebijakan strategis nasional.',
          sod: 'STRICT TERKUNCI: Mode Executive Read-Only. Seluruh tombol penambahan dokumen, persetujuan kas, atau mutasi data dinonaktifkan (Zero Data Mutation).',
          badgeColor: 'bg-purple-100 text-purple-950 border border-purple-300'
        },
        {
          id: 'pengawas',
          label: 'Dewan Pengawas Yayasan',
          category: 'Dewan Pengawas Independen',
          workspaces: '6 Ruang Kerja Mandat (Dashboard, Persuratan, Kas, Proker, Maktabah, Sistem [Audit WORM]) - Mode Forensic Audit Read-Only',
          desc: 'Pengawas kepatuhan tata kelola hukum, kepatuhan syariah kas, pemeriksa berkas nota struk belanja, penilai laporan bulanan PSAK 409, dan auditor independen yayasan.',
          approval: 'Pengawasan kepatuhan hukum, rekonsiliasi kas, dan penerbitan temuan audit internal.',
          sod: 'STRICT TERKUNCI: Mode Forensic Audit Read-Only. Berhak memeriksa seluruh jejak WORM Audit Trail, namun tidak berhak mengeksekusi mutasi kas atau menerbitkan surat dinas.',
          badgeColor: 'bg-orange-100 text-orange-950 border border-orange-300'
        },
        {
          id: 'ketua_divisi',
          label: 'Ketua Divisi (7 Divisi Resmi ART Ps 16)',
          category: 'Pelaksana Program Divisi',
          workspaces: '4-5 Ruang Kerja Mandat (Dashboard, Proker, Disposisi, Maktabah; + Advokasi LBH untuk Divisi Hukum, + Muallaf Care & Aset QR untuk Divisi Dakwah & Umum)',
          desc: 'Pemimpin operasional program kerja sektoral (Humas, Litbang, Sosmed, Dakwah, Bisnis, Hukum, Umum). Mengoordinasikan anggota divisi dalam eksekusi program di lapangan.',
          approval: '1. Pengusul Proposal Program Kerja & RAB Divisi<br>2. Permohonan Pencairan Dana Kas Bertahap<br>3. Pelapor LPJ & Realisasi Anggaran Divisi<br>4. Pelaksana Instruksi Disposisi Masuk',
          sod: 'Terkunci hanya pada modul fungsional divisinya. Hanya ruang kerja mandat divisinya yang tampil di sidebar agar UI bersih dan fokus.',
          badgeColor: 'bg-teal-100 text-teal-950 border border-teal-300'
        },
        {
          id: 'anggota_divisi',
          label: 'Anggota Divisi / Da\'i Lapangan',
          category: 'Kader & Pelaksana Lapangan',
          workspaces: '3-4 Ruang Kerja Mandat (Dashboard, Keanggotaan, Maktabah; + Muallaf Care untuk Divisi Dakwah)',
          desc: 'Pelaksana teknis lapangan dan da\'i bersertifikasi (Lisensi Da\'i Tingkat 1, 2, atau 3). Bertugas dalam safari dakwah, dauroh muallaf, kajian masjid, dan pendampingan akidah.',
          approval: '1. Draf Laporan Kegiatan Lapangan<br>2. Pemindaian Presensi QR KTA pada Acara Kajian/Safari Dakwah<br>3. Akses Bank Dalil Mimbar Apologetika',
          sod: 'Dilarang menerbitkan dokumen eksekutif, dilarang mengakses kas yayasan, dan dilarang mengubah status disposisi pimpinan.',
          badgeColor: 'bg-indigo-100 text-indigo-950 border border-indigo-300'
        }
      ];

      html += `
        <div class="p-4 rounded-xl bg-surface-container border border-surface-container-high mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[22px]">verified</span>
              <h3 class="font-display font-bold text-sm text-primary">Matriks Hak Akses & Wewenang 8 Peran RBAC Baku (PRD Bab 2.2)</h3>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Sesuai ART Yayasan APII Pasal 16 & Keputusan Pleno BPH: Struktur wewenang mutlak, pemisahan tugas (SoD), dan isolasi hak akses.</p>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shrink-0">
            8-ROLE RBAC COMPLIANT
          </span>
        </div>

        <div class="flex flex-col gap-3">
          ${rolesData.map((r, idx) => `
            <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-2.5">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-container pb-2">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                    ${idx + 1}
                  </span>
                  <div>
                    <h4 class="font-display font-bold text-sm text-primary leading-tight">${r.label}</h4>
                    <span class="text-[10px] font-mono text-gray-500">Role ID: <code>${r.id}</code> • Kategori: <strong>${r.category}</strong></span>
                  </div>
                </div>
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold font-mono ${r.badgeColor}">${r.id.toUpperCase()}</span>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <span class="font-bold text-gray-700 block mb-1">Ruang Kerja Diizinkan:</span>
                  <div class="p-2.5 rounded-lg bg-surface-container-low border border-surface-container text-gray-700 leading-relaxed font-mono text-[11px]">
                    ${r.workspaces}
                  </div>
                </div>
                <div>
                  <span class="font-bold text-emerald-800 block mb-1">Otoritas Persetujuan (Approval):</span>
                  <div class="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200 text-emerald-950 leading-relaxed text-[11px]">
                    ${r.approval}
                  </div>
                </div>
                <div>
                  <span class="font-bold text-rose-800 block mb-1">Batasan Ketat (Segregation of Duties):</span>
                  <div class="p-2.5 rounded-lg bg-rose-50/60 border border-rose-200 text-rose-950 leading-relaxed text-[11px]">
                    ${r.sod}
                  </div>
                </div>
              </div>

              <div class="text-[11px] text-gray-600 bg-surface-container-low p-2 rounded-lg">
                <strong>Deskripsi Tugas:</strong> ${r.desc}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (currentIamView === 'sod') {
      // Segregation of Duties Matrix
      const sodRules = [
        {
          proses: 'Pencatatan Kas Masuk (BKM) & Donasi',
          berwenang: 'Bendahara Umum / Bendahara DPW',
          terkunci: 'Sekretaris, Ketua Divisi, Pembina, Pengawas',
          dasar: 'PRD Bab 2.2: Otoritas mutlak kas masuk berada di tangan perbendaharaan syar\'i guna mencegah penerbitan kwitansi fiktif.',
          status: 'TERKUNCI KETAT'
        },
        {
          proses: 'Pengajuan & Verifikasi Kas Keluar (BKK)',
          berwenang: 'Pemohon Divisi &rarr; Verifikasi Nota Bendahara (Tahap 1) &rarr; Ketum Approval (Tahap 2)',
          terkunci: 'Sekretaris dilarang mencatat atau mencairkan kas; Bendahara dilarang mencairkan tanpa persetujuan Ketua; Ketua dilarang mencairkan tanpa verifikasi nota Bendahara.',
          dasar: 'PRD Bab 4.3: Protokol Dual-Approval Kas Keluar menjamin setiap pengeluaran telah lolos uji kelayakan nota dan otorisasi eksekutif.',
          status: 'DUAL-APPROVAL AKTIF'
        },
        {
          proses: 'Konseptor & Penerbitan Surat Dinas Keluar',
          berwenang: 'Sekretaris Umum / Sekretaris DPW &rarr; Pengesahan Ketua',
          terkunci: 'Bendahara Umum / DPW, Ketua Divisi, Pembina, Pengawas',
          dasar: 'PRD Bab 4.1: Penjaga gerbang naskah dinas resmi berada di kesekretariatan. Ruang Kerja Persuratan dikunci total dari menu Bendahara.',
          status: 'TERKUNCI KETAT'
        },
        {
          proses: 'Agenda Surat Masuk & Lembar Disposisi',
          berwenang: 'Sekretaris (Registrasi & Draf) &rarr; Ketua (5 Instruksi Baku & Paraf Digital)',
          terkunci: 'Bendahara Umum / DPW',
          dasar: 'PRD Bab 4.2: Alur persuratan masuk tertutup dari perbendaharaan guna menjaga netralitas dan kerahasiaan disposisi pimpinan.',
          status: 'TERKUNCI KETAT'
        },
        {
          proses: 'Verifikasi & Pengesahan KTA Anggota',
          berwenang: 'Sekretaris (Verifikasi Tahap 1 Berkas KTP) &rarr; Ketua (Pengesahan Akhir Tahap 2)',
          terkunci: 'Bendahara Umum / DPW, Seluruh Divisi Kerja',
          dasar: 'PRD Bab 4.5: Penertiban nomor anggota (NIA) dan lisensi da\'i merupakan hak bersama Sekretaris dan Ketua. Kasir/Bendahara dilarang mengintervensi keanggotaan.',
          status: 'TERKUNCI KETAT'
        },
        {
          proses: 'Pemantauan Makro & Audit Independen',
          berwenang: 'Dewan Pembina (Executive) & Dewan Pengawas (Forensic)',
          terkunci: 'Seluruh Pejabat Eksekutif & Lapangan',
          dasar: 'PRD Bab 2.3: Pembina dan Pengawas diisolasi dalam Mode Read-Only permanen tanpa hak merubah transaksi.',
          status: 'READ-ONLY TERKUNCI'
        },
        {
          proses: 'Otoritas Pengesahan Darurat (Deadlock Breaker)',
          berwenang: 'Superadmin Nasional (Hak Prerogatif)',
          terkunci: 'Seluruh Pejabat Lain',
          dasar: 'PRD Bab 2.3.1: Hanya Superadmin yang berwenang mengambil alih dokumen mandek dengan pencatatan WORM SUPERADMIN_OVERRIDE.',
          status: 'HAK PREROGATIF'
        }
      ];

      html += `
        <div class="p-4 rounded-xl bg-surface-container border border-surface-container-high mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[22px]">gavel</span>
              <h3 class="font-display font-bold text-sm text-primary">Matriks Pemisahan Tugas & Batasan Wewenang (Segregation of Duties / SoD)</h3>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Penegakan batas yuridis organisasi: Mencegah sekretaris mencatat kas, mencegah bendahara mengonsep surat masuk, dan mencegah manipulasi sepihak.</p>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
            SOD ENFORCED
          </span>
        </div>

        <div class="overflow-x-auto rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
          <table class="w-full text-left text-xs">
            <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
              <tr>
                <th class="px-4 py-3">Proses Bisnis Kritis</th>
                <th class="px-4 py-3">Pejabat Berwenang (Authorized)</th>
                <th class="px-4 py-3">Pejabat Dilarang / Terkunci (Forbidden)</th>
                <th class="px-4 py-3">Dasar Hukum & Mekanisme Pertahanan</th>
                <th class="px-4 py-3 text-center">Status SoD</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">
              ${sodRules.map(s => `
                <tr class="hover:bg-surface-container-low transition-colors">
                  <td class="px-4 py-3 font-bold text-primary">${s.proses}</td>
                  <td class="px-4 py-3 text-emerald-900 font-semibold">${s.berwenang}</td>
                  <td class="px-4 py-3 text-rose-800 font-semibold">${s.terkunci}</td>
                  <td class="px-4 py-3 text-gray-600 text-[11px] leading-relaxed">${s.dasar}</td>
                  <td class="px-4 py-3 text-center">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap">
                      ${s.status}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <!-- 7 Divisi Kerja Resmi ART Pasal 16 -->
        <div class="p-5 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm mt-3 flex flex-col gap-3">
          <div class="flex items-center justify-between">
            <h4 class="font-display font-bold text-xs text-primary uppercase">7 Divisi Operasional Resmi Sesuai ART Yayasan APII Pasal 16</h4>
            <span class="text-[11px] text-on-surface-variant">Yurisdiksi Program Sektoral</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            ${CONFIG.DIVISIONS.map(d => `
              <div class="p-3 rounded-xl bg-surface-container-low border border-surface-container flex flex-col gap-1.5">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-[20px]" style="color: ${d.color}">${d.icon}</span>
                  <span class="font-bold text-primary text-xs leading-tight">${d.name}</span>
                </div>
                <span class="text-[10px] text-gray-500 font-mono">Kode: <code>${d.code}</code></span>
                <p class="text-[11px] text-gray-600 leading-snug mt-1">${d.tupoksi}</p>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    cIam.innerHTML = html;
  }

  // --- SUBTAB 2: SESI MULTI-DEVICE (SECURITY MONITORING) ---
  function renderSessionsSubTab() {
    const cSessions = document.getElementById('subtab-sessions-content');
    if (!cSessions) return;

    const sessions = State.getSessions();
    const currentAcc = Auth.getCurrentUser();

    let html = `
      <div class="p-4 rounded-xl bg-surface-container border border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[22px]">devices</span>
            <h3 class="font-display font-bold text-sm text-primary">Monitoring Sesi Multi-Device Aktif (${sessions.length} Sesi Terhubung)</h3>
          </div>
          <p class="text-xs text-on-surface-variant mt-0.5">Pantau seluruh perangkat pengurus yang sedang login. Cabut sesi seketika jika terjadi anomali atau pemindahan gawai dinas.</p>
        </div>
        <button type="button" onclick="App.revokeAllOtherSessions()" class="px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow flex items-center gap-1.5 shrink-0 transition-all">
          <span class="material-symbols-outlined text-[16px]">phonelink_erase</span>
          <span>Cabut Semua Sesi Lain</span>
        </button>
      </div>

      <div class="overflow-x-auto rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
        <table class="w-full text-left text-xs">
          <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
            <tr>
              <th class="px-4 py-3">Pengguna & Peran</th>
              <th class="px-4 py-3">Perangkat & Browser</th>
              <th class="px-4 py-3">Alamat IP & Lokasi</th>
              <th class="px-4 py-3">Waktu Login</th>
              <th class="px-4 py-3">Kedaluwarsa Sesi</th>
              <th class="px-4 py-3 text-center">Status</th>
              <th class="px-4 py-3 text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-surface-container">
            ${sessions.map(s => {
              const isMe = currentAcc && (s.username === currentAcc.username);
              return `
                <tr class="hover:bg-surface-container-low transition-colors ${isMe ? 'bg-primary-container/10' : ''}">
                  <td class="px-4 py-3">
                    <span class="font-bold text-primary block">${s.username} ${isMe ? '<span class="text-[10px] text-emerald-800 font-bold px-1.5 py-0.2 bg-emerald-100 rounded ml-1">(Sesi Ini)</span>' : ''}</span>
                    <span class="text-[10px] text-on-surface-variant font-mono">Token: ${s.token.substring(0, 16)}...</span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-[16px] text-gray-600">${s.device.toLowerCase().includes('mobile') || s.device.toLowerCase().includes('safari') ? 'smartphone' : 'laptop'}</span>
                      <span class="font-medium text-gray-800">${s.device}</span>
                    </div>
                  </td>
                  <td class="px-4 py-3 font-mono text-gray-600 tabular-nums">${s.ipAddress || s.ip || '-'}</td>
                  <td class="px-4 py-3 text-gray-600 tabular-nums">${App.util.formatTanggalDisplay(s.loginAt || s.loginTime)}</td>
                  <td class="px-4 py-3 text-gray-600 tabular-nums">${App.util.formatTanggalDisplay(s.expiresAt || s.expiryTime)}</td>
                  <td class="px-4 py-3 text-center">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      ${s.status || 'AKTIF'}
                    </span>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <button type="button" onclick="App.revokeSession('${s.token}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-all">
                      Cabut Sesi
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
    cSessions.innerHTML = html;
  }

  // --- SUBTAB 3: DEADLOCK BREAKER (HAK PREROGATIF SUPERADMIN) ---
  function renderDeadlockBreakerSubTab() {
    const cDeadlock = document.getElementById('subtab-deadlock-content');
    if (!cDeadlock) return;

    const queue = State.getDeadlockQueue();

    let html = `
      <div class="p-4 rounded-xl bg-amber-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2 shadow-sm">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-full bg-amber-800 text-amber-300 flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[24px]">gavel</span>
          </div>
          <div>
            <h3 class="font-display font-bold text-sm leading-tight">Deadlock Breaker - Otoritas Pengesahan Darurat Nasional</h3>
            <p class="text-xs text-amber-200 mt-0.5">Sesuai PRD Bab 2.3.1 & Panduan Eksekutif Bab 4.D.8: Hak prerogatif Superadmin memutus kebuntuan operasional apabila pejabat terkait berhalangan tetap, mangkir, atau terdapat kebutuhan kedaruratan hukum organisasi.</p>
          </div>
        </div>
        <div class="px-3 py-1.5 rounded-xl bg-amber-800/80 border border-amber-700 text-xs font-mono font-bold shrink-0 text-center">
          ${queue.length} Dokumen Menanti
        </div>
      </div>
    `;

    if (queue.length === 0) {
      html += `
        <div class="p-8 rounded-2xl border border-surface-container bg-surface-container-lowest text-center flex flex-col items-center justify-center gap-2">
          <span class="material-symbols-outlined text-emerald-600 text-[48px]">check_circle</span>
          <h4 class="font-display font-bold text-base text-primary">Tata Kelola Nasional Berjalan Lancar</h4>
          <p class="text-xs text-on-surface-variant max-w-md">Tidak ada dokumen birokrasi, naskah dinas, pencairan kas, atau KTA yang mengalami kebuntuan atau terlambat ditandatangani.</p>
        </div>
      `;
    } else {
      html += `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${queue.map(item => {
            let badgeColor = 'bg-primary-container text-white';
            if (item.type === 'kas') badgeColor = 'bg-emerald-800 text-white';
            else if (item.type === 'kta') badgeColor = 'bg-blue-800 text-white';
            else if (item.type === 'disposisi') badgeColor = 'bg-indigo-800 text-white';

            return `
              <div class="p-4 rounded-xl bg-surface-container-lowest border border-amber-200 hover:border-amber-400 shadow-sm flex flex-col justify-between gap-3 transition-all">
                <div class="flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badgeColor}">${item.typeLabel.toUpperCase()}</span>
                    <span class="text-[10px] text-gray-500 font-mono">${App.util.formatTanggalDisplay(item.tanggal)}</span>
                  </div>
                  <div>
                    <span class="text-[11px] font-mono font-bold text-gray-700 block">${item.nomor}</span>
                    <h4 class="font-bold text-sm text-primary mt-0.5 leading-snug">${item.perihal}</h4>
                  </div>
                  <div class="text-xs text-on-surface-variant">
                    <span>Pemohon/Pihak: <strong>${item.pemohon}</strong></span>
                    <span class="mx-1">•</span>
                    <span>Wilayah: <strong>${item.wilayah}</strong></span>
                  </div>
                  <div class="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                    <span class="material-symbols-outlined text-[16px] text-amber-700 shrink-0">hourglass_top</span>
                    <span>Hambatan: <strong>${item.stuckReason}</strong></span>
                  </div>
                </div>

                <div class="pt-2 border-t border-surface-container flex items-center justify-end">
                  <button type="button" onclick="App.openDeadlockBreakerModal('${item.type}', '${item.id}')" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-900 hover:bg-amber-950 text-white font-bold text-xs shadow flex items-center justify-center gap-1.5 transition-all">
                    <span class="material-symbols-outlined text-[16px]">gavel</span>
                    <span>Ambil Alih & Sahkan (Deadlock Breaker)</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    cDeadlock.innerHTML = html;
  }

  // --- SUBTAB 4: MASTER PENGATURAN YAYASAN & KOP SURAT A4 ---
  function switchSettingsScope(scope) {
    currentSettingsScope = scope;
    renderSettingsSubTab();
  }

  function handleImageFileUpload(fileInput, targetUrlInputId, callback) {
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) return;
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;
      const img = new Image();
      img.onload = () => {
        const maxDim = 500;
        let w = img.width;
        let h = img.height;
        let finalDataUrl = rawDataUrl;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          finalDataUrl = canvas.toDataURL('image/png', 0.9);
        }
        const targetInput = document.getElementById(targetUrlInputId);
        if (targetInput) targetInput.value = finalDataUrl;
        if (typeof callback === 'function') callback(finalDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  }

  function updateUploadThumbnail(target, url) {
    const container = document.getElementById(`preview-${target}-container`);
    if (!container) return;
    const fileInputId = target === 'stempel' ? 'upload-stempel-file' : (target === 'ketua' ? 'upload-ketua-ttd' : 'upload-sek-ttd');
    const targetUrlInputId = target === 'stempel' ? 'settings-stempel-url' : (target === 'ketua' ? 'settings-ketua-ttd-url' : 'settings-sek-ttd-url');
    const label = target === 'stempel' ? 'File stempel ormas aktif dipasang pada naskah' : `File TTD ${target === 'ketua' ? 'Ketua' : 'Sekretaris'} terpasang aktif`;
    const imgClass = target === 'stempel' ? 'w-12 h-12' : 'h-10 max-w-[140px]';

    if (url) {
      container.innerHTML = `
        <div class="flex items-center gap-3">
          <label class="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
            <span class="material-symbols-outlined text-[16px]">upload_file</span>
            <span>Ganti File ${target.toUpperCase()}</span>
            <input type="file" id="${fileInputId}" accept="image/*" class="hidden">
          </label>
          <button type="button" onclick="App.clearUploadedImage('${target}')" class="px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
            <span class="material-symbols-outlined text-[15px]">delete</span>
            <span>Hapus File</span>
          </button>
        </div>
        <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
          <img src="${url}" alt="Preview" class="${imgClass} object-contain border border-dashed border-gray-300 p-1 rounded bg-white">
          <span class="text-[11px] text-gray-600 font-mono">${label}</span>
        </div>
      `;
    } else {
      const hint = target === 'stempel' ? 'Disarankan menggunakan file stempel berformat PNG transparan.' : 'Format disarankan: PNG transparan.';
      container.innerHTML = `
        <div class="flex items-center gap-3">
          <label class="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
            <span class="material-symbols-outlined text-[16px]">upload_file</span>
            <span>Pilih File ${target === 'stempel' ? 'Stempel Resmi (PNG)' : (target === 'ketua' ? 'TTD Ketua' : 'TTD Sekretaris')}</span>
            <input type="file" id="${fileInputId}" accept="image/*" class="hidden">
          </label>
        </div>
        <span class="text-[10px] text-gray-500 italic">${hint}</span>
      `;
    }

    const newFileInput = container.querySelector('input[type="file"]');
    if (newFileInput) {
      newFileInput.addEventListener('change', (e) => {
        handleImageFileUpload(e.target, targetUrlInputId, (newUrl) => {
          updateUploadThumbnail(target, newUrl);
          syncSettingsPreview();
        });
      });
    }
  }

  function clearUploadedImage(target) {
    if (target === 'ketua') {
      const inputUrl = document.getElementById('settings-ketua-ttd-url');
      if (inputUrl) inputUrl.value = '';
      updateUploadThumbnail('ketua', '');
    } else if (target === 'sekretaris') {
      const inputUrl = document.getElementById('settings-sek-ttd-url');
      if (inputUrl) inputUrl.value = '';
      updateUploadThumbnail('sekretaris', '');
    } else if (target === 'stempel') {
      const inputUrl = document.getElementById('settings-stempel-url');
      if (inputUrl) inputUrl.value = '';
      updateUploadThumbnail('stempel', '');
    }
    syncSettingsPreview();
  }

  function toggleTtdUploadView(role) {
    if (role === 'ketua') {
      const mode = document.getElementById('settings-ketua-ttd-mode')?.value;
      const isUpload = mode === 'upload';
      document.getElementById('wrap-ketua-spesimen')?.classList.toggle('hidden', isUpload);
      document.getElementById('wrap-ketua-upload-size')?.classList.toggle('hidden', !isUpload);
      document.getElementById('wrap-ketua-upload-box')?.classList.toggle('hidden', !isUpload);
    } else if (role === 'sekretaris') {
      const mode = document.getElementById('settings-sek-ttd-mode')?.value;
      const isUpload = mode === 'upload';
      document.getElementById('wrap-sek-upload-size')?.classList.toggle('hidden', !isUpload);
      document.getElementById('wrap-sek-upload-box')?.classList.toggle('hidden', !isUpload);
    }
    syncSettingsPreview();
  }

  function toggleStempelUploadView() {
    const mode = document.getElementById('settings-stempel-mode')?.value;
    const isUpload = mode === 'upload';
    document.getElementById('wrap-stempel-upload-box')?.classList.toggle('hidden', !isUpload);
    document.getElementById('wrap-stempel-vektor-box')?.classList.toggle('hidden', isUpload);
    syncSettingsPreview();
  }

  function syncSettingsPreview() {
    const previewContainer = document.getElementById('settings-live-a4-preview');
    if (!previewContainer) return;

    const activeScope = currentSettingsScope || 'DPP_PUSAT';

    const override = {
      // Pimpinan & TTD
      ketuaNama: document.getElementById('settings-ketum')?.value.trim(),
      ketuaUmum: document.getElementById('settings-ketum')?.value.trim(),
      ketuaJabatan: document.getElementById('settings-ketua-jabatan')?.value.trim(),
      ketuaNia: document.getElementById('settings-ketua-nia')?.value.trim(),
      ketuaTtdMode: document.getElementById('settings-ketua-ttd-mode')?.value || 'spesimen',
      ketuaTtdUrl: document.getElementById('settings-ketua-ttd-url')?.value.trim() || '',
      ketuaTtdSize: Number(document.getElementById('settings-ketua-ttd-size')?.value) || 64,

      sekretarisNama: document.getElementById('settings-sekjen')?.value.trim(),
      sekretarisJenderal: document.getElementById('settings-sekjen')?.value.trim(),
      sekretarisJabatan: document.getElementById('settings-sek-jabatan')?.value.trim(),
      sekretarisNia: document.getElementById('settings-sek-nia')?.value.trim(),
      sekretarisTtdMode: document.getElementById('settings-sek-ttd-mode')?.value || 'spesimen',
      sekretarisTtdUrl: document.getElementById('settings-sek-ttd-url')?.value.trim() || '',
      sekretarisTtdSize: Number(document.getElementById('settings-sek-ttd-size')?.value) || 64,

      bendaharaUmum: document.getElementById('settings-bendum')?.value.trim(),
      // Logo Layout
      logoLayout: document.getElementById('settings-logo-layout')?.value,
      logoSize: Number(document.getElementById('settings-logo-size')?.value) || 76,
      logoUrl: document.getElementById('settings-logo-url')?.value.trim(),
      logoSecondaryUrl: document.getElementById('settings-logo-secondary-url')?.value.trim(),
      // KOP Text & Divider
      kopBaris1: document.getElementById('settings-kop1')?.value.trim(),
      kopBaris2: document.getElementById('settings-kop2')?.value.trim(),
      kopBaris3: document.getElementById('settings-kop3')?.value.trim(),
      kopAlamat: document.getElementById('settings-alamat')?.value.trim(),
      kopTelepon: document.getElementById('settings-telepon')?.value.trim(),
      kopEmail: document.getElementById('settings-email')?.value.trim(),
      kopWebsite: document.getElementById('settings-website')?.value.trim(),
      kopDivider: document.getElementById('settings-kop-divider')?.value,
      // Tipografi & Dokumen
      fontFamily: document.getElementById('settings-font-family')?.value,
      fontSize: document.getElementById('settings-font-size')?.value,
      lineSpacing: document.getElementById('settings-line-spacing')?.value,
      kotaSurat: document.getElementById('settings-kota-surat')?.value.trim(),
      showBismillah: document.getElementById('settings-show-bismillah')?.checked !== false,
      showHijriDate: document.getElementById('settings-show-hijri')?.checked !== false,
      // TTD & Stempel
      modelTtd: document.getElementById('settings-model-ttd')?.value,
      spesimenTtdType: document.getElementById('settings-spesimen-ttd')?.value,
      stempelAktif: document.getElementById('settings-stempel-aktif')?.checked !== false,
      stempelMode: document.getElementById('settings-stempel-mode')?.value || 'vektor',
      stempelUrl: document.getElementById('settings-stempel-url')?.value.trim() || '',
      stempelSize: Number(document.getElementById('settings-stempel-size')?.value) || 112,
      stempelOpacity: Number(document.getElementById('settings-stempel-opacity')?.value) || 85,
      stempelTeksLuar: document.getElementById('settings-stempel-teks-luar')?.value.trim(),
      stempelTeksDalam: document.getElementById('settings-stempel-teks-dalam')?.value.trim(),
      stempelWarna: document.getElementById('settings-stempel-warna')?.value,
      stempelPosisi: document.getElementById('settings-stempel-posisi')?.value,
      stempelOffsetX: Number(document.getElementById('settings-stempel-offset-x')?.value) || -24,
      stempelOffsetY: Number(document.getElementById('settings-stempel-offset-y')?.value) || 8,
      stempelRotasi: Number(document.getElementById('settings-stempel-rotasi')?.value) || -12
    };

    const dummyData = {
      nomorSurat: activeScope === 'DPP_PUSAT' ? '018/SM-DPP-APII/XI/2026' : `008/SM-${activeScope}/XI/2026`,
      lampiran: '1 Berkas Ketetapan',
      perihal: 'Instruksi Standardisasi Format Naskah Dinas & KOP Terpadu',
      tujuan: 'Seluruh Pimpinan Wilayah (DPW) & Divisi Kerja APII',
      isiSurat: 'Dewan Pengurus menetapkan standardisasi tata letak logo, KOP dinas, tipografi naskah, dan stempel digital basah sebagai pedoman resmi persuratan dalam mewujudkan tertib administrasi dakwah berkeadaban se-Indonesia.'
    };

    previewContainer.innerHTML = A4Lib.buildA4DocumentHtml(dummyData, activeScope, override);
  }

  function resetSettingsToDefault(scope) {
    const targetScope = scope || currentSettingsScope || 'DPP_PUSAT';
    App.openConfirmDialog(
      'Reset Layout & KOP Surat',
      `Apakah Anda yakin ingin mengatur ulang layout dan KOP untuk ${targetScope} ke konfigurasi standar default?`,
      () => {
        const defaultBase = (targetScope === 'DPP_PUSAT') ? {
          scope: 'DPP_PUSAT',
          scopeLabel: 'DPP Pusat (Nasional)',
          level: 'DPP',
          logoUrl: './logo_apii.png',
          logoSecondaryUrl: './logo_apii.png',
          logoLayout: 'left',
          logoSize: 76,
          kopBaris1: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)',
          kopBaris2: 'DEWAN PENGURUS PUSAT',
          kopBaris3: 'SK KEMENKUMHAM RI NO. AHU-0014970.AH.01.04.TAHUN 2023',
          kopAlamat: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450',
          kopTelepon: '+62 813-5857-5678',
          kopEmail: 'sekretariat@apologetislamindonesia.or.id',
          kopWebsite: 'https://apologetislamindonesia.or.id',
          kopDivider: 'double_black',
          fontFamily: 'times',
          fontSize: '12pt',
          lineSpacing: '1.25',
          showBismillah: true,
          showHijriDate: true,
          kotaSurat: 'Jakarta',
          modelTtd: 'dual',
          ketuaUmum: 'Ust. H. Ahmad Fauzi, Lc., M.A.',
          ketuaNama: 'Ust. H. Ahmad Fauzi, Lc., M.A.',
          ketuaJabatan: 'Ketua Umum DPP',
          ketuaNia: 'APII-PUSAT-2026-00001',
          ketuaTtdMode: 'spesimen',
          ketuaTtdUrl: '',
          ketuaTtdSize: 64,
          sekretarisJenderal: 'Ust. M. Ridwan, S.Pd.I.',
          sekretarisNama: 'Ust. M. Ridwan, S.Pd.I.',
          sekretarisJabatan: 'Sekretaris Umum DPP',
          sekretarisNia: 'APII-PUSAT-2026-00002',
          sekretarisTtdMode: 'spesimen',
          sekretarisTtdUrl: '',
          sekretarisTtdSize: 64,
          bendaharaUmum: 'H. Syamsuddin, S.E.',
          spesimenTtdType: 'digital_paraf',
          stempelAktif: true,
          stempelMode: 'vektor',
          stempelUrl: '',
          stempelSize: 112,
          stempelOpacity: 85,
          stempelTeksLuar: 'YAYASAN APOLOGET ISLAM INDONESIA',
          stempelTeksDalam: 'DEWAN PENGURUS PUSAT',
          stempelWarna: '#065f46',
          stempelPosisi: 'overlap_left',
          stempelOffsetX: -24,
          stempelOffsetY: 8,
          stempelRotasi: -12,
          plafonKasTunai: 2000000
        } : {
          scope: targetScope,
          scopeLabel: targetScope,
          level: 'DPW',
          logoUrl: './logo_apii.png',
          logoSecondaryUrl: './logo_apii.png',
          logoLayout: 'left',
          logoSize: 76,
          kopBaris1: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)',
          kopBaris2: `DEWAN PENGURUS WILAYAH (${targetScope})`,
          kopBaris3: `WILAYAH KERJA PERWAKILAN REGIONAL ${targetScope}`,
          kopAlamat: 'Graha Dakwah DPW Regional APII',
          kopTelepon: '+62 812-3456-7891',
          kopEmail: `dpw.${targetScope.toLowerCase()}@apologetislamindonesia.or.id`,
          kopWebsite: 'https://apologetislamindonesia.or.id',
          kopDivider: 'double_black',
          fontFamily: 'times',
          fontSize: '12pt',
          lineSpacing: '1.25',
          showBismillah: true,
          showHijriDate: true,
          kotaSurat: 'Kedudukan Wilayah',
          modelTtd: 'dual',
          ketuaUmum: 'Ketua DPW APII',
          ketuaNama: 'Ketua DPW APII',
          ketuaJabatan: `Ketua ${targetScope}`,
          ketuaNia: `APII-${targetScope}-2026-00001`,
          ketuaTtdMode: 'spesimen',
          ketuaTtdUrl: '',
          ketuaTtdSize: 64,
          sekretarisJenderal: 'Sekretaris DPW APII',
          sekretarisNama: 'Sekretaris DPW APII',
          sekretarisJabatan: `Sekretaris ${targetScope}`,
          sekretarisNia: `APII-${targetScope}-2026-00002`,
          sekretarisTtdMode: 'spesimen',
          sekretarisTtdUrl: '',
          sekretarisTtdSize: 64,
          bendaharaUmum: 'Bendahara DPW APII',
          spesimenTtdType: 'digital_paraf',
          stempelAktif: true,
          stempelMode: 'vektor',
          stempelUrl: '',
          stempelSize: 112,
          stempelOpacity: 85,
          stempelTeksLuar: 'YAYASAN APOLOGET ISLAM INDONESIA',
          stempelTeksDalam: targetScope,
          stempelWarna: '#1e3a8a',
          stempelPosisi: 'overlap_left',
          stempelOffsetX: -24,
          stempelOffsetY: 8,
          stempelRotasi: -10,
          plafonKasTunai: 1500000
        };

        const curUser = Auth.getCurrentUser();
        State.updateSettings(defaultBase, curUser?.fullName || 'Superadmin Nasional', targetScope);
        App.showToast(`Pengaturan layout & KOP untuk ${targetScope} berhasil diatur ulang ke standar default!`);
        renderSettingsSubTab();
      }
    );
  }

  function renderSettingsSubTab() {
    const cSettings = document.getElementById('subtab-settings-content');
    if (!cSettings) return;

    const db = State.getDb();
    const activeScope = currentSettingsScope || db.settings?.activeSettingsScope || 'DPP_PUSAT';
    const s = State.getTenantSettings(activeScope);
    const audits = State.getSettingsAudit();

    // Dapatkan daftar seluruh federasi wilayah (DPP & seluruh DPW)
    const wilayahList = db.wilayah || [];
    const scopes = [
      { code: 'DPP_PUSAT', label: 'DPP Pusat (Nasional)', level: 'DPP' }
    ];
    wilayahList.forEach(w => {
      if (w.code !== 'DPP_PUSAT' && !scopes.some(sc => sc.code === w.code)) {
        scopes.push({ code: w.code, label: w.name, level: 'DPW' });
      }
    });

    let html = `
      <div class="flex flex-col gap-5">
        <!-- Scope Switcher Header -->
        <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[20px]">tune</span>
              <h3 class="font-display font-bold text-sm text-primary">Master Tata Letak Logo, KOP, Tipografi & Stempel Resmi</h3>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Pilih tingkat pimpinan untuk menyesuaikan layout naskah, KOP surat resmi A4, stempel digital, dan tanda tangan independen.</p>
          </div>
          
          <div class="flex items-center gap-2">
            <button type="button" onclick="App.resetSettingsToDefault('${activeScope}')" class="px-3 py-1.5 rounded-xl border border-surface-container-high text-xs font-semibold hover:bg-surface-container text-gray-700 flex items-center gap-1 transition-all">
              <span class="material-symbols-outlined text-[15px]">restart_alt</span>
              <span>Reset Standar</span>
            </button>
            <button type="button" onclick="App.saveMasterSettings()" class="px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 transition-all">
              <span class="material-symbols-outlined text-[16px]">save</span>
              <span>Simpan Perubahan (${activeScope})</span>
            </button>
          </div>
        </div>

        <!-- Scope Tabs Selector -->
        <div class="flex items-center gap-2 overflow-x-auto pb-1">
          ${scopes.map(sc => {
            const isActive = sc.code === activeScope;
            return `
              <button type="button" onclick="App.switchSettingsScope('${sc.code}')" class="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${isActive ? 'bg-primary text-white shadow-sm ring-2 ring-primary/30' : 'bg-surface-container-lowest border border-surface-container hover:bg-surface-container text-on-surface'}">
                <span class="material-symbols-outlined text-[16px]">${sc.level === 'DPP' ? 'account_balance' : 'domain'}</span>
                <span>${sc.label}</span>
                <span class="text-[10px] font-mono px-1.5 py-0.2 rounded ${isActive ? 'bg-white/20 text-white' : 'bg-surface-container-high text-gray-600'}">${sc.code}</span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- Main Form & Live Preview Grid -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <!-- Left: 5 Configuration Sections Form (7 cols) -->
          <form id="form-master-settings" onsubmit="event.preventDefault(); App.saveMasterSettings();" class="xl:col-span-7 flex flex-col gap-4">
            
            <!-- SECTION 1: IDENTITAS & PIMPINAN WILAYAH / PUSAT -->
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <div class="flex items-center gap-2 border-b border-surface-container pb-2">
                <span class="material-symbols-outlined text-primary text-[18px]">badge</span>
                <h4 class="font-display font-bold text-xs text-primary uppercase">1. Pimpinan Penandatangan & Batas Kas (${activeScope})</h4>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Ketua & Gelar *</label>
                  <input type="text" id="settings-ketum" required value="${s.ketuaNama || s.ketuaUmum || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Jabatan Ketua *</label>
                  <input type="text" id="settings-ketua-jabatan" required value="${s.ketuaJabatan || (activeScope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW')}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nomor Induk Anggota (NIA) *</label>
                  <input type="text" id="settings-ketua-nia" required value="${s.ketuaNia || (activeScope === 'DPP_PUSAT' ? 'APII-PUSAT-2026-00001' : `APII-${activeScope}-2026-00001`)}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-surface-container">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Sekretaris & Gelar *</label>
                  <input type="text" id="settings-sekjen" required value="${s.sekretarisNama || s.sekretarisJenderal || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Jabatan Sekretaris *</label>
                  <input type="text" id="settings-sek-jabatan" required value="${s.sekretarisJabatan || (activeScope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW')}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">NIA Sekretaris *</label>
                  <input type="text" id="settings-sek-nia" required value="${s.sekretarisNia || (activeScope === 'DPP_PUSAT' ? 'APII-PUSAT-2026-00002' : `APII-${activeScope}-2026-00002`)}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-surface-container">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Bendahara *</label>
                  <input type="text" id="settings-bendum" required value="${s.bendaharaUmum || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Batas Plafon Kas Tunai (Cash Buffer) *</label>
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-bold text-gray-500">Rp</span>
                    <input type="number" id="settings-plafon-kas" required min="100000" step="100000" value="${s.plafonKasTunai || 2000000}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono font-bold focus:ring-1 focus:ring-primary focus:outline-none">
                  </div>
                </div>
              </div>
            </div>

            <!-- SECTION 2: LOGO LAYOUT & DIMENSI -->
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <div class="flex items-center gap-2 border-b border-surface-container pb-2">
                <span class="material-symbols-outlined text-primary text-[18px]">photo_size_select_actual</span>
                <h4 class="font-display font-bold text-xs text-primary uppercase">2. Tata Letak Logo & Dimensi Header KOP</h4>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Tata Letak (Layout) Logo *</label>
                  <select id="settings-logo-layout" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                    <option value="left" ${s.logoLayout === 'left' ? 'selected' : ''}>Standar Kiri (Logo di sebelah kiri teks KOP)</option>
                    <option value="center" ${s.logoLayout === 'center' ? 'selected' : ''}>Tengah / Piagam Formal (Logo di atas teks KOP)</option>
                    <option value="dual" ${s.logoLayout === 'dual' ? 'selected' : ''}>Sayap Kiri & Kanan (Dual Logo mengapit KOP)</option>
                    <option value="right" ${s.logoLayout === 'right' ? 'selected' : ''}>Kanan (Logo di sebelah kanan teks KOP)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran Logo: <span id="lbl-logo-size" class="text-primary font-mono font-bold">${s.logoSize || 76}px</span></label>
                  <input type="range" id="settings-logo-size" min="60" max="105" step="2" value="${s.logoSize || 76}" oninput="document.getElementById('lbl-logo-size').textContent = this.value + 'px'" class="w-full mt-2 accent-primary">
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-surface-container">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">URL Logo Utama *</label>
                  <input type="text" id="settings-logo-url" required value="${s.logoUrl || './logo_apii.png'}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">URL Logo Sekunder (Khusus Mode Dual/Sayap)</label>
                  <input type="text" id="settings-logo-secondary-url" value="${s.logoSecondaryUrl || './logo_apii.png'}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
              </div>
            </div>

            <!-- SECTION 3: TEKS KOP SURAT & DIVIDER -->
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <div class="flex items-center gap-2 border-b border-surface-container pb-2">
                <span class="material-symbols-outlined text-primary text-[18px]">newspaper</span>
                <h4 class="font-display font-bold text-xs text-primary uppercase">3. Teks KOP Surat & Garis Pemisah (Divider)</h4>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 1 (Nama Yayasan) *</label>
                  <input type="text" id="settings-kop1" required value="${s.kopBaris1 || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 2 (Tingkat Pimpinan / Wilayah) *</label>
                  <input type="text" id="settings-kop2" required value="${s.kopBaris2 || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 3 (SK Kemenkumham / Wilayah Kerja) *</label>
                <input type="text" id="settings-kop3" required value="${s.kopBaris3 || s.kopAhu || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
              </div>

              <div>
                <label class="block text-[11px] font-bold text-on-surface mb-1">Alamat Lengkap Sekretariat KOP *</label>
                <input type="text" id="settings-alamat" required value="${s.kopAlamat || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs focus:ring-1 focus:ring-primary focus:outline-none">
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Telepon / WhatsApp KOP *</label>
                  <input type="text" id="settings-telepon" required value="${s.kopTelepon || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Email Resmi KOP *</label>
                  <input type="email" id="settings-email" required value="${s.kopEmail || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Website Resmi</label>
                  <input type="text" id="settings-website" value="${s.kopWebsite || ''}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
              </div>

              <div class="pt-2 border-t border-surface-container">
                <label class="block text-[11px] font-bold text-on-surface mb-1">Gaya Garis Pemisah KOP (Divider) *</label>
                <select id="settings-kop-divider" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                  <option value="double_black" ${s.kopDivider === 'double_black' ? 'selected' : ''}>Garis Ganda Hitam (Standar Resmi Nasional)</option>
                  <option value="single_emerald" ${s.kopDivider === 'single_emerald' ? 'selected' : ''}>Garis Tunggal Tebal Emerald APII</option>
                  <option value="classic_gold" ${s.kopDivider === 'classic_gold' ? 'selected' : ''}>Garis Ganda Klasik Emas Dinasti</option>
                  <option value="thick_simple" ${s.kopDivider === 'thick_simple' ? 'selected' : ''}>Garis Tunggal Tebal Hitam Minimalis</option>
                </select>
              </div>
            </div>

            <!-- SECTION 4: TIPOGRAFI NASKAH & FORMAT DOKUMEN -->
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <div class="flex items-center gap-2 border-b border-surface-container pb-2">
                <span class="material-symbols-outlined text-primary text-[18px]">format_shapes</span>
                <h4 class="font-display font-bold text-xs text-primary uppercase">4. Tipografi Naskah & Format Dokumen</h4>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Jenis Huruf (Font Family) *</label>
                  <select id="settings-font-family" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                    <option value="times" ${s.fontFamily === 'times' ? 'selected' : ''}>Times New Roman (Formal Dinamis)</option>
                    <option value="arial" ${s.fontFamily === 'arial' ? 'selected' : ''}>Arial Clean (Modern Sans)</option>
                    <option value="calibri" ${s.fontFamily === 'calibri' ? 'selected' : ''}>Calibri Office (Elegan)</option>
                    <option value="amiri" ${s.fontFamily === 'amiri' ? 'selected' : ''}>Naskh / Amiri Tradisional (Nuansa Pesantren)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran Font Naskah *</label>
                  <select id="settings-font-size" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                    <option value="12pt" ${s.fontSize === '12pt' ? 'selected' : ''}>12 pt (Standar Naskah Dinas Resmi)</option>
                    <option value="11pt" ${s.fontSize === '11pt' ? 'selected' : ''}>11 pt (Kompak & Padat)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Kerapatan Baris (Line Spacing) *</label>
                  <select id="settings-line-spacing" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                    <option value="1.25" ${s.lineSpacing === '1.25' ? 'selected' : ''}>1.25 (Standar Tata Naskah)</option>
                    <option value="1.15" ${s.lineSpacing === '1.15' ? 'selected' : ''}>1.15 (Rapat)</option>
                    <option value="1.5" ${s.lineSpacing === '1.5' ? 'selected' : ''}>1.5 (Renggang & Lega)</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-surface-container items-center">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Kota Penandatanganan *</label>
                  <input type="text" id="settings-kota-surat" required value="${s.kotaSurat || 'Jakarta'}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                </div>
                <div class="flex items-center gap-2 pt-3">
                  <input type="checkbox" id="settings-show-bismillah" ${s.showBismillah !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary focus:ring-primary">
                  <label for="settings-show-bismillah" class="text-xs font-semibold text-on-surface">Tampilkan Basmalah Arab</label>
                </div>
                <div class="flex items-center gap-2 pt-3">
                  <input type="checkbox" id="settings-show-hijri" ${s.showHijriDate !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary focus:ring-primary">
                  <label for="settings-show-hijri" class="text-xs font-semibold text-on-surface">Tampilkan Tanggal Hijriah</label>
                </div>
              </div>
            </div>

            <!-- SECTION 5: TANDA TANGAN & STEMPEL DIGITAL BASAH -->
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-4">
              <div class="flex items-center gap-2 border-b border-surface-container pb-2">
                <span class="material-symbols-outlined text-primary text-[18px]">approval_delegation</span>
                <h4 class="font-display font-bold text-xs text-primary uppercase">5. Format Tanda Tangan & Stempel Digital Basah (${activeScope})</h4>
              </div>

              <div>
                <label class="block text-[11px] font-bold text-on-surface mb-1">Model Naskah Tanda Tangan *</label>
                <select id="settings-model-ttd" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                  <option value="dual" ${s.modelTtd !== 'single' ? 'selected' : ''}>2 Kolom: Ketua & Sekretaris (Standar Resmi Dinasti / Musyawarah)</option>
                  <option value="single" ${s.modelTtd === 'single' ? 'selected' : ''}>1 Kolom: Ketua Saja (Mandat Tunggal / Piagam Khusus)</option>
                </select>
              </div>

              <!-- SUB-SEKSI 5.1: TANDA TANGAN KETUA (UPLOAD VS SPESIMEN) -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-primary text-[16px]">draw</span>
                    <h5 class="font-bold text-xs text-primary">Tanda Tangan Ketua (${s.ketuaNama || 'Ketua'})</h5>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-gray-700">Ketua Umum / Wilayah</span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Sumber / Tipe Tanda Tangan *</label>
                    <select id="settings-ketua-ttd-mode" onchange="App.toggleTtdUploadView('ketua')" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                      <option value="spesimen" ${s.ketuaTtdMode !== 'upload' ? 'selected' : ''}>Spesimen TTE Digital Otomatis</option>
                      <option value="upload" ${s.ketuaTtdMode === 'upload' ? 'selected' : ''}>Unggah File Gambar TTD (PNG Transparan / Scan)</option>
                    </select>
                  </div>

                  <div id="wrap-ketua-spesimen" class="${s.ketuaTtdMode === 'upload' ? 'hidden' : ''}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Gaya Spesimen Digital *</label>
                    <select id="settings-spesimen-ttd" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                      <option value="digital_paraf" ${s.spesimenTtdType === 'digital_paraf' ? 'selected' : ''}>Paraf Digital Kaligrafi</option>
                      <option value="qr_tte" ${s.spesimenTtdType === 'qr_tte' ? 'selected' : ''}>Barcode QR TTE Terverifikasi</option>
                      <option value="kombinasi" ${s.spesimenTtdType === 'kombinasi' ? 'selected' : ''}>Kombinasi TTD & Badge Verifikasi</option>
                    </select>
                  </div>

                  <div id="wrap-ketua-upload-size" class="${s.ketuaTtdMode === 'upload' ? '' : 'hidden'}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Tinggi Gambar TTD: <span id="lbl-ketua-ttd-size" class="text-primary font-mono font-bold">${s.ketuaTtdSize || 64}px</span></label>
                    <input type="range" id="settings-ketua-ttd-size" min="36" max="120" step="2" value="${s.ketuaTtdSize || 64}" oninput="document.getElementById('lbl-ketua-ttd-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>

                <!-- Upload Box Ketua -->
                <div id="wrap-ketua-upload-box" class="pt-2 border-t border-surface-container ${s.ketuaTtdMode === 'upload' ? '' : 'hidden'} flex flex-col gap-2">
                  <input type="hidden" id="settings-ketua-ttd-url" value="${s.ketuaTtdUrl || ''}">
                  <div id="preview-ketua-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.ketuaTtdUrl ? 'Ganti File KETUA' : 'Pilih File TTD Ketua'}</span>
                        <input type="file" id="upload-ketua-ttd" accept="image/*" class="hidden">
                      </label>
                      ${s.ketuaTtdUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('ketua')" class="px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${s.ketuaTtdUrl ? `
                      <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
                        <img src="${s.ketuaTtdUrl}" alt="Preview TTD Ketua" class="h-10 max-w-[140px] object-contain border border-dashed border-gray-300 p-1 rounded bg-white">
                        <span class="text-[11px] text-gray-600 font-mono">File TTD Ketua terpasang aktif</span>
                      </div>
                    ` : '<span class="text-[10px] text-gray-500 italic">Format disarankan: PNG transparan (latar belakang bening).</span>'}
                  </div>
                </div>
              </div>

              <!-- SUB-SEKSI 5.2: TANDA TANGAN SEKRETARIS (UPLOAD VS SPESIMEN) -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-primary text-[16px]">draw</span>
                    <h5 class="font-bold text-xs text-primary">Tanda Tangan Sekretaris (${s.sekretarisNama || 'Sekretaris'})</h5>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-gray-700">Sekretaris Jenderal / DPW</span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Sumber / Tipe Tanda Tangan *</label>
                    <select id="settings-sek-ttd-mode" onchange="App.toggleTtdUploadView('sekretaris')" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                      <option value="spesimen" ${s.sekretarisTtdMode !== 'upload' ? 'selected' : ''}>Spesimen TTE Digital Otomatis</option>
                      <option value="upload" ${s.sekretarisTtdMode === 'upload' ? 'selected' : ''}>Unggah File Gambar TTD (PNG Transparan / Scan)</option>
                    </select>
                  </div>

                  <div id="wrap-sek-upload-size" class="${s.sekretarisTtdMode === 'upload' ? '' : 'hidden'}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Tinggi Gambar TTD: <span id="lbl-sek-ttd-size" class="text-primary font-mono font-bold">${s.sekretarisTtdSize || 64}px</span></label>
                    <input type="range" id="settings-sek-ttd-size" min="36" max="120" step="2" value="${s.sekretarisTtdSize || 64}" oninput="document.getElementById('lbl-sek-ttd-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>

                <!-- Upload Box Sekretaris -->
                <div id="wrap-sek-upload-box" class="pt-2 border-t border-surface-container ${s.sekretarisTtdMode === 'upload' ? '' : 'hidden'} flex flex-col gap-2">
                  <input type="hidden" id="settings-sek-ttd-url" value="${s.sekretarisTtdUrl || ''}">
                  <div id="preview-sek-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.sekretarisTtdUrl ? 'Ganti File SEKRETARIS' : 'Pilih File TTD Sekretaris'}</span>
                        <input type="file" id="upload-sek-ttd" accept="image/*" class="hidden">
                      </label>
                      ${s.sekretarisTtdUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('sekretaris')" class="px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${s.sekretarisTtdUrl ? `
                      <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
                        <img src="${s.sekretarisTtdUrl}" alt="Preview TTD Sekretaris" class="h-10 max-w-[140px] object-contain border border-dashed border-gray-300 p-1 rounded bg-white">
                        <span class="text-[11px] text-gray-600 font-mono">File TTD Sekretaris terpasang aktif</span>
                      </div>
                    ` : '<span class="text-[10px] text-gray-500 italic">Format disarankan: PNG transparan.</span>'}
                  </div>
                </div>
              </div>

              <!-- SUB-SEKSI 5.3: STEMPEL DIGITAL BASAH (UPLOAD FILE VS VEKTOR APII) -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <input type="checkbox" id="settings-stempel-aktif" ${s.stempelAktif !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary focus:ring-primary">
                    <label for="settings-stempel-aktif" class="text-xs font-bold text-on-surface">Aktifkan Stempel Resmi Organisasi</label>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-gray-700">Digital Wet Stamp</span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Mode / Tipe Stempel *</label>
                    <select id="settings-stempel-mode" onchange="App.toggleStempelUploadView()" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                      <option value="vektor" ${s.stempelMode !== 'upload' ? 'selected' : ''}>Generator Cap Basah Vektor APII (Otomatis)</option>
                      <option value="upload" ${s.stempelMode === 'upload' ? 'selected' : ''}>Unggah File Gambar Stempel Asli Ormas (Scan / PNG Transparan)</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Posisi / Penempatan Stempel *</label>
                    <select id="settings-stempel-posisi" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold focus:ring-1 focus:ring-primary focus:outline-none">
                      <option value="overlap_left" ${s.stempelPosisi === 'overlap_left' ? 'selected' : ''}>Menimpa TTD Ketua Kiri (Standar Cap Basah Organisasi)</option>
                      <option value="center" ${s.stempelPosisi === 'center' ? 'selected' : ''}>Tepat di Tengah Area TTD</option>
                      <option value="beside" ${s.stempelPosisi === 'beside' ? 'selected' : ''}>Di Samping / Luar Area TTD</option>
                      <option value="custom" ${s.stempelPosisi === 'custom' ? 'selected' : ''}>Posisi Presisi Manual (Offset X / Y)</option>
                    </select>
                  </div>
                </div>

                <!-- Upload Box Stempel File -->
                <div id="wrap-stempel-upload-box" class="${s.stempelMode === 'upload' ? '' : 'hidden'} p-3 rounded-xl bg-surface-container-lowest border border-surface-container flex flex-col gap-2">
                  <input type="hidden" id="settings-stempel-url" value="${s.stempelUrl || ''}">
                  <div id="preview-stempel-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.stempelUrl ? 'Ganti File STEMPEL' : 'Pilih File Stempel Resmi (PNG)'}</span>
                        <input type="file" id="upload-stempel-file" accept="image/*" class="hidden">
                      </label>
                      ${s.stempelUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('stempel')" class="px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${s.stempelUrl ? `
                      <div class="p-2 rounded-lg bg-surface-container flex items-center gap-2">
                        <img src="${s.stempelUrl}" alt="Preview Stempel File" class="w-12 h-12 object-contain border border-dashed border-gray-300 p-1 rounded bg-white">
                        <span class="text-[11px] text-gray-600 font-mono">File stempel ormas aktif dipasang pada naskah</span>
                      </div>
                    ` : '<span class="text-[10px] text-gray-500 italic">Disarankan menggunakan file stempel berformat PNG transparan (lingkaran transparan tanpa background putih).</span>'}
                  </div>
                </div>

                <!-- Vektor Generator Inputs (if mode vektor) -->
                <div id="wrap-stempel-vektor-box" class="${s.stempelMode === 'upload' ? 'hidden' : ''} flex flex-col gap-3">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Teks Lingkar Luar Stempel *</label>
                      <input type="text" id="settings-stempel-teks-luar" value="${s.stempelTeksLuar || 'YAYASAN APOLOGET ISLAM INDONESIA'}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-bold uppercase focus:ring-1 focus:ring-primary focus:outline-none">
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Teks Lingkar Dalam Stempel *</label>
                      <input type="text" id="settings-stempel-teks-dalam" value="${s.stempelTeksDalam || (activeScope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : activeScope)}" class="w-full px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-bold uppercase focus:ring-1 focus:ring-primary focus:outline-none">
                    </div>
                  </div>

                  <div class="flex items-center gap-3">
                    <label class="block text-[11px] font-bold text-on-surface">Warna Tinta Stempel:</label>
                    <input type="color" id="settings-stempel-warna" value="${s.stempelWarna || '#065f46'}" class="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent">
                    <div class="flex items-center gap-1.5">
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#065f46'; App.syncSettingsPreview();" class="w-5 h-5 rounded-full bg-[#065f46] border border-white shadow-sm" title="Emerald APII"></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#1e3a8a'; App.syncSettingsPreview();" class="w-5 h-5 rounded-full bg-[#1e3a8a] border border-white shadow-sm" title="Navy Wilayah"></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#581c87'; App.syncSettingsPreview();" class="w-5 h-5 rounded-full bg-[#581c87] border border-white shadow-sm" title="Violet Klasik"></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#000000'; App.syncSettingsPreview();" class="w-5 h-5 rounded-full bg-black border border-white shadow-sm" title="Hitam"></button>
                    </div>
                  </div>
                </div>

                <!-- Universal Stempel Layout Sliders (Ukuran, Rotasi, Opasitas, Offset X, Offset Y) -->
                <div class="pt-3 border-t border-surface-container grid grid-cols-1 md:grid-cols-5 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran: <span id="lbl-stempel-size" class="text-primary font-mono font-bold">${s.stempelSize || 112}px</span></label>
                    <input type="range" id="settings-stempel-size" min="60" max="160" step="2" value="${s.stempelSize || 112}" oninput="document.getElementById('lbl-stempel-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Rotasi: <span id="lbl-stempel-rotasi" class="text-primary font-mono font-bold">${s.stempelRotasi !== undefined ? s.stempelRotasi : -12}°</span></label>
                    <input type="range" id="settings-stempel-rotasi" min="-30" max="30" step="1" value="${s.stempelRotasi !== undefined ? s.stempelRotasi : -12}" oninput="document.getElementById('lbl-stempel-rotasi').textContent = this.value + '°'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Opasitas: <span id="lbl-stempel-opacity" class="text-primary font-mono font-bold">${s.stempelOpacity !== undefined ? s.stempelOpacity : 85}%</span></label>
                    <input type="range" id="settings-stempel-opacity" min="40" max="100" step="5" value="${s.stempelOpacity !== undefined ? s.stempelOpacity : 85}" oninput="document.getElementById('lbl-stempel-opacity').textContent = this.value + '%'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Offset X: <span id="lbl-stempel-offset-x" class="text-primary font-mono font-bold">${s.stempelOffsetX !== undefined ? s.stempelOffsetX : -24}px</span></label>
                    <input type="range" id="settings-stempel-offset-x" min="-80" max="80" step="2" value="${s.stempelOffsetX !== undefined ? s.stempelOffsetX : -24}" oninput="document.getElementById('lbl-stempel-offset-x').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Offset Y: <span id="lbl-stempel-offset-y" class="text-primary font-mono font-bold">${s.stempelOffsetY !== undefined ? s.stempelOffsetY : 8}px</span></label>
                    <input type="range" id="settings-stempel-offset-y" min="-40" max="60" step="2" value="${s.stempelOffsetY !== undefined ? s.stempelOffsetY : 8}" oninput="document.getElementById('lbl-stempel-offset-y').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>
              </div>
            </div>

            <!-- Submit Button Bar -->
            <div class="flex items-center justify-between pt-2">
              <span class="text-xs text-on-surface-variant">Pastikan memeriksa pratinjau langsung di sebelah kanan sebelum menyimpan.</span>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-2 transition-all">
                <span class="material-symbols-outlined text-[18px]">save</span>
                <span>Simpan Perubahan Layout (${activeScope})</span>
              </button>
            </div>
          </form>

          <!-- Right: Interactive Live A4 Preview Canvas (5 cols) -->
          <div class="xl:col-span-5 flex flex-col gap-3">
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-primary text-[20px]">visibility</span>
                <div>
                  <h4 class="font-display font-bold text-xs text-primary uppercase">Pratinjau Langsung Naskah A4</h4>
                  <p class="text-[10px] text-gray-500">Merespons seketika terhadap perubahan isian form</p>
                </div>
              </div>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-primary/10 text-primary border border-primary/20">${activeScope}</span>
            </div>

            <div class="overflow-x-auto bg-surface-container p-2 sm:p-4 rounded-2xl block shadow-inner">
              <div id="settings-live-a4-preview" class="a4-sheet mx-auto text-black text-xs relative shadow-lg bg-white p-6 w-full max-w-[560px]">
                <!-- Populated dynamically by syncSettingsPreview() -->
              </div>
            </div>
          </div>
        </div>

        <!-- Audit History Pengaturan -->
        <div class="p-5 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3 mt-2">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[18px]">history</span>
              <h4 class="font-display font-bold text-xs text-primary uppercase">Riwayat Audit Perubahan Master Settings (${audits.length} Catatan)</h4>
            </div>
            <span class="text-[11px] text-on-surface-variant">Forensik otomatis mencatat nilai lama vs nilai baru</span>
          </div>

          <div class="overflow-x-auto rounded-xl border border-surface-container">
            <table class="w-full text-left text-xs">
              <thead class="bg-surface-container font-bold text-on-surface-variant">
                <tr>
                  <th class="px-4 py-2.5">Waktu Perubahan</th>
                  <th class="px-4 py-2.5">Parameter</th>
                  <th class="px-4 py-2.5">Nilai Lama</th>
                  <th class="px-4 py-2.5">Nilai Baru</th>
                  <th class="px-4 py-2.5">Diubah Oleh</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container">
                ${audits.map(a => `
                  <tr class="hover:bg-surface-container-low">
                    <td class="px-4 py-2 font-mono text-gray-500 text-[11px]">${App.util.formatTanggalDisplay(a.timestamp)}</td>
                    <td class="px-4 py-2 font-bold text-primary">${a.key}</td>
                    <td class="px-4 py-2 text-rose-700 font-mono text-[11px] line-through truncate max-w-xs" title="${a.oldValue}">${a.oldValue}</td>
                    <td class="px-4 py-2 text-emerald-800 font-mono text-[11px] font-bold truncate max-w-xs" title="${a.newValue}">${a.newValue}</td>
                    <td class="px-4 py-2 text-gray-600">${a.changedBy}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    cSettings.innerHTML = html;

    // Attach real-time input listeners to synchronize the preview canvas
    const formEl = document.getElementById('form-master-settings');
    if (formEl) {
      formEl.querySelectorAll('input, select, textarea').forEach(input => {
        input.addEventListener('input', syncSettingsPreview);
        input.addEventListener('change', syncSettingsPreview);
      });
    }

    // Attach file upload listeners for TTD & Stempel
    const ketuaFileInput = document.getElementById('upload-ketua-ttd');
    if (ketuaFileInput) {
      ketuaFileInput.addEventListener('change', (e) => {
        handleImageFileUpload(e.target, 'settings-ketua-ttd-url', (url) => {
          updateUploadThumbnail('ketua', url);
          syncSettingsPreview();
        });
      });
    }

    const sekFileInput = document.getElementById('upload-sek-ttd');
    if (sekFileInput) {
      sekFileInput.addEventListener('change', (e) => {
        handleImageFileUpload(e.target, 'settings-sek-ttd-url', (url) => {
          updateUploadThumbnail('sekretaris', url);
          syncSettingsPreview();
        });
      });
    }

    const stempelFileInput = document.getElementById('upload-stempel-file');
    if (stempelFileInput) {
      stempelFileInput.addEventListener('change', (e) => {
        handleImageFileUpload(e.target, 'settings-stempel-url', (url) => {
          updateUploadThumbnail('stempel', url);
          syncSettingsPreview();
        });
      });
    }

    // Initial sync
    syncSettingsPreview();
  }

  // --- SUBTAB 5: WILAYAH FEDERASI DPW ---
  function renderWilayahSubTab() {
    const cWilayah = document.getElementById('subtab-wilayah-content');
    if (!cWilayah) return;

    const db = State.getDb();
    const wilayahList = db.wilayah || [];
    const accounts = Auth.getAllAccounts();

    let html = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h3 class="font-display font-bold text-sm text-primary">Master Wilayah Federasi DPW (${wilayahList.length} Wilayah Terdaftar)</h3>
          <p class="text-xs text-on-surface-variant">Arsitektur multi-tenant: DPP Pusat dan seluruh DPW tingkat regional bernaung dalam satu sistem tunggal.</p>
        </div>
        <button type="button" onclick="App.openTambahWilayahModal()" class="px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 shrink-0 transition-all">
          <span class="material-symbols-outlined text-[16px]">domain_add</span>
          <span>+ Daftarkan Wilayah (DPW) Baru</span>
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        ${wilayahList.map(w => {
          const userCount = accounts.filter(u => u.tenantId === w.code).length;
          const isPusat = w.code === 'DPP_PUSAT';

          return `
            <div class="p-5 rounded-2xl bg-surface-container-lowest border border-surface-container hover:border-primary/40 shadow-sm flex flex-col justify-between gap-4 transition-all">
              <div class="flex flex-col gap-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold ${isPusat ? 'bg-primary text-white' : 'bg-emerald-100 text-emerald-900 border border-emerald-300'}">${w.code}</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">FEDERASI AKTIF</span>
                </div>
                <div>
                  <h4 class="font-display font-bold text-base text-primary">${w.name}</h4>
                  <span class="text-xs font-mono text-gray-500">Slug: /${w.slug || 'wilayah'}</span>
                </div>
                <div class="text-xs text-on-surface-variant flex flex-col gap-1 pt-1">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-[16px] text-gray-500">location_city</span>
                    <span>Kedudukan: <strong>${w.city || 'DKI Jakarta'}</strong></span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-[16px] text-gray-500">phone</span>
                    <span>Telepon: <strong>${w.phone || '-'}</strong></span>
                  </div>
                  <div class="flex items-start gap-1.5 mt-0.5">
                    <span class="material-symbols-outlined text-[16px] text-gray-500 shrink-0 mt-0.5">home</span>
                    <span class="text-[11px] leading-tight text-gray-600">${w.address || 'Sekretariat Wilayah APII'}</span>
                  </div>
                </div>
              </div>

              <div class="pt-3 border-t border-surface-container flex items-center justify-between text-xs">
                <span class="text-gray-500">Alokasi Roster:</span>
                <span class="font-bold text-primary">${userCount} Pengurus</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    cWilayah.innerHTML = html;
  }

  // --- SUBTAB 6: REDAKSI MINI-CMS PUBLIK ---
  function broadcastCmsWa(cmsId) {
    const db = State.getDb();
    const p = (db.cms || []).find(item => item.id === cmsId);
    if (!p) return;
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*BROADCAST WARTA & MAKLUMAT RESMI*\n\n` +
      `*${p.judul}*\n` +
      `Kategori: ${p.kategori} | Tanggal: ${App.util.formatTanggalDisplay(p.tanggal)}\n\n` +
      `${p.ringkasan}\n\n` +
      `Baca selengkapnya melalui Portal Publik Resmi APII:\n` +
      `https://apologetislamindonesia.or.id/public/\n\n` +
      `_Redaksi Humas & Komunikasi DPP APII_`;
    App.showWhatsAppRelayModal('Jamaah & Grup Kader APII', 'Broadcast Saluran Publik', '6281358575678', msg);
  }

  function renderCmsSubTab() {
    const cCms = document.getElementById('subtab-minicms-content');
    if (!cCms) return;

    const db = State.getDb();
    const cmsList = db.cms || [];
    const isRo = Auth.isReadOnly();

    let html = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h3 class="font-display font-bold text-sm text-slate-900">Redaksi Mini-CMS Warta &amp; Maklumat Live (${cmsList.length} Artikel)</h3>
          <p class="text-xs text-slate-600">Artikel dan maklumat ini seketika tayang secara real-time di Portal Publik (/public).</p>
        </div>
        ${!isRo ? `
          <button type="button" onclick="App.openTambahWartaCmsModal()" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm flex items-center gap-1.5 shrink-0 transition-colors">
            <span class="material-symbols-outlined text-[16px]">edit_note</span>
            <span>+ Tulis Warta / Maklumat Live</span>
          </button>
        ` : ''}
      </div>

      <div class="flex flex-col gap-3">
        ${cmsList.map(p => `
          <div class="p-4 rounded-lg bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm">
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-1">
                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900">${p.kategori}</span>
                <span class="tabular-nums text-[10px] text-slate-600 font-mono">${App.util.formatTanggalDisplay(p.tanggal)}</span>
                <span class="text-[10px] text-slate-600">&bull; Penulis: ${p.penulis || 'Humas DPP'}</span>
              </div>
              <h4 class="font-bold text-sm text-slate-900">${p.judul}</h4>
              <p class="text-slate-600 mt-1 leading-relaxed">${p.ringkasan}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <span class="px-2 py-1 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px] font-bold">PUBLISHED</span>
              <button type="button" onclick="App.broadcastCmsWa('${p.id}')" class="min-h-[44px] px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1 transition-colors">
                <span class="material-symbols-outlined text-[15px]">campaign</span>
                <span>Broadcast WA Jamaah</span>
              </button>
              <a href="../public/" target="_blank" class="min-h-[44px] px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs flex items-center gap-1 transition-colors">
                <span>Lihat di Publik</span>
                <span class="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
            </div>
          </div>
        `).join('')}
      </div>
    `;
    cCms.innerHTML = html;
  }

  // --- SUBTAB 7: GOOGLE DRIVE VAULT 3-TINGKAT ---
  function renderDriveSubTab() {
    const cDrive = document.getElementById('subtab-drive-content');
    if (!cDrive) return;

    const db = State.getDb();
    const quota = db.driveQuota || { usedMb: 12450, limitMb: 15360, warningThresholdPct: 80, criticalThresholdPct: 90, recycleBinRetentionDays: 30, recycleBin: [] };
    const usedMb = Number(quota.usedMb) || 0;
    const limitMb = Math.max(1, Number(quota.limitMb) || 15360);
    const pct = Math.min(100, Math.round((usedMb / limitMb) * 100));
    const isCritical = pct >= (quota.criticalThresholdPct || 90);
    const isWarning = pct >= (quota.warningThresholdPct || 80);
    const usedGb = (usedMb / 1024).toFixed(2);
    const limitGb = (limitMb / 1024).toFixed(2);
    const driveFiles = Array.isArray(db.drive) ? db.drive : [];
    const canonicalFolders = Array.isArray(CONFIG.DRIVE_SUBFOLDERS) && CONFIG.DRIVE_SUBFOLDERS.length === 10
      ? CONFIG.DRIVE_SUBFOLDERS
      : ['01_SURAT_KELUAR', '02_SURAT_MASUK', '03_BUKTI_KAS', '04_LPJ_DIVISI', '05_BERKAS_KTA', '06_ASSET_CMS', '07_ADVOKASI_HUKUM', '08_MUALLAF_CARE', '09_ASET_LOGISTIK', '10_RISALAH_RAPAT'];

    let html = `
      <div class="p-4 rounded-lg ${isCritical ? 'bg-red-50 border-red-300' : (isWarning ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200')} border flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 text-xs">
        <div class="flex-1">
          <span class="font-bold text-slate-900 block text-sm">Kapasitas Google Drive Vault APII</span>
          <span class="tabular-nums text-slate-700 font-semibold">${usedGb} GB terpakai dari ${limitGb} GB (${pct}% &bull; ${isCritical ? 'KRITIS >= 90%: Segera Bersihkan / Upgrade' : (isWarning ? 'PERINGATAN >= 80%: Mendekati Batas Kuota' : 'Aman')})</span>
          <div class="w-full bg-slate-200 rounded-full h-2.5 mt-2 max-w-md overflow-hidden">
            <div class="${isCritical ? 'bg-red-700' : (isWarning ? 'bg-amber-600' : 'bg-[#064E3B]')} h-2.5 rounded-full" style="width: ${pct}%"></div>
          </div>
        </div>
        <div class="flex flex-col sm:items-end gap-1">
          <span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 font-bold text-[10px]">RECYCLE BIN ${quota.recycleBinRetentionDays || 30} HARI AKTIF (${(quota.recycleBin || []).length} Arsip)</span>
          <span class="text-[11px] text-slate-600 font-mono">Root: APII_Enterprise_Drive_2026</span>
        </div>
      </div>

      <div class="mb-2">
        <h4 class="font-display font-bold text-xs text-slate-900 uppercase tracking-wide">10 Folder Kanonik Terstruktur Sesuai PRD Bab 2.3.1</h4>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
        ${canonicalFolders.map(f => {
          const count = driveFiles.filter(file => file.folder === f).length;
          return `
            <div class="p-3.5 rounded-lg bg-white border border-slate-200 flex flex-col items-center text-center gap-1.5 hover:bg-slate-50 transition-colors shadow-sm">
              <span class="material-symbols-outlined text-amber-700 text-[36px]">folder</span>
              <span class="text-[11px] font-bold font-mono text-slate-900 leading-tight break-all">${f}</span>
              <span class="tabular-nums text-[10px] text-slate-600 font-semibold">${count} Berkas &bull; RBAC Terkunci</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
    cDrive.innerHTML = html;
  }

  // --- SUBTAB 8: AUDIT TRAIL FORENSIK WORM ---
  function renderAuditSubTab() {
    const cAudit = document.getElementById('subtab-audit-content');
    if (!cAudit) return;

    const db = State.getDb();
    let logs = db.auditLogs || [];

    if (auditSearchQuery) {
      const q = auditSearchQuery.toLowerCase();
      logs = logs.filter(l =>
        (l.action && l.action.toLowerCase().includes(q)) ||
        (l.entity && l.entity.toLowerCase().includes(q)) ||
        (l.recordId && l.recordId.toLowerCase().includes(q)) ||
        (l.entityId && l.entityId.toLowerCase().includes(q)) ||
        (l.userId && l.userId.toLowerCase().includes(q)) ||
        (l.detailsJson && l.detailsJson.toLowerCase().includes(q))
      );
    }

    let html = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h3 class="font-display font-bold text-sm text-slate-900">WORM Audit Trail Inspector (${logs.length} Log Forensik)</h3>
          <p class="text-xs text-slate-600">Prinsip WORM (Write-Once-Read-Many): Seluruh log tersimpan permanen dan tidak dapat dimanipulasi.</p>
        </div>
        <div class="flex items-center gap-2">
          <input type="text" placeholder="Cari aksi, user, entity, atau override..." value="${auditSearchQuery}" oninput="App.filterAuditLogs(this.value)" class="px-3 py-1.5 rounded bg-white border border-slate-300 text-xs font-mono focus:ring-1 focus:ring-[#064E3B] focus:outline-none w-64">
          <button type="button" onclick="App.filterAuditLogs('SUPERADMIN_OVERRIDE')" class="min-h-[44px] px-3 py-1.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold text-xs shrink-0 transition-colors">
            Filter Override
          </button>
        </div>
      </div>

      <div class="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-50 font-bold text-slate-700 border-b border-slate-200">
            <tr>
              <th class="px-4 py-3">Waktu (WIB)</th>
              <th class="px-4 py-3">Aksi Sistem</th>
              <th class="px-4 py-3">Entitas &amp; Target</th>
              <th class="px-4 py-3">Pengguna</th>
              <th class="px-4 py-3">Rincian Data Forensik (JSON)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 font-mono text-[11px]">
            ${logs.map(l => {
              const isOverride = l.action === 'SUPERADMIN_OVERRIDE';
              const targetRef = l.recordId || l.entityId || '-';
              return `
                <tr class="hover:bg-slate-50 transition-colors ${isOverride ? 'bg-amber-50 font-semibold' : ''}">
                  <td class="tabular-nums px-4 py-2.5 text-slate-600 whitespace-nowrap">${App.util.formatTanggalDisplay(l.timestamp)}</td>
                  <td class="px-4 py-2.5">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isOverride ? 'bg-amber-900 text-amber-100' : 'bg-slate-100 text-slate-800'}">
                      ${l.action}
                    </span>
                  </td>
                  <td class="px-4 py-2.5 font-bold text-slate-900">${l.entity}: ${targetRef}</td>
                  <td class="px-4 py-2.5 text-slate-700">${l.userId}</td>
                  <td class="px-4 py-2.5 text-slate-600 truncate max-w-md" title="${l.detailsJson || ''}">${l.detailsJson || '{}'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
    cAudit.innerHTML = html;
  }

  function filterAuditLogs(query) {
    auditSearchQuery = query;
    renderAuditSubTab();
  }

  // =========================================================================
  // MODAL HANDLERS & ACTIONS UNTUK SUPERADMIN SETTINGS
  // =========================================================================

  // 1. IAM User Form Modal & 8-Role RBAC Handler
  function onUserFormRoleChanged(roleVal) {
    const divGroup = document.getElementById('user-form-divisi-group');
    if (divGroup) {
      if (roleVal === 'ketua_divisi' || roleVal === 'anggota_divisi') {
        divGroup.classList.remove('hidden');
      } else {
        divGroup.classList.add('hidden');
      }
    }
  }

  function openUserModal(userId) {
    const modal = document.getElementById('modal-user-form');
    if (!modal) return;

    // Populate wilayah options
    const selWilayah = document.getElementById('user-form-wilayah');
    if (selWilayah) {
      const wilayahList = State.getDb().wilayah || [];
      selWilayah.innerHTML = wilayahList.map(w => `<option value="${w.code}">${w.name} (${w.code})</option>`).join('');
    }

    const titleEl = document.getElementById('user-form-modal-title');
    const inputId = document.getElementById('user-form-id');
    const inputName = document.getElementById('user-form-fullname');
    const inputUser = document.getElementById('user-form-username');
    const inputPhone = document.getElementById('user-form-phone');
    const inputRole = document.getElementById('user-form-role');
    const inputDivisi = document.getElementById('user-form-divisi');
    const inputStatus = document.getElementById('user-form-status');
    const inputPass = document.getElementById('user-form-password');

    if (userId) {
      const user = Auth.getAllAccounts().find(u => u.id === userId);
      if (user) {
        if (titleEl) titleEl.textContent = 'Edit Akun Pengurus: ' + user.fullName;
        if (inputId) inputId.value = user.id;
        if (inputName) inputName.value = user.fullName;
        if (inputUser) inputUser.value = user.username;
        if (inputPhone) inputPhone.value = user.phone || '';
        if (inputRole) inputRole.value = user.role;
        if (inputDivisi && user.divisi) inputDivisi.value = user.divisi;
        onUserFormRoleChanged(user.role);
        if (selWilayah) selWilayah.value = user.tenantId || 'DPP_PUSAT';
        if (inputStatus) inputStatus.value = user.isActive !== false ? 'active' : 'demisioner';
        if (inputPass) inputPass.value = '';
      }
    } else {
      if (titleEl) titleEl.textContent = 'Tambah Akun Pengurus Baru (8-Role RBAC)';
      if (inputId) inputId.value = '';
      if (inputName) inputName.value = '';
      if (inputUser) inputUser.value = '';
      if (inputPhone) inputPhone.value = '6281358575678';
      if (inputRole) inputRole.value = 'ketua_divisi';
      if (inputDivisi) inputDivisi.value = 'dakwah';
      onUserFormRoleChanged('ketua_divisi');
      if (selWilayah) selWilayah.value = 'DPP_PUSAT';
      if (inputStatus) inputStatus.value = 'active';
      if (inputPass) inputPass.value = 'APII@Mandat2026';
    }

    modal.classList.remove('hidden');
  }

  function submitUserForm() {
    const inputId = document.getElementById('user-form-id');
    const inputName = document.getElementById('user-form-fullname');
    const inputUser = document.getElementById('user-form-username');
    const inputPhone = document.getElementById('user-form-phone');
    const inputRole = document.getElementById('user-form-role');
    const inputDivisi = document.getElementById('user-form-divisi');
    const inputWilayah = document.getElementById('user-form-wilayah');
    const inputStatus = document.getElementById('user-form-status');
    const inputPass = document.getElementById('user-form-password');

    if (!inputName?.value || !inputUser?.value) {
      App.showToast('Nama lengkap dan username wajib diisi!', 'error');
      return;
    }

    const role = inputRole?.value || 'anggota_divisi';
    const isKadivOrAnggota = role === 'ketua_divisi' || role === 'anggota_divisi';
    const divisiVal = isKadivOrAnggota ? (inputDivisi?.value || 'dakwah') : null;

    let categoryText = CONFIG.ROLES[role]?.label || role.toUpperCase();
    if (role === 'ketua_divisi') {
      const divObj = CONFIG.DIVISIONS.find(d => d.code === divisiVal);
      categoryText = `Ketua ${divObj?.name || divisiVal}`;
    } else if (role === 'anggota_divisi') {
      const divObj = CONFIG.DIVISIONS.find(d => d.code === divisiVal);
      categoryText = `Anggota ${divObj?.name || divisiVal}`;
    }

    const userData = {
      id: inputId?.value || undefined,
      fullName: inputName.value.trim(),
      username: inputUser.value.trim().toLowerCase(),
      phone: inputPhone?.value.trim().replace(/[^0-9]/g, '') || '6281358575678',
      role: role,
      divisi: divisiVal,
      category: categoryText,
      tenantId: inputWilayah?.value || 'DPP_PUSAT',
      isActive: inputStatus?.value === 'active'
    };

    if (inputPass?.value) {
      userData.password = inputPass.value;
    }

    Auth.saveUser(userData);
    document.getElementById('modal-user-form')?.classList.add('hidden');
    App.showToast(`Akun pengurus ${userData.fullName} (${CONFIG.ROLES[role]?.label || role}) berhasil disimpan!`);
    renderIamSubTab();
  }

  function toggleUserStatus(userId, targetActive) {
    const user = Auth.getAllAccounts().find(u => u.id === userId);
    if (!user) return;

    Auth.toggleUserStatus(userId, targetActive);
    State.logAudit(targetActive ? 'ACTIVATE_USER' : 'DEMISIONER_USER', 'User', userId, {
      username: user.username,
      targetActive: targetActive
    });

    App.showToast(`Status pengurus ${user.fullName} berhasil diubah menjadi: ${targetActive ? 'Aktif' : 'Demisioner'}.`);
    renderIamSubTab();
    renderSessionsSubTab();
  }

  // 2. Reset Password Modal
  function openResetPasswordModal(userId) {
    const user = Auth.getAllAccounts().find(u => u.id === userId);
    if (!user) return;

    const modal = document.getElementById('modal-reset-password');
    if (!modal) return;

    document.getElementById('reset-user-id').value = user.id;
    document.getElementById('reset-user-fullname').value = user.fullName + ' (' + user.role.toUpperCase() + ')';
    document.getElementById('reset-user-username').value = user.username;
    document.getElementById('reset-user-phone').value = user.phone || '6281358575678';

    generateRandomTempPassword();
    modal.classList.remove('hidden');
  }

  function generateRandomTempPassword() {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const pass = 'APII@' + randomSuffix;
    const inputPass = document.getElementById('reset-new-password');
    if (inputPass) inputPass.value = pass;
  }

  function copyTempPassword() {
    const inputPass = document.getElementById('reset-new-password');
    if (inputPass && inputPass.value) {
      navigator.clipboard.writeText(inputPass.value);
      App.showToast('Kata sandi sementara berhasil disalin ke clipboard!');
    }
  }

  function submitResetPassword() {
    const userId = document.getElementById('reset-user-id')?.value;
    const phone = document.getElementById('reset-user-phone')?.value;
    const username = document.getElementById('reset-user-username')?.value;
    const name = document.getElementById('reset-user-fullname')?.value;
    const newPass = document.getElementById('reset-new-password')?.value;

    if (!newPass) {
      App.showToast('Kata sandi baru tidak boleh kosong!', 'error');
      return;
    }

    Auth.resetPassword(userId, newPass);
    State.logAudit('RESET_PASSWORD', 'User', userId, { username: username, resetBy: 'Superadmin' });

    const msg = `Assalamu'alaikum Wr. Wb. Yth. *${name}*,\n\nBerikut kata sandi sementara akun SIAP APII Anda:\n- Username: *${username}*\n- Password Sementara: *${newPass}*\n\nHarap segera login melalui Portal Pengurus https://apologetislamindonesia.or.id/portal dan perbarui kata sandi Anda.\n\n_Wassalamu'alaikum Wr. Wb._\n*Sekretariat DPP APII*`;

    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');

    document.getElementById('modal-reset-password')?.classList.add('hidden');
    App.showToast(`Kata sandi untuk ${username} berhasil direset dan naskah WhatsApp telah disiapkan!`);
  }

  // 3. Deadlock Breaker Modal
  function openDeadlockBreakerModal(docType, docId) {
    const queue = State.getDeadlockQueue();
    const item = queue.find(q => q.type === docType && q.id === docId);
    if (!item) {
      App.showToast('Dokumen antrean kebuntuan tidak ditemukan!', 'error');
      return;
    }

    const modal = document.getElementById('modal-deadlock-breaker');
    if (!modal) return;

    document.getElementById('deadlock-doc-type').value = docType;
    document.getElementById('deadlock-doc-id').value = docId;
    document.getElementById('deadlock-doc-title').value = `[${item.typeLabel}] ${item.nomor} - ${item.perihal}`;
    document.getElementById('deadlock-reason').value = '';
    document.getElementById('deadlock-ref').value = 'SK-DPP/PLENO-DARURAT/XI/2026';
    document.getElementById('deadlock-agree').checked = false;

    modal.classList.remove('hidden');
  }

  function submitDeadlockBreaker() {
    const docType = document.getElementById('deadlock-doc-type')?.value;
    const docId = document.getElementById('deadlock-doc-id')?.value;
    const reason = document.getElementById('deadlock-reason')?.value.trim();
    const docRef = document.getElementById('deadlock-ref')?.value.trim();
    const agree = document.getElementById('deadlock-agree')?.checked;

    if (!agree) {
      App.showToast('Persetujuan tanggung jawab hukum darurat wajib dicentang!', 'error');
      return;
    }

    if (!reason || reason.length < 15) {
      App.showToast('Alasan kedaruratan wajib diisi minimal 15 karakter!', 'error');
      return;
    }

    const res = State.executeDeadlockOverride(docType, docId, reason, docRef);
    if (!res.ok) {
      App.showToast(res.error || 'Gagal mengeksekusi pengesahan darurat.', 'error');
      return;
    }

    // Sinkronkan realisasi dana Proker jika Deadlock memutus BKK terkait proker
    if (docType === 'kas') {
      const db = State.getDb();
      const trx = (db.kas && db.kas.transactions ? db.kas.transactions : []).find(t => t.id === docId);
      if (trx && trx.prokerId) {
        const prk = (db.proker || []).find(p => p.id === trx.prokerId);
        if (prk) {
          prk.realisasiDana = (Number(prk.realisasiDana) || 0) + (Number(trx.nominal) || 0);
          prk.status = 'BERJALAN';
          State.saveDatabase();
        }
      }
    }

    App.util.syncApiSafe('executeDeadlockBreaker', { docType, docId, reason, docRef });

    document.getElementById('modal-deadlock-breaker')?.classList.add('hidden');
    App.showToast('Deadlock Breaker Berhasil! Dokumen disahkan darurat dan dicatat ke WORM Audit Trail.');
    renderDeadlockBreakerSubTab();
    renderAuditSubTab();

    // Trigger Smart WhatsApp Relay Modal ke Pimpinan Harian
    const targetKetum = App.util.resolveOfficerSafe('ketua', 'DPP_PUSAT');
    const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n` +
      `*PEMBERITAHUAN EKSEKUSI DEADLOCK BREAKER (PENGESAHAN DARURAT)*\n\n` +
      `Assalamu'alaikum Warahmatullahi Wabarakatuh,\n` +
      `Yth. ${targetKetum.name} (${targetKetum.roleLabel || targetKetum.role})\n\n` +
      `Superadmin Nasional telah mengeksekusi wewenang darurat Deadlock Breaker sesuai AD/ART Pasal 29 demi kelancaran operasional yayasan:\n` +
      `• *Tipe Dokumen:* ${docType}\n` +
      `• *ID Dokumen:* ${docId}\n` +
      `• *Dasar Hukum Pleno:* ${docRef}\n` +
      `• *Alasan Kedaruratan:* ${reason}\n` +
      `• *Status:* DISAHKAN DARURAT & TERCATAT DI WORM AUDIT TRAIL\n\n` +
      `Silakan inspeksi catatan log forensik melalui Portal Pengurus SIAP APII:\n` +
      `https://apologetislamindonesia.or.id/portal/#sistem\n\n` +
      `_Superadmin Nasional SIAP APII Enterprise_`;

    App.showWhatsAppRelayModal(targetKetum.name, targetKetum.roleLabel || targetKetum.role, targetKetum.phone, msg);
  }

  // 4. Master Settings Form
  function saveMasterSettings() {
    const activeScope = currentSettingsScope || 'DPP_PUSAT';

    const ketumVal = document.getElementById('settings-ketum')?.value.trim() || '';
    const sekjenVal = document.getElementById('settings-sekjen')?.value.trim() || '';
    const bendumVal = document.getElementById('settings-bendum')?.value.trim() || '';
    const plafonVal = Number(document.getElementById('settings-plafon-kas')?.value) || 2000000;

    const kop1Val = document.getElementById('settings-kop1')?.value.trim() || '';
    const kop2Val = document.getElementById('settings-kop2')?.value.trim() || '';
    const kop3Val = document.getElementById('settings-kop3')?.value.trim() || document.getElementById('settings-ahu')?.value.trim() || '';
    const alamatVal = document.getElementById('settings-alamat')?.value.trim() || '';
    const telpVal = document.getElementById('settings-telepon')?.value.trim() || '';
    const emailVal = document.getElementById('settings-email')?.value.trim() || '';
    const webVal = document.getElementById('settings-website')?.value.trim() || '';
    const dividerVal = document.getElementById('settings-kop-divider')?.value || 'double_black';

    const newSettings = {
      scope: activeScope,
      // Pimpinan & TTD
      ketuaUmum: ketumVal,
      ketuaNama: ketumVal,
      ketuaJabatan: document.getElementById('settings-ketua-jabatan')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW'),
      ketuaNia: document.getElementById('settings-ketua-nia')?.value.trim() || '',
      sekretarisJenderal: sekjenVal,
      sekretarisNama: sekjenVal,
      sekretarisJabatan: document.getElementById('settings-sek-jabatan')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW'),
      sekretarisNia: document.getElementById('settings-sek-nia')?.value.trim() || '',
      bendaharaUmum: bendumVal,
      plafonKasTunai: plafonVal,

      // Logo Layout & Dimensions
      logoLayout: document.getElementById('settings-logo-layout')?.value || 'left',
      logoSize: Number(document.getElementById('settings-logo-size')?.value) || 76,
      logoUrl: document.getElementById('settings-logo-url')?.value.trim() || './logo_apii.png',
      logoSecondaryUrl: document.getElementById('settings-logo-secondary-url')?.value.trim() || './logo_apii.png',

      // KOP Text & Divider
      kopBaris1: kop1Val,
      kopBaris2: kop2Val,
      kopBaris3: kop3Val,
      kopAhu: kop3Val,
      kopAlamat: alamatVal,
      kopTelepon: telpVal,
      kopEmail: emailVal,
      kopWebsite: webVal,
      kopDivider: dividerVal,

      // Tipografi Naskah
      fontFamily: document.getElementById('settings-font-family')?.value || 'times',
      fontSize: document.getElementById('settings-font-size')?.value || '12pt',
      lineSpacing: document.getElementById('settings-line-spacing')?.value || '1.25',
      kotaSurat: document.getElementById('settings-kota-surat')?.value.trim() || 'Jakarta',
      showBismillah: document.getElementById('settings-show-bismillah')?.checked !== false,
      showHijriDate: document.getElementById('settings-show-hijri')?.checked !== false,

      // TTD & Stempel
      modelTtd: document.getElementById('settings-model-ttd')?.value || 'dual',
      spesimenTtdType: document.getElementById('settings-spesimen-ttd')?.value || 'digital_paraf',
      ketuaTtdMode: document.getElementById('settings-ketua-ttd-mode')?.value || 'spesimen',
      ketuaTtdUrl: document.getElementById('settings-ketua-ttd-url')?.value.trim() || '',
      ketuaTtdSize: Number(document.getElementById('settings-ketua-ttd-size')?.value) || 64,
      sekretarisTtdMode: document.getElementById('settings-sek-ttd-mode')?.value || 'spesimen',
      sekretarisTtdUrl: document.getElementById('settings-sek-ttd-url')?.value.trim() || '',
      sekretarisTtdSize: Number(document.getElementById('settings-sek-ttd-size')?.value) || 64,

      stempelAktif: document.getElementById('settings-stempel-aktif')?.checked !== false,
      stempelMode: document.getElementById('settings-stempel-mode')?.value || 'vektor',
      stempelUrl: document.getElementById('settings-stempel-url')?.value.trim() || '',
      stempelSize: Number(document.getElementById('settings-stempel-size')?.value) || 112,
      stempelOpacity: Number(document.getElementById('settings-stempel-opacity')?.value) || 85,
      stempelTeksLuar: document.getElementById('settings-stempel-teks-luar')?.value.trim() || 'YAYASAN APOLOGET ISLAM INDONESIA',
      stempelTeksDalam: document.getElementById('settings-stempel-teks-dalam')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : activeScope),
      stempelWarna: document.getElementById('settings-stempel-warna')?.value || '#065f46',
      stempelPosisi: document.getElementById('settings-stempel-posisi')?.value || 'overlap_left',
      stempelOffsetX: Number(document.getElementById('settings-stempel-offset-x')?.value) || -24,
      stempelOffsetY: Number(document.getElementById('settings-stempel-offset-y')?.value) || 8,
      stempelRotasi: Number(document.getElementById('settings-stempel-rotasi')?.value) || -12
    };

    const curUser = Auth.getCurrentUser();
    State.updateSettings(newSettings, curUser?.fullName || 'Superadmin Nasional', activeScope);
    App.showToast(`Master Pengaturan & KOP untuk ${activeScope} berhasil disimpan dan disinkronkan langsung (Live Sync)!`);
    renderSettingsSubTab();
  }

  // 5. Registrasi Wilayah DPW Form
  function openTambahWilayahModal() {
    const user = Auth.getCurrentUser();
    if (user.role !== 'superadmin') {
      App.showToast('Akses ditolak: Registrasi DPW baru merupakan hak prerogatif Superadmin Nasional.', 'error');
      return;
    }

    const modal = document.getElementById('modal-wilayah-form');
    if (!modal) return;

    document.getElementById('wilayah-name').value = '';
    document.getElementById('wilayah-code').value = '';
    document.getElementById('wilayah-slug').value = '';
    document.getElementById('wilayah-city').value = '';
    document.getElementById('wilayah-phone').value = '';
    document.getElementById('wilayah-address').value = '';

    modal.classList.remove('hidden');
  }

  function submitWilayahForm() {
    const name = document.getElementById('wilayah-name')?.value.trim();
    const code = document.getElementById('wilayah-code')?.value.trim().toUpperCase();
    const slug = document.getElementById('wilayah-slug')?.value.trim().toLowerCase();
    const city = document.getElementById('wilayah-city')?.value.trim();
    const phone = document.getElementById('wilayah-phone')?.value.trim();
    const address = document.getElementById('wilayah-address')?.value.trim();

    if (!name || !code) {
      App.showToast('Nama wilayah dan kode unik DPW wajib diisi!', 'error');
      return;
    }

    const res = State.registerWilayah({
      code: code,
      name: name,
      slug: slug || code.toLowerCase(),
      city: city || 'Ibu Kota Provinsi',
      phone: phone || '',
      address: address || ''
    });

    if (!res.ok) {
      App.showToast(res.error || 'Gagal mendaftarkan wilayah baru.', 'error');
      return;
    }

    // Refresh tenant switcher
    if (App.util && typeof App.util.setupTenantSwitcher === 'function') {
      App.util.setupTenantSwitcher();
    }

    document.getElementById('modal-wilayah-form')?.classList.add('hidden');
    App.showToast(`Wilayah ${name} (${code}) berhasil didaftarkan ke federasi SIAP APII!`);
    renderWilayahSubTab();
  }

  // 6. Sesi Revocation Actions
  function revokeSession(token) {
    const success = State.revokeSession(token);
    if (success) {
      App.showToast('Izin sesi perangkat berhasil dicabut.');
      renderSessionsSubTab();
    } else {
      App.showToast('Gagal mencabut sesi perangkat.', 'error');
    }
  }

  function revokeAllOtherSessions() {
    const cur = Auth.getCurrentUser();
    const db = State.getDb();
    if (db.sessions) {
      const before = db.sessions.length;
      db.sessions = db.sessions.filter(s => cur && s.username === cur.username);
      State.saveDatabase();
      State.logAudit('REVOKE_ALL_SESSIONS', 'Session', 'ALL_OTHER', { revokedCount: before - db.sessions.length });
      App.showToast(`${before - db.sessions.length} sesi perangkat lain berhasil dicabut.`);
      renderSessionsSubTab();
    }
  }

  // 7. Mini-CMS Modal (Zero Browser Prompt)
  function openTambahWartaCmsModal() {
    const user = Auth.getCurrentUser();
    if (!Auth.hasPermission('cms:write') && user.divisi !== 'humas' && user.divisi !== 'sosmed' && user.role !== 'superadmin') {
      App.showToast('Akses ditolak: Hanya Divisi Humas, Sosmed, atau Sekretaris yang berwenang mempublikasikan warta publik.', 'error');
      return;
    }

    const modal = document.getElementById('modal-cms-form');
    if (!modal) return;

    document.getElementById('cms-title').value = '';
    document.getElementById('cms-ringkasan').value = '';
    document.getElementById('cms-konten').value = '';
    document.getElementById('cms-kategori').value = 'Warta Dakwah';
    document.getElementById('cms-visibility').value = 'PUBLIC';

    modal.classList.remove('hidden');
  }

  function submitCmsForm() {
    const title = document.getElementById('cms-title')?.value.trim();
    const ringkasan = document.getElementById('cms-ringkasan')?.value.trim();
    const konten = document.getElementById('cms-konten')?.value.trim();
    const kategori = document.getElementById('cms-kategori')?.value || 'Warta Dakwah';
    const visibility = document.getElementById('cms-visibility')?.value || 'PUBLIC';

    if (!title || !ringkasan) {
      App.showToast('Judul dan ringkasan warta wajib diisi!', 'error');
      return;
    }

    const user = Auth.getCurrentUser();
    const db = State.getDb();
    const newWarta = {
      id: 'CMS-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: user?.tenantId || 'DPP_PUSAT',
      judul: title,
      kategori: kategori,
      penulis: user?.fullName || 'Humas DPP',
      tanggal: App.util.formatTanggal(),
      ringkasan: ringkasan,
      konten: konten || ringkasan,
      status: 'PUBLISHED',
      visibility: visibility,
      views: 1
    };

    db.cms.unshift(newWarta);
    State.saveDatabase();
    State.logAudit('PUBLISH_CMS', 'CMS', newWarta.id, { judul: title, kategori: kategori });

    document.getElementById('modal-cms-form')?.classList.add('hidden');
    App.showToast('Warta berhasil dipublikasikan dan seketika tayang di Portal Publik!');
    renderCmsSubTab();
  }

  return {
    render: renderSistemWorkspace,
    resetTransientState: (session) => {
      currentSettingsScope = session?.user?.tenantId || 'DPP_PUSAT';
      currentAuditFilter = 'ALL';
      currentActiveSistemTab = 'iam';
      auditSearchQuery = '';
      currentIamView = 'users';
    },
    switchSistemSubTab,
    switchIamView,
    onUserFormRoleChanged,
    openRegistrasiDpwBaruModal: openTambahWilayahModal,
    openTambahWilayahModal,
    submitWilayahForm,
    openUserModal,
    submitUserForm,
    toggleUserStatus,
    openResetPasswordModal,
    generateRandomTempPassword,
    copyTempPassword,
    submitResetPassword,
    openDeadlockBreakerModal,
    submitDeadlockBreaker,
    saveMasterSettings,
    switchSettingsScope,
    syncSettingsPreview,
    resetSettingsToDefault,
    handleImageFileUpload,
    updateUploadThumbnail,
    clearUploadedImage,
    toggleTtdUploadView,
    toggleStempelUploadView,
    revokeSession,
    revokeAllOtherSessions,
    openTambahWartaCmsModal,
    submitCmsForm,
    broadcastCmsWa,
    filterAuditLogs
  };
})();
