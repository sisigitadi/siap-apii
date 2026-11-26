/**
 * SIAP APII v3.2.0 Enterprise - Setup.gs
 * Inisialisasi Idempoten (setup), Fixture Dev/Demo (seedDevFixtures_), Public API & Superadmin Handlers
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII) - SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023
 */

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan skrip terpasang di Google Sheets.');
  }

  Logger.log('=== MEMULAI SETUP IDEMPOTEN SIAP APII v3.2.0 ENTERPRISE ===');

  // 1. Inisialisasi & Migrasi Kolom 28 Tabel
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

  // 2. Inisialisasi Master Data Wilayah (DPP Pusat & Pilot DPW Jabodetabek)
  var sheetWilayah = ss.getSheetByName('Sheet_Wilayah');
  if (sheetWilayah.getLastRow() <= 1) {
    sheetWilayah.appendRow(['DPP_PUSAT', 'Dewan Pimpinan Pusat (DPP)', 'DPP-APII', 'pusat', 'Gedung Dakwah Pusat APII, Jakarta', 'TRUE']);
    sheetWilayah.appendRow(['DPW_JABO', 'DPW Jabodetabek (Pilot Percontohan)', 'DPW-JABO', 'jabodetabek', 'Sekretariat DPW Jabodetabek, Jakarta Selatan', 'TRUE']);
    Logger.log('[SEED WILAYAH] 2 Wilayah Awal (DPP Pusat & DPW Jabodetabek) Berhasil Ditambahkan');
  }

  // 3. Inisialisasi HANYA 1 Akun Superadmin dengan Sandi Acak Kriptografis (Decision 4)
  var sheetUsers = ss.getSheetByName('Sheet_Users');
  var superadminCreated = false;
  if (sheetUsers.getLastRow() <= 1) {
    var randomPass = generateRandomPassword_(16);
    var passHash = hashPassword_(randomPass);
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

    sheetUsers.appendRow([
      'USR-SUPERADMIN-01',
      'DPP_PUSAT',
      'admin',
      'Superadmin Nasional APII',
      'admin@apologetislamindonesia.or.id',
      '+6281358575678',
      passHash,
      'superadmin',
      'ALL_PERMISSIONS',
      'TRUE',
      nowStr,
      '',
      'TRUE'
    ]);

    superadminCreated = true;
    Logger.log('[SETUP SUPERADMIN] Akun superadmin dibuat. Username: admin | Password Sementara: ' + randomPass + ' (Wajib ganti sandi saat login pertama)');
  }

  // 4. Inisialisasi Rekening Bank Resmi
  var sheetAcc = ss.getSheetByName('Sheet_Accounts');
  if (sheetAcc.getLastRow() <= 1) {
    sheetAcc.appendRow(['ACC-01', 'DPP_PUSAT', 'Bank Syariah Indonesia (BSI)', '7770001497', 'Yayasan Apologet Islam Indonesia', 'BANK', 'TRUE']);
    sheetAcc.appendRow(['ACC-02', 'DPP_PUSAT', 'QRIS Kas Masuk Dakwah Nasional', 'NMID-APII-PUSAT', 'Yayasan Apologet Islam Indonesia', 'QRIS', 'TRUE']);
    sheetAcc.appendRow(['ACC-03', 'DPP_PUSAT', 'Kasir Tunai Kesekretariatan (Batas Rp 2 Juta)', 'CASH-BUFFER-PUSAT', 'Bendahara Umum', 'CASH', 'TRUE']);
  }

  // 5. Inisialisasi Master Settings Awal
  var sheetSettings = ss.getSheetByName('Sheet_Settings');
  if (sheetSettings.getLastRow() <= 1) {
    var setNow = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    sheetSettings.appendRow(['PLAFON_KAS_TUNAI', '2000000', 'DPP_PUSAT', 'SYSTEM', setNow]);
    sheetSettings.appendRow(['KOP_BARIS_1', 'YAYASAN APOLOGET ISLAM INDONESIA (APII)', 'DPP_PUSAT', 'SYSTEM', setNow]);
    sheetSettings.appendRow(['KOP_AHU', 'AHU-0014970.AH.01.04.Tahun 2023', 'DPP_PUSAT', 'SYSTEM', setNow]);
  }

  // 6. Inisialisasi Bank Dalil Awal (Knowledge Base)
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
  return apiOk_({
    superadmin_created: superadminCreated,
    message: 'Setup 28 tabel Google Sheets dan inisialisasi master data SIAP APII berhasil dilaksanakan.'
  });
}

/**
 * Seeding Fixture Dev/Demo (21 Akun Roster Demo123 + Data Sampel)
 * HANYA dipanggil secara eksplisit oleh dev-server atau test harness, TIDAK pernah oleh setup().
 */
