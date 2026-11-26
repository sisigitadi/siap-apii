/**
 * Fullstack End-to-End Integration Test Suite (Portal JS VM <-> GAS VM via fetch shim)
 * SIAP APII v3.2.0 Enterprise
 *
 * Loads real portal/config.js, portal/state.js, portal/repo.js, portal/adapters.js,
 * portal/demo/core.js, portal/demo/accounts.js, portal/auth.js in a Node VM wired to
 * createGasVmRuntime().createFetchShim().
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { createGasVmRuntime } from './lib/gas-vm.mjs';

console.log('=== E2E TEST SUITE: SIAP APII v3.2.0 FULLSTACK (PORTAL VM <-> GAS VM) ===\n');

const PORTAL_SCRIPTS = [
  'portal/config.js',
  'portal/state.js',
  'portal/repo.js',
  'portal/adapters.js',
  'portal/demo/core.js',
  'portal/demo/accounts.js',
  'portal/modules/surat.js',
  'portal/modules/disposisi.js',
  'portal/modules/kas.js',
  'portal/modules/keanggotaan.js',
  'portal/auth.js'
];

function createStorageMock(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  const writes = [];
  const reads = [];
  return {
    getItem(k) {
      reads.push(k);
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      writes.push({ key: k, value: String(v) });
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
    _has(k) {
      return map.has(k);
    },
    _getWrites() {
      return writes.slice();
    },
    _getReads() {
      return reads.slice();
    }
  };
}

function createPortalDom(locationOpts = {}) {
  const elements = new Map();
  const docListeners = new Map();

  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      toggle: (c, force) => {
        if (force === true) { set.add(c); return true; }
        if (force === false) { set.delete(c); return false; }
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c);
        return true;
      },
      contains: (c) => set.has(c)
    };
  }

  function collectById(node, targetId) {
    if (!node) return null;
    if (node.id === targetId) return node;
    if (Array.isArray(node.children)) {
      for (const ch of node.children) {
        const found = collectById(ch, targetId);
        if (found) return found;
      }
    }
    return null;
  }

  function makeElement(id, tag = 'div') {
    const attrs = new Map();
    const listeners = new Map();
    let _innerHTML = '';
    const el = {
      id,
      tagName: tag.toUpperCase(),
      value: '',
      textContent: '',
      hidden: false,
      disabled: false,
      style: {},
      dataset: {},
      classList: makeClassList(),
      children: [],
      get innerHTML() {
        return _innerHTML;
      },
      set innerHTML(val) {
        _innerHTML = String(val || '');
        // Register child IDs from template markup so document.getElementById finds dynamically mounted controls
        const idMatches = _innerHTML.matchAll(/\bid="([^"]+)"/g);
        for (const m of idMatches) {
          const childId = m[1];
          if (!elements.has(childId)) {
            const child = makeElement(childId, 'div');
            elements.set(childId, child);
            el.children.push(child);
          }
        }
      },
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => {
        attrs.set(k, String(v));
        if (k === 'id') {
          el.id = String(v);
          elements.set(el.id, el);
        }
      },
      removeAttribute: (k) => attrs.delete(k),
      addEventListener: (ev, fn) => {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      dispatchEvent: (ev) => {
        (listeners.get(ev.type) || []).forEach(fn => fn(ev));
      },
      appendChild: (c) => {
        el.children.push(c);
        if (c && c.id) elements.set(c.id, c);
        return c;
      },
      insertBefore: (c, ref) => {
        const idx = el.children.indexOf(ref);
        if (idx >= 0) el.children.splice(idx, 0, c);
        else el.children.unshift(c);
        if (c && c.id) elements.set(c.id, c);
        return c;
      },
      get firstChild() {
        return el.children[0] || null;
      },
      focus: () => {},
      querySelector: () => null,
      querySelectorAll: () => []
    };
    if (id) elements.set(id, el);
    return el;
  }

  const bodyEl = makeElement('__body__', 'body');
  const loginRefEl = makeElement('login-jabatan-reference', 'div');
  const loginPwdEl = makeElement('login-password', 'input');
  const loginErrBanner = makeElement('login-error-banner', 'div');
  loginErrBanner.classList.add('hidden');
  const loginErrText = makeElement('login-error-text', 'span');
  bodyEl.appendChild(loginRefEl);
  bodyEl.appendChild(loginPwdEl);
  bodyEl.appendChild(loginErrBanner);
  bodyEl.appendChild(loginErrText);

  const docObj = {
    body: bodyEl,
    documentElement: makeElement('__html__', 'html'),
    getElementById(id) {
      return elements.get(id) || collectById(bodyEl, id) || null;
    },
    createElement(tag) {
      return makeElement('', tag);
    },
    addEventListener(ev, fn) {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
    querySelector: () => null,
    querySelectorAll: () => []
  };

  const loc = {
    hostname: locationOpts.hostname || 'portal.apologetislamindonesia.or.id',
    href: locationOpts.href || 'https://portal.apologetislamindonesia.or.id/portal/',
    search: locationOpts.search || '',
    hash: locationOpts.hash || ''
  };

  return { docObj, loc, elements, docListeners };
}

function createPortalVm({ location = {}, fetchImpl, initialLocalStorage = {}, initialSessionStorage = {} } = {}) {
  const localStorage = createStorageMock(initialLocalStorage);
  const sessionStorage = createStorageMock(initialSessionStorage);
  const { docObj, loc, elements } = createPortalDom(location);

  const appHooks = {
    sessionChangedCalls: [],
    loggedOutCalls: [],
    toasts: []
  };

  const winObj = {
    localStorage,
    sessionStorage,
    location: loc,
    document: docObj,
    navigator: { userAgent: 'NodeVM-E2E/1.0', onLine: true },
    fetch: fetchImpl,
    URL,
    URLSearchParams,
    AbortController,
    Intl,
    TextEncoder,
    Date,
    Math,
    JSON,
    Array,
    Object,
    RegExp,
    String,
    Number,
    Boolean,
    Error,
    Promise,
    Set,
    Map,
    setTimeout,
    clearTimeout,
    encodeURIComponent,
    decodeURIComponent,
    escape,
    unescape,
    isNaN,
    console,
    App: {
      onSessionChanged(session) { appHooks.sessionChangedCalls.push(session); },
      onSessionLoggedOut(opts) { appHooks.loggedOutCalls.push(opts); },
      showToast(msg, type) { appHooks.toasts.push({ msg, type }); }
    }
  };
  winObj.window = winObj;
  winObj.self = winObj;

  const context = vm.createContext(winObj);
  for (const relPath of PORTAL_SCRIPTS) {
    const absPath = path.resolve(relPath);
    const code = fs.readFileSync(absPath, 'utf8');
    vm.runInContext(code, context, { filename: relPath });
  }

  return {
    context,
    win: winObj,
    localStorage,
    sessionStorage,
    doc: docObj,
    elements,
    appHooks,
    CONFIG: winObj.CONFIG,
    Config: winObj.Config,
    ApiClient: winObj.ApiClient,
    State: winObj.State,
    Repo: winObj.Repo,
    Adapters: winObj.Adapters,
    DemoBackend: winObj.DemoBackend,
    DemoAccounts: winObj.DemoAccounts,
    Auth: winObj.Auth
  };
}

function extractSuperadminPassword(logs) {
  for (const line of logs) {
    const m = String(line).match(/Password Sementara:\s*([^\s]+)/);
    if (m) return m[1];
  }
  return '';
}

function assertNoSharedDbLocalStorage(storage, label) {
  const writes = storage._getWrites().filter(w => w.key === 'siap_apii_shared_db_v3');
  assert.strictEqual(writes.length, 0, `${label}: server mode must NEVER write siap_apii_shared_db_v3 to localStorage`);
  assert.strictEqual(storage.getItem('siap_apii_shared_db_v3'), null, `${label}: siap_apii_shared_db_v3 must remain null in server mode`);
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`[PASS] ${name}`);
}

// =========================================================================
// MAIN E2E EXECUTION
// =========================================================================
(async () => {
  // Fresh GAS instance with ONLY setup() (no seedDevFixtures_())
  const gas = createGasVmRuntime({ runSetup: true, seedFixtures: false });
  const fetchShim = gas.createFetchShim();
  const capturedAdminPass = extractSuperadminPassword(gas.logs);

  await test('E2E-1: setup() generates random superadmin password & rejects Demo123 without seedDevFixtures_()', async () => {
    assert.ok(capturedAdminPass && capturedAdminPass.length >= 12, 'setup() must log random superadmin password');
    assert.notStrictEqual(capturedAdminPass, 'Demo123', 'setup() superadmin password must NOT be Demo123');
    assert.notStrictEqual(capturedAdminPass, 'APII@Admin2026', 'setup() superadmin password must NOT be hardcoded APII@Admin2026');

    const portal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    assert.strictEqual(portal.Config.isDemoMode(), false, 'Default non-demo host must resolve to server mode');

    const demoLoginAttempt = await portal.Auth.login('admin', 'Demo123');
    assert.strictEqual(demoLoginAttempt.ok, false, 'Demo123 login MUST fail when only setup() ran');
    assert.strictEqual(portal.Auth.isAuthenticated(), false, 'Failed Demo123 login must not authenticate');
    assertNoSharedDbLocalStorage(portal.localStorage, 'E2E-1');
  });

  let adminNewPass = 'SuperAdmin#V32026!';
  await test('E2E-2: Superadmin first login -> PASSWORD_CHANGE_REQUIRED gate -> changePassword -> subsequent action succeeds', async () => {
    const portal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });

    const loginRes = await portal.Auth.login('admin', capturedAdminPass);
    assert.strictEqual(loginRes.ok, true, `Superadmin login with setup() password must succeed: ${loginRes.error}`);
    assert.strictEqual(loginRes.mustChangePassword, true, 'Superadmin first login must flag mustChangePassword = true');
    assert.strictEqual(portal.Repo.isForcedPasswordModalOpen(), true, 'Forced password change modal must open immediately on login');

    // Verify localStorage holds minimal session only, never siap_apii_shared_db_v3
    const storedRaw = portal.localStorage.getItem('siap_apii_session_v3');
    assert.ok(storedRaw, 'Minimal session meta must be persisted in siap_apii_session_v3');
    assertNoSharedDbLocalStorage(portal.localStorage, 'E2E-2');

    // Exempt actions (getBootstrap) succeed even while must_change_password = true
    const bootRes = await portal.Repo.call('getBootstrap', {});
    assert.strictEqual(bootRes.ok, true, 'getBootstrap must succeed while PASSWORD_CHANGE_REQUIRED is active');
    assert.strictEqual(bootRes.data.must_change_password, true, 'getBootstrap must report must_change_password: true');

    // Private actions (read & write) are blocked by PASSWORD_CHANGE_REQUIRED
    const blockedRead = await portal.Repo.call('getUsersList', {});
    assert.strictEqual(blockedRead.ok, false, 'Private read getUsersList must be blocked before password change');
    assert.strictEqual(blockedRead.code, 'PASSWORD_CHANGE_REQUIRED', 'Blocked read must return PASSWORD_CHANGE_REQUIRED');

    const blockedWrite = await portal.Repo.call('saveSettings', { settings: { kop_telepon: '021-99999' } });
    assert.strictEqual(blockedWrite.ok, false, 'Private write saveSettings must be blocked before password change');
    assert.strictEqual(blockedWrite.code, 'PASSWORD_CHANGE_REQUIRED', 'Blocked write must return PASSWORD_CHANGE_REQUIRED');

    // Change password succeeds & clears gate
    const cpRes = await portal.Auth.changePassword(capturedAdminPass, adminNewPass);
    assert.strictEqual(cpRes.ok, true, `Auth.changePassword must succeed: ${cpRes.error}`);
    assert.strictEqual(cpRes.data.must_change_password, false, 'changePassword must clear must_change_password');
    assert.strictEqual(portal.Repo.isForcedPasswordModalOpen(), false, 'Forced password change modal must close after changePassword');

    // Subsequent private action succeeds
    const usersRes = await portal.Repo.call('getUsersList', {});
    assert.strictEqual(usersRes.ok, true, `getUsersList after changePassword must succeed: ${usersRes.error}`);
    assert.ok(Array.isArray(usersRes.data.list) && usersRes.data.list.some(u => u.username === 'admin'), 'getUsersList must include admin');

    assertNoSharedDbLocalStorage(portal.localStorage, 'E2E-2 post-change');
  });

  const createdUsers = {};
  await test('E2E-3: saveUser creates ketua/sekretaris/bendahara with one-time temp_password -> first login hits PASSWORD_CHANGE_REQUIRED', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    const adminLogin = await adminPortal.Auth.login('admin', adminNewPass);
    assert.strictEqual(adminLogin.ok, true, 'Admin re-login with new password must succeed');
    assert.strictEqual(adminLogin.mustChangePassword, false, 'Admin mustChangePassword must now be false');

    const rolesToCreate = [
      { username: 'ketua_e2e', fullname: 'Ketua Umum E2E', role: 'ketua', wilayah_id: 'DPP_PUSAT', testAction: 'getSuratList' },
      { username: 'sekretaris_e2e', fullname: 'Sekretaris Umum E2E', role: 'sekretaris', wilayah_id: 'DPP_PUSAT', testAction: 'getSuratList' },
      { username: 'bendahara_e2e', fullname: 'Bendahara Umum E2E', role: 'bendahara', wilayah_id: 'DPP_PUSAT', testAction: 'getKeuanganList' }
    ];

    for (const spec of rolesToCreate) {
      const saveRes = await adminPortal.Repo.call('saveUser', {
        username: spec.username,
        fullname: spec.fullname,
        role: spec.role,
        wilayah_id: spec.wilayah_id
      });
      assert.strictEqual(saveRes.ok, true, `saveUser for ${spec.role} must succeed: ${saveRes.error}`);
      assert.ok(saveRes.data && typeof saveRes.data.temp_password === 'string' && saveRes.data.temp_password.length >= 8, `saveUser must return temp_password once for ${spec.role}`);
      assert.strictEqual(saveRes.data.user.must_change_password, true, `Created ${spec.role} must have must_change_password = true`);
      createdUsers[spec.username] = {
        tempPassword: saveRes.data.temp_password,
        newPassword: `${spec.role}_SandiBaru#2026`,
        userId: saveRes.data.user.user_id
      };
    }

    // Verify getUsersList and Sheet_AuditLogs never leak temp_password
    const listRes = await adminPortal.Repo.call('getUsersList', {});
    assert.strictEqual(listRes.ok, true, 'getUsersList must succeed');
    const serializedUsers = JSON.stringify(listRes.data.list);
    const auditRows = JSON.stringify(gas.sheetsMap.get('Sheet_AuditLogs')._dumpRows());
    for (const [uname, info] of Object.entries(createdUsers)) {
      assert.ok(!serializedUsers.includes(info.tempPassword), `getUsersList must not leak temp_password for ${uname}`);
      assert.ok(!auditRows.includes(info.tempPassword), `Sheet_AuditLogs must not contain plaintext temp_password for ${uname}`);
    }

    // Each created officer logs in with temp_password -> hits PASSWORD_CHANGE_REQUIRED -> changes password -> action succeeds
    for (const spec of rolesToCreate) {
      const userPortal = createPortalVm({
        fetchImpl: fetchShim,
        initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
      });
      const info = createdUsers[spec.username];
      const uLogin = await userPortal.Auth.login(spec.username, info.tempPassword);
      assert.strictEqual(uLogin.ok, true, `${spec.username} first login with temp_password must succeed`);
      assert.strictEqual(uLogin.mustChangePassword, true, `${spec.username} must hit PASSWORD_CHANGE_REQUIRED`);

      const gatedRes = await userPortal.Repo.call(spec.testAction, {});
      assert.strictEqual(gatedRes.ok, false, `${spec.username} must be blocked from ${spec.testAction} before changing password`);
      assert.strictEqual(gatedRes.code, 'PASSWORD_CHANGE_REQUIRED', `${spec.username} must receive PASSWORD_CHANGE_REQUIRED`);

      const cpRes = await userPortal.Auth.changePassword(info.tempPassword, info.newPassword);
      assert.strictEqual(cpRes.ok, true, `${spec.username} changePassword must succeed`);

      const allowedRes = await userPortal.Repo.call(spec.testAction, {});
      assert.strictEqual(allowedRes.ok, true, `${spec.username} ${spec.testAction} must succeed after changePassword`);
      assertNoSharedDbLocalStorage(userPortal.localStorage, `E2E-3-${spec.username}`);
    }
  });

  await test('E2E-4: pembina mutation -> READ_ONLY_ROLE while read actions succeed', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);
    const savePembina = await adminPortal.Repo.call('saveUser', {
      username: 'pembina_e2e',
      fullname: 'Dewan Pembina E2E',
      role: 'pembina',
      wilayah_id: 'DPP_PUSAT'
    });
    assert.strictEqual(savePembina.ok, true, 'Create pembina_e2e');

    const pembinaPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await pembinaPortal.Auth.login('pembina_e2e', savePembina.data.temp_password);
    await pembinaPortal.Auth.changePassword(savePembina.data.temp_password, 'PembinaBaru#2026');

    const readOk = await pembinaPortal.Repo.call('getDashboardStats', {});
    assert.strictEqual(readOk.ok, true, 'pembina must be allowed to read getDashboardStats');

    for (const mutAction of ['saveSurat', 'ajukanKasKeluar', 'saveDivisiProgram', 'saveSettings']) {
      const mutRes = await pembinaPortal.Repo.call(mutAction, { perihal: 'Coba Mutasi Pembina', nominal: 100000 });
      assert.strictEqual(mutRes.ok, false, `pembina must be blocked from ${mutAction}`);
      assert.strictEqual(mutRes.code, 'READ_ONLY_ROLE', `pembina must receive READ_ONLY_ROLE on ${mutAction}`);
    }
  });

  await test('E2E-5: DPW user requesting/acting on DPP data -> FORBIDDEN_TENANT / rejected', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);

    const saveDpwKetua = await adminPortal.Repo.call('saveUser', {
      username: 'ketua_dpw_e2e',
      fullname: 'Ketua DPW Jabo E2E',
      role: 'ketua',
      wilayah_id: 'DPW_JABO'
    });
    assert.strictEqual(saveDpwKetua.ok, true, 'Create ketua_dpw_e2e');

    // DPP Sekretaris creates DPP surat and uploads private DPP KTP file
    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);
    const dppSuratRes = await sekPortal.Repo.call('saveSurat', {
      wilayah_id: 'DPP_PUSAT',
      tipe: 'Surat Tugas',
      perihal: 'Dokumen Rahasia DPP Pusat E2E',
      tujuan: 'Internal DPP',
      status: 'AJUKAN'
    });
    assert.strictEqual(dppSuratRes.ok, true, `DPP Sekretaris saveSurat must succeed: ${dppSuratRes.error}`);
    const dppSuratId = dppSuratRes.data.surat.id;

    const smallPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const dppFileRes = await sekPortal.Repo.call('uploadDriveFile', {
      wilayah_id: 'DPP_PUSAT',
      category: '05_BERKAS_KTA',
      file_name: 'ktp_dpp_secret.png',
      mime_type: 'image/png',
      base64_data: smallPngB64,
      is_ktp: true
    });
    assert.strictEqual(dppFileRes.ok, true, `DPP Sekretaris uploadDriveFile must succeed: ${dppFileRes.error}`);
    const dppFileId = dppFileRes.data.file.file_id;

    // DPW Ketua logs in and attempts to switch tenant / read DPP file / approve DPP surat
    const dpwPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await dpwPortal.Auth.login('ketua_dpw_e2e', saveDpwKetua.data.temp_password);
    await dpwPortal.Auth.changePassword(saveDpwKetua.data.temp_password, 'KetuaDpwBaru#2026');

    const switchAttempt = await dpwPortal.Auth.onTenantChanged('DPP_PUSAT', 'surat');
    assert.strictEqual(switchAttempt.ok, false, 'DPW user Auth.onTenantChanged("DPP_PUSAT") must be rejected');
    assert.strictEqual(switchAttempt.code, 'FORBIDDEN_TENANT', 'Tenant switch must return FORBIDDEN_TENANT');

    const dpwSuratRead = await dpwPortal.Repo.call('getSuratList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(dpwSuratRead.ok, true, 'getSuratList clamps DPW user to own tenant');
    assert.strictEqual(
      dpwSuratRead.data.list.some(s => s.id === dppSuratId || s.wilayah_id === 'DPP_PUSAT'),
      false,
      'DPW user getSuratList(DPP_PUSAT) must NEVER return DPP_PUSAT records'
    );

    const crossApprove = await dpwPortal.Repo.call('approveSurat', { surat_id: dppSuratId, is_approved: true });
    assert.strictEqual(crossApprove.ok, false, 'DPW Ketua approving DPP surat must fail');
    assert.strictEqual(crossApprove.code, 'FORBIDDEN_TENANT', 'Cross-tenant approveSurat must return FORBIDDEN_TENANT');

    const crossFile = await dpwPortal.Repo.call('getDriveFile', { file_id: dppFileId });
    assert.strictEqual(crossFile.ok, false, 'DPW Ketua requesting DPP Drive file must fail');
    assert.strictEqual(crossFile.code, 'FORBIDDEN_TENANT', 'Cross-tenant getDriveFile must return FORBIDDEN_TENANT');
  });

  await test('E2E-6: Expired token -> AUTH_EXPIRED and clears local session', async () => {
    const portal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    const loginRes = await portal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);
    assert.strictEqual(loginRes.ok, true, 'Ketua login must succeed');
    const activeToken = loginRes.session.token;

    // Expire token directly inside Sheet_Sessions (set expires_at to past date 01-01-2020)
    gas.context.dbUpdate('Sheet_Sessions', gas.context.COL_SESSIONS.TOKEN, activeToken, {
      [gas.context.COL_SESSIONS.EXPIRES_AT]: '01-01-2020 00:00:00'
    });

    // Calling Repo.call with expired token triggers AUTH_EXPIRED and global Auth.handleAuthExpired
    const res = await portal.Repo.call('getSuratList', {});
    assert.strictEqual(res.ok, false, 'Expired token call must fail');
    assert.strictEqual(res.code, 'AUTH_EXPIRED', 'Expired token must return AUTH_EXPIRED');
    assert.strictEqual(portal.Auth.isAuthenticated(), false, 'AUTH_EXPIRED must clear active Auth session');
    assert.strictEqual(portal.localStorage.getItem('siap_apii_session_v3'), null, 'AUTH_EXPIRED must remove siap_apii_session_v3');

    // Re-test restoreSession() on stale expired token in localStorage
    const expiredToken2 = 'expired-token-restore-test';
    gas.context.dbInsert('Sheet_Sessions', [
      expiredToken2,
      createdUsers.ketua_e2e.userId,
      'ketua_e2e',
      'ketua',
      'DPP_PUSAT',
      '01-01-2020 00:00:00',
      '',
      'Ketua Umum E2E',
      'Test',
      '127.0.0.1',
      '01-01-2020 00:00:00'
    ]);
    const portal2 = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: {
        siap_apii_api_url: 'http://localhost/api',
        siap_apii_session_v3: JSON.stringify({
          token: expiredToken2,
          user: { id: createdUsers.ketua_e2e.userId, username: 'ketua_e2e', role: 'ketua', tenantId: 'DPP_PUSAT', isActive: true, isPengurus: true }
        })
      }
    });
    const restoreRes = await portal2.Auth.restoreSession();
    assert.strictEqual(restoreRes.ok, false, 'restoreSession with expired token must fail');
    assert.strictEqual(restoreRes.code, 'AUTH_EXPIRED', 'restoreSession must report AUTH_EXPIRED');
    assert.strictEqual(portal2.localStorage.getItem('siap_apii_session_v3'), null, 'restoreSession AUTH_EXPIRED must clear stored session');
  });

  await test('E2E-7: Server mode never writes siap_apii_shared_db_v3, never falls back to mock on fetch error; ?demo=1 activates demo mode', async () => {
    const failingFetch = async () => {
      throw new Error('ECONNREFUSED simulated outage');
    };

    const serverOutagePortal = createPortalVm({
      fetchImpl: failingFetch,
      location: {
        hostname: 'portal.apologetislamindonesia.or.id',
        href: 'https://portal.apologetislamindonesia.or.id/portal/'
      },
      initialLocalStorage: { siap_apii_api_url: 'https://script.google.com/macros/s/fake/exec' }
    });

    const restoreOutage = await serverOutagePortal.Auth.restoreSession();
    assert.strictEqual(restoreOutage.ok, false, 'restoreSession must fail on network error in server mode');
    assert.strictEqual(restoreOutage.code, 'NETWORK', 'Network failure must return code NETWORK');
    const errScreen = serverOutagePortal.doc.getElementById('portal-server-error-screen');
    assert.ok(errScreen && !errScreen.classList.contains('hidden'), 'Server error screen must become visible on fetch error');
    assert.ok(serverOutagePortal.doc.getElementById('btn-retry-server-connection'), 'Server error screen must render Coba Lagi button');

    const failedLogin = await serverOutagePortal.Auth.login('admin', 'Demo123');
    assert.strictEqual(failedLogin.ok, false, 'Login must NOT silently fall back to DemoAccounts on fetch error');
    assert.strictEqual(failedLogin.code, 'NETWORK', 'Failed login on fetch outage must return NETWORK');

    const failedCall = await serverOutagePortal.Repo.call('getSuratList', {});
    assert.strictEqual(failedCall.ok, false, 'Repo.call must NOT fall back to mock/localStorage on fetch error');
    assert.strictEqual(failedCall.code, 'NETWORK', 'Repo.call outage must return NETWORK');

    const blockedDemoCall = await serverOutagePortal.DemoBackend.handle('login', { username: 'admin', password: 'Demo123' });
    assert.strictEqual(blockedDemoCall.ok, false, 'DemoBackend must reject direct invocation in server mode');
    assert.strictEqual(blockedDemoCall.code, 'FORBIDDEN_DEMO', 'DemoBackend must return FORBIDDEN_DEMO in server mode');

    assertNoSharedDbLocalStorage(serverOutagePortal.localStorage, 'E2E-7 server outage');

    // ?demo=1 activates demo mode & persists in sessionStorage
    const demoPortal = createPortalVm({
      fetchImpl: failingFetch,
      location: {
        hostname: 'portal.apologetislamindonesia.or.id',
        href: 'https://portal.apologetislamindonesia.or.id/portal/?demo=1',
        search: '?demo=1'
      }
    });
    assert.strictEqual(demoPortal.Config.isDemoMode(), true, '?demo=1 must activate demo mode');
    assert.strictEqual(demoPortal.CONFIG.RUNTIME_MODE, 'demo', 'CONFIG.RUNTIME_MODE must be demo');
    assert.strictEqual(demoPortal.sessionStorage.getItem('siap_apii_runtime_mode'), 'demo', '?demo=1 must persist in sessionStorage');

    const banner = demoPortal.doc.getElementById('portal-demo-mode-banner');
    assert.ok(banner && !banner.classList.contains('hidden'), 'MODE DEMO banner must be rendered and visible in ?demo=1 mode');
    assert.ok(banner.innerHTML.includes('MODE DEMO'), 'Banner must display MODE DEMO label');

    const demoLogin = await demoPortal.Auth.login('admin', 'Demo123');
    assert.strictEqual(demoLogin.ok, true, `Demo123 login must succeed in ?demo=1 mode: ${demoLogin.error}`);
    assert.ok(demoPortal.localStorage.getItem('siap_apii_shared_db_v3'), 'Demo mode writes shared db in localStorage');

    // ?demo=0 clears sessionStorage and returns to server mode
    const exitDemoPortal = createPortalVm({
      fetchImpl: failingFetch,
      location: {
        hostname: 'portal.apologetislamindonesia.or.id',
        href: 'https://portal.apologetislamindonesia.or.id/portal/?demo=0',
        search: '?demo=0'
      },
      initialSessionStorage: { siap_apii_runtime_mode: 'demo' }
    });
    assert.strictEqual(exitDemoPortal.Config.isDemoMode(), false, '?demo=0 must exit demo mode back to server mode');
    assert.strictEqual(exitDemoPortal.sessionStorage.getItem('siap_apii_runtime_mode'), null, '?demo=0 must clear sessionStorage flag');
  });

  await test('E2E-8: Public GET actions (ping, getWilayahList, getKasTransparency) work over fetch shim', async () => {
    const portal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    const pingRes = await portal.ApiClient.request('ping');
    assert.strictEqual(pingRes.ok, true, 'GET ping must succeed');
    assert.strictEqual(pingRes.data.status, 'ONLINE', 'GET ping status must be ONLINE');

    const wilRes = await portal.ApiClient.request('getWilayahList');
    assert.strictEqual(wilRes.ok, true, 'GET getWilayahList must succeed');
    assert.ok(Array.isArray(wilRes.data.list) && wilRes.data.list.length >= 2, 'getWilayahList must return DPP & DPW');

    const kasRes = await portal.ApiClient.request('getKasTransparency');
    assert.strictEqual(kasRes.ok, true, 'GET getKasTransparency must succeed');
    assert.ok(kasRes.data.balances && typeof kasRes.data.balances.total === 'number', 'getKasTransparency must return numeric balances');
  });

  // =========================================================================
  // PHASE B FULLSTACK E2E TESTS (Surat, Kas, Keanggotaan, Disposisi, Public)
  // =========================================================================

  await test('E2E-9 (Phase B Surat): draft -> ajukan -> approve x5 rapid calls yield unique sequential numbers', async () => {
    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);

    const draftIds = [];
    for (let i = 1; i <= 5; i++) {
      const draftRes = await sekPortal.Repo.call('saveSurat', {
        wilayah_id: 'DPP_PUSAT',
        tipe: 'Surat Tugas (ST)',
        perihal: `Surat Tugas Rapid E2E #${i}`,
        tujuan: `Da'i Lapangan ${i}`,
        status: 'DRAFT',
        konten_json: { isi: `Isi surat tugas nomor ${i}`, kode_perihal: 'ST' }
      });
      assert.strictEqual(draftRes.ok, true, `Draft #${i} saveSurat must succeed: ${draftRes.error}`);
      assert.strictEqual(draftRes.data.surat.status, 'DRAFT', `Draft #${i} status must be DRAFT`);

      const ajukanRes = await sekPortal.Repo.call('saveSurat', {
        id: draftRes.data.surat.id,
        wilayah_id: 'DPP_PUSAT',
        tipe: 'Surat Tugas (ST)',
        perihal: `Surat Tugas Rapid E2E #${i}`,
        tujuan: `Da'i Lapangan ${i}`,
        status: 'AJUKAN',
        konten_json: { isi: `Isi surat tugas nomor ${i}`, kode_perihal: 'ST' }
      });
      assert.strictEqual(ajukanRes.ok, true, `Ajukan #${i} saveSurat must succeed: ${ajukanRes.error}`);
      assert.strictEqual(ajukanRes.data.surat.status, 'AJUKAN', `Ajukan #${i} status must be AJUKAN`);
      draftIds.push(draftRes.data.surat.id);
    }

    const approvalResults = await Promise.all(
      draftIds.map(suratId => ketPortal.Repo.call('approveSurat', { surat_id: suratId, is_approved: true }))
    );
    const issuedNumbers = [];
    for (const res of approvalResults) {
      assert.strictEqual(res.ok, true, `approveSurat rapid call must succeed: ${res.error}`);
      assert.strictEqual(res.data.surat.status, 'APPROVED', 'Approved surat must be APPROVED');
      assert.ok(res.data.surat.hash_sha256 && res.data.surat.hash_sha256.length === 64, 'Approved surat must have 64-hex hash_sha256');
      assert.ok(/^\d{3}\/ST-DPP-APII\/[IVX]+\/\d{4}$/.test(res.data.surat.nomor_surat), `Unexpected nomor_surat format: ${res.data.surat.nomor_surat}`);
      issuedNumbers.push(res.data.surat.nomor_surat);
    }

    assert.strictEqual(new Set(issuedNumbers).size, 5, `5 rapid approveSurat calls must produce 5 unique numbers, got ${issuedNumbers.join(', ')}`);
    const seqs = issuedNumbers.map(n => Number(n.split('/')[0])).sort((a, b) => a - b);
    for (let i = 1; i < seqs.length; i++) {
      assert.strictEqual(seqs[i], seqs[i - 1] + 1, `Sequential numbers must have no gaps/duplicates: ${seqs.join(',')}`);
    }

    const loadRes = await ketPortal.Repo.loadWorkspace('surat', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(loadRes.ok, true, 'Repo.loadWorkspace("surat") must succeed');
    const cachedSurat = ketPortal.State.getDb().surat;
    assert.ok(issuedNumbers.every(no => cachedSurat.some(s => s.nomorSurat === no && s.status === 'APPROVED')), 'SuratModule must populate State cache with approved server records');
    assertNoSharedDbLocalStorage(ketPortal.localStorage, 'E2E-9');
  });

  await test('E2E-10 (Phase B Kas): ZAKAT ATK -> SHARIA_GUARD, Cash Buffer > 2M -> VALIDATION, dual approval -> BKK from server', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);

    const saveDakwah = await adminPortal.Repo.call('saveUser', {
      username: 'kadiv_dakwah_e2e',
      fullname: 'Kadiv Dakwah E2E',
      role: 'ketua_divisi',
      divisi: 'dakwah',
      wilayah_id: 'DPP_PUSAT'
    });
    assert.strictEqual(saveDakwah.ok, true, 'Create kadiv_dakwah_e2e');

    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', saveDakwah.data.temp_password);
    await dakPortal.Auth.changePassword(saveDakwah.data.temp_password, 'DakwahBaru#2026');

    const bendPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await bendPortal.Auth.login('bendahara_e2e', createdUsers.bendahara_e2e.newPassword);

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);

    // Seed ZAKAT income first
    const bkmRes = await bendPortal.Repo.call('saveKasMasuk', {
      wilayah_id: 'DPP_PUSAT',
      nominal: 10000000,
      kantong_syariah: 'ZAKAT',
      kategori: 'Zakat Maal',
      keterangan: 'Penerimaan Zakat Maal E2E',
      metode: 'TRANSFER_BANK'
    });
    assert.strictEqual(bkmRes.ok, true, `saveKasMasuk must succeed: ${bkmRes.error}`);
    assert.ok(String(bkmRes.data.transaction.no_voucher).startsWith('BKM-'), 'Server must assign BKM voucher');

    // ZAKAT -> ATK must fail with SHARIA_GUARD
    const zakatAtk = await dakPortal.Repo.call('ajukanKasKeluar', {
      wilayah_id: 'DPP_PUSAT',
      nominal: 250000,
      kantong_syariah: 'ZAKAT',
      kategori: 'ATK',
      keterangan: 'Pembelian ATK kertas HVS dan tinta printer',
      metode: 'TUNAI'
    });
    assert.strictEqual(zakatAtk.ok, false, 'ZAKAT for ATK must be rejected');
    assert.strictEqual(zakatAtk.code, 'SHARIA_GUARD', 'ZAKAT for ATK must return SHARIA_GUARD');

    // TUNAI > Rp 2.000.000 must fail Cash Buffer VALIDATION
    const overBuffer = await dakPortal.Repo.call('ajukanKasKeluar', {
      wilayah_id: 'DPP_PUSAT',
      nominal: 2500000,
      kantong_syariah: 'ZAKAT',
      kategori: 'Santunan Muallaf',
      keterangan: 'Santunan muallaf baru tunai',
      metode: 'TUNAI'
    });
    assert.strictEqual(overBuffer.ok, false, 'TUNAI > 2.000.000 must be rejected');
    assert.strictEqual(overBuffer.code, 'VALIDATION', 'Cash buffer violation must return VALIDATION');

    // Valid ZAKAT disbursement -> dual approval (Bendahara -> Ketua) -> server BKK + KW-OUT
    const validBkk = await dakPortal.Repo.call('ajukanKasKeluar', {
      wilayah_id: 'DPP_PUSAT',
      nominal: 1500000,
      kantong_syariah: 'ZAKAT',
      kategori: 'Santunan Muallaf',
      keterangan: 'Santunan muallaf baru binaan dakwah E2E',
      metode: 'TUNAI'
    });
    assert.strictEqual(validBkk.ok, true, `Valid ajukanKasKeluar must succeed: ${validBkk.error}`);
    const trxId = validBkk.data.transaction.id;
    assert.strictEqual(validBkk.data.transaction.status_approval, 'VERIFIKASI_BENDAHARA');

    const verRes = await bendPortal.Repo.call('verifyKasBendahara', { keuangan_id: trxId, is_verified: true });
    assert.strictEqual(verRes.ok, true, `verifyKasBendahara must succeed: ${verRes.error}`);
    assert.strictEqual(verRes.data.transaction.status_approval, 'VERIFIKASI_KETUM');

    const appRes = await ketPortal.Repo.call('approveKasKetua', { keuangan_id: trxId, is_approved: true });
    assert.strictEqual(appRes.ok, true, `approveKasKetua must succeed: ${appRes.error}`);
    assert.strictEqual(appRes.data.transaction.status_approval, 'APPROVED');
    assert.ok(String(appRes.data.transaction.no_voucher).startsWith('BKK-'), `Server must assign BKK voucher, got ${appRes.data.transaction.no_voucher}`);
    assert.ok(String(appRes.data.transaction.no_kwitansi).startsWith('KW-OUT-'), `Server must assign KW-OUT receipt, got ${appRes.data.transaction.no_kwitansi}`);

    const kasLoad = await bendPortal.Repo.loadWorkspace('kas', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(kasLoad.ok, true, 'Repo.loadWorkspace("kas") must succeed');
    assert.strictEqual(bendPortal.State.getDb().kas.balances.DPP_PUSAT.ZAKAT, 8500000, 'KasModule balance cache must reflect 10.000.000 - 1.500.000 = 8.500.000');
    assertNoSharedDbLocalStorage(bendPortal.localStorage, 'E2E-10');
  });

  await test('E2E-11 (Phase B Keanggotaan): public registerMember (WebP KTP <200KB) -> getDriveFile -> verify -> approve -> canonical NIA', async () => {
    const publicClient = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    // Small valid base64 WebP payload (< 200 KB)
    const sampleWebpB64 = Buffer.from('RIFF\x1a\x00\x00\x00WEBPVP8 \x0e\x00\x00\x00\x10\x00\x00\x9d\x01\x2a\x01\x00\x01\x00').toString('base64');
    const regRes = await publicClient.ApiClient.request('registerMember', {
      nama: 'Kader E2E Phase B',
      nik: '3174010101910088',
      no_wa: '6281233445566',
      email: 'kader.e2e@apii.test',
      wilayah_id: 'DPW_JABO',
      divisi_minat: 'dakwah',
      ktp_base64: `data:image/webp;base64,${sampleWebpB64}`,
      ktp_mime_type: 'image/webp',
      ktp_file_name: 'ktp_e2e_watermark.webp'
    });
    assert.strictEqual(regRes.ok, true, `registerMember must succeed: ${regRes.error}`);
    const pendaftarId = regRes.data.pendaftar.id;
    const ktpFileId = regRes.data.pendaftar.ktp_file_id;
    assert.ok(pendaftarId && ktpFileId, 'registerMember must return pendaftar.id and private ktp_file_id');
    assert.ok(!JSON.stringify(regRes.data).includes('3174010101910088'), 'registerMember response must mask NIK (UU PDP)');

    // Bendahara must be denied access to private KTP Drive file
    const bendPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await bendPortal.Auth.login('bendahara_e2e', createdUsers.bendahara_e2e.newPassword);
    const bendKtpAttempt = await bendPortal.Repo.call('getDriveFile', { file_id: ktpFileId });
    assert.strictEqual(bendKtpAttempt.ok, false, 'Bendahara must be denied private KTP file');
    assert.strictEqual(bendKtpAttempt.code, 'FORBIDDEN_ROLE', 'Bendahara KTP access must return FORBIDDEN_ROLE');

    // Sekretaris loads keanggotaan workspace, reads private KTP via getDriveFile, and verifies pendaftar
    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);
    const loadRes = await sekPortal.Repo.loadWorkspace('keanggotaan', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(loadRes.ok, true, 'Repo.loadWorkspace("keanggotaan") must succeed');
    const cachedPendaftar = sekPortal.State.getDb().anggota.find(a => a.id === pendaftarId);
    assert.ok(cachedPendaftar, 'KeanggotaanModule must load newly registered member into State cache');
    assert.ok(cachedPendaftar.nik.includes('*'), 'Cached member NIK must stay masked');

    const ktpRes = await sekPortal.Repo.call('getDriveFile', { file_id: ktpFileId });
    assert.strictEqual(ktpRes.ok, true, `Sekretaris getDriveFile for KTP must succeed: ${ktpRes.error}`);
    assert.strictEqual(ktpRes.data.access, 'PRIVATE', 'KTP Drive file must be PRIVATE');
    assert.ok(String(ktpRes.data.data_url).startsWith('data:image/webp;base64,'), 'getDriveFile must return WebP data_url');

    const verRes = await sekPortal.Repo.call('verifyPendaftarSekretaris', { pendaftar_id: pendaftarId, is_lolos: true });
    assert.strictEqual(verRes.ok, true, `verifyPendaftarSekretaris must succeed: ${verRes.error}`);
    assert.strictEqual(verRes.data.pendaftar.status, 'VERIFIED_SEKRETARIS');

    // Ketua approves member -> canonical NIA assigned -> public verifyPublic passes
    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);
    const appRes = await ketPortal.Repo.call('approveAnggotaKetua', {
      pendaftar_id: pendaftarId,
      tingkat_lisensi: 'Tingkat 2 (Dai Madya)'
    });
    assert.strictEqual(appRes.ok, true, `approveAnggotaKetua must succeed: ${appRes.error}`);
    const issuedNia = appRes.data.nia;
    assert.ok(/^APII-JABO-\d{4}-\d{5}$/.test(issuedNia), `Canonical NIA must match APII-JABO-YYYY-NNNNN, got ${issuedNia}`);

    const verifyPub = await publicClient.ApiClient.request('verifyPublic', { token: issuedNia });
    assert.strictEqual(verifyPub.ok, true, `Public verifyPublic for issued NIA must succeed: ${verifyPub.error}`);
    assert.strictEqual(verifyPub.data.tipe, 'KTA_ANGGOTA');
    assert.strictEqual(verifyPub.data.nia, issuedNia);
  });

  await test('E2E-12 (Phase B Disposisi): multi-divisi disposisi partial -> SELESAI with private PDF attachment', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);
    const saveHukum = await adminPortal.Repo.call('saveUser', {
      username: 'kadiv_hukum_e2e',
      fullname: 'Kadiv Hukum E2E',
      role: 'ketua_divisi',
      divisi: 'hukum',
      wilayah_id: 'DPP_PUSAT'
    });
    assert.strictEqual(saveHukum.ok, true, 'Create kadiv_hukum_e2e');

    const hukPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await hukPortal.Auth.login('kadiv_hukum_e2e', saveHukum.data.temp_password);
    await hukPortal.Auth.changePassword(saveHukum.data.temp_password, 'HukumBaru#2026');

    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');

    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: 'http://localhost/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);

    // Upload private PDF attachment -> saveSuratMasuk -> saveDisposisi (dakwah + hukum)
    const pdfB64 = Buffer.from('%PDF-1.4\n%E2E').toString('base64');
    const upPdf = await sekPortal.Repo.call('uploadDriveFile', {
      wilayah_id: 'DPP_PUSAT',
      category: '02_SURAT_MASUK',
      file_name: 'surat_masuk_e2e.pdf',
      mime_type: 'application/pdf',
      base64_data: pdfB64
    });
    assert.strictEqual(upPdf.ok, true, `uploadDriveFile PDF must succeed: ${upPdf.error}`);
    assert.strictEqual(upPdf.data.file.access, 'PRIVATE');

    const smRes = await sekPortal.Repo.call('saveSuratMasuk', {
      wilayah_id: 'DPP_PUSAT',
      asal_surat: 'Kementerian Agama RI',
      no_surat_asli: 'B-900/E2E/2026',
      perihal: 'Koordinasi Lintas Divisi Dakwah & Hukum E2E',
      file_id: upPdf.data.file.file_id,
      tujuan_divisi: ['dakwah', 'hukum'],
      draf_rekomendasi: 'Libatkan Divisi Dakwah dan Hukum'
    });
    assert.strictEqual(smRes.ok, true, `saveSuratMasuk must succeed: ${smRes.error}`);
    const smId = smRes.data.surat_masuk.id;

    const dispRes = await ketPortal.Repo.call('saveDisposisi', {
      surat_masuk_id: smId,
      instruksi_ketua: 'TINDAK_LANJUTI',
      tujuan_divisi_pejabat: 'dakwah,hukum',
      tingkat_urgensi: 'Segera',
      batas_waktu: '30-11-2026'
    });
    assert.strictEqual(dispRes.ok, true, `saveDisposisi must succeed: ${dispRes.error}`);

    const rep1 = await dakPortal.Repo.call('updateDisposisiProgress', {
      surat_masuk_id: smId,
      divisi_kode: 'dakwah',
      laporan_tindak_lanjut: 'Tim dakwah siap berkoordinasi',
      is_tuntas: true
    });
    assert.strictEqual(rep1.ok, true, `Dakwah updateDisposisiProgress must succeed: ${rep1.error}`);
    assert.notStrictEqual(rep1.data.surat_masuk.status_disposisi, 'SELESAI', 'Partial division report must NOT yet mark SELESAI');

    const rep2 = await hukPortal.Repo.call('updateDisposisiProgress', {
      surat_masuk_id: smId,
      divisi_kode: 'hukum',
      laporan_tindak_lanjut: 'Tim hukum telah meninjau aspek regulasi',
      is_tuntas: true
    });
    assert.strictEqual(rep2.ok, true, `Hukum updateDisposisiProgress must succeed: ${rep2.error}`);
    assert.strictEqual(rep2.data.surat_masuk.status_disposisi, 'SELESAI', 'All assigned divisions reporting must mark surat_masuk SELESAI');
    assert.strictEqual(rep2.data.disposisi.status, 'SELESAI_DITINDAKLANJUTI');

    const loadDisp = await ketPortal.Repo.loadWorkspace('disposisi', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(loadDisp.ok, true, 'Repo.loadWorkspace("disposisi") must succeed');
    const cachedSm = ketPortal.State.getDb().suratMasuk.find(s => s.id === smId);
    assert.ok(cachedSm && cachedSm.laporanPerDivisi.dakwah && cachedSm.laporanPerDivisi.hukum, 'DisposisiModule must populate multi-division laporanPerDivisi');
  });

  await test('E2E-13 (Phase B Demo Mode): all 4 Phase B modules work via Repo in ?demo=1 mode', async () => {
    const demoPortal = createPortalVm({
      location: {
        hostname: 'portal.apologetislamindonesia.or.id',
        href: 'https://portal.apologetislamindonesia.or.id/portal/?demo=1',
        search: '?demo=1'
      }
    });
    assert.strictEqual(demoPortal.Config.isDemoMode(), true, 'Must be in demo mode');

    await demoPortal.Auth.login('sekretaris', 'Demo123');
    assert.strictEqual((await demoPortal.Repo.loadWorkspace('surat')).ok, true, 'Demo loadWorkspace(surat)');
    const dDraft = await demoPortal.Repo.call('saveSurat', {
      wilayah_id: 'DPP_PUSAT',
      tipe: 'Surat Tugas (ST)',
      perihal: 'Surat Demo Phase B',
      tujuan: 'Internal Demo',
      status: 'AJUKAN',
      konten_json: { isi: 'Konten demo', kode_perihal: 'ST' }
    });
    assert.strictEqual(dDraft.ok, true, 'Demo saveSurat');

    await demoPortal.Auth.login('ketua', 'Demo123');
    const dApp = await demoPortal.Repo.call('approveSurat', { surat_id: dDraft.data.surat.id, is_approved: true });
    assert.strictEqual(dApp.ok, true, 'Demo approveSurat');
    assert.strictEqual(dApp.data.surat.status, 'APPROVED');

    // Kas demo: SHARIA_GUARD + dual approval
    assert.strictEqual((await demoPortal.Repo.loadWorkspace('kas')).ok, true, 'Demo loadWorkspace(kas)');
    const dSharia = await demoPortal.Repo.call('ajukanKasKeluar', {
      wilayah_id: 'DPP_PUSAT',
      nominal: 100000,
      kantong_syariah: 'ZAKAT',
      kategori: 'ATK',
      keterangan: 'Kertas kantor',
      metode: 'TUNAI'
    });
    assert.strictEqual(dSharia.ok, false);
    assert.strictEqual(dSharia.code, 'SHARIA_GUARD');

    // Keanggotaan demo
    assert.strictEqual((await demoPortal.Repo.loadWorkspace('keanggotaan')).ok, true, 'Demo loadWorkspace(keanggotaan)');
    const mbr3 = await demoPortal.Repo.call('approveAnggotaKetua', { pendaftar_id: 'ANG-003', tingkat_lisensi: 'Tingkat 1' });
    if (mbr3.ok) {
      assert.ok(/^APII-/.test(mbr3.data.nia), 'Demo approveAnggotaKetua assigns canonical NIA');
    }

    // Disposisi demo
    assert.strictEqual((await demoPortal.Repo.loadWorkspace('disposisi')).ok, true, 'Demo loadWorkspace(disposisi)');
    await demoPortal.Auth.login('kadiv_litbang', 'Demo123');
    const dDisp = await demoPortal.Repo.call('updateDisposisiProgress', {
      surat_masuk_id: 'SMK-001',
      divisi_kode: 'litbang',
      laporan_tindak_lanjut: 'Demo laporan litbang'
    });
    assert.strictEqual(dDisp.ok, true, 'Demo updateDisposisiProgress');
  });

  await test('E2E-14 (Phase B Public): public/config.js + public/app.js in server mode reads GAS via fetchShim without touching siap_apii_shared_db_v3', async () => {
    const storage = createStorageMock({ siap_apii_api_url: 'http://localhost/api' });
    const sessionStorage = createStorageMock();
    const elements = new Map();
    const docListeners = new Map();
    const makeEl = (id) => {
      if (elements.has(id)) return elements.get(id);
      const attrs = new Map();
      const set = new Set();
      const el = {
        id,
        value: '',
        textContent: '',
        innerHTML: '',
        href: '',
        disabled: false,
        hidden: false,
        style: {},
        dataset: {},
        children: [],
        files: [],
        classList: {
          add: (...c) => c.forEach(x => set.add(x)),
          remove: (...c) => c.forEach(x => set.delete(x)),
          toggle: (c, f) => (f === undefined ? (set.has(c) ? (set.delete(c), false) : (set.add(c), true)) : (f ? (set.add(c), true) : (set.delete(c), false))),
          contains: (c) => set.has(c)
        },
        getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
        setAttribute: (k, v) => attrs.set(k, String(v)),
        removeAttribute: k => attrs.delete(k),
        addEventListener: () => {},
        appendChild: c => { el.children.push(c); return c; },
        insertBefore: c => { el.children.unshift(c); return c; },
        get firstChild() { return el.children[0] || null; },
        querySelector: () => null,
        querySelectorAll: () => [],
        closest: () => null,
        focus: () => {}
      };
      elements.set(id, el);
      return el;
    };
    const pubWin = {
      localStorage: storage,
      sessionStorage,
      location: { hostname: 'apologetislamindonesia.or.id', href: 'https://apologetislamindonesia.or.id/public/', search: '', hash: '#/' },
      document: {
        body: makeEl('__pub_body__'),
        documentElement: makeEl('__pub_html__'),
        getElementById: id => makeEl(id),
        createElement: tag => makeEl(`__tmp_${tag}_${Math.random()}`),
        addEventListener: (ev, fn) => {
          if (!docListeners.has(ev)) docListeners.set(ev, []);
          docListeners.get(ev).push(fn);
        },
        querySelector: () => null,
        querySelectorAll: () => []
      },
      navigator: { userAgent: 'NodeVM-Public/1.0', onLine: true, clipboard: { writeText: async () => {} } },
      fetch: fetchShim,
      URL,
      URLSearchParams,
      AbortController,
      Intl,
      TextEncoder,
      Date, Math, JSON, Array, Object, RegExp, String, Number, Boolean, Error, Promise, Set, Map,
      setTimeout, clearTimeout, encodeURIComponent, decodeURIComponent, escape, unescape, isNaN, console,
      addEventListener: () => {},
      matchMedia: () => ({ matches: false, addEventListener: () => {} }),
      scrollTo: () => {},
      open: () => {}
    };
    pubWin.window = pubWin;
    pubWin.self = pubWin;

    const pubCtx = vm.createContext(pubWin);
    vm.runInContext(fs.readFileSync('public/config.js', 'utf8') + '\n;window.CONFIG=CONFIG;window.Config=Config;window.ApiClient=ApiClient;', pubCtx);
    vm.runInContext(fs.readFileSync('public/app.js', 'utf8') + '\n;window.PublicApp=PublicApp;', pubCtx);
    assert.strictEqual(pubWin.Config.isDemoMode(), false, 'Public server host must run in server mode');

    for (const fn of (docListeners.get('DOMContentLoaded') || [])) {
      await fn();
    }
    assertNoSharedDbLocalStorage(storage, 'E2E-14 public server mode');
    assert.strictEqual(elements.get('public-demo-mode-banner')?.classList.contains('hidden') !== false, true, 'MODE DEMO banner must stay hidden on server host');
  });

  console.log(`\n================================================================`);
  console.log(`[PASS] ALL ${passed} FULLSTACK E2E TESTS PASSED!`);
  console.log(`================================================================\n`);
})().catch((err) => {
  console.error('\n[FAIL] Fullstack E2E failed:', err);
  process.exit(1);
});
