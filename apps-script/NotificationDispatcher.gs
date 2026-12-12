/**
 * SIAP APII v3.3.1 Enterprise - NotificationDispatcher.gs
 * Smart WhatsApp Handover & Request Relay, Notifikasi Internal & Siaran Grup Komunitas
 * 
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

/**
 * Format Nomor Telepon ke Standar Internasional E.164 Indonesia (+628...)
 */
function formatE164(phoneStr) {
  var clean = (phoneStr || '').replace(/[^\d+]/g, '');
  if (clean.indexOf('+62') === 0) return clean;
  if (clean.indexOf('62') === 0) return '+' + clean;
  if (clean.indexOf('08') === 0) return '+628' + clean.substring(2);
  return clean;
}

/**
 * Generator Naskah Berita WhatsApp Handover & Request Relay (Internal Antar-Pengurus)
 */
function buildWhatsAppHandoverMsg(tipe, payload) {
  if (tipe === 'DRAF_SURAT_SELESAI') {
    var kodeSurat = payload.nomorSurat || payload.suratId || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*ESTAFET PERSURATAN DINAS*\n' +
      'Kode Dokumen: ' + kodeSurat + '\n' +
      'Perihal: ' + (payload.perihal || 'Surat Dinas') + '\n' +
      'Konseptor: Sekretaris (' + (payload.sekretaris || 'Sekretariat') + ')\n' +
      'Tanggal: ' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy') + '\n\n' +
      'Tindakan: Mohon Ketua menelaah dan mengesahkan naskah dinas kode ' + kodeSurat + ' pada menu Persuratan.\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'DISPOSISI_TERBIT') {
    var kodeDisposisi = payload.disposisiId || payload.suratMasukId || payload.noAgenda || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*INSTRUKSI DISPOSISI PIMPINAN*\n' +
      'Kode Disposisi: ' + kodeDisposisi + '\n' +
      'No. Agenda: ' + (payload.noAgenda || '-') + '\n' +
      'Asal Surat: ' + (payload.asalSurat || '-') + '\n' +
      'Divisi Dituju: ' + (payload.divisiTujuan || '').toUpperCase() + '\n' +
      'Instruksi Ketua: ' + (payload.instruksi || '-') + '\n' +
      'Batas Waktu: ' + (payload.batasWaktu || 'Segera') + '\n\n' +
      'Tindakan: Mohon Ketua Divisi menindaklanjuti dan mengunggah laporan hasil pada menu Disposisi (kode ' + kodeDisposisi + ').\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'KAS_VERIFIKASI_KETUM') {
    var kodeKas = payload.noVoucher || payload.keuanganId || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*PERMOHONAN PENCAIRAN KAS (TAHAP 2)*\n' +
      'No. Voucher: ' + kodeKas + '\n' +
      'Nominal: Rp ' + (payload.nominal || '0') + '\n' +
      'Pos Kantong: ' + (payload.kantongSyariah || '-') + '\n' +
      'Keperluan: ' + (payload.keperluan || '-') + '\n' +
      'Status: Telah diperiksa oleh Bendahara.\n\n' +
      'Tindakan: Mohon Ketua mengesahkan pencairan dana untuk voucher ' + kodeKas + ' pada menu Kas Syariah.\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'PENDAFTAR_BARU_INTERNAL') {
    var kodeDaftar = payload.pendaftarId || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*PEMBERITAHUAN PENDAFTAR ANGGOTA BARU*\n' +
      'ID Pendaftar: ' + kodeDaftar + '\n' +
      'Nama: ' + (payload.nama || '-') + '\n' +
      'Wilayah Minat: ' + (payload.wilayah || '-') + '\n' +
      'Waktu Daftar: ' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm') + ' WIB\n\n' +
      'Tindakan: Mohon Sekretaris memeriksa berkas pendaftar ' + kodeDaftar + ' pada menu Keanggotaan.\n\n' +
      '(Catatan: Notifikasi internal khusus pengurus)';
  }

  if (tipe === 'ADVOKASI_MASUK' || tipe === 'ESKALASI_DPW_KE_DPP') {
    var kodeEskalasi = payload.disposisiId || payload.id || payload.tiketNo || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*ESKALASI LAPORAN WILAYAH KE DPP PUSAT*\n' +
      'Kode Perkara: ' + kodeEskalasi + '\n' +
      'Asal Wilayah: ' + (payload.wilayah || '-') + '\n' +
      'Entitas / Tiket: ' + (payload.title || payload.tiketNo || '-') + '\n' +
      'Alasan Eskalasi: ' + (payload.alasan || '-') + '\n\n' +
      'Tindakan: Mohon Pimpinan DPP menindaklanjuti berkas ' + kodeEskalasi + ' pada menu Surat Masuk dan Disposisi.\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'INSTRUKSI_DPP_KE_DPW') {
    var kodeInstruksi = payload.disposisiId || payload.suratMasukId || payload.noAgenda || '-';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n\n' +
      '*INSTRUKSI RESMI DPP PUSAT KE WILAYAH*\n' +
      'Kode Instruksi: ' + kodeInstruksi + '\n' +
      'Wilayah Tujuan: ' + (payload.wilayahTujuan || '-') + '\n' +
      'Perihal: ' + (payload.perihal || '-') + '\n' +
      'No. Agenda: ' + (payload.noAgenda || '-') + '\n\n' +
      'Tindakan: Mohon Pimpinan DPW menindaklanjuti pada menu Surat Masuk dan Disposisi (kode ' + kodeInstruksi + ').\n\n' +
      'Jazakumullahu khairan.';
  }

  if (tipe === 'BROADCAST_AGENDA_KOMUNITAS') {
    var kodeAgenda = payload.agendaId || payload.id || '';
    return 'Bismillah. *YAYASAN APOLOGET ISLAM INDONESIA (APII)*\n' +
      '*AGENDA DAKWAH DAN KAJIAN ILMIAH*\n\n' +
      (kodeAgenda ? ('Kode Agenda: ' + kodeAgenda + '\n') : '') +
      'Judul Kajian: ' + (payload.judul || '-') + '\n' +
      'Pemateri: ' + (payload.pemateri || 'Dewan Pakar APII') + '\n' +
      'Hari / Tanggal: ' + (payload.tanggal || '-') + '\n' +
      'Waktu: ' + (payload.waktu || 'Ba\'da Isya s/d Selesai') + '\n' +
      'Tempat / Lokasi: ' + (payload.lokasi || '-') + '\n' +
      'Sifat: Terbuka untuk Umum / Gratis\n\n' +
      'Silakan catat jadwal kajian ini dan bagikan kepada jamaah.\n\n' +
      'Barakallahu fiikum.';
  }

  return 'Bismillah. Laporan SIAP APII: ' + JSON.stringify(payload);
}

/**
 * Pembangkit URI wa.me Siap Klik
 */
function createWhatsAppClickUri(phoneStr, messageText) {
  var cleanPhone = formatE164(phoneStr).replace('+', '');
  return 'https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(messageText);
}

