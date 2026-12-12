/**
 * SIAP APII v3.3.0 Enterprise - Auth.gs
 * Manajemen Otentikasi, Kredensial SHA-256 + Per-User Salt, Token Hash, Rate Limiting & RBAC
 *
 * Pengembang: Sigit Adi Irianto (https://sigitadi.id | 0813-5857-5678)
 * Hak Cipta: Yayasan Apologet Islam Indonesia (APII)
 */

var __RATE_LIMIT_MEM_ = {};

function getPasswordSalt_() {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('APII_PASSWORD_SALT');
  if (salt) return salt;
  return withScriptLock_(function() {
    var existing = props.getProperty('APII_PASSWORD_SALT');
    if (existing) return existing;
    var created = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('APII_PASSWORD_SALT', created);
    return created;
  }, 5000);
}

function hashPassword_(plainPassword, perUserSalt) {
  var globalSalt = getPasswordSalt_();
  var userSalt = perUserSalt || Utilities.getUuid().replace(/-/g, '').substring(0, 16);
  var digest = sha256Hex_(userSalt + ':' + plainPassword + ':' + globalSalt);
  return 'v2$' + userSalt + '$' + digest;
}

function verifyPassword_(plainPassword, storedHash) {
  var rawStored = String(storedHash || '');
  if (rawStored.indexOf('v2$') === 0) {
    var parts = rawStored.split('$');
    if (parts.length === 3 && parts[1] && parts[2]) {
      return sha256Hex_(parts[1] + ':' + plainPassword + ':' + getPasswordSalt_()) === parts[2];
    }
    return false;
  }
  return sha256Hex_(plainPassword + ':' + getPasswordSalt_()) === rawStored;
}

function isStrongPassword_(pwd) {
  var s = String(pwd || '');
  return s.length >= 8 && /[A-Za-z]/.test(s) && /[0-9]/.test(s);
}

function hashSessionToken_(rawToken) {
  return sha256Hex_(String(rawToken || ''));
}

function getSessionIdFromHash_(tokenHash) {
  return String(tokenHash || '').substring(0, 16);
}

function checkRateLimit_(bucketKey, maxAttempts, windowSeconds, increment) {
  var key = 'RL_' + sha256Hex_(String(bucketKey || 'global')).substring(0, 24);
  var nowMs = new Date().getTime();
  var ttlMs = (windowSeconds || 600) * 1000;
  var state = null;

  try {
    if (typeof CacheService !== 'undefined' && typeof CacheService.getScriptCache === 'function') {
      var cached = CacheService.getScriptCache().get(key);
      if (cached) state = JSON.parse(cached);
    }
  } catch (e) {
    Logger.log('checkRateLimit_ cache read warning: ' + e.message);
  }
  if (!state && __RATE_LIMIT_MEM_[key]) {
    state = __RATE_LIMIT_MEM_[key];
  }

  if (!state || !state.expiresAt || nowMs > state.expiresAt) {
    state = { count: 0, expiresAt: nowMs + ttlMs };
  }
  if (state.count >= maxAttempts) {
    return { allowed: false, count: state.count };
  }

  if (increment) {
    state.count += 1;
    __RATE_LIMIT_MEM_[key] = state;
    try {
      if (typeof CacheService !== 'undefined' && typeof CacheService.getScriptCache === 'function') {
        CacheService.getScriptCache().put(key, JSON.stringify(state), windowSeconds || 600);
      }
    } catch (e2) {
      Logger.log('checkRateLimit_ cache write warning: ' + e2.message);
    }
  }
  return { allowed: true, count: state.count };
}

function resetRateLimit_(bucketKey) {
  var key = 'RL_' + sha256Hex_(String(bucketKey || 'global')).substring(0, 24);
  delete __RATE_LIMIT_MEM_[key];
  try {
    if (typeof CacheService !== 'undefined' && typeof CacheService.getScriptCache === 'function') {
      CacheService.getScriptCache().remove(key);
    }
  } catch (e) {
    Logger.log('resetRateLimit_ warning: ' + e.message);
  }
}

