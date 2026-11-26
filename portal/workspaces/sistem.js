/**
 * SIAP APII Enterprise v3.2.0 - Workspace 10: Sistem, IAM, Sessions, Deadlock Breaker, Master Settings, Federasi, Mini-CMS, Drive & Audit WORM
 * Reads from Repo-populated cache and persists every mutation via await Repo.call(...) with R-27 UI states.
 */
window.AppWorkspaces = window.AppWorkspaces || {};

window.AppWorkspaces.sistem = (() => {
  let currentSettingsScope = 'DPP_PUSAT';
  let currentAuditFilter = 'ALL';
  let currentActiveSistemTab = 'iam';
  let auditSearchQuery = '';
  let currentIamView = 'users'; // 'users' | 'matrix' | 'sod'
  let busy = false;

  function esc(val) {
    if (typeof App !== 'undefined' && App.util && typeof App.util.escapeHtml === 'function') {
      return App.util.escapeHtml(val);
    }
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSistemRepoBanner() {
    const banner = document.getElementById('sistem-repo-status');
    if (!banner) return { state: 'ready' };

    const st = (typeof Repo !== 'undefined' && typeof Repo.status === 'function')
      ? Repo.status('sistem')
      : { state: 'ready', error: null };

    if (st.state === 'loading') {
      banner.className = 'p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 text-xs font-medium flex items-center gap-2';
      banner.innerHTML = '<span class="material-symbols-outlined text-[18px]">sync</span><span>Memuat konfigurasi sistem, IAM, sesi, dan log audit dari server...</span>';
      banner.classList.remove('hidden');
    } else if (st.state === 'error') {
      banner.className = 'p-3.5 rounded-xl bg-red-50 border border-red-300 text-[#991B1B] text-xs font-medium flex flex-wrap items-center justify-between gap-2';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="material-symbols-outlined text-[18px] shrink-0">error</span>
          <span>Gagal memuat data sistem: ${esc(st.error || 'Gangguan koneksi server.')}</span>
        </div>
        <button type="button" onclick="App.switchWorkspace('sistem')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-[#991B1B] hover:bg-red-900 text-white font-bold text-xs shrink-0">Coba Lagi</button>
      `;
      banner.classList.remove('hidden');
    } else {
      banner.innerHTML = '';
      banner.classList.add('hidden');
    }
    return st;
  }

  function showTempPasswordModal(username, fullName, tempPassword, phone) {
    const modal = document.getElementById('modal-temp-password-once');
    if (!modal) {
      App.showToast(`Kata sandi sementara ${username}: ${tempPassword}`, 'success');
      return;
    }
    const nameEl = document.getElementById('temp-pwd-once-user');
    const passEl = document.getElementById('temp-pwd-once-value');
    const waEl = document.getElementById('temp-pwd-once-wa');
    if (nameEl) nameEl.textContent = `${fullName || username} (@${username})`;
    if (passEl) passEl.value = tempPassword || '';
    if (waEl) {
      const cleanPhone = String(phone || '').replace(/\D/g, '');
      if (cleanPhone) {
        const msg = `Assalamu'alaikum Wr. Wb. Yth. *${fullName || username}*,\n\nBerikut kata sandi sementara akun SIAP APII Anda:\n- Username: *${username}*\n- Password Sementara: *${tempPassword}*\n\nHarap segera login melalui Portal Pengurus dan perbarui kata sandi Anda.\n\n_Sekretariat DPP APII_`;
        waEl.href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
        waEl.classList.remove('hidden');
      } else {
        waEl.classList.add('hidden');
      }
    }
    modal.classList.remove('hidden');
    const copyBtn = document.getElementById('btn-copy-temp-pwd-once');
    if (copyBtn && typeof copyBtn.focus === 'function') {
      try { copyBtn.focus(); } catch (e) {}
    }
  }

  function setFormAlert(elId, msg) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.remove('hidden');
    } else {
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  function renderSistemWorkspace() {
    renderSistemRepoBanner();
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
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-teal-100 text-teal-950 border border-teal-300">KADIV: ${esc((divisi || 'DIVISI').toUpperCase())}${suffix}</span>`;
      case 'anggota_divisi':
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-100 text-indigo-950 border border-indigo-300">ANGGOTA (${esc((divisi || 'DAKWAH').toUpperCase())})${suffix}</span>`;
      case 'kader_biasa':
        return '<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-100 text-rose-950 border border-rose-300">KADER (NON-PENGURUS)</span>';
      default:
        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-surface-container text-on-surface">${esc((role || 'PENGURUS').toUpperCase())}</span>`;
    }
  }

  function renderIamSubTab() {
    const cIam = document.getElementById('subtab-iam-content');
    if (!cIam) return;

    const currentUser = Auth.getCurrentUser();
    const isSuperadmin = currentUser && currentUser.role === 'superadmin';
    const accounts = Auth.getAllAccounts();
    const totalCount = accounts.length;
    const pengurusList = accounts.filter(u => u.isPengurus !== false && u.role !== 'kader_biasa');
    const activeCount = pengurusList.filter(u => u.isActive !== false).length;
    const demisionerCount = pengurusList.length - activeCount;

    let html = `
      <div class="flex flex-wrap items-center gap-2 border-b border-surface-container pb-2 mb-2">
        <button type="button" onclick="App.switchIamView('users')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'users' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Daftar ${totalCount} Akun (Pengurus)
        </button>
        <button type="button" onclick="App.switchIamView('matrix')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'matrix' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Matriks Hak Akses 8 Peran RBAC
        </button>
        <button type="button" onclick="App.switchIamView('sod')" class="min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
          currentIamView === 'sod' ? 'bg-primary text-white shadow' : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
        }">
          Pemisahan Tugas &amp; Wewenang (SoD)
        </button>
      </div>
    `;

    if (currentIamView === 'users') {
      html += `
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-2">
          <div class="p-3.5 rounded-xl bg-surface-container border border-surface-container-high flex items-center justify-between">
            <div>
              <span class="text-xs text-on-surface-variant font-medium">Total Akun Terdaftar</span>
              <h4 class="font-display font-bold text-lg text-primary">${totalCount} Akun</h4>
            </div>
            <span class="material-symbols-outlined text-primary text-[28px]">manage_accounts</span>
          </div>
          <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div>
              <span class="text-xs text-emerald-800 font-medium">Pengurus Aktif</span>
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
            <h3 class="font-display font-bold text-sm text-primary">Manajemen Akun Pengurus (IAM)</h3>
            <p class="text-xs text-on-surface-variant">Pembuatan akun dan reset kata sandi menerbitkan sandi sementara satu kali yang wajib diganti saat login pertama.</p>
          </div>
          ${isSuperadmin ? `
            <button type="button" onclick="App.openUserModal()" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 shrink-0 transition-all">
              <span class="material-symbols-outlined text-[16px]">person_add</span>
              <span>+ Tambah Pengurus Baru</span>
            </button>
          ` : ''}
        </div>
      `;

      if (!isSuperadmin) {
        html += `
          <div class="p-6 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            Daftar akun IAM hanya dapat diakses oleh peran <strong>Superadmin Nasional</strong>. Silakan gunakan tab <strong>Master Pengaturan &amp; KOP</strong> atau <strong>Audit Log</strong> sesuai wewenang Anda.
          </div>
        `;
      } else if (accounts.length === 0) {
        html += `
          <div class="p-8 rounded-xl bg-white border border-slate-200 text-center text-xs text-slate-600">
            Belum ada data akun pengurus yang dimuat. Klik <strong>Muat Ulang</strong> atau tambahkan pengurus baru.
          </div>
        `;
      } else {
        html += `
          <div class="overflow-x-auto rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
            <table class="w-full text-left text-xs">
              <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
                <tr>
                  <th class="px-4 py-3">Nama Pengurus</th>
                  <th class="px-4 py-3">Username &amp; Kontak</th>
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
                  const initial = (u.fullName || u.username || 'AP').substring(0, 2).toUpperCase();
                  const designation = Auth.getRoleTitleByYurisdiksi ? Auth.getRoleTitleByYurisdiksi(u.role, u.tenantId, u.divisi) : (u.category || u.role.toUpperCase());

                  return `
                    <tr class="hover:bg-surface-container-low transition-colors ${!isActive ? 'opacity-60 bg-gray-50' : isNonPengurus ? 'bg-rose-50/20' : ''}">
                      <td class="px-4 py-3">
                        <div class="flex items-center gap-2.5">
                          <div class="w-8 h-8 rounded-full ${isNonPengurus ? 'bg-rose-700' : 'bg-primary'} text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                            ${esc(initial)}
                          </div>
                          <div>
                            <span class="font-bold text-primary block leading-tight">${esc(u.fullName)}</span>
                            <span class="text-[10px] ${isNonPengurus ? 'text-rose-800' : 'text-emerald-800'} font-semibold block">${esc(designation)}</span>
                          </div>
                        </div>
                      </td>
                      <td class="px-4 py-3">
                        <span class="font-mono text-gray-700 block">${esc(u.username)}</span>
                        <span class="text-[11px] text-on-surface-variant">${u.phone ? '+' + esc(u.phone) : '-'}</span>
                      </td>
                      <td class="px-4 py-3">${roleBadge}</td>
                      <td class="px-4 py-3"><span class="font-medium text-gray-700">${esc(u.tenantId || 'DPP_PUSAT')}</span></td>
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
                          <button type="button" onclick="App.openUserModal('${esc(u.id)}')" title="Edit Akun" aria-label="Edit Akun ${esc(u.username)}" class="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-surface-container hover:bg-surface-container-high text-primary transition-all">
                            <span class="material-symbols-outlined text-[16px]">edit</span>
                          </button>
                          <button type="button" onclick="App.openResetPasswordModal('${esc(u.id)}')" title="Reset Kata Sandi" aria-label="Reset Kata Sandi ${esc(u.username)}" class="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-all">
                            <span class="material-symbols-outlined text-[16px]">lock_reset</span>
                          </button>
                          ${!isNonPengurus ? (isActive
                            ? `<button type="button" onclick="App.toggleUserStatus('${esc(u.id)}', false)" title="Tandai Demisioner & Cabut Sesi" class="min-h-[44px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-bold transition-all">Nonaktifkan</button>`
                            : `<button type="button" onclick="App.toggleUserStatus('${esc(u.id)}', true)" title="Aktifkan Kembali Pengurus" class="min-h-[44px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold transition-all">Aktifkan</button>`
                          ) : '<span class="text-[10px] text-slate-600 italic">Non-Pengurus</span>'}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    } else if (currentIamView === 'matrix') {
      const rolesData = [
        { id: 'superadmin', label: 'Superadmin Nasional', category: 'Administrator Utama', workspaces: '10 Ruang Kerja (Akses Mutlak Global)', desc: 'Administrator sistem pusat untuk seluruh tenant DPP dan DPW.', approval: 'Bypass darurat teknis dan Deadlock Breaker dengan audit WORM permanen.', sod: 'Seluruh tindakan override tercatat permanen.', badgeColor: 'bg-amber-100 text-amber-950 border border-amber-300' },
        { id: 'ketua', label: 'Ketua Umum (DPP) / Ketua DPW', category: 'Pimpinan Eksekutif (BPH)', workspaces: '9 Ruang Kerja Mandat', desc: 'Pemutus kebijakan eksekutif, pengesah surat dinas, kas tahap 2, disposisi, dan KTA.', approval: 'Pengesahan surat, kas tahap 2, disposisi, RAB proker, dan KTA.', sod: 'Dilarang mencairkan kas sebelum verifikasi Bendahara.', badgeColor: 'bg-emerald-100 text-emerald-950 border border-emerald-300' },
        { id: 'sekretaris', label: 'Sekretaris Umum / Sekretaris DPW', category: 'Pimpinan Kesekretariatan (BPH)', workspaces: '5 Ruang Kerja Mandat', desc: 'Konseptor surat keluar A4, agenda surat masuk, dan verifikasi KTA tahap 1.', approval: 'Draft surat, SK 1-klik, draf disposisi, dan verifikasi KTP.', sod: 'Dilarang mencatat BKM atau mencairkan kas.', badgeColor: 'bg-blue-100 text-blue-950 border border-blue-300' },
        { id: 'bendahara', label: 'Bendahara Umum / Bendahara DPW', category: 'Pimpinan Keuangan (BPH)', workspaces: '3 Ruang Kerja Mandat', desc: 'Penjaga 4 kantong kas syar\'i, cash buffer Rp 2 Juta, dan rekonsiliasi PSAK 409.', approval: 'Verifikasi kas tahap 1, kas masuk BKM, dan kwitansi dual-slip.', sod: 'Dilarang membuat surat dinas atau mengesahkan KTA.', badgeColor: 'bg-cyan-100 text-cyan-950 border border-cyan-300' },
        { id: 'pembina', label: 'Dewan Pembina Yayasan', category: 'Dewan Pimpinan Tinggi', workspaces: '6 Ruang Kerja Mandat (Read-Only)', desc: 'Pengarah visi dakwah dan pemantau makro nasional.', approval: 'Pemantauan strategis (tanpa mutasi).', sod: 'Mode Read-Only permanen.', badgeColor: 'bg-purple-100 text-purple-950 border border-purple-300' },
        { id: 'pengawas', label: 'Dewan Pengawas Yayasan', category: 'Dewan Pengawas Independen', workspaces: '6 Ruang Kerja Mandat (Forensic Audit)', desc: 'Pengawas kepatuhan hukum, syariah kas, dan audit trail WORM.', approval: 'Audit forensik dan rekonsiliasi.', sod: 'Mode Forensic Read-Only tanpa mutasi.', badgeColor: 'bg-orange-100 text-orange-950 border border-orange-300' },
        { id: 'ketua_divisi', label: 'Ketua Divisi (7 Divisi Resmi ART Ps 16)', category: 'Pelaksana Program Divisi', workspaces: '4-5 Ruang Kerja Mandat', desc: 'Pemimpin operasional program kerja sektoral.', approval: 'Usulan proker, pencairan dana bertahap, LPJ, dan tindak lanjut disposisi.', sod: 'Terkunci pada modul divisinya.', badgeColor: 'bg-teal-100 text-teal-950 border border-teal-300' },
        { id: 'anggota_divisi', label: 'Anggota Divisi / Da\'i Lapangan', category: 'Kader & Pelaksana Lapangan', workspaces: '3-4 Ruang Kerja Mandat', desc: 'Pelaksana lapangan dan da\'i bersertifikasi.', approval: 'Presensi kajian QR dan akses Maktabah.', sod: 'Dilarang menerbitkan dokumen eksekutif atau kas.', badgeColor: 'bg-indigo-100 text-indigo-950 border border-indigo-300' }
      ];
      html += `
        <div class="flex flex-col gap-3">
          ${rolesData.map((r, idx) => `
            <div class="p-4 rounded-xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2 border-b border-surface-container pb-2">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center font-bold text-[11px] shrink-0">${idx + 1}</span>
                  <div>
                    <h4 class="font-display font-bold text-sm text-primary">${esc(r.label)}</h4>
                    <span class="text-[10px] font-mono text-slate-600">${esc(r.id)} | ${esc(r.category)}</span>
                  </div>
                </div>
                <span class="px-2.5 py-0.5 rounded text-[10px] font-bold font-mono ${r.badgeColor}">${esc(r.id.toUpperCase())}</span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div class="p-2.5 rounded-lg bg-surface-container-low border border-surface-container text-slate-700">${esc(r.workspaces)}</div>
                <div class="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950">${esc(r.approval)}</div>
                <div class="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-950">${esc(r.sod)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (currentIamView === 'sod') {
      const sodRules = [
        { proses: 'Pencatatan Kas Masuk (BKM)', berwenang: 'Bendahara Umum / DPW', terkunci: 'Sekretaris, Ketua Divisi, Pembina, Pengawas', status: 'TERKUNCI KETAT' },
        { proses: 'Pengajuan & Verifikasi Kas Keluar (BKK)', berwenang: 'Pemohon -> Bendahara (Tahap 1) -> Ketua (Tahap 2)', terkunci: 'Sekretaris; pencairan sepihak dilarang', status: 'DUAL-APPROVAL AKTIF' },
        { proses: 'Konseptor & Penerbitan Surat Dinas Keluar', berwenang: 'Sekretaris -> Ketua', terkunci: 'Bendahara, Ketua Divisi, Pembina, Pengawas', status: 'TERKUNCI KETAT' },
        { proses: 'Verifikasi & Pengesahan KTA Anggota', berwenang: 'Sekretaris (KTP) -> Ketua (NIA)', terkunci: 'Bendahara, Divisi Lapangan', status: 'TERKUNCI KETAT' }
      ];
      html += `
        <div class="overflow-x-auto rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
          <table class="w-full text-left text-xs">
            <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
              <tr>
                <th class="px-4 py-3">Proses Bisnis Kritis</th>
                <th class="px-4 py-3">Pejabat Berwenang</th>
                <th class="px-4 py-3">Pejabat Terkunci</th>
                <th class="px-4 py-3 text-center">Status SoD</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">
              ${sodRules.map(s => `
                <tr>
                  <td class="px-4 py-3 font-bold text-primary">${esc(s.proses)}</td>
                  <td class="px-4 py-3 text-emerald-900 font-semibold">${esc(s.berwenang)}</td>
                  <td class="px-4 py-3 text-rose-800 font-semibold">${esc(s.terkunci)}</td>
                  <td class="px-4 py-3 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">${esc(s.status)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    cIam.innerHTML = html;
  }

  function renderSessionsSubTab() {
    const cSessions = document.getElementById('subtab-sessions-content');
    if (!cSessions) return;

    const sessions = (typeof State.getSessions === 'function' ? State.getSessions() : (State.getDb().sessions || []));
    const currentAcc = Auth.getCurrentUser();
    const canRevoke = currentAcc && currentAcc.role === 'superadmin';

    let html = `
      <div class="p-4 rounded-xl bg-surface-container border border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[22px]">devices</span>
            <h3 class="font-display font-bold text-sm text-primary">Monitoring Sesi Multi-Device Aktif (${sessions.length} Sesi)</h3>
          </div>
          <p class="text-xs text-on-surface-variant mt-0.5">Pantau perangkat pengurus yang sedang aktif dan cabut sesi seketika jika diperlukan.</p>
        </div>
        ${canRevoke && sessions.length > 1 ? `
          <button type="button" onclick="App.revokeAllOtherSessions()" class="min-h-[44px] px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow flex items-center gap-1.5 shrink-0 transition-all">
            <span class="material-symbols-outlined text-[16px]">phonelink_erase</span>
            <span>Cabut Semua Sesi Lain</span>
          </button>
        ` : ''}
      </div>
    `;

    if (sessions.length === 0) {
      html += `
        <div class="p-8 rounded-xl bg-white border border-slate-200 text-center text-xs text-slate-600">
          Tidak ada sesi perangkat aktif yang tercatat atau peran Anda tidak memiliki akses daftar sesi.
        </div>
      `;
    } else {
      html += `
        <div class="overflow-x-auto rounded-xl border border-surface-container bg-surface-container-lowest shadow-sm">
          <table class="w-full text-left text-xs">
            <thead class="bg-surface-container font-bold text-on-surface-variant border-b border-surface-container-high">
              <tr>
                <th class="px-4 py-3">Pengguna &amp; Token</th>
                <th class="px-4 py-3">Perangkat</th>
                <th class="px-4 py-3">Alamat IP</th>
                <th class="px-4 py-3">Waktu Login</th>
                <th class="px-4 py-3">Kedaluwarsa</th>
                <th class="px-4 py-3 text-center">Status</th>
                <th class="px-4 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">
              ${sessions.map(s => {
                const isMe = currentAcc && (s.username === currentAcc.username) && (s.token === Auth.getToken() || s.isCurrent);
                const deviceText = String(s.device || 'Web Browser');
                return `
                  <tr class="hover:bg-surface-container-low transition-colors ${isMe ? 'bg-primary-container/10' : ''}">
                    <td class="px-4 py-3">
                      <span class="font-bold text-primary block">${esc(s.username)} ${isMe ? '<span class="text-[10px] text-emerald-800 font-bold px-1.5 bg-emerald-100 rounded ml-1">(Sesi Ini)</span>' : ''}</span>
                      <span class="text-[10px] text-on-surface-variant font-mono">Token: ${esc(String(s.token || '').substring(0, 16))}...</span>
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-[16px] text-gray-600">${deviceText.toLowerCase().includes('mobile') || deviceText.toLowerCase().includes('safari') ? 'smartphone' : 'laptop'}</span>
                        <span class="font-medium text-gray-800">${esc(deviceText)}</span>
                      </div>
                    </td>
                    <td class="px-4 py-3 font-mono text-gray-600 tabular-nums">${esc(s.ipAddress || s.ip || '-')}</td>
                    <td class="px-4 py-3 text-gray-600 tabular-nums">${esc(App.util.formatTanggalDisplay(s.loginAt || s.loginTime))}</td>
                    <td class="px-4 py-3 text-gray-600 tabular-nums">${esc(App.util.formatTanggalDisplay(s.expiresAt || s.expiryTime))}</td>
                    <td class="px-4 py-3 text-center">
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">${esc(s.status || 'AKTIF')}</span>
                    </td>
                    <td class="px-4 py-3 text-right">
                      ${canRevoke ? `
                        <button type="button" onclick="App.revokeSession('${esc(s.token)}')" class="min-h-[44px] px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-all">
                          Cabut Sesi
                        </button>
                      ` : '<span class="text-[11px] text-slate-500">Hanya Superadmin</span>'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }
    cSessions.innerHTML = html;
  }

  function getDeadlockItems() {
    const db = State.getDb();
    if (Array.isArray(db.deadlockQueue)) {
      return db.deadlockQueue;
    }
    if (typeof State.isDemoMode === 'function' && State.isDemoMode() && typeof State.getDeadlockQueue === 'function') {
      return State.getDeadlockQueue();
    }
    return [];
  }

  function renderDeadlockBreakerSubTab() {
    const cDeadlock = document.getElementById('subtab-deadlock-content');
    if (!cDeadlock) return;

    const queue = getDeadlockItems();

    let html = `
      <div class="p-4 rounded-xl bg-amber-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2 shadow-sm">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-full bg-amber-800 text-amber-300 flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[24px]">gavel</span>
          </div>
          <div>
            <h3 class="font-display font-bold text-sm leading-tight">Deadlock Breaker - Otoritas Pengesahan Darurat Nasional</h3>
            <p class="text-xs text-amber-100 mt-0.5">Hak prerogatif Superadmin untuk memutus kebuntuan operasional dengan pencatatan audit permanen WORM.</p>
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
          <p class="text-xs text-on-surface-variant max-w-md">Tidak ada dokumen yang mengalami kebuntuan saat ini.</p>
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
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badgeColor}">${esc((item.typeLabel || item.type).toUpperCase())}</span>
                    <span class="text-[10px] text-gray-600 font-mono">${esc(App.util.formatTanggalDisplay(item.tanggal))}</span>
                  </div>
                  <div>
                    <span class="text-[11px] font-mono font-bold text-gray-700 block">${esc(item.nomor || item.id)}</span>
                    <h4 class="font-bold text-sm text-primary mt-0.5 leading-snug">${esc(item.perihal)}</h4>
                  </div>
                  <div class="text-xs text-on-surface-variant">
                    <span>Pemohon: <strong>${esc(item.pemohon)}</strong></span>
                    <span class="mx-1">&bull;</span>
                    <span>Wilayah: <strong>${esc(item.wilayah)}</strong></span>
                  </div>
                  <div class="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                    <span class="material-symbols-outlined text-[16px] text-amber-700 shrink-0">hourglass_top</span>
                    <span>Hambatan: <strong>${esc(item.stuckReason)}</strong></span>
                  </div>
                </div>
                <div class="pt-2 border-t border-surface-container flex items-center justify-end">
                  <button type="button" onclick="App.openDeadlockBreakerModal('${esc(item.type)}', '${esc(item.id)}')" class="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-900 hover:bg-amber-950 text-white font-bold text-xs shadow flex items-center justify-center gap-1.5 transition-all">
                    <span class="material-symbols-outlined text-[16px]">gavel</span>
                    <span>Ambil Alih &amp; Sahkan (Deadlock Breaker)</span>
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
    const labelText = url ? `Ganti File ${target.toUpperCase()}` : `Pilih File ${target.toUpperCase()}`;

    container.innerHTML = `
      <div class="flex items-center gap-3">
        <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
          <span class="material-symbols-outlined text-[16px]">upload_file</span>
          <span>${labelText}</span>
          <input type="file" id="${fileInputId}" accept="image/*" class="hidden">
        </label>
        ${url ? `
          <button type="button" onclick="App.clearUploadedImage('${target}')" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
            <span class="material-symbols-outlined text-[15px]">delete</span>
            <span>Hapus File</span>
          </button>
        ` : ''}
      </div>
      ${url ? `
        <div class="mt-2 p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
          <img src="${url}" alt="Preview ${target}" class="h-12 max-w-[140px] object-contain border border-dashed border-gray-300 p-1 rounded bg-white">
          <span class="text-[11px] text-gray-600 font-mono">Terpasang aktif</span>
        </div>
      ` : ''}
    `;

    const newFileInput = document.getElementById(fileInputId);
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
    const targetUrlInputId = target === 'stempel' ? 'settings-stempel-url' : (target === 'ketua' ? 'settings-ketua-ttd-url' : 'settings-sek-ttd-url');
    const targetInput = document.getElementById(targetUrlInputId);
    if (targetInput) targetInput.value = '';
    updateUploadThumbnail(target, '');
    syncSettingsPreview();
  }

  function toggleTtdUploadView(roleType) {
    const isKetua = roleType === 'ketua';
    const modeSelect = document.getElementById(isKetua ? 'settings-ketua-ttd-mode' : 'settings-sek-ttd-mode');
    const uploadBox = document.getElementById(isKetua ? 'wrap-ketua-upload-box' : 'wrap-sek-upload-box');
    const spesimenSelect = document.getElementById(isKetua ? 'wrap-ketua-spesimen' : 'wrap-sek-spesimen');
    const sizeSliderWrap = document.getElementById(isKetua ? 'wrap-ketua-upload-size' : 'wrap-sek-upload-size');

    if (modeSelect && uploadBox) {
      const isUpload = modeSelect.value === 'upload';
      if (isUpload) {
        uploadBox.classList.remove('hidden');
        if (spesimenSelect) spesimenSelect.classList.add('hidden');
        if (sizeSliderWrap) sizeSliderWrap.classList.remove('hidden');
      } else {
        uploadBox.classList.add('hidden');
        if (spesimenSelect) spesimenSelect.classList.remove('hidden');
        if (sizeSliderWrap) sizeSliderWrap.classList.add('hidden');
      }
    }
    syncSettingsPreview();
  }

  function toggleStempelUploadView() {
    const modeSelect = document.getElementById('settings-stempel-mode');
    const uploadBox = document.getElementById('wrap-stempel-upload-box');
    const vektorControls = document.getElementById('wrap-stempel-vektor-controls');
    if (modeSelect && uploadBox) {
      const isUpload = modeSelect.value === 'upload';
      if (isUpload) {
        uploadBox.classList.remove('hidden');
        if (vektorControls) vektorControls.classList.add('hidden');
      } else {
        uploadBox.classList.add('hidden');
        if (vektorControls) vektorControls.classList.remove('hidden');
      }
    }
    syncSettingsPreview();
  }

  function collectSettingsForm(activeScope) {
    const ketumVal = document.getElementById('settings-ketum')?.value.trim() || '';
    const sekjenVal = document.getElementById('settings-sekjen')?.value.trim() || '';
    const kop3Val = document.getElementById('settings-kop3')?.value.trim() || document.getElementById('settings-ahu')?.value.trim() || '';
    return {
      scope: activeScope,
      ketuaUmum: ketumVal,
      ketuaNama: ketumVal,
      ketuaJabatan: document.getElementById('settings-ketua-jabatan')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW'),
      ketuaNia: document.getElementById('settings-ketua-nia')?.value.trim() || '',
      ketuaTtdMode: document.getElementById('settings-ketua-ttd-mode')?.value || 'spesimen',
      ketuaTtdUrl: document.getElementById('settings-ketua-ttd-url')?.value.trim() || '',
      ketuaTtdSize: Number(document.getElementById('settings-ketua-ttd-size')?.value) || 64,
      sekretarisJenderal: sekjenVal,
      sekretarisNama: sekjenVal,
      sekretarisJabatan: document.getElementById('settings-sek-jabatan')?.value.trim() || (activeScope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW'),
      sekretarisNia: document.getElementById('settings-sek-nia')?.value.trim() || '',
      sekretarisTtdMode: document.getElementById('settings-sek-ttd-mode')?.value || 'spesimen',
      sekretarisTtdUrl: document.getElementById('settings-sek-ttd-url')?.value.trim() || '',
      sekretarisTtdSize: Number(document.getElementById('settings-sek-ttd-size')?.value) || 64,
      bendaharaUmum: document.getElementById('settings-bendum')?.value.trim() || '',
      plafonKasTunai: Number(document.getElementById('settings-plafon-kas')?.value) || 2000000,
      logoLayout: document.getElementById('settings-logo-layout')?.value || 'left',
      logoSize: Number(document.getElementById('settings-logo-size')?.value) || 76,
      logoUrl: document.getElementById('settings-logo-url')?.value.trim() || './logo_apii.png',
      logoSecondaryUrl: document.getElementById('settings-logo-secondary-url')?.value.trim() || './logo_apii.png',
      kopBaris1: document.getElementById('settings-kop1')?.value.trim() || '',
      kopBaris2: document.getElementById('settings-kop2')?.value.trim() || '',
      kopBaris3: kop3Val,
      kopAhu: kop3Val,
      kopAlamat: document.getElementById('settings-alamat')?.value.trim() || '',
      kopTelepon: document.getElementById('settings-telepon')?.value.trim() || '',
      kopEmail: document.getElementById('settings-email')?.value.trim() || '',
      kopWebsite: document.getElementById('settings-website')?.value.trim() || '',
      kopDivider: document.getElementById('settings-kop-divider')?.value || 'double_black',
      fontFamily: document.getElementById('settings-font-family')?.value || 'times',
      fontSize: document.getElementById('settings-font-size')?.value || '12pt',
      lineSpacing: document.getElementById('settings-line-spacing')?.value || '1.25',
      kotaSurat: document.getElementById('settings-kota-surat')?.value.trim() || 'Jakarta',
      showBismillah: document.getElementById('settings-show-bismillah')?.checked !== false,
      showHijriDate: document.getElementById('settings-show-hijri')?.checked !== false,
      modelTtd: document.getElementById('settings-model-ttd')?.value || 'dual',
      spesimenTtdType: document.getElementById('settings-spesimen-ttd')?.value || 'digital_paraf',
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
  }

  function syncSettingsPreview() {
    const previewContainer = document.getElementById('settings-live-a4-preview');
    if (!previewContainer || typeof A4Lib === 'undefined') return;
    const activeScope = currentSettingsScope || 'DPP_PUSAT';
    const override = collectSettingsForm(activeScope);
    const dummyData = {
      nomorSurat: activeScope === 'DPP_PUSAT' ? '018/SM-DPP-APII/XI/2026' : `008/SM-${activeScope}/XI/2026`,
      lampiran: '1 Berkas Ketetapan',
      perihal: 'Instruksi Standardisasi Format Naskah Dinas & KOP Terpadu',
      tujuan: 'Seluruh Pimpinan Wilayah (DPW) & Divisi Kerja APII',
      isiSurat: 'Dewan Pengurus menetapkan standardisasi tata letak logo, KOP dinas, tipografi naskah, dan stempel digital basah sebagai pedoman resmi persuratan.'
    };
    previewContainer.innerHTML = A4Lib.buildA4DocumentHtml(dummyData, activeScope, override);
  }

  async function saveSettingsPayload(activeScope, newSettings, successMsg) {
    if (busy) return;
    busy = true;
    const btn = document.getElementById('btn-save-master-settings');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
    }
    try {
      const serverPayload = (typeof SistemModule !== 'undefined' && typeof SistemModule.toServerSettings === 'function')
        ? SistemModule.toServerSettings(newSettings)
        : newSettings;
      const res = await Repo.call('saveSettings', { wilayah_id: activeScope, settings: serverPayload });
      if (!res.ok) {
        App.showToast(res.error || 'Gagal menyimpan pengaturan.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.applySettingsToCache === 'function') {
        SistemModule.applySettingsToCache((res.data && res.data.settings) || serverPayload);
      }
      const auditRes = await Repo.call('getSettingsAudit', {});
      if (auditRes.ok && auditRes.data && Array.isArray(auditRes.data.list) && typeof SistemModule !== 'undefined' && typeof SistemModule.applySettingsAuditList === 'function') {
        SistemModule.applySettingsAuditList(auditRes.data.list);
      }
      App.showToast(successMsg || `Pengaturan ${activeScope} berhasil disimpan ke server!`);
      renderSettingsSubTab();
    } finally {
      busy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = `Simpan Perubahan (${activeScope})`;
      }
    }
  }

  function resetSettingsToDefault(scope) {
    const targetScope = scope || currentSettingsScope || 'DPP_PUSAT';
    App.openConfirmDialog(
      'Reset Layout & KOP Surat',
      `Apakah Anda yakin ingin mengatur ulang layout dan KOP untuk ${targetScope} ke konfigurasi standar default?`,
      async () => {
        const defaultBase = (targetScope === 'DPP_PUSAT') ? {
          scope: 'DPP_PUSAT', scopeLabel: 'DPP Pusat (Nasional)', level: 'DPP',
          logoUrl: './logo_apii.png', logoSecondaryUrl: './logo_apii.png', logoLayout: 'left', logoSize: 76,
          kopBaris1: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)', kopBaris2: 'DEWAN PENGURUS PUSAT',
          kopBaris3: 'SK KEMENKUMHAM RI NO. AHU-0014970.AH.01.04.TAHUN 2023',
          kopAlamat: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450',
          kopTelepon: '+62 813-5857-5678', kopEmail: 'sekretariat@apologetislamindonesia.or.id',
          kopWebsite: 'https://apologetislamindonesia.or.id', kopDivider: 'double_black',
          fontFamily: 'times', fontSize: '12pt', lineSpacing: '1.25', showBismillah: true, showHijriDate: true, kotaSurat: 'Jakarta',
          modelTtd: 'dual', spesimenTtdType: 'digital_paraf', stempelAktif: true, stempelMode: 'vektor',
          stempelTeksLuar: 'YAYASAN APOLOGET ISLAM INDONESIA', stempelTeksDalam: 'DEWAN PENGURUS PUSAT',
          stempelWarna: '#065f46', stempelPosisi: 'overlap_left', stempelSize: 112, stempelOpacity: 85, stempelOffsetX: -24, stempelOffsetY: 8, stempelRotasi: -12,
          plafonKasTunai: 2000000
        } : {
          scope: targetScope, scopeLabel: targetScope, level: 'DPW',
          logoUrl: './logo_apii.png', logoSecondaryUrl: './logo_apii.png', logoLayout: 'left', logoSize: 76,
          kopBaris1: 'YAYASAN APOLOGET ISLAM INDONESIA (APII)', kopBaris2: `DEWAN PENGURUS WILAYAH (${targetScope})`,
          kopBaris3: `WILAYAH KERJA PERWAKILAN REGIONAL ${targetScope}`,
          kopAlamat: 'Graha Dakwah DPW Regional APII', kopTelepon: '+62 812-3456-7891',
          kopEmail: `dpw.${targetScope.toLowerCase()}@apologetislamindonesia.or.id`,
          kopWebsite: 'https://apologetislamindonesia.or.id', kopDivider: 'double_black',
          fontFamily: 'times', fontSize: '12pt', lineSpacing: '1.25', showBismillah: true, showHijriDate: true, kotaSurat: 'Kedudukan Wilayah',
          modelTtd: 'dual', spesimenTtdType: 'digital_paraf', stempelAktif: true, stempelMode: 'vektor',
          stempelTeksLuar: 'YAYASAN APOLOGET ISLAM INDONESIA', stempelTeksDalam: targetScope,
          stempelWarna: '#1e3a8a', stempelPosisi: 'overlap_left', stempelSize: 112, stempelOpacity: 85, stempelOffsetX: -24, stempelOffsetY: 8, stempelRotasi: -10,
          plafonKasTunai: 2000000
        };
        await saveSettingsPayload(targetScope, defaultBase, `Pengaturan ${targetScope} diatur ulang ke standar default.`);
      }
    );
  }

  async function saveMasterSettings() {
    const activeScope = currentSettingsScope || 'DPP_PUSAT';
    const newSettings = collectSettingsForm(activeScope);
    await saveSettingsPayload(activeScope, newSettings, `Master Pengaturan & KOP untuk ${activeScope} berhasil disimpan!`);
  }

  function renderSettingsSubTab() {
    const cSettings = document.getElementById('subtab-settings-content');
    if (!cSettings) return;

    const db = State.getDb();
    const activeScope = currentSettingsScope || db.settings?.activeSettingsScope || 'DPP_PUSAT';
    const s = State.getTenantSettings(activeScope);
    const audits = State.getSettingsAudit();
    const isSuperadmin = Auth.getCurrentUser()?.role === 'superadmin';

    const wilayahList = db.wilayah || [];
    const scopes = [{ code: 'DPP_PUSAT', label: 'DPP Pusat (Nasional)', level: 'DPP' }];
    wilayahList.forEach(w => {
      if (w.code !== 'DPP_PUSAT' && !scopes.some(sc => sc.code === w.code)) {
        scopes.push({ code: w.code, label: w.name, level: 'DPW' });
      }
    });

    const html = `
      <div class="flex flex-col gap-5">
        <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[20px]">tune</span>
              <h3 class="font-display font-bold text-sm text-primary">Master Tata Letak Logo, KOP, Tipografi &amp; Stempel Resmi</h3>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Sesuaikan layout naskah, KOP surat resmi A4, stempel digital, dan tanda tangan.</p>
          </div>
          ${isSuperadmin ? `
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="App.resetSettingsToDefault('${esc(activeScope)}')" class="min-h-[44px] px-3 py-1.5 rounded-xl border border-surface-container-high text-xs font-semibold hover:bg-surface-container text-gray-700 flex items-center gap-1 transition-all">
                <span class="material-symbols-outlined text-[15px]">restart_alt</span>
                <span>Reset Standar</span>
              </button>
              <button type="button" id="btn-save-master-settings" onclick="App.saveMasterSettings()" class="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 transition-all">
                <span class="material-symbols-outlined text-[16px]">save</span>
                <span>Simpan Perubahan (${esc(activeScope)})</span>
              </button>
            </div>
          ` : ''}
        </div>

        <div class="flex items-center gap-2 overflow-x-auto pb-1">
          ${scopes.map(sc => {
            const isActive = sc.code === activeScope;
            return `
              <button type="button" onclick="App.switchSettingsScope('${esc(sc.code)}')" class="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${isActive ? 'bg-primary text-white shadow-sm ring-2 ring-primary/30' : 'bg-surface-container-lowest border border-surface-container hover:bg-surface-container text-on-surface'}">
                <span class="material-symbols-outlined text-[16px]">${sc.level === 'DPP' ? 'account_balance' : 'domain'}</span>
                <span>${esc(sc.label)}</span>
                <span class="text-[10px] font-mono px-1.5 rounded ${isActive ? 'bg-white/20 text-white' : 'bg-surface-container-high text-gray-600'}">${esc(sc.code)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form id="form-master-settings" onsubmit="event.preventDefault(); App.saveMasterSettings();" class="xl:col-span-7 flex flex-col gap-4">
            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <h4 class="font-display font-bold text-xs text-primary uppercase border-b border-surface-container pb-2">1. Pimpinan Penandatangan &amp; Batas Kas (${esc(activeScope)})</h4>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Ketua &amp; Gelar *</label>
                  <input type="text" id="settings-ketum" required value="${esc(s.ketuaNama || s.ketuaUmum || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Jabatan Ketua *</label>
                  <input type="text" id="settings-ketua-jabatan" required value="${esc(s.ketuaJabatan || (activeScope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW'))}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">NIA Ketua *</label>
                  <input type="text" id="settings-ketua-nia" required value="${esc(s.ketuaNia || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Sekretaris *</label>
                  <input type="text" id="settings-sekjen" required value="${esc(s.sekretarisNama || s.sekretarisJenderal || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Jabatan Sekretaris *</label>
                  <input type="text" id="settings-sek-jabatan" required value="${esc(s.sekretarisJabatan || (activeScope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW'))}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">NIA Sekretaris *</label>
                  <input type="text" id="settings-sek-nia" required value="${esc(s.sekretarisNia || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Nama Bendahara *</label>
                  <input type="text" id="settings-bendum" required value="${esc(s.bendaharaUmum || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Batas Plafon Kas Tunai (Rp) *</label>
                  <input type="number" id="settings-plafon-kas" required min="100000" step="100000" value="${Number(s.plafonKasTunai || 2000000)}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono font-bold">
                </div>
              </div>
            </div>

            <div class="p-4 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col gap-3">
              <h4 class="font-display font-bold text-xs text-primary uppercase border-b border-surface-container pb-2">2. Logo &amp; KOP Surat</h4>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Layout Logo</label>
                  <select id="settings-logo-layout" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-semibold">
                    <option value="left" ${s.logoLayout === 'left' ? 'selected' : ''}>Standar Kiri</option>
                    <option value="center" ${s.logoLayout === 'center' ? 'selected' : ''}>Tengah / Formal</option>
                    <option value="dual" ${s.logoLayout === 'dual' ? 'selected' : ''}>Dual Logo</option>
                    <option value="right" ${s.logoLayout === 'right' ? 'selected' : ''}>Kanan</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran Logo: <span id="lbl-logo-size" class="font-mono font-bold">${Number(s.logoSize || 76)}px</span></label>
                  <input type="range" id="settings-logo-size" min="60" max="105" step="2" value="${Number(s.logoSize || 76)}" oninput="document.getElementById('lbl-logo-size').textContent = this.value + 'px'" class="w-full mt-2 accent-primary">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">URL Logo Utama</label>
                  <input type="text" id="settings-logo-url" value="${esc(s.logoUrl || './logo_apii.png')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">URL Logo Sekunder</label>
                  <input type="text" id="settings-logo-secondary-url" value="${esc(s.logoSecondaryUrl || './logo_apii.png')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 1</label>
                  <input type="text" id="settings-kop1" value="${esc(s.kopBaris1 || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 2</label>
                  <input type="text" id="settings-kop2" value="${esc(s.kopBaris2 || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-bold">
                </div>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-on-surface mb-1">KOP Baris 3</label>
                <input type="text" id="settings-kop3" value="${esc(s.kopBaris3 || s.kopAhu || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
              </div>
              <div>
                <label class="block text-[11px] font-bold text-on-surface mb-1">Alamat Sekretariat KOP</label>
                <input type="text" id="settings-alamat" value="${esc(s.kopAlamat || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Telepon KOP</label>
                  <input type="text" id="settings-telepon" value="${esc(s.kopTelepon || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Email KOP</label>
                  <input type="email" id="settings-email" value="${esc(s.kopEmail || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Website</label>
                  <input type="text" id="settings-website" value="${esc(s.kopWebsite || '')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-mono">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Garis KOP</label>
                  <select id="settings-kop-divider" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="double_black" ${s.kopDivider === 'double_black' ? 'selected' : ''}>Ganda Hitam</option>
                    <option value="single_emerald" ${s.kopDivider === 'single_emerald' ? 'selected' : ''}>Emerald</option>
                    <option value="classic_gold" ${s.kopDivider === 'classic_gold' ? 'selected' : ''}>Emas</option>
                    <option value="thick_simple" ${s.kopDivider === 'thick_simple' ? 'selected' : ''}>Tebal Hitam</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Font</label>
                  <select id="settings-font-family" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="times" ${s.fontFamily === 'times' ? 'selected' : ''}>Times New Roman</option>
                    <option value="arial" ${s.fontFamily === 'arial' ? 'selected' : ''}>Arial</option>
                    <option value="calibri" ${s.fontFamily === 'calibri' ? 'selected' : ''}>Calibri</option>
                    <option value="amiri" ${s.fontFamily === 'amiri' ? 'selected' : ''}>Amiri</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran</label>
                  <select id="settings-font-size" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="12pt" ${s.fontSize === '12pt' ? 'selected' : ''}>12 pt</option>
                    <option value="11pt" ${s.fontSize === '11pt' ? 'selected' : ''}>11 pt</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Kota TTD</label>
                  <input type="text" id="settings-kota-surat" value="${esc(s.kotaSurat || 'Jakarta')}" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Spasi Baris Naskah</label>
                  <select id="settings-line-spacing" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="1.15" ${s.lineSpacing === '1.15' ? 'selected' : ''}>1.15 (Padat)</option>
                    <option value="1.25" ${!s.lineSpacing || s.lineSpacing === '1.25' ? 'selected' : ''}>1.25 (Standar Dinas)</option>
                    <option value="1.5" ${s.lineSpacing === '1.5' ? 'selected' : ''}>1.50 (Lega)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-on-surface mb-1">Model Penandatanganan</label>
                  <select id="settings-model-ttd" class="w-full min-h-[44px] px-2 py-1.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs">
                    <option value="dual" ${s.modelTtd !== 'single' ? 'selected' : ''}>Ganda (Ketua &amp; Sekretaris)</option>
                    <option value="single" ${s.modelTtd === 'single' ? 'selected' : ''}>Tunggal (Ketua)</option>
                  </select>
                </div>
              </div>

              <!-- TANDA TANGAN KETUA -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-primary text-[16px]">draw</span>
                    <h5 class="font-bold text-xs text-primary">Tanda Tangan Ketua (${esc(s.ketuaNama || 'Ketua')})</h5>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-slate-700">Ketua Umum / Wilayah</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Sumber / Tipe Tanda Tangan</label>
                    <select id="settings-ketua-ttd-mode" onchange="App.toggleTtdUploadView('ketua')" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="spesimen" ${s.ketuaTtdMode !== 'upload' ? 'selected' : ''}>Spesimen TTE Digital Otomatis</option>
                      <option value="upload" ${s.ketuaTtdMode === 'upload' ? 'selected' : ''}>Unggah File Gambar TTD (PNG Transparan / Scan)</option>
                    </select>
                  </div>
                  <div id="wrap-ketua-spesimen" class="${s.ketuaTtdMode === 'upload' ? 'hidden' : ''}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Gaya Spesimen Digital</label>
                    <select id="settings-spesimen-ttd" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="digital_paraf" ${s.spesimenTtdType === 'digital_paraf' ? 'selected' : ''}>Paraf Digital Kaligrafi</option>
                      <option value="qr_tte" ${s.spesimenTtdType === 'qr_tte' ? 'selected' : ''}>Barcode QR TTE Terverifikasi</option>
                      <option value="kombinasi" ${s.spesimenTtdType === 'kombinasi' ? 'selected' : ''}>Kombinasi TTD &amp; Badge Verifikasi</option>
                    </select>
                  </div>
                  <div id="wrap-ketua-upload-size" class="${s.ketuaTtdMode === 'upload' ? '' : 'hidden'}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Tinggi Gambar TTD: <span id="lbl-ketua-ttd-size" class="text-primary font-mono font-bold">${Number(s.ketuaTtdSize || 64)}px</span></label>
                    <input type="range" id="settings-ketua-ttd-size" min="36" max="120" step="2" value="${Number(s.ketuaTtdSize || 64)}" oninput="document.getElementById('lbl-ketua-ttd-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>
                <div id="wrap-ketua-upload-box" class="pt-2 border-t border-surface-container ${s.ketuaTtdMode === 'upload' ? '' : 'hidden'} flex flex-col gap-2">
                  <input type="hidden" id="settings-ketua-ttd-url" value="${esc(s.ketuaTtdUrl || '')}">
                  <div id="preview-ketua-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.ketuaTtdUrl ? 'Ganti File KETUA' : 'Pilih File TTD Ketua'}</span>
                        <input type="file" id="upload-ketua-ttd" accept="image/*" class="hidden">
                      </label>
                      ${s.ketuaTtdUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('ketua')" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${s.ketuaTtdUrl ? `
                      <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
                        <img src="${esc(s.ketuaTtdUrl)}" alt="Pratinjau TTD Ketua" class="h-10 max-w-[140px] object-contain border border-dashed border-slate-300 p-1 rounded bg-white">
                        <span class="text-[11px] text-slate-600 font-mono">File TTD Ketua terpasang aktif</span>
                      </div>
                    ` : '<span class="text-[10px] text-slate-600 italic">Format disarankan: PNG transparan (latar belakang bening).</span>'}
                  </div>
                </div>
              </div>

              <!-- TANDA TANGAN SEKRETARIS -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-primary text-[16px]">draw</span>
                    <h5 class="font-bold text-xs text-primary">Tanda Tangan Sekretaris (${esc(s.sekretarisNama || 'Sekretaris')})</h5>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-slate-700">Sekretaris Jenderal / DPW</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Sumber / Tipe Tanda Tangan</label>
                    <select id="settings-sek-ttd-mode" onchange="App.toggleTtdUploadView('sekretaris')" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="spesimen" ${s.sekretarisTtdMode !== 'upload' ? 'selected' : ''}>Spesimen TTE Digital Otomatis</option>
                      <option value="upload" ${s.sekretarisTtdMode === 'upload' ? 'selected' : ''}>Unggah File Gambar TTD (PNG Transparan / Scan)</option>
                    </select>
                  </div>
                  <div id="wrap-sek-upload-size" class="${s.sekretarisTtdMode === 'upload' ? '' : 'hidden'}">
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Tinggi Gambar TTD: <span id="lbl-sek-ttd-size" class="text-primary font-mono font-bold">${Number(s.sekretarisTtdSize || 64)}px</span></label>
                    <input type="range" id="settings-sek-ttd-size" min="36" max="120" step="2" value="${Number(s.sekretarisTtdSize || 64)}" oninput="document.getElementById('lbl-sek-ttd-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>
                <div id="wrap-sek-upload-box" class="pt-2 border-t border-surface-container ${s.sekretarisTtdMode === 'upload' ? '' : 'hidden'} flex flex-col gap-2">
                  <input type="hidden" id="settings-sek-ttd-url" value="${esc(s.sekretarisTtdUrl || '')}">
                  <div id="preview-sek-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.sekretarisTtdUrl ? 'Ganti File SEKRETARIS' : 'Pilih File TTD Sekretaris'}</span>
                        <input type="file" id="upload-sek-ttd" accept="image/*" class="hidden">
                      </label>
                      ${s.sekretarisTtdUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('sekretaris')" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${s.sekretarisTtdUrl ? `
                      <div class="p-2 rounded-lg bg-surface-container-lowest border border-surface-container flex items-center gap-2">
                        <img src="${esc(s.sekretarisTtdUrl)}" alt="Pratinjau TTD Sekretaris" class="h-10 max-w-[140px] object-contain border border-dashed border-slate-300 p-1 rounded bg-white">
                        <span class="text-[11px] text-slate-600 font-mono">File TTD Sekretaris terpasang aktif</span>
                      </div>
                    ` : '<span class="text-[10px] text-slate-600 italic">Format disarankan: PNG transparan.</span>'}
                  </div>
                </div>
              </div>

              <!-- STEMPEL DIGITAL BASAH -->
              <div class="p-3 rounded-xl bg-surface-container/40 border border-surface-container-high flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <label class="flex items-center gap-2 text-xs font-bold text-on-surface">
                    <input type="checkbox" id="settings-stempel-aktif" ${s.stempelAktif !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary">
                    <span>Aktifkan Stempel Resmi Organisasi</span>
                  </label>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-slate-700">Cap Basah Digital</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Mode / Tipe Stempel</label>
                    <select id="settings-stempel-mode" onchange="App.toggleStempelUploadView()" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="vektor" ${s.stempelMode !== 'upload' ? 'selected' : ''}>Generator Cap Basah Vektor APII (Otomatis)</option>
                      <option value="upload" ${s.stempelMode === 'upload' ? 'selected' : ''}>Unggah File Gambar Stempel Asli (PNG Transparan)</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Posisi Stempel</label>
                    <select id="settings-stempel-posisi" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-semibold">
                      <option value="overlap_left" ${s.stempelPosisi === 'overlap_left' ? 'selected' : ''}>Menimpa TTD Ketua Kiri (Standar Organisasi)</option>
                      <option value="center" ${s.stempelPosisi === 'center' ? 'selected' : ''}>Tepat di Tengah Area TTD</option>
                      <option value="beside" ${s.stempelPosisi === 'beside' ? 'selected' : ''}>Di Samping / Luar Area TTD</option>
                      <option value="custom" ${s.stempelPosisi === 'custom' ? 'selected' : ''}>Posisi Presisi Manual (Offset X / Y)</option>
                    </select>
                  </div>
                </div>
                <div id="wrap-stempel-upload-box" class="${s.stempelMode === 'upload' ? '' : 'hidden'} p-3 rounded-xl bg-surface-container-lowest border border-surface-container flex flex-col gap-2">
                  <input type="hidden" id="settings-stempel-url" value="${esc(s.stempelUrl || '')}">
                  <div id="preview-stempel-container" class="flex flex-col gap-2">
                    <div class="flex items-center gap-3">
                      <label class="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-container cursor-pointer flex items-center gap-1.5 transition-all shadow-sm">
                        <span class="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>${s.stempelUrl ? 'Ganti File STEMPEL' : 'Pilih File Stempel Resmi (PNG)'}</span>
                        <input type="file" id="upload-stempel-file" accept="image/*" class="hidden">
                      </label>
                      ${s.stempelUrl ? `
                        <button type="button" onclick="App.clearUploadedImage('stempel')" class="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1">
                          <span class="material-symbols-outlined text-[15px]">delete</span>
                          <span>Hapus File</span>
                        </button>
                      ` : ''}
                    </div>
                    ${s.stempelUrl ? `
                      <div class="p-2 rounded-lg bg-surface-container flex items-center gap-2">
                        <img src="${esc(s.stempelUrl)}" alt="Pratinjau File Stempel" class="w-12 h-12 object-contain border border-dashed border-slate-300 p-1 rounded bg-white">
                        <span class="text-[11px] text-slate-600 font-mono">File stempel aktif dipasang pada naskah</span>
                      </div>
                    ` : '<span class="text-[10px] text-slate-600 italic">Disarankan menggunakan file stempel berformat PNG transparan.</span>'}
                  </div>
                </div>
                <div id="wrap-stempel-vektor-controls" class="${s.stempelMode === 'upload' ? 'hidden' : ''} flex flex-col gap-3">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Teks Lingkar Luar Stempel</label>
                      <input type="text" id="settings-stempel-teks-luar" value="${esc(s.stempelTeksLuar || 'YAYASAN APOLOGET ISLAM INDONESIA')}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-bold uppercase">
                    </div>
                    <div>
                      <label class="block text-[11px] font-bold text-on-surface mb-1">Teks Lingkar Dalam Stempel</label>
                      <input type="text" id="settings-stempel-teks-dalam" value="${esc(s.stempelTeksDalam || (activeScope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : activeScope))}" class="w-full min-h-[44px] px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-xs font-bold uppercase">
                    </div>
                  </div>
                  <div class="flex items-center gap-3">
                    <label class="block text-[11px] font-bold text-on-surface">Warna Tinta Stempel:</label>
                    <input type="color" id="settings-stempel-warna" value="${esc(s.stempelWarna || '#065f46')}" class="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent">
                    <div class="flex items-center gap-2">
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#065f46'; App.syncSettingsPreview();" class="w-6 h-6 rounded-full bg-[#065f46] border border-white shadow-sm" title="Emerald APII" aria-label="Warna Emerald APII"></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#1e3a8a'; App.syncSettingsPreview();" class="w-6 h-6 rounded-full bg-[#1e3a8a] border border-white shadow-sm" title="Navy Wilayah" aria-label="Warna Navy Wilayah"></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#581c87'; App.syncSettingsPreview();" class="w-6 h-6 rounded-full bg-[#581c87] border border-white shadow-sm" title="Violet Klasik" aria-label="Warna Violet Klasik"></button>
                      <button type="button" onclick="document.getElementById('settings-stempel-warna').value='#000000'; App.syncSettingsPreview();" class="w-6 h-6 rounded-full bg-black border border-white shadow-sm" title="Hitam" aria-label="Warna Hitam"></button>
                    </div>
                  </div>
                </div>
                <div class="pt-3 border-t border-surface-container grid grid-cols-1 md:grid-cols-5 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Ukuran: <span id="lbl-stempel-size" class="text-primary font-mono font-bold">${Number(s.stempelSize || 112)}px</span></label>
                    <input type="range" id="settings-stempel-size" min="60" max="160" step="2" value="${Number(s.stempelSize || 112)}" oninput="document.getElementById('lbl-stempel-size').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Rotasi: <span id="lbl-stempel-rotasi" class="text-primary font-mono font-bold">${s.stempelRotasi !== undefined ? Number(s.stempelRotasi) : -12} deg</span></label>
                    <input type="range" id="settings-stempel-rotasi" min="-30" max="30" step="1" value="${s.stempelRotasi !== undefined ? Number(s.stempelRotasi) : -12}" oninput="document.getElementById('lbl-stempel-rotasi').textContent = this.value + ' deg'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Opasitas: <span id="lbl-stempel-opacity" class="text-primary font-mono font-bold">${s.stempelOpacity !== undefined ? Number(s.stempelOpacity) : 85}%</span></label>
                    <input type="range" id="settings-stempel-opacity" min="40" max="100" step="5" value="${s.stempelOpacity !== undefined ? Number(s.stempelOpacity) : 85}" oninput="document.getElementById('lbl-stempel-opacity').textContent = this.value + '%'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Offset X: <span id="lbl-stempel-offset-x" class="text-primary font-mono font-bold">${s.stempelOffsetX !== undefined ? Number(s.stempelOffsetX) : -24}px</span></label>
                    <input type="range" id="settings-stempel-offset-x" min="-80" max="80" step="2" value="${s.stempelOffsetX !== undefined ? Number(s.stempelOffsetX) : -24}" oninput="document.getElementById('lbl-stempel-offset-x').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-on-surface mb-1">Offset Y: <span id="lbl-stempel-offset-y" class="text-primary font-mono font-bold">${s.stempelOffsetY !== undefined ? Number(s.stempelOffsetY) : 8}px</span></label>
                    <input type="range" id="settings-stempel-offset-y" min="-40" max="60" step="2" value="${s.stempelOffsetY !== undefined ? Number(s.stempelOffsetY) : 8}" oninput="document.getElementById('lbl-stempel-offset-y').textContent = this.value + 'px'" class="w-full accent-primary mt-1">
                  </div>
                </div>
              </div>

              <div class="flex flex-wrap gap-4 pt-1">
                <label class="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" id="settings-show-bismillah" ${s.showBismillah !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary">
                  <span>Tampilkan Basmalah Arab</span>
                </label>
                <label class="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" id="settings-show-hijri" ${s.showHijriDate !== false ? 'checked' : ''} class="w-4 h-4 rounded text-primary">
                  <span>Tampilkan Tanggal Hijriah</span>
                </label>
              </div>
            </div>
          </form>

          <div class="xl:col-span-5 flex flex-col gap-3">
            <div class="p-3 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center justify-between">
              <span>Pratinjau KOP &amp; Tata Letak A4</span>
              <button type="button" onclick="App.syncSettingsPreview()" class="min-h-[44px] px-3 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-semibold">Segarkan Pratinjau</button>
            </div>
            <div id="settings-live-a4-preview" class="p-3 rounded-xl bg-slate-200 overflow-x-auto max-h-[540px] overflow-y-auto"></div>
            <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
              <h4 class="font-display font-bold text-xs text-primary uppercase mb-2">Riwayat Perubahan Pengaturan (${audits.length})</h4>
              <div class="max-h-48 overflow-y-auto divide-y divide-slate-100 text-[11px]">
                ${audits.length === 0
                  ? '<p class="text-slate-600 py-2">Belum ada catatan perubahan pengaturan.</p>'
                  : audits.slice(0, 15).map(a => `
                    <div class="py-1.5">
                      <span class="font-mono font-bold text-slate-900">${esc(a.key)}</span>
                      <span class="text-slate-600"> oleh ${esc(a.changedBy)} (${esc(App.util.formatTanggalDisplay(a.timestamp))})</span>
                    </div>
                  `).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    cSettings.innerHTML = html;

    const formEl = document.getElementById('form-master-settings');
    if (formEl) {
      formEl.querySelectorAll('input, select').forEach(el => {
        el.addEventListener('input', syncSettingsPreview);
        el.addEventListener('change', syncSettingsPreview);
      });
    }

    const bindUploadInput = (inputId, urlId, thumbTarget) => {
      const el = document.getElementById(inputId);
      if (el) {
        el.addEventListener('change', (e) => {
          handleImageFileUpload(e.target, urlId, (url) => {
            updateUploadThumbnail(thumbTarget, url);
            syncSettingsPreview();
          });
        });
      }
    };
    bindUploadInput('upload-ketua-ttd', 'settings-ketua-ttd-url', 'ketua');
    bindUploadInput('upload-sek-ttd', 'settings-sek-ttd-url', 'sekretaris');
    bindUploadInput('upload-stempel-file', 'settings-stempel-url', 'stempel');

    syncSettingsPreview();
  }

  function renderWilayahSubTab() {
    const cWilayah = document.getElementById('subtab-wilayah-content');
    if (!cWilayah) return;

    const db = State.getDb();
    const wilayahList = db.wilayah || [];
    const accounts = Auth.getAllAccounts();
    const isSuperadmin = Auth.getCurrentUser()?.role === 'superadmin';

    let html = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h3 class="font-display font-bold text-sm text-primary">Federasi Wilayah Nasional (DPP Pusat &amp; ${Math.max(0, wilayahList.length - 1)} DPW)</h3>
          <p class="text-xs text-on-surface-variant">Setiap wilayah memiliki yurisdiksi, kas 4 kantong, dan template KOP surat terisolasi.</p>
        </div>
        ${isSuperadmin ? `
          <button type="button" onclick="App.openTambahWilayahModal()" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-container shadow flex items-center gap-1.5 shrink-0 transition-all">
            <span class="material-symbols-outlined text-[16px]">domain_add</span>
            <span>+ Daftarkan Wilayah (DPW) Baru</span>
          </button>
        ` : ''}
      </div>
    `;

    if (wilayahList.length === 0) {
      html += '<div class="p-8 rounded-xl bg-white border border-slate-200 text-center text-xs text-slate-600">Belum ada data wilayah federasi.</div>';
    } else {
      html += `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${wilayahList.map(w => {
            const userCount = accounts.filter(u => u.tenantId === w.code).length;
            const isPusat = w.code === 'DPP_PUSAT';
            return `
              <div class="p-5 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-sm flex flex-col justify-between gap-4">
                <div class="flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold ${isPusat ? 'bg-primary text-white' : 'bg-emerald-100 text-emerald-900 border border-emerald-300'}">${esc(w.code)}</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">AKTIF</span>
                  </div>
                  <div>
                    <h4 class="font-display font-bold text-base text-primary">${esc(w.name)}</h4>
                    <span class="text-xs font-mono text-gray-600">Slug: /${esc(w.slug || 'wilayah')}</span>
                  </div>
                  <div class="text-xs text-on-surface-variant flex flex-col gap-1">
                    <span>Kota: <strong>${esc(w.city || '-')}</strong></span>
                    <span>Alamat: ${esc(w.address || '-')}</span>
                  </div>
                </div>
                <div class="pt-3 border-t border-surface-container flex items-center justify-between text-xs">
                  <span class="text-gray-600">Alokasi Roster:</span>
                  <span class="font-bold text-primary">${userCount} Pengurus</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
    cWilayah.innerHTML = html;
  }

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
          <p class="text-xs text-slate-600">Artikel dan maklumat yang diterbitkan tampil di Portal Publik.</p>
        </div>
        ${!isRo ? `
          <button type="button" onclick="App.openTambahWartaCmsModal()" class="min-h-[44px] px-4 py-2 rounded bg-[#064E3B] text-white font-bold text-xs hover:bg-[#003527] shadow-sm flex items-center gap-1.5 shrink-0 transition-colors">
            <span class="material-symbols-outlined text-[16px]">edit_note</span>
            <span>+ Tulis Warta / Maklumat Live</span>
          </button>
        ` : ''}
      </div>
    `;

    if (cmsList.length === 0) {
      html += '<div class="p-8 rounded-xl bg-white border border-slate-200 text-center text-xs text-slate-600">Belum ada artikel warta atau maklumat yang diterbitkan.</div>';
    } else {
      html += `
        <div class="flex flex-col gap-3">
          ${cmsList.map(p => `
            <div class="p-4 rounded-lg bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm">
              <div class="flex-1">
                <div class="flex items-center gap-2 mb-1">
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900">${esc(p.kategori)}</span>
                  <span class="tabular-nums text-[10px] text-slate-600 font-mono">${esc(App.util.formatTanggalDisplay(p.tanggal))}</span>
                  <span class="text-[10px] text-slate-600">&bull; Penulis: ${esc(p.penulis || 'Humas DPP')}</span>
                </div>
                <h4 class="font-bold text-sm text-slate-900">${esc(p.judul)}</h4>
                <p class="text-slate-600 mt-1 leading-relaxed">${esc(p.ringkasan)}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <span class="px-2 py-1 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px] font-bold">${esc(p.status || 'PUBLISHED')}</span>
                <button type="button" onclick="App.broadcastCmsWa('${esc(p.id)}')" class="min-h-[44px] px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1 transition-colors">
                  <span class="material-symbols-outlined text-[15px]">campaign</span>
                  <span>Broadcast WA Jamaah</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }
    cCms.innerHTML = html;
  }

  function renderDriveSubTab() {
    const cDrive = document.getElementById('subtab-drive-content');
    if (!cDrive) return;

    const db = State.getDb();
    const quota = db.driveQuota || { usedMb: 0, limitMb: 15360, warningThresholdPct: 80, criticalThresholdPct: 90, recycleBinRetentionDays: 30, recycleBin: [] };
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
          <span class="tabular-nums text-slate-700 font-semibold">${usedGb} GB terpakai dari ${limitGb} GB (${pct}%)</span>
          <div class="w-full bg-slate-200 rounded-full h-2.5 mt-2 max-w-md overflow-hidden">
            <div class="${isCritical ? 'bg-red-700' : (isWarning ? 'bg-amber-600' : 'bg-[#064E3B]')} h-2.5 rounded-full" style="width: ${pct}%"></div>
          </div>
        </div>
        <div class="flex flex-col sm:items-end gap-1">
          <span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 font-bold text-[10px]">RECYCLE BIN ${quota.recycleBinRetentionDays || 30} HARI</span>
          <span class="text-[11px] text-slate-600 font-mono">${driveFiles.length} Berkas Terindeks</span>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
        ${canonicalFolders.map(f => {
          const count = driveFiles.filter(file => file.folder === f).length;
          return `
            <div class="p-3.5 rounded-lg bg-white border border-slate-200 flex flex-col items-center text-center gap-1.5 shadow-sm">
              <span class="material-symbols-outlined text-amber-700 text-[32px]">folder</span>
              <span class="text-[11px] font-bold font-mono text-slate-900 leading-tight break-all">${esc(f)}</span>
              <span class="tabular-nums text-[10px] text-slate-600 font-semibold">${count} Berkas</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h4 class="font-display font-bold text-xs text-slate-900 uppercase mb-3">Daftar Berkas Drive Vault</h4>
        ${driveFiles.length === 0
          ? '<p class="text-xs text-slate-600 py-4 text-center">Belum ada berkas tersimpan di Drive Vault untuk wilayah ini.</p>'
          : `<div class="divide-y divide-slate-200 text-xs">
              ${driveFiles.map(file => `
                <div class="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0">
                    <p class="font-bold text-slate-900 truncate">${esc(file.nama)}</p>
                    <p class="text-[11px] text-slate-600 font-mono">${esc(file.folder)} &bull; ${esc(file.ukuran)} &bull; ${esc(App.util.formatTanggalDisplay(file.tanggal))}</p>
                  </div>
                  <button type="button" data-drive-preview="${esc(file.fileId || file.id)}" class="min-h-[44px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs">Buka Berkas</button>
                </div>
              `).join('')}
            </div>`
        }
      </div>
    `;
    cDrive.innerHTML = html;

    cDrive.querySelectorAll('[data-drive-preview]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const fileId = btn.getAttribute('data-drive-preview');
        if (!fileId) return;
        btn.disabled = true;
        const orig = btn.textContent;
        btn.textContent = 'Memuat...';
        try {
          const res = await Repo.call('getDriveFile', { file_id: fileId });
          if (!res.ok) {
            App.showToast(res.error || 'Gagal membuka berkas Drive Vault.', 'error');
            return;
          }
          const dataUrl = res.data && (res.data.data_url || (res.data.base64_data && res.data.mime_type ? `data:${res.data.mime_type};base64,${res.data.base64_data}` : ''));
          if (dataUrl && typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(dataUrl, '_blank');
          } else {
            App.showToast(`Berkas ${res.data?.name || fileId} siap.`, 'success');
          }
        } finally {
          btn.disabled = false;
          btn.textContent = orig;
        }
      });
    });
  }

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
          <p class="text-xs text-slate-600">Prinsip WORM (Write-Once-Read-Many): Seluruh log tersimpan permanen.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <input type="text" placeholder="Cari aksi, user, atau entitas..." value="${esc(auditSearchQuery)}" oninput="App.filterAuditLogs(this.value)" class="min-h-[44px] px-3 py-1.5 rounded bg-white border border-slate-300 text-xs font-mono focus:ring-1 focus:ring-[#064E3B] focus:outline-none w-64">
          <button type="button" onclick="App.filterAuditLogs('SUPERADMIN_OVERRIDE')" class="min-h-[44px] px-3 py-1.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold text-xs shrink-0 transition-colors">
            Filter Override
          </button>
        </div>
      </div>
    `;

    if (logs.length === 0) {
      html += '<div class="p-8 rounded-xl bg-white border border-slate-200 text-center text-xs text-slate-600">Tidak ada log audit yang cocok atau peran Anda tidak memiliki akses log audit.</div>';
    } else {
      html += `
        <div class="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 font-bold text-slate-700 border-b border-slate-200">
              <tr>
                <th class="px-4 py-3">Waktu (WIB)</th>
                <th class="px-4 py-3">Aksi Sistem</th>
                <th class="px-4 py-3">Entitas &amp; Target</th>
                <th class="px-4 py-3">Pengguna</th>
                <th class="px-4 py-3">Rincian Data Forensik</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 font-mono text-[11px]">
              ${logs.map(l => {
                const isOverride = l.action === 'SUPERADMIN_OVERRIDE';
                const targetRef = l.recordId || l.entityId || '-';
                return `
                  <tr class="hover:bg-slate-50 transition-colors ${isOverride ? 'bg-amber-50 font-semibold' : ''}">
                    <td class="tabular-nums px-4 py-2.5 text-slate-600 whitespace-nowrap">${esc(App.util.formatTanggalDisplay(l.timestamp))}</td>
                    <td class="px-4 py-2.5">
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isOverride ? 'bg-amber-900 text-amber-100' : 'bg-slate-100 text-slate-800'}">${esc(l.action)}</span>
                    </td>
                    <td class="px-4 py-2.5 font-bold text-slate-900">${esc(l.entity)}: ${esc(targetRef)}</td>
                    <td class="px-4 py-2.5 text-slate-700">${esc(l.userId)}</td>
                    <td class="px-4 py-2.5 text-slate-600 truncate max-w-md" title="${esc(l.detailsJson || '')}">${esc(l.detailsJson || '{}')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }
    cAudit.innerHTML = html;
  }

  function filterAuditLogs(query) {
    auditSearchQuery = query;
    renderAuditSubTab();
  }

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
    setFormAlert('user-form-error', '');

    const selWilayah = document.getElementById('user-form-wilayah');
    if (selWilayah) {
      const wilayahList = App.util.getWilayahOptionsSafe();
      selWilayah.innerHTML = wilayahList.map(w => `<option value="${esc(w.code)}">${esc(w.name)} (${esc(w.code)})</option>`).join('');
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
      if (inputPhone) inputPhone.value = '';
      if (inputRole) inputRole.value = 'ketua_divisi';
      if (inputDivisi) inputDivisi.value = 'dakwah';
      onUserFormRoleChanged('ketua_divisi');
      if (selWilayah) selWilayah.value = 'DPP_PUSAT';
      if (inputStatus) inputStatus.value = 'active';
      if (inputPass) inputPass.value = '';
    }

    modal.classList.remove('hidden');
  }

  async function submitUserForm() {
    if (busy) return;
    setFormAlert('user-form-error', '');
    const inputId = document.getElementById('user-form-id');
    const inputName = document.getElementById('user-form-fullname');
    const inputUser = document.getElementById('user-form-username');
    const inputPhone = document.getElementById('user-form-phone');
    const inputRole = document.getElementById('user-form-role');
    const inputDivisi = document.getElementById('user-form-divisi');
    const inputWilayah = document.getElementById('user-form-wilayah');
    const inputStatus = document.getElementById('user-form-status');
    const inputPass = document.getElementById('user-form-password');

    const fullName = inputName?.value.trim() || '';
    const username = inputUser?.value.trim().toLowerCase() || '';
    if (!fullName || !username) {
      const msg = 'Nama lengkap dan username wajib diisi.';
      setFormAlert('user-form-error', msg);
      App.showToast(msg, 'error');
      return;
    }

    const role = inputRole?.value || 'anggota_divisi';
    const isKadivOrAnggota = role === 'ketua_divisi' || role === 'anggota_divisi';
    const divisiVal = isKadivOrAnggota ? (inputDivisi?.value || 'dakwah') : '';
    const phoneVal = inputPhone?.value.trim().replace(/[^0-9]/g, '') || '';
    const wilayahId = inputWilayah?.value || 'DPP_PUSAT';
    const isActive = inputStatus?.value === 'active';
    const passVal = inputPass?.value || '';

    const submitBtn = document.getElementById('btn-user-form-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan...';
    }

    try {
      const payload = {
        user_id: inputId?.value || undefined,
        wilayah_id: wilayahId,
        username,
        fullname: fullName,
        phone: phoneVal,
        role,
        divisi: divisiVal,
        is_active: isActive
      };
      if (passVal) payload.password = passVal;

      const res = await Repo.call('saveUser', payload);
      if (!res.ok) {
        const errMsg = res.error || 'Gagal menyimpan akun pengurus.';
        setFormAlert('user-form-error', errMsg);
        App.showToast(errMsg, 'error');
        return;
      }

      if (res.data && res.data.user && typeof SistemModule !== 'undefined' && typeof SistemModule.upsertUserInCache === 'function') {
        SistemModule.upsertUserInCache(res.data.user);
      }

      document.getElementById('modal-user-form')?.classList.add('hidden');
      App.showToast(`Akun pengurus ${fullName} berhasil disimpan!`);
      renderIamSubTab();

      if (res.data && res.data.temp_password) {
        showTempPasswordModal(username, fullName, res.data.temp_password, phoneVal);
      }
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Simpan Akun Pengurus';
      }
    }
  }

  async function toggleUserStatus(userId, targetActive) {
    if (busy) return;
    const user = Auth.getAllAccounts().find(u => u.id === userId);
    if (!user) return;
    busy = true;
    try {
      const res = await Repo.call('saveUser', {
        user_id: user.id,
        wilayah_id: user.tenantId || 'DPP_PUSAT',
        username: user.username,
        fullname: user.fullName,
        phone: user.phone || '',
        email: user.email || '',
        role: user.role,
        divisi: user.divisi || '',
        is_active: Boolean(targetActive)
      });
      if (!res.ok) {
        App.showToast(res.error || 'Gagal memperbarui status pengurus.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined') {
        if (res.data && res.data.user && typeof SistemModule.upsertUserInCache === 'function') {
          SistemModule.upsertUserInCache(res.data.user);
        }
        if (!targetActive && typeof SistemModule.removeSessionsFromCache === 'function') {
          SistemModule.removeSessionsFromCache([], s => s.userId === userId || s.username === user.username);
        }
      }
      App.showToast(`Status pengurus ${user.fullName} diubah menjadi: ${targetActive ? 'Aktif' : 'Demisioner'}.`);
      renderIamSubTab();
      renderSessionsSubTab();
    } finally {
      busy = false;
    }
  }

  function openResetPasswordModal(userId) {
    const user = Auth.getAllAccounts().find(u => u.id === userId);
    if (!user) return;
    const modal = document.getElementById('modal-reset-password');
    if (!modal) return;
    setFormAlert('reset-pwd-error', '');

    document.getElementById('reset-user-id').value = user.id;
    document.getElementById('reset-user-fullname').value = user.fullName + ' (' + user.role.toUpperCase() + ')';
    document.getElementById('reset-user-username').value = user.username;
    document.getElementById('reset-user-phone').value = user.phone || '';

    generateRandomTempPassword();
    modal.classList.remove('hidden');
  }

  function generateRandomTempPassword() {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const pass = 'APII@' + randomSuffix;
    const inputPass = document.getElementById('reset-new-password');
    if (inputPass) inputPass.value = pass;
  }

  function copyTempPassword(targetId) {
    const onceModal = document.getElementById('modal-temp-password-once');
    const onceInput = document.getElementById('temp-pwd-once-value');
    const resetInput = document.getElementById('reset-new-password');
    const inputPass = (targetId && document.getElementById(targetId))
      || (onceModal && !onceModal.classList.contains('hidden') && onceInput && onceInput.value ? onceInput : null)
      || resetInput
      || onceInput;
    if (!inputPass || !inputPass.value) return;
    if (typeof App !== 'undefined' && App.util && typeof App.util.copyTextSafe === 'function') {
      App.util.copyTextSafe(inputPass.value, inputPass, 'Kata sandi sementara berhasil disalin.');
      return;
    }
    if (typeof inputPass.select === 'function') inputPass.select();
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      Promise.resolve(navigator.clipboard.writeText(inputPass.value))
        .then(() => App.showToast('Kata sandi sementara berhasil disalin.'))
        .catch(() => App.showToast('Izin clipboard ditolak. Silakan salin secara manual.', 'warning'));
    }
  }

  async function submitResetPassword() {
    if (busy) return;
    setFormAlert('reset-pwd-error', '');
    const userId = document.getElementById('reset-user-id')?.value;
    const phone = document.getElementById('reset-user-phone')?.value;
    const username = document.getElementById('reset-user-username')?.value;
    const name = document.getElementById('reset-user-fullname')?.value;
    const newPass = document.getElementById('reset-new-password')?.value.trim();

    if (!newPass) {
      setFormAlert('reset-pwd-error', 'Kata sandi sementara baru wajib diisi.');
      return;
    }

    const submitBtn = document.getElementById('btn-reset-pwd-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mereset...';
    }
    try {
      const res = await Repo.call('resetUserPassword', {
        target_user_id: userId,
        new_temporary_password: newPass
      });
      if (!res.ok) {
        const msg = res.error || 'Gagal mereset kata sandi.';
        setFormAlert('reset-pwd-error', msg);
        App.showToast(msg, 'error');
        return;
      }
      const tempPass = (res.data && res.data.temp_password) || newPass;
      document.getElementById('modal-reset-password')?.classList.add('hidden');
      App.showToast(`Kata sandi untuk ${username} berhasil direset.`);
      showTempPasswordModal(username, name, tempPass, phone);
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Reset & Tampilkan Sandi';
      }
    }
  }

  function openDeadlockBreakerModal(docType, docId) {
    const queue = getDeadlockItems();
    const item = queue.find(q => q.type === docType && q.id === docId);
    if (!item) {
      App.showToast('Dokumen antrean kebuntuan tidak ditemukan.', 'error');
      return;
    }

    const modal = document.getElementById('modal-deadlock-breaker');
    if (!modal) return;
    setFormAlert('deadlock-form-error', '');

    document.getElementById('deadlock-doc-type').value = docType;
    document.getElementById('deadlock-doc-id').value = docId;
    document.getElementById('deadlock-doc-title').value = `[${item.typeLabel || docType}] ${item.nomor || docId} - ${item.perihal}`;
    document.getElementById('deadlock-reason').value = '';
    document.getElementById('deadlock-ref').value = 'SK-DPP/PLENO-DARURAT/XI/2026';
    document.getElementById('deadlock-agree').checked = false;

    modal.classList.remove('hidden');
  }

  async function submitDeadlockBreaker() {
    if (busy) return;
    setFormAlert('deadlock-form-error', '');
    const docType = document.getElementById('deadlock-doc-type')?.value;
    const docId = document.getElementById('deadlock-doc-id')?.value;
    const reason = document.getElementById('deadlock-reason')?.value.trim();
    const docRef = document.getElementById('deadlock-ref')?.value.trim();
    const agree = document.getElementById('deadlock-agree')?.checked;

    if (!agree) {
      setFormAlert('deadlock-form-error', 'Persetujuan tanggung jawab hukum darurat wajib dicentang.');
      return;
    }
    if (!reason || reason.length < 15) {
      setFormAlert('deadlock-form-error', 'Alasan kedaruratan wajib diisi minimal 15 karakter.');
      return;
    }

    const submitBtn = document.getElementById('btn-deadlock-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Memproses...';
    }
    try {
      const res = await Repo.call('executeDeadlockBreaker', {
        doc_type: docType,
        doc_id: docId,
        reason,
        doc_ref: docRef
      });
      if (!res.ok) {
        const msg = res.error || 'Gagal mengeksekusi pengesahan darurat.';
        setFormAlert('deadlock-form-error', msg);
        App.showToast(msg, 'error');
        return;
      }

      if (typeof SistemModule !== 'undefined' && typeof SistemModule.removeDeadlockFromCache === 'function') {
        SistemModule.removeDeadlockFromCache(docType, docId);
      }

      document.getElementById('modal-deadlock-breaker')?.classList.add('hidden');
      App.showToast('Deadlock Breaker berhasil. Dokumen disahkan darurat dan dicatat ke Audit Trail.');
      renderDeadlockBreakerSubTab();

      const targetKetum = App.util.resolveOfficerSafe('ketua', 'DPP_PUSAT');
      const msg = `*YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n*PEMBERITAHUAN DEADLOCK BREAKER*\n\nTipe: ${docType}\nID: ${docId}\nDasar: ${docRef}\nAlasan: ${reason}`;
      App.showWhatsAppRelayModal(targetKetum.name, targetKetum.roleLabel || targetKetum.role, targetKetum.phone, msg);
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Eksekusi Pengesahan Darurat';
      }
    }
  }

  function openTambahWilayahModal() {
    const user = Auth.getCurrentUser();
    if (!user || user.role !== 'superadmin') {
      App.showToast('Akses ditolak: Registrasi DPW baru merupakan hak Superadmin Nasional.', 'error');
      return;
    }
    const modal = document.getElementById('modal-wilayah-form');
    if (!modal) return;
    setFormAlert('wilayah-form-error', '');
    document.getElementById('wilayah-name').value = '';
    document.getElementById('wilayah-code').value = '';
    document.getElementById('wilayah-slug').value = '';
    document.getElementById('wilayah-city').value = '';
    document.getElementById('wilayah-phone').value = '';
    document.getElementById('wilayah-address').value = '';
    modal.classList.remove('hidden');
  }

  async function submitWilayahForm() {
    if (busy) return;
    setFormAlert('wilayah-form-error', '');
    const name = document.getElementById('wilayah-name')?.value.trim();
    const code = document.getElementById('wilayah-code')?.value.trim().toUpperCase();
    const slug = document.getElementById('wilayah-slug')?.value.trim().toLowerCase();
    const city = document.getElementById('wilayah-city')?.value.trim();
    const phone = document.getElementById('wilayah-phone')?.value.trim();
    const address = document.getElementById('wilayah-address')?.value.trim();

    if (!name || !code) {
      setFormAlert('wilayah-form-error', 'Nama wilayah dan kode unik DPW wajib diisi.');
      return;
    }

    const submitBtn = document.getElementById('btn-wilayah-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mendaftarkan...';
    }
    try {
      const res = await Repo.call('registerNewWilayah', {
        kode: code,
        nama: name,
        slug: slug || code.toLowerCase(),
        city: city || 'Ibu Kota Provinsi',
        phone: phone || '',
        alamat: address || ''
      });
      if (!res.ok) {
        const msg = res.error || 'Gagal mendaftarkan wilayah baru.';
        setFormAlert('wilayah-form-error', msg);
        App.showToast(msg, 'error');
        return;
      }

      const rawW = (res.data && res.data.wilayah) || { code, name, slug, city, phone, address };
      const newW = (typeof SistemModule !== 'undefined' && typeof SistemModule.upsertWilayahInCache === 'function')
        ? SistemModule.upsertWilayahInCache(rawW)
        : rawW;
      if (newW && typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS) && !CONFIG.TENANTS.some(t => t.code === newW.code)) {
        CONFIG.TENANTS.push(newW);
      }

      if (App.util && typeof App.util.setupTenantSwitcher === 'function') {
        App.util.setupTenantSwitcher();
      }
      document.getElementById('modal-wilayah-form')?.classList.add('hidden');
      App.showToast(`Wilayah ${name} (${code}) berhasil didaftarkan.`);
      renderWilayahSubTab();
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Daftarkan Wilayah';
      }
    }
  }

  async function revokeSession(token) {
    if (busy || !token) return;
    busy = true;
    try {
      const res = await Repo.call('revokeSession', { token });
      if (!res.ok) {
        App.showToast(res.error || 'Gagal mencabut sesi perangkat.', 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.removeSessionsFromCache === 'function') {
        SistemModule.removeSessionsFromCache([token]);
      }
      App.showToast('Izin sesi perangkat berhasil dicabut.');
      renderSessionsSubTab();
    } finally {
      busy = false;
    }
  }

  async function revokeAllOtherSessions() {
    if (busy) return;
    const cur = Auth.getCurrentUser();
    const curToken = Auth.getToken();
    const db = State.getDb();
    const others = (db.sessions || []).filter(s => s.token && s.token !== curToken && (!cur || s.username !== cur.username));
    if (others.length === 0) {
      App.showToast('Tidak ada sesi perangkat lain yang aktif.', 'warning');
      return;
    }
    busy = true;
    try {
      const results = await Promise.all(others.map(s => Repo.call('revokeSession', { token: s.token })));
      const okCount = results.filter(r => r && r.ok).length;
      const revokedTokens = others.filter((_, i) => results[i] && results[i].ok).map(s => s.token);
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.removeSessionsFromCache === 'function') {
        SistemModule.removeSessionsFromCache(revokedTokens);
      }
      App.showToast(`${okCount} sesi perangkat lain berhasil dicabut.`);
      renderSessionsSubTab();
    } finally {
      busy = false;
    }
  }

  function openTambahWartaCmsModal() {
    const user = Auth.getCurrentUser();
    if (!user || (!Auth.hasPermission('cms:write') && user.divisi !== 'humas' && user.divisi !== 'sosmed' && user.role !== 'superadmin')) {
      App.showToast('Akses ditolak: Hanya Humas, Sosmed, Sekretaris, atau Superadmin yang berwenang menerbitkan warta.', 'error');
      return;
    }
    const modal = document.getElementById('modal-cms-form');
    if (!modal) return;
    setFormAlert('cms-form-error', '');
    document.getElementById('cms-title').value = '';
    document.getElementById('cms-ringkasan').value = '';
    document.getElementById('cms-konten').value = '';
    document.getElementById('cms-kategori').value = 'Warta Dakwah';
    document.getElementById('cms-visibility').value = 'PUBLIC';
    modal.classList.remove('hidden');
  }

  async function submitCmsForm() {
    if (busy) return;
    setFormAlert('cms-form-error', '');
    const title = document.getElementById('cms-title')?.value.trim();
    const ringkasan = document.getElementById('cms-ringkasan')?.value.trim();
    const konten = document.getElementById('cms-konten')?.value.trim();
    const kategori = document.getElementById('cms-kategori')?.value || 'Warta Dakwah';
    const visibility = document.getElementById('cms-visibility')?.value || 'PUBLIC';

    if (!title || !ringkasan) {
      setFormAlert('cms-form-error', 'Judul dan ringkasan warta wajib diisi.');
      return;
    }

    const submitBtn = document.getElementById('btn-cms-submit');
    busy = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mempublikasikan...';
    }
    try {
      const user = Auth.getCurrentUser();
      const res = await Repo.call('savePublicContent', {
        wilayah_id: user?.tenantId || 'DPP_PUSAT',
        kategori,
        judul: title,
        ringkasan,
        konten: konten || ringkasan,
        visibility
      });
      if (!res.ok) {
        const msg = res.error || 'Gagal menerbitkan warta publik.';
        setFormAlert('cms-form-error', msg);
        App.showToast(msg, 'error');
        return;
      }
      if (typeof SistemModule !== 'undefined' && typeof SistemModule.upsertCmsInCache === 'function') {
        SistemModule.upsertCmsInCache(
          res.data && res.data.content,
          { id: 'CMS-' + Date.now(), tenantId: user?.tenantId || 'DPP_PUSAT', judul: title, kategori, penulis: user?.fullName || 'Humas', tanggal: App.util.formatTanggal(), ringkasan, konten: konten || ringkasan, status: 'PUBLISHED' }
        );
      }
      document.getElementById('modal-cms-form')?.classList.add('hidden');
      App.showToast('Warta berhasil dipublikasikan ke Portal Publik.');
      renderCmsSubTab();
    } finally {
      busy = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Publikasikan ke Publik';
      }
    }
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
