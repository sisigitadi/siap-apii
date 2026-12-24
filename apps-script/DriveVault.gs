/**
 * SIAP APII v3.3.0 Enterprise - DriveVault.gs
 * Manajemen Struktur Google Drive Vault 3-Tingkat Terisolasi, Validasi Upload Base64 & Pemantauan Kuota
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var VAULT_CATEGORIES = [
  '01_SURAT_KELUAR',
  '02_SURAT_MASUK',
  '03_BUKTI_KAS',
  '04_LPJ_DIVISI',
  '05_BERKAS_KTA',
  '06_ASSET_CMS',
  '07_ADVOKASI_HUKUM',
  '08_MUALLAF_CARE',
  '09_ASET_LOGISTIK',
  '10_RISALAH_RAPAT'
];

// Kategori sensitif wajib PRIVATE (UU PDP)
var PRIVATE_VAULT_CATEGORIES = [
  '02_SURAT_MASUK',
  '03_BUKTI_KAS',
  '04_LPJ_DIVISI',
  '05_BERKAS_KTA',
  '07_ADVOKASI_HUKUM',
  '08_MUALLAF_CARE',
  '10_RISALAH_RAPAT'
];

var ALLOWED_UPLOAD_MIMES = [
  'image/webp',
  'image/jpeg',
  'image/png',
  'application/pdf'
];

function getRootVaultFolder_() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('APII_ROOT_VAULT_ID');

  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      Logger.log('Folder ID lama tidak valid, membuat folder root baru...');
    }
  }

  return withScriptLock_(function() {
    var existingId = props.getProperty('APII_ROOT_VAULT_ID');
    if (existingId) {
      try {
        return DriveApp.getFolderById(existingId);
      } catch (e2) {}
    }
    var root = DriveApp.createFolder('VAULT_SIAP_APII_OFFICIAL');
    props.setProperty('APII_ROOT_VAULT_ID', root.getId());
    return root;
  }, 5000);
}

function getTenantFolder_(wilayahId) {
  var root = getRootVaultFolder_();
  var folderName = wilayahId || 'DPP_PUSAT';

  var folders = root.getFoldersByName(folderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return withScriptLock_(function() {
    var recheck = root.getFoldersByName(folderName);
    if (recheck.hasNext()) return recheck.next();
    return root.createFolder(folderName);
  }, 5000);
}

function getCategoryFolder_(wilayahId, categoryName) {
  var tenantFolder = getTenantFolder_(wilayahId);
  var folders = tenantFolder.getFoldersByName(categoryName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return withScriptLock_(function() {
    var recheck = tenantFolder.getFoldersByName(categoryName);
    if (recheck.hasNext()) return recheck.next();
    return tenantFolder.createFolder(categoryName);
  }, 5000);
}

function normalizeUploadMime_(mimeType, base64Data) {
  var raw = String(base64Data || '').trim();
  var dataUriMatch = raw.match(/^data:([^;]+);base64,/i);
  var inferred = dataUriMatch ? String(dataUriMatch[1]).trim().toLowerCase() : '';
  var declared = String(mimeType || '').trim().toLowerCase();
  var chosen = declared || inferred;
  if (chosen === 'image/jpg') chosen = 'image/jpeg';
  if (inferred && declared && inferred !== chosen && !(inferred === 'image/jpg' && chosen === 'image/jpeg')) {
    return { conflict: true, mime: chosen };
  }
  return { conflict: false, mime: chosen };
}

function sanitizeFileName_(rawName, fallbackName) {
  var cleaned = String(rawName || '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[/\\:*?"<>|]/g, '_')
    .replace(/\.{2,}/g, '.')
    .trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallbackName || 'dokumen';
  }
  return cleaned.length > 180 ? cleaned.substring(0, 180) : cleaned;
}

function verifyMagicBytes_(decodedBytes, mimeType) {
  if (!decodedBytes || decodedBytes.length < 4) return false;
  function u(idx) {
    var v = decodedBytes[idx];
    return v < 0 ? v + 256 : v;
  }
  if (mimeType === 'application/pdf') {
    return u(0) === 0x25 && u(1) === 0x50 && u(2) === 0x44 && u(3) === 0x46 && (decodedBytes.length >= 5 ? u(4) === 0x2D : true);
  }
  if (mimeType === 'image/jpeg') {
    return u(0) === 0xFF && u(1) === 0xD8 && u(2) === 0xFF;
  }
  if (mimeType === 'image/png') {
    return decodedBytes.length >= 8 &&
      u(0) === 0x89 && u(1) === 0x50 && u(2) === 0x4E && u(3) === 0x47 &&
      u(4) === 0x0D && u(5) === 0x0A && u(6) === 0x1A && u(7) === 0x0A;
  }
  if (mimeType === 'image/webp') {
    return decodedBytes.length >= 12 &&
      u(0) === 0x52 && u(1) === 0x49 && u(2) === 0x46 && u(3) === 0x46 &&
      u(8) === 0x57 && u(9) === 0x45 && u(10) === 0x42 && u(11) === 0x50;
  }
  return false;
}

function validateAndDecodeUpload_(base64Data, mimeType, fileName, options) {
  var opts = options || {};
  var raw = String(base64Data || '').trim();
  if (!raw) {
    return apiErr_('VALIDATION', 'Data berkas base64 wajib disertakan.');
  }

  var mimeCheck = normalizeUploadMime_(mimeType, raw);
  if (mimeCheck.conflict) {
    return apiErr_('VALIDATION', 'Tipe MIME deklarasi tidak sesuai dengan isi data URI berkas.');
  }
  var mime = mimeCheck.mime;
  if (ALLOWED_UPLOAD_MIMES.indexOf(mime) === -1) {
    return apiErr_('VALIDATION', 'Tipe berkas "' + (mime || 'kosong') + '" tidak diizinkan. Hanya image/webp, image/jpeg, image/png, dan application/pdf yang diterima.');
  }

  var cleanBase64 = raw.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return apiErr_('VALIDATION', 'Format string base64 berkas tidak valid.');
  }

  var decoded = Utilities.base64Decode(cleanBase64);
  if (!decoded || decoded.length === 0) {
    return apiErr_('VALIDATION', 'Isi berkas kosong.');
  }
  if (!verifyMagicBytes_(decoded, mime)) {
    return apiErr_('VALIDATION', 'Signature biner berkas (magic bytes) tidak cocok dengan tipe MIME "' + mime + '".');
  }

  var byteSize = decoded.length;
  var lowerName = String(fileName || '').toLowerCase();
  var isKtp = Boolean(opts.isKtp) || (opts.category === '05_BERKAS_KTA' && lowerName.indexOf('ktp') !== -1);

  if (mime === 'application/pdf') {
    if (isKtp) {
      return apiErr_('VALIDATION', 'Berkas KTP wajib berupa gambar (WebP/JPEG/PNG), bukan PDF.');
    }
    if (byteSize > 5 * 1024 * 1024) {
      return apiErr_('VALIDATION', 'Ukuran berkas PDF melebihi batas maksimal 5 MB (' + byteSize + ' bytes).');
    }
  } else if (isKtp) {
    if (byteSize >= 200 * 1024) {
      return apiErr_('VALIDATION', 'Ukuran foto KTP harus kurang dari 200 KB (' + byteSize + ' bytes). Silakan kompres gambar terlebih dahulu.');
    }
  } else {
    if (byteSize >= 500 * 1024) {
      return apiErr_('VALIDATION', 'Ukuran foto harus kurang dari 500 KB (' + byteSize + ' bytes). Silakan kompres gambar terlebih dahulu.');
    }
  }

  return {
    ok: true,
    decoded: decoded,
    mimeType: mime,
    size: byteSize
  };
}

var DRIVE_VAULT_LIMIT_BYTES = 15 * 1024 * 1024 * 1024;
var DRIVE_VAULT_LIMIT_MB = 15360;
var DRIVE_VAULT_LIMIT_GB = 15;

function saveBase64FileToVault(wilayahId, categoryName, fileName, base64Data, mimeType, forcePrivate, uploadedBy) {
  try {
    if (VAULT_CATEGORIES.indexOf(categoryName) === -1) {
      return apiErr_('VALIDATION', 'Kategori Drive Vault "' + categoryName + '" tidak valid.');
    }
    var targetWilayah = wilayahId || 'DPP_PUSAT';
    var folder = getCategoryFolder_(targetWilayah, categoryName);
    var safeFileName = sanitizeFileName_(fileName, 'dokumen-' + new Date().getTime());
    var cleanBase64 = String(base64Data || '').replace(/^data:[^;]+;base64,/i, '');
    var decoded = Utilities.base64Decode(cleanBase64);
    var blob = Utilities.newBlob(decoded, mimeType || 'application/octet-stream', safeFileName);

    var file = folder.createFile(blob);
    var isPrivate = Boolean(forcePrivate) || PRIVATE_VAULT_CATEGORIES.indexOf(categoryName) !== -1;

    if (isPrivate) {
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    } else {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }

    var accessStr = isPrivate ? 'PRIVATE' : 'ANYONE_WITH_LINK';
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    var uploader = uploadedBy || 'SYSTEM';
    var fileSize = Number(file.getSize()) || decoded.length;
    var resolvedMime = file.getMimeType() || mimeType || 'application/octet-stream';

    try {
      dbInsert('Sheet_Vault_Files', [
        'VLT-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().substring(0, 6).toUpperCase(),
        file.getId(),
        targetWilayah,
        categoryName,
        file.getName(),
        resolvedMime,
        fileSize,
        accessStr,
        file.getUrl(),
        uploader,
        nowStr
      ]);
    } catch (sheetErr) {
      Logger.log('Sheet_Vault_Files sync warning: ' + sheetErr.message);
    }

    return {
      ok: true,
      fileId: file.getId(),
      name: file.getName(),
      category: categoryName,
      folder: categoryName,
      mimeType: resolvedMime,
      size: fileSize,
      sizeBytes: fileSize,
      access: accessStr,
      url: file.getUrl(),
      downloadUrl: file.getDownloadUrl(),
      uploadedBy: uploader,
      uploadedAt: nowStr
    };
  } catch (err) {
    Logger.log('saveBase64FileToVault Error: ' + err.message);
    return apiErr_('VALIDATION', err.message);
  }
}

function extractDriveFileId_(idOrUrl) {
  var raw = String(idOrUrl || '').trim();
  if (!raw) return '';
  if (raw.indexOf('vault://') === 0) return raw.substring(8);
  var mLocal = raw.match(/\/local-drive\/(?:file|download)\/([^/?#]+)/);
  if (mLocal) return mLocal[1];
  var mGoogle = raw.match(/\/file\/d\/([^/?#]+)/);
  if (mGoogle) return mGoogle[1];
  var mQuery = raw.match(/[?&]id=([^&]+)/);
  if (mQuery) return mQuery[1];
  return raw;
}

function resolveDriveFileContext_(file) {
  var category = '';
  var wilayahId = '';
  var inVault = false;
  try {
    var rootVault = getRootVaultFolder_();
    var rootId = rootVault ? rootVault.getId() : '';
    if (typeof file.getParents === 'function') {
      var parents = file.getParents();
      if (parents && parents.hasNext()) {
        var catFolder = parents.next();
        category = catFolder.getName();
        if (typeof catFolder.getParents === 'function') {
          var grandParents = catFolder.getParents();
          if (grandParents && grandParents.hasNext()) {
            var tenantFolder = grandParents.next();
            wilayahId = tenantFolder.getName();
            if (typeof tenantFolder.getParents === 'function') {
              var vaultParents = tenantFolder.getParents();
              while (vaultParents && vaultParents.hasNext()) {
                var vp = vaultParents.next();
                if (rootId && vp.getId() === rootId) {
                  inVault = true;
                  break;
                }
              }
            }
          }
        }
      }
    }
  } catch (e) {
    Logger.log('resolveDriveFileContext_ warning: ' + e.message);
  }
  return { category: category, wilayah_id: wilayahId, in_vault: inVault };
}

function getVaultMetadataByFileId_() {
  var map = {};
  try {
    var rows = dbFind('Sheet_Vault_Files', null);
    for (var i = 0; i < rows.length; i++) {
      var fid = String(rows[i][COL_VAULT_FILES.FILE_ID] || '').trim();
      if (fid) {
        map[fid] = {
          uploaded_by: rows[i][COL_VAULT_FILES.UPLOADED_BY] || '',
          uploaded_at: rows[i][COL_VAULT_FILES.UPLOADED_AT] || ''
        };
      }
    }
  } catch (e) {
    Logger.log('getVaultMetadataByFileId_ error: ' + e.message);
  }
  return map;
}

function resolveDriveTenantIds_(wilayahId) {
  if (wilayahId && wilayahId !== 'ALL') {
    return [wilayahId];
  }
  var ids = ['DPP_PUSAT'];
  try {
    var wRows = dbFind('Sheet_Wilayah', null);
    for (var i = 0; i < wRows.length; i++) {
      var id = String(wRows[i][COL_WILAYAH.ID] || '').trim();
      if (id && ids.indexOf(id) === -1) ids.push(id);
    }
  } catch (e) {
    Logger.log('resolveDriveTenantIds_ error: ' + e.message);
  }
  return ids;
}

function computeDriveVaultState_(wilayahId, filterCategory, session) {
  var tenantIds = resolveDriveTenantIds_(wilayahId);
  var metaMap = getVaultMetadataByFileId_();
  var allFiles = [];
  var folderStats = {};
  for (var c = 0; c < VAULT_CATEGORIES.length; c++) {
    folderStats[VAULT_CATEGORIES[c]] = { folder: VAULT_CATEGORIES[c], category: VAULT_CATEGORIES[c], file_count: 0, used_bytes: 0 };
  }

  var totalBytes = 0;
  var seenFileIds = {};

  for (var t = 0; t < tenantIds.length; t++) {
    var wId = tenantIds[t];
    for (var i = 0; i < VAULT_CATEGORIES.length; i++) {
      var cat = VAULT_CATEGORIES[i];
      try {
        var folder = getCategoryFolder_(wId, cat);
        var iter = folder.getFiles();
        while (iter.hasNext()) {
          var f = iter.next();
          if (typeof f.isTrashed === 'function' && f.isTrashed()) continue;
          var fid = f.getId();
          if (seenFileIds[fid]) continue;
          seenFileIds[fid] = true;

          var isPrivate = PRIVATE_VAULT_CATEGORIES.indexOf(cat) !== -1;
          var sizeBytes = Number(f.getSize()) || 0;
          var sheetMeta = metaMap[fid] || {};
          var dateCreatedStr = Utilities.formatDate(f.getDateCreated(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
          var uploadedAt = sheetMeta.uploaded_at || dateCreatedStr;
          var uploadedBy = sheetMeta.uploaded_by || 'Sistem / Pengurus';

          var fileItem = {
            id: fid,
            file_id: fid,
            wilayah_id: wId,
            name: f.getName(),
            category: cat,
            folder: cat,
            mime_type: f.getMimeType(),
            size: sizeBytes,
            size_bytes: sizeBytes,
            uploaded_by: uploadedBy,
            uploaded_at: uploadedAt,
            created_at: uploadedAt,
            url: f.getUrl(),
            access: isPrivate ? 'PRIVATE' : 'ANYONE_WITH_LINK'
          };
          if (!session || isVaultFileMetadataAccessible_(fileItem, session)) {
            totalBytes += sizeBytes;
            folderStats[cat].file_count++;
            folderStats[cat].used_bytes += sizeBytes;
            allFiles.push(fileItem);
          }
        }
      } catch (e) {
        Logger.log('computeDriveVaultState_ category error [' + wId + '/' + cat + ']: ' + e.message);
      }
    }
  }

  var folders = VAULT_CATEGORIES.map(function(catName) {
    return folderStats[catName];
  });
  var folderCounts = {};
  for (var k = 0; k < folders.length; k++) {
    folderCounts[folders[k].folder] = folders[k].file_count;
  }

  var filteredFiles = filterCategory
    ? allFiles.filter(function(item) { return item.folder === filterCategory; })
    : allFiles;

  var usedMb = Number((totalBytes / (1024 * 1024)).toFixed(4));
  var usedGb = Number((totalBytes / (1024 * 1024 * 1024)).toFixed(6));
  var pct = Math.min(100, Number(((totalBytes / DRIVE_VAULT_LIMIT_BYTES) * 100).toFixed(2)));

  var quota = {
    used_bytes: totalBytes,
    used_mb: usedMb,
    used_gb: usedGb,
    limit_bytes: DRIVE_VAULT_LIMIT_BYTES,
    limit_mb: DRIVE_VAULT_LIMIT_MB,
    limit_gb: DRIVE_VAULT_LIMIT_GB,
    pct: pct,
    total_files: allFiles.length,
    recycle_bin_retention_days: 30
  };

  return {
    wilayah_id: wilayahId || 'DPP_PUSAT',
    categories: VAULT_CATEGORIES.slice(),
    folders: folders,
    folder_counts: folderCounts,
    quota: quota,
    files: filteredFiles
  };
}

function handleListDriveFiles_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;

  var category = payload && payload.category ? String(payload.category) : '';
  if (category && VAULT_CATEGORIES.indexOf(category) === -1) {
    return apiErr_('VALIDATION', 'Kategori folder Drive Vault tidak dikenali.');
  }

  var state = computeDriveVaultState_(wilayahId, category, session);
  return apiOk_({
    wilayah_id: state.wilayah_id,
    categories: state.categories,
    folders: state.folders,
    folder_counts: state.folder_counts,
    quota: state.quota,
    files: state.files
  });
}

function handleGetDriveVaultSummary_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilGuard = assertAuthorizedWilayah_(session, reqWilayah);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  var state = computeDriveVaultState_(wilayahId, '', session);

  return apiOk_({
    wilayah_id: state.wilayah_id,
    categories: state.categories,
    folders: state.folders,
    folder_counts: state.folder_counts,
    quota: state.quota,
    files: state.files,
    used_bytes: state.quota.used_bytes,
    used_mb: state.quota.used_mb,
    used_gb: state.quota.used_gb,
    limit_mb: state.quota.limit_mb,
    limit_gb: state.quota.limit_gb,
    pct: state.quota.pct,
    total_files: state.quota.total_files
  });
}

/**
 * Pustaka media CMS hanya menampilkan gambar publik milik wilayah yang dipilih.
 * Dokumen privat dan berkas pada folder Vault lain tidak pernah dikembalikan.
 */
