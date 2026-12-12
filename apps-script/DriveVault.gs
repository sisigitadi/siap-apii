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

function computeDriveVaultState_(wilayahId, filterCategory) {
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

          totalBytes += sizeBytes;
          folderStats[cat].file_count++;
          folderStats[cat].used_bytes += sizeBytes;

          allFiles.push({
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
          });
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

  var state = computeDriveVaultState_(wilayahId, category);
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
  var state = computeDriveVaultState_(wilayahId, '');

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

function handleUploadDriveFile_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var wilGuard = assertAuthorizedWilayah_(session, payload && payload.wilayah_id);
  if (!wilGuard.ok) return wilGuard;
  var wilayahId = wilGuard.wilayah_id;
  if (wilayahId === 'ALL') wilayahId = session.wilayahId || 'DPP_PUSAT';

  var category = payload && payload.category ? String(payload.category) : '';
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

  var updatedState = computeDriveVaultState_(wilayahId, '');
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