function isReadOnlyRole_(role) {
  return role === 'pembina' || role === 'pengawas';
}

function assertAllowedRoles_(session, allowedRoles) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid atau telah kedaluwarsa.');
  }
  if (isReadOnlyRole_(session.role)) {
    return apiErr_('READ_ONLY_ROLE', 'Akses Ditolak: Peran "' + session.role + '" bersifat Read-Only (hanya baca) dan dilarang melakukan mutasi data.');
  }
  if (allowedRoles && allowedRoles.indexOf(session.role) === -1) {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Peran "' + session.role + '" tidak memiliki otoritas untuk aksi ini.');
  }
  return { ok: true };
}

function isNationalExecutive_(session) {
  if (!session) return false;
  if (session.role === 'superadmin') return true;
  return ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].indexOf(session.role) !== -1 && session.wilayahId === 'DPP_PUSAT';
}

function assertAuthorizedWilayah_(session, requestedWilayahId) {
  var sessionWilayah = (session && session.wilayahId) ? String(session.wilayahId) : 'DPP_PUSAT';
  if (isNationalExecutive_(session)) {
    return { ok: true, wilayah_id: requestedWilayahId || sessionWilayah };
  }
  if (requestedWilayahId && String(requestedWilayahId) !== sessionWilayah) {
    return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Anda tidak memiliki hak akses terhadap data wilayah "' + requestedWilayahId + '".');
  }
  return { ok: true, wilayah_id: sessionWilayah };
}

function assertAuthorizedWriteWilayah_(session, requestedWilayahId) {
  var sessionWilayah = (session && session.wilayahId) ? String(session.wilayahId) : 'DPP_PUSAT';
  var rawReq = requestedWilayahId !== undefined && requestedWilayahId !== null ? String(requestedWilayahId).trim() : '';
  if (rawReq.toUpperCase() === 'ALL') {
    return apiErr_('VALIDATION', 'Wilayah target spesifik wajib dipilih untuk operasi perubahan data (tidak boleh "ALL").');
  }
  var check = assertAuthorizedWilayah_(session, rawReq);
  if (!check.ok) return check;
  var targetId = check.wilayah_id || sessionWilayah;
  if (String(targetId).toUpperCase() === 'ALL') {
    return apiErr_('VALIDATION', 'Wilayah target spesifik wajib dipilih untuk operasi perubahan data.');
  }
  var wilRow = dbFindOne('Sheet_Wilayah', { id: targetId });
  if (!wilRow) {
    return apiErr_('VALIDATION', 'Wilayah "' + targetId + '" tidak terdaftar di Master Wilayah.');
  }
  return { ok: true, wilayah_id: targetId };
}

function assertRecordTenantAccess_(session, recordWilayahId) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  if (isNationalExecutive_(session)) {
    return { ok: true };
  }
  if (!recordWilayahId || String(recordWilayahId) !== String(session.wilayahId)) {
    return apiErr_('FORBIDDEN_TENANT', 'Akses Tenant Ditolak: Anda tidak memiliki hak akses terhadap data wilayah "' + (recordWilayahId || 'UNKNOWN') + '".');
  }
  return { ok: true };
}

function mapUserRow_(userRow) {
  var userRole = userRow[COL_USERS.ROLE] || 'anggota_divisi';
  var userWilayah = userRow[COL_USERS.WILAYAH_ID] || 'DPP_PUSAT';
  return {
    user_id: userRow[COL_USERS.USER_ID],
    wilayah_id: userWilayah,
    username: userRow[COL_USERS.USERNAME],
    fullname: userRow[COL_USERS.FULLNAME] || userRow[COL_USERS.USERNAME],
    email: userRow[COL_USERS.EMAIL] || '',
    phone: userRow[COL_USERS.PHONE] || '',
    role: userRole,
    permissions: userRow[COL_USERS.PERMISSIONS] || '',
    divisi: userRow[COL_USERS.DIVISI] || '',
    is_active: isTrueFlag_(userRow[COL_USERS.IS_ACTIVE]),
    must_change_password: isTrueFlag_(userRow[COL_USERS.MUST_CHANGE_PASSWORD]),
    is_national_executive: ['superadmin', 'ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'].indexOf(userRole) !== -1 && userWilayah === 'DPP_PUSAT',
    created_at: userRow[COL_USERS.CREATED_AT] || ''
  };
}

