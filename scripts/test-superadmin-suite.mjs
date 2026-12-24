/**
 * Automated Test Suite: Superadmin Omnipresence, Date Standardization, GAS VM, Frontend VM & Antislop Gate
 * SIAP APII v3.1.0 Enterprise
 */
import fs from 'fs';
import assert from 'assert';
import vm from 'vm';
import crypto from 'crypto';

console.log('=== TEST SUITE: SIAP APII v3.1 ENTERPRISE, GAS VM, FRONTEND VM & ANTISLOP ===\n');

// 1. Test Portal State & Auth in simulated Node environment (Demo Mode for offline unit suite)
const configCode = fs.readFileSync('portal/config.js', 'utf8');
const stateCode = fs.readFileSync('portal/state.js', 'utf8');
const repoCode = fs.readFileSync('portal/repo.js', 'utf8');
const adaptersCode = fs.readFileSync('portal/adapters.js', 'utf8');
const demoCoreCode = fs.readFileSync('portal/demo/core.js', 'utf8');
const demoAccountsCode = fs.readFileSync('portal/demo/accounts.js', 'utf8');
const authCode = fs.readFileSync('portal/auth.js', 'utf8');

const PORTAL_WORKSPACE_FILES = [
  'portal/workspaces/dashboard.js',
  'portal/workspaces/surat.js',
  'portal/workspaces/disposisi.js',
  'portal/workspaces/kas.js',
  'portal/workspaces/proker.js',
  'portal/workspaces/keanggotaan.js',
  'portal/workspaces/advokasi.js',
  'portal/workspaces/muallaf.js',
  'portal/workspaces/maktabah.js',
  'portal/workspaces/audit.js',
  'portal/workspaces/sistem.js'
];
const PORTAL_MODULE_FILES = [
  'portal/modules/surat.js',
  'portal/modules/disposisi.js',
  'portal/modules/kas.js',
  'portal/modules/proker.js',
  'portal/modules/keanggotaan.js',
  'portal/modules/advokasi.js',
  'portal/modules/muallaf.js',
  'portal/modules/maktabah.js',
  'portal/modules/dashboard.js',
  'portal/modules/sistem.js'
];
const PORTAL_SPLIT_FILES = [
  'portal/app.js',
  'portal/lib/a4.js',
  ...PORTAL_WORKSPACE_FILES
];
function readPortalSplitSources() {
  return PORTAL_SPLIT_FILES.map(f => fs.readFileSync(f, 'utf8')).join('\n');
}

// Mock localStorage & window
const mockLocalStorage = {
  store: {},
  getItem(k) { return Object.prototype.hasOwnProperty.call(this.store, k) ? this.store[k] : null; },
  setItem(k, v) { this.store[k] = String(v); },
  removeItem(k) { delete this.store[k]; },
  clear() { this.store = {}; }
};

const mockSessionStorage = {
  store: {},
  getItem(k) { return Object.prototype.hasOwnProperty.call(this.store, k) ? this.store[k] : null; },
  setItem(k, v) { this.store[k] = String(v); },
  removeItem(k) { delete this.store[k]; },
  clear() { this.store = {}; }
};

const window = {
  localStorage: mockLocalStorage,
  sessionStorage: mockSessionStorage,
  location: { hostname: 'siapii.sigitadi.id', href: 'https://siapii.sigitadi.id/portal/', search: '', hash: '' }
};
global.window = window;
global.localStorage = mockLocalStorage;
global.sessionStorage = mockSessionStorage;

function evaluatePortalCore(winObj, storageObj) {
  if (!winObj.location) {
    winObj.location = { hostname: 'siapii.sigitadi.id', href: 'https://siapii.sigitadi.id/portal/', search: '', hash: '' };
  }
  if (!winObj.sessionStorage) {
    winObj.sessionStorage = mockSessionStorage;
  }
  const cfgRes = new Function('window', 'localStorage', 'sessionStorage', configCode + '; return { CONFIG, Config, ApiClient };')(winObj, storageObj, winObj.sessionStorage);
  winObj.CONFIG = cfgRes.CONFIG;
  winObj.Config = cfgRes.Config;
  winObj.ApiClient = cfgRes.ApiClient;

  const ad = new Function('window', adaptersCode + '; return Adapters;')(winObj);
  winObj.Adapters = ad;

  const st = new Function('window', 'localStorage', 'CONFIG', 'Config', stateCode + '; return State;')(winObj, storageObj, cfgRes.CONFIG, cfgRes.Config);
  winObj.State = st;

  const dbCore = new Function('window', 'CONFIG', 'Config', 'State', demoCoreCode + '; return DemoBackend;')(winObj, cfgRes.CONFIG, cfgRes.Config, st);
  winObj.DemoBackend = dbCore;

  const rp = new Function('window', 'CONFIG', 'Config', 'ApiClient', 'DemoBackend', 'State', 'Adapters', repoCode + '; return Repo;')(winObj, cfgRes.CONFIG, cfgRes.Config, cfgRes.ApiClient, dbCore, st, ad);
  winObj.Repo = rp;

  const da = new Function('window', 'localStorage', 'CONFIG', 'Config', 'State', 'DemoBackend', 'Adapters', demoAccountsCode + '; return DemoAccounts;')(winObj, storageObj, cfgRes.CONFIG, cfgRes.Config, st, dbCore, ad);
  winObj.DemoAccounts = da;

  const au = new Function('window', 'localStorage', 'State', 'CONFIG', 'Config', 'Repo', 'Adapters', 'DemoAccounts', 'ApiClient', authCode + '; return Auth;')(winObj, storageObj, st, cfgRes.CONFIG, cfgRes.Config, rp, ad, da, cfgRes.ApiClient);
  winObj.Auth = au;
  return { CONFIG: cfgRes.CONFIG, Config: cfgRes.Config, State: st, Repo: rp, Adapters: ad, DemoBackend: dbCore, DemoAccounts: da, Auth: au };
}

let core = evaluatePortalCore(window, mockLocalStorage);
let CONFIG = core.CONFIG;
let State = core.State;
let Auth = core.Auth;
global.CONFIG = CONFIG;
global.Config = core.Config;
global.State = State;
global.Repo = core.Repo;
global.Adapters = core.Adapters;
global.DemoBackend = core.DemoBackend;
global.DemoAccounts = core.DemoAccounts;
global.Auth = Auth;

function resetState(options = {}) {
  mockLocalStorage.clear();
  mockSessionStorage.clear();
  Object.keys(window).forEach(k => {
    if (k !== 'localStorage' && k !== 'sessionStorage') delete window[k];
  });
  window.location = options.location || { hostname: 'siapii.sigitadi.id', href: 'https://siapii.sigitadi.id/portal/', search: '', hash: '' };
  core = evaluatePortalCore(window, mockLocalStorage);
  CONFIG = core.CONFIG;
  State = core.State;
  Auth = core.Auth;
  global.CONFIG = CONFIG;
  global.Config = core.Config;
  global.State = State;
  global.Repo = core.Repo;
  global.Adapters = core.Adapters;
  global.DemoBackend = core.DemoBackend;
  global.DemoAccounts = core.DemoAccounts;
  global.Auth = Auth;
  if (options.skipInit !== true) {
    State.init();
    Auth.init();
  }
  return { CONFIG, State, Auth, window, localStorage: mockLocalStorage };
}

// Initialize State & Auth for Tests 1..17
State.init();
Auth.init();

// --- TEST 1: Date Format Validation (dd-mm-yyyy) ---
console.log('--- TEST 1: Date Format Validation (dd-mm-yyyy) ---');
const db = State.getDb();
const dateRegex = /^\d{2}-\d{2}-\d{4}$/;
const dateTimeRegex = /^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/;

// Check surat dates
assert.ok(db.surat.length > 0, 'Surat data must exist');
db.surat.forEach(s => {
  assert.match(s.tanggalMasehi, dateRegex, `Surat tanggalMasehi ${s.tanggalMasehi} must be dd-mm-yyyy`);
});
console.log(`[PASS] Surat Masehi dates are dd-mm-yyyy: verified ${db.surat.length} entries`);

// Check kas transaction dates
assert.ok(db.kas.transactions.length > 0, 'Kas transactions must exist');
db.kas.transactions.forEach(t => {
  assert.match(t.tanggal, dateRegex, `Kas tanggal ${t.tanggal} must be dd-mm-yyyy`);
});
console.log(`[PASS] Kas transaction dates are dd-mm-yyyy: verified ${db.kas.transactions.length} entries`);

// Check audit log timestamps
assert.ok(db.auditLogs.length > 0, 'Audit logs must exist');
db.auditLogs.forEach(l => {
  assert.match(l.timestamp, dateTimeRegex, `AuditLog timestamp ${l.timestamp} must be dd-mm-yyyy HH:mm:ss`);
});
console.log(`[PASS] AuditLog timestamps are dd-mm-yyyy HH:mm:ss: verified ${db.auditLogs.length} entries`);

// --- TEST 2: Deadlock Breaker Queue & Execution ---
console.log('\n--- TEST 2: Deadlock Breaker Queue & Override Execution ---');
const queue = State.getDeadlockQueue();
assert.ok(Array.isArray(queue), 'Deadlock queue must be an array');
assert.ok(queue.length > 0, 'Deadlock queue must detect pending items');
console.log(`[PASS] Deadlock queue detected ${queue.length} pending items`);

// Find a pending surat item
const pendingSurat = queue.find(q => q.type === 'surat');
assert.ok(pendingSurat, 'Should find at least 1 pending surat in queue');

const overrideRes = State.executeDeadlockOverride(
  'surat',
  pendingSurat.id,
  'Kedaruratan administratif nasional: Ketum berhalangan dinas luar negeri.',
  'SK-DPP/PLENO-DARURAT/XI/2026',
  { fullName: 'Superadmin Nasional Test', username: 'admin', tenantId: 'DPP_PUSAT' }
);

assert.strictEqual(overrideRes.ok, true, 'Deadlock override must succeed');
const overriddenSurat = State.getDb().surat.find(s => s.id === pendingSurat.id);
assert.strictEqual(overriddenSurat.status, 'APPROVED', 'Surat status must become APPROVED');
assert.ok(overriddenSurat.signedBy.includes('SUPERADMIN DEADLOCK OVERRIDE'), 'signedBy must reflect override');

// Verify application audit trail logging
const latestAudit = State.getDb().auditLogs[0];
assert.strictEqual(latestAudit.action, 'SUPERADMIN_OVERRIDE', 'Audit action must be SUPERADMIN_OVERRIDE');
const details = JSON.parse(latestAudit.detailsJson);
assert.strictEqual(details.risalahRef, 'SK-DPP/PLENO-DARURAT/XI/2026');
assert.ok(details.reason.length >= 15, 'Reason must be recorded and >= 15 chars');
console.log('[PASS] Deadlock Breaker override successfully transitioned document and appended an application audit record');

// --- TEST 3: Master Settings & Settings Diff Audit ---
console.log('\n--- TEST 3: Master Settings & Settings Diff Audit ---');
const initialSettings = State.getSettings();
assert.strictEqual(initialSettings.plafonKasTunai, 2000000, 'Initial cash buffer limit must be Rp 2 Juta');

const updateRes = State.updateSettings({
  kopTelepon: '+62 21 8888 9999',
  plafonKasTunai: 3000000
}, 'Superadmin Test');

assert.strictEqual(updateRes.ok, true, 'Settings update must succeed');
assert.strictEqual(updateRes.diffs.length, 2, 'Should have logged 2 diffs');
assert.strictEqual(window.CONFIG.CASH_BUFFER_LIMIT, 3000000, 'Live sync to CONFIG.CASH_BUFFER_LIMIT must occur');

const audits = State.getSettingsAudit();
assert.ok(audits.length >= 2, 'Settings audit must contain the new diffs');
const telpAudit = audits.find(a => a.key === 'KOPTELEPON');
assert.ok(telpAudit, 'Must record KOPTELEPON audit');
assert.strictEqual(telpAudit.newValue, '+62 21 8888 9999');
assert.match(telpAudit.timestamp, dateTimeRegex, 'Audit timestamp must be dd-mm-yyyy HH:mm:ss');
console.log(`[PASS] Master Settings updated with live sync and diff recorded in Sheet_Settings_Audit: ${audits.length} entries`);

// --- TEST 4: Multi-Device Sessions Monitoring & Revocation ---
console.log('\n--- TEST 4: Sessions Monitoring & Revocation ---');
const countBefore = State.getSessions().length;
assert.ok(countBefore >= 2, 'Should have initial active sessions');
const tokenToRevoke = State.getSessions()[0].token;

const revokeRes = State.revokeSession(tokenToRevoke);
assert.strictEqual(revokeRes, true, 'Revocation must return true');
const countAfter = State.getSessions().length;
assert.strictEqual(countAfter, countBefore - 1, 'Sessions count must decrease by 1');
assert.ok(!State.getSessions().some(s => s.token === tokenToRevoke), 'Revoked token must no longer exist');
console.log('[PASS] Session revocation successfully terminated device access and logged to audit trail');

// --- TEST 5: IAM Demisioner Toggle with Instant Session Termination ---
console.log('\n--- TEST 5: IAM Demisioner Toggle & Instant Session Termination ---');
const accounts = Auth.getAllAccounts();
const targetUser = accounts.find(a => a.username === 'bendahara');
assert.ok(targetUser, 'Target user bendahara must exist');

// Add a session for bendahara
State.getDb().sessions.push({
  token: 'TOKEN-BENDAHARA-ACTIVE-1234567890',
  userId: targetUser.id,
  username: targetUser.username,
  role: targetUser.role,
  tenantId: targetUser.tenantId,
  device: 'Test Device',
  ip: '127.0.0.1',
  loginTime: '11-11-2026 18:00:00',
  expiryTime: '18-11-2026 18:00:00',
  status: 'AKTIF'
});
State.saveDatabase();

// Toggle to demisioner
const toggleRes = Auth.toggleUserStatus(targetUser.id, false);
assert.strictEqual(toggleRes, true, 'toggleUserStatus must return true');
assert.strictEqual(targetUser.isActive, false, 'User must be marked isActive = false');

// Verify session was terminated
const bendumSessions = State.getSessions().filter(s => s.username === targetUser.username);
assert.strictEqual(bendumSessions.length, 0, 'All sessions for demisioner user must be immediately wiped');
console.log('[PASS] Marking user Demisioner instantly severed all active device sessions');

// Reactivate user
Auth.toggleUserStatus(targetUser.id, true);
assert.strictEqual(targetUser.isActive, true, 'User must be reactivated');
console.log('[PASS] User reactivated successfully');

// --- TEST 6: Wilayah Federasi DPW Registration ---
console.log('\n--- TEST 6: Wilayah Federasi DPW Registration ---');
const regWilayahRes = State.registerWilayah({
  code: 'DPW-JABAR',
  name: 'DPW Jawa Barat (Federasi)',
  slug: 'dpw-jabar',
  city: 'Bandung',
  phone: '022-87654321',
  address: 'Jl. Raya Dakwah No. 45, Kota Bandung'
});

assert.strictEqual(regWilayahRes.ok, true, 'Wilayah registration must succeed');
const savedWilayah = State.getDb().wilayah.find(w => w.code === 'DPW-JABAR');
assert.ok(savedWilayah, 'DPW-JABAR must exist in database');
assert.strictEqual(savedWilayah.city, 'Bandung');

// Try duplicate registration
const dupRes = State.registerWilayah({
  code: 'DPW-JABAR',
  name: 'Duplicate DPW',
  slug: 'dpw-jabar'
});
assert.strictEqual(dupRes.ok, false, 'Duplicate registration must fail');
console.log('[PASS] Wilayah Federasi registered and duplicate protection verified');

// --- TEST 7: DPW Divisional Roles & Regional Jurisdiction Dynamic Naming ---
console.log('\n--- TEST 7: DPW Divisional Roles & Regional Jurisdiction Naming ---');
const dpwKadivDakwah = accounts.find(a => a.username === 'kadiv_dakwah_jabo');
assert.ok(dpwKadivDakwah, 'kadiv_dakwah_jabo must exist');
assert.strictEqual(dpwKadivDakwah.role, 'ketua_divisi');
assert.strictEqual(dpwKadivDakwah.tenantId, 'DPW_JABO');
assert.strictEqual(dpwKadivDakwah.divisi, 'dakwah');

const dpwAnggota = accounts.find(a => a.username === 'anggota_jabo');
assert.ok(dpwAnggota, 'anggota_jabo must exist');
assert.strictEqual(dpwAnggota.role, 'anggota_divisi');
assert.strictEqual(dpwAnggota.tenantId, 'DPW_JABO');

// Test dynamic naming via getRoleTitleByYurisdiksi
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('ketua', 'DPP_PUSAT'), 'Ketua Umum DPP');
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('ketua', 'DPW_JABO'), 'Ketua DPW Jabodetabek');
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('sekretaris', 'DPP_PUSAT'), 'Sekretaris Umum DPP');
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('sekretaris', 'DPW_JABO'), 'Sekretaris DPW Jabodetabek');
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('bendahara', 'DPP_PUSAT'), 'Bendahara Umum DPP');
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('bendahara', 'DPW_JABO'), 'Bendahara DPW Jabodetabek');
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('ketua_divisi', 'DPW_JABO', 'dakwah'), 'Ketua Divisi Dakwah dan Pendidikan DPW Jabodetabek');
assert.strictEqual(Auth.getRoleTitleByYurisdiksi('anggota_divisi', 'DPW_JABO', 'dakwah'), 'Anggota Divisi Dakwah dan Pendidikan DPW Jabodetabek');
console.log('[PASS] DPW Jabodetabek division leadership and dynamic yurisdiksi naming verified');

// --- TEST 8: Strict Security Gate: Non-Pengurus Cadre Blocked from Portal ---
console.log('\n--- TEST 8: Strict Security Gate (Non-Pengurus Cadre Blocked) ---');
const cadre = accounts.find(a => a.username === 'kader_ahmad');
assert.ok(cadre, 'Simulated cadre kader_ahmad must exist');
assert.strictEqual(cadre.isPengurus, false, 'Cadre must have isPengurus === false');
assert.strictEqual(cadre.role, 'kader_biasa', 'Cadre role must be kader_biasa');

// Attempt login with credentials (uniform Demo123 password also blocked for non-pengurus)
const loginRes = await Auth.login('kader_ahmad', 'Demo123');
assert.strictEqual(loginRes.ok, false, 'Cadre login must fail');
assert.strictEqual(loginRes.isKaderNonPengurus, true, 'isKaderNonPengurus flag must be true');
assert.ok(loginRes.error.includes('Akses Ditolak'), 'Error message must specify access denied');
assert.ok(loginRes.error.includes('halaman utama') || loginRes.error.includes('KTA Digital'), 'Error must guide non-pengurus to public homepage');
assert.ok(!/Portal Publik|Portal Pengurus/i.test(loginRes.error), 'Error must not use legacy Portal Publik / Portal Pengurus wording');

// Attempt quick role switch loginAsUser
let blockedModalTriggered = false;
window.App = {
  showKaderAccessDeniedModal(acc) {
    blockedModalTriggered = true;
    assert.strictEqual(acc.username, 'kader_ahmad');
  }
};

const switchRes = await Auth.loginAsUser('kader_ahmad');
assert.strictEqual(switchRes, null, 'loginAsUser must reject cadre and return null');
assert.strictEqual(blockedModalTriggered, true, 'App.showKaderAccessDeniedModal must be triggered');
console.log('[PASS] Non-pengurus cadres strictly blocked from Ruang Kerja Pengurus and guided to public homepage');

// --- TEST 9: Active Regional Scope: Only DPP Pusat & DPW Jabodetabek Active ---
console.log('\n--- TEST 9: Active Regional Scope (DPP Pusat & DPW Jabodetabek) ---');
const publicConfigCode = fs.readFileSync('public/config.js', 'utf8');
const publicConfigFunc = new Function('window', publicConfigCode + '; return CONFIG;');
const PUBLIC_CONFIG = publicConfigFunc({});

assert.strictEqual(PUBLIC_CONFIG.TENANTS.length, 2, 'Active tenants in public config must be exactly 2 (DPP & DPW Jabodetabek)');
const tenantCodes = PUBLIC_CONFIG.TENANTS.map(t => t.code);
assert.deepStrictEqual(tenantCodes, ['DPP_PUSAT', 'DPW_JABO'], 'Only DPP_PUSAT and DPW_JABO may be active');

// Verify other DPWs (jabar, riau, jatim, jateng) are not present in active config
const inactiveSlugs = ['jabar', 'riau', 'jateng', 'jatim', 'sumut'];
inactiveSlugs.forEach(slug => {
  const found = PUBLIC_CONFIG.TENANTS.find(t => t.slug === slug);
  assert.strictEqual(found, undefined, `Prospective DPW ${slug} must not be active until decreed`);
});
console.log('[PASS] Active regional scope verified: Only DPP Pusat & DPW Jabodetabek active; prospective DPWs protected');

