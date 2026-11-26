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

  console.log(`\n================================================================`);
  console.log(`[PASS] ALL ${passed} FULLSTACK E2E TESTS PASSED!`);
  console.log(`================================================================\n`);
})().catch((err) => {
  console.error('\n[FAIL] Fullstack E2E failed:', err);
  process.exit(1);
});