function getRolePermissionsMeta_(role, divisi) {
  var map = {
    superadmin: {
      permissions: ['*'],
      allowed_workspaces: ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'sistem']
    },
    ketua: {
      permissions: ['surat:approve', 'surat:reject', 'kas:approve_dual', 'kta:approve', 'disposisi:instruct', 'proker:approve', 'report:view_all', 'risalah:paraf'],
      allowed_workspaces: ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'maktabah']
    },
    sekretaris: {
      permissions: ['surat:compose', 'surat:revisi', 'sk:generate', 'surat_masuk:manage', 'disposisi:recommend', 'kta:verify', 'arsip:manage', 'cms:write', 'risalah:compose'],
      allowed_workspaces: ['dashboard', 'surat', 'disposisi', 'keanggotaan', 'maktabah']
    },
    bendahara: {
      permissions: ['kas:record_bkm', 'kas:submit_bkk', 'kas:verify_dual', 'kwitansi:issue', 'keuangan:closing', 'lpj:audit', 'simulator:run', 'proker:view'],
      allowed_workspaces: ['dashboard', 'kas', 'maktabah']
    },
    pembina: {
      permissions: ['report:view_macro', 'policy:review', 'dashboard:inspect', 'audit:view_forensic'],
      allowed_workspaces: ['dashboard', 'kas', 'proker', 'keanggotaan', 'advokasi', 'maktabah', 'audit']
    },
    pengawas: {
      permissions: ['audit:view_forensic', 'kas:inspect_receipts', 'surat:inspect', 'log:read_all', 'psak409:audit'],
      allowed_workspaces: ['dashboard', 'surat', 'kas', 'proker', 'maktabah', 'audit']
    },
    ketua_divisi: {
      permissions: ['proker:compose', 'dana:request', 'lpj:submit', 'disposisi:report', 'aset:loan'],
      allowed_workspaces: ['dashboard', 'proker', 'disposisi', 'maktabah']
    },
    anggota_divisi: {
      permissions: ['profile:view', 'kta:download', 'maktabah:access', 'presensi:scan'],
      allowed_workspaces: ['dashboard', 'keanggotaan', 'maktabah']
    }
  };

  var base = map[role] || map.anggota_divisi;
  var perms = base.permissions.slice();
  var workspaces = base.allowed_workspaces.slice();
  var div = String(divisi || '').toLowerCase();

  if (role === 'ketua_divisi') {
    if (div === 'hukum') {
      perms.push('advokasi:manage');
      workspaces.push('advokasi');
    } else if (div === 'dakwah') {
      perms.push('muallaf:manage');
      workspaces.push('muallaf');
    }
  } else if (role === 'anggota_divisi' && div === 'dakwah') {
    workspaces.push('muallaf');
  }

  return { permissions: perms, allowed_workspaces: workspaces };
}

