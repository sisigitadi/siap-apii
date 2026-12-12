/**
 * SIAP APII v3.3.1 Enterprise - Setup.gs
 * Inisialisasi Idempoten (setup), Fixture Dev/Demo (seedDevFixtures_), Public API & Superadmin Handlers
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan skrip terpasang di Google Sheets.');
  }

  Logger.log('=== MEMULAI SETUP IDEMPOTEN SIAP APII v3.2.0 ENTERPRISE ===');

  // Inisialisasi dan migrasi kolom tabel Google Sheets
  for (var tableName in TABLES_SCHEMA) {
    var sheet = ss.getSheetByName(tableName);
    var cols = TABLES_SCHEMA[tableName];

    if (!sheet) {
      sheet = ss.insertSheet(tableName);
      sheet.appendRow(cols);
      var headerRange = sheet.getRange(1, 1, 1, cols.length);
      headerRange.setBackground('#064E3B');
      headerRange.setFontColor('#FFFFFF');
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
      Logger.log('[NEW TABLE] ' + tableName + ' (' + cols.length + ' kolom)');
    } else if (sheet.getLastRow() === 0) {
      sheet.appendRow(cols);
      var emptyHeaderRange = sheet.getRange(1, 1, 1, cols.length);
      emptyHeaderRange.setBackground('#064E3B');
      emptyHeaderRange.setFontColor('#FFFFFF');
      emptyHeaderRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else {
      var currentLastCol = sheet.getLastColumn();
      var currentHeaders = currentLastCol > 0 ? sheet.getRange(1, 1, 1, currentLastCol).getValues()[0] : [];
      while (currentHeaders.length > 0 && String(currentHeaders[currentHeaders.length - 1] || '').trim() === '') {
        currentHeaders.pop();
      }
      var nextHeaderCol = currentHeaders.length + 1;
      for (var c = 0; c < cols.length; c++) {
        if (currentHeaders.indexOf(cols[c]) === -1) {
          var targetCell = sheet.getRange(1, nextHeaderCol);
          targetCell.setValue(cols[c]);
          targetCell.setBackground('#064E3B');
          targetCell.setFontColor('#FFFFFF');
          targetCell.setFontWeight('bold');
          currentHeaders.push(cols[c]);
          nextHeaderCol++;
        }
      }
    }
  }

  // Inisialisasi Master Data Wilayah (DPP Pusat & Pilot DPW Jabodetabek)
  var sheetWilayah = ss.getSheetByName('Sheet_Wilayah');
  if (sheetWilayah.getLastRow() <= 1) {
    sheetWilayah.appendRow(['DPP_PUSAT', 'Dewan Pimpinan Pusat (DPP)', 'DPP-APII', 'pusat', 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450', 'TRUE']);
    sheetWilayah.appendRow(['DPW_JABO', 'DPW Jabodetabek (Pilot Percontohan)', 'DPW-JABO', 'jabodetabek', 'Graha Dakwah DPW Jabodetabek, Jl. TB Simatupang No. 18, Jakarta Selatan 12560', 'TRUE']);
    Logger.log('[SEED WILAYAH] 2 Wilayah Awal (DPP Pusat & DPW Jabodetabek) Berhasil Ditambahkan');
  }

  // Inisialisasi 1 Akun Superadmin dengan sandi acak kriptografis
  var sheetUsers = ss.getSheetByName('Sheet_Users');
  var superadminCreated = false;
  var createdTempPass = null;
  if (sheetUsers.getLastRow() <= 1) {
    var randomPass = generateRandomPassword_(16);
    var passHash = hashPassword_(randomPass);
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    sheetUsers.appendRow([
      'USR-SUPERADMIN-01',
      'DPP_PUSAT',
      'admin',
      'Superadmin Nasional APII',
      'admin@apologetislamindonesia.org',
      '6281300000001',
      passHash,
      'superadmin',
      'ALL_PERMISSIONS',
      'TRUE',
      nowStr,
      '',
      'TRUE'
    ]);

    superadminCreated = true;
    createdTempPass = randomPass;
    Logger.log('[SETUP SUPERADMIN] Akun superadmin "admin" dibuat dengan sandi acak sementara (diserahkan pada return setup() dan wajib diganti saat login pertama).');
  }

  // Inisialisasi Rekening Bank Resmi
  var sheetAcc = ss.getSheetByName('Sheet_Accounts');
  if (sheetAcc.getLastRow() <= 1) {
    sheetAcc.appendRow(['ACC-01', 'DPP_PUSAT', 'Bank Syariah Indonesia (BSI)', '7770001497', 'Yayasan Apologet Islam Indonesia', 'BANK', 'TRUE']);
    sheetAcc.appendRow(['ACC-02', 'DPP_PUSAT', 'QRIS Kas Masuk Dakwah Nasional', 'NMID-APII-PUSAT', 'Yayasan Apologet Islam Indonesia', 'QRIS', 'TRUE']);
    sheetAcc.appendRow(['ACC-03', 'DPP_PUSAT', 'Kasir Tunai Kesekretariatan (Batas Rp 2 Juta)', 'CASH-BUFFER-PUSAT', 'Bendahara Umum', 'CASH', 'TRUE']);
  }

  // Inisialisasi Master Settings Awal
  var sheetSettings = ss.getSheetByName('Sheet_Settings');
  if (sheetSettings.getLastRow() <= 1) {
    var setNow = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    sheetSettings.appendRow(['PLAFON_KAS_TUNAI', '2000000', 'DPP_PUSAT', 'SYSTEM', setNow]);
    sheetSettings.appendRow(['KOP_BARIS_1', 'YAYASAN APOLOGET ISLAM INDONESIA (APII)', 'DPP_PUSAT', 'SYSTEM', setNow]);
    sheetSettings.appendRow(['KOP_ALAMAT', 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450', 'DPP_PUSAT', 'SYSTEM', setNow]);
  }

  // Inisialisasi Bank Dalil Awal (Knowledge Base)
  var sheetKb = ss.getSheetByName('Sheet_Knowledge_Base');
  if (sheetKb.getLastRow() <= 1) {
    sheetKb.appendRow([
      'KB-01',
      'Kristologi & Teologi Komparatif',
      'Ketuhanan Yesus dalam Perspektif Al-Qur\'an',
      'QS. Al-Ma\'idah: 72 - "Sesungguhnya telah kafirlah orang-orang yang berkata: Sesungguhnya Allah ialah Al-Masih putra Maryam..."',
      'Tafsir Ibnu Katsir Jilid 3 Hal 150',
      'Yesus, Nabi Isa, Ketuhanan, Tritunggal, Al-Maidah 72',
      'Divisi Litbang APII',
      Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
    ]);
  }

  SpreadsheetApp.flush();
  Logger.log('=== SETUP PARIPURNA SELESAI DENGAN SUKSES ===');
  var setupRes = {
    superadmin_created: superadminCreated,
    message: 'Setup tabel Google Sheets dan inisialisasi master data SIAP APII berhasil dilaksanakan.'
  };
  if (createdTempPass) {
    setupRes.temp_password = createdTempPass;
  }
  return apiOk_(setupRes);
}

function relativeDateObj_(daysOffset) {
  return new Date(new Date().getTime() + (daysOffset || 0) * 86400000);
}

function relativeDateStr_(daysOffset, withTime) {
  var d = relativeDateObj_(daysOffset);
  return Utilities.formatDate(d, 'Asia/Jakarta', withTime ? 'dd-MM-yyyy HH:mm:ss' : 'dd-MM-yyyy');
}

function formatIndoDateStr_(daysOffset) {
  var d = relativeDateObj_(daysOffset);
  var dayNum = d.getDate();
  var monthName = (typeof NAMA_BULAN_MASEHI !== 'undefined' && NAMA_BULAN_MASEHI[d.getMonth()])
    ? NAMA_BULAN_MASEHI[d.getMonth()]
    : Utilities.formatDate(d, 'Asia/Jakarta', 'MM');
  return dayNum + ' ' + monthName + ' ' + d.getFullYear();
}

/**
 * Seeding Fixture Dev/Demo (21 Akun Roster Demo123 + Data Sampel)
 * HANYA dipanggil secara eksplisit oleh dev-server atau test harness, TIDAK pernah oleh setup().
 */
