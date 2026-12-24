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
  'public/module-catalog.js',
  'portal/config.js',
  'portal/lib/wilayah.js',
  'portal/lib/payment-destinations.js',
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
  'portal/workspaces/dashboard.js',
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
  let syntheticUserSequence = 0;
  function seedSyntheticUser({ username, fullname, role, wilayah_id = 'DPP_PUSAT', divisi = '', password = 'Demo123', must_change_password = false }) {
    syntheticUserSequence++;
    const row = [`USR-E2E-${syntheticUserSequence}`, wilayah_id, username, fullname, `${username}@apii.test`, '', gas.context.hashPassword_(password), role, 'SYNTHETIC_E2E', 'TRUE', new Date().toISOString(), divisi, must_change_password ? 'TRUE' : 'FALSE'];
    gas.context.dbInsert('Sheet_Users', row);
    return { user_id: row[0], username, fullname, role, wilayah_id, password, must_change_password };
  }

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

  await test('E2E-1A: setup() rejects a legacy/reordered schema before mutating any workbook sheet', async () => {
    const legacy = createGasVmRuntime({ runSetup: false, seedFixtures: false });
    const originalRows = [
      ['key', 'value', 'description', 'updated_by', 'updated_at'],
      ['PLAFON_KAS_TUNAI', '2000000', 'Referensi lama', 'SYSTEM', '01-01-2026 00:00:00']
    ];
    const settingsSheet = legacy.addMockSheet('Sheet_Settings', originalRows);

    assert.throws(
      () => legacy.context.setup(),
      /SETUP_SCHEMA_MISMATCH.*Sheet_Settings kolom 3.*wilayah_id.*description/i,
      'setup() must explain why the legacy Settings schema is incompatible'
    );
    assert.strictEqual(legacy.sheetsMap.size, 1, 'schema preflight must stop setup before creating any other sheets');
    assert.deepStrictEqual(settingsSheet._dumpRows(), originalRows, 'schema preflight must leave all original rows unchanged');
  });

  await test('E2E-1B: consultation tenant migration is header-guarded, data-preserving and repeatable in synthetic sheets', async () => {
    const migration = createGasVmRuntime({ runSetup: false, seedFixtures: false });
    const legacyHeaders = ['id', 'token_hash', 'tiket_no', 'topik', 'pertanyaan', 'jawaban', 'status', 'created_at', 'answered_at'];
    const sample = ['CNS-SYN-01', 'hash-only', 'TKT-SYN-01', 'Kajian', 'Pertanyaan sintetis', '', 'OPEN', '01-01-2026 10:00:00', ''];
    const consultations = migration.addMockSheet('Sheet_Consultations', [legacyHeaders, sample]);

    const firstRun = migration.context.migrateConsultationTenantColumn_();
    assert.strictEqual(firstRun.changed, true, 'first migration should append wilayah_id');
    assert.strictEqual(consultations._dumpRows()[0][9], 'wilayah_id', 'tenant header should be appended at index 9');
    assert.deepStrictEqual(consultations._dumpRows()[1].slice(0, 9), sample, 'migration must preserve all legacy values');
    assert.strictEqual(consultations._dumpRows()[1][9] || '', '', 'legacy consultation rows remain unmapped for explicit reconciliation');

    const secondRun = migration.context.migrateConsultationTenantColumn_();
    assert.strictEqual(secondRun.changed, false, 'repeated migration should be a no-op');
    assert.strictEqual(consultations._dumpRows().length, 2, 'repeated migration must not duplicate records');

    const malformed = createGasVmRuntime({ runSetup: false, seedFixtures: false });
    malformed.addMockSheet('Sheet_Consultations', [['id', 'wrong_header']]);
    assert.throws(() => malformed.context.migrateConsultationTenantColumn_(), /Migrasi dibatalkan/i, 'unexpected legacy headers must be rejected');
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
  await test('E2E-3: account creation requires a mandate while synthetic officers hit PASSWORD_CHANGE_REQUIRED', async () => {
    const adminPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    const adminLogin = await adminPortal.Auth.login('admin', adminNewPass);
    assert.strictEqual(adminLogin.ok, true, 'Admin re-login with new password must succeed');
    assert.strictEqual(adminLogin.mustChangePassword, false, 'Admin mustChangePassword must now be false');
    const blockedCreate = await adminPortal.Repo.call('saveUser', { username: 'ketua_creation_blocked_e2e', fullname: 'Ketua tanpa mandat', role: 'ketua', wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(blockedCreate.ok, false, 'Direct account creation without an approved mandate must be blocked');
    assert.strictEqual(blockedCreate.code, 'MANDATE_APPROVAL_REQUIRED');

    const rolesToCreate = [
      { username: 'ketua_e2e', fullname: 'Ketua Umum E2E', role: 'ketua', wilayah_id: 'DPP_PUSAT', testAction: 'getSuratList' },
      { username: 'sekretaris_e2e', fullname: 'Sekretaris Umum E2E', role: 'sekretaris', wilayah_id: 'DPP_PUSAT', testAction: 'getSuratList' },
      { username: 'bendahara_e2e', fullname: 'Bendahara Umum E2E', role: 'bendahara', wilayah_id: 'DPP_PUSAT', testAction: 'getKeuanganList' }
    ];

    for (const spec of rolesToCreate) {
      const saveRes = seedSyntheticUser({ ...spec, password: 'E2ETemp#2026', must_change_password: true });
      createdUsers[spec.username] = {
        tempPassword: saveRes.password,
        newPassword: `${spec.role}_SandiBaru#2026`,
        userId: saveRes.user_id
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
    const savePembina = seedSyntheticUser({
      username: 'pembina_e2e',
      fullname: 'Dewan Pembina E2E',
      role: 'pembina',
      wilayah_id: 'DPP_PUSAT'
    });

    const pembinaPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await pembinaPortal.Auth.login('pembina_e2e', savePembina.password);
    await pembinaPortal.Auth.changePassword(savePembina.password, 'PembinaBaru#2026');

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

    const saveDpwKetua = seedSyntheticUser({
      username: 'ketua_dpw_e2e',
      fullname: 'Ketua DPW Jabo E2E',
      role: 'ketua',
      wilayah_id: 'DPW_JABO'
    });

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
    await dpwPortal.Auth.login('ketua_dpw_e2e', saveDpwKetua.password);
    await dpwPortal.Auth.changePassword(saveDpwKetua.password, 'KetuaDpwBaru#2026');

    const switchAttempt = await dpwPortal.Auth.onTenantChanged('DPP_PUSAT', 'surat');
    assert.strictEqual(switchAttempt.ok, false, 'DPW user Auth.onTenantChanged("DPP_PUSAT") must be rejected');
    assert.strictEqual(switchAttempt.code, 'FORBIDDEN_TENANT', 'Tenant switch must return FORBIDDEN_TENANT');

    const dpwSuratRead = await dpwPortal.Repo.call('getSuratList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(dpwSuratRead.ok, false, 'v3.3.0 strict tenant: DPW user requesting DPP_PUSAT must fail');
    assert.strictEqual(dpwSuratRead.code, 'FORBIDDEN_TENANT', 'DPW user requesting DPP_PUSAT must return FORBIDDEN_TENANT');

    const crossApprove = await dpwPortal.Repo.call('approveSurat', { surat_id: dppSuratId, is_approved: true });
    const missingApprove = await dpwPortal.Repo.call('approveSurat', { surat_id: 'SRT-ID-NOT-REAL-E2E5', is_approved: true });
    assert.strictEqual(crossApprove.ok, false, 'DPW Ketua approving DPP surat must fail');
    assert.strictEqual(crossApprove.code, 'NOT_FOUND', 'Cross-tenant approveSurat must hide foreign IDs as missing');
    assert.strictEqual(missingApprove.code, crossApprove.code, 'Foreign and missing surat IDs must return the same approval status');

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

    // Regression: Sheets auto-coerced slash date formats & unpadded hours must parse cleanly
    const parseD = gas.context.parseDateString_;
    assert.strictEqual(parseD('1/1/2027 0:20:58')?.toISOString(), '2026-12-31T17:20:58.000Z', 'parseDateString_ must parse M/d/yyyy H:mm:ss');
    assert.strictEqual(parseD('31/12/2026 23:59:59')?.toISOString(), '2026-12-31T16:59:59.000Z', 'parseDateString_ must parse dd/MM/yyyy HH:mm:ss');
    assert.strictEqual(parseD('12/31/2026 0:05:09')?.toISOString(), '2026-12-30T17:05:09.000Z', 'parseDateString_ must parse MM/dd/yyyy H:mm:ss');
    assert.strictEqual(parseD('01-01-2027 0:20:58')?.toISOString(), '2026-12-31T17:20:58.000Z', 'parseDateString_ must parse dd-MM-yyyy H:mm:ss');
    gas.context.dbUpdate('Sheet_Sessions', gas.context.COL_SESSIONS.TOKEN, gas.context.sha256Hex_(activeToken), {
      [gas.context.COL_SESSIONS.EXPIRES_AT]: '1/1/2027 0:20:58'
    });
    const slashSessCheck = gas.context.validateSession_(activeToken);
    assert.strictEqual(slashSessCheck.valid, true, 'Session with Sheets-coerced expires_at "1/1/2027 0:20:58" must stay valid');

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

    const saveDakwah = seedSyntheticUser({
      username: 'kadiv_dakwah_e2e',
      fullname: 'Kadiv Dakwah E2E',
      role: 'ketua_divisi',
      divisi: 'dakwah',
      wilayah_id: 'DPP_PUSAT'
    });

    const dakPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await dakPortal.Auth.login('kadiv_dakwah_e2e', saveDakwah.password);
    await dakPortal.Auth.changePassword(saveDakwah.password, 'DakwahBaru#2026');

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
    const saveDpwSek = seedSyntheticUser({
      username: 'sekretaris_dpw_e2e',
      fullname: 'Sekretaris DPW Jabo E2E',
      role: 'sekretaris',
      wilayah_id: 'DPW_JABO'
    });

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
    const missingSekVer = await dppSekPortal.Repo.call('verifyPendaftarSekretaris', { pendaftar_id: 'PEN-ID-NOT-REAL-E11', is_lolos: true });
    assert.strictEqual(crossSekVer.ok, false, 'F-11: DPP Sekretaris must be blocked from verifying DPW_JABO pendaftar');
    assert.strictEqual(crossSekVer.code, 'NOT_FOUND', 'F-11: Cross-tenant pendaftar ID is hidden as missing');
    assert.strictEqual(missingSekVer.code, crossSekVer.code, 'Foreign and missing pendaftar IDs return the same verification status');

    // DPW Sekretaris loads keanggotaan workspace, reads private KTP via getDriveFile, and verifies pendaftar
    const sekPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await sekPortal.Auth.login('sekretaris_dpw_e2e', saveDpwSek.password);
    await sekPortal.Auth.changePassword(saveDpwSek.password, 'SekDpwBaru#2026');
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
    const missingAppRes = await dppKetPortal.Repo.call('approveAnggotaKetua', { pendaftar_id: 'PEN-ID-NOT-REAL-E11', tingkat_lisensi: 'Tingkat 2 (Dai Madya)' });
    assert.strictEqual(crossAppRes.ok, false, 'F-11: DPP Ketua must be blocked from approving DPW_JABO KTA');
    assert.strictEqual(crossAppRes.code, 'NOT_FOUND', 'F-11: Cross-tenant pendaftar ID is hidden as missing');
    assert.strictEqual(missingAppRes.code, crossAppRes.code, 'Foreign and missing pendaftar IDs return the same approval status');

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
    const saveHukum = seedSyntheticUser({
      username: 'kadiv_hukum_e2e',
      fullname: 'Kadiv Hukum E2E',
      role: 'ketua_divisi',
      divisi: 'hukum',
      wilayah_id: 'DPP_PUSAT'
    });

    const hukPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await hukPortal.Auth.login('kadiv_hukum_e2e', saveHukum.password);
    await hukPortal.Auth.changePassword(saveHukum.password, 'HukumBaru#2026');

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
        style: {
          _properties: Object.create(null),
          setProperty(name, value) { this._properties[String(name)] = String(value); },
          getPropertyValue(name) { return this._properties[String(name)] || ''; },
          removeProperty(name) { const key = String(name); const old = this._properties[key] || ''; delete this._properties[key]; return old; }
        },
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
    vm.runInContext(fs.readFileSync('public/module-catalog.js', 'utf8'), pubCtx);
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

    gas.context.dbInsert('Sheet_Assets', ['AST-E2E-01', 'DPP_PUSAT', 'AST-E2E-01', 'Aset sintetis uji', 'PERLENGKAPAN', 'BAIK', 'Gudang DPP', '', new Date().toISOString()]);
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
    assert.strictEqual(mlfLoad.ok, true, `Repo.loadWorkspace("muallaf") must succeed: ${mlfLoad.error || mlfLoad.code || JSON.stringify(mlfLoad)}`);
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
    const tempUserRes = seedSyntheticUser({
      username: 'revoke_e2e',
      fullname: 'User Revoke E2E',
      role: 'anggota_divisi',
      wilayah_id: 'DPP_PUSAT'
    });

    const tempPortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    await tempPortal.Auth.login('revoke_e2e', tempUserRes.password);
    await tempPortal.Auth.changePassword(tempUserRes.password, 'RevokeBaru#2026');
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

    const rstRes = await adminPortal.Repo.call('resetUserPassword', { target_user_id: tempUserRes.user_id });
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

    const demoCms = await demoPortal.Repo.call('savePublicContent', {
      wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Versi awal demo tahap 07', konten: 'Isi awal untuk riwayat demo.', status: 'DRAFT'
    });
    assert.strictEqual(demoCms.ok, true, 'Demo savePublicContent for revision history');
    const demoCmsId = demoCms.data.content.id;
    const demoCmsUpdate = await demoPortal.Repo.call('updatePublicContent', { id: demoCmsId, judul: 'Versi kedua demo tahap 07', konten: 'Isi revisi kedua.' });
    assert.strictEqual(demoCmsUpdate.ok, true, 'Demo updatePublicContent for revision history');
    const demoHistory = await demoPortal.Repo.call('getPublicContentRevisions', { id: demoCmsId });
    assert.strictEqual(demoHistory.ok, true, 'Demo getPublicContentRevisions');
    assert.strictEqual(demoHistory.data.revisions.length, 1, 'Demo must preserve one previous content snapshot');
    const demoRestore = await demoPortal.Repo.call('restorePublicContentRevision', { revision_id: demoHistory.data.revisions[0].revision_id, reason: 'Pulihkan versi awal demo' });
    assert.strictEqual(demoRestore.ok, true, 'Demo restorePublicContentRevision');
    assert.strictEqual(demoRestore.data.content.konten, 'Isi awal untuk riwayat demo.');
    assert.strictEqual(demoRestore.data.content.status, 'DRAFT', 'Demo restore must remain a draft');
    const demoScheduled = await demoPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Konten jadwal demo', konten: 'Tersembunyi hingga jadwal.', status: 'PUBLISHED', publish_at: '2099-01-01T10:00', expire_at: '', timezone: 'Asia/Jakarta' });
    assert.strictEqual(demoScheduled.ok, true, 'Demo scheduled content save');
    const demoPublic = await demoPortal.Repo.call('getPublicContent', { wilayah: 'pusat' });
    assert.ok(!demoPublic.data.warta_maklumat.some(item => item.id === demoScheduled.data.content.id), 'Demo public content must honor the future publication window');
    const demoInvalidSchedule = await demoPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Jadwal invalid demo', konten: 'Akhir sebelum mulai.', status: 'PUBLISHED', publish_at: '2099-01-01T10:00', expire_at: '2099-01-01T09:00', timezone: 'Asia/Jakarta' });
    assert.strictEqual(demoInvalidSchedule.ok, false, 'Demo schedule must reject an end time before its start');
    const demoReview = await demoPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Tinjau konten demo', konten: 'Uji pengingat internal demo.', status: 'PUBLISHED', review_at: new Date(Date.now() - 86400000).toISOString() });
    assert.strictEqual(demoReview.ok, true, 'Demo content review schedule save');
    const demoReviewList = await demoPortal.Repo.call('getPublicContentList', { wilayah_id: 'DPP_PUSAT' });
    const demoReviewTask = demoReviewList.data.list.find(row => row.id === demoReview.data.content.id);
    assert.strictEqual(demoReviewTask.review_due, true, 'Demo portal must show a due review task');
    const demoReviewAck = await demoPortal.Repo.call('acknowledgeEditorialReview', { content_id: demoReview.data.content.id, next_review_at: new Date(Date.now() + 90 * 86400000).toISOString() });
    assert.strictEqual(demoReviewAck.ok, true, 'Demo review acknowledgement should schedule the next cycle');
    const demoAgenda = await demoPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'AGENDA', judul: 'Perubahan agenda demo sintetis', konten: 'Uji pengumuman perubahan.', status: 'PUBLISHED' });
    assert.strictEqual(demoAgenda.ok, true, 'Demo change agenda must save');
    const demoRsvp = await demoPortal.Repo.call('recordPublicAgendaRsvp', { wilayah_id: 'DPP_PUSAT', agenda_id: demoAgenda.data.content.id, nama: 'Peserta Demo', whatsapp: '6281234567001' });
    assert.strictEqual(demoRsvp.ok, true, `Demo RSVP must save: ${demoRsvp.error}`);
    const demoPostponed = await demoPortal.Repo.call('updatePublicAgendaRegistrationSettings', { agenda_id: demoAgenda.data.content.id, wilayah_id: 'DPP_PUSAT', capacity: 0, waitlist_capacity: 0, registration_closes_at: '', promotion_window_hours: 24, event_start_at: '2098-04-03T10:30', event_state: 'POSTPONED', event_change_note: 'Agenda ditunda; tanggal baru akan diumumkan.' });
    assert.strictEqual(demoPostponed.ok, true, `Demo agenda postponement must save: ${demoPostponed.error}`);
    assert.strictEqual(demoPostponed.data.settings.notice_cycle, 1);
    const demoBlockedRsvp = await demoPortal.Repo.call('recordPublicAgendaRsvp', { wilayah_id: 'DPP_PUSAT', agenda_id: demoAgenda.data.content.id, nama: 'Peserta Baru', whatsapp: '6281234567002' });
    assert.strictEqual(demoBlockedRsvp.ok, false, 'Demo postponed agenda rejects new RSVP');
    assert.strictEqual(demoBlockedRsvp.code, 'AGENDA_NOT_OPEN');
    const demoNotice = await demoPortal.Repo.call('completeAgendaChangeNotice', { agenda_id: demoAgenda.data.content.id, notice_cycle: 1, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(demoNotice.ok, true, 'Demo notice handoff can be recorded');
    const demoDb = demoPortal.State.getDb();
    demoDb.drive.push(
      { fileId: 'DEMO_MEDIA_SOURCE', tenantId: 'DPP_PUSAT', folder: '06_ASSET_CMS', access: 'ANYONE_WITH_LINK', mimeType: 'image/jpeg', name: 'Foto demo lama.jpg' },
      { fileId: 'DEMO_MEDIA_TARGET', tenantId: 'DPP_PUSAT', folder: '06_ASSET_CMS', access: 'ANYONE_WITH_LINK', mimeType: 'image/jpeg', name: 'Foto demo baru.jpg' }
    );
    demoDb.settings.tenants.DPP_PUSAT.module_layout = [{ id: 'foto_utama', image_url: 'https://drive.google.com/uc?export=view&id=DEMO_MEDIA_SOURCE' }];
    const demoMediaList = await demoPortal.Repo.call('getCmsMediaLibrary', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(demoMediaList.data.files.find(file => file.file_id === 'DEMO_MEDIA_SOURCE').usage_count, 1, 'Demo media library identifies module usage');
    const demoMediaReplace = await demoPortal.Repo.call('replaceCmsMediaReferences', { wilayah_id: 'DPP_PUSAT', source_file_id: 'DEMO_MEDIA_SOURCE', target_file_id: 'DEMO_MEDIA_TARGET' });
    assert.strictEqual(demoMediaReplace.ok, true, 'Demo replaces CMS media references');
    assert.ok(demoDb.settings.tenants.DPP_PUSAT.module_layout[0].image_url.includes('DEMO_MEDIA_TARGET'));
    const demoMediaRevoke = await demoPortal.Repo.call('revokeCmsMediaPublicAccess', { wilayah_id: 'DPP_PUSAT', file_id: 'DEMO_MEDIA_SOURCE' });
    assert.strictEqual(demoMediaRevoke.ok, true, 'Demo revokes unused CMS media access');
    const blockedDemoCreate = await demoPortal.Repo.call('saveUser', { username: 'humas_cms_isolation_e2e', fullname: 'Humas CMS Isolation E2E', role: 'ketua_divisi', divisi: 'humas', wilayah_id: 'DPW_JABO' });
    assert.strictEqual(blockedDemoCreate.code, 'MANDATE_APPROVAL_REQUIRED', 'Demo account creation without mandate must remain blocked');
    demoPortal.DemoAccounts.saveUser({ id: 'USR-E2E-DEMO-HUMAS', username: 'humas_cms_isolation_e2e', password: 'Demo123', fullName: 'Humas CMS Isolation E2E', role: 'ketua_divisi', divisi: 'humas', tenantId: 'DPW_JABO', mustChangePassword: false });
    assert.strictEqual((await demoPortal.Auth.login('humas_cms_isolation_e2e', 'Demo123')).ok, true, 'Seeded demo Humas fixture login for CMS ID isolation');
    const demoForeignHistory = await demoPortal.Repo.call('getPublicContentRevisions', { id: demoCmsId });
    const demoMissingHistory = await demoPortal.Repo.call('getPublicContentRevisions', { id: 'CMS-DEMO-NOT-REAL' });
    assert.strictEqual(demoForeignHistory.code, 'NOT_FOUND', 'Demo must hide foreign DPP content history IDs');
    assert.strictEqual(demoMissingHistory.code, demoForeignHistory.code, 'Demo foreign and missing history IDs must be indistinguishable');
    const demoForeignUpdate = await demoPortal.Repo.call('updatePublicContent', { id: demoCmsId, judul: 'Tidak boleh diubah' });
    const demoMissingUpdate = await demoPortal.Repo.call('updatePublicContent', { id: 'CMS-DEMO-NOT-REAL', judul: 'Tidak boleh diubah' });
    assert.strictEqual(demoForeignUpdate.code, 'NOT_FOUND', 'Demo must hide foreign DPP content update IDs');
    assert.strictEqual(demoMissingUpdate.code, demoForeignUpdate.code, 'Demo foreign and missing update IDs must be indistinguishable');
    const demoForeignSave = await demoPortal.Repo.call('savePublicContent', { id: demoCmsId, wilayah_id: 'DPW_JABO', kategori: 'WARTA', judul: 'Tidak boleh digandakan', konten: 'Uji tenant silang.', status: 'DRAFT' });
    assert.strictEqual(demoForeignSave.code, 'NOT_FOUND', 'Demo save must not report success or duplicate foreign content IDs');
    const demoForeignRevision = await demoPortal.Repo.call('restorePublicContentRevision', { revision_id: demoHistory.data.revisions[0].revision_id, reason: 'Uji isolasi lintas wilayah' });
    const demoMissingRevision = await demoPortal.Repo.call('restorePublicContentRevision', { revision_id: 'EDR-DEMO-NOT-REAL', reason: 'Uji isolasi lintas wilayah' });
    assert.strictEqual(demoForeignRevision.code, 'NOT_FOUND', 'Demo must hide foreign DPP revision IDs');
    assert.strictEqual(demoMissingRevision.code, demoForeignRevision.code, 'Demo foreign and missing revision IDs must be indistinguishable');
    const demoForeignReview = await demoPortal.Repo.call('acknowledgeEditorialReview', { content_id: demoReview.data.content.id });
    const demoMissingReview = await demoPortal.Repo.call('acknowledgeEditorialReview', { content_id: 'CMS-REVIEW-DEMO-NOT-REAL' });
    assert.strictEqual(demoForeignReview.code, 'NOT_FOUND', 'Demo must hide foreign DPP review task IDs');
    assert.strictEqual(demoMissingReview.code, demoForeignReview.code, 'Demo foreign and missing review IDs must be indistinguishable');
  });

  await test('E2E-42: DPP officers can find and decide DPW requests in the demo portal', async () => {
    const portal = createPortalVm({ location: { hostname: 'localhost', href: 'http://localhost/portal/?demo=1', search: '?demo=1' } });
    const login = async name => assert.ok((await portal.Auth.login(name, 'Demo123')).ok, name);
    const call = (action, payload) => portal.Repo.call(action, payload);
    await login('ketua_jabo');
    assert.equal(portal.Auth.canAccessWorkspace('sistem'), false);
    assert.equal((await call('getWilayahRegistry', {})).ok, false);
    await login('admin');
    const reg = await call('registerNewWilayah', { kode: 'DPW_LATIHAN', nama: 'Wilayah Latihan', slug: 'latihan' });
    assert.ok(reg.ok, reg.error);
    for (const [user, action, version] of [['sekretaris', 'PROPOSE', 0], ['ketua', 'APPROVE', 1], ['admin', 'EXECUTE', 2]]) {
      await login(user);
      assert.equal(portal.Auth.canAccessWorkspace('sistem'), true);
      const list = await call('getWilayahRegistry', {});
      assert.ok(list.ok, list.error);
      const row = list.data.list.find(region => region.code === 'DPW_LATIHAN' || region.id === 'DPW_LATIHAN');
      assert.ok(row, user + ' can find pending DPW');
      const decision = await call('processWilayahDecision', { id: 'DPW_LATIHAN', action_type: action, version, note: 'Simulasi R07' });
      assert.ok(decision.ok, decision.error);
    }
  });

  await test('E2E-41: demo account review, public confirmation and one ledger credit', async () => {
    const portal = createPortalVm({ location: { hostname: 'localhost', href: 'http://localhost/portal/?demo=1', search: '?demo=1' } });
    const login = async name => assert.ok((await portal.Auth.login(name, 'Demo123')).ok, name);
    const call = (action, payload) => portal.Repo.call(action, { wilayah_id: 'DPW_JABO', ...payload });
    await login('bendahara_jabo');
    const proposal = await call('processPaymentDecision', { action_type: 'PROPOSE', nama_akun: 'Bank Uji',
      no_rekening: '000012345', atas_nama: 'Unit Simulasi', tipe_akun: 'BANK', note: 'Uji lokal' });
    assert.ok(proposal.ok, proposal.error);
    const id = proposal.data.event.id;
    await login('ketua_jabo');
    const approval = await call('processPaymentDecision', { action_type: 'APPROVE', id, version: 1, note: 'Uji ketua' });
    assert.ok(approval.ok, approval.error);
    await login('bendahara_jabo');
    const balance = () => Number(portal.State.getDb().kas.balances.DPW_JABO?.INFAQ_DAKWAH || 0);
    const before = balance();
    const intent = { inv_id: 'INV-TEST-41', nominal: 152000, donor_name: 'Uji', destination_id: id };
    const receipt = await call('submitPublicDonationIntent', intent);
    assert.ok(receipt.ok, receipt.error);
    const transaction = receipt.data.transaction;
    assert.equal((await call('submitPublicDonationIntent', intent)).data.transaction.id, transaction.id);
    assert.equal(balance(), before);
    const verify = () => call('verifyKasBendahara', { keuangan_id: transaction.id, is_verified: true });
    const first = await verify();
    assert.ok(first.ok, first.error);
    assert.equal(balance(), before + intent.nominal);
    assert.equal((await verify()).ok, false);
    assert.equal(balance(), before + intent.nominal);
    const kas = portal.State.getDb().kas;
    const pusat = JSON.stringify(kas.balances.DPP_PUSAT);
    delete kas.balances.DPW_JABO;
    const stats = await call('getDashboardStats', {});
    assert.equal(stats.data.stats.saldo_kas, 0);
    const out = { id: 'TEST-OUT', tenantId: 'DPW_JABO', tipe: 'KELUAR', statusApproval: 'DRAFT', nominal: 1000, kantongSyariah: 'INFAQ_DAKWAH' };
    kas.transactions.push(out);
    const emergency = () => portal.State.executeDeadlockOverride('kas', out.id, 'Uji sintetis', 'SIM-41', { fullName: 'Uji', username: 'admin' });
    assert.equal(emergency().ok, false);
    assert.equal(out.statusApproval, 'DRAFT');
    assert.equal(JSON.stringify(kas.balances.DPP_PUSAT), pusat);
    kas.balances.DPW_JABO = { INFAQ_DAKWAH: 1500 };
    assert.ok(emergency().ok);
    assert.equal(emergency().ok, false);
    assert.equal(balance(), 500);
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

    const duplicateIntent = await (await fetchShim('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'submitPublicDonationIntent', token: '',
        payload: { wilayah_id: 'DPP_PUSAT', nominal: 350123, kantong_syariah: 'INFAQ_DAKWAH', donor_name: 'Hamba Allah E2E22', inv_id: 'INV-E2E-22', catatan: 'Transfer Bank Syariah E2E-22' }
      })
    })).json();
    assert.strictEqual(duplicateIntent.ok, true, 'Retrying identical donation intent must return the saved result');
    assert.strictEqual(duplicateIntent.data.transaction.id, trx.id, 'Retry must not create a second pending transaction');
    assert.strictEqual(duplicateIntent.data.no_voucher, intentRes.data.no_voucher, 'Retry must retain the original tracking voucher');

    const conflictingIntent = await (await fetchShim('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'submitPublicDonationIntent', token: '',
        payload: { wilayah_id: 'DPP_PUSAT', nominal: 350124, kantong_syariah: 'INFAQ_DAKWAH', donor_name: 'Hamba Allah E2E22', inv_id: 'INV-E2E-22' }
      })
    })).json();
    assert.strictEqual(conflictingIntent.ok, false, 'Reusing the same reference with changed content must be rejected');
    assert.strictEqual(conflictingIntent.code, 'IDEMPOTENCY_CONFLICT');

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
    const dppSuratForEscalation = await sekDppPortal.Repo.call('saveSurat', { wilayah_id: 'DPP_PUSAT', tipe: 'Surat Tugas', perihal: 'Surat privat untuk uji enumerasi', tujuan: 'Internal DPP' });
    assert.strictEqual(dppSuratForEscalation.ok, true, `Create DPP-only surat for escalation tenant test: ${dppSuratForEscalation.error}`);
    const foreignEscalation = await dpwKetPortal.Repo.call('escalateToDpp', { entity: 'surat', record_id: dppSuratForEscalation.data.surat.id, alasan: 'Uji penyamaran ID lintas tenant' });
    const missingEscalation = await dpwKetPortal.Repo.call('escalateToDpp', { entity: 'surat', record_id: 'SRT-ID-NOT-REAL-E22', alasan: 'Uji penyamaran ID lintas tenant' });
    assert.strictEqual(foreignEscalation.code, 'NOT_FOUND', 'Escalation by foreign record ID must hide its existence');
    assert.strictEqual(missingEscalation.code, foreignEscalation.code, 'Foreign and missing escalation IDs must return the same status');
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

  await test('E2E-25 (Phase 00): withdrawn cause, long sequence numbers & agenda filtering beyond 100 mixed records', async () => {
    const tenant = 'DPW_JABO';
    const causeId = 'CAUSE-PHASE00-INACTIVE';
    gas.context.dbInsert('Sheet_Causes', [causeId, tenant, 'Program ditarik Phase 00', 'dakwah', 100000, 0, 'Fixture uji', '', 'NONAKTIF', '']);
    const before = gas.context.dbFind('Sheet_Keuangan', { wilayah_id: tenant }).length;
    const inactiveCause = await (await fetchShim('/api', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submitPublicDonationIntent', token: '', payload: {
        wilayah_id: tenant, nominal: 100000, kantong_syariah: 'INFAQ_DAKWAH', donor_name: 'Uji Phase00', inv_id: 'INV-PHASE00-CAUSE', cause_id: causeId
      } })
    })).json();
    assert.strictEqual(inactiveCause.ok, false, 'Donation to an inactive cause must be rejected');
    assert.strictEqual(inactiveCause.code, 'CAUSE_UNAVAILABLE');
    assert.strictEqual(gas.context.dbFind('Sheet_Keuangan', { wilayah_id: tenant }).length, before, 'Rejected inactive cause must not create a general donation');

    for (let i = 0; i < 201; i++) {
      gas.context.dbInsert('Sheet_Causes', [`PHASE00-DPP-CAUSE-${String(i).padStart(3, '0')}`, 'DPP_PUSAT', `Program DPP ${i}`, 'dakwah', 100000, 0, 'Fixture uji', '', 'AKTIF', '']);
    }
    gas.context.dbInsert('Sheet_Causes', ['PHASE00-DPW-CAUSE-001', tenant, 'Program Jabodetabek', 'dakwah', 100000, 0, 'Fixture uji', '', 'AKTIF', '']);
    const localCauses = await (await fetchShim('/api?action=getPublicCauses&wilayah=jabodetabek', { method: 'GET' })).json();
    assert.strictEqual(localCauses.ok, true, 'Tenant-specific public cause listing must succeed');
    assert.ok(localCauses.data.list.some(item => item.id === 'PHASE00-DPW-CAUSE-001'), 'Tenant filter must run before the 200-row limit');
    assert.ok(localCauses.data.list.every(item => item.wilayah_id === tenant), 'Tenant-specific cause listing must not include another region');

    const seqTenant = 'PHASE00_SEQUENCE_TEST';
    gas.context.dbInsert('Sheet_Sequences', [seqTenant, 'SURAT_TEST', 998, '01-01-2026 00:00:00']);
    const sequence = [gas.context.getNextSequence(seqTenant, 'SURAT_TEST'), gas.context.getNextSequence(seqTenant, 'SURAT_TEST'), gas.context.getNextSequence(seqTenant, 'SURAT_TEST')];
    assert.deepStrictEqual(sequence, [999, 1000, 1001], 'Sequence must preserve transitions across 3 and 4 digits');
    assert.strictEqual(new Set(sequence).size, 3, 'Sequence numbers must remain unique across the boundary');

    for (let i = 0; i < 101; i++) {
      const year = 2000 + i;
      gas.context.dbInsert('Sheet_EditorialHistory', [`PHASE00-W-${String(i).padStart(3, '0')}`, tenant, 'WARTA', `Berita uji ${i}`, 'Konten uji', 'sekretaris_jabo', `01-01-${year} 10:00:00`, 'PUBLISHED', `berita-uji-${i}`]);
    }
    gas.context.dbInsert('Sheet_EditorialHistory', ['PHASE00-AGENDA-001', tenant, 'AGENDA', 'Agenda setelah berita ke-101', 'Agenda uji', 'sekretaris_jabo', '01-12-2026 10:00:00', 'PUBLISHED', 'agenda-phase00-001']);
    gas.context.dbInsert('Sheet_EditorialHistory', ['PHASE00-AGENDA-2027-B', tenant, 'AGENDA', 'Agenda Februari 2027', 'Acara dilaksanakan 15 Februari 2027.', 'sekretaris_jabo', '02-01-2027 10:00:00', 'PUBLISHED', 'agenda-phase00-2027-b']);
    gas.context.dbInsert('Sheet_EditorialHistory', ['PHASE00-AGENDA-2027-A', tenant, 'AGENDA', 'Agenda Januari 2027', 'Acara dilaksanakan 10 Januari 2027.', 'sekretaris_jabo', '03-01-2027 10:00:00', 'PUBLISHED', 'agenda-phase00-2027-a']);
    const localAgenda = await (await fetchShim('/api?action=getPublicAgenda&wilayah=jabodetabek', { method: 'GET' })).json();
    assert.strictEqual(localAgenda.ok, true, 'Local agenda endpoint must succeed after more than 100 preceding news items');
    assert.ok(localAgenda.data.list.some(item => item.id === 'PHASE00-AGENDA-001'), 'Agenda must remain visible after category filtering and pagination');
    assert.ok(localAgenda.data.list.every(item => item.wilayah_id === tenant), 'Empty/fallback behavior must not replace local agenda with DPP records');
    assert.strictEqual(localAgenda.data.list[0].id, 'PHASE00-AGENDA-2027-A', 'Agendas with dates must be sorted chronologically before undated items');
    assert.strictEqual(localAgenda.data.list.find(item => item.id === 'PHASE00-AGENDA-001').event_date, '', 'An agenda without an explicit event date must not inherit its edit timestamp');

    const localWarta = await (await fetchShim('/api?action=getPublicContent&wilayah=jabodetabek', { method: 'GET' })).json();
    assert.strictEqual(localWarta.ok, true, 'Tenant-specific published news endpoint must succeed');
    assert.strictEqual(localWarta.data.warta_maklumat[0].id, 'PHASE00-W-100', 'Newest published content must remain inside the 100-row public window');
    assert.ok(localWarta.data.warta_maklumat.length <= 100, 'Public news response must respect the existing 100-item cap');
  });

  await test('E2E-26 (Stage 07): editorial revision history, draft-only restore & tenant isolation', async () => {
    const adminPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminPortal.Auth.login('admin', adminNewPass)).ok, true, 'Superadmin login for editorial revision test');
    gas.context.dbInsert('Sheet_Vault_Files', ['VLT-MEDIA-DPP-1', 'MEDIA_DPP_PUBLIC', 'DPP_PUSAT', '06_ASSET_CMS', 'Foto DPP.jpg', 'image/jpeg', 120000, 'ANYONE_WITH_LINK', 'https://drive.google.com/file/d/MEDIA_DPP_PUBLIC/view', 'admin', '23-12-2026 10:00:00']);
    gas.context.dbInsert('Sheet_Vault_Files', ['VLT-MEDIA-DPP-2', 'MEDIA_DPP_PRIVATE', 'DPP_PUSAT', '06_ASSET_CMS', 'Foto privat.png', 'image/png', 120000, 'PRIVATE', 'https://drive.google.com/file/d/MEDIA_DPP_PRIVATE/view', 'admin', '23-12-2026 11:00:00']);
    gas.context.dbInsert('Sheet_Vault_Files', ['VLT-MEDIA-DPP-3', 'MEDIA_DPP_DOC', 'DPP_PUSAT', '01_SURAT_KELUAR', 'Surat publik.pdf', 'application/pdf', 120000, 'ANYONE_WITH_LINK', 'https://drive.google.com/file/d/MEDIA_DPP_DOC/view', 'admin', '23-12-2026 12:00:00']);
    gas.context.dbInsert('Sheet_Vault_Files', ['VLT-MEDIA-DPW-1', 'MEDIA_DPW_PUBLIC', 'DPW_JABO', '06_ASSET_CMS', 'Foto DPW.webp', 'image/webp', 90000, 'ANYONE_WITH_LINK', 'https://drive.google.com/file/d/MEDIA_DPW_PUBLIC/view', 'admin', '23-12-2026 13:00:00']);
    gas.context.dbInsert('Sheet_Settings', ['PUBLIC_MODULE_LAYOUT', JSON.stringify([{ id: 'foto_utama', image_url: 'https://drive.google.com/uc?export=view&id=MEDIA_DPP_PUBLIC' }]), 'DPP_PUSAT', 'admin', '23-12-2026 14:00:00']);
    const dppMedia = await adminPortal.Repo.call('getCmsMediaLibrary', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(dppMedia.ok, true, `Superadmin CMS media list must succeed: ${dppMedia.error}`);
    assert.deepStrictEqual(dppMedia.data.files.map(file => file.file_id), ['MEDIA_DPP_PUBLIC'], 'CMS media list must exclude private and non-CMS files');
    assert.strictEqual(dppMedia.data.files[0].url, 'https://drive.google.com/uc?export=view&id=MEDIA_DPP_PUBLIC', 'CMS media URL must be generated from a validated Drive file ID');
    assert.strictEqual(dppMedia.data.files[0].usage_count, 1, 'CMS media inventory must show controlled module references');
    assert.strictEqual(dppMedia.data.files[0].usages[0].module_id, 'foto_utama', 'Usage inventory must identify the module that references the asset');
    const dpwMedia = await adminPortal.Repo.call('getCmsMediaLibrary', { wilayah_id: 'DPW_JABO' });
    assert.deepStrictEqual(dpwMedia.data.files.map(file => file.file_id), ['MEDIA_DPW_PUBLIC'], 'Superadmin must receive only the selected tenant assets');
    const allMedia = await adminPortal.Repo.call('getCmsMediaLibrary', { wilayah_id: 'ALL' });
    assert.strictEqual(allMedia.ok, false, 'CMS media list must reject cross-tenant ALL scope');
    assert.strictEqual(allMedia.code, 'VALIDATION');
    const secretaryMediaPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await secretaryMediaPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword)).ok, true, 'Secretary login for CMS media role boundary');
    const blockedMedia = await secretaryMediaPortal.Repo.call('getCmsMediaLibrary', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(blockedMedia.ok, false, 'Routine secretary cannot use the CMS media library');
    assert.strictEqual(blockedMedia.code, 'FORBIDDEN_ROLE');
    const mediaEditorUser = seedSyntheticUser({ username: 'humas_media_e2e', fullname: 'Humas Media E2E', role: 'ketua_divisi', divisi: 'humas', wilayah_id: 'DPW_JABO' });
    const humasMediaPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await humasMediaPortal.Auth.login('humas_media_e2e', mediaEditorUser.password)).ok, true, 'Tenant Humas login for media tenant boundary');
    assert.strictEqual((await humasMediaPortal.Auth.changePassword(mediaEditorUser.password, 'HumasMedia#2026')).ok, true, 'Tenant Humas must pass first-login password gate');
    const ownMedia = await humasMediaPortal.Repo.call('getCmsMediaLibrary', { wilayah_id: 'DPW_JABO' });
    assert.deepStrictEqual(ownMedia.data.files.map(file => file.file_id), ['MEDIA_DPW_PUBLIC'], 'Humas receives public images from its own tenant only');
    const crossTenantMedia = await humasMediaPortal.Repo.call('getCmsMediaLibrary', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(crossTenantMedia.ok, false, 'Tenant Humas cannot request DPP media');
    assert.strictEqual(crossTenantMedia.code, 'FORBIDDEN_TENANT');
    gas.context.dbInsert('Sheet_Vault_Files', ['VLT-MEDIA-DPP-4', 'MEDIA_DPP_REPLACEMENT', 'DPP_PUSAT', '06_ASSET_CMS', 'Foto pengganti.jpg', 'image/jpeg', 110000, 'ANYONE_WITH_LINK', 'https://drive.google.com/file/d/MEDIA_DPP_REPLACEMENT/view', 'admin', '23-12-2026 14:00:00']);
    const blockedRevokeInUse = await adminPortal.Repo.call('revokeCmsMediaPublicAccess', { wilayah_id: 'DPP_PUSAT', file_id: 'MEDIA_DPP_PUBLIC' });
    assert.strictEqual(blockedRevokeInUse.ok, false, 'Public access cannot be revoked while an active module uses the asset');
    assert.strictEqual(blockedRevokeInUse.code, 'MEDIA_IN_USE');
    const replacedMedia = await adminPortal.Repo.call('replaceCmsMediaReferences', { wilayah_id: 'DPP_PUSAT', source_file_id: 'MEDIA_DPP_PUBLIC', target_file_id: 'MEDIA_DPP_REPLACEMENT' });
    assert.strictEqual(replacedMedia.ok, true, `Superadmin may replace all DPP references: ${replacedMedia.error}`);
    assert.strictEqual(replacedMedia.data.changed_settings, 1, 'Replacement updates the active module layout in one tenant');
    const mediaSettingAfterReplace = gas.context.dbFind('Sheet_Settings', { key: 'PUBLIC_MODULE_LAYOUT', wilayah_id: 'DPP_PUSAT' })[0];
    assert.ok(String(mediaSettingAfterReplace[1]).includes('MEDIA_DPP_REPLACEMENT'), 'Module layout must point at the replacement asset');
    const mockSourceDriveFile = { id: 'MEDIA_DPP_PUBLIC', access: 'ANYONE_WITH_LINK', permission: 'VIEW' };
    mockSourceDriveFile._api = { setSharing: (access, permission) => { mockSourceDriveFile.access = access; mockSourceDriveFile.permission = permission; } };
    gas.driveFiles.set(mockSourceDriveFile.id, mockSourceDriveFile);
    const revokedMedia = await adminPortal.Repo.call('revokeCmsMediaPublicAccess', { wilayah_id: 'DPP_PUSAT', file_id: 'MEDIA_DPP_PUBLIC' });
    assert.strictEqual(revokedMedia.ok, true, `Unused public media can be revoked: ${revokedMedia.error}`);
    assert.strictEqual(mockSourceDriveFile.access, gas.context.DriveApp.Access.PRIVATE, 'Revocation must update the Drive link-sharing permission');
    assert.strictEqual(gas.context.dbFind('Sheet_Vault_Files', { file_id: 'MEDIA_DPP_PUBLIC', wilayah_id: 'DPP_PUSAT' })[0][7], 'PRIVATE', 'Revocation must update Drive and Vault access metadata');
    const blockedReplacement = await humasMediaPortal.Repo.call('replaceCmsMediaReferences', { wilayah_id: 'DPP_PUSAT', source_file_id: 'MEDIA_DPW_PUBLIC', target_file_id: 'MEDIA_DPP_REPLACEMENT' });
    assert.strictEqual(blockedReplacement.ok, false, 'Tenant Humas cannot replace media across tenant boundaries');
    assert.strictEqual(blockedReplacement.code, 'FORBIDDEN_TENANT');
    const created = await adminPortal.Repo.call('savePublicContent', {
      wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Revisi sintetis tahap 07', konten: 'Versi awal yang perlu dapat dipulihkan kembali.', status: 'DRAFT', slug: 'revisi-sintetis-tahap-07', publish_at: '2099-01-01T10:00', expire_at: '', timezone: 'Asia/Jakarta'
    });
    assert.strictEqual(created.ok, true, `Synthetic editorial record must be created: ${created.error}`);
    const contentId = created.data.content.id;
    const update = await adminPortal.Repo.call('updatePublicContent', {
      id: contentId, wilayah_id: 'DPP_PUSAT', judul: 'Revisi sintetis tahap 07 diperbarui', konten: 'Versi kedua mengganti isi awal.', change_reason: 'Perbaikan isi untuk uji', publish_at: '2099-02-01T10:00', expire_at: '', timezone: 'Asia/Jakarta'
    });
    assert.strictEqual(update.ok, true, `Editorial update must succeed: ${update.error}`);
    const history = await adminPortal.Repo.call('getPublicContentRevisions', { id: contentId });
    assert.strictEqual(history.ok, true, `Editorial revision list must succeed: ${history.error}`);
    assert.strictEqual(history.data.revisions.length, 1, 'First update must preserve exactly one prior version');
    assert.strictEqual(history.data.revisions[0].konten, 'Versi awal yang perlu dapat dipulihkan kembali.');
    assert.strictEqual(history.data.revisions[0].publish_at, new Date('2099-01-01T03:00:00Z').toISOString(), 'Revision snapshot must preserve the earlier publication window');

    const dpwPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await dpwPortal.Auth.login('sekretaris_dpw_e2e', 'SekDpwBaru#2026')).ok, true, 'DPW secretary login for cross-tenant check');
    const blockedHistory = await dpwPortal.Repo.call('getPublicContentRevisions', { id: contentId });
    assert.strictEqual(blockedHistory.ok, false, 'DPW must not read DPP editorial revisions');
    const missingHistory = await dpwPortal.Repo.call('getPublicContentRevisions', { id: 'CMS-ID-NOT-REAL-E2E26' });
    assert.strictEqual(blockedHistory.code, 'NOT_FOUND', 'Foreign content history IDs are hidden as missing');
    assert.strictEqual(missingHistory.code, blockedHistory.code, 'Foreign and missing content IDs return the same history response');
    const blockedUpdate = await dpwPortal.Repo.call('updatePublicContent', { id: contentId, judul: 'Jangan disimpan', change_reason: 'Uji isolasi tenant' });
    const missingUpdate = await dpwPortal.Repo.call('updatePublicContent', { id: 'CMS-ID-NOT-REAL-E2E26', judul: 'Jangan disimpan', change_reason: 'Uji isolasi tenant' });
    assert.strictEqual(blockedUpdate.code, 'NOT_FOUND', 'Foreign content update IDs are hidden as missing');
    assert.strictEqual(missingUpdate.code, blockedUpdate.code, 'Foreign and missing content IDs return the same update response');
    const blockedRestore = await dpwPortal.Repo.call('restorePublicContentRevision', { revision_id: history.data.revisions[0].revision_id, reason: 'Uji pemulihan lintas tenant' });
    const missingRestore = await dpwPortal.Repo.call('restorePublicContentRevision', { revision_id: 'EDR-ID-NOT-REAL-E2E26', reason: 'Uji pemulihan lintas tenant' });
    assert.strictEqual(blockedRestore.code, 'NOT_FOUND', 'Foreign revision IDs are hidden as missing');
    assert.strictEqual(missingRestore.code, blockedRestore.code, 'Foreign and missing revision IDs return the same restore response');
    const blockedSave = await dpwPortal.Repo.call('savePublicContent', { id: contentId, wilayah_id: 'DPW_JABO', kategori: 'WARTA', judul: 'Jangan digandakan', konten: 'Percobaan tenant silang.', status: 'DRAFT' });
    assert.strictEqual(blockedSave.code, 'NOT_FOUND', 'Foreign IDs supplied to save must not be duplicated into another tenant');
    assert.strictEqual(gas.context.dbFind('Sheet_EditorialHistory', { id: contentId }).length, 1, 'Blocked cross-tenant actions must not create a duplicate content ID');

    const restored = await adminPortal.Repo.call('restorePublicContentRevision', { revision_id: history.data.revisions[0].revision_id, reason: 'Pulihkan isi yang disetujui' });
    assert.strictEqual(restored.ok, true, `Editorial revision restore must succeed: ${restored.error}`);
    assert.strictEqual(restored.data.content.konten, 'Versi awal yang perlu dapat dipulihkan kembali.');
    assert.strictEqual(restored.data.content.status, 'DRAFT', 'Restoring an old revision must never republish it automatically');
    assert.strictEqual(gas.context.dbFind('Sheet_EditorialRevisions', { content_id: contentId }).length, 2, 'Restore must preserve the current version before replacing it');
    const restoredScheduleList = await adminPortal.Repo.call('getPublicContentList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(restoredScheduleList.data.list.find(item => item.id === contentId).publish_at, new Date('2099-01-01T03:00:00Z').toISOString(), 'Restored revision must restore its publication schedule as well as its text');

    const internal = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'INTERNAL', judul: 'Konten internal sintetis', konten: 'Isi internal yang tidak boleh dibaca editor rutin.', status: 'DRAFT', slug: 'konten-internal-sintetis' });
    assert.strictEqual(internal.ok, true, `Superadmin may create an internal category: ${internal.error}`);
    await adminPortal.Repo.call('updatePublicContent', { id: internal.data.content.id, konten: 'Isi internal versi berikutnya.' });
    const sekretarisPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await sekretarisPortal.Auth.login('sekretaris_e2e', createdUsers.sekretaris_e2e.newPassword)).ok, true, 'DPP secretary login for category access check');
    const routineList = await sekretarisPortal.Repo.call('getPublicContentList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(routineList.ok, true, 'DPP secretary can list routine publication content');
    assert.ok(!routineList.data.list.some(item => item.id === internal.data.content.id), 'Internal editorial categories must be hidden from routine editors');
    const internalHistory = await sekretarisPortal.Repo.call('getPublicContentRevisions', { id: internal.data.content.id });
    assert.strictEqual(internalHistory.ok, false, 'Routine editors must not read revisions of internal categories');
    assert.strictEqual(internalHistory.code, 'FORBIDDEN_ROLE');

    const scheduled = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Terbit terjadwal sintetis', konten: 'Belum boleh tampil sebelum jadwal.', status: 'PUBLISHED', slug: 'terbit-terjadwal-sintetis', publish_at: '2099-01-01T10:00', expire_at: '', timezone: 'Asia/Jakarta' });
    assert.strictEqual(scheduled.ok, true, `Future publication schedule must save: ${scheduled.error}`);
    const expired = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Konten kedaluwarsa sintetis', konten: 'Sudah melewati batas tampil.', status: 'PUBLISHED', slug: 'konten-kedaluwarsa-sintetis', publish_at: '2000-01-01T10:00', expire_at: '2000-01-02T10:00', timezone: 'Asia/Jakarta' });
    assert.strictEqual(expired.ok, true, `Expired publication schedule must save: ${expired.error}`);
    const invalidSchedule = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Jadwal salah sintetis', konten: 'Tanggal akhir mendahului mulai.', status: 'PUBLISHED', slug: 'jadwal-salah-sintetis', publish_at: '2099-02-01T10:00', expire_at: '2099-02-01T09:00', timezone: 'Asia/Jakarta' });
    assert.strictEqual(invalidSchedule.ok, false, 'An expiry earlier than publication start must be rejected');
    const publicDpp = await (await fetchShim('/api?action=getPublicContent&wilayah=pusat', { method: 'GET' })).json();
    assert.ok(!publicDpp.data.warta_maklumat.some(item => item.id === scheduled.data.content.id), 'Future scheduled content must stay hidden from public reads');
    assert.ok(!publicDpp.data.warta_maklumat.some(item => item.id === expired.data.content.id), 'Expired content must stay hidden from public reads');
    const scheduleMeta = await adminPortal.Repo.call('getPublicContentList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(scheduleMeta.data.list.find(item => item.id === scheduled.data.content.id).publish_at, new Date('2099-01-01T03:00:00Z').toISOString(), 'Schedule API must preserve Asia/Jakarta local time as an explicit instant');
    const scheduledAgenda = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'AGENDA', judul: 'RSVP tertutup sampai jadwal', konten: 'Kegiatan 1 Januari 2099.', status: 'PUBLISHED', slug: 'rsvp-terjadwal-sintetis', publish_at: '2099-01-01T10:00', expire_at: '', timezone: 'Asia/Jakarta' });
    assert.strictEqual(scheduledAgenda.ok, true, `Scheduled agenda must save: ${scheduledAgenda.error}`);
    const scheduledRsvp = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'recordPublicAgendaRsvp', token: '', payload: { wilayah_id: 'DPP_PUSAT', agenda_id: scheduledAgenda.data.content.id, nama: 'Peserta Uji Jadwal', no_wa: '6281234567000', jumlah_peserta: 1 } }) })).json();
    assert.strictEqual(scheduledRsvp.ok, false, 'RSVP must stay closed before the agenda publication window begins');

    const quotaAgenda = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'AGENDA', judul: 'Agenda kuota dan daftar tunggu sintetis', konten: 'Kegiatan berlangsung 1 Januari 2098.', status: 'PUBLISHED', slug: 'agenda-kuota-daftar-tunggu-sintetis' });
    assert.strictEqual(quotaAgenda.ok, true, `Synthetic quota agenda must save: ${quotaAgenda.error}`);
    const quotaSettings = await adminPortal.Repo.call('updatePublicAgendaRegistrationSettings', { agenda_id: quotaAgenda.data.content.id, wilayah_id: 'DPP_PUSAT', capacity: 2, waitlist_capacity: 3, registration_closes_at: '', promotion_window_hours: 24 });
    assert.strictEqual(quotaSettings.ok, true, `Agenda quota configuration must save: ${quotaSettings.error}`);
    const crossTenantQuota = await dpwPortal.Repo.call('updatePublicAgendaRegistrationSettings', { agenda_id: quotaAgenda.data.content.id, wilayah_id: 'DPP_PUSAT', capacity: 100, waitlist_capacity: 0 });
    assert.strictEqual(crossTenantQuota.ok, false, 'DPW officers must not edit DPP agenda capacity');
    assert.strictEqual(crossTenantQuota.code, 'FORBIDDEN_TENANT');
    const submitRsvp = async (nama, whatsapp, jumlah_peserta) => (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'recordPublicAgendaRsvp', token: '', payload: { agenda_id: quotaAgenda.data.content.id, nama, whatsapp, jumlah_peserta } }) })).json();
    const confirmedRsvp = await submitRsvp('Peserta Kapasitas', '6281234567810', 2);
    assert.strictEqual(confirmedRsvp.ok, true, `First RSVP should reserve the last two seats: ${confirmedRsvp.error}`);
    assert.strictEqual(confirmedRsvp.data.registration_status, 'CONFIRMED');
    const duplicateRsvp = await submitRsvp('Peserta Kapasitas Duplikat', '6281234567810', 2);
    assert.strictEqual(duplicateRsvp.ok, true, 'Repeated phone and agenda pair must return the prior RSVP idempotently');
    assert.strictEqual(duplicateRsvp.data.duplicate, true);
    const waitlistedRsvp = await submitRsvp('Peserta Daftar Tunggu', '6281234567811', 1);
    assert.strictEqual(waitlistedRsvp.ok, true, `RSVP should enter the bounded waitlist: ${waitlistedRsvp.error}`);
    assert.strictEqual(waitlistedRsvp.data.registration_status, 'WAITLISTED');
    const secondWaitlistedRsvp = await submitRsvp('Peserta Daftar Tunggu Kedua', '6281234567813', 1);
    assert.strictEqual(secondWaitlistedRsvp.ok, true, `Second RSVP should enter remaining waitlist: ${secondWaitlistedRsvp.error}`);
    assert.strictEqual(secondWaitlistedRsvp.data.registration_status, 'WAITLISTED');
    const thirdWaitlistedRsvp = await submitRsvp('Peserta Daftar Tunggu Ketiga', '6281234567814', 1);
    assert.strictEqual(thirdWaitlistedRsvp.ok, true, `Third RSVP should fit in expanded waitlist: ${thirdWaitlistedRsvp.error}`);
    assert.strictEqual(thirdWaitlistedRsvp.data.registration_status, 'WAITLISTED');
    const fullRsvp = await submitRsvp('Peserta Kuota Penuh', '6281234567812', 1);
    assert.strictEqual(fullRsvp.ok, false, 'RSVP must reject when both seats and waitlist are full');
    assert.strictEqual(fullRsvp.code, 'REGISTRATION_FULL');
    const tooSmallQuota = await adminPortal.Repo.call('updatePublicAgendaRegistrationSettings', { agenda_id: quotaAgenda.data.content.id, capacity: 1, waitlist_capacity: 0, registration_closes_at: '' });
    assert.strictEqual(tooSmallQuota.ok, false, 'Capacity must not be reduced below confirmed attendance');
    const crossTenantCancel = await dpwPortal.Repo.call('cancelPublicAgendaRsvp', { rsvp_id: confirmedRsvp.data.rsvp.id, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(crossTenantCancel.ok, false, 'DPW officers must not cancel registrations for a DPP-owned agenda');
    assert.strictEqual(crossTenantCancel.code, 'FORBIDDEN_TENANT');
    const cancelConfirmed = await adminPortal.Repo.call('cancelPublicAgendaRsvp', { rsvp_id: confirmedRsvp.data.rsvp.id, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(cancelConfirmed.ok, true, `Confirmed RSVP cancellation must succeed: ${cancelConfirmed.error}`);
    assert.deepStrictEqual(cancelConfirmed.data.promoted_rsvp_ids, [waitlistedRsvp.data.rsvp.id, secondWaitlistedRsvp.data.rsvp.id], 'Waitlisted parties must be promoted in registration order without exceeding capacity');
    const confirmWrongPhone = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirmAgendaRsvpPromotion', token: '', payload: { agenda_id: quotaAgenda.data.content.id, confirmation_code: waitlistedRsvp.data.confirmation_code, whatsapp: '6281234567999' } }) })).json();
    assert.strictEqual(confirmWrongPhone.ok, false, 'Promotion confirmation must require both the matching code and WhatsApp');
    const confirmPromotion = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirmAgendaRsvpPromotion', token: '', payload: { agenda_id: quotaAgenda.data.content.id, confirmation_code: waitlistedRsvp.data.confirmation_code, whatsapp: '6281234567811' } }) })).json();
    assert.strictEqual(confirmPromotion.ok, true, `A promoted participant must be able to confirm the offered seat: ${confirmPromotion.error}`);
    assert.strictEqual(confirmPromotion.data.status, 'CONFIRMED');
    const secondPromotionRow = gas.context.dbFindOne('Sheet_Agenda_Rsvps', { id: secondWaitlistedRsvp.data.rsvp.id });
    gas.context.dbUpdate('Sheet_Agenda_Rsvps', 'id', secondPromotionRow[0], { confirmation_deadline: new Date(Date.now() - 60000).toISOString() });
    const expiredPromotion = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirmAgendaRsvpPromotion', token: '', payload: { agenda_id: quotaAgenda.data.content.id, confirmation_code: secondWaitlistedRsvp.data.confirmation_code, whatsapp: '6281234567813' } }) })).json();
    assert.strictEqual(expiredPromotion.ok, false, 'An expired offer must not be confirmed');
    assert.strictEqual(expiredPromotion.code, 'PROMOTION_EXPIRED');
    const nextPromotion = gas.context.dbFindOne('Sheet_Agenda_Rsvps', { id: thirdWaitlistedRsvp.data.rsvp.id });
    assert.strictEqual(nextPromotion[9], 'PROMOTED_PENDING', 'The next FIFO waitlist entry must receive an expired offer seat');
    const confirmNextPromotion = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirmAgendaRsvpPromotion', token: '', payload: { agenda_id: quotaAgenda.data.content.id, confirmation_code: thirdWaitlistedRsvp.data.confirmation_code, whatsapp: '6281234567814' } }) })).json();
    assert.strictEqual(confirmNextPromotion.ok, true, `The next participant should confirm after promotion expiry: ${confirmNextPromotion.error}`);
    const repeatCancel = await adminPortal.Repo.call('cancelPublicAgendaRsvp', { rsvp_id: confirmedRsvp.data.rsvp.id, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(repeatCancel.ok, true, 'Repeating the cancel action must be idempotent');
    const quotaRoster = await adminPortal.Repo.call('getPublicAgendaRsvps', { agenda_id: quotaAgenda.data.content.id, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(quotaRoster.data.total_peserta, 2, 'Only participants who confirmed an offered seat are counted as confirmed attendance');
    assert.strictEqual(quotaRoster.data.total_waitlisted_peserta, 0);
    assert.deepStrictEqual(quotaRoster.data.list.map(row => row.status).sort(), ['CANCELLED', 'CANCELLED', 'CONFIRMED', 'CONFIRMED']);

    const changeAgenda = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'AGENDA', judul: 'Agenda perubahan siklus sintetis', konten: 'Agenda untuk uji pindah, tunda, dan batal.', status: 'PUBLISHED', slug: 'agenda-perubahan-siklus-sintetis' });
    assert.strictEqual(changeAgenda.ok, true, `Change-notice agenda must save: ${changeAgenda.error}`);
    // RSVP must target this agenda; submit directly to avoid using the quota fixture closure.
    const registeredChange = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'recordPublicAgendaRsvp', token: '', payload: { wilayah_id: 'DPP_PUSAT', agenda_id: changeAgenda.data.content.id, nama: 'Peserta Perubahan', whatsapp: '6281234567890', jumlah_peserta: 1 } }) })).json();
    assert.strictEqual(registeredChange.ok, true, `RSVP for change test must save: ${registeredChange.error}`);
    assert.ok(registeredChange.data.rsvp.id, 'RSVP keeps a stable id for change notifications');
    const postponed = await adminPortal.Repo.call('updatePublicAgendaRegistrationSettings', { agenda_id: changeAgenda.data.content.id, wilayah_id: 'DPP_PUSAT', capacity: 0, waitlist_capacity: 0, registration_closes_at: '', promotion_window_hours: 24, event_start_at: '2098-04-03T10:30', event_state: 'POSTPONED', event_change_note: 'Jadwal ditunda; tanggal baru diumumkan melalui kanal resmi.' });
    assert.strictEqual(postponed.ok, true, `Postponing agenda should save: ${postponed.error}`);
    assert.strictEqual(postponed.data.settings.notice_cycle, 1, 'A change creates exactly one notification cycle');
    const publicChangedAgenda = await (await fetchShim('/api?action=getPublicAgenda&wilayah=pusat', { method: 'GET' })).json();
    const publicChanged = publicChangedAgenda.data.list.find(item => item.id === changeAgenda.data.content.id);
    assert.strictEqual(publicChanged.event_state, 'POSTPONED', 'Public agenda shows postponed state');
    assert.strictEqual(publicChanged.event_change_note, 'Jadwal ditunda; tanggal baru diumumkan melalui kanal resmi.');
    const blockedChangeRsvp = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'recordPublicAgendaRsvp', token: '', payload: { agenda_id: changeAgenda.data.content.id, nama: 'Pendaftar Baru Ditolak', whatsapp: '6281234567891' } }) })).json();
    assert.strictEqual(blockedChangeRsvp.ok, false, 'Postponed agenda must reject new RSVP');
    assert.strictEqual(blockedChangeRsvp.code, 'AGENDA_NOT_OPEN');
    const noticeRoster = await adminPortal.Repo.call('getPublicAgendaRsvps', { agenda_id: changeAgenda.data.content.id, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(noticeRoster.data.list[0].id, registeredChange.data.rsvp.id, 'Agenda change does not replace the participant RSVP id');
    assert.strictEqual(noticeRoster.data.list[0].agenda_notice_pending, true, 'Changed agenda creates a pending notice handoff');
    const crossTenantNotice = await dpwPortal.Repo.call('completeAgendaChangeNotice', { agenda_id: changeAgenda.data.content.id, notice_cycle: 1, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(crossTenantNotice.ok, false, 'DPW cannot acknowledge DPP participant notices');
    assert.strictEqual(crossTenantNotice.code, 'FORBIDDEN_TENANT');
    const completedNotice = await adminPortal.Repo.call('completeAgendaChangeNotice', { agenda_id: changeAgenda.data.content.id, notice_cycle: 1, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(completedNotice.ok, true, `Authorized notice handoff should complete: ${completedNotice.error}`);
    const repeatedNotice = await adminPortal.Repo.call('completeAgendaChangeNotice', { agenda_id: changeAgenda.data.content.id, notice_cycle: 1, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(repeatedNotice.ok, true, 'Notice acknowledgement is idempotent');
    assert.strictEqual(repeatedNotice.data.already_completed, true);
    const rescheduled = await adminPortal.Repo.call('updatePublicAgendaRegistrationSettings', { agenda_id: changeAgenda.data.content.id, wilayah_id: 'DPP_PUSAT', capacity: 0, waitlist_capacity: 0, registration_closes_at: '', promotion_window_hours: 24, event_start_at: '2098-04-10T10:30', event_state: 'SCHEDULED', event_change_note: 'Jadwal baru telah ditetapkan.' });
    assert.strictEqual(rescheduled.ok, true, `Rescheduling the agenda should save: ${rescheduled.error}`);
    assert.strictEqual(rescheduled.data.settings.notice_cycle, 2, 'A later change opens a new notice cycle');
    const staleNotice = await adminPortal.Repo.call('completeAgendaChangeNotice', { agenda_id: changeAgenda.data.content.id, notice_cycle: 1, wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(staleNotice.ok, false, 'An older notice cycle cannot complete the newer change');
    assert.strictEqual(staleNotice.code, 'STALE_NOTICE_CYCLE');
    const cancelledAgenda = await adminPortal.Repo.call('updatePublicAgendaRegistrationSettings', { agenda_id: changeAgenda.data.content.id, wilayah_id: 'DPP_PUSAT', capacity: 0, waitlist_capacity: 0, registration_closes_at: '', promotion_window_hours: 24, event_start_at: '2098-04-10T10:30', event_state: 'CANCELLED', event_change_note: 'Kegiatan dibatalkan. Mohon maaf atas perubahan ini.' });
    assert.strictEqual(cancelledAgenda.ok, true, `Cancelling the agenda should save: ${cancelledAgenda.error}`);
    assert.strictEqual(cancelledAgenda.data.settings.notice_cycle, 3, 'Cancellation opens one more notice cycle');
    const cancelledPublicAgenda = await (await fetchShim('/api?action=getPublicAgenda&wilayah=pusat', { method: 'GET' })).json();
    assert.strictEqual(cancelledPublicAgenda.data.list.find(item => item.id === changeAgenda.data.content.id).event_state, 'CANCELLED', 'Public site shows a cancelled agenda without changing its ID');
    const blockedCancelledRsvp = await (await fetchShim('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'recordPublicAgendaRsvp', token: '', payload: { agenda_id: changeAgenda.data.content.id, nama: 'Pendaftar Baru Setelah Batal', whatsapp: '6281234567892' } }) })).json();
    assert.strictEqual(blockedCancelledRsvp.ok, false, 'Cancelled agenda must reject new RSVP');
    assert.strictEqual(blockedCancelledRsvp.code, 'AGENDA_NOT_OPEN');

    const reviewContent = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Konten tinjau berkala sintetis', konten: 'Catatan internal untuk uji siklus tinjau.', status: 'PUBLISHED', slug: 'konten-tinjau-berkala-sintetis', review_at: new Date(Date.now() - 86400000).toISOString(), timezone: 'Asia/Jakarta' });
    assert.strictEqual(reviewContent.ok, true, `Content review schedule should save: ${reviewContent.error}`);
    const storedReviewSchedule = gas.context.dbFindOne('Sheet_EditorialSchedule', { content_id: reviewContent.data.content.id });
    assert.ok(storedReviewSchedule && storedReviewSchedule[7], 'Review date must persist in editorial schedule schema: ' + JSON.stringify(storedReviewSchedule));
    const reviewList = await adminPortal.Repo.call('getPublicContentList', { wilayah_id: 'DPP_PUSAT' });
    const dueReview = reviewList.data.list.find(row => row.id === reviewContent.data.content.id);
    assert.strictEqual(dueReview.review_due, true, 'Past review date must surface as a due internal task');
    assert.strictEqual(dueReview.review_task_for_you, true, 'The active review owner must receive the due task');
    const publicReviewRead = await (await fetchShim('/api?action=getPublicContent&wilayah=pusat', { method: 'GET' })).json();
    const publicReviewRow = publicReviewRead.data.warta_maklumat.find(row => row.id === reviewContent.data.content.id);
    assert.ok(publicReviewRow && !Object.prototype.hasOwnProperty.call(publicReviewRow, 'review_owner'), 'Internal review owner must not leak to the public API');
    const nextReviewAt = new Date(Date.now() + 90 * 86400000).toISOString();
    const reviewAcknowledged = await adminPortal.Repo.call('acknowledgeEditorialReview', { content_id: reviewContent.data.content.id, wilayah_id: 'DPP_PUSAT', next_review_at: nextReviewAt });
    assert.strictEqual(reviewAcknowledged.ok, true, `Due review should close and schedule its next cycle: ${reviewAcknowledged.error}`);
    const repeatReview = await adminPortal.Repo.call('acknowledgeEditorialReview', { content_id: reviewContent.data.content.id, wilayah_id: 'DPP_PUSAT', next_review_at: nextReviewAt });
    assert.strictEqual(repeatReview.ok, false, 'A reviewed cycle must not be acknowledged twice');
    assert.strictEqual(repeatReview.code, 'REVIEW_NOT_DUE');
    const crossTenantReview = await dpwPortal.Repo.call('acknowledgeEditorialReview', { content_id: reviewContent.data.content.id, wilayah_id: 'DPP_PUSAT', next_review_at: nextReviewAt });
    const missingReview = await dpwPortal.Repo.call('acknowledgeEditorialReview', { content_id: 'CMS-REVIEW-NOT-REAL', next_review_at: nextReviewAt });
    assert.strictEqual(crossTenantReview.ok, false, 'DPW officer must not acknowledge DPP content review');
    assert.strictEqual(crossTenantReview.code, 'NOT_FOUND', 'Foreign review task IDs must be hidden as missing');
    assert.strictEqual(missingReview.code, crossTenantReview.code, 'Foreign and missing review task IDs must be indistinguishable');

    const beforeMigrationPreview = gas.context.dbFind('Sheet_EditorialHistory', { wilayah_id: 'DPP_PUSAT' }).length;
    const legacyPreview = await adminPortal.Repo.call('previewLegacyPublicContentMigration', { wilayah_id: 'DPP_PUSAT', records: [
      { id: 'OLD-NEWS-1', wilayah_id: 'DPP_PUSAT', title: 'Berita lama siap ditinjau', content: 'Isi berita contoh dengan sumber sintetis.', category: 'NEWS', status: 'PUBLISHED', slug: 'berita-lama-siap-ditinjau' },
      { id: 'OLD-AGENDA-1', tenant_id: 'DPP_PUSAT', title: 'Agenda lama dengan status kosong', content: 'Kegiatan bersejarah.', category: 'EVENT' },
      { id: 'OLD-INVALID-1', wilayah_id: 'DPP_PUSAT', title: '', content: '', category: 'INTERNAL', status: 'LIVE' },
      { id: 'OLD-NO-TENANT-1', title: 'Tenant sumber kosong', content: 'Baris ini harus ditahan.', category: 'NEWS', status: 'PUBLISHED' },
      { id: 'OLD-WRONG-TENANT-1', wilayah_id: 'DPW_JABO', title: 'Tenant sumber tertukar', content: 'Baris lintas tenant harus ditahan.', category: 'NEWS', status: 'PUBLISHED' }
    ] });
    assert.strictEqual(legacyPreview.ok, true, `Legacy migration preview must succeed: ${legacyPreview.error}`);
    assert.deepStrictEqual([legacyPreview.data.source_count, legacyPreview.data.ready_count, legacyPreview.data.review_count, legacyPreview.data.writes_performed], [5, 1, 4, 0]);
    assert.strictEqual(legacyPreview.data.preview[0].mapped.kategori, 'WARTA');
    assert.strictEqual(legacyPreview.data.preview[1].mapped.status, 'DRAFT', 'Legacy rows without a status must remain draft in preview');
    assert.ok(legacyPreview.data.preview[2].issues.length >= 2, 'Unmapped category and empty content must be held for review');
    assert.ok(legacyPreview.data.preview[3].issues.some(issue => /tenant sumber kosong/i.test(issue)), 'Rows with blank source tenant IDs must be quarantined');
    assert.ok(legacyPreview.data.preview[4].issues.some(issue => /berbeda dari tujuan/i.test(issue)), 'Rows with swapped source tenant IDs must be quarantined');
    assert.strictEqual(gas.context.dbFind('Sheet_EditorialHistory', { wilayah_id: 'DPP_PUSAT' }).length, beforeMigrationPreview, 'Legacy content preview must never write editorial rows');
    const blockedLegacyPreview = await dpwPortal.Repo.call('previewLegacyPublicContentMigration', { wilayah_id: 'DPP_PUSAT', records: [{ title: 'Konten sintetis', content: 'Tidak boleh masuk preview lintas tenant.', category: 'NEWS', status: 'PUBLISHED' }] });
    assert.strictEqual(blockedLegacyPreview.ok, false, 'DPW editor cannot run the national legacy migration preview');
    assert.strictEqual(blockedLegacyPreview.code, 'FORBIDDEN_ROLE');

    const shared = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', judul: 'Maklumat untuk situs DPW sintetis', konten: 'Konten nasional yang dibagikan dengan persetujuan eksplisit.', status: 'PUBLISHED', slug: 'maklumat-untuk-dpw-sintetis' });
    assert.strictEqual(shared.ok, true, `Published DPP source for distribution must save: ${shared.error}`);
    const sharedId = shared.data.content.id;
    const shareResult = await adminPortal.Repo.call('updatePublicContentDistribution', { content_id: sharedId, target_ids: ['DPW_JABO'], reason: 'Persetujuan publikasi nasional' });
    assert.strictEqual(shareResult.ok, true, `Superadmin distribution update must succeed: ${shareResult.error}`);
    assert.strictEqual(shareResult.data.distributions.find(row => row.target_wilayah_id === 'DPW_JABO').status, 'ACTIVE');
    const distributionRead = await adminPortal.Repo.call('getPublicContentDistribution', { content_id: sharedId });
    assert.strictEqual(distributionRead.ok, true, `Superadmin distribution read must succeed: ${distributionRead.error}`);
    assert.deepStrictEqual(distributionRead.data.distributions.map(row => row.target_wilayah_id), ['DPW_JABO']);
    const duplicateTargets = await adminPortal.Repo.call('updatePublicContentDistribution', { content_id: sharedId, target_ids: ['DPW_JABO', 'DPW_JABO'], reason: 'Cegah target berulang' });
    assert.strictEqual(duplicateTargets.ok, false, 'Duplicate tenant targets must be rejected');
    assert.strictEqual(duplicateTargets.code, 'VALIDATION');
    const sharedPublic = await (await fetchShim('/api?action=getPublicContent&wilayah=jabodetabek', { method: 'GET' })).json();
    assert.ok(sharedPublic.data.warta_maklumat.some(item => item.id === sharedId && item.shared_readonly === true), 'DPW public site must receive approved DPP news as read-only source content');
    const sharedAgenda = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'AGENDA', judul: 'Agenda nasional untuk situs DPW sintetis', konten: 'Kegiatan nasional pada 1 Januari 2098.', status: 'PUBLISHED', slug: 'agenda-nasional-untuk-dpw-sintetis', event_date: '2098-01-01' });
    assert.strictEqual(sharedAgenda.ok, true, `Published DPP agenda for distribution must save: ${sharedAgenda.error}`);
    const shareAgenda = await adminPortal.Repo.call('updatePublicContentDistribution', { content_id: sharedAgenda.data.content.id, target_ids: ['DPW_JABO'], reason: 'Agenda nasional lintas wilayah' });
    assert.strictEqual(shareAgenda.ok, true, `DPP agenda distribution must succeed: ${shareAgenda.error}`);
    const sharedAgendaPublic = await (await fetchShim('/api?action=getPublicAgenda&wilayah=jabodetabek', { method: 'GET' })).json();
    assert.ok(sharedAgendaPublic.data.list.some(item => item.id === sharedAgenda.data.content.id && item.shared_readonly === true), 'DPW public agenda endpoint must receive approved DPP agenda as read-only source content');
    const sharedAdminList = await dpwPortal.Repo.call('getPublicContentList', { wilayah_id: 'DPW_JABO' });
    assert.strictEqual(sharedAdminList.ok, true, `DPW content list must include shared national content: ${sharedAdminList.error}`);
    assert.ok(sharedAdminList.data.list.some(item => item.id === sharedId && item.shared_readonly === true), 'DPW portal must label shared DPP content as read-only');
    const directRead = await dpwPortal.Repo.call('getPublicContentDistribution', { content_id: sharedId });
    assert.strictEqual(directRead.ok, false, 'DPW cannot inspect DPP distribution administration endpoint');
    assert.strictEqual(directRead.code, 'FORBIDDEN_ROLE');
    const unpublishShared = await adminPortal.Repo.call('updatePublicContent', { id: sharedId, status: 'UNPUBLISHED', change_reason: 'Tarik sumber dari situs publik' });
    assert.strictEqual(unpublishShared.ok, true, `Unpublishing shared DPP source must succeed: ${unpublishShared.error}`);
    assert.strictEqual(gas.context.dbFind('Sheet_EditorialDistribution', { content_id: sharedId })[0][4], 'WITHDRAWN', 'Unpublishing the DPP source must withdraw active tenant distribution records');
    const withdrawnPublic = await (await fetchShim('/api?action=getPublicContent&wilayah=jabodetabek', { method: 'GET' })).json();
    assert.ok(!withdrawnPublic.data.warta_maklumat.some(item => item.id === sharedId), 'Withdrawn source content must disappear from the DPW public site');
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

  await test('E2E-27 (V36): tenant public site status hides public data and blocks submissions', async () => {
    const adminPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminPortal.Auth.login('admin', adminNewPass)).ok, true, 'Superadmin login for V36');
    const publicClient = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });

    const invalid = await adminPortal.Repo.call('saveSettings', { wilayah_id: 'DPW_JABO', settings: { PUBLIC_SITE_STATUS: 'BROKEN' } });
    assert.strictEqual(invalid.ok, false, 'Unknown public status must be rejected');
    assert.strictEqual(invalid.code, 'VALIDATION');

    for (const status of ['PREPARATION', 'MAINTENANCE', 'FROZEN']) {
      const saved = await adminPortal.Repo.call('saveSettings', {
        wilayah_id: 'DPW_JABO',
        settings: { PUBLIC_SITE_STATUS: status, PUBLIC_SITE_STATUS_MESSAGE: '<b>Informasi</b> untuk pengunjung' }
      });
      assert.strictEqual(saved.ok, true, `Set ${status} must succeed: ${saved.error}`);
      const content = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
      assert.strictEqual(content.ok, true, `Status-only content response for ${status} must load`);
      assert.strictEqual(content.data.public_config.site_status, status);
      assert.strictEqual(content.data.public_config.site_status_message, 'Informasi untuk pengunjung', 'Status notice must be sanitized');
      assert.deepStrictEqual(content.data.warta_maklumat, [], 'Nonactive tenant must not expose public editorial content');
      for (const action of ['getPublicAgenda', 'getPublicCauses', 'getKasTransparency']) {
        const result = await publicClient.ApiClient.request(action, { wilayah: 'jabodetabek' });
        assert.strictEqual(result.ok, false, `${action} must be blocked while ${status}`);
        assert.strictEqual(result.code, 'PUBLIC_SITE_UNAVAILABLE');
      }
    }

    const blockedCalls = [
      ['registerMember', { wilayah_id: 'DPW_JABO' }],
      ['submitPublicDonationIntent', { wilayah_id: 'DPW_JABO', nominal: 25000, donor_name: 'Penguji', inv_id: 'STATUS-TEST-001' }],
      ['submitConsultation', { wilayah_id: 'DPW_JABO', pertanyaan: 'Pertanyaan pengujian status' }],
      ['submitAdvokasiIntake', { wilayah_id: 'DPW_JABO', nama_dai: 'Penguji', kronologi: 'Laporan sintetis untuk pengujian status.' }]
    ];
    for (const [action, payload] of blockedCalls) {
      const result = await publicClient.ApiClient.request(action, payload);
      assert.strictEqual(result.ok, false, `${action} must be blocked while tenant site is frozen`);
      assert.strictEqual(result.code, 'PUBLIC_SITE_UNAVAILABLE');
    }

    const humasUser = seedSyntheticUser({ username: 'humas_site_status_e2e', fullname: 'Humas Status E2E', role: 'ketua_divisi', divisi: 'humas', wilayah_id: 'DPW_JABO' });
    const humasPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await humasPortal.Auth.login('humas_site_status_e2e', humasUser.password)).ok, true, 'Humas first login');
    const humasPassword = humasUser.password;
    assert.strictEqual((await humasPortal.Auth.changePassword(humasPassword, 'HumasSite#2026')).ok, true, 'Humas changes temporary password');
    const humasStatusWrite = await humasPortal.Repo.call('saveSettings', { wilayah_id: 'DPW_JABO', settings: { PUBLIC_SITE_STATUS: 'ACTIVE' } });
    assert.strictEqual(humasStatusWrite.ok, false, 'Humas cannot change full tenant site status');
    assert.strictEqual(humasStatusWrite.code, 'FORBIDDEN_ROLE');

    const restored = await adminPortal.Repo.call('saveSettings', { wilayah_id: 'DPW_JABO', settings: { PUBLIC_SITE_STATUS: 'ACTIVE', PUBLIC_SITE_STATUS_MESSAGE: '' } });
    assert.strictEqual(restored.ok, true, `Restore DPW public status after test: ${restored.error}`);
    const activeContent = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
    assert.strictEqual(activeContent.data.public_config.site_status, 'ACTIVE', 'Restored tenant must serve normal site config');
  });

  await test('E2E-28 (V37): public link/media audit, owner task and automatic recheck', async () => {
    const adminPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminPortal.Auth.login('admin', adminNewPass)).ok, true, 'Superadmin login for V37');
    const currentAdmin = adminPortal.Auth.getCurrentUser();
    const syntheticFileId = 'MISSING_MEDIA_REFERENCE_2026';
    gas.context.dbInsert('Sheet_Settings', ['PUBLIC_MODULE_LAYOUT_DRAFT', JSON.stringify([{ id: 'broken-link-fixture', route: '#/rute-tidak-ada', image_url: `https://drive.google.com/uc?export=view&id=${syntheticFileId}` }]), 'DPP_PUSAT', currentAdmin.username, '20-12-2026 12:00:00']);
    gas.context.dbInsert('Sheet_EditorialHistory', ['E2E-V37-EXTERNAL', 'DPP_PUSAT', 'WARTA', 'Uji tautan eksternal', '<a href="https://example.invalid/path">Sumber</a>', currentAdmin.username, '20-12-2026 12:00:00', 'DRAFT', 'uji-tautan-eksternal']);

    const audit = await adminPortal.Repo.call('auditPublicReferences', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(audit.ok, true, `V37 audit should succeed: ${audit.error}`);
    assert.ok(audit.data.issues.some(issue => issue.issue_type === 'BROKEN_INTERNAL_ROUTE' && issue.target_ref === '#/rute-tidak-ada'), 'Audit finds dead internal route');
    assert.ok(audit.data.issues.some(issue => issue.issue_type === 'MEDIA_REFERENCE_MISSING' && issue.target_ref.includes(syntheticFileId)), 'Audit finds missing tenant Drive reference');
    assert.ok(audit.data.manual_checks.some(item => item.host === 'example.invalid'), 'External destination is flagged for manual review without server fetch');

    const mediaIssue = audit.data.issues.find(issue => issue.issue_type === 'MEDIA_REFERENCE_MISSING');
    const task = await adminPortal.Repo.call('savePublicHealthTask', { wilayah_id: 'DPP_PUSAT', issue_key: mediaIssue.issue_key, issue_type: mediaIssue.issue_type, target_ref: mediaIssue.target_ref, title: mediaIssue.title, owner: currentAdmin.username });
    assert.strictEqual(task.ok, true, `Assign issue to active same-tenant owner: ${task.error}`);
    const duplicate = await adminPortal.Repo.call('savePublicHealthTask', { wilayah_id: 'DPP_PUSAT', issue_key: mediaIssue.issue_key, issue_type: mediaIssue.issue_type, target_ref: mediaIssue.target_ref, title: mediaIssue.title, owner: currentAdmin.username });
    assert.strictEqual(duplicate.ok, false, 'Duplicate active task is blocked');
    assert.strictEqual(duplicate.code, 'DUPLICATE_TASK');
    const progress = await adminPortal.Repo.call('updatePublicHealthTask', { task_id: task.data.task.id, status: 'IN_PROGRESS', owner: currentAdmin.username });
    assert.strictEqual(progress.ok, true, `Task progress update succeeds: ${progress.error}`);
    const humasUser = seedSyntheticUser({ username: 'humas_publictask_e2e', fullname: 'Humas Public Task E2E', role: 'ketua_divisi', divisi: 'humas', wilayah_id: 'DPW_JABO' });
    const humasPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await humasPortal.Auth.login('humas_publictask_e2e', humasUser.password)).ok, true, 'Tenant Humas login for task ID isolation');
    assert.strictEqual((await humasPortal.Auth.changePassword(humasUser.password, 'HumasTask#2026')).ok, true, 'Tenant Humas must pass first-login password gate for task ID isolation');
    const foreignTask = await humasPortal.Repo.call('updatePublicHealthTask', { task_id: task.data.task.id, status: 'IN_PROGRESS', owner: 'humas_publictask_e2e' });
    const missingTask = await humasPortal.Repo.call('updatePublicHealthTask', { task_id: 'PHT-NOT-REAL', status: 'IN_PROGRESS', owner: 'humas_publictask_e2e' });
    assert.strictEqual(foreignTask.code, 'NOT_FOUND', 'Tenant Humas cannot distinguish a foreign task ID from a missing one');
    assert.strictEqual(missingTask.code, foreignTask.code, 'Foreign and missing public health task IDs return the same status');

    const setting = gas.context.dbFindOne('Sheet_Settings', { key: 'PUBLIC_MODULE_LAYOUT_DRAFT', wilayah_id: 'DPP_PUSAT' });
    assert.ok(setting, 'Synthetic V37 draft setting exists');
    gas.context.dbUpdate('Sheet_Settings', 'key', 'PUBLIC_MODULE_LAYOUT_DRAFT', { value: '[]' });
    const recheck = await adminPortal.Repo.call('auditPublicReferences', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(recheck.ok, true, `V37 recheck succeeds: ${recheck.error}`);
    const resolved = recheck.data.tasks.find(item => item.id === task.data.task.id);
    assert.strictEqual(resolved.status, 'RESOLVED', 'Fixed reference is automatically resolved on recheck');
    assert.ok(resolved.checked_at, 'Resolved task records recheck time');
  });

  await test('E2E-29 (V38): regional slug aliases and payment destination tenant isolation', async () => {
    const adminPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    const publicClient = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminPortal.Auth.login('admin', adminNewPass)).ok, true, 'Superadmin login for V38');
    const originalSlug = 'jabodetabek';
    const nextSlug = 'jabodetabek-v38';
    const rename = await adminPortal.Repo.call('updateWilayah', { id: 'DPW_JABO', slug: nextSlug });
    assert.strictEqual(rename.ok, true, `DPW slug change succeeds: ${rename.error}`);

    const aliases = await publicClient.ApiClient.request('getWilayahList', {});
    const jabo = aliases.data.list.find(item => item.id === 'DPW_JABO');
    assert.ok(jabo && Array.isArray(jabo.slug_aliases) && jabo.slug_aliases.includes(originalSlug), `Old slug is retained as an alias to the stable tenant ID: ${JSON.stringify(jabo || aliases)}`);
    const oldUrl = await publicClient.ApiClient.request('getPublicContent', { wilayah: originalSlug });
    const newUrl = await publicClient.ApiClient.request('getPublicContent', { wilayah: nextSlug });
    assert.strictEqual(oldUrl.data.wilayah.id, 'DPW_JABO', 'Old slug resolves directly to the canonical DPW');
    assert.strictEqual(newUrl.data.wilayah.id, 'DPW_JABO', 'New slug resolves to the same DPW');

    const reserved = await adminPortal.Repo.call('registerNewWilayah', { kode: 'ALIASV38', nama: 'Uji Alias V38', slug: originalSlug });
    assert.strictEqual(reserved.ok, false, 'A historical alias cannot be reused by another tenant');
    assert.strictEqual(reserved.code, 'VALIDATION');

    const dppAccounts = await publicClient.ApiClient.request('getPublicPaymentAccounts', { wilayah: 'pusat' });
    const dpwAccounts = await publicClient.ApiClient.request('getPublicPaymentAccounts', { wilayah: nextSlug });
    assert.strictEqual(dppAccounts.ok, true, `DPP payment account endpoint succeeds: ${dppAccounts.error}`);
    assert.ok(dppAccounts.data.accounts.every(account => account.wilayah_id === 'DPP_PUSAT'), 'DPP response contains DPP records only');
    assert.strictEqual(dpwAccounts.ok, true, `DPW payment account endpoint succeeds: ${dpwAccounts.error}`);
    assert.ok(dpwAccounts.data.accounts.every(account => account.wilayah_id === 'DPW_JABO'), 'DPW response contains DPW records only');
    assert.strictEqual(dpwAccounts.data.accounts.length, 0, 'DPW without its own account does not inherit the DPP account');

    const donation = await publicClient.ApiClient.request('submitPublicDonationIntent', {
      wilayah_id: 'DPW_JABO', nominal: 25000, donor_name: 'Penguji V38',
      kantong_syariah: 'INFAQ_DAKWAH', inv_id: 'E2E-V38-DONATION-01'
    });
    assert.strictEqual(donation.ok, false, 'Donation submission is rejected without an active same-tenant bank account');
    assert.strictEqual(donation.code, 'PAYMENT_DESTINATION_UNAVAILABLE');

    const restore = await adminPortal.Repo.call('updateWilayah', { id: 'DPW_JABO', slug: originalSlug });
    assert.strictEqual(restore.ok, true, `Restore DPW canonical slug: ${restore.error}`);
    const finalAliases = await publicClient.ApiClient.request('getWilayahList', {});
    const finalJabo = finalAliases.data.list.find(item => item.id === 'DPW_JABO');
    assert.ok(finalJabo.slug_aliases.includes(nextSlug), 'Intermediate slug remains a direct stable-ID alias after restore');
  });

  await test('E2E-30 (V39): editorial unit is explicit and original author survives handoff edits', async () => {
    const adminPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminPortal.Auth.login('admin', adminNewPass)).ok, true, 'Superadmin login for V39');
    const missingUnit = await adminPortal.Repo.call('savePublicContent', { kategori: 'WARTA', status: 'PUBLISHED', judul: 'Unit kosong V39', konten: 'Uji unit eksplisit.' });
    assert.strictEqual(missingUnit.ok, false, 'Publishing without a unit is blocked');
    assert.strictEqual(missingUnit.code, 'VALIDATION');

    const created = await adminPortal.Repo.call('savePublicContent', { wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', status: 'PUBLISHED', judul: 'Uji pemilik konten V39', konten: 'Versi pertama.' });
    assert.strictEqual(created.ok, true, `Published content with explicit unit succeeds: ${created.error}`);
    const originalAuthor = created.data.content.author;
    const editorialSchedule = gas.context.dbFindOne('Sheet_EditorialSchedule', { content_id: created.data.content.id });
    assert.strictEqual(editorialSchedule[8], 'admin', 'An active same-tenant editor is recorded as responsible owner');
    const updated = await adminPortal.Repo.call('updatePublicContent', { id: created.data.content.id, wilayah_id: 'DPP_PUSAT', kategori: 'WARTA', status: 'PUBLISHED', judul: 'Uji pemilik konten V39 diperbarui', konten: 'Versi kedua.' });
    assert.strictEqual(updated.ok, true, `Content handoff edit succeeds: ${updated.error}`);
    assert.strictEqual(updated.data.content.author, originalAuthor, 'Original content author remains unchanged after later edits');
    const revisions = await adminPortal.Repo.call('getPublicContentRevisions', { id: created.data.content.id });
    assert.strictEqual(revisions.ok, true, 'Revision history remains available after editing');
    assert.ok(revisions.data.revisions.some(item => item.changed_by === 'admin'), 'The editing responsible user is retained in revision history');
  });

  await test('E2E-31 (V40): public article deep links and in-app share fallback carry no session token', async () => {
    const fs = await import('node:fs');
    const publicHtml = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
    const publicApp = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
    assert.ok(publicHtml.includes('data-action="share-warta-url"'), 'Public article reader exposes native share action');
    assert.ok(publicHtml.includes('data-action="copy-warta-url"'), 'Public article reader retains copy-link fallback');
    assert.ok(publicApp.includes("navigator.share({ title, text: title, url: shareUrl })"), 'Supported mobile browsers can share through the native share sheet');
    assert.ok(publicApp.includes("if (error && error.name === 'AbortError') return"), 'User cancellation does not create a spurious copy');
    assert.ok(publicApp.includes("route.startsWith('#/warta/')"), 'A shared article hash route opens directly from social in-app browsers');
    const shareBuilder = publicApp.match(/const shareUrl =[\s\S]*?(?=\n\s*if \(tagEl\))/);
    assert.ok(shareBuilder && shareBuilder[0].includes('#/warta/') && !shareBuilder[0].includes('token='), 'Public article share links do not carry portal session tokens');
    assert.ok(publicApp.includes("tenantHostResolution = 'blocked'"), 'Unknown or foreign hosts fail closed instead of falling back to DPP');
    assert.ok(publicApp.includes("if (tenantHostResolution === 'checking' || tenantHostResolution === 'blocked') return null"), 'A blocked host cannot resolve a fallback tenant during async loading');
    assert.ok(publicApp.includes("document.body.classList.add('public-tenant-host-blocked')"), 'Blocked host hides public tenant content while showing an unavailable-address message');
  });

  await test('E2E-32 (V41): nonadmin dashboard defaults to role context and three priorities', async () => {
    const fs = await import('node:fs');
    const portalHtml = fs.readFileSync(new URL('../portal/index.html', import.meta.url), 'utf8');
    const dashboardSrc = fs.readFileSync(new URL('../portal/workspaces/dashboard.js', import.meta.url), 'utf8');
    assert.ok(portalHtml.includes('id="dashboard-simple-context"'), 'Dashboard has a dedicated region and role context panel');
    assert.ok(portalHtml.includes('id="dashboard-daily-actions"'), 'Dashboard has one role-specific daily officer section');
    assert.ok(portalHtml.includes('<details id="dashboard-advanced-summary"'), 'Additional statistics are collapsed behind a details disclosure');
    assert.ok(dashboardSrc.includes('const simpleMode = user.role !== \'superadmin\''), 'Nonadmin accounts use simple dashboard mode by default');
    assert.ok(dashboardSrc.includes('actionItems.slice(0, 3)'), 'Simple dashboard shows no more than three priority cards');
    assert.ok(dashboardSrc.includes('renderDailyOfficerActions(user, scopeLabel)'), 'Daily executive roles receive one contextual extra section');
    assert.ok(dashboardSrc.includes('advancedSummary.open = !simpleMode'), 'Advanced summaries stay collapsed for nonadmins and open for superadmin');
  });

  await test('E2E-33 (V42): contextual help can be skipped and reopened without form reset', async () => {
    const fs = await import('node:fs');
    const portalHtml = fs.readFileSync(new URL('../portal/index.html', import.meta.url), 'utf8');
    const portalApp = fs.readFileSync(new URL('../portal/app.js', import.meta.url), 'utf8');
    assert.ok(portalHtml.includes('id="modal-context-help"'), 'A reusable accessible help dialog exists');
    assert.ok(portalHtml.includes('Lewati panduan') && portalHtml.includes('Kembali ke tugas'), 'Help can be dismissed and returned from');
    assert.ok(portalHtml.includes("App.openContextHelp('dashboard')"), 'Help can be reopened next to priorities');
    const helpFunction = portalApp.match(/function openContextHelp\([\s\S]*?\n  \}/);
    assert.ok(helpFunction, 'Context help handler exists');
    assert.ok(helpFunction[0].includes('modal.classList.remove(\'hidden\')'), 'Help handler opens the dialog');
    assert.ok(!helpFunction[0].includes('.reset(') && !helpFunction[0].includes('form.reset'), 'Help open/close logic does not clear task form input');
    for (const role of ['ketua', 'sekretaris', 'bendahara', 'ketua_divisi']) assert.ok(helpFunction[0].includes(`${role}:`), `Role-specific guidance exists for ${role}`);
  });

  await test('E2E-34 (V43): high-impact confirmations include context and server rejects stale or self approval', async () => {
    const fs = await import('node:fs');
    const portalHtml = fs.readFileSync(new URL('../portal/index.html', import.meta.url), 'utf8');
    const portalApp = fs.readFileSync(new URL('../portal/app.js', import.meta.url), 'utf8');
    assert.ok(portalHtml.includes('id="confirm-dialog-context"'), 'Confirmation dialog has structured impact context');
    for (const field of ['Pelaku', 'Unit kerja', 'Objek', 'Akibat']) assert.ok(portalApp.includes(`['${field}'`), `Confirmation context includes ${field}`);
    assert.ok(portalApp.includes("if (confirmCallback)"), 'Only the explicit confirm action runs the mutation callback');
    assert.ok(portalApp.includes("['Nominal'") && portalApp.includes("['Hak yang digunakan'"), 'Amount and permission are shown when supplied');

    const ketuaPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    await ketuaPortal.Auth.login('ketua_e2e', createdUsers.ketua_e2e.newPassword);
    gas.context.dbInsert('Sheet_Surat', ['SRT-V43-SELF', 'DPP_PUSAT', '', 'Surat Tugas', 'Naskah pembuat sendiri', 'DPP', '20-12-2026', '', '{}', 'AJUKAN', '', '', '', 'ketua_e2e', '20-12-2026 12:00:00', '']);
    const selfVersion = (await ketuaPortal.Repo.call('getSuratList', {})).data.list.find(row => row.id === 'SRT-V43-SELF').version;
    const selfApproval = await ketuaPortal.Repo.call('approveSurat', { surat_id: 'SRT-V43-SELF', is_approved: true, expected_version: selfVersion });
    assert.strictEqual(selfApproval.ok, false, 'Author cannot approve their own submitted letter');
    assert.strictEqual(selfApproval.code, 'FORBIDDEN_ROLE');
    assert.strictEqual(gas.context.dbFindOne('Sheet_Surat', { id: 'SRT-V43-SELF' })[9], 'AJUKAN', 'Self-approval rejection leaves status unchanged');

    gas.context.dbInsert('Sheet_Surat', ['SRT-V43-STALE', 'DPP_PUSAT', '', 'Surat Tugas', 'Perihal sebelum perubahan', 'DPP', '20-12-2026', '', '{}', 'AJUKAN', '', '', '', 'sekretaris_e2e', '20-12-2026 12:00:00', '']);
    const staleRow = (await ketuaPortal.Repo.call('getSuratList', {})).data.list.find(row => row.id === 'SRT-V43-STALE');
    gas.context.dbUpdate('Sheet_Surat', 'id', 'SRT-V43-STALE', { perihal: 'Perihal setelah perubahan' });
    const staleApproval = await ketuaPortal.Repo.call('approveSurat', { surat_id: 'SRT-V43-STALE', is_approved: true, expected_version: staleRow.version });
    assert.strictEqual(staleApproval.ok, false, 'Approval using an old letter snapshot is blocked');
    assert.strictEqual(staleApproval.code, 'STALE_RECORD');
    assert.strictEqual(gas.context.dbFindOne('Sheet_Surat', { id: 'SRT-V43-STALE' })[9], 'AJUKAN', 'Stale rejection leaves status unchanged');

    const bendaharaPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    await bendaharaPortal.Auth.login('bendahara_e2e', createdUsers.bendahara_e2e.newPassword);
    gas.context.dbInsert('Sheet_Keuangan', ['KEU-V43-STALE', 'DPP_PUSAT', 'BKM-V43', 'MASUK', 'INFAQ_DAKWAH', 'Uji snapshot kas', 150000, '20-12-2026', 'Bukti uji V43', '', 'VERIFIKASI_BENDAHARA', '', '', '', '20-12-2026 12:00:00', 'PUBLIK']);
    const staleKas = await bendaharaPortal.Repo.call('verifyKasBendahara', { keuangan_id: 'KEU-V43-STALE', is_verified: true, expected_status: 'APPROVED', expected_nominal: 150000, expected_wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(staleKas.ok, false, 'Stale kas snapshot is blocked');
    assert.strictEqual(staleKas.code, 'STALE_RECORD');
    assert.strictEqual(gas.context.dbFindOne('Sheet_Keuangan', { id: 'KEU-V43-STALE' })[10], 'VERIFIKASI_BENDAHARA', 'Stale kas rejection leaves status unchanged');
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

    const freshUsr = seedSyntheticUser({
      username: 'pwd_gate_ketua_e2e',
      fullname: 'Ketua Pwd Gate E2E',
      role: 'ketua',
      wilayah_id: 'DPP_PUSAT',
      must_change_password: true
    });
    const gatePortal = createPortalVm({
      fetchImpl: fetchShim,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    const gateLogin = await gatePortal.Auth.login('pwd_gate_ketua_e2e', freshUsr.password);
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

    const nonAdminSettings = await ketPortal.Repo.call('getSettings', {});
    assert.strictEqual(nonAdminSettings.ok, false, 'Non-superadmin must not read cross-region settings');
    assert.strictEqual(nonAdminSettings.code, 'FORBIDDEN_ROLE');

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

    // 7. Humas may change public feature switches only inside its assigned tenant.
    const dppFeatureBaseline = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SHOW_WARTA: 'TRUE' }
    });
    assert.strictEqual(dppFeatureBaseline.ok, true, 'Set explicit DPP public feature baseline');
    const oversizedPublicCopy = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SECTION_COPY: JSON.stringify({ hero_title: 'x'.repeat(181) }) }
    });
    assert.strictEqual(oversizedPublicCopy.ok, false, 'Oversized public copy must be rejected server-side');
    assert.strictEqual(oversizedPublicCopy.code, 'VALIDATION');
    const unknownPublicCopyField = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SECTION_COPY: JSON.stringify({ arbitrary_html: '<script>bad()</script>' }) }
    });
    assert.strictEqual(unknownPublicCopyField.ok, false, 'Unknown public copy fields must be rejected server-side');
    assert.strictEqual(unknownPublicCopyField.code, 'VALIDATION');
    const humasUser = seedSyntheticUser({
      username: 'humas_tenant_e2e', fullname: 'Humas Tenant E2E', role: 'ketua_divisi',
      divisi: 'humas', wilayah_id: 'DPW_JABO'
    });
    const humasPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    await humasPortal.Auth.login('humas_tenant_e2e', humasUser.password);
    const humasPasswordChange = await humasPortal.Auth.changePassword(humasUser.password, 'HumasTenant#2026');
    assert.strictEqual(humasPasswordChange.ok, true, 'Humas account must pass first-login password gate');
    const humasSnapshot = await humasPortal.Repo.call('getPublicBrandingSettings', { wilayah_id: 'DPW_JABO' });
    assert.strictEqual(humasSnapshot.ok, true, `Humas may read its public feature snapshot: ${humasSnapshot.error}`);
    assert.strictEqual(humasSnapshot.data.settings.tenants.DPW_JABO.PUBLIC_SHOW_WARTA, 'TRUE', 'Tenant inherits active DPP public feature by default');

    const catalogWindow = {};
    vm.runInNewContext(fs.readFileSync('public/module-catalog.js', 'utf8'), { window: catalogWindow });
    const defaultModuleLayout = catalogWindow.PublicModuleLayoutDefaults().map((row, index) => ({ ...row, order: index }));
    const photoModuleIndex = defaultModuleLayout.findIndex(row => row.id === 'foto_utama');
    assert.ok(photoModuleIndex >= 0, 'Shared module catalog must include foto_utama');
    const dppPhotoLayout = defaultModuleLayout.map(row => ({ ...row }));
    dppPhotoLayout[photoModuleIndex] = { ...dppPhotoLayout[photoModuleIndex], visible: true, title: 'Foto kegiatan nasional', body: 'Dokumentasi kegiatan APII.' };
    const galleryIndex = dppPhotoLayout.findIndex(row => row.id === 'galeri_foto');
    dppPhotoLayout[galleryIndex] = { ...dppPhotoLayout[galleryIndex], visible: true, items: [{ title: 'Kegiatan DPP', body: 'Dokumentasi nasional.', media_url: './media/dpp.jpg', image_alt: 'Kegiatan DPP' }] };
    const dppModuleSave = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(dppPhotoLayout) }
    });
    assert.strictEqual(dppModuleSave.ok, true, `DPP may publish a valid module layout: ${dppModuleSave.error}`);
    const dpwPhotoLayout = dppPhotoLayout.map(row => ({ ...row }));
    dpwPhotoLayout[photoModuleIndex] = { ...dpwPhotoLayout[photoModuleIndex], source: 'tenant', visible: true, title: 'Kegiatan Jabodetabek', body: '<script>alert(1)</script> Kegiatan wilayah.' };
    dpwPhotoLayout[galleryIndex] = { ...dpwPhotoLayout[galleryIndex], source: 'tenant', visible: true, items: [
      { title: 'Kajian pertama', body: 'Ringkasan satu.', media_url: './media/kajian-1.jpg', image_alt: 'Kajian pertama' },
      { title: 'Kajian kedua', body: 'Ringkasan dua.', media_url: 'https://example.org/kajian-2.jpg', image_alt: 'Kajian kedua' }
    ] };
    const humasModuleSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(dpwPhotoLayout) }
    });
    assert.strictEqual(humasModuleSave.ok, true, `Humas may submit an available tenant module draft: ${humasModuleSave.error}`);
    const moduleDraftSnapshot = await humasPortal.Repo.call('getPublicBrandingSettings', { wilayah_id: 'DPW_JABO' });
    assert.strictEqual(moduleDraftSnapshot.ok, true, 'Humas can read its pending module draft status');
    const storedModuleDraft = moduleDraftSnapshot.data.settings.tenants.DPW_JABO.PUBLIC_MODULE_LAYOUT_DRAFT;
    let parsedModuleDraft = JSON.parse(storedModuleDraft);
    if (!Array.isArray(parsedModuleDraft) && Array.isArray(parsedModuleDraft.modules)) parsedModuleDraft = parsedModuleDraft.modules;
    assert.ok(Array.isArray(parsedModuleDraft) && parsedModuleDraft.some(row => row.id === 'foto_utama' && row.title === 'Kegiatan Jabodetabek'), 'Pending module draft must be returned to its tenant editor');
    const dpwPublicModules = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
    assert.strictEqual(dpwPublicModules.ok, true, 'Public DPW config must load tenant module settings');
    const effectivePhotoModule = dpwPublicModules.data.public_config.module_layout.find(row => row.id === 'foto_utama');
    assert.strictEqual(effectivePhotoModule.visible, true, 'Enabled DPP module can be shown by DPW');
    assert.strictEqual(effectivePhotoModule.title, 'Foto kegiatan nasional', 'Unapproved DPW module draft must not replace public content');
    const directHumasPublish = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(dpwPhotoLayout) }
    });
    assert.strictEqual(directHumasPublish.ok, false, 'Humas must not publish module changes directly');
    assert.strictEqual(directHumasPublish.code, 'FORBIDDEN_ROLE');
    const adminModulePublish = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(dpwPhotoLayout), PUBLIC_MODULE_LAYOUT_DRAFT: '' }
    });
    assert.strictEqual(adminModulePublish.ok, true, `Superadmin approval must publish valid DPW module draft: ${adminModulePublish.error}`);
    const dpwPublishedModules = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
    assert.strictEqual(dpwPublishedModules.ok, true, 'Published DPW module config must load');
    const publishedPhotoModule = dpwPublishedModules.data.public_config.module_layout.find(row => row.id === 'foto_utama');
    assert.strictEqual(publishedPhotoModule.title, 'Kegiatan Jabodetabek', 'Approved module content must become visible on the tenant public site');
    assert.ok(publishedPhotoModule.body.includes('<script>'), 'Plain module content is returned as text for runtime HTML escaping');
    assert.strictEqual(dpwPublishedModules.data.public_config.module_layout.find(row => row.id === 'galeri_foto').items.length, 2, 'Repeatable photo module must support multiple tenant records');
    const revisedDpwLayout = dpwPhotoLayout.map(row => ({ ...row }));
    revisedDpwLayout[photoModuleIndex] = { ...revisedDpwLayout[photoModuleIndex], title: 'Kegiatan Jabodetabek revisi' };
    const secondModulePublish = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(revisedDpwLayout) }
    });
    assert.strictEqual(secondModulePublish.ok, true, 'Superadmin can publish a later module revision');
    const moduleAudit = await adminPortal.Repo.call('getSettingsAudit', {});
    assert.strictEqual(moduleAudit.ok, true, 'Superadmin can read module version history');
    const priorModuleVersion = moduleAudit.data.list.find(row => row.key === 'PUBLIC_MODULE_LAYOUT' && row.wilayah_id === 'DPW_JABO' && row.old_value);
    assert.ok(priorModuleVersion, 'Published module change must preserve its previous value in settings audit');
    const restoreModuleVersion = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT: priorModuleVersion.old_value }
    });
    assert.strictEqual(restoreModuleVersion.ok, true, `Previous module version can be restored: ${restoreModuleVersion.error}`);
    const restoredPublicModules = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
    assert.strictEqual(restoredPublicModules.data.public_config.module_layout.find(row => row.id === 'foto_utama').title, 'Kegiatan Jabodetabek', 'Restoring a prior module layout restores its public content');
    const lockedModuleLayout = dpwPhotoLayout.map(row => ({ ...row }));
    lockedModuleLayout[photoModuleIndex] = { ...lockedModuleLayout[photoModuleIndex], source: 'locked' };
    const lockedModuleSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(lockedModuleLayout) }
    });
    assert.strictEqual(lockedModuleSave.ok, false, 'DPW must not set DPP-only locked module source');
    assert.strictEqual(lockedModuleSave.code, 'VALIDATION');
    const unsafeModuleLayout = dpwPhotoLayout.map(row => ({ ...row }));
    unsafeModuleLayout[photoModuleIndex] = { ...unsafeModuleLayout[photoModuleIndex], image_url: 'javascript:alert(1)' };
    const unsafeModuleSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(unsafeModuleLayout) }
    });
    assert.strictEqual(unsafeModuleSave.ok, false, 'Unsafe module image URL must be rejected server-side');
    assert.strictEqual(unsafeModuleSave.code, 'VALIDATION');
    const duplicateModuleOrder = dpwPhotoLayout.map(row => ({ ...row }));
    duplicateModuleOrder[photoModuleIndex] = { ...duplicateModuleOrder[photoModuleIndex], order: 0 };
    const duplicateModuleOrderSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(duplicateModuleOrder) }
    });
    assert.strictEqual(duplicateModuleOrderSave.ok, false, 'Duplicate module order must be rejected');
    assert.strictEqual(duplicateModuleOrderSave.code, 'VALIDATION');
    const excessGalleryLayout = dpwPhotoLayout.map(row => ({ ...row }));
    excessGalleryLayout[galleryIndex] = { ...excessGalleryLayout[galleryIndex], items: Array.from({ length: 9 }, (_, index) => ({ title: `Foto ${index + 1}` })) };
    const excessGallerySave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(excessGalleryLayout) }
    });
    assert.strictEqual(excessGallerySave.ok, false, 'Repeatable modules must reject more than eight records');
    assert.strictEqual(excessGallerySave.code, 'VALIDATION');
    const nonRepeatableItemsLayout = dpwPhotoLayout.map(row => ({ ...row }));
    nonRepeatableItemsLayout[photoModuleIndex] = { ...nonRepeatableItemsLayout[photoModuleIndex], items: [{ title: 'Tidak diizinkan' }] };
    const nonRepeatableItemsSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(nonRepeatableItemsLayout) }
    });
    assert.strictEqual(nonRepeatableItemsSave.ok, false, 'Only catalogued repeatable modules may contain multiple records');
    assert.strictEqual(nonRepeatableItemsSave.code, 'VALIDATION');

    const tenantFeatureSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_SHOW_WARTA: 'FALSE', PUBLIC_SECTION_ORDER: JSON.stringify(['warta', 'beranda', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak']) }
    });
    assert.strictEqual(tenantFeatureSave.ok, true, `Humas may save feature settings for assigned tenant: ${tenantFeatureSave.error}`);
    const duplicateSectionOrder = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_SECTION_ORDER: JSON.stringify(['beranda', 'warta', 'warta', 'daftar', 'layanan', 'verifikasi', 'kontak']) }
    });
    assert.strictEqual(duplicateSectionOrder.ok, false, 'Duplicate public sections must be rejected instead of silently normalized');
    assert.strictEqual(duplicateSectionOrder.code, 'VALIDATION');
    const incompleteSectionOrder = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_SECTION_ORDER: JSON.stringify(['beranda', 'warta', 'infaq']) }
    });
    assert.strictEqual(incompleteSectionOrder.ok, false, 'Incomplete public section order must be rejected');
    assert.strictEqual(incompleteSectionOrder.code, 'VALIDATION');
    const crossTenantFeatureSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SHOW_WARTA: 'FALSE' }
    });
    assert.strictEqual(crossTenantFeatureSave.ok, false, 'Humas must not change DPP public feature controls');
    assert.ok(['FORBIDDEN_TENANT', 'FORBIDDEN_SCOPE'].includes(crossTenantFeatureSave.code), `Cross-tenant write must be denied, got ${crossTenantFeatureSave.code}`);
    const privilegedSettingSave = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { KOP_TELEPON: 'forbidden' }
    });
    assert.strictEqual(privilegedSettingSave.ok, false, 'Humas must not change unrelated system settings');
    assert.strictEqual(privilegedSettingSave.code, 'FORBIDDEN_ROLE');

    const dppDisableFeature = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SHOW_WARTA: 'FALSE' }
    });
    assert.strictEqual(dppDisableFeature.ok, true, 'DPP can set the national availability ceiling');
    const humasReopenFeature = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_SHOW_WARTA: 'TRUE' }
    });
    assert.strictEqual(humasReopenFeature.ok, false, 'DPW cannot reopen a feature disabled by DPP');
    assert.strictEqual(humasReopenFeature.code, 'FEATURE_LOCKED_BY_DPP');
    const disabledDppModuleLayout = dppPhotoLayout.map(row => ({ ...row }));
    disabledDppModuleLayout[photoModuleIndex] = { ...disabledDppModuleLayout[photoModuleIndex], visible: false };
    const dppDisableModule = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(disabledDppModuleLayout) }
    });
    assert.strictEqual(dppDisableModule.ok, true, 'DPP may disable national module availability');
    const humasReopenModule = await humasPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(dpwPhotoLayout) }
    });
    assert.strictEqual(humasReopenModule.ok, false, 'DPW cannot reopen a module disabled by DPP');
    assert.strictEqual(humasReopenModule.code, 'FEATURE_LOCKED_BY_DPP');
    const allModulesDisabledByDpp = dppPhotoLayout.map(row => ({ ...row, visible: false }));
    const disableAllModules = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(allModulesDisabledByDpp) }
    });
    assert.strictEqual(disableAllModules.ok, true, `DPP can establish a fully disabled catalog for lock testing: ${disableAllModules.error}`);
    const draftBeforeLockSweep = (await humasPortal.Repo.call('getPublicBrandingSettings', { wilayah_id: 'DPW_JABO' })).data.settings.tenants.DPW_JABO.PUBLIC_MODULE_LAYOUT_DRAFT;
    for (const lockedRow of defaultModuleLayout) {
      const oneModuleReopened = defaultModuleLayout.map(row => ({ ...row, source: 'tenant', visible: row.id === lockedRow.id }));
      const blockedModuleDraft = await humasPortal.Repo.call('saveSettings', {
        wilayah_id: 'DPW_JABO', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(oneModuleReopened) }
      });
      assert.strictEqual(blockedModuleDraft.ok, false, `DPW draft cannot reopen DPP-disabled module ${lockedRow.id}`);
      assert.strictEqual(blockedModuleDraft.code, 'FEATURE_LOCKED_BY_DPP', `Module ${lockedRow.id} must return the DPP lock code`);
    }
    const draftAfterLockSweep = (await humasPortal.Repo.call('getPublicBrandingSettings', { wilayah_id: 'DPW_JABO' })).data.settings.tenants.DPW_JABO.PUBLIC_MODULE_LAYOUT_DRAFT;
    assert.strictEqual(draftAfterLockSweep, draftBeforeLockSweep, 'Rejected attempts cannot mutate the previously accepted tenant draft');
    const restoreDppModulesAfterLockSweep = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(dppPhotoLayout) }
    });
    assert.strictEqual(restoreDppModulesAfterLockSweep.ok, true, `Restore the prior DPP module availability after the sweep: ${restoreDppModulesAfterLockSweep.error}`);
    const publicConfig = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
    assert.strictEqual(publicConfig.ok, true, `Read DPW public configuration: ${publicConfig.error}`);
    assert.strictEqual(publicConfig.data.public_config.show_warta, false, 'Public DPW configuration must respect DPP availability ceiling');
    assert.deepStrictEqual(
      Array.from(publicConfig.data.public_config.section_order),
      ['warta', 'beranda', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'],
      'Rejected malformed orders must not change the last valid tenant order'
    );

    const effectiveSettings = await adminPortal.Repo.call('getSettings', {});
    assert.strictEqual(effectiveSettings.data.settings.PUBLIC_SHOW_WARTA, 'FALSE', 'DPP public feature retains its explicit national setting');
    assert.strictEqual(effectiveSettings.data.settings.tenants?.DPW_JABO?.PUBLIC_SHOW_WARTA, 'FALSE', 'DPW public feature override is tenant-scoped');
  });

  await test('E2E-35 (V44): save-state meanings, last-confirmed timestamp and identical in-flight mutation deduplication', async () => {
    let requestCount = 0;
    const delayedFetch = async () => {
      requestCount++;
      await new Promise(resolve => setTimeout(resolve, 25));
      return { ok: true, status: 200, json: async () => ({ ok: true, data: { saved: true } }) };
    };
    const portal = createPortalVm({
      fetchImpl: delayedFetch,
      initialLocalStorage: { siap_apii_api_url: '/api' }
    });
    const payload = { wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SHOW_WARTA: 'TRUE' } };
    const first = portal.Repo.call('saveSettings', payload);
    const repeated = portal.Repo.call('saveSettings', payload);
    assert.strictEqual(first, repeated, 'Identical mutation during an in-flight request must reuse the same promise');
    const saved = await first;
    assert.strictEqual(saved.ok, true, 'Synthetic mutation should resolve as saved');
    assert.strictEqual(requestCount, 1, 'Only one server request should be sent for identical in-flight mutations');

    const repoSource = fs.readFileSync(path.resolve('portal/repo.js'), 'utf8');
    const appSource = fs.readFileSync(path.resolve('portal/app.js'), 'utf8');
    assert.ok(repoSource.includes("state: demo ? 'local' : 'checking'"), 'Repo must distinguish local and server checking states');
    assert.ok(repoSource.includes("? 'not-sent' : 'uncertain'"), 'Repo must separate not-sent from uncertain network outcomes');
    assert.ok(appSource.includes('portal:save-state') && appSource.includes('lastConfirmedAt'), 'Portal must announce save state and retain last confirmed save time');
    assert.ok(appSource.includes('cek daftar sebelum kirim ulang'), 'Uncertain outcomes must advise checking the record before retrying');
  });

  await test('E2E-36 (V45): workspace resume is session-scoped, filter-only and rechecks access', async () => {
    const appSource = fs.readFileSync(path.resolve('portal/app.js'), 'utf8');
    assert.ok(appSource.includes('RESUME_STATE_PREFIX'), 'Resume state must use a dedicated versioned session key');
    assert.ok(appSource.includes('user.tenantId') && appSource.includes('user.role'), 'Resume state must be isolated by tenant and role');
    assert.ok(appSource.includes('Auth.canAccessWorkspace(workspaceId)'), 'Restoring a workspace must recheck current access');
    assert.ok(appSource.includes('captureWorkspaceResume(previousWorkspace)'), 'Leaving a workspace must capture resumable context');
    assert.ok(appSource.includes('restoreWorkspaceResume(workspaceId, user)'), 'Returning to a workspace must restore resumable context');
    assert.ok(appSource.includes('restoreResume: true'), 'Browser history navigation must restore the prior workspace context');
    assert.ok(appSource.includes('filter|search|status|category|date|from|to|periode|sort'), 'Only filter-like controls may be restored');
    assert.ok(appSource.includes('clearWorkspaceResumeStates();'), 'Logout/account switch must clear session resume state');
  });

  await test('E2E-37 (V46): absence summary groups current work once and removes reassigned tasks', async () => {
    const user = { id: 'ketua-v46', username: 'ketua_v46', fullName: 'Ketua V46', role: 'ketua', tenantId: 'DPP_PUSAT' };
    const priorVisit = Date.now() - 3 * 24 * 60 * 60 * 1000;
    const portal = createPortalVm({ initialSessionStorage: {
      'siap_apii_dashboard_last_visit_v1:ketua-v46:DPP_PUSAT:ketua': String(priorVisit)
    } });
    const dashboard = portal.win.AppWorkspaces.dashboard;
    dashboard.beginVisit(user);
    const formatLocalDate = value => {
      const d = new Date(value);
      return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    };
    const overdue = {
      id: 'SRT-V46-1', tenantId: 'DPP_PUSAT', status: 'AJUKAN', perihal: 'Surat terlambat',
      assigned_to: 'ketua_v46', due_at: formatLocalDate(Date.now() - 24 * 60 * 60 * 1000),
      updated_at: formatLocalDate(priorVisit + 60_000)
    };
    const transferred = { ...overdue, id: 'SRT-V46-2', assigned_to: 'sekretaris_lain' };
    const result = dashboard.buildRoleActionItems(user, { surat: [overdue, { ...overdue } , transferred] });
    assert.strictEqual(result.items.length, 1, 'Duplicate and reassigned records must not appear in the current owner inbox');
    assert.strictEqual(result.absenceGroups.overdue.length, 1, 'Overdue record must be counted once');
    assert.strictEqual(result.absenceGroups.changed.length, 0, 'Overdue record must not also appear in the changed group');
    assert.strictEqual(result.absenceGroups.followUp.length, 0, 'Overdue record must not also appear in follow-up');
  });

  await test('E2E-38 (V54): simulated quota and sleeping service errors do not become success or retry automatically', async () => {
    for (const status of [429, 503]) {
      let requestCount = 0;
      const serviceErrorFetch = async () => {
        requestCount++;
        return { ok: false, status, json: async () => ({ ok: false }) };
      };
      const portal = createPortalVm({
        fetchImpl: serviceErrorFetch,
        initialLocalStorage: { siap_apii_api_url: '/api' }
      });
      const result = await portal.Repo.call('saveSettings', { wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SHOW_WARTA: 'TRUE' } });
      assert.strictEqual(result.ok, false, `HTTP ${status} must not be reported as a successful save`);
      assert.strictEqual(result.code, 'NETWORK', `HTTP ${status} must surface a service/network failure`);
      assert.strictEqual(requestCount, 1, `HTTP ${status} must not trigger an automatic retry`);
      assertNoSharedDbLocalStorage(portal.localStorage, `HTTP ${status} service failure`);
    }
  });

  await test('E2E-39 (V53 S33/S34): duplicate regional registration is serialized and revoked operator cannot submit stale work', async () => {
    const adminA = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    const adminB = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminA.Auth.login('admin', adminNewPass)).ok, true, 'First admin session must authenticate');
    assert.strictEqual((await adminB.Auth.login('admin', adminNewPass)).ok, true, 'Second admin session must authenticate');

    const candidate = { kode: 'S33RACE', nama: 'Wilayah sintetis S33', slug: 'wilayah-s33-race' };
    const [firstRegistration, secondRegistration] = await Promise.all([
      adminA.Repo.call('registerNewWilayah', candidate),
      adminB.Repo.call('registerNewWilayah', candidate)
    ]);
    const registrationResults = [firstRegistration, secondRegistration];
    assert.strictEqual(registrationResults.filter(result => result.ok).length, 1, 'Concurrent duplicate registration must create exactly one effective tenant');
    assert.strictEqual(registrationResults.filter(result => !result.ok && result.code === 'VALIDATION').length, 1, 'The second registration must receive a clear duplicate rejection');
    assert.strictEqual(gas.context.dbFind('Sheet_Wilayah', { id: 'DPW_S33RACE' }).length, 1, 'Only one tenant row may be committed');

    const tempUser = seedSyntheticUser({
      username: 's34_revoked_submitter', fullname: 'Penguji S34', role: 'sekretaris', wilayah_id: 'DPP_PUSAT'
    });
    const operator = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await operator.Auth.login('s34_revoked_submitter', tempUser.password)).ok, true, 'Operator session must authenticate');
    assert.strictEqual((await operator.Auth.changePassword(tempUser.password, 'S34Operator#2026')).ok, true, 'Operator must pass first-login password gate');
    const openDraft = { wilayah_id: 'DPP_PUSAT', tipe: 'Surat Tugas', perihal: 'Draf terbuka sebelum sesi dicabut', tujuan: 'Arsip uji' };
    const existingRead = await operator.Repo.call('getSuratList', {});
    assert.strictEqual(existingRead.ok, true, 'Protected workspace is available before revocation');

    const sessions = await adminA.Repo.call('getActiveSessions', {});
    assert.strictEqual(sessions.ok, true, 'Administrator can inspect active sessions');
    const target = (sessions.data.sessions || []).find(item => item.username === 's34_revoked_submitter');
    assert.ok(target?.session_id, 'Temporary operator session must be discoverable by opaque session ID');
    const revoked = await adminA.Repo.call('revokeSession', { session_id: target.session_id });
    assert.strictEqual(revoked.ok, true, `Revoke operator session: ${revoked.error}`);

    const staleSubmit = await operator.Repo.call('saveSurat', openDraft);
    assert.strictEqual(staleSubmit.ok, false, 'Open form cannot submit after the operator session has been revoked');
    assert.strictEqual(staleSubmit.code, 'AUTH_EXPIRED', 'Stale form submission must request reauthentication');
    assert.strictEqual(gas.context.dbFind('Sheet_Surat', { perihal: openDraft.perihal }).length, 0, 'Revoked form submission must not create a record');
    const publicRead = await createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } }).ApiClient.request('getPublicContent', { wilayah: 'pusat' });
    assert.strictEqual(publicRead.ok, true, 'Revoking an operator session must not disable public information');
  });

  await test('E2E-40 (V53 S38): tenant public branding stays isolated and rejects unsafe logo or unreadable contrast', async () => {
    const publicThemeCss = fs.readFileSync(path.resolve('public/tenant-theme.css'), 'utf8');
    assert.ok(publicThemeCss.includes(`#public-content-root a.bg-\\[\\#9A3412\\],
#public-content-root button.bg-\\[\\#9A3412\\] {
  color: #fff;
}`), 'Tenant theme must preserve readable white text on primary hero actions');
    const adminPortal = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    assert.strictEqual((await adminPortal.Auth.login('admin', adminNewPass)).ok, true, 'Superadmin must authenticate for tenant branding');
    const dppBrand = {
      logo_url: './logo-dpp-s38.svg', primary_color: '#155C39', secondary_color: '#0F4A2E',
      accent_color: '#C7A34A', surface_color: '#FAFAF7', font_family: 'Jost'
    };
    const dpwBrand = {
      logo_url: 'https://drive.google.com/uc?export=view&id=MEDIA_DPW_S38_LOGO', primary_color: '#123C69', secondary_color: '#0B3154',
      accent_color: '#E0AE42', surface_color: '#FAFAF7', font_family: 'Source Serif 4'
    };
    gas.context.dbInsert('Sheet_Vault_Files', ['VLT-S38-DPW-LOGO', 'MEDIA_DPW_S38_LOGO', 'DPW_JABO', '06_ASSET_CMS', 'Logo DPW serah terima.png', 'image/png', 16000, 'ANYONE_WITH_LINK', 'https://drive.google.com/file/d/MEDIA_DPW_S38_LOGO/view', 'admin', '23-12-2026 15:00:00']);
    gas.context.dbInsert('Sheet_Vault_Files', ['VLT-S38-DPW-LOGO-NEW', 'MEDIA_DPW_S38_NEW_LOGO', 'DPW_JABO', '06_ASSET_CMS', 'Logo DPW baru.png', 'image/png', 18000, 'ANYONE_WITH_LINK', 'https://drive.google.com/file/d/MEDIA_DPW_S38_NEW_LOGO/view', 'admin', '23-12-2026 15:05:00']);
    const mockDpwLogoDriveFile = { id: 'MEDIA_DPW_S38_LOGO', access: 'ANYONE_WITH_LINK', permission: 'VIEW' };
    mockDpwLogoDriveFile._api = { setSharing: (access, permission) => { mockDpwLogoDriveFile.access = access; mockDpwLogoDriveFile.permission = permission; } };
    gas.driveFiles.set(mockDpwLogoDriveFile.id, mockDpwLogoDriveFile);
    const mockDpwNewLogoDriveFile = { id: 'MEDIA_DPW_S38_NEW_LOGO', access: 'ANYONE_WITH_LINK', permission: 'VIEW' };
    mockDpwNewLogoDriveFile._api = { setSharing: (access, permission) => { mockDpwNewLogoDriveFile.access = access; mockDpwNewLogoDriveFile.permission = permission; } };
    gas.driveFiles.set(mockDpwNewLogoDriveFile.id, mockDpwNewLogoDriveFile);
    const dppSave = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_BRANDING: JSON.stringify(dppBrand) }
    });
    assert.strictEqual(dppSave.ok, true, `DPP brand save must succeed: ${dppSave.error}`);
    const dpwSave = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_BRANDING: JSON.stringify(dpwBrand) }
    });
    assert.strictEqual(dpwSave.ok, true, `DPW brand save must succeed: ${dpwSave.error}`);

    const publicClient = createPortalVm({ fetchImpl: fetchShim, initialLocalStorage: { siap_apii_api_url: '/api' } });
    const [dppPage, dpwPage] = await Promise.all([
      publicClient.ApiClient.request('getPublicContent', { wilayah: 'pusat' }),
      publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' })
    ]);
    assert.strictEqual(dppPage.ok, true, 'DPP public configuration must load');
    assert.strictEqual(dpwPage.ok, true, 'DPW public configuration must load');
    assert.strictEqual(dppPage.data.public_config.branding.logo_url, dppBrand.logo_url, 'DPP logo must remain in the DPP tenant');
    assert.strictEqual(dppPage.data.public_config.branding.primary_color, dppBrand.primary_color, 'DPP palette must be preserved');
    assert.strictEqual(dpwPage.data.public_config.branding.logo_url, dpwBrand.logo_url, 'DPW logo must remain in the DPW tenant');
    assert.strictEqual(dpwPage.data.public_config.branding.primary_color, dpwBrand.primary_color, 'DPW palette must be preserved independently');
    const logoStillReferenced = await adminPortal.Repo.call('revokeCmsMediaPublicAccess', { wilayah_id: 'DPW_JABO', file_id: 'MEDIA_DPW_S38_LOGO' });
    assert.strictEqual(logoStillReferenced.ok, false, 'Old tenant logo must remain public while the active branding references it');
    assert.strictEqual(logoStillReferenced.code, 'MEDIA_IN_USE');
    const logoReplace = await adminPortal.Repo.call('replaceCmsMediaReferences', { wilayah_id: 'DPW_JABO', source_file_id: 'MEDIA_DPW_S38_LOGO', target_file_id: 'MEDIA_DPW_S38_NEW_LOGO' });
    assert.strictEqual(logoReplace.ok, true, `Replacing a tenant-scoped logo reference must update its namespaced setting: ${logoReplace.error}`);
    assert.strictEqual(logoReplace.data.changed_settings, 1, 'Tenant-scoped branding is counted as one replaced setting');
    const updatedDpwLogo = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
    assert.ok(updatedDpwLogo.data.public_config.branding.logo_url.includes('MEDIA_DPW_S38_NEW_LOGO'), 'Public DPW branding must use the replacement logo');
    const retiredLogoRevoked = await adminPortal.Repo.call('revokeCmsMediaPublicAccess', { wilayah_id: 'DPW_JABO', file_id: 'MEDIA_DPW_S38_LOGO' });
    assert.strictEqual(retiredLogoRevoked.ok, true, `Replaced logo can be revoked after its reference is removed: ${retiredLogoRevoked.error}`);
    assert.strictEqual(mockDpwLogoDriveFile.access, gas.context.DriveApp.Access.PRIVATE, 'Replaced logo is made private after the reference check');

    const unsafeLogo = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_BRANDING: JSON.stringify({ ...dpwBrand, logo_url: 'javascript:alert(1)' }) }
    });
    assert.strictEqual(unsafeLogo.ok, false, 'Unsafe logo schemes must be rejected server-side');
    assert.strictEqual(unsafeLogo.code, 'VALIDATION');
    const unreadablePalette = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_BRANDING: JSON.stringify({ ...dpwBrand, primary_color: '#FFFFFF' }) }
    });
    assert.strictEqual(unreadablePalette.ok, false, 'Brand palette with insufficient contrast must be rejected');
    assert.strictEqual(unreadablePalette.code, 'VALIDATION');

    const unchangedDpw = await publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' });
    assert.ok(unchangedDpw.data.public_config.branding.logo_url.includes('MEDIA_DPW_S38_NEW_LOGO'), 'Rejected branding must not replace the last valid tenant identity');
    assert.strictEqual(unchangedDpw.data.public_config.branding.primary_color, dpwBrand.primary_color, 'Rejected palette must not affect published contrast-safe colors');

    const handoverReset = await adminPortal.Repo.call('saveSettings', {
      wilayah_id: 'DPW_JABO', settings: { PUBLIC_BRANDING: '{}' }
    });
    assert.strictEqual(handoverReset.ok, true, `A mandate handover can reset DPW branding to the national default: ${handoverReset.error}`);
    const [resetDpw, preservedDpp] = await Promise.all([
      publicClient.ApiClient.request('getPublicContent', { wilayah: 'jabodetabek' }),
      publicClient.ApiClient.request('getPublicContent', { wilayah: 'pusat' })
    ]);
    assert.strictEqual(resetDpw.data.public_config.branding.logo_url, dppBrand.logo_url, 'Handover reset clears the previous DPW logo and inherits the approved national logo');
    assert.strictEqual(resetDpw.data.public_config.branding.primary_color, dppBrand.primary_color, 'Handover reset clears the previous DPW palette and inherits the national primary color');
    assert.strictEqual(resetDpw.data.public_config.branding.secondary_color, dppBrand.secondary_color, 'Handover reset inherits the national secondary color');
    assert.strictEqual(preservedDpp.data.public_config.branding.logo_url, dppBrand.logo_url, 'Resetting DPW branding must not change DPP identity');
    assert.strictEqual(preservedDpp.data.public_config.branding.primary_color, dppBrand.primary_color, 'Resetting DPW branding must not change DPP palette');
    const oldLogoRevoked = await adminPortal.Repo.call('revokeCmsMediaPublicAccess', { wilayah_id: 'DPW_JABO', file_id: 'MEDIA_DPW_S38_NEW_LOGO' });
    assert.strictEqual(oldLogoRevoked.ok, true, `Current DPW logo can be made private after the handover reset: ${oldLogoRevoked.error}`);
    assert.strictEqual(mockDpwNewLogoDriveFile.access, gas.context.DriveApp.Access.PRIVATE, 'Drive logo permissions follow the handover cleanup');
    assert.strictEqual(gas.context.dbFind('Sheet_Vault_Files', { file_id: 'MEDIA_DPW_S38_NEW_LOGO', wilayah_id: 'DPW_JABO' })[0][7], 'PRIVATE', 'Vault records the retired DPW logo as private');
  });

  console.log(`\n================================================================`);
  console.log(`[PASS] ALL ${passed} FULLSTACK E2E TESTS PASSED!`);
  console.log(`================================================================\n`);
})().catch((err) => {
  console.error('\n[FAIL] Fullstack E2E failed:', err);
  process.exit(1);
});