function handleLogin_(username, password, requestedWilayahId, meta) {
  if (!username || !password) {
    return apiErr_('VALIDATION', 'Username dan kata sandi wajib diisi.');
  }

  var loginKey = 'login_fail:' + String(username).trim().toLowerCase();
  var rlCheck = checkRateLimit_(loginKey, 8, 600, false);
  if (!rlCheck.allowed) {
    return apiErr_('RATE_LIMITED', 'Terlalu banyak percobaan masuk yang gagal. Silakan tunggu 10 menit sebelum mencoba lagi.');
  }

  var users = dbFind('Sheet_Users', { username: username });
  if (users.length === 0) {
    users = dbFind('Sheet_Users', { email: username });
  }

  if (users.length === 0) {
    checkRateLimit_(loginKey, 8, 600, true);
    return apiErr_('VALIDATION', 'Username atau kata sandi tidak sesuai. Silakan periksa kembali.');
  }

  var userRow = users[0];
  var canonicalKey = 'login_fail:' + String(userRow[COL_USERS.USERNAME] || '').trim().toLowerCase();
  if (canonicalKey !== loginKey && !checkRateLimit_(canonicalKey, 8, 600, false).allowed) {
    return apiErr_('RATE_LIMITED', 'Terlalu banyak percobaan masuk yang gagal. Silakan tunggu 10 menit sebelum mencoba lagi.');
  }

  var userRole = userRow[COL_USERS.ROLE] || 'anggota_divisi';
  if (userRole === 'kader_biasa') {
    return apiErr_('FORBIDDEN_ROLE', 'Akses Ditolak: Akun kader non-pengurus tidak memiliki akses ke sistem SIAP APII.');
  }

  if (!isTrueFlag_(userRow[COL_USERS.IS_ACTIVE])) {
    return apiErr_('AUTH_EXPIRED', 'Akun Anda dinonaktifkan oleh administrator. Silakan hubungi Sekretaris Jenderal atau Superadmin.');
  }

  var storedHash = userRow[COL_USERS.PASSWORD_HASH];
  if (!verifyPassword_(password, storedHash)) {
    checkRateLimit_(loginKey, 8, 600, true);
    if (canonicalKey !== loginKey) checkRateLimit_(canonicalKey, 8, 600, true);
    logAudit(username, requestedWilayahId || userRow[COL_USERS.WILAYAH_ID], 'LOGIN_FAILED', 'User', userRow[COL_USERS.USER_ID], { reason: 'Password salah' });
    return apiErr_('VALIDATION', 'Username atau kata sandi tidak sesuai. Silakan periksa kembali.');
  }

  resetRateLimit_(loginKey);
  if (canonicalKey !== loginKey) resetRateLimit_(canonicalKey);

  if (String(storedHash || '').indexOf('v2$') !== 0) {
    var upgradedHash = hashPassword_(password);
    var upgradeMap = {};
    upgradeMap[COL_USERS.PASSWORD_HASH] = upgradedHash;
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, userRow[COL_USERS.USER_ID], upgradeMap);
  }

  var token = Utilities.getUuid();
  var tokenHash = hashSessionToken_(token);
  var sessionId = getSessionIdFromHash_(tokenHash);
  var now = new Date();
  var expireDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  var loginAtStr = Utilities.formatDate(now, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');
  var expireStr = Utilities.formatDate(expireDate, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss');

  var userWilayah = userRow[COL_USERS.WILAYAH_ID] || 'DPP_PUSAT';
  var userDivisi = userRow[COL_USERS.DIVISI] || '';
  var userFullname = userRow[COL_USERS.FULLNAME] || userRow[COL_USERS.USERNAME];
  var deviceLabel = (meta && meta.device) ? meta.device : 'Web Portal Browser';
  var ipAddr = (meta && meta.ipAddress) ? meta.ipAddress : 'GAS-WebApp';

  dbInsert('Sheet_Sessions', [
    tokenHash,
    userRow[COL_USERS.USER_ID],
    userRow[COL_USERS.USERNAME],
    userRole,
    userWilayah,
    expireStr,
    userDivisi,
    userFullname,
    deviceLabel,
    ipAddr,
    loginAtStr
  ]);

  purgeExpiredSessions_();

  logAudit(userRow[COL_USERS.USER_ID], userWilayah, 'LOGIN_SUCCESS', 'Session', sessionId, { role: userRole, divisi: userDivisi });

  var userDto = mapUserRow_(userRow);
  return apiOk_({
    token: token,
    session_id: sessionId,
    expires_at: expireStr,
    must_change_password: userDto.must_change_password,
    user: userDto
  });
}

function validateSession_(token) {
  if (!token) return { valid: false };

  var rawToken = String(token);
  var tokenHash = hashSessionToken_(rawToken);
  var session = dbFindOne('Sheet_Sessions', { token: tokenHash });
  var storedTokenKey = tokenHash;

  if (!session && !/^[a-f0-9]{64}$/i.test(rawToken)) {
    session = dbFindOne('Sheet_Sessions', { token: rawToken });
    storedTokenKey = rawToken;
  }
  if (!session) return { valid: false };

  var expireStr = session[COL_SESSIONS.EXPIRES_AT];
  var expireDate = parseDateString_(expireStr);
  var now = new Date();

  if (!expireDate || isNaN(expireDate.getTime()) || now > expireDate) {
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
    return { valid: false };
  }

  var userId = session[COL_SESSIONS.USER_ID];
  var userRow = dbFindOne('Sheet_Users', { user_id: userId });
  if (!userRow) {
    userRow = dbFindOne('Sheet_Users', { username: session[COL_SESSIONS.USERNAME] });
  }
  if (!userRow) {
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, storedTokenKey);
    return { valid: false };
  }
  if (!isTrueFlag_(userRow[COL_USERS.IS_ACTIVE])) {
    revokeAllUserSessions_(userRow[COL_USERS.USER_ID]);
    return { valid: false, error: 'Akun telah dinonaktifkan (Demisioner).' };
  }

  return {
    valid: true,
    token: rawToken,
    tokenHash: tokenHash,
    sessionId: getSessionIdFromHash_(tokenHash),
    userId: userRow[COL_USERS.USER_ID],
    username: userRow[COL_USERS.USERNAME],
    fullname: userRow[COL_USERS.FULLNAME] || session[COL_SESSIONS.FULLNAME] || userRow[COL_USERS.USERNAME],
    role: userRow[COL_USERS.ROLE] || session[COL_SESSIONS.ROLE],
    divisi: userRow[COL_USERS.DIVISI] || session[COL_SESSIONS.DIVISI] || '',
    wilayahId: userRow[COL_USERS.WILAYAH_ID] || session[COL_SESSIONS.WILAYAH_ID],
    mustChangePassword: isTrueFlag_(userRow[COL_USERS.MUST_CHANGE_PASSWORD]),
    userRow: userRow
  };
}