function seedDevFixtures_() {
  var allowDevSeed = PropertiesService.getScriptProperties().getProperty('ALLOW_DEV_SEED');
  if (allowDevSeed !== 'TRUE') {
    throw new Error('FORBIDDEN: seedDevFixtures_() ditolak karena ScriptProperty ALLOW_DEV_SEED tidak bernilai TRUE.');
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss || !ss.getSheetByName('Sheet_Users')) {
    setup();
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }

  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var demoPass = 'Demo123';
  var demoHash = '';

  var d0 = relativeDateStr_(0, false);
  var d0Time = relativeDateStr_(0, true);
  var dMinus1 = relativeDateStr_(-1, false);
  var dMinus1Time = relativeDateStr_(-1, true);
  var dMinus2 = relativeDateStr_(-2, false);
  var dMinus2Time = relativeDateStr_(-2, true);
  var dMinus3 = relativeDateStr_(-3, false);
  var dMinus3Time = relativeDateStr_(-3, true);
  var dPlus5 = relativeDateStr_(5, false);
  var dPlus7 = relativeDateStr_(7, false);

  var roster = [
    ['USR-SUPERADMIN-01', 'DPP_PUSAT', 'admin', 'Super Administrator Nasional', 'admin@apologetislamindonesia.org', '6281300000001', demoHash, 'superadmin', 'ALL_PERMISSIONS', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-002', 'DPP_PUSAT', 'ketua', 'Ustadz Dio Pratama', 'ketua@apologetislamindonesia.org', '6281358575678', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-003', 'DPP_PUSAT', 'sekretaris', 'Ust. M. Ridwan, S.Pd.I.', 'sekretaris@apologetislamindonesia.org', '6281298765432', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-004', 'DPP_PUSAT', 'bendahara', 'H. Syamsuddin, S.E., Ak.', 'bendahara@apologetislamindonesia.org', '6281287654321', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-005', 'DPP_PUSAT', 'pembina', 'Prof. Dr. K.H. Ma\'ruf Syafi\'i', 'pembina@apologetislamindonesia.org', '628111222333', demoHash, 'pembina', 'READ_ONLY_MACRO', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-006', 'DPP_PUSAT', 'pengawas', 'Drs. H. Sudirman, Ak., CA', 'pengawas@apologetislamindonesia.org', '628111444555', demoHash, 'pengawas', 'READ_ONLY_AUDIT', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-007', 'DPP_PUSAT', 'kadiv_humas', 'Ilham Kurniawan, S.I.Kom.', 'humas@apologetislamindonesia.org', '6281234567801', demoHash, 'ketua_divisi', 'DIVISI_HUMAS', 'TRUE', nowStr, 'humas', 'FALSE'],
    ['USR-008', 'DPP_PUSAT', 'kadiv_litbang', 'Ust. Dani Ramadhan, M.Ag.', 'litbang@apologetislamindonesia.org', '6281234567802', demoHash, 'ketua_divisi', 'DIVISI_LITBANG', 'TRUE', nowStr, 'litbang', 'FALSE'],
    ['USR-009', 'DPP_PUSAT', 'kadiv_sosmed', 'Ahmad Farhan, S.Kom.', 'sosmed@apologetislamindonesia.org', '6281234567803', demoHash, 'ketua_divisi', 'DIVISI_SOSMED', 'TRUE', nowStr, 'sosmed', 'FALSE'],
    ['USR-010', 'DPP_PUSAT', 'kadiv_dakwah', 'Ust. Yohanes Fachruddin', 'dakwah@apologetislamindonesia.org', '6281234567804', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-011', 'DPP_PUSAT', 'kadiv_bisnis', 'H. Bambang Hermawan', 'bisnis@apologetislamindonesia.org', '6281234567805', demoHash, 'ketua_divisi', 'DIVISI_BISNIS', 'TRUE', nowStr, 'bisnis', 'FALSE'],
    ['USR-012', 'DPP_PUSAT', 'kadiv_hukum', 'Adv. M. Rizqi, S.H., M.H.', 'hukum@apologetislamindonesia.org', '6281234567806', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-013', 'DPP_PUSAT', 'kadiv_umum', 'Fathur Rahman, S.Pd.', 'umum@apologetislamindonesia.org', '6281234567807', demoHash, 'ketua_divisi', 'DIVISI_UMUM', 'TRUE', nowStr, 'umum', 'FALSE'],
    ['USR-014', 'DPP_PUSAT', 'anggota', 'Ust. Zulkifli, S.Th.I.', 'zulkifli@apologetislamindonesia.org', '6281234567899', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-015', 'DPW_JABO', 'ketua_jabo', 'Ust. Bambang Hidayat, M.Si.', 'ketua.jabo@apologetislamindonesia.org', '6281234567891', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-016', 'DPW_JABO', 'sekretaris_jabo', 'Ust. Irwan Setiawan, S.Pd.I.', 'sekretaris.jabo@apologetislamindonesia.org', '6281234567898', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-017', 'DPW_JABO', 'bendahara_jabo', 'H. Achmad Syafi\'i, S.T.', 'bendahara.jabo@apologetislamindonesia.org', '6281234567897', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-018', 'DPW_JABO', 'kadiv_dakwah_jabo', 'Ust. Hendra Gunawan, S.Pd.I.', 'dakwah.jabo@apologetislamindonesia.org', '6281234567895', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-019', 'DPW_JABO', 'kadiv_hukum_jabo', 'Adv. Syarif Hidayatullah, S.H.', 'hukum.jabo@apologetislamindonesia.org', '6281234567894', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-020', 'DPW_JABO', 'anggota_jabo', 'Ust. Fajar Ramadhan, S.Sos.', 'anggota.jabo@apologetislamindonesia.org', '6281234567896', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['KAD-001', 'DPW_JABO', 'kader_ahmad', 'Ahmad Fauzan (Kader Umum)', 'ahmad.fauzan@gmail.com', '6281299998888', demoHash, 'kader_biasa', 'NONE', 'TRUE', nowStr, '', 'FALSE']
  ];

  var sheetUsers = ss.getSheetByName('Sheet_Users');
  for (var u = 0; u < roster.length; u++) {
    var acc = roster[u];
    var userPassHash = hashPassword_(demoPass);
    acc[COL_USERS.PASSWORD_HASH] = userPassHash;
    var byUsername = dbFindOne('Sheet_Users', { username: acc[2] });
    if (byUsername) {
      var upd = {};
      upd[COL_USERS.FULLNAME] = acc[3];
      upd[COL_USERS.EMAIL] = acc[4];
      upd[COL_USERS.PHONE] = acc[5];
      upd[COL_USERS.PASSWORD_HASH] = userPassHash;
      upd[COL_USERS.MUST_CHANGE_PASSWORD] = 'FALSE';
      upd[COL_USERS.IS_ACTIVE] = 'TRUE';
      dbUpdate('Sheet_Users', COL_USERS.USERNAME, acc[2], upd);
    } else {
      sheetUsers.appendRow(acc);
    }
  }

  // Seed Surat Keluar
  var sheetSurat = ss.getSheetByName('Sheet_Surat');
  if (sheetSurat.getLastRow() <= 1) {
    var srt1Hash = sha256Hex_('005/SM-DPP-APII/XI/2026|Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026|' + dMinus1 + '|ketua');
    var srt3Hash = sha256Hex_('002/UND-DPW-JABO/XI/2026|Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek|' + dMinus3 + '|ketua_jabo');
    sheetSurat.appendRow(['SRT-001', 'DPP_PUSAT', '005/SM-DPP-APII/XI/2026', 'Surat Mandat', 'Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026', 'Ust. Dani Ramadhan, M.Ag.', dMinus1, formatOfficialDateKop('Jakarta Pusat', relativeDateObj_(-1)), JSON.stringify({ isi: 'Memberikan mandat penuh kepada nama tertera di atas.' }), 'APPROVED', 'ketua', srt1Hash, '', 'sekretaris', dMinus1Time, '']);
    sheetSurat.appendRow(['SRT-002', 'DPP_PUSAT', 'DRAFT / BELUM DITERBITKAN', 'Surat Keputusan (SK)', 'Surat Keputusan Pengesahan Susunan Pengurus DPW APII Jabodetabek 2026-2031', 'Dewan Pengurus Wilayah APII Jabodetabek', dMinus2, formatOfficialDateKop('Jakarta Pusat', relativeDateObj_(-2)), JSON.stringify({ isi: 'Menimbang, Mengingat AD/ART APII.' }), 'AJUKAN', '', '', '', 'sekretaris', dMinus2Time, '']);
    sheetSurat.appendRow(['SRT-003', 'DPW_JABO', '002/UND-DPW-JABO/XI/2026', 'Surat Undangan', 'Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek', 'Seluruh Pembina & Relawan Muallaf APII Jabodetabek', dMinus3, formatOfficialDateKop('Jakarta Selatan', relativeDateObj_(-3)), JSON.stringify({ isi: 'Mengharap kehadiran seluruh kader.' }), 'APPROVED', 'ketua_jabo', srt3Hash, '', 'sekretaris_jabo', dMinus3Time, '']);
  }

  // Seed Surat Masuk & Disposisi (F-04, F-09 dynamic relative dates + full reporter metadata)
  var sheetSm = ss.getSheetByName('Sheet_Surat_Masuk');
  if (sheetSm.getLastRow() <= 1) {
    sheetSm.appendRow(['SMK-001', 'DPP_PUSAT', 'AGD-2026-0018', 'Kementerian Agama RI - Ditjen Bimas Islam', 'B-421/Setjen/BimasIslam/XI/2026', dMinus2, dMinus1, 'Permohonan Narasumber Dialog Literasi Apologetika & Kerukunan', 'Permohonan kehadiran narasumber pakar teologi komparatif.', '', 'MENUNGGU_DISPOSISI', dMinus1Time]);
    sheetSm.appendRow(['SMK-002', 'DPP_PUSAT', 'AGD-2026-0017', 'Majelis Ulama Indonesia (MUI) Prov. DKI Jakarta', '102/MUI-DKI/Kom-Ukhuwah/XI/2026', dMinus3, dMinus2, 'Undangan Rapat Koordinasi Penanganan Pemurtadan & Perlindungan Muallaf', 'Koordinasi penanganan kasus pemurtadan terselubung.', '', 'SELESAI', dMinus2Time]);
  }

  var sheetDisp = ss.getSheetByName('Sheet_Disposisi');
  if (sheetDisp.getLastRow() <= 1) {
    sheetDisp.appendRow(['DSP-001', 'DPP_PUSAT', 'SMK-001', 'Hadiri dan tugaskan Kadiv Litbang & Humas.', '', 'litbang,humas', 'Segera', dPlus5, '', '', 'DRAF_SEKRETARIS', '', dMinus1Time, '{}']);
    sheetDisp.appendRow([
      'DSP-002',
      'DPP_PUSAT',
      'SMK-002',
      'Dihadiri oleh Kadiv Dakwah & LBH APII.',
      'TINDAK_LANJUTI, WAKILKAN_HADIRI',
      'dakwah,hukum',
      'Penting',
      dPlus7,
      'Siapkan resume pendampingan.',
      'ketua',
      'SELESAI_DITINDAKLANJUTI',
      'Telah dihadiri dan diserahkan ke komisi fatwa MUI.',
      d0Time,
      JSON.stringify({
        dakwah: {
          text: 'Telah dihadiri oleh Ust. Yohanes Fachruddin dan memaparkan 10 kasus dampingan muallaf.',
          laporan: 'Telah dihadiri oleh Ust. Yohanes Fachruddin dan memaparkan 10 kasus dampingan muallaf.',
          reporter_name: 'Ust. Yohanes Fachruddin',
          reporter_role: 'ketua_divisi',
          reporter_divisi: 'dakwah',
          reported_by: 'Ust. Yohanes Fachruddin',
          updated_at: dMinus1Time,
          is_tuntas: true
        },
        hukum: {
          text: 'Adv. M. Rizqi, S.H., M.H. menyerahkan resume pendampingan hukum ke komisi fatwa MUI.',
          laporan: 'Adv. M. Rizqi, S.H., M.H. menyerahkan resume pendampingan hukum ke komisi fatwa MUI.',
          reporter_name: 'Adv. M. Rizqi, S.H., M.H.',
          reporter_role: 'ketua_divisi',
          reporter_divisi: 'hukum',
          reported_by: 'Adv. M. Rizqi, S.H., M.H.',
          updated_at: d0Time,
          is_tuntas: true
        }
      })
    ]);
  }

  // Seed Keuangan (F-08, W-10: Saldo Awal + Transaksi Terverifikasi = Rp336.150.000 DPP & Rp90.000.000 DPW)
  var sheetKeu = ss.getSheetByName('Sheet_Keuangan');
  if (sheetKeu.getLastRow() <= 1) {
    sheetKeu.appendRow(['SAW-DPP-INF', 'DPP_PUSAT', 'SALDO-AWAL-DPP-INF', 'MASUK', 'INFAQ_DAKWAH', 'Saldo Awal', 48100000, dMinus3, 'Saldo Awal Kas Infaq Dakwah DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-001', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['SAW-DPP-ZKT', 'DPP_PUSAT', 'SALDO-AWAL-DPP-ZKT', 'MASUK', 'ZAKAT', 'Saldo Awal', 85200000, dMinus3, 'Saldo Awal Kas Zakat Maal DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-002', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['SAW-DPP-WKF', 'DPP_PUSAT', 'SALDO-AWAL-DPP-WKF', 'MASUK', 'WAKAF', 'Saldo Awal', 145000000, dMinus3, 'Saldo Awal Kas Wakaf Produktif Studio DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-003', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['SAW-DPP-AML', 'DPP_PUSAT', 'SALDO-AWAL-DPP-AML', 'MASUK', 'AMIL_OPERASIONAL', 'Saldo Awal', 46350000, dMinus3, 'Saldo Awal Kas Operasional Amil DPP Pusat', '', 'APPROVED', 'bendahara', 'ketua', 'KW-SAW-DPP-004', dMinus3Time, 'bendahara']);
    sheetKeu.appendRow(['TRX-001', 'DPP_PUSAT', 'BKM-202611-001', 'MASUK', 'INFAQ_DAKWAH', 'Infaq Dakwah Tematik', 15000000, dMinus1, 'Penerimaan Infaq Program Safari Dakwah Kristologi Komparatif', '', 'APPROVED', 'bendahara', 'ketua', 'KW-IN-202611-001', dMinus1Time, 'bendahara']);
    sheetKeu.appendRow(['TRX-005', 'DPP_PUSAT', 'BKK-202611-001', 'KELUAR', 'AMIL_OPERASIONAL', 'Operasional Server & Digitalisasi', 3500000, dMinus2, 'Biaya Sewa Server Cloud, Domain & Zoom Pro Dakwah', '', 'APPROVED', 'bendahara', 'ketua', 'KW-OUT-202611-001', dMinus2Time, 'bendahara']);
    sheetKeu.appendRow(['TRX-006', 'DPP_PUSAT', 'DRAFT-BKK-006', 'KELUAR', 'ZAKAT', 'Santunan Muallaf & Fisabilillah', 7500000, d0, 'Bantuan Darurat Biaya Hidup & Hukum Muallaf', '', 'VERIFIKASI_BENDAHARA', '', '', '', d0Time, 'sekretaris']);

    sheetKeu.appendRow(['SAW-JABO-ZKT', 'DPW_JABO', 'SALDO-AWAL-JABO-ZKT', 'MASUK', 'ZAKAT', 'Saldo Awal', 24000000, dMinus3, 'Saldo Awal Kas Zakat DPW Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-SAW-JABO-001', dMinus3Time, 'bendahara_jabo']);
    sheetKeu.appendRow(['SAW-JABO-WKF', 'DPW_JABO', 'SALDO-AWAL-JABO-WKF', 'MASUK', 'WAKAF', 'Saldo Awal', 35000000, dMinus3, 'Saldo Awal Kas Wakaf DPW Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-SAW-JABO-002', dMinus3Time, 'bendahara_jabo']);
    sheetKeu.appendRow(['SAW-JABO-AML', 'DPW_JABO', 'SALDO-AWAL-JABO-AML', 'MASUK', 'AMIL_OPERASIONAL', 'Saldo Awal', 12500000, dMinus3, 'Saldo Awal Kas Operasional Amil DPW Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-SAW-JABO-003', dMinus3Time, 'bendahara_jabo']);
    sheetKeu.appendRow(['TRX-007', 'DPW_JABO', 'BKM-202611-101', 'MASUK', 'INFAQ_DAKWAH', 'Infaq Dakwah Wilayah', 18500000, dMinus1, 'Penerimaan Infaq Safari Dakwah Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-IN-202611-101', dMinus1Time, 'bendahara_jabo']);
  }

  // Seed Causes
  var sheetCauses = ss.getSheetByName('Sheet_Causes');
  if (sheetCauses.getLastRow() <= 1) {
    sheetCauses.appendRow(['CSE-001', 'DPP_PUSAT', 'Pembangunan Studio Multimedia Dakwah & Pusat Riset Manuskrip Kuno APII', 'WAKAF', 250000000, 178450000, 'Pengadaan studio multimedia dakwah & pusat riset manuskrip kuno.', '', 'AKTIF', relativeDateStr_(30, false)]);
    sheetCauses.appendRow(['CSE-002', 'DPW_JABO', 'Operasional Shelter Darurat & Pembinaan 50 Muallaf Urban Jabodetabek', 'ZAKAT', 120000000, 84500000, 'Perlindungan dan pembinaan ekonomi muallaf binaan di Jabodetabek.', '', 'AKTIF', relativeDateStr_(30, false)]);
  }

  // Seed Divisi Proker
  var sheetDiv = ss.getSheetByName('Sheet_Divisi');
  if (sheetDiv.getLastRow() <= 1) {
    sheetDiv.appendRow(['PRK-001', 'DPP_PUSAT', 'litbang', 'Penyusunan Modul & Silabus Kristologi Komparatif untuk 500 Da\'i', 'Standardisasi argumentasi ilmiah apologetika Islam.', '500 Dai Muda', 25000000, dPlus5, 'DISETUJUI', 'Disetujui Ketua Umum.', '', 18500000, 'kadiv_litbang', dMinus1Time, 'INFAQ_DAKWAH']);
    sheetDiv.appendRow(['PRK-002', 'DPP_PUSAT', 'hukum', 'Posko Siaga Bantuan Hukum 24 Jam Kasus Diskriminasi & Somasi Da\'i', 'Pendampingan hukum dai di lapangan.', 'Seluruh dai APII', 35000000, dPlus7, 'PELAKSANAAN', 'Sangat mendesak.', '', 12000000, 'kadiv_hukum', dMinus1Time, 'INFAQ_DAKWAH']);
    sheetDiv.appendRow(['PRK-003', 'DPP_PUSAT', 'dakwah', 'Shelter Perlindungan & Kemandirian Ekonomi 10 Muallaf Binaan', 'Perlindungan tempat tinggal muallaf.', '10 Muallaf binaan', 40000000, relativeDateStr_(21, false), 'AJUKAN', '', '', 0, 'kadiv_dakwah', d0Time, 'ZAKAT']);
  }

  // Seed Pendaftar & KTA (F-14: Zulkifli DPP_PUSAT APII-PUSAT-2026-00127 + MBR-004 DPW_JABO VERIFIED_SEKRETARIS)
  var sheetPend = ss.getSheetByName('Sheet_Pendaftar');
  if (sheetPend.getLastRow() <= 1) {
    sheetPend.appendRow(['MBR-001', 'DPP_PUSAT', '3171010101850001', 'Ust. Dani Ramadhan, M.Ag.', 'Jakarta', '01-01-1985', 'Laki-laki', 'Jakarta Pusat', '6281234567802', 'litbang@apologetislamindonesia.org', 'litbang', '', '', 'APPROVED', '14-01-2026 10:00:00', '15-01-2026 08:30:00', 'APII-PUSAT-2026-00125', 'TRUE', '14-01-2026 09:00:00', 'v1.0']);
    sheetPend.appendRow(['MBR-002', 'DPP_PUSAT', '3275020202880002', 'Ilham Kurniawan, S.I.Kom.', 'Bekasi', '02-02-1988', 'Laki-laki', 'Bekasi', '6281234567801', 'humas@apologetislamindonesia.org', 'humas', '', '', 'APPROVED', '09-02-2026 11:00:00', '10-02-2026 09:15:00', 'APII-PUSAT-2026-00126', 'TRUE', '09-02-2026 10:00:00', 'v1.0']);
    sheetPend.appendRow(['MBR-003', 'DPP_PUSAT', '3674030303920003', 'Ust. Zulkifli, S.Th.I.', 'Tangerang', '03-03-1992', 'Laki-laki', 'Jakarta Pusat', '6281234567899', 'zulkifli@apologetislamindonesia.org', 'dakwah', '', '', 'APPROVED', dMinus3Time, dMinus2Time, 'APII-PUSAT-2026-00127', 'TRUE', dMinus3Time, 'v1.0']);
    sheetPend.appendRow(['MBR-004', 'DPW_JABO', '3175040404930004', 'Ahmad Kurniawan', 'Bekasi', '04-04-1993', 'Laki-laki', 'Bekasi Barat', '6281234567888', 'ahmad.kurniawan@apologetislamindonesia.org', 'dakwah', '', '', 'VERIFIED_SEKRETARIS', dMinus1Time, '', '', 'TRUE', dMinus2Time, 'v1.0']);
  }

  var sheetKta = ss.getSheetByName('Sheet_KTA_Nasional');
  if (sheetKta.getLastRow() <= 1) {
    sheetKta.appendRow(['APII-PUSAT-2026-00125', 'DPP_PUSAT', 'MBR-001', 'Ust. Dani Ramadhan, M.Ag.', 'Tingkat 3 (Dewan Pakar Senior)', '15-01-2026', '15-01-2031', 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.org/public/#/verifikasi?token=APII-PUSAT-2026-00125', 'TRUE']);
    sheetKta.appendRow(['APII-PUSAT-2026-00126', 'DPP_PUSAT', 'MBR-002', 'Ilham Kurniawan, S.I.Kom.', 'Tingkat 2 (Dai Madya)', '10-02-2026', '10-02-2031', 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.org/public/#/verifikasi?token=APII-PUSAT-2026-00126', 'TRUE']);
    sheetKta.appendRow(['APII-PUSAT-2026-00127', 'DPP_PUSAT', 'MBR-003', 'Ust. Zulkifli, S.Th.I.', 'Tingkat 1 (Dai Muda)', dMinus2, relativeDateStr_(1825, false), 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.org/public/#/verifikasi?token=APII-PUSAT-2026-00127', 'TRUE']);
  }

  var sheetSeq = ss.getSheetByName('Sheet_Sequences');
  if (sheetSeq && sheetSeq.getLastRow() <= 1) {
    sheetSeq.appendRow(['NASIONAL', 'NIA_NASIONAL', 127, nowStr]);
  }

  // Seed Attendance
  var sheetAtt = ss.getSheetByName('Sheet_Attendance');
  if (sheetAtt.getLastRow() <= 1) {
    sheetAtt.appendRow(['ATT-001', 'DPP_PUSAT', 'Dauroh Kristologi Komparatif Nasional 2026', dMinus1, 'APII-PUSAT-2026-00125', 'Ust. Dani Ramadhan, M.Ag.', dMinus1Time, 'kadiv_dakwah']);
  }

  // Seed Editorial CMS (Warta & Upcoming/Past Agenda W-08)
  var sheetCms = ss.getSheetByName('Sheet_EditorialHistory');
  if (sheetCms.getLastRow() <= 1) {
    sheetCms.appendRow(['CMS-001', 'DPP_PUSAT', 'WARTA', 'Maklumat DPP APII tentang Standar Verifikasi Syariah dan Tata Kelola Dakwah', 'Penegasan integritas kelembagaan Yayasan Apologet Islam Indonesia dalam tata kelola dakwah, persuratan, dan keuangan syariah.', 'sekretaris', dMinus1Time, 'PUBLISHED', 'maklumat-dpp-apii-verifikasi-syariah']);
    sheetCms.appendRow(['CMS-002', 'DPP_PUSAT', 'WARTA', 'Kajian Komparatif: Membedah Otentisitas Manuskrip Kuno & Argumentasi Teologis Islam', 'Telaah kritis terhadap naskah Sinaiticus, Vaticanus, dan papirus awal dibandingkan tradisi mutawatir Al-Quran.', 'kadiv_litbang', dMinus2Time, 'PUBLISHED', 'kajian-komparatif-manuskrip-kuno']);
    sheetCms.appendRow(['CMS-003', 'DPP_PUSAT', 'AGENDA', 'Dialog Teologi & Kristologi Komparatif Nasional', 'Auditorium Jakarta Islamic Centre (JIC), Koja | Pemateri: Ust. Dani Ramadhan, M.Ag. | ' + formatIndoDateStr_(7), 'sekretaris', d0Time, 'PUBLISHED', 'dialog-teologi-kristologi-nasional']);
    sheetCms.appendRow(['CMS-004', 'DPW_JABO', 'AGENDA', 'Kupas Tuntas Syubhat Akidah Modern & Teologi Rasional', 'Masjid Nurul Hidayah SCBD Sudirman, Jakarta Selatan | Pemateri: Ust. Bambang Hidayat, M.Si. | ' + formatIndoDateStr_(14), 'sekretaris_jabo', d0Time, 'PUBLISHED', 'kupas-tuntas-syubhat-akidah-modern']);
    sheetCms.appendRow(['CMS-005', 'DPP_PUSAT', 'AGENDA', 'Seminar Nasional Metodologi Dakwah Apologetika (Arsip)', 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat | Pemateri: Ustadz Dio Pratama | ' + formatIndoDateStr_(-10), 'sekretaris', relativeDateStr_(-10, true), 'PUBLISHED', 'seminar-nasional-metodologi-dakwah-arsip']);
  }

  // Seed Advokasi, Tabayyun, Muallaf, Assets & Asset Loans (F-17), Consultations, Meetings
  var sheetAdv = ss.getSheetByName('Sheet_Advokasi');
  if (sheetAdv.getLastRow() <= 1) {
    sheetAdv.appendRow(['ADV-001', 'DPP_PUSAT', 'LBH-20261109-001', 'Ust. Dani Ramadhan, M.Ag.', '6281234567802', 'Bekasi Timur', 'Somasi terkait kajian ilmiah tertutup.', 'KILAT', '', 'TERBIT_SURAT_TUGAS', 'Telah diterbitkan Surat Tugas Advokat No. 012/ST-LBH-APII/XI/2026. Adv. M. Rizqi, S.H., M.H. ditunjuk sebagai kuasa pendamping.', dMinus1Time]);
    sheetAdv.appendRow(['ADV-002', 'DPW_JABO', 'LBH-20261109-002', 'Ust. Bambang Hidayat, M.Si.', '6281234567891', 'Jakarta Selatan', 'Perlindungan saksi untuk muallaf baru.', 'BIASA', '', 'MENUNGGU_DISPOSISI_LBH', 'Berkas masuk.', d0Time]);
  }

  var sheetTby = ss.getSheetByName('Sheet_Tabayyun');
  if (sheetTby.getLastRow() <= 1) {
    sheetTby.appendRow(['TBY-001', 'DPP_PUSAT', 'Klarifikasi Resmi DPP APII atas Potongan Video Kajian Al-Maidah 72', 'Counter-Framing Media', 'Video yang beredar telah dipotong secara sengaja; kajian aslinya adalah bedah naskah tafsir ilmiah.', 'https://apologetislamindonesia.org/tabayyun/001', 'TERVERIFIKASI', 'kadiv_sosmed', dMinus1Time, dMinus1Time]);
  }

  var sheetMlf = ss.getSheetByName('Sheet_Muallaf');
  if (sheetMlf.getLastRow() <= 1) {
    var mlfHash = sha256Hex_('MLF-2026-0045|Christian Robertus Sihombing|' + dMinus3 + '|Ust. Yohanes Fachruddin');
    sheetMlf.appendRow(['MLF-001', 'DPP_PUSAT', 'MLF-2026-0045', 'Christian Robertus Sihombing', 'Muhammad Zayd Abdullah', dMinus3, 'Ust. Yohanes Fachruddin', '', 'TERIMA_SANTUNAN_ZAKAT', dMinus3Time, 'APPROVED', mlfHash]);
  }

  var sheetAst = ss.getSheetByName('Sheet_Assets');
  if (sheetAst.getLastRow() <= 1) {
    sheetAst.appendRow(['AST-001', 'DPP_PUSAT', 'AST-PUSAT-SND-01', 'Sound System Portable Wireless 500W', 'Perlengkapan Acara', 'Baik', 'Gudang Logistik Lt. 1', '', '10-01-2026 09:00:00']);
    sheetAst.appendRow(['AST-002', 'DPP_PUSAT', 'AST-PUSAT-MOB-01', 'Mobil Operasional Dakwah & Advokasi APII (Toyota HiAce)', 'Kendaraan Dakwah', 'Baik / Servis Rutin', 'Garasi Gedung Pusat Dakwah APII', '', '10-01-2026 09:15:00']);
  }

  var sheetLoans = ss.getSheetByName('Sheet_Asset_Loans');
  if (sheetLoans && sheetLoans.getLastRow() <= 1) {
    sheetLoans.appendRow(['LON-001', 'DPP_PUSAT', 'AST-001', 'dakwah', 'Ust. Yohanes Fachruddin', dMinus2, dPlus5, '', 'DIPINJAM']);
    sheetLoans.appendRow(['LON-002', 'DPP_PUSAT', 'AST-002', 'hukum', 'Adv. M. Rizqi, S.H., M.H.', relativeDateStr_(-7, false), dMinus3, dMinus2, 'DIKEMBALIKAN']);
  }

  var sheetCns = ss.getSheetByName('Sheet_Consultations');
  if (sheetCns.getLastRow() <= 1) {
    sheetCns.appendRow(['CSL-001', sha256Hex_('DEMO1234:APII_CONSULT'), 'TKT-20261108-001', 'Ketuhanan Yesus & Naskah Yohanes 1:1', 'Bagaimana kajian bahasa Yunani asli pada Yohanes 1:1?', 'Dalam teks Yunani kuno, Theos kedua tanpa artikel penentu menunjukkan kualitas ilahi.', 'TERJAWAB', dMinus2Time, dMinus1Time]);
  }

  var sheetMtg = ss.getSheetByName('Sheet_Meetings');
  if (sheetMtg.getLastRow() <= 1) {
    sheetMtg.appendRow(['MTG-001', 'DPP_PUSAT', 'Rapat Pleno BPH DPP APII: Peluncuran SIAP APII v3.2', dMinus2, 'Rapat pleno memutuskan pengesahan SK DPW percontohan.', JSON.stringify([{ task: 'Terbitkan SK DPW', pic: 'sekretaris', deadline: dPlus5, status: 'SELESAI' }]), '', 'ketua', 'sekretaris']);
  }

  // Seed 3 sample files in Drive Vault & Sheet_Vault_Files (F-05)
  var sheetVault = ss.getSheetByName('Sheet_Vault_Files');
  if (sheetVault && sheetVault.getLastRow() <= 1) {
    var seedSamples = [
      {
        folder: '10_RISALAH_RAPAT',
        name: 'Risalah_Pleno_BPH_DPP_APII_v32.pdf',
        content: '%PDF-1.4\n%SIAP APII - Risalah Rapat Pleno BPH DPP APII\n%Lokasi: Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Jakarta Pusat\n%%EOF\n',
        uploadedBy: 'Ust. M. Ridwan, S.Pd.I.'
      },
      {
        folder: '03_BUKTI_KAS',
        name: 'Laporan_PSAK409_Bukti_Kas_DPP.pdf',
        content: '%PDF-1.4\n%SIAP APII - Laporan Kas Syari 4 Kantong PSAK 409 DPP Pusat\n%Total Saldo: Rp336.150.000\n%%EOF\n',
        uploadedBy: 'H. Syamsuddin, S.E., Ak.'
      },
      {
        folder: '07_ADVOKASI_HUKUM',
        name: 'Surat_Tugas_Advokasi_LBH_001.pdf',
        content: '%PDF-1.4\n%SIAP APII - Surat Tugas Pendampingan Hukum LBH APII\n%Tim Kuasa: Divisi Hukum dan Advokasi\n%%EOF\n',
        uploadedBy: 'Adv. M. Rizqi, S.H., M.H.'
      }
    ];
    for (var sIdx = 0; sIdx < seedSamples.length; sIdx++) {
      var smp = seedSamples[sIdx];
      var b64Sample = Utilities.base64Encode(smp.content);
      saveBase64FileToVault('DPP_PUSAT', smp.folder, smp.name, b64Sample, 'application/pdf', true, smp.uploadedBy);
    }
  }

  SpreadsheetApp.flush();
  Logger.log('[SEED DEV FIXTURES] 21 akun Demo123 dan data sampel berhasil di-seed.');
  return apiOk_({
    seeded_users: roster.length,
    message: 'Fixture dev/demo SIAP APII berhasil di-seed.'
  });
}

// Handler Fungsi Publik & CMS

function getJakartaTodayStart_() {
  var todayDmy = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy');
  return parseDateString_(todayDmy) || new Date();
}

function slugify_(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'konten-apii';
}

function extractAgendaEventDate_(row) {
  if (!row) return null;
  var konten = String(row[COL_EDITORIAL_HISTORY.KONTEN] || '');
  var monthsMap = {
    januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5,
    juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11
  };
  var mIndo = konten.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})\b/i);
  if (mIndo) {
    var dNum = parseInt(mIndo[1], 10);
    var mIdx = monthsMap[mIndo[2].toLowerCase()];
    var yNum = parseInt(mIndo[3], 10);
    var dt = new Date(yNum + '-' + ('0' + (mIdx + 1)).slice(-2) + '-' + ('0' + dNum).slice(-2) + 'T00:00:00+07:00');
    var jktCheck = !isNaN(dt.getTime()) ? getJakartaDateParts_(dt) : null;
    if (jktCheck && jktCheck.year === yNum && jktCheck.month === (mIdx + 1) && jktCheck.day === dNum) return dt;
  }
  var mDmy = konten.match(/\b(\d{2})-(\d{2})-(\d{4})\b/);
  if (mDmy) {
    return parseDateString_(mDmy[0]);
  }
  var mYmd = konten.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (mYmd) {
    return parseDateString_(mYmd[0]);
  }
  return row[COL_EDITORIAL_HISTORY.UPDATED_AT] ? parseDateString_(row[COL_EDITORIAL_HISTORY.UPDATED_AT]) : null;
}

function mapPublicContentRow_(r) {
  var kategori = r[COL_EDITORIAL_HISTORY.KATEGORI] || 'WARTA';
  var status = r[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED';
  var slug = r[COL_EDITORIAL_HISTORY.SLUG] || slugify_(r[COL_EDITORIAL_HISTORY.JUDUL] || r[COL_EDITORIAL_HISTORY.ID]);
  var dto = {
    id: r[COL_EDITORIAL_HISTORY.ID],
    wilayah_id: r[COL_EDITORIAL_HISTORY.WILAYAH_ID],
    kategori: kategori,
    judul: r[COL_EDITORIAL_HISTORY.JUDUL],
    konten: r[COL_EDITORIAL_HISTORY.KONTEN],
    author: r[COL_EDITORIAL_HISTORY.AUTHOR],
    updated_at: r[COL_EDITORIAL_HISTORY.UPDATED_AT],
    status: status,
    slug: slug
  };
  if (String(kategori).toUpperCase() === 'AGENDA') {
    var evDate = extractAgendaEventDate_(r);
    var todayStart = getJakartaTodayStart_();
    if (evDate && !isNaN(evDate.getTime())) {
      dto.event_date = Utilities.formatDate(evDate, 'Asia/Jakarta', 'dd-MM-yyyy');
      dto.is_past = evDate.getTime() < todayStart.getTime();
    } else {
      dto.event_date = '';
      dto.is_past = false;
    }
  }
  return dto;
}

function mapCauseRow_(r) {
  return {
    id: r[COL_CAUSES.ID],
    wilayah_id: r[COL_CAUSES.WILAYAH_ID],
    judul_program: r[COL_CAUSES.JUDUL_PROGRAM],
    divisi_kode: r[COL_CAUSES.DIVISI_KODE],
    target_nominal: Number(r[COL_CAUSES.TARGET_NOMINAL]) || 0,
    terkumpul_nominal: Number(r[COL_CAUSES.TERKUMPUL_NOMINAL]) || 0,
    deskripsi: r[COL_CAUSES.DESKRIPSI] || '',
    banner_url: r[COL_CAUSES.BANNER_URL] || '',
    status: r[COL_CAUSES.STATUS] || 'AKTIF',
    expires_at: r[COL_CAUSES.EXPIRES_AT] || ''
  };
}

function mapWilayahRow_(r) {
  return {
    id: r[COL_WILAYAH.ID],
    nama: r[COL_WILAYAH.NAMA],
    kode: r[COL_WILAYAH.KODE],
    slug: r[COL_WILAYAH.SLUG],
    alamat: r[COL_WILAYAH.ALAMAT],
    is_active: isTrueFlag_(r[COL_WILAYAH.IS_ACTIVE])
  };
}

function resolvePublicWilayahId_(wilayahParam) {
  var param = String(wilayahParam || '').trim();
  if (!param) return 'DPP_PUSAT';
  var bySlug = dbFindOne('Sheet_Wilayah', { slug: param });
  if (bySlug) return bySlug[COL_WILAYAH.ID];
  var byId = dbFindOne('Sheet_Wilayah', { id: param });
  if (byId) return byId[COL_WILAYAH.ID];
  return 'DPP_PUSAT';
}

function verifyPendingErr_(errorMsg, dataObj) {
  return {
    ok: false,
    code: 'VALIDATION',
    error: errorMsg,
    data: Object.assign({ is_valid: false }, dataObj || {})
  };
}

function handleVerifyPublicDoc_(token, expectedHash) {
  if (!token) {
    return apiErr_('VALIDATION', 'Token verifikasi tidak valid atau kosong.');
  }
  var cleanToken = String(token).trim();

  var kta = dbFindOne('Sheet_KTA_Nasional', { nia: cleanToken });
  if (kta) {
    if (!isTrueFlag_(kta[COL_KTA_NASIONAL.IS_ACTIVE])) {
      return verifyPendingErr_('KTA Anggota tidak aktif atau telah dicabut.', {
        tipe: 'KTA_ANGGOTA',
        nia: kta[COL_KTA_NASIONAL.NIA],
        status: 'DICABUT'
      });
    }
    var pendaftarId = kta[COL_KTA_NASIONAL.PENDAFTAR_ID];
    if (pendaftarId) {
      var pend = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
      if (pend && pend[COL_PENDAFTAR.STATUS] !== 'APPROVED') {
        return verifyPendingErr_('Status pendaftaran anggota belum berstatus APPROVED (MENUNGGU_PENGESAHAN).', {
          tipe: 'KTA_ANGGOTA',
          id: pendaftarId,
          status: 'MENUNGGU_PENGESAHAN',
          raw_status: pend[COL_PENDAFTAR.STATUS]
        });
      }
    }
    var expStr = kta[COL_KTA_NASIONAL.TGL_KEDALUWARSA];
    if (expStr) {
      var expDate = parseDateString_(expStr);
      var todayStart = getJakartaTodayStart_();
      if (expDate && !isNaN(expDate.getTime()) && expDate < todayStart) {
        return verifyPendingErr_('KTA Anggota telah kedaluwarsa pada ' + expStr + '.', {
          tipe: 'KTA_ANGGOTA',
          nia: kta[COL_KTA_NASIONAL.NIA],
          status: 'KEDALUWARSA'
        });
      }
    }
    var wilayahRow = dbFindOne('Sheet_Wilayah', { id: kta[COL_KTA_NASIONAL.WILAYAH_ID] });
    return apiOk_({
      is_valid: true,
      tipe: 'KTA_ANGGOTA',
      nia: kta[COL_KTA_NASIONAL.NIA],
      nama: kta[COL_KTA_NASIONAL.NAMA_LENGKAP],
      tingkat_lisensi: kta[COL_KTA_NASIONAL.TINGKAT_LISENSI],
      wilayah: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Wilayah APII',
      tgl_terbit: kta[COL_KTA_NASIONAL.TGL_TERBIT],
      tgl_kedaluwarsa: expStr,
      status: 'APPROVED',
      status_keaktifan: 'AKTIF RESMI',
      kode_etik: kta[COL_KTA_NASIONAL.KODE_ETIK_VERSI]
    });
  }

  var pendPending = dbFindOne('Sheet_Pendaftar', { id: cleanToken });
  if (pendPending && pendPending[COL_PENDAFTAR.STATUS] !== 'APPROVED') {
    return verifyPendingErr_('KTA anggota belum disahkan Ketua (Status saat ini: MENUNGGU_PENGESAHAN).', {
      tipe: 'KTA_ANGGOTA',
      id: pendPending[COL_PENDAFTAR.ID],
      nama: pendPending[COL_PENDAFTAR.NAMA],
      status: 'MENUNGGU_PENGESAHAN',
      raw_status: pendPending[COL_PENDAFTAR.STATUS]
    });
  }

  var surat = dbFindOne('Sheet_Surat', { nomor_surat: cleanToken });
  if (!surat) surat = dbFindOne('Sheet_Surat', { hash_sha256: cleanToken });
  if (!surat) surat = dbFindOne('Sheet_Surat', { id: cleanToken });

  if (surat) {
    var suratStatus = surat[COL_SURAT_KELUAR.STATUS];
    if (suratStatus !== 'APPROVED') {
      var mappedSuratStatus = (suratStatus === 'AJUKAN' || suratStatus === 'PENDING_KETUA' || suratStatus === 'DRAFT')
        ? 'MENUNGGU_PENGESAHAN'
        : suratStatus;
      return verifyPendingErr_('Dokumen belum disahkan atau menunggu pengesahan Ketua (Status saat ini: ' + mappedSuratStatus + ').', {
        tipe: 'SURAT_DINAS',
        id: surat[COL_SURAT_KELUAR.ID],
        nomor_surat: surat[COL_SURAT_KELUAR.NOMOR_SURAT],
        perihal: surat[COL_SURAT_KELUAR.PERIHAL],
        status: mappedSuratStatus,
        raw_status: suratStatus
      });
    }

    var storedHash = String(surat[COL_SURAT_KELUAR.HASH_SHA256] || '').trim().toLowerCase();
    var expectedDeterministic = sha256Hex_(
      surat[COL_SURAT_KELUAR.NOMOR_SURAT] + '|' +
      surat[COL_SURAT_KELUAR.PERIHAL] + '|' +
      surat[COL_SURAT_KELUAR.TANGGAL] + '|' +
      surat[COL_SURAT_KELUAR.SIGNED_BY]
    );

    var isTampered = false;
    if (!storedHash || !/^[a-f0-9]{64}$/.test(storedHash)) {
      isTampered = true;
    } else if (storedHash !== expectedDeterministic) {
      isTampered = true;
    } else if (expectedHash && String(expectedHash).trim().toLowerCase() !== storedHash) {
      isTampered = true;
    }

    if (isTampered) {
      return verifyPendingErr_('PERINGATAN: DOKUMEN TIDAK VALID / TELAH DIMANIPULASI!', {
        tipe: 'SURAT_DINAS',
        nomor_surat: surat[COL_SURAT_KELUAR.NOMOR_SURAT],
        status: 'TAMPERED'
      });
    }

    var wilayahRow2 = dbFindOne('Sheet_Wilayah', { id: surat[COL_SURAT_KELUAR.WILAYAH_ID] });
    return apiOk_({
      is_valid: true,
      tipe: 'SURAT_DINAS',
      nomor_surat: surat[COL_SURAT_KELUAR.NOMOR_SURAT],
      jenis_surat: surat[COL_SURAT_KELUAR.TIPE],
      perihal: surat[COL_SURAT_KELUAR.PERIHAL],
      penerbit: wilayahRow2 ? wilayahRow2[COL_WILAYAH.NAMA] : 'Yayasan APII',
      tanggal: surat[COL_SURAT_KELUAR.TANGGAL_HIJRIAH] || surat[COL_SURAT_KELUAR.TANGGAL],
      penandatangan: surat[COL_SURAT_KELUAR.SIGNED_BY],
      status: suratStatus,
      hash_sha256: storedHash,
      keabsahan: '100% ASLI & TERDAFTAR DI GOOGLE DRIVE VAULT RESMI APII'
    });
  }

  var muallaf = dbFindOne('Sheet_Muallaf', { reg_no: cleanToken });
  if (muallaf) {
    var mlfStatus = String(muallaf[COL_MUALLAF.STATUS] || 'APPROVED').toUpperCase();
    if (mlfStatus === 'REJECTED' || mlfStatus === 'REVOKED' || mlfStatus === 'DICABUT') {
      return verifyPendingErr_('Piagam Ikrar Syahadat Muallaf tidak aktif atau dicabut.', {
        tipe: 'PIAGAM_SYAHADAT',
        reg_no: muallaf[COL_MUALLAF.REG_NO],
        status: 'DICABUT',
        raw_status: mlfStatus
      });
    }
    var storedMlfHash = String(muallaf[COL_MUALLAF.HASH_SHA256] || '').trim().toLowerCase();
    if (storedMlfHash) {
      var expectedMlfHash = sha256Hex_(
        muallaf[COL_MUALLAF.REG_NO] + '|' +
        muallaf[COL_MUALLAF.NAMA_ASLI] + '|' +
        muallaf[COL_MUALLAF.TGL_SYAHADAT] + '|' +
        muallaf[COL_MUALLAF.PEMBIMBING]
      );
      if (storedMlfHash !== expectedMlfHash || (expectedHash && String(expectedHash).trim().toLowerCase() !== storedMlfHash)) {
        return verifyPendingErr_('PERINGATAN: DATA PIAGAM SYAHADAT TIDAK VALID / TELAH DIMANIPULASI!', {
          tipe: 'PIAGAM_SYAHADAT',
          reg_no: muallaf[COL_MUALLAF.REG_NO],
          status: 'TAMPERED'
        });
      }
    }
    var expectedHashValid = Boolean(expectedHash && storedMlfHash && String(expectedHash).trim().toLowerCase() === storedMlfHash);
    var namaAsliRaw = String(muallaf[COL_MUALLAF.NAMA_ASLI] || '');
    var namaAsliOut = expectedHashValid ? namaAsliRaw : (namaAsliRaw ? namaAsliRaw.charAt(0) + '***' : '');
    return apiOk_({
      is_valid: true,
      tipe: 'PIAGAM_SYAHADAT',
      reg_no: muallaf[COL_MUALLAF.REG_NO],
      nama_asli: namaAsliOut,
      nama_hijrah: muallaf[COL_MUALLAF.NAMA_HIJRAH],
      tgl_syahadat: muallaf[COL_MUALLAF.TGL_SYAHADAT],
      pembimbing: muallaf[COL_MUALLAF.PEMBIMBING],
      status: 'APPROVED',
      hash_sha256: storedMlfHash,
      keabsahan: 'SAH TERCATAT DI DIVISI DAKWAH & PEMBINAAN MUALLAF APII'
    });
  }

  var kas = dbFindOne('Sheet_Keuangan', { no_voucher: cleanToken });
  if (!kas) kas = dbFindOne('Sheet_Keuangan', { no_kwitansi: cleanToken });
  if (!kas) kas = dbFindOne('Sheet_Keuangan', { id: cleanToken });
  if (kas) {
    var kasStatus = kas[COL_KEUANGAN.STATUS_APPROVAL];
    if (kasStatus !== 'APPROVED') {
      if (kasStatus === 'REJECTED' || kasStatus === 'DITOLAK') {
        return verifyPendingErr_('Bukti transaksi kas berstatus DITOLAK dan tidak sah.', {
          tipe: 'KWITANSI_KAS',
          id: kas[COL_KEUANGAN.ID],
          no_voucher: kas[COL_KEUANGAN.NO_VOUCHER],
          status: 'REJECTED',
          raw_status: kasStatus
        });
      }
      return verifyPendingErr_('Bukti transaksi kas belum berstatus APPROVED (Status saat ini: MENUNGGU_PENGESAHAN).', {
        tipe: 'KWITANSI_KAS',
        id: kas[COL_KEUANGAN.ID],
        no_voucher: kas[COL_KEUANGAN.NO_VOUCHER],
        status: 'MENUNGGU_PENGESAHAN',
        raw_status: kasStatus
      });
    }
    var safeKet = String(kas[COL_KEUANGAN.KETERANGAN] || '').replace(/\b(a\.n\.?|atas\s+nama)\s+[^|(\n]+/gi, '$1 Hamba Allah');
    return apiOk_({
      is_valid: true,
      tipe: 'KWITANSI_KAS',
      no_voucher: kas[COL_KEUANGAN.NO_VOUCHER],
      no_kwitansi: kas[COL_KEUANGAN.NO_KWITANSI],
      kantong_syariah: kas[COL_KEUANGAN.KANTONG_SYARIAH],
      nominal: Number(kas[COL_KEUANGAN.NOMINAL]) || 0,
      tanggal: kas[COL_KEUANGAN.TANGGAL],
      keterangan: safeKet,
      status: kasStatus,
      keabsahan: 'BUKTI KAS RESMI TERCATAT DI BUKU KAS UMUM (BKU) APII'
    });
  }

  return apiErr_('NOT_FOUND', 'Nomor atau kode verifikasi tidak ditemukan di basis data resmi Yayasan APII.');
}

function isPublicPublishedRow_(r) {
  var st = String(r[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED').toUpperCase();
  return st !== 'UNPUBLISHED' && st !== 'DRAFT';
}

function parseBoolSetting_(rawVal, defaultVal) {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    return Boolean(defaultVal);
  }
  var s = String(rawVal).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'ya' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'tidak' || s === 'off') return false;
  return Boolean(defaultVal);
}

function getPublicPortalConfig_() {
  var rows = [];
  try {
    rows = dbFind('Sheet_Settings', null, 500);
  } catch (e) {
    rows = [];
  }
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][COL_SETTINGS.KEY] || '').trim().toUpperCase();
    if (k) {
      map[k] = rows[i][COL_SETTINGS.VALUE];
    }
  }

  var rawStatus = String(map['PUBLIC_KTA_STATUS'] || 'BUKA').trim().toUpperCase();
  var ktaStatus = (rawStatus === 'BUKA' || rawStatus === 'PENDING' || rawStatus === 'TUTUP') ? rawStatus : 'BUKA';

  var sectionCopy = {};
  if (map['PUBLIC_SECTION_COPY']) {
    try {
      var parsed = typeof map['PUBLIC_SECTION_COPY'] === 'string'
        ? JSON.parse(map['PUBLIC_SECTION_COPY'])
        : map['PUBLIC_SECTION_COPY'];
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        sectionCopy = parsed;
      }
    } catch (e2) {
      sectionCopy = {};
    }
  }

  return {
    show_verifikasi: parseBoolSetting_(map['PUBLIC_SHOW_VERIFIKASI'], false),
    show_profil: parseBoolSetting_(map['PUBLIC_SHOW_PROFIL'], true),
    show_warta: parseBoolSetting_(map['PUBLIC_SHOW_WARTA'], true),
    show_agenda: parseBoolSetting_(map['PUBLIC_SHOW_AGENDA'], true),
    show_infaq: parseBoolSetting_(map['PUBLIC_SHOW_INFAQ'], true),
    show_peta: parseBoolSetting_(map['PUBLIC_SHOW_PETA'], true),
    show_konsultasi: parseBoolSetting_(map['PUBLIC_SHOW_KONSULTASI'], true),
    show_advokasi: parseBoolSetting_(map['PUBLIC_SHOW_ADVOKASI'], true),
    show_kontak: parseBoolSetting_(map['PUBLIC_SHOW_KONTAK'], true),
    kta_status: ktaStatus,
    kta_message: String(map['PUBLIC_KTA_MESSAGE'] || ''),
    section_copy: sectionCopy
  };
}

function handleGetPublicContent_(wilayahSlug) {
  var slug = wilayahSlug || 'pusat';
  var wilayahRow = dbFindOne('Sheet_Wilayah', { slug: slug });
  var wilayahId = wilayahRow ? wilayahRow[COL_WILAYAH.ID] : resolvePublicWilayahId_(slug);

  var wartaList = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }, 100).filter(isPublicPublishedRow_);
  if (wartaList.length === 0 && wilayahId !== 'DPP_PUSAT') {
    wartaList = dbFind('Sheet_EditorialHistory', { wilayah_id: 'DPP_PUSAT' }, 100).filter(isPublicPublishedRow_);
  }

  return apiOk_({
    wilayah: {
      id: wilayahId,
      nama: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Dewan Pimpinan Pusat (DPP)',
      slug: wilayahRow ? wilayahRow[COL_WILAYAH.SLUG] : slug,
      alamat: wilayahRow ? wilayahRow[COL_WILAYAH.ALAMAT] : 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450'
    },
    warta_maklumat: wartaList.map(mapPublicContentRow_),
    public_config: getPublicPortalConfig_()
  });
}

function handleGetPublicCauses_(wilayahParam) {
  var raw = dbFind('Sheet_Causes', null, 200);
  var filterWilayah = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : '';
  var list = [];
  for (var i = 0; i < raw.length; i++) {
    var row = raw[i];
    if (String(row[COL_CAUSES.STATUS] || 'AKTIF').toUpperCase() !== 'AKTIF') continue;
    if (filterWilayah && row[COL_CAUSES.WILAYAH_ID] !== filterWilayah) continue;
    list.push(mapCauseRow_(row));
  }
  return apiOk_({ list: list });
}

function handleGetPublicAgenda_(wilayahParam) {
  var wilayahId = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  var raw = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }, 100);
  var agendaRows = raw.filter(function(r) {
    return String(r[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA' && isPublicPublishedRow_(r);
  });
  if (agendaRows.length === 0 && wilayahId !== 'DPP_PUSAT') {
    var fallback = dbFind('Sheet_EditorialHistory', { wilayah_id: 'DPP_PUSAT' }, 100);
    agendaRows = fallback.filter(function(r) {
      return String(r[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA' && isPublicPublishedRow_(r);
    });
  }
  return apiOk_({
    wilayah_id: wilayahId,
    list: agendaRows.map(mapPublicContentRow_)
  });
}

function handleRecordPublicAgendaRsvp_(payload) {
  var agendaId = payload && (payload.agenda_id || payload.id);
  var nama = payload && (payload.nama || payload.name) ? String(payload.nama || payload.name).trim() : '';
  var whatsapp = payload && (payload.whatsapp || payload.no_wa || payload.phone)
    ? String(payload.whatsapp || payload.no_wa || payload.phone).trim()
    : '';
  if (!agendaId || !nama || !whatsapp) {
    return apiErr_('VALIDATION', 'ID agenda, nama lengkap, dan nomor WhatsApp wajib diisi untuk RSVP.');
  }
  var waDigits = whatsapp.replace(/\D/g, '');
  if (waDigits.length < 8) {
    return apiErr_('VALIDATION', 'Nomor WhatsApp tidak valid (minimal 8 digit).');
  }

  var agendaRow = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agendaRow || String(agendaRow[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') {
    return apiErr_('NOT_FOUND', 'Agenda kajian tidak ditemukan.');
  }
  if (!isPublicPublishedRow_(agendaRow)) {
    return apiErr_('VALIDATION', 'Agenda kajian ini tidak terbuka atau belum dipublikasikan.');
  }

  var evDate = extractAgendaEventDate_(agendaRow);
  var todayStart = getJakartaTodayStart_();
  if (evDate && !isNaN(evDate.getTime()) && evDate.getTime() < todayStart.getTime()) {
    return apiErr_('VALIDATION', 'Pendaftaran RSVP ditolak karena agenda kajian telah berlalu (' + Utilities.formatDate(evDate, 'Asia/Jakarta', 'dd-MM-yyyy') + ').');
  }

  return withScriptLock_(function() {
    var now = new Date();
    var rsvpUid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var rsvpId = 'RSVP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + rsvpUid;
    var confirmationCode = 'APII-RSVP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyMMdd') + '-' + rsvpUid.substring(0, 5);
    var wilayahId = agendaRow[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT';
    var rawPeserta = Number(payload.jumlah_peserta);
    var jumlahPeserta = (!isFinite(rawPeserta) || rawPeserta < 1) ? 1 : Math.min(20, Math.floor(rawPeserta));
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    dbInsert('Sheet_Agenda_Rsvps', [
      rsvpId,
      agendaId,
      wilayahId,
      nama,
      whatsapp,
      String(payload.email || '').trim(),
      jumlahPeserta,
      confirmationCode,
      nowStr
    ]);

    logAudit('PUBLIC_RSVP', wilayahId, 'RECORD_AGENDA_RSVP', 'AgendaRsvp', rsvpId, {
      agenda_id: agendaId,
      confirmation_code: confirmationCode,
      jumlah_peserta: jumlahPeserta
    });

    return apiOk_({
      confirmation_code: confirmationCode,
      rsvp: {
        id: rsvpId,
        agenda_id: agendaId,
        wilayah_id: wilayahId,
        nama: nama,
        whatsapp: whatsapp,
        email: String(payload.email || '').trim(),
        jumlah_peserta: jumlahPeserta,
        confirmation_code: confirmationCode,
        created_at: nowStr
      },
      message: 'Konfirmasi kehadiran (RSVP) berhasil dicatat. Simpan kode konfirmasi Anda.'
    });
  }, 10000);
}

function handleGetPublicAgendaRsvps_(paramsOrSession, payload) {
  var agendaId = (payload && payload.agenda_id) || (paramsOrSession && paramsOrSession.agenda_id) || '';
  var isAuthenticated = Boolean(
    paramsOrSession &&
    paramsOrSession.valid === true &&
    paramsOrSession.userId &&
    paramsOrSession.role &&
    paramsOrSession.sessionId
  );
  if (isAuthenticated && String(paramsOrSession.role) === 'kader_biasa') {
    isAuthenticated = false;
  }
  var filter = agendaId ? { agenda_id: agendaId } : null;
  var rows = dbFind('Sheet_Agenda_Rsvps', filter);

  if (isAuthenticated && !isNationalExecutive_(paramsOrSession)) {
    rows = rows.filter(function(r) {
      return String(r[COL_AGENDA_RSVPS.WILAYAH_ID]) === String(paramsOrSession.wilayahId);
    });
  }

  var totalPeserta = 0;
  var list = rows.map(function(r) {
    var count = Math.max(1, Number(r[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    totalPeserta += count;
    var waRaw = String(r[COL_AGENDA_RSVPS.WHATSAPP] || '');
    var waMasked = waRaw.length > 6 ? waRaw.substring(0, 4) + '****' + waRaw.slice(-3) : waRaw;
    var item = {
      id: r[COL_AGENDA_RSVPS.ID],
      agenda_id: r[COL_AGENDA_RSVPS.AGENDA_ID],
      wilayah_id: r[COL_AGENDA_RSVPS.WILAYAH_ID],
      nama: isAuthenticated ? r[COL_AGENDA_RSVPS.NAMA] : (String(r[COL_AGENDA_RSVPS.NAMA] || '').split(' ')[0] + ' ***'),
      whatsapp_masked: waMasked,
      jumlah_peserta: count,
      confirmation_code: r[COL_AGENDA_RSVPS.CONFIRMATION_CODE],
      created_at: r[COL_AGENDA_RSVPS.CREATED_AT]
    };
    if (isAuthenticated) {
      item.whatsapp = waRaw;
      item.email = r[COL_AGENDA_RSVPS.EMAIL] || '';
    }
    return item;
  });

  return apiOk_({
    agenda_id: agendaId || 'ALL',
    total_rsvp: list.length,
    total_peserta: totalPeserta,
    list: list
  });
}

function handleGetKasTransparency_(wilayahParam) {
  var raw = dbFind('Sheet_Keuangan', null);
  var targetWilayah = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : '';
  var byWilayah = {};
  var saldoAwalByWilayah = {};

  function emptyBal() {
    return { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
  }

  function addToWallet(obj, kantong, delta) {
    obj.total += delta;
    if (kantong === 'ZAKAT') obj.zakat += delta;
    else if (kantong === 'WAKAF') obj.wakaf += delta;
    else if (kantong === 'AMIL_OPERASIONAL') obj.amil_operasional += delta;
    else obj.infaq_dakwah += delta;
  }

  var overall = emptyBal();
  var saldoAwalOverall = emptyBal();
  var receipts = [];

  for (var i = 0; i < raw.length; i++) {
    var row = raw[i];
    if (row[COL_KEUANGAN.STATUS_APPROVAL] !== 'APPROVED') continue;
    var wId = row[COL_KEUANGAN.WILAYAH_ID] || 'DPP_PUSAT';
    var nominal = Number(row[COL_KEUANGAN.NOMINAL]) || 0;
    var tipe = row[COL_KEUANGAN.TIPE] || 'MASUK';
    var mult = (tipe === 'MASUK') ? 1 : -1;
    var net = nominal * mult;
    var kantong = row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';
    var kategori = String(row[COL_KEUANGAN.KATEGORI] || '');
    var noVoucher = String(row[COL_KEUANGAN.NO_VOUCHER] || '');
    var isOpening = kategori.toLowerCase() === 'saldo awal' || noVoucher.indexOf('SALDO-AWAL') === 0;

    if (!byWilayah[wId]) byWilayah[wId] = emptyBal();
    if (!saldoAwalByWilayah[wId]) saldoAwalByWilayah[wId] = emptyBal();

    addToWallet(byWilayah[wId], kantong, net);
    if (isOpening) {
      addToWallet(saldoAwalByWilayah[wId], kantong, net);
    }

    if (!targetWilayah || targetWilayah === wId) {
      addToWallet(overall, kantong, net);
      if (isOpening) {
        addToWallet(saldoAwalOverall, kantong, net);
      }
      receipts.push({
        id: row[COL_KEUANGAN.ID],
        wilayah_id: wId,
        no_voucher: noVoucher,
        no_kwitansi: row[COL_KEUANGAN.NO_KWITANSI] || '',
        tipe: tipe,
        kantong_syariah: kantong,
        kategori: kategori,
        nominal: nominal,
        signed_nominal: net,
        tanggal: row[COL_KEUANGAN.TANGGAL] || '',
        keterangan: row[COL_KEUANGAN.KETERANGAN] || '',
        is_opening_balance: isOpening
      });
    }
  }

  return apiOk_({
    wilayah_id: targetWilayah || 'ALL',
    balances: overall,
    saldo_awal: saldoAwalOverall,
    by_wilayah: byWilayah,
    saldo_awal_by_wilayah: saldoAwalByWilayah,
    receipts: receipts
  });
}

function handleGetCausesList_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_Causes', filter);
  return apiOk_({ list: raw.map(mapCauseRow_) });
}

function handleGetPublicContentList_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_EditorialHistory', filter);
  return apiOk_({ list: raw.map(mapPublicContentRow_) });
}

function ensureUniqueContentSlug_(candidateSlug, currentId, isExplicitSlug) {
  var existingBySlug = dbFind('Sheet_EditorialHistory', { slug: candidateSlug });
  for (var i = 0; i < existingBySlug.length; i++) {
    if (String(existingBySlug[i][COL_EDITORIAL_HISTORY.ID]) !== String(currentId)) {
      if (isExplicitSlug) {
        return { ok: false, error: apiErr_('VALIDATION', 'Slug "' + candidateSlug + '" sudah digunakan oleh konten lain.') };
      }
      return { ok: true, slug: candidateSlug + '-' + String(currentId).slice(-5).toLowerCase() };
    }
  }
  return { ok: true, slug: candidateSlug };
}

function handleSavePublicContent_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  return withScriptLock_(function() {
    var id = (payload && payload.id) || ('CMS-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 4).toUpperCase());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var statusVal = (payload && payload.status) ? String(payload.status).toUpperCase() : 'PUBLISHED';
    if (statusVal !== 'UNPUBLISHED' && statusVal !== 'DRAFT') statusVal = 'PUBLISHED';
    var judulVal = (payload && payload.judul) || 'Maklumat Resmi APII';
    var hasExplicitSlug = Boolean(payload && payload.slug);
    var rawSlug = hasExplicitSlug ? slugify_(payload.slug) : slugify_(judulVal);
    var slugCheck = ensureUniqueContentSlug_(rawSlug, id, hasExplicitSlug);
    if (!slugCheck.ok) return slugCheck.error;
    var slugVal = slugCheck.slug;

    var existing = dbFindOne('Sheet_EditorialHistory', { id: id });
    if (existing) {
      var tenantGuard = assertRecordTenantAccess_(session, existing[COL_EDITORIAL_HISTORY.WILAYAH_ID]);
      if (!tenantGuard.ok) return tenantGuard;

      var updateMap = {};
      if (payload.kategori !== undefined) updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = payload.kategori;
      if (payload.judul !== undefined) updateMap[COL_EDITORIAL_HISTORY.JUDUL] = payload.judul;
      if (payload.konten !== undefined) updateMap[COL_EDITORIAL_HISTORY.KONTEN] = payload.konten;
      if (payload.status !== undefined) updateMap[COL_EDITORIAL_HISTORY.STATUS] = statusVal;
      if (payload.slug !== undefined) updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugVal;
      updateMap[COL_EDITORIAL_HISTORY.AUTHOR] = session.username;
      updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id, updateMap);
    } else {
      dbInsert('Sheet_EditorialHistory', [
        id,
        wilayahId,
        (payload && payload.kategori) || 'WARTA',
        judulVal,
        (payload && payload.konten) || '',
        session.username,
        nowStr,
        statusVal,
        slugVal
      ]);
    }

    var saved = dbFindOne('Sheet_EditorialHistory', { id: id });
    logAudit(session.userId, wilayahId, 'SAVE_PUBLIC_CONTENT', 'EditorialCMS', id, { judul: judulVal, status: statusVal, slug: slugVal });
    return apiOk_({
      content: mapPublicContentRow_(saved),
      message: 'Konten warta/agenda publik berhasil disimpan.'
    });
  }, 10000);
}

function handleUpdatePublicContent_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var id = payload && payload.id;
  if (!id) {
    return apiErr_('VALIDATION', 'ID konten publik wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_EditorialHistory', { id: id });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Konten publik tidak ditemukan.');
    }

    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var updateMap = {};
    if (payload.kategori !== undefined) updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = payload.kategori;
    if (payload.judul !== undefined) updateMap[COL_EDITORIAL_HISTORY.JUDUL] = payload.judul;
    if (payload.konten !== undefined) updateMap[COL_EDITORIAL_HISTORY.KONTEN] = payload.konten;
    if (payload.wilayah_id !== undefined) updateMap[COL_EDITORIAL_HISTORY.WILAYAH_ID] = payload.wilayah_id;
    if (payload.status !== undefined) {
      var st = String(payload.status).toUpperCase();
      updateMap[COL_EDITORIAL_HISTORY.STATUS] = (st === 'UNPUBLISHED' || st === 'DRAFT') ? st : 'PUBLISHED';
    }
    if (payload.slug !== undefined) {
      var cleanSlug = slugify_(payload.slug);
      var slugCheck = ensureUniqueContentSlug_(cleanSlug, id, true);
      if (!slugCheck.ok) return slugCheck.error;
      updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugCheck.slug;
    }
    updateMap[COL_EDITORIAL_HISTORY.AUTHOR] = session.username;
    updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;

    dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id, updateMap);
    var saved = dbFindOne('Sheet_EditorialHistory', { id: id });
    logAudit(session.userId, saved[COL_EDITORIAL_HISTORY.WILAYAH_ID], 'UPDATE_PUBLIC_CONTENT', 'EditorialCMS', id, {
      judul: saved[COL_EDITORIAL_HISTORY.JUDUL],
      status: saved[COL_EDITORIAL_HISTORY.STATUS]
    });

    return apiOk_({
      content: mapPublicContentRow_(saved),
      message: 'Konten publik berhasil diperbarui.'
    });
  }, 10000);
}

function handleDeletePublicContent_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var id = payload && payload.id;
  if (!id) {
    return apiErr_('VALIDATION', 'ID konten publik wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_EditorialHistory', { id: id });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Konten publik tidak ditemukan.');
    }

    var deleted = dbDelete('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id);
    if (!deleted) {
      return apiErr_('NOT_FOUND', 'Konten publik gagal dihapus.');
    }

    logAudit(session.userId, existing[COL_EDITORIAL_HISTORY.WILAYAH_ID], 'DELETE_PUBLIC_CONTENT', 'EditorialCMS', id, {
      judul: existing[COL_EDITORIAL_HISTORY.JUDUL]
    });

    return apiOk_({
      deleted: true,
      id: id,
      message: 'Konten publik berhasil dihapus.'
    });
  }, 10000);
}

function handleGetWilayahList_() {
  var raw = dbFind('Sheet_Wilayah', { is_active: 'TRUE' });
  return apiOk_({ list: raw.map(mapWilayahRow_) });
}

function handleRecordVisitor_(payload) {
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  dbInsert('Sheet_Visitors', [
    'VIS-' + new Date().getTime(),
    (payload && payload.wilayah_id) || 'DPP_PUSAT',
    nowStr,
    (payload && payload.ip_hash) || 'anon',
    (payload && payload.user_agent) || '',
    (payload && payload.page_viewed) || '/'
  ]);
  return apiOk_({ recorded: true });
}

function handleGetDashboardStats_(session, targetWilayah) {
  var wilGuard = assertAuthorizedWilayah_(session, targetWilayah);
  if (!wilGuard.ok) return wilGuard;
  var wil = wilGuard.wilayah_id;

  var filter = wil === 'ALL' ? null : { wilayah_id: wil };
  var suratCount = dbFind('Sheet_Surat', filter).length;
  var suratMasukCount = dbFind('Sheet_Surat_Masuk', filter).length;
  var pendaftarCount = dbFind('Sheet_Pendaftar', filter).length;
  var keuangan = handleGetKeuanganList_(session, { wilayah_id: wil });
  var saldoObj = keuangan.ok && keuangan.data ? keuangan.data.saldo : { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
  var driveState = computeDriveVaultState_(wil, '');

  return apiOk_({
    stats: {
      surat_keluar_count: suratCount,
      surat_masuk_count: suratMasukCount,
      pendaftar_count: pendaftarCount,
      saldo_kas: saldoObj,
      drive_quota: driveState.quota,
      drive_files_count: driveState.quota.total_files
    }
  });
}

function handleGetNationalOverview_(session) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  var nationalRoles = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'];
  if (nationalRoles.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Hanya pimpinan atau dewan pengawas nasional yang berwenang melihat ikhtisar seluruh wilayah.');
  }
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') {
    return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Ikhtisar Nasional hanya dapat diakses oleh pengurus tingkat DPP_PUSAT.');
  }

  var wilayahRows = dbFind('Sheet_Wilayah', { is_active: 'TRUE' });
  var keuRows = dbFind('Sheet_Keuangan', null);
  var suratRows = dbFind('Sheet_Surat', null);
  var pendaftarRows = dbFind('Sheet_Pendaftar', null);
  var smRows = dbFind('Sheet_Surat_Masuk', null);
  var dispRows = dbFind('Sheet_Disposisi', null);
  var advRows = dbFind('Sheet_Advokasi', null);
  var ktaRows = dbFind('Sheet_KTA_Nasional', null);
  var cmsRows = dbFind('Sheet_EditorialHistory', null);
  var rsvpRows = dbFind('Sheet_Agenda_Rsvps', null);

  var byId = {};
  var order = [];
  for (var i = 0; i < wilayahRows.length; i++) {
    var wId = String(wilayahRows[i][COL_WILAYAH.ID] || '');
    if (!wId) continue;
    byId[wId] = {
      wilayah_id: wId,
      nama: wilayahRows[i][COL_WILAYAH.NAMA] || wId,
      kode: wilayahRows[i][COL_WILAYAH.KODE] || wId,
      slug: wilayahRows[i][COL_WILAYAH.SLUG] || '',
      saldo_total: 0,
      pending_surat: 0,
      pending_kas: 0,
      pending_kta: 0,
      pending_disposisi: 0,
      active_advokasi: 0,
      active_anggota: 0,
      upcoming_rsvp_count: 0
    };
    order.push(wId);
  }

  for (var k = 0; k < keuRows.length; k++) {
    var kr = keuRows[k];
    var kw = byId[kr[COL_KEUANGAN.WILAYAH_ID]];
    if (!kw) continue;
    var ks = String(kr[COL_KEUANGAN.STATUS_APPROVAL] || '');
    if (ks === 'APPROVED') {
      var nom = Number(kr[COL_KEUANGAN.NOMINAL]) || 0;
      kw.saldo_total += (kr[COL_KEUANGAN.TIPE] === 'MASUK' ? nom : -nom);
    } else if (ks === 'VERIFIKASI_BENDAHARA' || ks === 'VERIFIED_BENDAHARA' || ks === 'VERIFIKASI_KETUM') {
      kw.pending_kas += 1;
    }
  }

  for (var s = 0; s < suratRows.length; s++) {
    var sr = suratRows[s];
    var sw = byId[sr[COL_SURAT_KELUAR.WILAYAH_ID]];
    if (!sw) continue;
    var ss = String(sr[COL_SURAT_KELUAR.STATUS] || '');
    if (ss === 'DRAFT' || ss === 'AJUKAN' || ss === 'PENDING_KETUA') {
      sw.pending_surat += 1;
    }
  }

  for (var p = 0; p < pendaftarRows.length; p++) {
    var pr = pendaftarRows[p];
    var pw = byId[pr[COL_PENDAFTAR.WILAYAH_ID]];
    if (!pw) continue;
    var ps = String(pr[COL_PENDAFTAR.STATUS] || '');
    if (ps === 'MENUNGGU_VERIFIKASI' || ps === 'VERIFIED_SEKRETARIS') {
      pw.pending_kta += 1;
    }
  }

  var smWithDisp = {};
  for (var d = 0; d < dispRows.length; d++) {
    var dr = dispRows[d];
    smWithDisp[String(dr[COL_DISPOSISI.SURAT_MASUK_ID] || '')] = true;
    var dw = byId[dr[COL_DISPOSISI.WILAYAH_ID]];
    if (!dw) continue;
    var ds = String(dr[COL_DISPOSISI.STATUS] || '');
    if (ds !== 'SELESAI_DITINDAKLANJUTI' && ds !== 'SELESAI') {
      dw.pending_disposisi += 1;
    }
  }
  for (var m = 0; m < smRows.length; m++) {
    var smr = smRows[m];
    if (smWithDisp[String(smr[COL_SURAT_MASUK.ID] || '')]) continue;
    var mw = byId[smr[COL_SURAT_MASUK.WILAYAH_ID]];
    if (!mw) continue;
    if (String(smr[COL_SURAT_MASUK.STATUS_DISPOSISI] || '') === 'MENUNGGU_DISPOSISI') {
      mw.pending_disposisi += 1;
    }
  }

  for (var a = 0; a < advRows.length; a++) {
    var ar = advRows[a];
    var aw = byId[ar[COL_ADVOKASI.WILAYAH_ID]];
    if (!aw) continue;
    var ast = String(ar[COL_ADVOKASI.STATUS] || '').toUpperCase();
    if (ast !== 'SELESAI' && ast !== 'DITUTUP' && ast !== 'CLOSED') {
      aw.active_advokasi += 1;
    }
  }

  for (var t = 0; t < ktaRows.length; t++) {
    var tr = ktaRows[t];
    var tw = byId[tr[COL_KTA_NASIONAL.WILAYAH_ID]];
    if (tw && isTrueFlag_(tr[COL_KTA_NASIONAL.IS_ACTIVE])) {
      tw.active_anggota += 1;
    }
  }

  var todayStart = getJakartaTodayStart_();
  var upcomingAgendaIds = {};
  for (var c = 0; c < cmsRows.length; c++) {
    var cr = cmsRows[c];
    if (String(cr[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA' && isPublicPublishedRow_(cr)) {
      var evDate = extractAgendaEventDate_(cr);
      if (!evDate || isNaN(evDate.getTime()) || evDate.getTime() >= todayStart.getTime()) {
        upcomingAgendaIds[String(cr[COL_EDITORIAL_HISTORY.ID] || '')] = true;
      }
    }
  }
  for (var r = 0; r < rsvpRows.length; r++) {
    var rr = rsvpRows[r];
    if (!upcomingAgendaIds[String(rr[COL_AGENDA_RSVPS.AGENDA_ID] || '')]) continue;
    var rw = byId[rr[COL_AGENDA_RSVPS.WILAYAH_ID]];
    if (rw) {
      rw.upcoming_rsvp_count += Math.max(1, Number(rr[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    }
  }

  var result = [];
  for (var idx = 0; idx < order.length; idx++) {
    result.push(byId[order[idx]]);
  }
  return apiOk_({ wilayah: result });
}

function handleEscalateToDpp_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var entity = String((payload && payload.entity) || '').trim().toLowerCase();
  var recordId = String((payload && (payload.record_id || payload.id)) || '').trim();
  var alasan = String((payload && payload.alasan) || '').trim();

  if (['advokasi', 'proker', 'surat'].indexOf(entity) === -1) {
    return apiErr_('VALIDATION', 'Entitas eskalasi wajib berupa advokasi, proker, atau surat.');
  }
  if (!recordId) {
    return apiErr_('VALIDATION', 'ID rekod target eskalasi wajib diisi.');
  }
  if (!alasan) {
    return apiErr_('VALIDATION', 'Alasan eskalasi wajib diisi.');
  }

  return withScriptLock_(function() {
    var recWilayah = '';
    var title = '';
    var tujuanDivisi = 'umum';

    if (entity === 'advokasi') {
      var adv = dbFindOne('Sheet_Advokasi', { id: recordId });
      if (!adv) return apiErr_('NOT_FOUND', 'Perkara advokasi tidak ditemukan.');
      if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'hukum') {
        return apiErr_('DIVISION_FORBIDDEN', 'Hanya Ketua Divisi Hukum yang berwenang mengeskalasi perkara advokasi.');
      }
      recWilayah = adv[COL_ADVOKASI.WILAYAH_ID];
      title = (adv[COL_ADVOKASI.TIKET_NO] || recordId) + ' - ' + (adv[COL_ADVOKASI.NAMA_DAI] || 'Dai APII');
      tujuanDivisi = 'hukum';
    } else if (entity === 'proker') {
      var prk = dbFindOne('Sheet_Divisi', { id: recordId });
      if (!prk) return apiErr_('NOT_FOUND', 'Program kerja tidak ditemukan.');
      if (session.role === 'ketua_divisi' && (!session.divisi || String(prk[COL_DIVISI.DIVISI_KODE] || '').toLowerCase() !== String(session.divisi).toLowerCase())) {
        return apiErr_('DIVISION_FORBIDDEN', 'Anda hanya dapat mengeskalasi program kerja divisi sendiri.');
      }
      recWilayah = prk[COL_DIVISI.WILAYAH_ID];
      title = prk[COL_DIVISI.NAMA_PROGRAM] || recordId;
      tujuanDivisi = String(prk[COL_DIVISI.DIVISI_KODE] || 'dakwah').toLowerCase();
    } else {
      var srt = dbFindOne('Sheet_Surat', { id: recordId });
      if (!srt) return apiErr_('NOT_FOUND', 'Surat tidak ditemukan.');
      if (session.role === 'ketua_divisi') {
        return apiErr_('FORBIDDEN_ROLE', 'Ketua Divisi tidak berwenang mengeskalasi surat keluar.');
      }
      recWilayah = srt[COL_SURAT_KELUAR.WILAYAH_ID];
      title = (srt[COL_SURAT_KELUAR.NOMOR_SURAT] || recordId) + ' - ' + (srt[COL_SURAT_KELUAR.PERIHAL] || 'Surat Dinas');
      tujuanDivisi = 'umum';
    }

    var tenantGuard = assertRecordTenantAccess_(session, recWilayah);
    if (!tenantGuard.ok) return tenantGuard;

    var existingEsk = dbFindOne('Sheet_Surat_Masuk', { no_surat_asli: recordId, wilayah_id: 'DPP_PUSAT' });
    if (existingEsk) {
      return apiErr_('VALIDATION', 'Rekod "' + recordId + '" sudah pernah dieskalasi ke DPP Pusat (' + existingEsk[COL_SURAT_MASUK.NO_AGENDA] + ').');
    }

    var now = new Date();
    var jktEsk = getJakartaDateParts_(now);
    var uid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var seqAgenda = getNextSequence('DPP_PUSAT', 'AGENDA_MASUK');
    var noAgenda = 'AGD-' + jktEsk.year + '-' + ('000' + seqAgenda).slice(-4);
    var suratMasukId = 'SM-ESK-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
    var disposisiId = 'DSP-ESK-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + uid;
    var asalSurat = '[ESKALASI ' + recWilayah + '] ' + title;
    var urgensi = entity === 'advokasi' ? 'DARURAT' : 'SEGERA';
    var drafText = 'Eskalasi ' + entity.toUpperCase() + ' (' + recordId + ') dari ' + recWilayah + ' oleh ' + (session.fullname || session.username) + ': ' + alasan;
    var nowDate = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy');
    var nowTime = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    dbInsert('Sheet_Surat_Masuk', [
      suratMasukId,
      'DPP_PUSAT',
      noAgenda,
      asalSurat,
      recordId,
      nowDate,
      nowDate,
      asalSurat,
      alasan,
      '',
      'MENUNGGU_DISPOSISI',
      nowTime
    ]);

    dbInsert('Sheet_Disposisi', [
      disposisiId,
      'DPP_PUSAT',
      suratMasukId,
      drafText,
      '',
      tujuanDivisi,
      urgensi,
      '',
      alasan,
      '',
      'DRAF_SEKRETARIS',
      '',
      nowTime,
      '{}'
    ]);

    logAudit(session.userId, recWilayah, 'ESCALATE_TO_DPP', entity.toUpperCase(), recordId, {
      disposisi_id: disposisiId,
      no_agenda: noAgenda,
      alasan: alasan
    });

    return apiOk_({
      disposisi_id: disposisiId,
      surat_masuk_id: suratMasukId,
      no_agenda: noAgenda,
      target_wilayah: 'DPP_PUSAT',
      deep_link: '#disposisi?id=' + disposisiId,
      message: 'Eskalasi berhasil dikirim ke meja pimpinan DPP Pusat.'
    });
  }, 10000);
}

function handleGetUsersList_(session) {
  if (session.role !== 'superadmin') {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin yang berwenang melihat daftar seluruh pengguna.');
  }
  var raw = dbFind('Sheet_Users', null, 200);
  return apiOk_({ list: raw.map(mapUserRow_) });
}

function handleSaveUser_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  if (!payload) {
    return apiErr_('VALIDATION', 'Payload pengguna wajib diisi.');
  }

  return withScriptLock_(function() {
    var userId = payload.user_id || ('USR-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var isActiveStr = (payload.is_active === false || String(payload.is_active).toUpperCase() === 'FALSE' || String(payload.is_active) === '0')
      ? 'FALSE'
      : 'TRUE';

    var ALLOWED_USER_ROLES = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi', 'kader_biasa'];
    if (payload.role !== undefined && ALLOWED_USER_ROLES.indexOf(String(payload.role)) === -1) {
      return apiErr_('VALIDATION', 'Peran "' + payload.role + '" tidak valid.');
    }
    if (payload.wilayah_id !== undefined) {
      var targetWilCheck = dbFindOne('Sheet_Wilayah', { id: payload.wilayah_id });
      if (!targetWilCheck) {
        return apiErr_('VALIDATION', 'Wilayah "' + payload.wilayah_id + '" tidak terdaftar.');
      }
    }

    var existing = dbFindOne('Sheet_Users', { user_id: userId });
    var tempPassword = null;

    if (existing) {
      var updateMap = {};
      if (payload.wilayah_id !== undefined) updateMap[COL_USERS.WILAYAH_ID] = payload.wilayah_id;
      if (payload.username !== undefined) {
        var dupOnEdit = dbFindOne('Sheet_Users', { username: payload.username });
        if (dupOnEdit && String(dupOnEdit[COL_USERS.USER_ID]) !== String(userId)) {
          return apiErr_('VALIDATION', 'Username "' + payload.username + '" sudah digunakan pengguna lain.');
        }
        updateMap[COL_USERS.USERNAME] = payload.username;
      }
      if (payload.fullname !== undefined || payload.full_name !== undefined) {
        updateMap[COL_USERS.FULLNAME] = payload.fullname !== undefined ? payload.fullname : payload.full_name;
      }
      if (payload.email !== undefined) updateMap[COL_USERS.EMAIL] = payload.email;
      if (payload.phone !== undefined) updateMap[COL_USERS.PHONE] = payload.phone;
      if (payload.role !== undefined) updateMap[COL_USERS.ROLE] = payload.role;
      if (payload.divisi !== undefined) updateMap[COL_USERS.DIVISI] = payload.divisi;
      if (payload.is_active !== undefined) updateMap[COL_USERS.IS_ACTIVE] = isActiveStr;

      if (payload.reset_password === true || payload.password) {
        if (payload.password) {
          var updPwdStr = String(payload.password);
          if (updPwdStr.length < 6 || !/[A-Za-z]/.test(updPwdStr) || !/[0-9]/.test(updPwdStr)) {
            return apiErr_('VALIDATION', 'Kata sandi sementara minimal 6 karakter alfanumerik (huruf dan angka).');
          }
        }
        tempPassword = payload.password || generateRandomPassword_(12);
        updateMap[COL_USERS.PASSWORD_HASH] = hashPassword_(tempPassword);
        updateMap[COL_USERS.MUST_CHANGE_PASSWORD] = 'TRUE';
        revokeAllUserSessions_(userId);
        revokeAllUserSessions_(existing[COL_USERS.USERNAME]);
      }

      dbUpdate('Sheet_Users', COL_USERS.USER_ID, userId, updateMap);

      if (payload.is_active !== undefined && isActiveStr === 'FALSE') {
        revokeAllUserSessions_(userId);
        revokeAllUserSessions_(existing[COL_USERS.USERNAME]);
      }
    } else {
      if (!payload.username || !(payload.fullname || payload.full_name)) {
        return apiErr_('VALIDATION', 'Username dan nama lengkap wajib diisi untuk pengguna baru.');
      }
      var dupUsername = dbFindOne('Sheet_Users', { username: payload.username });
      if (dupUsername) {
        return apiErr_('VALIDATION', 'Username "' + payload.username + '" sudah terdaftar.');
      }
      if (payload.password) {
        var newPwdStr = String(payload.password);
        if (newPwdStr.length < 6 || !/[A-Za-z]/.test(newPwdStr) || !/[0-9]/.test(newPwdStr)) {
          return apiErr_('VALIDATION', 'Kata sandi sementara minimal 6 karakter alfanumerik (huruf dan angka).');
        }
      }
      tempPassword = payload.password || generateRandomPassword_(12);
      var passwordHash = hashPassword_(tempPassword);

      dbInsert('Sheet_Users', [
        userId,
        payload.wilayah_id || 'DPP_PUSAT',
        payload.username,
        payload.fullname || payload.full_name,
        payload.email || '',
        payload.phone || '',
        passwordHash,
        payload.role || 'anggota_divisi',
        'STANDARD',
        isActiveStr,
        nowStr,
        payload.divisi || '',
        'TRUE'
      ]);
    }

    var savedUser = dbFindOne('Sheet_Users', { user_id: userId });
    logAudit(session.userId, session.wilayahId, 'SAVE_USER', 'User', userId, {
      role: savedUser ? savedUser[COL_USERS.ROLE] : payload.role,
      is_active: isActiveStr
    });

    var responseData = {
      user: mapUserRow_(savedUser),
      message: 'Data pengguna pengurus berhasil disimpan.'
    };
    if (tempPassword !== null) {
      responseData.temp_password = tempPassword;
    }
    return apiOk_(responseData);
  }, 10000);
}

function handleToggleUserStatus_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetUserId = payload && (payload.user_id || payload.target_user_id || payload.id);
  if (!targetUserId) {
    return apiErr_('VALIDATION', 'ID pengguna wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_Users', { user_id: targetUserId });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    var currentActive = isTrueFlag_(existing[COL_USERS.IS_ACTIVE]);
    var nextActive = (payload.is_active !== undefined) ? Boolean(payload.is_active === true || String(payload.is_active).toUpperCase() === 'TRUE' || String(payload.is_active) === '1') : !currentActive;
    if (String(targetUserId) === String(session.userId) && !nextActive) {
      return apiErr_('VALIDATION', 'Tidak dapat menonaktifkan akun Superadmin yang sedang digunakan.');
    }

    var nextStr = nextActive ? 'TRUE' : 'FALSE';
    var updateMap = {};
    updateMap[COL_USERS.IS_ACTIVE] = nextStr;
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, targetUserId, updateMap);

    if (!nextActive) {
      revokeAllUserSessions_(targetUserId);
      revokeAllUserSessions_(existing[COL_USERS.USERNAME]);
    }

    var updatedUser = dbFindOne('Sheet_Users', { user_id: targetUserId });
    logAudit(session.userId, session.wilayahId, 'TOGGLE_USER_STATUS', 'User', targetUserId, {
      username: existing[COL_USERS.USERNAME],
      is_active: nextActive
    });

    return apiOk_({
      user: mapUserRow_(updatedUser),
      is_active: nextActive,
      message: nextActive ? 'Akun pengguna berhasil diaktifkan kembali.' : 'Akun pengguna dinonaktifkan (Demisioner) dan seluruh sesinya dicabut.'
    });
  }, 10000);
}

function handleRegisterNewWilayah_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  return withScriptLock_(function() {
    var rawKode = (payload && (payload.kode || payload.code)) || 'NEW';
    var cleanCode = String(rawKode).toUpperCase().replace(/^(DPW[_-])/i, '').replace(/[^A-Z0-9]/g, '');
    var id = 'DPW_' + (cleanCode || 'NEW');
    var existing = dbFindOne('Sheet_Wilayah', { id: id });
    if (existing) {
      return apiErr_('VALIDATION', 'Kode wilayah ' + id + ' sudah terdaftar.');
    }

    var nama = (payload && (payload.nama || payload.name)) || ('DPW ' + cleanCode);
    var kode = (payload && (payload.kode || payload.code)) || ('DPW-' + cleanCode);
    var slug = String((payload && payload.slug) || cleanCode).trim().toLowerCase();
    var dupSlug = dbFindOne('Sheet_Wilayah', { slug: slug });
    if (dupSlug) {
      return apiErr_('VALIDATION', 'Slug wilayah "' + slug + '" sudah digunakan wilayah lain.');
    }
    var alamat = (payload && (payload.alamat || payload.address)) || (payload && payload.city ? ('Sekretariat DPW APII, ' + payload.city) : '');

    dbInsert('Sheet_Wilayah', [
      id,
      nama,
      kode,
      slug,
      alamat,
      'TRUE'
    ]);

    var saved = dbFindOne('Sheet_Wilayah', { id: id });
    logAudit(session.userId, 'DPP_PUSAT', 'REGISTER_TENANT_WILAYAH', 'Wilayah', id, { nama: nama, slug: slug });
    return apiOk_({
      wilayah: mapWilayahRow_(saved),
      message: 'DPW baru berhasil didaftarkan ke jaringan multi-tenant nasional.'
    });
  }, 10000);
}

function handleAddNewTenantWilayah_(session, payload) {
  return handleRegisterNewWilayah_(session, payload);
}

function handleUpdateWilayah_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetId = payload && (payload.id || payload.wilayah_id);
  if (!targetId) {
    return apiErr_('VALIDATION', 'ID wilayah wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_Wilayah', { id: targetId });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Data wilayah "' + targetId + '" tidak ditemukan.');
    }

    var updateMap = {};
    if (payload.nama !== undefined || payload.name !== undefined) {
      updateMap[COL_WILAYAH.NAMA] = payload.nama !== undefined ? payload.nama : payload.name;
    }
    if (payload.kode !== undefined || payload.code !== undefined) {
      updateMap[COL_WILAYAH.KODE] = payload.kode !== undefined ? payload.kode : payload.code;
    }
    if (payload.slug !== undefined) {
      var cleanUpdSlug = String(payload.slug).trim().toLowerCase();
      var dupUpdSlug = dbFindOne('Sheet_Wilayah', { slug: cleanUpdSlug });
      if (dupUpdSlug && String(dupUpdSlug[COL_WILAYAH.ID]) !== String(targetId)) {
        return apiErr_('VALIDATION', 'Slug wilayah "' + cleanUpdSlug + '" sudah digunakan wilayah lain.');
      }
      updateMap[COL_WILAYAH.SLUG] = cleanUpdSlug;
    }
    if (payload.alamat !== undefined || payload.address !== undefined) {
      updateMap[COL_WILAYAH.ALAMAT] = payload.alamat !== undefined ? payload.alamat : payload.address;
    }
    if (payload.is_active !== undefined) {
      updateMap[COL_WILAYAH.IS_ACTIVE] = (payload.is_active === false || String(payload.is_active).toUpperCase() === 'FALSE' || String(payload.is_active) === '0') ? 'FALSE' : 'TRUE';
    }

    dbUpdate('Sheet_Wilayah', COL_WILAYAH.ID, targetId, updateMap);
    var saved = dbFindOne('Sheet_Wilayah', { id: targetId });
    logAudit(session.userId, 'DPP_PUSAT', 'UPDATE_WILAYAH', 'Wilayah', targetId, {
      nama: saved[COL_WILAYAH.NAMA],
      slug: saved[COL_WILAYAH.SLUG]
    });

    return apiOk_({
      wilayah: mapWilayahRow_(saved),
      message: 'Data wilayah berhasil diperbarui.'
    });
  }, 10000);
}

