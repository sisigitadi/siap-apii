/**
 * SIAP APII v3.4.0 - Public Website Application Controller
 * Yayasan Apologet Islam Indonesia
 * Pengembang: Sigit Adi Irianto (https://wa.me/6281358575678 | sigitadi.id)
 * Continuous Scroll, Public Config Sync, Infaq 4-Kantong QRIS, Verification Hub
 */

const PublicApp = (() => {
  function sha256Hex(input) {
    const str = String(input == null ? '' : input);
    let bytes;
    if (typeof TextEncoder !== 'undefined') {
      bytes = Array.from(new TextEncoder().encode(str));
    } else {
      const utf8 = unescape(encodeURIComponent(str));
      bytes = [];
      for (let i = 0; i < utf8.length; i++) {
        bytes.push(utf8.charCodeAt(i));
      }
    }

    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) {
      bytes.push(0x00);
    }

    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    bytes.push((highBits >>> 24) & 0xff, (highBits >>> 16) & 0xff, (highBits >>> 8) & 0xff, highBits & 0xff);
    bytes.push((lowBits >>> 24) & 0xff, (lowBits >>> 16) & 0xff, (lowBits >>> 8) & 0xff, lowBits & 0xff);

    const w = new Array(64);
    for (let i = 0; i < bytes.length; i += 64) {
      for (let t = 0; t < 16; t++) {
        const j = i + t * 4;
        w[t] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let t = 16; t < 64; t++) {
        const s0 = (((w[t - 15] >>> 7) | (w[t - 15] << 25)) ^ ((w[t - 15] >>> 18) | (w[t - 15] << 14)) ^ (w[t - 15] >>> 3)) >>> 0;
        const s1 = (((w[t - 2] >>> 17) | (w[t - 2] << 15)) ^ ((w[t - 2] >>> 19) | (w[t - 2] << 13)) ^ (w[t - 2] >>> 10)) >>> 0;
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }

      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
        const ch = ((e & f) ^ ((~e) & g)) >>> 0;
        const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
        const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
        const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      H[0] = (H[0] + a) >>> 0;
      H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0;
      H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0;
      H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0;
      H[7] = (H[7] + h) >>> 0;
    }

    return H.map(v => v.toString(16).padStart(8, '0')).join('');
  }

  function hashConsultToken(token) {
    return sha256Hex(String(token || '') + ':APII_CONSULT');
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function maskNik(nik) {
    const raw = String(nik || '').trim();
    if (!raw) return '****************';
    if (raw.includes('*')) return raw;
    if (raw.length <= 8) return raw.substring(0, 2) + '****';
    return raw.substring(0, 4) + '********' + raw.substring(raw.length - 4);
  }

  function createMonogramAvatar(name, seedStr = '') {
    const clean = String(name || 'APII').replace(/^(Ust\.?|H\.?|Hj\.?|Drs\.?|Prof\.?|Dr\.?|Adv\.?)\s+/gi, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const initials = parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : (clean.substring(0, 2).toUpperCase() || 'AP');
    const palette = ['#1B1712', '#9A3412', '#7C2D12', '#4A4238', '#143D17'];
    let sum = 0;
    const key = String(name || '') + String(seedStr || '');
    for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);
    const bg = palette[sum % palette.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" rx="0" fill="${bg}"/><rect x="12" y="12" width="176" height="176" fill="none" stroke="#C49A6C" stroke-width="2" opacity="0.75"/><text x="100" y="114" text-anchor="middle" font-family="Jost, sans-serif" font-size="68" font-weight="700" fill="#FAF6EC">${escapeHtml(initials)}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function generateQrSvg(payloadStr, size = 210) {
    const val = String(payloadStr || 'APII-VERIF');
    if (typeof window !== 'undefined' && window.QrLib && typeof window.QrLib.toSvg === 'function') {
      return window.QrLib.toSvg(val, {
        size,
        fg: '#1B1712',
        bg: '#FAF6EC',
        quietZone: 3,
        ariaLabel: 'Kode QR Resmi APII'
      });
    }
    const hash = sha256Hex(val);
    const modules = 25;
    const pad = 2;
    const cell = 8;
    const total = (modules + pad * 2) * cell;
    let rects = '';
    const finders = [{ r: 0, c: 0 }, { r: 0, c: modules - 7 }, { r: modules - 7, c: 0 }];
    finders.forEach(f => {
      const x = (f.c + pad) * cell;
      const y = (f.r + pad) * cell;
      rects += `<rect x="${x}" y="${y}" width="${7 * cell}" height="${7 * cell}" fill="#1B1712"/>`;
      rects += `<rect x="${x + cell}" y="${y + cell}" width="${5 * cell}" height="${5 * cell}" fill="#FAF6EC"/>`;
      rects += `<rect x="${x + 2 * cell}" y="${y + 2 * cell}" width="${3 * cell}" height="${3 * cell}" fill="#1B1712"/>`;
    });
    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) {
        if ((r < 8 && c < 8) || (r < 8 && c >= modules - 8) || (r >= modules - 8 && c < 8)) continue;
        const nibble = parseInt(hash[(r * modules + c) % hash.length], 16) || 0;
        if (((nibble + r + c) % 3) === 0) {
          rects += `<rect x="${(c + pad) * cell}" y="${(r + pad) * cell}" width="${cell}" height="${cell}" fill="#1B1712"/>`;
        }
      }
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" role="img" aria-label="Kode QR Verifikasi APII"><rect width="${total}" height="${total}" fill="#FAF6EC"/>${rects}</svg>`;
  }

  function resolveInfaqQrDisplay(bank, tenant, fallbackText, amt, refCode, size = 210) {
    const tName = (tenant && tenant.name ? tenant.name : 'APII').toUpperCase();
    const bName = (bank && bank.accountName ? bank.accountName : 'YAYASAN APOLOGET ISLAM INDONESIA').toUpperCase();
    const qrisPayload = String((bank && bank.qrisPayload) || '').trim();
    const qrisImageUrl = String((bank && bank.qrisImageUrl) || '').trim();

    if (qrisPayload && typeof window !== 'undefined' && window.QrLib && typeof window.QrLib.buildDynamicQris === 'function') {
      const dyn = window.QrLib.buildDynamicQris(qrisPayload, amt, refCode);
      if (dyn && dyn.ok && dyn.payload) {
        return {
          mode: 'EMVCO',
          html: generateQrSvg(dyn.payload, size),
          heading: 'QRIS STANDAR NASIONAL',
          badge: 'GPN / BI',
          label: (bank && bank.qrisText) || `QRIS ${dyn.merchantName || tName}`,
          caption: 'Pindai melalui m-Banking atau dompet digital berlogo QRIS.'
        };
      }
    }

    if (qrisImageUrl && /^https:\/\//i.test(qrisImageUrl)) {
      return {
        mode: 'IMAGE',
        html: `<img src="${escapeHtml(qrisImageUrl)}" alt="Kartu QRIS Resmi ${escapeHtml(bName)}" width="${size}" height="${size}" class="max-w-full h-auto object-contain"/>`,
        heading: 'QRIS STANDAR NASIONAL',
        badge: 'GPN / BI',
        label: (bank && bank.qrisText) || `QRIS ${tName}`,
        caption: 'Pindai melalui m-Banking atau dompet digital berlogo QRIS.'
      };
    }

    return {
      mode: 'REF_QR',
      html: generateQrSvg(fallbackText, size),
      heading: 'KODE REFERENSI TRANSFER',
      badge: 'VERIFIKASI MANUAL',
      label: `REFERENSI ${(bank && bank.name ? bank.name : 'REKENING RESMI').toUpperCase()} ${tName}`,
      caption: 'Kode ini membantu Bendahara mencocokkan pembayaran. Transfer hanya ke rekening resmi yang tercantum di samping.'
    };
  }

  function parseDate(str) {
    if (!str) return new Date();
    if (str instanceof Date) return str;
    const s = String(str).trim();
    const m = s.match(/^(\d{2})-(\d{2})-(\d{4})(.*)$/);
    if (m) {
      return new Date(`${m[3]}-${m[2]}-${m[1]}${m[4] ? m[4].replace(' ', 'T') : 'T00:00:00'}`);
    }
    return new Date(s);
  }

  function formatTanggal(d = new Date()) {
    const date = (d instanceof Date) ? d : parseDate(d);
    if (isNaN(date.getTime())) return String(d);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  }

  function formatWaktu(d = new Date()) {
    const date = (d instanceof Date) ? d : parseDate(d);
    if (isNaN(date.getTime())) return String(d);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    const secs = String(date.getSeconds()).padStart(2, '0');
    return `${day}-${month}-${year} ${hours}:${mins}:${secs}`;
  }

  const CANONICAL_SEED_SURAT = {
    'SRT-001': {
      nomorSurat: '005/SM-DPP-APII/XI/2026',
      perihal: 'Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026',
      isiSurat: 'Memberikan mandat penuh kepada nama tertera di atas untuk mewakili Dewan Pengurus Pusat Yayasan Apologet Islam Indonesia dalam forum Dialog Teologi dan Kristologi Komparatif Nasional 2026 di Jakarta Islamic Centre.',
      legacyHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    },
    'SRT-003': {
      nomorSurat: '002/UND-DPW-JABO/XI/2026',
      perihal: 'Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek',
      isiSurat: 'Mengharap kehadiran seluruh kader dan relawan dalam rangka koordinasi bulanan dan santunan berkala binaan muallaf se-Jabodetabek.',
      legacyHash: 'f2d4c6e8101214161820abcdefabcdef1234567890abcdef1234567890abcdef'
    }
  };

  function slugify(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'artikel-apii';
  }

  function buildInitialSharedDb() {
    const srt1No = '005/SM-DPP-APII/XI/2026';
    const srt1Perihal = 'Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026';
    const srt1Isi = 'Memberikan mandat penuh kepada nama tertera di atas untuk mewakili Dewan Pengurus Pusat Yayasan Apologet Islam Indonesia dalam forum Dialog Teologi dan Kristologi Komparatif Nasional 2026 di Jakarta Islamic Centre.';

    const srt2No = '006/SK-DPP-APII/XI/2026';
    const srt2Perihal = 'Surat Keputusan Pengesahan Susunan Pengurus DPW APII Jabodetabek 2026-2031';
    const srt2Isi = 'Menimbang, Mengingat AD/ART APII 16 Bab, dan Memutuskan: Mengesahkan secara definitif susunan personalia DPW Yayasan APII Jabodetabek.';

    const srt3No = '002/UND-DPW-JABO/XI/2026';
    const srt3Perihal = 'Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek';
    const srt3Isi = 'Mengharap kehadiran seluruh kader dan relawan dalam rangka koordinasi bulanan dan santunan berkala binaan muallaf se-Jabodetabek.';

    return {
      surat: [
        {
          id: 'SRT-001',
          tenantId: 'DPP_PUSAT',
          nomorSurat: srt1No,
          tipe: 'SURAT_MANDAT',
          kodePerihal: 'SM',
          perihal: srt1Perihal,
          tujuan: 'Ust. Dani Ramadhan, M.Ag. (Kadiv Litbang APII)',
          tanggalMasehi: '09-11-2026',
          tanggalHijriah: '29 Jumadil Ula 1448 H',
          klasifikasi: 'Penting',
          tingkatKeamanan: 'Biasa',
          lampiran: '1 Berkas TOR',
          isiSurat: srt1Isi,
          status: 'APPROVED',
          statusSignature: 'APPROVED',
          signedBy: 'Ustadz Dio Pratama (Ketua Umum DPP)',
          signedAt: '09-11-2026 09:30',
          hashSha256: sha256Hex(srt1No + srt1Perihal + srt1Isi),
          pdfDriveUrl: 'https://drive.google.com/apii/01_SURAT_KELUAR/SRT-001.pdf',
          createdBy: 'Ust. M. Ridwan, S.Pd.I.'
        },
        {
          id: 'SRT-002',
          tenantId: 'DPP_PUSAT',
          nomorSurat: srt2No,
          tipe: 'SK_KEPENGURUSAN',
          kodePerihal: 'SK',
          perihal: srt2Perihal,
          tujuan: 'Dewan Pengurus Wilayah APII Jabodetabek',
          tanggalMasehi: '08-11-2026',
          tanggalHijriah: '28 Jumadil Ula 1448 H',
          klasifikasi: 'Sangat Penting',
          tingkatKeamanan: 'Biasa',
          lampiran: '1 Lembar Tabel Susunan Pengurus',
          isiSurat: srt2Isi,
          status: 'AJUKAN',
          statusSignature: 'PENDING_KETUA',
          signedBy: 'Diajukan oleh Sekretaris Umum',
          signedAt: null,
          hashSha256: sha256Hex(srt2No + srt2Perihal + srt2Isi),
          pdfDriveUrl: '#',
          createdBy: 'Ust. M. Ridwan, S.Pd.I.'
        },
        {
          id: 'SRT-003',
          tenantId: 'DPW_JABO',
          nomorSurat: srt3No,
          tipe: 'SURAT_UNDANGAN',
          kodePerihal: 'UND',
          perihal: srt3Perihal,
          tujuan: 'Seluruh Pembina & Relawan Muallaf APII Jabodetabek',
          tanggalMasehi: '07-11-2026',
          tanggalHijriah: '27 Jumadil Ula 1448 H',
          klasifikasi: 'Biasa',
          tingkatKeamanan: 'Biasa',
          lampiran: '-',
          isiSurat: srt3Isi,
          status: 'APPROVED',
          statusSignature: 'APPROVED',
          signedBy: 'Ust. Bambang Hidayat, M.Si. (Ketua DPW Jabodetabek)',
          signedAt: '07-11-2026 14:15',
          hashSha256: sha256Hex(srt3No + srt3Perihal + srt3Isi),
          pdfDriveUrl: 'https://drive.google.com/apii/01_SURAT_KELUAR/SRT-003.pdf',
          createdBy: 'Ust. Irwan Setiawan'
        }
      ],
      suratMasuk: [
        {
          id: 'SMK-001',
          tenantId: 'DPP_PUSAT',
          noAgenda: 'AGD/2026/XI/018',
          asalSurat: 'Kementerian Agama RI - Ditjen Bimas Islam',
          noSuratAsli: 'B-421/Setjen/BimasIslam/XI/2026',
          tglSurat: '08-11-2026',
          tglTerima: '09-11-2026',
          perihal: 'Permohonan Narasumber Dialog Literasi Apologetika & Kerukunan',
          ringkasan: 'Permohonan kehadiran narasumber pakar teologi komparatif dalam dialog antar-tokoh agama.',
          pdfFileUrl: '#',
          statusDisposisi: 'PENDING_KETUA',
          drafRekomendasiSekretaris: 'Rekomendasi Sekretaris: Hadiri dan tugaskan Kadiv Litbang serta siapkan bahan naskah kajian dalil.',
          targetDivisi: ['litbang', 'humas'],
          tingkatUrgensi: 'SEGERA',
          instruksiKetua: '',
          batasWaktu: '14-11-2026',
          catatanTambahan: '',
          parafKetua: null,
          laporanTindakLanjut: '',
          laporanPerDivisi: {}
        }
      ],
      kas: {
        balances: {
          DPP_PUSAT: {
            AMIL_OPERASIONAL: 42850000,
            ZAKAT: 85200000,
            INFAQ_DAKWAH: 63100000,
            WAKAF: 145000000
          },
          DPW_JABO: {
            AMIL_OPERASIONAL: 12500000,
            ZAKAT: 24000000,
            INFAQ_DAKWAH: 18500000,
            WAKAF: 35000000
          }
        },
        transactions: [
          {
            id: 'SAW-DPP-INF',
            tenantId: 'DPP_PUSAT',
            tanggal: '01-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'INFAQ_DAKWAH',
            kategori: 'Saldo Awal',
            nominal: 48100000,
            noVoucher: 'SALDO-AWAL-DPP-INF',
            noKwitansi: 'KW-SAW-DPP-001',
            keterangan: 'Saldo Awal Kas Infaq Dakwah DPP Pusat',
            pihakTerkait: 'Buku Kas Umum DPP Pusat',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Syamsuddin, S.E., Ak.',
            approvedKetuaBy: 'Ustadz Dio Pratama',
            buktiUrl: '#'
          },
          {
            id: 'SAW-DPP-ZKT',
            tenantId: 'DPP_PUSAT',
            tanggal: '01-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'ZAKAT',
            kategori: 'Saldo Awal',
            nominal: 85200000,
            noVoucher: 'SALDO-AWAL-DPP-ZKT',
            noKwitansi: 'KW-SAW-DPP-002',
            keterangan: 'Saldo Awal Kas Zakat Maal DPP Pusat',
            pihakTerkait: 'Buku Kas Umum DPP Pusat',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Syamsuddin, S.E., Ak.',
            approvedKetuaBy: 'Ustadz Dio Pratama',
            buktiUrl: '#'
          },
          {
            id: 'SAW-DPP-WKF',
            tenantId: 'DPP_PUSAT',
            tanggal: '01-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'WAKAF',
            kategori: 'Saldo Awal',
            nominal: 145000000,
            noVoucher: 'SALDO-AWAL-DPP-WKF',
            noKwitansi: 'KW-SAW-DPP-003',
            keterangan: 'Saldo Awal Kas Wakaf Produktif Studio DPP Pusat',
            pihakTerkait: 'Buku Kas Umum DPP Pusat',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Syamsuddin, S.E., Ak.',
            approvedKetuaBy: 'Ustadz Dio Pratama',
            buktiUrl: '#'
          },
          {
            id: 'SAW-DPP-AML',
            tenantId: 'DPP_PUSAT',
            tanggal: '01-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'AMIL_OPERASIONAL',
            kategori: 'Saldo Awal',
            nominal: 46350000,
            noVoucher: 'SALDO-AWAL-DPP-AML',
            noKwitansi: 'KW-SAW-DPP-004',
            keterangan: 'Saldo Awal Kas Operasional Amil DPP Pusat',
            pihakTerkait: 'Buku Kas Umum DPP Pusat',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Syamsuddin, S.E., Ak.',
            approvedKetuaBy: 'Ustadz Dio Pratama',
            buktiUrl: '#'
          },
          {
            id: 'TRX-001',
            tenantId: 'DPP_PUSAT',
            tanggal: '09-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'INFAQ_DAKWAH',
            kategori: 'Infaq Dakwah Tematik',
            nominal: 15000000,
            noVoucher: 'BKM-202611-001',
            noKwitansi: 'KWT-BKM-202611-001',
            keterangan: 'Infaq Program Safari Dakwah Kristologi Komparatif',
            pihakTerkait: 'Hamba Allah (Transfer BSI Kas Pusat)',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Syamsuddin, S.E., Ak.',
            approvedKetuaBy: 'Ustadz Dio Pratama',
            buktiUrl: '#'
          },
          {
            id: 'TRX-002',
            tenantId: 'DPP_PUSAT',
            tanggal: '08-11-2026',
            tipe: 'KELUAR',
            kantongSyariah: 'AMIL_OPERASIONAL',
            kategori: 'Operasional Server & Digitalisasi',
            nominal: 3500000,
            noVoucher: 'BKK-202611-001',
            noKwitansi: 'KWT-BKK-202611-001',
            keterangan: 'Biaya Sewa Server Cloud, Domain & Zoom Pro Dakwah Nov 2026',
            pihakTerkait: 'Divisi Sosmed & Digital',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Syamsuddin, S.E., Ak.',
            approvedKetuaBy: 'Ustadz Dio Pratama',
            buktiUrl: '#'
          },
          {
            id: 'TRX-003',
            tenantId: 'DPP_PUSAT',
            tanggal: '09-11-2026',
            tipe: 'KELUAR',
            kantongSyariah: 'ZAKAT',
            kategori: 'Santunan Muallaf & Fisabilillah',
            nominal: 7500000,
            noVoucher: 'DRAFT-KEU-003',
            noKwitansi: 'PENDING',
            keterangan: 'Bantuan Darurat Biaya Hidup & Hukum Muallaf Terancam Pengusiran (Ashnaf Muallaf & Fisabilillah)',
            pihakTerkait: 'Divisi Hukum & Advokasi (LBH APII)',
            metode: 'TUNAI',
            statusApproval: 'VERIFIKASI_BENDAHARA',
            verifiedBendaharaBy: 'H. Syamsuddin, S.E., Ak.',
            approvedKetuaBy: null,
            buktiUrl: '#'
          },
          {
            id: 'SAW-JABO-ZKT',
            tenantId: 'DPW_JABO',
            tanggal: '01-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'ZAKAT',
            kategori: 'Saldo Awal',
            nominal: 24000000,
            noVoucher: 'SALDO-AWAL-JABO-ZKT',
            noKwitansi: 'KW-SAW-JABO-001',
            keterangan: 'Saldo Awal Kas Zakat DPW Jabodetabek',
            pihakTerkait: 'Buku Kas Umum DPW Jabodetabek',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Achmad Syafi\'i, S.T.',
            approvedKetuaBy: 'Ust. Bambang Hidayat, M.Si.',
            buktiUrl: '#'
          },
          {
            id: 'SAW-JABO-WKF',
            tenantId: 'DPW_JABO',
            tanggal: '01-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'WAKAF',
            kategori: 'Saldo Awal',
            nominal: 35000000,
            noVoucher: 'SALDO-AWAL-JABO-WKF',
            noKwitansi: 'KW-SAW-JABO-002',
            keterangan: 'Saldo Awal Kas Wakaf DPW Jabodetabek',
            pihakTerkait: 'Buku Kas Umum DPW Jabodetabek',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Achmad Syafi\'i, S.T.',
            approvedKetuaBy: 'Ust. Bambang Hidayat, M.Si.',
            buktiUrl: '#'
          },
          {
            id: 'SAW-JABO-AML',
            tenantId: 'DPW_JABO',
            tanggal: '01-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'AMIL_OPERASIONAL',
            kategori: 'Saldo Awal',
            nominal: 12500000,
            noVoucher: 'SALDO-AWAL-JABO-AML',
            noKwitansi: 'KW-SAW-JABO-003',
            keterangan: 'Saldo Awal Kas Operasional Amil DPW Jabodetabek',
            pihakTerkait: 'Buku Kas Umum DPW Jabodetabek',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Achmad Syafi\'i, S.T.',
            approvedKetuaBy: 'Ust. Bambang Hidayat, M.Si.',
            buktiUrl: '#'
          },
          {
            id: 'TRX-007',
            tenantId: 'DPW_JABO',
            tanggal: '09-11-2026',
            tipe: 'MASUK',
            kantongSyariah: 'INFAQ_DAKWAH',
            kategori: 'Infaq Dakwah Wilayah',
            nominal: 18500000,
            noVoucher: 'BKM-202611-101',
            noKwitansi: 'KW-IN-202611-101',
            keterangan: 'Penerimaan Infaq Safari Dakwah Jabodetabek',
            pihakTerkait: 'Donatur Wilayah Jabodetabek',
            metode: 'TRANSFER_BANK',
            statusApproval: 'APPROVED',
            verifiedBendaharaBy: 'H. Achmad Syafi\'i, S.T.',
            approvedKetuaBy: 'Ust. Bambang Hidayat, M.Si.',
            buktiUrl: '#'
          }
        ],
        closings: []
      },
      proker: [],
      anggota: [
        {
          id: 'MBR-001',
          tenantId: 'DPP_PUSAT',
          nia: 'APII-PUSAT-2026-00125',
          namaLengkap: 'Ust. Dani Ramadhan, M.Ag.',
          nik: '3171********0001',
          kota: 'Jakarta Pusat',
          wilayah: 'DPP Pusat (Nasional)',
          divisiMinat: 'litbang',
          tingkatLisensi: 3,
          keahlian: 'Kristologi Komparatif, Bahasa Ibrani & Manuskrip Kuno',
          status: 'APPROVED',
          tglTerbit: '15-01-2026',
          tglKedaluwarsa: '15-01-2031',
          telepon: '6281234567802',
          fotoUrl: createMonogramAvatar('Ust. Dani Ramadhan, M.Ag.', 'litbang'),
          ktpWatermarkUrl: '#',
          verifiedSekretarisAt: '14-01-2026 10:00',
          approvedKetuaAt: '15-01-2026 08:30',
          kodeEtikVersi: 'APII-ETIK-2026-V1'
        },
        {
          id: 'MBR-002',
          tenantId: 'DPP_PUSAT',
          nia: 'APII-PUSAT-2026-00126',
          namaLengkap: 'Ilham Kurniawan, S.I.Kom.',
          nik: '3275********0002',
          kota: 'Bekasi',
          wilayah: 'DPP Pusat (Nasional)',
          divisiMinat: 'humas',
          tingkatLisensi: 2,
          keahlian: 'Humas, Komunikasi Publik & Siaran Pers',
          status: 'APPROVED',
          tglTerbit: '10-02-2026',
          tglKedaluwarsa: '10-02-2031',
          telepon: '6281234567801',
          fotoUrl: createMonogramAvatar('Ilham Kurniawan, S.I.Kom.', 'humas'),
          ktpWatermarkUrl: '#',
          verifiedSekretarisAt: '09-02-2026 11:00',
          approvedKetuaAt: '10-02-2026 09:15',
          kodeEtikVersi: 'APII-ETIK-2026-V1'
        },
        {
          id: 'MBR-003',
          tenantId: 'DPW_JABO',
          nia: 'APII-JABO-2026-00042',
          namaLengkap: 'Ust. Zulkifli, S.Th.I.',
          nik: '3674********0003',
          kota: 'Tangerang Selatan',
          wilayah: 'DPW Jabodetabek',
          divisiMinat: 'dakwah',
          tingkatLisensi: 1,
          keahlian: 'Kajian Tauhid & Bimbingan Muallaf Pemula',
          status: 'VERIFIED_SEKRETARIS',
          tglTerbit: '08-11-2026',
          tglKedaluwarsa: '08-11-2031',
          telepon: '6281234567899',
          fotoUrl: createMonogramAvatar('Ust. Zulkifli, S.Th.I.', 'dakwah'),
          ktpWatermarkUrl: '#',
          verifiedSekretarisAt: '08-11-2026 16:00',
          approvedKetuaAt: null,
          kodeEtikVersi: 'APII-ETIK-2026-V1'
        }
      ],
      advokasi: [
        {
          id: 'ADV-001',
          tenantId: 'DPP_PUSAT',
          tiketNo: 'TIKET-LBH-202611-001',
          namaDai: 'Ust. Dani Ramadhan, M.Ag.',
          kontak: '6281234567802',
          lokasi: 'Bekasi Timur, Jawa Barat',
          kronologi: 'Menerima surat somasi terkait kutipan perbandingan ayat dalam kajian ilmiah tertutup.',
          urgensi: 'KILAT_DARURAT',
          buktiUrl: '#',
          status: 'TERBIT_SURAT_TUGAS',
          catatanLbh: 'Telah diterbitkan Surat Tugas Advokat No. 012/ST-LBH-APII/XI/2026.',
          updatedAt: '09-11-2026 11:30'
        },
        {
          id: 'ADV-002',
          tenantId: 'DPW_JABO',
          tiketNo: 'TIKET-LBH-202611-002',
          namaDai: 'Ust. Bambang Hidayat, M.Si.',
          kontak: '6281234567891',
          lokasi: 'Cilandak, Jakarta Selatan',
          kronologi: 'Permintaan pendampingan perlindungan saksi untuk muallaf baru.',
          urgensi: 'PENTING',
          buktiUrl: '#',
          status: 'MENUNGGU_TELAAH',
          catatanLbh: 'Berkas kronologi masuk dan sedang ditelaah oleh tim LBH APII Jabodetabek.',
          updatedAt: '09-11-2026 14:00'
        }
      ],
      tabayyun: [],
      muallaf: [
        {
          id: 'MLF-001',
          tenantId: 'DPP_PUSAT',
          regNo: 'APII-SYH-2026-0045',
          namaAsli: 'Christian Robertus Sihombing',
          namaHijrah: 'Muhammad Zayd Abdullah',
          tglSyahadat: '25-10-2026',
          tempatSyahadat: 'Markaz Dakwah Pusat APII, Jakarta',
          pembimbing: 'Ust. Yohanes Fachruddin (Kadiv Dakwah)',
          saksi1: 'Ust. Dani Ramadhan, M.Ag.',
          saksi2: 'H. Syamsuddin, S.E.',
          sertifikatUrl: 'https://drive.google.com/apii/08_MUALLAF_CARE/Piagam_Syahadat_Zayd.pdf',
          statusZakat: 'TERIMA_SANTUNAN_ZAKAT',
          nominalSantunan: 5000000,
          createdAt: '25-10-2026 15:30'
        },
        {
          id: 'MLF-002',
          tenantId: 'DPW_JABO',
          regNo: 'APII-SYH-2026-0046',
          namaAsli: 'Maria Fransisca Natalia',
          namaHijrah: 'Siti Maryam Shalihah',
          tglSyahadat: '02-11-2026',
          tempatSyahadat: 'Sekretariat DPW APII Jabodetabek',
          pembimbing: 'Ust. Bambang Hidayat, M.Si.',
          saksi1: 'Ust. Irwan Setiawan',
          saksi2: 'Fathur Rahman, S.Pd.',
          sertifikatUrl: 'https://drive.google.com/apii/08_MUALLAF_CARE/Piagam_Syahadat_Maryam.pdf',
          statusZakat: 'PROSES_PENGAJUAN',
          nominalSantunan: 3500000,
          createdAt: '02-11-2026 11:00'
        }
      ],
      attendance: [],
      assets: [],
      assetLoans: [],
      consultations: [
        {
          id: 'CSL-001',
          tenantId: 'DPP_PUSAT',
          tokenHash: hashConsultToken('tok_9a8b7c6d5e4f3a2b1c'),
          tiketNo: 'TKT-AQD-202611-001',
          topik: 'Ketuhanan Yesus & Naskah Yohanes 1:1',
          pertanyaan: 'Bagaimana bantahan ilmiah terhadap klaim bahwa Firman itu adalah Allah dalam Injil Yohanes 1:1 menurut kajian bahasa Yunani asli?',
          jawaban: 'Dalam teks Yunani kuno, kata "Theos" kedua tidak menggunakan artikel penentu (anarthrous), yang menunjukkan sifat/kualitas ilahi (divine quality) bukan identitas mutlak Dzat Allah.',
          status: 'TERJAWAB',
          createdAt: '08-11-2026 20:15',
          answeredAt: '09-11-2026 10:30',
          curatedBy: 'Divisi Litbang APII'
        },
        {
          id: 'CSL-002',
          tenantId: 'DPP_PUSAT',
          tokenHash: hashConsultToken('tok_112233445566778899'),
          tiketNo: 'TKT-AQD-202611-002',
          topik: 'Keraguan Syubhat Penyaliban',
          pertanyaan: 'Saya seorang mahasiswa yang sering diajak debat teologi mengenai QS An-Nisa 157. Mohon referensi kitab komparatif yang tepat.',
          jawaban: '',
          status: 'MENUNGGU_JAWABAN',
          createdAt: '09-11-2026 13:45',
          answeredAt: null,
          curatedBy: null
        }
      ],
      knowledgeBase: [],
      meetings: [],
      cms: [
        {
          id: 'CMS-001',
          slug: 'maklumat-dpp-apii-verifikasi-syariah',
          tenantId: 'DPP_PUSAT',
          judul: 'Maklumat Dewan Pengurus Pusat APII tentang Standar Verifikasi Syariah & Legalitas Dakwah',
          kategori: 'Maklumat',
          penulis: 'Sekretariat DPP APII',
          tanggal: '09-11-2026',
          ringkasan: 'Penegasan standar verifikasi dokumen, legalitas dakwah, dan transparansi kas Yayasan Apologet Islam Indonesia.',
          konten: 'Seluruh kegiatan penggalangan donasi, layanan advokasi, dan keanggotaan KTA dicatat terpusat di SIAP APII agar masyarakat dapat memeriksa keabsahannya secara aman.',
          status: 'PUBLISHED',
          views: 1420
        },
        {
          id: 'CMS-002',
          slug: 'kajian-komparatif-manuskrip-kuno',
          tenantId: 'DPP_PUSAT',
          judul: 'Kajian Komparatif: Membedah Otentisitas Manuskrip Kuno & Argumentasi Teologis Islam',
          kategori: 'Kristologi',
          penulis: 'Ust. Dani Ramadhan, M.Ag.',
          tanggal: '05-11-2026',
          ringkasan: 'Telaah kritis terhadap naskah Sinaiticus, Vaticanus, dan papirus awal dibandingkan tradisi mutawatir Al-Quran.',
          konten: 'Dalam diskursus teks suci, integritas transmisi lisan (hafalan mutawatir bersanad) dan tulisan menjadi batu uji keilmuan yang membedakan Al-Quran dari manuskrip kuno lain yang mengalami variasi penyalinan.',
          status: 'PUBLISHED',
          views: 3890
        },
        {
          id: 'CMS-003',
          slug: 'silaturahmi-akbar-muallaf-jabodetabek',
          tenantId: 'DPW_JABO',
          judul: 'Silaturahmi Akbar & Penyaluran Santunan Muallaf Binaan se-Jabodetabek',
          kategori: 'Program Wilayah',
          penulis: 'Humas DPW Jabodetabek',
          tanggal: '07-11-2026',
          ringkasan: 'DPW Jabodetabek menyalurkan paket kemandirian ekonomi dan pendampingan akidah bagi muallaf binaan.',
          konten: 'Melalui Kantong Kas Zakat Ashnaf Muallaf, DPW APII Jabodetabek menyelenggarakan pembinaan tauhid dasar serta dukungan advokasi keluarga bagi muallaf binaan di kawasan Jabodetabek.',
          status: 'PUBLISHED',
          views: 640
        }
      ],
      agenda: [
        {
          id: 'AGD-001',
          tenantId: 'DPP_PUSAT',
          day: '05',
          month: 'DES',
          eventDate: formatTanggal(new Date(Date.now() + 7 * 86400000)),
          isPast: false,
          category: 'SAFARI NASIONAL',
          title: 'Dialog Teologi & Kristologi Komparatif Nasional 2026',
          speaker: 'Ust. Dani Ramadhan, M.Ag. & Tim Asatidz DPP',
          location: 'Auditorium Jakarta Islamic Centre (JIC), Koja'
        },
        {
          id: 'AGD-002',
          tenantId: 'DPP_PUSAT',
          day: '12',
          month: 'DES',
          eventDate: formatTanggal(new Date(Date.now() + 14 * 86400000)),
          isPast: false,
          category: 'RAKORNAS',
          title: 'Rapat Kerja Nasional (Rakornas) I APII se-Indonesia',
          speaker: 'Dewan Pembina, Pengawas & Seluruh Ketua DPW',
          location: 'Grand Asrilia Hotel, Jakarta Pusat'
        },
        {
          id: 'AGD-004',
          tenantId: 'DPP_PUSAT',
          day: '18',
          month: 'NOV',
          eventDate: formatTanggal(new Date(Date.now() - 10 * 86400000)),
          isPast: true,
          category: 'ARSIP KEGIATAN',
          title: 'Seminar Nasional Metodologi Dakwah Apologetika (Arsip)',
          speaker: 'Ustadz Dio Pratama',
          location: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Jakarta Pusat'
        },
        {
          id: 'AGD-003',
          tenantId: 'DPW_JABO',
          day: '10',
          month: 'DES',
          eventDate: formatTanggal(new Date(Date.now() + 12 * 86400000)),
          isPast: false,
          category: 'KAJIAN PERKANTORAN',
          title: 'Kupas Tuntas Syubhat Akidah Modern & Teologi Rasional',
          speaker: 'Ust. Bambang Hidayat, M.Si.',
          location: 'Masjid Nurul Hidayah, SCBD Sudirman, Jakarta Selatan'
        }
      ],
      agendaRsvps: [],
      causes: [
        {
          id: 'CAU-001',
          tenantId: 'DPP_PUSAT',
          title: 'Pembangunan Studio Multimedia Dakwah & Pusat Riset Manuskrip Kuno APII',
          target: 250000000,
          current: 178450000,
          donorsCount: 1420,
          kantongSyariah: 'INFAQ_DAKWAH'
        },
        {
          id: 'CAU-002',
          tenantId: 'DPW_JABO',
          title: 'Operasional Shelter Darurat & Pembinaan 50 Muallaf Urban Jabodetabek',
          target: 120000000,
          current: 84500000,
          donorsCount: 890,
          kantongSyariah: 'ZAKAT'
        }
      ],
      drive: [],
      auditLogs: [],
      wilayah: [
        {
          code: 'DPP_PUSAT',
          name: 'DPP Pusat (Nasional)',
          slug: 'pusat',
          level: 'DPP',
          phone: '6281358575678',
          city: 'Jakarta Pusat',
          address: 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450',
          lat: -6.1856,
          lng: 106.8456,
          zoom: 14,
          isActive: true
        },
        {
          code: 'DPW_JABO',
          name: 'DPW Jabodetabek',
          slug: 'jabodetabek',
          level: 'DPW',
          phone: '6281234567891',
          city: 'Jakarta Selatan',
          address: 'Graha Dakwah DPW Jabodetabek, Jl. TB Simatupang No. 18, Jakarta Selatan 12560',
          lat: -6.2905,
          lng: 106.7949,
          zoom: 13,
          isActive: true
        }
      ]
    };
  }

  let activeTenant = null;
  let tenantHostResolution = 'normal';
  let watermarkedKtpBlob = null;
  let watermarkedKtpDataUrl = null;
  let watermarkedKtpMime = 'image/webp';
  let watermarkedKtpFileName = 'ktp-watermark.webp';
  let compressedPasfotoBlob = null;
  let compressedPasfotoDataUrl = null;
  let compressedPasfotoMime = 'image/webp';
  let compressedPasfotoFileName = 'pasfoto.webp';
  let currentQrisDraft = null;
  let currentModalWarta = [];
  let visitorRecorded = false;

  let activeRsvpAgenda = null;
  let toastTimer = null;
  let geoTileLoadingTimer = null;
  let wartaVisibleLimit = 2;
  let agendaVisibleLimit = 4;
  let scrollSpyObserver = null;
  let progressiveWartaObserver = null;
  let progressiveAgendaObserver = null;

  const DEFAULT_PUBLIC_CONFIG = {
    show_verifikasi: false,
    show_profil: true,
    show_warta: true,
    show_agenda: true,
    show_infaq: true,
    show_donasi: true,
    show_transparansi: true,
    show_daftar: true,
    show_peta: true,
    show_konsultasi: true,
    show_advokasi: true,
    show_kontak: true,
    kta_status: 'BUKA',
    kta_message: '',
    section_copy: {},
    section_order: ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'],
    module_layout: typeof window.PublicModuleLayoutDefaults === 'function' ? window.PublicModuleLayoutDefaults() : [],
    branding: { logo_url: './logo_apii.png', logo_dark_url: '', favicon_url: './logo_apii.png', hero_image_url: '', hero_image_alt: '', primary_color: '#155C39', secondary_color: '#0F4A2E', accent_color: '#C7A34A', surface_color: '#FAFAF7', font_family: 'Jost' }
  };

  const serverState = {
    organisasiName: '',
    publicConfig: null,
    wilayahStatus: 'idle',
    wilayahError: '',
    wilayah: [],
    contentStatus: 'idle',
    contentError: '',
    warta: [],
    wartaIsFallback: false,
    agendaStatus: 'idle',
    agendaError: '',
    agenda: [],
    agendaIsFallback: false,
    causesStatus: 'idle',
    causesError: '',
    causes: [],
    paymentAccountsStatus: 'idle',
    paymentAccountsError: '',
    paymentAccounts: [],
    kasStatus: 'idle',
    kasError: '',
    kasBalances: { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 },
    kasSaldoAwal: { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 },
    kasByWilayah: {},
    kasSaldoAwalByWilayah: {},
    kasReceipts: []
  };

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return false;
  }

  function renderDemoModeBanner() {
    const banner = document.getElementById('public-demo-mode-banner');
    if (!banner) return;
    const isPublishedSyntheticDemo = typeof window !== 'undefined' && /^\/siap-demo-live(?:\/|$)/.test(window.location.pathname);
    if (!isDemoMode() && !isPublishedSyntheticDemo) {
      banner.classList.add('hidden');
      if (banner.style) banner.style.display = 'none';
      return;
    }

    banner.classList.remove('hidden');
    if (banner.style) banner.style.display = 'flex';

    const message = document.getElementById('public-demo-mode-message');
    if (message && isPublishedSyntheticDemo && !isDemoMode()) {
      message.textContent = 'Demo publik · Seluruh data contoh bersifat sintetis dan bukan informasi operasional yang telah diverifikasi.';
    }

    const exitBtn = document.getElementById('btn-public-exit-demo');
    if (exitBtn) {
      const host = (typeof window !== 'undefined' && window.location && window.location.hostname)
        ? String(window.location.hostname).toLowerCase()
        : '';
      const isDedicatedDemoHost = /^(www\.)?siapii\.sigitadi\.id$/i.test(host);
      exitBtn.classList.toggle('hidden', isDedicatedDemoHost || isPublishedSyntheticDemo);
      if (!exitBtn.dataset.bound) {
        exitBtn.dataset.bound = '1';
        exitBtn.addEventListener('click', () => {
          try {
            if (typeof window !== 'undefined' && window.sessionStorage) {
              window.sessionStorage.removeItem(CONFIG.RUNTIME_SESSION_KEY || 'siap_apii_runtime_mode');
            }
            if (typeof window !== 'undefined' && window.location) {
              const url = new URL(window.location.href);
              url.searchParams.set('demo', '0');
              window.location.href = url.toString();
            }
          } catch (e) {}
        });
      }
    }
  }

  function setButtonBusy(btn, isBusy, busyLabel) {
    if (!btn) return;
    if (isBusy) {
      if (!btn.dataset.origHtml) {
        btn.dataset.origHtml = btn.innerHTML;
      }
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.classList.add('opacity-70', 'cursor-wait');
      if (busyLabel) {
        btn.innerHTML = `<span class="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true"></span><span>${escapeHtml(busyLabel)}</span>`;
      }
    } else {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      btn.classList.remove('opacity-70', 'cursor-wait');
      if (btn.dataset.origHtml) {
        btn.innerHTML = btn.dataset.origHtml;
      }
    }
  }

  function setFormError(elId, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!message) {
      el.textContent = '';
      el.classList.add('hidden');
      return;
    }
    el.textContent = message;
    el.classList.remove('hidden');
  }

  function renderLoadingStateHtml(message) {
    return `
      <div class="col-span-full p-6 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] flex items-center justify-center gap-3 text-xs text-[#4A4238]" role="status" aria-live="polite">
        <span class="inline-block w-4 h-4 border-2 border-[#9A3412] border-t-transparent rounded-full animate-spin shrink-0" aria-hidden="true"></span>
        <span class="font-medium">${escapeHtml(message)}</span>
      </div>
    `;
  }

  function renderEmptyStateHtml(message, sectionKey) {
    return `
      <div class="col-span-full p-6 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#4A4238]">
        <span>${escapeHtml(message)}</span>
        <button type="button" data-action="retry-section" data-section="${escapeHtml(sectionKey)}" class="min-h-[44px] px-4 py-2 border-[1.5px] border-[#1B1712] bg-[#F2ECDC] hover:bg-[#DCD5C2] text-[#1B1712] font-bold text-xs shrink-0 transition-colors">
          Muat Ulang
        </button>
      </div>
    `;
  }

  function renderErrorStateHtml(message, sectionKey) {
    return `
      <div class="col-span-full p-5 bg-[#FCEAEA] border-[1.5px] border-[#B3261E] text-[#1B1712] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs" role="alert">
        <div class="flex items-start gap-2">
          <span class="material-symbols-outlined text-[18px] text-[#9A2121] shrink-0" aria-hidden="true">error</span>
          <div>
            <strong class="block text-[#9A2121]">Gagal Memuat Data Server</strong>
            <span>${escapeHtml(message || 'Terjadi gangguan koneksi ke server API.')}</span>
          </div>
        </div>
        <button type="button" data-action="retry-section" data-section="${escapeHtml(sectionKey)}" class="min-h-[44px] px-4 py-2 bg-[#9A3412] hover:bg-[#7C2D12] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-xs shrink-0 transition-colors">
          Coba Lagi
        </button>
      </div>
    `;
  }

  let delegatedActionsBound = false;

  function setupDelegatedActions() {
    if (delegatedActionsBound || typeof document === 'undefined') return;
    delegatedActionsBound = true;

    document.addEventListener('click', (e) => {
      const targetEl = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!targetEl) return;
      const action = targetEl.getAttribute('data-action');
      if (!action) return;

      if (action === 'reload-server') {
        reloadServerData();
      } else if (action === 'retry-section') {
        retrySection(targetEl.getAttribute('data-section') || '');
      } else if (action === 'map-layer') {
        setGeoMapLayer(targetEl.getAttribute('data-layer') || 'roadmap');
      } else if (action === 'map-fitall') {
        fitAllGeoMarkers();
      } else if (action === 'map-zoom') {
        zoomGeoMap(Number(targetEl.getAttribute('data-delta') || 0));
      } else if (action === 'open-qris') {
        if (!resolveBankInfo().bank) {
          showToast('Tujuan pembayaran wilayah ini belum tersedia.');
        } else {
          openQrisConfirmModal();
        }
      } else if (action === 'qris-tab') {
        switchQrisTab(targetEl.getAttribute('data-tab') || 'qris');
      } else if (action === 'confirm-qris') {
        confirmQrisDonation();
      } else if (action === 'toggle-verif-sample') {
        toggleVerifSamplePanel();
      } else if (action === 'fill-verif-sample') {
        fillVerifSample(
          targetEl.getAttribute('data-verif-kind') || 'surat',
          targetEl.getAttribute('data-verif-value') || ''
        );
      } else if (action === 'retry-verify') {
        const fnName = targetEl.getAttribute('data-verify-fn') || '';
        const val = targetEl.getAttribute('data-verify-val') || '';
        const verifyMap = {
          verifySuratByInput,
          verifyKtaByInput,
          verifyKwitansiByInput,
          verifySyahadatByInput
        };
        if (verifyMap[fnName]) verifyMap[fnName](val);
      } else if (action === 'submit-consultation') {
        submitConsultation();
      } else if (action === 'check-consultation') {
        checkConsultationAnswer();
      } else if (action === 'submit-advokasi') {
        submitAdvokasiCrisis();
      } else if (action === 'close-modals') {
        closeAllModals();
      } else if (action === 'close-modals-home') {
        closeAllModals();
        if (typeof window !== 'undefined') window.location.hash = '#/';
      } else if (action === 'switch-tenant') {
        switchTenantManually(targetEl.getAttribute('data-tenant-slug') || 'pusat');
      } else if (action === 'focus-geo-tenant') {
        focusGeoTenant(targetEl.getAttribute('data-tenant-slug') || 'pusat');
      } else if (action === 'switch-tenant-close') {
        switchTenantManually(targetEl.getAttribute('data-tenant-slug') || 'pusat');
        closeAllModals();
      } else if (action === 'open-warta-modal') {
        e.preventDefault();
        openWartaModalBySlug(targetEl.getAttribute('data-warta-slug') || '');
      } else if (action === 'load-more-warta') {
        loadMoreWarta();
      } else if (action === 'load-more-agenda') {
        loadMoreAgenda();
      } else if (action === 'copy-warta-url') {
        copyWartaShareUrl(targetEl.getAttribute('data-share-url') || '');
      } else if (action === 'share-warta-url') {
        shareWartaUrl(targetEl.getAttribute('data-share-url') || '');
      } else if (action === 'open-agenda-rsvp') {
        openAgendaRsvpModal(targetEl.getAttribute('data-agenda-id') || '');
      } else if (action === 'confirm-agenda-promotion') {
        confirmAgendaPromotion();
      }
    });

    document.addEventListener('click', (e) => {
      const routeEl = e.target && e.target.closest ? e.target.closest('a[data-route]') : null;
      if (!routeEl) return;
      const route = routeEl.getAttribute('data-route') || '';
      if (!route) return;
      e.preventDefault();
      if (typeof window !== 'undefined' && window.location) {
        if (window.location.hash !== route) {
          window.location.hash = route;
        } else {
          handleRoute();
        }
      }
    });

    const heroForm = document.getElementById('hero-quick-verify-form');
    if (heroForm && !heroForm.dataset.bound) {
      heroForm.dataset.bound = '1';
      heroForm.addEventListener('submit', quickVerifyFromHero);
    }

    const regForm = document.getElementById('form-pendaftaran-anggota');
    if (regForm && !regForm.dataset.bound) {
      regForm.dataset.bound = '1';
      regForm.addEventListener('submit', submitRegistration);
    }

    const rsvpForm = document.getElementById('form-agenda-rsvp');
    if (rsvpForm && !rsvpForm.dataset.bound) {
      rsvpForm.dataset.bound = '1';
      rsvpForm.addEventListener('submit', submitAgendaRsvp);
    }
  }

  function registerServiceWorker() {
    try {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
      if (typeof window === 'undefined' || !window.location || window.location.protocol === 'file:') return;
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    } catch (e) {}
  }

  function init() {
    if (typeof document !== 'undefined' && !document.documentElement.dataset.publicMediaFallbackBound) {
      document.documentElement.dataset.publicMediaFallbackBound = 'true';
      document.addEventListener('error', (event) => {
        const image = event && event.target;
        if (!image || String(image.tagName || '').toUpperCase() !== 'IMG' || image.dataset.publicFallbackApplied) return;
        image.dataset.publicFallbackApplied = 'true';
        image.alt = image.alt ? `${image.alt} (gambar tidak tersedia)` : 'Gambar tidak tersedia';
        image.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"%3E%3Crect width="640" height="360" fill="%23e8ece8"/%3E%3Cpath d="M220 235l70-76 48 50 32-32 58 58H220z" fill="%23849a8d"/%3E%3Ccircle cx="278" cy="120" r="22" fill="%23c7a34a"/%3E%3Ctext x="320" y="290" fill="%23384b40" font-family="Arial,sans-serif" font-size="18" text-anchor="middle"%3EGambar tidak tersedia%3C/text%3E%3C/svg%3E';
        image.classList.add('public-media-unavailable');
      }, true);
    }
    renderDemoModeBanner();
    if (isDemoMode()) {
      ensureSharedDb();
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('storage', (ev) => {
          const storageKey = CONFIG.SHARED_STORAGE_KEY || 'siap_apii_shared_db_v3';
          if (!ev || ev.key === storageKey) {
            renderActiveTenantView();
          }
        });
      }
    }
    detectCurrentTenant();
    setupDelegatedActions();
    setupTenantSelectorDropdown();
    setupMobileNavDrawer();
    setupModalKeyboardHandlers();
    renderActiveTenantView();
    setupHashRouter();
    setupProgressiveLoadObservers();
    setupScrollSpy();
    setupKtpWatermarker();
    setupPasfotoCompressor();
    setupInfaqCalculator();
    setupVerificationHub();
    registerServiceWorker();

    if (!isDemoMode()) {
      loadServerWilayahAndData();
    }
  }

  function getSharedDb() {
    if (!isDemoMode()) {
      return {
        wilayah: serverState.wilayah.slice(),
        cms: serverState.warta.slice(),
        agenda: serverState.agenda.slice(),
        causes: serverState.causes.slice(),
        kas: {
          balances: Object.assign({}, serverState.kasByWilayah),
          transactions: []
        },
        surat: [],
        suratMasuk: [],
        anggota: [],
        muallaf: [],
        consultations: [],
        advokasi: []
      };
    }

    const key = CONFIG.SHARED_STORAGE_KEY || 'siap_apii_shared_db_v3';
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return ensureDbCollections(parsed);
        }
      }
    } catch (e) {
      console.warn('Gagal membaca shared db, melakukan seed ulang:', e);
    }
    const seed = buildInitialSharedDb();
    saveSharedDb(seed);
    return seed;
  }

  function ensureDbCollections(db) {
    if (!isDemoMode()) return db;
    const seed = buildInitialSharedDb();
    let changed = false;

    const requiredArrays = ['wilayah', 'surat', 'anggota', 'muallaf', 'cms', 'agenda', 'causes', 'consultations', 'advokasi'];
    requiredArrays.forEach(k => {
      if (!Array.isArray(db[k]) || db[k].length === 0) {
        db[k] = seed[k];
        changed = true;
      }
    });
    if (!Array.isArray(db.agendaRsvps)) {
      db.agendaRsvps = [];
      changed = true;
    }

    if (!db.kas || !db.kas.balances || !Array.isArray(db.kas.transactions)) {
      db.kas = seed.kas;
      changed = true;
    } else if (!db.kas.transactions.some(t => String(t.id || '').startsWith('SAW-'))) {
      db.kas.transactions = seed.kas.transactions;
      changed = true;
    }

    if (Array.isArray(db.cms)) {
      db.cms.forEach(c => {
        if (!c.slug && c.judul) {
          c.slug = slugify(c.judul);
          changed = true;
        }
      });
    }

    if (Array.isArray(db.wilayah)) {
      db.wilayah.forEach(w => {
        const seedW = seed.wilayah.find(sw => sw.code === w.code);
        const rawLat = w.lat === '' || w.lat === null || typeof w.lat === 'undefined' ? NaN : Number(w.lat);
        const rawLng = w.lng === '' || w.lng === null || typeof w.lng === 'undefined' ? NaN : Number(w.lng);
        if (seedW && (!Number.isFinite(rawLat) || !Number.isFinite(rawLng) || rawLat === 0 || rawLng === 0)) {
          w.lat = seedW.lat;
          w.lng = seedW.lng;
          w.zoom = seedW.zoom;
          changed = true;
        }
      });
    }

    if (changed) saveSharedDb(db);
    return db;
  }

  function ensureSharedDb() {
    if (!isDemoMode()) return null;
    return getSharedDb();
  }

  function saveSharedDb(db) {
    if (!isDemoMode()) return;
    try {
      localStorage.setItem(CONFIG.SHARED_STORAGE_KEY || 'siap_apii_shared_db_v3', JSON.stringify(db));
      return true;
    } catch (e) {
      console.error('Gagal menyimpan shared db:', e);
    }
  }

  function getAllActiveTenants() {
    const configMap = {};
    (CONFIG.TENANTS || []).forEach(t => {
      configMap[t.code] = t;
    });

    const pusatBase = configMap.DPP_PUSAT || CONFIG.TENANTS[0];
    let wilayahList = [];
    let settingsTenants = null;

    if (isDemoMode()) {
      const db = getSharedDb();
      wilayahList = (db.wilayah || []).filter(w => w.isActive !== false && (!w.decision || ['LIVE', 'PAUSED'].includes(w.decision.phase)));
      settingsTenants = db.settings && db.settings.tenants ? db.settings.tenants : null;
    } else if (serverState.wilayah.length > 0) {
      wilayahList = serverState.wilayah.filter(w => w.isActive !== false);
    } else {
      wilayahList = (CONFIG.TENANTS || []).map(t => ({
        code: t.code,
        name: t.name,
        slug: t.slug,
        level: t.level,
        phone: t.phone,
        city: t.city,
        address: t.address,
        lat: t.lat,
        lng: t.lng,
        zoom: t.zoom,
        isActive: true
      }));
    }

    return wilayahList.map(w => {
      const cfg = configMap[w.code] || {};
      const shortSlug = w.slug || w.code.toLowerCase().replace(/^dp[pw]_/, '');
      const settingsTenant = settingsTenants ? settingsTenants[w.code] : null;

      return {
        code: w.code,
        name: w.name || cfg.name || w.code,
        slug: shortSlug,
        slugAliases: w.slugAliases || [],
        shortCodeSlug: w.code.toLowerCase().replace(/^dp[pw]_/, ''),
        level: w.level || cfg.level || (w.code === 'DPP_PUSAT' ? 'DPP' : 'DPW'),
        badge: cfg.badge || (w.code === 'DPP_PUSAT' ? 'MARKAZ DAKWAH NASIONAL' : `WILAYAH ${String(w.name || '').toUpperCase()}`),
        headline: cfg.headline || `${w.name} - Yayasan Apologet Islam Indonesia`,
        subheadline: cfg.subheadline || `Dewan Pengurus Wilayah ${w.name} Yayasan Apologet Islam Indonesia`,
        mission: cfg.mission || pusatBase.mission,
        phone: w.phone || cfg.phone || pusatBase.phone,
        email: w.email || cfg.email || `sekretariat.${shortSlug}@apologetislamindonesia.org`,
        city: w.city || cfg.city || 'Indonesia',
        address: w.address || cfg.address || pusatBase.address,
        lat: Number.isFinite(Number(w.lat)) ? Number(w.lat) : (Number.isFinite(Number(cfg.lat)) ? Number(cfg.lat) : null),
        lng: Number.isFinite(Number(w.lng)) ? Number(w.lng) : (Number.isFinite(Number(cfg.lng)) ? Number(cfg.lng) : null),
        zoom: Number.isFinite(Number(w.zoom)) ? Number(w.zoom) : (Number.isFinite(Number(cfg.zoom)) ? Number(cfg.zoom) : 13),
        pimpinan: w.pimpinan || cfg.pimpinan || (settingsTenant ? {
          ketua: settingsTenant.ketuaNama + ' (' + (settingsTenant.ketuaJabatan || 'Ketua Wilayah') + ')',
          sekretaris: settingsTenant.sekretarisNama + ' (' + (settingsTenant.sekretarisJabatan || 'Sekretaris Wilayah') + ')',
          bendahara: 'Bendahara ' + w.name
        } : {
          ketua: 'Ketua ' + w.name,
          sekretaris: 'Sekretaris ' + w.name,
          bendahara: 'Bendahara ' + w.name
        }),
        bank: cfg.bank || null,
        crowdfunding: cfg.crowdfunding || null,
        warta: cfg.warta || null,
        agenda: cfg.agenda || null
      };
    });
  }

  function matchTenantSlug(tenants, queryStr) {
    if (!queryStr) return null;
    const q = String(queryStr).trim().toLowerCase();
    return tenants.find(t =>
      t.slug.toLowerCase() === q ||
      (Array.isArray(t.slugAliases) && t.slugAliases.includes(q)) ||
      t.shortCodeSlug === q ||
      t.code.toLowerCase() === q
    ) || null;
  }

  function detectCurrentTenant(options = {}) {
    const tenants = getAllActiveTenants();
    const db = isDemoMode() ? getSharedDb() : null;
    const hint = (typeof Config !== 'undefined' && typeof Config.resolveTenantHintFromLocation === 'function')
      ? Config.resolveTenantHintFromLocation()
      : { dpwParam: '', subdomain: '' };
    const host = (typeof window !== 'undefined' && window.location) ? String(window.location.hostname || '').toLowerCase() : '';
    const urlParams = (typeof window !== 'undefined' && window.location) ? new URLSearchParams(window.location.search) : new URLSearchParams('');
    const queryDpw = hint.dpwParam || urlParams.get('dpw') || '';
    const deferNotFoundModal = Boolean(options.deferNotFoundModal);

    // A regional host is authoritative. Never let a query parameter or the DPP
    // fallback silently serve a different tenant on an unknown subdomain.
    const sub = hint.subdomain || (() => {
      const baseDomain = 'apologetislamindonesia.org';
      const isTenantHost = host.endsWith('.' + baseDomain) || (host.endsWith('.localhost') && host.split('.').length >= 2);
      if (!isTenantHost) return '';
      const part = host.split('.')[0];
      return (part && !['www', 'siap', 'portal', 'public'].includes(part)) ? part : '';
    })();
    if (sub) {
      const hostMatch = matchTenantSlug(tenants, sub);
      if (hostMatch) {
        tenantHostResolution = 'normal';
        activeTenant = hostMatch;
        return activeTenant;
      }
      activeTenant = null;
      tenantHostResolution = !isDemoMode() && serverState.wilayahStatus !== 'ready' && serverState.wilayahStatus !== 'error'
        ? 'checking'
        : 'blocked';
      return null;
    }

    const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(host);
    const configuredHostList = typeof window !== 'undefined' && window.__APII_CONFIG__ && Array.isArray(window.__APII_CONFIG__.PUBLIC_ALLOWED_HOSTS)
      ? window.__APII_CONFIG__.PUBLIC_ALLOWED_HOSTS
      : [];
    const allowedRootHosts = new Set([
      'apologetislamindonesia.org', 'www.apologetislamindonesia.org',
      'public.apologetislamindonesia.org', 'portal.apologetislamindonesia.org',
      'siap.apologetislamindonesia.org', 'siapii.sigitadi.id',
      'apologetislamindonesia.web.id', 'www.apologetislamindonesia.web.id',
      ...configuredHostList.map(value => String(value || '').trim().toLowerCase())
    ]);
    if (!isLocalHost && !allowedRootHosts.has(host)) {
      activeTenant = null;
      tenantHostResolution = 'blocked';
      return null;
    }
    tenantHostResolution = 'normal';

    // Prioritas 1: Query param ?dpw=...
    if (queryDpw) {
      const match = matchTenantSlug(tenants, queryDpw);
      if (match) {
        activeTenant = match;
        if (String(queryDpw).trim().toLowerCase() !== match.slug.toLowerCase()) {
          try {
            const canonicalUrl = new URL(window.location.href);
            canonicalUrl.searchParams.set('dpw', match.slug);
            window.history.replaceState({}, '', canonicalUrl.toString());
          } catch (e) {}
        }
        return activeTenant;
      }
      activeTenant = null;
      tenantHostResolution = !isDemoMode() && !['ready', 'error'].includes(serverState.wilayahStatus) ? 'checking' : 'blocked';
      return null;
    }

    activeTenant = tenants.find(t => t.code === 'DPP_PUSAT') || tenants[0] || CONFIG.TENANTS[0];
    return activeTenant;
  }

  function getActiveTenant() {
    if (tenantHostResolution === 'checking' || tenantHostResolution === 'blocked') return null;
    return activeTenant || getAllActiveTenants()[0] || CONFIG.TENANTS[0];
  }

  function switchTenantManually(slugOrCode) {
    const tenants = getAllActiveTenants();
    const match = matchTenantSlug(tenants, slugOrCode);
    if (match) {
      activeTenant = match;
      tenantHostResolution = 'normal';
      wartaVisibleLimit = 2;
      agendaVisibleLimit = 4;
      if (!isDemoMode()) {
        serverState.warta = [];
        serverState.agenda = [];
        serverState.kasReceipts = [];
        serverState.contentStatus = 'loading';
        serverState.agendaStatus = 'loading';
        serverState.kasStatus = 'loading';
      }
      renderActiveTenantView();

      const newUrl = new URL(window.location.href);
      if (match.slug === 'pusat') {
        newUrl.searchParams.delete('dpw');
      } else {
        newUrl.searchParams.set('dpw', match.slug);
      }
      window.history.pushState({}, '', newUrl.toString());
      showToast(`Wilayah beralih ke: ${match.name}`);

      if (!isDemoMode()) {
        loadTenantServerSections(match);
      }
    } else {
      showDpwNotFoundModal(slugOrCode);
    }
  }

  function populateTenantDropdowns() {
    const tenants = getAllActiveTenants();
    const active = getActiveTenant();
    if (!active) return;
    const regWilayahSelect = document.getElementById('reg-wilayah');
    if (regWilayahSelect) {
      const currentRegVal = regWilayahSelect.value;
      regWilayahSelect.innerHTML = tenants.map(t => `<option value="${escapeHtml(t.code)}">${escapeHtml(t.name)}</option>`).join('');
      if (tenants.some(t => t.code === currentRegVal)) {
        regWilayahSelect.value = currentRegVal;
      } else {
        regWilayahSelect.value = active.code;
      }
    }
  }

  function setupTenantSelectorDropdown() {
    populateTenantDropdowns();
  }

  function parseBoolFlag(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    if (typeof val === 'boolean') return val;
    const s = String(val).trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes' || s === 'ya') return true;
    if (s === 'false' || s === '0' || s === 'no' || s === 'tidak') return false;
    return fallback;
  }

  function pickConfigField(obj, keys) {
    if (!obj || typeof obj !== 'object') return undefined;
    for (let i = 0; i < keys.length; i++) {
      if (obj[keys[i]] !== undefined) return obj[keys[i]];
    }
    return undefined;
  }

  function normalizePublicConfig(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    let parsedCopy = {};
    const rawCopy = pickConfigField(src, ['section_copy', 'sectionCopy', 'PUBLIC_SECTION_COPY', 'publicSectionCopy']);
    if (typeof rawCopy === 'string' && rawCopy.trim()) {
      try {
        const obj = JSON.parse(rawCopy);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) parsedCopy = obj;
      } catch (e) {}
    } else if (rawCopy && typeof rawCopy === 'object' && !Array.isArray(rawCopy)) {
      parsedCopy = Object.assign({}, rawCopy);
    }

    const rawStatus = String(pickConfigField(src, ['kta_status', 'ktaStatus', 'PUBLIC_KTA_STATUS', 'publicKtaStatus']) || 'BUKA').trim().toUpperCase();
    const ktaStatus = ['BUKA', 'PENDING', 'TUTUP'].includes(rawStatus) ? rawStatus : 'BUKA';

    const showInfaqLegacy = parseBoolFlag(pickConfigField(src, ['show_infaq', 'showInfaq', 'PUBLIC_SHOW_INFAQ', 'publicShowInfaq']), true);
    const showDonasi = parseBoolFlag(pickConfigField(src, ['show_donasi', 'showDonasi', 'PUBLIC_SHOW_DONASI', 'publicShowDonasi']), showInfaqLegacy);
    const showTransparansi = parseBoolFlag(pickConfigField(src, ['show_transparansi', 'showTransparansi', 'PUBLIC_SHOW_TRANSPARANSI', 'publicShowTransparansi']), showInfaqLegacy);
    let rawBranding = pickConfigField(src, ['branding', 'PUBLIC_BRANDING', 'publicBranding']);
    if (typeof rawBranding === 'string') {
      try { rawBranding = JSON.parse(rawBranding); } catch (e) { rawBranding = {}; }
    }
    const brandingSrc = rawBranding && typeof rawBranding === 'object' && !Array.isArray(rawBranding) ? rawBranding : {};
    const logoCandidate = String(brandingSrc.logo_url || brandingSrc.logoUrl || '').trim();
    let safeLogo = '';
    if (logoCandidate && logoCandidate.length <= 1000 && !/[\u0000-\u001f\u007f]/.test(logoCandidate)) {
      if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(logoCandidate) && !/(^|\/)\.\.(?:\/|$)/.test(logoCandidate) && !logoCandidate.startsWith('//')) safeLogo = logoCandidate;
      else {
        try {
          const parsedLogo = new URL(logoCandidate);
          if (parsedLogo.protocol === 'https:' && !parsedLogo.username && !parsedLogo.password) safeLogo = parsedLogo.href;
        } catch (e) {}
      }
    }
    const safeColor = (value, fallback) => /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim()) ? String(value).trim().toUpperCase() : fallback;
    const faviconCandidate = String(brandingSrc.favicon_url || brandingSrc.faviconUrl || '').trim();
    let safeFavicon = '';
    if (faviconCandidate && faviconCandidate.length <= 1000 && !/[\u0000-\u001f\u007f]/.test(faviconCandidate)) {
      if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(faviconCandidate) && !/(^|\/)\.\.(?:\/|$)/.test(faviconCandidate) && !faviconCandidate.startsWith('//')) safeFavicon = faviconCandidate;
      else {
        try {
          const parsedFavicon = new URL(faviconCandidate);
          if (parsedFavicon.protocol === 'https:' && !parsedFavicon.username && !parsedFavicon.password) safeFavicon = parsedFavicon.href;
        } catch (e) {}
      }
    }
    const darkLogoCandidate = String(brandingSrc.logo_dark_url || brandingSrc.logoDarkUrl || '').trim();
    let safeDarkLogo = '';
    if (darkLogoCandidate && darkLogoCandidate.length <= 1000 && !/[\u0000-\u001f\u007f]/.test(darkLogoCandidate)) {
      if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(darkLogoCandidate) && !/(^|\/)\.\.(?:\/|$)/.test(darkLogoCandidate) && !darkLogoCandidate.startsWith('//')) safeDarkLogo = darkLogoCandidate;
      else {
        try { const parsedDarkLogo = new URL(darkLogoCandidate); if (parsedDarkLogo.protocol === 'https:' && !parsedDarkLogo.username && !parsedDarkLogo.password) safeDarkLogo = parsedDarkLogo.href; } catch (e) {}
      }
    }
    const heroImageCandidate = String(brandingSrc.hero_image_url || brandingSrc.heroImageUrl || '').trim();
    let safeHeroImage = '';
    if (heroImageCandidate && heroImageCandidate.length <= 1000 && !/[\u0000-\u001f\u007f]/.test(heroImageCandidate)) {
      if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(heroImageCandidate) && !/(^|\/)\.\.(?:\/|$)/.test(heroImageCandidate) && !heroImageCandidate.startsWith('//')) safeHeroImage = heroImageCandidate;
      else {
        try { const parsedHero = new URL(heroImageCandidate); if (parsedHero.protocol === 'https:' && !parsedHero.username && !parsedHero.password) safeHeroImage = parsedHero.href; } catch (e) {}
      }
    }
    const safeHeroAlt = String(brandingSrc.hero_image_alt || brandingSrc.heroImageAlt || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200);
    let rawModuleLayout = pickConfigField(src, ['module_layout', 'PUBLIC_MODULE_LAYOUT', 'moduleLayout']);
    if (typeof rawModuleLayout === 'string') { try { rawModuleLayout = JSON.parse(rawModuleLayout); } catch (e) { rawModuleLayout = []; } }
    if (rawModuleLayout && !Array.isArray(rawModuleLayout) && Array.isArray(rawModuleLayout.modules)) rawModuleLayout = rawModuleLayout.modules;
    const moduleDefaults = typeof window.PublicModuleLayoutDefaults === 'function' ? window.PublicModuleLayoutDefaults() : [];
    const moduleCatalog = new Map((Array.isArray(window.PublicModuleCatalog) ? window.PublicModuleCatalog : []).map(item => [item.id, item]));
    const rawModuleById = new Map((Array.isArray(rawModuleLayout) ? rawModuleLayout : []).filter(item => item && typeof item === 'object' && moduleCatalog.has(String(item.id))).map(item => [String(item.id), item]));
    const safeModuleUrl = (candidate) => {
      const value = String(candidate || '').trim();
      if (!value || value.length > 1000 || /[\u0000-\u001f\u007f]/.test(value)) return '';
      if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(value) && !/(^|\/)\.\.(?:\/|$)/.test(value) && !value.startsWith('//')) return value;
      try { const parsed = new URL(value); return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : ''; } catch (e) { return ''; }
    };
    const moduleLayout = moduleDefaults.map((item, index) => {
      const raw = rawModuleById.get(item.id) || {};
      const definition = moduleCatalog.get(item.id) || {};
      return {
        id: item.id,
        order: Number.isInteger(Number(raw.order)) ? Math.max(0, Math.min(33, Number(raw.order))) : index,
        visible: raw.visible === true || String(raw.visible).toUpperCase() === 'TRUE',
        source: ['tenant', 'follow_dpp', 'combined', 'locked'].includes(String(raw.source || 'tenant')) ? String(raw.source || 'tenant') : 'tenant',
        layout: ['standard', 'feature', 'cards', 'list'].includes(String(raw.layout || 'standard')) ? String(raw.layout || 'standard') : 'standard',
        after: ['beranda', 'profil', 'peta', 'warta', 'agenda', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'].includes(String(raw.after || definition.defaultAfter)) ? String(raw.after || definition.defaultAfter) : (definition.defaultAfter || 'kontak'),
        title: String(raw.title || '').slice(0, 140),
        body: String(raw.body || '').slice(0, 1200),
        image_url: safeModuleUrl(raw.image_url),
        image_alt: String(raw.image_alt || '').slice(0, 200),
        items: (Array.isArray(raw.items) ? raw.items : []).slice(0, definition.repeatable ? 8 : 0).map(entry => ({
          title: String(entry && entry.title || '').slice(0, 140),
          body: String(entry && entry.body || '').slice(0, 1200),
          media_url: safeModuleUrl(entry && (entry.media_url || entry.image_url)),
          image_alt: String(entry && (entry.image_alt || entry.alt) || '').slice(0, 200)
        })),
        route: definition.route || ''
      };
    });
    return {
      site_status: (() => { const value = String(pickConfigField(src, ['site_status', 'PUBLIC_SITE_STATUS']) || 'ACTIVE').trim().toUpperCase(); return ['ACTIVE', 'PREPARATION', 'MAINTENANCE', 'FROZEN'].includes(value) ? value : 'ACTIVE'; })(),
      site_status_message: String(pickConfigField(src, ['site_status_message', 'PUBLIC_SITE_STATUS_MESSAGE']) || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 240),
      show_verifikasi: parseBoolFlag(pickConfigField(src, ['show_verifikasi', 'showVerifikasi', 'PUBLIC_SHOW_VERIFIKASI', 'publicShowVerifikasi']), false),
      show_profil: parseBoolFlag(pickConfigField(src, ['show_profil', 'showProfil', 'PUBLIC_SHOW_PROFIL', 'publicShowProfil']), true),
      show_warta: parseBoolFlag(pickConfigField(src, ['show_warta', 'showWarta', 'PUBLIC_SHOW_WARTA', 'publicShowWarta']), true),
      show_agenda: parseBoolFlag(pickConfigField(src, ['show_agenda', 'showAgenda', 'PUBLIC_SHOW_AGENDA', 'publicShowAgenda']), true),
      show_infaq: showDonasi || showTransparansi,
      show_donasi: showDonasi,
      show_transparansi: showTransparansi,
      show_daftar: parseBoolFlag(pickConfigField(src, ['show_daftar', 'showDaftar', 'PUBLIC_SHOW_DAFTAR', 'publicShowDaftar']), true),
      show_peta: parseBoolFlag(pickConfigField(src, ['show_peta', 'showPeta', 'PUBLIC_SHOW_PETA', 'publicShowPeta']), true),
      show_konsultasi: parseBoolFlag(pickConfigField(src, ['show_konsultasi', 'showKonsultasi', 'PUBLIC_SHOW_KONSULTASI', 'publicShowKonsultasi']), true),
      show_advokasi: parseBoolFlag(pickConfigField(src, ['show_advokasi', 'showAdvokasi', 'PUBLIC_SHOW_ADVOKASI', 'publicShowAdvokasi']), true),
      show_kontak: parseBoolFlag(pickConfigField(src, ['show_kontak', 'showKontak', 'PUBLIC_SHOW_KONTAK', 'publicShowKontak']), true),
      kta_status: ktaStatus,
      kta_message: String(pickConfigField(src, ['kta_message', 'ktaMessage', 'PUBLIC_KTA_MESSAGE', 'publicKtaMessage']) || '').trim(),
      section_copy: parsedCopy,
      section_order: (() => {
        const allowed = ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
        let rawOrder = pickConfigField(src, ['section_order', 'PUBLIC_SECTION_ORDER', 'sectionOrder']);
        if (typeof rawOrder === 'string') { try { rawOrder = JSON.parse(rawOrder); } catch (e) { rawOrder = []; } }
        const normalizedOrder = Array.isArray(rawOrder) ? rawOrder.map(value => String(value || '').trim().toLowerCase()).filter((value, index, list) => allowed.includes(value) && list.indexOf(value) === index) : [];
        allowed.forEach(value => { if (!normalizedOrder.includes(value)) normalizedOrder.push(value); });
        return normalizedOrder;
      })(),
      module_layout: moduleLayout,
      branding: {
        logo_url: safeLogo || './logo_apii.png',
        logo_dark_url: safeDarkLogo,
        favicon_url: safeFavicon || safeLogo || './logo_apii.png',
        hero_image_url: safeHeroImage,
        hero_image_alt: safeHeroAlt,
        primary_color: safeColor(brandingSrc.primary_color || brandingSrc.primaryColor, '#155C39'),
        secondary_color: safeColor(brandingSrc.secondary_color || brandingSrc.secondaryColor, '#0F4A2E'),
        accent_color: safeColor(brandingSrc.accent_color || brandingSrc.accentColor, '#C7A34A'),
        surface_color: safeColor(brandingSrc.surface_color || brandingSrc.surfaceColor, '#FAFAF7'),
        font_family: ['Jost', 'Source Serif 4'].includes(String(brandingSrc.font_family || brandingSrc.fontFamily || '')) ? String(brandingSrc.font_family || brandingSrc.fontFamily) : 'Jost'
      }
    };
  }

  function applyTenantBranding(config) {
    const branding = config && config.branding ? config.branding : DEFAULT_PUBLIC_CONFIG.branding;
    const root = document.documentElement;
    if (!root || !branding) return;
    const sectionRoot = document.getElementById('public-content-root');
    const sectionIds = { beranda: 'sec-beranda', warta: 'sec-warta', infaq: 'sec-infaq', daftar: 'sec-daftar', layanan: 'sec-layanan', verifikasi: 'sec-verifikasi', kontak: 'sec-kontak' };
    const sectionOrder = Array.isArray(config.section_order) ? config.section_order : DEFAULT_PUBLIC_CONFIG.section_order;
    if (sectionRoot) sectionOrder.forEach((key, index) => {
      const section = document.getElementById(sectionIds[key]);
      if (section && section.parentElement === sectionRoot) section.style.order = String(index * 100);
    });
    renderPublicModules(config, sectionOrder);
    root.style.setProperty('--tenant-primary', branding.primary_color || '#155C39');
    root.style.setProperty('--tenant-accent', branding.accent_color || '#C7A34A');
    root.style.setProperty('--tenant-surface', branding.surface_color || '#FAFAF7');
    root.style.setProperty('--tenant-secondary', branding.secondary_color || '#0F4A2E');
    root.style.setProperty('--tenant-font-family', branding.font_family === 'Source Serif 4' ? "'Source Serif 4', Georgia, serif" : "'Jost', system-ui, sans-serif");
    const logo = branding.logo_url || './logo_apii.png';
    document.querySelectorAll('.public-logo-image').forEach((img) => {
      if (img.getAttribute('src') !== logo) img.setAttribute('src', logo);
      img.setAttribute('alt', `Logo ${getActiveTenant()?.name || 'APII'}`);
      img.onerror = () => {
        img.onerror = null;
        if (img.getAttribute('src') !== './logo_apii.png') img.setAttribute('src', './logo_apii.png');
      };
    });
    const darkLogo = branding.logo_dark_url || branding.logoDarkUrl || '';
    document.querySelectorAll('.tenant-logo-on-dark').forEach((img) => {
      img.src = darkLogo || logo;
      img.onerror = () => { img.onerror = null; img.src = logo; };
    });
    const footerLogoFrame = document.querySelector('.public-footer-logo-frame');
    if (footerLogoFrame) {
      footerLogoFrame.style.backgroundColor = branding.primary_color || '#155C39';
      footerLogoFrame.style.borderColor = branding.accent_color || '#C7A34A';
    }
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', branding.primary_color || '#155C39');
    const favicon = document.querySelector('link[rel~="icon"]');
    const faviconCandidate = String(branding.favicon_url || branding.faviconUrl || logo).trim();
    if (favicon && (/^https:\/\//i.test(faviconCandidate) || /^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(faviconCandidate)) && !/(^|\/)\.\.(?:\/|$)/.test(faviconCandidate)) favicon.setAttribute('href', faviconCandidate);

    const heroSlot = document.getElementById('public-hero-photo-slot');
    if (heroSlot) {
      const renderHeroPlaceholder = () => {
        heroSlot.classList.remove('has-photo');
        heroSlot.innerHTML = '<span class="material-symbols-outlined public-photo-slot-icon" aria-hidden="true">photo_camera</span><figcaption class="public-photo-slot-caption"><strong id="public-photo-slot-title">Foto kegiatan APII</strong><span>Dokumentasi nyata akan ditampilkan di sini</span></figcaption>';
      };
      const heroUrl = String(branding.hero_image_url || branding.heroImageUrl || '').trim();
      const heroAlt = String(branding.hero_image_alt || branding.heroImageAlt || '').trim() || 'Dokumentasi kegiatan APII';
      const safeHeroUrl = heroUrl && !/(^|\/)\.\.(?:\/|$)/.test(heroUrl) && !heroUrl.startsWith('//') && (/^https:\/\//i.test(heroUrl) || /^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(heroUrl)) ? heroUrl : '';
      if (safeHeroUrl) {
        const existingImg = heroSlot.querySelector('img');
        if (!existingImg || existingImg.getAttribute('src') !== safeHeroUrl) {
          heroSlot.classList.add('has-photo');
          const img = document.createElement('img');
          img.src = safeHeroUrl;
          img.alt = heroAlt;
          img.loading = 'eager';
          img.decoding = 'async';
          img.onerror = renderHeroPlaceholder;
          heroSlot.innerHTML = '';
          heroSlot.appendChild(img);
        } else if (existingImg.getAttribute('alt') !== heroAlt) {
          existingImg.setAttribute('alt', heroAlt);
        }
      } else if (heroSlot.classList.contains('has-photo')) {
        renderHeroPlaceholder();
      }
    }
  }

  function renderPublicModules(config, sectionOrder) {
    const host = document.getElementById('public-modules-root');
    if (!host) return;
    const catalog = Array.isArray(window.PublicModuleCatalog) ? window.PublicModuleCatalog : [];
    const definitions = new Map(catalog.map(item => [item.id, item]));
    const featureById = {
      profil: 'profil', visi_misi: 'profil', empat_pilar: 'profil', pengurus: 'profil', sambutan_ketua: 'profil',
      statistik: 'peta', peta_wilayah: 'peta', berita: 'warta', maklumat: 'warta', artikel_ilmiah: 'warta',
      agenda: 'agenda', kajian: 'agenda', kta: 'daftar', donasi: 'donasi', transparansi: 'transparansi',
      konsultasi: 'konsultasi', advokasi: 'advokasi', verifikasi: 'verifikasi', rsvp: 'agenda', kontak: 'kontak', media_sosial: 'kontak'
    };
    const enabled = (feature) => {
      if (!feature) return true;
      if (feature === 'layanan') return Boolean(config.show_konsultasi || config.show_advokasi);
      return config[`show_${feature}`] !== false;
    };
    const order = Array.isArray(sectionOrder) ? sectionOrder : DEFAULT_PUBLIC_CONFIG.section_order;
    const modules = (Array.isArray(config.module_layout) ? config.module_layout : [])
      .filter(item => item && item.visible && definitions.has(item.id) && enabled(featureById[item.id]))
      .sort((a, b) => Number(a.order) - Number(b.order));
    const moduleHtml = modules.map(item => {
      const def = definitions.get(item.id);
      const label = String(item.title || def.label || 'Informasi APII');
      const body = String(item.body || '');
      const image = String(item.image_url || '');
    const placement = String(item.after || def.defaultAfter || 'kontak');
    const placementAlias = { profil: 'beranda', peta: 'beranda' };
    const positionOrder = order.flatMap(key => key === 'warta' ? ['warta', 'agenda'] : [key]);
    const sectionPosition = Math.max(0, positionOrder.indexOf(placementAlias[placement] || placement));
      const moduleOrder = sectionPosition * 100 + Math.max(1, Math.min(34, Number(item.order) + 1));
      const layoutClasses = item.layout === 'feature'
        ? 'public-module-card public-module-feature border-l-4 border-[var(--tenant-accent,#C7A34A)]'
        : item.layout === 'cards'
          ? 'public-module-card public-module-cards grid gap-3 sm:grid-cols-2'
          : item.layout === 'list'
            ? 'public-module-card public-module-list flex flex-col'
            : 'public-module-card public-module-standard';
      const imageHtml = image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(item.image_alt || label)}" loading="lazy" class="public-module-image" />` : '';
      const itemHtml = (Array.isArray(item.items) ? item.items : []).map(entry => {
        const itemTitle = escapeHtml(entry.title || label);
        const itemBody = entry.body ? `<p>${escapeHtml(entry.body)}</p>` : '';
        const mediaUrl = String(entry.media_url || '');
        const media = mediaUrl && item.id === 'galeri_video'
          ? `<a href="${escapeHtml(mediaUrl)}" target="_blank" rel="noopener noreferrer" class="public-module-action min-h-[44px] inline-flex items-center rounded-lg px-4 py-2 font-semibold">Tonton video</a>`
          : (mediaUrl ? `<img src="${escapeHtml(mediaUrl)}" alt="${escapeHtml(entry.image_alt || entry.title || label)}" loading="lazy" class="public-module-image" />` : '');
        return `<article class="public-module-entry">${media}<h3>${itemTitle}</h3>${itemBody}</article>`;
      }).join('');
      const actionHtml = def.route ? `<a href="${escapeHtml(def.route)}" data-route="${escapeHtml(def.route)}" class="public-module-action min-h-[44px] inline-flex items-center rounded-lg px-4 py-2 font-semibold">Buka bagian</a>` : '';
      return `<article data-public-dynamic-module="${escapeHtml(item.id)}" data-module-layout="${escapeHtml(item.layout)}" class="${layoutClasses}" style="order:${moduleOrder}">${imageHtml}<div class="public-module-copy"><h2>${escapeHtml(label)}</h2>${body ? `<p>${escapeHtml(body).replace(/\n/g, '<br>')}</p>` : ''}${itemHtml ? `<div class="public-module-entries">${itemHtml}</div>` : ''}${actionHtml}</div></article>`;
    }).join('');
    if (host.innerHTML !== moduleHtml) host.innerHTML = moduleHtml;
  }

  function getPublicConfig() {
    if (!isDemoMode()) {
      if (serverState.publicConfig) return serverState.publicConfig;
      return { ...DEFAULT_PUBLIC_CONFIG, show_daftar: false, show_donasi: false,
        show_infaq: false, show_transparansi: false, show_warta: false, show_agenda: false,
        show_advokasi: false, show_konsultasi: false };
    }
    const db = getSharedDb();
    const settings = (db && db.settings && typeof db.settings === 'object') ? db.settings : {};
    const merged = Object.assign({}, settings, settings.publicControls && typeof settings.publicControls === 'object' ? settings.publicControls : {});
    const code = activeTenant?.code || 'DPP_PUSAT';
    const local = settings.tenants?.[code]?.publicControls || {};
    const normalized = normalizePublicConfig({ ...merged, ...local });
    const national = normalizePublicConfig(merged);
    const row = (db.wilayah || []).find(w => w.code === code);
    if (tenantHostResolution !== 'normal' || row?.isActive === false || (row?.decision && !['LIVE', 'PAUSED'].includes(row.decision.phase))) normalized.site_status = 'FROZEN';
    if (row?.decision?.phase === 'PAUSED') {
      for (const key of ['show_donasi', 'show_daftar', 'show_agenda', 'show_advokasi', 'show_konsultasi']) normalized[key] = false;
      normalized.show_infaq = normalized.show_transparansi;
    }
    for (const key of Object.keys(normalized)) {
      if (key.startsWith('show_') && (national[key] === false || normalized.site_status !== 'ACTIVE')) normalized[key] = false;
    }
    applyTenantBranding(normalized);
    return normalized;
  }

  function isFeatureEnabled(featureKey) {
    if (!featureKey) return true;
    const cfg = getPublicConfig();
    if (featureKey === 'layanan') return Boolean(cfg.show_konsultasi || cfg.show_advokasi);
    const prop = `show_${featureKey}`;
    if (prop in cfg) return Boolean(cfg[prop]);
    return true;
  }

  function applyCopyOverride(elId, customText, fallbackText) {
    const el = document.getElementById(elId);
    if (!el) return;
    const val = String(customText || '').trim();
    const base = fallbackText !== undefined ? String(fallbackText) : (el.getAttribute('data-default-copy') || el.textContent || '');
    el.textContent = val || base;
  }

  function applyPublicConfigVisibility() {
    const cfg = getPublicConfig();
    const t = getActiveTenant();
    const featureMap = {
      verifikasi: Boolean(cfg.show_verifikasi),
      profil: Boolean(cfg.show_profil),
      warta: Boolean(cfg.show_warta),
      agenda: Boolean(cfg.show_agenda),
      infaq: Boolean(cfg.show_infaq),
      donasi: Boolean(cfg.show_donasi),
      transparansi: Boolean(cfg.show_transparansi),
      daftar: Boolean(cfg.show_daftar),
      peta: Boolean(cfg.show_peta),
      konsultasi: Boolean(cfg.show_konsultasi),
      advokasi: Boolean(cfg.show_advokasi),
      kontak: Boolean(cfg.show_kontak),
      layanan: Boolean(cfg.show_konsultasi || cfg.show_advokasi)
    };

    if (typeof document !== 'undefined') {
      document.querySelectorAll('[data-feature]').forEach(el => {
        const key = el.getAttribute('data-feature');
        if (!key || !(key in featureMap)) return;
        const enabled = featureMap[key];
        el.classList.toggle('hidden', !enabled);
        if (!enabled) el.setAttribute('aria-hidden', 'true');
        else el.removeAttribute('aria-hidden');
      });

      const secWarta = document.getElementById('sec-warta');
      if (secWarta) {
        const wartaVisible = featureMap.warta || featureMap.agenda;
        secWarta.classList.toggle('hidden', !wartaVisible);
        if (!wartaVisible) secWarta.setAttribute('aria-hidden', 'true');
        else secWarta.removeAttribute('aria-hidden');
      }

      const financeLabel = featureMap.transparansi ? 'Transparansi' : 'Donasi';
      document.querySelectorAll('a[data-feature="infaq"]').forEach(link => {
        const label = link.querySelector('span:not([aria-hidden])') || link;
        label.textContent = featureMap.donasi && featureMap.transparansi
          ? (link.classList.contains('public-nav-link') ? 'Transparansi' : 'Donasi dan Transparansi Kas')
          : financeLabel;
      });
      const donateLink = document.getElementById('hero-infaq-link-label');
      if (donateLink) donateLink.textContent = featureMap.transparansi ? 'Lihat Kas dan QRIS' : 'Lihat Rekening dan QRIS';

      // KTA status gate
      const ktaForm = document.getElementById('form-pendaftaran-anggota');
      const ktaNotice = document.getElementById('kta-status-notice');
      const ktaBadge = document.getElementById('kta-status-badge');
      const ktaTitle = document.getElementById('kta-status-title');
      const ktaMsg = document.getElementById('kta-status-message');
      if (cfg.kta_status === 'BUKA') {
        if (ktaForm) ktaForm.classList.remove('hidden');
        if (ktaNotice) ktaNotice.classList.add('hidden');
      } else {
        if (ktaForm) ktaForm.classList.add('hidden');
        if (ktaNotice) ktaNotice.classList.remove('hidden');
        const isPending = cfg.kta_status === 'PENDING';
        if (ktaBadge) ktaBadge.textContent = isPending ? 'PENDAFTARAN DITUNDA' : 'PENDAFTARAN DITUTUP';
        if (ktaTitle) ktaTitle.textContent = isPending ? 'Pendaftaran KTA Ditunda Sementara' : 'Pendaftaran KTA Ditutup';
        if (ktaMsg) {
          ktaMsg.textContent = cfg.kta_message || (isPending
            ? 'Pendaftaran anggota KTA sedang ditunda sementara. Pantau pengumuman resmi berikutnya.'
            : 'Pendaftaran anggota KTA saat ini ditutup oleh pengurus.');
        }
      }

      // Section copy overrides
      const copy = cfg.section_copy || {};
      const headings = (copy.headings && typeof copy.headings === 'object') ? copy.headings : {};
      applyCopyOverride('hero-tenant-headline', copy.hero_title || copy.heroTitle || copy.hero_headline, t.headline);
      applyCopyOverride('hero-tenant-subtitle', copy.hero_subtitle || copy.heroSubtitle || copy.hero_subheadline, t.subheadline);
      if (copy.hero_mission || copy.heroMission) {
        applyCopyOverride('hero-tenant-mission', copy.hero_mission || copy.heroMission, t.mission);
      } else {
        applyCopyOverride('hero-tenant-mission', '', t.mission);
      }

      applyCopyOverride('heading-profil', copy.profil_heading || copy.profilHeading || copy.tentang_heading || headings.profil);
      applyCopyOverride('heading-peta', copy.peta_heading || copy.petaHeading || headings.peta);
      applyCopyOverride('heading-warta', copy.warta_heading || copy.wartaHeading || headings.warta);
      applyCopyOverride('heading-agenda', copy.agenda_heading || copy.agendaHeading || headings.agenda);
      applyCopyOverride('heading-infaq', featureMap.donasi
        ? (copy.infaq_heading || copy.infaqHeading || headings.infaq) : 'Transparansi Kas dan Kwitansi');
      applyCopyOverride('heading-daftar', copy.daftar_heading || copy.daftarHeading || headings.daftar);
      applyCopyOverride('heading-konsultasi', copy.konsultasi_heading || copy.konsultasiHeading || headings.konsultasi);
      applyCopyOverride('heading-advokasi', copy.advokasi_heading || copy.advokasiHeading || headings.advokasi);
      applyCopyOverride('heading-verifikasi', copy.verifikasi_heading || copy.verifikasiHeading || headings.verifikasi);
      applyCopyOverride('heading-kontak', copy.kontak_heading || copy.kontakHeading || headings.kontak);
    }

    setupScrollSpy();
  }

  let lastFocusedBeforeOverlay = null;
  let activeTrapContainer = null;

  function setBackgroundInert(isOpen) {
    if (typeof document === 'undefined') return;
    const shells = document.querySelectorAll('body > header, body > main, body > footer, #public-demo-mode-banner');
    shells.forEach(el => {
      if (isOpen) {
        el.setAttribute('aria-hidden', 'true');
        if ('inert' in el) el.inert = true;
      } else {
        el.removeAttribute('aria-hidden');
        if ('inert' in el) el.inert = false;
      }
    });
  }

  function getFocusableElements(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    const selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll(selector)).filter(el => {
      if (el.closest('.hidden')) return false;
      return el.offsetParent !== null || el === document.activeElement;
    });
  }

  function restoreOverlayFocus() {
    setBackgroundInert(false);
    activeTrapContainer = null;
    if (lastFocusedBeforeOverlay && typeof lastFocusedBeforeOverlay.focus === 'function' && document.contains(lastFocusedBeforeOverlay)) {
      try { lastFocusedBeforeOverlay.focus(); } catch (e) {}
    }
    lastFocusedBeforeOverlay = null;
  }

  function openModal(modalEl, initialFocusEl) {
    if (!modalEl) return;
    if (!activeTrapContainer && typeof document !== 'undefined') {
      lastFocusedBeforeOverlay = document.activeElement;
    }
    modalEl.classList.remove('hidden');
    activeTrapContainer = modalEl;
    setBackgroundInert(true);
    const targetFocus = initialFocusEl || getFocusableElements(modalEl)[0];
    if (targetFocus && typeof targetFocus.focus === 'function') {
      try { targetFocus.focus(); } catch (e) {}
    }
  }

  function openMobileMenu() {
    const drawer = document.getElementById('mobile-nav-drawer');
    const btn = document.getElementById('btn-mobile-menu');
    if (drawer) {
      if (!activeTrapContainer && typeof document !== 'undefined') {
        lastFocusedBeforeOverlay = document.activeElement;
      }
      drawer.classList.remove('hidden');
      activeTrapContainer = drawer;
      setBackgroundInert(true);
      if (btn) btn.setAttribute('aria-expanded', 'true');
      document.getElementById('btn-close-mobile-menu')?.focus();
    }
  }

  function closeMobileMenu() {
    const drawer = document.getElementById('mobile-nav-drawer');
    const btn = document.getElementById('btn-mobile-menu');
    if (drawer && !drawer.classList.contains('hidden')) {
      drawer.classList.add('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      restoreOverlayFocus();
    }
  }

  function setupMobileNavDrawer() {
    document.getElementById('btn-mobile-menu')?.addEventListener('click', openMobileMenu);
    document.getElementById('btn-close-mobile-menu')?.addEventListener('click', closeMobileMenu);
    document.getElementById('mobile-nav-backdrop')?.addEventListener('click', closeMobileMenu);
    document.querySelectorAll('.mobile-nav-link').forEach(link => {
      link.addEventListener('click', () => closeMobileMenu());
    });
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const desktopMq = window.matchMedia('(min-width: 1024px)');
      const onMqChange = (ev) => {
        if (ev.matches) closeMobileMenu();
      };
      if (typeof desktopMq.addEventListener === 'function') desktopMq.addEventListener('change', onMqChange);
      else if (typeof desktopMq.addListener === 'function') desktopMq.addListener(onMqChange);
    }
  }

  function closeAllModals() {
    let anyClosed = false;
    let wartaModalClosed = false;
    document.querySelectorAll('.public-modal').forEach(m => {
      if (!m.classList.contains('hidden')) {
        if (m.id === 'modal-warta-reader') wartaModalClosed = true;
        m.classList.add('hidden');
        anyClosed = true;
      }
    });
    if (wartaModalClosed && typeof window !== 'undefined' && window.location && (window.location.hash || '').startsWith('#/warta/')) {
      try {
        window.history.replaceState(null, '', window.location.href.split('#')[0] + '#/warta');
      } catch (e) {}
    }
    if (anyClosed) {
      restoreOverlayFocus();
    }
  }

  function setupModalKeyboardHandlers() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllModals();
        closeMobileMenu();
        return;
      }
      if (e.key === 'Tab' && activeTrapContainer && !activeTrapContainer.classList.contains('hidden')) {
        const focusables = getFocusableElements(activeTrapContainer);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === firstEl || !activeTrapContainer.contains(document.activeElement)) {
            e.preventDefault();
            lastEl.focus();
          }
        } else if (document.activeElement === lastEl || !activeTrapContainer.contains(document.activeElement)) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    });
    document.querySelectorAll('.public-modal').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeAllModals();
      });
    });
  }

  function renderTentangView() {
    const container = document.getElementById('tentang-content');
    if (!container) return;
    const t = getActiveTenant();
    const tenants = getAllActiveTenants();
    const pusat = tenants.find(x => x.code === 'DPP_PUSAT') || CONFIG.TENANTS[0];
    const activeNames = tenants.map(x => x.level === 'DPP' ? 'DPP Pusat' : x.name).join(' dan ');

    container.innerHTML = `
      <div class="p-5 sm:p-6 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] flex flex-col gap-4 text-xs sm:text-sm text-[#1B1712] leading-relaxed">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-solid border-[#A67C52]">
          <h3 class="font-headline font-bold text-lg text-[#1B1712]">Visi, Misi, dan Wilayah Aktif</h3>
          <span class="public-status-label">${tenants.length} Wilayah Aktif (${escapeHtml(activeNames)})</span>
        </div>
        <p class="font-reading">${escapeHtml(t.mission || pusat.mission)}</p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="p-4 bg-[#F2ECDC] border-[1.5px] border-[#1B1712]">
            <h4 class="font-bold text-[#9A3412] mb-1">Visi Lembaga</h4>
            <p class="font-reading text-xs text-[#4A4238] leading-relaxed">Menjadi rujukan nasional penguatan akidah umat, kajian kristologi ilmiah yang santun, serta advokasi hukum dan pembinaan muallaf.</p>
          </div>
          <div class="p-4 bg-[#F2ECDC] border-[1.5px] border-[#1B1712]">
            <h4 class="font-bold text-[#9A3412] mb-1">Cakupan Wilayah</h4>
            <p class="font-reading text-xs text-[#4A4238] leading-relaxed">Beroperasi pada <strong>${tenants.length} Wilayah Aktif (${escapeHtml(activeNames)})</strong> dengan target pengembangan 38 provinsi secara bertahap.</p>
          </div>
        </div>
      </div>
    `;
  }

  function renderKontakView() {
    const container = document.getElementById('kontak-content');
    if (!container) return;
    const t = getActiveTenant();
    const tenants = getAllActiveTenants();
    const cleanPhone = String(t.phone || '6281358575678').replace(/\D/g, '');
    const mapsUrl = buildGoogleMapsPinUrl(t);
    const serviceHours = CONFIG.SERVICE_HOURS || 'Senin-Sabtu 08.00-20.00 WIB';

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="p-6 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] flex flex-col gap-4 text-xs">
          <h3 class="font-headline font-bold text-base text-[#1B1712]">Sekretariat ${escapeHtml(t.name)}</h3>
          <div>
            <span class="font-bold text-[#4A4238] block">Alamat Resmi:</span>
            <p class="text-sm font-semibold text-[#1B1712] mt-0.5 leading-relaxed">${escapeHtml(t.address)}</p>
          </div>
          <div class="flex flex-col gap-2">
            <span class="font-bold text-[#4A4238]">Saluran Resmi:</span>
            <a href="tel:+${escapeHtml(cleanPhone)}" class="min-h-[44px] px-4 py-2 bg-[#F2ECDC] border-[1.5px] border-[#1B1712] text-[#1B1712] font-bold inline-flex items-center gap-2 hover:bg-[#DCD5C2] tabular-nums">
              <span class="material-symbols-outlined text-[18px] text-[#9A3412]" aria-hidden="true">call</span>
              <span>Telepon: +${escapeHtml(cleanPhone)}</span>
            </a>
            <a href="https://wa.me/${escapeHtml(cleanPhone)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] px-4 py-2 bg-[#9A3412] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold inline-flex items-center gap-2 hover:bg-[#7C2D12] tabular-nums">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">chat</span>
              <span>WhatsApp: +${escapeHtml(cleanPhone)}</span>
            </a>
            <a href="mailto:${escapeHtml(t.email)}" class="min-h-[44px] px-4 py-2 bg-[#F2ECDC] border-[1.5px] border-[#1B1712] text-[#1B1712] font-bold inline-flex items-center gap-2 hover:bg-[#DCD5C2]">
              <span class="material-symbols-outlined text-[18px] text-[#9A3412]" aria-hidden="true">mail</span>
              <span>Email: ${escapeHtml(t.email)}</span>
            </a>
          </div>
          <p class="text-[11px] text-[#4A4238] leading-relaxed">
            Jam Layanan: <strong>${escapeHtml(serviceHours)}</strong>. Gunakan hanya kontak resmi di atas.
          </p>
        </div>

        <div class="p-6 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] flex flex-col gap-4 text-xs">
          <h3 class="font-headline font-bold text-base text-[#1B1712]">Direktori Wilayah Aktif (${tenants.length})</h3>
          <div class="flex flex-col gap-3">
            ${tenants.map(item => {
              const pDigits = String(item.phone || '6281358575678').replace(/\D/g, '');
              const isCur = item.code === t.code;
              return `
                <div class="p-3.5 border-[1.5px] ${isCur ? 'border-[#9A3412] bg-[#F8EAE2]' : 'border-[#1B1712] bg-[#F2ECDC]'} flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <strong class="text-sm text-[#1B1712]">${escapeHtml(item.name)}</strong>
                    ${isCur ? '<span class="public-status-label">Aktif</span>' : ''}
                  </div>
                  <p class="text-[#4A4238]">${escapeHtml(item.address)}</p>
                  <div class="flex flex-wrap gap-2 pt-1 tabular-nums">
                    <a href="tel:+${escapeHtml(pDigits)}" class="min-h-[44px] px-2.5 py-1 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-[#9A3412] underline underline-offset-4 inline-flex items-center">Telp: +${escapeHtml(pDigits)}</a>
                    <a href="https://wa.me/${escapeHtml(pDigits)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] px-2.5 py-1 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-[#1B1712] underline underline-offset-4 inline-flex items-center">WhatsApp</a>
                    <a href="mailto:${escapeHtml(item.email)}" class="min-h-[44px] max-w-full break-all px-2.5 py-1 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-[#9A3412] underline underline-offset-4 inline-flex items-center">${escapeHtml(item.email)}</a>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] px-4 py-2 bg-[#1B1712] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#312B23]">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">map</span>
            <span>Buka Lokasi di Google Maps</span>
          </a>
        </div>
      </div>
    `;
  }

  function renderActiveTenantView() {
    const t = getActiveTenant();
    const statusPanel = document.getElementById('public-site-status-panel');
    const statusTitle = statusPanel && statusPanel.querySelector('[data-site-status-title]');
    const statusMessage = statusPanel && statusPanel.querySelector('[data-site-status-message]');
    const contentRoot = document.getElementById('public-content-root');
    if (!t) {
      if (typeof document !== 'undefined' && document.body) document.body.classList.add('public-tenant-host-blocked');
      if (contentRoot) contentRoot.hidden = true;
      if (statusPanel) statusPanel.hidden = false;
      if (statusTitle) statusTitle.textContent = tenantHostResolution === 'checking' ? 'Memeriksa alamat wilayah' : 'Alamat wilayah tidak tersedia';
      if (statusMessage) statusMessage.textContent = tenantHostResolution === 'checking'
        ? 'Situs sedang memastikan alamat ini terdaftar pada wilayah APII.'
        : 'Alamat situs ini tidak terdaftar untuk wilayah APII. Periksa kembali alamat atau buka situs resmi APII.';
      return;
    }
    if (typeof document !== 'undefined' && document.body) document.body.classList.remove('public-tenant-host-blocked');
    if (contentRoot) contentRoot.hidden = false;
    if (statusPanel) statusPanel.hidden = true;
    const tenants = getAllActiveTenants();
    const cleanPhone = String(t.phone || '6281358575678').replace(/\D/g, '');
    const { bank } = resolveBankInfo();
    populateTenantDropdowns();

    // Navbar & Hero
    const elPill = document.getElementById('public-tenant-pill');
    if (elPill) elPill.textContent = t.name;

    const cleanTenantName = String(t.name || '').replace(/\s*\([^)]*\)\s*$/, '').trim() || t.name;
    const orgSubtitle = t.level === 'DPP'
      ? 'Dewan Pengurus Pusat (APII)'
      : `${cleanTenantName} (APII)`;
    const elHeaderSub = document.getElementById('public-header-subtitle');
    if (elHeaderSub) elHeaderSub.textContent = orgSubtitle;
    const elMobileSub = document.getElementById('mobile-header-subtitle');
    if (elMobileSub) elMobileSub.textContent = orgSubtitle;
    const elFooterSub = document.getElementById('footer-header-subtitle');
    if (elFooterSub) elFooterSub.textContent = `${orgSubtitle} | SIAP APII V3.6.0`;

    const elHeaderSummary = document.getElementById('header-wilayah-summary');
    if (elHeaderSummary) {
      elHeaderSummary.innerHTML = `PUSAT RISET DAN ADVOKASI UMAT <span aria-hidden="true">|</span> ${tenants.length} WILAYAH AKTIF`;
    }

    const elBadge = document.getElementById('hero-tenant-badge');
    if (elBadge) elBadge.textContent = t.badge;

    const elSub = document.getElementById('hero-tenant-subtitle');
    if (elSub) elSub.textContent = t.subheadline;

    const elHeadline = document.getElementById('hero-tenant-headline');
    if (elHeadline) elHeadline.textContent = t.headline;

    const elMission = document.getElementById('hero-tenant-mission');
    if (elMission) elMission.textContent = t.mission;

    const elCoverageActive = document.getElementById('hero-coverage-active');
    if (elCoverageActive) {
      const names = tenants.map(x => x.level === 'DPP' ? 'DPP Pusat' : x.name).join(' dan ');
      elCoverageActive.textContent = `${tenants.length} Wilayah Aktif (${names})`;
    }

    const elHeroBankNo = document.getElementById('hero-bank-no');
    const elHeroBankName = document.getElementById('hero-bank-name');
    if (elHeroBankNo) elHeroBankNo.textContent = bank ? bank.name + ' ' + bank.accountNo : '';
    if (elHeroBankName) elHeroBankName.textContent = bank ? 'a.n. ' + bank.accountName : '';

    const elHeroHotline = document.getElementById('hero-hotline-text');
    if (elHeroHotline) elHeroHotline.textContent = `Hotline: +${cleanPhone}`;

    // Pimpinan Card
    const pimpinanContainer = document.getElementById('regional-pimpinan-container');
    if (pimpinanContainer && t.pimpinan) {
      pimpinanContainer.innerHTML = `
        <div class="p-5 bg-[#FAF6EC] border-[1.5px] border-[#1B1712]">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-solid border-[#A67C52]">
            <span class="text-xs uppercase font-bold text-[#1B1712] flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px] text-[#9A3412]" aria-hidden="true">account_balance</span>
              <span>PENGURUS ${escapeHtml(t.name.toUpperCase())}</span>
            </span>
            <span class="text-[11px] text-[#4A4238] font-mono">Wilayah Aktif</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="p-3.5 bg-[#F2ECDC] flex flex-col gap-1 border-[1.5px] border-[#1B1712]">
              <span class="text-[11px] uppercase font-bold text-[#9A3412]">Ketua</span>
              <h3 class="font-bold text-sm text-[#1B1712]">${escapeHtml(t.pimpinan.ketua)}</h3>
            </div>
            <div class="p-3.5 bg-[#F2ECDC] flex flex-col gap-1 border-[1.5px] border-[#1B1712]">
              <span class="text-[11px] uppercase font-bold text-[#9A3412]">Sekretaris</span>
              <h3 class="font-bold text-sm text-[#1B1712]">${escapeHtml(t.pimpinan.sekretaris)}</h3>
            </div>
            <div class="p-3.5 bg-[#F2ECDC] flex flex-col gap-1 border-[1.5px] border-[#1B1712]">
              <span class="text-[11px] uppercase font-bold text-[#9A3412]">Bendahara</span>
              <h3 class="font-bold text-sm text-[#1B1712]">${escapeHtml(t.pimpinan.bendahara)}</h3>
            </div>
          </div>
        </div>
      `;
    }

    // Footer, Infaq, Advokasi & Ticker Clickable Contacts
    const elFootAddr = document.getElementById('footer-address');
    const elFootContact = document.getElementById('footer-contact');
    const elFootTitle = document.getElementById('footer-contact-title');
    const elFootTelLink = document.getElementById('footer-tel-link');
    const elFootTelText = document.getElementById('footer-tel-text');
    const elFootWaLink = document.getElementById('footer-wa-link');
    const elFootWaText = document.getElementById('footer-wa-text');
    const elFootEmailLink = document.getElementById('footer-email-link');
    const elFootEmailText = document.getElementById('footer-email-text');

    if (elFootAddr) elFootAddr.textContent = t.address;
    if (elFootContact) elFootContact.textContent = `Telp/WA: +${cleanPhone} | Email: ${t.email}`;
    if (elFootTitle) elFootTitle.textContent = `Kontak Resmi Sekretariat ${t.name}`;
    if (elFootTelLink) elFootTelLink.href = `tel:+${cleanPhone}`;
    if (elFootTelText) elFootTelText.textContent = `+${cleanPhone}`;
    if (elFootWaLink) elFootWaLink.href = `https://wa.me/${cleanPhone}`;
    if (elFootWaText) elFootWaText.textContent = `WhatsApp Resmi ${t.name}`;
    if (elFootEmailLink) elFootEmailLink.href = `mailto:${t.email}`;
    if (elFootEmailText) elFootEmailText.textContent = t.email;

    const elTickerHotline = document.getElementById('ticker-hotline');
    const elTickerTel = document.getElementById('ticker-tel-link');
    const elTickerWa = document.getElementById('ticker-wa-link');
    if (elTickerHotline) elTickerHotline.textContent = `Hotline ${t.level || 'APII'}: +${cleanPhone}`;
    if (elTickerTel) elTickerTel.href = `tel:+${cleanPhone}`;
    if (elTickerWa) elTickerWa.href = `https://wa.me/${cleanPhone}`;

    const elAdvTel = document.getElementById('adv-pic-tel');
    const elAdvWa = document.getElementById('adv-pic-wa');
    if (elAdvTel) elAdvTel.href = `tel:+${cleanPhone}`;
    if (elAdvWa) elAdvWa.href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Assalamualaikum PIC LBH APII (${t.name}), saya membutuhkan pendampingan advokasi hukum.`)}`;

    const elInfaqTelLink = document.getElementById('infaq-tel-link');
    const elInfaqTelText = document.getElementById('infaq-tel-text');
    const elInfaqWaLink = document.getElementById('infaq-wa-link');
    if (elInfaqTelLink) elInfaqTelLink.href = `tel:+${cleanPhone}`;
    if (elInfaqTelText) elInfaqTelText.textContent = `+${cleanPhone}`;
    if (elInfaqWaLink) elInfaqWaLink.href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Assalamualaikum Bendahara ${t.name}, saya ingin mengonfirmasi transfer infaq/zakat/wakaf.`)}`;

    renderNationalTicker();
    renderGeoDakwah();
    renderCrowdfunding();
    renderInfaqView();
    renderRegionalWartaAndAgenda();
    renderTentangView();
    renderKontakView();
    applyPublicConfigVisibility();
  }

  function renderNationalTicker() {
    const track = document.getElementById('national-ticker-track');
    if (!track) return;
    const cfg = getPublicConfig();
    const copy = cfg.section_copy || {};
    const customTicker = String(copy.ticker || copy.ticker_text || copy.tickerText || copy.pengumuman || '').trim();

    if (customTicker) {
      track.innerHTML = `<span><strong>INFO RESMI:</strong> ${escapeHtml(customTicker)}</span>`;
      return;
    }

    const cmsSource = isDemoMode()
      ? (getSharedDb().cms || []).filter(c => c.tenantId === 'DPP_PUSAT' && (c.status || 'PUBLISHED') === 'PUBLISHED')
      : serverState.warta;

    const segments = [];
    cmsSource.slice(0, 3).forEach(item => {
      segments.push(`<strong>${escapeHtml((item.kategori || 'MAKLUMAT').toUpperCase())}:</strong> ${escapeHtml(item.judul)}`);
    });
    segments.push('Pendaftaran KTA APII 100% Gratis');
    segments.push('Transparansi 4 Kantong Kas');

    track.innerHTML = `<span>${segments.join(' &nbsp;|&nbsp; ')}</span>`;
  }

  function makeSummaryText(konten) {
    const clean = String(konten || '').trim();
    if (clean.length <= 160) return clean;
    return clean.substring(0, 157).trim() + '...';
  }

  function formatDateOnly(str) {
    const s = String(str || '').trim();
    if (!s) return '';
    return s.split(' ')[0];
  }

  function parseAgendaServerItem(item) {
    const raw = String(item.konten || '').trim();
    const parts = raw.split('|').map(p => p.trim()).filter(Boolean);
    const monthsShort = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
    const monthNamesId = {
      januari: 'JAN', februari: 'FEB', maret: 'MAR', april: 'APR', mei: 'MEI', juni: 'JUN',
      juli: 'JUL', agustus: 'AGU', september: 'SEP', oktober: 'OKT', november: 'NOV', desember: 'DES'
    };

    let location = parts[0] || raw || 'Sekretariat APII';
    let speaker = item.author || 'Tim Asatidz APII';
    let day = '';
    let month = '';
    const structuredStart = String(item.event_start_at || '').trim();
    if (structuredStart) {
      const eventStart = new Date(structuredStart);
      if (!isNaN(eventStart.getTime())) {
        day = String(eventStart.getDate()).padStart(2, '0');
        month = monthsShort[eventStart.getMonth()] || 'NOV';
      }
    }

    if (!structuredStart) parts.forEach(part => {
      if (/^(pemateri|narasumber)\s*:/i.test(part)) {
        speaker = part.replace(/^(pemateri|narasumber)\s*:/i, '').trim() || speaker;
      } else {
        const textDateMatch = part.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b/i);
        if (textDateMatch) {
          day = String(textDateMatch[1]).padStart(2, '0');
          month = monthNamesId[textDateMatch[2].toLowerCase()] || '';
        }
      }
    });

    if (!day || !month) {
      const dateStr = structuredStart || item.event_date || '';
      const d = parseDate(dateStr);
      if (!isNaN(d.getTime())) {
        day = String(d.getDate()).padStart(2, '0');
        month = monthsShort[d.getMonth()] || 'NOV';
      } else {
        day = '--';
        month = 'AGD';
      }
    }

    const eventDate = structuredStart ? new Date(structuredStart).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : (item.event_date || '');
    let isPast = Boolean(item.is_past || String(item.event_state || '').toUpperCase() === 'CANCELLED' || String(item.event_state || '').toUpperCase() === 'POSTPONED');
    if (item.is_past === undefined && eventDate) {
      const parsedEv = parseDate(eventDate);
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      if (!isNaN(parsedEv.getTime())) {
        isPast = parsedEv.getTime() < todayStart.getTime();
      }
    }

    return {
      id: item.id,
      slug: item.slug || slugify(item.judul || item.id),
      tenantId: item.wilayah_id,
      day,
      month,
      eventDate,
      isPast,
      category: item.kategori || 'AGENDA',
      title: item.judul || 'Agenda Kajian APII',
      speaker,
      location,
      registrationOpen: !isPast && item.registration_open !== false,
      registrationSummary: item.registration_summary || null,
      eventState: String(item.event_state || 'SCHEDULED').toUpperCase(),
      eventChangeNote: item.event_change_note || ''
    };
  }

  function renderServerErrorBanner() {
    const banner = document.getElementById('public-server-error-banner');
    const textEl = document.getElementById('public-server-error-text');
    if (!banner) return;
    if (isDemoMode() || (serverState.wilayahStatus !== 'error' && serverState.contentStatus !== 'error')) {
      banner.classList.add('hidden');
      return;
    }
    if (textEl) {
      textEl.textContent = serverState.wilayahError || serverState.contentError || 'Gagal memuat data dari server.';
    }
    banner.classList.remove('hidden');
  }

  async function loadWilayahFromServer() {
    serverState.wilayahStatus = 'loading';
    serverState.wilayahError = '';
    renderServerErrorBanner();

    const [res, pingRes] = await Promise.all([
      ApiClient.request('getWilayahList'),
      ApiClient.request('ping').catch(() => ({ ok: false }))
    ]);
    if (pingRes && pingRes.ok && pingRes.data) {
      if (pingRes.data.organisasi) serverState.organisasiName = pingRes.data.organisasi;
    }

    if (!res.ok || !res.data || !Array.isArray(res.data.list)) {
      serverState.wilayahStatus = 'error';
      serverState.wilayahError = res.error || 'Gagal memuat daftar wilayah aktif dari server.';
      renderServerErrorBanner();
      detectCurrentTenant();
      return false;
    }

    const configMap = {};
    (CONFIG.TENANTS || []).forEach(t => { configMap[t.code] = t; });

    serverState.wilayah = res.data.list.map(w => {
      const cfg = configMap[w.id] || {};
      const shortSlug = w.slug || String(w.id || '').toLowerCase().replace(/^dp[pw]_/, '');
      return {
        code: w.id,
        name: w.nama || cfg.name || w.id,
        slug: shortSlug,
        slugAliases: Array.isArray(w.slug_aliases) ? w.slug_aliases.map(s => String(s || '').toLowerCase()) : [],
        kode: w.kode || '',
        level: cfg.level || (w.id === 'DPP_PUSAT' ? 'DPP' : 'DPW'),
        phone: w.phone || cfg.phone || CONFIG.TENANTS[0].phone,
        email: w.email || cfg.email || `sekretariat.${shortSlug}@apologetislamindonesia.org`,
        city: w.city || cfg.city || '',
        address: w.alamat || cfg.address || '',
        pimpinan: w.pimpinan || cfg.pimpinan || null,
        lat: cfg.lat,
        lng: cfg.lng,
        zoom: cfg.zoom,
        isActive: w.is_active !== false && String(w.is_active).toUpperCase() !== 'FALSE'
      };
    });
    serverState.wilayahStatus = 'ready';
    renderServerErrorBanner();
    detectCurrentTenant();
    return true;
  }

  async function loadPublicContentFromServer(tenant) {
    const target = tenant || getActiveTenant();
    serverState.contentStatus = 'loading';
    serverState.contentError = '';
    renderRegionalWartaAndAgenda();

    const res = await ApiClient.request('getPublicContent', { wilayah: target.slug });
    if (target.code !== getActiveTenant()?.code) return;
    const config = res.data && res.data.public_config;
    if (!res.ok || !config || typeof config !== 'object' || Array.isArray(config)) {
      serverState.publicConfig = null;
      serverState.contentStatus = 'error';
      serverState.contentError = res.error || 'Pengaturan layanan publik belum dapat dimuat. Silakan coba lagi.';
      serverState.warta = [];
      renderServerErrorBanner();
      applyPublicConfigVisibility();
      return;
    }

    // Propagate live master wilayah / leadership / contact updates from server bootstrap/content (W-01)
    if (res.data.wilayah && res.data.wilayah.id) {
      const wIdx = serverState.wilayah.findIndex(w => w.code === res.data.wilayah.id);
      if (wIdx !== -1) {
        if (res.data.wilayah.nama) serverState.wilayah[wIdx].name = res.data.wilayah.nama;
        if (res.data.wilayah.alamat) serverState.wilayah[wIdx].address = res.data.wilayah.alamat;
        if (res.data.wilayah.phone) serverState.wilayah[wIdx].phone = res.data.wilayah.phone;
        if (res.data.wilayah.email) serverState.wilayah[wIdx].email = res.data.wilayah.email;
        if (res.data.wilayah.pimpinan) serverState.wilayah[wIdx].pimpinan = res.data.wilayah.pimpinan;
      }
      if (activeTenant && activeTenant.code === res.data.wilayah.id) {
        if (res.data.wilayah.nama) activeTenant.name = res.data.wilayah.nama;
        if (res.data.wilayah.alamat) activeTenant.address = res.data.wilayah.alamat;
        if (res.data.wilayah.phone) activeTenant.phone = res.data.wilayah.phone;
        if (res.data.wilayah.email) activeTenant.email = res.data.wilayah.email;
        if (res.data.wilayah.pimpinan) activeTenant.pimpinan = res.data.wilayah.pimpinan;
      }
    }

    serverState.publicConfig = normalizePublicConfig(config);
    applyTenantBranding(serverState.publicConfig);

    const statusPanel = document.getElementById('public-site-status-panel');
    const siteStatus = serverState.publicConfig.site_status || 'ACTIVE';
    document.body.classList.toggle('public-site-status-only', siteStatus !== 'ACTIVE');
    if (statusPanel) {
      const statusLabels = { PREPARATION: 'Situs dalam persiapan', MAINTENANCE: 'Situs sedang diperbarui', FROZEN: 'Layanan situs dihentikan sementara' };
      const title = statusPanel.querySelector('[data-site-status-title]');
      const message = statusPanel.querySelector('[data-site-status-message]');
      if (title) title.textContent = statusLabels[siteStatus] || 'Situs sedang tidak tersedia';
      if (message) message.textContent = serverState.publicConfig.site_status_message || 'Silakan kembali lagi nanti.';
      statusPanel.hidden = siteStatus === 'ACTIVE';
    }
    if (siteStatus !== 'ACTIVE') {
      serverState.warta = [];
      serverState.agenda = [];
      serverState.causes = [];
      serverState.kasReceipts = [];
      serverState.contentStatus = 'ready';
      return Object.assign({}, serverState.publicConfig, { show_agenda: false, show_donasi: false, show_transparansi: false, show_warta: false });
    }

    const rawItems = Array.isArray(res.data.warta_maklumat) ? res.data.warta_maklumat : [];
    const wartaOnly = serverState.publicConfig.show_warta
      ? rawItems.filter(item => String(item.kategori || '').toUpperCase() !== 'AGENDA') : [];
    const isFallback = wartaOnly.some(item => item.wilayah_id === 'DPP_PUSAT') && target.code !== 'DPP_PUSAT';

    serverState.warta = wartaOnly.map(item => ({
      id: item.id,
      slug: item.slug || slugify(item.judul || item.id),
      tenantId: item.wilayah_id,
      kategori: item.kategori || 'WARTA',
      judul: item.judul || '',
      konten: item.konten || '',
      ringkasan: makeSummaryText(item.konten || ''),
      penulis: item.author || 'Sekretariat APII',
      tanggal: formatDateOnly(item.updated_at || '')
    }));
    serverState.wartaIsFallback = isFallback;
    serverState.contentStatus = 'ready';
    renderServerErrorBanner();
    renderActiveTenantView();
    if (typeof window !== 'undefined' && window.location && window.location.hash) handleRoute({ fromInitialLoad: true });
    return serverState.publicConfig;
  }

  async function loadPublicAgendaFromServer(tenant) {
    const target = tenant || getActiveTenant();
    serverState.agendaStatus = 'loading';
    serverState.agendaError = '';
    renderRegionalWartaAndAgenda();

    const res = await ApiClient.request('getPublicAgenda', { wilayah: target.slug });
    if (!res.ok || !res.data) {
      serverState.agendaStatus = 'error';
      serverState.agendaError = res.error || 'Gagal memuat agenda kajian dari server.';
      serverState.agenda = [];
      renderGeoDakwah();
      renderRegionalWartaAndAgenda();
      return;
    }

    const list = Array.isArray(res.data.list) ? res.data.list : [];
    serverState.agenda = list.map(parseAgendaServerItem);
    serverState.agendaIsFallback = target.code !== 'DPP_PUSAT' && list.some(item => item.wilayah_id === 'DPP_PUSAT');
    serverState.agendaStatus = 'ready';
    renderGeoDakwah();
    renderRegionalWartaAndAgenda();
  }

  async function loadPublicCausesFromServer(tenant) {
    const target = tenant || getActiveTenant();
    serverState.causesStatus = 'loading';
    serverState.causesError = '';
    renderCrowdfunding();

    const res = await ApiClient.request('getPublicCauses', { wilayah: target.slug || target.code });
    if (!res.ok || !res.data) {
      serverState.causesStatus = 'error';
      serverState.causesError = res.error || 'Gagal memuat program crowdfunding dari server.';
      serverState.causes = [];
      renderCrowdfunding();
      return;
    }

    const list = Array.isArray(res.data.list) ? res.data.list : [];
    serverState.causes = list.map(c => ({
      id: c.id,
      tenantId: c.wilayah_id,
      title: c.judul_program || 'Program Dakwah APII',
      target: Number(c.target_nominal) || 0,
      current: Number(c.terkumpul_nominal) || 0,
      donorsCount: c.donors_count !== undefined ? Number(c.donors_count) : null,
      kantongSyariah: c.divisi_kode || 'INFAQ_DAKWAH',
      deskripsi: c.deskripsi || ''
    }));
    serverState.causesStatus = 'ready';
    renderCrowdfunding();
  }

  async function loadPublicPaymentAccountsFromServer(tenant) {
    const target = tenant || getActiveTenant();
    serverState.paymentAccounts = [];
    serverState.paymentAccountsStatus = 'loading';
    serverState.paymentAccountsError = '';
    const res = await ApiClient.request('getPublicPaymentAccounts', { wilayah: target.slug || target.code });
    if (target.code !== getActiveTenant()?.code) return;
    if (!res.ok || !res.data || res.data.wilayah_id !== target.code) {
      serverState.paymentAccountsStatus = 'error';
      serverState.paymentAccountsError = res.error || 'Gagal memuat tujuan pembayaran wilayah.';
      serverState.paymentAccounts = [];
    } else {
      serverState.paymentAccounts = Array.isArray(res.data.accounts) ? res.data.accounts : [];
      serverState.paymentAccountsStatus = 'ready';
    }
    renderInfaqView();
  }

  async function loadKasTransparencyFromServer(tenant) {
    const target = tenant || getActiveTenant();
    serverState.kasStatus = 'loading';
    serverState.kasError = '';
    renderInfaqView();

    const res = await ApiClient.request('getKasTransparency', { wilayah: target.code });
    if (!res.ok || !res.data) {
      serverState.kasStatus = 'error';
      serverState.kasError = res.error || 'Gagal memuat saldo transparansi kas dari server.';
      serverState.kasReceipts = [];
      renderInfaqView();
      renderGeoDakwah();
      return;
    }

    serverState.kasBalances = res.data.balances || { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
    serverState.kasSaldoAwal = res.data.saldo_awal || { total: 0, zakat: 0, infaq_dakwah: 0, wakaf: 0, amil_operasional: 0 };
    serverState.kasByWilayah = res.data.by_wilayah || {};
    serverState.kasSaldoAwalByWilayah = res.data.saldo_awal_by_wilayah || {};
    serverState.kasReceipts = Array.isArray(res.data.receipts) ? res.data.receipts : [];
    serverState.kasStatus = 'ready';
    renderInfaqView();
    renderGeoDakwah();
  }

  async function loadTenantServerSections(tenant) {
    const target = tenant || getActiveTenant();
    const cfg = await loadPublicContentFromServer(target);
    if (!cfg) return;
    await Promise.all([
      cfg.show_agenda && loadPublicAgendaFromServer(target),
      cfg.show_donasi && loadPublicCausesFromServer(target),
      cfg.show_donasi && loadPublicPaymentAccountsFromServer(target),
      cfg.show_transparansi && loadKasTransparencyFromServer(target)
    ]);
  }

  async function loadServerWilayahAndData() {
    if (isDemoMode()) return;
    serverState.contentStatus = 'loading';
    serverState.agendaStatus = 'loading';
    serverState.causesStatus = 'loading';
    serverState.kasStatus = 'loading';
    renderActiveTenantView();

    await loadWilayahFromServer();
    const current = getActiveTenant();
    renderActiveTenantView();
    if (!current) return;
    await loadTenantServerSections(current);

    if (!visitorRecorded && typeof ApiClient !== 'undefined') {
      visitorRecorded = true;
      ApiClient.request('recordVisitor', {
        wilayah_id: current.code,
        page_viewed: (typeof window !== 'undefined' && window.location) ? (window.location.hash || '#/') : '#/',
        user_agent: (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : ''
      }).catch(() => {});
    }
  }

  async function reloadServerData() {
    if (isDemoMode()) {
      renderActiveTenantView();
      showToast('Tampilan Mode Demo diperbarui.');
      return;
    }
    await loadServerWilayahAndData();
  }

  function retrySection(sectionKey) {
    if (isDemoMode()) {
      renderActiveTenantView();
      return;
    }
    const target = getActiveTenant();
    if (sectionKey === 'warta') loadTenantServerSections(target);
    else if (sectionKey === 'agenda') loadPublicAgendaFromServer(target);
    else if (sectionKey === 'causes') loadPublicCausesFromServer(target);
    else if (sectionKey === 'kas') loadKasTransparencyFromServer(target);
    else loadServerWilayahAndData();
  }

  let geoActiveLayerKey = 'roadmap';
  let geoCenterState = { lat: -6.1856, lng: 106.8456, zoom: 14 };
  let geoPanListenersBound = false;
  let geoPanRafId = null;
  let geoPinsSignature = '';
  const geoTileNodes = new Map();

  const CITY_GEO_FALLBACKS = {
    'jakarta pusat': { lat: -6.1856, lng: 106.8456, zoom: 14 },
    'jakarta selatan': { lat: -6.2905, lng: 106.7949, zoom: 13 },
    'jabodetabek': { lat: -6.2905, lng: 106.7949, zoom: 13 },
    'bandung': { lat: -6.9175, lng: 107.6191, zoom: 12 },
    'jawa barat': { lat: -6.9175, lng: 107.6191, zoom: 11 },
    'surabaya': { lat: -7.2575, lng: 112.7521, zoom: 12 },
    'jawa timur': { lat: -7.2575, lng: 112.7521, zoom: 10 },
    'semarang': { lat: -6.9667, lng: 110.4167, zoom: 12 },
    'yogyakarta': { lat: -7.7956, lng: 110.3695, zoom: 12 },
    'medan': { lat: 3.5952, lng: 98.6722, zoom: 12 },
    'pekanbaru': { lat: 0.5071, lng: 101.4478, zoom: 12 },
    'makassar': { lat: -5.1477, lng: 119.4327, zoom: 12 },
    'balikpapan': { lat: -1.2379, lng: 116.8529, zoom: 12 },
    'denpasar': { lat: -8.6705, lng: 115.2126, zoom: 12 }
  };

  function resolveTenantCoordinates(tenant) {
    if (tenant && Number.isFinite(Number(tenant.lat)) && Number.isFinite(Number(tenant.lng))) {
      return { lat: Number(tenant.lat), lng: Number(tenant.lng), zoom: Number(tenant.zoom) || 14 };
    }
    const cityKey = String([tenant?.city, tenant?.address, tenant?.name].filter(Boolean).join(' ')).toLowerCase();
    for (const key of Object.keys(CITY_GEO_FALLBACKS)) {
      if (cityKey.includes(key)) return CITY_GEO_FALLBACKS[key];
    }
    return { lat: -6.1856, lng: 106.8456, zoom: 12 };
  }

  function buildGoogleMapsPinUrl(tenant) {
    const coords = resolveTenantCoordinates(tenant);
    const query = `${coords.lat},${coords.lng}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  function latLngToWorldPx(lat, lng, zoom) {
    const scale = 256 * Math.pow(2, zoom);
    const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
    const sinLat = Math.sin((clampedLat * Math.PI) / 180);
    const x = ((lng + 180) / 360) * scale;
    const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
    return { x, y };
  }

  function worldPxToLatLng(px, py, zoom) {
    const scale = 256 * Math.pow(2, zoom);
    const lng = (px / scale) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * py) / scale;
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat, lng };
  }

  function buildGoogleTileUrl(tx, ty, zoom, layerKey) {
    const sub = Math.abs(tx + ty) % 4;
    const lyrs = layerKey === 'hybrid' ? 'y' : 'm';
    return `https://mt${sub}.google.com/vt/lyrs=${lyrs}&hl=id&x=${tx}&y=${ty}&z=${zoom}`;
  }

  function buildFallbackTileUrl(tx, ty, zoom, layerKey) {
    const subs = ['a', 'b', 'c'];
    const s = subs[Math.abs(tx + ty) % subs.length];
    if (layerKey === 'hybrid') {
      return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`;
    }
    return `https://${s}.basemaps.cartocdn.com/rastertiles/voyager/${zoom}/${tx}/${ty}.png`;
  }

  function buildTertiaryTileUrl(tx, ty, zoom) {
    const subs = ['a', 'b', 'c'];
    const s = subs[Math.abs(tx + ty) % subs.length];
    return `https://${s}.tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`;
  }

  function updateGeoLayerButtons() {
    const btnRoad = document.getElementById('btn-map-roadmap');
    const btnHyb = document.getElementById('btn-map-hybrid');
    const activeCls = 'min-h-[44px] px-3 py-1.5 text-xs font-bold bg-[#FAF6EC] text-[#1B1712] border border-[#1B1712] transition-colors';
    const idleCls = 'min-h-[44px] px-3 py-1.5 text-xs font-bold bg-[#1B1712] hover:bg-[#312B23] text-[#FAF6EC] border border-[#A67C52] transition-colors';
    if (btnRoad) btnRoad.className = geoActiveLayerKey === 'roadmap' ? activeCls : idleCls;
    if (btnHyb) btnHyb.className = geoActiveLayerKey === 'hybrid' ? activeCls : idleCls;
  }

  function scheduleGeoMapRender() {
    if (typeof requestAnimationFrame !== 'function') {
      syncGeoMapViewport();
      return;
    }
    if (geoPanRafId !== null) return;
    geoPanRafId = requestAnimationFrame(() => {
      geoPanRafId = null;
      syncGeoMapViewport();
    });
  }

  function bindGeoMapInteractions(mapContainer) {
    if (geoPanListenersBound || !mapContainer || typeof mapContainer.addEventListener !== 'function') return;
    geoPanListenersBound = true;

    let dragging = false;
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let startWorld = null;

    function startDrag(clientX, clientY) {
      dragging = true;
      startX = clientX;
      startY = clientY;
      startWorld = latLngToWorldPx(geoCenterState.lat, geoCenterState.lng, geoCenterState.zoom);
      if (mapContainer.style) mapContainer.style.cursor = 'grabbing';
    }

    function moveDrag(clientX, clientY) {
      if (!dragging || !startWorld) return;
      const dx = clientX - startX;
      const dy = clientY - startY;
      const nextLatLng = worldPxToLatLng(startWorld.x - dx, startWorld.y - dy, geoCenterState.zoom);
      geoCenterState.lat = nextLatLng.lat;
      geoCenterState.lng = nextLatLng.lng;
      scheduleGeoMapRender();
    }

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      activePointerId = null;
      if (mapContainer.style) mapContainer.style.cursor = 'grab';
    }

    if (typeof window !== 'undefined' && 'PointerEvent' in window) {
      mapContainer.addEventListener('pointerdown', (e) => {
        if (e.target && e.target.closest && e.target.closest('button, a')) return;
        activePointerId = e.pointerId;
        if (typeof mapContainer.setPointerCapture === 'function') {
          try { mapContainer.setPointerCapture(e.pointerId); } catch (_) {}
        }
        startDrag(e.clientX, e.clientY);
      });
      mapContainer.addEventListener('pointermove', (e) => {
        if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        moveDrag(e.clientX, e.clientY);
      });
      mapContainer.addEventListener('pointerup', endDrag);
      mapContainer.addEventListener('pointercancel', endDrag);
    } else {
      mapContainer.addEventListener('mousedown', (e) => {
        if (e.target && e.target.closest && e.target.closest('button, a')) return;
        startDrag(e.clientX, e.clientY);
      });
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('mousemove', (e) => moveDrag(e.clientX, e.clientY));
        window.addEventListener('mouseup', endDrag);
      }
    }

    mapContainer.addEventListener('keydown', (e) => {
      const stepPx = 64;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -stepPx;
      else if (e.key === 'ArrowRight') dx = stepPx;
      else if (e.key === 'ArrowUp') dy = -stepPx;
      else if (e.key === 'ArrowDown') dy = stepPx;
      else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomGeoMap(1);
        return;
      } else if (e.key === '-') {
        e.preventDefault();
        zoomGeoMap(-1);
        return;
      } else {
        return;
      }
      e.preventDefault();
      const curWorld = latLngToWorldPx(geoCenterState.lat, geoCenterState.lng, geoCenterState.zoom);
      const next = worldPxToLatLng(curWorld.x + dx, curWorld.y + dy, geoCenterState.zoom);
      geoCenterState.lat = next.lat;
      geoCenterState.lng = next.lng;
      scheduleGeoMapRender();
    });

    if (typeof ResizeObserver === 'function') {
      try {
        const ro = new ResizeObserver(() => {
          scheduleGeoMapRender();
        });
        ro.observe(mapContainer);
      } catch (e) {}
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', () => {
        scheduleGeoMapRender();
      });
    }
  }

  function onGeoTileLoaded() {
    const loadingEl = document.getElementById('geo-map-loading');
    if (loadingEl) loadingEl.classList.add('hidden');
    if (geoTileLoadingTimer) {
      clearTimeout(geoTileLoadingTimer);
      geoTileLoadingTimer = null;
    }
  }

  function createOrReuseTilePair(tileKey, wrappedTx, ty, z, left, top, tilesLayer) {
    let entry = geoTileNodes.get(tileKey);
    const posStyle = `position:absolute;left:${left}px;top:${top}px;width:256px;height:256px;max-width:none;margin:0;padding:0;border:0;user-select:none;`;
    if (entry) {
      entry.baseImg.style.left = `${left}px`;
      entry.baseImg.style.top = `${top}px`;
      entry.googleImg.style.left = `${left}px`;
      entry.googleImg.style.top = `${top}px`;
      return entry;
    }

    const baseImg = document.createElement('img');
    baseImg.className = 'geo-base-tile';
    baseImg.alt = '';
    baseImg.draggable = false;
    baseImg.referrerPolicy = 'no-referrer';
    baseImg.style.cssText = `${posStyle}z-index:0;`;
    const osmBackupSrc = buildTertiaryTileUrl(wrappedTx, ty, z);
    baseImg.addEventListener('load', onGeoTileLoaded);
    baseImg.addEventListener('error', () => {
      if (!baseImg.dataset.retried) {
        baseImg.dataset.retried = '1';
        baseImg.src = osmBackupSrc;
      } else {
        baseImg.style.display = 'none';
        onGeoTileLoaded();
      }
    });
    baseImg.src = buildFallbackTileUrl(wrappedTx, ty, z, geoActiveLayerKey);

    const googleImg = document.createElement('img');
    googleImg.className = 'geo-google-tile';
    googleImg.alt = '';
    googleImg.draggable = false;
    googleImg.referrerPolicy = 'no-referrer';
    googleImg.style.cssText = `${posStyle}z-index:1;opacity:0;transition:opacity 180ms ease;`;
    googleImg.addEventListener('load', () => {
      googleImg.style.opacity = '1';
      onGeoTileLoaded();
    });
    googleImg.addEventListener('error', () => {
      googleImg.style.display = 'none';
    });
    googleImg.src = buildGoogleTileUrl(wrappedTx, ty, z, geoActiveLayerKey);

    tilesLayer.appendChild(baseImg);
    tilesLayer.appendChild(googleImg);
    entry = { baseImg, googleImg };
    geoTileNodes.set(tileKey, entry);
    return entry;
  }

  function syncGeoMapViewport() {
    const mapContainer = document.getElementById('geo-google-map');
    const tilesLayer = document.getElementById('geo-map-tiles');
    const pinsLayer = document.getElementById('geo-map-pins');
    const offlineFallback = document.getElementById('geo-offline-fallback');
    const loadingEl = document.getElementById('geo-map-loading');
    const attrEl = document.getElementById('geo-map-attribution');

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isOffline || !mapContainer || !tilesLayer || !pinsLayer) {
      if (loadingEl) loadingEl.classList.add('hidden');
      if (offlineFallback) offlineFallback.classList.remove('hidden');
      return;
    }

    if (offlineFallback) offlineFallback.classList.add('hidden');
    if (loadingEl && tilesLayer.childElementCount === 0) {
      loadingEl.classList.remove('hidden');
      if (geoTileLoadingTimer) clearTimeout(geoTileLoadingTimer);
      geoTileLoadingTimer = setTimeout(() => {
        loadingEl.classList.add('hidden');
      }, 2500);
    }
    bindGeoMapInteractions(mapContainer);

    const rect = typeof mapContainer.getBoundingClientRect === 'function'
      ? mapContainer.getBoundingClientRect()
      : { width: 880, height: 400 };
    const viewW = Math.max(320, Math.round(rect.width) || 880);
    const viewH = Math.max(360, Math.round(rect.height) || 400);

    const z = Math.max(3, Math.min(18, Math.round(geoCenterState.zoom)));
    const maxTileIdx = Math.pow(2, z);
    const centerPx = latLngToWorldPx(geoCenterState.lat, geoCenterState.lng, z);
    const topLeftX = centerPx.x - viewW / 2;
    const topLeftY = centerPx.y - viewH / 2;

    const minTx = Math.floor(topLeftX / 256);
    const maxTx = Math.floor((topLeftX + viewW) / 256);
    const minTy = Math.max(0, Math.floor(topLeftY / 256));
    const maxTy = Math.min(maxTileIdx - 1, Math.floor((topLeftY + viewH) / 256));

    const visibleKeys = new Set();
    for (let tx = minTx; tx <= maxTx; tx++) {
      const wrappedTx = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
      for (let ty = minTy; ty <= maxTy; ty++) {
        const left = Math.round(tx * 256 - topLeftX);
        const top = Math.round(ty * 256 - topLeftY);
        const tileKey = `${geoActiveLayerKey}:${z}:${tx}:${ty}`;
        visibleKeys.add(tileKey);
        createOrReuseTilePair(tileKey, wrappedTx, ty, z, left, top, tilesLayer);
      }
    }

    for (const [k, entry] of geoTileNodes.entries()) {
      if (!visibleKeys.has(k)) {
        entry.baseImg.remove();
        entry.googleImg.remove();
        geoTileNodes.delete(k);
      }
    }

    if (attrEl) {
      attrEl.textContent = geoActiveLayerKey === 'hybrid'
        ? 'Citra Satelit Google Maps | SIAP APII'
        : 'Data Peta Google Maps | SIAP APII';
    }

    const active = getActiveTenant();
    const tenants = getAllActiveTenants();
    const nextPinSig = `${active.code}|${z}|${Math.round(topLeftX)}|${Math.round(topLeftY)}|${tenants.map(x => x.code).join(',')}`;
    if (nextPinSig === geoPinsSignature) return;
    geoPinsSignature = nextPinSig;

    const pinHtmlParts = tenants.map(t => {
      const c = resolveTenantCoordinates(t);
      const p = latLngToWorldPx(c.lat, c.lng, z);
      const px = Math.round(p.x - topLeftX);
      const py = Math.round(p.y - topLeftY);
      const isSel = t.code === active.code;
      const pinBg = isSel ? '#9A3412' : '#1B1712';
      const ringClr = isSel ? '#FAF6EC' : '#C49A6C';
      const zIdx = isSel ? 5 : 3;
      const mapsUrl = buildGoogleMapsPinUrl(t);
      const infoCard = isSel
        ? `<div style="margin-top:6px;min-width:210px;max-width:260px;background:#FAF6EC;border:1.5px solid #1B1712;padding:8px 10px;box-shadow:4px 4px 0 rgba(27,23,18,0.22);text-align:left;">
             <div style="font-size:11px;font-weight:700;color:#9A3412;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(t.level || 'WILAYAH')}</div>
             <div style="font-size:12px;font-weight:700;color:#1B1712;margin:2px 0;">${escapeHtml(t.name)}</div>
             <div style="font-size:11px;color:#4A4238;line-height:1.35;margin-bottom:6px;">${escapeHtml(t.address || t.city || '')}</div>
             <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:44px;font-size:11px;font-weight:700;color:#FAF6EC;background:#9A3412;border:1.5px solid #1B1712;padding:3px 12px;text-decoration:none;">Rute Google Maps</a>
           </div>`
        : '';

      return `<div style="position:absolute;left:${px}px;top:${py}px;transform:translate(-50%,-100%);z-index:${zIdx};display:flex;flex-direction:column;align-items:center;">
        <button type="button" data-action="focus-geo-tenant" data-tenant-slug="${escapeHtml(t.slug)}" title="${escapeHtml(t.name)}" style="display:flex;align-items:center;gap:5px;background:none;border:none;padding:9px 6px;margin:-9px -6px;cursor:pointer;">
          <span style="width:26px;height:26px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:${pinBg};border:2px solid #FAF6EC;box-shadow:2px 2px 0 rgba(27,23,18,0.35);display:inline-flex;align-items:center;justify-content:center;">
            <span style="width:9px;height:9px;border-radius:9999px;background:${ringClr};transform:rotate(45deg);display:block;"></span>
          </span>
          <span style="background:${pinBg};color:#FAF6EC;font-family:Jost,sans-serif;font-size:11px;font-weight:700;padding:2px 8px;white-space:nowrap;border:1.5px solid #FAF6EC;box-shadow:2px 2px 0 rgba(27,23,18,0.3);">${escapeHtml(t.name)}</span>
        </button>
        ${infoCard}
      </div>`;
    });
    pinsLayer.innerHTML = pinHtmlParts.join('');
  }

  function setGeoMapLayer(layerKey) {
    geoActiveLayerKey = layerKey === 'hybrid' ? 'hybrid' : 'roadmap';
    updateGeoLayerButtons();
    syncGeoMapViewport();
  }

  function zoomGeoMap(delta) {
    geoCenterState.zoom = Math.max(4, Math.min(18, geoCenterState.zoom + Number(delta || 0)));
    syncGeoMapViewport();
  }

  function focusGeoTenant(slugOrCode) {
    const tenants = getAllActiveTenants();
    const match = matchTenantSlug(tenants, slugOrCode);
    if (!match) return;
    const coords = resolveTenantCoordinates(match);
    geoCenterState = { lat: coords.lat, lng: coords.lng, zoom: coords.zoom };
    const activeLabelEl = document.getElementById('geo-active-label');
    if (activeLabelEl) activeLabelEl.textContent = `${match.name} - ${match.city || 'Indonesia'}`;
    const activeAddrEl = document.getElementById('geo-active-address');
    if (activeAddrEl) activeAddrEl.textContent = match.address || 'Sekretariat Yayasan Apologet Islam Indonesia';
    const gmapsLinkEl = document.getElementById('geo-google-maps-link');
    if (gmapsLinkEl) gmapsLinkEl.href = buildGoogleMapsPinUrl(match);
    geoPinsSignature = '';
    syncGeoMapViewport();
  }

  function fitAllGeoMarkers() {
    const tenants = getAllActiveTenants();
    if (tenants.length === 0) return;
    const coords = tenants.map(resolveTenantCoordinates);
    const avgLat = coords.reduce((s, c) => s + c.lat, 0) / coords.length;
    const avgLng = coords.reduce((s, c) => s + c.lng, 0) / coords.length;
    geoCenterState = {
      lat: avgLat,
      lng: avgLng,
      zoom: tenants.length <= 2 ? 11 : 5
    };
    syncGeoMapViewport();
  }

  function renderGeoDakwah() {
    const tenants = getAllActiveTenants();
    const active = getActiveTenant();
    const activeCoords = resolveTenantCoordinates(active);
    const activeMapsUrl = buildGoogleMapsPinUrl(active);
    geoCenterState = { lat: activeCoords.lat, lng: activeCoords.lng, zoom: activeCoords.zoom };

    const summaryEl = document.getElementById('geo-active-summary');
    if (summaryEl) {
      summaryEl.textContent = `Navigasi Wilayah Operasional (${tenants.length} Wilayah Aktif):`;
    }

    const activeLabelEl = document.getElementById('geo-active-label');
    if (activeLabelEl) {
      activeLabelEl.textContent = `${active.name} - ${active.city || 'Indonesia'}`;
    }
    const activeAddrEl = document.getElementById('geo-active-address');
    if (activeAddrEl) {
      activeAddrEl.textContent = active.address || 'Sekretariat Yayasan Apologet Islam Indonesia';
    }
    const gmapsLinkEl = document.getElementById('geo-google-maps-link');
    if (gmapsLinkEl) gmapsLinkEl.href = activeMapsUrl;

    const navEl = document.getElementById('geo-nav-buttons');
    if (navEl) {
      navEl.innerHTML = tenants.map(t => {
        const isCurrent = t.code === active.code;
        const btnClass = isCurrent
          ? 'bg-[#9A3412] text-[#FAF6EC] border border-[#FAF6EC]'
          : 'bg-[#312B23] hover:bg-[#4A4238] text-[#FAF6EC] border border-[#A67C52]';
        return `<button type="button" data-action="focus-geo-tenant" data-tenant-slug="${escapeHtml(t.slug)}" class="min-h-[44px] px-3 py-1 text-xs font-bold transition-colors ${btnClass}">${escapeHtml(t.name)}</button>`;
      }).join('');
    }

    const elW = document.getElementById('geo-stat-wilayah');
    const elWSub = document.getElementById('geo-stat-wilayah-sub');
    const elA = document.getElementById('geo-stat-anggota');
    const elASub = document.getElementById('geo-stat-anggota-sub');
    const elM = document.getElementById('geo-stat-muallaf');
    const elMSub = document.getElementById('geo-stat-muallaf-sub');
    const elG = document.getElementById('geo-stat-agenda');
    const elGSub = document.getElementById('geo-stat-agenda-sub');

    if (isDemoMode()) {
      const db = getSharedDb();
      const scopedAnggota = (db.anggota || []).filter(a => a.tenantId === active.code);
      const scopedReceipts = ((db.kas && db.kas.transactions) || []).filter(tx => tx.tenantId === active.code && tx.statusApproval === 'APPROVED');
      const scopedAgenda = (db.agenda || []).filter(a => a.tenantId === active.code);
      if (elW) elW.textContent = `${tenants.length} Wilayah`;
      if (elWSub) elWSub.textContent = `Target Pengembangan 38 Provinsi`;
      if (elA) elA.textContent = `${scopedAnggota.length} Pendaftar KTA`;
      if (elASub) elASub.textContent = `Cakupan ${active.name} (bukan Donatur)`;
      if (elM) elM.textContent = `${scopedReceipts.length} Kwitansi`;
      if (elMSub) elMSub.textContent = `Kas Terverifikasi ${active.name}`;
      if (elG) elG.textContent = `${scopedAgenda.length} Agenda`;
      if (elGSub) elGSub.textContent = `Jadwal Lokal ${active.name}`;
    } else {
      const scopedAgendaCount = serverState.agenda.filter(a => a.tenantId === active.code).length;
      const scopedReceiptCount = serverState.kasReceipts.filter(r => r.wilayah_id === active.code).length;
      if (elW) {
        elW.textContent = serverState.wilayahStatus === 'error'
          ? 'Gagal memuat'
          : (serverState.wilayahStatus === 'ready' ? `${tenants.length} Wilayah` : 'Memuat...');
      }
      if (elWSub) elWSub.textContent = 'Target Pengembangan 38 Provinsi';
      if (elA) elA.textContent = 'Privat (UU PDP)';
      if (elASub) elASub.textContent = `Pendaftar KTA ${active.name} (bukan Donatur)`;
      if (elM) {
        elM.textContent = serverState.kasStatus === 'error'
          ? 'Gagal memuat'
          : (serverState.kasStatus === 'ready' ? `${scopedReceiptCount} Kwitansi` : 'Memuat...');
      }
      if (elMSub) elMSub.textContent = `Kas Terverifikasi ${active.name}`;
      if (elG) {
        elG.textContent = serverState.agendaStatus === 'error'
          ? 'Gagal memuat'
          : (serverState.agendaStatus === 'ready' ? `${scopedAgendaCount} Agenda` : 'Memuat...');
      }
      if (elGSub) elGSub.textContent = `Jadwal Lokal ${active.name}`;
    }

    const offlineCoords = document.getElementById('geo-offline-coords');
    const offlineGmapsLink = document.getElementById('geo-offline-gmaps-link');
    if (offlineCoords) {
      offlineCoords.textContent = `${active.name}: ${active.address} (Titik Koordinat: ${activeCoords.lat.toFixed(4)}, ${activeCoords.lng.toFixed(4)}).`;
    }
    if (offlineGmapsLink) {
      offlineGmapsLink.href = activeMapsUrl;
    }

    updateGeoLayerButtons();
    syncGeoMapViewport();
  }

  function resolveCrowdfundingCause() {
    const tenant = getActiveTenant();
    const rows = isDemoMode() ? getSharedDb().causes : serverState.causes;
    const cause = tenant && (rows || []).find(row => row.tenantId === tenant.code &&
      ['AKTIF', 'ACTIVE'].includes(String(row.status || 'AKTIF').toUpperCase()));
    return { cause: cause || null, isFallback: false };
  }

  function renderCrowdfunding() {
    const stateBox = document.getElementById('crowdfund-state-box');
    const contentBox = document.getElementById('crowdfund-content');

    if (!isDemoMode()) {
      if (serverState.causesStatus === 'loading' || serverState.causesStatus === 'idle') {
        if (contentBox) contentBox.classList.add('hidden');
        if (stateBox) {
          stateBox.classList.remove('hidden');
          stateBox.innerHTML = renderLoadingStateHtml('Memuat program amal jariyah wilayah dari server...');
        }
        return;
      }
      if (serverState.causesStatus === 'error') {
        if (contentBox) contentBox.classList.add('hidden');
        if (stateBox) {
          stateBox.classList.remove('hidden');
          stateBox.innerHTML = renderErrorStateHtml(serverState.causesError, 'causes');
        }
        return;
      }
    }

    const { cause, isFallback } = resolveCrowdfundingCause();
    if (!cause) {
      if (contentBox) contentBox.classList.add('hidden');
      if (stateBox) {
        stateBox.classList.remove('hidden');
        stateBox.innerHTML = renderEmptyStateHtml('Belum ada program crowdfunding amal jariyah aktif untuk wilayah ini.', 'causes');
      }
      return;
    }

    if (stateBox) stateBox.classList.add('hidden');
    if (contentBox) contentBox.classList.remove('hidden');

    const elTitle = document.getElementById('crowdfund-title');
    const elCurr = document.getElementById('crowdfund-current');
    const elTgt = document.getElementById('crowdfund-target');
    const elBar = document.getElementById('crowdfund-progress-bar');
    const elPct = document.getElementById('crowdfund-pct');
    const elDonors = document.getElementById('crowdfund-donors');
    const elDonorsWrap = document.getElementById('crowdfund-donors-wrap');
    const elFallback = document.getElementById('crowdfund-fallback-badge');

    const current = Number(cause.current) || 0;
    const target = Math.max(1, Number(cause.target) || 1);
    const pct = Math.min(100, Math.round((current / target) * 100));

    if (elTitle) elTitle.textContent = cause.title;
    if (elCurr) elCurr.textContent = 'Rp ' + current.toLocaleString('id-ID');
    if (elTgt) elTgt.textContent = 'Rp ' + target.toLocaleString('id-ID');
    if (elDonorsWrap) {
      const hasDonors = cause.donorsCount !== null && cause.donorsCount !== undefined && Number.isFinite(Number(cause.donorsCount));
      elDonorsWrap.classList.toggle('hidden', !hasDonors);
      if (hasDonors && elDonors) {
        elDonors.textContent = Number(cause.donorsCount).toLocaleString('id-ID');
      }
    }
    if (elBar) elBar.style.width = pct + '%';
    if (elPct) elPct.textContent = pct + '%';
    if (elFallback) elFallback.classList.toggle('hidden', !isFallback);
  }

  function resolveBankInfo() {
    const t = getActiveTenant();
    const requested = new URLSearchParams(window.location.search).get('tujuan');
    const empty = { bank: null, isFallback: false, requested };
    if (!t || !isFeatureEnabled('donasi')) return empty;
    let accounts = serverState.paymentAccounts || [];
    if (isDemoMode()) {
      const latest = new Map();
      for (const event of getSharedDb().paymentDecisions || []) {
        if (event.wilayah_id === t.code) latest.set(event.id, event);
      }
      accounts = [...latest.values()].filter(row => row.status === 'ACTIVE');
    }
    const local = accounts.filter(row => row.wilayah_id === t.code);
    const chosen = requested !== null ? local.find(a => a.id === requested) : local.find(a => a.tipe_akun === 'BANK');
    if (chosen?.tipe_akun === 'QRIS') return { ...empty, merchant: chosen };
    if (chosen?.tipe_akun === 'BANK' && chosen.no_rekening) return { ...empty, bank: {
      id: chosen.id, name: chosen.nama_akun, accountNo: chosen.no_rekening, accountName: chosen.atas_nama,
      qrisText: 'Transfer ' + t.name
    } };
    if (requested === null && isDemoMode() && t.bank?.accountNo) return { ...empty, bank: t.bank };
    return empty;
  }

  function renderInfaqView() {
    const t = getActiveTenant();
    if (!t) return;
    const { bank, isFallback, requested, merchant } = resolveBankInfo();
    const heroNo = document.getElementById('hero-bank-no');
    const heroName = document.getElementById('hero-bank-name');
    if (heroNo) heroNo.textContent = bank ? bank.name + ' ' + bank.accountNo : '';
    if (heroName) heroName.textContent = bank ? 'a.n. ' + bank.accountName : '';

    const elFallback = document.getElementById('infaq-fallback-badge');
    if (elFallback) elFallback.classList.toggle('hidden', !isFallback || !isFeatureEnabled('donasi'));
    const hasPaymentDestination = Boolean(bank && bank.accountNo);
    const paymentUnavailable = document.getElementById('infaq-payment-unavailable');
    const paymentActions = document.getElementById('infaq-payment-actions');
    const paymentQris = document.getElementById('infaq-payment-qris');
    if (paymentUnavailable) {
      paymentUnavailable.classList.toggle('hidden', hasPaymentDestination);
      const message = paymentUnavailable.querySelector('[data-payment-unavailable-message]');
      if (message) message.textContent = !isDemoMode() && serverState.paymentAccountsStatus === 'loading'
        ? 'Memuat tujuan pembayaran resmi wilayah ini.'
        : merchant ? 'Simulasi QRIS ' + t.name + ' · ' + merchant.nama_akun + ' · ' + merchant.atas_nama + '. Kode pembayaran belum tersedia.'
        : requested !== null ? 'Tujuan donasi pada tautan ini tidak tersedia. Hubungi sekretariat wilayah sebelum melakukan transfer.'
        : 'Wilayah ini belum memiliki rekening penerima donasi aktif. Konfirmasi donasi sementara belum tersedia.';
    }
    paymentActions?.classList.toggle('hidden', !hasPaymentDestination);
    paymentQris?.classList.toggle('hidden', !hasPaymentDestination);

    if (bank) {
      const elBankTitle = document.getElementById('infaq-bank-name-title');
      const elBankNo = document.getElementById('infaq-bank-no');
      const elBankName = document.getElementById('infaq-bank-name');
      const elQrisLabel = document.getElementById('infaq-qris-label');

      if (elBankTitle) elBankTitle.textContent = (bank.name || 'Bank Syariah Indonesia (BSI)').toUpperCase();
      if (elBankNo) elBankNo.textContent = bank.accountNo;
      if (elBankName) elBankName.textContent = bank.accountName;
      if (elQrisLabel) elQrisLabel.textContent = bank.qrisText || ('QRIS ' + t.name.toUpperCase());
    }

    // Live 4-Kantong Balance Summary
    const summaryEl = document.getElementById('infaq-kas-summary');
    if (summaryEl) {
      if (!isDemoMode() && (serverState.kasStatus === 'loading' || serverState.kasStatus === 'idle')) {
        summaryEl.innerHTML = renderLoadingStateHtml('Memuat transparansi saldo 4 kantong kas syar\'i dari server...');
      } else if (!isDemoMode() && serverState.kasStatus === 'error') {
        summaryEl.innerHTML = renderErrorStateHtml(serverState.kasError, 'kas');
      } else {
        let bal;
      if (isDemoMode()) {
        const db = getSharedDb();
        bal = (db.kas && db.kas.balances)
          ? (db.kas.balances[t.code] || { INFAQ_DAKWAH: 0, ZAKAT: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 })
          : { INFAQ_DAKWAH: 0, ZAKAT: 0, WAKAF: 0, AMIL_OPERASIONAL: 0 };
      } else {
          const srvWilBal = (serverState.kasByWilayah && serverState.kasByWilayah[t.code]) || serverState.kasBalances || {};
          bal = {
            INFAQ_DAKWAH: Number(srvWilBal.infaq_dakwah) || 0,
            ZAKAT: Number(srvWilBal.zakat) || 0,
            WAKAF: Number(srvWilBal.wakaf) || 0,
            AMIL_OPERASIONAL: Number(srvWilBal.amil_operasional) || 0
          };
        }

        const wallets = [
          { key: 'INFAQ_DAKWAH', label: 'Infaq Dakwah', note: 'Kajian & Safari' },
          { key: 'ZAKAT', label: 'Zakat 8 Ashnaf', note: 'Muallaf & Mustahik' },
          { key: 'WAKAF', label: 'Wakaf Produktif', note: 'Aset & Studio' },
          { key: 'AMIL_OPERASIONAL', label: 'Amil Operasional', note: 'Sekretariat' }
        ];
        summaryEl.innerHTML = wallets.map(w => `
          <div class="p-3.5 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] flex flex-col gap-1">
            <span class="text-[11px] font-bold uppercase tracking-wider text-[#9A3412]">${escapeHtml(w.label)}</span>
            <span class="font-mono font-bold text-base sm:text-lg text-[#1B1712] tabular-nums">Rp ${(Number(bal[w.key]) || 0).toLocaleString('id-ID')}</span>
            <span class="text-[11px] text-[#4A4238]">${escapeHtml(w.note)}</span>
          </div>
        `).join('');
      }
    }

    // Update SVG QRIS / Kode Referensi preview
    const qrWrap = document.getElementById('infaq-qris-svg-container');
    if (qrWrap && bank) {
      const kantong = document.getElementById('infaq-kantong-select')?.value || 'INFAQ_DAKWAH';
      const amt = Number(document.getElementById('infaq-custom-input')?.value) || 100000;
      const qrInfo = resolveInfaqQrDisplay(bank, t, `APII|${t.code}|${kantong}|${amt}`, amt, `REF-${t.code}`, 210);
      qrWrap.innerHTML = qrInfo.html;
      const elHead = document.getElementById('infaq-qris-heading');
      const elBadge = document.getElementById('infaq-qris-badge');
      const elLabel = document.getElementById('infaq-qris-label');
      const elCap = document.getElementById('infaq-qris-caption');
      if (elHead) elHead.textContent = qrInfo.heading;
      if (elBadge) elBadge.textContent = qrInfo.badge;
      if (elLabel) elLabel.textContent = qrInfo.label;
      if (elCap) elCap.textContent = qrInfo.caption;
    }

    renderInfaqReceipts();
  }

  function renderInfaqReceipts() {
    const container = document.getElementById('infaq-receipts-section');
    if (!container) return;
    const t = getActiveTenant();

    if (!isDemoMode() && (serverState.kasStatus === 'loading' || serverState.kasStatus === 'idle')) {
      container.innerHTML = renderLoadingStateHtml('Memuat daftar kwitansi dan ringkasan transaksi kas terverifikasi...');
      return;
    }
    if (!isDemoMode() && serverState.kasStatus === 'error') {
      container.innerHTML = renderErrorStateHtml(serverState.kasError, 'kas');
      return;
    }

    let receipts = [];
    let saldoAwalTotal = 0;
    let totalSaldoAkhir = 0;

    if (isDemoMode()) {
      const db = getSharedDb();
      const approvedTx = ((db.kas && db.kas.transactions) || [])
        .filter(tx => tx.tenantId === t.code && tx.statusApproval === 'APPROVED');
      receipts = approvedTx.map(tx => {
        const isOpening = String(tx.kategori || '').toLowerCase() === 'saldo awal' || String(tx.noVoucher || '').startsWith('SALDO-AWAL');
        const mult = tx.tipe === 'KELUAR' ? -1 : 1;
        const signed = (Number(tx.nominal) || 0) * mult;
        if (isOpening) saldoAwalTotal += signed;
        totalSaldoAkhir += signed;
        return {
          id: tx.id,
          wilayah_id: tx.tenantId,
          no_voucher: tx.noVoucher,
          no_kwitansi: tx.noKwitansi,
          tipe: tx.tipe,
          kantong_syariah: tx.kantongSyariah,
          kategori: tx.kategori,
          nominal: Number(tx.nominal) || 0,
          signed_nominal: signed,
          tanggal: tx.tanggal,
          keterangan: tx.keterangan,
          is_opening_balance: isOpening
        };
      });
    } else {
      receipts = (serverState.kasReceipts || []).filter(r => !r.wilayah_id || r.wilayah_id === t.code);
      const srvBal = (serverState.kasByWilayah && serverState.kasByWilayah[t.code]) || serverState.kasBalances || {};
      const srvSaw = (serverState.kasSaldoAwalByWilayah && serverState.kasSaldoAwalByWilayah[t.code]) || serverState.kasSaldoAwal || {};
      saldoAwalTotal = Number(srvSaw.total) || 0;
      totalSaldoAkhir = Number(srvBal.total) || receipts.reduce((s, r) => s + (Number(r.signed_nominal) || 0), 0);
    }

    const mutasiBersih = totalSaldoAkhir - saldoAwalTotal;

    if (receipts.length === 0) {
      container.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-headline font-bold text-base text-primary">Daftar Kwitansi &amp; Ringkasan Transaksi Terverifikasi Publik (${escapeHtml(t.name)})</h2>
        </div>
        ${renderEmptyStateHtml('Belum ada kwitansi kas terverifikasi publik untuk wilayah ini.', 'kas')}
      `;
      return;
    }

    const showVerif = isFeatureEnabled('verifikasi');

    container.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-solid border-[#A67C52] pb-3">
        <div>
          <h3 class="font-headline font-bold text-base sm:text-lg text-[#1B1712]">Daftar Kwitansi Terverifikasi</h3>
          <p class="text-xs text-[#4A4238]">Rekonsiliasi saldo awal dan mutasi kas berstatus APPROVED pada ${escapeHtml(t.name)}.</p>
        </div>
        <span class="public-status-label">${receipts.length} Kwitansi</span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
        <div class="p-3.5 bg-[#F2ECDC] border-[1.5px] border-[#1B1712]">
          <span class="text-[11px] font-bold uppercase text-[#4A4238] block">Saldo Awal</span>
          <strong class="font-mono font-bold text-base text-[#1B1712] block mt-0.5">Rp ${saldoAwalTotal.toLocaleString('id-ID')}</strong>
        </div>
        <div class="p-3.5 bg-[#F2ECDC] border-[1.5px] border-[#1B1712]">
          <span class="text-[11px] font-bold uppercase text-[#4A4238] block">Mutasi Bersih</span>
          <strong class="font-mono font-bold text-base ${mutasiBersih >= 0 ? 'text-[#143D17]' : 'text-[#9A2121]'} block mt-0.5">${mutasiBersih >= 0 ? '+' : '-'}Rp ${Math.abs(mutasiBersih).toLocaleString('id-ID')}</strong>
        </div>
        <div class="p-3.5 bg-[#FAF6EC] border-[1.5px] border-[#9A3412]">
          <span class="text-[11px] font-bold uppercase text-[#9A3412] block">Total 4 Kantong Kas</span>
          <strong class="font-mono font-bold text-base text-[#1B1712] block mt-0.5">Rp ${totalSaldoAkhir.toLocaleString('id-ID')}</strong>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b-[1.5px] border-[#1B1712] bg-[#F2ECDC] text-[11px] uppercase tracking-wider text-[#1B1712]">
              <th class="py-2.5 pr-3 pl-2">No. Kwitansi / Voucher</th>
              <th class="py-2.5 px-3">Tanggal</th>
              <th class="py-2.5 px-3">Kantong</th>
              <th class="py-2.5 px-3">Uraian</th>
              <th class="py-2.5 px-3 text-right">Nominal</th>
              ${showVerif ? '<th class="py-2.5 pl-3 pr-2 text-right">Verifikasi</th>' : ''}
            </tr>
          </thead>
          <tbody class="divide-y divide-[#DCD5C2]">
            ${receipts.map(r => {
              const kwCode = r.no_kwitansi || r.no_voucher || r.id;
              const isOut = String(r.tipe || '').toUpperCase() === 'KELUAR';
              return `
                <tr class="hover:bg-[#F2ECDC]/60">
                  <td class="py-2.5 pr-3 pl-2 font-mono font-bold text-[#1B1712] whitespace-nowrap tabular-nums">
                    <span>${escapeHtml(kwCode)}</span>
                    <span class="block text-[11px] font-normal text-[#4A4238]">${escapeHtml(r.no_voucher || '-')}</span>
                  </td>
                  <td class="py-2.5 px-3 whitespace-nowrap tabular-nums text-[#4A4238]">${escapeHtml(formatDateOnly(r.tanggal || '-'))}</td>
                  <td class="py-2.5 px-3 whitespace-nowrap">
                    <span class="px-2 py-0.5 bg-[#F2ECDC] border border-[#1B1712] text-[#1B1712] font-semibold text-[11px]">${escapeHtml(r.kantong_syariah || '-')}</span>
                  </td>
                  <td class="py-2.5 px-3 min-w-[200px] text-[#1B1712]">
                    <span>${escapeHtml(r.keterangan || r.kategori || '-')}</span>
                    ${r.is_opening_balance ? ' <span class="text-[11px] font-bold px-1.5 py-0.5 bg-[#FCF1DF] text-[#7A4B12] border border-[#A67C52]">Saldo Awal</span>' : ''}
                  </td>
                  <td class="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap tabular-nums ${isOut ? 'text-[#9A2121]' : 'text-[#143D17]'}">
                    ${isOut ? '-' : '+'}Rp ${Number(r.nominal || 0).toLocaleString('id-ID')}
                  </td>
                  ${showVerif ? `<td class="py-2.5 pl-3 pr-2 text-right whitespace-nowrap">
                    <a href="#/verifikasi?token=${encodeURIComponent(r.no_voucher || kwCode)}" data-route="#/verifikasi?token=${encodeURIComponent(r.no_voucher || kwCode)}" class="inline-flex items-center min-h-[44px] px-3 py-1 bg-[#FAF6EC] hover:bg-[#F2ECDC] border-[1.5px] border-[#1B1712] text-[#9A3412] font-bold text-[11px]">
                      Cek Bukti
                    </a>
                  </td>` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function resolveWartaForTenant() {
    if (!isFeatureEnabled('warta')) return { list: [], isFallback: false };
    if (!isDemoMode()) {
      return { list: serverState.warta, isFallback: serverState.wartaIsFallback };
    }
    const db = getSharedDb();
    const t = getActiveTenant();
    const allCms = (db.cms || []).filter(c =>
      (c.status || 'PUBLISHED') === 'PUBLISHED' && String(c.kategori || '').trim().toUpperCase() !== 'AGENDA'
    );
    let list = allCms.filter(c => c.tenantId === t.code);
    let isFallback = false;

    if (list.length === 0 && t.code !== 'DPP_PUSAT') {
      list = allCms.filter(c => c.tenantId === 'DPP_PUSAT');
      isFallback = list.length > 0;
    }
    return { list, isFallback };
  }

  function resolveAgendaForTenant() {
    if (!isFeatureEnabled('agenda')) return { list: [], isFallback: false };
    if (!isDemoMode()) {
      return { list: serverState.agenda, isFallback: serverState.agendaIsFallback };
    }
    const db = getSharedDb();
    const t = getActiveTenant();
    const allAgenda = db.agenda || [];
    let list = allAgenda.filter(a => a.tenantId === t.code);
    let isFallback = false;

    if (list.length === 0 && t.code !== 'DPP_PUSAT') {
      list = allAgenda.filter(a => a.tenantId === 'DPP_PUSAT');
      isFallback = list.length > 0;
    }
    return { list, isFallback };
  }

  function getWartaShareSlug(w) {
    return (w && (w.slug || w.id)) ? String(w.slug || w.id) : slugify(w && w.judul);
  }

  function renderWartaCardHtml(w) {
    const shareSlug = getWartaShareSlug(w);
    const articleUrl = `#/warta/${encodeURIComponent(shareSlug)}`;
    return `
      <article class="p-5 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] flex flex-col justify-between gap-3">
        <div>
          <span class="public-status-label">${escapeHtml(w.kategori || 'Warta')}</span>
          <h3 class="font-headline font-bold text-base sm:text-lg text-[#1B1712] mt-2 leading-snug">
            <a href="${articleUrl}" data-action="open-warta-modal" data-warta-slug="${escapeHtml(shareSlug)}" class="hover:text-[#9A3412] hover:underline inline-flex items-center min-h-[44px]">${escapeHtml(w.judul)}</a>
          </h3>
          <p class="font-reading text-xs text-[#4A4238] leading-relaxed mt-1">${escapeHtml(w.ringkasan)}</p>
        </div>
        <div class="pt-3 border-t border-[#DCD5C2] flex items-center justify-between gap-2 text-xs text-[#4A4238]">
          <span class="tabular-nums">${escapeHtml(w.tanggal)} <span aria-hidden="true">|</span> ${escapeHtml(w.penulis || 'Sekretariat APII')}</span>
          <button type="button" data-action="open-warta-modal" data-warta-slug="${escapeHtml(shareSlug)}" class="min-h-[44px] inline-flex items-center px-3 py-1 bg-[#F2ECDC] hover:bg-[#DCD5C2] border-[1.5px] border-[#1B1712] text-[#1B1712] font-bold text-xs transition-colors shrink-0">
            Baca Artikel
          </button>
        </div>
      </article>
    `;
  }

  function openWartaModalBySlug(slugOrId) {
    if (!isFeatureEnabled('warta')) return;
    let decoded;
    try {
      decoded = decodeURIComponent(String(slugOrId || '')).trim().toLowerCase();
    } catch {
      showToast('Tautan artikel tidak valid.', 'warning');
      return;
    }
    if (!decoded) return;
    const { list } = resolveWartaForTenant();
    const item = list.find(w =>
      String(w.slug || '').toLowerCase() === decoded ||
      String(w.id || '').toLowerCase() === decoded ||
      slugify(w.judul) === decoded
    );
    if (!item) {
      showToast('Artikel warta tidak ditemukan.', 'warning');
      return;
    }

    const modal = document.getElementById('modal-warta-reader');
    const tagEl = document.getElementById('warta-reader-tag');
    const titleEl = document.getElementById('warta-reader-title');
    const metaEl = document.getElementById('warta-reader-meta');
    const bodyEl = document.getElementById('warta-reader-body');
    const copyBtn = document.getElementById('btn-modal-copy-warta');
    const shareBtn = document.getElementById('btn-modal-share-warta');

    const tenants = getAllActiveTenants();
    const tenantObj = tenants.find(t => t.code === item.tenantId) || getActiveTenant();
    const shareSlug = getWartaShareSlug(item);
    const shareUrl = (typeof window !== 'undefined' && window.location)
      ? `${window.location.href.split('#')[0]}#/warta/${encodeURIComponent(shareSlug)}`
      : `#/warta/${encodeURIComponent(shareSlug)}`;

    if (tagEl) tagEl.textContent = `${String(item.kategori || 'WARTA APII').toUpperCase()} - ${tenantObj.name}`;
    if (titleEl) titleEl.textContent = item.judul || '';
    if (metaEl) metaEl.textContent = `${item.tanggal || '-'} | ${item.penulis || 'Sekretariat APII'}`;
    if (bodyEl) {
      bodyEl.innerHTML = `
        ${item.ringkasan ? `<p class="font-semibold text-primary">${escapeHtml(item.ringkasan)}</p>` : ''}
        <p>${escapeHtml(item.konten || item.ringkasan || '')}</p>
      `;
    }
    if (copyBtn) copyBtn.setAttribute('data-share-url', shareUrl);
    if (shareBtn) shareBtn.setAttribute('data-share-url', shareUrl);

    openModal(modal);
  }

  function renderWartaDetail(slugOrId) {
    if (slugOrId) {
      openWartaModalBySlug(slugOrId);
    }
  }

  function loadMoreWarta() {
    wartaVisibleLimit += 4;
    renderRegionalWartaAndAgenda();
  }

  function loadMoreAgenda() {
    agendaVisibleLimit += 4;
    renderRegionalWartaAndAgenda();
  }

  function setupProgressiveLoadObservers() {
    if (typeof IntersectionObserver === 'undefined') return;
    const wartaSentinel = document.getElementById('warta-load-sentinel');
    if (progressiveWartaObserver) {
      progressiveWartaObserver.disconnect();
      progressiveWartaObserver = null;
    }
    if (wartaSentinel) {
      progressiveWartaObserver = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) {
          const { list } = resolveWartaForTenant();
          if (wartaVisibleLimit < list.length) {
            loadMoreWarta();
          }
        }
      }, { rootMargin: '120px 0px' });
      progressiveWartaObserver.observe(wartaSentinel);
    }

    const agendaSentinel = document.getElementById('agenda-load-sentinel');
    if (progressiveAgendaObserver) {
      progressiveAgendaObserver.disconnect();
      progressiveAgendaObserver = null;
    }
    if (agendaSentinel) {
      progressiveAgendaObserver = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) {
          const { list } = resolveAgendaForTenant();
          const upcomingCount = list.filter(a => !a.isPast).length;
          if (agendaVisibleLimit < upcomingCount) {
            loadMoreAgenda();
          }
        }
      }, { rootMargin: '120px 0px' });
      progressiveAgendaObserver.observe(agendaSentinel);
    }
  }

  function copyWartaShareUrl(url) {
    copyText(url, 'Tautan artikel warta berhasil disalin.');
  }

  async function shareWartaUrl(url) {
    const shareUrl = String(url || '').trim();
    if (!shareUrl) return;
    const title = document.getElementById('warta-reader-title')?.textContent || 'Warta APII';
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: title, url: shareUrl });
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
    }
    copyText(shareUrl, 'Tautan artikel disalin. Silakan bagikan melalui aplikasi pilihan Anda.');
  }

  function renderAgendaCardHtml(ag) {
    const isPast = Boolean(ag.isPast);
    const actionHtml = ag.eventState === 'CANCELLED'
      ? `<span class="min-h-[44px] inline-flex items-center px-4 py-2 bg-[#FCEAEA] text-[#9A2121] font-bold text-xs border-[1.5px] border-[#B3261E]">Agenda Dibatalkan</span>`
      : ag.eventState === 'POSTPONED'
        ? `<span class="min-h-[44px] inline-flex items-center px-4 py-2 bg-[#FCF1DF] text-[#7A4B12] font-bold text-xs border-[1.5px] border-[#A67C52]">Agenda Ditunda</span>`
      : (isPast || !ag.registrationOpen)
      ? `<button type="button" disabled aria-disabled="true" class="min-h-[44px] px-4 py-2 bg-[#F2ECDC] text-[#4A4238] font-bold text-xs cursor-not-allowed border-[1.5px] border-[#DCD5C2] shrink-0">Pendaftaran Ditutup</button>`
      : `<button type="button" data-action="open-agenda-rsvp" data-agenda-id="${escapeHtml(ag.id || '')}" class="min-h-[44px] px-4 py-2 bg-[#9A3412] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-xs hover:bg-[#7C2D12] shrink-0 transition-colors">Daftar Hadir</button>`;

    return `
      <div class="p-4 sm:p-5 bg-[#FAF6EC] border-[1.5px] ${isPast ? 'border-[#DCD5C2] opacity-90' : 'border-[#1B1712]'} flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div class="flex items-start gap-3.5">
          <div class="w-12 h-12 border-[1.5px] ${isPast ? 'bg-[#F2ECDC] text-[#4A4238] border-[#DCD5C2]' : 'bg-[#1B1712] text-[#FAF6EC] border-[#1B1712]'} flex flex-col items-center justify-center font-bold shrink-0 tabular-nums">
            <span class="text-[11px] leading-tight uppercase">${escapeHtml(ag.month)}</span>
            <span class="text-lg leading-tight">${escapeHtml(ag.day)}</span>
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="public-status-label">${escapeHtml(ag.category)}</span>
              ${isPast ? '<span class="public-status-label">Agenda Terlaksana - Pendaftaran Ditutup</span>' : ''}
              ${ag.eventState === 'CANCELLED' ? '<span class="public-status-label bg-[#FCEAEA] text-[#9A2121]">Dibatalkan</span>' : ''}
              ${ag.eventState === 'POSTPONED' ? '<span class="public-status-label bg-[#FCF1DF] text-[#7A4B12]">Ditunda</span>' : ''}
            </div>
            <h3 class="font-headline font-bold text-sm sm:text-base text-[#1B1712] mt-1">${escapeHtml(ag.title)}</h3>
            <p class="text-[#4A4238] mt-0.5">Narasumber: ${escapeHtml(ag.speaker)} <span aria-hidden="true">|</span> Lokasi: ${escapeHtml(ag.location)}${ag.eventDate ? ' | Tanggal: ' + escapeHtml(ag.eventDate) : ''}</p>
            ${ag.eventChangeNote ? `<p class="mt-2 rounded-md border border-[#A67C52] bg-white px-3 py-2 text-[#4A4238]">${escapeHtml(ag.eventChangeNote)}</p>` : ''}
          </div>
        </div>
        ${actionHtml}
      </div>
    `;
  }

  function renderRegionalWartaAndAgenda() {
    const wartaRes = resolveWartaForTenant();
    currentModalWarta = wartaRes.list;

    const wartaViewFallback = document.getElementById('warta-view-fallback-badge');
    if (wartaViewFallback) wartaViewFallback.classList.toggle('hidden', !wartaRes.isFallback);

    let wartaFullHtml;
    let hasMoreWarta = false;
    if (!isDemoMode() && (serverState.contentStatus === 'loading' || serverState.contentStatus === 'idle')) {
      wartaFullHtml = renderLoadingStateHtml('Memuat warta wilayah...');
    } else if (!isDemoMode() && serverState.contentStatus === 'error') {
      wartaFullHtml = renderErrorStateHtml(serverState.contentError, 'warta');
    } else if (wartaRes.list.length === 0) {
      wartaFullHtml = renderEmptyStateHtml('Belum ada warta untuk wilayah ini.', 'warta');
    } else {
      const visibleWarta = wartaRes.list.slice(0, wartaVisibleLimit);
      hasMoreWarta = wartaRes.list.length > visibleWarta.length;
      wartaFullHtml = visibleWarta.map((w, idx) => renderWartaCardHtml(w, idx)).join('');
    }

    const wartaFull = document.getElementById('warta-full-list');
    if (wartaFull) wartaFull.innerHTML = wartaFullHtml;

    const wartaLoadMoreWrap = document.getElementById('warta-load-more-wrap');
    const btnWartaLoadMore = document.getElementById('btn-warta-load-more');
    if (wartaLoadMoreWrap) {
      wartaLoadMoreWrap.classList.toggle('hidden', !hasMoreWarta);
      if (btnWartaLoadMore && hasMoreWarta) {
        const remaining = wartaRes.list.length - Math.min(wartaVisibleLimit, wartaRes.list.length);
        btnWartaLoadMore.textContent = `Muat lebih banyak (${remaining} tersisa)`;
      }
    }

    const agendaRes = resolveAgendaForTenant();
    const agendaViewFallback = document.getElementById('agenda-view-fallback-badge');
    if (agendaViewFallback) agendaViewFallback.classList.toggle('hidden', !agendaRes.isFallback);

    const upcomingAgendas = agendaRes.list.filter(ag => !ag.isPast);
    const pastAgendas = agendaRes.list.filter(ag => ag.isPast);

    let agendaFullHtml;
    let hasMoreAgenda = false;
    if (!isDemoMode() && (serverState.agendaStatus === 'loading' || serverState.agendaStatus === 'idle')) {
      agendaFullHtml = renderLoadingStateHtml('Memuat agenda kajian...');
    } else if (!isDemoMode() && serverState.agendaStatus === 'error') {
      agendaFullHtml = renderErrorStateHtml(serverState.agendaError, 'agenda');
    } else if (upcomingAgendas.length === 0 && pastAgendas.length === 0) {
      agendaFullHtml = renderEmptyStateHtml('Belum ada agenda kajian terjadwal.', 'agenda');
    } else if (upcomingAgendas.length === 0) {
      agendaFullHtml = renderEmptyStateHtml('Belum ada agenda kajian mendatang.', 'agenda');
    } else {
      const visibleAgendas = upcomingAgendas.slice(0, agendaVisibleLimit);
      hasMoreAgenda = upcomingAgendas.length > visibleAgendas.length;
      agendaFullHtml = visibleAgendas.map(renderAgendaCardHtml).join('');
    }

    const agendaFull = document.getElementById('agenda-full-list');
    if (agendaFull) agendaFull.innerHTML = agendaFullHtml;

    const agendaLoadMoreWrap = document.getElementById('agenda-load-more-wrap');
    const btnAgendaLoadMore = document.getElementById('btn-agenda-load-more');
    if (agendaLoadMoreWrap) {
      agendaLoadMoreWrap.classList.toggle('hidden', !hasMoreAgenda);
      if (btnAgendaLoadMore && hasMoreAgenda) {
        const remainingAg = upcomingAgendas.length - Math.min(agendaVisibleLimit, upcomingAgendas.length);
        btnAgendaLoadMore.textContent = `Muat lebih banyak (${remainingAg} tersisa)`;
      }
    }

    const pastWrap = document.getElementById('agenda-past-wrap');
    const pastListEl = document.getElementById('agenda-past-list');
    if (pastWrap && pastListEl) {
      if (pastAgendas.length > 0) {
        pastWrap.classList.remove('hidden');
        pastListEl.innerHTML = pastAgendas.map(renderAgendaCardHtml).join('');
      } else {
        pastWrap.classList.add('hidden');
        pastListEl.innerHTML = '';
      }
    }
  }

  function openAgendaRsvpModal(agendaId) {
    if (!isFeatureEnabled('agenda')) {
      showToast('Layanan agenda sedang tidak ditampilkan.', 'info');
      return;
    }
    const agendaRes = resolveAgendaForTenant();
    const ag = agendaId
      ? agendaRes.list.find(a => a.id === agendaId)
      : agendaRes.list.find(a => !a.isPast);
    if (!ag) {
      showToast('Agenda tidak ditemukan untuk wilayah aktif.', 'warning');
      return;
    }
    if (ag.isPast) {
      showToast('Pendaftaran ditutup karena agenda ini telah terlaksana.', 'warning');
      return;
    }
    if (ag.registrationOpen === false) {
      showToast('Pendaftaran agenda ini sudah ditutup atau konfigurasi perlu diperiksa.', 'warning');
      return;
    }

    activeRsvpAgenda = ag;
    const modal = document.getElementById('modal-agenda-rsvp');
    const subEl = document.getElementById('rsvp-agenda-subtitle');
    const formEl = document.getElementById('form-agenda-rsvp');
    const receiptEl = document.getElementById('rsvp-receipt-box');
    setFormError('rsvp-form-error', '');
    if (subEl) subEl.textContent = `${ag.title}${ag.eventDate ? ' (' + ag.eventDate + ')' : ''}`;
    if (formEl) {
      formEl.classList.remove('hidden');
      if (typeof formEl.reset === 'function') formEl.reset();
    }
    if (receiptEl) {
      receiptEl.classList.add('hidden');
      receiptEl.innerHTML = '';
    }
    openModal(modal, document.getElementById('rsvp-nama'));
  }

  async function submitAgendaRsvp(event) {
    event.preventDefault();
    setFormError('rsvp-form-error', '');
    if (!isFeatureEnabled('agenda')) {
      setFormError('rsvp-form-error', 'Layanan pendaftaran agenda sedang tidak aktif.');
      return;
    }
    if (!activeRsvpAgenda) return;

    const nama = document.getElementById('rsvp-nama')?.value.trim();
    const whatsapp = document.getElementById('rsvp-wa')?.value.trim();
    const email = document.getElementById('rsvp-email')?.value.trim() || '';
    const jumlahRaw = Number(document.getElementById('rsvp-jumlah')?.value);
    const jumlah = Number.isFinite(jumlahRaw) ? Math.floor(jumlahRaw) : 1;

    if (!nama || !whatsapp) {
      setFormError('rsvp-form-error', 'Nama lengkap dan nomor WhatsApp wajib diisi.');
      return;
    }
    if (whatsapp.replace(/\D/g, '').length < 8) {
      setFormError('rsvp-form-error', 'Nomor WhatsApp minimal 8 digit angka.');
      return;
    }
    if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 20) {
      setFormError('rsvp-form-error', 'Jumlah peserta RSVP harus antara 1 sampai 20 orang.');
      return;
    }

    const btn = document.getElementById('btn-submit-rsvp');
    const formEl = document.getElementById('form-agenda-rsvp');
    const receiptEl = document.getElementById('rsvp-receipt-box');

    if (!isDemoMode()) {
      setButtonBusy(btn, true, 'Mencatat Kehadiran...');
      try {
        const res = await ApiClient.request('recordPublicAgendaRsvp', {
          agenda_id: activeRsvpAgenda.id,
          nama,
          whatsapp,
          email,
          jumlah_peserta: jumlah
        });
        if (!res.ok || !res.data) {
          setFormError('rsvp-form-error', res.error || 'Gagal mencatat pendaftaran hadir ke server.');
          return;
        }
        const code = res.data.confirmation_code || (res.data.rsvp && res.data.rsvp.confirmation_code) || 'APII-RSVP';
        const waitlisted = String(res.data.registration_status || res.data.rsvp?.registration_status || '').toUpperCase() === 'WAITLISTED';
        if (formEl) formEl.classList.add('hidden');
        if (receiptEl) {
          receiptEl.classList.remove('hidden');
          receiptEl.innerHTML = `
            <span class="font-bold text-primary flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
              <span>${waitlisted ? 'Anda Masuk Daftar Tunggu Agenda' : 'Konfirmasi Kehadiran Tercatat di Server SIAP APII'}</span>
            </span>
            <p>Agenda: <strong>${escapeHtml(activeRsvpAgenda.title)}</strong></p>
            <p>Peserta: <strong>${escapeHtml(nama)}</strong> (${jumlah} orang)</p>
            <p>Kode Konfirmasi (Booking Code): <code class="font-mono font-bold text-sm text-primary bg-surface-container-lowest px-2 py-0.5 border border-primary/25">${escapeHtml(code)}</code></p>
            ${waitlisted ? `<p>Jika mendapat tawaran kursi, gunakan formulir berikut sebelum tenggat yang tertera pada pemberitahuan pengurus.</p><label class="block font-bold" for="rsvp-promotion-wa">Nomor WhatsApp yang dipakai</label><input id="rsvp-promotion-wa" type="tel" value="${escapeHtml(whatsapp)}" class="w-full min-h-[44px] px-3 py-2 border border-primary bg-white text-sm"/><label class="block font-bold" for="rsvp-promotion-code">Kode konfirmasi</label><input id="rsvp-promotion-code" value="${escapeHtml(code)}" class="w-full min-h-[44px] px-3 py-2 border border-primary bg-white text-sm font-mono"/><div id="rsvp-promotion-result" role="status" aria-live="polite"></div><button type="button" data-action="confirm-agenda-promotion" class="min-h-[44px] w-full py-2 bg-primary text-on-primary font-bold text-xs">Konfirmasi kursi yang ditawarkan</button>` : ''}
            <button type="button" data-action="close-modals" class="mt-2 min-h-[44px] w-full py-2 bg-primary text-on-primary font-bold text-xs">Tutup</button>
          `;
        }
        showToast(`${waitlisted ? 'Masuk daftar tunggu' : 'Kehadiran tercatat'}. Kode: ${code}`);
      } finally {
        setButtonBusy(btn, false);
      }
      return;
    }

    // Demo Mode: honest local persistence
    const db = getSharedDb();
    const demoCode = `DEMO-RSVP-${Math.floor(10000 + Math.random() * 89999)}`;
    db.agendaRsvps = db.agendaRsvps || [];
    const config = (db.agendaRegistration || []).find(row => row.agendaId === activeRsvpAgenda.id) || { capacity: 0, waitlistCapacity: 0 };
    const existingRsvps = (db.agendaRsvps || []).filter(row => row.agendaId === activeRsvpAgenda.id);
    const duplicate = existingRsvps.find(row => String(row.whatsapp || '').replace(/\D/g, '') === whatsapp.replace(/\D/g, '') && String(row.status || 'CONFIRMED').toUpperCase() !== 'CANCELLED');
    if (duplicate) {
      setFormError('rsvp-form-error', 'Pendaftaran dengan nomor WhatsApp ini sudah tercatat. Kode: ' + (duplicate.confirmationCode || 'RSVP'));
      return;
    }
    const confirmed = existingRsvps.filter(row => String(row.status || 'CONFIRMED').toUpperCase() === 'CONFIRMED').reduce((sum, row) => sum + Math.max(1, Number(row.jumlahPeserta) || 1), 0);
    const waiting = existingRsvps.filter(row => String(row.status || '').toUpperCase() === 'WAITLISTED').reduce((sum, row) => sum + Math.max(1, Number(row.jumlahPeserta) || 1), 0);
    let demoStatus = 'CONFIRMED';
    if (Number(config.capacity) > 0 && confirmed + jumlah > Number(config.capacity)) {
      if (Number(config.waitlistCapacity) <= 0 || waiting + jumlah > Number(config.waitlistCapacity)) {
        setFormError('rsvp-form-error', 'Kuota agenda dan daftar tunggu sudah penuh.');
        return;
      }
      demoStatus = 'WAITLISTED';
    }
    db.agendaRsvps.unshift({
      id: 'RSVP-' + Date.now().toString(36).toUpperCase(),
      agendaId: activeRsvpAgenda.id,
      agendaJudul: activeRsvpAgenda.title,
      tenantId: activeRsvpAgenda.tenantId || getActiveTenant().code,
      nama,
      whatsapp,
      email,
      jumlahPeserta: jumlah,
      status: demoStatus,
      confirmationCode: demoCode,
      createdAt: formatWaktu()
    });
    saveSharedDb(db);

    if (formEl) formEl.classList.add('hidden');
    if (receiptEl) {
      receiptEl.classList.remove('hidden');
      receiptEl.innerHTML = `
        <span class="font-bold text-gold flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">info</span>
          <span>Pengingat tersimpan lokal di peramban (Mode Demo)</span>
        </span>
        <p>Agenda: <strong>${escapeHtml(activeRsvpAgenda.title)}</strong></p>
        <p>Peserta: <strong>${escapeHtml(nama)}</strong> (${jumlah} orang)</p>
        <p>Kode Booking Demo: <code class="font-mono font-bold text-sm text-primary bg-surface-container-lowest px-2 py-0.5 border border-primary/25">${escapeHtml(demoCode)}</code></p>
        <button type="button" data-action="close-modals" class="mt-2 min-h-[44px] w-full py-2 bg-primary text-on-primary font-bold text-xs">Tutup</button>
      `;
    }
    showToast(`${demoStatus === 'WAITLISTED' ? 'Masuk daftar tunggu' : 'Pengingat tersimpan lokal di peramban (Mode Demo)'}. Kode: ${demoCode}`);
  }

  async function confirmAgendaPromotion() {
    const agendaId = activeRsvpAgenda && activeRsvpAgenda.id;
    const whatsapp = String(document.getElementById('rsvp-promotion-wa')?.value || '').trim();
    const confirmationCode = String(document.getElementById('rsvp-promotion-code')?.value || '').trim();
    const resultEl = document.getElementById('rsvp-promotion-result');
    if (!agendaId || whatsapp.replace(/\D/g, '').length < 8 || !confirmationCode) {
      if (resultEl) resultEl.textContent = 'Periksa nomor WhatsApp dan kode konfirmasi.';
      return;
    }
    try {
      let result;
      if (isDemoMode()) {
        const db = getSharedDb();
        const row = (db.agendaRsvps || []).find(item => String(item.agendaId || item.agenda_id) === String(agendaId) && String(item.confirmationCode || item.confirmation_code) === confirmationCode && String(item.whatsapp || '').replace(/\D/g, '') === whatsapp.replace(/\D/g, ''));
        if (!row) throw new Error('Kode konfirmasi dan nomor WhatsApp tidak cocok.');
        if (String(row.status || '').toUpperCase() !== 'PROMOTED_PENDING') throw new Error('Tawaran kursi belum tersedia atau sudah diproses.');
        const deadline = new Date(row.confirmationDeadline || row.confirmation_deadline || '').getTime();
        if (!deadline || deadline <= Date.now()) {
          row.status = 'CANCELLED'; row.statusUpdatedAt = new Date().toISOString(); row.confirmationDeadline = '';
          const config = (db.agendaRegistration || []).find(item => item.agendaId === String(agendaId)) || { capacity: 0, promotionWindowHours: 24 };
          const siblings = (db.agendaRsvps || []).filter(item => String(item.agendaId || item.agenda_id) === String(agendaId));
          const occupied = siblings.filter(item => ['CONFIRMED', 'PROMOTED_PENDING'].includes(String(item.status || '').toUpperCase())).reduce((sum, item) => sum + Math.max(1, Number(item.jumlahPeserta || item.jumlah_peserta) || 1), 0);
          let seats = Number(config.capacity) > 0 ? Math.max(0, Number(config.capacity) - occupied) : Number.MAX_SAFE_INTEGER;
          const queue = siblings.filter(item => String(item.status || '').toUpperCase() === 'WAITLISTED').sort((a, b) => new Date(a.createdAt || a.created_at || 0).getTime() - new Date(b.createdAt || b.created_at || 0).getTime());
          for (const candidate of queue) {
            const party = Math.max(1, Number(candidate.jumlahPeserta || candidate.jumlah_peserta) || 1);
            if (party > seats) break;
            candidate.status = 'PROMOTED_PENDING'; candidate.statusUpdatedAt = new Date().toISOString(); candidate.confirmationDeadline = new Date(Date.now() + Math.min(168, Math.max(1, Number(config.promotionWindowHours) || 24)) * 3600000).toISOString(); seats -= party;
          }
          saveSharedDb(db);
          throw new Error('Batas konfirmasi kursi telah berakhir. Pendaftar berikutnya masuk untuk ditawari kursi.');
        }
        row.status = 'CONFIRMED'; row.confirmationDeadline = ''; saveSharedDb(db);
        result = { ok: true, data: { message: 'Kursi berhasil dikonfirmasi.' } };
      } else {
        result = await ApiClient.request('confirmAgendaRsvpPromotion', { agenda_id: agendaId, whatsapp, confirmation_code: confirmationCode });
      }
      if (!result || !result.ok) throw new Error((result && (result.error || result.message)) || 'Konfirmasi kursi gagal.');
      if (resultEl) resultEl.textContent = result.data?.message || 'Kursi berhasil dikonfirmasi.';
      showToast(result.data?.message || 'Kursi berhasil dikonfirmasi.');
    } catch (error) {
      if (resultEl) resultEl.textContent = error.message || 'Konfirmasi kursi gagal.';
    }
  }

  const ROUTE_SECTION_MAP = {
    '#/': { sectionId: 'sec-beranda', feature: null, navRoute: '#/' },
    '#/beranda': { sectionId: 'sec-beranda', feature: null, navRoute: '#/' },
    '#/tentang': { sectionId: 'sec-profil', feature: 'profil', navRoute: '#/tentang' },
    '#/profil': { sectionId: 'sec-profil', feature: 'profil', navRoute: '#/tentang' },
    '#/warta': { sectionId: 'warta-subblock', feature: 'warta', navRoute: '#/warta' },
    '#/agenda': { sectionId: 'sec-agenda', feature: 'agenda', navRoute: '#/agenda' },
    '#/infaq': { sectionId: 'sec-infaq', feature: 'infaq', navRoute: '#/infaq' },
    '#/daftar': { sectionId: 'sec-daftar', feature: 'daftar', navRoute: '#/daftar' },
    '#/konsultasi': { sectionId: 'sec-konsultasi', feature: 'konsultasi', navRoute: '#/konsultasi' },
    '#/advokasi': { sectionId: 'sec-advokasi', feature: 'advokasi', navRoute: '#/advokasi' },
    '#/verifikasi': { sectionId: 'sec-verifikasi', feature: 'verifikasi', navRoute: '#/verifikasi' },
    '#/kontak': { sectionId: 'kontak-official-wrap', feature: 'kontak', navRoute: '#/kontak' },
    '#/privasi': { sectionId: 'sec-privasi', feature: null, navRoute: '#/kontak' }
  };

  function setActiveNavRoute(navRoute) {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.public-nav-link, .mobile-nav-link').forEach(link => {
      const r = link.getAttribute('data-route');
      link.classList.toggle('is-active', Boolean(navRoute) && r === navRoute);
    });
  }

  function setupScrollSpy() {
    if (typeof IntersectionObserver === 'undefined' || typeof document === 'undefined') return;
    if (scrollSpyObserver) {
      scrollSpyObserver.disconnect();
      scrollSpyObserver = null;
    }

    const targets = [
      { id: 'sec-beranda-hero', route: '#/' },
      { id: 'sec-profil', route: '#/tentang' },
      { id: 'warta-subblock', route: '#/warta' },
      { id: 'sec-agenda', route: '#/agenda' },
      { id: 'sec-infaq', route: '#/infaq' },
      { id: 'sec-daftar', route: '#/daftar' },
      { id: 'sec-konsultasi', route: '#/konsultasi' },
      { id: 'sec-advokasi', route: '#/advokasi' },
      { id: 'sec-verifikasi', route: '#/verifikasi' },
      { id: 'kontak-official-wrap', route: '#/kontak' }
    ].map(item => ({ el: document.getElementById(item.id), route: item.route }))
      .filter(item => item.el && !item.el.classList.contains('hidden'));

    if (targets.length === 0) return;

    const visibleSet = new Set();
    scrollSpyObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const match = targets.find(t => t.el === entry.target);
        if (!match) return;
        if (entry.isIntersecting) visibleSet.add(match);
        else visibleSet.delete(match);
      });
      for (let i = 0; i < targets.length; i++) {
        if (visibleSet.has(targets[i])) {
          setActiveNavRoute(targets[i].route);
          break;
        }
      }
    }, { rootMargin: '-32% 0px -48% 0px', threshold: [0, 0.1] });

    targets.forEach(t => scrollSpyObserver.observe(t.el));
  }

  function setupHashRouter() {
    window.addEventListener('hashchange', () => handleRoute({ fromHashChange: true }));
    const route = (window.location.hash || '#/').split('?')[0];
    if (isDemoMode() || serverState.publicConfig || ROUTE_SECTION_MAP[route]?.feature === null) {
      handleRoute({ fromInitialLoad: true });
    }
  }

  function handleRoute(opts = {}) {
    clearToast();
    const rawHash = window.location.hash || '#/';
    const hashParts = rawHash.split('?');
    const route = hashParts[0] || '#/';
    const hashQuery = hashParts.length > 1 ? new URLSearchParams(hashParts[1]) : new URLSearchParams('');
    const searchQuery = new URLSearchParams(window.location.search);

    if (route.startsWith('#/warta/')) {
      const wartaSlug = route.slice('#/warta/'.length).replace(/^\/+|\/+$/g, '');
      setActiveNavRoute('#/warta');
      if (wartaSlug) {
        if (!isFeatureEnabled('warta')) {
          showToast('Bagian warta sedang tidak ditampilkan.', 'info');
          return;
        }
        openWartaModalBySlug(wartaSlug);
      } else {
        const wartaEl = document.getElementById('warta-subblock');
        if (wartaEl && typeof wartaEl.scrollIntoView === 'function') {
          wartaEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      return;
    }

    const mapped = ROUTE_SECTION_MAP[route === '' || route === '#' ? '#/' : route];
    if (!mapped) {
      showToast('Bagian halaman tidak ditemukan.', 'warning');
      return;
    }

    if (mapped.feature && !isFeatureEnabled(mapped.feature)) {
      showToast('Layanan ini sedang tidak aktif.', 'info');
      return;
    }

    setActiveNavRoute(mapped.navRoute);

    if (route === '#/privasi') {
      const acc = document.getElementById('privasi-accordion');
      if (acc) acc.open = true;
    }

    const deepToken = hashQuery.get('token') || searchQuery.get('token');
    const deepHash = hashQuery.get('hash') || searchQuery.get('hash');
    if (route === '#/verifikasi' && deepToken) {
      autoDispatchVerificationToken(deepToken, deepHash);
      return;
    }

    const targetEl = document.getElementById(mapped.sectionId);
    const shouldScroll = !opts.fromInitialLoad || (route !== '' && route !== '#' && route !== '#/' && route !== '#/beranda');
    if (targetEl && shouldScroll && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function bindImageFileInput(inputId, onImageLoaded) {
    const fileInput = document.getElementById(inputId);
    if (!fileInput) return;

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const validExt = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
      if (file.type ? !/^image\//i.test(file.type) : !validExt) {
        showToast('Harap pilih berkas gambar yang valid (JPG, PNG, atau WebP).', 'error');
        fileInput.value = '';
        return;
      }
      if (file.size && file.size > 20 * 1024 * 1024) {
        showToast('Ukuran file gambar terlalu besar (> 20 MB). Pilih foto lain.', 'error');
        fileInput.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => onImageLoaded(img, file);
        img.onerror = () => showToast('Gagal membaca berkas gambar.', 'error');
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function setupKtpWatermarker() {
    bindImageFileInput('ktp-file-input', (img) => applyWatermarkToKtp(img));
  }

  function setupPasfotoCompressor() {
    bindImageFileInput('pasfoto-file-input', (img) => compressPasfotoImage(img));
  }

  function canvasToBlobAsync(canvas, mime, quality) {
    return new Promise((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => resolve(blob), mime, quality);
      } else {
        resolve(null);
      }
    });
  }

  function extractMimeFromDataUrl(dataUrl) {
    const match = String(dataUrl || '').match(/^data:([^;]+);base64,/i);
    return match ? match[1].toLowerCase() : 'image/webp';
  }

  function estimateBase64Bytes(dataUrl) {
    const clean = String(dataUrl || '').replace(/^data:[^;]+;base64,/i, '');
    if (!clean) return 0;
    const padding = clean.endsWith('==') ? 2 : (clean.endsWith('=') ? 1 : 0);
    return Math.floor((clean.length * 3) / 4) - padding;
  }

  async function compressCanvasToWebp(drawFn, srcWidth, srcHeight, maxWidth, maxBytes) {
    let width = srcWidth;
    let height = srcHeight;
    if (width > maxWidth) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    }

    let finalBlob = null;
    let finalDataUrl = null;
    let finalBytes = 0;
    const qualities = [0.82, 0.70, 0.58, 0.45, 0.34, 0.24];

    for (let scalePass = 0; scalePass < 5; scalePass++) {
      const c = drawFn(width, height);
      for (const q of qualities) {
        const dataUrl = c.toDataURL('image/webp', q);
        const blob = await canvasToBlobAsync(c, 'image/webp', q);
        const byteSize = blob ? blob.size : estimateBase64Bytes(dataUrl);
        finalBlob = blob;
        finalDataUrl = dataUrl;
        finalBytes = byteSize;
        if (byteSize > 0 && byteSize < maxBytes) break;
      }
      if (finalBytes > 0 && finalBytes < maxBytes) break;
      width = Math.max(240, Math.round(width * 0.72));
      height = Math.max(160, Math.round(height * 0.72));
    }

    return {
      blob: finalBlob,
      dataUrl: finalDataUrl,
      mime: extractMimeFromDataUrl(finalDataUrl),
      bytes: finalBytes
    };
  }

  async function applyWatermarkToKtp(img) {
    const MAX_BYTES = 195 * 1024;
    const HARD_LIMIT_BYTES = 204800; // Ketat < 204800 byte sesuai DriveVault.gs & API_CONTRACT.md
    const today = formatTanggal();
    const watermarkText = `VERIFIKASI KTA YAYASAN APII - DILARANG MENYALAHGUNAKAN - TANGGAL: ${today}`;

    function drawWatermarkedCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      ctx.save();
      ctx.strokeStyle = 'rgba(27, 23, 18, 0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();

      ctx.translate(w / 2, h / 2);
      ctx.rotate(-28 * Math.PI / 180);
      ctx.font = `bold ${Math.max(14, Math.round(w / 32))}px sans-serif`;
      ctx.fillStyle = 'rgba(154, 52, 18, 0.44)';
      ctx.textAlign = 'center';

      const lineSpacing = Math.max(40, Math.round(h / 6));
      for (let offset = -h; offset <= h; offset += lineSpacing) {
        ctx.fillText(watermarkText, 0, offset);
      }
      ctx.restore();
      return c;
    }

    const res = await compressCanvasToWebp(drawWatermarkedCanvas, img.width, img.height, 1200, MAX_BYTES);
    const previewContainer = document.getElementById('ktp-watermark-container');
    const previewImg = document.getElementById('ktp-watermark-preview');
    const sizeSpan = document.getElementById('ktp-watermark-size');

    if (!res.dataUrl || !res.bytes || res.bytes >= HARD_LIMIT_BYTES) {
      watermarkedKtpBlob = null;
      watermarkedKtpDataUrl = null;
      watermarkedKtpMime = '';
      if (previewContainer) previewContainer.classList.add('hidden');
      showToast('Ukuran hasil kompresi KTP melebihi batas maksimal 200 KB (204.800 byte). Gunakan gambar beresolusi lebih kecil.', 'error');
      return;
    }

    watermarkedKtpBlob = res.blob;
    watermarkedKtpDataUrl = res.dataUrl;
    watermarkedKtpMime = res.mime;
    watermarkedKtpFileName = res.mime === 'image/png' ? 'ktp-watermark.png' : 'ktp-watermark.webp';

    if (previewContainer && previewImg) {
      previewImg.src = res.dataUrl;
      if (sizeSpan) {
        sizeSpan.textContent = `Ukuran Terkompresi: ${(res.bytes / 1024).toFixed(1)} KB (${res.mime.replace('image/', '').toUpperCase()} < 200 KB)`;
      }
      previewContainer.classList.remove('hidden');
    }

    showToast('KTP berhasil diproteksi watermark UU PDP!');
  }

  async function compressPasfotoImage(img) {
    const MAX_BYTES = 480 * 1024; // Ketat < 500 KB sesuai DriveVault.gs & API_CONTRACT.md
    const HARD_LIMIT_BYTES = 512000;
    function drawPasfotoCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      return c;
    }

    const res = await compressCanvasToWebp(drawPasfotoCanvas, img.width, img.height, 800, MAX_BYTES);
    const previewContainer = document.getElementById('pasfoto-preview-container');
    const previewImg = document.getElementById('pasfoto-preview');
    const sizeSpan = document.getElementById('pasfoto-size');

    if (!res.dataUrl || !res.bytes || res.bytes >= HARD_LIMIT_BYTES) {
      compressedPasfotoBlob = null;
      compressedPasfotoDataUrl = null;
      compressedPasfotoMime = '';
      if (previewContainer) previewContainer.classList.add('hidden');
      showToast('Ukuran hasil kompresi pasfoto melebihi batas maksimal 500 KB. Gunakan gambar lain.', 'error');
      return;
    }

    compressedPasfotoBlob = res.blob;
    compressedPasfotoDataUrl = res.dataUrl;
    compressedPasfotoMime = res.mime;
    compressedPasfotoFileName = res.mime === 'image/png' ? 'pasfoto.png' : 'pasfoto.webp';

    if (previewContainer && previewImg) {
      previewImg.src = res.dataUrl;
      if (sizeSpan) {
        sizeSpan.textContent = `Ukuran: ${(res.bytes / 1024).toFixed(1)} KB (${res.mime.replace('image/', '').toUpperCase()} < 500 KB)`;
      }
      previewContainer.classList.remove('hidden');
    }

    showToast('Pasfoto berhasil dikompresi.');
  }

  async function submitRegistration(event) {
    event.preventDefault();
    setFormError('reg-form-error', '');

    const pubCfg = getPublicConfig();
    if (!pubCfg.show_daftar) {
      setFormError('reg-form-error', 'Pendaftaran KTA sedang tidak tersedia.');
      return;
    }
    if (pubCfg.kta_status === 'PENDING') {
      const msg = pubCfg.kta_message || 'Pendaftaran KTA sedang ditunda sementara.';
      setFormError('reg-form-error', msg);
      showToast(msg, 'warning');
      return;
    }
    if (pubCfg.kta_status === 'TUTUP') {
      const msg = pubCfg.kta_message || 'Pendaftaran KTA saat ini ditutup.';
      setFormError('reg-form-error', msg);
      showToast(msg, 'error');
      return;
    }

    const nama = document.getElementById('reg-nama')?.value.trim();
    const nik = document.getElementById('reg-nik')?.value.trim();
    const phone = document.getElementById('reg-phone')?.value.trim();
    const email = document.getElementById('reg-email')?.value.trim() || '';
    const wilayah = document.getElementById('reg-wilayah')?.value || 'DPP_PUSAT';
    const kota = document.getElementById('reg-kota')?.value.trim();
    const minat = document.getElementById('reg-divisi-minat')?.value || 'dakwah';
    const consentCheckbox = document.getElementById('reg-pdp-consent');
    const consentAccepted = Boolean(consentCheckbox && consentCheckbox.checked);
    setFormError('reg-pdp-consent-error', '');

    if (!nama || !nik || !phone || !kota) {
      const msg = 'Harap lengkapi nama, NIK, nomor WhatsApp, dan kota domisili.';
      setFormError('reg-form-error', msg);
      showToast(msg, 'error');
      return;
    }

    if (!/^\d{16}$/.test(nik)) {
      const msg = 'NIK harus berupa 16 digit angka sesuai KTP.';
      setFormError('reg-form-error', msg);
      showToast(msg, 'error');
      return;
    }

    if (phone.replace(/\D/g, '').length < 8) {
      const msg = 'Nomor WhatsApp harus berisi minimal 8 digit angka aktif.';
      setFormError('reg-form-error', msg);
      showToast(msg, 'error');
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const msg = 'Format alamat email tidak valid.';
      setFormError('reg-form-error', msg);
      showToast(msg, 'error');
      return;
    }

    if (!watermarkedKtpDataUrl) {
      const msg = 'Foto KTP ber-watermark UU PDP wajib diunggah sebelum mengirim pendaftaran KTA.';
      setFormError('reg-form-error', msg);
      showToast(msg, 'error');
      const ktpInput = document.getElementById('ktp-file-input');
      if (ktpInput && typeof ktpInput.focus === 'function') ktpInput.focus();
      return;
    }

    if (!consentAccepted) {
      const msg = 'Anda wajib mencentang persetujuan Kebijakan Privasi UU PDP No. 27/2022 sebelum mengirim pendaftaran.';
      setFormError('reg-pdp-consent-error', msg);
      setFormError('reg-form-error', msg);
      showToast(msg, 'error');
      if (consentCheckbox && typeof consentCheckbox.focus === 'function') consentCheckbox.focus();
      return;
    }

    const consentAtIso = new Date().toISOString();
    const consentVersion = 'v1.0';
    const tenants = getAllActiveTenants();
    const matchedWil = tenants.find(t => t.code === wilayah);
    const wilayahLabel = matchedWil ? matchedWil.name : wilayah;
    const submitBtn = document.getElementById('btn-submit-registration');

    if (!isDemoMode()) {
      setButtonBusy(submitBtn, true, 'Mengirim Pendaftaran ke Server...');
      try {
        const payload = {
          wilayah_id: wilayah,
          nama: nama,
          nik: nik,
          no_wa: phone,
          email: email,
          alamat: kota,
          divisi_minat: minat,
          pdp_consent_accepted: true,
          pdp_consent_at: consentAtIso,
          pdp_consent_version: consentVersion
        };
        if (watermarkedKtpDataUrl) {
          payload.ktp_base64 = watermarkedKtpDataUrl;
          payload.ktp_mime_type = watermarkedKtpMime || 'image/webp';
          payload.ktp_file_name = watermarkedKtpFileName || 'ktp-watermark.webp';
        }
        if (compressedPasfotoDataUrl) {
          payload.pasfoto_base64 = compressedPasfotoDataUrl;
          payload.pasfoto_mime_type = compressedPasfotoMime || 'image/webp';
          payload.pasfoto_file_name = compressedPasfotoFileName || 'pasfoto.webp';
        }

        const res = await ApiClient.request('registerMember', payload, { timeoutMs: 30000 });
        if (!res.ok) {
          const errMsg = res.error || 'Gagal mengirim permohonan pendaftaran ke server.';
          setFormError('reg-form-error', errMsg);
          showToast(errMsg, 'error');
          return;
        }

        const pendaftar = (res.data && res.data.pendaftar) || {};
        const elNama = document.getElementById('success-reg-nama');
        const elKota = document.getElementById('success-reg-kota');
        const elWil = document.getElementById('success-reg-wilayah');
        const elRegId = document.getElementById('success-reg-id');
        const modal = document.getElementById('modal-reg-success');

        if (elNama) elNama.textContent = pendaftar.nama || nama;
        if (elKota) elKota.textContent = kota;
        if (elWil) elWil.textContent = wilayahLabel;
        if (elRegId) elRegId.textContent = pendaftar.id || '-';
        openModal(modal);

        if (event.target && typeof event.target.reset === 'function') {
          event.target.reset();
        }
        document.getElementById('ktp-watermark-container')?.classList.add('hidden');
        document.getElementById('pasfoto-preview-container')?.classList.add('hidden');
        watermarkedKtpBlob = null;
        watermarkedKtpDataUrl = null;
        compressedPasfotoBlob = null;
        compressedPasfotoDataUrl = null;
        showToast((res.data && res.data.message) || 'Pendaftaran berhasil dikirim ke server.');
      } finally {
        setButtonBusy(submitBtn, false);
      }
      return;
    }

    // Demo Mode: local sharedDb storage
    const now = new Date();
    const expiryDate = new Date(now.getFullYear() + 5, now.getMonth(), now.getDate());
    const tglTerbit = formatTanggal(now);
    const tglKedaluwarsa = formatTanggal(expiryDate);

    const sharedDb = getSharedDb();
    const newId = 'REG-' + Date.now().toString(36).toUpperCase();
    const maskedNik = maskNik(nik);

    const newPendaftar = {
      id: 'MBR-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: wilayah,
      nia: 'MENUNGGU_PENGESAHAN',
      namaLengkap: nama,
      nik: maskedNik,
      kota: kota,
      wilayah: wilayahLabel,
      email: email,
      divisiMinat: minat,
      tingkatLisensi: 1,
      keahlian: minat.toUpperCase(),
      status: 'MENUNGGU_VERIFIKASI',
      tglTerbit: tglTerbit,
      tglKedaluwarsa: tglKedaluwarsa,
      telepon: phone,
      fotoUrl: compressedPasfotoDataUrl || createMonogramAvatar(nama, minat),
      ktpWatermarkUrl: watermarkedKtpDataUrl || '#',
      verifiedSekretarisAt: null,
      approvedKetuaAt: null,
      kodeEtikVersi: 'APII-ETIK-2026-V1',
      pdpConsentAccepted: true,
      pdpConsentAt: consentAtIso,
      pdpConsentVersion: consentVersion
    };

    sharedDb.anggota.unshift(newPendaftar);
    saveSharedDb(sharedDb);
    renderGeoDakwah();

    const elNama = document.getElementById('success-reg-nama');
    const elKota = document.getElementById('success-reg-kota');
    const elWil = document.getElementById('success-reg-wilayah');
    const elRegId = document.getElementById('success-reg-id');
    const modal = document.getElementById('modal-reg-success');

    if (elNama) elNama.textContent = nama;
    if (elKota) elKota.textContent = kota;
    if (elWil) elWil.textContent = wilayahLabel;
    if (elRegId) elRegId.textContent = newId;
    openModal(modal);

    if (event.target && typeof event.target.reset === 'function') {
      event.target.reset();
    }
    document.getElementById('ktp-watermark-container')?.classList.add('hidden');
    document.getElementById('pasfoto-preview-container')?.classList.add('hidden');
    watermarkedKtpBlob = null;
    watermarkedKtpDataUrl = null;
    compressedPasfotoBlob = null;
    compressedPasfotoDataUrl = null;
  }

  const KANTONG_META = {
    INFAQ_DAKWAH: {
      label: 'Infaq Dakwah & Safari Wilayah',
      desc: 'Akad Infaq Dakwah: untuk kajian, safari dakwah, literasi, dan pembinaan umat.'
    },
    ZAKAT: {
      label: 'Zakat Maal / Fitrah (8 Ashnaf)',
      desc: 'Akad Zakat: disalurkan khusus untuk 8 ashnaf mustahik termasuk pembinaan muallaf dan fisabilillah.'
    },
    WAKAF: {
      label: 'Wakaf Produktif & Aset Dakwah',
      desc: 'Akad Wakaf: dijaga pokok asetnya untuk studio dakwah, maktabah, dan infrastruktur jangka panjang.'
    },
    AMIL_OPERASIONAL: {
      label: 'Amil & Operasional Sekretariat',
      desc: 'Akad Amil/Operasional: mendukung tata kelola administrasi, server sistem, dan koordinasi dakwah.'
    }
  };

  function setupInfaqCalculator() {
    const customInput = document.getElementById('infaq-custom-input');
    const kantongSelect = document.getElementById('infaq-kantong-select');
    const kantongDesc = document.getElementById('infaq-kantong-desc');

    document.querySelectorAll('.infaq-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const amt = btn.getAttribute('data-amount');
        if (customInput) customInput.value = amt;
        document.querySelectorAll('.infaq-preset-btn').forEach(b => b.classList.remove('bg-primary-fixed', 'border-primary'));
        btn.classList.add('bg-primary-fixed', 'border-primary');
        renderInfaqView();
      });
    });

    if (customInput) {
      customInput.addEventListener('input', () => renderInfaqView());
    }

    if (kantongSelect) {
      kantongSelect.addEventListener('change', () => {
        const meta = KANTONG_META[kantongSelect.value] || KANTONG_META.INFAQ_DAKWAH;
        if (kantongDesc) kantongDesc.textContent = meta.desc;
        renderInfaqView();
      });
    }

    document.getElementById('btn-copy-rekening')?.addEventListener('click', () => {
      const noRek = resolveBankInfo().bank?.accountNo;
      if (noRek) copyText(noRek.replace(/-/g, ''), 'Nomor rekening berhasil disalin.');
    });
  }

  function openQrisConfirmModal() {
    if (!isFeatureEnabled('donasi')) {
      showToast('Layanan donasi sedang tidak ditampilkan.', 'info');
      return;
    }
    const nominalPokok = Number(document.getElementById('infaq-custom-input')?.value) || 0;
    if (!Number.isSafeInteger(nominalPokok + 999) || nominalPokok < 10000) {
      showToast('Nominal infaq minimal Rp 10.000.', 'error');
      return;
    }

    const kantong = document.getElementById('infaq-kantong-select')?.value || 'INFAQ_DAKWAH';
    const donorName = document.getElementById('infaq-donor-name')?.value.trim() || 'Hamba Allah';
    const donorPhone = document.getElementById('infaq-donor-phone')?.value.trim() || '-';
    if (donorPhone !== '-' && donorPhone.replace(/\D/g, '').length < 8) {
      showToast('Jika diisi, nomor WhatsApp donatur minimal 8 digit angka.', 'error');
      return;
    }
    const t = getActiveTenant();
    const { bank } = resolveBankInfo();

    if (!bank?.accountNo) return showToast('Tujuan donasi tidak tersedia.', 'error');
    const kodeUnik = Math.floor(100 + Math.random() * 899);
    const totalNominal = nominalPokok + kodeUnik;
    const invId = `INV-APII-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.floor(10000 + Math.random() * 89999)}`;

    const program = resolveCrowdfundingCause().cause;
    currentQrisDraft = {
      causeId: program?.kantongSyariah === kantong ? program.id : '',
      destinationId: bank.id || '',
      invId,
      tenantId: t.code,
      tenantName: t.name,
      kantong,
      donorName,
      donorPhone,
      nominalPokok,
      kodeUnik,
      totalNominal
    };

    const kantongLabel = (KANTONG_META[kantong] || KANTONG_META.INFAQ_DAKWAH).label;

    const elLabel = document.getElementById('qris-kantong-label');
    const elDonor = document.getElementById('qris-donor-info');
    const elInvId = document.getElementById('qris-inv-id');
    const elPokok = document.getElementById('qris-nominal-pokok');
    const elKodeUnik = document.getElementById('qris-kode-unik');
    const elTotal = document.getElementById('qris-nominal-total');
    const elMerchant = document.getElementById('qris-modal-merchant');
    const elSvg = document.getElementById('qris-modal-svg');
    const elBankNo = document.getElementById('qris-modal-bank-no');
    const elBankName = document.getElementById('qris-modal-bank-name');

    if (elLabel) elLabel.textContent = kantongLabel.toUpperCase();
    if (elDonor) elDonor.textContent = `${donorName} (${t.name})`;
    if (elInvId) elInvId.textContent = invId;
    if (elPokok) elPokok.textContent = 'Rp ' + nominalPokok.toLocaleString('id-ID');
    if (elKodeUnik) elKodeUnik.textContent = '+Rp ' + kodeUnik;
    if (elTotal) elTotal.textContent = 'Rp ' + totalNominal.toLocaleString('id-ID');
    if (elMerchant) elMerchant.textContent = (bank?.accountName || 'YAYASAN APOLOGET ISLAM INDONESIA').toUpperCase();
    if (elSvg) {
      const qrInfo = resolveInfaqQrDisplay(bank, t, `${invId}|${t.code}|${kantong}|${totalNominal}`, totalNominal, invId, 200);
      elSvg.innerHTML = qrInfo.html;
      const elCap = document.getElementById('qris-modal-caption');
      if (elCap) elCap.textContent = qrInfo.caption;
    }
    if (elBankNo) elBankNo.textContent = bank.accountNo;
    if (elBankName) elBankName.textContent = 'a.n ' + (bank?.accountName || 'Yayasan Apologet Islam Indonesia');

    const resBox = document.getElementById('qris-confirm-result');
    if (resBox) {
      resBox.classList.add('hidden');
      resBox.innerHTML = '';
    }
    const payBtn = document.getElementById('btn-confirm-qris-paid');
    if (payBtn) {
      payBtn.disabled = false;
      payBtn.classList.remove('hidden');
    }

    const btnCopyInv = document.getElementById('btn-copy-qris-inv');
    const btnCopyAmt = document.getElementById('btn-copy-qris-amount');
    const btnCopyBank = document.getElementById('btn-copy-qris-bank');
    if (btnCopyInv) btnCopyInv.onclick = () => copyText(invId, 'ID Tagihan berhasil disalin.');
    if (btnCopyAmt) btnCopyAmt.onclick = () => copyText(String(totalNominal), `Nominal tepat Rp ${totalNominal.toLocaleString('id-ID')} disalin.`);
    if (btnCopyBank) btnCopyBank.onclick = () => {
      if (resolveBankInfo().bank?.accountNo === bank.accountNo) copyText(bank.accountNo.replace(/-/g, ''), 'No Rekening berhasil disalin.');
    };

    switchQrisTab('qris');
    openModal(document.getElementById('modal-qris-confirm'));
  }

  function switchQrisTab(tab) {
    const qrisBtn = document.getElementById('qris-tab-qris');
    const bankBtn = document.getElementById('qris-tab-bank');
    const qrisPanel = document.getElementById('qris-panel-qris');
    const bankPanel = document.getElementById('qris-panel-bank');

    if (tab === 'qris') {
      qrisBtn?.classList.add('bg-[#1B1712]', 'text-[#FAF6EC]', 'font-bold');
      qrisBtn?.classList.remove('text-[#4A4238]');
      bankBtn?.classList.remove('bg-[#1B1712]', 'text-[#FAF6EC]', 'font-bold');
      bankBtn?.classList.add('text-[#4A4238]');
      qrisPanel?.classList.remove('hidden');
      qrisPanel?.classList.add('flex');
      bankPanel?.classList.add('hidden');
      bankPanel?.classList.remove('flex');
    } else {
      bankBtn?.classList.add('bg-[#1B1712]', 'text-[#FAF6EC]', 'font-bold');
      bankBtn?.classList.remove('text-[#4A4238]');
      qrisBtn?.classList.remove('bg-[#1B1712]', 'text-[#FAF6EC]', 'font-bold');
      qrisBtn?.classList.add('text-[#4A4238]');
      bankPanel?.classList.remove('hidden');
      bankPanel?.classList.add('flex');
      qrisPanel?.classList.add('hidden');
      qrisPanel?.classList.remove('flex');
    }
  }

  async function confirmQrisDonation() {
    if (!currentQrisDraft || !isFeatureEnabled('donasi')) return;
    const selectedBank = resolveBankInfo().bank;
    if (!selectedBank || currentQrisDraft.tenantId !== getActiveTenant()?.code || currentQrisDraft.destinationId !== (selectedBank.id || '')) return showToast('Tujuan donasi berubah. Periksa kembali tautan.', 'error');
    const resBox = document.getElementById('qris-confirm-result');
    const payBtn = document.getElementById('btn-confirm-qris-paid');

    if (!isDemoMode()) {
      const t = getActiveTenant();
      const kantongLabel = (KANTONG_META[currentQrisDraft.kantong] || KANTONG_META.INFAQ_DAKWAH).label;
      const phoneNote = currentQrisDraft.donorPhone && currentQrisDraft.donorPhone !== '-' ? ` | WA: ${currentQrisDraft.donorPhone}` : '';
      const causeId = currentQrisDraft.causeId;

      setButtonBusy(payBtn, true, 'Mengirim ke Antrean Bendahara...');
      let intentRecorded = false;
      try {
        const res = await ApiClient.request('submitPublicDonationIntent', {
          wilayah_id: currentQrisDraft.tenantId || t.code,
          kantong_syariah: currentQrisDraft.kantong,
          nominal: currentQrisDraft.totalNominal,
          donor_name: currentQrisDraft.donorName,
          destination_id: currentQrisDraft.destinationId,
          inv_id: currentQrisDraft.invId,
          cause_id: causeId,
          catatan: `Donasi Publik QRIS/Transfer (${currentQrisDraft.invId}) a.n. ${currentQrisDraft.donorName}${phoneNote}`
        });

        if (!res.ok || !res.data) {
          const errMsg = (res && res.error) || 'Gagal mengirim konfirmasi donasi ke server. Silakan coba lagi.';
          if (resBox) {
            resBox.classList.remove('hidden');
            resBox.innerHTML = `
              <div class="p-3 bg-[#FCEAEA] border-[1.5px] border-[#B3261E] text-[#1B1712] flex flex-col gap-1.5" role="alert">
                <strong class="text-[#9A2121]">Gagal Mencatat ke Antrean Server</strong>
                <span>${escapeHtml(errMsg)}</span>
              </div>
            `;
          }
          showToast(errMsg, 'error');
          return;
        }

        const trackingCode = (res.data && (res.data.no_voucher || (res.data.transaction && res.data.transaction.no_voucher) || (res.data.kas && res.data.kas.no_voucher))) || currentQrisDraft.invId;
        const waMsg = encodeURIComponent(
          `Assalamualaikum Bendahara ${t.name}, saya telah menyalurkan donasi ${kantongLabel} sebesar Rp ${currentQrisDraft.totalNominal.toLocaleString('id-ID')} (Kode Pelacakan: ${trackingCode}) a.n. ${currentQrisDraft.donorName}. Mohon pencocokan mutasi dan penerbitan kwitansi QR resmi.`
        );
        const waUrl = `https://wa.me/${String(t.phone || '6281358575678').replace(/\D/g, '')}?text=${waMsg}`;

        intentRecorded = true;
        if (payBtn) payBtn.classList.add('hidden');
        if (resBox) {
          resBox.classList.remove('hidden');
          resBox.innerHTML = `
            <div class="flex flex-col gap-2">
              <span class="font-bold text-[#143D17] flex items-center gap-1">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">task_alt</span>
                <span>Konfirmasi Donasi Tercatat di Antrean Bendahara</span>
              </span>
              <p>Kode Pelacakan / Voucher: <strong class="font-mono text-[#1B1712] tabular-nums">${escapeHtml(trackingCode)}</strong> <span aria-hidden="true">|</span> Nominal: <strong class="tabular-nums">Rp ${currentQrisDraft.totalNominal.toLocaleString('id-ID')}</strong></p>
              <p class="leading-relaxed">Konfirmasi donasi sudah tercatat di antrean Bendahara wilayah. Kirim bukti transfer lewat WhatsApp untuk mempercepat penerbitan kwitansi QR resmi.</p>
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] px-4 py-2 bg-[#9A3412] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-[#7C2D12] transition-colors">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">chat</span>
                <span>Kirim Bukti Transfer via WhatsApp Bendahara</span>
              </a>
            </div>
          `;
        }
        showToast(`Konfirmasi donasi ${trackingCode} tercatat di antrean Bendahara ${t.name}.`);
      } finally {
        setButtonBusy(payBtn, false);
        if (intentRecorded && payBtn) payBtn.classList.add('hidden');
      }
      return;
    }

    const db = getSharedDb();
    const draft = currentQrisDraft;
    if (draft.causeId && !(db.causes || []).some(row => row.id === draft.causeId &&
        row.tenantId === draft.tenantId && row.kantongSyariah === draft.kantong &&
        ['ACTIVE', 'AKTIF'].includes(String(row.status || 'AKTIF').toUpperCase()))) {
      return showToast('Program berubah. Periksa kembali tujuan donasi.', 'error');
    }
    const previous = db.kas.transactions.find(row => row.tenantId === draft.tenantId && row.noVoucher === draft.invId);
    if (previous) return showToast('Konfirmasi sudah tercatat. Periksa riwayat donasi.');
    db.kas.transactions.unshift({
      id: 'TRX-' + draft.invId, tenantId: draft.tenantId, tanggal: formatTanggal(new Date()),
      tipe: 'MASUK', kantongSyariah: draft.kantong, kategori: draft.kantong,
      nominal: draft.totalNominal, noVoucher: draft.invId, noKwitansi: '',
      keterangan: 'Konfirmasi donasi ' + draft.invId, pihakTerkait: draft.donorName,
      metode: 'QRIS_ONLINE', statusApproval: 'VERIFIKASI_BENDAHARA',
      createdBy: 'PUBLIK', isPublicDonation: true, causeId: draft.causeId, destinationId: draft.destinationId
    });
    if (!saveSharedDb(db)) return showToast('Konfirmasi gagal disimpan di perangkat.', 'error');
    if (payBtn) payBtn.classList.add('hidden');
    if (resBox) {
      resBox.classList.remove('hidden');
      resBox.textContent = 'Konfirmasi ' + draft.invId + ' menunggu pencocokan mutasi oleh Bendahara wilayah. Kuitansi terbit setelah verifikasi.';
    }
    showToast('Konfirmasi masuk ke antrean Bendahara wilayah.');
  }

  function isCanonicalUnmodifiedSeedSurat(surat) {
    const seed = CANONICAL_SEED_SURAT[surat.id];
    if (!seed) return false;
    return surat.nomorSurat === seed.nomorSurat &&
      surat.perihal === seed.perihal &&
      surat.isiSurat === seed.isiSurat &&
      (surat.hashSha256 === seed.legacyHash || surat.hashSha256 === sha256Hex(seed.nomorSurat + seed.perihal + seed.isiSurat));
  }

  function renderServerVerifyDataHtml(d) {
    if (!d) return '';
    if (d.tipe === 'SURAT_DINAS') {
      return `
        <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
          <span class="font-bold text-[#143D17] flex items-center gap-1">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
            <span>DOKUMEN RESMI 100% ASLI &amp; TERVERIFIKASI</span>
          </span>
          <p class="font-bold text-sm text-[#143D17] mt-1 tabular-nums">${escapeHtml(d.nomor_surat)}</p>
          <p><strong>Jenis Surat:</strong> ${escapeHtml(d.jenis_surat || '-')}</p>
          <p><strong>Perihal:</strong> ${escapeHtml(d.perihal)}</p>
          <p><strong>Penerbit:</strong> ${escapeHtml(d.penerbit || 'Yayasan APII')}</p>
          <p><strong>Tanggal:</strong> ${escapeHtml(d.tanggal || '-')}</p>
          <p><strong>Penandatangan:</strong> ${escapeHtml(d.penandatangan || 'Pimpinan APII')}</p>
          <p class="font-mono text-[11px] text-[#4A4238] break-all mt-1 tabular-nums">Hash SHA-256: ${escapeHtml(d.hash_sha256 || '-')}</p>
        </div>
      `;
    }
    if (d.tipe === 'KTA_ANGGOTA') {
      return `
        <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
          <span class="font-bold text-[#143D17] flex items-center gap-1">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
            <span>KTA RESMI TERDAFTAR (${escapeHtml(d.status_keaktifan || 'AKTIF')})</span>
          </span>
          <p class="font-bold text-sm text-[#143D17] mt-1">${escapeHtml(d.nama)}</p>
          <p><strong>NIA:</strong> <span class="tabular-nums">${escapeHtml(d.nia)}</span></p>
          <p><strong>Wilayah:</strong> ${escapeHtml(d.wilayah || 'APII')}</p>
          <p><strong>Lisensi Da'i:</strong> ${escapeHtml(d.tingkat_lisensi || '-')}</p>
          <p><strong>Masa Berlaku:</strong> <span class="tabular-nums">${escapeHtml(d.tgl_terbit || '-')} s/d ${escapeHtml(d.tgl_kedaluwarsa || '-')}</span></p>
          ${d.kode_etik ? `<p><strong>Kode Etik:</strong> ${escapeHtml(d.kode_etik)}</p>` : ''}
        </div>
      `;
    }
    if (d.tipe === 'KWITANSI_KAS') {
      return `
        <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
          <span class="font-bold text-[#143D17] flex items-center gap-1">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
            <span>BUKTI KAS RESMI TERVERIFIKASI</span>
          </span>
          <p class="font-bold text-sm text-[#143D17] mt-1 tabular-nums">${escapeHtml(d.no_kwitansi || d.no_voucher)}</p>
          <p><strong>Voucher:</strong> <span class="tabular-nums">${escapeHtml(d.no_voucher || '-')}</span></p>
          <p><strong>Nominal:</strong> <span class="tabular-nums">Rp ${Number(d.nominal || 0).toLocaleString('id-ID')}</span></p>
          <p><strong>Tanggal:</strong> <span class="tabular-nums">${escapeHtml(d.tanggal || '-')}</span></p>
          <p><strong>Uraian:</strong> ${escapeHtml(d.keterangan || '-')}</p>
          <p><strong>Kantong Kas:</strong> ${escapeHtml(d.kantong_syariah || '-')}</p>
          <p><strong>Status:</strong> ${escapeHtml(d.status || 'APPROVED')}</p>
        </div>
      `;
    }
    if (d.tipe === 'PIAGAM_SYAHADAT') {
      return `
        <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
          <span class="font-bold text-[#143D17] flex items-center gap-1">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
            <span>PIAGAM IKRAR SYAHADAT RESMI TERCATAT</span>
          </span>
          <p class="font-bold text-sm text-[#143D17] mt-1 tabular-nums">${escapeHtml(d.reg_no)}</p>
          <p><strong>Nama Hijrah:</strong> ${escapeHtml(d.nama_hijrah || d.nama_asli || '-')}</p>
          <p><strong>Tanggal Ikrar:</strong> <span class="tabular-nums">${escapeHtml(d.tgl_syahadat || '-')}</span></p>
          <p><strong>Pembimbing:</strong> ${escapeHtml(d.pembimbing || '-')}</p>
          <p><strong>Keabsahan:</strong> ${escapeHtml(d.keabsahan || 'SAH TERCATAT')}</p>
        </div>
      `;
    }
    return '';
  }

  function renderServerVerifyErrorHtml(res, retryFnName, val) {
    const errText = (res && res.error) || 'Verifikasi gagal diproses.';
    const code = (res && res.code) || '';
    const dStatus = (res && res.data && res.data.status) ? String(res.data.status).toUpperCase() : '';
    if (errText.includes('DIMANIPULASI') || errText.includes('TIDAK VALID')) {
      return `
        <div class="p-4 bg-[#FCEAEA] border-2 border-[#B3261E] text-[#1B1712] flex flex-col gap-1.5 text-xs">
          <span class="font-extrabold text-sm text-[#9A2121] flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">gpp_bad</span>
            <span>${escapeHtml(errText)}</span>
          </span>
        </div>
      `;
    }
    if (code === 'NETWORK') {
      return `
        <div class="p-4 bg-[#FCEAEA] border-[1.5px] border-[#B3261E] text-[#1B1712] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs" role="alert">
          <span>${escapeHtml(errText)}</span>
          <button type="button" data-action="retry-verify" data-verify-fn="${escapeHtml(retryFnName)}" data-verify-val="${escapeHtml(val)}" class="min-h-[44px] px-4 py-2 bg-[#9A3412] hover:bg-[#7C2D12] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-xs shrink-0">
            Coba Lagi
          </button>
        </div>
      `;
    }
    if (dStatus === 'MENUNGGU_PENGESAHAN' || errText.toLowerCase().includes('menunggu pengesahan') || errText.toLowerCase().includes('belum') || errText.toLowerCase().includes('approved') || errText.toLowerCase().includes('kedaluwarsa') || errText.toLowerCase().includes('dicabut')) {
      const heading = (dStatus === 'MENUNGGU_PENGESAHAN' || errText.toLowerCase().includes('menunggu'))
        ? 'MENUNGGU PENGESAHAN'
        : 'VERIFIKASI DITOLAK / BELUM DISAHKAN';
      return `
        <div class="p-4 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#1B1712] text-xs flex flex-col gap-1">
          <strong class="text-sm text-[#7A4B12]">${heading}</strong>
          <p>${escapeHtml(errText)}</p>
        </div>
      `;
    }
    return `
      <div class="p-3.5 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#7A4B12] text-xs">
        <strong>TIDAK DITEMUKAN:</strong> ${escapeHtml(errText)}
      </div>
    `;
  }

  function toggleVerifSamplePanel() {
    const panel = document.getElementById('verif-sample-panel');
    if (panel) panel.classList.toggle('hidden');
  }

  function fillVerifSample(type, value) {
    if (type === 'kta') {
      const el = document.getElementById('input-verif-kta');
      if (el) el.value = value;
      verifyKtaByInput(value);
    } else if (type === 'surat') {
      const el = document.getElementById('input-verif-surat');
      if (el) el.value = value;
      verifySuratByInput(value);
    }
  }

  async function verifyPublicOnServer({ val, suppliedHash, resultId, btnId, retryFnName }) {
    const cleanVal = String(val || '').trim();
    const resEl = document.getElementById(resultId);
    if (!resEl) return null;
    if (!cleanVal) {
      showToast('Masukkan nomor atau kode dokumen terlebih dahulu.', 'error');
      return null;
    }

    let searchToken = cleanVal;
    let hashParam = suppliedHash ? String(suppliedHash).trim() : '';
    if (cleanVal.includes('|')) {
      const parts = cleanVal.split('|');
      searchToken = parts[0].trim();
      hashParam = (parts[1] || '').trim();
    }

    const btn = document.getElementById(btnId);
    setButtonBusy(btn, true, 'Memeriksa...');
    resEl.classList.remove('hidden');
    resEl.innerHTML = renderLoadingStateHtml('Memverifikasi dokumen ke server resmi APII...');

    try {
      const res = await ApiClient.request('verifyPublic', {
        token: searchToken,
        hash: hashParam
      });
      if (res.ok && res.data) {
        resEl.innerHTML = renderServerVerifyDataHtml(res.data);
      } else {
        resEl.innerHTML = renderServerVerifyErrorHtml(res, retryFnName, cleanVal);
      }
      return res;
    } finally {
      setButtonBusy(btn, false);
    }
  }

  function guardVerifFeatureDisabled(resEl) {
    if (isFeatureEnabled('verifikasi')) return false;
    const msg = 'Layanan verifikasi dokumen saat ini dinonaktifkan.';
    if (resEl) {
      resEl.classList.remove('hidden');
      resEl.innerHTML = `<div class="p-3.5 bg-gold-surface border border-gold-border text-gold text-xs">${escapeHtml(msg)}</div>`;
    }
    showToast(msg, 'info');
    return true;
  }

  function verifySuratByInput(rawVal, suppliedHashParam = null) {
    const val = String(rawVal || '').trim();
    const res = document.getElementById('verif-surat-result');
    if (guardVerifFeatureDisabled(res)) return;
    if (!val || !res) {
      if (!val) showToast('Masukkan nomor surat atau hash SHA-256.', 'error');
      return;
    }
    if (!isDemoMode()) {
      return verifyPublicOnServer({
        val,
        suppliedHash: suppliedHashParam,
        resultId: 'verif-surat-result',
        btnId: 'btn-cek-surat',
        retryFnName: 'verifySuratByInput'
      });
    }

    let searchToken = val;
    let suppliedHash = suppliedHashParam ? String(suppliedHashParam).trim() : null;
    if (val.includes('|')) {
      const parts = val.split('|');
      searchToken = parts[0].trim();
      suppliedHash = (parts[1] || '').trim();
    }

    const db = getSharedDb();
    let match = null;
    if (db && db.surat) {
      match = db.surat.find(s =>
        (s.nomorSurat && s.nomorSurat.toLowerCase() === searchToken.toLowerCase()) ||
        (s.hashSha256 && s.hashSha256.toLowerCase() === searchToken.toLowerCase())
      );
    }

    res.classList.remove('hidden');
    if (!match) {
      const looksLikeHash = /^[a-f0-9]{64}$/i.test(searchToken);
      res.innerHTML = looksLikeHash
        ? `<div class="p-4 bg-[#FCEAEA] border-[1.5px] border-[#B3261E] text-[#9A2121] text-xs flex flex-col gap-1">
             <strong class="text-sm text-[#9A2121]">PERINGATAN: DOKUMEN TIDAK VALID / TELAH DIMANIPULASI!</strong>
             <span>Hash SHA-256 tidak cocok dengan arsip dokumen resmi APII yang disahkan.</span>
           </div>`
        : `<div class="p-3.5 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#7A4B12] text-xs">
             <strong>TIDAK DITEMUKAN:</strong> Naskah surat atau kode hash tidak terdaftar dalam arsip resmi Yayasan APII.
           </div>`;
      return;
    }

    // Strict status check: must be APPROVED or PUBLISHED
    if (match.status !== 'APPROVED' && match.status !== 'PUBLISHED') {
      res.innerHTML = `
        <div class="p-4 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#1B1712] text-xs flex flex-col gap-1">
          <strong class="text-sm text-[#7A4B12]">DOKUMEN BELUM DISAHKAN (STATUS: ${escapeHtml(match.status)})</strong>
          <p>Nomor Surat: <strong class="tabular-nums">${escapeHtml(match.nomorSurat)}</strong></p>
          <p>Dokumen ini masih berstatus draf/pengajuan atau ditolak dan belum memiliki keabsahan hukum dari Ketua.</p>
        </div>
      `;
      return;
    }

    // Strict SHA-256 integrity verification & Tamper Alert
    const expectedHash = sha256Hex(match.nomorSurat + (match.perihal || '') + (match.isiSurat || ''));
    const pipeHash = sha256Hex(match.nomorSurat + '|' + (match.perihal || '') + '|' + (match.isiSurat || ''));
    const storedHash = String(match.hashSha256 || '').trim().toLowerCase();
    const hasValidHex = /^[a-f0-9]{64}$/.test(storedHash);

    const contentHashValid =
      storedHash === expectedHash ||
      storedHash === pipeHash ||
      isCanonicalUnmodifiedSeedSurat(match);

    const suppliedHashMismatch = Boolean(suppliedHash && suppliedHash.toLowerCase() !== storedHash);

    if (match.tampered === true || !hasValidHex || !contentHashValid || suppliedHashMismatch) {
      res.innerHTML = `
        <div class="p-4 bg-[#FCEAEA] border-2 border-[#B3261E] text-[#1B1712] flex flex-col gap-1.5 text-xs">
          <span class="font-extrabold text-sm text-[#9A2121] flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">gpp_bad</span>
            <span>PERINGATAN: DOKUMEN TIDAK VALID / TELAH DIMANIPULASI!</span>
          </span>
          <p>Integritas hash SHA-256 naskah <strong>${escapeHtml(match.nomorSurat)}</strong> tidak sesuai dengan catatan otentikasi resmi APII.</p>
          <p class="font-mono text-[11px] text-[#9A2121] break-all tabular-nums">Hash Tercatat: ${escapeHtml(match.hashSha256 || 'KOSONG')}</p>
        </div>
      `;
      return;
    }

    res.innerHTML = `
      <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
        <span class="font-bold text-[#143D17] flex items-center gap-1">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
          <span>DOKUMEN RESMI 100% ASLI &amp; TERVERIFIKASI</span>
        </span>
        <p class="font-bold text-sm text-[#143D17] mt-1 tabular-nums">${escapeHtml(match.nomorSurat)}</p>
        <p><strong>Perihal:</strong> ${escapeHtml(match.perihal)}</p>
        <p><strong>Tujuan:</strong> ${escapeHtml(match.tujuan)}</p>
        <p><strong>Penandatangan:</strong> ${escapeHtml(match.signedBy || 'Pimpinan APII')}</p>
        <p class="font-mono text-[11px] text-[#4A4238] break-all mt-1 tabular-nums">Hash SHA-256: ${escapeHtml(match.hashSha256)}</p>
      </div>
    `;
  }

  function verifyKtaByInput(rawVal) {
    const val = String(rawVal || '').trim();
    const res = document.getElementById('verif-kta-result');
    if (guardVerifFeatureDisabled(res)) return;
    if (!val || !res) {
      if (!val) showToast('Masukkan Nomor Induk Anggota (NIA).', 'error');
      return;
    }
    if (!isDemoMode()) {
      return verifyPublicOnServer({
        val,
        resultId: 'verif-kta-result',
        btnId: 'btn-cek-kta',
        retryFnName: 'verifyKtaByInput'
      });
    }

    const db = getSharedDb();
    const match = (db.anggota || []).find(a => a.nia && a.nia.toLowerCase() === val.toLowerCase());

    res.classList.remove('hidden');
    if (!match) {
      res.innerHTML = `
        <div class="p-3.5 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#7A4B12] text-xs">
          <strong>TIDAK DITEMUKAN:</strong> Nomor NIA tidak terdaftar di database keanggotaan resmi APII.
        </div>
      `;
      return;
    }

    if (match.status !== 'APPROVED') {
      res.innerHTML = `
        <div class="p-4 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#1B1712] text-xs flex flex-col gap-1">
          <strong class="text-sm text-[#7A4B12]">KTA BELUM DISAHKAN / TIDAK AKTIF (${escapeHtml(match.status)})</strong>
          <p><strong>Nama:</strong> ${escapeHtml(match.namaLengkap)}</p>
          <p><strong>NIA:</strong> <span class="tabular-nums">${escapeHtml(match.nia)}</span></p>
        </div>
      `;
      return;
    }

    // Expiry check
    const expDate = match.tglKedaluwarsa ? parseDate(match.tglKedaluwarsa) : null;
    const isExpired = expDate && !isNaN(expDate.getTime()) && expDate.getTime() < new Date().setHours(0, 0, 0, 0);
    if (isExpired) {
      res.innerHTML = `
        <div class="p-4 bg-[#FCEAEA] border-[1.5px] border-[#B3261E] text-[#1B1712] text-xs flex flex-col gap-1">
          <strong class="text-sm text-[#9A2121]">KTA KEDALUWARSA (EXPIRED)</strong>
          <p><strong>Nama:</strong> ${escapeHtml(match.namaLengkap)}</p>
          <p><strong>Masa Berlaku Berakhir:</strong> <span class="tabular-nums">${escapeHtml(match.tglKedaluwarsa)}</span></p>
        </div>
      `;
      return;
    }

    res.innerHTML = `
      <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
        <span class="font-bold text-[#143D17] flex items-center gap-1">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
          <span>KTA RESMI TERDAFTAR (AKTIF)</span>
        </span>
        <p class="font-bold text-sm text-[#143D17] mt-1">${escapeHtml(match.namaLengkap)}</p>
        <p><strong>NIA:</strong> <span class="tabular-nums">${escapeHtml(match.nia)}</span></p>
        <p><strong>NIK (UU PDP):</strong> <span class="font-mono tabular-nums">${escapeHtml(maskNik(match.nik))}</span></p>
        <p><strong>Wilayah:</strong> ${escapeHtml(match.wilayah)}${match.kota ? ' (' + escapeHtml(match.kota) + ')' : ''}</p>
        <p><strong>Lisensi Da'i:</strong> Tingkat ${escapeHtml(match.tingkatLisensi || 1)}</p>
        <p><strong>Masa Berlaku:</strong> s/d <span class="tabular-nums">${escapeHtml(match.tglKedaluwarsa)}</span></p>
      </div>
    `;
  }

  function verifyKwitansiByInput(rawVal) {
    const val = String(rawVal || '').trim();
    const res = document.getElementById('verif-kwitansi-result');
    if (guardVerifFeatureDisabled(res)) return;
    if (!val || !res) {
      if (!val) showToast('Masukkan nomor kwitansi atau voucher kas.', 'error');
      return;
    }
    if (!isDemoMode()) {
      return verifyPublicOnServer({
        val,
        resultId: 'verif-kwitansi-result',
        btnId: 'btn-cek-kwitansi',
        retryFnName: 'verifyKwitansiByInput'
      });
    }

    const db = getSharedDb();
    let match = null;
    if (db && db.kas && db.kas.transactions) {
      match = db.kas.transactions.find(t =>
        (t.noVoucher && t.noVoucher.toLowerCase() === val.toLowerCase()) ||
        (t.noKwitansi && t.noKwitansi.toLowerCase() === val.toLowerCase())
      );
    }

    res.classList.remove('hidden');
    if (!match) {
      res.innerHTML = `
        <div class="p-3.5 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#7A4B12] text-xs">
          <strong>TIDAK DITEMUKAN:</strong> Nomor kwitansi/voucher kas tidak ditemukan dalam buku kas umum resmi.
        </div>
      `;
      return;
    }

    if (match.statusApproval !== 'APPROVED') {
      res.innerHTML = `
        <div class="p-4 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#1B1712] text-xs flex flex-col gap-1">
          <strong class="text-sm text-[#7A4B12]">BUKTI KAS BELUM DISAHKAN (STATUS: ${escapeHtml(match.statusApproval)})</strong>
          <p><strong>Voucher:</strong> <span class="tabular-nums">${escapeHtml(match.noVoucher)}</span></p>
          <p>Transaksi ini belum memperoleh otorisasi akhir Ketua dan belum menjadi kwitansi sah.</p>
        </div>
      `;
      return;
    }

    res.innerHTML = `
      <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
        <span class="font-bold text-[#143D17] flex items-center gap-1">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
          <span>BUKTI KAS RESMI TERVERIFIKASI</span>
        </span>
        <p class="font-bold text-sm text-[#143D17] mt-1 tabular-nums">${escapeHtml(match.noKwitansi || match.noVoucher)}</p>
        <p><strong>Nominal:</strong> <span class="tabular-nums">Rp ${Number(match.nominal || 0).toLocaleString('id-ID')}</span></p>
        <p><strong>Uraian:</strong> ${escapeHtml(match.keterangan)}</p>
        <p><strong>Kantong Kas:</strong> ${escapeHtml(match.kantongSyariah)}</p>
        <p><strong>Status:</strong> ${escapeHtml(match.statusApproval)}</p>
      </div>
    `;
  }

  function verifySyahadatByInput(rawVal) {
    const val = String(rawVal || '').trim();
    const res = document.getElementById('verif-syahadat-result');
    if (guardVerifFeatureDisabled(res)) return;
    if (!val || !res) {
      if (!val) showToast('Masukkan nomor registrasi piagam syahadat.', 'error');
      return;
    }
    if (!isDemoMode()) {
      return verifyPublicOnServer({
        val,
        resultId: 'verif-syahadat-result',
        btnId: 'btn-cek-syahadat',
        retryFnName: 'verifySyahadatByInput'
      });
    }

    const db = getSharedDb();
    const match = (db.muallaf || []).find(m => m.regNo && m.regNo.toLowerCase() === val.toLowerCase());

    res.classList.remove('hidden');
    if (match) {
      res.innerHTML = `
        <div class="p-4 bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712] flex flex-col gap-1 text-xs">
          <span class="font-bold text-[#143D17] flex items-center gap-1">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">verified</span>
            <span>PIAGAM IKRAR SYAHADAT RESMI TERCATAT</span>
          </span>
          <p class="font-bold text-sm text-[#143D17] mt-1 tabular-nums">${escapeHtml(match.regNo)}</p>
          <p><strong>Nama Hijrah:</strong> ${escapeHtml(match.namaHijrah)}</p>
          <p><strong>Tanggal Ikrar:</strong> <span class="tabular-nums">${escapeHtml(match.tglSyahadat)}</span></p>
          <p><strong>Pembimbing:</strong> ${escapeHtml(match.pembimbing)}</p>
          <p><strong>Divisi:</strong> Divisi Dakwah &amp; Pembinaan Muallaf Yayasan APII</p>
        </div>
      `;
    } else {
      res.innerHTML = `
        <div class="p-3.5 bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#7A4B12] text-xs">
          <strong>TIDAK DITEMUKAN:</strong> Nomor registrasi piagam syahadat tidak ditemukan.
        </div>
      `;
    }
  }

  function autoDispatchVerificationToken(token, suppliedHash = null) {
    const t = String(token || '').trim();
    if (!t) return;
    const upper = t.toUpperCase();

    let targetInputId = 'input-verif-surat';
    let targetCardId = 'verif-card-surat';
    let verifyFn = (v) => verifySuratByInput(v, suppliedHash);

    if (upper.startsWith('APII-SYH-') || upper.startsWith('MLF-')) {
      targetInputId = 'input-verif-syahadat';
      targetCardId = 'verif-card-syahadat';
      verifyFn = verifySyahadatByInput;
    } else if (upper.startsWith('APII-')) {
      targetInputId = 'input-verif-kta';
      targetCardId = 'verif-card-kta';
      verifyFn = verifyKtaByInput;
    } else if (upper.startsWith('KWT-') || upper.startsWith('KW-') || upper.startsWith('KW/') || upper.startsWith('BKM-') || upper.startsWith('BKK-') || upper.startsWith('DRAFT-KEU-') || upper.startsWith('DRAFT-BKK-')) {
      targetInputId = 'input-verif-kwitansi';
      targetCardId = 'verif-card-kwitansi';
      verifyFn = verifyKwitansiByInput;
    } else if (/\/(SM|SK|UND|SE|ST|SR|REK|MAK)-/i.test(t) || /^[a-f0-9]{64}$/i.test(t) || t.includes('|')) {
      targetInputId = 'input-verif-surat';
      targetCardId = 'verif-card-surat';
      verifyFn = (v) => verifySuratByInput(v, suppliedHash);
    } else if (isDemoMode()) {
      const db = getSharedDb();
      if ((db.anggota || []).some(a => a.nia && a.nia.toLowerCase() === t.toLowerCase())) {
        targetInputId = 'input-verif-kta';
        targetCardId = 'verif-card-kta';
        verifyFn = verifyKtaByInput;
      } else if ((db.kas?.transactions || []).some(tx => (tx.noKwitansi || '').toLowerCase() === t.toLowerCase() || (tx.noVoucher || '').toLowerCase() === t.toLowerCase())) {
        targetInputId = 'input-verif-kwitansi';
        targetCardId = 'verif-card-kwitansi';
        verifyFn = verifyKwitansiByInput;
      } else if ((db.muallaf || []).some(m => (m.regNo || '').toLowerCase() === t.toLowerCase())) {
        targetInputId = 'input-verif-syahadat';
        targetCardId = 'verif-card-syahadat';
        verifyFn = verifySyahadatByInput;
      }
    }

    const inputEl = document.getElementById(targetInputId);
    const cardEl = document.getElementById(targetCardId);
    if (inputEl) inputEl.value = t;
    verifyFn(t);

    if (cardEl) {
      cardEl.classList.add('ring-2', 'ring-primary');
      setTimeout(() => {
        if (typeof cardEl.scrollIntoView === 'function') {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }
  }

  function setupVerificationHub() {
    document.getElementById('btn-cek-surat')?.addEventListener('click', () => {
      verifySuratByInput(document.getElementById('input-verif-surat')?.value);
    });
    document.getElementById('btn-cek-kta')?.addEventListener('click', () => {
      verifyKtaByInput(document.getElementById('input-verif-kta')?.value);
    });
    document.getElementById('btn-cek-kwitansi')?.addEventListener('click', () => {
      verifyKwitansiByInput(document.getElementById('input-verif-kwitansi')?.value);
    });
    document.getElementById('btn-cek-syahadat')?.addEventListener('click', () => {
      verifySyahadatByInput(document.getElementById('input-verif-syahadat')?.value);
    });
  }

  function showTicketReceiptModal({ badge, title, subtitle, ticketNo, token, extraInfo, isEmergency }) {
    const modal = document.getElementById('modal-ticket-receipt');
    if (!modal) return;

    const iconWrap = document.getElementById('receipt-icon-wrap');
    const iconEl = document.getElementById('receipt-icon');
    const badgeEl = document.getElementById('receipt-badge');
    const titleEl = document.getElementById('receipt-title');
    const subtitleEl = document.getElementById('receipt-subtitle');
    const ticketEl = document.getElementById('receipt-ticket-no');
    const tokenWrap = document.getElementById('receipt-token-wrap');
    const tokenEl = document.getElementById('receipt-token');
    const extraEl = document.getElementById('receipt-extra-info');

    if (iconWrap) {
      iconWrap.className = isEmergency
        ? 'w-11 h-11 bg-[#FCEAEA] text-[#9A2121] border-[1.5px] border-[#B3261E] flex items-center justify-center shrink-0'
        : 'w-11 h-11 bg-[#F2ECDC] text-[#9A3412] border-[1.5px] border-[#1B1712] flex items-center justify-center shrink-0';
    }
    if (iconEl) iconEl.textContent = isEmergency ? 'emergency' : 'confirmation_number';
    if (badgeEl) {
      badgeEl.className = isEmergency
        ? 'public-status-label'
        : 'public-status-label';
      badgeEl.textContent = badge;
    }
    if (titleEl) titleEl.textContent = title;
    if (subtitleEl) subtitleEl.textContent = subtitle;
    if (ticketEl) ticketEl.textContent = ticketNo;
    if (extraEl) extraEl.textContent = extraInfo || '';

    const btnCopyTicket = document.getElementById('btn-copy-ticket');
    if (btnCopyTicket) btnCopyTicket.onclick = () => copyText(ticketNo, `Nomor tiket ${ticketNo} disalin.`);

    if (token) {
      tokenWrap?.classList.remove('hidden');
      if (tokenEl) tokenEl.textContent = token;
      const btnCopyToken = document.getElementById('btn-copy-token');
      if (btnCopyToken) btnCopyToken.onclick = () => copyText(token, 'Token rahasia berhasil disalin.');
    } else {
      tokenWrap?.classList.add('hidden');
    }

    openModal(modal, btnCopyTicket);
  }

  async function submitConsultation() {
    setFormError('konsul-form-error', '');
    if (!isFeatureEnabled('konsultasi')) {
      setFormError('konsul-form-error', 'Layanan konsultasi aqidah sedang tidak aktif.');
      return;
    }
    const topik = document.getElementById('konsul-topik')?.value;
    const pertanyaan = document.getElementById('konsul-pertanyaan')?.value.trim();

    if (!pertanyaan || pertanyaan.length < 10) {
      const msg = 'Harap tuliskan pertanyaan konsultasi minimal 10 karakter.';
      setFormError('konsul-form-error', msg);
      showToast(msg, 'error');
      return;
    }

    const btn = document.getElementById('btn-submit-consultation');
    if (!isDemoMode()) {
      setButtonBusy(btn, true, 'Mengirim Pertanyaan...');
      try {
        const res = await ApiClient.request('submitConsultation', {
          wilayah_id: getActiveTenant().code,
          topik,
          pertanyaan
        });
        if (!res.ok || !res.data || !res.data.consultation) {
          const errMsg = (res && res.error) || 'Gagal mengirim pertanyaan konsultasi ke server.';
          setFormError('konsul-form-error', errMsg);
          showToast(errMsg, 'error');
          return;
        }
        const ticketNo = res.data.consultation.tiket_no;
        const token = res.data.secret_token;

        document.getElementById('konsul-pertanyaan').value = '';
        const checkNo = document.getElementById('check-ticket-no');
        const checkTok = document.getElementById('check-ticket-token');
        if (checkNo) checkNo.value = ticketNo;
        if (checkTok) checkTok.value = token;

        showTicketReceiptModal({
          badge: 'KONSULTASI RAHASIA DITERBITKAN',
          title: 'Tiket Konsultasi Aqidah Tersimpan',
          subtitle: 'Simpan Nomor Tiket dan Token Rahasia berikut. Akses jawaban dilindungi kode tiket unik yang hanya dimiliki penanya dan tim pembimbing APII.',
          ticketNo: ticketNo,
          token: token,
          extraInfo: 'Gunakan kotak "Cek Status & Jawaban Tiket Rahasia" di halaman ini untuk membaca jawaban.',
          isEmergency: false
        });
        showToast(res.data.message || `Tiket ${ticketNo} diterbitkan.`);
      } finally {
        setButtonBusy(btn, false);
      }
      return;
    }

    const sharedDb = getSharedDb();
    const newSeq = (Math.floor(100 + Math.random() * 900)).toString();
    const ticketNo = `TKT-AQD-202611-${newSeq}`;
    const token = 'tok_' + Math.random().toString(36).substring(2, 12);
    const tokenHash = hashConsultToken(token);

    sharedDb.consultations.unshift({
      id: 'CSL-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      tenantId: getActiveTenant().code,
      tokenHash: tokenHash,
      tiketNo: ticketNo,
      topik: topik,
      pertanyaan: pertanyaan,
      jawaban: '',
      status: 'MENUNGGU_JAWABAN',
      createdAt: formatWaktu(),
      answeredAt: null,
      curatedBy: null
    });
    saveSharedDb(sharedDb);

    document.getElementById('konsul-pertanyaan').value = '';
    const checkNo = document.getElementById('check-ticket-no');
    const checkTok = document.getElementById('check-ticket-token');
    if (checkNo) checkNo.value = ticketNo;
    if (checkTok) checkTok.value = token;

    showTicketReceiptModal({
      badge: 'KONSULTASI RAHASIA DITERBITKAN',
      title: 'Tiket Konsultasi Aqidah Tersimpan',
      subtitle: 'Simpan Nomor Tiket dan Token Rahasia berikut. Akses jawaban dilindungi kode tiket unik yang hanya dimiliki penanya dan tim pembimbing APII.',
      ticketNo: ticketNo,
      token: token,
      extraInfo: 'Gunakan kotak "Cek Status & Jawaban Tiket Rahasia" di halaman ini untuk membaca jawaban.',
      isEmergency: false
    });

    showToast(`Tiket ${ticketNo} diterbitkan.`);
  }

  function renderConsultationAnswerHtml(match) {
    const topik = match.topik || 'Konsultasi Aqidah';
    const tiketNo = match.tiket_no || match.tiketNo || '-';
    const pertanyaan = match.pertanyaan || '';
    const jawaban = match.jawaban || '';
    return `
      <div class="flex flex-col gap-2">
        <span class="font-bold text-primary block tabular-nums">${escapeHtml(tiketNo)} <span aria-hidden="true">|</span> ${escapeHtml(topik)}</span>
        <p class="text-[#1B1712] bg-[#FAF6EC] p-2.5 border-[1.5px] border-[#1B1712] font-reading">"${escapeHtml(pertanyaan)}"</p>
        <div class="p-3 ${jawaban ? 'bg-[#EAF3E0] border-[1.5px] border-[#1E6B2E] text-[#1B1712]' : 'bg-[#FCF1DF] border-[1.5px] border-[#A67C52] text-[#1B1712]'}">
          <span class="font-bold block">${jawaban ? 'Jawaban Dewan Pakar / Divisi Litbang APII:' : 'Status: Pertanyaan Sedang Ditelaah'}</span>
          <p class="mt-1 leading-relaxed">${escapeHtml(jawaban || 'Asatidz kami sedang menyusun rujukan dalil Al-Quran dan hadits shahih untuk menjawab pertanyaan Anda.')}</p>
        </div>
      </div>
    `;
  }

  async function checkConsultationAnswer() {
    if (!isFeatureEnabled('konsultasi')) {
      showToast('Layanan konsultasi aqidah sedang tidak ditampilkan.', 'info');
      return;
    }
    const ticketNo = document.getElementById('check-ticket-no')?.value.trim();
    const token = document.getElementById('check-ticket-token')?.value.trim();
    const resEl = document.getElementById('check-ticket-result');
    if (!ticketNo || !token || !resEl) {
      showToast('Harap masukkan nomor tiket dan token rahasia.', 'error');
      return;
    }

    if (!isDemoMode()) {
      const btn = document.getElementById('btn-check-consultation');
      setButtonBusy(btn, true, 'Memeriksa Tiket...');
      resEl.classList.remove('hidden');
      resEl.innerHTML = renderLoadingStateHtml('Membuka jawaban konsultasi dari server...');
      try {
        const res = await ApiClient.request('checkConsultation', { ticket: ticketNo, token });
        if (res.ok && res.data) {
          resEl.innerHTML = renderConsultationAnswerHtml(res.data);
        } else if (res.code === 'NETWORK') {
          resEl.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-gold">
              <span class="font-bold">${escapeHtml(res.error || 'Gagal menghubungi server.')}</span>
              <button type="button" data-action="check-consultation" class="min-h-[44px] px-3 py-1.5 bg-[#9A3412] hover:bg-[#7C2D12] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-xs shrink-0">Coba Lagi</button>
            </div>
          `;
        } else {
          resEl.innerHTML = `<span class="text-gold font-bold">${escapeHtml((res && res.error) || 'Tiket atau token rahasia tidak cocok. Silakan periksa kembali catatan Anda.')}</span>`;
        }
      } finally {
        setButtonBusy(btn, false);
      }
      return;
    }

    const sharedDb = getSharedDb();
    const inputHash = hashConsultToken(token);
    const match = (sharedDb.consultations || []).find(c =>
      c.tiketNo &&
      c.tiketNo.toLowerCase() === ticketNo.toLowerCase() &&
      (c.tokenHash === inputHash || c.tokenHash === token)
    );

    resEl.classList.remove('hidden');
    if (match) {
      resEl.innerHTML = renderConsultationAnswerHtml(match);
    } else {
      resEl.innerHTML = `<span class="text-gold font-bold">Tiket atau token rahasia tidak cocok. Silakan periksa kembali catatan Anda.</span>`;
    }
  }

  function renderAdvokasiConfirmationCard({ recordId, tiketNo, namaDai, kontak, urgensi }) {
    const card = document.getElementById('adv-confirmation-card');
    if (!card) return;
    const t = getActiveTenant();
    const lbhPic = (typeof CONFIG !== 'undefined' && CONFIG.LBH_PIC) ? CONFIG.LBH_PIC : {};
    const cleanPhone = String(lbhPic.phone || t.phone || '6281358575678').replace(/\D/g, '');
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Assalamualaikum PIC LBH APII, saya mengonfirmasi laporan advokasi tiket #${recordId} (${tiketNo}) a.n. ${namaDai}.`)}`;
    const ticketLabel = recordId ? `#${recordId} (${tiketNo})` : `#${tiketNo}`;

    card.classList.remove('hidden');
    card.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-2 text-primary font-bold text-sm">
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">task_alt</span>
          <span>Laporan Diterima di Modul Advokasi LBH SIAP APII</span>
        </div>
        <span class="text-[11px] font-bold px-2 py-0.5 bg-surface-container-lowest border border-primary/30 text-primary">${escapeHtml(urgensi)}</span>
      </div>
      <p>Nomor Tiket Pelaporan: <strong class="font-mono text-sm text-primary tabular-nums">${escapeHtml(ticketLabel)}</strong></p>
      <div class="p-3 bg-[#FAF6EC] border-[1.5px] border-[#1B1712] space-y-1">
        <strong class="block text-[#143D17]">Langkah Selanjutnya:</strong>
        <ol class="list-decimal pl-4 space-y-0.5 text-[#1B1712]">
          <li>Simpan nomor tiket <strong>${escapeHtml(ticketLabel)}</strong> sebagai bukti pelaporan resmi.</li>
          <li>PIC <strong>Ketua Divisi Hukum dan Advokasi LBH APII</strong> akan menelaah laporan pada jam layanan <strong>Senin-Sabtu 08.00-20.00 WIB</strong> (respon awal maks. 1x24 jam kerja).</li>
          <li>Tim LBH menghubungi nomor WhatsApp Anda (<strong>${escapeHtml(kontak)}</strong>) untuk koordinasi pendampingan dan penerbitan surat tugas advokat.</li>
        </ol>
      </div>
      <div class="flex flex-wrap gap-2">
        <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] px-4 py-2 bg-[#1B1712] text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-xs inline-flex items-center gap-1.5 hover:bg-[#312B23]">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">chat</span>
          <span>Konfirmasi ke PIC LBH APII via WhatsApp</span>
        </a>
      </div>
    `;
  }

  async function submitAdvokasiCrisis() {
    setFormError('adv-form-error', '');
    if (!isFeatureEnabled('advokasi')) {
      setFormError('adv-form-error', 'Layanan advokasi darurat sedang tidak aktif.');
      return;
    }
    const namaDai = document.getElementById('adv-nama-dai')?.value.trim();
    const kontak = document.getElementById('adv-kontak')?.value.trim();
    const lokasi = document.getElementById('adv-lokasi')?.value.trim();
    const urgensi = document.getElementById('adv-urgensi')?.value || 'KILAT_DARURAT';
    const kronologi = document.getElementById('adv-kronologi')?.value.trim();

    if (!namaDai || !kontak || !lokasi || !kronologi) {
      const msg = 'Harap lengkapi nama, kontak WhatsApp, lokasi kejadian, dan kronologi singkat.';
      setFormError('adv-form-error', msg);
      showToast(msg, 'error');
      return;
    }
    if (kontak.replace(/\D/g, '').length < 8) {
      const msg = 'Nomor WhatsApp aktif minimal 8 digit angka.';
      setFormError('adv-form-error', msg);
      showToast(msg, 'error');
      return;
    }

    const btn = document.getElementById('btn-submit-advokasi');
    if (!isDemoMode()) {
      setButtonBusy(btn, true, 'Mengirim Laporan ke LBH APII...');
      try {
        const res = await ApiClient.request('submitAdvokasiIntake', {
          wilayah_id: getActiveTenant().code,
          nama_dai: namaDai,
          kontak: kontak,
          lokasi: lokasi || 'Wilayah Dakwah APII',
          urgensi: urgensi,
          kronologi: kronologi
        }, { timeoutMs: 30000 });

        if (!res.ok || !res.data || !res.data.advokasi) {
          const errMsg = (res && res.error) || 'Gagal mengirim laporan krisis ke server LBH APII.';
          setFormError('adv-form-error', errMsg);
          showToast(errMsg, 'error');
          return;
        }

        const recordId = res.data.advokasi.id || '';
        const tiketNo = res.data.advokasi.tiket_no || recordId;
        document.getElementById('adv-nama-dai').value = '';
        document.getElementById('adv-kontak').value = '';
        document.getElementById('adv-lokasi').value = '';
        document.getElementById('adv-kronologi').value = '';

        renderAdvokasiConfirmationCard({ recordId, tiketNo, namaDai, kontak, urgensi });
        showTicketReceiptModal({
          badge: `MODUL ADVOKASI LBH (${urgensi})`,
          title: 'Laporan Krisis Hukum Diterima',
          subtitle: `Laporan atas nama ${namaDai} diterima langsung di Modul Advokasi LBH SIAP APII (PIC: Ketua Divisi Hukum dan Advokasi LBH APII).`,
          ticketNo: `#${recordId} (${tiketNo})`,
          token: null,
          extraInfo: `Jam Layanan Sekretariat LBH: Senin-Sabtu 08.00-20.00 WIB (respon awal maks. 1x24 jam kerja) ke WhatsApp ${kontak}.`,
          isEmergency: true
        });
        showToast(res.data.message || `Tiket #${recordId} (${tiketNo}) diterima LBH APII.`);
      } finally {
        setButtonBusy(btn, false);
      }
      return;
    }

    const sharedDb = getSharedDb();
    const newSeq = (Math.floor(100 + Math.random() * 900)).toString();
    const recordId = 'ADV-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    const tiketNo = `LBH-202611-${newSeq}`;

    sharedDb.advokasi.unshift({
      id: recordId,
      tenantId: getActiveTenant().code,
      tiketNo: tiketNo,
      namaDai: namaDai,
      kontak: kontak,
      lokasi: lokasi || 'Wilayah Dakwah APII',
      kronologi: kronologi,
      urgensi: urgensi,
      buktiUrl: '#',
      status: 'MENUNGGU_TELAAH',
      catatanLbh: 'Laporan masuk via website publik. Menunggu telaah Ketua Divisi Hukum dan Advokasi LBH APII.',
      updatedAt: formatWaktu()
    });
    saveSharedDb(sharedDb);

    document.getElementById('adv-nama-dai').value = '';
    document.getElementById('adv-kontak').value = '';
    document.getElementById('adv-lokasi').value = '';
    document.getElementById('adv-kronologi').value = '';

    renderAdvokasiConfirmationCard({ recordId, tiketNo, namaDai, kontak, urgensi });
    showTicketReceiptModal({
      badge: `MODUL ADVOKASI LBH (${urgensi})`,
      title: 'Laporan Krisis Hukum Diterima',
      subtitle: `Laporan atas nama ${namaDai} diterima langsung di Modul Advokasi LBH SIAP APII (PIC: Adv. M. Rizqi, S.H., M.H.).`,
      ticketNo: `#${recordId} (${tiketNo})`,
      token: null,
      extraInfo: `Jam Layanan Sekretariat LBH: Senin-Sabtu 08.00-20.00 WIB (respon awal maks. 1x24 jam kerja) ke WhatsApp ${kontak}.`,
      isEmergency: true
    });

    showToast(`Tiket #${recordId} (${tiketNo}) diterima LBH APII.`);
  }

  function showDpwNotFoundModal(slug) {
    const modal = document.getElementById('modal-dpw-not-found');
    const nameEl = document.getElementById('dpw-not-found-name');
    const listEl = document.getElementById('dpw-active-list');
    const actionsEl = document.getElementById('dpw-modal-actions');

    if (nameEl) nameEl.textContent = `"${String(slug || '').toUpperCase()}"`;

    const activeTenants = getAllActiveTenants();
    if (listEl) {
      listEl.innerHTML = activeTenants.map(t => `
        <div class="flex items-center gap-2 text-primary font-bold">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span>
          <span>Wilayah Aktif: ${escapeHtml(t.name)} (?dpw=${escapeHtml(t.slug)})</span>
        </div>
      `).join('');
    }
    if (actionsEl) {
      actionsEl.innerHTML = activeTenants.map(t => `
        <button type="button" data-action="switch-tenant-close" data-tenant-slug="${escapeHtml(t.slug)}"
          class="w-full min-h-[44px] py-2.5 ${t.code === 'DPP_PUSAT' ? 'bg-[#9A3412] hover:bg-[#7C2D12]' : 'bg-[#1B1712] hover:bg-[#312B23]'} text-[#FAF6EC] border-[1.5px] border-[#1B1712] font-bold text-xs">
          Buka ${escapeHtml(t.name)}
        </button>
      `).join('');
    }

    openModal(modal);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(() => {
        showToast(successMsg || 'Berhasil disalin.');
      }).catch(() => {
        fallbackCopy(text, successMsg);
      });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(successMsg || 'Berhasil disalin.');
    } catch (e) {
      showToast('Silakan salin kode secara manual.', 'warning');
    }
  }

  function clearToast() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    const toast = document.getElementById('public-toast');
    if (!toast) return;
    toast.classList.add('-translate-y-4', 'opacity-0', 'pointer-events-none');
  }

  function showToast(message, type = 'success') {
    const toast = document.getElementById('public-toast');
    if (!toast) return;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }

    let borderStripe = 'border-l-[#E4572E]';
    if (type === 'error') borderStripe = 'border-l-[#B3261E]';
    else if (type === 'warning') borderStripe = 'border-l-[#A67C52]';
    else if (type === 'info') borderStripe = 'border-l-[#6FA8C9]';

    toast.textContent = message;
    toast.className = `fixed top-24 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-50 px-4 py-3 bg-[#1B1712] text-[#FAF6EC] border-[1.5px] border-[#1B1712] border-l-4 ${borderStripe} shadow-float text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all transform duration-200`;
    toast.classList.remove('-translate-y-4', 'opacity-0', 'pointer-events-none');
    toastTimer = setTimeout(() => {
      clearToast();
    }, 4000);
  }

  function quickVerifyFromHero(event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    const input = document.getElementById('hero-quick-verify-input');
    const token = input ? String(input.value || '').trim() : '';
    if (!token) {
      showToast('Masukkan Nomor Surat atau NIA KTA terlebih dahulu.', 'warning');
      if (input) input.focus();
      return;
    }
    window.location.hash = `#/verifikasi?token=${encodeURIComponent(token)}`;
  }

  return {
    init,
    quickVerifyFromHero,
    isDemoMode,
    getSharedDb,
    reloadServerData,
    retrySection,
    sha256Hex,
    hashConsultToken,
    maskNik,
    createMonogramAvatar,
    showToast,
    clearToast,
    showDpwNotFoundModal,
    switchTenantManually,
    focusGeoTenant,
    getPublicConfig,
    applyPublicConfigVisibility,
    loadMoreWarta,
    loadMoreAgenda,
    openWartaModalBySlug,
    setGeoMapLayer,
    zoomGeoMap,
    fitAllGeoMarkers,
    onGeoTileLoaded,
    submitRegistration,
    copyWartaShareUrl,
    openAgendaRsvpModal,
    submitAgendaRsvp,
    openQrisConfirmModal,
    switchQrisTab,
    confirmQrisDonation,
    toggleVerifSamplePanel,
    fillVerifSample,
    verifySuratByInput,
    verifyKtaByInput,
    verifyKwitansiByInput,
    verifySyahadatByInput,
    submitConsultation,
    checkConsultationAnswer,
    submitAdvokasiCrisis,
    closeAllModals
  };
})();

if (typeof window !== 'undefined') {
  window.PublicApp = PublicApp;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    PublicApp.init();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      PublicApp.init();
    });
  }
}
