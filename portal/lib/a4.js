/**
 * SIAP APII Enterprise v3.2.0 - A4 Document Builder, Composer & Watermark Library
 * Feeds A4 preview from server/adapted records and State.getTenantSettings.
 * Never generates nomor_surat or SHA-256 hash locally in server mode.
 */
const A4Lib = (() => {
  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function escapeHtml(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeAssetUrl(rawUrl, fallback = './logo_apii.png') {
    const clean = String(rawUrl === undefined || rawUrl === null ? '' : rawUrl).trim();
    if (!clean) return fallback;
    if (/^\.{1,2}\/[A-Za-z0-9_.\-\/]+$/.test(clean) || /^\/[A-Za-z0-9_.\-\/]+$/.test(clean)) {
      return clean;
    }
    if (/^https:\/\/[^\s"'<>]+$/i.test(clean) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/[^\s"'<>]+$/i.test(clean)) {
      return clean;
    }
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(clean)) {
      return clean.replace(/\s+/g, '');
    }
    return fallback;
  }

  function sanitizeHexColor(val, fallback = '#065f46') {
    const clean = String(val || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean : fallback;
  }

  function sanitizeCssFontSize(val, fallback = '12pt') {
    const clean = String(val || '').trim();
    return /^\d{1,2}(?:\.\d+)?(?:pt|px)$/.test(clean) ? clean : fallback;
  }

  function sanitizeCssLineHeight(val, fallback = '1.25') {
    const clean = String(val || '').trim();
    return /^\d(?:\.\d+)?$/.test(clean) ? clean : fallback;
  }

  function fmtTanggal(d) {
    if (typeof window !== 'undefined' && window.App && window.App.util && typeof window.App.util.formatTanggal === 'function') {
      return window.App.util.formatTanggal(d);
    }
    const date = d instanceof Date ? d : new Date();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}-${month}-${date.getFullYear()}`;
  }

  function fmtWaktu(d) {
    if (typeof window !== 'undefined' && window.App && window.App.util && typeof window.App.util.formatWaktu === 'function') {
      return window.App.util.formatWaktu(d);
    }
    const date = d instanceof Date ? d : new Date();
    return `${fmtTanggal(date)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
  }

  function normalizeIncomingRecord(data) {
    if (!data || typeof data !== 'object') return {};
    if (typeof SuratModule !== 'undefined' && typeof SuratModule.fromServer === 'function' && (data.wilayah_id !== undefined || data.nomor_surat !== undefined || data.konten_json !== undefined)) {
      return SuratModule.fromServer(data);
    }
    return data;
  }

  function renderWatermarkOverlay(elId, isApproved = false, docStatus = 'DRAFT') {
    const container = document.getElementById(elId);
    if (!container) return;
    container.setAttribute('data-approved', isApproved ? 'true' : 'false');
    if (!isApproved) {
      const st = String(docStatus || 'DRAFT').toUpperCase();
      const draftLabel = (st === 'REJECTED' || st === 'DRAFT_REVISI')
        ? 'DRAF - PERLU REVISI'
        : 'DRAF - MENUNGGU PENGESAHAN';
      container.style.opacity = '0.12';
      container.style.pointerEvents = 'none';
      container.innerHTML = Array.from({ length: 4 }, () =>
        `<div class="watermark-diagonal-line text-slate-700">${escapeHtml(draftLabel)} &bull; ${escapeHtml(draftLabel)}</div>`
      ).join('');
      return;
    }
    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const actor = user ? `${user.fullName || 'PENGURUS'} - ${user.id || user.username || 'ID'}` : 'RESMI APII';
    const stamp = fmtWaktu(new Date());
    const text = `${actor} - ${stamp} - DISAHKAN APII`;
    const safeText = escapeHtml(text);
    container.style.opacity = '';
    container.style.pointerEvents = 'none';
    container.innerHTML = Array.from({ length: 6 }, () =>
      `<div class="watermark-diagonal-line">${safeText} &bull; ${safeText}</div>`
    ).join('');
  }

  function buildA4DocumentHtml(rawData = {}, tenantScope = 'DPP_PUSAT', overrideSettings = null) {
    const data = normalizeIncomingRecord(rawData);
    const db = (typeof State !== 'undefined' && typeof State.getDb === 'function') ? State.getDb() : {};
    const scope = tenantScope || data?.tenantId || data?.wilayahId || (db.settings && db.settings.activeSettingsScope) || 'DPP_PUSAT';
    let cfg = Object.assign({}, (typeof State !== 'undefined' && typeof State.getTenantSettings === 'function' ? State.getTenantSettings(scope) : null) || {});
    if (overrideSettings && typeof overrideSettings === 'object') {
      cfg = Object.assign(cfg, overrideSettings);
    }

    const wilayahList = Array.isArray(db.wilayah) ? db.wilayah : ((typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.TENANTS)) ? CONFIG.TENANTS : []);
    const wilayahMeta = wilayahList.find(w => w.code === scope || w.id === scope);
    const hasTenantSpecific = Boolean(db.settings && db.settings.tenants && db.settings.tenants[scope]);

    // Font typography classes & styles
    const fontClass = cfg.fontFamily === 'arial' ? 'font-arial' :
                      cfg.fontFamily === 'calibri' ? 'font-calibri' :
                      cfg.fontFamily === 'amiri' ? 'font-amiri' : 'font-times';
    const fontSizeStyle = `font-size: ${sanitizeCssFontSize(cfg.fontSize, '12pt')};`;
    const lineSpacingStyle = `line-height: ${sanitizeCssLineHeight(cfg.lineSpacing, '1.25')};`;

    // Logo settings
    const logoUrl = escapeHtml(sanitizeAssetUrl(cfg.logoUrl, './logo_apii.png'));
    const logoSecondaryUrl = escapeHtml(sanitizeAssetUrl(cfg.logoSecondaryUrl, './logo_apii.png'));
    const logoSize = Math.min(120, Math.max(40, Number(cfg.logoSize) || 76));
    const logoLayout = cfg.logoLayout || 'left';

    // KOP texts
    const kopBaris1 = escapeHtml(cfg.kopBaris1 || 'YAYASAN APOLOGET ISLAM INDONESIA (APII)');
    const defaultBaris2 = scope === 'DPP_PUSAT'
      ? 'DEWAN PENGURUS PUSAT'
      : `DEWAN PENGURUS WILAYAH (${String(wilayahMeta?.name || scope).toUpperCase()})`;
    const kopBaris2 = escapeHtml((hasTenantSpecific || scope === 'DPP_PUSAT') ? (cfg.kopBaris2 || defaultBaris2) : defaultBaris2);
    const kopBaris3 = escapeHtml(cfg.kopBaris3 || 'DEWAN PIMPINAN PUSAT (NASIONAL)');
    const kopAlamat = escapeHtml((hasTenantSpecific || scope === 'DPP_PUSAT') ? (cfg.kopAlamat || 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450') : (wilayahMeta?.address || cfg.kopAlamat || 'Sekretariat DPW APII'));
    const kopTelepon = escapeHtml(cfg.kopTelepon || wilayahMeta?.phone || '+62 813-5857-5678');
    const kopEmail = escapeHtml(cfg.kopEmail || 'sekretariat@apologetislamindonesia.org');
    const kopWebsite = cfg.kopWebsite ? ` | Web: ${escapeHtml(cfg.kopWebsite)}` : '';

    // KOP Divider
    let dividerHtml = '';
    switch (cfg.kopDivider) {
      case 'single_emerald':
        dividerHtml = '<div class="border-b-[3px] border-[#1B1712] pb-1 mb-4"></div>';
        break;
      case 'classic_gold':
        dividerHtml = '<div class="border-b-2 border-[#C49A6C] pb-1 mb-0.5"></div><div class="h-1 bg-[#9A3412] mb-4"></div>';
        break;
      case 'thick_simple':
        dividerHtml = '<div class="border-b-4 border-black pb-1 mb-4"></div>';
        break;
      case 'double_black':
      default:
        dividerHtml = '<div class="border-b-2 border-black pb-1 mb-0.5"></div><div class="h-0.5 bg-black mb-4"></div>';
        break;
    }

    // Header KOP Layout HTML
    let headerKopHtml = '';
    if (logoLayout === 'center') {
      headerKopHtml = `
        <div class="a4-kop-row flex flex-col items-center text-center pb-2">
          <div class="a4-kop-logo mb-2 shrink-0">
            <img src="${logoUrl}" alt="Logo APII" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
          <div class="a4-kop-text w-full">
            <h3 id="a4-kop-title" class="a4-kop-title-dept font-extrabold text-base tracking-wide uppercase leading-tight">${kopBaris2}</h3>
            <h2 class="a4-kop-title-org font-extrabold text-xl tracking-tight text-[#1B1712] uppercase leading-tight">${kopBaris1}</h2>
            <p class="text-[10px] font-bold mt-0.5">${kopBaris3}</p>
            <p id="a4-kop-address" class="text-[9px] text-gray-700 leading-tight mt-1">${kopAlamat}</p>
            <p id="a4-kop-contact" class="text-[9px] text-gray-700 leading-tight">Telp/WA: ${kopTelepon} | Email: ${kopEmail}${kopWebsite}</p>
          </div>
        </div>
      `;
    } else if (logoLayout === 'dual') {
      headerKopHtml = `
        <div class="a4-kop-row a4-kop-dual flex items-center gap-4 pb-2">
          <div class="a4-kop-logo a4-kop-logo-left bg-white p-1 shrink-0">
            <img src="${logoUrl}" alt="Logo Kiri" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
          <div class="a4-kop-text flex-1 text-center">
            <h3 id="a4-kop-title" class="a4-kop-title-dept font-extrabold text-base tracking-wide uppercase leading-tight">${kopBaris2}</h3>
            <h2 class="a4-kop-title-org font-extrabold text-xl tracking-tight text-[#1B1712] uppercase leading-tight">${kopBaris1}</h2>
            <p class="text-[10px] font-bold mt-0.5">${kopBaris3}</p>
            <p id="a4-kop-address" class="text-[9px] text-gray-700 leading-tight mt-1">${kopAlamat}</p>
            <p id="a4-kop-contact" class="text-[9px] text-gray-700 leading-tight">Telp/WA: ${kopTelepon} | Email: ${kopEmail}${kopWebsite}</p>
          </div>
          <div class="a4-kop-logo a4-kop-logo-right bg-white p-1 shrink-0">
            <img src="${logoSecondaryUrl}" alt="Logo Kanan" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
        </div>
      `;
    } else if (logoLayout === 'right') {
      headerKopHtml = `
        <div class="a4-kop-row flex items-center gap-4 pb-2">
          <div class="a4-kop-text flex-1 text-center">
            <h3 id="a4-kop-title" class="a4-kop-title-dept font-extrabold text-base tracking-wide uppercase leading-tight">${kopBaris2}</h3>
            <h2 class="a4-kop-title-org font-extrabold text-xl tracking-tight text-[#1B1712] uppercase leading-tight">${kopBaris1}</h2>
            <p class="text-[10px] font-bold mt-0.5">${kopBaris3}</p>
            <p id="a4-kop-address" class="text-[9px] text-gray-700 leading-tight mt-1">${kopAlamat}</p>
            <p id="a4-kop-contact" class="text-[9px] text-gray-700 leading-tight">Telp/WA: ${kopTelepon} | Email: ${kopEmail}${kopWebsite}</p>
          </div>
          <div class="a4-kop-logo bg-white p-1 shrink-0">
            <img src="${logoUrl}" alt="Logo APII" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
        </div>
      `;
    } else {
      headerKopHtml = `
        <div class="a4-kop-row flex items-center gap-4 pb-2">
          <div class="a4-kop-logo bg-white p-1 rounded-lg shrink-0">
            <img src="${logoUrl}" alt="Logo APII" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
          <div class="a4-kop-text flex-1 text-center">
            <h3 id="a4-kop-title" class="a4-kop-title-dept font-extrabold text-base tracking-wide uppercase leading-tight">${kopBaris2}</h3>
            <h2 class="a4-kop-title-org font-extrabold text-xl tracking-tight text-emerald-950 uppercase leading-tight">${kopBaris1}</h2>
            <p class="text-[10px] font-bold mt-0.5">${kopBaris3}</p>
            <p id="a4-kop-address" class="text-[9px] text-gray-700 leading-tight mt-1">${kopAlamat}</p>
            <p id="a4-kop-contact" class="text-[9px] text-gray-700 leading-tight">Telp/WA: ${kopTelepon} | Email: ${kopEmail}${kopWebsite}</p>
          </div>
        </div>
      `;
    }

    // Tanggal & Tempat
    const kotaSurat = cfg.kotaSurat || wilayahMeta?.city || 'Jakarta Pusat';
    const rawMasehi = data?.tanggalMasehi || data?.tanggal || '';
    const tglMasehi = escapeHtml(
      rawMasehi
        ? (rawMasehi.includes(',') ? rawMasehi : `${kotaSurat}, ${rawMasehi} M`)
        : `${kotaSurat}, ${fmtTanggal()} M`
    );
    const hijriFallback = (typeof State !== 'undefined' && typeof State.getHijriDate === 'function') ? State.getHijriDate() : '';
    const tglHijriahVal = data?.tanggalHijriah || data?.tanggal_hijriah || hijriFallback;
    const tglHijriah = (cfg.showHijriDate !== false && tglHijriahVal)
      ? `<p id="a4-preview-tgl-hijriah" class="italic text-gray-600">${escapeHtml(tglHijriahVal)}</p>`
      : '';

    // Data fields
    const defaultNomor = isDemoMode() ? '001/SM-DPP-APII/XI/2026' : 'DRAFT / DITERBITKAN SERVER SAAT DISAHKAN';
    const nomorSurat = escapeHtml(data?.nomorSurat || data?.nomor_surat || defaultNomor);
    const lampiran = escapeHtml(String(data?.lampiran || '').trim() || '-');
    const perihal = escapeHtml(String(data?.perihal || '').trim() || '[Perihal belum diisi]');
    const tujuan = escapeHtml(String(data?.tujuan || '').trim() || '[Tujuan belum diisi]');
    const rawIsi = String(data?.isiSurat || data?.isi || data?.konten || '').trim() || '[Isi naskah surat belum diisi]';
    const isiFormatted = escapeHtml(rawIsi).replace(/\n/g, '<br/>');

    const rawHash = String(data?.hashSha256 || data?.hash_sha256 || '').trim();
    let hashDisplay;
    if (rawHash) {
      hashDisplay = rawHash.startsWith('SHA256:') ? rawHash : 'SHA256: ' + rawHash;
    } else if (typeof SuratModule !== 'undefined' && typeof SuratModule.getPreviewHash === 'function') {
      hashDisplay = SuratModule.getPreviewHash(data?.nomorSurat || defaultNomor, data?.perihal || '', rawIsi);
    } else {
      hashDisplay = 'Menunggu pengesahan Ketua (SHA-256 diterbitkan server)';
    }
    const hash = escapeHtml(hashDisplay);

    // Basmalah
    const bismillahHtml = (cfg.showBismillah !== false) ? `
      <div class="a4-bismillah text-center font-arabic text-xl my-4 text-emerald-950 select-none">
        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
      </div>
    ` : '';

    // Tanda Tangan & Stempel
    const isDual = cfg.modelTtd !== 'single';
    const ketuaNama = escapeHtml(cfg.ketuaNama || cfg.ketuaUmum || 'Ustadz Dio Pratama');
    const ketuaJabatan = escapeHtml(cfg.ketuaJabatan || (scope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW'));
    const ketuaNia = escapeHtml(cfg.ketuaNia || 'APII-PUSAT-2026-00001');

    const sekNama = escapeHtml(cfg.sekretarisNama || cfg.sekretarisJenderal || 'Ust. M. Ridwan, S.Pd.I.');
    const sekJabatan = escapeHtml(cfg.sekretarisJabatan || (scope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW'));
    const sekNia = escapeHtml(cfg.sekretarisNia || 'APII-PUSAT-2026-00002');

    // Visual TTD Ketua (Hanya aktif jika status === 'APPROVED')
    const docStatus = String(data?.status || 'DRAFT').toUpperCase();
    const isApprovedDoc = docStatus === 'APPROVED';
    const curUser = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function' ? Auth.getCurrentUser() : null) || {};
    const draftWmText = escapeHtml(
      (docStatus === 'REJECTED' || docStatus === 'DRAFT_REVISI')
        ? 'DRAF - PERLU REVISI'
        : 'DRAF - MENUNGGU PENGESAHAN'
    );
    const approvedWmText = escapeHtml(`${curUser.fullName || 'PENGURUS'} - ${curUser.id || curUser.username || 'ID'} - ${fmtWaktu()} - DISAHKAN APII`);
    const wmText = isApprovedDoc ? approvedWmText : draftWmText;
    const wmStyle = isApprovedDoc ? 'pointer-events: none;' : 'opacity: 0.12; pointer-events: none;';
    const watermarkHtml = `
      <div class="watermark-diagonal-overlay select-none" data-approved="${isApprovedDoc ? 'true' : 'false'}" style="${wmStyle}" aria-hidden="true">
        ${Array.from({ length: isApprovedDoc ? 6 : 4 }, () => `<div class="watermark-diagonal-line">${wmText} &bull; ${wmText}</div>`).join('')}
      </div>
    `;

    const renderTteQr = (payload, label) => {
      if (typeof window !== 'undefined' && window.QrLib && typeof window.QrLib.toSvg === 'function') {
        return `
          <div class="flex flex-col items-center gap-0.5">
            ${window.QrLib.toSvg(payload, { size: 44, fg: '#1B1712', bg: '#FFFFFF', quietZone: 1, ariaLabel: label })}
            <span class="text-[8px] font-mono text-[#1B1712] font-bold">${escapeHtml(label)}</span>
          </div>`;
      }
      return `
        <div class="flex flex-col items-center">
          <span class="material-symbols-outlined text-[32px] text-[#1B1712]">qr_code_2</span>
          <span class="text-[8px] font-mono text-[#1B1712] font-bold">${escapeHtml(label)}</span>
        </div>`;
    };

    let ttdKetuaVisual = '';
    if (!isApprovedDoc) {
      ttdKetuaVisual = '<span class="px-2.5 py-1 border border-dashed border-[#A67C52] text-[10px] text-[#4A3F32] font-semibold italic">Menunggu Pengesahan Ketua</span>';
    } else if (cfg.ketuaTtdMode === 'upload' && cfg.ketuaTtdUrl) {
      const h = Math.min(100, Math.max(32, Number(cfg.ketuaTtdSize) || 64));
      const safeKetuaTtd = sanitizeAssetUrl(cfg.ketuaTtdUrl, '');
      ttdKetuaVisual = safeKetuaTtd
        ? `<img src="${escapeHtml(safeKetuaTtd)}" alt="TTD Ketua" style="height: ${h}px; max-width: 170px;" class="a4-ttd-img object-contain mx-auto mix-blend-multiply select-none" />`
        : '<span class="text-[10px] text-[#1B1712] font-bold italic">[Tanda Tangan Elektronik]</span>';
    } else if (cfg.spesimenTtdType === 'qr_tte') {
      ttdKetuaVisual = renderTteQr(`TTE-KETUA|${data.nomorSurat || 'DRAFT'}|${scope}`, 'TTE KETUA RESMI');
    } else if (cfg.spesimenTtdType === 'kombinasi') {
      ttdKetuaVisual = `
        <div class="flex items-center justify-center gap-1">
          <span class="text-[10px] text-[#1B1712] font-bold italic font-serif">${escapeHtml((cfg.ketuaNama || cfg.ketuaUmum || 'Ustadz Dio Pratama').split(',')[0])}</span>
          <span class="material-symbols-outlined text-[18px] text-[#9A3412]">verified_user</span>
        </div>`;
    } else {
      ttdKetuaVisual = '<span class="text-[10px] text-[#1B1712] font-bold italic">[Tanda Tangan Elektronik]</span>';
    }

    // Visual TTD Sekretaris
    let ttdSekVisual = '';
    if (cfg.sekretarisTtdMode === 'upload' && cfg.sekretarisTtdUrl) {
      const h = Math.min(100, Math.max(32, Number(cfg.sekretarisTtdSize) || 64));
      const safeSekTtd = sanitizeAssetUrl(cfg.sekretarisTtdUrl, '');
      ttdSekVisual = safeSekTtd
        ? `<img src="${escapeHtml(safeSekTtd)}" alt="TTD Sekretaris" style="height: ${h}px; max-width: 170px;" class="a4-ttd-img object-contain mx-auto mix-blend-multiply select-none" />`
        : '<span class="text-[10px] text-[#1B1712] font-bold italic">[Paraf Digital]</span>';
    } else if (cfg.spesimenTtdType === 'qr_tte') {
      ttdSekVisual = renderTteQr(`TTE-SEKJEN|${data.nomorSurat || 'DRAFT'}|${scope}`, 'TTE SEKRETARIS');
    } else if (cfg.spesimenTtdType === 'kombinasi') {
      ttdSekVisual = `
        <div class="flex items-center justify-center gap-1">
          <span class="text-[10px] text-[#1B1712] font-bold italic font-serif">${escapeHtml((cfg.sekretarisNama || cfg.sekretarisJenderal || 'Sekretaris').split(',')[0])}</span>
          <span class="material-symbols-outlined text-[18px] text-[#9A3412]">verified</span>
        </div>`;
    } else {
      ttdSekVisual = '<span class="text-[10px] text-[#1B1712] font-bold italic">[Paraf Digital]</span>';
    }

    // Stempel Digital Basah (Hanya dirender saat APPROVED, diposisikan rapi di kiri blok TTD agar tidak menimpa nama Ketua / isi surat)
    let stempelHtml = '';
    if (isApprovedDoc && cfg.stempelAktif !== false) {
      const stempelColor = sanitizeHexColor(cfg.stempelWarna, '#9A3412');
      const rotasi = Math.min(45, Math.max(-45, cfg.stempelRotasi !== undefined ? (Number(cfg.stempelRotasi) || 0) : -12));
      const size = Math.min(92, Math.max(72, Number(cfg.stempelSize) || 92));
      const opacity = Math.min(1, Math.max(0.1, (cfg.stempelOpacity !== undefined ? (Number(cfg.stempelOpacity) || 85) : 85) / 100));
      const teksLuar = escapeHtml(cfg.stempelTeksLuar || 'YAYASAN APOLOGET ISLAM INDONESIA');
      const teksDalam = escapeHtml(cfg.stempelTeksDalam || (scope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : 'DEWAN PENGURUS WILAYAH'));

      let posStyle = '';
      if (cfg.stempelPosisi === 'center') {
        posStyle = `left: 50%; top: 50%; transform: translate(-50%, -50%) rotate(${rotasi}deg);`;
      } else if (cfg.stempelPosisi === 'beside') {
        posStyle = `left: -20px; top: 50%; transform: translateY(-50%) rotate(${rotasi}deg);`;
      } else if (cfg.stempelPosisi === 'custom') {
        const offX = cfg.stempelOffsetX !== undefined ? Number(cfg.stempelOffsetX) : 4;
        const safeLeft = Math.max(-20, Math.min(offX, 48));
        posStyle = `left: ${safeLeft}px; top: 50%; transform: translateY(-50%) rotate(${rotasi}deg);`;
      } else {
        posStyle = `left: 4px; top: 50%; transform: translateY(-50%) rotate(${rotasi}deg);`;
      }

      const safeStempelUrl = cfg.stempelMode === 'upload' && cfg.stempelUrl ? sanitizeAssetUrl(cfg.stempelUrl, '') : '';
      if (safeStempelUrl) {
        stempelHtml = `
          <div class="a4-stempel-wrap absolute pointer-events-none mix-blend-multiply flex items-center justify-center select-none z-0" style="--stamp-rot: ${rotasi}deg; width: ${size}px; height: ${size}px; opacity: ${opacity}; ${posStyle}">
            <img src="${escapeHtml(safeStempelUrl)}" alt="Stempel Basah Ormas" class="w-full h-full object-contain pointer-events-none" />
          </div>
        `;
      } else {
        stempelHtml = `
          <div class="a4-stempel-wrap absolute pointer-events-none mix-blend-multiply flex items-center justify-center select-none z-0" style="--stamp-rot: ${rotasi}deg; width: ${size}px; height: ${size}px; opacity: ${opacity}; ${posStyle}">
            <div class="a4-stempel-circle w-full h-full rounded-full border-4 border-dashed flex flex-col items-center justify-center p-1.5 text-center font-extrabold text-[8px] leading-tight" style="border-color: ${stempelColor}; color: ${stempelColor};">
              <span class="text-[7px] tracking-wider uppercase">${teksLuar}</span>
              <div class="a4-stempel-line w-12 h-[1px] my-1" style="background-color: ${stempelColor};"></div>
              <span class="text-[8px] font-black uppercase">${teksDalam}</span>
              <span class="text-[7px] mt-0.5 font-bold tracking-widest">DISAHKAN</span>
            </div>
          </div>
        `;
      }
    }

    let signatureSectionHtml = '';
    if (isDual) {
      signatureSectionHtml = `
        <div class="a4-sign-grid grid grid-cols-2 gap-4 text-xs mt-10 relative">
          <div class="a4-sign-card text-center">
            <p>${sekJabatan},</p>
            <div class="a4-sign-box h-24 flex items-center justify-center my-1">
              ${ttdSekVisual}
            </div>
            <p class="font-bold underline relative z-10">${sekNama}</p>
            <p class="text-[10px] text-gray-600 relative z-10">NIA: ${sekNia}</p>
          </div>

          <div class="a4-sign-card text-center relative">
            <p>${ketuaJabatan},</p>
            <div class="a4-sign-box a4-sign-box-wrap relative h-24 flex items-center justify-center my-1">
              ${stempelHtml}
              <div class="relative z-10 flex items-center justify-center">
                ${ttdKetuaVisual}
              </div>
            </div>
            <p class="font-bold underline relative z-10">${ketuaNama}</p>
            <p class="text-[10px] text-gray-600 relative z-10">NIA: ${ketuaNia}</p>
          </div>
        </div>
      `;
    } else {
      signatureSectionHtml = `
        <div class="a4-sign-single flex justify-end text-xs mt-10 relative">
          <div class="a4-sign-card w-64 text-center relative">
            <p>${ketuaJabatan},</p>
            <div class="a4-sign-box a4-sign-box-wrap relative h-24 flex items-center justify-center my-1">
              ${stempelHtml}
              <div class="relative z-10 flex items-center justify-center">
                ${ttdKetuaVisual}
              </div>
            </div>
            <p class="font-bold underline relative z-10">${ketuaNama}</p>
            <p class="text-[10px] text-gray-600 relative z-10">NIA: ${ketuaNia}</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="a4-doc-root ${fontClass} text-black relative" style="${fontSizeStyle} ${lineSpacingStyle}">
        ${watermarkHtml}
        <div class="relative z-10">
        ${headerKopHtml}
        ${dividerHtml}

        <!-- Tanggal Surat -->
        <div class="text-right text-xs mb-4">
          <p id="a4-preview-tgl-masehi">${tglMasehi}</p>
          ${tglHijriah}
        </div>

        <!-- Nomor & Perihal Block -->
        <table class="a4-meta-table w-full text-xs mb-4">
          <tr>
            <td class="w-20 font-bold">Nomor</td>
            <td class="w-4">:</td>
            <td id="a4-preview-nomor" class="font-mono font-bold text-emerald-900">${nomorSurat}</td>
          </tr>
          <tr>
            <td class="font-bold">Lampiran</td>
            <td>:</td>
            <td id="a4-preview-lampiran">${lampiran}</td>
          </tr>
          <tr>
            <td class="font-bold">Perihal</td>
            <td>:</td>
            <td id="a4-preview-perihal" class="font-bold">${perihal}</td>
          </tr>
        </table>

        <!-- Kepada Yth -->
        <div class="text-xs mb-4">
          <p>Kepada Yang Terhormat,</p>
          <p id="a4-preview-tujuan" class="font-bold">${tujuan}</p>
          <p>di Tempat</p>
        </div>

        <!-- Bismillah Arabic -->
        ${bismillahHtml}

        <!-- Isi Surat -->
        <div id="a4-preview-isi" class="text-xs text-justify leading-relaxed mb-6">
          ${isiFormatted}
        </div>

        <!-- TTD & Stempel Block -->
        ${signatureSectionHtml}

        <!-- Security Hash Footer -->
        <div class="a4-footer-hash mt-10 pt-3 border-t border-gray-300 flex items-center justify-between text-[9px] text-gray-500 gap-2 flex-wrap">
          <span>Dokumen resmi tercatat dalam arsip digital Yayasan APII.</span>
          <span id="a4-preview-hash" class="font-mono">${hash}</span>
        </div>
        </div>
      </div>
    `;
  }

  function syncPreview() {
    const inputPerihal = document.getElementById('composer-perihal');
    const inputTujuan = document.getElementById('composer-tujuan');
    const inputLampiran = document.getElementById('composer-lampiran');
    const inputIsi = document.getElementById('composer-isi');
    const selectKop = document.getElementById('composer-kop');
    const selectJenis = document.getElementById('composer-jenis');
    const composerNomorDisplay = document.getElementById('composer-nomor-display');

    const perihal = inputPerihal?.value?.trim() || '[Perihal belum diisi]';
    const tujuan = inputTujuan?.value?.trim() || '[Tujuan belum diisi]';
    const lampiran = inputLampiran?.value?.trim() || '-';
    const isi = inputIsi?.value?.trim() || '[Isi naskah surat belum diisi]';
    const kop = selectKop?.value || 'DPP';
    const jenis = selectJenis?.value || 'SM';

    const user = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
    const targetTenant = (kop === 'DPP') ? 'DPP_PUSAT' : (user?.tenantId || 'DPW_JABO');

    const suratWs = (typeof window !== 'undefined' && window.AppWorkspaces && window.AppWorkspaces.surat) ? window.AppWorkspaces.surat : null;
    const editingDoc = suratWs && typeof suratWs.getEditingSurat === 'function' ? suratWs.getEditingSurat() : null;

    let previewNomor;
    if (editingDoc && editingDoc.nomorSurat) {
      previewNomor = editingDoc.nomorSurat;
    } else if (typeof SuratModule !== 'undefined' && typeof SuratModule.getPreviewNomorSurat === 'function') {
      previewNomor = SuratModule.getPreviewNomorSurat(jenis, targetTenant);
    } else {
      previewNomor = 'DRAFT / DITERBITKAN SERVER SAAT DISAHKAN';
    }

    if (composerNomorDisplay) composerNomorDisplay.textContent = previewNomor;

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet) {
      const hijriVal = (typeof State !== 'undefined' && typeof State.getHijriDate === 'function') ? State.getHijriDate() : '';
      printableSheet.innerHTML = buildA4DocumentHtml({
        nomorSurat: previewNomor,
        perihal,
        tujuan,
        lampiran,
        isiSurat: isi,
        tanggalHijriah: hijriVal,
        status: editingDoc ? editingDoc.status : 'DRAFT',
        hashSha256: editingDoc ? (editingDoc.hashSha256 || '') : ''
      }, targetTenant);
    }
  }

  function setupA4Composer() {
    const inputPerihal = document.getElementById('composer-perihal');
    const inputTujuan = document.getElementById('composer-tujuan');
    const inputLampiran = document.getElementById('composer-lampiran');
    const inputIsi = document.getElementById('composer-isi');
    const selectKop = document.getElementById('composer-kop');
    const selectJenis = document.getElementById('composer-jenis');
    const selectTemplateQuick = document.getElementById('composer-template-quick');
    const btnSubmit = document.getElementById('btn-submit-surat');

    const templates = {
      SM_DIALOG: {
        jenis: 'SM',
        perihal: 'Surat Mandat Delegasi Dialog Teologi & Kristologi Nasional 2026',
        tujuan: 'Ust. Dani Ramadhan, M.Ag. (Kadiv Litbang APII)',
        lampiran: '1 Berkas Kerangka Acuan Kerja (TOR)',
        isi: 'Memberikan mandat penuh kepada nama yang tertera di atas untuk mewakili Dewan Pengurus Pusat Yayasan Apologet Islam Indonesia dalam forum Dialog Teologi dan Kristologi Komparatif Nasional 2026 yang diselenggarakan di Jakarta Islamic Centre.\n\nDemikian surat mandat ini diberikan agar dapat dilaksanakan dengan penuh amanah, tanggung jawab keilmuan, dan menjunjung tinggi AD/ART APII.'
      },
      SK_PANITIA: {
        jenis: 'SK',
        perihal: 'Surat Keputusan Penetapan Panitia Musyawarah Kerja Nasional APII 2026',
        tujuan: 'Seluruh Panitia Pelaksana Mukernas APII 2026',
        lampiran: '1 Lembar Susunan Kepanitiaan',
        isi: 'Menimbang perlunya kelancaran operasional konsolidasi dakwah apologetika nasional, memutuskan menetapkan susunan panitia pelaksana Mukernas APII 2026 sebagaimana terlampir dalam keputusan ini.\n\nKeputusan ini berlaku sejak tanggal ditetapkan hingga selesainya laporan pertanggungjawaban (LPJ) kegiatan.'
      },
      UND_SILATURAHMI: {
        jenis: 'UND',
        perihal: 'Undangan Silaturahmi Akbar dan Pembinaan Muallaf se-Jabodetabek',
        tujuan: 'Seluruh Pembina & Relawan Muallaf APII Jabodetabek',
        lampiran: 'Susunan Acara & Lokasi',
        isi: 'Mengharap kehadiran seluruh pembina, kader, dan relawan dakwah dalam rangka Silaturahmi Akbar dan Pembinaan Muallaf yang insya Allah akan dilaksanakan pada:\n\nHari/Tanggal: Ahad, 15 November 2026\nWaktu: Pukul 09.00 WIB s.d. Selesai\nTempat: Aula Masjid Al-Ikhlas APII Center\n\nMengingat pentingnya agenda ini demi penguatan akidah saudara kita, dimohon hadir tepat waktu.'
      },
      SE_RAMADHAN: {
        jenis: 'SE',
        perihal: 'Surat Edaran Panduan Syiar Dakwah & Kesiapsiagaan Tabayyun Ramadhan 1448 H',
        tujuan: 'Seluruh Pengurus Wilayah (DPW) dan Divisi Kerja APII',
        lampiran: 'Panduan Operasional Dakwah',
        isi: 'Dalam rangka menyambut bulan suci Ramadhan 1448 H, Dewan Pengurus Pusat Yayasan APII menginstruksikan seluruh jajaran pengurus wilayah untuk:\n1. Mengintensifkan kajian literasi kristologi komparatif berbasis akhlak karimah.\n2. Mengawal shelter pembinaan muallaf dan memastikan ketersediaan paket santunan.\n3. Memperkuat tim siber dalam merespons disinformasi teologi di media sosial secara tabayyun dan beradab.'
      },
      ST_ADVOKASI: {
        jenis: 'ST',
        perihal: 'Surat Tugas Pendampingan Hukum & Advokasi Keumatan LBH APII',
        tujuan: 'Adv. M. Rizqi, S.H. & Tim Advokasi Divisi Hukum APII',
        lampiran: '1 Berkas Kronologi Perkara',
        isi: 'Menugaskan secara resmi nama tertera di atas untuk memberikan bantuan konsultasi dan pendampingan hukum advokasi perlindungan hak kebebasan beragama bagi saudara muallaf binaan APII.\n\nSurat tugas ini berlaku efektif selama proses pendampingan berjalan hingga perkara terselesaikan secara berkepastian hukum.'
      },
      SR_REKOMENDASI: {
        jenis: 'SR',
        perihal: 'Surat Rekomendasi Pendaftaran Dai & Asatidz Binaan Tetap APII',
        tujuan: 'Badan Koordinasi Dakwah Islam (BKDI)',
        lampiran: '1 Berkas Portofolio Dakwah',
        isi: 'Dewan Pengurus Pusat Yayasan APII dengan ini memberikan rekomendasi kredibel kepada asatidz yang bersangkutan sebagai Dai Pembina Muallaf resmi binaan APII yang telah lulus sertifikasi kristologi dasar dan metodologi dialog damai.'
      }
    };

    if (selectTemplateQuick && !selectTemplateQuick._hasListener) {
      selectTemplateQuick.addEventListener('change', () => {
        const key = selectTemplateQuick.value;
        if (templates[key]) {
          const t = templates[key];
          if (selectJenis) selectJenis.value = t.jenis;
          if (inputPerihal) inputPerihal.value = t.perihal;
          if (inputTujuan) inputTujuan.value = t.tujuan;
          if (inputLampiran) inputLampiran.value = t.lampiran;
          if (inputIsi) inputIsi.value = t.isi;
          syncPreview();
          App.showToast('Template naskah dinas berhasil diterapkan.');
        }
      });
      selectTemplateQuick._hasListener = true;
    }

    [inputPerihal, inputTujuan, inputLampiran, inputIsi].forEach((el) => {
      if (el && !el._hasA4Listener) {
        el.addEventListener('input', syncPreview);
        el.addEventListener('change', syncPreview);
        el._hasA4Listener = true;
      }
    });
    [selectKop, selectJenis].forEach((el) => {
      if (el && !el._hasA4Listener) {
        el.addEventListener('change', syncPreview);
        el.addEventListener('input', syncPreview);
        el._hasA4Listener = true;
      }
    });

    if (btnSubmit && !btnSubmit._hasListener) {
      btnSubmit.addEventListener('click', () => {
        App.submitSuratComposer();
      });
      btnSubmit._hasListener = true;
    }

    if (typeof Auth !== 'undefined' && typeof Auth.isAuthenticated === 'function' && Auth.isAuthenticated()) {
      syncPreview();
    }
  }

  return {
    buildA4DocumentHtml,
    setupA4Composer,
    syncPreview,
    renderWatermarkOverlay
  };
})();

if (typeof window !== 'undefined') {
  window.A4Lib = A4Lib;
}