function hasWilayahDependents_(wilayahId) {
  var tables = ['Sheet_Users', 'Sheet_Surat', 'Sheet_Surat_Masuk', 'Sheet_Keuangan', 'Sheet_KTA_Nasional', 'Sheet_Pendaftar', 'Sheet_Divisi'];
  for (var i = 0; i < tables.length; i++) {
    if (dbFindOne(tables[i], { wilayah_id: wilayahId })) return true;
  }
  return false;
}

function handleDeleteWilayah_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetId = payload && (payload.id || payload.wilayah_id);
  if (!targetId) {
    return apiErr_('VALIDATION', 'ID wilayah wajib disertakan.');
  }
  if (String(targetId) === 'DPP_PUSAT') {
    return apiErr_('VALIDATION', 'Wilayah pusat DPP_PUSAT tidak dapat dihapus.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_Wilayah', { id: targetId });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Data wilayah "' + targetId + '" tidak ditemukan.');
    }

    if (hasWilayahDependents_(targetId)) {
      var upd = {};
      upd[COL_WILAYAH.IS_ACTIVE] = 'FALSE';
      dbUpdate('Sheet_Wilayah', COL_WILAYAH.ID, targetId, upd);
      var deactivated = dbFindOne('Sheet_Wilayah', { id: targetId });
      logAudit(session.userId, 'DPP_PUSAT', 'DEACTIVATE_WILAYAH', 'Wilayah', targetId, {
        nama: existing[COL_WILAYAH.NAMA],
        reason: 'Dependent records exist'
      });
      return apiOk_({
        deleted: false,
        deactivated: true,
        id: targetId,
        wilayah: mapWilayahRow_(deactivated),
        message: 'Wilayah "' + targetId + '" memiliki data terkait sehingga dinonaktifkan (is_active=FALSE) demi integritas audit.'
      });
    }

    var deleted = dbDelete('Sheet_Wilayah', COL_WILAYAH.ID, targetId);
    if (!deleted) {
      return apiErr_('NOT_FOUND', 'Data wilayah gagal dihapus.');
    }

    logAudit(session.userId, 'DPP_PUSAT', 'DELETE_WILAYAH', 'Wilayah', targetId, {
      nama: existing[COL_WILAYAH.NAMA]
    });

    return apiOk_({
      deleted: true,
      id: targetId,
      message: 'Data wilayah "' + targetId + '" berhasil dihapus.'
    });
  }, 10000);
}