function handleGetCmsMediaLibrary_(session, payload) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (!isSuperadmin && !isHumasEditor) {
    return apiErr_('FORBIDDEN_ROLE', 'Pustaka media situs hanya tersedia bagi Superadmin dan Ketua Divisi Humas.');
  }
  var requested = payload && payload.wilayah_id ? String(payload.wilayah_id) : String(session.wilayahId || 'DPP_PUSAT');
  if (requested.toUpperCase() === 'ALL') return apiErr_('VALIDATION', 'Pilih satu wilayah untuk membuka pustaka media.');
  var guard = assertAuthorizedWilayah_(session, requested);
  if (!guard.ok) return guard;
  var wilayahId = String(guard.wilayah_id || requested);
  var rows = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
  var settingRows = dbFind('Sheet_Settings', { wilayah_id: wilayahId }) || [];
  var moduleSettings = settingRows.filter(function(row) { return ['PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT'].indexOf(String(row[COL_SETTINGS.KEY] || '').toUpperCase()) !== -1; });
  var editorialRows = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }) || [];
  var files = [];
  for (var i = 0; i < rows.length && files.length < 200; i++) {
    var row = rows[i];
    var category = String(row[COL_VAULT_FILES.FOLDER] || '');
    var mime = String(row[COL_VAULT_FILES.MIME_TYPE] || '').toLowerCase();
    var access = String(row[COL_VAULT_FILES.ACCESS] || '').toUpperCase();
    var fileId = String(row[COL_VAULT_FILES.FILE_ID] || '').trim();
    if (category !== '06_ASSET_CMS' || access !== 'ANYONE_WITH_LINK' || !/^image\/(?:jpeg|png|webp)$/.test(mime) || !fileId) continue;
    var usages = [];
    moduleSettings.forEach(function(settingRow) {
      var layout = null;
      try { layout = JSON.parse(String(settingRow[COL_SETTINGS.VALUE] || '')); } catch (_e) { layout = null; }
      var settingKey = String(settingRow[COL_SETTINGS.KEY] || '').toUpperCase();
      if (settingKey.indexOf('PUBLIC_BRANDING') === 0 && String(settingRow[COL_SETTINGS.VALUE] || '').indexOf(fileId) !== -1) {
        usages.push({ type: settingKey === 'PUBLIC_BRANDING_DRAFT' ? 'draf branding' : 'branding' });
        return;
      }
      var modules = Array.isArray(layout) ? layout : (layout && Array.isArray(layout.modules) ? layout.modules : []);
      modules.forEach(function(module) {
        if (!module || typeof module !== 'object') return;
        var moduleId = String(module.id || 'modul');
        if (String(module.image_url || '').indexOf(fileId) !== -1) usages.push({ type: String(settingRow[COL_SETTINGS.KEY]).toUpperCase() === 'PUBLIC_MODULE_LAYOUT_DRAFT' ? 'draf modul' : 'modul aktif', module_id: moduleId });
        (Array.isArray(module.items) ? module.items : []).forEach(function(item, itemIndex) {
          if (item && [item.media_url, item.image_url].some(function(url) { return String(url || '').indexOf(fileId) !== -1; })) usages.push({ type: String(settingRow[COL_SETTINGS.KEY]).toUpperCase() === 'PUBLIC_MODULE_LAYOUT_DRAFT' ? 'draf modul' : 'modul aktif', module_id: moduleId, item_index: itemIndex + 1 });
        });
      });
    });
    editorialRows.forEach(function(editorial) {
      if (String(editorial[COL_EDITORIAL_HISTORY.KONTEN] || '').indexOf(fileId) !== -1) usages.push({ type: 'konten editorial', content_id: String(editorial[COL_EDITORIAL_HISTORY.ID] || ''), title: String(editorial[COL_EDITORIAL_HISTORY.JUDUL] || '') });
    });
    files.push({
      file_id: fileId,
      wilayah_id: wilayahId,
      name: String(row[COL_VAULT_FILES.NAME] || 'Media CMS'),
      mime_type: mime,
      size_bytes: Number(row[COL_VAULT_FILES.SIZE_BYTES]) || 0,
      uploaded_by: String(row[COL_VAULT_FILES.UPLOADED_BY] || ''),
      uploaded_at: String(row[COL_VAULT_FILES.UPLOADED_AT] || ''),
      url: 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fileId),
      usage_count: usages.length,
      usages: usages.slice(0, 40)
    });
  }
  files.sort(function(a, b) { return String(b.uploaded_at).localeCompare(String(a.uploaded_at)); });
  return apiOk_({ wilayah_id: wilayahId, files: files });
}