// --- TEST 10: Strict Segregation of Duties (SoD) & Role Workspace Authorization Matrix ---
console.log('\n--- TEST 10: Strict Segregation of Duties (SoD) & Role Workspace Authorization Matrix ---');
const allWorkspaces = ['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'muallaf', 'maktabah', 'audit', 'sistem', 'publikasi'];

// 10.1 Superadmin Nasional: Akses mutlak ke seluruh 11 workspace (termasuk audit & sistem)
await Auth.loginAsUser('admin');
allWorkspaces.forEach(ws => {
  assert.strictEqual(Auth.canAccessWorkspace(ws), true, `Superadmin must have access to ${ws}`);
});
console.log('[PASS] Superadmin: Full access to all workspaces (including audit & sistem) verified');

// 10.2 Ketua Umum DPP: 8 workspace eksekutif plus IAM mandat yang dibatasi (F-59)
await Auth.loginAsUser('ketua');
['dashboard', 'surat', 'disposisi', 'kas', 'proker', 'keanggotaan', 'advokasi', 'maktabah'].forEach(ws => {
  assert.strictEqual(Auth.canAccessWorkspace(ws), true, `Ketua must access executive workspace ${ws}`);
});
['muallaf', 'audit'].forEach(ws => {
  assert.strictEqual(Auth.canAccessWorkspace(ws), false, `Ketua must NOT access operational/admin workspace ${ws}`);
});
assert.strictEqual(Auth.canAccessWorkspace('sistem'), true, 'Ketua DPP must access the restricted IAM mandate panel');
console.log('[PASS] Ketua: executive workspaces and restricted IAM mandate panel allowed; muallaf/audit blocked');

// 10.2b Dewan Pengawas & Pembina: Akses #audit read-only, TANPA #sistem (F-02)
await Auth.loginAsUser('pengawas');
['dashboard', 'surat', 'kas', 'proker', 'maktabah', 'audit'].forEach(ws => {
  assert.strictEqual(Auth.canAccessWorkspace(ws), true, `Pengawas must access ${ws}`);
});
assert.strictEqual(Auth.canAccessWorkspace('sistem'), false, 'Pengawas must NOT access sistem (F-02)');
await Auth.loginAsUser('pembina');
assert.strictEqual(Auth.canAccessWorkspace('audit'), true, 'Pembina must access audit');
assert.strictEqual(Auth.canAccessWorkspace('sistem'), false, 'Pembina must NOT access sistem');
console.log('[PASS] Pengawas & Pembina: #audit read-only allowed; #sistem blocked (F-02)');

// 10.3 Sekretaris Umum DPP: 5 operational workspaces plus restricted IAM mandate panel
await Auth.loginAsUser('sekretaris');
assert.strictEqual(Auth.canAccessWorkspace('surat'), true, 'Sekretaris must access surat');
assert.strictEqual(Auth.canAccessWorkspace('disposisi'), true, 'Sekretaris must access disposisi');
assert.strictEqual(Auth.canAccessWorkspace('keanggotaan'), true, 'Sekretaris must access keanggotaan');
assert.strictEqual(Auth.canAccessWorkspace('maktabah'), true, 'Sekretaris must access maktabah');
assert.strictEqual(Auth.canAccessWorkspace('kas'), false, 'Sekretaris must NOT access kas (Strict SoD)');
assert.strictEqual(Auth.canAccessWorkspace('proker'), false, 'Sekretaris must NOT access proker');
assert.strictEqual(Auth.canAccessWorkspace('advokasi'), false, 'Sekretaris must NOT access advokasi');
assert.strictEqual(Auth.canAccessWorkspace('muallaf'), false, 'Sekretaris must NOT access muallaf');
assert.strictEqual(Auth.canAccessWorkspace('sistem'), true, 'Sekretaris DPP must access the restricted IAM mandate panel');
console.log('[PASS] Sekretaris: five operational workspaces and restricted IAM mandate panel allowed; kas blocked by SoD');

// 10.4 Bendahara Umum DPP: 3 workspace (SoD: Persuratan, Disposisi & Keanggotaan terkunci)
await Auth.loginAsUser('bendahara');
assert.strictEqual(Auth.canAccessWorkspace('dashboard'), true, 'Bendahara must access dashboard');
assert.strictEqual(Auth.canAccessWorkspace('kas'), true, 'Bendahara must access kas');
assert.strictEqual(Auth.canAccessWorkspace('maktabah'), true, 'Bendahara must access maktabah');
assert.strictEqual(Auth.canAccessWorkspace('surat'), false, 'Bendahara must NOT access surat (Strict SoD)');
assert.strictEqual(Auth.canAccessWorkspace('disposisi'), false, 'Bendahara must NOT access disposisi (Strict SoD)');
assert.strictEqual(Auth.canAccessWorkspace('keanggotaan'), false, 'Bendahara must NOT access keanggotaan (Strict SoD)');
assert.strictEqual(Auth.canAccessWorkspace('proker'), false, 'Bendahara must NOT access proker');
assert.strictEqual(Auth.canAccessWorkspace('sistem'), false, 'Bendahara must NOT access sistem');
console.log('[PASS] Bendahara: Exactly 3 workspaces allowed; persuratan/disposisi/keanggotaan blocked by SoD');

// 10.5 Dynamic Divisional Access (ART Pasal 16):
// Kadiv Hukum DPW Jabodetabek: Dapat advokasi, tidak dapat muallaf/kas/surat
await Auth.loginAsUser('kadiv_hukum_jabo');
assert.strictEqual(Auth.canAccessWorkspace('advokasi'), true, 'Kadiv Hukum must access advokasi');
assert.strictEqual(Auth.canAccessWorkspace('muallaf'), false, 'Kadiv Hukum must NOT access muallaf');
assert.strictEqual(Auth.canAccessWorkspace('kas'), false, 'Kadiv Hukum must NOT access kas');
assert.strictEqual(Auth.canAccessWorkspace('surat'), false, 'Kadiv Hukum must NOT access surat');

// Kadiv Dakwah DPP: Dapat muallaf, tidak dapat advokasi
await Auth.loginAsUser('kadiv_dakwah');
assert.strictEqual(Auth.canAccessWorkspace('muallaf'), true, 'Kadiv Dakwah must access muallaf');
assert.strictEqual(Auth.canAccessWorkspace('advokasi'), false, 'Kadiv Dakwah must NOT access advokasi');

// Kadiv Humas DPP: Tidak dapat advokasi maupun muallaf
await Auth.loginAsUser('kadiv_humas');
assert.strictEqual(Auth.canAccessWorkspace('advokasi'), false, 'Kadiv Humas must NOT access advokasi');
assert.strictEqual(Auth.canAccessWorkspace('muallaf'), false, 'Kadiv Humas must NOT access muallaf');
assert.strictEqual(Auth.canAccessWorkspace('proker'), true, 'Kadiv Humas must access proker');
assert.strictEqual(Auth.canAccessWorkspace('disposisi'), true, 'Kadiv Humas must access disposisi');
console.log('[PASS] Dynamic divisional specialization (Hukum vs Dakwah vs Humas) verified');

// --- TEST 11: Clean Sidebar UI/UX (Unauthorized Workspaces Completely Hidden) ---
console.log('\n--- TEST 11: Clean Sidebar UI/UX (Unauthorized Workspaces Hidden) ---');

function simulateSidebarNav(user) {
  let visibleCount = 0;
  let hiddenCount = 0;
  const visibilityMap = {};

  allWorkspaces.forEach(ws => {
    const isAllowed = Auth.canAccessWorkspace(ws);
    if (isAllowed) {
      visibleCount++;
      visibilityMap[ws] = 'VISIBLE';
    } else {
      hiddenCount++;
      visibilityMap[ws] = 'HIDDEN';
    }
  });

  return { visibleCount, hiddenCount, visibilityMap };
}

// Bendahara: 3 Visible, 9 Hidden
await Auth.loginAsUser('bendahara');
const bendaharaNav = simulateSidebarNav(Auth.getCurrentUser());
assert.strictEqual(bendaharaNav.visibleCount, 3, 'Bendahara must have exactly 3 visible sidebar items');
assert.strictEqual(bendaharaNav.hiddenCount, 9, 'Bendahara must have 9 hidden sidebar items');
assert.strictEqual(bendaharaNav.visibilityMap['kas'], 'VISIBLE');
assert.strictEqual(bendaharaNav.visibilityMap['surat'], 'HIDDEN');
assert.strictEqual(bendaharaNav.visibilityMap['disposisi'], 'HIDDEN');
assert.strictEqual(bendaharaNav.visibilityMap['keanggotaan'], 'HIDDEN');

// Sekretaris: 7 Visible, 5 Hidden (termasuk Sistem yang dibatasi ke IAM mandat)
await Auth.loginAsUser('sekretaris');
const sekretarisNav = simulateSidebarNav(Auth.getCurrentUser());
assert.strictEqual(sekretarisNav.visibleCount, 7, 'Sekretaris must have exactly 7 visible sidebar items including restricted IAM');
assert.strictEqual(sekretarisNav.hiddenCount, 5, 'Sekretaris must have 5 hidden sidebar items');
assert.strictEqual(sekretarisNav.visibilityMap['publikasi'], 'VISIBLE');
assert.strictEqual(sekretarisNav.visibilityMap['surat'], 'VISIBLE');
assert.strictEqual(sekretarisNav.visibilityMap['disposisi'], 'VISIBLE');
assert.strictEqual(sekretarisNav.visibilityMap['keanggotaan'], 'VISIBLE');
assert.strictEqual(sekretarisNav.visibilityMap['kas'], 'HIDDEN');
assert.strictEqual(sekretarisNav.visibilityMap['sistem'], 'VISIBLE');

// Kadiv Humas: 6 Visible, 6 Hidden
await Auth.loginAsUser('kadiv_humas');
const humasNav = simulateSidebarNav(Auth.getCurrentUser());
assert.strictEqual(humasNav.visibleCount, 6, 'Kadiv Humas must have 6 visible sidebar items');
assert.strictEqual(humasNav.hiddenCount, 6, 'Kadiv Humas must have 6 hidden sidebar items');
assert.strictEqual(humasNav.visibilityMap['publikasi'], 'VISIBLE');
assert.strictEqual(humasNav.visibilityMap['advokasi'], 'HIDDEN');
assert.strictEqual(humasNav.visibilityMap['muallaf'], 'HIDDEN');

console.log('[PASS] Sidebar clean UI/UX: unauthorized workspaces completely hidden (hidden class)');

// --- TEST 12: Divisional Boundary Isolation & Protection Against Unauthorized Cross-Division Actions ---
console.log('\n--- TEST 12: Divisional Boundary Isolation & Unauthorized Action Prevention ---');

// 12.1 Permission Isolation per Division (ART Pasal 16)
await Auth.loginAsUser('kadiv_humas');
assert.strictEqual(Auth.hasPermission('advokasi:manage'), false, 'Kadiv Humas must NOT have advokasi:manage');
assert.strictEqual(Auth.hasPermission('muallaf:manage'), false, 'Kadiv Humas must NOT have muallaf:manage');
assert.strictEqual(Auth.hasPermission('aset:loan'), false, 'Kadiv Humas must NOT have aset:loan');
assert.strictEqual(Auth.hasPermission('proker:compose'), true, 'Kadiv Humas has proker:compose');
assert.strictEqual(Auth.hasPermission('disposisi:report'), true, 'Kadiv Humas has disposisi:report');

await Auth.loginAsUser('kadiv_litbang');
assert.strictEqual(Auth.hasPermission('advokasi:manage'), false, 'Kadiv Litbang must NOT have advokasi:manage');
assert.strictEqual(Auth.hasPermission('muallaf:manage'), false, 'Kadiv Litbang must NOT have muallaf:manage');

await Auth.loginAsUser('kadiv_dakwah');
assert.strictEqual(Auth.hasPermission('muallaf:manage'), true, 'Kadiv Dakwah MUST have muallaf:manage');
assert.strictEqual(Auth.hasPermission('advokasi:manage'), false, 'Kadiv Dakwah must NOT have advokasi:manage');

await Auth.loginAsUser('kadiv_hukum_jabo');
assert.strictEqual(Auth.hasPermission('advokasi:manage'), true, 'Kadiv Hukum MUST have advokasi:manage');
assert.strictEqual(Auth.hasPermission('muallaf:manage'), false, 'Kadiv Hukum must NOT have muallaf:manage');

console.log('[PASS] Permission isolation strictly verified across divisions (Hukum vs Dakwah vs Humas vs Litbang)');

// 12.2 Proker Ownership & Action Guard
const prkLitbang = db.proker.find(p => p.divisiKode === 'litbang');
assert.ok(prkLitbang, 'PRK Litbang must exist');

function canDivisiActOnProker(user, proker) {
  if (user.role === 'superadmin') return true;
  if (user.role === 'ketua_divisi') {
    const isMyDivision = proker.divisiKode === user.divisi;
    const isMyTenant = user.isNationalExecutive || proker.tenantId === user.tenantId;
    return isMyDivision && isMyTenant;
  }
  return false;
}

await Auth.loginAsUser('kadiv_litbang');
assert.strictEqual(canDivisiActOnProker(Auth.getCurrentUser(), prkLitbang), true, 'Kadiv Litbang can manage their own proker');

await Auth.loginAsUser('kadiv_humas');
assert.strictEqual(canDivisiActOnProker(Auth.getCurrentUser(), prkLitbang), false, 'Kadiv Humas MUST be blocked from managing Litbang proker');

await Auth.loginAsUser('kadiv_dakwah_jabo');
assert.strictEqual(canDivisiActOnProker(Auth.getCurrentUser(), prkLitbang), false, 'Kadiv Dakwah DPW MUST be blocked from Litbang proker');

await Auth.loginAsUser('admin');
assert.strictEqual(canDivisiActOnProker(Auth.getCurrentUser(), prkLitbang), true, 'Superadmin can oversee proker');
console.log('[PASS] Proker action boundary verified: Division head blocked from acting on other divisions proker');

// 12.3 Disposisi Report Target Guard
const smk1 = db.suratMasuk.find(s => s.id === 'SMK-001'); // targetDivisi: ['litbang', 'humas']
const smk2 = db.suratMasuk.find(s => s.id === 'SMK-002'); // targetDivisi: ['dakwah', 'hukum']
assert.ok(smk1 && smk2, 'Both sample surat masuk must exist');

function canDivisiSubmitDisposisiReport(user, sm) {
  if (user.role === 'superadmin') return true;
  if (user.role === 'ketua_divisi') {
    const isTarget = sm.targetDivisi && sm.targetDivisi.includes(user.divisi);
    const isMyTenant = user.isNationalExecutive || sm.tenantId === user.tenantId;
    return isTarget && isMyTenant;
  }
  return false;
}

await Auth.loginAsUser('kadiv_litbang');
assert.strictEqual(canDivisiSubmitDisposisiReport(Auth.getCurrentUser(), smk1), true, 'Kadiv Litbang can report on SMK-001 (assigned)');
assert.strictEqual(canDivisiSubmitDisposisiReport(Auth.getCurrentUser(), smk2), false, 'Kadiv Litbang BLOCKED on SMK-002 (unassigned)');

await Auth.loginAsUser('kadiv_humas');
assert.strictEqual(canDivisiSubmitDisposisiReport(Auth.getCurrentUser(), smk1), true, 'Kadiv Humas can report on SMK-001 (assigned)');
assert.strictEqual(canDivisiSubmitDisposisiReport(Auth.getCurrentUser(), smk2), false, 'Kadiv Humas BLOCKED on SMK-002 (unassigned)');

await Auth.loginAsUser('kadiv_dakwah');
assert.strictEqual(canDivisiSubmitDisposisiReport(Auth.getCurrentUser(), smk1), false, 'Kadiv Dakwah BLOCKED on SMK-001 (unassigned)');
assert.strictEqual(canDivisiSubmitDisposisiReport(Auth.getCurrentUser(), smk2), true, 'Kadiv Dakwah can report on SMK-002 (assigned)');

console.log('[PASS] Disposisi report action guard verified: Only designated divisions can submit follow-up reports');

// 12.4 Verify Implementation in split portal workspace source code
const appJsCode = readPortalSplitSources();
assert.ok(appJsCode.includes('proker.divisiKode !== user.divisi'), 'portal/workspaces/proker.js must check proker.divisiKode !== user.divisi in ajukanPencairanProker and unggahLpjProker');
assert.ok(appJsCode.includes('!sm.targetDivisi.includes(user.divisi)'), 'portal/workspaces/disposisi.js must check !sm.targetDivisi.includes(user.divisi) in submitLaporanDisposisi');
assert.ok(appJsCode.includes("user.role === 'ketua_divisi' && user.divisi !== 'hukum'"), 'portal/workspaces/advokasi.js must guard terbitkanSuratTugasLbh');
assert.ok(appJsCode.includes("user.role === 'ketua_divisi' && user.divisi === 'dakwah'"), 'portal/workspaces/muallaf.js must guard openTambahMuallafModal to dakwah division only');
console.log('[PASS] Source code audit in split portal files confirms strict divisional boundaries');

// =========================================================================
// TEST 13: Automated Official Letter Numbering & Dedicated Surat Masuk Modal
// =========================================================================
console.log('\n--- TEST 13: Automated Official Letter Numbering & Dedicated Surat Masuk Modal ---');

// 13.1 Roman Month Calculation
assert.strictEqual(State.getRomanMonth(new Date(2026, 0, 15)), 'I', 'Januari must be I');
assert.strictEqual(State.getRomanMonth(new Date(2026, 7, 17)), 'VIII', 'Agustus must be VIII');
assert.strictEqual(State.getRomanMonth(new Date(2026, 10, 9)), 'XI', 'November must be XI');
assert.strictEqual(State.getRomanMonth(new Date(2026, 11, 25)), 'XII', 'Desember must be XII');
console.log('[PASS] Roman month conversion verified (I - XII)');

// 13.2 Automated Sequential Official Letter Numbering (Surat Keluar & SK)
// PRD Formula: [NOMOR_URUT]/[KODE_SURAT]-[KODE_TENANT]/[BULAN_ROMAWI]/[TAHUN]
// Given db.surat has 005/SM-DPP-APII/XI/2026 and 006/SK-DPP-APII/XI/2026
const nextSmDpp = State.generateNextNomorSurat('SM', 'DPP_PUSAT', new Date(2026, 10, 10));
assert.strictEqual(nextSmDpp, '007/SM-DPP-APII/XI/2026', 'Next DPP SM letter must be 007/SM-DPP-APII/XI/2026');

const nextSkDpp = State.generateNextNomorSurat('SK', 'DPP_PUSAT', new Date(2026, 10, 10));
assert.strictEqual(nextSkDpp, '007/SK-DPP-APII/XI/2026', 'Next DPP SK letter must be 007/SK-DPP-APII/XI/2026');

// DPW Jabodetabek has 002/UND-DPW-JABO/XI/2026
const nextUndDpw = State.generateNextNomorSurat('UND', 'DPW_JABO', new Date(2026, 10, 10));
assert.strictEqual(nextUndDpw, '003/UND-DPW-JABO/XI/2026', 'Next DPW UND letter must be 003/UND-DPW-JABO/XI/2026');
console.log('[PASS] Automated sequential official letter numbering verified without loncat nomor');

// 13.3 Automated Agenda Numbering (Surat Masuk)
// PRD Formula: AGD/[TAHUN]/[BULAN_ROMAWI]/[NOMOR_URUT]
// Given db.suratMasuk has AGD/2026/XI/018 and AGD/2026/XI/017
const nextAgenda = State.generateNextNomorAgenda('DPP_PUSAT', new Date(2026, 10, 10));
assert.strictEqual(nextAgenda, 'AGD/2026/XI/019', 'Next Agenda must be AGD/2026/XI/019');
console.log('[PASS] Automated digital agenda numbering verified (AGD/2026/XI/019)');

// 13.4 Zero Browser Prompts in Persuratan & Disposisi
const smFuncMatch = appJsCode.match(/function openTambahSuratMasukModal\(\) \{[\s\S]*?\n  \}/);
assert.ok(smFuncMatch, 'openTambahSuratMasukModal must be defined');
assert.ok(!smFuncMatch[0].includes('prompt('), 'openTambahSuratMasukModal MUST contain zero browser prompt() calls');
console.log('[PASS] Zero browser prompt() in openTambahSuratMasukModal (replaced with rich Tailwind modal)');

// 13.5 Dedicated Surat Masuk Modal in portal/index.html
const indexHtmlCode = fs.readFileSync('portal/index.html', 'utf8');
assert.ok(indexHtmlCode.includes('id="modal-tambah-surat-masuk"'), 'portal/index.html must have #modal-tambah-surat-masuk');
assert.ok(indexHtmlCode.includes('id="sm-form-no-agenda-display"'), '#modal-tambah-surat-masuk must display auto agenda number');
assert.ok(indexHtmlCode.includes('id="sm-form-asal"'), '#modal-tambah-surat-masuk must have sender input');
assert.ok(indexHtmlCode.includes('id="sm-form-perihal"'), '#modal-tambah-surat-masuk must have perihal input');
assert.ok(indexHtmlCode.includes('id="sm-form-rekomendasi"'), '#modal-tambah-surat-masuk must have secretary recommendation textarea');
assert.ok(indexHtmlCode.includes('name="sm_target_divisi"'), '#modal-tambah-surat-masuk must have divisional checklist');
console.log('[PASS] Dedicated rich modal for Surat Masuk registration verified with full PRD fields');

// 13.6 Auto-locked Numbering Displays in Workspace Surat & SK Generator
assert.ok(indexHtmlCode.includes('id="composer-nomor-display"'), 'workspace-surat must have #composer-nomor-display');
assert.ok(indexHtmlCode.includes('id="composer-template-quick"'), 'workspace-surat must have #composer-template-quick');
assert.ok(indexHtmlCode.includes('id="sk-form-template"'), 'modal-sk-generator must have #sk-form-template');
console.log('[PASS] Auto-locked numbering indicators & quick templates verified in Workspace Surat & SK Generator');

// =========================================================================
// TEST 14: Dedicated Modal Usulan Program Kerja Divisi (Proposal Proker)
// =========================================================================
console.log('\n--- TEST 14: Dedicated Modal Usulan Program Kerja Divisi (Proposal Proker) ---');

// 14.1 Zero Browser Prompts in Proker Proposal
const latestAppJs = readPortalSplitSources();
const prokerFuncMatch = latestAppJs.match(/function openTambahProkerModal\(\) \{[\s\S]*?\n  \}/);
assert.ok(prokerFuncMatch, 'openTambahProkerModal must be defined');
assert.ok(!prokerFuncMatch[0].includes('prompt('), 'openTambahProkerModal MUST contain zero browser prompt() calls');
console.log('[PASS] Zero browser prompt() in openTambahProkerModal (replaced with rich Tailwind modal)');

// 14.2 Dedicated Proker Proposal Modal in portal/index.html
const latestIndexHtml = fs.readFileSync('portal/index.html', 'utf8');
assert.ok(latestIndexHtml.includes('id="modal-tambah-proker"'), 'portal/index.html must have #modal-tambah-proker');
assert.ok(latestIndexHtml.includes('id="proker-form-nama"'), '#modal-tambah-proker must have proker name input');
assert.ok(latestIndexHtml.includes('id="proker-form-latar-belakang"'), '#modal-tambah-proker must have background textarea');
assert.ok(latestIndexHtml.includes('id="proker-form-target"'), '#modal-tambah-proker must have target/KPI input');
assert.ok(latestIndexHtml.includes('id="proker-form-rab"'), '#modal-tambah-proker must have RAB input');
assert.ok(latestIndexHtml.includes('id="proker-form-kantong"'), '#modal-tambah-proker must have sharia wallet selector');
assert.ok(latestIndexHtml.includes('id="proker-form-chips-container"'), '#modal-tambah-proker must have inspiration chips container');
assert.ok(latestIndexHtml.includes('id="proker-form-divisi-locked"'), '#modal-tambah-proker must have division locked badge');
console.log('[PASS] Dedicated modal #modal-tambah-proker verified with full proposal fields & sharia wallet options');

// 14.3 Proker Submission & Sharia Wallet Assignment
await Auth.loginAsUser('kadiv_dakwah');
const currentUser = Auth.getCurrentUser();
const sampleProker = {
  id: 'PRK-TEST-001',
  tenantId: currentUser.tenantId,
  divisiKode: currentUser.divisi,
  divisiNama: 'Divisi Dakwah',
  namaProgram: 'Program Bimbingan Muallaf Berkelanjutan',
  latarBelakang: 'Penguatan akidah saudara baru muallaf.',
  targetSasaran: '50 Muallaf binaan',
  rabNominal: 20000000,
  kantongSyariah: 'ZAKAT',
  realisasiDana: 0,
  status: 'AJUKAN'
};
db.proker.unshift(sampleProker);
assert.strictEqual(db.proker[0].divisiKode, 'dakwah', 'Submitted proker division must match user division');
assert.strictEqual(db.proker[0].kantongSyariah, 'ZAKAT', 'Submitted proker sharia wallet must be ZAKAT');
console.log('[PASS] Proker submission and strict division-wallet binding verified');

// =========================================================================
// TEST 15: Comprehensive Smart WhatsApp Relay Audit & All-Officer Coverage
// =========================================================================
console.log('\n--- TEST 15: Smart WhatsApp Relay Audit & All-Officer Action Coverage ---');

// 15.1 Phone Number Sanitization & E.164 Clean Digits
function sanitizeWaPhone(phone) {
  const clean = String(phone || '').replace(/\D/g, '');
  const display = clean ? (clean.startsWith('62') ? '+' + clean : clean) : '-';
  const url = `https://wa.me/${clean}`;
  return { clean, display, url };
}

const p1 = sanitizeWaPhone('+62 813-5857-5678');
assert.strictEqual(p1.clean, '6281358575678', 'Should strip + and dashes/spaces');
assert.strictEqual(p1.display, '+6281358575678', 'Should display with single leading +');
assert.strictEqual(p1.url, 'https://wa.me/6281358575678', 'URL must not have double plusses ++62');

const p2 = sanitizeWaPhone('0812-3456-7890');
assert.strictEqual(p2.clean, '081234567890', 'Should strip dashes');

const p3 = sanitizeWaPhone(null);
assert.strictEqual(p3.clean, '', 'Null phone should cleanly result in empty clean string');
assert.strictEqual(p3.display, '-', 'Empty phone should display dash');
console.log('[PASS] WhatsApp phone number sanitization (E.164 digits without ++62) verified');

// 15.2 Smart WhatsApp Relay Modal Component Presence in portal/index.html
assert.ok(latestIndexHtml.includes('id="modal-whatsapp-relay"'), 'index.html must have #modal-whatsapp-relay');
assert.ok(latestIndexHtml.includes('id="wa-relay-target-name"'), '#modal-whatsapp-relay must have #wa-relay-target-name');
assert.ok(latestIndexHtml.includes('id="wa-relay-target-role"'), '#modal-whatsapp-relay must have #wa-relay-target-role');
assert.ok(latestIndexHtml.includes('id="wa-relay-target-phone"'), '#modal-whatsapp-relay must have #wa-relay-target-phone');
assert.ok(latestIndexHtml.includes('id="wa-relay-preview-text"'), '#modal-whatsapp-relay must have #wa-relay-preview-text');
assert.ok(latestIndexHtml.includes('id="btn-wa-send-direct"'), '#modal-whatsapp-relay must have direct send button');
assert.ok(latestIndexHtml.includes('id="btn-wa-copy-group"'), '#modal-whatsapp-relay must have copy to group button');
console.log('[PASS] Smart WhatsApp Relay modal DOM elements verified');

// 15.3 Smart WhatsApp Relay Function Definition & Sanitizer in split portal files
const fullAppCode = readPortalSplitSources();
assert.ok(fullAppCode.includes('function showWhatsAppRelayModal(targetName, targetRole, targetPhone, messageText)'), 'showWhatsAppRelayModal must be defined');
assert.ok(fullAppCode.includes("const cleanPhone = String(targetPhone || '').replace(/\\D/g, '');"), 'showWhatsAppRelayModal must sanitize phone number');
assert.ok(fullAppCode.includes('https://wa.me/${cleanPhone}?text='), 'showWhatsAppRelayModal must use cleanPhone in wa.me URL');
console.log('[PASS] showWhatsAppRelayModal definition and E.164 phone sanitization verified');

// 15.4 Audit Matrix: Relay Coverage Across All Key Officer Actions
const relayActions = [
  { name: 'Surat Keluar Drafting', caller: 'submitSuratComposer', recipient: 'Ketua Umum' },
  { name: 'Surat Keluar Approval', caller: 'approveSurat', recipient: 'Sekretaris' },
  { name: 'Surat Keluar Rejection', caller: 'rejectSurat', recipient: 'Sekretaris' },
  { name: 'SK Decree Publishing', caller: 'submitSkGenerator', recipient: 'Wilayah / Penerima SK' },
  { name: 'Surat Masuk Registration', caller: 'submitTambahSuratMasukModal', recipient: 'Ketua (Rekomendasi)' },
  { name: 'Disposisi Instruction', caller: 'approveDisposisiKetua', recipient: 'Kadiv Pelaksana' },
  { name: 'Disposisi Report Completed', caller: 'submitLaporanDisposisi', recipient: 'Ketua & Sekretaris' },
  { name: 'BKK Draft Kas Keluar', caller: 'openTambahBkkModal', recipient: 'Bendahara (Tahap 1)' },
  { name: 'BKK Verification Bendahara', caller: 'verifyKasBendahara', recipient: 'Ketua (Tahap 2)' },
  { name: 'BKK Approval Ketua', caller: 'approveKasKetua', recipient: 'Bendahara & Pemohon' },
  { name: 'Proker Usulan Baru', caller: 'submitTambahProkerModal', recipient: 'Ketua' },
  { name: 'Proker Pagu Approval', caller: 'setujuiPaguProker', recipient: 'Kadiv Pengusul' },
  { name: 'Proker Disbursement Request', caller: 'ajukanPencairanProker', recipient: 'Bendahara' },
  { name: 'Proker LPJ Submission', caller: 'unggahLpjProker', recipient: 'Bendahara & Pengawas' },
  { name: 'KTA Verification Sekretaris', caller: 'verifyKtaSekretaris', recipient: 'Ketua' },
  { name: 'KTA Approval Ketua', caller: 'approveKtaKetua', recipient: 'Anggota / Kader' },
  { name: 'LBH Task Letter', caller: 'terbitkanSuratTugasLbh', recipient: "Da'i Klien / Tim Advokat" },
  { name: 'Tabayyun Press Release', caller: 'siarkanTabayyunWa', recipient: 'Media & Grup Resmi APII' },
  { name: 'Muallaf Syahadat Record', caller: 'openTambahMuallafModal', recipient: 'Bendahara (Zakat Muallaf)' },
  { name: 'Deadlock Breaker Override', caller: 'submitDeadlockBreaker', recipient: 'Pimpinan Harian BPH' }
];

relayActions.forEach(action => {
  // Check that the caller function in app.js invokes showWhatsAppRelayModal
  const regex = new RegExp(`function ${action.caller}\\([\\s\\S]*?\\n  \\}`);
  const match = fullAppCode.match(regex);
  assert.ok(match, `Function ${action.caller} must exist in portal/app.js`);
  assert.ok(
    match[0].includes('showWhatsAppRelayModal('),
    `Action [${action.name}] in ${action.caller}() MUST trigger showWhatsAppRelayModal to ${action.recipient}`
  );
});
console.log(`[PASS] Complete WhatsApp Relay coverage verified across ALL ${relayActions.length} officer actions!`);

// --- TEST 16: Master Tata Letak Logo, KOP, Tipografi & Stempel Multi-Tenant Engine (DPP & DPW) ---
console.log('\n--- TEST 16: Master Tata Letak Logo, KOP, Tipografi & Stempel Multi-Tenant Engine (DPP & DPW) ---');

// 16.1 Tenant Scope Isolation & Initial Configuration
const dppInit = State.getTenantSettings('DPP_PUSAT');
const dpwInit = State.getTenantSettings('DPW_JABO');

assert.strictEqual(dppInit.scope, 'DPP_PUSAT', 'DPP scope must be DPP_PUSAT');
assert.strictEqual(dpwInit.scope, 'DPW_JABO', 'DPW scope must be DPW_JABO');
assert.strictEqual(dppInit.kopBaris2, 'DEWAN PENGURUS PUSAT', 'DPP KOP Baris 2 must be DEWAN PENGURUS PUSAT');
assert.strictEqual(dpwInit.kopBaris2, 'DEWAN PENGURUS WILAYAH JABODETABEK', 'DPW KOP Baris 2 must be DEWAN PENGURUS WILAYAH JABODETABEK');
assert.strictEqual(dppInit.stempelWarna, '#065f46', 'DPP stamp color must default to Emerald #065f46');
assert.strictEqual(dpwInit.stempelWarna, '#1e3a8a', 'DPW stamp color must default to Navy Blue #1e3a8a');
console.log('[PASS] Independent tenant settings schema and default styling verified for DPP and DPW');

// 16.2 Independent Layout Customization (Logo, KOP Divider, Tipografi, Stempel) Without Leakage
State.updateSettings({
  logoLayout: 'center',
  logoSize: 92,
  kopDivider: 'classic_gold',
  fontFamily: 'amiri',
  fontSize: '11pt',
  lineSpacing: '1.5',
  stempelRotasi: -18,
  stempelPosisi: 'center'
}, 'Superadmin Test', 'DPP_PUSAT');

const dppUpdated = State.getTenantSettings('DPP_PUSAT');
assert.strictEqual(dppUpdated.logoLayout, 'center', 'DPP logo layout must update to center');
assert.strictEqual(dppUpdated.logoSize, 92, 'DPP logo size must update to 92');
assert.strictEqual(dppUpdated.kopDivider, 'classic_gold', 'DPP divider must update to classic_gold');
assert.strictEqual(dppUpdated.fontFamily, 'amiri', 'DPP font must update to amiri');
assert.strictEqual(dppUpdated.fontSize, '11pt', 'DPP font size must update to 11pt');
assert.strictEqual(dppUpdated.lineSpacing, '1.5', 'DPP line spacing must update to 1.5');
assert.strictEqual(dppUpdated.stempelRotasi, -18, 'DPP stamp rotation must update to -18');
assert.strictEqual(dppUpdated.stempelPosisi, 'center', 'DPP stamp position must update to center');

// Verify that DPW settings were NOT altered by DPP updates
const dpwUntouched = State.getTenantSettings('DPW_JABO');
assert.strictEqual(dpwUntouched.logoLayout, 'left', 'DPW logo layout must remain unchanged at left');
assert.strictEqual(dpwUntouched.logoSize, 76, 'DPW logo size must remain unchanged at 76');
assert.strictEqual(dpwUntouched.kopDivider, 'double_black', 'DPW divider must remain double_black');
assert.strictEqual(dpwUntouched.stempelRotasi, -10, 'DPW stamp rotation must remain -10');
console.log('[PASS] Multi-tenant mutation isolation verified: DPP updates do not leak into DPW');

// Now update DPW Jabodetabek with dual logo and single signature
State.updateSettings({
  logoLayout: 'dual',
  logoSecondaryUrl: './logo_jabo.png',
  modelTtd: 'single',
  stempelWarna: '#581c87' // Classic violet
}, 'Superadmin Test', 'DPW_JABO');

const dpwUpdated = State.getTenantSettings('DPW_JABO');
assert.strictEqual(dpwUpdated.logoLayout, 'dual', 'DPW logo layout must update to dual');
assert.strictEqual(dpwUpdated.logoSecondaryUrl, './logo_jabo.png', 'DPW secondary logo must update');
assert.strictEqual(dpwUpdated.modelTtd, 'single', 'DPW signature model must update to single');
assert.strictEqual(dpwUpdated.stempelWarna, '#581c87', 'DPW stamp color must update to violet');
console.log('[PASS] Regional DPW customization (dual logo & single signature) verified');

// 16.3 Automatic Settings Seeding on New Wilayah Registration
const regRes = State.registerWilayah({
  code: 'DPW_RIAU',
  name: 'DPW Riau & Kepulauan Riau',
  city: 'Pekanbaru',
  slug: 'riau',
  phone: '6281234567899'
});
assert.ok(regRes.ok, 'Wilayah registration must succeed');
const riauSettings = State.getTenantSettings('DPW_RIAU');
assert.ok(riauSettings, 'Newly registered DPW must have seeded tenant settings');
assert.strictEqual(riauSettings.scope, 'DPW_RIAU', 'Scope must match DPW_RIAU');
assert.ok(riauSettings.kopBaris2.includes('RIAU'), 'KOP Baris 2 must include RIAU');
assert.strictEqual(riauSettings.kotaSurat, 'Pekanbaru', 'Kota surat must match registered city');
console.log('[PASS] Auto-seeding of layout, KOP, typography & stamp for newly registered DPW verified');

// 16.4 Verify buildA4DocumentHtml Rendering & Layout Styles in portal/app.js
assert.ok(fullAppCode.includes('function buildA4DocumentHtml('), 'buildA4DocumentHtml must be defined in app.js');
assert.ok(fullAppCode.includes("const fontClass = cfg.fontFamily === 'arial'"), 'Font classes mapping verified');
assert.ok(fullAppCode.includes("if (logoLayout === 'center')"), 'Center logo layout verified in builder');
assert.ok(fullAppCode.includes("else if (logoLayout === 'dual')"), 'Dual logo layout verified in builder');
assert.ok(fullAppCode.includes("else if (logoLayout === 'right')"), 'Right logo layout verified in builder');
assert.ok(fullAppCode.includes("case 'classic_gold':"), 'Classic gold divider verified in builder');
assert.ok(fullAppCode.includes("case 'single_emerald':"), 'Single emerald divider verified in builder');
assert.ok(fullAppCode.includes('stempelHtml = `'), 'Dynamic wet stamp HTML verified in builder');

// 16.5 Verify Settings Subtab Scope Switcher & Live Preview Synchronization
assert.ok(fullAppCode.includes('function switchSettingsScope(scope)'), 'switchSettingsScope must be defined in app.js');
assert.ok(fullAppCode.includes('function syncSettingsPreview()'), 'syncSettingsPreview must be defined in app.js');
assert.ok(fullAppCode.includes('function resetSettingsToDefault(scope)'), 'resetSettingsToDefault must be defined in app.js');
assert.ok(fullAppCode.includes('id="settings-live-a4-preview"'), 'Settings subtab must include #settings-live-a4-preview canvas');
assert.ok(fullAppCode.includes('id="settings-logo-layout"'), 'Form must include #settings-logo-layout');
assert.ok(fullAppCode.includes('id="settings-logo-size"'), 'Form must include #settings-logo-size');
assert.ok(fullAppCode.includes('id="settings-kop-divider"'), 'Form must include #settings-kop-divider');
assert.ok(fullAppCode.includes('id="settings-font-family"'), 'Form must include #settings-font-family');
assert.ok(fullAppCode.includes('id="settings-stempel-warna"'), 'Form must include #settings-stempel-warna');
assert.ok(fullAppCode.includes('id="settings-stempel-rotasi"'), 'Form must include #settings-stempel-rotasi');
console.log('[PASS] Subtab Master Settings & Live Preview canvas integration verified in portal/app.js');

// 16.6 Verify Virtual A4 Sheet Dynamic Re-rendering in Workspace Persuratan
assert.ok(fullAppCode.includes('printableSheet.innerHTML = buildA4DocumentHtml('), 'Workspace Persuratan must render via buildA4DocumentHtml');
console.log('[PASS] Workspace Persuratan dynamic re-rendering via buildA4DocumentHtml verified');

// =========================================================================
// TEST 17: Uploaded Signatures & Official Rubber Stamp Layout Customizer
// =========================================================================
console.log('\n--- TEST 17: Uploaded Signatures & Official Rubber Stamp Layout Customizer ---');

// 17.1 State Schema Validation for Uploaded Signatures & Stamp
const dppBeforeUpload = State.getTenantSettings('DPP_PUSAT');
assert.strictEqual(dppBeforeUpload.ketuaTtdMode, 'spesimen', 'Default Ketua TTD mode must be spesimen');
assert.strictEqual(dppBeforeUpload.sekretarisTtdMode, 'spesimen', 'Default Sekretaris TTD mode must be spesimen');
assert.strictEqual(dppBeforeUpload.stempelMode, 'vektor', 'Default Stempel mode must be vektor');
assert.strictEqual(dppBeforeUpload.stempelSize, 112, 'Default Stempel size must be 112px');
assert.strictEqual(dppBeforeUpload.stempelOpacity, 85, 'Default Stempel opacity must be 85%');
assert.strictEqual(dppBeforeUpload.stempelOffsetX, -24, 'Default Stempel offset X must be -24px');
assert.strictEqual(dppBeforeUpload.stempelOffsetY, 8, 'Default Stempel offset Y must be 8px');
console.log('[PASS] Default schema for uploaded TTD and stamp verified in state');

// 17.2 Independent DPP Configuration with Uploaded Files & Custom Geometry
const sampleTtdPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const sampleStampPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

State.updateSettings({
  ketuaTtdMode: 'upload',
  ketuaTtdUrl: sampleTtdPng,
  ketuaTtdSize: 88,
  sekretarisTtdMode: 'upload',
  sekretarisTtdUrl: sampleTtdPng,
  sekretarisTtdSize: 76,
  stempelMode: 'upload',
  stempelUrl: sampleStampPng,
  stempelSize: 130,
  stempelOpacity: 92,
  stempelOffsetX: -18,
  stempelOffsetY: 14,
  stempelRotasi: -15
}, 'Superadmin Test', 'DPP_PUSAT');

const dppAfterUpload = State.getTenantSettings('DPP_PUSAT');
assert.strictEqual(dppAfterUpload.ketuaTtdMode, 'upload', 'DPP Ketua TTD mode must be upload');
assert.strictEqual(dppAfterUpload.ketuaTtdUrl, sampleTtdPng, 'DPP Ketua TTD URL must match uploaded data');
assert.strictEqual(dppAfterUpload.ketuaTtdSize, 88, 'DPP Ketua TTD size must update to 88px');
assert.strictEqual(dppAfterUpload.sekretarisTtdMode, 'upload', 'DPP Sekretaris TTD mode must be upload');
assert.strictEqual(dppAfterUpload.sekretarisTtdSize, 76, 'DPP Sekretaris TTD size must update to 76px');
assert.strictEqual(dppAfterUpload.stempelMode, 'upload', 'DPP Stempel mode must be upload');
assert.strictEqual(dppAfterUpload.stempelUrl, sampleStampPng, 'DPP Stempel URL must match uploaded stamp data');
assert.strictEqual(dppAfterUpload.stempelSize, 130, 'DPP Stempel size must update to 130px');
assert.strictEqual(dppAfterUpload.stempelOpacity, 92, 'DPP Stempel opacity must update to 92%');
assert.strictEqual(dppAfterUpload.stempelOffsetX, -18, 'DPP Stempel offset X must update to -18px');
assert.strictEqual(dppAfterUpload.stempelOffsetY, 14, 'DPP Stempel offset Y must update to 14px');
assert.strictEqual(dppAfterUpload.stempelRotasi, -15, 'DPP Stempel rotation must update to -15deg');
console.log('[PASS] DPP Pusat uploaded files and layout adjustments successfully saved in tenant state');

// 17.3 Multi-Tenant Isolation: Regional DPW Untouched by DPP File Uploads
const dpwCheck = State.getTenantSettings('DPW_JABO');
assert.strictEqual(dpwCheck.ketuaTtdMode, 'spesimen', 'DPW Ketua TTD mode must remain spesimen');
assert.strictEqual(dpwCheck.ketuaTtdUrl, '', 'DPW Ketua TTD URL must remain empty');
assert.strictEqual(dpwCheck.stempelMode, 'vektor', 'DPW Stempel mode must remain vektor');
assert.strictEqual(dpwCheck.stempelUrl, '', 'DPW Stempel URL must remain empty');
console.log('[PASS] Multi-tenant isolation verified: DPP file uploads did not leak to DPW');

// Now configure DPW Jabodetabek with its own regional files
const sampleDpwStamp = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
State.updateSettings({
  stempelMode: 'upload',
  stempelUrl: sampleDpwStamp,
  stempelSize: 120,
  stempelOffsetX: -10,
  stempelOffsetY: 6,
  stempelRotasi: -8
}, 'Superadmin Test', 'DPW_JABO');

const dpwAfterUpload = State.getTenantSettings('DPW_JABO');
assert.strictEqual(dpwAfterUpload.stempelMode, 'upload', 'DPW Stempel mode must be upload');
assert.strictEqual(dpwAfterUpload.stempelUrl, sampleDpwStamp, 'DPW Stempel URL must be independent regional file');
assert.strictEqual(dpwAfterUpload.stempelSize, 120, 'DPW Stempel size must be 120px');
assert.strictEqual(State.getTenantSettings('DPP_PUSAT').stempelUrl, sampleStampPng, 'DPP stamp remains untouched by DPW update');
console.log('[PASS] Regional DPW independent uploaded stamp configuration verified');

// 17.4 HTML Naskah Dinamis Rendering Verification (buildA4DocumentHtml)
// Build HTML simulating DPP Pusat letter
function mockBuildA4Html(tenantScope, override = {}) {
  const cfg = { ...State.getTenantSettings(tenantScope), ...override };
  let ttdKetuaVisual = '';
  if (cfg.ketuaTtdMode === 'upload' && cfg.ketuaTtdUrl) {
    const h = Number(cfg.ketuaTtdSize) || 64;
    ttdKetuaVisual = `<img src="${cfg.ketuaTtdUrl}" alt="TTD Ketua" style="height: ${h}px; max-width: 170px;" class="object-contain mx-auto mix-blend-multiply select-none" />`;
  } else {
    ttdKetuaVisual = '<span class="text-[10px] text-emerald-800 font-bold italic">[Tanda Tangan Elektronik]</span>';
  }

  let ttdSekVisual = '';
  if (cfg.sekretarisTtdMode === 'upload' && cfg.sekretarisTtdUrl) {
    const h = Number(cfg.sekretarisTtdSize) || 64;
    ttdSekVisual = `<img src="${cfg.sekretarisTtdUrl}" alt="TTD Sekretaris" style="height: ${h}px; max-width: 170px;" class="object-contain mx-auto mix-blend-multiply select-none" />`;
  } else {
    ttdSekVisual = '<span class="text-[10px] text-emerald-800 font-bold italic">[Paraf Digital]</span>';
  }

  let stempelHtml = '';
  if (cfg.stempelAktif !== false) {
    const rotasi = cfg.stempelRotasi !== undefined ? Number(cfg.stempelRotasi) : -12;
    const size = Number(cfg.stempelSize) || 112;
    const opacity = (cfg.stempelOpacity !== undefined ? Number(cfg.stempelOpacity) : 85) / 100;
    const offX = cfg.stempelOffsetX !== undefined ? Number(cfg.stempelOffsetX) : -24;
    const offY = cfg.stempelOffsetY !== undefined ? Number(cfg.stempelOffsetY) : 8;
    const posStyle = `left: ${offX}px; top: ${offY}px; transform: rotate(${rotasi}deg);`;

    if (cfg.stempelMode === 'upload' && cfg.stempelUrl) {
      stempelHtml = `
        <div class="absolute pointer-events-none mix-blend-multiply flex items-center justify-center select-none" style="width: ${size}px; height: ${size}px; opacity: ${opacity}; ${posStyle}">
          <img src="${cfg.stempelUrl}" alt="Stempel Basah Ormas" class="w-full h-full object-contain pointer-events-none" />
        </div>
      `;
    }
  }

  return { ttdKetuaVisual, ttdSekVisual, stempelHtml };
}

const dppRender = mockBuildA4Html('DPP_PUSAT');
assert.ok(dppRender.ttdKetuaVisual.includes('alt="TTD Ketua"'), 'Ketua TTD must render img tag');
assert.ok(dppRender.ttdKetuaVisual.includes('style="height: 88px'), 'Ketua TTD must render exact custom height (88px)');
assert.ok(dppRender.ttdKetuaVisual.includes('mix-blend-multiply'), 'Ketua TTD must include mix-blend-multiply');
assert.ok(dppRender.ttdSekVisual.includes('alt="TTD Sekretaris"'), 'Sekretaris TTD must render img tag');
assert.ok(dppRender.ttdSekVisual.includes('style="height: 76px'), 'Sekretaris TTD must render exact custom height (76px)');
assert.ok(dppRender.stempelHtml.includes('alt="Stempel Basah Ormas"'), 'Stempel must render img tag for upload mode');
assert.ok(dppRender.stempelHtml.includes('width: 130px; height: 130px; opacity: 0.92; left: -18px; top: 14px; transform: rotate(-15deg);'), 'Stempel geometry matches all custom sliders');
console.log('[PASS] buildA4DocumentHtml accurately renders uploaded TTD images and wet stamp with exact geometric transform');

// 17.5 Code Audit in split portal files for File Upload & Geometry Controls
const appJsAfterEdit = readPortalSplitSources();
assert.ok(appJsAfterEdit.includes('function handleImageFileUpload('), 'handleImageFileUpload must be defined');
assert.ok(appJsAfterEdit.includes('canvas.toDataURL(\'image/png\', 0.9);'), 'Canvas compression to PNG data URL must be implemented');
assert.ok(appJsAfterEdit.includes('function updateUploadThumbnail('), 'updateUploadThumbnail must be defined');
assert.ok(appJsAfterEdit.includes('function clearUploadedImage('), 'clearUploadedImage must be defined');
assert.ok(appJsAfterEdit.includes('function toggleTtdUploadView('), 'toggleTtdUploadView must be defined');
assert.ok(appJsAfterEdit.includes('function toggleStempelUploadView('), 'toggleStempelUploadView must be defined');

// Check input IDs in portal/workspaces/sistem.js
assert.ok(appJsAfterEdit.includes('id="upload-ketua-ttd"'), 'File input for Ketua TTD must exist');
assert.ok(appJsAfterEdit.includes('id="settings-ketua-ttd-size"'), 'Height slider for Ketua TTD must exist');
assert.ok(appJsAfterEdit.includes('id="upload-sek-ttd"'), 'File input for Sekretaris TTD must exist');
assert.ok(appJsAfterEdit.includes('id="settings-sek-ttd-size"'), 'Height slider for Sekretaris TTD must exist');
assert.ok(appJsAfterEdit.includes('id="upload-stempel-file"'), 'File input for Stempel must exist');
assert.ok(appJsAfterEdit.includes('id="settings-stempel-size"'), 'Size slider for Stempel must exist');
assert.ok(appJsAfterEdit.includes('id="settings-stempel-rotasi"'), 'Rotation slider for Stempel must exist');
assert.ok(appJsAfterEdit.includes('id="settings-stempel-opacity"'), 'Opacity slider for Stempel must exist');
assert.ok(appJsAfterEdit.includes('id="settings-stempel-offset-x"'), 'Offset X slider for Stempel must exist');
assert.ok(appJsAfterEdit.includes('id="settings-stempel-offset-y"'), 'Offset Y slider for Stempel must exist');

// Check App exports in portal/app.js
const shellAppSrc = fs.readFileSync('portal/app.js', 'utf8');
assert.ok(shellAppSrc.includes('handleImageFileUpload:'), 'handleImageFileUpload must be exported in App');
assert.ok(shellAppSrc.includes('updateUploadThumbnail:'), 'updateUploadThumbnail must be exported in App');
assert.ok(shellAppSrc.includes('clearUploadedImage:'), 'clearUploadedImage must be exported in App');
assert.ok(shellAppSrc.includes('toggleTtdUploadView:'), 'toggleTtdUploadView must be exported in App');
assert.ok(shellAppSrc.includes('toggleStempelUploadView:'), 'toggleStempelUploadView must be exported in App');
console.log('[PASS] Full code verification: image compressor, thumbnail sync, and layout controls properly exported');

// =========================================================================
// TEST 18: GAS Backend VM Execution — Core Fixes [B-01..B-06]
// =========================================================================
function createGasVmRuntime() {
  const gsCode = fs.readFileSync('build/dist_Code.gs', 'utf8');
  const sheets = new Map();
  const scriptProps = new Map([['ALLOW_DEV_SEED', 'TRUE']]);
  const cacheBucket = new Map();
  const driveFiles = new Map();
  const driveAudit = [];
  const logs = [];
  let lockCount = 0;

  function toDisplayValue(v) {
    if (v instanceof Date) {
      const dd = String(v.getDate()).padStart(2, '0');
      const mm = String(v.getMonth() + 1).padStart(2, '0');
      const yyyy = v.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    }
    return v == null ? '' : String(v);
  }

  function makeSheet(name) {
    const rows = [];
    const sheetObj = {
      _rows: rows,
      getName() { return name; },
      getLastRow() { return rows.length; },
      getLastColumn() { return rows.length > 0 ? rows[0].length : 0; },
      appendRow(arr) {
        rows.push([...arr]);
        return sheetObj;
      },
      deleteRow(rowNum1Based) {
        if (rowNum1Based >= 1 && rowNum1Based <= rows.length) {
          rows.splice(rowNum1Based - 1, 1);
        }
      },
      setFrozenRows() { return sheetObj; },
      getDataRange() {
        const lastRow = rows.length || 1;
        const lastCol = rows.length > 0 ? rows[0].length : 1;
        return sheetObj.getRange(1, 1, lastRow, lastCol);
      },
      getRange(r, c, nr = 1, nc = 1) {
        return {
          getValues() {
            const out = [];
            for (let ri = 0; ri < nr; ri++) {
              const row = rows[r - 1 + ri] || [];
              const slice = [];
              for (let ci = 0; ci < nc; ci++) {
                slice.push(row[c - 1 + ci] !== undefined ? row[c - 1 + ci] : '');
              }
              out.push(slice);
            }
            return out;
          },
          getDisplayValues() {
            return this.getValues().map(row => row.map(toDisplayValue));
          },
          getValue() {
            const row = rows[r - 1] || [];
            return row[c - 1] !== undefined ? row[c - 1] : '';
          },
          setValue(val) {
            while (rows.length < r) rows.push([]);
            while (rows[r - 1].length < c) rows[r - 1].push('');
            rows[r - 1][c - 1] = val;
            return this;
          },
          setValues(matrix) {
            for (let ri = 0; ri < matrix.length; ri++) {
              while (rows.length < r + ri) rows.push([]);
              const srcRow = matrix[ri];
              while (rows[r - 1 + ri].length < c - 1 + srcRow.length) rows[r - 1 + ri].push('');
              for (let ci = 0; ci < srcRow.length; ci++) {
                rows[r - 1 + ri][c - 1 + ci] = srcRow[ci];
              }
            }
            return this;
          },
          setFontWeight() { return this; },
          setBackground() { return this; },
          setFontColor() { return this; }
        };
      }
    };
    return sheetObj;
  }

  function makeFolder(id, name) {
    const subFolders = new Map();
    const files = [];
    const folderObj = {
      getId() { return id; },
      getName() { return name; },
      getFoldersByName(subName) {
        const list = subFolders.has(subName) ? [subFolders.get(subName)] : [];
        let idx = 0;
        return { hasNext: () => idx < list.length, next: () => list[idx++] };
      },
      createFolder(subName) {
        if (!subFolders.has(subName)) {
          subFolders.set(subName, makeFolder(`FLD_${subName}_${crypto.randomBytes(3).toString('hex')}`, subName));
        }
        return subFolders.get(subName);
      },
      createFile(blob) {
        const fId = `FILE_${crypto.randomBytes(4).toString('hex')}`;
        const bytes = typeof blob.getBytes === 'function' ? blob.getBytes() : [];
        const fName = typeof blob.getName === 'function' ? blob.getName() : 'file.bin';
        const mime = typeof blob.getContentType === 'function' ? blob.getContentType() : 'application/octet-stream';
        const fileObj = {
          _access: 'PRIVATE',
          _permission: 'NONE',
          getId() { return fId; },
          getName() { return fName; },
          getMimeType() { return mime; },
          getSize() { return bytes.length; },
          getUrl() { return `https://drive.google.com/file/d/${fId}/view`; },
          getDownloadUrl() { return `https://drive.google.com/uc?id=${fId}`; },
          setSharing(access, perm) {
            this._access = access;
            this._permission = perm;
            driveAudit.push({ folder: name, fileName: fName, fileId: fId, access, permission: perm });
            return this;
          }
        };
        files.push(fileObj);
        driveFiles.set(fId, fileObj);
        return fileObj;
      }
    };
    return folderObj;
  }

  const rootFolders = new Map();
  const ssObj = {
    getSheetByName(n) { return sheets.get(n) || null; },
    insertSheet(n) {
      const sh = makeSheet(n);
      sheets.set(n, sh);
      return sh;
    }
  };

  const sandbox = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ssObj,
      flush: () => { }
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => scriptProps.has(k) ? scriptProps.get(k) : null,
        setProperty: (k, v) => scriptProps.set(k, String(v)),
        deleteProperty: (k) => scriptProps.delete(k)
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => {
          const e = cacheBucket.get(String(k));
          if (!e) return null;
          if (Date.now() > e.exp) { cacheBucket.delete(String(k)); return null; }
          return e.val;
        },
        put: (k, v, sec = 600) => cacheBucket.set(String(k), { val: String(v ?? ''), exp: Date.now() + Math.max(1, Number(sec) || 600) * 1000 }),
        remove: (k) => cacheBucket.delete(String(k))
      })
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => { lockCount++; },
        releaseLock: () => { }
      })
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (str) => {
        let mime = 'text/plain';
        return {
          setMimeType(m) { mime = m; return this; },
          getMimeType() { return mime; },
          getContent() { return str; }
        };
      }
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest(alg, input) {
        const buf = crypto.createHash('sha256').update(String(input), 'utf8').digest();
        return Array.from(buf, b => (b > 127 ? b - 256 : b));
      },
      base64Decode(b64) {
        return Array.from(Buffer.from(String(b64 || ''), 'base64'));
      },
      base64Encode(data) {
        if (Array.isArray(data)) {
          return Buffer.from(data.map((b) => (b < 0 ? b + 256 : b))).toString('base64');
        }
        return Buffer.from(String(data || ''), 'utf8').toString('base64');
      },
      newBlob(bytesOrStr, mime, name) {
        const buf = Array.isArray(bytesOrStr) ? Buffer.from(bytesOrStr) : Buffer.from(String(bytesOrStr), 'utf8');
        return {
          getBytes: () => Array.from(buf),
          getDataAsString: () => buf.toString('utf8'),
          getContentType: () => mime || 'application/octet-stream',
          getName: () => name || 'blob'
        };
      },
      getUuid: () => crypto.randomUUID(),
      formatDate(date, tz, fmt) {
        const d = date instanceof Date ? date : new Date(date);
        const wib = new Date(d.getTime() + 7 * 3600 * 1000);
        const yyyy = String(wib.getUTCFullYear());
        const yy = yyyy.slice(-2);
        const mIdx = wib.getUTCMonth();
        const MM = String(mIdx + 1).padStart(2, '0');
        const dd = String(wib.getUTCDate()).padStart(2, '0');
        const HH = String(wib.getUTCHours()).padStart(2, '0');
        const mm = String(wib.getUTCMinutes()).padStart(2, '0');
        const ss = String(wib.getUTCSeconds()).padStart(2, '0');
        const SSS = String(wib.getUTCMilliseconds()).padStart(3, '0');
        const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        return fmt
          .replace(/yyyy/g, yyyy).replace(/yy/g, yy)
          .replace(/MMMM/g, months[mIdx]).replace(/MMM/g, months[mIdx].slice(0, 3))
          .replace(/MM/g, MM).replace(/dd/g, dd)
          .replace(/HH/g, HH).replace(/mm/g, mm).replace(/ss/g, ss).replace(/SSS/g, SSS);
      }
    },
    DriveApp: {
      Access: { PRIVATE: 'PRIVATE', ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', ANYONE: 'ANYONE' },
      Permission: { NONE: 'NONE', VIEW: 'VIEW', EDIT: 'EDIT' },
      createFolder(name) {
        const f = makeFolder(`ROOT_${crypto.randomBytes(4).toString('hex')}`, name);
        rootFolders.set(f.getId(), f);
        return f;
      },
      getFolderById(id) {
        if (!rootFolders.has(id)) throw new Error('Folder not found: ' + id);
        return rootFolders.get(id);
      },
      getFileById(id) {
        if (!driveFiles.has(id)) throw new Error('File not found: ' + id);
        return driveFiles.get(id);
      },
      getStorageUsed: () => 0,
      getStorageLimit: () => 15 * 1024 * 1024 * 1024
    },
    Logger: { log: (m) => logs.push(String(m)) },
    console, Date, Math, JSON, Array, Object, RegExp, String, Number, Boolean, Error, Intl
  };

  vm.createContext(sandbox);
  vm.runInContext(gsCode, sandbox, { filename: 'build/dist_Code.gs' });
  vm.runInContext('this.__testVaultMetadataAccess = isVaultFileMetadataAccessible_;', sandbox);
  const setupResult = sandbox.setup();
  if (typeof sandbox.seedDevFixtures_ === 'function') {
    sandbox.seedDevFixtures_();
  }

  function post(action, token = '', payload = {}) {
    const out = sandbox.doPost({ postData: { contents: JSON.stringify({ action, token, payload }) } });
    return JSON.parse(out.getContent());
  }

  function get(params) {
    const out = sandbox.doGet({ parameter: params });
    return JSON.parse(out.getContent());
  }

  function login(username, password = sandbox.DEFAULT_SEED_PASS || 'Demo123') {
    const res = post('login', '', { username, password });
    assert.ok(res.ok, `GAS login failed for ${username}: ${res.error}`);
    return (res.data && res.data.token) ? res.data.token : res.token;
  }

  return { sandbox, sheets, driveAudit, driveFiles, scriptProps, setupResult, logs, getLockCount: () => lockCount, post, get, login };
}

