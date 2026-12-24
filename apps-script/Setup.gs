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

  // Validate every existing table before creating or changing any sheet. The
  // index-based database layer cannot safely tolerate an old/reordered header.
  // This guard prevents a partial setup from appending headers and then reading
  // the wrong values as tenant IDs or other fields.
  validateSetupSchemaPreflight_(ss);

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
      'Super Administrator Nasional',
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

/**
 * Read-only schema gate for setup(). Existing columns must match the declared
 * schema at the same positions. Trailing columns are tolerated for forward
 * compatibility, but missing/reordered/renamed required columns stop setup
 * before the first workbook mutation.
 */
function validateSetupSchemaPreflight_(ss) {
  var issues = [];
  for (var tableName in TABLES_SCHEMA) {
    if (!Object.prototype.hasOwnProperty.call(TABLES_SCHEMA, tableName)) continue;
    var sheet = ss.getSheetByName(tableName);
    if (!sheet || sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) continue;

    var expected = TABLES_SCHEMA[tableName];
    var actual = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
    for (var i = 0; i < expected.length; i++) {
      var got = String(actual[i] || '').trim().toLowerCase();
      var want = String(expected[i]).trim().toLowerCase();
      if (got !== want) {
        issues.push(tableName + ' kolom ' + (i + 1) + ': mengharapkan "' + want + '", menemukan "' + (got || '(kosong)') + '"');
        break;
      }
    }
  }

  if (issues.length) {
    throw new Error(
      'SETUP_SCHEMA_MISMATCH: setup() dibatalkan sebelum perubahan apa pun. ' +
      'Header workbook tidak cocok dengan skema kode. Periksa salinan, lalu siapkan migrasi eksplisit. ' +
      issues.slice(0, 8).join('; ')
    );
  }
  return { ok: true, checked: true };
}

/**
 * Migrasi terarah untuk menambahkan kolom tenant konsultasi pada workbook lama.
 * Tidak mengubah atau mengisi ulang baris lama; wilayah kosong tetap dibaca sebagai DPP.
 * Jalankan hanya setelah header workbook diperiksa pada salinan yang berizin.
 */