function publicReferenceIssueKey_(wilayahId, issueType, targetRef) {
  return sha256Hex_(String(wilayahId) + '|' + String(issueType) + '|' + String(targetRef)).substring(0, 64).toUpperCase();
}

function scanPublicReferenceHealth_(wilayahId) {
  var issues = [];
  var manualChecks = [];
  var seen = {};
  var knownRoutes = { '#/': true, '#/beranda': true, '#/tentang': true, '#/profil': true, '#/warta': true, '#/agenda': true, '#/infaq': true, '#/daftar': true, '#/konsultasi': true, '#/advokasi': true, '#/verifikasi': true, '#/kontak': true, '#/privasi': true };
  var vaultRows = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
  var vaultById = {};
  vaultRows.forEach(function(row) {
    if (String(row[COL_VAULT_FILES.FOLDER] || '') !== '06_ASSET_CMS') return;
    vaultById[String(row[COL_VAULT_FILES.FILE_ID] || '')] = row;
  });
  function addIssue(type, target, title, location, fix) {
    var cleanTarget = String(target || '').substring(0, 1000);
    var key = type + '|' + cleanTarget;
    if (seen[key]) return;
    seen[key] = true;
    issues.push({ issue_key: publicReferenceIssueKey_(wilayahId, type, cleanTarget), issue_type: type, target_ref: cleanTarget, title: String(title || '').substring(0, 200), location: String(location || '').substring(0, 240), fix_hint: String(fix || '').substring(0, 300) });
  }
  function inspectUrl(rawUrl, title, location) {
    var value = String(rawUrl || '').trim().replace(/[),.;]+$/, '');
    if (!value) return;
    if (/^#\//.test(value)) {
      var route = value.split('?')[0];
      if (!knownRoutes[route]) addIssue('BROKEN_INTERNAL_ROUTE', route, title || 'Rute internal tidak dikenal', location, 'Pilih rute yang tersedia di situs publik lalu periksa kembali.');
      return;
    }
    if (/^(?:javascript|data|vbscript):/i.test(value) || /^(?:https?:)?\/\//i.test(value) && !/^https:\/\//i.test(value)) {
      addIssue('UNSAFE_URL', value, title || 'URL tidak aman', location, 'Ganti dengan tautan HTTPS tepercaya atau rute internal situs.');
      return;
    }
    if (/^https:\/\//i.test(value)) {
      var driveMatch = value.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/i) || value.match(/[?&]id=([A-Za-z0-9_-]{10,})/i);
      if (driveMatch) {
        var fileId = driveMatch[1];
        var vault = vaultById[fileId];
        if (!vault) addIssue('MEDIA_REFERENCE_MISSING', value, title || 'Referensi aset tidak tercatat', location, 'Unggah ulang aset ke pustaka media tenant atau ganti URL dengan aset yang tersedia.');
        else if (String(vault[COL_VAULT_FILES.ACCESS] || '').toUpperCase() !== 'ANYONE_WITH_LINK') addIssue('MEDIA_NOT_PUBLIC', value, title || 'Aset tidak dapat dibaca publik', location, 'Pastikan akses aset publik sesuai kebijakan sebelum menerbitkan ulang.');
        else {
          try {
            if (!DriveApp.getFileById(fileId).getName()) throw new Error('empty file');
          } catch (_driveError) {
            addIssue('MEDIA_FILE_MISSING', value, title || 'Berkas Drive tidak ditemukan', location, 'Pulihkan berkas atau ganti dengan media yang tersedia di pustaka tenant.');
          }
        }
      } else {
        var host = value.match(/^https:\/\/([^/?#]+)/i);
        manualChecks.push({ url: value.substring(0, 1000), host: host ? host[1].toLowerCase() : '', title: String(title || '').substring(0, 200), location: String(location || '').substring(0, 240), reason: 'Tautan eksternal tidak diperiksa dari server; verifikasi tujuan dan pengalihannya secara manual.' });
      }
      return;
    }
    if (/^(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+(?:\?[A-Za-z0-9._~!$&'()*+,;=:@%/?-]*)?$/.test(value) && !/(^|\/)\.\.(?:\/|$)/.test(value)) {
      var localPath = value.replace(/^\//, '').split('?')[0];
      if (localPath && localPath.replace(/^\.\//, '') !== 'logo_apii.png') {
        // Tenant content can use local routes only; filesystem paths are not fetched by GAS.
        addIssue('LOCAL_ASSET_NEEDS_REVIEW', value, title || 'Aset lokal perlu diperiksa', location, 'Pastikan berkas ada pada paket publik dan tidak memakai path privat workspace.');
      }
    }
  }
  function inspectValue(value, title, location) {
    if (typeof value !== 'string' || !value) return;
    var urls = value.match(/https?:\/\/[^\s"'<>]+|#\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\?[^\s"'<>]*)?|(?:\.\/|\/)[A-Za-z0-9._~!$&'()*+,;=:@%/-]+/g) || [];
    var attributes = value.match(/(?:href|src)\s*=\s*["'][^"']+["']/gi) || [];
    attributes.forEach(function(attribute) {
      var match = attribute.match(/=["']([^"']+)["']/);
      if (match && /^(?:javascript|data|vbscript):/i.test(match[1])) urls.push(match[1]);
    });
    urls.forEach(function(url) { inspectUrl(url, title, location); });
  }

  var settingsRows = dbFind('Sheet_Settings', { wilayah_id: wilayahId }) || [];
  settingsRows.forEach(function(row) {
    var key = String(row[COL_SETTINGS.KEY] || '').toUpperCase();
    if (['PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT', 'PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT'].indexOf(key) === -1) return;
    var parsed = null;
    try { parsed = JSON.parse(String(row[COL_SETTINGS.VALUE] || '')); } catch (_e) { return; }
    inspectValue(String(row[COL_SETTINGS.VALUE] || ''), 'Media atau tautan identitas/modul', key);
    var modules = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.modules) ? parsed.modules : []);
    modules.forEach(function(module, index) {
      if (!module || typeof module !== 'object') return;
      inspectUrl(module.route, module.title || module.id || 'Rute modul', key + ' · modul ' + (module.id || index + 1));
      inspectValue(module.image_url, module.title || module.id || 'Gambar modul', key + ' · modul ' + (module.id || index + 1));
      (Array.isArray(module.items) ? module.items : []).forEach(function(item, itemIndex) {
        if (!item || typeof item !== 'object') return;
        inspectValue(item.media_url || item.image_url, item.title || 'Gambar item modul', key + ' · modul ' + (module.id || index + 1) + ' item ' + (itemIndex + 1));
      });
    });
  });
  (dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }) || []).forEach(function(row) {
    var title = String(row[COL_EDITORIAL_HISTORY.JUDUL] || 'Konten tanpa judul');
    var status = String(row[COL_EDITORIAL_HISTORY.STATUS] || 'PUBLISHED').toUpperCase();
    inspectValue(String(row[COL_EDITORIAL_HISTORY.KONTEN] || ''), title, 'Editorial ' + status + ' · ' + String(row[COL_EDITORIAL_HISTORY.ID] || ''));
  });
  return { issues: issues.slice(0, 200), manual_checks: manualChecks.slice(0, 100) };
}

function assertPublicHealthAccess_(session, requestedWilayah) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  var isHumas = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (String(session.role || '') !== 'superadmin' && !isHumas) return apiErr_('FORBIDDEN_ROLE', 'Audit tautan publik hanya tersedia bagi Superadmin dan Ketua Divisi Humas.');
  return assertAuthorizedWilayah_(session, requestedWilayah || session.wilayahId || 'DPP_PUSAT');
}

function handleAuditPublicReferences_(session, payload) {
  var requested = String(payload && payload.wilayah_id || session && session.wilayahId || 'DPP_PUSAT');
  var guard = assertPublicHealthAccess_(session, requested);
  if (!guard.ok) return guard;
  var wilayahId = String(guard.wilayah_id || requested);
  var scan = scanPublicReferenceHealth_(wilayahId);
  var tasks = dbFind('Sheet_PublicHealthTasks', { wilayah_id: wilayahId }) || [];
  var activeKeys = {};
  scan.issues.forEach(function(issue) { activeKeys[issue.issue_key] = true; });
  var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  tasks.forEach(function(task) {
    if (String(task[COL_PUBLIC_HEALTH_TASKS.STATUS] || '').toUpperCase() === 'RESOLVED') return;
    var update = { checked_at: now };
    if (!activeKeys[String(task[COL_PUBLIC_HEALTH_TASKS.ISSUE_KEY] || '')]) {
      update.status = 'RESOLVED';
      update.resolution_note = String(task[COL_PUBLIC_HEALTH_TASKS.RESOLUTION_NOTE] || '') || 'Referensi tidak lagi ditemukan saat pemeriksaan ulang.';
    }
    dbUpdate('Sheet_PublicHealthTasks', COL_PUBLIC_HEALTH_TASKS.ID, task[COL_PUBLIC_HEALTH_TASKS.ID], update);
  });
  var refreshedTasks = dbFind('Sheet_PublicHealthTasks', { wilayah_id: wilayahId }) || [];
  return apiOk_({ wilayah_id: wilayahId, checked_at: now, issues: scan.issues, manual_checks: scan.manual_checks, tasks: refreshedTasks.map(function(row) { return { id: row[COL_PUBLIC_HEALTH_TASKS.ID], issue_key: row[COL_PUBLIC_HEALTH_TASKS.ISSUE_KEY], issue_type: row[COL_PUBLIC_HEALTH_TASKS.ISSUE_TYPE], target_ref: row[COL_PUBLIC_HEALTH_TASKS.TARGET_REF], title: row[COL_PUBLIC_HEALTH_TASKS.TITLE], status: row[COL_PUBLIC_HEALTH_TASKS.STATUS], owner: row[COL_PUBLIC_HEALTH_TASKS.OWNER], checked_at: row[COL_PUBLIC_HEALTH_TASKS.CHECKED_AT], resolution_note: row[COL_PUBLIC_HEALTH_TASKS.RESOLUTION_NOTE] }; }) });
}

function handleSavePublicHealthTask_(session, payload) {
  payload = payload || {};
  var requested = String(payload.wilayah_id || session && session.wilayahId || 'DPP_PUSAT');
  var guard = assertPublicHealthAccess_(session, requested);
  if (!guard.ok) return guard;
  var wilayahId = String(guard.wilayah_id || requested);
  var issueKey = String(payload.issue_key || '').trim().toUpperCase();
  var issueType = String(payload.issue_type || '').trim().toUpperCase();
  var allowedTypes = ['BROKEN_INTERNAL_ROUTE', 'UNSAFE_URL', 'MEDIA_REFERENCE_MISSING', 'MEDIA_NOT_PUBLIC', 'MEDIA_FILE_MISSING', 'LOCAL_ASSET_NEEDS_REVIEW'];
  var targetRef = String(payload.target_ref || '').trim();
  var title = String(payload.title || '').replace(/[<>]/g, '').trim().substring(0, 200);
  var owner = String(payload.owner || '').trim();
  if (!/^[A-F0-9]{64}$/.test(issueKey) || allowedTypes.indexOf(issueType) === -1 || !targetRef || targetRef.length > 1000 || !title || !owner) return apiErr_('VALIDATION', 'Temuan, judul, dan pengurus penanggung jawab yang valid wajib dipilih.');
  var serverIssue = scanPublicReferenceHealth_(wilayahId).issues.filter(function(issue) { return issue.issue_key === issueKey; })[0];
  if (!serverIssue || serverIssue.issue_type !== issueType || serverIssue.target_ref !== targetRef) return apiErr_('VALIDATION', 'Temuan tidak lagi muncul pada audit tenant. Jalankan audit ulang sebelum membuat tugas.');
  var ownerRow = dbFindOne('Sheet_Users', { username: owner, wilayah_id: wilayahId });
  if (!ownerRow || !isTrueFlag_(ownerRow[COL_USERS.IS_ACTIVE])) return apiErr_('VALIDATION', 'Penanggung jawab harus pengurus aktif pada wilayah yang sama.');
  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_PublicHealthTasks', { issue_key: issueKey, wilayah_id: wilayahId });
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    if (existing && String(existing[COL_PUBLIC_HEALTH_TASKS.STATUS] || '').toUpperCase() !== 'RESOLVED') return apiErr_('DUPLICATE_TASK', 'Temuan ini sudah memiliki tugas tindak lanjut.');
    var id = existing ? existing[COL_PUBLIC_HEALTH_TASKS.ID] : ('PHT-' + Utilities.getUuid());
    var values = { issue_type: issueType, target_ref: targetRef, title: title, status: 'OPEN', owner: owner, updated_at: now, checked_at: now, resolution_note: '', updated_by: session.username };
    if (existing) dbUpdate('Sheet_PublicHealthTasks', COL_PUBLIC_HEALTH_TASKS.ID, id, values);
    else dbInsert('Sheet_PublicHealthTasks', [id, wilayahId, issueKey, issueType, targetRef, title, 'OPEN', owner, now, now, now, '', session.username]);
    logAudit(session.userId, wilayahId, existing ? 'REOPEN_PUBLIC_HEALTH_TASK' : 'CREATE_PUBLIC_HEALTH_TASK', 'PublicHealthTask', id, { issue_type: issueType, owner: owner });
    return apiOk_({ task: { id: id, wilayah_id: wilayahId, issue_key: issueKey, issue_type: issueType, target_ref: targetRef, title: title, status: 'OPEN', owner: owner }, message: 'Tugas kesehatan tautan publik ditetapkan kepada pengurus aktif wilayah.' });
  }, 10000);
}

