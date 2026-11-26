/**
 * SIAP APII v3.2.0 Enterprise - DriveVault.gs
 * Manajemen Struktur Google Drive Vault 3-Tingkat Terisolasi, Validasi Upload Base64 & Pemantauan Kuota
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII) - SK Kemenkumham: AHU-0014970.AH.01.04.Tahun 2023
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

  var root = DriveApp.createFolder('VAULT_SIAP_APII_OFFICIAL');
  props.setProperty('APII_ROOT_VAULT_ID', root.getId());
  return root;
}

function getTenantFolder_(wilayahId) {
  var root = getRootVaultFolder_();
  var folderName = wilayahId || 'DPP_PUSAT';

  var folders = root.getFoldersByName(folderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return root.createFolder(folderName);
}

function getCategoryFolder_(wilayahId, categoryName) {
  var tenantFolder = getTenantFolder_(wilayahId);
  var folders = tenantFolder.getFoldersByName(categoryName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return tenantFolder.createFolder(categoryName);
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

function saveBase64FileToVault(wilayahId, categoryName, fileName, base64Data, mimeType, forcePrivate) {
  try {
    if (VAULT_CATEGORIES.indexOf(categoryName) === -1) {
      return apiErr_('VALIDATION', 'Kategori Drive Vault "' + categoryName + '" tidak valid.');
    }
    var folder = getCategoryFolder_(wilayahId, categoryName);
    var cleanBase64 = String(base64Data || '').replace(/^data:[^;]+;base64,/i, '');
    var decoded = Utilities.base64Decode(cleanBase64);
    var blob = Utilities.newBlob(decoded, mimeType || 'application/octet-stream', fileName);

    var file = folder.createFile(blob);
    var isPrivate = Boolean(forcePrivate) || PRIVATE_VAULT_CATEGORIES.indexOf(categoryName) !== -1;

    if (isPrivate) {
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    } else {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }

    return {
      ok: true,
      fileId: file.getId(),
      name: file.getName(),
      category: categoryName,
      mimeType: file.getMimeType(),
      size: file.getSize(),
      access: isPrivate ? 'PRIVATE' : 'ANYONE_WITH_LINK',
      url: file.getUrl(),
      downloadUrl: file.getDownloadUrl()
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
  try {
    if (typeof file.getParents === 'function') {
      var parents = file.getParents();
      if (parents && parents.hasNext()) {
        var catFolder = parents.next();
        category = catFolder.getName();
        if (typeof catFolder.getParents === 'function') {
          var grandParents = catFolder.getParents();
          if (grandParents && grandParents.hasNext()) {
            wilayahId = grandParents.next().getName();
          }
        }
      }
    }
  } catch (e) {
    Logger.log('resolveDriveFileContext_ warning: ' + e.message);
  }
  return { category: category, wilayah_id: wilayahId };
}

function handleListDriveFiles_(session, payload) {
  var reqWilayah = payload && payload.wilayah_id ? payload.wilayah_id : session.wilayahId;
  var wilayahId = resolveAuthorizedWilayah_(session, reqWilayah);
  if (wilayahId === 'ALL') wilayahId = session.wilayahId || 'DPP_PUSAT';

  var category = payload && payload.category ? String(payload.category) : '';
  if (category && VAULT_CATEGORIES.indexOf(category) === -1) {
    return apiErr_('VALIDATION', 'Kategori folder Drive Vault tidak dikenali.');
  }

  var targetCategories = category ? [category] : VAULT_CATEGORIES;
  var files = [];

  for (var i = 0; i < targetCategories.length; i++) {
    var cat = targetCategories[i];
    try {
      var folder = getCategoryFolder_(wilayahId, cat);
      var iter = folder.getFiles();
      while (iter.hasNext()) {
        var f = iter.next();
        if (typeof f.isTrashed === 'function' && f.isTrashed()) continue;
        var isPrivate = PRIVATE_VAULT_CATEGORIES.indexOf(cat) !== -1;
        files.push({
          id: f.getId(),
          file_id: f.getId(),
          wilayah_id: wilayahId,
          name: f.getName(),
          category: cat,
          mime_type: f.getMimeType(),
          size: f.getSize(),
          url: f.getUrl(),
          access: isPrivate ? 'PRIVATE' : 'ANYONE_WITH_LINK',
          created_at: Utilities.formatDate(f.getDateCreated(), 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss')
        });
      }
    } catch (e) {
      Logger.log('handleListDriveFiles_ category error [' + cat + ']: ' + e.message);
    }
  }

  return apiOk_({
    wilayah_id: wilayahId,
    categories: VAULT_CATEGORIES,
    files: files
  });
}

function handleUploadDriveFile_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'ketua_divisi']);
  if (!roleGuard.ok) return roleGuard;

  var wilayahId = resolveAuthorizedWilayah_(session, payload && payload.wilayah_id);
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
  var res = saveBase64FileToVault(wilayahId, category, fileName, base64Data, validated.mimeType, forcePrivate);
  if (!res.ok) return res;

  logAudit(session.userId, wilayahId, 'UPLOAD_DRIVE_FILE', 'DriveVault', res.fileId, {
    category: category,
    file_name: fileName,
    access: res.access,
    size: res.size
  });

  return apiOk_({
    file: {
      file_id: res.fileId,
      name: res.name,
      category: res.category,
      mime_type: res.mimeType,
      size: res.size,
      access: res.access,
      url: res.url,
      download_url: res.downloadUrl,
      wilayah_id: wilayahId
    }
  });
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
  var fileWilayah = ctx.wilayah_id || (payload && payload.wilayah_id) || '';
  var category = ctx.category || '';

  if (fileWilayah) {
    var tenantGuard = assertRecordTenantAccess_(session, fileWilayah);
    if (!tenantGuard.ok) return tenantGuard;
  }

  var fileNameLower = String(file.getName() || '').toLowerCase();
  var isKtpOrKta = category === '05_BERKAS_KTA' || fileNameLower.indexOf('ktp') !== -1;

  if (isKtpOrKta) {
    if (['superadmin', 'ketua', 'sekretaris'].indexOf(session.role) === -1) {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Berkas KTP/KTA hanya dapat diakses oleh Sekretaris, Ketua, atau Superadmin wilayah terkait.');
    }
  } else if (category === '07_ADVOKASI_HUKUM') {
    var canAdvokasi = ['superadmin', 'ketua', 'pembina', 'pengawas'].indexOf(session.role) !== -1 ||
      (session.role === 'ketua_divisi' && String(session.divisi || '').toLowerCase() === 'hukum');
    if (!canAdvokasi) {
      return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Berkas perkara advokasi hanya dapat diakses oleh Divisi Hukum/Pimpinan.');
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
    wilayah_id: fileWilayah || session.wilayahId,
    access: typeof file.getSharingAccess === 'function' ? file.getSharingAccess() : 'PRIVATE',
    base64_data: b64,
    data_url: 'data:' + mime + ';base64,' + b64
  });
}