function migrateConsultationTenantColumn_() {
  var sheet = getTableSheet_('Sheet_Consultations');
  var expectedLegacyHeaders = [
    'id', 'token_hash', 'tiket_no', 'topik', 'pertanyaan',
    'jawaban', 'status', 'created_at', 'answered_at'
  ];
  var lastCol = sheet.getLastColumn();
  var headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0] : [];

  if (headers.indexOf('wilayah_id') === 9) {
    return { ok: true, changed: false, message: 'Kolom wilayah_id sudah tersedia pada posisi yang diharapkan.' };
  }
  if (headers.indexOf('wilayah_id') !== -1) {
    throw new Error('Migrasi dibatalkan: header wilayah_id sudah ada pada posisi yang tidak sesuai. Periksa workbook secara manual.');
  }
  if (lastCol !== expectedLegacyHeaders.length) {
    throw new Error('Migrasi dibatalkan: jumlah kolom Sheet_Consultations tidak cocok dengan skema lama 9 kolom.');
  }
  for (var i = 0; i < expectedLegacyHeaders.length; i++) {
    if (String(headers[i] || '').trim().toLowerCase() !== expectedLegacyHeaders[i]) {
      throw new Error('Migrasi dibatalkan: header Sheet_Consultations berbeda pada kolom ' + (i + 1) + '.');
    }
  }

  var target = sheet.getRange(1, 10);
  target.setValue('wilayah_id');
  target.setBackground('#064E3B');
  target.setFontColor('#FFFFFF');
  target.setFontWeight('bold');
  SpreadsheetApp.flush();
  return { ok: true, changed: true, message: 'Kolom wilayah_id ditambahkan di akhir skema konsultasi.' };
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
    ['USR-002', 'DPP_PUSAT', 'ketua', 'Ketua Umum DPP', 'ketua@apologetislamindonesia.org', '6281358575678', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-003', 'DPP_PUSAT', 'sekretaris', 'Sekretaris Umum DPP', 'sekretaris@apologetislamindonesia.org', '6281298765432', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-004', 'DPP_PUSAT', 'bendahara', 'Bendahara Umum DPP', 'bendahara@apologetislamindonesia.org', '6281287654321', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-005', 'DPP_PUSAT', 'pembina', 'Dewan Pembina DPP', 'pembina@apologetislamindonesia.org', '628111222333', demoHash, 'pembina', 'READ_ONLY_MACRO', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-006', 'DPP_PUSAT', 'pengawas', 'Dewan Pengawas DPP', 'pengawas@apologetislamindonesia.org', '628111444555', demoHash, 'pengawas', 'READ_ONLY_AUDIT', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-007', 'DPP_PUSAT', 'kadiv_humas', 'Ketua Divisi Humas DPP', 'humas@apologetislamindonesia.org', '6281234567801', demoHash, 'ketua_divisi', 'DIVISI_HUMAS', 'TRUE', nowStr, 'humas', 'FALSE'],
    ['USR-008', 'DPP_PUSAT', 'kadiv_litbang', 'Ketua Divisi Litbang DPP', 'litbang@apologetislamindonesia.org', '6281234567802', demoHash, 'ketua_divisi', 'DIVISI_LITBANG', 'TRUE', nowStr, 'litbang', 'FALSE'],
    ['USR-009', 'DPP_PUSAT', 'kadiv_sosmed', 'Ketua Divisi Sosmed dan Digital DPP', 'sosmed@apologetislamindonesia.org', '6281234567803', demoHash, 'ketua_divisi', 'DIVISI_SOSMED', 'TRUE', nowStr, 'sosmed', 'FALSE'],
    ['USR-010', 'DPP_PUSAT', 'kadiv_dakwah', 'Ketua Divisi Dakwah dan Pendidikan DPP', 'dakwah@apologetislamindonesia.org', '6281234567804', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-011', 'DPP_PUSAT', 'kadiv_bisnis', 'Ketua Divisi Bisnis dan Kaderisasi DPP', 'bisnis@apologetislamindonesia.org', '6281234567805', demoHash, 'ketua_divisi', 'DIVISI_BISNIS', 'TRUE', nowStr, 'bisnis', 'FALSE'],
    ['USR-012', 'DPP_PUSAT', 'kadiv_hukum', 'Ketua Divisi Hukum dan Advokasi DPP', 'hukum@apologetislamindonesia.org', '6281234567806', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-013', 'DPP_PUSAT', 'kadiv_umum', 'Ketua Divisi Umum dan Aset DPP', 'umum@apologetislamindonesia.org', '6281234567807', demoHash, 'ketua_divisi', 'DIVISI_UMUM', 'TRUE', nowStr, 'umum', 'FALSE'],
    ['USR-014', 'DPP_PUSAT', 'anggota', 'Anggota Divisi Dakwah DPP', 'zulkifli@apologetislamindonesia.org', '6281234567899', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-015', 'DPW_JABO', 'ketua_jabo', 'Ketua DPW Jabodetabek', 'ketua.jabo@apologetislamindonesia.org', '6281234567891', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-016', 'DPW_JABO', 'sekretaris_jabo', 'Sekretaris DPW Jabodetabek', 'sekretaris.jabo@apologetislamindonesia.org', '6281234567898', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-017', 'DPW_JABO', 'bendahara_jabo', 'Bendahara DPW Jabodetabek', 'bendahara.jabo@apologetislamindonesia.org', '6281234567897', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-018', 'DPW_JABO', 'kadiv_dakwah_jabo', 'Ketua Divisi Dakwah DPW Jabodetabek', 'dakwah.jabo@apologetislamindonesia.org', '6281234567895', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-019', 'DPW_JABO', 'kadiv_hukum_jabo', 'Ketua Divisi Hukum DPW Jabodetabek', 'hukum.jabo@apologetislamindonesia.org', '6281234567894', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-020', 'DPW_JABO', 'anggota_jabo', 'Anggota Divisi Dakwah DPW Jabodetabek', 'anggota.jabo@apologetislamindonesia.org', '6281234567896', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['KAD-001', 'DPW_JABO', 'kader_ahmad', 'Kader Umum DPW Jabodetabek', 'ahmad.fauzan@gmail.com', '6281299998888', demoHash, 'kader_biasa', 'NONE', 'TRUE', nowStr, '', 'FALSE']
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
    sheetCns.appendRow(['CSL-001', sha256Hex_('DEMO1234:APII_CONSULT'), 'TKT-20261108-001', 'Ketuhanan Yesus & Naskah Yohanes 1:1', 'Bagaimana kajian bahasa Yunani asli pada Yohanes 1:1?', 'Dalam teks Yunani kuno, Theos kedua tanpa artikel penentu menunjukkan kualitas ilahi.', 'TERJAWAB', dMinus2Time, dMinus1Time, 'DPP_PUSAT']);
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
  // Do not treat an editorial edit timestamp as an event date. Agenda records
  // without an explicit date stay undated until an editor supplies one.
  return null;
}

function editorialTimestamp_(row) {
  var value = row && row[COL_EDITORIAL_HISTORY.UPDATED_AT];
  var date = value ? parseDateString_(value) : null;
  return date && !isNaN(date.getTime()) ? date.getTime() : 0;
}

function sortPublishedEditorialRows_(rows, isAgenda) {
  return rows.slice().sort(function(a, b) {
    if (isAgenda) {
      var dateA = extractAgendaEventDate_(a);
      var dateB = extractAgendaEventDate_(b);
      var timeA = dateA && !isNaN(dateA.getTime()) ? dateA.getTime() : Number.MAX_SAFE_INTEGER;
      var timeB = dateB && !isNaN(dateB.getTime()) ? dateB.getTime() : Number.MAX_SAFE_INTEGER;
      if (timeA !== timeB) return timeA - timeB;
    }
    var updatedDelta = editorialTimestamp_(b) - editorialTimestamp_(a);
    if (updatedDelta) return updatedDelta;
    return String(b[COL_EDITORIAL_HISTORY.ID] || '').localeCompare(String(a[COL_EDITORIAL_HISTORY.ID] || ''));
  });
}

function mapPublicContentRow_(r, scheduleMap) {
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
  var contentSchedule = scheduleMap && scheduleMap[String(r[COL_EDITORIAL_HISTORY.ID] || '')];
  if (contentSchedule && !contentSchedule.ambiguous) {
    dto.publish_at = contentSchedule.publish_at || '';
    dto.expire_at = contentSchedule.expire_at || '';
    dto.timezone = contentSchedule.timezone || 'Asia/Jakarta';
  } else {
    dto.publish_at = '';
    dto.expire_at = '';
    dto.timezone = 'Asia/Jakarta';
  }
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
  if (bySlug && isTrueFlag_(bySlug[COL_WILAYAH.IS_ACTIVE])) return bySlug[COL_WILAYAH.ID];
  var byId = dbFindOne('Sheet_Wilayah', { id: param });
  if (byId && isTrueFlag_(byId[COL_WILAYAH.IS_ACTIVE])) return byId[COL_WILAYAH.ID];
  var alias = dbFindOne('Sheet_Wilayah_Aliases', { slug: param.toLowerCase() });
  if (alias) {
    var aliasTenant = dbFindOne('Sheet_Wilayah', { id: alias[COL_WILAYAH_ALIASES.WILAYAH_ID] });
    if (aliasTenant && isTrueFlag_(aliasTenant[COL_WILAYAH.IS_ACTIVE])) return aliasTenant[COL_WILAYAH.ID];
  }
  return '';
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
    if (!getPublicPortalConfig_(kta[COL_KTA_NASIONAL.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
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
    if (!getPublicPortalConfig_(pendPending[COL_PENDAFTAR.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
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
    if (!getPublicPortalConfig_(surat[COL_SURAT_KELUAR.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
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
    if (!getPublicPortalConfig_(muallaf[COL_MUALLAF.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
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

  var matchesKas = dbFind('Sheet_Keuangan', null).filter(function(record) {
    return [COL_KEUANGAN.NO_VOUCHER, COL_KEUANGAN.NO_KWITANSI, COL_KEUANGAN.ID].some(function(key) {
      return cleanToken && record[key] === cleanToken;
    });
  });
  if (matchesKas.length > 1) return apiErr_('AMBIGUOUS_REFERENCE', 'Referensi perlu diperiksa oleh Bendahara.');
  var kas = matchesKas[0];
  if (kas) {
    if (!getPublicPortalConfig_(kas[COL_KEUANGAN.WILAYAH_ID] || 'DPP_PUSAT').show_verifikasi) {
      return apiErr_('FEATURE_DISABLED', 'Layanan verifikasi wilayah ini sedang tidak tersedia.');
    }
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

function parseEditorialDateTime_(value) {
  var raw = String(value || '').trim();
  if (!raw) return { ok: true, date: null };
  var match = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  var date;
  if (match) {
    var y = Number(match[1]), mo = Number(match[2]), d = Number(match[3]), h = Number(match[4]), mi = Number(match[5]);
    var check = new Date(Date.UTC(y, mo - 1, d, h, mi));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== mo || check.getUTCDate() !== d || h > 23 || mi > 59) {
      return { ok: false, error: 'Tanggal atau jam publikasi tidak valid.' };
    }
    date = new Date(y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2) + 'T' + ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2) + ':00+07:00');
  } else {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(raw)) return { ok: false, error: 'Gunakan tanggal dan jam ISO atau waktu lokal Asia/Jakarta.' };
    date = new Date(raw);
  }
  return date && !isNaN(date.getTime()) ? { ok: true, date: date } : { ok: false, error: 'Tanggal atau jam publikasi tidak valid.' };
}

function getEditorialScheduleMap_(wilayahId) {
  var filter = wilayahId ? { wilayah_id: wilayahId } : null;
  var rows = dbFind('Sheet_EditorialSchedule', filter);
  var map = {};
  rows.forEach(function(row) {
    var id = String(row[COL_EDITORIAL_SCHEDULE.CONTENT_ID] || '');
    if (!id) return;
    if (map[id]) {
      map[id] = { ambiguous: true };
      return;
    }
    map[id] = {
      publish_at: row[COL_EDITORIAL_SCHEDULE.PUBLISH_AT] || '',
      expire_at: row[COL_EDITORIAL_SCHEDULE.EXPIRE_AT] || '',
      timezone: row[COL_EDITORIAL_SCHEDULE.TIMEZONE] || 'Asia/Jakarta',
      review_at: row[COL_EDITORIAL_SCHEDULE.REVIEW_AT] || '',
      review_owner: row[COL_EDITORIAL_SCHEDULE.REVIEW_OWNER] || '',
      review_cycle: Number(row[COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 0
    };
  });
  return map;
}

function upsertEditorialSchedule_(contentId, wilayahId, payload, session) {
  var shouldAssignOwner = !!(payload && String(payload.status || '').toUpperCase() === 'PUBLISHED');
  if (!payload || (!shouldAssignOwner && payload.publish_at === undefined && payload.expire_at === undefined && payload.timezone === undefined && payload.review_at === undefined)) return { ok: true };
  var hasPublish = payload.publish_at !== undefined;
  var hasExpire = payload.expire_at !== undefined;
  var rows = dbFind('Sheet_EditorialSchedule', { content_id: contentId });
  if (rows.length > 1) return apiErr_('DATA_INTEGRITY', 'Jadwal konten memiliki lebih dari satu rekaman. Minta Superadmin memeriksa data sebelum menyimpan.');
  var publish = hasPublish ? parseEditorialDateTime_(payload.publish_at) : { ok: true, date: null };
  var expire = hasExpire ? parseEditorialDateTime_(payload.expire_at) : { ok: true, date: null };
  if (!publish.ok) return apiErr_('VALIDATION', publish.error);
  if (!expire.ok) return apiErr_('VALIDATION', expire.error);
  var timezone = String(payload.timezone || (rows.length ? rows[0][COL_EDITORIAL_SCHEDULE.TIMEZONE] : '') || 'Asia/Jakarta');
  if (timezone !== 'Asia/Jakarta') return apiErr_('VALIDATION', 'Zona waktu publikasi untuk situs APII harus Asia/Jakarta.');
  var priorPublish = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.PUBLISH_AT] || '') : '';
  var priorExpire = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.EXPIRE_AT] || '') : '';
  var priorReviewOwner = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.REVIEW_OWNER] || '') : '';
  var priorReviewOwnerUser = priorReviewOwner ? dbFindOne('Sheet_Users', { username: priorReviewOwner, wilayah_id: wilayahId }) : null;
  var priorReviewOwnerActive = !!(priorReviewOwnerUser && isTrueFlag_(priorReviewOwnerUser[COL_USERS.IS_ACTIVE]));
  var publishAt = hasPublish ? (publish.date ? publish.date.toISOString() : '') : priorPublish;
  var expireAt = hasExpire ? (expire.date ? expire.date.toISOString() : '') : priorExpire;
  var publishInstant = publishAt ? new Date(publishAt).getTime() : NaN;
  var expireInstant = expireAt ? new Date(expireAt).getTime() : NaN;
  if (isFinite(publishInstant) && isFinite(expireInstant) && publishInstant >= expireInstant) {
    return apiErr_('VALIDATION', 'Waktu akhir publikasi harus lebih lambat dari waktu mulai.');
  }
  var hasReview = payload.review_at !== undefined;
  var review = hasReview ? parseEditorialDateTime_(payload.review_at) : { ok: true, date: null };
  if (!review.ok) return apiErr_('VALIDATION', review.error);
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var priorReviewAt = rows.length ? String(rows[0][COL_EDITORIAL_SCHEDULE.REVIEW_AT] || '') : '';
  var reviewAt = hasReview ? (review.date ? review.date.toISOString() : '') : priorReviewAt;
  var reviewCycle = rows.length ? (Number(rows[0][COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 0) : 0;
  if (hasReview && reviewAt && reviewAt !== priorReviewAt) reviewCycle += 1;
  if (hasReview && !reviewAt) reviewCycle = 0;
  var values = {
    publish_at: publishAt,
    expire_at: expireAt,
    timezone: timezone,
    updated_by: session.username,
    updated_at: nowStr,
    review_at: reviewAt,
    review_owner: hasReview ? (reviewAt ? (rows.length && priorReviewAt === reviewAt && priorReviewOwnerActive ? priorReviewOwner : session.username) : '') : (priorReviewOwnerActive ? priorReviewOwner : String(session.username || '')),
    review_cycle: reviewCycle
  };
  if (!hasReview && rows.length && !shouldAssignOwner) {
    delete values.review_at;
    delete values.review_owner;
  }
  if (rows.length) {
    dbUpdate('Sheet_EditorialSchedule', COL_EDITORIAL_SCHEDULE.CONTENT_ID, contentId, values);
  } else {
    dbInsert('Sheet_EditorialSchedule', [contentId, wilayahId, values.publish_at, values.expire_at, values.timezone, values.updated_by, values.updated_at, values.review_at, values.review_owner, values.review_cycle]);
  }
  return { ok: true, schedule: values };
}

function validateEditorialSchedulePayload_(payload) {
  if (!payload || (payload.publish_at === undefined && payload.expire_at === undefined && payload.timezone === undefined && payload.review_at === undefined)) return { ok: true };
  var publish = parseEditorialDateTime_(payload.publish_at);
  var expire = parseEditorialDateTime_(payload.expire_at);
  if (!publish.ok) return apiErr_('VALIDATION', publish.error);
  if (!expire.ok) return apiErr_('VALIDATION', expire.error);
  if (payload.review_at !== undefined) {
    var review = parseEditorialDateTime_(payload.review_at);
    if (!review.ok) return apiErr_('VALIDATION', review.error);
  }
  if (payload.timezone !== undefined && String(payload.timezone) !== 'Asia/Jakarta') return apiErr_('VALIDATION', 'Zona waktu publikasi untuk situs APII harus Asia/Jakarta.');
  if (publish.date && expire.date && publish.date.getTime() >= expire.date.getTime()) return apiErr_('VALIDATION', 'Waktu akhir publikasi harus lebih lambat dari waktu mulai.');
  return { ok: true };
}

function validateEditorialScheduleStorage_(contentId, payload) {
  if (!payload || (payload.publish_at === undefined && payload.expire_at === undefined && payload.timezone === undefined && payload.review_at === undefined)) return { ok: true };
  var rows = dbFind('Sheet_EditorialSchedule', { content_id: contentId });
  return rows.length > 1 ? apiErr_('DATA_INTEGRITY', 'Jadwal konten memiliki lebih dari satu rekaman. Minta Superadmin memeriksa data sebelum menyimpan.') : { ok: true };
}

function isPublicPublishedRow_(r, scheduleMap) {
  var st = String(r[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED').toUpperCase();
  if (st === 'UNPUBLISHED' || st === 'DRAFT') return false;
  var id = String(r[COL_EDITORIAL_HISTORY.ID] || '');
  var schedule = scheduleMap ? scheduleMap[id] : null;
  if (!schedule && !scheduleMap) {
    var scheduleRows = dbFind('Sheet_EditorialSchedule', { content_id: id });
    if (scheduleRows.length > 1) return false;
    if (scheduleRows.length === 1) schedule = {
      publish_at: scheduleRows[0][COL_EDITORIAL_SCHEDULE.PUBLISH_AT],
      expire_at: scheduleRows[0][COL_EDITORIAL_SCHEDULE.EXPIRE_AT]
    };
  }
  if (schedule && schedule.ambiguous) return false;
  var now = Date.now();
  if (schedule && schedule.publish_at) {
    var publishAt = new Date(schedule.publish_at).getTime();
    if (!publishAt || isNaN(publishAt) || now < publishAt) return false;
  }
  if (schedule && schedule.expire_at) {
    var expireAt = new Date(schedule.expire_at).getTime();
    if (!expireAt || isNaN(expireAt) || now >= expireAt) return false;
  }
  return true;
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

function getPublicPortalConfig_(wilayahId) {
  var rows;
  try {
    rows = dbFind('Sheet_Settings', null);
  } catch (e) {
    throw new Error('Pengaturan layanan publik belum dapat dimuat. Silakan coba lagi.');
  }
  var globalMap = {};
  var tenantMap = {};
  var targetWilayah = String(wilayahId || 'DPP_PUSAT');
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][COL_SETTINGS.KEY] || '').trim().toUpperCase();
    var rowWilayah = String(rows[i][COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
    if (k) {
      var tenantMatch = k.match(/^TENANT:([^:]+):(.+)$/);
      if (tenantMatch) {
        if (tenantMatch[1] === targetWilayah) tenantMap[tenantMatch[2]] = rows[i][COL_SETTINGS.VALUE];
      } else if (rowWilayah !== 'DPP_PUSAT' && k.indexOf('PUBLIC_') === 0) {
        // Before tenant prefixes existed, public controls were stored as flat keys with a wilayah_id.
        if (rowWilayah === targetWilayah) tenantMap[k] = rows[i][COL_SETTINGS.VALUE];
      } else if (rowWilayah === 'DPP_PUSAT') {
        globalMap[k] = rows[i][COL_SETTINGS.VALUE];
      }
    }
  }
  // Tenant values override national defaults. Missing local settings follow DPP.
  var map = Object.assign({}, globalMap, tenantMap);
  // DPP settings are the national availability ceiling. A DPW can hide an
  // available feature locally, but cannot reopen a feature disabled by DPP.
  if (targetWilayah !== 'DPP_PUSAT') {
    var publicFeatureCaps = [
      ['PUBLIC_SHOW_VERIFIKASI', false], ['PUBLIC_SHOW_PROFIL', true], ['PUBLIC_SHOW_WARTA', true],
      ['PUBLIC_SHOW_AGENDA', true], ['PUBLIC_SHOW_INFAQ', true], ['PUBLIC_SHOW_DONASI', true],
      ['PUBLIC_SHOW_TRANSPARANSI', true], ['PUBLIC_SHOW_DAFTAR', true], ['PUBLIC_SHOW_PETA', true],
      ['PUBLIC_SHOW_KONSULTASI', true], ['PUBLIC_SHOW_ADVOKASI', true], ['PUBLIC_SHOW_KONTAK', true]
    ];
    publicFeatureCaps.forEach(function(item) {
      if (!parseBoolSetting_(globalMap[item[0]], item[1])) map[item[0]] = 'FALSE';
    });
  }

  var rawStatus = String(map['PUBLIC_KTA_STATUS'] || 'BUKA').trim().toUpperCase();
  var ktaStatus = (rawStatus === 'BUKA' || rawStatus === 'PENDING' || rawStatus === 'TUTUP') ? rawStatus : 'BUKA';

  var sectionCopy = {};
  if (map['PUBLIC_SECTION_COPY']) {
    var normalizedCopy = normalizePublicSectionCopySetting_(map['PUBLIC_SECTION_COPY']);
    if (normalizedCopy.ok) sectionCopy = normalizedCopy.data.copy;
  }
  var allowedSectionOrder = ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
  var sectionOrder = [];
  if (map['PUBLIC_SECTION_ORDER']) {
    try {
      var rawSectionOrder = typeof map['PUBLIC_SECTION_ORDER'] === 'string' ? JSON.parse(map['PUBLIC_SECTION_ORDER']) : map['PUBLIC_SECTION_ORDER'];
      if (Array.isArray(rawSectionOrder)) {
        for (var soi = 0; soi < rawSectionOrder.length; soi++) {
          var sectionKey = String(rawSectionOrder[soi] || '').trim().toLowerCase();
          if (allowedSectionOrder.indexOf(sectionKey) !== -1 && sectionOrder.indexOf(sectionKey) === -1) sectionOrder.push(sectionKey);
        }
      }
    } catch (eOrder) { sectionOrder = []; }
  }
  for (var soDefault = 0; soDefault < allowedSectionOrder.length; soDefault++) {
    if (sectionOrder.indexOf(allowedSectionOrder[soDefault]) === -1) sectionOrder.push(allowedSectionOrder[soDefault]);
  }

  var defaultModules = getDefaultPublicModuleLayout_();
  var dppModules = normalizePublicModuleLayoutSetting_(globalMap.PUBLIC_MODULE_LAYOUT, 'DPP_PUSAT');
  var localModules = normalizePublicModuleLayoutSetting_(map.PUBLIC_MODULE_LAYOUT, targetWilayah);
  var dppModuleById = {};
  var localModuleById = {};
  (dppModules.ok ? dppModules.data.modules : defaultModules).forEach(function(item) { dppModuleById[item.id] = item; });
  (localModules.ok ? localModules.data.modules : (targetWilayah === 'DPP_PUSAT' ? defaultModules : (dppModules.ok ? dppModules.data.modules : defaultModules))).forEach(function(item) { localModuleById[item.id] = item; });
  var moduleLayout = defaultModules.map(function(defaultItem) {
    var localItem = localModuleById[defaultItem.id] || defaultItem;
    var nationalItem = dppModuleById[defaultItem.id] || defaultItem;
    var sourceMode = String(localItem.source || 'tenant');
    if (targetWilayah === 'DPP_PUSAT') return localItem;
    if (!nationalItem.visible) {
      localItem = Object.assign({}, localItem, { visible: false });
    }
    if (sourceMode === 'follow_dpp' || sourceMode === 'locked') {
      return Object.assign({}, nationalItem, {
        id: localItem.id,
        visible: sourceMode === 'locked' ? Boolean(nationalItem.visible) : Boolean(localItem.visible && nationalItem.visible),
        source: sourceMode,
        after: localItem.after || nationalItem.after
      });
    }
    if (sourceMode === 'combined') {
      return Object.assign({}, localItem, {
        visible: Boolean(localItem.visible && nationalItem.visible),
        title: String(localItem.title || nationalItem.title || ''),
        body: [nationalItem.body, localItem.body].filter(Boolean).join('\n\n'),
        image_url: localItem.image_url || nationalItem.image_url,
        image_alt: localItem.image_alt || nationalItem.image_alt
      });
    }
    return Object.assign({}, localItem, { visible: Boolean(localItem.visible && nationalItem.visible) });
  });

  var branding = {};
  if (map['PUBLIC_BRANDING']) {
    try {
      var parsedBranding = typeof map['PUBLIC_BRANDING'] === 'string'
        ? JSON.parse(map['PUBLIC_BRANDING'])
        : map['PUBLIC_BRANDING'];
      if (parsedBranding && typeof parsedBranding === 'object' && !Array.isArray(parsedBranding)) {
        branding = parsedBranding;
      }
    } catch (e3) {
      branding = {};
    }
  }
  var globalBranding = {};
  if (globalMap.PUBLIC_BRANDING) {
    try {
      var parsedGlobalBranding = typeof globalMap.PUBLIC_BRANDING === 'string'
        ? JSON.parse(globalMap.PUBLIC_BRANDING)
        : globalMap.PUBLIC_BRANDING;
      if (parsedGlobalBranding && typeof parsedGlobalBranding === 'object' && !Array.isArray(parsedGlobalBranding)) globalBranding = parsedGlobalBranding;
    } catch (e5) { globalBranding = {}; }
  }
  var pendingBrandDraft = String(targetWilayah === 'DPP_PUSAT'
    ? (map.PUBLIC_BRANDING_DRAFT || '')
    : (tenantMap.PUBLIC_BRANDING_DRAFT || '')).trim();
  function safeBrandColor_(value, fallback) {
    var color = String(value || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(color) ? color.toUpperCase() : fallback;
  }
  function safeBrandLogo_(value) {
    var logo = String(value || '').trim();
    if (!logo || logo.length > 1000 || /[\u0000-\u001f\u007f]/.test(logo)) return '';
    if (/^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(logo)) return logo;
    if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(logo) && !/(^|\/)\.\.(?:\/|$)/.test(logo) && !logo.startsWith('//')) return logo;
    return '';
  }
  var faviconUrl = safeBrandLogo_(branding.favicon_url || branding.faviconUrl) ||
    (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.favicon_url || globalBranding.faviconUrl) : '') ||
    safeBrandLogo_(branding.logo_url || branding.logoUrl) || './logo_apii.png';
  var logoDarkUrl = safeBrandLogo_(branding.logo_dark_url || branding.logoDarkUrl) ||
    (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.logo_dark_url || globalBranding.logoDarkUrl) : '') || '';
  var heroImageUrl = safeBrandLogo_(branding.hero_image_url || branding.heroImageUrl) ||
    (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.hero_image_url || globalBranding.heroImageUrl) : '') || '';
  var heroImageAlt = String(branding.hero_image_alt || branding.heroImageAlt || (targetWilayah !== 'DPP_PUSAT' ? (globalBranding.hero_image_alt || globalBranding.heroImageAlt || '') : '')).replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 200);
  var secondaryColor = safeBrandColor_(branding.secondary_color || branding.secondaryColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.secondary_color || globalBranding.secondaryColor, '#0F4A2E') : '#0F4A2E');
  var fontFamily = ['Jost', 'Source Serif 4'].indexOf(String(branding.font_family || branding.fontFamily || '')) !== -1
    ? String(branding.font_family || branding.fontFamily) : (targetWilayah !== 'DPP_PUSAT' && ['Jost', 'Source Serif 4'].indexOf(String(globalBranding.font_family || globalBranding.fontFamily || '')) !== -1 ? String(globalBranding.font_family || globalBranding.fontFamily) : 'Jost');

  var legacyInfaq = parseBoolSetting_(map.PUBLIC_SHOW_INFAQ, true);
  var donasi = parseBoolSetting_(map.PUBLIC_SHOW_DONASI, legacyInfaq);
  var transparansi = parseBoolSetting_(map.PUBLIC_SHOW_TRANSPARANSI, legacyInfaq);
  var siteStatus = String(map.PUBLIC_SITE_STATUS || 'ACTIVE').trim().toUpperCase();
  if (['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].indexOf(siteStatus) === -1) siteStatus = 'ACTIVE';
  if (targetWilayah !== 'DPP_PUSAT') {
    var regionRow = dbFindOne('Sheet_Wilayah', { id: targetWilayah });
    var regionState = wilayahDecisionMap_()[targetWilayah];
    if (!regionRow || !isTrueFlag_(regionRow[COL_WILAYAH.IS_ACTIVE])) siteStatus = 'FROZEN';
    else if (regionState && !['LIVE', 'PAUSED'].includes(regionState.phase)) siteStatus = 'PREPARATION';
  }
  var paused = regionState && regionState.phase === 'PAUSED';
  if (paused) donasi = false;
  return {
    site_status: siteStatus,
    site_status_message: String(map.PUBLIC_SITE_STATUS_MESSAGE || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 240),
    show_verifikasi: siteStatus === 'ACTIVE' && parseBoolSetting_(map['PUBLIC_SHOW_VERIFIKASI'], false),
    show_profil: parseBoolSetting_(map['PUBLIC_SHOW_PROFIL'], true),
    show_warta: parseBoolSetting_(map['PUBLIC_SHOW_WARTA'], true),
    show_agenda: !paused && parseBoolSetting_(map['PUBLIC_SHOW_AGENDA'], true),
    show_infaq: donasi || transparansi,
    show_donasi: donasi,
    show_transparansi: transparansi,
    show_daftar: !paused && parseBoolSetting_(map['PUBLIC_SHOW_DAFTAR'], true),
    show_peta: parseBoolSetting_(map['PUBLIC_SHOW_PETA'], true),
    show_konsultasi: !paused && parseBoolSetting_(map['PUBLIC_SHOW_KONSULTASI'], true),
    show_advokasi: !paused && parseBoolSetting_(map['PUBLIC_SHOW_ADVOKASI'], true),
    show_kontak: parseBoolSetting_(map['PUBLIC_SHOW_KONTAK'], true),
    kta_status: ktaStatus,
    kta_message: String(map['PUBLIC_KTA_MESSAGE'] || ''),
    section_copy: sectionCopy,
    section_order: sectionOrder,
    module_layout: moduleLayout,
    branding_review_status: pendingBrandDraft ? 'PENDING_REVIEW' : 'APPROVED',
    branding: {
      logo_url: safeBrandLogo_(branding.logo_url || branding.logoUrl) || (targetWilayah !== 'DPP_PUSAT' ? safeBrandLogo_(globalBranding.logo_url || globalBranding.logoUrl) : '') || './logo_apii.png',
      logo_dark_url: logoDarkUrl,
      favicon_url: faviconUrl,
      hero_image_url: heroImageUrl,
      hero_image_alt: heroImageAlt,
      primary_color: safeBrandColor_(branding.primary_color || branding.primaryColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.primary_color || globalBranding.primaryColor, '#155C39') : '#155C39'),
      secondary_color: secondaryColor,
      accent_color: safeBrandColor_(branding.accent_color || branding.accentColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.accent_color || globalBranding.accentColor, '#C7A34A') : '#C7A34A'),
      surface_color: safeBrandColor_(branding.surface_color || branding.surfaceColor, targetWilayah !== 'DPP_PUSAT' ? safeBrandColor_(globalBranding.surface_color || globalBranding.surfaceColor, '#FAFAF7') : '#FAFAF7'),
      font_family: fontFamily
    }
  };
}

function getDefaultPublicModuleLayout_() {
  var ids = ['kepala_halaman', 'navigasi', 'foto_utama', 'sorotan_kegiatan', 'kaki_halaman', 'profil', 'visi_misi', 'empat_pilar', 'pengurus', 'sambutan_ketua', 'statistik', 'peta_wilayah', 'mitra', 'kontak', 'media_sosial', 'berita', 'maklumat', 'agenda', 'artikel_ilmiah', 'kajian', 'galeri_foto', 'galeri_video', 'program', 'unduhan', 'faq', 'halaman_khusus', 'kta', 'donasi', 'transparansi', 'konsultasi', 'advokasi', 'verifikasi', 'rsvp', 'privasi'];
  var after = ['kontak', 'kontak', 'beranda', 'agenda', 'kontak', 'profil', 'profil', 'profil', 'profil', 'profil', 'peta', 'peta', 'kontak', 'kontak', 'kontak', 'warta', 'warta', 'agenda', 'warta', 'agenda', 'beranda', 'beranda', 'infaq', 'kontak', 'kontak', 'kontak', 'daftar', 'infaq', 'infaq', 'layanan', 'layanan', 'verifikasi', 'agenda', 'kontak'];
  return ids.map(function(id, index) {
    return { id: id, order: index, visible: false, source: 'tenant', layout: 'standard', after: after[index], title: '', body: '', image_url: '', image_alt: '' };
  });
}

function normalizePublicModuleLayoutSetting_(value, wilayahId) {
  var raw = value;
  if (raw === undefined || raw === null || raw === '') return { ok: true, data: { modules: getDefaultPublicModuleLayout_() } };
  if (typeof raw === 'string') {
    if (raw.length > 48000) return apiErr_('VALIDATION', 'Konfigurasi modul publik melebihi batas ukuran.');
    try { raw = JSON.parse(raw); } catch (_parseError) { return apiErr_('VALIDATION', 'Format konfigurasi modul publik tidak valid.'); }
  }
  var rows = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.modules) ? raw.modules : null);
  if (!rows || rows.length !== 34) return apiErr_('VALIDATION', 'Konfigurasi harus memuat tepat 34 modul publik.');
  var defaults = getDefaultPublicModuleLayout_();
  var allowedIds = defaults.map(function(item) { return item.id; });
  var allowedAfter = ['beranda', 'profil', 'peta', 'warta', 'agenda', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
  var allowedLayouts = ['standard', 'feature', 'cards', 'list'];
  var allowedSources = wilayahId === 'DPP_PUSAT' ? ['tenant', 'follow_dpp', 'combined', 'locked'] : ['tenant', 'follow_dpp', 'combined'];
  var repeatableModuleIds = ['sorotan_kegiatan', 'galeri_foto', 'galeri_video', 'program'];
  var seen = {};
  var result = [];
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || typeof row !== 'object' || Array.isArray(row)) return apiErr_('VALIDATION', 'Setiap modul harus berupa objek konfigurasi.');
    var id = String(row.id || '');
    if (allowedIds.indexOf(id) === -1 || seen[id]) return apiErr_('VALIDATION', 'ID modul tidak dikenal atau duplikat.');
    seen[id] = true;
    var source = String(row.source || 'tenant');
    var layout = String(row.layout || 'standard');
    var targetSection = String(row.after || defaults[i].after);
    var moduleOrder = Number(row.order !== undefined ? row.order : i);
    var title = String(row.title || '').trim();
    var body = String(row.body || '').trim();
    var imageUrl = String(row.image_url || '').trim();
    var imageAlt = String(row.image_alt || '').trim();
    var rawItems = row.items === undefined || row.items === null ? [] : row.items;
    if (!Array.isArray(rawItems)) return apiErr_('VALIDATION', 'Daftar konten berulang harus berupa daftar item.');
    if (repeatableModuleIds.indexOf(id) === -1 && rawItems.length) return apiErr_('VALIDATION', 'Modul ini tidak mendukung beberapa rekaman konten.');
    if (rawItems.length > 8) return apiErr_('VALIDATION', 'Setiap modul berulang dapat memuat paling banyak 8 rekaman.');
    if (allowedSources.indexOf(source) === -1) return apiErr_('VALIDATION', 'Sumber modul tidak diizinkan untuk wilayah ini.');
    if (allowedLayouts.indexOf(layout) === -1 || allowedAfter.indexOf(targetSection) === -1 || !isFinite(moduleOrder) || Math.floor(moduleOrder) !== moduleOrder || moduleOrder < 0 || moduleOrder > 33) return apiErr_('VALIDATION', 'Tata letak atau posisi modul tidak dikenal.');
    if (title.length > 140 || body.length > 1200 || imageAlt.length > 200 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(title + body + imageAlt)) return apiErr_('VALIDATION', 'Teks modul melebihi batas atau memuat karakter kontrol.');
    if (imageUrl.length > 1000 || (imageUrl && !(/^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(imageUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(imageUrl) && !/(^|\/)\.\.(?:\/|$)/.test(imageUrl) && !imageUrl.startsWith('//'))))) return apiErr_('VALIDATION', 'Gambar modul harus memakai URL HTTPS atau path lokal aman.');
    var items = [];
    for (var itemIndex = 0; itemIndex < rawItems.length; itemIndex++) {
      var rawItem = rawItems[itemIndex];
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) return apiErr_('VALIDATION', 'Setiap rekaman modul harus berupa objek.');
      var itemTitle = String(rawItem.title || '').trim();
      var itemBody = String(rawItem.body || '').trim();
      var itemMediaUrl = String(rawItem.media_url || rawItem.image_url || '').trim();
      var itemAlt = String(rawItem.image_alt || rawItem.alt || '').trim();
      if (!itemTitle || itemTitle.length > 140 || itemBody.length > 1200 || itemAlt.length > 200 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(itemTitle + itemBody + itemAlt)) return apiErr_('VALIDATION', 'Judul, isi, atau teks alternatif rekaman tidak valid.');
      if (itemMediaUrl.length > 1000 || (itemMediaUrl && !(/^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(itemMediaUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(itemMediaUrl) && !/(^|\/)\.\.(?:\/|$)/.test(itemMediaUrl) && !itemMediaUrl.startsWith('//'))))) return apiErr_('VALIDATION', 'Media rekaman harus memakai URL HTTPS atau path lokal aman.');
      items.push({ title: itemTitle, body: itemBody, media_url: itemMediaUrl, image_alt: itemAlt });
    }
    result.push({ id: id, order: moduleOrder, visible: row.visible === true || String(row.visible).toUpperCase() === 'TRUE', source: source, layout: layout, after: targetSection, title: title, body: body, image_url: imageUrl, image_alt: imageAlt, items: items });
  }
  if (result.length !== allowedIds.length) return apiErr_('VALIDATION', 'Ada modul yang hilang dari konfigurasi.');
  var orderValues = result.map(function(item) { return item.order; }).sort(function(a, b) { return a - b; });
  for (var orderIndex = 0; orderIndex < 34; orderIndex++) {
    if (orderValues[orderIndex] !== orderIndex) return apiErr_('VALIDATION', 'Urutan setiap modul harus unik dari 0 sampai 33.');
  }
  var encoded = JSON.stringify({ version: 1, modules: result });
  if (encoded.length > 48000) return apiErr_('VALIDATION', 'Total konten modul melebihi batas penyimpanan.');
  return apiOk_({ modules: result, value: encoded });
}

function normalizePublicSectionCopySetting_(value) {
  var raw = value;
  if (typeof raw === 'string') {
    if (raw.length > 12000) return apiErr_('VALIDATION', 'Teks halaman publik melebihi batas ukuran.');
    try { raw = JSON.parse(raw); } catch (_parseError) { return apiErr_('VALIDATION', 'Format teks halaman publik tidak valid.'); }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return apiErr_('VALIDATION', 'Teks halaman publik harus berupa objek bidang teks.');

  var limits = {
    ticker: 180,
    hero_title: 180,
    hero_subtitle: 600,
    profil_heading: 100,
    peta_heading: 100,
    warta_heading: 100,
    agenda_heading: 100,
    infaq_heading: 100,
    daftar_heading: 100,
    konsultasi_heading: 100,
    advokasi_heading: 100,
    verifikasi_heading: 100,
    kontak_heading: 100
  };
  var result = {};
  for (var key in raw) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) continue;
    if (!Object.prototype.hasOwnProperty.call(limits, key)) return apiErr_('VALIDATION', 'Bidang teks halaman publik tidak dikenal: ' + String(key).slice(0, 60));
    if (typeof raw[key] !== 'string' && typeof raw[key] !== 'number') return apiErr_('VALIDATION', 'Nilai teks halaman publik harus berupa teks.');
    var text = String(raw[key]).trim();
    if (text.length > limits[key] || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) {
      return apiErr_('VALIDATION', 'Teks ' + key + ' melebihi batas atau memuat karakter kontrol.');
    }
    result[key] = text;
  }
  return apiOk_({ copy: result, value: JSON.stringify(result) });
}

function getActiveEditorialDistributionsForTarget_(wilayahId) {
  var rows = [];
  try { rows = dbFind('Sheet_EditorialDistribution', { target_wilayah_id: wilayahId }) || []; } catch (distributionReadError) {
    Logger.log('Editorial distribution read warning: ' + distributionReadError.message);
    return [];
  }
  var byContent = Object.create(null);
  rows.forEach(function(row) {
    if (String(row[COL_EDITORIAL_DISTRIBUTION.STATUS] || '').toUpperCase() !== 'ACTIVE') return;
    var contentId = String(row[COL_EDITORIAL_DISTRIBUTION.CONTENT_ID] || '');
    if (!contentId) return;
    if (!byContent[contentId]) byContent[contentId] = [];
    byContent[contentId].push(row);
  });
  return Object.keys(byContent).filter(function(id) { return byContent[id].length === 1; }).map(function(id) { return byContent[id][0]; });
}

function editorialDistributionDto_(row) {
  return {
    distribution_id: row[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID],
    content_id: row[COL_EDITORIAL_DISTRIBUTION.CONTENT_ID],
    source_wilayah_id: row[COL_EDITORIAL_DISTRIBUTION.SOURCE_WILAYAH_ID],
    target_wilayah_id: row[COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID],
    status: row[COL_EDITORIAL_DISTRIBUTION.STATUS],
    approved_by: row[COL_EDITORIAL_DISTRIBUTION.APPROVED_BY],
    approved_at: row[COL_EDITORIAL_DISTRIBUTION.APPROVED_AT],
    withdrawn_by: row[COL_EDITORIAL_DISTRIBUTION.WITHDRAWN_BY],
    withdrawn_at: row[COL_EDITORIAL_DISTRIBUTION.WITHDRAWN_AT],
    reason: row[COL_EDITORIAL_DISTRIBUTION.REASON],
    updated_at: row[COL_EDITORIAL_DISTRIBUTION.UPDATED_AT]
  };
}

function mapDistributedEditorialRow_(row, distribution, scheduleMap) {
  var dto = mapPublicContentRow_(row, scheduleMap);
  dto.shared_readonly = true;
  dto.source_wilayah_id = row[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT';
  dto.distribution_id = distribution[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID];
  dto.distribution_status = 'ACTIVE';
  dto.target_wilayah_id = distribution[COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID];
  return dto;
}

function editorialDtoTimestamp_(dto) {
  var date = dto && dto.updated_at ? parseDateString_(dto.updated_at) : null;
  return date && !isNaN(date.getTime()) ? date.getTime() : 0;
}

function editorialDtoEventTimestamp_(dto) {
  var date = dto && dto.event_start_at ? parseDateString_(dto.event_start_at) : (dto && dto.event_date ? parseDateString_(dto.event_date) : null);
  return date && !isNaN(date.getTime()) ? date.getTime() : Number.MAX_SAFE_INTEGER;
}

function getDistributedEditorialDtosForTarget_(wilayahId, kategori) {
  if (!wilayahId || wilayahId === 'DPP_PUSAT' || wilayahId === 'ALL') return [];
  var activeRows = getActiveEditorialDistributionsForTarget_(wilayahId);
  if (!activeRows.length) return [];
  var scheduleMap = getEditorialScheduleMap_('DPP_PUSAT');
  var rows = [];
  activeRows.forEach(function(distribution) {
    if (String(distribution[COL_EDITORIAL_DISTRIBUTION.SOURCE_WILAYAH_ID] || '') !== 'DPP_PUSAT') return;
    var source = dbFindOne('Sheet_EditorialHistory', { id: distribution[COL_EDITORIAL_DISTRIBUTION.CONTENT_ID] });
    if (!source || String(source[COL_EDITORIAL_HISTORY.WILAYAH_ID] || '') !== 'DPP_PUSAT') return;
    var sourceCategory = String(source[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase();
    if (['WARTA', 'AGENDA'].indexOf(sourceCategory) === -1 || (kategori && sourceCategory !== kategori)) return;
    if (!isPublicPublishedRow_(source, scheduleMap)) return;
    rows.push(mapDistributedEditorialRow_(source, distribution, scheduleMap));
  });
  return rows;
}

function handleGetPublicContent_(wilayahSlug) {
  var slug = wilayahSlug || 'pusat';
  var wilayahId = resolvePublicWilayahId_(slug);
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var wilayahRow = dbFindOne('Sheet_Wilayah', { id: wilayahId });

  var config = getPublicPortalConfig_(wilayahId);
  if (config.site_status !== 'ACTIVE') {
    return apiOk_({ wilayah: { id: wilayahId, nama: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'APII', slug: wilayahRow ? wilayahRow[COL_WILAYAH.SLUG] : slug }, warta_maklumat: [], public_config: config });
  }
  var scheduleMap = getEditorialScheduleMap_(wilayahId);
  function publishedWarta(id) {
    var rows = dbFind('Sheet_EditorialHistory', { wilayah_id: id }).filter(function(row) {
      return String(row[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase() !== 'AGENDA' && isPublicPublishedRow_(row, scheduleMap);
    });
    return sortPublishedEditorialRows_(rows, false).slice(0, 100);
  }
  // Public sites are tenant-owned. National content must be explicitly
  // republished to a tenant instead of silently appearing as a fallback.
  var wartaList = config.show_warta ? publishedWarta(wilayahId) : [];
  var wartaDtos = wartaList.map(function(row) { return mapPublicContentRow_(row, scheduleMap); });
  if (config.show_warta && wilayahId !== 'DPP_PUSAT') {
    wartaDtos = wartaDtos.concat(getDistributedEditorialDtosForTarget_(wilayahId, 'WARTA'));
    wartaDtos.sort(function(a, b) { return editorialDtoTimestamp_(b) - editorialDtoTimestamp_(a); });
    wartaDtos = wartaDtos.slice(0, 100);
  }

  return apiOk_({
    wilayah: {
      id: wilayahId,
      nama: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Dewan Pimpinan Pusat (DPP)',
      slug: wilayahRow ? wilayahRow[COL_WILAYAH.SLUG] : slug,
      alamat: wilayahRow ? wilayahRow[COL_WILAYAH.ALAMAT] : 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450'
    },
    warta_maklumat: wartaDtos,
    public_config: config
  });
}

function handleGetPublicCauses_(wilayahParam) {
  var filterWilayah = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!filterWilayah) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var causesConfig = getPublicPortalConfig_(filterWilayah);
  if (causesConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Situs wilayah sedang tidak melayani permintaan publik.');
  if (!causesConfig.show_donasi) return apiErr_('FEATURE_DISABLED', 'Informasi donasi sedang tidak tersedia.');
  var raw = dbFind('Sheet_Causes', { wilayah_id: filterWilayah });
  var list = [];
  for (var i = 0; i < raw.length; i++) {
    var row = raw[i];
    if (!isOpenDonationCause_(row, filterWilayah)) continue;
    list.push(mapCauseRow_(row));
    if (list.length === 200) break;
  }
  return apiOk_({ list: list });
}

function handleGetPublicPaymentAccounts_(wilayahParam) {
  var wilayahId = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var config = getPublicPortalConfig_(wilayahId);
  if (config.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Informasi pembayaran wilayah sedang tidak tersedia.');
  if (!config.show_donasi) return apiErr_('FEATURE_DISABLED', 'Informasi donasi sedang tidak tersedia.');
  var rows = dbFind('Sheet_Accounts', { wilayah_id: wilayahId }) || [];
  var accounts = rows.filter(function(row) {
    var type = String(row[COL_ACCOUNTS.TIPE_AKUN] || '').trim().toUpperCase();
    return isTrueFlag_(row[COL_ACCOUNTS.IS_ACTIVE]) && (type === 'BANK' || type === 'QRIS');
  }).map(function(row) {
    return {
      id: String(row[COL_ACCOUNTS.ID] || ''),
      wilayah_id: wilayahId,
      nama_akun: String(row[COL_ACCOUNTS.NAMA_AKUN] || ''),
      no_rekening: String(row[COL_ACCOUNTS.NO_REKENING] || ''),
      atas_nama: String(row[COL_ACCOUNTS.ATAS_NAMA] || ''),
      tipe_akun: String(row[COL_ACCOUNTS.TIPE_AKUN] || '').toUpperCase()
    };
  });
  accounts = accounts.concat(PaymentDestinations.published(paymentDecisionEvents_(wilayahId)));
  accounts.sort(function(a, b) { return a.nama_akun.localeCompare(b.nama_akun, 'id'); });
  return apiOk_({ wilayah_id: wilayahId, accounts: accounts });
}

function handleGetPublicAgenda_(wilayahParam) {
  var wilayahId = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var agendaPublicConfig = getPublicPortalConfig_(wilayahId);
  if (agendaPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Situs wilayah sedang tidak melayani permintaan publik.');
  if (!agendaPublicConfig.show_agenda) return apiErr_('FEATURE_DISABLED', 'Agenda publik sedang tidak tersedia.');
  var raw = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId });
  var scheduleMap = getEditorialScheduleMap_(wilayahId);
  var agendaRows = raw.filter(function(r) {
    return String(r[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase() === 'AGENDA' && isPublicPublishedRow_(r, scheduleMap);
  });
  agendaRows = sortPublishedEditorialRows_(agendaRows, true).slice(0, 100);
  var agendaDtos = agendaRows.map(function(row) { return addAgendaRegistrationSummary_(mapPublicContentRow_(row, scheduleMap)); });
  agendaDtos = agendaDtos.concat(getDistributedEditorialDtosForTarget_(wilayahId, 'AGENDA'));
  agendaDtos = agendaDtos.map(addAgendaRegistrationSummary_);
  agendaDtos.sort(function(a, b) {
    return editorialDtoEventTimestamp_(a) - editorialDtoEventTimestamp_(b) || editorialDtoTimestamp_(b) - editorialDtoTimestamp_(a);
  });
  agendaDtos = agendaDtos.slice(0, 100);
  return apiOk_({
    wilayah_id: wilayahId,
    list: agendaDtos
  });
}

function getAgendaRegistrationSettings_(agendaId) {
  var rows = dbFind('Sheet_Agenda_Registration', { agenda_id: agendaId });
  if (rows.length > 1) return { ok: false, error: apiErr_('DATA_INTEGRITY', 'Konfigurasi pendaftaran agenda ganda ditemukan.') };
  var row = rows[0] || null;
  return { ok: true, row: row, settings: {
    capacity: row ? Math.max(0, Number(row[COL_AGENDA_REGISTRATION.CAPACITY]) || 0) : 0,
    waitlist_capacity: row ? Math.max(0, Number(row[COL_AGENDA_REGISTRATION.WAITLIST_CAPACITY]) || 0) : 0,
    registration_closes_at: row ? String(row[COL_AGENDA_REGISTRATION.REGISTRATION_CLOSES_AT] || '') : '',
    promotion_window_hours: row ? Math.min(168, Math.max(1, Number(row[COL_AGENDA_REGISTRATION.PROMOTION_WINDOW_HOURS]) || 24)) : 24,
    event_start_at: row ? String(row[COL_AGENDA_REGISTRATION.EVENT_START_AT] || '') : '',
    event_state: row ? String(row[COL_AGENDA_REGISTRATION.EVENT_STATE] || 'SCHEDULED').toUpperCase() : 'SCHEDULED',
    event_change_note: row ? String(row[COL_AGENDA_REGISTRATION.EVENT_CHANGE_NOTE] || '') : '',
    notice_cycle: row ? Math.max(0, Number(row[COL_AGENDA_REGISTRATION.NOTICE_CYCLE]) || 0) : 0,
    notice_completed_at: row ? String(row[COL_AGENDA_REGISTRATION.NOTICE_COMPLETED_AT] || '') : '',
    notice_completed_by: row ? String(row[COL_AGENDA_REGISTRATION.NOTICE_COMPLETED_BY] || '') : ''
  } };
}

function promoteAgendaWaitlist_(agendaId) {
  var config = getAgendaRegistrationSettings_(agendaId);
  if (!config.ok) return config;
  var now = new Date();
  var nowIso = now.toISOString();
  var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
  var expiredIds = [];
  rows.forEach(function(row) {
    if (String(row[COL_AGENDA_RSVPS.STATUS] || '').toUpperCase() !== 'PROMOTED_PENDING') return;
    var deadline = String(row[COL_AGENDA_RSVPS.CONFIRMATION_DEADLINE] || '');
    var deadlineInstant = deadline ? new Date(deadline).getTime() : NaN;
    if (isFinite(deadlineInstant) && deadlineInstant <= now.getTime()) {
      dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, row[COL_AGENDA_RSVPS.ID], { status: 'CANCELLED', status_updated_at: nowIso, confirmation_deadline: '' });
      expiredIds.push(String(row[COL_AGENDA_RSVPS.ID]));
    }
  });
  rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
  if (config.settings.event_state !== 'SCHEDULED') return { ok: true, promoted: [], expired: expiredIds, settings: config.settings };
  var reservedSeats = 0;
  rows.forEach(function(row) {
    var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') reservedSeats += Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
  });
  var available = config.settings.capacity > 0 ? Math.max(0, config.settings.capacity - reservedSeats) : Number.MAX_SAFE_INTEGER;
  var waitlisted = rows.filter(function(row) { return String(row[COL_AGENDA_RSVPS.STATUS] || '').toUpperCase() === 'WAITLISTED'; });
  waitlisted.sort(function(a, b) {
    var aDate = parseDateString_(a[COL_AGENDA_RSVPS.CREATED_AT]);
    var bDate = parseDateString_(b[COL_AGENDA_RSVPS.CREATED_AT]);
    return (aDate && !isNaN(aDate.getTime()) ? aDate.getTime() : 0) - (bDate && !isNaN(bDate.getTime()) ? bDate.getTime() : 0);
  });
  var promoted = [];
  var deadlineIso = new Date(now.getTime() + config.settings.promotion_window_hours * 60 * 60 * 1000).toISOString();
  for (var i = 0; i < waitlisted.length; i++) {
    var partySize = Math.max(1, Number(waitlisted[i][COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    if (partySize > available) break;
    dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, waitlisted[i][COL_AGENDA_RSVPS.ID], { status: 'PROMOTED_PENDING', status_updated_at: nowIso, confirmation_deadline: deadlineIso });
    available -= partySize;
    promoted.push(String(waitlisted[i][COL_AGENDA_RSVPS.ID]));
  }
  return { ok: true, promoted: promoted, expired: expiredIds, settings: config.settings };
}

function addAgendaRegistrationSummary_(dto) {
  if (!dto || String(dto.kategori || '').toUpperCase() !== 'AGENDA') return dto;
  var config = getAgendaRegistrationSettings_(dto.id);
  if (!config.ok) { dto.registration_open = false; dto.registration_integrity_error = true; return dto; }
  var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: dto.id });
  var confirmedSeats = 0, waitlistedSeats = 0;
  rows.forEach(function(row) {
    var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    var count = Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') confirmedSeats += count;
    else if (status === 'WAITLISTED') waitlistedSeats += count;
  });
  var closesAt = config.settings.registration_closes_at;
  var closeInstant = closesAt ? new Date(closesAt).getTime() : NaN;
  var isClosedByTime = isFinite(closeInstant) && Date.now() >= closeInstant;
  dto.registration_settings = config.settings;
  dto.event_start_at = config.settings.event_start_at;
  dto.event_state = config.settings.event_state;
  dto.event_change_note = config.settings.event_change_note;
  dto.participant_notice_pending = config.settings.notice_cycle > 0 && !config.settings.notice_completed_at;
  dto.participant_notice_cycle = config.settings.notice_cycle;
  dto.registration_summary = { confirmed_seats: confirmedSeats, pending_confirmation_seats: rows.filter(function(row) { return String(row[COL_AGENDA_RSVPS.STATUS] || '').toUpperCase() === 'PROMOTED_PENDING'; }).reduce(function(sum, row) { return sum + Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1); }, 0), waitlisted_seats: waitlistedSeats, remaining_seats: config.settings.capacity > 0 ? Math.max(0, config.settings.capacity - confirmedSeats) : null };
  dto.registration_open = !dto.is_past && !isClosedByTime && !config.settings.registration_integrity_error && config.settings.event_state === 'SCHEDULED' && String(dto.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED';
  return dto;
}

function handleUpdatePublicAgendaRegistrationSettings_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) return apiErr_('FORBIDDEN_ROLE', 'Pengaturan RSVP hanya tersedia bagi pengurus Dakwah atau Umum.');
  var agendaId = String(payload && payload.agenda_id || '').trim();
  if (!agendaId) return apiErr_('VALIDATION', 'ID agenda wajib disertakan.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda tidak ditemukan.');
  var tenantGuard = assertPublicEditorialTenant_(session, null, agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) return tenantGuard;
  var capacity = Number(payload.capacity), waitlist = Number(payload.waitlist_capacity);
  if (!isFinite(capacity) || Math.floor(capacity) !== capacity || capacity < 0 || capacity > 10000 || !isFinite(waitlist) || Math.floor(waitlist) !== waitlist || waitlist < 0 || waitlist > 5000) return apiErr_('VALIDATION', 'Kapasitas harus 0–10.000 dan daftar tunggu 0–5.000 orang. Angka 0 berarti tanpa batas untuk kapasitas atau tanpa daftar tunggu.');
  var closeRaw = String(payload.registration_closes_at || '').trim();
  var close = parseEditorialDateTime_(closeRaw);
  if (!close.ok) return apiErr_('VALIDATION', 'Waktu penutupan pendaftaran harus berupa waktu Asia/Jakarta yang valid.');
  var closeValue = close.date ? close.date.toISOString() : '';
  return withScriptLock_(function() {
    var current = getAgendaRegistrationSettings_(agendaId);
    if (!current.ok) return current.error;
    var promotionWindow = payload.promotion_window_hours === undefined ? current.settings.promotion_window_hours : Number(payload.promotion_window_hours);
    if (!isFinite(promotionWindow) || Math.floor(promotionWindow) !== promotionWindow || promotionWindow < 1 || promotionWindow > 168) return apiErr_('VALIDATION', 'Batas konfirmasi daftar tunggu harus 1–168 jam.');
    var eventStartAt = current.settings.event_start_at;
    if (payload.event_start_at !== undefined) {
      var eventStart = parseEditorialDateTime_(payload.event_start_at);
      if (!eventStart.ok) return apiErr_('VALIDATION', 'Waktu acara harus berupa waktu Asia/Jakarta yang valid.');
      eventStartAt = eventStart.date ? eventStart.date.toISOString() : '';
    }
    var eventState = String(payload.event_state === undefined ? current.settings.event_state : payload.event_state || 'SCHEDULED').toUpperCase();
    if (['SCHEDULED', 'POSTPONED', 'CANCELLED'].indexOf(eventState) === -1) return apiErr_('VALIDATION', 'Status agenda harus terjadwal, ditunda, atau dibatalkan.');
    var eventChangeNote = String(payload.event_change_note === undefined ? current.settings.event_change_note : payload.event_change_note || '').trim();
    if (eventChangeNote.length > 500) return apiErr_('VALIDATION', 'Catatan perubahan agenda maksimal 500 karakter.');
    var hasPriorEventCycle = current.settings.notice_cycle > 0 || Boolean(current.settings.event_start_at) || current.settings.event_state !== 'SCHEDULED' || Boolean(current.settings.event_change_note);
    var eventChanged = hasPriorEventCycle
      ? (eventStartAt !== current.settings.event_start_at || eventState !== current.settings.event_state || eventChangeNote !== current.settings.event_change_note)
      : (eventState !== 'SCHEDULED' || Boolean(eventChangeNote));
    if (eventChanged && !eventChangeNote) return apiErr_('VALIDATION', 'Tambahkan catatan perubahan agar pengurus dapat memberi tahu peserta dengan jelas.');
    var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
    var confirmedSeats = 0, waitlistedSeats = 0;
    rows.forEach(function(row) {
      var count = Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
      var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
      if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') confirmedSeats += count;
      else if (status === 'WAITLISTED') waitlistedSeats += count;
    });
    if ((capacity > 0 && confirmedSeats > capacity) || waitlistedSeats > waitlist) return apiErr_('VALIDATION', 'Kapasitas baru lebih kecil daripada pendaftar yang sudah tercatat. Tidak ada perubahan yang diterapkan.');
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var noticeCycle = current.settings.notice_cycle + (eventChanged ? 1 : 0);
    var values = { capacity: capacity, waitlist_capacity: waitlist, registration_closes_at: closeValue, updated_by: session.username, updated_at: now, promotion_window_hours: promotionWindow, event_start_at: eventStartAt, event_state: eventState, event_change_note: eventChangeNote, notice_cycle: noticeCycle, notice_completed_at: eventChanged ? '' : current.settings.notice_completed_at, notice_completed_by: eventChanged ? '' : current.settings.notice_completed_by };
    if (current.row) dbUpdate('Sheet_Agenda_Registration', COL_AGENDA_REGISTRATION.AGENDA_ID, agendaId, values);
    else dbInsert('Sheet_Agenda_Registration', [agendaId, tenantGuard.wilayah_id, capacity, waitlist, closeValue, session.username, now, promotionWindow, eventStartAt, eventState, eventChangeNote, noticeCycle, '', '']);
    logAudit(session.userId, tenantGuard.wilayah_id, 'UPDATE_AGENDA_REGISTRATION', 'AgendaRegistration', agendaId, values);
    return apiOk_({ agenda_id: agendaId, settings: values, participant_notice_pending: noticeCycle > 0 && !values.notice_completed_at, message: eventChanged ? 'Perubahan agenda dicatat. Buat dan serahkan pemberitahuan peserta di panel RSVP.' : 'Kapasitas dan batas pendaftaran agenda diperbarui.' });
  }, 10000);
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
  var agendaWilayahId = agendaRow[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT';
  var agendaWilayahRow = dbFindOne('Sheet_Wilayah', { id: agendaWilayahId });
  if (!agendaWilayahRow || !isTrueFlag_(agendaWilayahRow[COL_WILAYAH.IS_ACTIVE])) {
    return apiErr_('NOT_FOUND', 'Wilayah agenda tidak ditemukan atau tidak aktif.');
  }
  var agendaPublicConfig = getPublicPortalConfig_(agendaWilayahId);
  if (agendaPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Pendaftaran publik untuk wilayah ini sedang ditutup.');
  if (!agendaPublicConfig.show_agenda) {
    return apiErr_('FEATURE_DISABLED', 'Pendaftaran agenda ini sedang tidak tersedia.');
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
    var lockedAgenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
    if (!lockedAgenda || String(lockedAgenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA' || !isPublicPublishedRow_(lockedAgenda)) return apiErr_('VALIDATION', 'Agenda tidak lagi tersedia untuk pendaftaran.');
    var lockedWilayahId = lockedAgenda[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT';
    var lockedPublicConfig = getPublicPortalConfig_(lockedWilayahId);
    if (lockedPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Pendaftaran publik untuk wilayah ini sedang ditutup.');
    if (!lockedPublicConfig.show_agenda) return apiErr_('FEATURE_DISABLED', 'Pendaftaran agenda ini sedang tidak tersedia.');
    var queueResult = promoteAgendaWaitlist_(agendaId);
    if (!queueResult.ok) return queueResult.error;
    var now = new Date();
    var wilayahId = lockedWilayahId;
    var rawPeserta = Number(payload.jumlah_peserta);
    var jumlahPeserta = (!isFinite(rawPeserta) || rawPeserta < 1) ? 1 : Math.min(20, Math.floor(rawPeserta));
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var normalizedWhatsapp = waDigits;
    var priorRsvps = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
    for (var duplicateIndex = 0; duplicateIndex < priorRsvps.length; duplicateIndex++) {
      var priorPhone = String(priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.WHATSAPP] || '').replace(/\D/g, '');
      if (priorPhone && priorPhone === normalizedWhatsapp && String(priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase() !== 'CANCELLED') {
        var priorStatus = String(priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
        return apiOk_({ confirmation_code: priorRsvps[duplicateIndex][COL_AGENDA_RSVPS.CONFIRMATION_CODE], registration_status: priorStatus, duplicate: true, message: 'Pendaftaran dengan nomor WhatsApp ini sudah tercatat.' });
      }
    }
    var settingsCheck = getAgendaRegistrationSettings_(agendaId);
    if (!settingsCheck.ok) return settingsCheck.error;
    if (settingsCheck.settings.event_state !== 'SCHEDULED') return apiErr_('AGENDA_NOT_OPEN', settingsCheck.settings.event_state === 'CANCELLED' ? 'Agenda dibatalkan dan pendaftaran RSVP ditutup.' : 'Agenda ditunda. Pendaftaran RSVP akan dibuka kembali setelah jadwal ditetapkan.');
    var confirmedSeats = 0, waitlistedSeats = 0;
    priorRsvps.forEach(function(row) {
      var status = String(row[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
      var count = Math.max(1, Number(row[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
      if (status === 'CONFIRMED' || status === 'PROMOTED_PENDING') confirmedSeats += count;
      else if (status === 'WAITLISTED') waitlistedSeats += count;
    });
    var settings = settingsCheck.settings;
    var closeInstant = settings.registration_closes_at ? new Date(settings.registration_closes_at).getTime() : NaN;
    if (isFinite(closeInstant) && now.getTime() >= closeInstant) return apiErr_('REGISTRATION_CLOSED', 'Pendaftaran agenda ini sudah ditutup.');
    var registrationStatus = 'CONFIRMED';
    if (settings.capacity > 0 && confirmedSeats + jumlahPeserta > settings.capacity) {
      if (settings.waitlist_capacity <= 0 || waitlistedSeats + jumlahPeserta > settings.waitlist_capacity) return apiErr_('REGISTRATION_FULL', 'Kuota agenda dan daftar tunggu sudah penuh.');
      registrationStatus = 'WAITLISTED';
    }
    var rsvpUid = Utilities.getUuid().substring(0, 6).toUpperCase();
    var rsvpId = 'RSVP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + rsvpUid;
    var confirmationCode = 'APII-RSVP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyMMdd') + '-' + rsvpUid;

    dbInsert('Sheet_Agenda_Rsvps', [
      rsvpId,
      agendaId,
      wilayahId,
      nama,
      whatsapp,
      String(payload.email || '').trim(),
      jumlahPeserta,
      confirmationCode,
      nowStr,
      registrationStatus,
      now.toISOString(),
      ''
    ]);

    logAudit('PUBLIC_RSVP', wilayahId, 'RECORD_AGENDA_RSVP', 'AgendaRsvp', rsvpId, {
      agenda_id: agendaId,
      jumlah_peserta: jumlahPeserta,
      registration_status: registrationStatus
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
        created_at: nowStr,
        registration_status: registrationStatus,
        status_updated_at: now.toISOString(),
        confirmation_deadline: ''
      },
      registration_status: registrationStatus,
      message: registrationStatus === 'WAITLISTED' ? 'Anda masuk daftar tunggu. Simpan kode konfirmasi untuk pemeriksaan berikutnya.' : 'Konfirmasi kehadiran (RSVP) berhasil dicatat. Simpan kode konfirmasi Anda.'
    });
  }, 10000);
}

function handleGetPublicAgendaRsvps_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) {
    return apiErr_('DIVISION_FORBIDDEN', 'Daftar peserta hanya tersedia untuk pengurus presensi.');
  }
  var scope = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!scope.ok) return scope;
  var agendaId = (payload && payload.agenda_id) || '';
  var filter = {};
  if (agendaId) filter.agenda_id = agendaId;
  if (scope.wilayah_id !== 'ALL') filter.wilayah_id = scope.wilayah_id;
  var rows = dbFind('Sheet_Agenda_Rsvps', filter);
  var titles = Object.create(null);
  if (rows.length) {
    dbFind('Sheet_EditorialHistory', { kategori: 'AGENDA' }).forEach(function(row) {
      titles[row[COL_EDITORIAL_HISTORY.ID]] = row[COL_EDITORIAL_HISTORY.JUDUL];
    });
  }

  var totalPeserta = 0;
  var totalConfirmedPeserta = 0;
  var totalWaitlistedPeserta = 0;
  var list = rows.map(function(r) {
    var count = Math.max(1, Number(r[COL_AGENDA_RSVPS.JUMLAH_PESERTA]) || 1);
    var status = String(r[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    if (status === 'CONFIRMED') { totalConfirmedPeserta += count; totalPeserta += count; }
    if (status === 'WAITLISTED') totalWaitlistedPeserta += count;
    var agendaConfig = getAgendaRegistrationSettings_(r[COL_AGENDA_RSVPS.AGENDA_ID]);
    var agendaSettings = agendaConfig.ok ? agendaConfig.settings : {};
    return {
      id: r[COL_AGENDA_RSVPS.ID],
      agenda_id: r[COL_AGENDA_RSVPS.AGENDA_ID],
      agenda_judul: titles[r[COL_AGENDA_RSVPS.AGENDA_ID]] || r[COL_AGENDA_RSVPS.AGENDA_ID],
      wilayah_id: r[COL_AGENDA_RSVPS.WILAYAH_ID],
      nama: r[COL_AGENDA_RSVPS.NAMA],
      whatsapp: r[COL_AGENDA_RSVPS.WHATSAPP],
      jumlah_peserta: count,
      status: status,
      created_at: r[COL_AGENDA_RSVPS.CREATED_AT],
      confirmation_deadline: r[COL_AGENDA_RSVPS.CONFIRMATION_DEADLINE] || '',
      agenda_event_state: agendaSettings.event_state || 'SCHEDULED',
      agenda_event_start_at: agendaSettings.event_start_at || '',
      agenda_change_note: agendaSettings.event_change_note || '',
      agenda_notice_cycle: agendaSettings.notice_cycle || 0,
      agenda_notice_pending: Boolean(agendaSettings.notice_cycle && !agendaSettings.notice_completed_at)
    };
  });

  return apiOk_({
    agenda_id: agendaId || 'ALL',
    total_rsvp: list.length,
    total_peserta: totalPeserta,
    total_waitlisted_peserta: totalWaitlistedPeserta,
    list: list
  });
}

function handleCancelPublicAgendaRsvp_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) return apiErr_('DIVISION_FORBIDDEN', 'Pengelolaan RSVP hanya tersedia bagi pengurus presensi.');
  var rsvpId = String(payload && (payload.rsvp_id || payload.id) || '').trim();
  if (!rsvpId) return apiErr_('VALIDATION', 'ID RSVP wajib disertakan.');
  var initial = dbFindOne('Sheet_Agenda_Rsvps', { id: rsvpId });
  if (!initial) return apiErr_('NOT_FOUND', 'Pendaftaran RSVP tidak ditemukan.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: initial[COL_AGENDA_RSVPS.AGENDA_ID] });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda asal pendaftaran tidak ditemukan.');
  var tenantGuard = assertPublicEditorialTenant_(session, null, agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) return tenantGuard;
  return withScriptLock_(function() {
    var current = dbFindOne('Sheet_Agenda_Rsvps', { id: rsvpId });
    if (!current) return apiErr_('NOT_FOUND', 'Pendaftaran RSVP tidak ditemukan.');
    var currentStatus = String(current[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    var alreadyCancelled = currentStatus === 'CANCELLED';
    if (!alreadyCancelled && currentStatus !== 'CONFIRMED' && currentStatus !== 'WAITLISTED') return apiErr_('VALIDATION', 'Status RSVP ini tidak dapat dibatalkan melalui jalur ini.');
    if (!alreadyCancelled) dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, rsvpId, { status: 'CANCELLED', status_updated_at: new Date().toISOString(), confirmation_deadline: '' });
    var queueResult = promoteAgendaWaitlist_(current[COL_AGENDA_RSVPS.AGENDA_ID]);
    if (!queueResult.ok) return queueResult.error;
    var promoted = queueResult.promoted;
    if (!alreadyCancelled) logAudit(session.userId, tenantGuard.wilayah_id, 'CANCEL_PUBLIC_AGENDA_RSVP', 'AgendaRsvp', rsvpId, { prior_status: currentStatus, promoted_rsvp_ids: promoted });
    return apiOk_({ rsvp_id: rsvpId, status: 'CANCELLED', promoted_rsvp_ids: promoted, message: promoted.length ? promoted.length + ' pendaftaran berikutnya dipromosikan dari daftar tunggu.' : (alreadyCancelled ? 'Pendaftaran sudah dibatalkan dan antrean diperiksa kembali.' : 'Pendaftaran RSVP dibatalkan.') });
  }, 10000);
}

function handleConfirmAgendaRsvpPromotion_(payload) {
  var agendaId = String(payload && payload.agenda_id || '').trim();
  var confirmationCode = String(payload && payload.confirmation_code || '').trim();
  var whatsapp = String(payload && (payload.whatsapp || payload.no_wa) || '').replace(/\\D/g, '');
  if (!agendaId || !confirmationCode || whatsapp.length < 8) return apiErr_('VALIDATION', 'ID agenda, kode konfirmasi, dan nomor WhatsApp valid wajib diisi.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda tidak ditemukan.');
  if (!isPublicPublishedRow_(agenda)) return apiErr_('REGISTRATION_CLOSED', 'Agenda sedang tidak tersedia untuk konfirmasi kursi.');
  var agendaSettings = getAgendaRegistrationSettings_(agendaId);
  if (!agendaSettings.ok) return agendaSettings.error;
  if (getPublicPortalConfig_(agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT').site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Konfirmasi kursi sedang tidak tersedia.');
  if (agendaSettings.settings.event_state !== 'SCHEDULED') return apiErr_('AGENDA_NOT_OPEN', agendaSettings.settings.event_state === 'CANCELLED' ? 'Agenda dibatalkan; tawaran kursi tidak dapat dikonfirmasi.' : 'Agenda ditunda; tawaran kursi belum dapat dikonfirmasi.');
  return withScriptLock_(function() {
    var lockedAgenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
    if (!lockedAgenda || String(lockedAgenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA' || !isPublicPublishedRow_(lockedAgenda)) return apiErr_('REGISTRATION_CLOSED', 'Agenda sedang tidak tersedia untuk konfirmasi kursi.');
    var lockedPublicConfig = getPublicPortalConfig_(lockedAgenda[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT');
    if (lockedPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Konfirmasi kursi sedang tidak tersedia.');
    if (!lockedPublicConfig.show_agenda) return apiErr_('FEATURE_DISABLED', 'Konfirmasi kursi sedang tidak tersedia.');
    var queueResult = promoteAgendaWaitlist_(agendaId);
    if (!queueResult.ok) return queueResult.error;
    if (queueResult.settings.event_state !== 'SCHEDULED') return apiErr_('AGENDA_NOT_OPEN', queueResult.settings.event_state === 'CANCELLED' ? 'Agenda dibatalkan; tawaran kursi tidak dapat dikonfirmasi.' : 'Agenda ditunda; tawaran kursi belum dapat dikonfirmasi.');
    var rows = dbFind('Sheet_Agenda_Rsvps', { agenda_id: agendaId });
    var match = null;
    rows.forEach(function(row) {
      var rowCode = String(row[COL_AGENDA_RSVPS.CONFIRMATION_CODE] || '');
      var rowPhone = String(row[COL_AGENDA_RSVPS.WHATSAPP] || '').replace(/\\D/g, '');
      if (rowCode === confirmationCode && rowPhone === whatsapp) match = row;
    });
    if (!match) return apiErr_('NOT_FOUND', 'Kode konfirmasi dan nomor WhatsApp tidak cocok.');
    if (queueResult.expired.indexOf(String(match[COL_AGENDA_RSVPS.ID])) !== -1) return apiErr_('PROMOTION_EXPIRED', 'Batas konfirmasi kursi telah berakhir.');
    var status = String(match[COL_AGENDA_RSVPS.STATUS] || 'CONFIRMED').toUpperCase();
    if (status === 'CONFIRMED') return apiOk_({ agenda_id: agendaId, status: status, message: 'Kursi sudah dikonfirmasi.' });
    if (status !== 'PROMOTED_PENDING') return apiErr_(status === 'CANCELLED' ? 'REGISTRATION_CANCELLED' : 'PROMOTION_NOT_AVAILABLE', status === 'WAITLISTED' ? 'Pendaftaran masih dalam antrean; belum mendapat tawaran kursi.' : 'Tawaran konfirmasi kursi tidak tersedia.');
    var deadline = String(match[COL_AGENDA_RSVPS.CONFIRMATION_DEADLINE] || '');
    if (!deadline || new Date(deadline).getTime() <= Date.now()) return apiErr_('PROMOTION_EXPIRED', 'Batas konfirmasi kursi telah berakhir.');
    var nowIso = new Date().toISOString();
    dbUpdate('Sheet_Agenda_Rsvps', COL_AGENDA_RSVPS.ID, match[COL_AGENDA_RSVPS.ID], { status: 'CONFIRMED', status_updated_at: nowIso, confirmation_deadline: '' });
    return apiOk_({ agenda_id: agendaId, status: 'CONFIRMED', message: 'Kursi berhasil dikonfirmasi.' });
  }, 10000);
}

function handleCompleteAgendaChangeNotice_(session, payload) {
  var access = assertRouterRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!access.ok) return access;
  if (session.role === 'ketua_divisi' && ['dakwah', 'umum'].indexOf(String(session.divisi || '').toLowerCase()) === -1) return apiErr_('DIVISION_FORBIDDEN', 'Pemberitahuan perubahan agenda hanya dapat ditangani pengurus Dakwah atau Umum.');
  var agendaId = String(payload && payload.agenda_id || '').trim();
  var cycle = Number(payload && payload.notice_cycle);
  if (!agendaId || !Number.isInteger(cycle) || cycle < 1) return apiErr_('VALIDATION', 'ID agenda dan siklus pemberitahuan valid wajib disertakan.');
  var agenda = dbFindOne('Sheet_EditorialHistory', { id: agendaId });
  if (!agenda || String(agenda[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() !== 'AGENDA') return apiErr_('NOT_FOUND', 'Agenda tidak ditemukan.');
  var tenantGuard = assertPublicEditorialTenant_(session, null, agenda[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) return tenantGuard;
  return withScriptLock_(function() {
    var config = getAgendaRegistrationSettings_(agendaId);
    if (!config.ok) return config.error;
    if (cycle !== config.settings.notice_cycle) return apiErr_('STALE_NOTICE_CYCLE', 'Agenda berubah lagi. Muat ulang daftar dan siapkan pemberitahuan terbaru.');
    if (config.settings.notice_completed_at) return apiOk_({ agenda_id: agendaId, notice_cycle: cycle, already_completed: true, message: 'Pemberitahuan untuk siklus ini sudah dicatat sebelumnya.' });
    if (!config.settings.event_change_note) return apiErr_('VALIDATION', 'Catatan perubahan agenda belum tersedia.');
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var values = { notice_completed_at: now, notice_completed_by: session.username, updated_by: session.username, updated_at: now };
    dbUpdate('Sheet_Agenda_Registration', COL_AGENDA_REGISTRATION.AGENDA_ID, agendaId, values);
    logAudit(session.userId, tenantGuard.wilayah_id, 'COMPLETE_AGENDA_CHANGE_NOTICE', 'AgendaRegistration', agendaId, { notice_cycle: cycle });
    return apiOk_({ agenda_id: agendaId, notice_cycle: cycle, completed_at: now, message: 'Serah-terima pemberitahuan peserta dicatat untuk siklus perubahan ini.' });
  }, 10000);
}

function handleGetKasTransparency_(wilayahParam) {
  var targetWilayah = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : 'DPP_PUSAT';
  if (!targetWilayah) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var kasPublicConfig = getPublicPortalConfig_(targetWilayah);
  if (kasPublicConfig.site_status !== 'ACTIVE') return apiErr_('PUBLIC_SITE_UNAVAILABLE', 'Situs wilayah sedang tidak melayani permintaan publik.');
  if (!kasPublicConfig.show_transparansi) return apiErr_('FEATURE_DISABLED', 'Transparansi kas sedang tidak tersedia.');
  var raw = dbFind('Sheet_Keuangan', { wilayah_id: targetWilayah });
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

    if (targetWilayah === wId) {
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
  var roleGuard = assertRouterRoles_(session, ['superadmin', 'ketua', 'bendahara', 'pembina', 'pengawas']);
  if (!roleGuard.ok) return roleGuard;
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_Causes', filter);
  return apiOk_({ list: raw.map(mapCauseRow_) });
}

function assertPublicEditorialRole_(session) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  if (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() !== 'humas') {
    return apiErr_('FORBIDDEN_ROLE', 'Ruang Publikasi hanya tersedia bagi Ketua Divisi Humas.');
  }
  return { ok: true };
}

function assertPublicEditorialTenant_(session, requestedWilayahId, recordWilayahId, allowAll) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var sessionWilayah = String(session.wilayahId || 'DPP_PUSAT');
  var targetWilayah = String(requestedWilayahId || sessionWilayah);

  if (recordWilayahId !== undefined && recordWilayahId !== null) {
    var recordTenant = String(recordWilayahId || 'DPP_PUSAT');
    if (session.role !== 'superadmin' && recordTenant !== sessionWilayah) {
      return apiErr_('FORBIDDEN_TENANT', 'Konten berada di luar wilayah kerja Anda.');
    }
    return { ok: true, wilayah_id: recordTenant };
  }

  if (session.role !== 'superadmin' && targetWilayah !== sessionWilayah) {
    return apiErr_('FORBIDDEN_TENANT', 'Editor hanya dapat membuka konten wilayah tugasnya.');
  }
  if (allowAll && session.role === 'superadmin' && targetWilayah === 'ALL') {
    return { ok: true, wilayah_id: 'ALL' };
  }
  return assertAuthorizedWriteWilayah_(session, targetWilayah);
}

function getPublicEditorialForSession_(session, contentId) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return { ok: false, error: roleGuard };
  var id = String(contentId || '').trim();
  if (!id) return { ok: false, error: apiErr_('VALIDATION', 'ID konten wajib disertakan.') };
  var content = dbFindOne('Sheet_EditorialHistory', { id: id });
  if (!content) return { ok: false, error: apiErr_('NOT_FOUND', 'Konten publik tidak ditemukan.') };
  var tenantGuard = assertPublicEditorialTenant_(session, null, content[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
  if (!tenantGuard.ok) {
    if (tenantGuard.code === 'FORBIDDEN_TENANT') return { ok: false, error: apiErr_('NOT_FOUND', 'Konten publik tidak ditemukan.') };
    return { ok: false, error: tenantGuard };
  }
  return { ok: true, content: content, wilayah_id: tenantGuard.wilayah_id };
}

function handleGetPublicContentList_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;

  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertPublicEditorialTenant_(session, reqWilayah, null, true);
  if (!wilGuard.ok) return wilGuard;
  var targetWilayah = wilGuard.wilayah_id;
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_EditorialHistory', filter);
  if (session.role !== 'superadmin') {
    raw = raw.filter(function(row) {
      return ['WARTA', 'AGENDA'].indexOf(String(row[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase()) !== -1;
    });
  }
  var scheduleMap = targetWilayah === 'ALL' ? getEditorialScheduleMap_() : getEditorialScheduleMap_(targetWilayah);
  var list = sortPublishedEditorialRows_(raw, false).map(function(row) {
  var dto = mapPublicContentRow_(row, scheduleMap);
    var editorialSchedule = scheduleMap[String(row[COL_EDITORIAL_HISTORY.ID] || '')];
    if (editorialSchedule && !editorialSchedule.ambiguous && editorialSchedule.review_at) {
      var reviewOwner = String(editorialSchedule.review_owner || '');
      var ownerUser = reviewOwner ? dbFindOne('Sheet_Users', { username: reviewOwner, wilayah_id: row[COL_EDITORIAL_HISTORY.WILAYAH_ID] }) : null;
      var ownerActive = !!(ownerUser && isTrueFlag_(ownerUser[COL_USERS.IS_ACTIVE]));
      var reviewDue = new Date(editorialSchedule.review_at).getTime() <= Date.now();
      var isEditorialManager = session.role === 'superadmin' || session.role === 'sekretaris' || (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas');
      dto.review_at = editorialSchedule.review_at;
      dto.review_cycle = editorialSchedule.review_cycle || 1;
      dto.review_owner = reviewOwner;
      dto.review_due = reviewDue;
      dto.review_task_for_you = reviewDue && (reviewOwner === String(session.username || '') || session.role === 'superadmin' || (!ownerActive && isEditorialManager));
      dto.review_handoff_needed = reviewDue && !ownerActive;
    }
    if (String(row[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA') {
      var registration = getAgendaRegistrationSettings_(row[COL_EDITORIAL_HISTORY.ID]);
      if (registration.ok) dto.registration_settings = registration.settings;
    }
    if (session.role === 'superadmin' && targetWilayah === 'DPP_PUSAT') {
      try {
        dto.distribution_targets = (dbFind('Sheet_EditorialDistribution', { content_id: row[COL_EDITORIAL_HISTORY.ID] }) || []).map(editorialDistributionDto_);
      } catch (_distributionError) { dto.distribution_targets = []; }
    }
    return dto;
  });
  if (targetWilayah !== 'DPP_PUSAT' && targetWilayah !== 'ALL') {
    var sharedDtos = getDistributedEditorialDtosForTarget_(targetWilayah);
    sharedDtos = sharedDtos.filter(function(dto) {
      return ['WARTA', 'AGENDA'].indexOf(String(dto.kategori || '').toUpperCase()) !== -1;
    });
    list = list.concat(sharedDtos);
  }
  return apiOk_({ list: list });
}

function handleAcknowledgeEditorialReview_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var contentId = String(payload && payload.content_id || '').trim();
  if (!contentId) return apiErr_('VALIDATION', 'ID konten wajib disertakan.');
  var contentAccess = getPublicEditorialForSession_(session, contentId);
  if (!contentAccess.ok) return contentAccess.error;
  var content = contentAccess.content;
  var tenantGuard = { ok: true, wilayah_id: contentAccess.wilayah_id };
  return withScriptLock_(function() {
    var schedules = dbFind('Sheet_EditorialSchedule', { content_id: contentId });
    if (schedules.length !== 1) return apiErr_(schedules.length ? 'DATA_INTEGRITY' : 'NOT_FOUND', schedules.length ? 'Jadwal tinjau ganda ditemukan.' : 'Jadwal tinjau belum diatur.');
    var row = schedules[0];
    var reviewAt = String(row[COL_EDITORIAL_SCHEDULE.REVIEW_AT] || '');
    if (!reviewAt || new Date(reviewAt).getTime() > Date.now()) return apiErr_('REVIEW_NOT_DUE', 'Konten belum masuk waktu tinjau.');
    var owner = String(row[COL_EDITORIAL_SCHEDULE.REVIEW_OWNER] || '');
    var ownerUser = owner ? dbFindOne('Sheet_Users', { username: owner, wilayah_id: content[COL_EDITORIAL_HISTORY.WILAYAH_ID] }) : null;
    var ownerActive = !!(ownerUser && isTrueFlag_(ownerUser[COL_USERS.IS_ACTIVE]));
    var isEditorialManager = session.role === 'superadmin' || session.role === 'sekretaris' || (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas');
    if (ownerActive && owner !== String(session.username || '') && session.role !== 'superadmin') return apiErr_('FORBIDDEN_REVIEW_OWNER', 'Pengingat ini ditugaskan kepada pengurus lain yang masih aktif.');
    if (!ownerActive && !isEditorialManager) return apiErr_('FORBIDDEN_ROLE', 'Tinjauan perlu dialihkan ke pengurus publikasi aktif.');
    var nextReview = parseEditorialDateTime_(payload.next_review_at || '');
    if (!nextReview.ok) return apiErr_('VALIDATION', nextReview.error);
    if (nextReview.date && nextReview.date.getTime() <= Date.now()) return apiErr_('VALIDATION', 'Jadwal tinjau berikutnya harus berada di masa depan.');
    var cycle = (Number(row[COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 1) + 1;
    var values = { review_at: nextReview.date ? nextReview.date.toISOString() : '', review_owner: nextReview.date ? session.username : '', review_cycle: nextReview.date ? cycle : 0, updated_by: session.username, updated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss') };
    dbUpdate('Sheet_EditorialSchedule', COL_EDITORIAL_SCHEDULE.CONTENT_ID, contentId, values);
    logAudit(session.userId, tenantGuard.wilayah_id, 'ACKNOWLEDGE_EDITORIAL_REVIEW', 'EditorialCMS', contentId, { prior_cycle: Number(row[COL_EDITORIAL_SCHEDULE.REVIEW_CYCLE]) || 1, next_review_at: values.review_at, next_owner: values.review_owner });
    return apiOk_({ content_id: contentId, review_at: values.review_at, review_cycle: values.review_cycle, message: values.review_at ? 'Tinjauan dicatat; pengingat berikutnya dijadwalkan.' : 'Tinjauan selesai dan pengingat berikutnya dihentikan.' });
  }, 10000);
}

function handlePreviewLegacyPublicContentMigration_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;
  var targetWilayah = String(payload && payload.wilayah_id || 'DPP_PUSAT').trim();
  var tenant = dbFindOne('Sheet_Wilayah', { id: targetWilayah });
  if (!tenant || !isTrueFlag_(tenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('VALIDATION', 'Wilayah tujuan tidak terdaftar atau tidak aktif.');
  var records = payload && payload.records;
  if (!Array.isArray(records) || !records.length || records.length > 200) return apiErr_('VALIDATION', 'Pratinjau memerlukan 1–200 rekaman sintetis atau hasil ekspor yang sudah diizinkan.');
  var seenSourceIds = Object.create(null);
  var seenSlugs = Object.create(null);
  var preview = [];
  var readyCount = 0;
  records.forEach(function(source, index) {
    var issues = [];
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      preview.push({ source_index: index + 1, ready: false, issues: ['Baris bukan objek konten.'] });
      return;
    }
    var sourceId = String(source.id || source.content_id || source.post_id || '').trim().substring(0, 120);
    var title = String(source.judul || source.title || source.name || '').trim();
    var content = String(source.konten || source.content || source.body || source.isi || source.description || '').trim();
    var rawCategory = String(source.kategori || source.category || source.type || '').trim().toUpperCase();
    var category = /AGENDA|EVENT|KEGIATAN/.test(rawCategory) ? 'AGENDA' : (/WARTA|NEWS|BERITA|ARTICLE/.test(rawCategory) ? 'WARTA' : '');
    var rawStatus = String(source.status || source.state || '').trim().toUpperCase();
    var status = /^(PUBLISHED|PUBLISH|PUBLISHED_PUBLIC|TERBIT|AKTIF)$/.test(rawStatus) ? 'PUBLISHED' : (/^(UNPUBLISHED|WITHDRAWN|DITARIK|NONAKTIF)$/.test(rawStatus) ? 'UNPUBLISHED' : (/^(DRAFT|DRAF|PENDING)$/.test(rawStatus) ? 'DRAFT' : 'DRAFT'));
    var knownStatus = /^(PUBLISHED|PUBLISH|PUBLISHED_PUBLIC|TERBIT|AKTIF|UNPUBLISHED|WITHDRAWN|DITARIK|NONAKTIF|DRAFT|DRAF|PENDING)$/.test(rawStatus);
    if (!title || title.length > 180) issues.push('Judul kosong atau lebih dari 180 karakter.');
    if (!content || content.length > 20000) issues.push('Isi kosong atau lebih dari 20.000 karakter.');
    if (!category) issues.push('Kategori lama belum dipetakan ke WARTA/AGENDA; tahan untuk peninjauan.');
    if (!rawStatus) issues.push('Status lama kosong; dipetakan sebagai DRAFT untuk ditinjau.');
    else if (!knownStatus) issues.push('Status lama tidak dikenali; dipetakan sebagai DRAFT untuk ditinjau.');
    if (sourceId && seenSourceIds[sourceId]) issues.push('ID sumber ganda dalam masukan.');
    if (sourceId) seenSourceIds[sourceId] = true;
    var slugBase = slugify_(String(source.slug || source.permalink || title || 'konten-lama')) || ('konten-' + String(index + 1));
    var slug = slugBase;
    var slugSuffix = 0;
    var slugConflict = false;
    while (seenSlugs[slug] || dbFindOne('Sheet_EditorialHistory', { slug: slug, wilayah_id: targetWilayah })) {
      slugSuffix++;
      slug = slugBase + '-legacy-' + String(index + 1) + (slugSuffix > 1 ? '-' + slugSuffix : '');
      slugConflict = true;
    }
    if (slugConflict) issues.push('Slug sudah digunakan atau ganda dan diberi sufiks pratinjau.');
    seenSlugs[slug] = true;
    var publishRaw = source.publish_at || source.publishAt || '';
    var expireRaw = source.expire_at || source.expireAt || '';
    var publish = parseEditorialDateTime_(publishRaw), expire = parseEditorialDateTime_(expireRaw);
    if (!publish.ok || !expire.ok || (publish.date && expire.date && publish.date.getTime() >= expire.date.getTime())) issues.push('Jendela publikasi tidak valid; jadwal harus diperiksa.');
    var sourceTenant = String(source.wilayah_id || source.tenant_id || source.tenantId || '').trim();
    if (!sourceTenant) issues.push('ID tenant sumber kosong; karantina untuk pencocokan asal dan kepemilikan sebelum migrasi.');
    else if (sourceTenant !== targetWilayah) issues.push('Tenant sumber berbeda dari tujuan pratinjau; karantina untuk pencocokan asal dan kepemilikan.');
    var mapped = {
      wilayah_id: targetWilayah,
      kategori: category,
      judul: title.substring(0, 180),
      konten: content.substring(0, 20000),
      status: status,
      slug: slug,
      publish_at: publish.ok && publish.date ? publish.date.toISOString() : '',
      expire_at: expire.ok && expire.date ? expire.date.toISOString() : '',
      timezone: 'Asia/Jakarta'
    };
    var ready = issues.length === 0;
    if (ready) readyCount++;
    preview.push({ source_index: index + 1, source_id: sourceId, ready: ready, issues: issues, mapped: mapped });
  });
  return apiOk_({ wilayah_id: targetWilayah, source_count: records.length, ready_count: readyCount, review_count: records.length - readyCount, preview: preview, writes_performed: 0, message: 'Pratinjau selesai. Tidak ada data yang ditulis.' });
}

function getEditorialDistributionRowsForContent_(contentId) {
  try { return dbFind('Sheet_EditorialDistribution', { content_id: contentId }) || []; } catch (_distributionReadError) { return []; }
}

function withdrawEditorialDistributionsForContent_(contentId, session, reason) {
  var rows = getEditorialDistributionRowsForContent_(contentId);
  var active = rows.filter(function(row) { return String(row[COL_EDITORIAL_DISTRIBUTION.STATUS] || '').toUpperCase() === 'ACTIVE'; });
  if (!active.length) return { ok: true, withdrawn: 0 };
  var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var actor = String(session && (session.fullname || session.username || session.userId) || 'SYSTEM');
  var completed = [];
  try {
    active.forEach(function(row) {
      dbUpdate('Sheet_EditorialDistribution', COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID, row[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID], {
        status: 'WITHDRAWN', withdrawn_by: actor, withdrawn_at: now, reason: String(reason || 'Sumber konten tidak lagi terbit').substring(0, 240), updated_at: now
      });
      completed.push(String(row[COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID] || ''));
    });
    return { ok: true, withdrawn: completed.length };
  } catch (withdrawError) {
    Logger.log('Editorial distribution withdrawal failed: ' + withdrawError.message);
    return { ok: false, withdrawn: completed.length, targets: completed, error: apiErr_('PARTIAL_WRITE', 'Sebagian distribusi berhasil ditarik. Ulangi perubahan konten untuk menyelesaikan penarikan.') };
  }
}

function validateDppDistributableContent_(contentId) {
  var content = dbFindOne('Sheet_EditorialHistory', { id: contentId });
  if (!content) return { ok: false, error: apiErr_('NOT_FOUND', 'Konten sumber tidak ditemukan.') };
  if (String(content[COL_EDITORIAL_HISTORY.WILAYAH_ID] || '') !== 'DPP_PUSAT') return { ok: false, error: apiErr_('FORBIDDEN_TENANT', 'Distribusi nasional hanya dapat memakai konten milik DPP Pusat.') };
  if (['WARTA', 'AGENDA'].indexOf(String(content[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase()) === -1) return { ok: false, error: apiErr_('FORBIDDEN_ROLE', 'Kategori konten ini tidak dapat didistribusikan ke situs wilayah.') };
  var scheduleMap = getEditorialScheduleMap_('DPP_PUSAT');
  if (!isPublicPublishedRow_(content, scheduleMap)) return { ok: false, error: apiErr_('VALIDATION', 'Konten harus berstatus publik dan berada dalam jendela publikasi aktif sebelum dapat dibagikan.') };
  return { ok: true, content: content };
}

function handleGetPublicContentDistribution_(session, payload) {
  if (!session || !session.valid || String(session.role || '') !== 'superadmin') return apiErr_('FORBIDDEN_ROLE', 'Pengelolaan distribusi konten hanya tersedia bagi Superadmin DPP.');
  var contentId = String(payload && payload.content_id || '').trim();
  if (!contentId) return apiErr_('VALIDATION', 'ID konten sumber wajib disertakan.');
  var check = validateDppDistributableContent_(contentId);
  if (!check.ok) return check.error;
  return apiOk_({ content_id: contentId, source_wilayah_id: 'DPP_PUSAT', distributions: getEditorialDistributionRowsForContent_(contentId).map(editorialDistributionDto_) });
}

function handleUpdatePublicContentDistribution_(session, payload) {
  if (!session || !session.valid || String(session.role || '') !== 'superadmin') return apiErr_('FORBIDDEN_ROLE', 'Pengelolaan distribusi konten hanya tersedia bagi Superadmin DPP.');
  var contentId = String(payload && payload.content_id || '').trim();
  var reason = String(payload && payload.reason || '').trim();
  var rawTargets = payload && payload.target_ids;
  if (!contentId || !Array.isArray(rawTargets) || rawTargets.length > 50 || reason.length < 8 || reason.length > 240) return apiErr_('VALIDATION', 'ID konten, daftar wilayah (maks. 50), dan alasan 8–240 karakter wajib disertakan.');
  var check = validateDppDistributableContent_(contentId);
  if (!check.ok) return check.error;
  var targets = [];
  for (var targetIndex = 0; targetIndex < rawTargets.length; targetIndex++) {
    var targetId = String(rawTargets[targetIndex] || '').trim();
    if (!targetId || targetId === 'DPP_PUSAT' || targets.indexOf(targetId) !== -1) return apiErr_('VALIDATION', 'Wilayah tujuan tidak valid, ganda, atau menunjuk kembali ke DPP.');
    var tenant = dbFindOne('Sheet_Wilayah', { id: targetId });
    if (!tenant || !isTrueFlag_(tenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('VALIDATION', 'Wilayah tujuan tidak terdaftar atau tidak aktif: ' + targetId);
    targets.push(targetId);
  }
  return withScriptLock_(function() {
    var lockedCheck = validateDppDistributableContent_(contentId);
    if (!lockedCheck.ok) return lockedCheck.error;
    var existing = getEditorialDistributionRowsForContent_(contentId);
    var byTarget = Object.create(null);
    for (var i = 0; i < existing.length; i++) {
      var existingTarget = String(existing[i][COL_EDITORIAL_DISTRIBUTION.TARGET_WILAYAH_ID] || '');
      if (!existingTarget || byTarget[existingTarget]) return apiErr_('DATA_INTEGRITY', 'Distribusi ganda ditemukan. Tidak ada perubahan yang diterapkan.');
      byTarget[existingTarget] = existing[i];
    }
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var actor = String(session.fullname || session.username || session.userId || 'Superadmin');
    var changedTargets = [];
    try {
      Object.keys(byTarget).forEach(function(targetId) {
        if (targets.indexOf(targetId) !== -1) return;
        var oldRow = byTarget[targetId];
        if (String(oldRow[COL_EDITORIAL_DISTRIBUTION.STATUS] || '').toUpperCase() !== 'ACTIVE') return;
        dbUpdate('Sheet_EditorialDistribution', COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID, oldRow[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID], {
          status: 'WITHDRAWN', withdrawn_by: actor, withdrawn_at: now, reason: reason, updated_at: now
        });
        changedTargets.push(targetId);
      });
      targets.forEach(function(targetId) {
        var oldRow = byTarget[targetId];
        if (oldRow) {
          dbUpdate('Sheet_EditorialDistribution', COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID, oldRow[COL_EDITORIAL_DISTRIBUTION.DISTRIBUTION_ID], {
            status: 'ACTIVE', approved_by: actor, approved_at: now, withdrawn_by: '', withdrawn_at: '', reason: reason, updated_at: now
          });
          changedTargets.push(targetId);
        } else {
          var distributionId = 'ECD-' + Utilities.getUuid().replace(/-/g, '').substring(0, 18).toUpperCase();
          dbInsert('Sheet_EditorialDistribution', [distributionId, contentId, 'DPP_PUSAT', targetId, 'ACTIVE', actor, now, '', '', reason, now]);
          changedTargets.push(targetId);
        }
      });
      logAudit(session.userId, 'DPP_PUSAT', 'UPDATE_PUBLIC_CONTENT_DISTRIBUTION', 'EditorialDistribution', contentId, { target_ids: targets, reason: reason });
    } catch (distributionWriteError) {
      Logger.log('Editorial distribution update failed: ' + distributionWriteError.message);
      return apiErr_('PARTIAL_WRITE', 'Distribusi mungkin tersimpan sebagian pada wilayah: ' + changedTargets.join(', ') + '. Ulangi simpan dengan daftar tujuan final untuk menyelaraskan data. Periksa struktur Sheet_EditorialDistribution jika berulang.');
    }
    return apiOk_({ content_id: contentId, source_wilayah_id: 'DPP_PUSAT', distributions: getEditorialDistributionRowsForContent_(contentId).map(editorialDistributionDto_), message: 'Distribusi wilayah diperbarui. Situs tujuan membaca versi sumber DPP dan penarikan berlaku pada pemuatan berikutnya.' });
  }, 10000);
}

function appendEditorialRevision_(row, session, reason) {
  if (!row) return null;
  var prior = dbFind('Sheet_EditorialRevisions', { content_id: row[COL_EDITORIAL_HISTORY.ID] });
  var revisionNo = 1;
  var schedule = dbFindOne('Sheet_EditorialSchedule', { content_id: row[COL_EDITORIAL_HISTORY.ID] });
  for (var i = 0; i < prior.length; i++) {
    revisionNo = Math.max(revisionNo, (Number(prior[i][COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0) + 1);
  }
  var revisionId = 'EDR-' + Utilities.getUuid().replace(/-/g, '').substring(0, 18).toUpperCase();
  dbInsert('Sheet_EditorialRevisions', [
    revisionId,
    row[COL_EDITORIAL_HISTORY.ID],
    row[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT',
    revisionNo,
    row[COL_EDITORIAL_HISTORY.KATEGORI] || 'WARTA',
    row[COL_EDITORIAL_HISTORY.JUDUL] || '',
    row[COL_EDITORIAL_HISTORY.KONTEN] || '',
    row[COL_EDITORIAL_HISTORY.AUTHOR] || '',
    row[COL_EDITORIAL_HISTORY.UPDATED_AT] || '',
    row[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED',
    row[COL_EDITORIAL_HISTORY.SLUG] || '',
    session && session.username || 'SYSTEM',
    String(reason || 'Sebelum perubahan konten').trim().substring(0, 240),
    schedule ? schedule[COL_EDITORIAL_SCHEDULE.PUBLISH_AT] || '' : '',
    schedule ? schedule[COL_EDITORIAL_SCHEDULE.EXPIRE_AT] || '' : '',
    schedule ? schedule[COL_EDITORIAL_SCHEDULE.TIMEZONE] || 'Asia/Jakarta' : 'Asia/Jakarta'
  ]);
  return revisionId;
}

function mapEditorialRevisionRow_(row) {
  return {
    revision_id: row[COL_EDITORIAL_REVISIONS.REVISION_ID],
    content_id: row[COL_EDITORIAL_REVISIONS.CONTENT_ID],
    wilayah_id: row[COL_EDITORIAL_REVISIONS.WILAYAH_ID],
    revision_no: Number(row[COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0,
    kategori: row[COL_EDITORIAL_REVISIONS.KATEGORI],
    judul: row[COL_EDITORIAL_REVISIONS.JUDUL],
    konten: row[COL_EDITORIAL_REVISIONS.KONTEN],
    author: row[COL_EDITORIAL_REVISIONS.AUTHOR],
    updated_at: row[COL_EDITORIAL_REVISIONS.UPDATED_AT],
    status: row[COL_EDITORIAL_REVISIONS.STATUS],
    slug: row[COL_EDITORIAL_REVISIONS.SLUG],
    changed_by: row[COL_EDITORIAL_REVISIONS.CHANGED_BY],
    change_reason: row[COL_EDITORIAL_REVISIONS.CHANGE_REASON],
    publish_at: row[COL_EDITORIAL_REVISIONS.PUBLISH_AT] || '',
    expire_at: row[COL_EDITORIAL_REVISIONS.EXPIRE_AT] || '',
    timezone: row[COL_EDITORIAL_REVISIONS.TIMEZONE] || 'Asia/Jakarta'
  };
}

function handleGetPublicContentRevisions_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var id = payload && payload.id;
  if (!id) return apiErr_('VALIDATION', 'ID konten wajib disertakan.');
  var contentAccess = getPublicEditorialForSession_(session, id);
  if (!contentAccess.ok) return contentAccess.error;
  var content = contentAccess.content;
  if (session.role !== 'superadmin' && ['WARTA', 'AGENDA'].indexOf(String(content[COL_EDITORIAL_HISTORY.KATEGORI] || '').trim().toUpperCase()) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Riwayat kategori konten ini hanya dapat dibuka Superadmin.');
  }
  var rows = dbFind('Sheet_EditorialRevisions', { content_id: id, wilayah_id: contentAccess.wilayah_id });
  if (session.role !== 'superadmin') {
    rows = rows.filter(function(row) {
      return ['WARTA', 'AGENDA'].indexOf(String(row[COL_EDITORIAL_REVISIONS.KATEGORI] || '').trim().toUpperCase()) !== -1;
    });
  }
  rows.sort(function(a, b) { return (Number(b[COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0) - (Number(a[COL_EDITORIAL_REVISIONS.REVISION_NO]) || 0); });
  return apiOk_({ content_id: id, current: mapPublicContentRow_(content), revisions: rows.map(mapEditorialRevisionRow_) });
}

function handleRestorePublicContentRevision_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;
  var revisionId = payload && payload.revision_id;
  if (!revisionId) return apiErr_('VALIDATION', 'ID revisi wajib disertakan.');
  var reason = String(payload && payload.reason || '').trim();
  if (reason.length < 8 || reason.length > 240) return apiErr_('VALIDATION', 'Alasan pemulihan wajib 8–240 karakter.');

  return withScriptLock_(function() {
    var revision = dbFindOne('Sheet_EditorialRevisions', { revision_id: revisionId });
    if (!revision) return apiErr_('NOT_FOUND', 'Revisi konten tidak ditemukan.');
    var existingAccess = getPublicEditorialForSession_(session, revision[COL_EDITORIAL_REVISIONS.CONTENT_ID]);
    if (!existingAccess.ok) return apiErr_('NOT_FOUND', 'Revisi konten tidak ditemukan.');
    var existing = existingAccess.content;
    if (String(revision[COL_EDITORIAL_REVISIONS.WILAYAH_ID]) !== String(existing[COL_EDITORIAL_HISTORY.WILAYAH_ID])) {
      return apiErr_('NOT_FOUND', 'Revisi konten tidak ditemukan.');
    }
    var title = String(revision[COL_EDITORIAL_REVISIONS.JUDUL] || '').trim();
    var content = String(revision[COL_EDITORIAL_REVISIONS.KONTEN] || '').trim();
    var category = String(revision[COL_EDITORIAL_REVISIONS.KATEGORI] || 'WARTA').toUpperCase();
    var checked = validateEditorialPayload_(session, { kategori: category, judul: title, konten: content, status: 'DRAFT' }, existing[COL_EDITORIAL_HISTORY.KATEGORI]);
    if (!checked.ok) return checked;
    var schedulePayload = {
      publish_at: revision[COL_EDITORIAL_REVISIONS.PUBLISH_AT] || '',
      expire_at: revision[COL_EDITORIAL_REVISIONS.EXPIRE_AT] || '',
      timezone: revision[COL_EDITORIAL_REVISIONS.TIMEZONE] || 'Asia/Jakarta'
    };
    var scheduleCheck = validateEditorialSchedulePayload_(schedulePayload);
    if (!scheduleCheck.ok) return scheduleCheck;
    var scheduleStorageCheck = validateEditorialScheduleStorage_(existing[COL_EDITORIAL_HISTORY.ID], schedulePayload);
    if (!scheduleStorageCheck.ok) return scheduleStorageCheck;
    var slugResult = ensureUniqueContentSlug_(slugify_(revision[COL_EDITORIAL_REVISIONS.SLUG] || title), existing[COL_EDITORIAL_HISTORY.ID], existingAccess.wilayah_id, false);
    if (!slugResult.ok) return slugResult.error;

    appendEditorialRevision_(existing, session, 'Sebelum pemulihan revisi ' + revision[COL_EDITORIAL_REVISIONS.REVISION_NO] + ': ' + reason);
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var updateMap = {};
    updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = category;
    updateMap[COL_EDITORIAL_HISTORY.JUDUL] = title;
    updateMap[COL_EDITORIAL_HISTORY.KONTEN] = content;
    updateMap[COL_EDITORIAL_HISTORY.STATUS] = 'DRAFT';
    updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugResult.slug;
    updateMap[COL_EDITORIAL_HISTORY.AUTHOR] = session.username;
    updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, existing[COL_EDITORIAL_HISTORY.ID], updateMap);
    var distributionWithdrawal = withdrawEditorialDistributionsForContent_(existing[COL_EDITORIAL_HISTORY.ID], session, 'Revisi dipulihkan sebagai draf');
    if (!distributionWithdrawal.ok) return distributionWithdrawal.error;
    var scheduleResult = upsertEditorialSchedule_(existing[COL_EDITORIAL_HISTORY.ID], existingAccess.wilayah_id, schedulePayload, session);
    if (!scheduleResult.ok) return scheduleResult;
    var saved = dbFindOne('Sheet_EditorialHistory', { id: existing[COL_EDITORIAL_HISTORY.ID] });
    logAudit(session.userId, existingAccess.wilayah_id, 'RESTORE_PUBLIC_CONTENT_REVISION', 'EditorialCMS', saved[COL_EDITORIAL_HISTORY.ID], {
      revision_id: revisionId,
      revision_no: revision[COL_EDITORIAL_REVISIONS.REVISION_NO],
      reason: reason,
      status_after_restore: 'DRAFT'
    });
    return apiOk_({ content: mapPublicContentRow_(saved), revision_id: revisionId, message: 'Revisi dipulihkan sebagai draf untuk ditinjau sebelum terbit.' });
  }, 10000);
}

function ensureUniqueContentSlug_(candidateSlug, currentId, wilayahId, isExplicitSlug) {
  var existingBySlug = dbFind('Sheet_EditorialHistory', { slug: candidateSlug, wilayah_id: wilayahId });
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

function validateEditorialPayload_(session, payload, existingCategory) {
  var category = String((payload && payload.kategori) || existingCategory || 'WARTA').trim().toUpperCase();
  var title = payload && payload.judul !== undefined ? String(payload.judul).trim() : '';
  var content = payload && payload.konten !== undefined ? String(payload.konten).trim() : '';
  if (session.role !== 'superadmin' && ['WARTA', 'AGENDA'].indexOf(category) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Editor wilayah hanya dapat mengelola berita dan agenda rutin. Materi lain perlu ditangani melalui proses penelaahan khusus.');
  }
  if (payload && payload.judul !== undefined && (!title || title.length > 180)) {
    return apiErr_('VALIDATION', 'Judul wajib diisi dan maksimal 180 karakter.');
  }
  if (payload && payload.konten !== undefined && content.length > 20000) {
    return apiErr_('VALIDATION', 'Isi konten maksimal 20.000 karakter.');
  }
  if (payload && payload.status !== undefined && ['DRAFT', 'PUBLISHED', 'UNPUBLISHED'].indexOf(String(payload.status).trim().toUpperCase()) === -1) {
    return apiErr_('VALIDATION', 'Status publikasi tidak dikenal.');
  }
  var scheduleCheck = validateEditorialSchedulePayload_(payload);
  if (!scheduleCheck.ok) return scheduleCheck;
  if (payload && payload.change_reason !== undefined && String(payload.change_reason).trim().length > 240) return apiErr_('VALIDATION', 'Catatan perubahan maksimal 240 karakter.');
  return { ok: true };
}

function handleSavePublicContent_(session, payload) {
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;

  if (!payload || !String(payload.wilayah_id || '').trim()) return apiErr_('VALIDATION', 'Unit wilayah konten wajib dipilih sebelum disimpan atau diterbitkan.');

  var wilGuard = assertPublicEditorialTenant_(session, payload && payload.wilayah_id, null, false);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var contentGuard = validateEditorialPayload_(session, payload, 'WARTA');
  if (!contentGuard.ok) return contentGuard;
  if (!String(payload && payload.judul || '').trim() || !String(payload && payload.konten || '').trim()) {
    return apiErr_('VALIDATION', 'Judul dan isi konten wajib diisi.');
  }

  return withScriptLock_(function() {
    var id = (payload && payload.id) || ('CMS-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 4).toUpperCase());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var statusVal = (payload && payload.status) ? String(payload.status).toUpperCase() : 'PUBLISHED';
    if (statusVal !== 'UNPUBLISHED' && statusVal !== 'DRAFT') statusVal = 'PUBLISHED';
    var judulVal = (payload && payload.judul) || 'Maklumat Resmi APII';
    var hasExplicitSlug = Boolean(payload && payload.slug);
    var rawSlug = hasExplicitSlug ? slugify_(payload.slug) : slugify_(judulVal);
    var slugCheck = ensureUniqueContentSlug_(rawSlug, id, wilayahId, hasExplicitSlug);
    if (!slugCheck.ok) return slugCheck.error;
    var slugVal = slugCheck.slug;

    var existing = dbFindOne('Sheet_EditorialHistory', { id: id });
    if (existing) {
      var existingAccess = getPublicEditorialForSession_(session, id);
      if (!existingAccess.ok) return existingAccess.error;
      existing = existingAccess.content;
      if (String(existing[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT') !== String(wilayahId)) {
        return apiErr_('FORBIDDEN_TENANT', 'Konten yang sudah ada tidak dapat dipindahkan wilayah melalui penyimpanan biasa.');
      }
      var scheduleStorageCheck = validateEditorialScheduleStorage_(id, payload);
      if (!scheduleStorageCheck.ok) return scheduleStorageCheck;

      var updateMap = {};
      appendEditorialRevision_(existing, session, payload.change_reason || 'Pembaruan konten');
      if (payload.kategori !== undefined) updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = payload.kategori;
      if (payload.judul !== undefined) updateMap[COL_EDITORIAL_HISTORY.JUDUL] = payload.judul;
      if (payload.konten !== undefined) updateMap[COL_EDITORIAL_HISTORY.KONTEN] = payload.konten;
      if (payload.status !== undefined) updateMap[COL_EDITORIAL_HISTORY.STATUS] = statusVal;
      if (payload.slug !== undefined) updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugVal;
      updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id, updateMap);
      if (String((updateMap[COL_EDITORIAL_HISTORY.STATUS] || existing[COL_EDITORIAL_HISTORY.STATUS]) || '').toUpperCase() !== 'PUBLISHED') {
        var saveDistributionWithdrawal = withdrawEditorialDistributionsForContent_(id, session, 'Sumber konten tidak berstatus terbit');
        if (!saveDistributionWithdrawal.ok) return saveDistributionWithdrawal.error;
      }
      var updateSchedule = upsertEditorialSchedule_(id, wilayahId, payload, session);
      if (!updateSchedule.ok) return updateSchedule;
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
      var createSchedule = upsertEditorialSchedule_(id, wilayahId, payload, session);
      if (!createSchedule.ok) return createSchedule;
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
  var roleGuard = assertPublicEditorialRole_(session);
  if (!roleGuard.ok) return roleGuard;

  var id = payload && payload.id;
  if (!id) {
    return apiErr_('VALIDATION', 'ID konten publik wajib disertakan.');
  }

  return withScriptLock_(function() {
    var existingAccess = getPublicEditorialForSession_(session, id);
    if (!existingAccess.ok) return existingAccess.error;
    var existing = existingAccess.content;
    var targetWilayah = String(existing[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT');
    if (payload.wilayah_id !== undefined && String(payload.wilayah_id) !== targetWilayah) {
      return apiErr_('FORBIDDEN_TENANT', 'Pemindahan konten lintas wilayah memerlukan alur khusus dan tidak dapat dilakukan lewat pembaruan biasa.');
    }
    var contentGuard = validateEditorialPayload_(session, payload, existing[COL_EDITORIAL_HISTORY.KATEGORI]);
    if (!contentGuard.ok) return contentGuard;
    var scheduleStorageCheck = validateEditorialScheduleStorage_(id, payload);
    if (!scheduleStorageCheck.ok) return scheduleStorageCheck;

    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var updateMap = {};
    appendEditorialRevision_(existing, session, payload.change_reason || 'Pembaruan konten');
    if (payload.kategori !== undefined) updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = payload.kategori;
    if (payload.judul !== undefined) updateMap[COL_EDITORIAL_HISTORY.JUDUL] = payload.judul;
    if (payload.konten !== undefined) updateMap[COL_EDITORIAL_HISTORY.KONTEN] = payload.konten;
    if (payload.status !== undefined) {
      var st = String(payload.status).toUpperCase();
      updateMap[COL_EDITORIAL_HISTORY.STATUS] = (st === 'UNPUBLISHED' || st === 'DRAFT') ? st : 'PUBLISHED';
    }
    if (payload.slug !== undefined) {
      var cleanSlug = slugify_(payload.slug);
      var slugCheck = ensureUniqueContentSlug_(cleanSlug, id, targetWilayah, true);
      if (!slugCheck.ok) return slugCheck.error;
      updateMap[COL_EDITORIAL_HISTORY.SLUG] = slugCheck.slug;
    }
    updateMap[COL_EDITORIAL_HISTORY.AUTHOR] = session.username;
    updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;

    dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id, updateMap);
    if (String((updateMap[COL_EDITORIAL_HISTORY.STATUS] || existing[COL_EDITORIAL_HISTORY.STATUS]) || '').toUpperCase() !== 'PUBLISHED') {
      var updateDistributionWithdrawal = withdrawEditorialDistributionsForContent_(id, session, 'Sumber konten tidak berstatus terbit');
      if (!updateDistributionWithdrawal.ok) return updateDistributionWithdrawal.error;
    }
    var scheduleResult = upsertEditorialSchedule_(id, targetWilayah, payload, session);
    if (!scheduleResult.ok) return scheduleResult;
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
    var tenantGuard = assertPublicEditorialTenant_(session, null, existing[COL_EDITORIAL_HISTORY.WILAYAH_ID], false);
    if (!tenantGuard.ok) return tenantGuard;

    var deleteDistributionWithdrawal = withdrawEditorialDistributionsForContent_(id, session, 'Konten sumber dihapus');
    if (!deleteDistributionWithdrawal.ok) return deleteDistributionWithdrawal.error;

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
  var decisions = wilayahDecisionMap_();
  var raw = dbFind('Sheet_Wilayah', { is_active: 'TRUE' }).filter(function(row) {
    var state = decisions[row[COL_WILAYAH.ID]];
    return !state || state.phase === 'LIVE' || state.phase === 'PAUSED';
  });
  var aliases = dbFind('Sheet_Wilayah_Aliases', null) || [];
  return apiOk_({ list: raw.map(function(row) {
    var dto = mapWilayahRow_(row);
    dto.slug_aliases = aliases.filter(function(alias) { return String(alias[COL_WILAYAH_ALIASES.WILAYAH_ID] || '') === String(row[COL_WILAYAH.ID]); }).map(function(alias) { return String(alias[COL_WILAYAH_ALIASES.SLUG] || '').toLowerCase(); });
    return dto;
  }) });
}

function handleRecordVisitor_(payload) {
  var requestedWilayah = payload && payload.wilayah_id ? String(payload.wilayah_id) : 'DPP_PUSAT';
  var wilayahId = resolvePublicWilayahId_(requestedWilayah);
  if (!wilayahId) return apiErr_('NOT_FOUND', 'Situs wilayah tidak ditemukan atau tidak aktif.');
  var rawPage = String((payload && payload.page_viewed) || '/').split('?')[0].replace(/[\u0000-\u001F\u007F]/g, '').substring(0, 120);
  if (rawPage.charAt(0) !== '/' && rawPage.charAt(0) !== '#') rawPage = '/';
  var ua = String((payload && payload.user_agent) || '');
  var agentFamily = /Edg\//i.test(ua) ? 'Edge'
    : /Firefox\//i.test(ua) ? 'Firefox'
      : /(Chrome|CriOS)\//i.test(ua) ? 'Chrome'
        : /(Safari|Mobile)\//i.test(ua) ? 'Safari'
          : 'Lainnya';
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  dbInsert('Sheet_Visitors', [
    'VIS-' + Utilities.getUuid(),
    wilayahId,
    nowStr,
    'anon',
    agentFamily,
    rawPage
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
  var driveState = computeDriveVaultState_(wil, '', session);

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
  var editorialScheduleMap = getEditorialScheduleMap_();
  for (var c = 0; c < cmsRows.length; c++) {
    var cr = cmsRows[c];
    if (String(cr[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA' && isPublicPublishedRow_(cr, editorialScheduleMap)) {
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

    var tenantGuard = assertExistingRecordTenantAccess_(session, recWilayah, 'Rekod eskalasi tidak ditemukan.');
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

    // Role/tenant/division currently live as one mutable tuple on Sheet_Users.
    // Do not let a Superadmin grant or transfer authority through profile CRUD:
    // the approved design requires a separately approved, auditable mandate.
    if (!existing) {
      return apiErr_('MANDATE_APPROVAL_REQUIRED', 'Akun baru dengan jabatan atau wilayah belum dapat dibuat melalui pengelolaan pengguna. Tunggu alur mandat dengan keputusan dan pengesahan resmi.');
    }
    var currentRole = String(existing[COL_USERS.ROLE] || 'anggota_divisi').trim().toLowerCase();
    var currentWilayah = String(existing[COL_USERS.WILAYAH_ID] || 'DPP_PUSAT').trim().toUpperCase();
    var currentDivisi = String(existing[COL_USERS.DIVISI] || '').trim().toLowerCase();
    var requestedRole = payload.role !== undefined ? String(payload.role || '').trim().toLowerCase() : currentRole;
    var requestedWilayah = payload.wilayah_id !== undefined ? String(payload.wilayah_id || '').trim().toUpperCase() : currentWilayah;
    var requestedDivisi = payload.divisi !== undefined ? String(payload.divisi || '').trim().toLowerCase() : currentDivisi;
    if (requestedRole !== currentRole || requestedWilayah !== currentWilayah || requestedDivisi !== currentDivisi) {
      return apiErr_('MANDATE_APPROVAL_REQUIRED', 'Perubahan jabatan, divisi, atau wilayah memerlukan mandat dengan keputusan dan pengesahan resmi. Perubahan kewenangan belum dapat dilakukan dari pengelolaan profil.');
    }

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

function getMandateEvidenceHash_(fileId) {
  var id = String(fileId || '').trim();
  if (!id) return null;
  var vault = dbFindOne('Sheet_Vault_Files', { file_id: id, wilayah_id: 'DPP_PUSAT' });
  if (!vault || String(vault[COL_VAULT_FILES.ACCESS] || '').toUpperCase() !== 'PRIVATE' || (Number(vault[COL_VAULT_FILES.SIZE_BYTES]) || 0) > 5 * 1024 * 1024) return null;
  try {
    var bytes = DriveApp.getFileById(id).getBlob().getBytes();
    return sha256HexBytes_(bytes);
  } catch (err) {
    return null;
  }
}

function mapMandateRow_(row) {
  var user = row ? dbFindOne('Sheet_Users', { user_id: row[COL_MANDATES.USER_ID] }) : null;
  return {
    mandate_id: row[COL_MANDATES.ID],
    user_id: row[COL_MANDATES.USER_ID],
    fullname: user ? (user[COL_USERS.FULLNAME] || user[COL_USERS.USERNAME]) : '',
    username: user ? user[COL_USERS.USERNAME] : '',
    role: row[COL_MANDATES.ROLE],
    wilayah_id: row[COL_MANDATES.WILAYAH_ID],
    divisi: row[COL_MANDATES.DIVISI] || '',
    status: row[COL_MANDATES.STATUS],
    valid_from: row[COL_MANDATES.VALID_FROM] || '',
    valid_until: row[COL_MANDATES.VALID_UNTIL] || '',
    decision_id: row[COL_MANDATES.DECISION_ID],
    proposed_by: row[COL_MANDATES.PROPOSED_BY],
    approved_by: row[COL_MANDATES.APPROVED_BY] || '',
    approved_at: row[COL_MANDATES.APPROVED_AT] || '',
    version: row[COL_MANDATES.VERSION]
  };
}

function handleGetMandates_(session) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  var isManager = session.role === 'superadmin' || (session.wilayahId === 'DPP_PUSAT' && (session.role === 'ketua' || session.role === 'sekretaris'));
  if (!isManager) return apiErr_('FORBIDDEN_ROLE', 'Daftar mandat hanya dapat diakses Superadmin dan pimpinan DPP yang ditunjuk.');
  var rows = dbFind('Sheet_Mandates', null, 1000);
  return apiOk_({ list: rows.map(mapMandateRow_) });
}

function handleProposeMandate_(session, payload) {
  var guard = assertAllowedRoles_(session, ['superadmin']);
  if (!guard.ok) return guard;
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') return apiErr_('FORBIDDEN_TENANT', 'Usulan mandat hanya dapat diajukan dari ruang kerja DPP Pusat.');
  var userId = String(payload && payload.user_id || '').trim();
  var role = String(payload && payload.role || '').trim().toLowerCase();
  var tenantId = String(payload && payload.wilayah_id || '').trim();
  var divisi = String(payload && payload.divisi || '').trim().toLowerCase();
  var validFrom = String(payload && payload.valid_from || '').trim();
  var validUntil = String(payload && payload.valid_until || '').trim();
  var referenceNo = String(payload && payload.reference_no || '').trim();
  var meetingDate = String(payload && payload.meeting_date || '').trim();
  var summary = String(payload && payload.summary || '').trim();
  var evidenceFileId = String(payload && payload.evidence_file_id || '').trim();
  var allowedRoles = ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi', 'anggota_divisi'];
  var allowedDivisions = ['humas', 'litbang', 'sosmed', 'dakwah', 'bisnis', 'hukum', 'umum'];
  if (!userId || allowedRoles.indexOf(role) === -1 || !tenantId || !validFrom || !referenceNo || !meetingDate || !summary || !evidenceFileId) {
    return apiErr_('VALIDATION', 'Orang, jabatan, wilayah, tanggal mulai, nomor keputusan, tanggal rapat, ringkasan, dan bukti privat wajib diisi.');
  }
  var meetingDateValue = parseDateString_(meetingDate);
  if (!meetingDateValue || isNaN(meetingDateValue.getTime()) || referenceNo.length > 120 || summary.length > 1000) return apiErr_('VALIDATION', 'Tanggal rapat, nomor keputusan, atau ringkasan tidak valid/panjang.');
  if ((role === 'ketua_divisi' || role === 'anggota_divisi') && allowedDivisions.indexOf(divisi) === -1) return apiErr_('VALIDATION', 'Divisi mandat tidak dikenal.');
  if (role !== 'ketua_divisi' && role !== 'anggota_divisi') divisi = '';
  if (role === 'superadmin' && tenantId !== 'DPP_PUSAT') return apiErr_('VALIDATION', 'Mandat Superadmin hanya berlaku pada DPP Pusat.');
  var startDate = parseDateString_(validFrom);
  var endDate = validUntil ? parseDateString_(validUntil) : null;
  if (!startDate || isNaN(startDate.getTime()) || (validUntil && (!endDate || isNaN(endDate.getTime()) || endDate.getTime() < startDate.getTime()))) {
    return apiErr_('VALIDATION', 'Rentang masa mandat tidak valid. Gunakan tanggal dd-MM-yyyy atau ISO.');
  }
  var targetUser = dbFindOne('Sheet_Users', { user_id: userId });
  var targetTenant = dbFindOne('Sheet_Wilayah', { id: tenantId });
  if (!targetUser || !isTrueFlag_(targetUser[COL_USERS.IS_ACTIVE])) return apiErr_('NOT_FOUND', 'Akun aktif untuk penerima mandat tidak ditemukan.');
  if (!targetTenant || !isTrueFlag_(targetTenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('TENANT_INACTIVE', 'Wilayah mandat tidak aktif.');
  var evidenceHash = getMandateEvidenceHash_(evidenceFileId);
  if (!evidenceHash) return apiErr_('MANDATE_EVIDENCE_INVALID', 'Bukti keputusan harus berada di Vault DPP dengan akses privat dan dapat dibaca.');

  return withScriptLock_(function() {
    var existing = dbFind('Sheet_Mandates', { user_id: userId }) || [];
    var duplicate = existing.some(function(row) {
      var status = String(row[COL_MANDATES.STATUS] || '').toUpperCase();
      return ['PENDING_APPROVAL', 'ACTIVE'].indexOf(status) !== -1 && String(row[COL_MANDATES.ROLE] || '').toLowerCase() === role && String(row[COL_MANDATES.WILAYAH_ID] || '') === tenantId && String(row[COL_MANDATES.DIVISI] || '').toLowerCase() === divisi;
    });
    if (duplicate) return apiErr_('MANDATE_DUPLICATE', 'Mandat yang sama sudah aktif atau sedang menunggu pengesahan.');
    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var decisionId = 'MDEC-' + Utilities.getUuid().replace(/-/g, '').substring(0, 16).toUpperCase();
    var mandateId = 'MND-' + Utilities.getUuid().replace(/-/g, '').substring(0, 16).toUpperCase();
    dbInsert('Sheet_MandateDecisions', [decisionId, referenceNo, meetingDate, summary, evidenceFileId, evidenceHash, session.userId, 'PENDING_APPROVAL', nowStr, nowStr]);
    dbInsert('Sheet_Mandates', [mandateId, userId, role, tenantId, divisi, 'PENDING_APPROVAL', validFrom, validUntil, decisionId, session.userId, '', '', '', '', '1', nowStr, nowStr]);
    logAudit(session.userId, 'DPP_PUSAT', 'MANDATE_PROPOSED', 'Mandate', mandateId, { role: role, wilayah_id: tenantId, decision_id: decisionId });
    return apiOk_({ mandate: mapMandateRow_(dbFindOne('Sheet_Mandates', { mandate_id: mandateId })), message: 'Usulan mandat dicatat dan menunggu pengesahan pimpinan DPP.' });
  }, 10000);
}

function handleDecideMandate_(session, payload) {
  var guard = assertAllowedRoles_(session, ['ketua', 'sekretaris']);
  if (!guard.ok) return guard;
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') return apiErr_('FORBIDDEN_TENANT', 'Pengesahan mandat hanya dapat dilakukan dari DPP Pusat.');
  var decisionId = String(payload && payload.decision_id || '').trim();
  var mandateId = String(payload && payload.mandate_id || '').trim();
  var action = String(payload && payload.action || '').trim().toUpperCase();
  var reason = String(payload && payload.reason || '').trim();
  if (!decisionId || !mandateId || ['APPROVE', 'REJECT'].indexOf(action) === -1 || (action === 'REJECT' && !reason)) return apiErr_('VALIDATION', 'Keputusan, mandat, tindakan, dan alasan penolakan yang jelas wajib diisi.');
  var outcome = withScriptLock_(function() {
    var decision = dbFindOne('Sheet_MandateDecisions', { decision_id: decisionId });
    var mandate = dbFindOne('Sheet_Mandates', { mandate_id: mandateId });
    if (!decision || !mandate || String(mandate[COL_MANDATES.DECISION_ID]) !== decisionId) return apiErr_('NOT_FOUND', 'Usulan mandat tidak ditemukan.');
    var decisionStatus = String(decision[COL_MANDATE_DECISIONS.STATUS] || '').toUpperCase();
    var mandateStatus = String(mandate[COL_MANDATES.STATUS] || '').toUpperCase();
    var recipientId = String(mandate[COL_MANDATES.USER_ID] || '');
    var proposerId = String(mandate[COL_MANDATES.PROPOSED_BY] || '');
    if (!session.userId || String(session.userId) === recipientId || String(session.userId) === proposerId) return apiErr_('MANDATE_APPROVAL_CONFLICT', 'Pengesah harus berbeda dari pengaju dan penerima mandat.');
    var approvalId = 'MAPR-' + sha256Hex_(decisionId + '|' + mandateId + '|' + session.userId).substring(0, 20).toUpperCase();
    var existingApproval = dbFindOne('Sheet_MandateApprovals', { approval_id: approvalId });
    var finalDecisionStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    var finalMandateStatus = action === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
    if (decisionStatus !== 'PENDING_APPROVAL' && mandateStatus !== 'PENDING_APPROVAL') {
      if (decisionStatus === finalDecisionStatus && mandateStatus === finalMandateStatus && existingApproval && String(existingApproval[COL_MANDATE_APPROVALS.ACTION] || '').toUpperCase() === action) {
        return apiOk_({ mandate_id: mandateId, status: finalMandateStatus, message: action === 'APPROVE' ? 'Mandat sudah disahkan.' : 'Usulan mandat sudah ditolak.' });
      }
      return apiErr_('STALE_RECORD', 'Usulan mandat sudah diputuskan. Muat ulang daftar.');
    }
    if ((decisionStatus !== 'PENDING_APPROVAL' && decisionStatus !== finalDecisionStatus) || (mandateStatus !== 'PENDING_APPROVAL' && mandateStatus !== finalMandateStatus)) return apiErr_('STALE_RECORD', 'Usulan mandat sudah diputuskan atau berubah. Muat ulang daftar.');
    var currentHash = getMandateEvidenceHash_(decision[COL_MANDATE_DECISIONS.EVIDENCE_FILE_ID]);
    if (!currentHash || currentHash !== String(decision[COL_MANDATE_DECISIONS.EVIDENCE_SHA256] || '')) return apiErr_('MANDATE_EVIDENCE_INVALID', 'Bukti keputusan hilang, berubah, atau tidak lagi privat.');
    var targetUser = dbFindOne('Sheet_Users', { user_id: recipientId });
    var targetTenant = dbFindOne('Sheet_Wilayah', { id: mandate[COL_MANDATES.WILAYAH_ID] });
    if (!targetUser || !isTrueFlag_(targetUser[COL_USERS.IS_ACTIVE]) || !targetTenant || !isTrueFlag_(targetTenant[COL_WILAYAH.IS_ACTIVE])) return apiErr_('STALE_RECORD', 'Akun penerima atau wilayah sudah tidak aktif.');
    if (existingApproval && String(existingApproval[COL_MANDATE_APPROVALS.ACTION] || '').toUpperCase() !== action) return apiErr_('STALE_RECORD', 'Keputusan pengesah sebelumnya tidak dapat diganti.');
    if (!existingApproval) dbInsert('Sheet_MandateApprovals', [approvalId, decisionId, mandateId, session.userId, action, reason, Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')]);
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var nextDecisionStatus = finalDecisionStatus;
    var nextMandateStatus = finalMandateStatus;
    if (mandateStatus === 'PENDING_APPROVAL') {
      var mandateUpdate = {};
      mandateUpdate[COL_MANDATES.STATUS] = nextMandateStatus;
      mandateUpdate[COL_MANDATES.APPROVED_BY] = action === 'APPROVE' ? session.userId : '';
      mandateUpdate[COL_MANDATES.APPROVED_AT] = action === 'APPROVE' ? nowStr : '';
      mandateUpdate[COL_MANDATES.VERSION] = String((Number(mandate[COL_MANDATES.VERSION]) || 1) + 1);
      mandateUpdate[COL_MANDATES.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_Mandates', COL_MANDATES.ID, mandateId, mandateUpdate);
    }
    var decisionUpdate = {};
    if (decisionStatus === 'PENDING_APPROVAL') {
      decisionUpdate[COL_MANDATE_DECISIONS.STATUS] = nextDecisionStatus;
      decisionUpdate[COL_MANDATE_DECISIONS.UPDATED_AT] = nowStr;
      dbUpdate('Sheet_MandateDecisions', COL_MANDATE_DECISIONS.ID, decisionId, decisionUpdate);
    }
    logAudit(session.userId, 'DPP_PUSAT', action === 'APPROVE' ? 'MANDATE_APPROVED' : 'MANDATE_REJECTED', 'Mandate', mandateId, { decision_id: decisionId, recipient_user_id: recipientId });
    return apiOk_({ mandate_id: mandateId, status: nextMandateStatus, message: action === 'APPROVE' ? 'Mandat disahkan. Pengguna perlu masuk ulang untuk memakai mandat tersebut.' : 'Usulan mandat ditolak.' });
  }, 10000);
  if (outcome && outcome.ok && outcome.data && outcome.data.status === 'ACTIVE') {
    var approvedMandate = dbFindOne('Sheet_Mandates', { mandate_id: mandateId });
    if (approvedMandate) revokeAllUserSessions_(approvedMandate[COL_MANDATES.USER_ID]);
  }
  return outcome;
}

function handleRevokeMandate_(session, payload) {
  var guard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris']);
  if (!guard.ok) return guard;
  if (String(session.wilayahId || '') !== 'DPP_PUSAT') return apiErr_('FORBIDDEN_TENANT', 'Pencabutan mandat hanya dapat dilakukan dari DPP Pusat.');
  var mandateId = String(payload && payload.mandate_id || '').trim();
  var reason = String(payload && payload.reason || '').trim();
  if (!mandateId || reason.length < 8 || reason.length > 500) return apiErr_('VALIDATION', 'ID mandat dan alasan pencabutan 8–500 karakter wajib diisi.');
  var outcome = withScriptLock_(function() {
    var mandate = dbFindOne('Sheet_Mandates', { mandate_id: mandateId });
    if (!mandate) return apiErr_('NOT_FOUND', 'Mandat tidak ditemukan.');
    if (String(mandate[COL_MANDATES.STATUS] || '').toUpperCase() !== 'ACTIVE') return apiErr_('STALE_RECORD', 'Mandat tidak aktif atau sudah dicabut.');
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var approvalId = 'MREV-' + sha256Hex_(mandateId + '|' + session.userId + '|' + nowStr).substring(0, 20).toUpperCase();
    dbInsert('Sheet_MandateApprovals', [approvalId, mandate[COL_MANDATES.DECISION_ID], mandateId, session.userId, 'REVOKE', reason, nowStr]);
    var update = {};
    update[COL_MANDATES.STATUS] = 'REVOKED';
    update[COL_MANDATES.REVOKED_BY] = session.userId;
    update[COL_MANDATES.REVOKED_AT] = nowStr;
    update[COL_MANDATES.VERSION] = String((Number(mandate[COL_MANDATES.VERSION]) || 1) + 1);
    update[COL_MANDATES.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_Mandates', COL_MANDATES.ID, mandateId, update);
    logAudit(session.userId, 'DPP_PUSAT', 'MANDATE_REVOKED', 'Mandate', mandateId, { decision_id: mandate[COL_MANDATES.DECISION_ID], reason: reason });
    return apiOk_({ mandate_id: mandateId, status: 'REVOKED', user_id: mandate[COL_MANDATES.USER_ID], message: 'Mandat dicabut dan semua sesi pengguna akan diminta masuk ulang.' });
  }, 10000);
  if (outcome && outcome.ok && outcome.data && outcome.data.user_id) revokeAllUserSessions_(outcome.data.user_id);
  return outcome;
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
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 63) return apiErr_('VALIDATION', 'Slug wilayah hanya boleh berisi huruf kecil, angka dan tanda hubung.');
    var dupSlug = dbFindOne('Sheet_Wilayah', { slug: slug });
    var reservedSlug = dbFindOne('Sheet_Wilayah_Aliases', { slug: slug });
    if (dupSlug || reservedSlug) {
      return apiErr_('VALIDATION', 'Slug wilayah "' + slug + '" sudah digunakan wilayah lain.');
    }
    var alamat = (payload && (payload.alamat || payload.address)) || (payload && payload.city ? ('Sekretariat DPW APII, ' + payload.city) : '');

    dbInsert('Sheet_Wilayah', [
      id,
      nama,
      kode,
      slug,
      alamat,
      'FALSE'
    ]);

    var saved = dbFindOne('Sheet_Wilayah', { id: id });
    logAudit(session.userId, 'DPP_PUSAT', 'REGISTER_TENANT_WILAYAH', 'Wilayah', id, { nama: nama, slug: slug });
    return apiOk_({
      wilayah: mapWilayahRow_(saved),
      message: 'Draf DPW disimpan. Sekretaris DPP dapat mengajukan pembukaan portal.'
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

    if (payload.is_active !== undefined || payload.isActive !== undefined) {
      return apiErr_('DECISION_REQUIRED', 'Gunakan alur keputusan wilayah untuk mengubah status.');
    }
    var updateMap = {};
    if (payload.nama !== undefined || payload.name !== undefined) {
      updateMap[COL_WILAYAH.NAMA] = payload.nama !== undefined ? payload.nama : payload.name;
    }
    if (payload.slug !== undefined) {
      var cleanUpdSlug = String(payload.slug).trim().toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanUpdSlug) || cleanUpdSlug.length > 63) return apiErr_('VALIDATION', 'Slug wilayah hanya boleh berisi huruf kecil, angka dan tanda hubung.');
      var dupUpdSlug = dbFindOne('Sheet_Wilayah', { slug: cleanUpdSlug });
      if (dupUpdSlug && String(dupUpdSlug[COL_WILAYAH.ID]) !== String(targetId)) {
        return apiErr_('VALIDATION', 'Slug wilayah "' + cleanUpdSlug + '" sudah digunakan wilayah lain.');
      }
      var reservedUpdSlug = dbFindOne('Sheet_Wilayah_Aliases', { slug: cleanUpdSlug });
      if (reservedUpdSlug && String(reservedUpdSlug[COL_WILAYAH_ALIASES.WILAYAH_ID]) !== String(targetId)) return apiErr_('VALIDATION', 'Slug wilayah "' + cleanUpdSlug + '" telah dipakai sebagai alamat lama wilayah lain.');
      var previousSlug = String(existing[COL_WILAYAH.SLUG] || '').trim().toLowerCase();
      if (previousSlug && previousSlug !== cleanUpdSlug) {
        var aliasAlready = dbFindOne('Sheet_Wilayah_Aliases', { slug: previousSlug });
        if (aliasAlready && String(aliasAlready[COL_WILAYAH_ALIASES.WILAYAH_ID]) !== String(targetId)) return apiErr_('VALIDATION', 'Alamat lama wilayah sudah terikat ke wilayah lain.');
        if (!aliasAlready) {
          dbInsert('Sheet_Wilayah_Aliases', [previousSlug, targetId, Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'), session.username, 'Perubahan alamat wilayah; alias tetap menunjuk langsung ke ID wilayah kanonis.']);
        }
      }
      updateMap[COL_WILAYAH.SLUG] = cleanUpdSlug;
    }
    if (payload.alamat !== undefined || payload.address !== undefined) {
      updateMap[COL_WILAYAH.ALAMAT] = payload.alamat !== undefined ? payload.alamat : payload.address;
    }
    if (targetId !== 'DPP_PUSAT') {
      var previous = wilayahDecisionMap_()[targetId] || WilayahPolicy.initial(isTrueFlag_(existing[COL_WILAYAH.IS_ACTIVE]));
      var revised = WilayahPolicy.revised(previous);
      revised.actor = session.userId;
      appendWilayahDecision_(targetId, revised);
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

function handleDeleteWilayah_(session, payload) {
  return apiErr_('DECISION_REQUIRED', 'Gunakan pembekuan wilayah. Kode, alamat lama dan riwayat tetap disimpan.');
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
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var rows = dbFind('Sheet_Settings', null);
  var settings = {};
  var tenants = {};
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][COL_SETTINGS.KEY] || '');
    var v = rows[i][COL_SETTINGS.VALUE];
    var rowWilayah = String(rows[i][COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
    if (!k) continue;
    var tm = k.match(/^TENANT:([^:]+):(.+)$/);
    if (tm) {
      var tId = tm[1];
      var subKey = tm[2];
      if (!tenants[tId]) tenants[tId] = {};
      tenants[tId][subKey] = v;
    } else if (rowWilayah !== 'DPP_PUSAT' && String(k).toUpperCase().indexOf('PUBLIC_') === 0) {
      if (!tenants[rowWilayah]) tenants[rowWilayah] = {};
      tenants[rowWilayah][k] = v;
    } else {
      settings[k] = v;
    }
  }
  settings.tenants = tenants;
  return apiOk_({ settings: settings });
}

function handleGetPublicBrandingSettings_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (String(session.role || '') !== 'superadmin' && !isHumasEditor) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin atau Ketua Divisi Humas yang dapat melihat pengaturan identitas website.');
  }
  var scopeGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!scopeGuard.ok) return scopeGuard;
  var scope = String(scopeGuard.wilayah_id || 'DPP_PUSAT');
  if (isHumasEditor && scope !== String(session.wilayahId || 'DPP_PUSAT')) {
    return apiErr_('FORBIDDEN_TENANT', 'Ketua Divisi Humas hanya dapat melihat identitas wilayah tugasnya.');
  }
  var rows = dbFind('Sheet_Settings', null);
  var effectivePublic = getPublicPortalConfig_(scope);
  var publicFlagMap = {
    PUBLIC_SHOW_VERIFIKASI: 'show_verifikasi', PUBLIC_SHOW_PROFIL: 'show_profil', PUBLIC_SHOW_WARTA: 'show_warta',
    PUBLIC_SHOW_AGENDA: 'show_agenda', PUBLIC_SHOW_INFAQ: 'show_infaq', PUBLIC_SHOW_DONASI: 'show_donasi',
    PUBLIC_SHOW_TRANSPARANSI: 'show_transparansi', PUBLIC_SHOW_DAFTAR: 'show_daftar', PUBLIC_SHOW_PETA: 'show_peta',
    PUBLIC_SHOW_KONSULTASI: 'show_konsultasi', PUBLIC_SHOW_ADVOKASI: 'show_advokasi', PUBLIC_SHOW_KONTAK: 'show_kontak'
  };
  var result = { PUBLIC_BRANDING: '', PUBLIC_BRANDING_DRAFT: '', PUBLIC_SECTION_ORDER: JSON.stringify(effectivePublic.section_order || []), PUBLIC_MODULE_LAYOUT: JSON.stringify({ version: 1, modules: effectivePublic.module_layout || getDefaultPublicModuleLayout_() }), PUBLIC_MODULE_LAYOUT_DRAFT: '', PUBLIC_SITE_STATUS: effectivePublic.site_status || 'ACTIVE', PUBLIC_SITE_STATUS_MESSAGE: effectivePublic.site_status_message || '' };
  Object.keys(publicFlagMap).forEach(function(key) { result[key] = effectivePublic[publicFlagMap[key]] ? 'TRUE' : 'FALSE'; });
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i][COL_SETTINGS.KEY] || '');
    var rowScope = String(rows[i][COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
    var match = key.match(/^TENANT:([^:]+):(.+)$/);
    var settingScope = match ? match[1] : rowScope;
    var settingKey = match ? match[2] : key;
    if (settingScope === scope && (settingKey === 'PUBLIC_BRANDING' || settingKey === 'PUBLIC_BRANDING_DRAFT' || settingKey === 'PUBLIC_SECTION_ORDER' || settingKey === 'PUBLIC_MODULE_LAYOUT' || settingKey === 'PUBLIC_MODULE_LAYOUT_DRAFT' || settingKey === 'PUBLIC_SITE_STATUS' || settingKey === 'PUBLIC_SITE_STATUS_MESSAGE' || Object.prototype.hasOwnProperty.call(publicFlagMap, settingKey))) {
      result[settingKey] = rows[i][COL_SETTINGS.VALUE] || '';
    }
  }
  if (!result.PUBLIC_SECTION_ORDER) {
    try { result.PUBLIC_SECTION_ORDER = JSON.stringify(getPublicPortalConfig_(scope).section_order || []); } catch (_eOrder) { result.PUBLIC_SECTION_ORDER = ''; }
  }
  return apiOk_({ wilayah_id: scope, settings: { tenants: (function() { var tenants = {}; tenants[scope] = result; return tenants; })() } });
}

function handleGetSettingsAudit_(session, payload) {
  if (['superadmin', 'pengawas', 'pembina'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Dewan Pengawas, Pembina, atau Superadmin yang berwenang melihat riwayat perubahan pengaturan sistem.');
  }
  var scopeGuard = assertLegacyDppScope_(session, 'riwayat pengaturan');
  if (!scopeGuard.ok) return scopeGuard;
  var rows = dbFind('Sheet_Settings_Audit', null, 200);
  var list = rows.map(function(r) {
    var rawKey = String(r[COL_SETTINGS_AUDIT.KEY] || '');
    var tenantMatch = rawKey.match(/^TENANT:([^:]+):(.+)$/i);
    return {
      id: r[COL_SETTINGS_AUDIT.ID],
      key: tenantMatch ? tenantMatch[2] : rawKey,
      wilayah_id: tenantMatch ? tenantMatch[1] : 'DPP_PUSAT',
      old_value: r[COL_SETTINGS_AUDIT.OLD_VALUE],
      new_value: r[COL_SETTINGS_AUDIT.NEW_VALUE],
      changed_by: r[COL_SETTINGS_AUDIT.CHANGED_BY],
      timestamp: r[COL_SETTINGS_AUDIT.TIMESTAMP]
    };
  });
  return apiOk_({ list: list });
}

function normalizePublicBrandingSetting_(value) {
  var brandingValue = value;
  if (typeof brandingValue === 'string') {
    try { brandingValue = JSON.parse(brandingValue); } catch (brandParseError) { return apiErr_('VALIDATION', 'Pengaturan identitas publik harus berupa data JSON yang valid.'); }
  }
  if (!brandingValue || typeof brandingValue !== 'object' || Array.isArray(brandingValue)) return apiErr_('VALIDATION', 'Pengaturan identitas publik tidak valid.');
  var logoUrl = String(brandingValue.logo_url || brandingValue.logoUrl || '').trim();
  var logoDarkUrl = String(brandingValue.logo_dark_url || brandingValue.logoDarkUrl || '').trim();
  var faviconUrl = String(brandingValue.favicon_url || brandingValue.faviconUrl || '').trim();
  var heroImageUrl = String(brandingValue.hero_image_url || brandingValue.heroImageUrl || '').trim();
  var heroImageAlt = String(brandingValue.hero_image_alt || brandingValue.heroImageAlt || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 200);
  var safeLogo = !logoUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(logoUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(logoUrl) && !/(^|\/)\.\.(?:\/|$)/.test(logoUrl) && !logoUrl.startsWith('//'));
  if (!safeLogo || logoUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(logoUrl)) return apiErr_('VALIDATION', 'Logo harus memakai URL HTTPS atau path lokal aman.');
  var safeDarkLogo = !logoDarkUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(logoDarkUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(logoDarkUrl) && !/(^|\/)\.\.(?:\/|$)/.test(logoDarkUrl) && !logoDarkUrl.startsWith('//'));
  if (!safeDarkLogo || logoDarkUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(logoDarkUrl)) return apiErr_('VALIDATION', 'Logo latar gelap harus memakai URL HTTPS atau path lokal aman.');
  var safeFavicon = !faviconUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(faviconUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(faviconUrl) && !/(^|\/)\.\.(?:\/|$)/.test(faviconUrl) && !faviconUrl.startsWith('//'));
  if (!safeFavicon || faviconUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(faviconUrl)) return apiErr_('VALIDATION', 'Favicon harus memakai URL HTTPS atau path lokal aman.');
  var safeHeroImage = !heroImageUrl || /^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(heroImageUrl) || (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(heroImageUrl) && !/(^|\/)\.\.(?:\/|$)/.test(heroImageUrl) && !heroImageUrl.startsWith('//'));
  if (!safeHeroImage || heroImageUrl.length > 1000 || /[\u0000-\u001f\u007f]/.test(heroImageUrl)) return apiErr_('VALIDATION', 'Foto hero beranda harus memakai URL HTTPS atau path lokal aman.');
  var primaryColor = String(brandingValue.primary_color || brandingValue.primaryColor || '').trim();
  var accentColor = String(brandingValue.accent_color || brandingValue.accentColor || '').trim();
  var surfaceColor = String(brandingValue.surface_color || brandingValue.surfaceColor || '').trim();
  var secondaryColor = String(brandingValue.secondary_color || brandingValue.secondaryColor || '').trim();
  if ((primaryColor && !/^#[0-9a-fA-F]{6}$/.test(primaryColor)) || (secondaryColor && !/^#[0-9a-fA-F]{6}$/.test(secondaryColor)) || (accentColor && !/^#[0-9a-fA-F]{6}$/.test(accentColor)) || (surfaceColor && !/^#[0-9a-fA-F]{6}$/.test(surfaceColor))) {
    return apiErr_('VALIDATION', 'Warna identitas harus berformat #RRGGBB.');
  }
  var fontFamily = String(brandingValue.font_family || brandingValue.fontFamily || 'Jost');
  if (['Jost', 'Source Serif 4'].indexOf(fontFamily) === -1) return apiErr_('VALIDATION', 'Tipografi harus dipilih dari katalog nasional yang tersedia.');
  function luminance(hex) {
    var channels = [1, 3, 5].map(function(offset) {
      var value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }
  function ratio(first, second) {
    var a = luminance(first);
    var b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  var effectivePrimary = (primaryColor || '#155C39').toUpperCase();
  var effectiveSurface = (surfaceColor || '#FAFAF7').toUpperCase();
  var effectiveSecondary = (secondaryColor || '#0F4A2E').toUpperCase();
  if (ratio(effectivePrimary, effectiveSurface) < 4.5 || ratio('#FFFFFF', effectivePrimary) < 4.5 || ratio('#FFFFFF', effectiveSecondary) < 4.5) {
    return apiErr_('VALIDATION', 'Kontras teks pada bidang serta teks putih pada warna utama dan sekunder harus minimal 4,5:1.');
  }
  return apiOk_({ value: JSON.stringify({
    logo_url: logoUrl,
    logo_dark_url: logoDarkUrl,
    favicon_url: faviconUrl,
    hero_image_url: heroImageUrl,
    hero_image_alt: heroImageAlt,
    primary_color: primaryColor.toUpperCase(),
    secondary_color: secondaryColor.toUpperCase(),
    accent_color: accentColor.toUpperCase(),
    surface_color: surfaceColor.toUpperCase(),
    font_family: fontFamily
  }) });
}

function handleSaveSettings_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var rawSettings = (payload && payload.settings) || {};
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (!isSuperadmin && !isHumasEditor) return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin atau Ketua Divisi Humas yang dapat mengatur identitas website.');
  if (!isSuperadmin) {
    var submittedKeys = Object.keys(rawSettings).map(function(k) { return String(k).trim().toUpperCase(); });
    var humasPublicKeys = ['PUBLIC_BRANDING_DRAFT', 'PUBLIC_SECTION_ORDER', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_SHOW_VERIFIKASI', 'PUBLIC_SHOW_PROFIL', 'PUBLIC_SHOW_WARTA', 'PUBLIC_SHOW_AGENDA', 'PUBLIC_SHOW_INFAQ', 'PUBLIC_SHOW_DONASI', 'PUBLIC_SHOW_TRANSPARANSI', 'PUBLIC_SHOW_DAFTAR', 'PUBLIC_SHOW_PETA', 'PUBLIC_SHOW_KONSULTASI', 'PUBLIC_SHOW_ADVOKASI', 'PUBLIC_SHOW_KONTAK'];
    if (!submittedKeys.length || submittedKeys.some(function(k) { return humasPublicKeys.indexOf(k) === -1; })) {
      return apiErr_('FORBIDDEN_ROLE', 'Ketua Divisi Humas hanya dapat mengatur fitur publik, urutan beranda, serta mengirim draf identitas dan modul untuk wilayah tugasnya.');
    }
  }
  var targetScope = String((payload && payload.wilayah_id) || rawSettings.scope || 'DPP_PUSAT').trim() || 'DPP_PUSAT';
  var scopeGuard = assertAuthorizedWriteWilayah_(session, targetScope);
  if (!scopeGuard.ok) return scopeGuard;
  targetScope = scopeGuard.wilayah_id;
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
    } else if (upperKey === 'PUBLIC_SITE_STATUS') {
      if (!isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin DPP yang dapat mengubah status situs publik.');
      var siteStatusVal = String(val || '').trim().toUpperCase();
      if (['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].indexOf(siteStatusVal) === -1) {
        return apiErr_('VALIDATION', 'Nilai PUBLIC_SITE_STATUS tidak valid. Pilihan: ACTIVE, PREPARATION, MAINTENANCE, atau FROZEN.');
      }
      val = siteStatusVal;
    } else if (upperKey === 'PUBLIC_SITE_STATUS_MESSAGE') {
      if (!isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin DPP yang dapat mengubah pesan status situs publik.');
      val = String(val || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, 240);
    } else if (upperKey === 'PLAFON_KAS_TUNAI') {
      var plafonNum = Number(val);
      if (!isFinite(plafonNum) || plafonNum <= 0) {
        return apiErr_('VALIDATION', 'Plafon kas tunai harus berupa nominal positif.');
      }
      val = String(plafonNum);
    } else if (upperKey === 'PUBLIC_BRANDING' || upperKey === 'PUBLIC_BRANDING_DRAFT') {
      if (upperKey === 'PUBLIC_BRANDING' && !isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Draf identitas harus ditinjau Superadmin sebelum diterapkan.');
      if (upperKey === 'PUBLIC_BRANDING_DRAFT' && (val === null || val === undefined || String(val).trim() === '')) {
        val = '';
      } else {
        var normalizedBranding = normalizePublicBrandingSetting_(val);
        if (!normalizedBranding.ok) return normalizedBranding;
        val = normalizedBranding.data.value;
      }
    } else if (upperKey === 'PUBLIC_SECTION_ORDER') {
      var orderValue = val;
      if (typeof orderValue === 'string') {
        try { orderValue = JSON.parse(orderValue); } catch (orderParseError) { return apiErr_('VALIDATION', 'Urutan bagian publik tidak valid.'); }
      }
      var allowedOrder = ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
      var normalizedOrder = Array.isArray(orderValue)
        ? orderValue.map(function(item) { return String(item || '').trim().toLowerCase(); })
        : [];
      var uniqueOrder = normalizedOrder.filter(function(item, index, list) { return list.indexOf(item) === index; });
      if (!Array.isArray(orderValue) || normalizedOrder.length !== allowedOrder.length || uniqueOrder.length !== allowedOrder.length || normalizedOrder.some(function(item) { return allowedOrder.indexOf(item) === -1; })) {
        return apiErr_('VALIDATION', 'Urutan bagian publik harus memuat setiap bagian yang tersedia tepat satu kali.');
      }
      val = JSON.stringify(normalizedOrder);
    } else if (upperKey === 'PUBLIC_SECTION_COPY') {
      var normalizedCopySetting = normalizePublicSectionCopySetting_(val);
      if (!normalizedCopySetting.ok) return normalizedCopySetting;
      val = normalizedCopySetting.data.value;
    } else if (upperKey === 'PUBLIC_MODULE_LAYOUT') {
      if (!isSuperadmin) return apiErr_('FORBIDDEN_ROLE', 'Modul publik wilayah hanya dapat diterbitkan Superadmin setelah meninjau draf.');
      var normalizedModuleLayout = normalizePublicModuleLayoutSetting_(val, targetScope);
      if (!normalizedModuleLayout.ok) return normalizedModuleLayout;
      if (targetScope !== 'DPP_PUSAT') {
        var dppModuleControls = getPublicPortalConfig_('DPP_PUSAT').module_layout || [];
        var dppModulesById = {};
        dppModuleControls.forEach(function(item) { dppModulesById[item.id] = item; });
        for (var moduleIndex = 0; moduleIndex < normalizedModuleLayout.data.modules.length; moduleIndex++) {
          var moduleItem = normalizedModuleLayout.data.modules[moduleIndex];
          var nationalItem = dppModulesById[moduleItem.id];
          if (moduleItem.visible && nationalItem && !nationalItem.visible) return apiErr_('FEATURE_LOCKED_BY_DPP', 'Modul ' + moduleItem.id + ' dinonaktifkan DPP dan tidak dapat ditampilkan di wilayah.');
        }
      }
      val = normalizedModuleLayout.data.value;
    } else if (upperKey === 'PUBLIC_MODULE_LAYOUT_DRAFT') {
      if (val === null || val === undefined || String(val).trim() === '') {
        val = '';
      } else {
        var normalizedModuleDraft = normalizePublicModuleLayoutSetting_(val, targetScope);
        if (!normalizedModuleDraft.ok) return normalizedModuleDraft;
        if (!isSuperadmin && normalizedModuleDraft.data.modules.some(function(item) { return item.source === 'locked'; })) return apiErr_('FORBIDDEN_ROLE', 'Humas tidak dapat mengunci modul saat mengirim draf.');
        if (targetScope !== 'DPP_PUSAT') {
          var dppDraftCaps = getPublicPortalConfig_('DPP_PUSAT').module_layout || [];
          var dppDraftById = {};
          dppDraftCaps.forEach(function(item) { dppDraftById[item.id] = item; });
          for (var draftIndex = 0; draftIndex < normalizedModuleDraft.data.modules.length; draftIndex++) {
            var draftItem = normalizedModuleDraft.data.modules[draftIndex];
            if (draftItem.visible && dppDraftById[draftItem.id] && !dppDraftById[draftItem.id].visible) return apiErr_('FEATURE_LOCKED_BY_DPP', 'Modul ' + draftItem.id + ' dinonaktifkan DPP dan tidak dapat ditampilkan di wilayah.');
          }
        }
        val = normalizedModuleDraft.data.value;
      }
    } else if (/^PUBLIC_SHOW_(VERIFIKASI|PROFIL|WARTA|AGENDA|INFAQ|DONASI|TRANSPARANSI|DAFTAR|PETA|KONSULTASI|ADVOKASI|KONTAK)$/.test(upperKey)) {
      var publicFlag = String(val === null || val === undefined ? '' : val).trim().toLowerCase();
      if (['true', '1', 'yes', 'ya', 'on'].indexOf(publicFlag) !== -1) publicFlag = 'TRUE';
      else if (['false', '0', 'no', 'tidak', 'off'].indexOf(publicFlag) !== -1) publicFlag = 'FALSE';
      else return apiErr_('VALIDATION', 'Sakelar fitur publik harus bernilai TRUE atau FALSE.');
      if (!isSuperadmin && publicFlag === 'TRUE') {
        var fieldByPublicKey = {
          PUBLIC_SHOW_VERIFIKASI: 'show_verifikasi', PUBLIC_SHOW_PROFIL: 'show_profil', PUBLIC_SHOW_WARTA: 'show_warta',
          PUBLIC_SHOW_AGENDA: 'show_agenda', PUBLIC_SHOW_INFAQ: 'show_infaq', PUBLIC_SHOW_DONASI: 'show_donasi',
          PUBLIC_SHOW_TRANSPARANSI: 'show_transparansi', PUBLIC_SHOW_DAFTAR: 'show_daftar', PUBLIC_SHOW_PETA: 'show_peta',
          PUBLIC_SHOW_KONSULTASI: 'show_konsultasi', PUBLIC_SHOW_ADVOKASI: 'show_advokasi', PUBLIC_SHOW_KONTAK: 'show_kontak'
        };
        var dppPublicConfig = getPublicPortalConfig_('DPP_PUSAT');
        if (!dppPublicConfig[fieldByPublicKey[upperKey]]) return apiErr_('FEATURE_LOCKED_BY_DPP', 'Fitur ini dinonaktifkan oleh DPP dan tidak dapat diaktifkan dari wilayah.');
      }
      val = publicFlag;
    } else if (val !== null && typeof val === 'object') {
      val = JSON.stringify(val);
    }
    var storageKey = targetScope !== 'DPP_PUSAT' ? ('TENANT:' + targetScope + ':' + sKey) : sKey;
    normalizedSettings[storageKey] = val;
  }

  return withScriptLock_(function() {
    var newSettings = normalizedSettings;
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    var changedKeys = [];
    for (var key in newSettings) {
      if (!Object.prototype.hasOwnProperty.call(newSettings, key)) continue;
      var matchingSettingRows = dbFind('Sheet_Settings', { key: key });
      var existingRow = null;
      var existingScopeFilter = null;
      var oldVal = '';
      for (var msi = 0; msi < matchingSettingRows.length; msi++) {
        var storedScope = String(matchingSettingRows[msi][COL_SETTINGS.WILAYAH_ID] || '');
        if (storedScope === targetScope || (!storedScope && targetScope === 'DPP_PUSAT')) {
          existingRow = matchingSettingRows[msi];
          existingScopeFilter = { key: key, wilayah_id: storedScope };
          oldVal = String(existingRow[COL_SETTINGS.VALUE] || '');
          break;
        }
      }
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

        if (existingRow) {
          dbUpdate('Sheet_Settings', existingScopeFilter, {
            value: newVal,
            updated_by: session.userId,
            updated_at: nowStr
          });
        } else {
          dbInsert('Sheet_Settings', [
            key,
            newVal,
            targetScope,
            session.userId,
            nowStr
          ]);
        }
        changedKeys.push(key);
      }
    }

    logAudit(session.userId, targetScope, 'UPDATE_SETTINGS', 'Settings', 'MASTER_SETTINGS', { changed_keys: changedKeys, scope: targetScope });
    var updatedSettingsRes = handleGetSettings_(session);
    return apiOk_({
      settings: updatedSettingsRes.ok ? updatedSettingsRes.data.settings : {},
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
          var padSeq = String(seqNum).padStart(3, '0');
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
        if (kas[COL_KEUANGAN.TIPE] !== 'KELUAR' || ['DRAFT', 'VERIFIKASI_BENDAHARA', 'VERIFIKASI_KETUM'].indexOf(kas[COL_KEUANGAN.STATUS_APPROVAL]) === -1) {
          return apiErr_('VALIDATION', 'Hanya pengeluaran tertunda yang dapat ditangani.');
        }
        var kasNominal = Number(kas[COL_KEUANGAN.NOMINAL]) || 0;
        var wilayahKas = kas[COL_KEUANGAN.WILAYAH_ID];
        var wallet = String(kas[COL_KEUANGAN.KANTONG_SYARIAH]).toLowerCase();
        var saldoKas = computeKasBalancesForRows_(dbFind('Sheet_Keuangan', { wilayah_id: wilayahKas })).total;
        if (!wilayahKas || !Number.isSafeInteger(kasNominal) || kasNominal <= 0 ||
            !Number.isSafeInteger(saldoKas[wallet]) || saldoKas[wallet] < kasNominal) {
          return apiErr_('VALIDATION', 'Periksa nominal dan kecukupan saldo kantong wilayah ini.');
        }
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
          var padSeqBkk = kasSequenceLabel_(wilKas, seqBkk);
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
      message: 'Deadlock Breaker Berhasil: Pengesahan darurat telah dieksekusi dan dicatat pada jejak audit aplikasi.'
    });
  }, 10000);
}