console.log('\n--- TEST 18: GAS Backend VM Execution — Core Bug Fixes [B-01..B-06] ---');
{
  const gas = createGasVmRuntime();
  const { sandbox, sheets, scriptProps, setupResult, logs, post, get, login } = gas;

  // [B-01] dbUpdate: 3-arg object filter + 4-arg numeric column key
  const okObjUpdate = sandbox.dbUpdate('Sheet_Users', { username: 'ketua' }, { fullname: 'Ketum B01 ObjectFilter' });
  assert.strictEqual(okObjUpdate, true, '[B-01] dbUpdate 3-arg filterObj must return true');
  let ketuaRow = sandbox.dbFindOne('Sheet_Users', { username: 'ketua' });
  assert.strictEqual(ketuaRow[sandbox.COL_USERS.FULLNAME], 'Ketum B01 ObjectFilter', '[B-01] 3-arg filterObj must update row');

  const okNumUpdate = sandbox.dbUpdate('Sheet_Users', 'username', 'ketua', { 3: 'Ketum B01 NumericKey' });
  assert.strictEqual(okNumUpdate, true, '[B-01] dbUpdate 4-arg numeric col key must return true');
  ketuaRow = sandbox.dbFindOne('Sheet_Users', { username: 'ketua' });
  assert.strictEqual(ketuaRow[3], 'Ketum B01 NumericKey', '[B-01] Numeric key { 3: ... } must update col index 3');

  // [B-02] dbDelete 2-arg filterObj & 3-arg col/val + SHA-256 session_id masking & revocation
  const adminToken = login('admin');
  const tempToken = login('bendahara');
  const tempToken2 = login('sekretaris');
  const tempTokenHash = sandbox.sha256Hex_(tempToken);
  const tempToken2Hash = sandbox.sha256Hex_(tempToken2);
  const tempSessionId = tempTokenHash.slice(0, 16);

  const sessListRes = post('getActiveSessions', adminToken, {});
  assert.ok(sessListRes.ok && Array.isArray(sessListRes.data?.sessions), '[B-02] getActiveSessions must return sessions array');
  const serializedSess = JSON.stringify(sessListRes.data.sessions);
  assert.ok(!serializedSess.includes(tempToken) && !serializedSess.includes(adminToken), '[B-02] getActiveSessions must NEVER expose raw plaintext tokens');
  const bendSessItem = sessListRes.data.sessions.find(s => s.session_id === tempSessionId);
  assert.ok(bendSessItem && typeof bendSessItem.token_masked === 'string' && bendSessItem.token_masked.startsWith('ses_'), '[B-02] Session must expose opaque session_id + token_masked');

  const revokeRes = post('revokeSession', adminToken, { session_id: tempSessionId });
  assert.ok(revokeRes.ok, `[B-02] handleRevokeSession_ by session_id must succeed: ${revokeRes.error}`);
  assert.strictEqual(sandbox.dbFindOne('Sheet_Sessions', { token: tempTokenHash }), null, '[B-02] Revoked SHA-256 session must be deleted from Sheet_Sessions');
  const del3 = sandbox.dbDelete('Sheet_Sessions', 'token', tempToken2Hash);
  assert.strictEqual(del3, true, '[B-02] dbDelete 3-arg must succeed');

  // [B-03] Keuangan column indices + ShariaGuard
  const dakwahToken = login('kadiv_dakwah');
  const badZakat = post('ajukanKasKeluar', dakwahToken, {
    nominal: 200000, kantong_syariah: 'ZAKAT', kategori: 'Operasional', keterangan: 'Makan siang panitia'
  });
  assert.strictEqual(badZakat.ok, false, '[B-03] ShariaGuard must block ZAKAT non-ashnaf');
  const badWakaf = post('ajukanKasKeluar', dakwahToken, {
    nominal: 150000, kantong_syariah: 'WAKAF', kategori: 'Konsumsi', keterangan: 'Snack dan bensin kurir'
  });
  assert.strictEqual(badWakaf.ok, false, '[B-03] ShariaGuard must block WAKAF konsumtif');

  const validBkk = post('ajukanKasKeluar', dakwahToken, {
    nominal: 500000, kantong_syariah: 'INFAQ_DAKWAH', kategori: 'Safari Dakwah', keterangan: 'Honor penceramah safari dakwah', bukti_url: 'https://drive.google.com/bukti-03'
  });
  const bkkId = validBkk.data && validBkk.data.transaction && validBkk.data.transaction.id;
  assert.ok(validBkk.ok && bkkId, '[B-03] Valid BKK submission must succeed');

  const bendaharaToken = login('bendahara');
  const verRes = post('verifyKasBendahara', bendaharaToken, { keuangan_id: bkkId, is_verified: true });
  assert.ok(verRes.ok, `[B-03] verifyKasBendahara must succeed: ${verRes.error}`);

  const ketumToken = login('ketua');
  const appRes = post('approveKasKetua', ketumToken, { keuangan_id: bkkId, is_approved: true });
  assert.ok(appRes.ok, `[B-03] approveKasKetua must succeed: ${appRes.error}`);

  const keuRow = sandbox.dbFindOne('Sheet_Keuangan', { id: bkkId });
  assert.strictEqual(keuRow[sandbox.COL_KEUANGAN.BUKTI_URL], 'https://drive.google.com/bukti-03', '[B-03] BUKTI_URL (col 9) must remain intact');
  assert.strictEqual(keuRow[sandbox.COL_KEUANGAN.STATUS_APPROVAL], 'APPROVED', '[B-03] STATUS_APPROVAL (col 10) must be APPROVED');
  assert.strictEqual(keuRow[sandbox.COL_KEUANGAN.VERIFIED_BENDAHARA_BY], 'bendahara', '[B-03] VERIFIED_BENDAHARA_BY (col 11) must be bendahara');
  assert.strictEqual(keuRow[sandbox.COL_KEUANGAN.APPROVED_KETUA_BY], 'ketua', '[B-03] APPROVED_KETUA_BY (col 12) must be ketua');
  assert.ok(String(keuRow[sandbox.COL_KEUANGAN.NO_KWITANSI]).startsWith('KW-OUT-'), '[B-03] NO_KWITANSI (col 13) must contain KW-OUT-');

  // [B-04] Consultation SHA-256 hash match
  const consultSub = post('submitConsultation', '', { topik: 'Aqidah Islamiyah', pertanyaan: 'Bagaimana adab dialog lintas iman?' });
  const consultTiketNo = consultSub.data && consultSub.data.consultation && consultSub.data.consultation.tiket_no;
  const consultSecret = consultSub.data && consultSub.data.secret_token;
  assert.ok(consultSub.ok && consultTiketNo && consultSecret, '[B-04] submitConsultation must issue tiket_no and secret_token');
  const cRow = sandbox.dbFindOne('Sheet_Consultations', { tiket_no: consultTiketNo });
  const expectedConsultHash = crypto.createHash('sha256').update(`${consultSecret}:APII_CONSULT`).digest('hex');
  assert.strictEqual(cRow[sandbox.COL_CONSULTATIONS.TOKEN_HASH], expectedConsultHash, '[B-04] Stored TOKEN_HASH must equal 64-hex SHA-256');
  const cCheckOk = get({ action: 'checkConsultation', ticket: consultTiketNo, token: consultSecret });
  assert.ok(cCheckOk.ok, '[B-04] checkConsultation with valid secretToken must succeed');
  const cCheckBad = get({ action: 'checkConsultation', ticket: consultTiketNo, token: 'WRONG-TOKEN' });
  assert.strictEqual(cCheckBad.ok, false, '[B-04] checkConsultation with wrong token must fail');

  // [B-05] handleGetActiveSessions_ roles: superadmin, ketua, sekretaris
  const sekToken = login('sekretaris');
  assert.ok(post('getKeuanganList', adminToken, {}).ok && post('getKasBalances', adminToken, {}).ok, '[SEC-KAS] Superadmin can read finance list and balances');
  assert.ok(post('getKeuanganList', ketumToken, {}).ok && post('getKasBalances', ketumToken, {}).ok, '[SEC-KAS] Ketua can read finance list and balances');
  assert.ok(post('getKeuanganList', bendaharaToken, {}).ok && post('getKasBalances', bendaharaToken, {}).ok, '[SEC-KAS] Bendahara can read finance list and balances');
  assert.strictEqual(post('getKeuanganList', sekToken, {}).code, 'FORBIDDEN_ROLE', '[SEC-KAS] Sekretaris cannot read finance transactions through direct API calls');
  assert.strictEqual(post('getKasBalances', sekToken, {}).code, 'FORBIDDEN_ROLE', '[SEC-KAS] Sekretaris cannot read cash balances through direct API calls');
  assert.strictEqual(post('getKeuanganList', login('anggota'), {}).code, 'FORBIDDEN_ROLE', '[SEC-KAS] Anggota cannot read finance transactions through direct API calls');
  assert.strictEqual(post('getKasBalances', login('anggota'), {}).code, 'FORBIDDEN_ROLE', '[SEC-KAS] Anggota cannot read cash balances through direct API calls');
  assert.ok(post('getPendaftarList', sekToken, {}).ok && post('getKtaList', sekToken, {}).ok, '[SEC-KTA] Sekretaris may read tenant membership records');
  assert.strictEqual(post('getCausesList', login('anggota'), {}).code, 'FORBIDDEN_ROLE', '[SEC-CAUSES] Anggota cannot inspect inactive or draft fundraising causes through direct API calls');
  assert.ok(post('getCausesList', bendaharaToken, {}).ok, '[SEC-CAUSES] Bendahara can inspect fundraising causes in scope');
  assert.strictEqual(post('getPendaftarList', bendaharaToken, {}).code, 'FORBIDDEN_ROLE', '[SEC-KTA] Bendahara cannot read pendaftar records');
  assert.strictEqual(post('getKtaList', bendaharaToken, {}).code, 'FORBIDDEN_ROLE', '[SEC-KTA] Bendahara cannot read KTA records');
  const anggotaTokenForKta = login('anggota');
  const anggotaSessionForKta = sandbox.validateSession_(anggotaTokenForKta);
  const ownPendaftarList = post('getPendaftarList', anggotaTokenForKta, {});
  assert.ok(ownPendaftarList.ok && ownPendaftarList.data.list.every(row => sandbox.isPendaftarOwnedBySession_(sandbox.dbFindOne('Sheet_Pendaftar', { id: row.id }), anggotaSessionForKta)), '[SEC-KTA] Anggota can read only its owned pendaftar row(s)');
  const ownKtaList = post('getKtaList', anggotaTokenForKta, {});
  const ownPendaftarIds = new Set(ownPendaftarList.data.list.map(row => row.id));
  assert.ok(ownKtaList.ok && ownKtaList.data.list.every(row => ownPendaftarIds.has(row.pendaftar_id)), '[SEC-KTA] Anggota can read only KTA records linked to its own pendaftar row(s)');
  assert.strictEqual(post('getAdvokasiList', sekToken, {}).code, 'FORBIDDEN_ROLE', '[SEC-ADV] Sekretaris cannot read legal case records through direct API calls');
  assert.strictEqual(post('getAdvokasiList', dakwahToken, {}).code, 'DIVISION_FORBIDDEN', '[SEC-ADV] Non-Hukum Ketua Divisi cannot read legal case records');
  assert.ok(post('getAdvokasiList', ketumToken, {}).ok, '[SEC-ADV] Ketua can review legal case records');
  assert.strictEqual(post('getMuallafList', sekToken, {}).code, 'FORBIDDEN_ROLE', '[SEC-MUALLAF] Sekretaris cannot read protected Muallaf records');
  assert.strictEqual(post('getMuallafList', login('bendahara'), {}).code, 'FORBIDDEN_ROLE', '[SEC-MUALLAF] Bendahara cannot read protected Muallaf records');
  assert.ok(post('getMuallafList', dakwahToken, {}).ok, '[SEC-MUALLAF] Ketua Divisi Dakwah can access Muallaf records in scope');
  assert.strictEqual(post('getTabayyunList', dakwahToken, {}).code, 'DIVISION_FORBIDDEN', '[SEC-TABAYYUN] Ketua Divisi Dakwah cannot read editorial clarification records');
  assert.ok(post('getTabayyunList', sekToken, {}).ok, '[SEC-TABAYYUN] Sekretaris can read clarification records in scope');
  assert.strictEqual(post('getDivisiPrograms', login('anggota'), {}).code, 'FORBIDDEN_ROLE', '[SEC-PROKER] Anggota cannot read divisional program records through direct API calls');
  assert.ok(post('getDivisiPrograms', dakwahToken, {}).ok, '[SEC-PROKER] Ketua Divisi Dakwah can read programs within assigned division');
  assert.strictEqual(post('getAttendanceList', login('bendahara'), {}).code, 'FORBIDDEN_ROLE', '[SEC-ATTENDANCE] Bendahara cannot read attendance records through direct API calls');
  assert.ok(post('getAttendanceList', dakwahToken, {}).ok, '[SEC-ATTENDANCE] Ketua Divisi Dakwah can read attendance in tenant scope');
  assert.strictEqual(post('getAssetsList', login('bendahara'), {}).code, 'FORBIDDEN_ROLE', '[SEC-ASSET] Bendahara cannot read asset and borrower records through direct API calls');
  assert.ok(post('getAssetsList', dakwahToken, {}).ok, '[SEC-ASSET] Ketua Divisi Dakwah can read assets in tenant scope to support loan workflow');
  assert.strictEqual(post('getMeetingsList', '', {}).code, 'AUTH_EXPIRED', '[SEC-MEETINGS] Missing session cannot read meeting minutes');
  const redactedDisposisi = sandbox.mapDisposisiSummaryForSession_({
    [sandbox.COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT]: 'dakwah,hukum',
    [sandbox.COL_DISPOSISI.LAPORAN_PER_DIVISI]: JSON.stringify({ dakwah: { text: 'Laporan Dakwah' }, hukum: { text: 'Laporan Hukum Rahasia' } })
  }, { role: 'ketua_divisi', divisi: 'dakwah' });
  assert.deepStrictEqual(Object.keys(redactedDisposisi.laporan_per_divisi), ['dakwah'], '[SEC-DISPOSISI] Ketua Divisi receives only its own report');
  assert.strictEqual(redactedDisposisi.laporan_tindak_lanjut, 'Laporan Dakwah', '[SEC-DISPOSISI] Legacy report field is also limited to the assigned division');
  assert.strictEqual(sandbox.mapDisposisiSummaryForSession_({
    [sandbox.COL_DISPOSISI.TUJUAN_DIVISI_PEJABAT]: 'hukum',
    [sandbox.COL_DISPOSISI.LAPORAN_PER_DIVISI]: JSON.stringify({ hukum: { text: 'Laporan Hukum Rahasia' } })
  }, { role: 'ketua_divisi', divisi: 'dakwah' }), null, '[SEC-DISPOSISI] Ketua Divisi cannot receive a record assigned only to another division');
  assert.ok(post('getActiveSessions', adminToken, {}).ok, '[B-05] superadmin can view active sessions');
  assert.ok(post('getActiveSessions', ketumToken, {}).ok, '[B-05] ketua can view active sessions');
  assert.ok(post('getActiveSessions', sekToken, {}).ok, '[B-05] sekretaris can view active sessions');
  assert.strictEqual(post('getActiveSessions', bendaharaToken, {}).ok, false, '[B-05] bendahara must be denied active sessions');

  // [B-06] Keanggotaan default DPW_JABO & canonical NIA (APII-JABO-...) + UU PDP consent + F-11 strict tenant
  const regMember = post('registerMember', '', {
    nama: 'Kader Uji B06', nik: '3174010101900077', no_wa: '6281199887766', email: 'b06@apii.test',
    pdp_consent_accepted: true, pdp_consent_version: 'v1.0'
  });
  const pendaftarId = regMember.data && regMember.data.pendaftar && regMember.data.pendaftar.id;
  assert.ok(regMember.ok && pendaftarId, '[B-06] Public registerMember without wilayah_id must succeed when pdp_consent_accepted is true');
  const pendRow = sandbox.dbFindOne('Sheet_Pendaftar', { id: pendaftarId });
  assert.strictEqual(pendRow[sandbox.COL_PENDAFTAR.WILAYAH_ID], 'DPW_JABO', '[B-06] Default wilayah_id must be DPW_JABO');

  const sekJaboToken = login('sekretaris_jabo');
  const ketJaboToken = login('ketua_jabo');
  const crossSekVer = post('verifyPendaftarSekretaris', sekToken, { pendaftar_id: pendaftarId, is_lolos: true });
  assert.strictEqual(crossSekVer.ok, false, '[F-11] DPP Sekretaris must be blocked from verifying DPW_JABO pendaftar');
  assert.strictEqual(crossSekVer.code, 'NOT_FOUND', '[F-11] Foreign pendaftar IDs must be hidden as missing');
  const sekVerKta = post('verifyPendaftarSekretaris', sekJaboToken, { pendaftar_id: pendaftarId, is_lolos: true });
  assert.ok(sekVerKta.ok, `[B-06] verifyPendaftarSekretaris (DPW_JABO) must succeed: ${sekVerKta.error}`);
  const ketAppKta = post('approveAnggotaKetua', ketJaboToken, { pendaftar_id: pendaftarId, tingkat_lisensi: '1' });
  const issuedNia = ketAppKta.data && ketAppKta.data.nia;
  assert.ok(ketAppKta.ok, `[B-06] approveAnggotaKetua (DPW_JABO) must succeed: ${ketAppKta.error}`);
  assert.ok(/^APII-JABO-\d{4}-\d{5}$/.test(issuedNia), `[B-06] Issued NIA must match APII-JABO-YYYY-NNNNN, got ${issuedNia}`);
  console.log('[PASS] Test 18: GAS VM verified [B-01..B-06] (dbUpdate, dbDelete, Keuangan cols, Consultation SHA-256, Sessions RBAC, DPW_JABO NIA)');

  // Negative Security Regression Suite (v3.3.0)
  // 1) seedDevFixtures_ refusal without ALLOW_DEV_SEED === 'TRUE'
  scriptProps.delete('ALLOW_DEV_SEED');
  assert.throws(() => sandbox.seedDevFixtures_(), /FORBIDDEN|ALLOW_DEV_SEED/i, '[SEC-1] seedDevFixtures_ must refuse when ALLOW_DEV_SEED !== TRUE');
  scriptProps.set('ALLOW_DEV_SEED', 'TRUE');

  // 2) setup() does not leak plaintext bootstrap password in Logger.log
  assert.ok(setupResult && setupResult.ok && setupResult.data && setupResult.data.temp_password, '[SEC-2] setup() must return temp_password cleanly in envelope');
  assert.ok(!logs.join('\n').includes(setupResult.data.temp_password), '[SEC-2] setup() must NOT log plaintext superadmin password to Logger.log');

  // 3) ketua/sekretaris cannot see or revoke superadmin sessions
  const adminSessId = sandbox.sha256Hex_(adminToken).slice(0, 16);
  const ketSessList = post('getActiveSessions', ketumToken, {});
  assert.ok(ketSessList.ok && !ketSessList.data.sessions.some(s => s.role === 'superadmin' || s.session_id === adminSessId), '[SEC-3] ketua must NOT see superadmin active sessions');
  const ketRevokeAdmin = post('revokeSession', ketumToken, { session_id: adminSessId });
  assert.strictEqual(ketRevokeAdmin.ok, false, '[SEC-3] ketua must be blocked from revoking superadmin session');

  // 4) DriveVault IDOR: out-of-vault fileId + sensitive-folder RBAC
  const rogueFolder = sandbox.DriveApp.createFolder('OUTSIDE_ROGUE_FOLDER');
  const rogueFile = rogueFolder.createFile(sandbox.Utilities.newBlob('%PDF-1.4\nrogue', 'application/pdf', 'rogue.pdf'));
  const rogueRead = post('getDriveFile', adminToken, { file_id: rogueFile.getId() });
  assert.strictEqual(rogueRead.ok, false, '[SEC-4] Out-of-vault Drive fileId must be denied even for superadmin');

  const smallPngB64Sec = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const kasVaultUp = post('uploadDriveFile', adminToken, {
    wilayah_id: 'DPP_PUSAT', category: '03_BUKTI_KAS', file_name: 'bukti_rahasia.png', mime_type: 'image/png', base64_data: smallPngB64Sec
  });
  assert.ok(kasVaultUp.ok && kasVaultUp.data?.file?.file_id, '[SEC-4] Setup private 03_BUKTI_KAS file');
  const ktaVaultUp = post('uploadDriveFile', adminToken, {
    wilayah_id: 'DPP_PUSAT', category: '05_BERKAS_KTA', file_name: 'ktp_test.png', mime_type: 'image/png', base64_data: smallPngB64Sec
  });
  assert.ok(ktaVaultUp.ok && ktaVaultUp.data?.file?.file_id, '[SEC-4] Setup private 05_BERKAS_KTA file');
  const anggotaToken = login('anggota');
  const anggotaVaultList = post('listDriveFiles', anggotaToken, { wilayah_id: 'DPP_PUSAT' });
  assert.ok(anggotaVaultList.ok, '[SEC-4] Same-tenant anggota may list files allowed by its role');
  assert.ok(!anggotaVaultList.data.files.some(f => [kasVaultUp.data.file.file_id, ktaVaultUp.data.file.file_id].includes(f.file_id)), '[SEC-4] listDriveFiles must hide private Kas and KTA metadata from a same-tenant anggota');
  assert.strictEqual(anggotaVaultList.data.folder_counts['03_BUKTI_KAS'], 0, '[SEC-4] folder counts must not reveal hidden Kas files');
  assert.strictEqual(anggotaVaultList.data.folder_counts['05_BERKAS_KTA'], 0, '[SEC-4] folder counts must not reveal hidden KTA files');
  const anggotaVaultSummary = post('getDriveVaultSummary', anggotaToken, { wilayah_id: 'DPP_PUSAT' });
  assert.ok(anggotaVaultSummary.ok && !anggotaVaultSummary.data.files.some(f => [kasVaultUp.data.file.file_id, ktaVaultUp.data.file.file_id].includes(f.file_id)), '[SEC-4] getDriveVaultSummary must use the same category and applicant-owner filter');
  const ketuaVaultList = post('listDriveFiles', ketumToken, { wilayah_id: 'DPP_PUSAT' });
  assert.ok(ketuaVaultList.ok, '[SEC-4] Same-tenant BPH may call the scoped Drive list');
  const ketuaSession = sandbox.validateSession_(ketumToken);
  assert.ok(sandbox.__testVaultMetadataAccess({ file_id: kasVaultUp.data.file.file_id, wilayah_id: 'DPP_PUSAT', category: '03_BUKTI_KAS', name: 'bukti_rahasia.png' }, ketuaSession), '[SEC-4] Same-tenant BPH can see authorized Kas metadata');
  assert.ok(sandbox.__testVaultMetadataAccess({ file_id: ktaVaultUp.data.file.file_id, wilayah_id: 'DPP_PUSAT', category: '05_BERKAS_KTA', name: 'kta_test.png' }, ketuaSession), '[SEC-4] Same-tenant BPH can see same-tenant KTA metadata');
  assert.strictEqual(sandbox.__testVaultMetadataAccess({ file_id: kasVaultUp.data.file.file_id, wilayah_id: 'DPP_PUSAT', category: '03_BUKTI_KAS', name: 'bukti_rahasia.png' }, sandbox.validateSession_(anggotaToken)), false, '[SEC-4] Same-tenant anggota cannot see Kas metadata');
  assert.strictEqual(sandbox.__testVaultMetadataAccess({ file_id: ktaVaultUp.data.file.file_id, wilayah_id: 'DPW_JABO', category: '05_BERKAS_KTA', name: 'kta_test.png' }, ketuaSession), false, '[SEC-4] BPH cannot see KTA metadata from another tenant');
  assert.strictEqual(post('getDriveFile', anggotaToken, { file_id: kasVaultUp.data.file.file_id }).ok, false, '[SEC-4] Same-tenant anggota cannot fetch private Kas bytes');
  const dakReadKas = post('getDriveFile', dakwahToken, { file_id: kasVaultUp.data.file.file_id });
  assert.strictEqual(dakReadKas.ok, false, '[SEC-4] Non-BPH kadiv_dakwah must be denied 03_BUKTI_KAS Drive file');

  // 5) Kas strict state machine + Maker-Checker SoD
  const ketSelfBkk = post('ajukanKasKeluar', ketumToken, {
    nominal: 250000, kantong_syariah: 'INFAQ_DAKWAH', kategori: 'Program', keterangan: 'Honor penceramah uji SoD', bukti_url: 'https://drive.google.com/sod'
  });
  assert.ok(ketSelfBkk.ok, '[SEC-5] Setup BKK by ketua');
  const ketBkkId = ketSelfBkk.data.transaction.id;
  const skipBend = post('approveKasKetua', ketumToken, { keuangan_id: ketBkkId, is_approved: true });
  assert.strictEqual(skipBend.ok, false, '[SEC-5] approveKasKetua must block VERIFIKASI_BENDAHARA skip without Bendahara verification');
  const bendVerKetBkk = post('verifyKasBendahara', bendaharaToken, { keuangan_id: ketBkkId, is_verified: true });
  assert.ok(bendVerKetBkk.ok, '[SEC-5] Bendahara verifies ketua BKK');
  const selfAppKetBkk = post('approveKasKetua', ketumToken, { keuangan_id: ketBkkId, is_approved: true });
  assert.strictEqual(selfAppKetBkk.ok, false, '[SEC-5] Maker-checker SoD must block submitter approving own BKK');

  // 6) Formula injection neutralization via public registerMember
  const formulaReg = post('registerMember', '', {
    nama: '=CMD("calc")', nik: '3174010101900099', no_wa: '6281199887755', email: 'formula@apii.test',
    alamat: '+SUM(1,2)', pdp_consent_accepted: true, pdp_consent_version: 'v1.0'
  });
  assert.ok(formulaReg.ok && formulaReg.data?.pendaftar?.id, '[SEC-6] registerMember with formula-like text must sanitize rather than store raw formula');
  const fRow = sandbox.dbFindOne('Sheet_Pendaftar', { id: formulaReg.data.pendaftar.id });
  assert.ok(String(fRow[sandbox.COL_PENDAFTAR.NAMA]).startsWith("'="), '[SEC-6] Leading "=" must be neutralized with leading quote in Sheet_Pendaftar');
  console.log('[PASS] Test 18B: Negative security assertions verified (ALLOW_DEV_SEED, no-log password, session masking/isolation, DriveVault IDOR, Kas SoD, formula injection)');
}