function seedDevFixtures_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss || !ss.getSheetByName('Sheet_Users')) {
    setup();
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }

  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var demoPass = 'Demo123';
  var demoHash = hashPassword_(demoPass);

  var roster = [
    ['USR-SUPERADMIN-01', 'DPP_PUSAT', 'admin', 'Super Administrator Nasional', 'admin@apologetislamindonesia.or.id', '6281358575678', demoHash, 'superadmin', 'ALL_PERMISSIONS', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-002', 'DPP_PUSAT', 'ketua', 'Ust. H. Ahmad Fauzi, Lc., M.A.', 'ketua@apologetislamindonesia.or.id', '6281358575678', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-003', 'DPP_PUSAT', 'sekretaris', 'Ust. M. Ridwan, S.Pd.I.', 'sekretaris@apologetislamindonesia.or.id', '6281298765432', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-004', 'DPP_PUSAT', 'bendahara', 'H. Syamsuddin, S.E., Ak.', 'bendahara@apologetislamindonesia.or.id', '6281287654321', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-005', 'DPP_PUSAT', 'pembina', 'Prof. Dr. K.H. Ma\'ruf Syafi\'i', 'pembina@apologetislamindonesia.or.id', '628111222333', demoHash, 'pembina', 'READ_ONLY_MACRO', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-006', 'DPP_PUSAT', 'pengawas', 'Drs. H. Sudirman, Ak., CA', 'pengawas@apologetislamindonesia.or.id', '628111444555', demoHash, 'pengawas', 'READ_ONLY_AUDIT', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-007', 'DPP_PUSAT', 'kadiv_humas', 'Ilham Kurniawan, S.I.Kom.', 'humas@apologetislamindonesia.or.id', '6281234567801', demoHash, 'ketua_divisi', 'DIVISI_HUMAS', 'TRUE', nowStr, 'humas', 'FALSE'],
    ['USR-008', 'DPP_PUSAT', 'kadiv_litbang', 'Ust. Dani Ramadhan, M.Ag.', 'litbang@apologetislamindonesia.or.id', '6281234567802', demoHash, 'ketua_divisi', 'DIVISI_LITBANG', 'TRUE', nowStr, 'litbang', 'FALSE'],
    ['USR-009', 'DPP_PUSAT', 'kadiv_sosmed', 'Ahmad Farhan, S.Kom.', 'sosmed@apologetislamindonesia.or.id', '6281234567803', demoHash, 'ketua_divisi', 'DIVISI_SOSMED', 'TRUE', nowStr, 'sosmed', 'FALSE'],
    ['USR-010', 'DPP_PUSAT', 'kadiv_dakwah', 'Ust. Yohanes Fachruddin', 'dakwah@apologetislamindonesia.or.id', '6281234567804', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-011', 'DPP_PUSAT', 'kadiv_bisnis', 'H. Bambang Hermawan', 'bisnis@apologetislamindonesia.or.id', '6281234567805', demoHash, 'ketua_divisi', 'DIVISI_BISNIS', 'TRUE', nowStr, 'bisnis', 'FALSE'],
    ['USR-012', 'DPP_PUSAT', 'kadiv_hukum', 'Adv. M. Rizqi, S.H., M.H.', 'hukum@apologetislamindonesia.or.id', '6281234567806', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-013', 'DPP_PUSAT', 'kadiv_umum', 'Fathur Rahman, S.Pd.', 'umum@apologetislamindonesia.or.id', '6281234567807', demoHash, 'ketua_divisi', 'DIVISI_UMUM', 'TRUE', nowStr, 'umum', 'FALSE'],
    ['USR-014', 'DPP_PUSAT', 'anggota', 'Ust. Zulkifli, S.Th.I.', 'zulkifli@apologetislamindonesia.or.id', '6281234567899', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-015', 'DPW_JABO', 'ketua_jabo', 'Ust. Bambang Hidayat, M.Si.', 'ketua.jabo@apologetislamindonesia.or.id', '6281234567891', demoHash, 'ketua', 'KETUA_APPROVAL', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-016', 'DPW_JABO', 'sekretaris_jabo', 'Ust. Irwan Setiawan, S.Pd.I.', 'sekretaris.jabo@apologetislamindonesia.or.id', '6281234567898', demoHash, 'sekretaris', 'PERSURATAN_DISPOSISI', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-017', 'DPW_JABO', 'bendahara_jabo', 'H. Achmad Syafi\'i, S.T.', 'bendahara.jabo@apologetislamindonesia.or.id', '6281234567897', demoHash, 'bendahara', 'KAS_KEUANGAN', 'TRUE', nowStr, '', 'FALSE'],
    ['USR-018', 'DPW_JABO', 'kadiv_dakwah_jabo', 'Ust. Hendra Gunawan, S.Pd.I.', 'dakwah.jabo@apologetislamindonesia.or.id', '6281234567895', demoHash, 'ketua_divisi', 'DIVISI_DAKWAH', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['USR-019', 'DPW_JABO', 'kadiv_hukum_jabo', 'Adv. Syarif Hidayatullah, S.H.', 'hukum.jabo@apologetislamindonesia.or.id', '6281234567894', demoHash, 'ketua_divisi', 'DIVISI_HUKUM', 'TRUE', nowStr, 'hukum', 'FALSE'],
    ['USR-020', 'DPW_JABO', 'anggota_jabo', 'Ust. Fajar Ramadhan, S.Sos.', 'anggota.jabo@apologetislamindonesia.or.id', '6281234567896', demoHash, 'anggota_divisi', 'STANDARD', 'TRUE', nowStr, 'dakwah', 'FALSE'],
    ['KAD-001', 'DPW_JABO', 'kader_ahmad', 'Ahmad Fauzan (Kader Umum)', 'ahmad.fauzan@gmail.com', '6281299998888', demoHash, 'kader_biasa', 'NONE', 'TRUE', nowStr, '', 'FALSE']
  ];

  var sheetUsers = ss.getSheetByName('Sheet_Users');
  for (var u = 0; u < roster.length; u++) {
    var acc = roster[u];
    var byUsername = dbFindOne('Sheet_Users', { username: acc[2] });
    if (byUsername) {
      var upd = {};
      upd[COL_USERS.PASSWORD_HASH] = demoHash;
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
    var srt1Hash = sha256Hex_('005/SM-DPP-APII/XI/2026|Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026|09-11-2026|ketua');
    var srt3Hash = sha256Hex_('002/UND-DPW-JABO/XI/2026|Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek|07-11-2026|ketua_jabo');
    sheetSurat.appendRow(['SRT-001', 'DPP_PUSAT', '005/SM-DPP-APII/XI/2026', 'Surat Mandat', 'Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026', 'Ust. Dani Ramadhan, M.Ag.', '09-11-2026', 'Jakarta, 29 Jumadil Awal 1448 H / 09 November 2026 M', JSON.stringify({ isi: 'Memberikan mandat penuh kepada nama tertera di atas.' }), 'APPROVED', 'ketua', srt1Hash, '', 'sekretaris', '09-11-2026 09:30:00', '']);
    sheetSurat.appendRow(['SRT-002', 'DPP_PUSAT', 'DRAFT / BELUM DITERBITKAN', 'Surat Keputusan (SK)', 'Surat Keputusan Pengesahan Susunan Pengurus DPW APII Jabodetabek 2026-2031', 'Dewan Pengurus Wilayah APII Jabodetabek', '08-11-2026', 'Jakarta, 28 Jumadil Awal 1448 H / 08 November 2026 M', JSON.stringify({ isi: 'Menimbang, Mengingat AD/ART APII.' }), 'AJUKAN', '', '', '', 'sekretaris', '08-11-2026 10:00:00', '']);
    sheetSurat.appendRow(['SRT-003', 'DPW_JABO', '002/UND-DPW-JABO/XI/2026', 'Surat Undangan', 'Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek', 'Seluruh Pembina & Relawan Muallaf APII Jabodetabek', '07-11-2026', 'Jabodetabek, 27 Jumadil Awal 1448 H / 07 November 2026 M', JSON.stringify({ isi: 'Mengharap kehadiran seluruh kader.' }), 'APPROVED', 'ketua_jabo', srt3Hash, '', 'sekretaris_jabo', '07-11-2026 14:15:00', '']);
  }

  // Seed Surat Masuk & Disposisi
  var sheetSm = ss.getSheetByName('Sheet_Surat_Masuk');
  if (sheetSm.getLastRow() <= 1) {
    sheetSm.appendRow(['SMK-001', 'DPP_PUSAT', 'AGD-2026-0018', 'Kementerian Agama RI - Ditjen Bimas Islam', 'B-421/Setjen/BimasIslam/XI/2026', '08-11-2026', '09-11-2026', 'Permohonan Narasumber Dialog Literasi Apologetika & Kerukunan', 'Permohonan kehadiran narasumber pakar teologi komparatif.', '', 'MENUNGGU_DISPOSISI', '09-11-2026 09:00:00']);
    sheetSm.appendRow(['SMK-002', 'DPP_PUSAT', 'AGD-2026-0017', 'Majelis Ulama Indonesia (MUI) Prov. DKI Jakarta', '102/MUI-DKI/Kom-Ukhuwah/XI/2026', '05-11-2026', '06-11-2026', 'Undangan Rapat Koordinasi Penanganan Pemurtadan & Perlindungan Muallaf', 'Koordinasi penanganan kasus pemurtadan terselubung.', '', 'SELESAI', '06-11-2026 09:00:00']);
  }

  var sheetDisp = ss.getSheetByName('Sheet_Disposisi');
  if (sheetDisp.getLastRow() <= 1) {
    sheetDisp.appendRow(['DSP-001', 'DPP_PUSAT', 'SMK-001', 'Hadiri dan tugaskan Kadiv Litbang & Humas.', '', 'litbang,humas', 'Segera', '14-11-2026', '', '', 'DRAF_SEKRETARIS', '', '09-11-2026 09:15:00', '{}']);
    sheetDisp.appendRow(['DSP-002', 'DPP_PUSAT', 'SMK-002', 'Dihadiri oleh Kadiv Dakwah & LBH APII.', 'TINDAK_LANJUTI, WAKILKAN_HADIRI', 'dakwah,hukum', 'Penting', '10-11-2026', 'Siapkan resume pendampingan.', 'ketua', 'SELESAI_DITINDAKLANJUTI', 'Telah dihadiri dan diserahkan ke komisi fatwa MUI.', '09-11-2026 10:15:00', JSON.stringify({ dakwah: { laporan: 'Hadir memaparkan 10 kasus.', isTuntas: true }, hukum: { laporan: 'Serahkan resume hukum.', isTuntas: true } })]);
  }

  // Seed Keuangan
  var sheetKeu = ss.getSheetByName('Sheet_Keuangan');
  if (sheetKeu.getLastRow() <= 1) {
    sheetKeu.appendRow(['TRX-001', 'DPP_PUSAT', 'BKM-202611-001', 'MASUK', 'INFAQ_DAKWAH', 'Infaq Dakwah Tematik', 63100000, '09-11-2026', 'Saldo & Penerimaan Infaq Safari Dakwah Kristologi Komparatif', '', 'APPROVED', 'bendahara', 'ketua', 'KW-IN-202611-001', '09-11-2026 09:00:00']);
    sheetKeu.appendRow(['TRX-002', 'DPP_PUSAT', 'BKM-202611-002', 'MASUK', 'ZAKAT', 'Penerimaan Zakat Maal', 85200000, '09-11-2026', 'Penerimaan Zakat Maal Ashnaf Muallaf & Fisabilillah', '', 'APPROVED', 'bendahara', 'ketua', 'KW-IN-202611-002', '09-11-2026 09:05:00']);
    sheetKeu.appendRow(['TRX-003', 'DPP_PUSAT', 'BKM-202611-003', 'MASUK', 'WAKAF', 'Wakaf Produktif Studio', 145000000, '09-11-2026', 'Wakaf Produktif Studio Multimedia Dakwah APII', '', 'APPROVED', 'bendahara', 'ketua', 'KW-IN-202611-003', '09-11-2026 09:10:00']);
    sheetKeu.appendRow(['TRX-004', 'DPP_PUSAT', 'BKM-202611-004', 'MASUK', 'AMIL_OPERASIONAL', 'Dana Operasional Amil', 46350000, '09-11-2026', 'Alokasi Dana Operasional Kesekretariatan', '', 'APPROVED', 'bendahara', 'ketua', 'KW-IN-202611-004', '09-11-2026 09:15:00']);
    sheetKeu.appendRow(['TRX-005', 'DPP_PUSAT', 'BKK-202611-001', 'KELUAR', 'AMIL_OPERASIONAL', 'Operasional Server & Digitalisasi', 3500000, '08-11-2026', 'Biaya Sewa Server Cloud, Domain & Zoom Pro Dakwah', '', 'APPROVED', 'bendahara', 'ketua', 'KW-OUT-202611-001', '08-11-2026 14:00:00']);
    sheetKeu.appendRow(['TRX-006', 'DPP_PUSAT', 'DRAFT-BKK-006', 'KELUAR', 'ZAKAT', 'Santunan Muallaf & Fisabilillah', 7500000, '09-11-2026', 'Bantuan Darurat Biaya Hidup & Hukum Muallaf', '', 'VERIFIKASI_BENDAHARA', '', '', '', '09-11-2026 11:00:00']);
    sheetKeu.appendRow(['TRX-007', 'DPW_JABO', 'BKM-202611-101', 'MASUK', 'INFAQ_DAKWAH', 'Infaq Dakwah Wilayah', 18500000, '09-11-2026', 'Penerimaan Infaq Safari Dakwah Jabodetabek', '', 'APPROVED', 'bendahara_jabo', 'ketua_jabo', 'KW-IN-202611-101', '09-11-2026 10:00:00']);
  }

  // Seed Causes
  var sheetCauses = ss.getSheetByName('Sheet_Causes');
  if (sheetCauses.getLastRow() <= 1) {
    sheetCauses.appendRow(['CSE-001', 'DPP_PUSAT', 'Pembangunan Studio Multimedia Dakwah & Pusat Riset Manuskrip Kuno APII', 'WAKAF', 250000000, 178450000, 'Pengadaan studio multimedia dakwah & pusat riset manuskrip kuno.', '', 'AKTIF', '31-12-2026']);
    sheetCauses.appendRow(['CSE-002', 'DPW_JABO', 'Operasional Shelter Darurat & Pembinaan 50 Muallaf Urban Jabodetabek', 'ZAKAT', 120000000, 84500000, 'Perlindungan dan pembinaan ekonomi muallaf binaan di Jabodetabek.', '', 'AKTIF', '31-12-2026']);
  }

  // Seed Divisi Proker
  var sheetDiv = ss.getSheetByName('Sheet_Divisi');
  if (sheetDiv.getLastRow() <= 1) {
    sheetDiv.appendRow(['PRK-001', 'DPP_PUSAT', 'litbang', 'Penyusunan Modul & Silabus Kristologi Komparatif untuk 500 Da\'i', 'Standardisasi argumentasi ilmiah apologetika Islam.', '500 Dai Muda', 25000000, '15-11-2026', 'DISETUJUI', 'Disetujui Ketua Umum.', '', 18500000, 'kadiv_litbang', '09-11-2026 10:00:00', 'INFAQ_DAKWAH']);
    sheetDiv.appendRow(['PRK-002', 'DPP_PUSAT', 'hukum', 'Posko Siaga Bantuan Hukum 24 Jam Kasus Diskriminasi & Somasi Da\'i', 'Pendampingan hukum dai di lapangan.', 'Seluruh dai APII', 35000000, '01-12-2026', 'PELAKSANAAN', 'Sangat mendesak.', '', 12000000, 'kadiv_hukum', '09-11-2026 10:30:00', 'INFAQ_DAKWAH']);
    sheetDiv.appendRow(['PRK-003', 'DPP_PUSAT', 'dakwah', 'Shelter Perlindungan & Kemandirian Ekonomi 10 Muallaf Binaan', 'Perlindungan tempat tinggal muallaf.', '10 Muallaf binaan', 40000000, '20-12-2026', 'AJUKAN', '', '', 0, 'kadiv_dakwah', '09-11-2026 11:00:00', 'ZAKAT']);
  }

  // Seed Pendaftar & KTA
  var sheetPend = ss.getSheetByName('Sheet_Pendaftar');
  if (sheetPend.getLastRow() <= 1) {
    sheetPend.appendRow(['MBR-001', 'DPP_PUSAT', '3171010101850001', 'Ust. Dani Ramadhan, M.Ag.', 'Jakarta', '01-01-1985', 'Laki-laki', 'Jakarta Pusat', '6281234567802', 'litbang@apologetislamindonesia.or.id', 'litbang', '', '', 'APPROVED', '14-01-2026 10:00:00', '15-01-2026 08:30:00', 'APII-PUSAT-2026-00125']);
    sheetPend.appendRow(['MBR-002', 'DPP_PUSAT', '3275020202880002', 'Ilham Kurniawan, S.I.Kom.', 'Bekasi', '02-02-1988', 'Laki-laki', 'Bekasi', '6281234567801', 'humas@apologetislamindonesia.or.id', 'humas', '', '', 'APPROVED', '09-02-2026 11:00:00', '10-02-2026 09:15:00', 'APII-PUSAT-2026-00126']);
    sheetPend.appendRow(['MBR-003', 'DPW_JABO', '3674030303920003', 'Ust. Zulkifli, S.Th.I.', 'Tangerang', '03-03-1992', 'Laki-laki', 'Tangerang Selatan', '6281234567899', 'zulkifli@apologetislamindonesia.or.id', 'dakwah', '', '', 'VERIFIED_SEKRETARIS', '08-11-2026 16:00:00', '', '']);
  }

  var sheetKta = ss.getSheetByName('Sheet_KTA_Nasional');
  if (sheetKta.getLastRow() <= 1) {
    sheetKta.appendRow(['APII-PUSAT-2026-00125', 'DPP_PUSAT', 'MBR-001', 'Ust. Dani Ramadhan, M.Ag.', 'Tingkat 3 (Dewan Pakar Senior)', '15-01-2026', '15-01-2031', 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.or.id/public/#/verifikasi?token=APII-PUSAT-2026-00125', 'TRUE']);
    sheetKta.appendRow(['APII-PUSAT-2026-00126', 'DPP_PUSAT', 'MBR-002', 'Ilham Kurniawan, S.I.Kom.', 'Tingkat 2 (Dai Madya)', '10-02-2026', '10-02-2031', 'Kode Etik APII v2026 (5 Butir)', '', 'https://apologetislamindonesia.or.id/public/#/verifikasi?token=APII-PUSAT-2026-00126', 'TRUE']);
  }

  // Seed Attendance
  var sheetAtt = ss.getSheetByName('Sheet_Attendance');
  if (sheetAtt.getLastRow() <= 1) {
    sheetAtt.appendRow(['ATT-001', 'DPP_PUSAT', 'Dauroh Kristologi Komparatif Nasional 2026', '09-11-2026', 'APII-PUSAT-2026-00125', 'Ust. Dani Ramadhan, M.Ag.', '09-11-2026 08:15:22', 'kadiv_dakwah']);
  }

  // Seed Editorial CMS (Warta & Agenda)
  var sheetCms = ss.getSheetByName('Sheet_EditorialHistory');
  if (sheetCms.getLastRow() <= 1) {
    sheetCms.appendRow(['CMS-001', 'DPP_PUSAT', 'WARTA', 'Maklumat DPP APII tentang Standar Verifikasi Syariah & Legalitas Dakwah', 'Penegasan integritas kelembagaan Yayasan Apologet Islam Indonesia dengan landasan SK Kemenkumham RI AHU-0014970.AH.01.04.Tahun 2023.', 'sekretaris', '09-11-2026 09:00:00']);
    sheetCms.appendRow(['CMS-002', 'DPP_PUSAT', 'WARTA', 'Kajian Komparatif: Membedah Otentisitas Manuskrip Kuno & Argumentasi Teologis Islam', 'Telaah kritis terhadap naskah Sinaiticus, Vaticanus, dan papirus awal dibandingkan tradisi mutawatir Al-Quran.', 'kadiv_litbang', '05-11-2026 14:00:00']);
    sheetCms.appendRow(['CMS-003', 'DPP_PUSAT', 'AGENDA', 'Dialog Teologi & Kristologi Komparatif Nasional 2026', 'Auditorium Jakarta Islamic Centre (JIC), Koja | Pemateri: Ust. Dani Ramadhan, M.Ag. | 15 November 2026', 'sekretaris', '09-11-2026 10:00:00']);
    sheetCms.appendRow(['CMS-004', 'DPW_JABO', 'AGENDA', 'Kupas Tuntas Syubhat Akidah Modern & Teologi Rasional', 'Masjid Nurul Hidayah SCBD Sudirman, Jakarta Selatan | Pemateri: Ust. Bambang Hidayat, M.Si. | 20 November 2026', 'sekretaris_jabo', '09-11-2026 11:00:00']);
  }

  // Seed Advokasi, Tabayyun, Muallaf, Assets, Consultations, Meetings
  var sheetAdv = ss.getSheetByName('Sheet_Advokasi');
  if (sheetAdv.getLastRow() <= 1) {
    sheetAdv.appendRow(['ADV-001', 'DPP_PUSAT', 'LBH-20261109-001', 'Ust. Dani Ramadhan, M.Ag.', '6281234567802', 'Bekasi Timur', 'Somasi terkait kajian ilmiah tertutup.', 'KILAT', '', 'PENDAMPINGAN_BERJALAN', 'Telah diterbitkan Surat Tugas Advokat LBH APII.', '09-11-2026 11:30:00']);
    sheetAdv.appendRow(['ADV-002', 'DPW_JABO', 'LBH-20261109-002', 'Ust. Bambang Hidayat, M.Si.', '6281234567891', 'Jakarta Selatan', 'Perlindungan saksi untuk muallaf baru.', 'BIASA', '', 'MENUNGGU_DISPOSISI_LBH', 'Berkas masuk.', '09-11-2026 14:00:00']);
  }

  var sheetTby = ss.getSheetByName('Sheet_Tabayyun');
  if (sheetTby.getLastRow() <= 1) {
    sheetTby.appendRow(['TBY-001', 'DPP_PUSAT', 'Klarifikasi Resmi DPP APII atas Potongan Video Kajian Al-Maidah 72', 'Counter-Framing Media', 'Video yang beredar telah dipotong secara sengaja; kajian aslinya adalah bedah naskah tafsir ilmiah.', 'https://apologetislamindonesia.or.id/tabayyun/001', 'TERVERIFIKASI', 'kadiv_sosmed', '09-11-2026 12:00:00', '09-11-2026 12:00:00']);
  }

  var sheetMlf = ss.getSheetByName('Sheet_Muallaf');
  if (sheetMlf.getLastRow() <= 1) {
    sheetMlf.appendRow(['MLF-001', 'DPP_PUSAT', 'MLF-2026-0045', 'Christian Robertus Sihombing', 'Muhammad Zayd Abdullah', '25-10-2026', 'Ust. Yohanes Fachruddin', '', 'TERIMA_SANTUNAN_ZAKAT', '25-10-2026 15:30:00']);
  }

  var sheetAst = ss.getSheetByName('Sheet_Assets');
  if (sheetAst.getLastRow() <= 1) {
    sheetAst.appendRow(['AST-001', 'DPP_PUSAT', 'AST-PUSAT-SND-01', 'Sound System Portable Wireless 500W', 'Perlengkapan Acara', 'Baik', 'Gudang Logistik Lt. 1', '', '10-01-2026 09:00:00']);
  }

  var sheetCns = ss.getSheetByName('Sheet_Consultations');
  if (sheetCns.getLastRow() <= 1) {
    sheetCns.appendRow(['CSL-001', sha256Hex_('DEMO1234:APII_CONSULT'), 'TKT-20261108-001', 'Ketuhanan Yesus & Naskah Yohanes 1:1', 'Bagaimana kajian bahasa Yunani asli pada Yohanes 1:1?', 'Dalam teks Yunani kuno, Theos kedua tanpa artikel penentu menunjukkan kualitas ilahi.', 'TERJAWAB', '08-11-2026 20:15:00', '09-11-2026 10:30:00']);
  }

  var sheetMtg = ss.getSheetByName('Sheet_Meetings');
  if (sheetMtg.getLastRow() <= 1) {
    sheetMtg.appendRow(['MTG-001', 'DPP_PUSAT', 'Rapat Pleno BPH DPP APII: Peluncuran SIAP APII v3.2', '08-11-2026', 'Rapat pleno memutuskan pengesahan SK DPW percontohan.', JSON.stringify([{ task: 'Terbitkan SK DPW', pic: 'sekretaris', deadline: '10-11-2026', status: 'SELESAI' }]), '', 'ketua', 'sekretaris']);
  }

  SpreadsheetApp.flush();
  Logger.log('[SEED DEV FIXTURES] 21 akun Demo123 dan data sampel berhasil di-seed.');
  return apiOk_({
    seeded_users: roster.length,
    message: 'Fixture dev/demo SIAP APII berhasil di-seed.'
  });
}

// ============================================================================
// HANDLER FUNGSI PUBLIK & CMS
// ============================================================================

function mapPublicContentRow_(r) {
  return {
    id: r[COL_EDITORIAL_HISTORY.ID],
    wilayah_id: r[COL_EDITORIAL_HISTORY.WILAYAH_ID],
    kategori: r[COL_EDITORIAL_HISTORY.KATEGORI],
    judul: r[COL_EDITORIAL_HISTORY.JUDUL],
    konten: r[COL_EDITORIAL_HISTORY.KONTEN],
    author: r[COL_EDITORIAL_HISTORY.AUTHOR],
    updated_at: r[COL_EDITORIAL_HISTORY.UPDATED_AT]
  };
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

function handleVerifyPublicDoc_(token, expectedHash) {
  if (!token) {
    return apiErr_('VALIDATION', 'Token verifikasi tidak valid atau kosong.');
  }
  var cleanToken = String(token).trim();

  // 1. Cek KTA Anggota
  var kta = dbFindOne('Sheet_KTA_Nasional', { nia: cleanToken });
  if (kta) {
    if (!isTrueFlag_(kta[COL_KTA_NASIONAL.IS_ACTIVE])) {
      return apiErr_('VALIDATION', 'KTA Anggota tidak aktif atau telah dicabut.');
    }
    var pendaftarId = kta[COL_KTA_NASIONAL.PENDAFTAR_ID];
    if (pendaftarId) {
      var pend = dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
      if (pend && pend[COL_PENDAFTAR.STATUS] !== 'APPROVED') {
        return apiErr_('VALIDATION', 'Status pendaftaran anggota belum berstatus APPROVED.');
      }
    }
    var expStr = kta[COL_KTA_NASIONAL.TGL_KEDALUWARSA];
    if (expStr) {
      var expDate = parseDateString_(expStr);
      var todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      if (expDate < todayStart) {
        return apiErr_('VALIDATION', 'KTA Anggota telah kedaluwarsa pada ' + expStr + '.');
      }
    }
    var wilayahRow = dbFindOne('Sheet_Wilayah', { id: kta[COL_KTA_NASIONAL.WILAYAH_ID] });
    return apiOk_({
      tipe: 'KTA_ANGGOTA',
      nia: kta[COL_KTA_NASIONAL.NIA],
      nama: kta[COL_KTA_NASIONAL.NAMA_LENGKAP],
      tingkat_lisensi: kta[COL_KTA_NASIONAL.TINGKAT_LISENSI],
      wilayah: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Wilayah APII',
      tgl_terbit: kta[COL_KTA_NASIONAL.TGL_TERBIT],
      tgl_kedaluwarsa: expStr,
      status_keaktifan: 'AKTIF RESMI',
      kode_etik: kta[COL_KTA_NASIONAL.KODE_ETIK_VERSI]
    });
  }

  // 2. Cek Surat Dinas Resmi
  var surat = dbFindOne('Sheet_Surat', { nomor_surat: cleanToken });
  if (!surat) surat = dbFindOne('Sheet_Surat', { hash_sha256: cleanToken });
  if (!surat) surat = dbFindOne('Sheet_Surat', { id: cleanToken });

  if (surat) {
    var suratStatus = surat[COL_SURAT_KELUAR.STATUS];
    if (suratStatus !== 'APPROVED') {
      return apiErr_('VALIDATION', 'Dokumen belum disahkan atau tidak berstatus APPROVED (Status saat ini: ' + suratStatus + ').');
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
      return apiErr_('VALIDATION', 'PERINGATAN: DOKUMEN TIDAK VALID / TELAH DIMANIPULASI!');
    }

    var wilayahRow2 = dbFindOne('Sheet_Wilayah', { id: surat[COL_SURAT_KELUAR.WILAYAH_ID] });
    return apiOk_({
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

  // 3. Cek Piagam Ikrar Syahadat Muallaf
  var muallaf = dbFindOne('Sheet_Muallaf', { reg_no: cleanToken });
  if (muallaf) {
    return apiOk_({
      tipe: 'PIAGAM_SYAHADAT',
      reg_no: muallaf[COL_MUALLAF.REG_NO],
      nama_asli: muallaf[COL_MUALLAF.NAMA_ASLI],
      nama_hijrah: muallaf[COL_MUALLAF.NAMA_HIJRAH],
      tgl_syahadat: muallaf[COL_MUALLAF.TGL_SYAHADAT],
      pembimbing: muallaf[COL_MUALLAF.PEMBIMBING],
      keabsahan: 'SAH TERCATAT DI DIVISI DAKWAH & PEMBINAAN MUALLAF APII'
    });
  }

  // 4. Cek Kwitansi Kas Resmi (BKM / BKK)
  var kas = dbFindOne('Sheet_Keuangan', { no_voucher: cleanToken });
  if (!kas) kas = dbFindOne('Sheet_Keuangan', { no_kwitansi: cleanToken });
  if (kas) {
    var kasStatus = kas[COL_KEUANGAN.STATUS_APPROVAL];
    if (kasStatus !== 'APPROVED') {
      return apiErr_('VALIDATION', 'Bukti transaksi kas belum berstatus APPROVED (Status saat ini: ' + kasStatus + ').');
    }
    return apiOk_({
      tipe: 'KWITANSI_KAS',
      no_voucher: kas[COL_KEUANGAN.NO_VOUCHER],
      no_kwitansi: kas[COL_KEUANGAN.NO_KWITANSI],
      kantong_syariah: kas[COL_KEUANGAN.KANTONG_SYARIAH],
      nominal: Number(kas[COL_KEUANGAN.NOMINAL]) || 0,
      tanggal: kas[COL_KEUANGAN.TANGGAL],
      keterangan: kas[COL_KEUANGAN.KETERANGAN],
      status: kasStatus,
      keabsahan: 'BUKTI KAS RESMI TERCATAT DI BUKU KAS UMUM (BKU) APII'
    });
  }

  return apiErr_('NOT_FOUND', 'Nomor atau kode verifikasi tidak ditemukan di basis data resmi Yayasan APII.');
}

function handleGetPublicContent_(wilayahSlug) {
  var slug = wilayahSlug || 'pusat';
  var wilayahRow = dbFindOne('Sheet_Wilayah', { slug: slug });
  var wilayahId = wilayahRow ? wilayahRow[COL_WILAYAH.ID] : resolvePublicWilayahId_(slug);

  var wartaList = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }, 20);
  if (wartaList.length === 0 && wilayahId !== 'DPP_PUSAT') {
    wartaList = dbFind('Sheet_EditorialHistory', { wilayah_id: 'DPP_PUSAT' }, 20);
  }

  return apiOk_({
    wilayah: {
      id: wilayahId,
      nama: wilayahRow ? wilayahRow[COL_WILAYAH.NAMA] : 'Dewan Pimpinan Pusat (DPP)',
      slug: wilayahRow ? wilayahRow[COL_WILAYAH.SLUG] : slug,
      alamat: wilayahRow ? wilayahRow[COL_WILAYAH.ALAMAT] : 'Gedung Dakwah Pusat APII, Jakarta'
    },
    warta_maklumat: wartaList.map(mapPublicContentRow_)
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
    return String(r[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA';
  });
  if (agendaRows.length === 0 && wilayahId !== 'DPP_PUSAT') {
    var fallback = dbFind('Sheet_EditorialHistory', { wilayah_id: 'DPP_PUSAT' }, 100);
    agendaRows = fallback.filter(function(r) {
      return String(r[COL_EDITORIAL_HISTORY.KATEGORI] || '').toUpperCase() === 'AGENDA';
    });
  }
  return apiOk_({
    wilayah_id: wilayahId,
    list: agendaRows.map(mapPublicContentRow_)
  });
}

function handleGetKasTransparency_(wilayahParam) {
  var raw = dbFind('Sheet_Keuangan', null, 1000);
  var targetWilayah = wilayahParam ? resolvePublicWilayahId_(wilayahParam) : '';
  var byWilayah = {};

  function emptyBal() {
    return { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
  }

  var overall = emptyBal();

  for (var i = 0; i < raw.length; i++) {
    var row = raw[i];
    if (row[COL_KEUANGAN.STATUS_APPROVAL] !== 'APPROVED') continue;
    var wId = row[COL_KEUANGAN.WILAYAH_ID] || 'DPP_PUSAT';
    var nominal = Number(row[COL_KEUANGAN.NOMINAL]) || 0;
    var mult = (row[COL_KEUANGAN.TIPE] === 'MASUK') ? 1 : -1;
    var net = nominal * mult;
    var kantong = row[COL_KEUANGAN.KANTONG_SYARIAH] || 'INFAQ_DAKWAH';

    if (!byWilayah[wId]) byWilayah[wId] = emptyBal();
    byWilayah[wId].total += net;
    if (kantong === 'ZAKAT') byWilayah[wId].zakat += net;
    else if (kantong === 'WAKAF') byWilayah[wId].wakaf += net;
    else if (kantong === 'AMIL_OPERASIONAL') byWilayah[wId].amil_operasional += net;
    else byWilayah[wId].infaq_dakwah += net;

    if (!targetWilayah || targetWilayah === wId) {
      overall.total += net;
      if (kantong === 'ZAKAT') overall.zakat += net;
      else if (kantong === 'WAKAF') overall.wakaf += net;
      else if (kantong === 'AMIL_OPERASIONAL') overall.amil_operasional += net;
      else overall.infaq_dakwah += net;
    }
  }

  return apiOk_({
    wilayah_id: targetWilayah || 'ALL',
    balances: overall,
    by_wilayah: byWilayah
  });
}

function handleGetCausesList_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_Causes', filter, 200);
  return apiOk_({ list: raw.map(mapCauseRow_) });
}

function handleGetPublicContentList_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var targetWilayah = resolveAuthorizedWilayah_(session, reqWilayah);
  var filter = targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var raw = dbFind('Sheet_EditorialHistory', filter, 200);
  return apiOk_({ list: raw.map(mapPublicContentRow_) });
}

function handleSavePublicContent_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);
  var id = (payload && payload.id) || ('CMS-' + new Date().getTime());
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

  var existing = dbFindOne('Sheet_EditorialHistory', { id: id });
  if (existing) {
    var tenantGuard = assertRecordTenantAccess_(session, existing[COL_EDITORIAL_HISTORY.WILAYAH_ID]);
    if (!tenantGuard.ok) return tenantGuard;

    var updateMap = {};
    if (payload.kategori !== undefined) updateMap[COL_EDITORIAL_HISTORY.KATEGORI] = payload.kategori;
    if (payload.judul !== undefined) updateMap[COL_EDITORIAL_HISTORY.JUDUL] = payload.judul;
    if (payload.konten !== undefined) updateMap[COL_EDITORIAL_HISTORY.KONTEN] = payload.konten;
    updateMap[COL_EDITORIAL_HISTORY.AUTHOR] = session.username;
    updateMap[COL_EDITORIAL_HISTORY.UPDATED_AT] = nowStr;
    dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, id, updateMap);
  } else {
    dbInsert('Sheet_EditorialHistory', [
      id,
      wilayahId,
      (payload && payload.kategori) || 'WARTA',
      (payload && payload.judul) || 'Maklumat Resmi APII',
      (payload && payload.konten) || '',
      session.username,
      nowStr
    ]);
  }

  var saved = dbFindOne('Sheet_EditorialHistory', { id: id });
  logAudit(session.userId, wilayahId, 'SAVE_PUBLIC_CONTENT', 'EditorialCMS', id, { judul: payload && payload.judul });
  return apiOk_({
    content: mapPublicContentRow_(saved),
    message: 'Konten warta/agenda publik berhasil dipublikasikan.'
  });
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
  var wil = resolveAuthorizedWilayah_(session, targetWilayah);

  var filter = wil === 'ALL' ? null : { wilayah_id: wil };
  var suratCount = dbFind('Sheet_Surat', filter).length;
  var suratMasukCount = dbFind('Sheet_Surat_Masuk', filter).length;
  var pendaftarCount = dbFind('Sheet_Pendaftar', filter).length;
  var keuangan = handleGetKeuanganList_(session, { wilayah_id: wil });
  var saldoObj = keuangan.ok && keuangan.data ? keuangan.data.saldo : { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };

  return apiOk_({
    stats: {
      surat_keluar_count: suratCount,
      surat_masuk_count: suratMasukCount,
      pendaftar_count: pendaftarCount,
      saldo_kas: saldoObj
    }
  });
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

  var userId = payload.user_id || ('USR-' + new Date().getTime() + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var isActiveStr = (payload.is_active === false || String(payload.is_active).toUpperCase() === 'FALSE' || String(payload.is_active) === '0')
    ? 'FALSE'
    : 'TRUE';

  var existing = dbFindOne('Sheet_Users', { user_id: userId });
  var tempPassword = null;

  if (existing) {
    var updateMap = {};
    if (payload.wilayah_id !== undefined) updateMap[COL_USERS.WILAYAH_ID] = payload.wilayah_id;
    if (payload.username !== undefined) updateMap[COL_USERS.USERNAME] = payload.username;
    if (payload.fullname !== undefined || payload.full_name !== undefined) {
      updateMap[COL_USERS.FULLNAME] = payload.fullname !== undefined ? payload.fullname : payload.full_name;
    }
    if (payload.email !== undefined) updateMap[COL_USERS.EMAIL] = payload.email;
    if (payload.phone !== undefined) updateMap[COL_USERS.PHONE] = payload.phone;
    if (payload.role !== undefined) updateMap[COL_USERS.ROLE] = payload.role;
    if (payload.divisi !== undefined) updateMap[COL_USERS.DIVISI] = payload.divisi;
    if (payload.is_active !== undefined) updateMap[COL_USERS.IS_ACTIVE] = isActiveStr;

    if (payload.reset_password === true || payload.password) {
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
}

function handleRegisterNewWilayah_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var rawKode = (payload && (payload.kode || payload.code)) || 'NEW';
  var cleanCode = String(rawKode).toUpperCase().replace(/^(DPW[_-])/i, '').replace(/[^A-Z0-9]/g, '');
  var id = 'DPW_' + (cleanCode || 'NEW');
  var existing = dbFindOne('Sheet_Wilayah', { id: id });
  if (existing) {
    return apiErr_('VALIDATION', 'Kode wilayah ' + id + ' sudah terdaftar.');
  }

  var nama = (payload && (payload.nama || payload.name)) || ('DPW ' + cleanCode);
  var kode = (payload && (payload.kode || payload.code)) || ('DPW-' + cleanCode);
  var slug = (payload && payload.slug) || cleanCode.toLowerCase();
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
}

function handleAddNewTenantWilayah_(session, payload) {
  return handleRegisterNewWilayah_(session, payload);
}

function handleGetAuditLogs_(session, payload) {
  if (['superadmin', 'pengawas', 'pembina'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Dewan Pengawas, Pembina, atau Superadmin yang berwenang meninjau log audit.');
  }

  var targetWilayah = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);
  var filter = (session.role === 'superadmin' || session.role === 'pengawas') && targetWilayah === 'ALL' ? null : { wilayah_id: targetWilayah };
  var rawList = dbFind('Sheet_AuditLogs', filter, 200);

  var list = rawList.map(function(r) {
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

  return apiOk_({ list: list });
}

function handleGetSettings_(session) {
  var rows = dbFind('Sheet_Settings', null, 500);
  var settings = {};
  for (var i = 0; i < rows.length; i++) {
    settings[rows[i][COL_SETTINGS.KEY]] = rows[i][COL_SETTINGS.VALUE];
  }
  return apiOk_({ settings: settings });
}

function handleGetSettingsAudit_(session, payload) {
  if (['superadmin', 'pengawas', 'pembina', 'ketua'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Anda tidak memiliki izin melihat riwayat perubahan pengaturan sistem.');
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

  var newSettings = (payload && payload.settings) || {};
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var existingRows = dbFind('Sheet_Settings', null, 500);
  var existingMap = {};
  for (var i = 0; i < existingRows.length; i++) {
    existingMap[existingRows[i][0]] = existingRows[i][1];
  }

  var changedKeys = [];
  for (var key in newSettings) {
    var oldVal = String(existingMap[key] || '');
    var newVal = String(newSettings[key] || '');
    if (oldVal !== newVal) {
      var auditId = 'SET-AUD-' + Math.floor(1000 + Math.random() * 9000);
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

  logAudit(session.userId, 'DPP_PUSAT', 'UPDATE_SETTINGS', 'Settings', 'MASTER_SETTINGS', { changed_keys: changedKeys });
  return apiOk_({
    settings: existingMap,
    changed_count: changedKeys.length,
    message: 'Master Pengaturan Yayasan berhasil disinkronkan.'
  });
}

function handleGetActiveSessions_(session) {
  if (['superadmin', 'ketua', 'sekretaris'].indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Ketua, Sekretaris, atau Superadmin yang berwenang memantau sesi login multi-device.');
  }

  var userLookup = {};
  var userRows = dbFind('Sheet_Users', null, 300);
  for (var u = 0; u < userRows.length; u++) {
    userLookup[userRows[u][COL_USERS.USER_ID]] = userRows[u];
  }

  var filter = isNationalExecutive_(session) ? null : { wilayah_id: session.wilayahId };
  var rows = dbFind('Sheet_Sessions', filter, 200);
  var sessions = rows.map(function(r) {
    var uRow = userLookup[r[COL_SESSIONS.USER_ID]];
    var fullName = r[COL_SESSIONS.FULLNAME] || (uRow ? uRow[COL_USERS.FULLNAME] : r[COL_SESSIONS.USERNAME]);
    var divisi = r[COL_SESSIONS.DIVISI] || (uRow ? (uRow[COL_USERS.DIVISI] || '') : '');
    return {
      token: r[COL_SESSIONS.TOKEN],
      user_id: r[COL_SESSIONS.USER_ID],
      username: r[COL_SESSIONS.USERNAME],
      full_name: fullName,
      role: r[COL_SESSIONS.ROLE],
      wilayah_id: r[COL_SESSIONS.WILAYAH_ID],
      divisi: divisi,
      device: r[COL_SESSIONS.DEVICE] || 'Web Portal Browser',
      ip_address: r[COL_SESSIONS.IP_ADDRESS] || '-',
      login_at: r[COL_SESSIONS.LOGIN_AT] || '-',
      expires_at: r[COL_SESSIONS.EXPIRES_AT]
    };
  });

  return apiOk_({ sessions: sessions });
}

function handleRevokeSession_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var token = payload && payload.token;
  if (!token) {
    return apiErr_('VALIDATION', 'Token sesi wajib disertakan.');
  }

  var deleted = dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, token);
  if (!deleted) {
    return apiErr_('NOT_FOUND', 'Token sesi tidak ditemukan.');
  }
  logAudit(session.userId, 'DPP_PUSAT', 'REVOKE_SESSION', 'Session', token, { revoked_by: session.userId });
  return apiOk_({ revoked: true, token: token, message: 'Izin sesi perangkat berhasil dicabut.' });
}

function handleGetDeadlockQueue_(session, payload) {
  if (session.role !== 'superadmin') {
    return apiErr_('FORBIDDEN_ROLE', 'Hanya Superadmin Nasional yang berwenang melihat antrean Deadlock Breaker.');
  }

  var queue = [];

  var suratRows = dbFind('Sheet_Surat', null, 200);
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

  var kasRows = dbFind('Sheet_Keuangan', null, 200);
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

  var smRows = dbFind('Sheet_Surat_Masuk', null, 200);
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

  var penRows = dbFind('Sheet_Pendaftar', null, 200);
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

  var docType = payload && (payload.doc_type || payload.docType);
  var docId = payload && (payload.doc_id || payload.docId);
  var reason = payload && payload.reason;
  var docRef = (payload && (payload.doc_ref || payload.docRef)) || 'SK-DPP/PLENO-DARURAT/XI/2026';

  if (!docType || !docId) {
    return apiErr_('VALIDATION', 'Tipe dokumen dan ID dokumen wajib diisi.');
  }
  if (!reason || String(reason).length < 15) {
    return apiErr_('VALIDATION', 'Alasan kedaruratan wajib minimal 15 karakter.');
  }

  return withScriptLock_(function() {
    var now = new Date();
    var nowStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var resolvedItem = null;

    if (docType === 'surat') {
      var surat = dbFindOne('Sheet_Surat', { id: docId });
      if (surat) {
        var wilSurat = surat[COL_SURAT_KELUAR.WILAYAH_ID];
        var nomorResmi = surat[COL_SURAT_KELUAR.NOMOR_SURAT];
        if (!nomorResmi || nomorResmi.indexOf('DRAFT') !== -1) {
          var kopMeta = getKopMetadata(wilSurat);
          var seqNum = getNextSequence(wilSurat, 'SURAT_' + (surat[COL_SURAT_KELUAR.TIPE] || 'UMUM'));
          var padSeq = ('000' + seqNum).slice(-3);
          var kodeTipe = 'ST';
          var tipeSurat = surat[COL_SURAT_KELUAR.TIPE] || '';
          if (tipeSurat.indexOf('Keputusan') !== -1) kodeTipe = 'SK';
          else if (tipeSurat.indexOf('Mandat') !== -1) kodeTipe = 'SM';
          else if (tipeSurat.indexOf('Undangan') !== -1) kodeTipe = 'UND';
          else if (tipeSurat.indexOf('Rekomendasi') !== -1) kodeTipe = 'REK';
          else if (tipeSurat.indexOf('Maklumat') !== -1) kodeTipe = 'MAK';
          nomorResmi = padSeq + '/' + kodeTipe + '-' + kopMeta.kodeSuratTenant + '/' + toRomanMonth(now.getMonth() + 1) + '/' + now.getFullYear();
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
          'DSP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMddHHmmss'),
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