function handleUpdatePublicHealthTask_(session, payload) {
  payload = payload || {};
  var taskId = String(payload.task_id || '').trim();
  var scopeGuard = assertPublicHealthAccess_(session, session && session.wilayahId || 'DPP_PUSAT');
  if (!scopeGuard.ok) return scopeGuard;
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var task = dbFindOne('Sheet_PublicHealthTasks', { id: taskId });
  if (!task || (!isSuperadmin && String(task[COL_PUBLIC_HEALTH_TASKS.WILAYAH_ID] || '') !== String(scopeGuard.wilayah_id || ''))) {
    return apiErr_('NOT_FOUND', 'Tugas pemeriksaan tautan publik tidak ditemukan.');
  }
  var status = String(payload.status || '').trim().toUpperCase();
  if (['OPEN', 'IN_PROGRESS'].indexOf(status) === -1) return apiErr_('VALIDATION', 'Status tugas hanya dapat diubah menjadi OPEN atau IN_PROGRESS. Tugas selesai ditetapkan melalui pemeriksaan ulang.');
  var owner = String(payload.owner || task[COL_PUBLIC_HEALTH_TASKS.OWNER] || '').trim();
  var ownerRow = dbFindOne('Sheet_Users', { username: owner, wilayah_id: task[COL_PUBLIC_HEALTH_TASKS.WILAYAH_ID] });
  if (!ownerRow || !isTrueFlag_(ownerRow[COL_USERS.IS_ACTIVE])) return apiErr_('VALIDATION', 'Penanggung jawab harus pengurus aktif pada wilayah yang sama.');
  return withScriptLock_(function() {
    var current = dbFindOne('Sheet_PublicHealthTasks', { id: taskId });
    if (!current) return apiErr_('NOT_FOUND', 'Tugas pemeriksaan tautan publik tidak ditemukan.');
    var now = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
    dbUpdate('Sheet_PublicHealthTasks', COL_PUBLIC_HEALTH_TASKS.ID, taskId, { status: status, owner: owner, updated_at: now, updated_by: session.username });
    logAudit(session.userId, task[COL_PUBLIC_HEALTH_TASKS.WILAYAH_ID], 'UPDATE_PUBLIC_HEALTH_TASK', 'PublicHealthTask', taskId, { status: status, owner: owner });
    return apiOk_({ task_id: taskId, status: status, owner: owner, message: 'Tugas diperbarui. Jalankan audit ulang setelah perbaikan untuk memastikan tautan pulih.' });
  }, 10000);
}