function revokeAllUserSessions_(usernameOrUserId, exceptToken) {
  if (!usernameOrUserId) return 0;
  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_('Sheet_Sessions');
      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();
      if (lastRow <= 1 || lastCol <= 0) return 0;

      var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
      var target = String(usernameOrUserId);
      var exceptHash = exceptToken ? hashSessionToken_(exceptToken) : '';
      var removed = 0;

      for (var i = data.length - 1; i >= 0; i--) {
        var rowToken = String(data[i][COL_SESSIONS.TOKEN]);
        if ((exceptHash && rowToken === exceptHash) || (exceptToken && rowToken === String(exceptToken))) {
          continue;
        }
        if (String(data[i][COL_SESSIONS.USER_ID]) === target || String(data[i][COL_SESSIONS.USERNAME]) === target) {
          sheet.deleteRow(i + 2);
          removed++;
        }
      }
      if (removed > 0) {
        SpreadsheetApp.flush();
      }
      return removed;
    } catch (e) {
      Logger.log('revokeAllUserSessions_ error: ' + e.message);
      return 0;
    }
  }, 10000);
}

function purgeExpiredSessions_() {
  return withScriptLock_(function() {
    try {
      var sheet = getTableSheet_('Sheet_Sessions');
      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();
      if (lastRow <= 1 || lastCol <= 0) return;

      var data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
      var now = new Date();
      var removed = 0;

      for (var i = data.length - 1; i >= 0; i--) {
        var expStr = data[i][COL_SESSIONS.EXPIRES_AT];
        var expDate = parseDateString_(expStr);
        if (!expStr || !expDate || isNaN(expDate.getTime()) || now > expDate) {
          sheet.deleteRow(i + 2);
          removed++;
        }
      }
      if (removed > 0) {
        SpreadsheetApp.flush();
      }
    } catch (e) {
      Logger.log('purgeExpiredSessions_ error: ' + e.message);
    }
  }, 10000);
}