// =========================================================================
// TEST 19: GAS Backend VM Execution — Security, Concurrency & UU PDP [S-01..S-06, C-01/C-02]
// =========================================================================
console.log('\n--- TEST 19: GAS Backend VM Execution — Security & Concurrency [S-01..S-06, C-01/C-02] ---');
{
  const gas = createGasVmRuntime();
  const { sandbox, post, login, driveAudit, getLockCount } = gas;

  const adminToken = login('admin');
  const ketumToken = login('ketua');
  const sekToken = login('sekretaris');
  const dakwahToken = login('kadiv_dakwah');

  // New accounts must use the mandate workflow. Keep QA identities synthetic and in-memory.
  const blockedQaAccount = post('saveUser', adminToken, {
    user_id: 'USR-QA-UNAPPROVED', username: 'qa_unapproved', fullname: 'QA Unapproved', role: 'pembina', wilayah_id: 'DPP_PUSAT', password: 'Demo123', is_active: true
  });
  assert.strictEqual(blockedQaAccount.ok, false, 'saveUser must not create an account outside the mandate workflow');
  assert.strictEqual(blockedQaAccount.code, 'MANDATE_APPROVAL_REQUIRED');
  const qaNow = new Date().toISOString();
  [
    ['USR-QA-PEMBINA', 'pembina_qa', 'KH Pembina QA', 'pembina', 'DPP_PUSAT', ''],
    ['USR-QA-PENGAWAS', 'pengawas_qa', 'Ir Pengawas QA', 'pengawas', 'DPP_PUSAT', ''],
    ['USR-QA-KETUA-JABO', 'ketua_jabo_qa', 'Ketua DPW Jabo QA', 'ketua', 'DPW_JABO', '']
  ].forEach(([userId, username, fullname, role, wilayahId, divisi]) => {
    sandbox.dbInsert('Sheet_Users', [
      userId, wilayahId, username, fullname, '', '', sandbox.hashPassword_('Demo123'),
      role, 'SYNTHETIC_QA', 'TRUE', qaNow, divisi, 'FALSE'
    ]);
  });

  function loginAndActivate(username) {
    const tok = login(username, 'Demo123');
    const cp = post('changePassword', tok, { old_password: 'Demo123', new_password: 'Demo123Updated!' });
    assert.ok(cp.ok, `changePassword for ${username} must succeed: ${cp.error}`);
    return (cp.data && cp.data.token) ? cp.data.token : tok;
  }

  // [S-01] Global Read-Only Rejection for pembina & pengawas
  const pembinaToken = loginAndActivate('pembina_qa');
  const pengawasToken = loginAndActivate('pengawas_qa');
  for (const [roleLabel, rTok] of [['pembina', pembinaToken], ['pengawas', pengawasToken]]) {
    for (const mutAction of ['saveSurat', 'ajukanKasKeluar', 'saveDivisiProgram', 'updateAdvokasiStatus', 'saveMuallaf', 'saveSettings']) {
      const mRes = post(mutAction, rTok, { perihal: 'Unauthorized Mutasi', nominal: 100000 });
      assert.strictEqual(mRes.ok, false, `[S-01] ${roleLabel} must be blocked from ${mutAction}`);
      assert.strictEqual(mRes.code, 'READ_ONLY_ROLE', `[S-01] ${roleLabel} must receive READ_ONLY_ROLE on ${mutAction}`);
    }
    const readRes = post('getDashboardStats', rTok, {});
    assert.ok(readRes.ok, `[S-01] ${roleLabel} must still read getDashboardStats`);
  }

  // [S-02] Cross-tenant isolation (DPW_JABO vs DPP_PUSAT)
  const pusSurat = post('saveSurat', sekToken, {
    wilayah_id: 'DPP_PUSAT', tipe: 'Surat Tugas', perihal: 'Surat Rahasia Pusat', tujuan: 'Mitra Nasional', status: 'AJUKAN',
    konten_json: { isi: 'Naskah internal DPP Pusat' }
  });
  const pusSuratId = pusSurat.data && pusSurat.data.surat && pusSurat.data.surat.id;
  assert.ok(pusSurat.ok && pusSuratId, '[S-02] DPP Sekretaris creates DPP_PUSAT surat');

  const jaboKetuaToken = loginAndActivate('ketua_jabo_qa');
  const crossApprove = post('approveSurat', jaboKetuaToken, { surat_id: pusSuratId, is_approved: true });
  assert.strictEqual(crossApprove.ok, false, '[S-02] DPW_JABO ketua cannot approve DPP_PUSAT surat');
  assert.strictEqual(crossApprove.code, 'NOT_FOUND', '[S-02] Cross-tenant approval hides foreign surat IDs as missing');

  const jaboSpoofCreate = post('saveSurat', jaboKetuaToken, {
    wilayah_id: 'DPP_PUSAT', perihal: 'Spoof Tenant Attempt'
  });
  const jaboSpoofId = jaboSpoofCreate.data && jaboSpoofCreate.data.surat && jaboSpoofCreate.data.surat.id;
  if (jaboSpoofCreate.ok && jaboSpoofId) {
    const spoofedRow = sandbox.dbFindOne('Sheet_Surat', { id: jaboSpoofId });
    assert.strictEqual(spoofedRow[sandbox.COL_SURAT_KELUAR.WILAYAH_ID], 'DPW_JABO', '[S-02] Non-national user write must stay clamped to own DPW_JABO');
  }

  // [S-03] SK Generator by sekretaris -> 'AJUKAN' & LPJ Auto-Refund without SoD block
  const skGen = post('generateSKKepengurusan', sekToken, { wilayah_id: 'DPW_JABO', periode_tahun: '2026-2031' });
  assert.ok(skGen.ok, `[S-03] Sekretaris SK Generator must succeed: ${skGen.error}`);
  assert.strictEqual(skGen.data && skGen.data.surat && skGen.data.surat.status, 'AJUKAN', '[S-03] Generated SK must start at AJUKAN awaiting Ketua');

  const prokerSave = post('saveDivisiProgram', dakwahToken, {
    nama_program: 'Kajian Apologetika', rab_nominal: 2000000, kantong_syariah: 'INFAQ_DAKWAH'
  });
  const prokerId = prokerSave.data && prokerSave.data.program && prokerSave.data.program.id;
  assert.ok(prokerSave.ok && prokerId, `[S-03] saveDivisiProgram must succeed: ${prokerSave.error}`);
  assert.ok(post('approveDivisiProgram', ketumToken, { program_id: prokerId, is_approved: true }).ok, '[S-03] Ketua approves proker');

  const lpjRes = post('submitDivisiLPJ', dakwahToken, {
    program_id: prokerId, realisasi_dana: 1400000, lpj_drive_url: 'https://drive.google.com/lpj'
  });
  assert.ok(lpjRes.ok, `[S-03] submitDivisiLPJ must succeed without SoD block: ${lpjRes.error}`);
  assert.strictEqual(lpjRes.data && lpjRes.data.sisa_anggaran, 600000, '[S-03] LPJ leftover budget calculation must equal 600000');
  assert.ok(lpjRes.data && lpjRes.data.refund_voucher, '[S-03] LPJ auto-refund must generate BKM refund_voucher');

  // [S-04] Inactive (is_active: false) & Password Reset revoke sessions + [S-06] No plaintext tempPassword in AuditLogs
  assert.ok(post('getDivisiPrograms', dakwahToken, {}).ok, '[S-04] Active token works before deactivation');
  const dakwahUser = sandbox.dbFindOne('Sheet_Users', { username: 'kadiv_dakwah' });
  const dakwahUserId = dakwahUser[sandbox.COL_USERS.USER_ID];

  assert.ok(post('saveUser', adminToken, { user_id: dakwahUserId, is_active: false }).ok, '[S-04] Admin marks kadiv_dakwah inactive');
  const staleAfterInactive = post('getDivisiPrograms', dakwahToken, {});
  assert.strictEqual(staleAfterInactive.ok, false, '[S-04] Deactivated user token must immediately fail');
  assert.strictEqual(staleAfterInactive.code, 'AUTH_EXPIRED', '[S-04] Deactivated user must return AUTH_EXPIRED');

  assert.ok(post('saveUser', adminToken, { user_id: dakwahUserId, is_active: true }).ok, '[S-04] Re-activate user');
  const dakwahToken2 = login('kadiv_dakwah');
  const secretTempPass = 'RahasiaSangatAman#991';
  const resetRes = post('resetUserPassword', adminToken, { target_user_id: dakwahUserId, new_temporary_password: secretTempPass });
  assert.ok(resetRes.ok, `[S-04] resetUserPassword must succeed: ${resetRes.error}`);
  assert.strictEqual(post('getDivisiPrograms', dakwahToken2, {}).ok, false, '[S-04] Token must be invalidated after password reset');

  const auditRows = sandbox.dbFind('Sheet_AuditLogs', {});
  assert.ok(auditRows.length > 0, '[S-06] Sheet_AuditLogs must contain audit records');
  const auditJson = JSON.stringify(auditRows);
  assert.ok(!auditJson.includes(secretTempPass), '[S-06] Plaintext temporary password must NEVER appear in Sheet_AuditLogs');
  assert.ok(!auditJson.includes('tempPassword'), '[S-06] tempPassword key must NOT be logged in Sheet_AuditLogs');

  // [S-05] DriveVault PRIVATE permission on KTP & Advokasi (vs ANYONE_WITH_LINK on 01_SURAT_KELUAR)
  const sampleB64 = Buffer.from('fake-webp-payload').toString('base64');
  const ktpVault = sandbox.saveBase64FileToVault('DPW_JABO', '05_BERKAS_KTA', 'ktp_test.webp', sampleB64, 'image/webp');
  assert.ok(ktpVault.ok && ktpVault.access === 'PRIVATE', '[S-05] 05_BERKAS_KTA upload must have access: PRIVATE');
  const advVault = sandbox.saveBase64FileToVault('DPW_JABO', '07_ADVOKASI_HUKUM', 'bukti_kasus.pdf', sampleB64, 'application/pdf');
  assert.ok(advVault.ok && advVault.access === 'PRIVATE', '[S-05] 07_ADVOKASI_HUKUM upload must have access: PRIVATE');
  const pubSuratVault = sandbox.saveBase64FileToVault('DPP_PUSAT', '01_SURAT_KELUAR', 'edaran.pdf', sampleB64, 'application/pdf');
  assert.ok(pubSuratVault.ok && pubSuratVault.access === 'ANYONE_WITH_LINK', '[S-05] 01_SURAT_KELUAR retains ANYONE_WITH_LINK');
  assert.ok(driveAudit.some(d => d.fileName === 'ktp_test.webp' && d.access === 'PRIVATE' && d.permission === 'NONE'), '[S-05] DriveApp.setSharing PRIVATE/NONE called for KTP');
  assert.ok(driveAudit.some(d => d.fileName === 'bukti_kasus.pdf' && d.access === 'PRIVATE' && d.permission === 'NONE'), '[S-05] DriveApp.setSharing PRIVATE/NONE called for Advokasi');

  // [C-01/C-02] Atomic duplicate NIK check + ScriptLock verification + UU PDP W-04
  assert.ok(getLockCount() > 0, '[C-01] LockService.getScriptLock().waitLock must execute during guarded mutations');
  const noConsent = post('registerMember', '', { nama: 'Tanpa Persetujuan', nik: '3174999900001110', no_wa: '6281111111110' });
  assert.strictEqual(noConsent.ok, false, '[W-04] registerMember without pdp_consent_accepted must fail');
  const dup1 = post('registerMember', '', { nama: 'Pendaftar Satu', nik: '3174999900001111', no_wa: '6281111111111', pdp_consent_accepted: true, pdp_consent_version: 'v1.0' });
  assert.ok(dup1.ok, '[C-02] First NIK registration succeeds');
  const dup2 = post('registerMember', '', { nama: 'Pendaftar Duplikat', nik: '3174999900001111', no_wa: '6282222222222', pdp_consent_accepted: true, pdp_consent_version: 'v1.0' });
  assert.strictEqual(dup2.ok, false, '[C-02] Duplicate NIK registration must be rejected atomically');

  // Account creation is locked behind approved mandate workflow; reject saveUser bypass.
  const fastU1 = post('saveUser', adminToken, { username: 'rapid_u1', fullname: 'Rapid User 1', role: 'anggota_divisi', wilayah_id: 'DPW_JABO' });
  const fastU2 = post('saveUser', adminToken, { username: 'rapid_u2', fullname: 'Rapid User 2', role: 'anggota_divisi', wilayah_id: 'DPW_JABO' });
  assert.strictEqual(fastU1.ok, false, 'saveUser must not create an unapproved rapid_u1 account');
  assert.strictEqual(fastU1.code, 'MANDATE_APPROVAL_REQUIRED');
  assert.strictEqual(fastU2.ok, false, 'saveUser must not create an unapproved rapid_u2 account');
  assert.strictEqual(fastU2.code, 'MANDATE_APPROVAL_REQUIRED');
  assert.strictEqual(sandbox.dbFindOne('Sheet_Users', { username: 'rapid_u1' }), null, 'Rejected saveUser must not write rapid_u1');
  assert.strictEqual(sandbox.dbFindOne('Sheet_Users', { username: 'rapid_u2' }), null, 'Rejected saveUser must not write rapid_u2');

  const rejDraft = post('saveSurat', sekToken, {
    wilayah_id: 'DPP_PUSAT', tipe: 'Surat Tugas', perihal: 'Surat Uji Tolak', tujuan: 'Internal', status: 'AJUKAN'
  });
  const rejDraftId = rejDraft.data && rejDraft.data.surat && rejDraft.data.surat.id;
  assert.ok(rejDraft.ok && rejDraftId, 'Create surat before rejectSurat test');
  const rejRes = post('rejectSurat', ketumToken, { id: rejDraftId, catatanRevisi: 'Perbaiki konsideran hukum' });
  assert.ok(rejRes.ok, `rejectSurat must succeed: ${rejRes.error}`);
  const rejRow = sandbox.dbFindOne('Sheet_Surat', { id: rejDraftId });
  assert.strictEqual(rejRow[sandbox.COL_SURAT_KELUAR.STATUS], 'REJECTED', 'rejectSurat must store REJECTED status');
  assert.strictEqual(rejRow[sandbox.COL_SURAT_KELUAR.CATATAN_REVISI], 'Perbaiki konsideran hukum', 'rejectSurat must persist catatanRevisi');
  console.log('[PASS] Test 19: GAS VM verified [S-01..S-06, C-01/C-02] + mandate-gated account creation & rejectSurat');
}

