/**
 * SIAP APII v3.3.0 Enterprise - ShariaGuard.gs
 * Benteng Fiqih Kas & Validasi 4 Kantong Syariah (Zakat, Infaq Dakwah, Wakaf, Amil)
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var KANTONG_SYARIAH = {
  ZAKAT: 'ZAKAT',
  INFAQ_DAKWAH: 'INFAQ_DAKWAH',
  WAKAF: 'WAKAF',
  AMIL_OPERASIONAL: 'AMIL_OPERASIONAL'
};

function matchesWordBoundaryKeyword_(text, keyword) {
  var escaped = String(keyword || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^a-z0-9])' + escaped + '([^a-z0-9]|$)', 'i').test(String(text || ''));
}

function validateShariaDisbursement(kantongSyariah, kategoriPengeluaran, keperluanText) {
  var kantong = (kantongSyariah || '').toUpperCase();
  var teks = ((kategoriPengeluaran || '') + ' ' + (keperluanText || '')).toLowerCase();
  var kataKunciTerlarang = [
    'makan', 'makanan', 'minum', 'minuman', 'snack', 'bensin', 'bbm', 'pulsa',
    'honor', 'gaji', 'menggaji', 'listrik', 'atk', 'alat tulis kantor',
    'konsumsi', 'konsumtif', 'air mineral', 'internet', 'sewa server',
    'operasional kantor', 'operasional', 'rapat', 'aset umum'
  ];

  if (kantong === KANTONG_SYARIAH.ZAKAT) {
    var kataKunciAshnaf = ['muallaf', 'mualaf', 'fakir', 'miskin', 'santunan', 'bantuan dai', 'fi sabilillah', 'fisabilillah', 'ibnu sabil', 'gharimin', 'riqab', 'ashnaf', 'asnaf'];
    var lolosAshnaf = false;
    for (var i = 0; i < kataKunciAshnaf.length; i++) {
      if (matchesWordBoundaryKeyword_(teks, kataKunciAshnaf[i])) {
        lolosAshnaf = true;
        break;
      }
    }

    var terlarangZakat = false;
    for (var z = 0; z < kataKunciTerlarang.length; z++) {
      if (matchesWordBoundaryKeyword_(teks, kataKunciTerlarang[z])) {
        terlarangZakat = true;
        break;
      }
    }

    if (!lolosAshnaf || terlarangZakat) {
      return {
        valid: false,
        code: 'SHARIA_GUARD',
        error: 'PELANGGARAN SYARIAH: Dana Zakat hanya berhak disalurkan kepada 8 Ashnaf (termasuk Muallaf Care & Bantuan Da\'i Pedalaman). Tidak boleh digunakan untuk operasional kantor, konsumsi rapat, atau pembelian aset umum.'
      };
    }
  }

  if (kantong === KANTONG_SYARIAH.WAKAF) {
    for (var j = 0; j < kataKunciTerlarang.length; j++) {
      if (matchesWordBoundaryKeyword_(teks, kataKunciTerlarang[j])) {
        return {
          valid: false,
          code: 'SHARIA_GUARD',
          error: 'PELANGGARAN SYARIAH: Dana Wakaf terikat secara hukum syariat untuk pengadaan aset fisik permanen atau wakaf produktif, bukan biaya konsumtif habis pakai.'
        };
      }
    }
  }

  return { valid: true };
}