function handleLogout_(token, session) {
  var userId = session && session.userId ? session.userId : '';
  var wilayahId = session && session.wilayahId ? session.wilayahId : 'DPP_PUSAT';
  var username = session && session.username ? session.username : '';
  var role = session && session.role ? session.role : '';

  if (token) {
    var tokenHash = hashSessionToken_(token);
    var sessRow = dbFindOne('Sheet_Sessions', { token: tokenHash });
    var deleteKey = tokenHash;
    if (!sessRow && !/^[a-f0-9]{64}$/i.test(String(token))) {
      sessRow = dbFindOne('Sheet_Sessions', { token: token });
      deleteKey = token;
    }
    if (!userId && sessRow) {
      userId = sessRow[COL_SESSIONS.USER_ID] || '';
      wilayahId = sessRow[COL_SESSIONS.WILAYAH_ID] || 'DPP_PUSAT';
      username = sessRow[COL_SESSIONS.USERNAME] || '';
      role = sessRow[COL_SESSIONS.ROLE] || '';
    }
    dbDelete('Sheet_Sessions', COL_SESSIONS.TOKEN, deleteKey);
    logAudit(userId || 'SYSTEM', wilayahId, 'LOGOUT', 'Session', getSessionIdFromHash_(tokenHash), {
      username: username,
      role: role
    });
  }
  return apiOk_({ message: 'Berhasil keluar dari SIAP APII.' });
}

function handleRecordAuditNavigation_(session, payload) {
  if (!session || !session.valid) {
    return apiErr_('AUTH_EXPIRED', 'Sesi pengurus tidak valid.');
  }
  var workspace = (payload && (payload.workspace || payload.target_workspace || payload.to)) || 'dashboard';
  var fromWorkspace = (payload && (payload.from_workspace || payload.from)) || '';
  var recordId = (payload && payload.record_id) || workspace;
  logAudit(session.userId, session.wilayahId, 'NAVIGATE_WORKSPACE', 'Workspace', String(recordId), {
    workspace: String(workspace),
    from_workspace: String(fromWorkspace),
    username: session.username,
    role: session.role
  });
  return apiOk_({ recorded: true, workspace: String(workspace) });
}

function handleGetBootstrap_(session) {
  var userRow = session.userRow || dbFindOne('Sheet_Users', { user_id: session.userId });
  if (!userRow) {
    return apiErr_('AUTH_EXPIRED', 'Data pengguna tidak ditemukan.');
  }
  var userDto = mapUserRow_(userRow);
  var meta = getRolePermissionsMeta_(userDto.role, userDto.divisi);

  var rawWilayah = dbFind('Sheet_Wilayah', { is_active: 'TRUE' });
  var wilayahList = rawWilayah.map(function(r) {
    return {
      id: r[COL_WILAYAH.ID],
      nama: r[COL_WILAYAH.NAMA],
      kode: r[COL_WILAYAH.KODE],
      slug: r[COL_WILAYAH.SLUG],
      alamat: r[COL_WILAYAH.ALAMAT],
      is_active: isTrueFlag_(r[COL_WILAYAH.IS_ACTIVE])
    };
  });

  var settingsRows = dbFind('Sheet_Settings', null, 500);
  var settings = {};
  for (var i = 0; i < settingsRows.length; i++) {
    settings[settingsRows[i][COL_SETTINGS.KEY]] = settingsRows[i][COL_SETTINGS.VALUE];
  }

  return apiOk_({
    user: userDto,
    permissions: meta.permissions,
    allowed_workspaces: meta.allowed_workspaces,
    must_change_password: userDto.must_change_password,
    wilayah_list: wilayahList,
    settings: settings
  });
}