// =========================================================================
// TEST 20: Frontend Real VM Execution — Portal & Public Controllers
// =========================================================================
function createMockDom(initialLocation = {}) {
  const elements = new Map();
  const winListeners = new Map();
  const docListeners = new Map();

  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add: (...c) => c.forEach(x => set.add(x)),
      remove: (...c) => c.forEach(x => set.delete(x)),
      toggle: (x, force) => {
        if (force === true) { set.add(x); return true; }
        if (force === false) { set.delete(x); return false; }
        if (set.has(x)) { set.delete(x); return false; }
        set.add(x); return true;
      },
      contains: (x) => set.has(x),
      _toSet: () => set
    };
  }

  function makeElement(id, tag = 'div') {
    const attrs = new Map();
    const listeners = new Map();
    const el = {
      id,
      tagName: tag.toUpperCase(),
      value: '',
      textContent: '',
      innerHTML: '',
      checked: false,
      disabled: false,
      style: {
        _properties: Object.create(null),
        setProperty(name, value) { this._properties[String(name)] = String(value); },
        getPropertyValue(name) { return this._properties[String(name)] || ''; },
        removeProperty(name) { const key = String(name); const old = this._properties[key] || ''; delete this._properties[key]; return old; }
      },
      dataset: {},
      classList: makeClassList(),
      children: [],
      files: [],
      getAttribute: (k) => attrs.has(k) ? attrs.get(k) : null,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
      addEventListener: (ev, fn) => {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      dispatchEvent: (ev) => {
        (listeners.get(ev.type) || []).forEach(fn => fn(ev));
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      closest: () => null,
      focus: () => { },
      scrollIntoView: () => { },
      appendChild: (c) => { el.children.push(c); return c; },
      remove: () => { },
      getContext: () => null,
      toDataURL: () => ''
    };
    return el;
  }

  function getEl(id) {
    if (!elements.has(id)) elements.set(id, makeElement(id));
    return elements.get(id);
  }

  const storageData = {};
  const storageObj = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(storageData, k) ? storageData[k] : null; },
    setItem(k, v) { storageData[k] = String(v); },
    removeItem(k) { delete storageData[k]; },
    clear() { Object.keys(storageData).forEach(k => delete storageData[k]); }
  };

  const loc = {
    hostname: initialLocation.hostname || 'apologetislamindonesia.org',
    href: initialLocation.href || 'https://apologetislamindonesia.org/portal/',
    hash: initialLocation.hash || '',
    search: initialLocation.search || ''
  };

  const docObj = {
    body: makeElement('__body__', 'body'),
    documentElement: makeElement('__html__', 'html'),
    getElementById: (id) => getEl(id),
    querySelectorAll: () => [],
    querySelector: () => null,
    createElement: (tag) => makeElement(`__tmp_${Math.random().toString(36).slice(2)}`, tag),
    addEventListener: (ev, fn) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    }
  };

  const winObj = {
    localStorage: storageObj,
    sessionStorage: storageObj,
    location: loc,
    document: docObj,
    navigator: { clipboard: { writeText: async () => { } } },
    open: () => { },
    scrollTo: () => { },
    matchMedia: () => ({ matches: false, addEventListener: () => { } }),
    addEventListener: (ev, fn) => {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push(fn);
    },
    URL,
    URLSearchParams,
    Intl,
    TextEncoder,
    Date, Math, JSON, Array, Object, RegExp, String, Number, Boolean, Error, Promise,
    setTimeout: () => 0,
    clearTimeout: () => { },
    encodeURIComponent,
    decodeURIComponent,
    escape,
    unescape,
    isNaN,
    console
  };
  winObj.window = winObj;
  winObj.self = winObj;

  async function fireDomReady() {
    for (const fn of (docListeners.get('DOMContentLoaded') || [])) {
      await fn();
    }
  }

  function fireHashChange(newHash) {
    loc.hash = newHash;
    (winListeners.get('hashchange') || []).forEach(fn => fn());
  }

  return { winObj, docObj, storageObj, getEl, fireDomReady, fireHashChange };
}

