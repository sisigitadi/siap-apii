/**
 * SIAP APII v3.2.0 Enterprise - ShariaGuard.gs
 * Benteng Fiqih Kas & Validasi 4 Kantong Syariah (Zakat, Infaq Dakwah, Wakaf, Amil)
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII) - SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023
 */

var KANTONG_SYARIAH = {
  ZAKAT: 'ZAKAT',
  INFAQ_DAKWAH: 'INFAQ_DAKWAH',
  WAKAF: 'WAKAF',
  AMIL_OPERASIONAL: 'AMIL_OPERASIONAL'
};

function validateShariaDisbursement(kantongSyariah, kategoriPengeluaran, keperluanText) {
  var kantong = (kantongSyariah || '').toUpperCase();
  var teks = ((kategoriPengeluaran || '') + ' ' + (keperluanText || '')).toLowerCase();

  if (kantong === KANTONG_SYARIAH.ZAKAT) {
    var kataKunciAshnaf = ['muallaf', 'mualaf', 'fakir', 'miskin', 'santunan', 'bantuan dai', 'fi sabilillah', 'fisabilillah', 'ibnu sabil', 'gharimin', 'riqab', 'ashnaf', 'asnaf'];
    var lolosAshnaf = false;
    for (var i = 0; i < kataKunciAshnaf.length; i++) {
      if (teks.indexOf(kataKunciAshnaf[i]) !== -1) {
        lolosAshnaf = true;
        break;
      }
    }

    if (!lolosAshnaf) {
      return {
        valid: false,
        code: 'SHARIA_GUARD',
        error: 'PELANGGARAN SYARIAH: Dana Zakat hanya berhak disalurkan kepada 8 Ashnaf (termasuk Muallaf Care & Bantuan Da\'i Pedalaman). Tidak boleh digunakan untuk operasional kantor, konsumsi rapat, atau pembelian aset umum.'
      };
    }
  }

  if (kantong === KANTONG_SYARIAH.WAKAF) {
    var kataKunciBukanWakaf = ['makan', 'snack', 'bensin', 'pulsa', 'honor', 'gaji', 'listrik', 'atk', 'konsumsi', 'air', 'internet', 'sewa server', 'operasional rutin'];
    for (var j = 0; j < kataKunciBukanWakaf.length; j++) {
      if (teks.indexOf(kataKunciBukanWakaf[j]) !== -1) {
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