function handleChangePassword_(userId, oldPassword, newPassword, currentToken) {
  if (!oldPassword || !newPassword) {
    return apiErr_('VALIDATION', 'Kata sandi lama dan baru wajib diisi.');
  }
  if (!isStrongPassword_(newPassword)) {
    return apiErr_('VALIDATION', 'Kata sandi baru minimal 8 karakter dan wajib mengandung kombinasi huruf dan angka.');
  }
  if (String(newPassword) === String(oldPassword)) {
    return apiErr_('VALIDATION', 'Kata sandi baru tidak boleh sama dengan kata sandi lama.');
  }

  return withScriptLock_(function() {
    var user = dbFindOne('Sheet_Users', { user_id: userId });
    if (!user) {
      return apiErr_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    if (!verifyPassword_(oldPassword, user[COL_USERS.PASSWORD_HASH])) {
      return apiErr_('VALIDATION', 'Kata sandi lama tidak tepat.');
    }

    var newHash = hashPassword_(newPassword);
    var updateFields = {};
    updateFields[COL_USERS.PASSWORD_HASH] = newHash;
    updateFields[COL_USERS.MUST_CHANGE_PASSWORD] = 'FALSE';
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, userId, updateFields);

    revokeAllUserSessions_(userId, currentToken || null);
    var updatedUser = dbFindOne('Sheet_Users', { user_id: userId });

    logAudit(userId, user[COL_USERS.WILAYAH_ID], 'CHANGE_PASSWORD', 'User', userId, { sessions_revoked: true });
    return apiOk_({
      user: mapUserRow_(updatedUser),
      token: currentToken || '',
      must_change_password: false,
      message: 'Kata sandi berhasil diperbarui dan seluruh sesi perangkat lain telah dicabut.'
    });
  }, 10000);
}

function handleResetUserPassword_(session, payload) {
  var roleGuard = assertAllowedRoles_(session, ['superadmin']);
  if (!roleGuard.ok) return roleGuard;

  var targetUserId = payload && (payload.target_user_id || payload.user_id);
  if (!targetUserId) {
    return apiErr_('VALIDATION', 'ID pengguna target wajib diisi.');
  }

  return withScriptLock_(function() {
    var existing = dbFindOne('Sheet_Users', { user_id: targetUserId });
    if (!existing) {
      return apiErr_('NOT_FOUND', 'Pengguna target tidak ditemukan.');
    }

    var temporaryPassword = (payload && payload.new_temporary_password) || generateRandomPassword_(12);
    if (!isStrongPassword_(temporaryPassword)) {
      return apiErr_('VALIDATION', 'Kata sandi sementara minimal 8 karakter alfanumerik (huruf dan angka).');
    }
    var newHash = hashPassword_(temporaryPassword);

    var updateFields = {};
    updateFields[COL_USERS.PASSWORD_HASH] = newHash;
    updateFields[COL_USERS.MUST_CHANGE_PASSWORD] = 'TRUE';
    dbUpdate('Sheet_Users', COL_USERS.USER_ID, targetUserId, updateFields);

    revokeAllUserSessions_(targetUserId);
    var updatedUser = dbFindOne('Sheet_Users', { user_id: targetUserId });

    logAudit(session.userId, session.wilayahId, 'SUPERADMIN_RESET_PASSWORD', 'User', targetUserId, {
      action_by: 'Superadmin',
      sessions_revoked: true
    });

    return apiOk_({
      user: mapUserRow_(updatedUser),
      temp_password: temporaryPassword,
      message: 'Kata sandi pengguna berhasil direset menjadi kata sandi sementara dan seluruh sesi aktifnya dicabut.'
    });
  }, 10000);
}