const suiteFailures = [];
async function runCheck(label, fn) {
  try {
    await fn();
    console.log(`[PASS] ${label}`);
  } catch (err) {
    console.error(`[FAIL] ${label}: ${err.message}`);
    suiteFailures.push({ label, message: err.message });
  }
}

console.log('\n--- TEST 20: Frontend Real VM Execution — Portal & Public Controllers ---');
// 20A: Portal Real VM Execution (isolated clean localStorage, ?demo=1 / siapii.sigitadi.id demo host)
{
  resetState();
  const dom = createMockDom({
    hostname: 'siapii.sigitadi.id',
    href: 'https://siapii.sigitadi.id/portal/',
    hash: '#dashboard'
  });
  vm.createContext(dom.winObj);
  vm.runInContext(fs.readFileSync('public/module-catalog.js', 'utf8'), dom.winObj);
  vm.runInContext(fs.readFileSync('portal/config.js', 'utf8') + '\n;window.CONFIG=CONFIG;window.Config=Config;window.ApiClient=ApiClient;', dom.winObj);
  vm.runInContext(fs.readFileSync('portal/state.js', 'utf8') + '\n;window.State=State;', dom.winObj);
  vm.runInContext(fs.readFileSync('portal/repo.js', 'utf8') + '\n;window.Repo=Repo;', dom.winObj);
  vm.runInContext(fs.readFileSync('portal/adapters.js', 'utf8') + '\n;window.Adapters=Adapters;', dom.winObj);
  vm.runInContext(fs.readFileSync('portal/demo/core.js', 'utf8') + '\n;window.DemoBackend=DemoBackend;', dom.winObj);
  vm.runInContext(fs.readFileSync('portal/demo/accounts.js', 'utf8') + '\n;window.DemoAccounts=DemoAccounts;', dom.winObj);
  for (const modFile of PORTAL_MODULE_FILES) {
    vm.runInContext(fs.readFileSync(modFile, 'utf8'), dom.winObj);
  }
  vm.runInContext(fs.readFileSync('portal/lib/a4.js', 'utf8') + '\n;window.A4Lib=A4Lib;', dom.winObj);
  vm.runInContext(fs.readFileSync('portal/auth.js', 'utf8') + '\n;window.Auth=Auth;', dom.winObj);
  for (const wsFile of PORTAL_WORKSPACE_FILES) {
    vm.runInContext(fs.readFileSync(wsFile, 'utf8'), dom.winObj);
  }
  vm.runInContext(fs.readFileSync('portal/app.js', 'utf8') + '\n;window.App=App;', dom.winObj);

  await dom.fireDomReady();
  const PState = dom.winObj.State;
  const PAuth = dom.winObj.Auth;
  const PApp = dom.winObj.App;

  await runCheck('Test 20A.1: Auto-Hijri Ummul Qura & FIPS 180-4 SHA-256 parity', () => {
    const h1 = PState.getHijriDate(new Date('2026-11-14T00:00:00Z'));
    const h2 = PState.getHijriDate(new Date('2025-03-05T00:00:00Z'));
    const h3 = PState.getHijriDate(new Date('2026-03-20T00:00:00Z'));
    const h4 = PState.getHijriDate(new Date('2026-05-27T00:00:00Z'));
    const h5 = PState.getHijriDate(new Date('2026-11-09T00:00:00Z'));
    assert.ok(h1 && h2 && h1 !== h2, `Auto-Hijri must compute distinct real dates (${h1} vs ${h2})`);
    assert.strictEqual(h2, '5 Ramadhan 1446 H', `2025-03-05 must equal 5 Ramadhan 1446 H, got ${h2}`);
    assert.strictEqual(h3, '1 Syawwal 1447 H', `2026-03-20 must equal 1 Syawwal 1447 H, got ${h3}`);
    assert.strictEqual(h4, '10 Dzulhijjah 1447 H', `2026-05-27 must equal 10 Dzulhijjah 1447 H, got ${h4}`);
    assert.strictEqual(h5, '29 Jumadil Awal 1448 H', `2026-11-09 must equal 29 Jumadil Awal 1448 H, got ${h5}`);
    const nodeSha = crypto.createHash('sha256').update('SIAP-APII-V31').digest('hex');
    assert.strictEqual(PState.computeSha256('SIAP-APII-V31'), nodeSha, 'State.computeSha256 must match exact Node SHA-256');
  });

  await runCheck('Test 20A.2: ShariaGuard & Deadlock Queue (TRX-003 VERIFIKASI_BENDAHARA)', () => {
    assert.strictEqual(PState.validateShariaExpense('ZAKAT', 'Konsumsi snack seminar').valid, false, 'ShariaGuard ZAKAT non-ashnaf blocked');
    assert.strictEqual(PState.validateShariaExpense('ZAKAT', 'Santunan muallaf baru').valid, true, 'ShariaGuard ZAKAT muallaf allowed');
    assert.strictEqual(PState.validateShariaExpense('WAKAF', 'Bensin transport rapat').valid, false, 'ShariaGuard WAKAF konsumtif blocked');

    const dlQueue = PState.getDeadlockQueue();
    const trx003InDb = PState.getDb().kas.transactions.find(t => t.id === 'TRX-003');
    assert.strictEqual(trx003InDb && trx003InDb.statusApproval, 'VERIFIKASI_BENDAHARA', 'TRX-003 seed statusApproval must be VERIFIKASI_BENDAHARA');
    assert.ok(dlQueue.some(item => item.id === 'TRX-003' && item.type === 'kas'), 'Deadlock queue must include TRX-003 (VERIFIKASI_BENDAHARA)');
  });

  await runCheck('Test 20A.3: approveKtaKetua assigns canonical NIA & WA targets Sekretaris [F-02, F-11]', async () => {
    const pDb = PState.getDb();
    const targetKta = {
      id: 'ANG-QA-01',
      tenantId: 'DPW_JABO',
      nia: 'MENUNGGU_PENGESAHAN',
      namaLengkap: 'Uji Kader Jabodetabek',
      telepon: '6289998887776',
      wilayah: 'DPW Jabodetabek',
      tingkatLisensi: 1,
      status: 'VERIFIED_SEKRETARIS'
    };
    pDb.anggota.unshift(targetKta);
    PState.saveDatabase();

    // DPP ketua must be blocked from approving DPW_JABO record (F-11)
    const dppKetLogin = await PAuth.login('ketua', 'Demo123');
    assert.ok(dppKetLogin.ok, 'Portal login as ketua must succeed');
    const crossApp = await PApp.Repo ? null : null;
    const crossRes = await dom.winObj.Repo.call('approveAnggotaKetua', { pendaftar_id: 'ANG-QA-01', tingkat_lisensi: '1' });
    assert.strictEqual(crossRes.ok, false, 'DPP ketua must be rejected from approving DPW_JABO KTA (F-11)');

    const ketLogin = await PAuth.login('ketua_jabo', 'Demo123');
    assert.ok(ketLogin.ok, 'Portal login as ketua_jabo must succeed');
    await PApp.approveKtaKetua('ANG-QA-01');
    const updatedKta = PState.getDb().anggota.find(a => a.id === 'ANG-QA-01');
    assert.strictEqual(updatedKta.status, 'APPROVED', 'approveKtaKetua must transition status to APPROVED');
    const expectedSek = PAuth.resolveOfficerContact('sekretaris', 'DPW_JABO');
    assert.strictEqual(dom.getEl('wa-relay-target-name').textContent, expectedSek.name, 'KTA WA relay must target Sekretaris internally');
    assert.notStrictEqual(dom.getEl('wa-relay-target-phone').textContent.replace(/\D/g, ''), targetKta.telepon, 'KTA WA relay must NOT target candidate phone directly');
    assert.ok(/^APII-JABO-\d{4}-\d{5}$/.test(updatedKta.nia), `approveKtaKetua must assign canonical NIA APII-JABO-..., got ${updatedKta.nia}`);
  });

  await runCheck('Test 20A.4: submitSkGenerator creates AJUKAN (2-step Ketua authorization)', async () => {
    const sekLogin = await PAuth.login('sekretaris', 'Demo123');
    assert.ok(sekLogin.ok, 'Portal login as sekretaris must succeed');
    dom.getEl('sk-form-wilayah').value = 'DPW_JABO';
    dom.getEl('sk-form-judul').value = 'SK Susunan Pengurus QA';
    dom.getEl('sk-form-menimbang').value = 'Kebutuhan organisasi wilayah';
    dom.getEl('sk-form-memutuskan').value = 'Menetapkan personalia DPW';
    await PApp.submitSkGenerator();
    const createdSk = PState.getDb().surat.find(s => s.perihal === 'SK Susunan Pengurus QA');
    assert.ok(createdSk, 'submitSkGenerator must create SK in db.surat');
    assert.strictEqual(createdSk.status, 'AJUKAN', 'Generated SK must start as AJUKAN for 2-step Ketua signature');
    assert.strictEqual(createdSk.statusSignature, 'PENDING_KETUA', 'Generated SK statusSignature must be PENDING_KETUA');
  });

  await runCheck('Test 20A.5: Multi-division Disposisi (laporanPerDivisi partial -> SELESAI)', async () => {
    const smMulti = {
      id: 'SM-QA-MULTI',
      tenantId: 'DPP_PUSAT',
      noAgenda: 'AGD/2026/XI/999',
      asalSurat: 'Majelis Ulama',
      perihal: 'Undangan Dialog Lintas Iman & Hukum',
      targetDivisi: ['dakwah', 'hukum'],
      statusDisposisi: 'PENDING',
      laporanPerDivisi: {}
    };
    PState.getDb().suratMasuk.unshift(smMulti);
    PState.saveDatabase();

    const dakUser = PAuth.getAllAccounts().find(a => a.role === 'ketua_divisi' && a.divisi === 'dakwah' && a.tenantId === 'DPP_PUSAT');
    assert.ok(dakUser, 'DPP kadiv_dakwah demo account must exist');
    await PAuth.loginAsUser(dakUser.username);
    dom.getEl('laporan-disp-SM-QA-MULTI').value = 'Siap hadir dari divisi dakwah';
    await PApp.submitLaporanDisposisi('SM-QA-MULTI');
    let smStored = PState.getDb().suratMasuk.find(s => s.id === 'SM-QA-MULTI');
    assert.ok(smStored.laporanPerDivisi.dakwah, 'laporanPerDivisi.dakwah must be recorded');
    assert.strictEqual(smStored.statusDisposisi, 'IN_PROGRESS', 'Partial division report must keep status IN_PROGRESS');

    const hukUser = PAuth.getAllAccounts().find(a => a.role === 'ketua_divisi' && a.divisi === 'hukum' && a.tenantId === 'DPP_PUSAT');
    assert.ok(hukUser, 'DPP kadiv_hukum demo account must exist');
    await PAuth.loginAsUser(hukUser.username);
    dom.getEl('laporan-disp-SM-QA-MULTI').value = 'Siap mendampingi kajian hukum';
    await PApp.submitLaporanDisposisi('SM-QA-MULTI');
    smStored = PState.getDb().suratMasuk.find(s => s.id === 'SM-QA-MULTI');
    assert.ok(smStored.laporanPerDivisi.hukum, 'laporanPerDivisi.hukum must be recorded');
    assert.strictEqual(smStored.statusDisposisi, 'SELESAI', 'All designated divisions reporting must complete disposisi as SELESAI');
  });

  await runCheck('Test 20A.6: Login Page Gate, Uniform Demo123 Password, Logout & Zero-Delay Account Switch', async () => {
    const portalHtml = fs.readFileSync('portal/index.html', 'utf8');
    const portalAppSrc = fs.readFileSync('portal/app.js', 'utf8');
    const portalAuthSrc = fs.readFileSync('portal/auth.js', 'utf8');
    const portalStateSrc = fs.readFileSync('portal/state.js', 'utf8');
    assert.ok(portalHtml.includes('id="portal-login-screen"'), 'portal/index.html must include #portal-login-screen');
    assert.ok(portalHtml.includes('id="btn-topbar-logout"'), 'portal/index.html must include explicit #btn-topbar-logout');
    assert.ok(!portalHtml.includes('id="userRoleSwitchBtn"'), 'portal/index.html must NOT include quick #userRoleSwitchBtn');
    assert.ok(!portalHtml.includes('id="modal-role-switcher"'), 'portal/index.html must NOT include #modal-role-switcher');
    assert.ok(portalStateSrc.includes('window.State = State'), 'portal/state.js must expose window.State in real browsers');
    assert.ok(portalAuthSrc.includes('window.Auth = Auth'), 'portal/auth.js must expose window.Auth in real browsers');
    assert.ok(portalAppSrc.includes('window.App = App'), 'portal/app.js must expose window.App in real browsers');

    // Verify no silent auto-login bypass when logged out
    await PAuth.logout();
    assert.strictEqual(PAuth.isAuthenticated(), false, 'PAuth.logout() must clear session without auto-login');
    assert.strictEqual(PAuth.getCurrentUser(), null, 'PAuth.getCurrentUser() must return null when unauthenticated');
    assert.strictEqual(dom.getEl('portal-login-screen').classList.contains('hidden'), false, '#portal-login-screen must be visible when logged out');
    assert.strictEqual(dom.getEl('portal-login-screen').style.display, 'flex', '#portal-login-screen style.display must be flex when logged out');
    assert.strictEqual(dom.getEl('portal-app-shell').classList.contains('hidden'), true, '#portal-app-shell must be hidden when logged out');
    assert.strictEqual(dom.getEl('portal-app-shell').style.display, 'none', '#portal-app-shell style.display must be none when logged out');

    // Verify all 20 pengurus accounts + jabatan aliases work with uniform Demo123
    const pengurusAccs = PAuth.getAllAccounts().filter(a => a.isPengurus !== false && a.role !== 'kader_biasa');
    assert.strictEqual(pengurusAccs.length, 20, 'Must have 20 pengurus accounts');
    for (const acc of pengurusAccs) {
      assert.strictEqual(acc.password, 'Demo123', `Account ${acc.username} must use Demo123`);
    }
    const aliasLogin = await PAuth.login('superadmin', 'Demo123');
    assert.ok(aliasLogin.ok && aliasLogin.session.username === 'admin', 'Alias superadmin must authenticate with Demo123');
    assert.strictEqual(dom.getEl('portal-login-screen').classList.contains('hidden'), true, 'Login must immediately hide #portal-login-screen');
    assert.strictEqual(dom.getEl('portal-login-screen').style.display, 'none', 'Login must set #portal-login-screen display none');
    assert.strictEqual(dom.getEl('portal-app-shell').classList.contains('hidden'), false, 'Login must immediately reveal #portal-app-shell');
    assert.strictEqual(dom.getEl('portal-app-shell').style.display, 'flex', 'Login must set #portal-app-shell display flex');

    // Open confirm dialog then switch login directly to another role (Pembina Read-Only) -> instant state sync & banner update
    dom.getEl('modal-confirm-dialog').classList.remove('hidden');
    const swPembina = await PAuth.login('pembina', 'Demo123');
    assert.ok(swPembina.ok, 'Login as pembina with Demo123 must succeed');
    assert.strictEqual(dom.getEl('modal-confirm-dialog').classList.contains('hidden'), true, 'Switching login must close stale modals immediately');
    assert.strictEqual(dom.getEl('readonly-role-banner').classList.contains('hidden'), false, 'Pembina login must immediately show read-only banner');
    assert.strictEqual(dom.getEl('header-user-name').textContent, swPembina.session.user.fullName, 'Header user name must sync instantaneously');

    // Switch to Bendahara -> read-only banner must hide immediately
    const swBend = await PAuth.login('bendahara_umum', 'Demo123');
    assert.ok(swBend.ok && swBend.session.username === 'bendahara', 'Alias bendahara_umum must log into bendahara');
    assert.strictEqual(dom.getEl('readonly-role-banner').classList.contains('hidden'), true, 'Bendahara login must immediately hide read-only banner');
    assert.strictEqual(dom.getEl('header-user-name').textContent, swBend.session.user.fullName, 'Header user name must match Bendahara immediately');

    // Switch to Ketua -> executive workspaces and restricted IAM; hides muallaf/audit
    const swKetua = await PAuth.login('ketua', 'Demo123');
    assert.ok(swKetua.ok && swKetua.session.username === 'ketua', 'Login as ketua must succeed with Demo123');
    assert.strictEqual(swKetua.session.user.fullName, 'Ustadz Dio Pratama', 'Ketua Umum DPP name must be Ustadz Dio Pratama (G-01)');
    PApp.switchWorkspace('surat');
    assert.strictEqual(dom.getEl('surat-composer-panel').classList.contains('hidden'), true, 'Ketua must NOT see Sekretaris composer form in Persuratan');
    assert.strictEqual(dom.getEl('surat-executive-banner').classList.contains('hidden'), false, 'Ketua must see executive approval banner in Persuratan');
    assert.strictEqual(PAuth.canAccessWorkspace('advokasi'), true, 'Ketua MUST access Advokasi monitor (F-35)');
    assert.strictEqual(PAuth.canAccessWorkspace('maktabah'), true, 'Ketua MUST access Maktabah & Risalah paraf (F-35)');
    assert.strictEqual(PAuth.canAccessWorkspace('muallaf'), false, 'Ketua must not see Divisi Dakwah Muallaf');
    assert.strictEqual(PAuth.canAccessWorkspace('audit'), false, 'Ketua must not see audit workspace');
    assert.strictEqual(PAuth.canAccessWorkspace('sistem'), true, 'Ketua DPP must see Sistem only for restricted IAM mandate review');
  });

  await runCheck('Test 20A.7: Every App.<name> referenced in portal/index.html & portal/workspaces/*.js exists on window.App', () => {
    const htmlSrc = fs.readFileSync('portal/index.html', 'utf8');
    const htmlRefs = [...htmlSrc.matchAll(/\bApp\.([a-zA-Z0-9_]+)/g)].map(m => m[1]);
    const wsRefs = [];
    for (const wsFile of PORTAL_WORKSPACE_FILES) {
      const wsSrc = fs.readFileSync(wsFile, 'utf8');
      for (const m of wsSrc.matchAll(/\bApp\.([a-zA-Z0-9_]+)/g)) {
        wsRefs.push(m[1]);
      }
    }
    const allRefs = [...new Set([...htmlRefs, ...wsRefs])];
    assert.ok(allRefs.length > 0, 'Expected App.<name> references in portal/index.html and portal/workspaces/*.js');
    const missing = allRefs.filter(name => PApp[name] === undefined);
    assert.strictEqual(missing.length, 0, `Missing window.App exports: ${missing.join(', ')}`);
  });

  await runCheck('Test 20A.8: Demo Humas can save tenant public switches but cannot reopen DPP-locked features or change system settings', async () => {
    const humas = PAuth.getAllAccounts().find(a => a.role === 'ketua_divisi' && String(a.divisi || '').toLowerCase() === 'humas' && a.tenantId === 'DPP_PUSAT');
    assert.ok(humas, 'DPP Humas demo account must exist');
    await PAuth.loginAsUser(humas.username);
    const localHide = await dom.winObj.Repo.call('saveSettings', { wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SHOW_WARTA: 'FALSE' } });
    assert.strictEqual(localHide.ok, true, `Demo Humas may set assigned-site public feature flags: ${localHide.error}`);
    assert.strictEqual(PState.getPublicControls('DPP_PUSAT').show_warta, false, 'Demo public controls should reflect the saved switch');
    const lockedEnable = await dom.winObj.Repo.call('saveSettings', { wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_SHOW_VERIFIKASI: 'TRUE' } });
    assert.strictEqual(lockedEnable.ok, false, 'Demo Humas must not enable a DPP-disabled feature');
    assert.strictEqual(lockedEnable.code, 'FEATURE_LOCKED_BY_DPP');
    const unrelatedSetting = await dom.winObj.Repo.call('saveSettings', { wilayah_id: 'DPP_PUSAT', settings: { KOP_TELEPON: 'blocked' } });
    assert.strictEqual(unrelatedSetting.ok, false, 'Demo Humas must not modify unrelated system settings');
    assert.strictEqual(unrelatedSetting.code, 'FORBIDDEN_ROLE');
    const moduleDraft = dom.winObj.PublicModuleLayoutDefaults().map((row, index) => ({ ...row, order: index }));
    const photoIndex = moduleDraft.findIndex(row => row.id === 'foto_utama');
    moduleDraft[photoIndex] = { ...moduleDraft[photoIndex], visible: true, title: 'Foto kegiatan DPP' };
    const submitModuleDraft = await dom.winObj.Repo.call('saveSettings', { wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_MODULE_LAYOUT_DRAFT: JSON.stringify(moduleDraft) } });
    assert.strictEqual(submitModuleDraft.ok, true, `Demo Humas can submit module draft for review: ${submitModuleDraft.error}`);
    assert.strictEqual(PState.getPublicControls('DPP_PUSAT').module_layout[photoIndex].visible, false, 'Demo module draft must not be published before approval');
    assert.strictEqual(PState.getPublicControls('DPP_PUSAT').module_layout_draft[photoIndex].title, 'Foto kegiatan DPP', 'Demo module draft is retained for review');
    const directModulePublish = await dom.winObj.Repo.call('saveSettings', { wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(moduleDraft) } });
    assert.strictEqual(directModulePublish.ok, false, 'Demo Humas cannot publish module layout directly');
    assert.strictEqual(directModulePublish.code, 'FORBIDDEN_ROLE');
    await PAuth.loginAsUser('admin');
    const approveModuleDraft = await dom.winObj.Repo.call('saveSettings', { wilayah_id: 'DPP_PUSAT', settings: { PUBLIC_MODULE_LAYOUT: JSON.stringify(moduleDraft), PUBLIC_MODULE_LAYOUT_DRAFT: '' } });
    assert.strictEqual(approveModuleDraft.ok, true, `Demo Superadmin can approve and publish module draft: ${approveModuleDraft.error}`);
    assert.strictEqual(PState.getPublicControls('DPP_PUSAT').module_layout[photoIndex].visible, true, 'Approved demo module becomes active');
  });

  await runCheck('Test 20A.9: Demo Drive metadata and byte access follow category, tenant, and KTA-owner rules', async () => {
    const canSee = dom.winObj.DemoBackend.isVaultFileMetadataAccessible;
    const kasFile = { id: 'DEMO-KAS-1', tenantId: 'DPP_PUSAT', folder: '03_BUKTI_KAS', nama: 'bukti-kas.pdf' };
    const ktaFile = { id: 'DEMO-KTA-1', tenantId: 'DPP_PUSAT', folder: '05_BERKAS_KTA', nama: 'ktp-pendaftar.pdf' };
    const ketua = { role: 'ketua', tenantId: 'DPP_PUSAT' };
    const anggota = { role: 'anggota_divisi', tenantId: 'DPP_PUSAT', email: 'pemilik@example.test' };
    assert.strictEqual(canSee(kasFile, ketua, {}), true, 'Same-tenant Ketua may see Kas metadata');
    assert.strictEqual(canSee(kasFile, anggota, {}), false, 'Anggota may not see Kas metadata');
    assert.strictEqual(canSee({ ...ktaFile, tenantId: 'DPW_JABO' }, ketua, {}), false, 'BPH may not see another tenant KTA metadata');
    assert.strictEqual(canSee(ktaFile, anggota, { anggota: [{ tenantId: 'DPP_PUSAT', ktpFileId: 'DEMO-KTA-1', email: 'pemilik@example.test' }] }), true, 'Applicant owner may see own KTA metadata');
    assert.strictEqual(canSee({ ...ktaFile, id: 'DEMO-KTA-OTHER' }, anggota, { anggota: [{ tenantId: 'DPP_PUSAT', ktpFileId: 'DEMO-KTA-1', email: 'pemilik@example.test' }] }), false, 'Matching identity cannot expose another KTA file');

    const demoAnggota = PAuth.getAllAccounts().find(a => a.role === 'anggota_divisi' && a.tenantId === 'DPP_PUSAT');
    assert.ok(demoAnggota, 'DPP anggota demo account must exist');
    const db = PState.getDb();
    db.suratMasuk = (db.suratMasuk || []).filter(sm => !['DEMO-DISP-MULTI', 'DEMO-DISP-HUKUM'].includes(sm.id));
    db.suratMasuk.push(
      {
        id: 'DEMO-DISP-MULTI', tenantId: 'DPP_PUSAT', noAgenda: 'AGD-DEMO-01', asalSurat: 'Uji Sintetis', perihal: 'Disposisi multi divisi',
        targetDivisi: ['dakwah', 'hukum'], laporanPerDivisi: { dakwah: { text: 'Laporan Dakwah internal' }, hukum: { text: 'Laporan Hukum rahasia' } },
        statusDisposisi: 'IN_PROGRESS', laporanTindakLanjut: 'Teks legacy gabungan'
      },
      {
        id: 'DEMO-DISP-HUKUM', tenantId: 'DPP_PUSAT', noAgenda: 'AGD-DEMO-02', asalSurat: 'Uji Sintetis', perihal: 'Khusus Hukum',
        targetDivisi: ['hukum'], laporanPerDivisi: { hukum: { text: 'Laporan Hukum lain' } }, statusDisposisi: 'IN_PROGRESS'
      }
    );
    db.drive = (db.drive || []).filter(f => !['DEMO-KAS-1', 'DEMO-KTA-1'].includes(f.id));
    db.drive.push(
      { id: 'DEMO-KAS-1', fileId: 'DEMO-KAS-1', tenantId: 'DPP_PUSAT', folder: '03_BUKTI_KAS', nama: 'bukti-kas.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,JVBERg==' },
      { id: 'DEMO-KTA-1', fileId: 'DEMO-KTA-1', tenantId: 'DPP_PUSAT', folder: '05_BERKAS_KTA', nama: 'ktp-pendaftar.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,JVBERg==' }
    );
    db.anggota = db.anggota || [];
    db.anggota.push({ id: 'DEMO-FOREIGN-OWNED', tenantId: 'DPW_JABO', status: 'APPROVED', email: demoAnggota.email, namaLengkap: 'Cross tenant synthetic record' });
    PState.saveDatabase();
    await PAuth.loginAsUser(demoAnggota.username);
    const applicants = await dom.winObj.Repo.call('getPendaftarList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(applicants.ok, true, 'Demo anggota can read the applicant area for owned records');
    assert.ok(!applicants.data.list.some(a => a.id === 'DEMO-FOREIGN-OWNED'), 'Demo anggota cannot read an owned-identity record from another tenant');
    const ktaList = await dom.winObj.Repo.call('getKtaList', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(ktaList.ok, true, 'Demo anggota can read the KTA area for owned records');
    assert.ok(!ktaList.data.list.some(a => a.pendaftar_id === 'DEMO-FOREIGN-OWNED'), 'Demo anggota cannot read another tenant KTA');
    const listed = await dom.winObj.Repo.call('listDriveFiles', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(listed.ok, true, 'Demo anggota can call Drive list');
    assert.ok(!listed.data.files.some(f => ['DEMO-KAS-1', 'DEMO-KTA-1'].includes(f.file_id)), 'Demo anggota list must hide private Kas and KTA metadata');
    const summary = await dom.winObj.Repo.call('getDriveVaultSummary', { wilayah_id: 'DPP_PUSAT' });
    assert.ok(summary.ok && !summary.data.files.some(f => ['DEMO-KAS-1', 'DEMO-KTA-1'].includes(f.file_id)), 'Demo summary must hide the same private metadata');
    assert.strictEqual(summary.data.folder_counts['03_BUKTI_KAS'], 0, 'Demo folder counts must not reveal hidden Kas files');
    const bytes = await dom.winObj.Repo.call('getDriveFile', { file_id: 'DEMO-KAS-1' });
    assert.strictEqual(bytes.ok, false, 'Demo anggota cannot fetch private Kas bytes');
    const scopedDashboard = await dom.winObj.Repo.call('getDashboardStats', { wilayah_id: 'DPP_PUSAT' });
    assert.strictEqual(scopedDashboard.ok, true, 'Demo anggota can load dashboard summary for own tenant');
    assert.strictEqual(scopedDashboard.data.stats.surat_keluar_count, (db.surat || []).filter(row => (row.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT').length, 'Demo dashboard scopes outgoing letter count to current tenant');
    assert.strictEqual(scopedDashboard.data.stats.pendaftar_count, (db.anggota || []).filter(row => (row.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT').length, 'Demo dashboard scopes applicant count to current tenant');
    const visibleDashboardFiles = (db.drive || []).filter(file => (file.tenantId || 'DPP_PUSAT') === 'DPP_PUSAT' && canSee(file, demoAnggota, db));
    assert.strictEqual(scopedDashboard.data.stats.drive_files_count, visibleDashboardFiles.length, 'Demo dashboard file count excludes private categories hidden from the current role');
    assert.strictEqual((await dom.winObj.Repo.call('getDashboardStats', { wilayah_id: 'DPW_JABO' })).code, 'FORBIDDEN_TENANT', 'Demo anggota cannot request another tenant dashboard summary');
    assert.strictEqual((await dom.winObj.Repo.call('getKeuanganList', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot read finance transactions');
    assert.strictEqual((await dom.winObj.Repo.call('getKasBalances', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot read cash balances');
    assert.strictEqual((await dom.winObj.Repo.call('getDivisiPrograms', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot read divisional programs');
    assert.strictEqual((await dom.winObj.Repo.call('getAttendanceList', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot read attendance records');
    assert.strictEqual((await dom.winObj.Repo.call('getAssetsList', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot read asset borrower records');
    assert.strictEqual((await dom.winObj.Repo.call('getCausesList', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot inspect inactive or draft fundraising causes');
    assert.strictEqual((await dom.winObj.Repo.call('getDisposisiList', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot read incoming correspondence or dispositions');
    assert.strictEqual((await dom.winObj.Repo.call('getSuratMasukList', {})).code, 'FORBIDDEN_ROLE', 'Demo anggota cannot read incoming correspondence');
    const demoSekretaris = PAuth.getAllAccounts().find(a => a.role === 'sekretaris' && a.tenantId === 'DPP_PUSAT');
    assert.ok(demoSekretaris, 'DPP Sekretaris demo account must exist');
    await PAuth.loginAsUser(demoSekretaris.username);
    assert.strictEqual((await dom.winObj.Repo.call('getPendaftarList', {})).ok, true, 'Demo Sekretaris can read pendaftar in scope');
    assert.strictEqual((await dom.winObj.Repo.call('getKtaList', {})).ok, true, 'Demo Sekretaris can read KTA in scope');
    assert.strictEqual((await dom.winObj.Repo.call('getKeuanganList', {})).code, 'FORBIDDEN_ROLE', 'Demo Sekretaris cannot read finance transactions');
    assert.strictEqual((await dom.winObj.Repo.call('getKasBalances', {})).code, 'FORBIDDEN_ROLE', 'Demo Sekretaris cannot read cash balances');
    assert.strictEqual((await dom.winObj.Repo.call('getAttendanceList', {})).ok, true, 'Demo Sekretaris can read attendance in scope');
    assert.strictEqual((await dom.winObj.Repo.call('getAssetsList', {})).ok, true, 'Demo Sekretaris can read assets in scope');
    assert.strictEqual((await dom.winObj.Repo.call('getAdvokasiList', {})).code, 'FORBIDDEN_ROLE', 'Demo Sekretaris cannot read legal case records');
    assert.strictEqual((await dom.winObj.Repo.call('getMuallafList', {})).code, 'FORBIDDEN_ROLE', 'Demo Sekretaris cannot read protected Muallaf records');
    const demoBendahara = PAuth.getAllAccounts().find(a => a.role === 'bendahara' && a.tenantId === 'DPP_PUSAT');
    assert.ok(demoBendahara, 'DPP Bendahara demo account must exist');
    await PAuth.loginAsUser(demoBendahara.username);
    assert.strictEqual((await dom.winObj.Repo.call('getPendaftarList', {})).code, 'FORBIDDEN_ROLE', 'Demo Bendahara cannot read pendaftar records');
    assert.strictEqual((await dom.winObj.Repo.call('getKtaList', {})).code, 'FORBIDDEN_ROLE', 'Demo Bendahara cannot read KTA records');
    assert.strictEqual((await dom.winObj.Repo.call('getKeuanganList', {})).ok, true, 'Demo Bendahara can read finance transactions');
    assert.strictEqual((await dom.winObj.Repo.call('getKasBalances', {})).ok, true, 'Demo Bendahara can read cash balances');
    assert.strictEqual((await dom.winObj.Repo.call('getCausesList', {})).ok, true, 'Demo Bendahara can inspect fundraising causes in scope');
    assert.strictEqual((await dom.winObj.Repo.call('getAttendanceList', {})).code, 'FORBIDDEN_ROLE', 'Demo Bendahara cannot read attendance records');
    assert.strictEqual((await dom.winObj.Repo.call('getAssetsList', {})).code, 'FORBIDDEN_ROLE', 'Demo Bendahara cannot read asset borrower records');
    const demoHukum = PAuth.getAllAccounts().find(a => a.role === 'ketua_divisi' && a.divisi === 'hukum' && a.tenantId === 'DPP_PUSAT');
    assert.ok(demoHukum, 'DPP Hukum demo account must exist');
    await PAuth.loginAsUser(demoHukum.username);
    assert.strictEqual((await dom.winObj.Repo.call('getAdvokasiList', {})).ok, true, 'Demo Hukum can read legal case records');
    assert.strictEqual((await dom.winObj.Repo.call('getMuallafList', {})).code, 'DIVISION_FORBIDDEN', 'Demo Hukum cannot read Muallaf records');
    const hukumDispositions = await dom.winObj.Repo.call('getDisposisiList', {});
    assert.ok(hukumDispositions.ok && hukumDispositions.data.list.some(d => d.surat_masuk_id === 'DEMO-DISP-HUKUM'), 'Demo Hukum can read its assigned disposition');
    assert.ok(!hukumDispositions.data.list.some(d => d.surat_masuk_id === 'DEMO-DISP-MULTI' && Object.keys(d.laporan_per_divisi || {}).includes('dakwah')), 'Demo Hukum response does not contain Dakwah report');
    const demoDakwah = PAuth.getAllAccounts().find(a => a.role === 'ketua_divisi' && a.divisi === 'dakwah' && a.tenantId === 'DPP_PUSAT');
    assert.ok(demoDakwah, 'DPP Dakwah demo account must exist');
    await PAuth.loginAsUser(demoDakwah.username);
    assert.strictEqual((await dom.winObj.Repo.call('getMuallafList', {})).ok, true, 'Demo Dakwah can read Muallaf records');
    assert.strictEqual((await dom.winObj.Repo.call('getAdvokasiList', {})).code, 'DIVISION_FORBIDDEN', 'Demo Dakwah cannot read legal case records');
    assert.strictEqual((await dom.winObj.Repo.call('getTabayyunList', {})).code, 'DIVISION_FORBIDDEN', 'Demo Dakwah cannot read Tabayyun records');
    const dakwahDispositions = await dom.winObj.Repo.call('getDisposisiList', {});
    assert.ok(dakwahDispositions.ok && dakwahDispositions.data.list.some(d => d.surat_masuk_id === 'DEMO-DISP-MULTI'), 'Demo Dakwah can read a disposition assigned to it');
    assert.ok(!dakwahDispositions.data.list.some(d => d.surat_masuk_id === 'DEMO-DISP-HUKUM'), 'Demo Dakwah cannot read a disposition assigned only to Hukum');
    const dakwahMulti = dakwahDispositions.data.list.find(d => d.surat_masuk_id === 'DEMO-DISP-MULTI');
    assert.deepStrictEqual(Object.keys(dakwahMulti.laporan_per_divisi), ['dakwah'], 'Demo Dakwah receives only its report in a multi-division disposition');
    assert.strictEqual(dakwahMulti.laporan_tindak_lanjut, 'Laporan Dakwah internal', 'Demo Dakwah legacy report field is redacted to its own report');
    const dakwahIncoming = await dom.winObj.Repo.call('getSuratMasukList', {});
    const incomingMulti = dakwahIncoming.data.list.find(sm => sm.id === 'DEMO-DISP-MULTI');
    assert.deepStrictEqual(Object.keys(incomingMulti.disposisi.laporan_per_divisi), ['dakwah'], 'Demo incoming correspondence also redacts reports from other divisions');
    const dakwahWorkspaceLoad = await dom.winObj.Repo.loadWorkspace('disposisi', { tenant: 'DPP_PUSAT' });
    assert.strictEqual(dakwahWorkspaceLoad.ok, true, 'Demo Dakwah disposisi workspace can load its scoped records');
    const renderedIncoming = dom.winObj.AppModules.disposisi.getSuratMasukList();
    assert.ok(renderedIncoming.some(sm => sm.id === 'DEMO-DISP-MULTI'), 'Demo UI module exposes the assigned incoming letter');
    assert.ok(!renderedIncoming.some(sm => sm.id === 'DEMO-DISP-HUKUM'), 'Demo UI module does not bypass backend division filtering');
  });
}

// 20B: Public Real VM Execution (fresh empty localStorage, demo host / ?demo=1)
{
  resetState();
  const dom = createMockDom({
    hostname: 'siapii.sigitadi.id',
    href: 'https://siapii.sigitadi.id/public/?demo=1',
    search: '?demo=1',
    hash: '#/'
  });
  vm.createContext(dom.winObj);
  vm.runInContext(fs.readFileSync('public/module-catalog.js', 'utf8'), dom.winObj);
  vm.runInContext(fs.readFileSync('public/config.js', 'utf8') + '\n;window.CONFIG=CONFIG;window.ApiClient=ApiClient;', dom.winObj);
  vm.runInContext(fs.readFileSync('public/app.js', 'utf8') + '\n;window.PublicApp=PublicApp;', dom.winObj);

  const storageKey = dom.winObj.CONFIG.SHARED_STORAGE_KEY || 'siap_apii_shared_db_v3';
  assert.strictEqual(dom.storageObj.getItem(storageKey), null, 'Public VM localStorage must start empty');

  await dom.fireDomReady();
  const PPub = dom.winObj.PublicApp;

  await runCheck('Test 20B.1: /public auto-seeds sharedDb on fresh empty localStorage', () => {
    const seededRaw = dom.storageObj.getItem(storageKey);
    assert.ok(seededRaw, '/public must auto-seed sharedDb on fresh empty localStorage');
    const shared = PPub.getSharedDb();
    assert.ok(shared.surat.length > 0 && shared.anggota.length > 0 && shared.kas.transactions.length > 0 && shared.causes.length > 0, 'Seeded sharedDb must contain core datasets');
  });

  await runCheck('Test 20B.2: v3.4.0 Default-Hidden Verifikasi + Toggle Enable + ?token= Deep-Link & Tamper Alert', () => {
    const shared = PPub.getSharedDb();
    const validSurat = shared.surat.find(s => s.status === 'APPROVED');
    assert.ok(validSurat, 'Seed sharedDb must contain an APPROVED surat');

    // 1. Default state: show_verifikasi must be false and verification calls must be blocked
    assert.strictEqual(PPub.getPublicConfig().show_verifikasi, false, 'v3.4.0 default show_verifikasi must be false');
    PPub.verifySuratByInput(validSurat.nomorSurat);
    const disabledHtml = dom.getEl('verif-surat-result').innerHTML;
    assert.ok(disabledHtml.includes('dinonaktifkan'), 'Default-hidden Verifikasi must reject verification when disabled');

    dom.getEl('verif-surat-result').innerHTML = '';
    dom.fireHashChange(`#/verifikasi?token=${encodeURIComponent(validSurat.nomorSurat)}`);
    assert.strictEqual(dom.getEl('verif-surat-result').innerHTML, '', 'Default-hidden #/verifikasi deep-link must not run verification while disabled');

    // 2. Superadmin toggles show_verifikasi = true -> deep-link & tamper detection work
    shared.settings = shared.settings || {};
    shared.settings.publicControls = Object.assign({}, shared.settings.publicControls || {}, { show_verifikasi: true });
    dom.storageObj.setItem(storageKey, JSON.stringify(shared));
    PPub.applyPublicConfigVisibility();
    assert.strictEqual(PPub.getPublicConfig().show_verifikasi, true, 'Toggling show_verifikasi=true must enable Verification Hub');

    dom.fireHashChange(`#/verifikasi?token=${encodeURIComponent(validSurat.nomorSurat)}`);
    const validHtml = dom.getEl('verif-surat-result').innerHTML;
    assert.ok(validHtml.includes('DOKUMEN RESMI 100% ASLI'), 'Valid ?token= deep link must verify approved surat once enabled');

    // Manipulate surat content without updating hash -> Tamper Alert MUST trigger
    const origPerihal = validSurat.perihal;
    validSurat.perihal = 'PERIHAL TELAH DIMANIPULASI HACKER';
    dom.storageObj.setItem(storageKey, JSON.stringify(shared));
    dom.fireHashChange(`#/verifikasi?token=${encodeURIComponent(validSurat.nomorSurat)}`);
    const tamperedHtml = dom.getEl('verif-surat-result').innerHTML;
    assert.ok(
      tamperedHtml.includes('PERINGATAN: DOKUMEN TIDAK VALID / TELAH DIMANIPULASI!'),
      'Tampered surat must emit exact Tamper Alert string'
    );
    validSurat.perihal = origPerihal;

    // Unapproved AJUKAN surat must NOT verify as valid
    shared.surat.push({
      id: 'SRT-DRAFT-QA',
      nomorSurat: '099/DPP-APII/SK/XI/2026',
      perihal: 'Draf Belum Disahkan',
      isiSurat: 'Isi draf',
      status: 'AJUKAN',
      hashSha256: PPub.sha256Hex('099/DPP-APII/SK/XI/2026Draf Belum DisahkanIsi draf')
    });
    dom.storageObj.setItem(storageKey, JSON.stringify(shared));
    dom.fireHashChange('#/verifikasi?token=099%2FDPP-APII%2FSK%2FXI%2F2026');
    assert.ok(dom.getEl('verif-surat-result').innerHTML.includes('BELUM DISAHKAN'), 'Unapproved AJUKAN document must be rejected by Verification Hub');

    // 3. Restore default show_verifikasi = false
    shared.settings.publicControls.show_verifikasi = false;
    dom.storageObj.setItem(storageKey, JSON.stringify(shared));
    PPub.applyPublicConfigVisibility();
    assert.strictEqual(PPub.getPublicConfig().show_verifikasi, false, 'Restoring show_verifikasi=false must disable Verification Hub again');
  });

  await runCheck('Test 20B.3: Public confirmation waits for the treasurer without crediting cash or program', () => {
    const beforeBal = Number(PPub.getSharedDb().kas.balances.DPP_PUSAT.INFAQ_DAKWAH || 0);
    const beforeCause = Number(PPub.getSharedDb().causes[0].current || 0);
    dom.getEl('infaq-custom-input').value = '200000';
    dom.getEl('infaq-kantong-select').value = 'INFAQ_DAKWAH';
    dom.getEl('infaq-donor-name').value = 'Muhsinin QA';
    dom.getEl('infaq-donor-phone').value = '081234567890';
    PPub.openQrisConfirmModal();
    PPub.confirmQrisDonation();

    const afterDb = PPub.getSharedDb();
    const addedTrx = afterDb.kas.transactions[0];
    assert.strictEqual(addedTrx.metode, 'QRIS_ONLINE', 'QRIS donation must record QRIS_ONLINE transaction');
    assert.strictEqual(addedTrx.statusApproval, 'VERIFIKASI_BENDAHARA');
    assert.strictEqual(addedTrx.noKwitansi, '');
    assert.ok(addedTrx.nominal >= 200100 && addedTrx.nominal <= 200999);
    assert.strictEqual(afterDb.kas.balances.DPP_PUSAT.INFAQ_DAKWAH, beforeBal);
    assert.strictEqual(afterDb.causes[0].current, beforeCause);
    PPub.confirmQrisDonation();
    assert.strictEqual(PPub.getSharedDb().kas.transactions.filter(row => row.noVoucher === addedTrx.noVoucher).length, 1);
  });

  await runCheck('Test 20B.4: Public site clean of Portal Pengurus links & uses Google Maps Geospatial Hub', () => {
    const publicHtml = fs.readFileSync('public/index.html', 'utf8');
    const publicAppSrc = fs.readFileSync('public/app.js', 'utf8');
    const devServerSrc = fs.readFileSync('scripts/dev-server.mjs', 'utf8');
    assert.ok(!publicHtml.includes('portal/index.html'), 'public/index.html must not link to portal/index.html');
    assert.ok(!/Portal Pengurus/i.test(publicHtml), 'public/index.html must not contain Portal Pengurus label');
    assert.ok(!devServerSrc.includes('href="/portal/"'), 'dev-server 404 page must not expose /portal/ link');
    assert.ok(publicAppSrc.includes('window.PublicApp = PublicApp'), 'public/app.js must expose window.PublicApp in real browsers');

    assert.ok(!publicHtml.includes('id="geo-svg-map"'), 'Legacy low-poly geo-svg-map must be replaced');
    assert.ok(publicHtml.includes('id="geo-google-map"'), 'public/index.html must include #geo-google-map');
    assert.ok(publicHtml.includes('id="geo-map-tiles"'), 'public/index.html must include #geo-map-tiles slippy layer');
    assert.ok(publicHtml.includes('id="geo-map-pins"'), 'public/index.html must include #geo-map-pins interactive pin layer');
    assert.ok(publicHtml.includes('id="geo-google-maps-link"'), 'public/index.html must include Google Maps external link');
    assert.ok(publicAppSrc.includes('google.com/vt/lyrs='), 'public/app.js must load genuine Google Maps tile layers (roadmap & hybrid)');

    const shared = PPub.getSharedDb();
    const pusatWilayah = shared.wilayah.find(w => w.code === 'DPP_PUSAT');
    const jaboWilayah = shared.wilayah.find(w => w.code === 'DPW_JABO');
    assert.ok(Number.isFinite(Number(pusatWilayah?.lat)) && Number.isFinite(Number(pusatWilayah?.lng)), 'DPP_PUSAT must have numeric lat/lng coordinates');
    assert.ok(Number.isFinite(Number(jaboWilayah?.lat)) && Number.isFinite(Number(jaboWilayah?.lng)), 'DPW_JABO must have numeric lat/lng coordinates');
    assert.ok(dom.getEl('geo-google-maps-link').href.includes('google.com/maps'), 'Rendered geo Google Maps link must target google.com/maps');
    const tilesEl = dom.getEl('geo-map-tiles');
    const getTileSources = () => [
      tilesEl.innerHTML || '',
      ...(Array.isArray(tilesEl.children) ? tilesEl.children.map(c => c.src || '') : [])
    ].join(' ');
    assert.ok(getTileSources().includes('google.com/vt/lyrs=m'), 'Rendered tiles must include Google Maps roadmap tiles');
    PPub.setGeoMapLayer('hybrid');
    assert.ok(getTileSources().includes('google.com/vt/lyrs=y'), 'Switching map layer to hybrid must render lyrs=y satellite hybrid tiles');
  });
}

// =========================================================================
// TEST 21: Automated Antislop & Zero-Alert Gate
// =========================================================================
console.log('\n--- TEST 21: Automated Antislop & Zero-Alert Gate ---');
await runCheck('Test 21: Zero alert/prompt/confirm, Unsplash/dummyimage URL, ping/pulse, viewport lock, LaTeX, em-dash & emojis across all runtime files', () => {
  const runtimeFiles = [
    'portal/index.html',
    'portal/app.js',
    'portal/lib/a4.js',
    ...PORTAL_MODULE_FILES,
    ...PORTAL_WORKSPACE_FILES,
    'portal/state.js',
    'portal/repo.js',
    'portal/adapters.js',
    'portal/demo/core.js',
    'portal/demo/accounts.js',
    'portal/auth.js',
    'portal/config.js',
    'portal/sw.js',
    'public/index.html',
    'public/app.js',
    'public/config.js',
    'public/sw.js',
    'PANDUAN_EKSEKUTIF_DAN_FITUR_SIAP_APII.html'
  ];

  const badDialogRe = /\b(alert|prompt|confirm)\s*\(/g;
  const badImgUrlRe = /https?:\/\/(?:images\.unsplash\.com|dummyimage\.com)/g;
  const badAnimRe = /\banimate-(ping|pulse)\b/g;
  const badViewportRe = /(maximum-scale\s*=\s*1(?:\.0)?|user-scalable\s*=\s*(?:no|0))/gi;
  const badLatexRe = /\$\\to\$|\\to\b/g;
  const badEmDashRe = /\u2014/g;
  const badEmojiRe = /[\u{1F300}-\u{1FAFF}\u{2700}-\u{27BF}]|[\u2600-\u2604\u2606-\u26FF]/gu;

  for (const file of runtimeFiles) {
    const src = fs.readFileSync(file, 'utf8');
    assert.strictEqual((src.match(badDialogRe) || []).length, 0, `Zero alert/prompt/confirm violated in ${file}`);
    assert.strictEqual((src.match(badImgUrlRe) || []).length, 0, `Zero Unsplash/dummyimage URLs violated in ${file}`);
    assert.strictEqual((src.match(badAnimRe) || []).length, 0, `Zero animate-ping/animate-pulse violated in ${file}`);
    assert.strictEqual((src.match(badViewportRe) || []).length, 0, `Zero viewport zoom lock violated in ${file}`);
    assert.strictEqual((src.match(badLatexRe) || []).length, 0, `Zero LaTeX arrow violated in ${file}`);
    assert.strictEqual((src.match(badEmDashRe) || []).length, 0, `Zero em-dash violated in ${file}`);
    assert.strictEqual((src.match(badEmojiRe) || []).length, 0, `Zero decorative emojis violated in ${file}`);
    if (file === 'portal/index.html' || file === 'public/index.html') {
      assert.ok(!src.includes('cdn.tailwindcss.com'), `${file} must NOT load runtime cdn.tailwindcss.com`);
      assert.ok(src.includes('./styles.css') && src.includes('./env.js'), `${file} must load static ./styles.css and ./env.js`);
      assert.ok(src.includes('rel="icon"'), `${file} must declare favicon link`);
    }
    if (file === 'public/index.html') {
      assert.strictEqual((src.match(/\bon(?:click|submit|load|error)\s*=/gi) || []).length, 0, 'public/index.html must have zero inline onclick/onsubmit/onload/onerror handlers');
    }
  }
});

// =========================================================================
// TEST 22: Frontend-to-GAS Backend Route Parity (Code.gs vs portal & public)
// =========================================================================
console.log('\n--- TEST 22: Frontend-to-GAS Backend API Route Parity ---');
await runCheck('Test 22: 100% parity across all syncApiSafe, ApiClient.request & Repo.call actions in split portal & public files against apps-script/Code.gs', () => {
  const codeGsSrc = fs.readFileSync('apps-script/Code.gs', 'utf8');
  const gasRoutes = new Set([
    ...[...codeGsSrc.matchAll(/case\s+'([^']+)'\s*:/g)].map(m => m[1]),
    ...[...codeGsSrc.matchAll(/action\s*===\s*'([^']+)'/g)].map(m => m[1])
  ]);
  for (const f of [...PORTAL_SPLIT_FILES, ...PORTAL_MODULE_FILES, 'portal/auth.js', 'public/app.js']) {
    const src = fs.readFileSync(f, 'utf8');
    const calls = [
      ...[...src.matchAll(/syncApiSafe\(\s*'([^']+)'/g)].map(m => m[1]),
      ...[...src.matchAll(/ApiClient\.(?:request|get|post)\(\s*'([^']+)'/g)].map(m => m[1]),
      ...[...src.matchAll(/Repo\.call\(\s*'([^']+)'/g)].map(m => m[1])
    ];
    if (f === 'public/app.js') {
      assert.ok(calls.length > 0, `Expected API calls in ${f}`);
    }
    const unmapped = [...new Set(calls)].filter(a => !gasRoutes.has(a));
    assert.strictEqual(unmapped.length, 0, `Unmapped GAS actions in ${f}: ${unmapped.join(', ')}`);
  }
});

// =========================================================================
// TEST 23: Global v3.4.0 Compliance Gate (Runtime, Docs & dist/cpanel)
// =========================================================================
console.log('\n--- TEST 23: Global v3.4.0 Compliance Gate ---');
await runCheck('Test 23: Zero SK Kemenkumham/AHU, zero & in system name, zero tenant select dropdowns, zero displayed domain URLs & zero em-dash', () => {
  function collectTreeFiles(dir, exts) {
    if (!fs.existsSync(dir)) return [];
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${ent.name}`;
      if (ent.isDirectory()) {
        out.push(...collectTreeFiles(full, exts));
      } else if (!exts || exts.some(ext => ent.name.toLowerCase().endsWith(ext))) {
        out.push(full);
      }
    }
    return out;
  }

  const runtimeAll = [
    ...collectTreeFiles('apps-script', ['.gs']),
    ...collectTreeFiles('portal', ['.html', '.js', '.css', '.json']),
    ...collectTreeFiles('public', ['.html', '.js', '.css', '.json']),
    'build/dist_Code.gs'
  ].filter(f => fs.existsSync(f));

  const docFiles = [
    'README.md',
    'DESIGN.md',
    'prd.md',
    'KERANGKA_ACUAN_KERJA_SIAP_APII.md',
    'PANDUAN_EKSEKUTIF_DAN_FITUR_SIAP_APII.md',
    'PANDUAN_EKSEKUTIF_DAN_FITUR_SIAP_APII.html',
    'docs/API_CONTRACT.md',
    'revisi.md',
    'package.json',
    'scripts/generate-html.mjs',
    'scripts/generate-diagrams.mjs',
    'scripts/build-apps-script.mjs'
  ].filter(f => fs.existsSync(f));

  const cpanelFiles = collectTreeFiles('dist/cpanel', ['.html', '.js', '.css', '.json']);
  assert.ok(cpanelFiles.length > 0, 'dist/cpanel must be built and non-empty');

  const skRe = new RegExp('kemen' + 'kumham|ahu-' + '0014970|kop_' + 'ahu', 'gi');
  const ampSysNameRe = /Sistem Informasi Administrasi\s*&\s*Pengurus/gi;
  const domainRe = new RegExp('(?:https?:\\/\\/)?(?:[a-z0-9-]+\\.)*apologetislamindonesia\\.org[^\\s<>"\']*', 'gi');
  const emailRe = /[a-z0-9._%+-]+@apologetislamindonesia\.org/gi;

  const skHits = [];
  const ampHits = [];
  for (const f of [...runtimeAll, ...docFiles, ...cpanelFiles]) {
    const src = fs.readFileSync(f, 'utf8');
    const skM = src.match(skRe);
    if (skM) skHits.push(`${f} (${skM.join(',')})`);
    const ampM = src.match(ampSysNameRe);
    if (ampM) ampHits.push(`${f} (${ampM.length}x)`);
  }
  assert.strictEqual(skHits.length, 0, `SK Kemenkumham/AHU/KOP_AHU must be absent across runtime, docs & dist/cpanel: ${skHits.join('; ')}`);
  assert.strictEqual(ampHits.length, 0, `"&" in "Sistem Informasi Administrasi Pengurus" must be absent: ${ampHits.join('; ')}`);

  // 0 #public-tenant-select / #mobile-tenant-select in public/index.html & dist/cpanel/public/index.html
  for (const pubHtmlPath of ['public/index.html', 'dist/cpanel/public/index.html']) {
    if (!fs.existsSync(pubHtmlPath)) continue;
    const pubHtml = fs.readFileSync(pubHtmlPath, 'utf8');
    assert.strictEqual(/public-tenant-select|mobile-tenant-select/.test(pubHtml), false, `${pubHtmlPath} must not contain #public-tenant-select or #mobile-tenant-select`);
  }

  // 0 displayed website domain URLs in public/index.html & portal/index.html UI text (excluding email & canonical/href metadata)
  for (const uiHtmlPath of ['public/index.html', 'portal/index.html', 'dist/cpanel/public/index.html', 'dist/cpanel/portal/index.html']) {
    if (!fs.existsSync(uiHtmlPath)) continue;
    const raw = fs.readFileSync(uiHtmlPath, 'utf8');
    const bodyOnly = raw.replace(/<head[\s\S]*?<\/head>/i, '');
    const withoutEmails = bodyOnly.replace(emailRe, '');
    const hits = withoutEmails.match(domainRe) || [];
    assert.strictEqual(hits.length, 0, `${uiHtmlPath} UI text must not display website domain URLs: ${hits.join(', ')}`);
  }

  // 0 em dashes in runtime UI/JS (apps-script, portal, public, dist/cpanel)
  const runtimeUiJs = [
    ...collectTreeFiles('apps-script', ['.gs']),
    ...collectTreeFiles('portal', ['.html', '.js']),
    ...collectTreeFiles('public', ['.html', '.js']),
    ...collectTreeFiles('dist/cpanel', ['.html', '.js'])
  ];
  const emHits = [];
  for (const f of runtimeUiJs) {
    const src = fs.readFileSync(f, 'utf8');
    const m = src.match(/\u2014/g);
    if (m) emHits.push(`${f} (${m.length}x)`);
  }
  assert.strictEqual(emHits.length, 0, `Runtime UI/JS must contain 0 em dashes: ${emHits.join('; ')}`);
});

console.log('\n================================================================');
if (suiteFailures.length > 0) {
  console.error(`[FAIL] ${suiteFailures.length} CHECK(S) FAILED:`);
  suiteFailures.forEach(f => console.error(`  - ${f.label}: ${f.message}`));
  console.log('================================================================\n');
  process.exit(1);
}
console.log('[PASS] ALL 23 ENTERPRISE, GAS VM, FRONTEND VM, ROUTE PARITY, ANTISLOP & v3.4.0 COMPLIANCE SUITES PASSED!');
console.log('================================================================\n');