function handleGetAuditLogs_(session, payload) {
  if (['superadmin', 'pengawas', 'pembina'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Dewan Pengawas, Pembina, atau Superadmin yang berwenang meninjau log audit.');
  }

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = (session.role === 'superadmin' || session.role === 'pengawas') && targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_AuditLogs', filter);
  rawList.reverse();

  var offset = Math.max(0, Number(payload && payload.offset) || 0);
  var limitVal = payload && payload.limit !== undefined ? Number(payload.limit) : 200;
  var pageLimit = (!isNaN(limitVal) && limitVal > 0) ? Math.min(1000, limitVal) : rawList.length;
  var paged = rawList.slice(offset, offset + pageLimit);

  var list = paged.map(function(r) {
    return {
      id: r[COL_AUDIT_LOGS.ID],
      timestamp: r[COL_AUDIT_LOGS.TIMESTAMP],
      user_id: r[COL_AUDIT_LOGS.USER_ID],
      wilayah_id: r[COL_AUDIT_LOGS.WILAYAH_ID],
      action: r[COL_AUDIT_LOGS.ACTION],
      entity: r[COL_AUDIT_LOGS.ENTITY],
      record_id: r[COL_AUDIT_LOGS.RECORD_ID],
      details_json: r[COL_AUDIT_LOGS.DETAILS_JSON],
      ip_address: r[COL_AUDIT_LOGS.IP_ADDRESS]
    };
  });

  return apiOk_({
    list: list,
    total: rawList.length,
    offset: offset,
    limit: pageLimit
  });
}

function handleGetSettings_(session) {
  var rows = dbFind('Sheet_Settings', null, 1000);
  var settings = {};
  var tenants = {};
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][COL_SETTINGS.KEY] || '');
    var v = rows[i][COL_SETTINGS.VALUE];
    if (!k) continue;
    var tm = k.match(/^TENANT:([^:]+):(.+)$/);
    if (tm) {
      var tId = tm[1];
      var subKey = tm[2];
      if (!tenants[tId]) tenants[tId] = {};
      tenants[tId][subKey] = v;
    } else {
      settings[k] = v;
    }
  }
  settings.tenants = tenants;
  return apiOk_({ settings: settings });
}

