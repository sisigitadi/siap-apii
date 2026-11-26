/**
 * SIAP APII Enterprise - A4 Document Builder, Composer & Watermark Library
 * Pure move extraction from portal/app.js (Phase A)
 */
const A4Lib = (() => {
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

  function renderWatermarkOverlay(elId, isApproved = false) {
    const container = document.getElementById(elId);
    if (!container) return;
    container.setAttribute('data-approved', isApproved ? 'true' : 'false');
    const user = Auth.getCurrentUser();
    if (!user) return;
    const stamp = fmtWaktu(new Date());
    const text = `${user.fullName || 'PENGURUS'} - ${user.id || user.username || 'ID'} - ${stamp} - RAHASIA APII`;
    container.innerHTML = Array.from({ length: 6 }, () =>
      `<div class="watermark-diagonal-line">${text} &bull; ${text}</div>`
    ).join('');
  }

  function buildA4DocumentHtml(data = {}, tenantScope = 'DPP_PUSAT', overrideSettings = null) {
    const db = State.getDb();
    const scope = tenantScope || data?.tenantId || (db.settings && db.settings.activeSettingsScope) || 'DPP_PUSAT';
    let cfg = Object.assign({}, State.getTenantSettings(scope) || {});
    if (overrideSettings && typeof overrideSettings === 'object') {
      cfg = Object.assign(cfg, overrideSettings);
    }

    // Font typography classes & styles
    const fontClass = cfg.fontFamily === 'arial' ? 'font-arial' :
                      cfg.fontFamily === 'calibri' ? 'font-calibri' :
                      cfg.fontFamily === 'amiri' ? 'font-amiri' : 'font-times';
    const fontSizeStyle = cfg.fontSize ? `font-size: ${cfg.fontSize};` : 'font-size: 12pt;';
    const lineSpacingStyle = cfg.lineSpacing ? `line-height: ${cfg.lineSpacing};` : 'line-height: 1.25;';

    // Logo settings
    const logoUrl = cfg.logoUrl || './logo_apii.png';
    const logoSecondaryUrl = cfg.logoSecondaryUrl || './logo_apii.png';
    const logoSize = Number(cfg.logoSize) || 76;
    const logoLayout = cfg.logoLayout || 'left';

    // KOP texts
    const kopBaris1 = cfg.kopBaris1 || 'YAYASAN APOLOGET ISLAM INDONESIA (APII)';
    const kopBaris2 = cfg.kopBaris2 || (scope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : 'DEWAN PENGURUS WILAYAH');
    const kopBaris3 = cfg.kopBaris3 || 'SK KEMENKUMHAM RI NO. AHU-0014970.AH.01.04.TAHUN 2023';
    const kopAlamat = cfg.kopAlamat || 'Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450';
    const kopTelepon = cfg.kopTelepon || '+62 813-5857-5678';
    const kopEmail = cfg.kopEmail || 'sekretariat@apologetislamindonesia.or.id';
    const kopWebsite = cfg.kopWebsite ? ` | Web: ${cfg.kopWebsite}` : '';

    // KOP Divider
    let dividerHtml = '';
    switch (cfg.kopDivider) {
      case 'single_emerald':
        dividerHtml = '<div class="border-b-[3px] border-emerald-800 pb-1 mb-4"></div>';
        break;
      case 'classic_gold':
        dividerHtml = '<div class="border-b-2 border-amber-600 pb-1 mb-0.5"></div><div class="h-1 bg-amber-700 mb-4"></div>';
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
            <h2 class="a4-kop-title-org font-extrabold text-xl tracking-tight text-emerald-950 uppercase leading-tight">${kopBaris1}</h2>
            <p class="text-[10px] font-bold mt-0.5">${kopBaris3}</p>
            <p id="a4-kop-address" class="text-[9px] text-gray-700 leading-tight mt-1">${kopAlamat}</p>
            <p id="a4-kop-contact" class="text-[9px] text-gray-700 leading-tight">Telp/WA: ${kopTelepon} | Email: ${kopEmail}${kopWebsite}</p>
          </div>
        </div>
      `;
    } else if (logoLayout === 'dual') {
      headerKopHtml = `
        <div class="a4-kop-row a4-kop-dual flex items-center gap-4 pb-2">
          <div class="a4-kop-logo a4-kop-logo-left bg-white p-1 rounded-lg shrink-0">
            <img src="${logoUrl}" alt="Logo Kiri" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
          <div class="a4-kop-text flex-1 text-center">
            <h3 id="a4-kop-title" class="a4-kop-title-dept font-extrabold text-base tracking-wide uppercase leading-tight">${kopBaris2}</h3>
            <h2 class="a4-kop-title-org font-extrabold text-xl tracking-tight text-emerald-950 uppercase leading-tight">${kopBaris1}</h2>
            <p class="text-[10px] font-bold mt-0.5">${kopBaris3}</p>
            <p id="a4-kop-address" class="text-[9px] text-gray-700 leading-tight mt-1">${kopAlamat}</p>
            <p id="a4-kop-contact" class="text-[9px] text-gray-700 leading-tight">Telp/WA: ${kopTelepon} | Email: ${kopEmail}${kopWebsite}</p>
          </div>
          <div class="a4-kop-logo a4-kop-logo-right bg-white p-1 rounded-lg shrink-0">
            <img src="${logoSecondaryUrl}" alt="Logo Kanan" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
        </div>
      `;
    } else if (logoLayout === 'right') {
      headerKopHtml = `
        <div class="a4-kop-row flex items-center gap-4 pb-2">
          <div class="a4-kop-text flex-1 text-center">
            <h3 id="a4-kop-title" class="a4-kop-title-dept font-extrabold text-base tracking-wide uppercase leading-tight">${kopBaris2}</h3>
            <h2 class="a4-kop-title-org font-extrabold text-xl tracking-tight text-emerald-950 uppercase leading-tight">${kopBaris1}</h2>
            <p class="text-[10px] font-bold mt-0.5">${kopBaris3}</p>
            <p id="a4-kop-address" class="text-[9px] text-gray-700 leading-tight mt-1">${kopAlamat}</p>
            <p id="a4-kop-contact" class="text-[9px] text-gray-700 leading-tight">Telp/WA: ${kopTelepon} | Email: ${kopEmail}${kopWebsite}</p>
          </div>
          <div class="a4-kop-logo bg-white p-1 rounded-lg shrink-0">
            <img src="${logoUrl}" alt="Logo APII" style="width: ${logoSize}px; height: ${logoSize}px;" class="object-contain"/>
          </div>
        </div>
      `;
    } else {
      // Default 'left'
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
    const kotaSurat = cfg.kotaSurat || 'Jakarta';
    const tglMasehi = data?.tanggalMasehi || `${kotaSurat}, ${fmtTanggal()} M`;
    const tglHijriah = (cfg.showHijriDate !== false)
      ? `<p id="a4-preview-tgl-hijriah" class="italic text-gray-600">${data?.tanggalHijriah || State.getHijriDate()}</p>`
      : '';

    // Data fields
    const nomorSurat = data?.nomorSurat || '001/SM-DPP-APII/XI/2026';
    const lampiran = data?.lampiran || '-';
    const perihal = data?.perihal || 'Naskah Surat Dinas Resmi';
    const tujuan = data?.tujuan || 'Yth. Seluruh Jajaran Pengurus APII';
    const rawIsi = data?.isiSurat || data?.isi || 'Dengan memohon rahmat dan ridho Allah Subhanahu wa Ta’ala, bersama surat ini kami sampaikan arahan serta instruksi dinas demi tertib administrasi dakwah berkeadaban.';
    const isiFormatted = rawIsi.replace(/\n/g, '<br/>');
    const hashRaw = data?.hashSha256 || ('SHA256: ' + State.computeSha256(nomorSurat + perihal + rawIsi).substring(0, 24) + '...');
    const hash = hashRaw.startsWith('SHA256:') ? hashRaw : 'SHA256: ' + hashRaw;

    // Basmalah
    const bismillahHtml = (cfg.showBismillah !== false) ? `
      <div class="a4-bismillah text-center font-arabic text-xl my-4 text-emerald-950 select-none">
        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
      </div>
    ` : '';

    // Tanda Tangan & Stempel
    const isDual = cfg.modelTtd !== 'single';
    const ketuaNama = cfg.ketuaNama || cfg.ketuaUmum || 'Ust. H. Ahmad Fauzi, Lc., M.A.';
    const ketuaJabatan = cfg.ketuaJabatan || (scope === 'DPP_PUSAT' ? 'Ketua Umum DPP' : 'Ketua DPW');
    const ketuaNia = cfg.ketuaNia || 'APII-PUSAT-2026-00001';

    const sekNama = cfg.sekretarisNama || cfg.sekretarisJenderal || 'Ust. M. Ridwan, S.Pd.I.';
    const sekJabatan = cfg.sekretarisJabatan || (scope === 'DPP_PUSAT' ? 'Sekretaris Umum DPP' : 'Sekretaris DPW');
    const sekNia = cfg.sekretarisNia || 'APII-PUSAT-2026-00002';

    // Visual TTD Ketua (Upload File Gambar vs Spesimen Digital)
    const isApprovedDoc = data?.status === 'APPROVED';
    const curUser = Auth.getCurrentUser() || {};
    const wmText = `${curUser.fullName || 'PENGURUS'} - ${curUser.id || curUser.username || 'ID'} - ${fmtWaktu()} - RAHASIA APII`;
    const watermarkHtml = `
      <div class="watermark-diagonal-overlay" data-approved="${isApprovedDoc ? 'true' : 'false'}" aria-hidden="true">
        ${Array.from({ length: 6 }, () => `<div class="watermark-diagonal-line">${wmText} &bull; ${wmText}</div>`).join('')}
      </div>
    `;
    let ttdKetuaVisual = '';
    if (cfg.ketuaTtdMode === 'upload' && cfg.ketuaTtdUrl) {
      const h = Number(cfg.ketuaTtdSize) || 64;
      ttdKetuaVisual = `<img src="${cfg.ketuaTtdUrl}" alt="TTD Ketua" style="height: ${h}px; max-width: 170px;" class="a4-ttd-img object-contain mx-auto mix-blend-multiply select-none" />`;
    } else if (cfg.spesimenTtdType === 'qr_tte') {
      ttdKetuaVisual = `
        <div class="flex flex-col items-center">
          <span class="material-symbols-outlined text-[32px] text-emerald-800">qr_code_2</span>
          <span class="text-[8px] font-mono text-emerald-900 font-bold">TTE KETUA RESMI</span>
        </div>`;
    } else if (cfg.spesimenTtdType === 'kombinasi') {
      ttdKetuaVisual = `
        <div class="flex items-center justify-center gap-1">
          <span class="text-[10px] text-emerald-800 font-bold italic font-serif">${ketuaNama.split(',')[0]}</span>
          <span class="material-symbols-outlined text-[18px] text-emerald-700">verified_user</span>
        </div>`;
    } else {
      ttdKetuaVisual = '<span class="text-[10px] text-emerald-800 font-bold italic">[Tanda Tangan Elektronik]</span>';
    }

    // Visual TTD Sekretaris (Upload File Gambar vs Spesimen Digital)
    let ttdSekVisual = '';
    if (cfg.sekretarisTtdMode === 'upload' && cfg.sekretarisTtdUrl) {
      const h = Number(cfg.sekretarisTtdSize) || 64;
      ttdSekVisual = `<img src="${cfg.sekretarisTtdUrl}" alt="TTD Sekretaris" style="height: ${h}px; max-width: 170px;" class="a4-ttd-img object-contain mx-auto mix-blend-multiply select-none" />`;
    } else if (cfg.spesimenTtdType === 'qr_tte') {
      ttdSekVisual = `
        <div class="flex flex-col items-center">
          <span class="material-symbols-outlined text-[32px] text-emerald-800">qr_code_2</span>
          <span class="text-[8px] font-mono text-emerald-900 font-bold">TTE SEKRETARIS</span>
        </div>`;
    } else if (cfg.spesimenTtdType === 'kombinasi') {
      ttdSekVisual = `
        <div class="flex items-center justify-center gap-1">
          <span class="text-[10px] text-emerald-800 font-bold italic font-serif">${sekNama.split(',')[0]}</span>
          <span class="material-symbols-outlined text-[18px] text-emerald-700">verified</span>
        </div>`;
    } else {
      ttdSekVisual = '<span class="text-[10px] text-emerald-800 font-bold italic">[Paraf Digital]</span>';
    }

    // Stempel Digital Basah (Upload File Gambar vs Vektor APII)
    let stempelHtml = '';
    if (cfg.stempelAktif !== false) {
      const stempelColor = cfg.stempelWarna || '#065f46';
      const rotasi = cfg.stempelRotasi !== undefined ? Number(cfg.stempelRotasi) : -12;
      const size = Number(cfg.stempelSize) || 112;
      const opacity = (cfg.stempelOpacity !== undefined ? Number(cfg.stempelOpacity) : 85) / 100;
      const teksLuar = cfg.stempelTeksLuar || 'YAYASAN APOLOGET ISLAM INDONESIA';
      const teksDalam = cfg.stempelTeksDalam || (scope === 'DPP_PUSAT' ? 'DEWAN PENGURUS PUSAT' : 'DEWAN PENGURUS WILAYAH');

      let posStyle = '';
      if (cfg.stempelPosisi === 'center') {
        posStyle = `left: 50%; top: 50%; transform: translate(-50%, -50%) rotate(${rotasi}deg);`;
      } else if (cfg.stempelPosisi === 'beside') {
        posStyle = `left: -70px; top: 0px; transform: rotate(${rotasi}deg);`;
      } else {
        // 'overlap_left' or 'custom'
        const offX = cfg.stempelOffsetX !== undefined ? Number(cfg.stempelOffsetX) : -24;
        const offY = cfg.stempelOffsetY !== undefined ? Number(cfg.stempelOffsetY) : 8;
        posStyle = `left: ${offX}px; top: ${offY}px; transform: rotate(${rotasi}deg);`;
      }

      if (cfg.stempelMode === 'upload' && cfg.stempelUrl) {
        stempelHtml = `
          <div class="a4-stempel-wrap absolute pointer-events-none mix-blend-multiply flex items-center justify-center select-none" style="--stamp-rot: ${rotasi}deg; width: ${size}px; height: ${size}px; opacity: ${opacity}; ${posStyle}">
            <img src="${cfg.stempelUrl}" alt="Stempel Basah Ormas" class="w-full h-full object-contain pointer-events-none" />
          </div>
        `;
      } else {
        stempelHtml = `
          <div class="a4-stempel-wrap absolute pointer-events-none mix-blend-multiply flex items-center justify-center select-none" style="--stamp-rot: ${rotasi}deg; width: ${size}px; height: ${size}px; opacity: ${opacity}; ${posStyle}">
            <div class="a4-stempel-circle w-full h-full rounded-full border-4 border-dashed flex flex-col items-center justify-center p-2 text-center font-extrabold text-[9px] leading-tight" style="border-color: ${stempelColor}; color: ${stempelColor};">
              <span class="text-[8px] tracking-wider uppercase">${teksLuar}</span>
              <div class="a4-stempel-line w-16 h-[1px] my-1" style="background-color: ${stempelColor};"></div>
              <span class="text-[9px] font-black uppercase">${teksDalam}</span>
              <span class="text-[7px] mt-0.5 font-bold tracking-widest">★ DISAHKAN ★</span>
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
            <div class="a4-sign-box h-20 flex items-center justify-center">
              ${ttdSekVisual}
            </div>
            <p class="font-bold underline">${sekNama}</p>
            <p class="text-[10px] text-gray-600">NIA: ${sekNia}</p>
          </div>

          <div class="a4-sign-card text-center relative">
            <p>${ketuaJabatan},</p>
            ${stempelHtml}
            <div class="a4-sign-box h-20 flex items-center justify-center">
              ${ttdKetuaVisual}
            </div>
            <p class="font-bold underline">${ketuaNama}</p>
            <p class="text-[10px] text-gray-600">NIA: ${ketuaNia}</p>
          </div>
        </div>
      `;
    } else {
      // Single Signature
      signatureSectionHtml = `
        <div class="a4-sign-single flex justify-end text-xs mt-10 relative">
          <div class="a4-sign-card w-64 text-center relative">
            <p>${ketuaJabatan},</p>
            ${stempelHtml}
            <div class="a4-sign-box h-20 flex items-center justify-center">
              ${ttdKetuaVisual}
            </div>
            <p class="font-bold underline">${ketuaNama}</p>
            <p class="text-[10px] text-gray-600">NIA: ${ketuaNia}</p>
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
        <div class="a4-footer-hash mt-10 pt-3 border-t border-gray-300 flex items-center justify-between text-[9px] text-gray-500">
          <span>Keaslian naskah dapat dicek di: <strong>siap.apologetislamindonesia.or.id/verifikasi</strong></span>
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

    const perihal = inputPerihal?.value || 'Surat Mandat Delegasi Dialog Teologi';
    const tujuan = inputTujuan?.value || 'Ust. Dani Ramadhan, M.Ag.';
    const lampiran = inputLampiran?.value || '1 Berkas TOR';
    const isi = inputIsi?.value || 'Memberikan mandat penuh kepada nama tertera di atas untuk mewakili Dewan Pengurus Pusat Yayasan Apologet Islam Indonesia dalam forum Dialog Teologi dan Kristologi Komparatif Nasional 2026 di Jakarta Islamic Centre.';
    const kop = selectKop?.value || 'DPP';
    const jenis = selectJenis?.value || 'SM';

    const user = Auth.getCurrentUser();
    const targetTenant = (kop === 'DPP') ? 'DPP_PUSAT' : (user?.tenantId || 'DPW_JABO');
    const nomorGen = State.generateNextNomorSurat(jenis, targetTenant);
    if (composerNomorDisplay) composerNomorDisplay.textContent = nomorGen;

    const printableSheet = document.getElementById('printable-a4-sheet');
    if (printableSheet) {
      printableSheet.innerHTML = buildA4DocumentHtml({
        nomorSurat: nomorGen,
        perihal: perihal,
        tujuan: tujuan,
        lampiran: lampiran,
        isiSurat: isi,
        tanggalHijriah: State.getHijriDate(),
        hashSha256: State.computeSha256(nomorGen + perihal + isi)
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
          App.showToast('Template naskah dinas berhasil diterapkan!');
        }
      });
      selectTemplateQuick._hasListener = true;
    }

    inputPerihal?.addEventListener('input', syncPreview);
    inputTujuan?.addEventListener('input', syncPreview);
    inputLampiran?.addEventListener('input', syncPreview);
    inputIsi?.addEventListener('input', syncPreview);
    selectKop?.addEventListener('change', syncPreview);
    selectJenis?.addEventListener('change', syncPreview);

    if (btnSubmit && !btnSubmit._hasListener) {
      btnSubmit.addEventListener('click', () => {
        App.submitSuratComposer();
      });
      btnSubmit._hasListener = true;
    }

    if (Auth.isAuthenticated()) {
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
