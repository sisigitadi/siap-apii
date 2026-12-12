/**
 * SIAP APII v3.3.0 Enterprise - HijriEngine.gs
 * Mesin Konversi Penanggalan Hijriah Otomatis Standar Kemenag RI / Ummul Qura
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var NAMA_BULAN_HIJRIAH = [
  'Muharram', 'Safar', 'Rabiul Awwal', 'Rabiul Akhir',
  'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Sya\'ban',
  'Ramadhan', 'Syawwal', 'Dzulqa\'dah', 'Dzulhijjah'
];

var NAMA_BULAN_MASEHI = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function getJakartaDateParts_(d) {
  if (typeof Utilities !== 'undefined' && typeof Utilities.formatDate === 'function') {
    var ymd = Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd').split('-');
    return {
      year: parseInt(ymd[0], 10),
      month: parseInt(ymd[1], 10),
      day: parseInt(ymd[2], 10)
    };
  }
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate()
  };
}

/**
 * Konversi Tanggal Gregorian (Masehi) ke Penanggalan Hijriah
 * Menggunakan Intl Ummul Qura (Asia/Jakarta) dengan fallback Kuwaiti tabular yang akurat.
 */
function getHijriDate(dateObj) {
  var d = dateObj ? new Date(dateObj) : new Date();
  if (isNaN(d.getTime())) d = new Date();

  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
      var fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Jakarta'
      });
      var parts = fmt.formatToParts(d);
      var hDay = 0;
      var hMonthNum = 0;
      var hYear = 0;
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'day') hDay = parseInt(parts[i].value, 10);
        else if (parts[i].type === 'month') hMonthNum = parseInt(parts[i].value, 10);
        else if (parts[i].type === 'year') hYear = parseInt(parts[i].value, 10);
      }
      if (hDay >= 1 && hDay <= 30 && hMonthNum >= 1 && hMonthNum <= 12 && hYear >= 1300 && hYear <= 1700) {
        var hMonthIdx = hMonthNum - 1;
        return {
          day: hDay,
          monthIndex: hMonthIdx,
          monthName: NAMA_BULAN_HIJRIAH[hMonthIdx],
          year: hYear,
          formatted: hDay + ' ' + NAMA_BULAN_HIJRIAH[hMonthIdx] + ' ' + hYear + ' H'
        };
      }
    }
  } catch (e) {
    if (typeof Logger !== 'undefined') {
      Logger.log('HijriEngine Intl fallback: ' + e.message);
    }
  }

  var g = getJakartaDateParts_(d);
  var m = g.month;
  var y = g.year;
  var day = g.day;
  if (m < 3) {
    y -= 1;
    m += 12;
  }
  var a = Math.floor(y / 100);
  var b = 2 - a + Math.floor(a / 4);
  if (y < 1583) b = 0;
  var jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;

  var l = jd - 1948440 + 10632;
  var n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  var j = (Math.floor((10985 - l) / 5316)) * (Math.floor((50 * l) / 17719)) +
    (Math.floor(l / 5670)) * (Math.floor((43 * l) / 15238));
  l = l - (Math.floor((30 - j) / 15)) * (Math.floor((17719 * j) / 50)) -
    (Math.floor(j / 16)) * (Math.floor((15238 * j) / 43)) + 29;
  var rawMonthNum = Math.floor((24 * l) / 709);
  var hMonthIdxFb = Math.max(0, Math.min(11, rawMonthNum - 1));
  var hDayFb = Math.max(1, Math.min(30, l - Math.floor((709 * (hMonthIdxFb + 1)) / 24)));
  var hYearFb = 30 * n + j - 30;

  return {
    day: hDayFb,
    monthIndex: hMonthIdxFb,
    monthName: NAMA_BULAN_HIJRIAH[hMonthIdxFb],
    year: hYearFb,
    formatted: hDayFb + ' ' + NAMA_BULAN_HIJRIAH[hMonthIdxFb] + ' ' + hYearFb + ' H'
  };
}

/**
 * Format Penanggalan Dwi-Kalender Resmi untuk KOP Naskah Dinas APII
 * Contoh: "Jakarta Pusat, 25 Jumadil Akhir 1448 H / 05 Desember 2026 M"
 */
function formatOfficialDateKop(kota, dateObj) {
  var d = dateObj ? new Date(dateObj) : new Date();
  if (isNaN(d.getTime())) d = new Date();
  var hijri = getHijriDate(d);
  var g = getJakartaDateParts_(d);
  var mDay = g.day;
  var mMonthName = NAMA_BULAN_MASEHI[g.month - 1];
  var mYear = g.year;
  var padDay = mDay < 10 ? '0' + mDay : '' + mDay;

  var kotaName = kota || 'Jakarta Pusat';
  return kotaName + ', ' + hijri.formatted + ' / ' + padDay + ' ' + mMonthName + ' ' + mYear + ' M';
}