function handleGetSettingsAudit_(session, payload) {
  if (['superadmin', 'pengawas', 'pembina'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Dewan Pengawas, Pembina, atau Superadmin yang berwenang melihat riwayat perubahan pengaturan sistem.');
  }
  var rows = dbFind('Sheet_Settings_Audit', null, 200);
  var list = rows.map(function(r) {
    return {
      id: r[COL_SETTINGS_AUDIT.ID],
      key: r[COL_SETTINGS_AUDIT.KEY],
      old_value: r[COL_SETTINGS_AUDIT.OLD_VALUE],
      new_value: r[COL_SETTINGS_AUDIT.NEW_VALUE],
      changed_by: r[COL_SETTINGS_AUDIT.CHANGED_BY],
      timestamp: r[COL_SETTINGS_AUDIT.TIMESTAMP]
    };
  });
  return apiOk_({ list: list });
}

function handleSaveSettings_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var rawSettings = (payload && payload.settings) || {};
  var targetScope = String((payload && payload.wilayah_id) || rawSettings.scope || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
  var GLOBAL_SETTINGS_KEYS = {
    PUBLIC_SHOW_VERIFIKASI: true, PUBLIC_SHOW_PROFIL: true, PUBLIC_SHOW_WARTA: true,
    PUBLIC_SHOW_AGENDA: true, PUBLIC_SHOW_INFAQ: true, PUBLIC_SHOW_PETA: true,
    PUBLIC_SHOW_KONSULTASI: true, PUBLIC_SHOW_ADVOKASI: true, PUBLIC_SHOW_KONTAK: true,
    PUBLIC_KTA_STATUS: true, PUBLIC_KTA_MESSAGE: true, PUBLIC_SECTION_COPY: true,
    PLAFON_KAS_TUNAI: true, plafon_kas_tunai: true, plafonKasTunai: true
  };
  var normalizedSettings = {};
  for (var sKey in rawSettings) {
    if (!Object.prototype.hasOwnProperty.call(rawSettings, sKey)) continue;
    var val = rawSettings[sKey];
    var upperKey = String(sKey).trim().toUpperCase();
    if (upperKey === 'PUBLIC_KTA_STATUS') {
      var ktaStatusVal = String(val || '').trim().toUpperCase();
      if (['BUKA', 'PENDING', 'TUTUP'].indexOf(ktaStatusVal) === -1) {
        return apiErr_('VALIDATION', 'Nilai PUBLIC_KTA_STATUS tidak valid. Pilihan: BUKA, PENDING, atau TUTUP.');
      }
      val = ktaStatusVal;
    } else if (upperKey === 'PLAFON_KAS_TUNAI') {
      var plafonNum = Number(val);
      if (!isFinite(plafonNum) || plafonNum <= 0) {
        return apiErr_('VALIDATION', 'Plafon kas tunai harus berupa nominal positif.');
      }
      val = String(plafonNum);
    } else if (val !== null && typeof val === 'object') {
      val = JSON.stringify(val);
    }
    var storageKey = (!GLOBAL_SETTINGS_KEYS[sKey] && !GLOBAL_SETTINGS_KEYS[upperKey] && targetScope !== 'DPP_PUSAT')
      ? ('TENANT:' + targetScope + ':' + sKey)
      : sKey;
    normalizedSettings[storageKey] = val;
  }

  return withScriptLock_(function() {
    var newSettings = normalizedSettings;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var existingRows = dbFind('Sheet_Settings', null);
    var existingMap = {};
    for (var i = 0; i < existingRows.length; i++) {
      existingMap[existingRows[i][0]] = existingRows[i][1];
    }

    var changedKeys = [];
    for (var key in newSettings) {
      if (!Object.prototype.hasOwnProperty.call(newSettings, key)) continue;
      var oldVal = String(existingMap[key] === undefined || existingMap[key] === null ? '' : existingMap[key]);
      var newVal = String(newSettings[key] === undefined || newSettings[key] === null ? '' : newSettings[key]);
      if (oldVal !== newVal) {
        var auditId = 'SET-AUD-' + Utilities.getUuid().substring(0, 6).toUpperCase();
        dbInsert('Sheet_Settings_Audit', [
          auditId,
          key.toUpperCase(),
          oldVal,
          newVal,
          session.userId,
          nowStr
        ]);

        var existingRow = dbFindOne('Sheet_Settings', { key: key });
        if (existingRow) {
          dbUpdate('Sheet_Settings', { key: key }, {
            value: newVal,
            updated_by: session.userId,
            updated_at: nowStr
          });
        } else {
          dbInsert('Sheet_Settings', [
            key,
            newVal,
            (payload && payload.wilayah_id) || 'DPP_PUSAT',
            session.userId,
            nowStr
          ]);
        }
        existingMap[key] = newVal;
        changedKeys.push(key);
      }
    }

    logAudit(session.userId, targetScope, 'UPDATE_SETTINGS', 'Settings', 'MASTER_SETTINGS', { changed_keys: changedKeys, scope: targetScope });
    var updatedSettingsRes = handleGetSettings_(session);
    return apiOk_({
      settings: updatedSettingsRes.ok ? updatedSettingsRes.data.settings : existingMap,
      changed_count: changedKeys.length,
      message: 'Master Pengaturan Yayasan berhasil disinkronkan.'
    });
  }, 10000);
}

function handleGetActiveSessions_(session) {
  if (['superadmin', 'ketua', 'sekretaris'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Ketua, Sekretaris, atau Superadmin yang berwenang memantau sesi login multi-device.');
  }

  var userLookup = {};
  var userRows = dbFind('Sheet_Users', null);
  for (var u = 0; u < userRows.length; u++) {
    userLookup[userRows[u][COL_USERS.USER_ID]] = userRows[u];
  }

  var filter = isNationalExecutive_(session) ? null : { wilayah_id: session.wilayahId };
  var rows = dbFind('Sheet_Sessions', filter);
  var now = new Date();
  var currentToken = session && session.token ? String(session.token) : '';
  var currentHash = session && session.tokenHash ? String(session.tokenHash) : (currentToken ? hashSessionToken_(currentToken) : '');

  var sessions = [];
  for (var sIdx = 0; sIdx < rows.length; sIdx++) {
    var r = rows[sIdx];
    var rowRole = String(r[COL_SESSIONS.ROLE] || '');
    if (session.role !== 'superadmin' && rowRole === 'superadmin') {
      continue;
    }

    var uRow = userLookup[r[COL_SESSIONS.USER_ID]];
    var fullName = r[COL_SESSIONS.FULLNAME] || (uRow ? uRow[COL_USERS.FULLNAME] : r[COL_SESSIONS.USERNAME]);
    var divisi = r[COL_SESSIONS.DIVISI] || (uRow ? (uRow[COL_USERS.DIVISI] || '') : '');
    var expStr = r[COL_SESSIONS.EXPIRES_AT];
    var expDate = expStr ? parseDateString_(expStr) : null;
    var isExpired = Boolean(!expDate || isNaN(expDate.getTime()) || expDate.getTime() < now.getTime());
    var rowToken = String(r[COL_SESSIONS.TOKEN] || '');
    var normalizedHash = /^[a-f0-9]{64}$/i.test(rowToken) ? rowToken.toLowerCase() : hashSessionToken_(rowToken);
    var sessionId = getSessionIdFromHash_(normalizedHash);
    var tokenMasked = 'ses_' + sessionId.substring(0, 4) + '****' + normalizedHash.slice(-6);

    sessions.push({
      session_id: sessionId,
      token_masked: tokenMasked,
      user_id: r[COL_SESSIONS.USER_ID],
      username: r[COL_SESSIONS.USERNAME],
      full_name: fullName,
      fullname: fullName,
      role: rowRole,
      wilayah_id: r[COL_SESSIONS.WILAYAH_ID],
      divisi: divisi,
      device: r[COL_SESSIONS.DEVICE] || 'Web Portal Browser',
      ip_address: r[COL_SESSIONS.IP_ADDRESS] || '-',
      login_at: r[COL_SESSIONS.LOGIN_AT] || '-',
      expires_at: expStr,
      status: isExpired ? 'EXPIRED' : 'AKTIF',
      is_current: Boolean((currentHash && normalizedHash === currentHash) || (currentToken && rowToken === currentToken))
    });
  }

  return apiOk_({ sessions: sessions });
}

function handleRevokeSession_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetSessionId = payload && (payload.session_id || payload.id) ? String(payload.session_id || payload.id).trim() : '';
  var rawToken = payload && payload.token ? String(payload.token).trim() : '';
  if (!targetSessionId && !rawToken) {
    return apiErr_('VALIDATION', 'ID sesi (session_id) wajib disertakan.');
  }

  return withScriptLock_(function() {
    var rows = dbFind('Sheet_Sessions', null);
    var rawTokenHash = rawToken ? hashSessionToken_(rawToken) : '';
    var matchedRow = null;
    var matchedStoredToken = '';
    var matchedSessionId = '';

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var rowToken = String(r[COL_SESSIONS.TOKEN] || '');
      var normalizedHash = /^[a-f0-9]{64}$/i.test(rowToken) ? rowToken.toLowerCase() : hashSessionToken_(rowToken);
      var rowSessionId = getSessionIdFromHash_(normalizedHash);

      if ((targetSessionId && rowSessionId === targetSessionId) ||
          (rawToken && (rowToken === rawTokenHash || rowToken === rawToken))) {
        matchedRow = r;
        matchedStoredToken = rowToken;
        matchedSessionId = rowSessionId;
        break;
      }
    }

    if (!matchedRow) {
      return apiErr_('NOT_FOUND', 'Sesi target tidak ditemukan.');
    }
    if (session.role !== 'superadmin' && matchedRow[COL_SESSIONS.ROLE] === 'superadmin') {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Anda tidak berwenang mencabut sesi Superadmin.');
    }

    var deleted = dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, matchedStoredToken);
    if (!deleted) {
      return apiErr_('NOT_FOUND', 'Sesi target gagal dicabut.');
    }
    logAudit(session.userId, 'DPP_PUSAT', 'REVOKE_SESSION', 'Session', matchedSessionId, { revoked_by: session.userId });
    return apiOk_({
      revoked: true,
      session_id: matchedSessionId,
      message: 'Izin sesi perangkat berhasil dicabut.'
    });
  }, 10000);
}

