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
  'portal/modules/proker.js',
  'portal/modules/keanggotaan.js',
  'portal/modules/advokasi.js',
  'portal/modules/muallaf.js',
  'portal/modules/maktabah.js',
  'portal/modules/dashboard.js',
  'portal/modules/sistem.js',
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
    hostname: locationOpts.hostname || 'portal.apologetislamindonesia.org',
    href: locationOpts.href || 'https://portal.apologetislamindonesia.org/portal/',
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
  const capturedAdminPass = (gas.setupResult && gas.setupResult.data && gas.setupResult.data.temp_password) || '';

  await test('E2E-1: setup() generates random superadmin password without logging it & guards seedDevFixtures_()', async () => {
    assert.ok(capturedAdminPass && capturedAdminPass.length >= 12, 'setup() must return random superadmin temp_password');
    assert.ok(!gas.logs.join('\n').includes(capturedAdminPass), 'setup() must NOT print plaintext superadmin password to Logger.log');
    assert.notStrictEqual(capturedAdminPass, 'Demo123', 'setup() superadmin password must NOT be Demo123');
    assert.notStrictEqual(capturedAdminPass, 'APII@Admin2026', 'setup() superadmin password must NOT be hardcoded APII@Admin2026');
    assert.throws(() => gas.context.seedDevFixtures_(), /FORBIDDEN|ALLOW_DEV_SEED/i, 'seedDevFixtures_() must fail without ALLOW_DEV_SEED=TRUE');

    const portal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
        initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
    const sekBlockedUp = await sekPortal.Repo.call('uploadDriveFile', {
      wilayah_id: 'DPP_PUSAT',
      category: '05_BERKAS_KTA',
      file_name: 'ktp_dpp_blocked.png',
      mime_type: 'image/png',
      base64_data: smallPngB64,
      is_ktp: true
    });
    assert.strictEqual(sekBlockedUp.ok, false, 'F-02: Non-superadmin uploadDriveFile must be rejected');
    assert.strictEqual(sekBlockedUp.code, 'FORBIDDEN_ROLE', 'F-02: uploadDriveFile by sekretaris must return FORBIDDEN_ROLE');

    const dppFileRes = await adminPortal.Repo.call('uploadDriveFile', {
      wilayah_id: 'DPP_PUSAT',
      category: '05_BERKAS_KTA',
      file_name: 'ktp_dpp_secret.png',
      mime_type: 'image/png',
      base64_data: smallPngB64,
      is_ktp: true
    });
    assert.strictEqual(dppFileRes.ok, true, `Superadmin uploadDriveFile must succeed: ${dppFileRes.error}`);
    const dppFileId = dppFileRes.data.file.file_id;

    // DPW Ketua logs in and attempts to switch tenant / read DPP file / approve DPP surat
    const dpwPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dpwPortal.Auth.login('ketua_dpw_e2e', saveDpwKetua.data.temp_password);
    await dpwPortal.Auth.changePassword(saveDpwKetua.data.temp_password, 'KetuaDpwBaru#2026');

    const switchAttempt = await dpwPortal.Auth.onTenantChanged('DPP_PUSAT', 'surat');
    assert.strictEqual(switchAttempt.ok, false, 'DPW user Auth.onTenantChanged("DPP_PUSAT") must be rejected');
    assert.strictEqual(switchAttempt.code, 'FORBIDDEN_TENANT', 'Tenant switch must return FORBIDDEN_TENANT');

    const dpwSuratRead = await dpwPortal.Repo.call('getSuratList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(dpwSuratRead.ok, false, 'v3.3.0 strict tenant: DPW user requesting DPP_PUSAT must fail');
    assert.strictEqual(dpwSuratRead.code, 'FORBIDDEN_TENANT', 'DPW user requesting DPP_PUSAT must return FORBIDDEN_TENANT');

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
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    const loginRes = await portal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);
    assert.strictEqual(loginRes.ok, true, 'Ketua login must succeed');
    const activeToken = loginRes.session.token;

    // Expire hashed token directly inside Sheet_Sessions (set expires_at to past date 01-01-2020)
    gas.context.dbUpdate('Sheet_Sessions', gas.context.COL_SESSIONS.TOKEN, gas.context.sha256Hex_(activeToken), {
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
      gas.context.sha256Hex_(expiredToken2),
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
        siap_apii_api_url: '/api',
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
        hostname: 'portal.apologetislamindonesia.org',
        href: 'https://portal.apologetislamindonesia.org/portal/'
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
        hostname: 'portal.apologetislamindonesia.org',
        href: 'https://portal.apologetislamindonesia.org/portal/?demo=1',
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
        hostname: 'portal.apologetislamindonesia.org',
        href: 'https://portal.apologetislamindonesia.org/portal/?demo=0',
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', saveDakwah.data.temp_password);
    await dakPortal.Auth.changePassword(saveDakwah.data.temp_password, 'DakwahBaru#2026');

    const bendPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await bendPortal.Auth.login('bendahara_e2e', createdUsers.bendahara_e2e.newPassword);

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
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

  await test('E2E-11 (Phase B Keanggotaan): public registerMember (UU PDP + WebP KTP <200KB) -> getDriveFile -> verify -> approve -> canonical NIA', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);
    const saveDpwSek = await adminPortal.Repo.call('saveUser', {
      username: 'sekretaris_dpw_e2e',
      fullname: 'Sekretaris DPW Jabo E2E',
      role: 'sekretaris',
      wilayah_id: 'DPW_JABO'
    });
    assert.strictEqual(saveDpwSek.ok, true, 'Create sekretaris_dpw_e2e');

    const publicClient = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    // Small valid base64 WebP payload (< 200 KB)
    const sampleWebpB64 = Buffer.from('RIFF\x1a\x00\x00\x00WEBPVP8 \x0e\x00\x00\x00\x10\x00\x00\x9d\x01\x2a\x01\x00\x01\x00').toString('base64');
    const regNoConsent = await publicClient.ApiClient.request('registerMember', {
      nama: 'Kader Tanpa Persetujuan',
      nik: '3174010101910087',
      no_wa: '6281233445565',
      wilayah_id: 'DPW_JABO'
    });
    assert.strictEqual(regNoConsent.ok, false, 'W-04: registerMember without pdp_consent_accepted must fail');

    const regRes = await publicClient.ApiClient.request('registerMember', {
      nama: 'Kader E2E Phase B',
      nik: '3174010101910088',
      no_wa: '6281233445566',
      email: 'kader.e2e@apii.test',
      wilayah_id: 'DPW_JABO',
      divisi_minat: 'dakwah',
      pdp_consent_accepted: true,
      pdp_consent_version: 'v1.0',
      ktp_base64: `data:image/webp;base64,${sampleWebpB64}`,
      ktp_mime_type: 'image/webp',
      ktp_file_name: 'ktp_e2e_watermark.webp'
    });
    assert.strictEqual(regRes.ok, true, `registerMember must succeed: ${regRes.error}`);
    const pendaftarId = regRes.data.pendaftar.id;
    const ktpFileId = regRes.data.pendaftar.ktp_file_id;
    assert.ok(pendaftarId && ktpFileId, 'registerMember must return pendaftar.id and private ktp_file_id');
    assert.ok(!JSON.stringify(regRes.data).includes('3174010101910088'), 'registerMember response must mask NIK (UU PDP)');

    // DPP Bendahara must be denied cross-tenant DPW KTP file (FORBIDDEN_TENANT), and non-BPH Kadiv Dakwah denied (FORBIDDEN_ROLE, F-13)
    const bendPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await bendPortal.Auth.login('bendahara_e2e', createdUsers.bendahara_e2e.newPassword);
    const bendKtpAttempt = await bendPortal.Repo.call('getDriveFile', { file_id: ktpFileId });
    assert.strictEqual(bendKtpAttempt.ok, false, 'DPP Bendahara must be denied DPW private KTP file');
    assert.strictEqual(bendKtpAttempt.code, 'FORBIDDEN_TENANT', 'Cross-tenant Bendahara KTP access must return FORBIDDEN_TENANT');

    const dakKtpPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakKtpPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');
    const dakKtpAttempt = await dakKtpPortal.Repo.call('getDriveFile', { file_id: ktpFileId });
    assert.strictEqual(dakKtpAttempt.ok, false, 'Non-BPH Kadiv Dakwah must be denied private KTP file');
    assert.strictEqual(dakKtpAttempt.code, 'FORBIDDEN_ROLE', 'Non-BPH Kadiv Dakwah KTP access must return FORBIDDEN_ROLE');

    // DPP Sekretaris must be rejected from verifying DPW_JABO pendaftar (F-11)
    const dppSekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dppSekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);
    const crossSekVer = await dppSekPortal.Repo.call('verifyPendaftarSekretaris', { pendaftar_id: pendaftarId, is_lolos: true });
    assert.strictEqual(crossSekVer.ok, false, 'F-11: DPP Sekretaris must be blocked from verifying DPW_JABO pendaftar');
    assert.strictEqual(crossSekVer.code, 'FORBIDDEN_TENANT', 'F-11: Cross-tenant verifyPendaftarSekretaris must return FORBIDDEN_TENANT');

    // DPW Sekretaris loads keanggotaan workspace, reads private KTP via getDriveFile, and verifies pendaftar
    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await sekPortal.Auth.login('sekretaris_dpw_e2e', saveDpwSek.data.temp_password);
    await sekPortal.Auth.changePassword(saveDpwSek.data.temp_password, 'SekDpwBaru#2026');
    const loadRes = await sekPortal.Repo.loadWorkspace('keanggotaan', { tenant: 'DPW_JABO' });
    assert.strictEqual(loadRes.ok, true, 'Repo.loadWorkspace("keanggotaan") must succeed');
    const cachedPendaftar = sekPortal.State.getDb().anggota.find(a => a.id === pendaftarId);
    assert.ok(cachedPendaftar, 'KeanggotaanModule must load newly registered member into State cache');
    assert.ok(cachedPendaftar.nik.includes('*'), 'Cached member NIK must stay masked');

    const ktpRes = await sekPortal.Repo.call('getDriveFile', { file_id: ktpFileId });
    assert.strictEqual(ktpRes.ok, true, `DPW Sekretaris getDriveFile for KTP must succeed: ${ktpRes.error}`);
    assert.strictEqual(ktpRes.data.access, 'PRIVATE', 'KTP Drive file must be PRIVATE');
    assert.ok(String(ktpRes.data.data_url).startsWith('data:image/webp;base64,'), 'getDriveFile must return WebP data_url');

    const verRes = await sekPortal.Repo.call('verifyPendaftarSekretaris', { pendaftar_id: pendaftarId, is_lolos: true });
    assert.strictEqual(verRes.ok, true, `DPW verifyPendaftarSekretaris must succeed: ${verRes.error}`);
    assert.strictEqual(verRes.data.pendaftar.status, 'VERIFIED_SEKRETARIS');

    // DPP Ketua must be blocked from approving DPW_JABO member (F-11); DPW Ketua approves -> canonical NIA -> public verifyPublic passes
    const dppKetPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dppKetPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);
    const crossAppRes = await dppKetPortal.Repo.call('approveAnggotaKetua', { pendaftar_id: pendaftarId, tingkat_lisensi: 'Tingkat 2 (Dai Madya)' });
    assert.strictEqual(crossAppRes.ok, false, 'F-11: DPP Ketua must be blocked from approving DPW_JABO KTA');
    assert.strictEqual(crossAppRes.code, 'FORBIDDEN_TENANT', 'F-11: Cross-tenant approveAnggotaKetua must return FORBIDDEN_TENANT');

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await ketPortal.Auth.login('ketua_dpw_e2e', 'KetuaDpwBaru#2026');
    const appRes = await ketPortal.Repo.call('approveAnggotaKetua', {
      pendaftar_id: pendaftarId,
      tingkat_lisensi: 'Tingkat 2 (Dai Madya)'
    });
    assert.strictEqual(appRes.ok, true, `DPW approveAnggotaKetua must succeed: ${appRes.error}`);
    const issuedNia = appRes.data.nia;
    assert.ok(/^APII-JABO-\d{4}-\d{5}$/.test(issuedNia), `Canonical NIA must match APII-JABO-YYYY-NNNNN, got ${issuedNia}`);

    const verPubDisabled = await publicClient.ApiClient.request('verifyPublic', { token: issuedNia });
    assert.strictEqual(verPubDisabled.ok, false, 'v3.4.0 default verifyPublic must fail when PUBLIC_SHOW_VERIFIKASI is false');
    assert.strictEqual(verPubDisabled.code, 'FEATURE_DISABLED', 'v3.4.0 default verifyPublic must return FEATURE_DISABLED');

    const enableVerifRes = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'true' }
    });
    assert.strictEqual(enableVerifRes.ok, true, `Superadmin saveSettings PUBLIC_SHOW_VERIFIKASI='true' must succeed: ${enableVerifRes.error}`);

    const verifyPub = await publicClient.ApiClient.request('verifyPublic', { token: issuedNia });
    assert.strictEqual(verifyPub.ok, true, `Public verifyPublic for issued NIA must succeed when enabled: ${verifyPub.error}`);
    assert.strictEqual(verifyPub.data.tipe, 'KTA_ANGGOTA');
    assert.strictEqual(verifyPub.data.nia, issuedNia);

    const disableVerifRes = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'false' }
    });
    assert.strictEqual(disableVerifRes.ok, true, `Superadmin saveSettings PUBLIC_SHOW_VERIFIKASI='false' must succeed: ${disableVerifRes.error}`);
  });

  await test('E2E-12 (Phase B Disposisi): multi-divisi disposisi partial -> SELESAI with private PDF attachment', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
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
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await hukPortal.Auth.login('kadiv_hukum_e2e', saveHukum.data.temp_password);
    await hukPortal.Auth.changePassword(saveHukum.data.temp_password, 'HukumBaru#2026');

    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');

    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);

    // Inline base64 PDF attachment via saveSuratMasuk -> saveDisposisi (dakwah + hukum)
    const pdfB64 = Buffer.from('%PDF-1.4\n%E2E').toString('base64');
    const smRes = await sekPortal.Repo.call('saveSuratMasuk', {
      wilayah_id: 'DPP_PUSAT',
      asal_surat: 'Kementerian Agama RI',
      no_surat_asli: 'B-900/E2E/2026',
      perihal: 'Koordinasi Lintas Divisi Dakwah & Hukum E2E',
      pdf_base64: `data:application/pdf;base64,${pdfB64}`,
      file_name: 'surat_masuk_e2e.pdf',
      mime_type: 'application/pdf',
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
        hostname: 'portal.apologetislamindonesia.org',
        href: 'https://portal.apologetislamindonesia.org/portal/?demo=1',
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

    // Keanggotaan demo (MBR-004 is DPW_JABO VERIFIED_SEKRETARIS)
    assert.strictEqual((await demoPortal.Repo.loadWorkspace('keanggotaan')).ok, true, 'Demo loadWorkspace(keanggotaan)');
    await demoPortal.Auth.login('ketua_jabo', 'Demo123');
    const mbr4 = await demoPortal.Repo.call('approveAnggotaKetua', { pendaftar_id: 'MBR-004', tingkat_lisensi: 'Tingkat 1' });
    assert.strictEqual(mbr4.ok, true, `Demo approveAnggotaKetua for MBR-004 must succeed: ${mbr4.error}`);
    assert.ok(/^APII-JABO-\d{4}-\d{5}$/.test(mbr4.data.nia), `Demo approveAnggotaKetua assigns canonical NIA, got ${mbr4.data.nia}`);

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
    const storage = createStorageMock({ siap_apii_api_url: '/api' });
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
      location: { hostname: 'apologetislamindonesia.org', href: 'https://apologetislamindonesia.org/public/', search: '', hash: '#/' },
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

  // =========================================================================
  // PHASE C FULLSTACK E2E TESTS (Proker, Advokasi, Muallaf, Maktabah, Sistem, Dashboard)
  // =========================================================================

  await test('E2E-15 (Phase C Proker): saveDivisiProgram -> approveDivisiProgram -> requestProkerDisbursement -> submitDivisiLPJ', async () => {
    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);

    const saveProg = await dakPortal.Repo.call('saveDivisiProgram', {
      wilayah_id: 'DPP_PUSAT',
      divisi_kode: 'dakwah',
      nama_program: 'Dauroh Muallaf Nasional E2E',
      latar_belakang: 'Penguatan akidah binaan',
      target_sasaran: '100 Muallaf',
      rab_nominal: 5000000,
      kantong_syariah: 'INFAQ_DAKWAH',
      tgl_pelaksanaan: '30-11-2026'
    });
    assert.strictEqual(saveProg.ok, true, `saveDivisiProgram must succeed: ${saveProg.error}`);
    const programId = saveProg.data.program.id;
    assert.strictEqual(saveProg.data.program.status, 'AJUKAN');

    const appProg = await ketPortal.Repo.call('approveDivisiProgram', {
      program_id: programId,
      is_approved: true,
      catatan_ketua: 'Disetujui Ketua E2E'
    });
    assert.strictEqual(appProg.ok, true, `approveDivisiProgram must succeed: ${appProg.error}`);
    assert.strictEqual(appProg.data.program.status, 'DISETUJUI');

    const disbRes = await dakPortal.Repo.call('requestProkerDisbursement', {
      program_id: programId,
      nominal: 2000000,
      kantong_syariah: 'INFAQ_DAKWAH',
      kategori: 'Safari Dakwah E2E',
      keterangan: 'Pencairan tahap 1 dauroh',
      metode: 'TUNAI'
    });
    assert.strictEqual(disbRes.ok, true, `requestProkerDisbursement must succeed: ${disbRes.error}`);
    assert.strictEqual(disbRes.data.program.status, 'PELAKSANAAN');
    assert.strictEqual(disbRes.data.transaction.status_approval, 'VERIFIKASI_BENDAHARA');

    const lpjPdfB64 = Buffer.from('%PDF-1.4\n%LPJ-E2E').toString('base64');
    const lpjRes = await dakPortal.Repo.call('submitDivisiLPJ', {
      program_id: programId,
      realisasi_dana: 1600000,
      lpj_base64: `data:application/pdf;base64,${lpjPdfB64}`,
      file_name: 'lpj_dauroh_e2e.pdf',
      mime_type: 'application/pdf'
    });
    assert.strictEqual(lpjRes.ok, true, `submitDivisiLPJ must succeed: ${lpjRes.error}`);
    assert.strictEqual(lpjRes.data.program.status, 'LPJ_SELESAI');
    assert.strictEqual(lpjRes.data.sisa_anggaran, 3400000);
    assert.ok(lpjRes.data.refund_voucher && String(lpjRes.data.refund_voucher).startsWith('BKM-'), 'LPJ leftover must auto-generate BKM refund voucher');

    const prokerLoad = await dakPortal.Repo.loadWorkspace('proker', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(prokerLoad.ok, true, 'Repo.loadWorkspace("proker") must succeed');
    assert.ok(dakPortal.State.getDb().proker.some(p => p.id === programId && p.status === 'LPJ_SELESAI'), 'ProkerModule must hydrate LPJ_SELESAI record');
    assertNoSharedDbLocalStorage(dakPortal.localStorage, 'E2E-15');
  });

  await test('E2E-16 (Phase C Advokasi & Tabayyun): submitAdvokasiIntake -> updateAdvokasiStatus + division guard + saveTabayyun', async () => {
    const publicClient = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    const intakeRes = await publicClient.ApiClient.request('submitAdvokasiIntake', {
      wilayah_id: 'DPP_PUSAT',
      nama_dai: 'Ust. Dai E2E',
      kontak: '6281234567890',
      lokasi: 'Jakarta Timur',
      kronologi: 'Somasi sepihak terhadap forum kajian ilmiah resmi.',
      urgensi: 'KILAT'
    });
    assert.strictEqual(intakeRes.ok, true, `submitAdvokasiIntake must succeed: ${intakeRes.error}`);
    const advId = intakeRes.data.advokasi.id;

    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');
    const divBlocked = await dakPortal.Repo.call('updateAdvokasiStatus', {
      id: advId,
      status: 'PENDAMPINGAN_BERJALAN',
      catatan_lbh: 'Coba oleh divisi non-hukum'
    });
    assert.strictEqual(divBlocked.ok, false, 'Non-hukum kadiv must be blocked from updateAdvokasiStatus');
    assert.ok(['DIVISION_FORBIDDEN', 'FORBIDDEN_ROLE'].includes(divBlocked.code), `Unexpected error code: ${divBlocked.code}`);

    const hukPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await hukPortal.Auth.login('kadiv_hukum_e2e', 'HukumBaru#2026');
    const advUpd = await hukPortal.Repo.call('updateAdvokasiStatus', {
      id: advId,
      status: 'PENDAMPINGAN_BERJALAN',
      catatan_lbh: 'Surat Tugas LBH APII resmi diterbitkan.'
    });
    assert.strictEqual(advUpd.ok, true, `Kadiv Hukum updateAdvokasiStatus must succeed: ${advUpd.error}`);
    assert.strictEqual(advUpd.data.advokasi.status, 'PENDAMPINGAN_BERJALAN');

    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);
    const tbyRes = await sekPortal.Repo.call('saveTabayyun', {
      wilayah_id: 'DPP_PUSAT',
      judul: 'Klarifikasi Resmi Kajian E2E',
      kategori_isu: 'Counter-Framing Media',
      klarifikasi: 'Naskah asli kajian tersedia lengkap dan sesuai kaidah ilmiah.',
      sumber_rujukan: 'https://apologetislamindonesia.org/tabayyun/e2e',
      status: 'TERVERIFIKASI'
    });
    assert.strictEqual(tbyRes.ok, true, `saveTabayyun must succeed: ${tbyRes.error}`);

    const advLoad = await hukPortal.Repo.loadWorkspace('advokasi', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(advLoad.ok, true, 'Repo.loadWorkspace("advokasi") must succeed');
    assert.ok(hukPortal.State.getDb().advokasi.some(a => a.id === advId && a.status === 'PENDAMPINGAN_BERJALAN'), 'AdvokasiModule must hydrate advokasi');
    assert.ok(hukPortal.State.getDb().tabayyun.some(t => t.id === tbyRes.data.tabayyun.id), 'AdvokasiModule must hydrate tabayyun');
    assertNoSharedDbLocalStorage(hukPortal.localStorage, 'E2E-16');
  });

  await test('E2E-17 (Phase C Muallaf): saveMuallaf -> updateMuallafProgress -> recordEventAttendance -> saveAssetLoan', async () => {
    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');

    const saveMlf = await dakPortal.Repo.call('saveMuallaf', {
      wilayah_id: 'DPP_PUSAT',
      nama_asli: 'Antonius Uji E2E',
      nama_hijrah: 'Abdullah Uji E2E',
      pembimbing: 'Kadiv Dakwah E2E',
      nominal_zakat: 1000000
    });
    assert.strictEqual(saveMlf.ok, true, `saveMuallaf must succeed: ${saveMlf.error}`);
    const mlfId = saveMlf.data.muallaf.id;
    assert.ok(saveMlf.data.zakat_draft, 'saveMuallaf with nominal_zakat must generate zakat_draft');

    const updMlf = await dakPortal.Repo.call('updateMuallafProgress', {
      id: mlfId,
      status_zakat: 'TERIMA_SANTUNAN_ZAKAT'
    });
    assert.strictEqual(updMlf.ok, true, `updateMuallafProgress must succeed: ${updMlf.error}`);
    assert.strictEqual(updMlf.data.muallaf.status_zakat, 'TERIMA_SANTUNAN_ZAKAT');

    // Look up approved KTA from E2E-11 (via national exec) so recordEventAttendance verifies is_valid_kta === true
    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);
    const ktaListRes = await ketPortal.Repo.call('getKtaList', { wilayah_id: 'ALL' });
    assert.strictEqual(ktaListRes.ok, true, 'getKtaList must succeed');
    assert.ok(ktaListRes.data.list.length > 0, 'getKtaList must return approved KTA from E2E-11');
    const validNia = ktaListRes.data.list[0].nia;

    const attRes = await dakPortal.Repo.call('recordEventAttendance', {
      wilayah_id: 'DPP_PUSAT',
      event_nama: 'Dauroh Nasional E2E',
      nia: validNia
    });
    assert.strictEqual(attRes.ok, true, `recordEventAttendance must succeed: ${attRes.error}`);
    assert.strictEqual(attRes.data.is_valid_kta, true, 'recordEventAttendance with approved NIA must validate KTA');

    const loanRes = await dakPortal.Repo.call('saveAssetLoan', {
      wilayah_id: 'DPP_PUSAT',
      aset_id: 'AST-E2E-01',
      divisi_peminjam: 'dakwah',
      penanggung_jawab: 'Kadiv Dakwah E2E',
      tgl_kembali_rencana: '05-12-2026'
    });
    assert.strictEqual(loanRes.ok, true, `saveAssetLoan must succeed: ${loanRes.error}`);
    assert.strictEqual(loanRes.data.loan.status, 'DIPINJAM');

    const mlfLoad = await dakPortal.Repo.loadWorkspace('muallaf', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(mlfLoad.ok, true, 'Repo.loadWorkspace("muallaf") must succeed');
    assert.ok(dakPortal.State.getDb().muallaf.some(m => m.id === mlfId && m.statusZakat === 'TERIMA_SANTUNAN_ZAKAT'), 'MuallafModule must hydrate muallaf');
    assert.ok(dakPortal.State.getDb().attendance.some(a => a.nia === validNia), 'MuallafModule must hydrate attendance');
    assertNoSharedDbLocalStorage(dakPortal.localStorage, 'E2E-17');
  });

  await test('E2E-18 (Phase C Maktabah): submitConsultation -> answerConsultation -> checkConsultation & saveMeetingPlenary', async () => {
    const publicClient = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    const subConsult = await publicClient.ApiClient.request('submitConsultation', {
      topik: 'Manuskrip Al-Quran',
      pertanyaan: 'Bagaimana penjelasan ilmiah tentang kemutawatiran teks Al-Quran?'
    });
    assert.strictEqual(subConsult.ok, true, `submitConsultation must succeed: ${subConsult.error}`);
    const tiketNo = subConsult.data.consultation.tiket_no;
    const secretToken = subConsult.data.secret_token;

    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');
    const ansRes = await dakPortal.Repo.call('answerConsultation', {
      id: tiketNo,
      jawaban: 'Al-Quran diriwayatkan secara mutawatir hafalan dan tulisan sejak zaman Rasulullah SAW.'
    });
    assert.strictEqual(ansRes.ok, true, `answerConsultation must succeed: ${ansRes.error}`);
    assert.strictEqual(ansRes.data.consultation.status, 'TERJAWAB');

    const pubCheck = await publicClient.ApiClient.request('checkConsultation', { ticket: tiketNo, token: secretToken });
    assert.strictEqual(pubCheck.ok, true, 'Public checkConsultation must see answered ticket');
    assert.strictEqual(pubCheck.data.status, 'TERJAWAB');

    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);
    const mtgRes = await sekPortal.Repo.call('saveMeetingPlenary', {
      wilayah_id: 'DPP_PUSAT',
      judul_rapat: 'Rapat Pleno Evaluasi E2E',
      tanggal: '26-11-2026',
      notulen_text: 'Pleno menyetujui penguatan divisi daerah.',
      action_items: [{ task: 'Siapkan modul dakwah', pic: 'dakwah', deadline: '10-12-2026', status: 'PROGRES' }]
    });
    assert.strictEqual(mtgRes.ok, true, `saveMeetingPlenary must succeed: ${mtgRes.error}`);

    // Sekretaris loadWorkspace('maktabah') handles consultation RBAC gracefully while loading KB & meetings
    const sekLoad = await sekPortal.Repo.loadWorkspace('maktabah', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(sekLoad.ok, true, 'Repo.loadWorkspace("maktabah") must succeed even for role without consultation access');
    assert.ok(sekPortal.State.getDb().meetings.some(m => m.id === mtgRes.data.meeting.id), 'MaktabahModule must hydrate meetings');

    const dakLoad = await dakPortal.Repo.loadWorkspace('maktabah', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(dakLoad.ok, true, 'Repo.loadWorkspace("maktabah") for dakwah must succeed');
    assert.ok(dakPortal.State.getDb().consultations.some(c => c.tiketNo === tiketNo && c.status === 'TERJAWAB'), 'MaktabahModule must hydrate consultations');
    assertNoSharedDbLocalStorage(dakPortal.localStorage, 'E2E-18');
  });

  await test('E2E-19 (Phase C Sistem & Dashboard): saveSettings, registerNewWilayah, savePublicContent, resetUserPassword, revokeSession & loadWorkspace', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);

    const setRes = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { KOP_TELEPON: '+62 21 7777 8888' }
    });
    assert.strictEqual(setRes.ok, true, `saveSettings must succeed: ${setRes.error}`);

    const wilRes = await adminPortal.Repo.call('registerNewWilayah', {
      kode: 'DPW-JABAR',
      nama: 'DPW Jawa Barat',
      slug: 'jabar',
      city: 'Bandung',
      alamat: 'Jl. Dakwah No. 10, Bandung'
    });
    assert.strictEqual(wilRes.ok, true, `registerNewWilayah must succeed: ${wilRes.error}`);
    assert.strictEqual(wilRes.data.wilayah.id, 'DPW_JABAR');

    const cmsRes = await adminPortal.Repo.call('savePublicContent', {
      wilayah_id: 'DPP_PUSAT',
      kategori: 'WARTA',
      judul: 'Maklumat E2E Phase C',
      konten: 'Pengumuman resmi untuk pengujian end-to-end.'
    });
    assert.strictEqual(cmsRes.ok, true, `savePublicContent must succeed: ${cmsRes.error}`);

    // Create throwaway user -> log in -> revoke session -> reset password
    const tempUserRes = await adminPortal.Repo.call('saveUser', {
      username: 'revoke_e2e',
      fullname: 'User Revoke E2E',
      role: 'anggota_divisi',
      wilayah_id: 'DPP_PUSAT'
    });
    assert.strictEqual(tempUserRes.ok, true, 'Create revoke_e2e');

    const tempPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await tempPortal.Auth.login('revoke_e2e', tempUserRes.data.temp_password);
    await tempPortal.Auth.changePassword(tempUserRes.data.temp_password, 'RevokeBaru#2026');
    const tempToken = tempPortal.Auth.getToken();

    const activeSessRes = await adminPortal.Repo.call('getActiveSessions', {});
    assert.strictEqual(activeSessRes.ok, true, 'getActiveSessions must succeed');
    assert.ok(!JSON.stringify(activeSessRes.data).includes(tempToken), 'getActiveSessions must NEVER return raw session token');
    const sessArr = activeSessRes.data.sessions || activeSessRes.data.list || [];
    const targetSess = sessArr.find(s => s.username === 'revoke_e2e');
    assert.ok(targetSess && targetSess.session_id && targetSess.token_masked, 'getActiveSessions must return session_id and token_masked');

    const revRes = await adminPortal.Repo.call('revokeSession', { session_id: targetSess.session_id });
    assert.strictEqual(revRes.ok, true, `revokeSession by session_id must succeed: ${revRes.error}`);
    const afterRevoke = await tempPortal.Repo.call('getSuratList', {});
    assert.strictEqual(afterRevoke.ok, false);
    assert.strictEqual(afterRevoke.code, 'AUTH_EXPIRED', 'Revoked token must immediately fail with AUTH_EXPIRED');

    const rstRes = await adminPortal.Repo.call('resetUserPassword', { target_user_id: tempUserRes.data.user.user_id });
    assert.strictEqual(rstRes.ok, true, `resetUserPassword must succeed: ${rstRes.error}`);
    assert.ok(rstRes.data.temp_password && rstRes.data.user.must_change_password === true, 'resetUserPassword must return one-time temp_password and flag must_change_password');

    const sisLoad = await adminPortal.Repo.loadWorkspace('sistem', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(sisLoad.ok, true, `Repo.loadWorkspace("sistem") must succeed: ${sisLoad.error}`);
    assert.ok(adminPortal.State.getDb().users.length >= 6, 'SistemModule must hydrate users');
    assert.ok(adminPortal.State.getDb().wilayah.some(w => w.code === 'DPW_JABAR'), 'SistemModule must hydrate new DPW_JABAR wilayah');
    assert.ok(adminPortal.State.getDb().cms.some(c => c.id === cmsRes.data.content.id), 'SistemModule must hydrate CMS content');
    assertNoSharedDbLocalStorage(adminPortal.localStorage, 'E2E-19 sistem');

    // Dashboard loadWorkspace
    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);
    const dashLoad = await ketPortal.Repo.loadWorkspace('dashboard', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(dashLoad.ok, true, `Repo.loadWorkspace("dashboard") must succeed: ${dashLoad.error}`);
    const dashStats = ketPortal.State.getDb().dashboardStats;
    assert.ok(
      dashStats && (typeof dashStats.saldoKas === 'number' || (dashStats.saldoKas && typeof dashStats.saldoKas.total === 'number')),
      'DashboardModule must hydrate dashboardStats'
    );
    assertNoSharedDbLocalStorage(ketPortal.localStorage, 'E2E-19 dashboard');
  });

  await test('E2E-20 (Phase C Demo Mode): all 10 workspaces load ready & Phase C mutations succeed under ?demo=1', async () => {
    const demoPortal = createPortalVm({
      location: {
        hostname: 'portal.apologetislamindonesia.org',
        href: 'https://portal.apologetislamindonesia.org/portal/?demo=1',
        search: '?demo=1'
      }
    });
    assert.strictEqual(demoPortal.Config.isDemoMode(), true, 'Must be in demo mode');
    const loginRes = await demoPortal.Auth.login('admin', 'Demo123');
    assert.strictEqual(loginRes.ok, true, 'Demo admin login must succeed');

    const allWorkspaces = ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'audit', 'sistem'];
    for (const ws of allWorkspaces) {
      const loadRes = await demoPortal.Repo.loadWorkspace(ws, { tenant: 'DPP_PUSAT' });
      assert.strictEqual(loadRes.ok, true, `Demo loadWorkspace("${ws}") must succeed: ${loadRes.error}`);
      assert.strictEqual(demoPortal.Repo.status(ws).state, 'ready', `Demo Repo.status("${ws}") must be ready`);
    }

    const dProg = await demoPortal.Repo.call('saveDivisiProgram', {
      wilayah_id: 'DPP_PUSAT', divisi_kode: 'dakwah', nama_program: 'Proker Demo E2E', rab_nominal: 3000000, kantong_syariah: 'INFAQ_DAKWAH'
    });
    assert.strictEqual(dProg.ok, true, 'Demo saveDivisiProgram');

    const dTby = await demoPortal.Repo.call('saveTabayyun', {
      wilayah_id: 'DPP_PUSAT', judul: 'Tabayyun Demo E2E', klarifikasi: 'Klarifikasi resmi demo'
    });
    assert.strictEqual(dTby.ok, true, 'Demo saveTabayyun');

    const dMlf = await demoPortal.Repo.call('saveMuallaf', {
      wilayah_id: 'DPP_PUSAT', nama_asli: 'Budi Demo', nama_hijrah: 'Bilal Demo', nominal_zakat: 500000
    });
    assert.strictEqual(dMlf.ok, true, 'Demo saveMuallaf');

    const dMtg = await demoPortal.Repo.call('saveMeetingPlenary', {
      wilayah_id: 'DPP_PUSAT', judul_rapat: 'Pleno Demo E2E', notulen_text: 'Keputusan rapat demo.'
    });
    assert.strictEqual(dMtg.ok, true, 'Demo saveMeetingPlenary');

    const dSet = await demoPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { kopTelepon: '+62 21 5550000' }
    });
    assert.strictEqual(dSet.ok, true, 'Demo saveSettings');
  });

  await test('E2E-21 (v3.3.0 Security Negatives): localStorage API allowlist, DriveVault magic bytes & login rate limiter', async () => {
    // 1) Untrusted siap_apii_api_url in localStorage must be ignored by portal/config.js
    const untrustedPortal = createPortalVm({
      fetchImpl: fetchShim,
      location: { hostname: 'portal.apologetislamindonesia.org', href: 'https://portal.apologetislamindonesia.org/portal/', search: '' },
      initialLocalStorage: { siap_apii_api_url: 'https://evil-attacker.example.com/steal' }
    });
    assert.notStrictEqual(untrustedPortal.CONFIG.API_URL, 'https://evil-attacker.example.com/steal', 'Untrusted external localStorage API_URL override must be rejected');
    assert.notStrictEqual(untrustedPortal.ApiClient.getApiUrl(), 'https://evil-attacker.example.com/steal', 'ApiClient.getApiUrl must ignore untrusted localStorage API_URL');

    // 2) DriveVault must reject forged PNG magic bytes
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);
    const fakePng = Buffer.from('NOT_A_PNG_SCRIPT_PAYLOAD').toString('base64');
    const badMagic = await adminPortal.Repo.call('uploadDriveFile', {
      wilayah_id: 'DPP_PUSAT',
      category: '06_ASSET_CMS',
      file_name: 'forged.png',
      mime_type: 'image/png',
      base64_data: `data:image/png;base64,${fakePng}`
    });
    assert.strictEqual(badMagic.ok, false, 'DriveVault must reject image/png upload with forged magic bytes');

    // 3) Login rate limiter blocks after repeated failed attempts
    const ratePortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    let gotRateLimited = false;
    for (let i = 0; i < 10; i++) {
      const r = await ratePortal.Auth.login('ratelimit_probe_e2e', 'WrongPass999');
      if (r && r.code === 'RATE_LIMITED') {
        gotRateLimited = true;
        break;
      }
    }
    assert.strictEqual(gotRateLimited, true, 'Login rate limiter must trigger RATE_LIMITED after repeated failures');
  });

  await test('E2E-22 (v3.3.1 Public-Portal Sync & 2-Way DPP<->DPW): donation intent -> BKM fast verify, RSVP, national overview, target instruction & escalateToDpp', async () => {
    const kasBeforeRes = await fetchShim('/api?action=getKasTransparency', { method: 'GET' });
    const kasBefore = (await kasBeforeRes.json()).data.balances.total;

    // 1) Public submitPublicDonationIntent stores VERIFIKASI_BENDAHARA without crediting balance
    const intentHttp = await fetchShim('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'submitPublicDonationIntent',
        token: '',
        payload: {
          wilayah_id: 'DPP_PUSAT',
          nominal: 350123,
          kantong_syariah: 'INFAQ_DAKWAH',
          donor_name: 'Hamba Allah E2E22',
          inv_id: 'INV-E2E-22',
          catatan: 'Transfer Bank Syariah E2E-22'
        }
      })
    });
    const intentRes = await intentHttp.json();
    assert.strictEqual(intentRes.ok, true, `submitPublicDonationIntent must succeed: ${intentRes.error}`);
    const trx = intentRes.data.transaction;
    assert.strictEqual(trx.tipe, 'MASUK');
    assert.strictEqual(trx.status_approval, 'VERIFIKASI_BENDAHARA');
    assert.strictEqual(trx.created_by, 'PUBLIK');

    const kasMidRes = await fetchShim('/api?action=getKasTransparency', { method: 'GET' });
    const kasMid = (await kasMidRes.json()).data.balances.total;
    assert.strictEqual(kasMid, kasBefore, 'Unverified public donation intent must NOT alter public kas balance yet');

    // 2) Bendahara 1-click verifyKasBendahara transitions public MASUK directly to APPROVED + KW/BKM/... + verifyPublic passes
    const bendPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await bendPortal.Auth.login('bendahara_e2e', createdUsers.bendahara_e2e.newPassword)).ok, true, 'bendahara_e2e login');
    const fastVer = await bendPortal.Repo.call('verifyKasBendahara', { keuangan_id: trx.id, is_verified: true });
    assert.strictEqual(fastVer.ok, true, `Bendahara fast-verify public BKM must succeed: ${fastVer.error}`);
    assert.strictEqual(fastVer.data.transaction.status_approval, 'APPROVED');
    assert.strictEqual(fastVer.data.transaction.approved_ketua_by, 'Otomatis BKM Terverifikasi');
    assert.ok(/^KW\/BKM\//.test(fastVer.data.transaction.no_kwitansi), `Expected KW/BKM/..., got ${fastVer.data.transaction.no_kwitansi}`);

    const kasAfterRes = await fetchShim('/api?action=getKasTransparency', { method: 'GET' });
    const kasAfter = (await kasAfterRes.json()).data.balances.total;
    assert.strictEqual(kasAfter, kasBefore + 350123, 'Confirmed public BKM must increment public kas transparency balance');

    const adminAgendaPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminAgendaPortal.Auth.login('admin', adminNewPass)).ok, true, 'admin login');

    const enableVerif22 = await adminAgendaPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'true' }
    });
    assert.strictEqual(enableVerif22.ok, true, `Superadmin saveSettings PUBLIC_SHOW_VERIFIKASI='true' must succeed: ${enableVerif22.error}`);

    const verPubRes = await (await fetchShim(`/api?action=verifyPublic&token=${encodeURIComponent(fastVer.data.transaction.no_kwitansi)}`, { method: 'GET' })).json();
    assert.strictEqual(verPubRes.ok, true, `verifyPublic must validate issued KW/BKM receipt: ${verPubRes.error}`);

    const restoreVerif22 = await adminAgendaPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'false' }
    });
    assert.strictEqual(restoreVerif22.ok, true, 'Restore PUBLIC_SHOW_VERIFIKASI=false after E2E-22 check');

    // 3) Public RSVP -> Portal getPublicAgendaRsvps
    const ketPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword)).ok, true, 'ketua_e2e login');
    const agendaCreate = await adminAgendaPortal.Repo.call('savePublicContent', {
      wilayah_id: 'DPP_PUSAT',
      kategori: 'AGENDA',
      judul: 'Dauroh Kajian E2E-22',
      konten: 'Kajian ilmiah lintas agama terbuka untuk umum.',
      tanggal_pelaksanaan: '31-12-2027',
      status: 'PUBLISHED'
    });
    assert.strictEqual(agendaCreate.ok, true, `savePublicContent AGENDA must succeed: ${agendaCreate.error}`);

    const rsvpRes = await (await fetchShim('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'recordPublicAgendaRsvp',
        token: '',
        payload: { wilayah_id: 'DPP_PUSAT', agenda_id: agendaCreate.data.content.id, nama: 'Peserta E2E22', no_wa: '6281234560022', jumlah_orang: 2 }
      })
    })).json();
    assert.strictEqual(rsvpRes.ok, true, `recordPublicAgendaRsvp must succeed: ${rsvpRes.error}`);

    const rsvpsListRes = await ketPortal.Repo.call('getPublicAgendaRsvps', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(rsvpsListRes.ok, true, `getPublicAgendaRsvps must succeed: ${rsvpsListRes.error}`);
    assert.ok((rsvpsListRes.data.list || []).some(r => String(r.nama || '').includes('Peserta E2E22')), 'Portal must see public agenda RSVP');

    // 4) getNationalOverview (DPP allowed, DPW blocked) + DPP->DPW instruction + DPW->DPP escalateToDpp
    const natOk = await ketPortal.Repo.call('getNationalOverview', {});
    assert.strictEqual(natOk.ok, true, `DPP ketua getNationalOverview must succeed: ${natOk.error}`);
    assert.ok(Array.isArray(natOk.data.wilayah) && natOk.data.wilayah.some(w => w.wilayah_id === 'DPW_JABO'), 'National overview must summarize DPW_JABO');

    const dpwKetPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await dpwKetPortal.Auth.login('ketua_dpw_e2e', 'KetuaDpwBaru#2026')).ok, true, 'ketua_dpw_e2e login');
    const natBlocked = await dpwKetPortal.Repo.call('getNationalOverview', {});
    assert.strictEqual(natBlocked.ok, false, 'DPW user must be blocked from getNationalOverview');
    assert.strictEqual(natBlocked.code, 'FORBIDDEN_TENANT');

    const sekDppPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await sekDppPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword)).ok, true, 'sekretaris_e2e login');
    const instrRes = await sekDppPortal.Repo.call('saveSuratMasuk', {
      wilayah_id: 'DPP_PUSAT',
      target_wilayah_id: 'DPW_JABO',
      no_surat_asal: 'INST/DPP/001',
      asal_surat: 'Sekretariat Jenderal DPP',
      perihal: 'Instruksi Koordinasi Wilayah E2E22',
      target_divisi: ['dakwah'],
      tingkat_urgensi: 'SEGERA'
    });
    assert.strictEqual(instrRes.ok, true, `DPP->DPW saveSuratMasuk instruction must succeed: ${instrRes.error}`);

    const dpwDispRes = await dpwKetPortal.Repo.call('getDisposisiList', {});
    assert.ok(dpwDispRes.ok && dpwDispRes.data.list.some(d => String(d.asal_surat || '').includes('[INSTRUKSI DPP PUSAT]')), 'DPW must receive [INSTRUKSI DPP PUSAT] disposisi');

    const dpwSekPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await dpwSekPortal.Auth.login('sekretaris_dpw_e2e', 'SekDpwBaru#2026')).ok, true, 'sekretaris_dpw_e2e login');
    const dpwSurat = await dpwSekPortal.Repo.call('saveSurat', {
      wilayah_id: 'DPW_JABO',
      tipe: 'Surat Tugas',
      perihal: 'Permohonan Arahan DPP E2E22',
      tujuan: 'DPP Pusat'
    });
    assert.strictEqual(dpwSurat.ok, true, `DPW sekretaris saveSurat must succeed: ${dpwSurat.error}`);
    const escRes = await dpwKetPortal.Repo.call('escalateToDpp', {
      entity: 'surat',
      record_id: dpwSurat.data.surat.id,
      alasan: 'Membutuhkan pertimbangan DPP Pusat'
    });
    assert.strictEqual(escRes.ok, true, `DPW->DPP escalateToDpp must succeed: ${escRes.error}`);
    assert.strictEqual(escRes.data.target_wilayah, 'DPP_PUSAT');
    assert.ok(String(escRes.data.deep_link || '').startsWith('#disposisi?id='), `Expected #disposisi?id=... deep link, got ${escRes.data.deep_link}`);

    const dppDispRes = await ketPortal.Repo.call('getDisposisiList', {});
    assert.ok(dppDispRes.ok && dppDispRes.data.list.some(d => d.id === escRes.data.disposisi_id && String(d.asal_surat || '').includes('[ESKALASI DPW_JABO]')), 'DPP must receive [ESKALASI DPW_JABO] disposisi');
  });

  await test('E2E-23 (v3.4.0 Superadmin Public Controls & KTA Status): default config, verifyPublic toggle, KTA PENDING/TUTUP/BUKA gates', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    assert.strictEqual((await adminPortal.Auth.login('admin', adminNewPass)).ok, true, 'Superadmin login for E2E-23');

    const publicClient = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });

    // 1. Default getPublicContent returns show_verifikasi === false and kta_status === 'BUKA'
    const pubContentRes = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'pusat' });
    assert.strictEqual(pubContentRes.ok, true, `getPublicContent must succeed: ${pubContentRes.error}`);
    assert.ok(pubContentRes.data && pubContentRes.data.public_config, 'getPublicContent must return public_config');
    assert.strictEqual(pubContentRes.data.public_config.show_verifikasi, false, 'Default public_config.show_verifikasi must be false');
    assert.strictEqual(pubContentRes.data.public_config.kta_status, 'BUKA', 'Default public_config.kta_status must be BUKA');

    // 2. Default verifyPublic returns FEATURE_DISABLED; enable -> succeeds; reset -> FEATURE_DISABLED again
    const ktaListRes = await adminPortal.Repo.call('getKtaList', { wilayah_id: 'ALL' });
    assert.strictEqual(ktaListRes.ok, true, 'getKtaList must succeed');
    const validNia = (ktaListRes.data.list && ktaListRes.data.list[0] && ktaListRes.data.list[0].nia) || '';
    assert.ok(validNia, 'Expected an approved NIA from earlier E2E test');

    const defVerif = await publicClient.ApiClient.request('verifyPublic', { token: validNia });
    assert.strictEqual(defVerif.ok, false, 'Default verifyPublic must be rejected');
    assert.strictEqual(defVerif.code, 'FEATURE_DISABLED', 'Default verifyPublic must return FEATURE_DISABLED');

    const onRes = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'true' }
    });
    assert.strictEqual(onRes.ok, true, 'Superadmin enabling PUBLIC_SHOW_VERIFIKASI must succeed');

    const enabledVerif = await publicClient.ApiClient.request('verifyPublic', { token: validNia });
    assert.strictEqual(enabledVerif.ok, true, `verifyPublic must succeed after PUBLIC_SHOW_VERIFIKASI='true': ${enabledVerif.error}`);
    assert.strictEqual(enabledVerif.data.nia, validNia);

    const offRes = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'false' }
    });
    assert.strictEqual(offRes.ok, true, 'Superadmin resetting PUBLIC_SHOW_VERIFIKASI to false must succeed');

    const reblockedVerif = await publicClient.ApiClient.request('verifyPublic', { token: validNia });
    assert.strictEqual(reblockedVerif.ok, false, 'verifyPublic must block again after resetting PUBLIC_SHOW_VERIFIKASI=false');
    assert.strictEqual(reblockedVerif.code, 'FEATURE_DISABLED', 'Reset verifyPublic must return FEATURE_DISABLED');

    // 3. KTA Status PENDING with custom message -> registerMember rejects with REGISTRATION_PENDING
    const pendingMsg = 'Pendaftaran KTA ditunda sementara hingga Rakerwil selesai.';
    const setPending = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_KTA_STATUS: 'PENDING', PUBLIC_KTA_MESSAGE: pendingMsg }
    });
    assert.strictEqual(setPending.ok, true, `Set PUBLIC_KTA_STATUS=PENDING must succeed: ${setPending.error}`);

    const regPending = await publicClient.ApiClient.request('registerMember', {
      nama: 'Calon KTA Saat Pending',
      nik: '3174010101950201',
      no_wa: '6281299002201',
      email: 'pending@apii.test',
      wilayah_id: 'DPP_PUSAT',
      pdp_consent_accepted: true,
      pdp_consent_version: 'v1.0'
    });
    assert.strictEqual(regPending.ok, false, 'registerMember must be rejected when KTA status is PENDING');
    assert.strictEqual(regPending.code, 'REGISTRATION_PENDING', 'PENDING status must return REGISTRATION_PENDING');
    assert.ok(String(regPending.error || '').includes(pendingMsg), `Expected custom pending message, got: ${regPending.error}`);

    // 4. KTA Status TUTUP with custom message -> registerMember rejects with REGISTRATION_CLOSED
    const closedMsg = 'Pendaftaran gelombang I telah ditutup resmi.';
    const setClosed = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_KTA_STATUS: 'TUTUP', PUBLIC_KTA_MESSAGE: closedMsg }
    });
    assert.strictEqual(setClosed.ok, true, `Set PUBLIC_KTA_STATUS=TUTUP must succeed: ${setClosed.error}`);

    const regClosed = await publicClient.ApiClient.request('registerMember', {
      nama: 'Calon KTA Saat Tutup',
      nik: '3174010101950202',
      no_wa: '6281299002202',
      email: 'tutup@apii.test',
      wilayah_id: 'DPP_PUSAT',
      pdp_consent_accepted: true,
      pdp_consent_version: 'v1.0'
    });
    assert.strictEqual(regClosed.ok, false, 'registerMember must be rejected when KTA status is TUTUP');
    assert.strictEqual(regClosed.code, 'REGISTRATION_CLOSED', 'TUTUP status must return REGISTRATION_CLOSED');
    assert.ok(String(regClosed.error || '').includes(closedMsg), `Expected custom closed message, got: ${regClosed.error}`);

    // 5. KTA Status BUKA -> registerMember succeeds
    const setOpen = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_KTA_STATUS: 'BUKA', PUBLIC_KTA_MESSAGE: '' }
    });
    assert.strictEqual(setOpen.ok, true, `Set PUBLIC_KTA_STATUS=BUKA must succeed: ${setOpen.error}`);

    const regOpen = await publicClient.ApiClient.request('registerMember', {
      nama: 'Calon KTA Saat Buka',
      nik: '3174010101950203',
      no_wa: '6281299002203',
      email: 'buka@apii.test',
      wilayah_id: 'DPP_PUSAT',
      pdp_consent_accepted: true,
      pdp_consent_version: 'v1.0'
    });
    assert.strictEqual(regOpen.ok, true, `registerMember must succeed once KTA status restored to BUKA: ${regOpen.error}`);
    assert.ok(regOpen.data && regOpen.data.pendaftar && regOpen.data.pendaftar.id, 'Open registerMember must return pendaftar.id');
  });

  await test('E2E-24 (v3.6.0 Security & Workflow Regressions): unauth RSVP bypass block, password gate, SE letter, ALL write reject, LPJ guard, NIK 16, TENANT settings isolation', async () => {
    const publicClient = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });

    // 1. Unauthenticated doGet query param spoofing must NOT bypass auth on getPublicAgendaRsvps
    const spoofRsvp = await publicClient.ApiClient.request('getPublicAgendaRsvps', {
      valid: 'true',
      role: 'superadmin',
      userId: 'USR-ADMIN',
      sessionId: 'SES-FAKE',
      wilayah_id: 'DPP_PUSAT'
    });
    assert.strictEqual(spoofRsvp.ok, false, 'Unauthenticated getPublicAgendaRsvps with spoofed params must fail');
    assert.ok(['UNAUTHORIZED', 'AUTH_EXPIRED'].includes(spoofRsvp.code), `Spoofed getPublicAgendaRsvps must return UNAUTHORIZED/AUTH_EXPIRED, got ${spoofRsvp.code}`);

    // 2. mustChangePassword gate on doGet getNationalOverview
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await adminPortal.Auth.login('admin', adminNewPass);

    const freshUsr = await adminPortal.Repo.call('saveUser', {
      username: 'pwd_gate_ketua_e2e',
      fullname: 'Ketua Pwd Gate E2E',
      role: 'ketua',
      wilayah_id: 'DPP_PUSAT'
    });
    assert.strictEqual(freshUsr.ok, true, 'Create pwd_gate_ketua_e2e');
    const gatePortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    const gateLogin = await gatePortal.Auth.login('pwd_gate_ketua_e2e', freshUsr.data.temp_password);
    assert.strictEqual(gateLogin.ok, true, 'Temporary login succeeds');
    const gatedOverview = await gatePortal.ApiClient.request('getNationalOverview', {}, {
      token: gatePortal.Auth.getToken()
    });
    assert.strictEqual(gatedOverview.ok, false, 'getNationalOverview must block user with mustChangePassword=true');
    assert.strictEqual(gatedOverview.code, 'PASSWORD_CHANGE_REQUIRED', 'Blocked getNationalOverview must return PASSWORD_CHANGE_REQUIRED');

    // 3. Reject wilayah_id='ALL' on writes and verify SE letter numbering
    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await sekPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword);

    const allWriteReject = await sekPortal.Repo.call('saveSurat', {
      wilayah_id: 'ALL',
      tipe: 'Surat Edaran (SE)',
      perihal: 'Uji Tolak Wilayah ALL',
      tujuan: 'Internal',
      status: 'DRAFT',
      konten_json: { isi: 'Harus ditolak backend.', kode_perihal: 'SE' }
    });
    assert.strictEqual(allWriteReject.ok, false, 'saveSurat with wilayah_id=ALL must be rejected');

    const ketPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await ketPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);

    const seDraft = await sekPortal.Repo.call('saveSurat', {
      wilayah_id: 'DPP_PUSAT',
      tipe: 'Surat Edaran (SE)',
      perihal: 'Surat Edaran Resmi v3.6.0',
      tujuan: 'Seluruh Pengurus DPW',
      status: 'AJUKAN',
      konten_json: { isi: 'Edaran standar operasional v3.6.0.', kode_perihal: 'SE' }
    });
    assert.strictEqual(seDraft.ok, true, `saveSurat SE must succeed: ${seDraft.error}`);
    const seApproved = await ketPortal.Repo.call('approveSurat', {
      surat_id: seDraft.data.surat.id,
      is_approved: true
    });
    assert.strictEqual(seApproved.ok, true, `approveSurat SE must succeed: ${seApproved.error}`);
    assert.ok(seApproved.data.surat.nomor_surat.includes('/SE-'), `Expected /SE- in nomor_surat, got ${seApproved.data.surat.nomor_surat}`);

    // 4. Approve pendaftar directly by Ketua skipping Sekretaris must fail
    const badNikReg = await publicClient.ApiClient.request('registerMember', {
      nama: 'Nik Pendek Test',
      nik: '1234567890',
      no_wa: '6281299003301',
      wilayah_id: 'DPP_PUSAT',
      pdp_consent_accepted: true,
      pdp_consent_version: 'v1.0'
    });
    assert.strictEqual(badNikReg.ok, false, 'registerMember must reject non-16-digit NIK');
    assert.strictEqual(badNikReg.code, 'VALIDATION', 'Non-16-digit NIK must return VALIDATION');

    const skipReg = await publicClient.ApiClient.request('registerMember', {
      nama: 'Calon Skip Sekretaris E2E',
      nik: '3174010101950302',
      no_wa: '6281299003302',
      wilayah_id: 'DPP_PUSAT',
      pdp_consent_accepted: true,
      pdp_consent_version: 'v1.0'
    });
    assert.strictEqual(skipReg.ok, true, 'Valid candidate registered');
    const skipApprove = await ketPortal.Repo.call('approveAnggotaKetua', {
      pendaftar_id: skipReg.data.pendaftar.id,
      tingkat_lisensi: 'Tingkat 1 (Kader Muda)'
    });
    assert.strictEqual(skipApprove.ok, false, 'approveAnggotaKetua must reject pendaftar not yet verified by Sekretaris');
    assert.strictEqual(skipApprove.code, 'VALIDATION', 'Skipped Sekretaris step must return VALIDATION');

    // 5. Proker LPJ validation: negative / over-RAB rejected; un-disbursed refund BKM stays VERIFIKASI_BENDAHARA; duplicate LPJ blocked
    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', 'DakwahBaru#2026');
    const prok = await dakPortal.Repo.call('saveDivisiProgram', {
      wilayah_id: 'DPP_PUSAT',
      divisi_kode: 'dakwah',
      nama_program: 'Proker Guard LPJ v3.6.0',
      latar_belakang: 'Uji validasi LPJ dan refund',
      target_sasaran: 'Peserta v3.6.0',
      rab_nominal: 1000000,
      kantong_syariah: 'INFAQ_DAKWAH',
      tgl_pelaksanaan: '30-11-2026'
    });
    assert.strictEqual(prok.ok, true, `Create proker for LPJ guard must succeed: ${prok.error}`);
    const prokId = prok.data.program.id;
    const appProk = await ketPortal.Repo.call('approveDivisiProgram', {
      program_id: prokId,
      is_approved: true,
      catatan_ketua: 'Disetujui untuk uji LPJ'
    });
    assert.strictEqual(appProk.ok, true, `Approve proker for LPJ guard must succeed: ${appProk.error}`);

    const negLpj = await dakPortal.Repo.call('submitDivisiLPJ', {
      program_id: prokId,
      realisasi_dana: -50000,
      lpj_drive_url: 'https://drive.google.com/file/d/lpj-neg/view'
    });
    assert.strictEqual(negLpj.ok, false, 'submitDivisiLPJ must reject negative realisasi_dana');

    const overLpj = await dakPortal.Repo.call('submitDivisiLPJ', {
      program_id: prokId,
      realisasi_dana: 1500000,
      lpj_drive_url: 'https://drive.google.com/file/d/lpj-over/view'
    });
    assert.strictEqual(overLpj.ok, false, 'submitDivisiLPJ must reject realisasi_dana > rab_nominal');

    const okLpj = await dakPortal.Repo.call('submitDivisiLPJ', {
      program_id: prokId,
      realisasi_dana: 700000,
      lpj_drive_url: 'https://drive.google.com/file/d/lpj-valid/view'
    });
    assert.strictEqual(okLpj.ok, true, `Valid LPJ submission must succeed: ${okLpj.error}`);
    assert.ok(okLpj.data.refund_voucher && String(okLpj.data.refund_voucher).startsWith('BKM-'), 'LPJ leftover must produce refund voucher');

    const bendPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await bendPortal.Auth.login('bendahara_e2e', createdUsers.bendahara_e2e.newPassword);
    await bendPortal.Repo.loadWorkspace('kas', { tenant: 'DPP_PUSAT', force: true });
    const refundTx = (bendPortal.State.getDb().kas.transactions || []).find(tx => tx.noVoucher === okLpj.data.refund_voucher);
    assert.ok(refundTx, 'Refund BKM transaction must appear in kas ledger');
    assert.strictEqual(refundTx.statusApproval, 'VERIFIKASI_BENDAHARA', 'Un-disbursed refund BKM must require Bendahara verification instead of auto-APPROVED');

    const dupLpj = await dakPortal.Repo.call('submitDivisiLPJ', {
      program_id: prokId,
      realisasi_dana: 500000,
      lpj_drive_url: 'https://drive.google.com/file/d/lpj-dup/view'
    });
    assert.strictEqual(dupLpj.ok, false, 'Duplicate submitDivisiLPJ after LPJ_SELESAI must be rejected');

    // 6. Multi-tenant Sheet_Settings isolation
    const jaboSave = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO',
      settings: { KOP_TELEPON: '+62 21 8888 7777' }
    });
    assert.strictEqual(jaboSave.ok, true, 'Save DPW_JABO tenant settings');
    const settingsRes = await adminPortal.Repo.call('getSettings', {});
    assert.strictEqual(settingsRes.ok, true, 'getSettings must succeed');
    assert.strictEqual(String(settingsRes.data.settings.KOP_TELEPON || '').replace(/^'/, ''), '+62 21 7777 8888', 'DPP_PUSAT KOP_TELEPON must remain isolated');
    assert.strictEqual(String(settingsRes.data.settings.tenants?.DPW_JABO?.KOP_TELEPON || '').replace(/^'/, ''), '+62 21 8888 7777', 'DPW_JABO scoped KOP_TELEPON must be preserved');
  });

  console.log(`\n================================================================`);
  console.log(`[PASS] ALL ${passed} FULLSTACK E2E TESTS PASSED!`);
  console.log(`================================================================\n`);
})().catch((err) => {
  console.error('\n[FAIL] Fullstack E2E failed:', err);
  process.exit(1);
});