function getCmsTenantSettingDescriptor_(row) {
  var storedKey = String(row && row[COL_SETTINGS.KEY] || '');
  var rowWilayah = String(row && row[COL_SETTINGS.WILAYAH_ID] || 'DPP_PUSAT');
  var match = storedKey.match(/^TENANT:([^:]+):(.+)$/i);
  return {
    stored_key: storedKey,
    row_wilayah_id: rowWilayah,
    wilayah_id: match ? String(match[1]).toUpperCase() : rowWilayah,
    setting_key: match ? String(match[2]).toUpperCase() : storedKey.toUpperCase(),
    scope_mismatch: Boolean(match && String(match[1]).toUpperCase() !== rowWilayah.toUpperCase())
  };
}

function handleReplaceCmsMediaReferences_(session, payload) {
  if (!session || !session.valid) return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  var isSuperadmin = String(session.role || '') === 'superadmin';
  var isHumasEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (!isSuperadmin && !isHumasEditor) return apiErr_('FORBIDDEN_ROLE', 'Penggantian aset CMS hanya tersedia bagi Superadmin dan Ketua Divisi Humas.');
  var wilayahId = String(payload && payload.wilayah_id || session.wilayahId || 'DPP_PUSAT');
  var tenantGuard = assertAuthorizedWilayah_(session, wilayahId);
  if (!tenantGuard.ok) return tenantGuard;
  wilayahId = String(tenantGuard.wilayah_id || wilayahId);
  var sourceId = String(payload && payload.source_file_id || '').trim();
  var targetId = String(payload && payload.target_file_id || '').trim();
  if (!/^[A-Za-z0-9_-]{8,200}$/.test(sourceId) || !/^[A-Za-z0-9_-]{8,200}$/.test(targetId) || sourceId === targetId) return apiErr_('VALIDATION', 'Pilih dua aset CMS berbeda yang memiliki ID valid.');
  var assets = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
  function isPublicCmsAsset(row, id) {
    return String(row[COL_VAULT_FILES.FILE_ID] || '') === id && String(row[COL_VAULT_FILES.FOLDER] || '') === '06_ASSET_CMS' && String(row[COL_VAULT_FILES.ACCESS] || '').toUpperCase() === 'ANYONE_WITH_LINK' && /^image\/(?:jpeg|png|webp)$/i.test(String(row[COL_VAULT_FILES.MIME_TYPE] || ''));
  }
  if (!assets.some(function(row) { return isPublicCmsAsset(row, sourceId); }) || !assets.some(function(row) { return isPublicCmsAsset(row, targetId); })) return apiErr_('MEDIA_NOT_AVAILABLE', 'Aset sumber dan pengganti harus berupa gambar publik CMS dari wilayah yang sama.');
  var targetUrl = 'https://drive.google.com/uc?export=view&id=' + targetId;
  var sourcePattern = new RegExp('https://drive\\.google\\.com/(?:uc\\?export=view&id=|file/d/|open\\?id=)' + sourceId + '(?:/view)?', 'g');
  return withScriptLock_(function() {
    var changedSettings = 0, changedEditorial = 0;
    var settings = [];
    var tenantSettingRows = dbFind('Sheet_Settings', null) || [];
    for (var settingIndex = 0; settingIndex < tenantSettingRows.length; settingIndex++) {
      var settingRow = tenantSettingRows[settingIndex];
      var settingDescriptor = getCmsTenantSettingDescriptor_(settingRow);
      if (settingDescriptor.scope_mismatch && settingDescriptor.setting_key.indexOf('PUBLIC_') === 0 && String(settingRow[COL_SETTINGS.VALUE] || '').indexOf(sourceId) !== -1) return apiErr_('DATA_INTEGRITY', 'Cakupan kunci pengaturan publik yang memakai aset tidak cocok dengan tenant; penggantian dibatalkan.');
      if (settingDescriptor.wilayah_id === wilayahId && ['PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT'].indexOf(settingDescriptor.setting_key) !== -1) {
        settings.push({ row: settingRow, descriptor: settingDescriptor });
      }
    }
    var seenKeys = {};
    for (var i = 0; i < settings.length; i++) {
      var setting = settings[i];
      var key = setting.descriptor.setting_key;
      if (seenKeys[key]) return apiErr_('DATA_INTEGRITY', 'Pengaturan tata letak modul ganda ditemukan; penggantian dibatalkan tanpa perubahan.');
      seenKeys[key] = true;
      var raw = String(setting.row[COL_SETTINGS.VALUE] || '');
      if (raw.indexOf(sourceId) === -1) continue;
      var layout;
      try { layout = JSON.parse(raw); } catch (_e) { return apiErr_('DATA_INTEGRITY', 'Tata letak modul wilayah tidak dapat dibaca; penggantian dibatalkan tanpa perubahan.'); }
      if (!layout || typeof layout !== 'object') return apiErr_('DATA_INTEGRITY', 'Pengaturan media wilayah tidak sesuai skema; penggantian dibatalkan tanpa perubahan.');
      var replaceDeep = function(value) {
        if (typeof value === 'string') return value.replace(sourcePattern, targetUrl);
        if (Array.isArray(value)) return value.map(replaceDeep);
        if (value && typeof value === 'object') { Object.keys(value).forEach(function(childKey) { value[childKey] = replaceDeep(value[childKey]); }); }
        return value;
      };
      layout = replaceDeep(layout);
      dbUpdate('Sheet_Settings', { key: setting.descriptor.stored_key, wilayah_id: setting.descriptor.row_wilayah_id }, { value: JSON.stringify(layout), updated_by: session.username, updated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss') });
      changedSettings++;
    }
    var editorialRows = dbFind('Sheet_EditorialHistory', { wilayah_id: wilayahId }) || [];
    editorialRows.forEach(function(row) {
      var oldContent = String(row[COL_EDITORIAL_HISTORY.KONTEN] || '');
      if (oldContent.indexOf(sourceId) === -1) return;
      appendEditorialRevision_(row, session, 'Penggantian aset media CMS');
      dbUpdate('Sheet_EditorialHistory', COL_EDITORIAL_HISTORY.ID, row[COL_EDITORIAL_HISTORY.ID], {
        konten: oldContent.replace(sourcePattern, targetUrl),
        updated_at: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
      });
      changedEditorial++;
    });
    if (changedSettings || changedEditorial) logAudit(session.userId, wilayahId, 'REPLACE_CMS_MEDIA_REFERENCES', 'CmsMedia', sourceId, { target_file_id: targetId, setting_records: changedSettings, editorial_records: changedEditorial });
    return apiOk_({ wilayah_id: wilayahId, source_file_id: sourceId, target_file_id: targetId, changed_settings: changedSettings, changed_editorial: changedEditorial, message: (changedSettings + changedEditorial) ? 'Pemakaian aset pada modul dan konten editorial wilayah diganti.' : 'Tidak ada pemakaian aset aktif/draf di wilayah ini.' });
  }, 10000);
}

function handleRevokeCmsMediaPublicAccess_(session, payload) {
  var roleGuard = assertRouterRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;
  var wilayahId = String(payload && payload.wilayah_id || '').trim();
  var fileId = String(payload && payload.file_id || '').trim();
  if (!wilayahId || wilayahId.toUpperCase() === 'ALL' || !/^[A-Za-z0-9_-]{8,200}$/.test(fileId)) return apiErr_('VALIDATION', 'Satu wilayah dan ID aset CMS yang valid wajib dipilih.');
  var tenantGuard = assertAuthorizedWilayah_(session, wilayahId);
  if (!tenantGuard.ok) return tenantGuard;
  wilayahId = String(tenantGuard.wilayah_id || wilayahId);
  return withScriptLock_(function() {
    var refs = [];
    (dbFind('Sheet_Settings', null) || []).forEach(function(row) {
      var descriptor = getCmsTenantSettingDescriptor_(row);
      if (['PUBLIC_MODULE_LAYOUT', 'PUBLIC_MODULE_LAYOUT_DRAFT', 'PUBLIC_BRANDING', 'PUBLIC_BRANDING_DRAFT'].indexOf(descriptor.setting_key) !== -1 && String(row[COL_SETTINGS.VALUE] || '').indexOf(fileId) !== -1) refs.push({ type: descriptor.setting_key, wilayah_id: descriptor.wilayah_id, row_wilayah_id: descriptor.row_wilayah_id, scope_mismatch: descriptor.scope_mismatch });
    });
    (dbFind('Sheet_EditorialHistory', null) || []).forEach(function(row) {
      if (String(row[COL_EDITORIAL_HISTORY.KONTEN] || '').indexOf(fileId) !== -1) refs.push({ type: 'EDITORIAL', wilayah_id: row[COL_EDITORIAL_HISTORY.WILAYAH_ID] || 'DPP_PUSAT', content_id: row[COL_EDITORIAL_HISTORY.ID] });
    });
    if (refs.length) return apiErr_('MEDIA_IN_USE', 'Akses tidak dicabut karena aset masih dipakai. Ganti seluruh pemakaian terkontrol terlebih dahulu.', { usage_count: refs.length, usages: refs.slice(0, 40) });
    var rows = dbFind('Sheet_Vault_Files', { wilayah_id: wilayahId }) || [];
    var asset = rows.find(function(row) { return String(row[COL_VAULT_FILES.FILE_ID] || '') === fileId && String(row[COL_VAULT_FILES.FOLDER] || '') === '06_ASSET_CMS'; });
    if (!asset || String(asset[COL_VAULT_FILES.ACCESS] || '').toUpperCase() !== 'ANYONE_WITH_LINK') return apiErr_('MEDIA_NOT_AVAILABLE', 'Aset publik CMS tidak ditemukan di wilayah ini.');
    try {
      DriveApp.getFileById(fileId).setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    } catch (err) {
      return apiErr_('DRIVE_PERMISSION_UPDATE_FAILED', 'Akses Drive tidak berubah. Periksa izin file dan coba kembali.');
    }
    dbUpdate('Sheet_Vault_Files', { file_id: fileId, wilayah_id: wilayahId }, { access: 'PRIVATE' });
    logAudit(session.userId, wilayahId, 'REVOKE_CMS_MEDIA_PUBLIC_ACCESS', 'CmsMedia', fileId, { affected_active_references: 0 });
    return apiOk_({ file_id: fileId, wilayah_id: wilayahId, access: 'PRIVATE', message: 'Akses publik aset dicabut setelah pemeriksaan seluruh pemakaian terkontrol.' });
  }, 10000);
}

function handleUploadDriveFile_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  if (wilayahId === 'ALL') wilayahId = session.wilayahId || 'DPP_PUSAT';

  var category = payload && payload.category ? String(payload.category) : '';
  var humasBrandingEditor = String(session.role || '') === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'humas';
  if (String(session.role || '') !== 'superadmin' && (!humasBrandingEditor || category !== '06_ASSET_CMS')) {
    return apiErr_('FORBIDDEN_ROLE', 'Ketua Divisi Humas hanya dapat mengunggah aset branding wilayah pada folder aset CMS.');
  }
  var fileName = (payload && (payload.file_name || payload.fileName)) || ('dokumen-' + new Date().getTime());
  var base64Data = payload && (payload.base64_data || payload.base64Data);
  var mimeType = payload && (payload.mime_type || payload.mimeType);

  if (!category || VAULT_CATEGORIES.indexOf(category) === -1) {
    return apiErr_('VALIDATION', 'Kategori folder Drive Vault wajib valid (01_SURAT_KELUAR s.d. 10_RISALAH_RAPAT).');
  }

  var validated = validateAndDecodeUpload_(base64Data, mimeType, fileName, {
    category: category,
    isKtp: Boolean(payload && payload.is_ktp)
  });
  if (!validated.ok) return validated;
  if (humasBrandingEditor && (String(validated.mimeType || '').indexOf('image/') !== 0 || Number(validated.size || 0) >= 500 * 1024)) {
    return apiErr_('VALIDATION', 'Aset branding Humas hanya boleh berupa gambar maksimal 500 KB.');
  }

  var forcePrivate = Boolean(payload && payload.is_private);
  var uploader = session.fullname || session.username || session.userId;
  var res = saveBase64FileToVault(wilayahId, category, fileName, base64Data, validated.mimeType, forcePrivate, uploader);
  if (!res.ok) return res;

  logAudit(session.userId, wilayahId, 'UPLOAD_DRIVE_FILE', 'DriveVault', res.fileId, {
    category: category,
    file_name: fileName,
    access: res.access,
    size: res.size
  });

  var updatedState = computeDriveVaultState_(wilayahId, '', session);
  return apiOk_({
    file: {
      id: res.fileId,
      file_id: res.fileId,
      name: res.name,
      category: res.category,
      folder: res.folder,
      mime_type: res.mimeType,
      size: res.size,
      size_bytes: res.sizeBytes,
      access: res.access,
      url: res.url,
      download_url: res.downloadUrl,
      uploaded_by: res.uploadedBy,
      uploaded_at: res.uploadedAt,
      wilayah_id: wilayahId
    },
    quota: updatedState.quota
  });
}

function isVaultKtaFileOwnedBySession_(fileId, session) {
  if (!fileId || !session) return false;
  var pRows = dbFind('Sheet_Pendaftar', null);
  for (var i = 0; i < pRows.length; i++) {
    var r = pRows[i];
    var ktpId = extractDriveFileId_(r[COL_PENDAFTAR.KTP_WATERMARK_URL]);
    var fotoId = extractDriveFileId_(r[COL_PENDAFTAR.PASFOTO_URL]);
    if ((ktpId && ktpId === fileId) || (fotoId && fotoId === fileId)) {
      if (isPendaftarOwnedBySession_(r, session)) return true;
    }
  }
  var kRows = dbFind('Sheet_KTA_Nasional', null);
  for (var k = 0; k < kRows.length; k++) {
    var kr = kRows[k];
    var ktaId = extractDriveFileId_(kr[COL_KTA_NASIONAL.KTA_DRIVE_URL]);
    if (ktaId && ktaId === fileId) {
      var pendId = kr[COL_KTA_NASIONAL.PENDAFTAR_ID];
      if (pendId) {
        var pendRow = dbFindOne('Sheet_Pendaftar', { id: pendId });
        if (pendRow && isPendaftarOwnedBySession_(pendRow, session)) return true;
      }
    }
  }
  return false;
}

function isVaultCategoryRoleAllowed_(category, session) {
  if (!session || !session.valid) return false;
  var role = session.role;
  var div = String(session.divisi || '').toLowerCase();
  if (role === 'superadmin') return true;
  if (category === '07_ADVOKASI_HUKUM') {
    return ['ketua', 'pembina', 'pengawas'].indexOf(role) !== -1 || (role === 'ketua_divisi' && div === 'hukum');
  }
  if (category === '08_MUALLAF_CARE') {
    return ['ketua', 'sekretaris', 'pembina', 'pengawas'].indexOf(role) !== -1 ||
      ((role === 'ketua_divisi' || role === 'anggota_divisi') && div === 'dakwah');
  }
  if (category === '03_BUKTI_KAS') {
    return ['ketua', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi'].indexOf(role) !== -1;
  }
  if (category === '04_LPJ_DIVISI' || category === '02_SURAT_MASUK') {
    return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas', 'ketua_divisi'].indexOf(role) !== -1;
  }
  if (category === '10_RISALAH_RAPAT') {
    return ['ketua', 'sekretaris', 'pembina', 'pengawas'].indexOf(role) !== -1;
  }
  return true;
}

function isVaultFileMetadataAccessible_(file, session) {
  if (!file || !session || !session.valid) return false;
  var category = String(file.category || file.folder || '');
  var wilayahId = String(file.wilayah_id || '');
  if (!wilayahId || (!isNationalExecutive_(session) && String(session.wilayahId || '') !== wilayahId)) return false;

  var fileNameLower = String(file.name || '').toLowerCase();
  var isKtpOrKta = category === '05_BERKAS_KTA' || fileNameLower.indexOf('ktp') !== -1;
  if (isKtpOrKta) {
    if (session.role === 'superadmin') return true;
    if (['ketua', 'sekretaris', 'bendahara'].indexOf(session.role) !== -1) {
      return String(session.wilayahId || '') === wilayahId;
    }
    return session.role === 'anggota_divisi' && isVaultKtaFileOwnedBySession_(file.file_id || file.id, session);
  }

  return isVaultCategoryRoleAllowed_(category, session);
}

function handleGetDriveFile_(session, payload) {
  var rawRef = payload && (payload.file_id || payload.id || payload.url);
  var fileId = extractDriveFileId_(rawRef);
  if (!fileId) {
    return apiErr_('VALIDATION', 'ID berkas Drive wajib disertakan.');
  }

  var file;
  try {
    file = DriveApp.getFileById(fileId);
  } catch (e) {
    return apiErr_('NOT_FOUND', 'Berkas tidak ditemukan di Google Drive Vault.');
  }

  if (!file || (typeof file.isTrashed === 'function' && file.isTrashed())) {
    return apiErr_('NOT_FOUND', 'Berkas tidak ditemukan atau telah dihapus.');
  }

  var ctx = resolveDriveFileContext_(file);
  var vaultRecord = dbFindOne('Sheet_Vault_Files', { file_id: fileId });
  if (!ctx.in_vault || VAULT_CATEGORIES.indexOf(ctx.category) === -1 || !ctx.wilayah_id || !vaultRecord) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Berkas berada di luar struktur Drive Vault resmi APII.');
  }

  var fileWilayah = String(vaultRecord[COL_VAULT_FILES.WILAYAH_ID] || ctx.wilayah_id || '');
  var category = String(vaultRecord[COL_VAULT_FILES.FOLDER] || ctx.category || '');
  var fileNameLower = String(file.getName() || '').toLowerCase();
  var isKtpOrKta = category === '05_BERKAS_KTA' || fileNameLower.indexOf('ktp') !== -1;

  if (isKtpOrKta) {
    if (session.role === 'superadmin') {
      // Superadmin diizinkan penuh
    } else if (['ketua', 'sekretaris', 'bendahara'].indexOf(session.role) !== -1) {
      if (String(session.wilayahId || '') !== fileWilayah) {
        return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Berkas KTP/KTA hanya dapat diakses oleh BPH wilayah "' + fileWilayah + '".');
      }
    } else if (session.role === 'anggota_divisi') {
      if (!isVaultKtaFileOwnedBySession_(fileId, session)) {
        return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Anggota hanya diizinkan mengakses berkas KTP/KTA miliknya sendiri.');
      }
    } else {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Berkas KTP/KTA hanya dapat diakses oleh Superadmin, BPH wilayah terkait, atau pemilik berkas.');
    }
  } else {
    var tenantGuard = assertRecordTenantAccess_(session, fileWilayah);
    if (!tenantGuard.ok) return tenantGuard;

    if (!isVaultCategoryRoleAllowed_(category, session)) {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Peran Anda tidak berwenang mengakses berkas pada folder "' + category + '".');
    }
  }

  var blob = file.getBlob();
  var mime = blob.getContentType() || file.getMimeType() || 'application/octet-stream';
  var b64 = Utilities.base64Encode(blob.getBytes());

  return apiOk_({
    file_id: file.getId(),
    name: file.getName(),
    mime_type: mime,
    size: file.getSize(),
    category: category,
    wilayah_id: fileWilayah,
    access: typeof file.getSharingAccess === 'function' ? file.getSharingAccess() : 'PRIVATE',
    base64_data: b64,
    data_url: 'data:' + mime + ';base64,' + b64
  });
}