function handleGetDeadlockQueue_(session, payload) {
  if (session.role !== 'superadmin') {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin Nasional yang berwenang melihat antrean Deadlock Breaker.');
  }

  var queue = [];

  var suratRows = dbFind('Sheet_Surat', null);
  for (var i = 0; i < suratRows.length; i++) {
    var sr = suratRows[i];
    if (sr[COL_SURAT_KELUAR.STATUS] === 'AJUKAN' || sr[COL_SURAT_KELUAR.STATUS] === 'DRAFT') {
      queue.push({
        type: 'surat',
        id: sr[COL_SURAT_KELUAR.ID],
        wilayah_id: sr[COL_SURAT_KELUAR.WILAYAH_ID],
        title: sr[COL_SURAT_KELUAR.PERIHAL],
        status: sr[COL_SURAT_KELUAR.STATUS],
        created_at: sr[COL_SURAT_KELUAR.CREATED_AT]
      });
    }
  }

  var kasRows = dbFind('Sheet_Keuangan', null);
  for (var k = 0; k < kasRows.length; k++) {
    var kr = kasRows[k];
    var ks = kr[COL_KEUANGAN.STATUS_APPROVAL];
    if (kr[COL_KEUANGAN.TIPE] === 'KELUAR' && (ks === 'VERIFIKASI_BENDAHARA' || ks === 'VERIFIED_BENDAHARA' || ks === 'VERIFIKASI_KETUM')) {
      queue.push({
        type: 'kas',
        id: kr[COL_KEUANGAN.ID],
        wilayah_id: kr[COL_KEUANGAN.WILAYAH_ID],
        title: kr[COL_KEUANGAN.KETERANGAN] + ' (' + formatRupiah(kr[COL_KEUANGAN.NOMINAL]) + ')',
        status: ks,
        created_at: kr[COL_KEUANGAN.CREATED_AT]
      });
    }
  }

  var smRows = dbFind('Sheet_Surat_Masuk', null);
  for (var m = 0; m < smRows.length; m++) {
    var sm = smRows[m];
    if (sm[COL_SURAT_MASUK.STATUS_DISPOSISI] === 'MENUNGGU_DISPOSISI') {
      queue.push({
        type: 'disposisi',
        id: sm[COL_SURAT_MASUK.ID],
        wilayah_id: sm[COL_SURAT_MASUK.WILAYAH_ID],
        title: sm[COL_SURAT_MASUK.NO_AGENDA] + ' - ' + sm[COL_SURAT_MASUK.PERIHAL],
        status: sm[COL_SURAT_MASUK.STATUS_DISPOSISI],
        created_at: sm[COL_SURAT_MASUK.CREATED_AT]
      });
    }
  }

  var penRows = dbFind('Sheet_Pendaftar', null);
  for (var p = 0; p < penRows.length; p++) {
    var pr = penRows[p];
    if (pr[COL_PENDAFTAR.STATUS] === 'MENUNGGU_VERIFIKASI' || pr[COL_PENDAFTAR.STATUS] === 'VERIFIED_SEKRETARIS') {
      queue.push({
        type: 'kta',
        id: pr[COL_PENDAFTAR.ID],
        wilayah_id: pr[COL_PENDAFTAR.WILAYAH_ID],
        title: 'Calon Anggota: ' + pr[COL_PENDAFTAR.NAMA],
        status: pr[COL_PENDAFTAR.STATUS],
        created_at: ''
      });
    }
  }

  return apiOk_({ queue: queue });
}

function handleExecuteDeadlockBreaker_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var nowPre = new Date();
  var jktPre = getJakartaDateParts_(nowPre);
  var docType = payload && (payload.doc_type || payload.docType);
  var docId = payload && (payload.doc_id || payload.docId);
  var reason = payload && payload.reason;
  var docRef = (payload && (payload.doc_ref || payload.docRef)) || ('SK-DPP/PLENO-DARURAT/' + toRomanMonth(jktPre.month) + '/' + jktPre.year);

  if (!docType || !docId) {
    return apiErr_('VALIDATION', 'Tipe dokumen dan ID dokumen wajib diisi.');
  }
  if (!reason || String(reason).length < 15) {
    return apiErr_('VALIDATION', 'Alasan kedaruratan wajib minimal 15 karakter.');
  }

  return withScriptLock_(function() {
    var now = new Date();
    var jktNow = getJakartaDateParts_(now);
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var resolvedItem = null;

    if (docType === 'surat') {
      var surat = dbFindOne('Sheet_Surat', { id: docId });
      if (surat) {
        if (String(surat[COL_SURAT_KELUAR.STATUS] || '').toUpperCase() === 'APPROVED') {
          return apiErr_('VALIDATION', 'Surat keluar ini sudah disahkan (APPROVED) dan tidak dapat di-override ulang.');
        }
        var wilSurat = surat[COL_SURAT_KELUAR.WILAYAH_ID];
        var nomorResmi = surat[COL_SURAT_KELUAR.NOMOR_SURAT];
        if (!nomorResmi || nomorResmi.indexOf('DRAFT') !== -1 || nomorResmi.indexOf('BELUM') !== -1) {
          var kopMeta = getKopMetadata(wilSurat);
          var kodeTipe = 'ST';
          var tipeSurat = String(surat[COL_SURAT_KELUAR.TIPE] || '');
          if (tipeSurat.indexOf('Keputusan') !== -1 || /\bSK\b/i.test(tipeSurat)) kodeTipe = 'SK';
          else if (tipeSurat.indexOf('Mandat') !== -1 || /\bSM\b/i.test(tipeSurat)) kodeTipe = 'SM';
          else if (tipeSurat.indexOf('Undangan') !== -1 || /\bUND\b/i.test(tipeSurat)) kodeTipe = 'UND';
          else if (tipeSurat.indexOf('Rekomendasi') !== -1 || /\bREK\b|\bSR\b/i.test(tipeSurat)) kodeTipe = 'REK';
          else if (tipeSurat.indexOf('Maklumat') !== -1 || /\bMAK\b/i.test(tipeSurat)) kodeTipe = 'MAK';
          else if (tipeSurat.indexOf('Edaran') !== -1 || /\bSE\b/i.test(tipeSurat)) kodeTipe = 'SE';
          var seqNum = getNextSequence(wilSurat, 'SURAT_' + kodeTipe);
          var padSeq = ('000' + seqNum).slice(-3);
          nomorResmi = padSeq + '/' + kodeTipe + '-' + kopMeta.kodeSuratTenant + '/' + toRomanMonth(jktNow.month) + '/' + jktNow.year;
        }
        var signer = session.userId + ' [SUPERADMIN DEADLOCK OVERRIDE]';
        var hashSha = sha256Hex_(nomorResmi + '|' + surat[COL_SURAT_KELUAR.PERIHAL] + '|' + surat[COL_SURAT_KELUAR.TANGGAL] + '|' + signer);
        dbUpdate('Sheet_Surat', { id: docId }, {
          nomor_surat: nomorResmi,
          status: 'APPROVED',
          signed_by: signer,
          hash_sha256: hashSha
        });
        resolvedItem = { id: docId, type: 'Surat Keluar', nomor_surat: nomorResmi };
      }
    } else if (docType === 'kas') {
      var kas = dbFindOne('Sheet_Keuangan', { id: docId });
      if (kas) {
        if (String(kas[COL_KEUANGAN.STATUS_APPROVAL] || '').toUpperCase() === 'APPROVED') {
          return apiErr_('VALIDATION', 'Transaksi kas ini sudah berstatus APPROVED dan tidak dapat di-override ulang.');
        }
        var kasNominal = Number(kas[COL_KEUANGAN.NOMINAL]) || 0;
        var bufferGuard = validateCashBufferRule_(payload && payload.metode, kasNominal);
        if (!bufferGuard.ok) return bufferGuard;

        if (String(kas[COL_KEUANGAN.TIPE] || '').toUpperCase() === 'KELUAR') {
          var shariaCheck = validateShariaDisbursement(
            kas[COL_KEUANGAN.KANTONG_SYARIAH],
            kas[COL_KEUANGAN.KATEGORI],
            kas[COL_KEUANGAN.KETERANGAN]
          );
          if (!shariaCheck.valid) {
            return apiErr_('SHARIA_GUARD', shariaCheck.error);
          }
        }

        var wilKas = kas[COL_KEUANGAN.WILAYAH_ID];
        var noVoucher = kas[COL_KEUANGAN.NO_VOUCHER];
        var noKwitansi = kas[COL_KEUANGAN.NO_KWITANSI];
        if (!noVoucher || noVoucher.indexOf('DRAFT') !== -1) {
          var seqBkk = getNextSequence(wilKas, 'KAS_BKK');
          var padSeqBkk = ('000' + seqBkk).slice(-3);
          var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
          noVoucher = 'BKK-' + ym + '-' + padSeqBkk;
          noKwitansi = 'KW-OUT-' + ym + '-' + padSeqBkk;
        }
        dbUpdate('Sheet_Keuangan', { id: docId }, {
          no_voucher: noVoucher,
          status_approval: 'APPROVED',
          approved_ketua_by: session.userId + ' [SUPERADMIN DEADLOCK OVERRIDE]',
          no_kwitansi: noKwitansi
        });
        resolvedItem = { id: docId, type: 'Kas Keluar', no_voucher: noVoucher };
      }
    } else if (docType === 'disposisi') {
      var disp = dbFindOne('Sheet_Disposisi', { id: docId });
      if (!disp) {
        disp = dbFindOne('Sheet_Disposisi', { surat_masuk_id: docId });
      }
      var smRow = dbFindOne('Sheet_Surat_Masuk', { id: disp ? disp[COL_DISPOSISI.SURAT_MASUK_ID] : docId });
      var smId = smRow ? smRow[COL_SURAT_MASUK.ID] : (disp ? disp[COL_DISPOSISI.SURAT_MASUK_ID] : null);
      if (disp) {
        dbUpdate('Sheet_Disposisi', { id: disp[COL_DISPOSISI.ID] }, {
          status: 'DIDISPOSISIKAN',
          paraf_ketua: 'PARAF_SUPERADMIN_DEADLOCK',
          instruksi_ketua: 'Instruksi Pengesahan Darurat Superadmin: ' + reason,
          updated_at: nowStr
        });
      } else if (smRow) {
        dbInsert('Sheet_Disposisi', [
          'DSP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase(),
          smRow[COL_SURAT_MASUK.WILAYAH_ID],
          smId,
          '',
          'Instruksi Pengesahan Darurat Superadmin: ' + reason,
          'umum',
          'Segera',
          '',
          '',
          'PARAF_SUPERADMIN_DEADLOCK',
          'DIDISPOSISIKAN',
          '',
          nowStr,
          '{}'
        ]);
      }
      if (smId) {
        dbUpdate('Sheet_Surat_Masuk', { id: smId }, {
          status_disposisi: 'SUDAH_DIDISPOSISIKAN'
        });
        resolvedItem = { id: docId, surat_masuk_id: smId, type: 'Disposisi' };
      }
    } else if (docType === 'kta') {
      var pendaftar = dbFindOne('Sheet_Pendaftar', { id: docId });
      if (pendaftar) {
        if (String(pendaftar[COL_PENDAFTAR.STATUS] || '').toUpperCase() === 'APPROVED' && pendaftar[COL_PENDAFTAR.NIA_ASSIGNED]) {
          return apiErr_('VALIDATION', 'Pendaftar KTA ini sudah disahkan sebelumnya (' + pendaftar[COL_PENDAFTAR.NIA_ASSIGNED] + ').');
        }
        var issued = issueCanonicalNiaAndKta_(pendaftar, payload.tingkat_lisensi, '', session.userId);
        resolvedItem = { id: docId, nia: issued.nia, type: 'KTA Anggota' };
      }
    }

    if (!resolvedItem) {
      return apiErr_('NOT_FOUND', 'Dokumen target tidak ditemukan di sistem.');
    }

    logAudit(session.userId, 'DPP_PUSAT', 'SUPERADMIN_OVERRIDE', docType.toUpperCase(), docId, {
      reason: reason,
      risalah_ref: docRef,
      resolved_item: resolvedItem
    });

    return apiOk_({
      resolved_item: resolvedItem,
      message: 'Deadlock Breaker Berhasil: Pengesahan darurat telah dieksekusi dan dicatat di WORM Audit Trail.'
    });
  }, 10000);
}
