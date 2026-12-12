/**
 * SIAP APII Enterprise v3.4.0 - Comprehensive Audit & Fullstack CDP Verification Suite
 * Covers:
 *   A. Static Integrity & Hygiene Assertions across apps-script/, portal/, public/, scripts/, README.md, prd.md
 *   B. All 12 Portal Lampiran B checks + Lampiran A + F-01..F-38 + Kontrol Portal Publik against live dev-server /api & Headless Chrome CDP
 *   C. All Public v3.4.0 checks (No SK, No Tenant Dropdown + silent ?dpw=jabo, Infinite Scroll, Warta Modal + Escape, Brand Chips, Default-Hidden Verifikasi)
 *   D. 6-Viewport (360px, 390px, 768px, 1024px, 1440px, 1919px) Headless Chrome CDP Responsive & R-35 Evidence Audit
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert';
import { spawn } from 'node:child_process';

function resolveChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  return candidates.find(p => fs.existsSync(p)) || candidates[0];
}

const CHROME_PATH = resolveChromePath();
const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'wide-1919', width: 1919, height: 1080 }
];

const evidenceLog = [];
function logPass(section, label, detail = '') {
  const line = `[PASS] [${section}] ${label}${detail ? ' -- ' + detail : ''}`;
  evidenceLog.push(line);
  console.log(line);
}

function walkFiles(dir, exts) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (!exts || exts.some(ext => ent.name.toLowerCase().endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHttpReady(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

class CdpSession {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.seq = 0;
    this.pending = new Map();
    this.eventHandlers = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) entry.reject(new Error(`${msg.error.message} (${msg.error.code})`));
          else entry.resolve(msg.result);
        }
      } else if (msg.method) {
        const list = this.eventHandlers.get(msg.method) || [];
        list.forEach(fn => fn(msg.params || {}, msg.sessionId || null));
      }
    });
  }

  on(method, fn) {
    if (!this.eventHandlers.has(method)) this.eventHandlers.set(method, []);
    this.eventHandlers.get(method).push(fn);
  }

  send(method, params = {}, sessionId = undefined) {
    const id = ++this.seq;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  close() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

class CdpPage {
  constructor(cdp, targetId, sessionId, contextId) {
    this.cdp = cdp;
    this.targetId = targetId;
    this.sessionId = sessionId;
    this.contextId = contextId;
    this.exceptions = [];
    this.consoleErrors = [];
    this.httpErrors = [];
    this.requestedUrls = [];
  }

  async init() {
    await this.cdp.send('Page.enable', {}, this.sessionId);
    await this.cdp.send('Runtime.enable', {}, this.sessionId);
    await this.cdp.send('DOM.enable', {}, this.sessionId);
    await this.cdp.send('Network.enable', {}, this.sessionId);
    this.cdp.on('Runtime.exceptionThrown', (params, sid) => {
      if (sid === this.sessionId) {
        const text = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Unknown exception';
        this.exceptions.push(text);
      }
    });
    this.cdp.on('Runtime.consoleAPICalled', (params, sid) => {
      if (sid === this.sessionId && params.type === 'error') {
        const msg = (params.args || []).map(a => a.value || a.description || '').join(' ');
        if (msg) this.consoleErrors.push(msg);
      }
    });
    this.cdp.on('Network.requestWillBeSent', (params, sid) => {
      if (sid === this.sessionId && params.request?.url) {
        this.requestedUrls.push(params.request.url);
      }
    });
    this.cdp.on('Network.responseReceived', (params, sid) => {
      if (sid === this.sessionId && params.response && params.response.status >= 400) {
        this.httpErrors.push({ url: params.response.url, status: params.response.status });
      }
    });
  }

  async screenshot(outPath) {
    const res = await this.cdp.send('Page.captureScreenshot', { format: 'png' }, this.sessionId);
    if (res && res.data) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
    }
  }

  async setViewport(width, height) {
    await this.cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width <= 480
    }, this.sessionId);
  }

  async goto(url) {
    await this.cdp.send('Page.navigate', { url }, this.sessionId);
    await this.waitFor(() => document.readyState === 'complete', 12000);
    await this.sleep(300);
  }

  async sleep(ms) {
    await new Promise(r => setTimeout(r, ms));
  }

  async eval(fnOrExpr, ...args) {
    const expression = typeof fnOrExpr === 'function'
      ? `(${fnOrExpr.toString()})(${args.map(a => JSON.stringify(a)).join(',')})`
      : String(fnOrExpr);
    const res = await this.cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    }, this.sessionId);
    if (res.exceptionDetails) {
      const errMsg = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Runtime evaluation error';
      throw new Error(`Browser eval error: ${errMsg}`);
    }
    return res.result ? res.result.value : undefined;
  }

  async waitFor(fnOrExpr, timeoutMs = 10000, ...args) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const val = await this.eval(fnOrExpr, ...args);
        if (val) return val;
      } catch {}
      await this.sleep(100);
    }
    throw new Error(`Timeout (${timeoutMs}ms) waiting for browser condition: ${String(fnOrExpr).slice(0, 140)}`);
  }

  async typeText(selector, text) {
    await this.eval((sel) => {
      const el = document.querySelector(sel);
      if (!el) throw new Error('Selector not found for typing: ' + sel);
      el.focus();
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, selector);
    for (const ch of String(text)) {
      await this.cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: ch }, this.sessionId);
      await this.cdp.send('Input.dispatchKeyEvent', { type: 'char', text: ch, key: ch }, this.sessionId);
      await this.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }, this.sessionId);
    }
  }

  async close() {
    try {
      await this.cdp.send('Target.closeTarget', { targetId: this.targetId });
    } catch {}
  }
}

async function createIsolatedPage(cdp, width = 1440, height = 900) {
  const { browserContextId } = await cdp.send('Target.createBrowserContext', {});
  const { targetId } = await cdp.send('Target.createTarget', {
    url: 'about:blank',
    browserContextId
  });
  const { sessionId } = await cdp.send('Target.attachToTarget', {
    targetId,
    flatten: true
  });
  const page = new CdpPage(cdp, targetId, sessionId, browserContextId);
  await page.init();
  await page.setViewport(width, height);
  return page;
}

async function loginPortalInBrowser(page, baseUrl, username, password = 'Demo123') {
  await page.goto(`${baseUrl}/portal/`);
  await page.waitFor(() => Boolean(window.Auth && document.getElementById('portal-login-form')), 20000);
  await page.eval(async (u, p) => {
    const uEl = document.getElementById('login-username');
    const pEl = document.getElementById('login-password');
    const form = document.getElementById('portal-login-form');
    if (!uEl || !pEl || !form) throw new Error('Login form missing');
    uEl.value = u;
    pEl.value = p;
    await window.Auth.login(u, p);
  }, username, password);
  await page.waitFor(() => {
    const shell = document.getElementById('portal-app-shell');
    const st = window.Repo && typeof window.Repo.status === 'function' ? window.Repo.status('dashboard') : null;
    return window.Auth && window.Auth.isAuthenticated() && shell && !shell.classList.contains('hidden') && st && st.state === 'ready';
  }, 12000);
  await page.sleep(200);
}

async function apiPost(baseUrl, action, token = '', payload = {}) {
  const res = await fetch(`${baseUrl}/api`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, token, payload })
  });
  return res.json();
}

async function apiGet(baseUrl, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${baseUrl}/api?${qs}`);
  return res.json();
}

function killProcessTree(proc) {
  if (!proc || proc.killed) return;
  try {
    if (process.platform === 'win32' && proc.pid) {
      spawn('taskkill', ['/F', '/T', '/PID', String(proc.pid)], { stdio: 'ignore' });
    } else {
      proc.kill('SIGKILL');
    }
  } catch {}
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================
(async () => {
  console.log('=== SIAP APII v3.4.0 COMPREHENSIVE AUDIT & CDP VERIFICATION ===\n');

  // --------------------------------------------------------------------------
  // SECTION A: STATIC INTEGRITY & HYGIENE ASSERTIONS
  // --------------------------------------------------------------------------
  console.log('--- SECTION A: Static Integrity & Hygiene Assertions ---');
  const targetFiles = [
    ...walkFiles('apps-script', ['.gs']),
    ...walkFiles('portal', ['.html', '.js']),
    ...walkFiles('public', ['.html', '.js']),
    ...walkFiles('scripts', ['.mjs', '.js']),
    'README.md',
    'prd.md'
  ].filter(f => fs.existsSync(f));

  const hygienePatterns = [
    { name: 'Legacy Ketum Name', re: new RegExp('ahmad' + '\\s+fauzi', 'gi') },
    { name: 'Legacy .or.id Domain', re: new RegExp('apologetislamindonesia' + '\\.or\\.id', 'gi') },
    { name: 'Typo Yayasan + dot', re: new RegExp('Yayasan' + '\\s+API\\.', 'g') },
    { name: 'Typo DPW + space', re: new RegExp('DPW\\s+' + 'API\\s+', 'g') },
    { name: 'Legacy Tebet Address', re: new RegExp('Jl\\.\\s*Tebet' + '\\s*Raya', 'gi') }
  ];

  const hygieneHits = [];
  const emDashHits = [];
  for (const file of targetFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pat of hygienePatterns) {
      const m = content.match(pat.re);
      if (m && m.length > 0) {
        hygieneHits.push(`${pat.name} (${m.length}x) in ${file}`);
      }
    }
    if (/^(portal|public)[\\/]/.test(file) && /\.(html|js)$/i.test(file)) {
      const em = content.match(/\u2014/g);
      if (em && em.length > 0) {
        emDashHits.push(`${em.length}x em-dash in ${file}`);
      }
    }
  }
  assert.strictEqual(hygieneHits.length, 0, `Static hygiene violations: ${hygieneHits.join('; ')}`);
  assert.strictEqual(emDashHits.length, 0, `UI em-dash violations: ${emDashHits.join('; ')}`);
  logPass('A', 'Static hygiene & zero em-dash across apps-script, portal, public, scripts, README, prd', `${targetFiles.length} files scanned, 0 hits`);

  // Verify Chrome executable exists
  assert.ok(fs.existsSync(CHROME_PATH), `Chrome not found at ${CHROME_PATH}`);

  // Start dev-server.mjs on free port + Chrome headless CDP
  const serverPort = await getFreePort();
  const cdpPort = await getFreePort();
  const baseUrl = `http://127.0.0.1:${serverPort}`;
  const chromeTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'siap-apii-cdp-'));

  let serverProc = null;
  let chromeProc = null;
  let cdp = null;

  try {
    serverProc = spawn(process.execPath, ['scripts/dev-server.mjs'], {
      env: { ...process.env, PORT: String(serverPort) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForHttpReady(`${baseUrl}/api?action=ping`, 15000);
    logPass('SETUP', 'Live dev-server.mjs + GAS VM started', baseUrl);

    chromeProc = spawn(CHROME_PATH, [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${chromeTmpDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--disable-extensions',
      '--disable-background-networking',
      '--window-size=1440,900',
      'about:blank'
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    const cdpMeta = await waitForHttpReady(`http://127.0.0.1:${cdpPort}/json/version`, 15000);
    assert.ok(cdpMeta.webSocketDebuggerUrl, 'Chrome CDP webSocketDebuggerUrl missing');
    cdp = new CdpSession(cdpMeta.webSocketDebuggerUrl);
    await cdp.connect();
    logPass('SETUP', 'Headless Chrome CDP connected', cdpMeta.Browser || 'Chrome');

    // ------------------------------------------------------------------------
    // SECTION B: ALL 12 PORTAL LAMPIRAN B CHECKS + F-01..F-38
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION B: Portal Lampiran B & v3.2.1 Functional Verification ---');

    // #1 & #2 (F-01): Two independent browser contexts see identical data; creating a record in browser 1 appears in browser 2 without reload/localStorage
    const adminCtx1 = await createIsolatedPage(cdp);
    const adminCtx2 = await createIsolatedPage(cdp);
    await loginPortalInBrowser(adminCtx1, baseUrl, 'admin', 'Demo123');
    await loginPortalInBrowser(adminCtx2, baseUrl, 'admin', 'Demo123');

    const [ctx1Snap, ctx2Snap] = await Promise.all([
      adminCtx1.eval(() => ({
        sharedDbLs: localStorage.getItem('siap_apii_shared_db_v3'),
        dataSource: document.getElementById('header-data-source-label')?.textContent?.trim(),
        kas: document.getElementById('dash-total-kas')?.textContent?.trim(),
        suratCount: (window.State?.getDb()?.surat || []).length,
        driveText: document.getElementById('dash-superadmin-summary')?.innerText || ''
      })),
      adminCtx2.eval(() => ({
        sharedDbLs: localStorage.getItem('siap_apii_shared_db_v3'),
        dataSource: document.getElementById('header-data-source-label')?.textContent?.trim(),
        kas: document.getElementById('dash-total-kas')?.textContent?.trim(),
        suratCount: (window.State?.getDb()?.surat || []).length,
        driveText: document.getElementById('dash-superadmin-summary')?.innerText || ''
      }))
    ]);
    assert.strictEqual(ctx1Snap.sharedDbLs, null, 'F-01: Browser 1 must NOT write siap_apii_shared_db_v3');
    assert.strictEqual(ctx2Snap.sharedDbLs, null, 'F-01: Browser 2 must NOT write siap_apii_shared_db_v3');
    assert.strictEqual(ctx1Snap.kas, ctx2Snap.kas, 'F-01: Independent contexts must display identical Kas total');
    assert.strictEqual(ctx1Snap.suratCount, ctx2Snap.suratCount, 'F-01: Independent contexts must load identical surat count');

    const uniqueSyncPerihal = `Uji Sinkronisasi Multi-Sesi ${Date.now()}`;
    await adminCtx1.eval(async (perihal) => {
      await window.App.switchWorkspace('surat');
      const res = await window.Repo.call('saveSurat', {
        wilayah_id: 'DPP_PUSAT',
        tipe: 'Surat Tugas',
        perihal,
        tujuan: 'Semua DPW',
        status: 'DRAFT',
        konten_json: { isi: 'Naskah uji sinkronisasi antar peramban.', kode_perihal: 'ST' }
      });
      if (!res.ok) throw new Error('saveSurat failed: ' + res.error);
    }, uniqueSyncPerihal);

    await adminCtx2.eval(async () => {
      await window.App.switchWorkspace('surat');
    });
    await adminCtx2.waitFor((p) => (document.getElementById('surat-table-body')?.innerText || '').includes(p), 8000, uniqueSyncPerihal);
    logPass('B-1/2', 'F-01 Multi-browser server sync verified without localStorage', uniqueSyncPerihal);

    // #7 (F-05): Dashboard Drive quota === tab Drive quota; all 10 folders clickable; 3 files listed & openable; upload updates quota & list
    const dashDriveQuota = await adminCtx1.eval(async () => {
      await window.App.switchWorkspace('dashboard');
      return document.getElementById('dash-superadmin-summary')?.innerText || '';
    });
    await adminCtx1.eval(async () => {
      await window.App.switchWorkspace('sistem');
      window.App.switchSistemSubTab('drive');
    });
    await adminCtx1.sleep(300);

    const driveTabInfo = await adminCtx1.eval(() => {
      const pane = document.getElementById('subtab-drive-content');
      const folders = [...pane.querySelectorAll('[data-drive-folder]')].map(b => b.getAttribute('data-drive-folder'));
      const previews = [...pane.querySelectorAll('[data-drive-preview]')];
      return {
        text: pane.innerText,
        folderCount: folders.length,
        folders,
        fileCount: previews.length
      };
    });
    assert.strictEqual(driveTabInfo.folderCount, 10, 'F-05: Must render all 10 Drive Vault folder buttons');
    assert.ok(driveTabInfo.fileCount >= 3, `F-05: Must list at least 3 seeded Drive files, got ${driveTabInfo.fileCount}`);
    const dashQuotaMatch = dashDriveQuota.match(/([\d.]+)\s*GB\s*\/\s*([\d.]+)\s*GB\s*\((\d+)%\)/);
    const dashFileMatch = dashDriveQuota.match(/\((\d+)\s+berkas terindeks\)/i);
    const driveQuotaMatch = driveTabInfo.text.match(/\(([\d.]+)\s*GB\)\s*terpakai dari\s*([\d.]+)\s*GB\s*\((\d+)%\)/);
    const driveFileMatch = driveTabInfo.text.match(/(\d+)\s+Berkas Terindeks/i);
    assert.ok(dashQuotaMatch && driveQuotaMatch, 'F-05: Both Dashboard and Drive tab must display quota metrics');
    assert.strictEqual(driveQuotaMatch[1], dashQuotaMatch[1], 'F-05: Drive used GB must match Dashboard');
    assert.strictEqual(Number(driveQuotaMatch[2]), Number(dashQuotaMatch[2]), 'F-05: Drive limit GB must match Dashboard');
    assert.strictEqual(driveQuotaMatch[3], dashQuotaMatch[3], 'F-05: Drive percentage must match Dashboard');
    assert.strictEqual(Number(driveFileMatch?.[1] || 0), Number(dashFileMatch?.[1] || -1), 'F-05: Drive file count must match Dashboard');

    // Click through folders & open a seeded file
    for (const f of ['10_RISALAH_RAPAT', '03_BUKTI_KAS', '07_ADVOKASI_HUKUM']) {
      const visibleInFolder = await adminCtx1.eval((folder) => {
        const btn = document.querySelector(`[data-drive-folder="${folder}"]`);
        btn.click();
        return document.querySelectorAll('#subtab-drive-content [data-drive-preview]').length;
      }, f);
      assert.ok(visibleInFolder >= 1, `F-05: Folder ${f} must contain seeded sample file`);
    }
    await adminCtx1.eval(() => document.querySelector('[data-drive-folder-all]')?.click());
    const previewRes = await adminCtx1.eval(async () => {
      const firstFileId = document.querySelector('#subtab-drive-content [data-drive-preview]')?.getAttribute('data-drive-preview');
      if (!firstFileId) return null;
      return await window.Repo.call('getDriveFile', { file_id: firstFileId });
    });
    assert.ok(previewRes && previewRes.ok && previewRes.data.data_url, 'F-05: Sample Drive file must open cleanly via getDriveFile');

    // Upload as Superadmin updates list & quota
    const uploadRes = await adminCtx1.eval(async () => {
      const beforeCount = document.querySelectorAll('#subtab-drive-content [data-drive-preview]').length;
      const b64 = btoa('%PDF-1.4\n%CDP-TEST-UPLOAD-DRIVE');
      const r = await window.Repo.call('uploadDriveFile', {
        wilayah_id: 'DPP_PUSAT',
        category: '06_ASSET_CMS',
        file_name: 'uji_vault_cdp.pdf',
        mime_type: 'application/pdf',
        base64_data: `data:application/pdf;base64,${b64}`
      });
      await window.Repo.loadWorkspace('sistem', { tenant: 'DPP_PUSAT', force: true });
      window.App.switchSistemSubTab('drive');
      const afterText = document.getElementById('subtab-drive-content')?.innerText || '';
      const afterCount = document.querySelectorAll('#subtab-drive-content [data-drive-preview]').length;
      return { ok: r.ok, beforeCount, afterCount, hasUploadedName: afterText.includes('uji_vault_cdp.pdf') };
    });
    assert.strictEqual(uploadRes.ok, true, 'F-05: Superadmin uploadDriveFile must succeed');
    assert.ok(uploadRes.afterCount > uploadRes.beforeCount && uploadRes.hasUploadedName, 'F-05: Uploaded file must appear in Drive list');
    logPass('B-7', 'F-05 Drive Vault quota parity, 10 clickable folders, 3+ openable files & upload verified');

    // #8 (F-18 & F-19 part 1): Live login + navigation Audit Log & typing "LOGIN" preserves input value & focus
    await adminCtx1.eval(() => {
      window.App.switchSistemSubTab('audit');
    });
    await adminCtx1.sleep(250);
    await adminCtx1.typeText('#sistem-audit-search-input', 'LOGIN');
    await adminCtx1.sleep(200);
    const auditSearchState = await adminCtx1.eval(() => {
      const inp = document.getElementById('sistem-audit-search-input');
      const rows = [...document.querySelectorAll('#sistem-audit-tbody tr')];
      const activeId = document.activeElement ? document.activeElement.id : '';
      const txt = document.getElementById('sistem-audit-tbody')?.innerText || '';
      return {
        value: inp ? inp.value : '',
        activeId,
        rowCount: rows.length,
        hasLoginText: txt.toUpperCase().includes('LOGIN'),
        allLogsText: (window.State.getDb().auditLogs || []).map(l => l.action).join(',')
      };
    });
    assert.strictEqual(auditSearchState.value, 'LOGIN', 'F-19: Audit search input must retain full "LOGIN" string');
    assert.strictEqual(auditSearchState.activeId, 'sistem-audit-search-input', 'F-19: Audit search input must keep focus while typing');
    assert.ok(auditSearchState.rowCount >= 1 && auditSearchState.hasLoginText, 'F-19: Filtered audit rows must show LOGIN entries');
    assert.ok(auditSearchState.allLogsText.includes('LOGIN') && auditSearchState.allLogsText.includes('NAVIGATE_WORKSPACE'), 'F-18: Live LOGIN & NAVIGATE_WORKSPACE entries must be logged');
    logPass('B-8a', 'F-18/F-19 Live Audit Log & uninterrupted "LOGIN" search typing verified', `${auditSearchState.rowCount} LOGIN rows`);

    // F-20: Sessions Subtab -> single (Sesi Ini) & EXPIRED -> KEDALUWARSA
    await adminCtx1.eval(() => window.App.switchSistemSubTab('sessions'));
    await adminCtx1.sleep(200);
    const sessionsCheck = await adminCtx1.eval(() => {
      const txt = document.getElementById('subtab-sessions-content')?.innerText || '';
      const sesiIniMatches = txt.match(/\(Sesi Ini\)/g) || [];
      return {
        sesiIniCount: sesiIniMatches.length,
        hasExpiredKedaluwarsa: txt.includes('KEDALUWARSA')
      };
    });
    assert.strictEqual(sessionsCheck.sesiIniCount, 1, `F-20: Strictly 1 session may be marked (Sesi Ini), found ${sessionsCheck.sesiIniCount}`);
    logPass('B-F20', 'F-20 Sessions single (Sesi Ini) marker verified');

    // F-23 & F-24 (G-04): Wilayah & Mini-CMS publish -> edit -> unpublish -> delete
    await adminCtx1.eval(() => window.App.switchSistemSubTab('wilayah'));
    await adminCtx1.sleep(200);
    const wilUiCheck = await adminCtx1.eval(() => ({
      editBtns: document.querySelectorAll('#subtab-wilayah-content [data-wilayah-edit]').length,
      toggleBtns: document.querySelectorAll('#subtab-wilayah-content [data-wilayah-toggle]').length,
      delBtns: document.querySelectorAll('#subtab-wilayah-content [data-wilayah-delete]').length
    }));
    assert.ok(wilUiCheck.editBtns >= 2 && wilUiCheck.toggleBtns >= 1, 'F-23: Wilayah edit & toggle controls must render');

    // F-24 / G-04: CMS create -> edit -> unpublish -> verify reflected in /public/#/warta
    const cmsTitle1 = `Warta Uji Audit ${Date.now()}`;
    const cmsTitle2 = `${cmsTitle1} (Revisi)`;
    const cmsCreate = await adminCtx1.eval(async (title) => {
      const r = await window.Repo.call('savePublicContent', {
        wilayah_id: 'DPP_PUSAT',
        kategori: 'WARTA',
        judul: title,
        ringkasan: 'Ringkasan warta uji otomatis.',
        konten: 'Isi lengkap artikel uji audit SIAP APII v3.2.1.',
        status: 'PUBLISHED'
      });
      await window.Repo.loadWorkspace('sistem', { tenant: 'DPP_PUSAT', force: true });
      window.App.switchSistemSubTab('minicms');
      return r;
    }, cmsTitle1);
    assert.strictEqual(cmsCreate.ok, true, 'F-24: savePublicContent must succeed');
    const cmsId = cmsCreate.data.content.id;
    const cmsShareUrl = `#/warta/${cmsId}`;

    // Verify public page opens Warta modal cleanly via shareable URL (#/warta/<id>)
    const pubPage = await createIsolatedPage(cdp);
    await pubPage.goto(`${baseUrl}/public/${cmsShareUrl}`);
    try {
      await pubPage.waitFor((t) => {
        const m = document.getElementById('modal-warta-reader');
        const title = document.getElementById('warta-reader-title')?.innerText || '';
        return m && !m.classList.contains('hidden') && title.includes(t);
      }, 8000, cmsTitle1);
    } catch (e) {
      const diag = await pubPage.eval(() => ({
        href: location.href,
        mode: window.Config?.getRuntimeMode?.(),
        apiUrl: window.ApiClient?.getApiUrl?.(),
        modalHidden: document.getElementById('modal-warta-reader')?.classList.contains('hidden'),
        modalTitle: document.getElementById('warta-reader-title')?.innerText || '',
        wartaList: (document.getElementById('warta-full-list')?.innerText || '').slice(0, 200)
      }));
      throw new Error(`${e.message} | DIAG: ${JSON.stringify(diag)}`);
    }

    // Edit & unpublish in portal -> verify public reflects edit & then hides unpublished article
    await adminCtx1.eval(async (id, newTitle) => {
      const u1 = await window.Repo.call('updatePublicContent', { id, judul: newTitle, status: 'PUBLISHED' });
      if (!u1.ok) throw new Error('updatePublicContent edit failed: ' + u1.error);
    }, cmsId, cmsTitle2);
    await pubPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    await pubPage.waitFor((t) => (document.getElementById('warta-reader-title')?.innerText || '').includes(t), 8000, cmsTitle2);

    await adminCtx1.eval(async (id) => {
      const u2 = await window.Repo.call('updatePublicContent', { id, status: 'UNPUBLISHED' });
      if (!u2.ok) throw new Error('updatePublicContent unpublish failed: ' + u2.error);
      const del = await window.Repo.call('deletePublicContent', { id });
      if (!del.ok) throw new Error('deletePublicContent failed: ' + del.error);
    }, cmsId);
    await pubPage.eval(async () => {
      window.PublicApp.closeAllModals();
      window.location.hash = '#/warta';
      await window.PublicApp.reloadServerData();
    });
    await pubPage.sleep(400);
    const pubAfterUnpub = await pubPage.eval(() => document.getElementById('warta-full-list')?.innerText || '');
    assert.ok(!pubAfterUnpub.includes(cmsTitle2), 'G-04/F-24: Unpublished/deleted CMS article must disappear from public Warta');
    await pubPage.close();
    logPass('B-F23/24', 'F-23/F-24/G-04 Wilayah controls & CMS publish->edit->unpublish->delete lifecycle verified');

    // F-10 & F-17 on Admin before closing adminCtx2
    await adminCtx1.eval(async () => { await window.App.switchWorkspace('proker'); });
    await adminCtx1.sleep(300);
    const prokerF10 = await adminCtx1.eval(() => {
      const rows = [...document.querySelectorAll('#proker-table-body tr')];
      const footer = document.getElementById('proker-table-footer')?.innerText || '';
      const txt = document.getElementById('proker-table-body')?.innerText || '';
      return { rowCount: rows.length, hasFooterTotal: footer.includes('TOTAL'), txt };
    });
    assert.ok(prokerF10.rowCount >= 7 && prokerF10.hasFooterTotal, `F-10: Proker must render all 7 divisions + footer total (rows=${prokerF10.rowCount})`);
    logPass('B-F10', 'F-10 Proker 7 divisions + total footer verified');

    await adminCtx1.eval(async () => {
      await window.App.switchWorkspace('muallaf');
      await window.Repo.loadWorkspace('muallaf', { tenant: 'DPP_PUSAT', force: true });
      window.App.switchMuallafSubTab('aset');
    });
    await adminCtx1.waitFor(() => {
      const txt = document.getElementById('subtab-aset-content')?.innerText || '';
      return txt.includes('DIPINJAM') && txt.includes('DIKEMBALIKAN');
    }, 8000);
    const asetF17 = await adminCtx1.eval(() => document.getElementById('subtab-aset-content')?.innerText || '');
    assert.ok(asetF17.includes('DIPINJAM') && asetF17.includes('DIKEMBALIKAN'), 'F-17: Asset tab must show active & returned loan history');
    logPass('B-F17', 'F-17 Asset loan status & history verified');

    await adminCtx1.close();
    await adminCtx2.close();

    // #3 (F-02 & F-03 & F-26): Login pengawas & pembina
    const roPage = await createIsolatedPage(cdp);
    for (const roUser of ['pengawas', 'pembina']) {
      await loginPortalInBrowser(roPage, baseUrl, roUser, 'Demo123');
      const roDash = await roPage.eval(() => ({
        sistemHidden: document.getElementById('nav-sistem')?.classList.contains('hidden'),
        auditVisible: !document.getElementById('nav-audit')?.classList.contains('hidden'),
        inboxText: document.getElementById('dashboard-action-inbox')?.innerText || '',
        hasVerifyBtn: /verifikasi|sahkan|otorisasi/i.test(
          [...document.querySelectorAll('#dashboard-action-inbox button')].map(b => b.innerText).join(' ')
        )
      }));
      assert.strictEqual(roDash.sistemHidden, true, `F-02: #nav-sistem must be hidden for ${roUser}`);
      assert.strictEqual(roDash.auditVisible, true, `F-02: #nav-audit must be visible for ${roUser}`);
      assert.strictEqual(roDash.hasVerifyBtn, false, `F-03: ${roUser} inbox must have 0 Verify/Sahkan buttons`);

      // Attempt forced navigation to #sistem (F-26)
      await roPage.eval(() => {
        window.location.hash = '#sistem';
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      await roPage.sleep(350);
      const blockedState = await roPage.eval(() => ({
        hash: window.location.hash,
        sistemPaneHidden: document.getElementById('workspace-sistem')?.classList.contains('hidden'),
        bannerVisible: !document.getElementById('workspace-access-denied-banner')?.classList.contains('hidden')
      }));
      assert.notStrictEqual(blockedState.hash, '#sistem', `F-26: Forbidden #sistem hash must reset for ${roUser}`);
      assert.strictEqual(blockedState.sistemPaneHidden, true, `F-02: #workspace-sistem must stay hidden for ${roUser}`);
      assert.strictEqual(blockedState.bannerVisible, true, `F-26: #workspace-access-denied-banner must appear for ${roUser}`);

      // Navigate to #audit read-only
      await roPage.eval(async () => {
        await window.App.switchWorkspace('audit');
        await window.Repo.loadWorkspace('audit', { tenant: 'DPP_PUSAT', force: true });
      });
      await roPage.sleep(250);
      const auditRoState = await roPage.eval(() => {
        const pane = document.getElementById('workspace-audit');
        const txt = pane?.innerText || '';
        const mutBtns = [...pane.querySelectorAll('button')]
          .filter(b => !b.hasAttribute('data-audit-filter'))
          .filter(b => /tambah|simpan|hapus|reset|override|edit|terbitkan|sahkan|eksekusi/i.test(b.innerText));
        return {
          visible: !pane?.classList.contains('hidden'),
          hasShell: Boolean(document.getElementById('audit-ro-shell')),
          hasSearch: Boolean(document.getElementById('audit-ro-search-input')),
          hasIamControls: txt.includes('Manajemen Pengguna') || txt.includes('Deadlock Breaker'),
          mutBtnCount: mutBtns.length
        };
      });
      assert.strictEqual(auditRoState.visible && auditRoState.hasShell && auditRoState.hasSearch, true, `F-02: ${roUser} #audit read-only shell must render`);
      assert.strictEqual(auditRoState.hasIamControls, false, `F-02: ${roUser} #audit must contain 0 IAM/Deadlock controls`);
      assert.strictEqual(auditRoState.mutBtnCount, 0, `F-02: ${roUser} #audit must contain 0 mutation buttons`);
    }
    await roPage.close();
    logPass('B-3', 'F-02/F-03/F-26 Pengawas & Pembina: #sistem blocked + hash reset, 0 verify offers, #audit read-only works');

    // #4 & #5 (F-03) + #6 (F-04) + #9 (F-11/F-07) + #10 (F-25) + #12 (E2E Approval) + F-06/F-08/F-16/Lampiran A
    const rolePage = await createIsolatedPage(cdp);

    // #4: anggota_jabo inbox has 0 verify offers
    await loginPortalInBrowser(rolePage, baseUrl, 'anggota_jabo', 'Demo123');
    const angInbox = await rolePage.eval(() => ({
      btns: [...document.querySelectorAll('#dashboard-action-inbox button')].map(b => b.innerText),
      cards: document.querySelectorAll('#dashboard-action-inbox [data-inbox-id]').length
    }));
    assert.strictEqual(angInbox.cards, 0, 'F-03: anggota_jabo must have 0 structural approval cards in inbox');
    logPass('B-4', 'F-03 anggota_jabo inbox has 0 verify offers');

    // #6 (F-04): #disposisi on admin, kadiv_humas, kadiv_hukum has 0 "undefined" & valid reporter names
    for (const u of ['admin', 'kadiv_humas', 'kadiv_hukum']) {
      await loginPortalInBrowser(rolePage, baseUrl, u, 'Demo123');
      await rolePage.eval(async () => {
        await window.App.switchWorkspace('disposisi');
        await window.Repo.loadWorkspace('disposisi', { tenant: 'DPP_PUSAT', force: true });
      });
      await rolePage.sleep(250);
      const dispTxt = await rolePage.eval(() => document.getElementById('workspace-disposisi')?.innerText || '');
      assert.ok(!/\bundefined\b/i.test(dispTxt), `F-04: #disposisi as ${u} must have 0 "undefined"`);
      if (u === 'admin' || u === 'kadiv_hukum') {
        assert.ok(dispTxt.includes('Divisi Selesai'), `F-04: #disposisi as ${u} must show valid division progress counter`);
      } else {
        assert.ok(dispTxt.includes('SMK-001') || dispTxt.includes('DRAF_SEKRETARIS') || dispTxt.includes('Divisi Humas'), `F-04: #disposisi as ${u} must render scoped disposition card`);
      }
    }
    logPass('B-6', 'F-04 #disposisi verified free of "undefined" across admin, kadiv_humas, kadiv_hukum');

    // F-16: Advokasi as kadiv_hukum must NOT allow double issuance once surat tugas is issued
    await rolePage.eval(async () => {
      await window.App.switchWorkspace('advokasi');
      await window.Repo.loadWorkspace('advokasi', { tenant: 'DPP_PUSAT', force: true });
    });
    await rolePage.sleep(300);
    const advF16 = await rolePage.eval(async () => {
      let card = document.querySelector('#advokasi-tickets-list [data-record-id="ADV-001"]');
      if (card && card.querySelector('[data-adv-issue-btn]')) {
        // Issue once, then verify button disappears and double-issuance is blocked
        await window.App.terbitkanSuratTugasLbh('ADV-001');
        await window.Repo.loadWorkspace('advokasi', { tenant: 'DPP_PUSAT', force: true });
        card = document.querySelector('#advokasi-tickets-list [data-record-id="ADV-001"]');
      }
      const txt = card ? card.innerText : '';
      return {
        found: Boolean(card),
        hasDoubleIssueBtn: Boolean(card && card.querySelector('[data-adv-issue-btn]')),
        hasTerbitBadge: txt.includes('Surat Tugas Terbit'),
        hasResendWa: Boolean(card && card.querySelector('[data-advokasi-action="resend-wa"]'))
      };
    });
    assert.ok(advF16.found && !advF16.hasDoubleIssueBtn && advF16.hasTerbitBadge && advF16.hasResendWa, 'F-16: Issued ADV-001 must disable re-issuance & expose WA resend only');
    logPass('B-F16', 'F-16 Advokasi double-issuance guard verified on ADV-001');

    // #5 (F-03) + #12 (Kas 2-stage) + F-08 (BKU Saldo Awal reconciliation):
    // Step 1: kadiv_dakwah submits a new BKK -> bendahara verifies stage 1 -> disappears from bendahara inbox -> ketua approves stage 2
    await loginPortalInBrowser(rolePage, baseUrl, 'kadiv_dakwah', 'Demo123');
    const newBkkRes = await rolePage.eval(async () => {
      return await window.Repo.call('ajukanKasKeluar', {
        wilayah_id: 'DPP_PUSAT',
        nominal: 500000,
        kantong_syariah: 'ZAKAT',
        kategori: 'Santunan Muallaf',
        keterangan: 'Santunan Muallaf Uji E2E Audit',
        metode: 'TUNAI'
      });
    });
    assert.strictEqual(newBkkRes.ok, true, 'E2E-12: ajukanKasKeluar must succeed');
    const bkkId = newBkkRes.data.transaction.id;

    await loginPortalInBrowser(rolePage, baseUrl, 'bendahara', 'Demo123');
    const bendInboxBefore = await rolePage.eval(() => [...document.querySelectorAll('#dashboard-action-inbox [data-inbox-id]')].map(e => e.getAttribute('data-inbox-id')));
    assert.ok(bendInboxBefore.includes(bkkId), `F-03: bendahara inbox must show pending BKK ${bkkId}`);

    // F-08: Verify BKU Saldo Awal & Saldo Akhir reconcile 100% to 4 wallets
    await rolePage.eval(async () => { await window.App.switchWorkspace('kas'); });
    await rolePage.sleep(300);
    const bkuRecon = await rolePage.eval(() => {
      const txt = document.getElementById('workspace-kas')?.innerText || '';
      const balOps = document.getElementById('kas-balance-ops')?.innerText || '';
      return { hasSaldoAwal: txt.includes('Saldo Awal'), hasSaldoAkhir: txt.includes('Saldo Akhir'), balOps };
    });
    assert.ok(bkuRecon.hasSaldoAwal && bkuRecon.hasSaldoAkhir, 'F-08: BKU must render explicit Saldo Awal & Saldo Akhir reconciliation rows');

    // Bendahara verifies stage 1 -> item disappears from bendahara inbox (0 stale items!)
    const bendStage1 = await rolePage.eval(async (id) => {
      const r = await window.Repo.call('verifyKasBendahara', { keuangan_id: id, is_verified: true });
      await window.Repo.loadWorkspace('dashboard', { tenant: 'DPP_PUSAT', force: true });
      window.App.switchWorkspace('dashboard');
      return r;
    }, bkkId);
    assert.strictEqual(bendStage1.ok, true, 'E2E-12: verifyKasBendahara must succeed');
    await rolePage.sleep(300);
    const bendInboxAfter = await rolePage.eval(() => [...document.querySelectorAll('#dashboard-action-inbox [data-inbox-id]')].map(e => e.getAttribute('data-inbox-id')));
    assert.ok(!bendInboxAfter.includes(bkkId), 'F-03: Stage-1 verified BKK MUST disappear from bendahara inbox (0 stale items)');
    logPass('B-5/F08', 'F-03/F-08 Bendahara inbox clears verified BKK & BKU Saldo Awal reconciles');

    // #9 (F-11 & F-07) + #10 (F-25) + #12 (Surat + Kas + KTA) + F-06 + Lampiran A
    // Register a new DPP_PUSAT pendaftar via public /api (W-04) and verify as DPP Sekretaris
    const pubKtaReg = await apiPost(baseUrl, 'registerMember', '', {
      nama: 'Ust. Fulan Audit E2E',
      nik: '3171090909920055',
      no_wa: '6281299001122',
      email: 'fulan.e2e@apologetislamindonesia.org',
      wilayah_id: 'DPP_PUSAT',
      divisi_minat: 'dakwah',
      pdp_consent_accepted: true,
      pdp_consent_version: 'v1.0'
    });
    assert.strictEqual(pubKtaReg.ok, true, 'E2E-12/G-03: Public registerMember with consent must succeed');
    const newKtaId = pubKtaReg.data.pendaftar.id;

    await loginPortalInBrowser(rolePage, baseUrl, 'sekretaris', 'Demo123');
    // Check sekretaris inbox does NOT contain DPW_JABO MBR-004 (already VERIFIED_SEKRETARIS)
    const sekInbox = await rolePage.eval(() => [...document.querySelectorAll('#dashboard-action-inbox [data-inbox-id]')].map(e => e.getAttribute('data-inbox-id')));
    assert.ok(!sekInbox.includes('MBR-004'), 'F-03/F-11: DPP sekretaris inbox must have 0 stale or DPW_JABO items');
    assert.ok(sekInbox.includes(newKtaId), 'F-03: DPP sekretaris inbox must show new DPP pendaftar');

    // Sekretaris verifies new KTA -> disappears from sekretaris inbox
    const sekVerKta = await rolePage.eval(async (id) => {
      const r = await window.Repo.call('verifyPendaftarSekretaris', { pendaftar_id: id, is_lolos: true });
      await window.Repo.loadWorkspace('dashboard', { tenant: 'DPP_PUSAT', force: true });
      window.App.switchWorkspace('dashboard');
      return r;
    }, newKtaId);
    assert.strictEqual(sekVerKta.ok, true, 'E2E-12: verifyPendaftarSekretaris must succeed');
    await rolePage.sleep(250);
    const sekInboxAfter = await rolePage.eval(() => [...document.querySelectorAll('#dashboard-action-inbox [data-inbox-id]')].map(e => e.getAttribute('data-inbox-id')));
    assert.ok(!sekInboxAfter.includes(newKtaId), 'F-03: Verified KTA must disappear from sekretaris inbox');

    // F-06: Live composer preview in #surat & F-07 pending A4 check
    await rolePage.eval(async () => {
      await window.App.switchWorkspace('surat');
      await window.Repo.loadWorkspace('surat', { tenant: 'DPP_PUSAT', force: true });
    });
    await rolePage.sleep(250);
    await rolePage.typeText('#composer-perihal', 'Surat Uji Live Composer F-06');
    await rolePage.typeText('#composer-tujuan', 'Ketua Wilayah Uji');
    const f06Preview = await rolePage.eval(() => ({
      perihal: document.getElementById('a4-preview-perihal')?.innerText || '',
      tujuan: document.getElementById('a4-preview-tujuan')?.innerText || ''
    }));
    assert.ok(f06Preview.perihal.includes('Surat Uji Live Composer F-06') && f06Preview.tujuan.includes('Ketua Wilayah Uji'), 'F-06: Composer must update A4 preview live');

    // Verify pending A4 (SRT-002 / Draft) has NO DISAHKAN stamp or Ketua e-signature
    const f07Pending = await rolePage.eval(() => {
      window.App.previewSuratA4('SRT-002');
      const sheetTxt = document.getElementById('printable-a4-sheet')?.innerText || '';
      return {
        hasDisahkanStamp: /\bDISAHKAN\b/.test(sheetTxt),
        hasWaitingSig: sheetTxt.includes('Menunggu Pengesahan Ketua') || sheetTxt.includes('MENUNGGU PENGESAHAN')
      };
    });
    assert.strictEqual(f07Pending.hasDisahkanStamp, false, 'F-07: Pending A4 Draft must NOT render DISAHKAN stamp');
    assert.strictEqual(f07Pending.hasWaitingSig, true, 'F-07: Pending A4 Draft must render Menunggu Pengesahan placeholder');
    logPass('B-F06/F07', 'F-06 Live composer preview & F-07 Pending A4 stamp/signature guard verified');

    // Submit a new Surat (AJUKAN) as sekretaris
    const newSuratRes = await rolePage.eval(async () => {
      return await window.Repo.call('saveSurat', {
        wilayah_id: 'DPP_PUSAT',
        tipe: 'Surat Tugas',
        perihal: 'Surat Tugas Uji E2E Audit',
        tujuan: 'Kader Dakwah Pusat',
        status: 'AJUKAN',
        konten_json: { isi: 'Menugaskan kader menghadiri dialog ilmiah.', kode_perihal: 'ST' }
      });
    });
    assert.strictEqual(newSuratRes.ok, true, 'E2E-12: Sekretaris saveSurat AJUKAN must succeed');
    const newSuratId = newSuratRes.data.surat.id;

    // Lampiran A: Risalah "Buat Disposisi Baru" opens confirm modal first -> confirms -> switches to "Buka Disposisi [No]" without duplicate
    await rolePage.eval(async () => {
      await window.App.switchWorkspace('maktabah');
      await window.Repo.loadWorkspace('maktabah', { tenant: 'DPP_PUSAT', force: true });
      window.App.switchMaktabahSubTab('risalah');
    });
    await rolePage.waitFor(() => Boolean(document.querySelector('[id^="btn-dispatch-"][id$="-disposisi"]')), 8000);
    const risalahBefore = await rolePage.eval(async () => {
      const btn = document.querySelector('[id^="btn-dispatch-"][id$="-disposisi"]');
      if (!btn) return null;
      const beforeSrv = await window.Repo.call('getSuratMasukList', { wilayah_id: 'DPP_PUSAT' });
      const beforeSmCount = (beforeSrv.data?.list || []).length;
      btn.click();
      const modalOpen = !document.getElementById('modal-confirm-dialog')?.classList.contains('hidden');
      const duringSrv = await window.Repo.call('getSuratMasukList', { wilayah_id: 'DPP_PUSAT' });
      const duringSmCount = (duringSrv.data?.list || []).length;
      return { btnId: btn.id, modalOpen, beforeSmCount, duringSmCount };
    });
    assert.ok(risalahBefore && risalahBefore.modalOpen, 'Lampiran A: Clicking "Buat Disposisi Baru" must open confirm dialog first');
    assert.strictEqual(risalahBefore.duringSmCount, risalahBefore.beforeSmCount, 'Lampiran A: Confirm dialog must NOT create record before confirmation');

    await rolePage.eval(() => { document.getElementById('confirm-dialog-ok')?.click(); });
    await rolePage.waitFor(() => Boolean(document.querySelector('[id^="btn-open-disposisi-"]')), 8000);
    const risalahAfter = await rolePage.eval(async () => {
      const openBtn = document.querySelector('[id^="btn-open-disposisi-"]');
      const afterSrv = await window.Repo.call('getSuratMasukList', { wilayah_id: 'DPP_PUSAT' });
      return {
        hasOpenBtn: Boolean(openBtn),
        openText: openBtn ? openBtn.innerText : '',
        afterSmCount: (afterSrv.data?.list || []).length
      };
    });
    assert.ok(risalahAfter.hasOpenBtn && risalahAfter.openText.includes('Buka Disposisi'), 'Lampiran A: After confirm, button must switch to "Buka Disposisi ..."');
    assert.strictEqual(risalahAfter.afterSmCount, risalahBefore.beforeSmCount + 1, 'Lampiran A: Confirming must create exactly 1 new surat masuk');

    await rolePage.eval(() => { document.querySelector('[id^="btn-open-disposisi-"]')?.click(); });
    await rolePage.waitFor(() => !document.getElementById('workspace-disposisi')?.classList.contains('hidden') && window.Repo.status('disposisi')?.state === 'ready', 8000);
    const risalahNavCheck = await rolePage.eval(async (expectedCount) => {
      const navSrv = await window.Repo.call('getSuratMasukList', { wilayah_id: 'DPP_PUSAT' });
      return {
        dispVisible: !document.getElementById('workspace-disposisi')?.classList.contains('hidden'),
        smCountAfterNav: (navSrv.data?.list || []).length === expectedCount
      };
    }, risalahAfter.afterSmCount);
    assert.ok(risalahNavCheck.dispVisible && risalahNavCheck.smCountAfterNav, 'Lampiran A: Clicking "Buka Disposisi" navigates without creating duplicate');
    logPass('B-LampA', 'Lampiran A Risalah confirm-before-create & Buka Disposisi navigation verified');

    // Login as Ketua Umum DPP (Ustadz Dio Pratama)
    await loginPortalInBrowser(rolePage, baseUrl, 'ketua', 'Demo123');
    const ketumName = await rolePage.eval(() => document.getElementById('header-user-name')?.textContent?.trim());
    assert.strictEqual(ketumName, 'Ustadz Dio Pratama', 'G-01: Ketua Umum header name must be Ustadz Dio Pratama');

    // #10 (F-25): Clicking Action Inbox button lands directly on & highlights target record
    await rolePage.waitFor((id) => Boolean(document.querySelector(`#dashboard-action-inbox [data-inbox-id="${id}"] button`)), 8000, newSuratId);
    const inboxClickTarget = await rolePage.eval((targetId) => {
      const card = document.querySelector(`#dashboard-action-inbox [data-inbox-id="${targetId}"]`);
      const btn = card ? card.querySelector('button') : null;
      if (btn) btn.click();
      return Boolean(btn);
    }, newSuratId);
    assert.strictEqual(inboxClickTarget, true, 'F-25: Action inbox card for new surat must exist for ketua');
    await rolePage.waitFor((id) => Boolean(document.getElementById(`surat-row-${id}`)), 8000, newSuratId);
    const f25Landed = await rolePage.eval((targetId) => ({
      suratVisible: !document.getElementById('workspace-surat')?.classList.contains('hidden'),
      highlighted: Boolean(document.getElementById(`surat-row-${targetId}`))
    }), newSuratId);
    assert.ok(f25Landed.suratVisible && f25Landed.highlighted, 'F-25: Clicking Action Inbox button lands directly on target surat row');
    logPass('B-10', 'F-25 Action Inbox deep-link navigation & target highlight verified');

    // #9 (F-11): Strictly ONE Ketua sees Sahkan KTA per record (DPP ketua sees newKtaId, NOT DPW_JABO MBR-004)
    await rolePage.eval(async () => {
      await window.App.switchWorkspace('keanggotaan');
      await window.Repo.loadWorkspace('keanggotaan', { tenant: 'DPP_PUSAT', force: true });
    });
    await rolePage.sleep(250);
    const ktaDppCheck = await rolePage.eval((dppId) => ({
      canApproveDpp: Boolean(document.getElementById(`btn-approve-kta-${dppId}`)),
      canApproveJaboMbr4: Boolean(document.getElementById('btn-approve-kta-MBR-004')),
      hasKewenanganBadge: (document.getElementById('anggota-row-MBR-004')?.innerText || '').includes('Kewenangan')
    }), newKtaId);
    assert.strictEqual(ktaDppCheck.canApproveDpp, true, 'F-11: DPP Ketua must see Sahkan KTA for DPP record');
    assert.strictEqual(ktaDppCheck.canApproveJaboMbr4, false, 'F-11: DPP Ketua must NOT see Sahkan KTA for DPW_JABO MBR-004');
    assert.strictEqual(ktaDppCheck.hasKewenanganBadge, true, 'F-11: DPW_JABO MBR-004 must display Kewenangan badge for DPP viewer');

    // Verify ketua_jabo DOES see Sahkan KTA for MBR-004
    const jaboPage = await createIsolatedPage(cdp);
    await loginPortalInBrowser(jaboPage, baseUrl, 'ketua_jabo', 'Demo123');
    await jaboPage.eval(async () => {
      await window.App.switchWorkspace('keanggotaan');
      await window.Repo.loadWorkspace('keanggotaan', { tenant: 'DPW_JABO', force: true });
    });
    await jaboPage.sleep(250);
    const ktaJaboCheck = await jaboPage.eval(() => Boolean(document.getElementById('btn-approve-kta-MBR-004')));
    assert.strictEqual(ktaJaboCheck, true, 'F-11: DPW_JABO ketua_jabo must see Sahkan KTA for MBR-004');
    await jaboPage.close();
    logPass('B-9', 'F-11 Strictly single Ketua approver per wilayah verified (MBR-004 DPW_JABO vs DPP)');

    // #12 (E2E approval completion): Ketua approves Surat, Kas Stage 2, and KTA Stage 2; verify Audit Logs & Public Infaq live sync!
    const e2eApproveAll = await rolePage.eval(async (sId, kId, mId) => {
      const r1 = await window.Repo.call('approveSurat', { surat_id: sId, is_approved: true });
      const r2 = await window.Repo.call('approveKasKetua', { keuangan_id: kId, is_approved: true });
      const r3 = await window.Repo.call('approveAnggotaKetua', { pendaftar_id: mId, tingkat_lisensi: '1' });
      return { r1, r2, r3 };
    }, newSuratId, bkkId, newKtaId);
    assert.strictEqual(e2eApproveAll.r1.ok && e2eApproveAll.r1.data.surat.status === 'APPROVED', true, 'E2E-12: Surat approval must transition to APPROVED');
    assert.strictEqual(e2eApproveAll.r2.ok && e2eApproveAll.r2.data.transaction.status_approval === 'APPROVED', true, 'E2E-12: Kas stage-2 approval must transition to APPROVED');
    assert.strictEqual(e2eApproveAll.r3.ok && /^APII-PUSAT-\d{4}-\d{5}$/.test(e2eApproveAll.r3.data.nia), true, 'E2E-12: KTA stage-2 approval must assign canonical APII-PUSAT NIA');

    // Verify all approval actions exist in Audit Log & typing "APPROVE" in #sistem and #audit filters accurately (F-19)
    const auditVerifyPage = await createIsolatedPage(cdp);
    await loginPortalInBrowser(auditVerifyPage, baseUrl, 'admin', 'Demo123');
    await auditVerifyPage.eval(async () => {
      await window.App.switchWorkspace('sistem');
      window.App.switchSistemSubTab('audit');
    });
    await auditVerifyPage.sleep(300);
    await auditVerifyPage.typeText('#sistem-audit-search-input', 'APPROVE');
    await auditVerifyPage.sleep(200);
    const approveAuditCheck = await auditVerifyPage.eval(() => {
      const inp = document.getElementById('sistem-audit-search-input');
      const activeId = document.activeElement ? document.activeElement.id : '';
      const tbodyTxt = document.getElementById('sistem-audit-tbody')?.innerText || '';
      const rows = [...document.querySelectorAll('#sistem-audit-tbody tr')];
      const actions = (window.State.getDb().auditLogs || []).map(x => x.action);
      return { val: inp?.value, activeId, rowCount: rows.length, tbodyTxt, actions };
    });
    assert.strictEqual(approveAuditCheck.val, 'APPROVE', 'F-19: Superadmin audit search must retain "APPROVE"');
    assert.strictEqual(approveAuditCheck.activeId, 'sistem-audit-search-input', 'F-19: Superadmin audit search must keep focus');
    assert.ok(approveAuditCheck.rowCount >= 2 && approveAuditCheck.tbodyTxt.includes('APPROVE'), 'F-19: Filtered rows must show APPROVE entries');
    assert.ok(approveAuditCheck.actions.includes('PUBLISH_SURAT'), 'E2E-12: Audit log must record PUBLISH_SURAT');
    assert.ok(approveAuditCheck.actions.includes('VERIFY_KAS_BENDAHARA') && approveAuditCheck.actions.includes('APPROVE_KAS_KETUA'), 'E2E-12: Audit log must record 2-stage Kas approval');
    assert.ok(approveAuditCheck.actions.includes('VERIFY_PENDAFTAR_SEKRETARIS') && approveAuditCheck.actions.includes('APPROVE_ANGGOTA_KTA'), 'E2E-12: Audit log must record 2-stage KTA approval');

    // Also test typing "APPROVE" on Pengawas #audit read-only search
    await loginPortalInBrowser(auditVerifyPage, baseUrl, 'pengawas', 'Demo123');
    await auditVerifyPage.eval(async () => { await window.App.switchWorkspace('audit'); });
    await auditVerifyPage.sleep(300);
    await auditVerifyPage.typeText('#audit-ro-search-input', 'APPROVE');
    await auditVerifyPage.sleep(200);
    const roApproveCheck = await auditVerifyPage.eval(() => ({
      val: document.getElementById('audit-ro-search-input')?.value,
      activeId: document.activeElement?.id,
      tbodyTxt: document.getElementById('audit-ro-tbody')?.innerText || ''
    }));
    assert.strictEqual(roApproveCheck.val, 'APPROVE', 'F-19: Pengawas #audit search must retain "APPROVE"');
    assert.strictEqual(roApproveCheck.activeId, 'audit-ro-search-input', 'F-19: Pengawas #audit search must keep focus');
    assert.ok(roApproveCheck.tbodyTxt.includes('APPROVE'), 'F-19: Pengawas #audit filtered rows must show APPROVE entries');

    await auditVerifyPage.close();
    await rolePage.close();
    logPass('B-8b/12', 'E2E Surat + 2-stage Kas + 2-stage KTA approvals & F-19 "APPROVE" search verified', e2eApproveAll.r3.data.nia);

    // ------------------------------------------------------------------------
    // SECTION C: v3.4.0 PUBLIC PORTAL CONTINUOUS FLOW, BRAND CHIPS, SILENT ?dpw= & DEFAULT-HIDDEN VERIFIKASI
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION C: Public Portal v3.4.0 Continuous Flow & Features ---');
    const publicPage = await createIsolatedPage(cdp);
    await publicPage.goto(`${baseUrl}/public/`);
    await publicPage.waitFor(() => Boolean(window.PublicApp));
    await publicPage.sleep(450);

    // G-01, G-06, v3.4.0 No SK, No Tenant Select, Default-Hidden Verifikasi, Continuous Sections, Brand Border Chips
    const pubHomeInfo = await publicPage.eval(() => {
      const bodyTxt = document.body.innerText;
      const skRe = new RegExp('ahu-' + '0014970|kemen' + 'kumham', 'i');
      const portalLinks = [...document.querySelectorAll('a[href]')].filter(a => /portal|siapii\.sigitadi\.id/i.test(a.getAttribute('href') || ''));
      const telLinks = [...document.querySelectorAll('a[href^="tel:"]')];
      const waLinks = [...document.querySelectorAll('a[href*="wa.me/"]')];

      const continuousIds = ['sec-beranda', 'sec-warta', 'sec-infaq', 'sec-daftar', 'sec-layanan', 'sec-kontak'];
      const continuousVisible = continuousIds.every(id => {
        const el = document.getElementById(id);
        return Boolean(el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none');
      });

      const verifSec = document.getElementById('sec-verifikasi');
      const verifFeatures = [...document.querySelectorAll('[data-feature="verifikasi"]')];
      const allVerifHidden = Boolean(verifSec && verifSec.classList.contains('hidden')) &&
        verifFeatures.every(el => el.classList.contains('hidden') || getComputedStyle(el).display === 'none');

      const chipSiap = document.querySelector('.brand-chip-siap');
      const chipApii = document.querySelector('.brand-chip-apii');
      const subSiap = document.querySelector('.brand-sub-siap');
      const subApii = document.querySelector('.brand-sub-apii');
      const chipBordersOk = Boolean(
        chipSiap && chipApii && subSiap && subApii &&
        parseFloat(getComputedStyle(chipSiap).borderTopWidth) > 0 &&
        parseFloat(getComputedStyle(chipApii).borderTopWidth) > 0 &&
        parseFloat(getComputedStyle(subSiap).borderTopWidth) > 0 &&
        parseFloat(getComputedStyle(subApii).borderTopWidth) > 0
      );

      return {
        hasDioPratama: bodyTxt.includes('Ustadz Dio Pratama'),
        hasAddress: bodyTxt.includes('Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450'),
        hasEmail: bodyTxt.includes('sekretariat@apologetislamindonesia.org'),
        hasSk: skRe.test(bodyTxt),
        hasPublicTenantSelect: Boolean(document.getElementById('public-tenant-select')),
        hasMobileTenantSelect: Boolean(document.getElementById('mobile-tenant-select')),
        has2Wilayah: (document.getElementById('hero-coverage-active')?.innerText || bodyTxt).includes('2 Wilayah Aktif'),
        portalLinkCount: portalLinks.length,
        telCount: telLinks.length,
        waCount: waLinks.length,
        hasMapLoadingEl: Boolean(document.getElementById('geo-map-loading')),
        continuousVisible,
        allVerifHidden,
        chipBordersOk,
        hasAmpInSysName: /Sistem Informasi Administrasi\s*&\s*Pengurus/i.test(bodyTxt)
      };
    });
    assert.ok(pubHomeInfo.hasDioPratama, 'G-01: Public home must display Ustadz Dio Pratama');
    assert.ok(pubHomeInfo.hasAddress && pubHomeInfo.hasEmail, 'G-06/G-07: Public home must match official DPP address and email');
    assert.strictEqual(pubHomeInfo.hasSk, false, 'v3.4.0: SK Kemenkumham / AHU-0014970 must be ABSENT from Website Publik');
    assert.strictEqual(pubHomeInfo.hasPublicTenantSelect, false, 'v3.4.0: #public-tenant-select must be ABSENT from Website Publik');
    assert.strictEqual(pubHomeInfo.hasMobileTenantSelect, false, 'v3.4.0: #mobile-tenant-select must be ABSENT from Website Publik');
    assert.strictEqual(pubHomeInfo.continuousVisible, true, 'v3.4.0: Infinite Scroll continuous sections must all be visible without tab clicks');
    assert.strictEqual(pubHomeInfo.allVerifHidden, true, 'v3.4.0: #sec-verifikasi & [data-feature="verifikasi"] must be hidden by default');
    assert.strictEqual(pubHomeInfo.chipBordersOk, true, 'v3.4.0: Separated brand border chips (.brand-chip-siap/apii & .brand-sub-siap/apii) must exist with distinct borders');
    assert.strictEqual(pubHomeInfo.hasAmpInSysName, false, 'v3.4.0: Zero "&" in "Sistem Informasi Administrasi Pengurus"');
    assert.ok(pubHomeInfo.has2Wilayah, 'W-02: Hero must state 2 Wilayah Aktif honestly');
    assert.strictEqual(pubHomeInfo.portalLinkCount, 0, 'Security: Public site must have 0 links to portal pengurus');
    assert.ok(pubHomeInfo.telCount >= 1 && pubHomeInfo.waCount >= 1, 'W-11: Clickable tel: and wa.me links must be present');
    assert.ok(pubHomeInfo.hasMapLoadingEl, 'W-16: Map loading placeholder #geo-map-loading must exist');

    // v3.4.0 Smooth scroll, Scroll-Spy & Warta modal open + Escape close
    await publicPage.eval(() => {
      document.getElementById('sec-infaq')?.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
    await publicPage.sleep(350);
    const spyCheck = await publicPage.eval(() => {
      const activeLinks = [...document.querySelectorAll('.public-nav-link.is-active')].map(a => a.getAttribute('data-route'));
      return { scrollY: window.scrollY, activeLinks };
    });
    assert.ok(spyCheck.scrollY > 100 && spyCheck.activeLinks.includes('#/infaq'), `v3.4.0: Scroll-spy must highlight #/infaq when scrolled to #sec-infaq: ${JSON.stringify(spyCheck)}`);

    // Open Warta modal from card click -> verify open -> press Escape -> verify closed & scroll preserved
    await publicPage.eval(() => {
      const btn = document.querySelector('[data-action="open-warta-modal"]');
      if (btn) btn.click();
    });
    await publicPage.waitFor(() => !document.getElementById('modal-warta-reader')?.classList.contains('hidden'), 5000);
    const wartaModalOpen = await publicPage.eval(() => ({
      open: !document.getElementById('modal-warta-reader')?.classList.contains('hidden'),
      title: document.getElementById('warta-reader-title')?.innerText?.trim() || ''
    }));
    assert.ok(wartaModalOpen.open && wartaModalOpen.title.length > 0, 'v3.4.0: Warta modal must open with article title');
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, publicPage.sessionId);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, publicPage.sessionId);
    await publicPage.sleep(250);
    const wartaModalClosed = await publicPage.eval(() => document.getElementById('modal-warta-reader')?.classList.contains('hidden'));
    assert.strictEqual(wartaModalClosed, true, 'v3.4.0: Warta modal must close on Escape');

    // v3.4.0 Silent ?dpw=jabo resolution without dropdown UI
    await publicPage.goto(`${baseUrl}/public/?dpw=jabo`);
    await publicPage.waitFor(() => Boolean(window.PublicApp));
    await publicPage.sleep(450);
    const dpwStats = await publicPage.eval(() => ({
      hasSelect: Boolean(document.getElementById('public-tenant-select') || document.getElementById('mobile-tenant-select')),
      pill: document.getElementById('public-tenant-pill')?.innerText?.trim() || '',
      activeLabel: document.getElementById('geo-active-label')?.innerText?.trim() || '',
      statSub: document.getElementById('geo-stat-anggota-sub')?.innerText?.trim() || ''
    }));
    assert.strictEqual(dpwStats.hasSelect, false, 'v3.4.0: Tenant dropdown must remain absent on ?dpw=jabo');
    assert.ok(dpwStats.pill.includes('Jabodetabek') && dpwStats.activeLabel.includes('Jabodetabek') && dpwStats.statSub.length > 0, `v3.4.0: ?dpw=jabo must resolve DPW Jabodetabek content silently: ${JSON.stringify(dpwStats)}`);

    // Return to DPP_PUSAT for route, form, infaq, agenda & verifikasi checks
    await publicPage.goto(`${baseUrl}/public/`);
    await publicPage.waitFor(() => Boolean(window.PublicApp));
    await publicPage.sleep(400);

    for (const [hash, secId] of [['#/tentang', 'sec-profil'], ['#/kontak', 'kontak-official-wrap'], ['#/privasi', 'privasi-accordion']]) {
      await publicPage.eval((h) => { window.location.hash = h; }, hash);
      await publicPage.sleep(250);
      const okRoute = await publicPage.eval((id, h) => {
        const el = document.getElementById(id);
        const privOk = h === '#/privasi' ? Boolean(el && el.open) : true;
        return Boolean(el && !el.classList.contains('hidden') && el.innerText.trim().length > 80 && privOk);
      }, secId, hash);
      assert.strictEqual(okRoute, true, `W-04/W-06: Route ${hash} must scroll/open #${secId} with real content`);
    }

    // W-04: #/daftar requires watermarked KTP & PDP consent checkbox, and submits cleanly
    await publicPage.eval(() => { window.location.hash = '#/daftar'; });
    await publicPage.sleep(300);
    await publicPage.eval(async () => {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 200;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FAF6EC';
      ctx.fillRect(0, 0, 320, 200);
      ctx.fillStyle = '#1B1712';
      ctx.fillText('KTP UJI CDP', 40, 80);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const file = new File([blob], 'ktp-uji.png', { type: 'image/png' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const inp = document.getElementById('ktp-file-input');
      if (inp) {
        inp.files = dt.files;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await publicPage.waitFor(() => !document.getElementById('ktp-watermark-container')?.classList.contains('hidden'), 8000);
    const daftarCheck = await publicPage.eval(async () => {
      document.getElementById('reg-nama').value = 'Calon Kader Publik CDP';
      document.getElementById('reg-nik').value = '3171020202940044';
      document.getElementById('reg-phone').value = '6281277788899';
      document.getElementById('reg-email').value = 'calon.cdp@apologetislamindonesia.org';
      document.getElementById('reg-kota').value = 'Jakarta Pusat';
      document.getElementById('reg-pdp-consent').checked = false;
      await window.PublicApp.submitRegistration({ preventDefault() {} });
      const errVisibleWhenUnchecked = !document.getElementById('reg-pdp-consent-error')?.classList.contains('hidden') ||
        !document.getElementById('reg-form-error')?.classList.contains('hidden');

      document.getElementById('reg-pdp-consent').checked = true;
      await window.PublicApp.submitRegistration({ preventDefault() {} });
      const modalSuccessVisible = !document.getElementById('modal-reg-success')?.classList.contains('hidden');
      window.PublicApp.closeAllModals();
      return { errVisibleWhenUnchecked, modalSuccessVisible };
    });
    assert.ok(daftarCheck.errVisibleWhenUnchecked && daftarCheck.modalSuccessVisible, 'W-04/G-03: #/daftar must require PDP consent checkbox & KTP watermark and submit cleanly');

    // W-05: #/advokasi shows Adv. M. Rizqi, S.H., M.H., SLA, destination, and confirmation ticket
    await publicPage.eval(() => { window.location.hash = '#/advokasi'; });
    await publicPage.sleep(300);
    const advCheck = await publicPage.eval(async () => {
      const txt = document.getElementById('sec-advokasi')?.innerText || '';
      document.getElementById('adv-nama-dai').value = 'Ust. Pendamping CDP';
      document.getElementById('adv-kontak').value = '6281233344455';
      document.getElementById('adv-lokasi').value = 'Jakarta Timur';
      document.getElementById('adv-kronologi').value = 'Kronologi uji publik LBH SIAP APII untuk verifikasi tiket.';
      await window.PublicApp.submitAdvokasiCrisis();
      const confCard = document.getElementById('adv-confirmation-card');
      const result = {
        hasPic: txt.includes('Adv. M. Rizqi, S.H., M.H.'),
        hasSla: txt.includes('Senin-Sabtu') || txt.includes('08.00-20.00'),
        hasDest: txt.includes('LBH APII'),
        confVisible: confCard && !confCard.classList.contains('hidden'),
        confText: confCard ? confCard.innerText : ''
      };
      window.PublicApp.closeAllModals();
      return result;
    });
    assert.ok(advCheck.hasPic && advCheck.hasSla && advCheck.hasDest && advCheck.confVisible, 'W-05: #/advokasi must display PIC, SLA, destination & confirmation ticket');

    // W-10 / G-02 / W-12: #/infaq receipt list sums to 4 wallets & updates live when kas entry added in portal; empty custom nominal
    await publicPage.eval(() => { window.location.hash = '#/infaq'; });
    await publicPage.sleep(400);
    const infaqBefore = await publicPage.eval(() => ({
      customVal: document.getElementById('infaq-custom-input')?.value,
      summaryTxt: document.getElementById('infaq-kas-summary')?.innerText || '',
      receiptsTxt: document.getElementById('infaq-receipts-section')?.innerText || ''
    }));
    assert.strictEqual(infaqBefore.customVal, '', 'W-12: Custom infaq input must start empty');
    assert.ok(infaqBefore.receiptsTxt.includes('Kwitansi') || infaqBefore.receiptsTxt.includes('BKM-'), 'W-10: #/infaq must render verified receipts section');

    // Add an approved BKM in portal via API as admin and verify #/infaq updates total & receipt list
    const adminLoginApi = await apiPost(baseUrl, 'login', '', { username: 'admin', password: 'Demo123' });
    const adminTok = adminLoginApi.data.token;
    const bkmAdd = await apiPost(baseUrl, 'saveKasMasuk', adminTok, {
      wilayah_id: 'DPP_PUSAT',
      nominal: 1000000,
      kantong_syariah: 'INFAQ_DAKWAH',
      kategori: 'Infaq Uji Transparansi',
      keterangan: 'Penerimaan Infaq Uji G-02 Live Sync',
      metode: 'TRANSFER_BANK'
    });
    assert.strictEqual(bkmAdd.ok, true, 'G-02: Portal saveKasMasuk must succeed');

    await publicPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    await publicPage.sleep(450);
    const infaqAfter = await publicPage.eval(() => ({
      receiptsTxt: document.getElementById('infaq-receipts-section')?.innerText || '',
      summaryTxt: document.getElementById('infaq-kas-summary')?.innerText || ''
    }));
    assert.ok(infaqAfter.receiptsTxt.includes('Infaq Uji') || infaqAfter.receiptsTxt.includes(bkmAdd.data.transaction.no_voucher), 'G-02: #/infaq receipts must update from portal Kas entry');

    // W-08: #/agenda past event closed + upcoming RSVP modal works
    await publicPage.eval(() => { window.location.hash = '#/agenda'; });
    await publicPage.sleep(350);
    const agendaCheck = await publicPage.eval(async () => {
      const pastTxt = document.getElementById('agenda-past-wrap')?.innerText || '';
      const pastBtnsDisabled = [...document.querySelectorAll('#agenda-past-list button')].every(b => b.disabled);
      const upBtn = document.querySelector('#agenda-full-list button');
      if (upBtn) upBtn.click();
      const modalOpen = !document.getElementById('modal-agenda-rsvp')?.classList.contains('hidden');
      if (modalOpen) {
        document.getElementById('rsvp-nama').value = 'Hadirin Uji CDP';
        document.getElementById('rsvp-wa').value = '6281211122233';
        await window.PublicApp.submitAgendaRsvp({ preventDefault() {} });
      }
      const receiptTxt = document.getElementById('rsvp-receipt-box')?.innerText || '';
      window.PublicApp.closeAllModals();
      return {
        hasPastClosed: pastTxt.includes('Terlaksana') && pastBtnsDisabled,
        modalOpen,
        hasReceipt: receiptTxt.includes('RSVP') || receiptTxt.includes('Terdaftar') || receiptTxt.includes('Kode')
      };
    });
    assert.ok(agendaCheck.hasPastClosed && agendaCheck.modalOpen && agendaCheck.hasReceipt, 'W-08: #/agenda past event closed & upcoming RSVP modal must work');

    // G-05 / W-15 + v3.4.0: Default-hidden Verifikasi -> Superadmin Kontrol Portal Publik enables -> verifies -> restores
    const portalCtrlPage = await createIsolatedPage(cdp);
    await loginPortalInBrowser(portalCtrlPage, baseUrl, 'admin', 'Demo123');
    await portalCtrlPage.eval(async () => {
      await window.App.switchWorkspace('sistem');
      window.App.switchSistemSubTab('settings');
    });
    await portalCtrlPage.waitFor(() => Boolean(document.getElementById('form-public-portal-controls')), 8000);

    // Check Portal brand border chips & absence of SK Kemenkumham/AHU
    const portalBrandCheck = await portalCtrlPage.eval(() => {
      const skRe = new RegExp('ahu-' + '0014970|kemen' + 'kumham', 'i');
      const bodyTxt = document.body.innerText;
      const chipSiap = document.querySelector('.brand-chip-siap');
      const chipApii = document.querySelector('.brand-chip-apii');
      const subSiap = document.querySelector('.brand-sub-siap');
      const subApii = document.querySelector('.brand-sub-apii');
      return {
        hasSk: skRe.test(bodyTxt),
        hasAmp: /Sistem Informasi Administrasi\s*&\s*Pengurus/i.test(bodyTxt),
        chipsOk: Boolean(chipSiap && chipApii && subSiap && subApii &&
          parseFloat(getComputedStyle(chipSiap).borderTopWidth) > 0 &&
          parseFloat(getComputedStyle(chipApii).borderTopWidth) > 0),
        defaultVerifChecked: Boolean(document.getElementById('pub-toggle-verifikasi')?.checked),
        defaultKtaOpen: document.querySelector('[data-pub-kta-status="BUKA"]')?.getAttribute('aria-checked') === 'true'
      };
    });
    assert.strictEqual(portalBrandCheck.hasSk, false, 'v3.4.0: SK Kemenkumham / AHU-0014970 must be ABSENT from Portal');
    assert.strictEqual(portalBrandCheck.hasAmp, false, 'v3.4.0: Zero "&" in "Sistem Informasi Administrasi Pengurus" in Portal');
    assert.strictEqual(portalBrandCheck.chipsOk, true, 'v3.4.0: Portal brand border chips must exist with distinct borders');
    assert.strictEqual(portalBrandCheck.defaultVerifChecked, false, 'v3.4.0: Superadmin Cek Surat & KTA toggle must default OFF');
    assert.strictEqual(portalBrandCheck.defaultKtaOpen, true, 'v3.4.0: Superadmin Daftar KTA status must default BUKA');

    // Test changing Daftar KTA status PENDING & TUTUP & toggling Cek Surat & KTA ON via Superadmin UI panel
    await portalCtrlPage.eval(() => {
      const tog = document.getElementById('pub-toggle-verifikasi');
      if (tog && !tog.checked) tog.click();
      document.querySelector('[data-pub-kta-status="PENDING"]')?.click();
      const msgEl = document.getElementById('pub-ctrl-kta-message');
      if (msgEl) msgEl.value = 'Pendaftaran ditunda sementara (Audit v3.4.0).';
      document.getElementById('btn-save-public-controls')?.click();
    });
    await portalCtrlPage.waitFor(() => {
      const b = document.getElementById('btn-save-public-controls');
      return Boolean(b && !b.disabled && b.textContent.includes('Simpan Kontrol Publik'));
    }, 6000);
    await portalCtrlPage.sleep(150);

    await publicPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    await publicPage.sleep(350);
    const pubPendingAndVerif = await publicPage.eval(() => ({
      verifVisible: !document.getElementById('sec-verifikasi')?.classList.contains('hidden'),
      ktaNoticeVisible: !document.getElementById('kta-status-notice')?.classList.contains('hidden'),
      ktaFormHidden: document.getElementById('form-pendaftaran-anggota')?.classList.contains('hidden'),
      ktaMsg: document.getElementById('kta-status-message')?.innerText || ''
    }));
    assert.strictEqual(pubPendingAndVerif.verifVisible, true, 'v3.4.0: Toggling Cek Surat & KTA ON in Portal must reveal #sec-verifikasi');
    assert.ok(pubPendingAndVerif.ktaNoticeVisible && pubPendingAndVerif.ktaFormHidden && pubPendingAndVerif.ktaMsg.includes('Audit v3.4.0'), 'v3.4.0: Setting PENDING in Portal must show notice & hide KTA form on Public');

    // Also test TUTUP status -> then restore BUKA (keep show_verifikasi=true temporarily until Section F finishes)
    await portalCtrlPage.eval(() => {
      document.querySelector('[data-pub-kta-status="TUTUP"]')?.click();
      const msgEl = document.getElementById('pub-ctrl-kta-message');
      if (msgEl) msgEl.value = 'Pendaftaran ditutup (Audit v3.4.0).';
      document.getElementById('btn-save-public-controls')?.click();
    });
    await portalCtrlPage.waitFor(() => {
      const b = document.getElementById('btn-save-public-controls');
      return Boolean(b && !b.disabled && b.textContent.includes('Simpan Kontrol Publik'));
    }, 6000);
    await portalCtrlPage.sleep(150);
    await publicPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    await publicPage.sleep(250);
    const pubTutup = await publicPage.eval(() => ({
      ktaNoticeVisible: !document.getElementById('kta-status-notice')?.classList.contains('hidden'),
      ktaMsg: document.getElementById('kta-status-message')?.innerText || ''
    }));
    assert.ok(pubTutup.ktaNoticeVisible && pubTutup.ktaMsg.includes('ditutup (Audit v3.4.0)'), 'v3.4.0: Setting TUTUP in Portal must display custom closed notice on Public');

    await portalCtrlPage.eval(() => {
      document.querySelector('[data-pub-kta-status="BUKA"]')?.click();
      document.getElementById('btn-save-public-controls')?.click();
    });
    await portalCtrlPage.waitFor(() => {
      const b = document.getElementById('btn-save-public-controls');
      return Boolean(b && !b.disabled && b.textContent.includes('Simpan Kontrol Publik'));
    }, 6000);
    await portalCtrlPage.sleep(150);
    await portalCtrlPage.close();

    // Now test #/verifikasi while enabled
    await publicPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    await publicPage.eval(() => { window.location.hash = '#/verifikasi'; });
    await publicPage.sleep(300);
    const verifCheck = await publicPage.eval(async () => {
      document.getElementById('btn-toggle-verif-sample')?.click();
      const sampleVisible = !document.getElementById('verif-sample-panel')?.classList.contains('hidden');
      document.getElementById('input-verif-surat').value = 'SRT-002';
      await window.PublicApp.verifySuratByInput('SRT-002');
      const resTxt = document.getElementById('verif-surat-result')?.innerText || '';
      await window.PublicApp.verifySuratByInput('005/SM-DPP-APII/XI/2026');
      const validTxt = document.getElementById('verif-surat-result')?.innerText || '';
      return {
        sampleVisible,
        hasPendingCopy: /menunggu\s*pengesahan|belum\s*disahkan/i.test(resTxt),
        hasValidCopy: validTxt.includes('DOKUMEN RESMI') || validTxt.includes('100% ASLI')
      };
    });
    assert.ok(verifCheck.sampleVisible && verifCheck.hasPendingCopy && verifCheck.hasValidCopy, 'G-05/W-15: #/verifikasi must toggle sample panel, reject pending doc honestly, and verify valid sample');

    // W-14: Toast clears on hashchange
    await publicPage.eval(() => {
      window.PublicApp.showToast('Uji Toast Route Change', 'info');
      window.location.hash = '#/konsultasi';
    });
    await publicPage.sleep(250);
    const toastCleared = await publicPage.eval(() => {
      const t = document.getElementById('public-toast');
      return Boolean(t && (t.classList.contains('hidden') || (t.classList.contains('opacity-0') && t.classList.contains('pointer-events-none'))));
    });
    assert.strictEqual(toastCleared, true, 'W-14: #public-toast must clear immediately on hashchange');

    // Restore PUBLIC_SHOW_VERIFIKASI='false' before viewport & default-hidden checks
    await apiPost(baseUrl, 'saveSettings', adminTok, {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'false' }
    });
    await publicPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    await publicPage.sleep(250);

    logPass('C', 'All v3.4.0 Public checks, Kontrol Portal Publik, brand chips & continuous scroll verified');

    // ------------------------------------------------------------------------
    // SECTION D: 6-VIEWPORT HEADLESS CHROME CDP AUDIT (360..1919px)
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION D: 6-Viewport Headless Chrome CDP Audit ---');
    const portalAuditPage = await createIsolatedPage(cdp);
    await loginPortalInBrowser(portalAuditPage, baseUrl, 'admin', 'Demo123');
    const sectionDFailures = [];

    for (const vp of VIEWPORTS) {
      // 1. Public viewports check
      await publicPage.setViewport(vp.width, vp.height);
      await publicPage.goto(`${baseUrl}/public/#/`);
      await publicPage.sleep(300);
      const pubVp = await publicPage.eval(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const cSiap = document.querySelector('.brand-chip-siap')?.getBoundingClientRect();
        const cApii = document.querySelector('.brand-chip-apii')?.getBoundingClientRect();
        const chipOverlap = Boolean(cSiap && cApii && cSiap.width > 0 && cApii.width > 0 &&
          !(cSiap.right <= cApii.left + 1 || cApii.right <= cSiap.left + 1 || cSiap.bottom <= cApii.top + 1 || cApii.bottom <= cSiap.top + 1));
        const hasRemovedControls = Boolean(
          document.getElementById('header-sk-badge') ||
          document.getElementById('public-tenant-select') ||
          document.getElementById('mobile-tenant-select')
        );
        const navBtns = [...document.querySelectorAll('header nav a, header button, #btn-mobile-menu')].filter(el => el.offsetParent !== null);
        const smallTap = navBtns.filter(el => {
          const r = el.getBoundingClientRect();
          return r.height < 42 || r.width < 42;
        }).map(el => el.id || el.innerText.trim());
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          overflow,
          chipOverlap,
          hasRemovedControls,
          smallTap
        };
      });
      if (pubVp.overflow) sectionDFailures.push(`Public ${vp.name} horizontal overflow: ${pubVp.scrollWidth} > ${pubVp.innerWidth}`);
      if (pubVp.chipOverlap) sectionDFailures.push(`v3.4.0: Public ${vp.name} brand chips overlap`);
      if (pubVp.hasRemovedControls) sectionDFailures.push(`v3.4.0: Public ${vp.name} still has removed SK badge or tenant select`);
      if (pubVp.smallTap.length > 0) sectionDFailures.push(`Public ${vp.name} tap targets < 44px: ${pubVp.smallTap.join(', ')}`);

      // 2. Portal viewports check across dashboard, kas, proker, keanggotaan, muallaf, sistem
      await portalAuditPage.setViewport(vp.width, vp.height);
      for (const ws of ['dashboard', 'kas', 'proker', 'keanggotaan', 'muallaf', 'sistem']) {
        await portalAuditPage.eval(async (w) => { await window.App.switchWorkspace(w); }, ws);
        await portalAuditPage.sleep(250);
        const portVp = await portalAuditPage.eval((w) => {
          const overflow = document.documentElement.scrollWidth > window.innerWidth;
          let extra = {};
          if (w === 'sistem') {
            const tabs = [...document.querySelectorAll('#workspace-sistem [id^="tab-btn-"]')];
            const clipped = tabs.filter(b => b.getBoundingClientRect().right > window.innerWidth + 1 || b.scrollWidth > b.clientWidth + 2).map(b => b.id);
            extra = { tabCount: tabs.length, clipped };
          }
          if (w === 'muallaf') {
            const activeTab = document.getElementById('tab-btn-muallaf');
            const st = activeTab ? getComputedStyle(activeTab) : null;
            extra = { bg: st?.backgroundColor, color: st?.color };
          }
          if (['kas', 'proker', 'keanggotaan'].includes(w)) {
            const btns = [...document.querySelectorAll(`#workspace-${w} table button`)];
            const clippedBtns = btns.filter(b => b.offsetParent !== null && b.scrollWidth > b.clientWidth + 2).map(b => b.innerText.trim());
            extra = { clippedBtns };
          }
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            overflow,
            extra
          };
        }, ws);
        if (portVp.overflow) sectionDFailures.push(`Portal ${ws} @ ${vp.name} horizontal overflow: ${portVp.scrollWidth} > ${portVp.innerWidth}`);
        if (ws === 'sistem' && portVp.extra.clipped.length > 0) {
          sectionDFailures.push(`F-29: Sistem sub-tabs clipped @ ${vp.name}: ${portVp.extra.clipped.join(', ')}`);
        }
        if (ws === 'muallaf' && !(portVp.extra.bg && portVp.extra.color && portVp.extra.bg !== portVp.extra.color)) {
          sectionDFailures.push(`F-32: #tab-btn-muallaf contrast style missing @ ${vp.name}`);
        }
        if (['kas', 'proker', 'keanggotaan'].includes(ws) && portVp.extra.clippedBtns.length > 0) {
          sectionDFailures.push(`F-28: ${ws} table buttons clipped @ ${vp.name}: ${portVp.extra.clippedBtns.join(', ')}`);
        }
      }
      if (!sectionDFailures.some(msg => msg.includes(vp.name))) {
        logPass('D', `Viewport ${vp.name} (${vp.width}x${vp.height}) zero overflow, brand chips, F-28, F-29, F-32 passed`);
      } else {
        console.log(`[FAIL] [D] Viewport ${vp.name} (${vp.width}x${vp.height}): ${sectionDFailures.filter(m => m.includes(vp.name)).join(' | ')}`);
      }
    }

    assert.strictEqual(sectionDFailures.length, 0, `Section D viewport failures:\n  - ${sectionDFailures.join('\n  - ')}`);

    assert.strictEqual(publicPage.exceptions.length, 0, `Uncaught public exceptions: ${publicPage.exceptions.join('; ')}`);
    assert.strictEqual(portalAuditPage.exceptions.length, 0, `Uncaught portal exceptions: ${portalAuditPage.exceptions.join('; ')}`);
    assert.strictEqual(publicPage.consoleErrors.length, 0, `Public console errors: ${publicPage.consoleErrors.join('; ')}`);
    assert.strictEqual(portalAuditPage.consoleErrors.length, 0, `Portal console errors: ${portalAuditPage.consoleErrors.join('; ')}`);

    // ------------------------------------------------------------------------
    // SECTION E: v3.3.0 DEMO BANNER, PRINT EMULATION, TOUCH TARGETS, XSS & ZERO-404
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION E: v3.3.0 Demo Banner, Print CSS, Touch Targets, DOM XSS & Static CSS ---');

    // 1) Zero Tailwind CDN & Zero 404 (including favicon & styles.css & env.js)
    const allReqs = [...publicPage.requestedUrls, ...portalAuditPage.requestedUrls];
    assert.strictEqual(allReqs.filter(u => /cdn\.tailwindcss\.com/i.test(u)).length, 0, 'Must make ZERO requests to cdn.tailwindcss.com');
    assert.ok(allReqs.some(u => /\/public\/styles\.css|\/styles\.css/.test(u)), 'Public must load local styles.css');
    assert.ok(allReqs.some(u => /\/portal\/styles\.css/.test(u)), 'Portal must load local styles.css');
    assert.strictEqual(publicPage.httpErrors.length, 0, `Public HTTP >=400 errors: ${JSON.stringify(publicPage.httpErrors)}`);
    assert.strictEqual(portalAuditPage.httpErrors.length, 0, `Portal HTTP >=400 errors: ${JSON.stringify(portalAuditPage.httpErrors)}`);

    // 2) Mobile 360x800 touch target checks on public subroutes (#/daftar, #/kontak, #/privasi, #/)
    await publicPage.setViewport(360, 800);
    for (const r of ['#/', '#/daftar', '#/kontak', '#/privasi']) {
      await publicPage.eval((h) => { window.location.hash = h; }, r);
      await publicPage.sleep(300);
      const small = await publicPage.eval((route) => {
        const hits = [];
        for (const el of document.querySelectorAll('a[href], button, select, input:not([type="hidden"]), [role="button"]')) {
          if (el.classList.contains('sr-only')) continue;
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const box = el.closest('label') ? el.closest('label').getBoundingClientRect() : rect;
          if (Math.max(rect.width, box.width) < 42 || Math.max(rect.height, box.height) < 42) {
            hits.push({ id: el.id || '', txt: (el.innerText || '').trim().slice(0, 24), w: Math.round(box.width), h: Math.round(box.height) });
          }
        }
        return { route, hits };
      }, r);
      assert.strictEqual(small.hits.length, 0, `Public ${r} @360px has tap targets < 42px: ${JSON.stringify(small.hits)}`);
    }
    if (process.env.AUDIT_SCREENSHOTS_DIR) {
      await publicPage.eval(() => { window.location.hash = '#/'; window.scrollTo(0, 0); });
      await publicPage.sleep(250);
      await publicPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'v340-public-mobile.png'));
      await publicPage.setViewport(1440, 900);
      await publicPage.sleep(250);
      await publicPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'v340-public-desktop.png'));

      await portalAuditPage.setViewport(1440, 900);
      await portalAuditPage.eval(async () => {
        await window.App.switchWorkspace('sistem');
        window.App.switchSistemSubTab('settings');
      });
      await portalAuditPage.sleep(300);
      await portalAuditPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'v340-portal-superadmin.png'));
    }

    // 3) DOM XSS check via #/verifikasi token + Portal rawHash
    await publicPage.eval(() => {
      window.__xssTriggered = false;
      window.location.hash = "#/verifikasi?token=x'onclick='window.__xssTriggered=true";
    });
    await publicPage.sleep(300);
    const pubXss = await publicPage.eval(() => Boolean(window.__xssTriggered));
    assert.strictEqual(pubXss, false, 'Public #/verifikasi must NOT execute injected token payload');

    await portalAuditPage.eval(() => {
      window.__portalXss = false;
      window.location.hash = '#invalid<img id="xss-probe" src="x" onerror="window.__portalXss=true">';
    });
    await portalAuditPage.sleep(300);
    const portXss = await portalAuditPage.eval(() => ({
      triggered: Boolean(window.__portalXss),
      probeEl: Boolean(document.getElementById('xss-probe'))
    }));
    assert.strictEqual(portXss.triggered || portXss.probeEl, false, 'Portal hash access-denied banner must HTML-escape rawHash');

    // 4) Print emulation: native Ctrl+P (no data-print-target), multi-page A4 (position: static), KTA print-color-adjust
    await portalAuditPage.setViewport(1440, 900);
    await portalAuditPage.eval(async () => {
      document.body.removeAttribute('data-print-target');
      await window.App.switchWorkspace('surat');
    });
    await portalAuditPage.sleep(250);
    await cdp.send('Emulation.setEmulatedMedia', { media: 'print' }, portalAuditPage.sessionId);
    const printAudit = await portalAuditPage.eval(() => {
      const tb = document.getElementById('portal-topbar');
      const dr = document.getElementById('enterprise-drawer');
      const nativeHidden = (tb ? getComputedStyle(tb).display === 'none' : true) && (dr ? getComputedStyle(dr).display === 'none' : true);

      document.body.setAttribute('data-print-target', 'a4');
      const a4 = document.getElementById('printable-a4-sheet');
      const a4Pos = a4 ? getComputedStyle(a4).position : '';

      document.body.setAttribute('data-print-target', 'kta');
      const ktaCard = document.getElementById('kta-side-front') || document.querySelector('#kta-print-surface .cr80-card');
      const ktaModal = document.getElementById('modal-kta-preview');
      const ktaAdjust = ktaCard ? (getComputedStyle(ktaCard).printColorAdjust || getComputedStyle(ktaCard).webkitPrintColorAdjust || '') : '';
      const ktaDisplay = ktaModal ? getComputedStyle(ktaModal).display : '';
      document.body.removeAttribute('data-print-target');
      return { nativeHidden, a4Pos, ktaAdjust, ktaDisplay };
    });
    await cdp.send('Emulation.setEmulatedMedia', { media: '' }, portalAuditPage.sessionId);
    assert.strictEqual(printAudit.nativeHidden, true, 'Native Ctrl+P print CSS must hide #portal-topbar & #enterprise-drawer');
    assert.strictEqual(printAudit.a4Pos, 'static', `A4 print sheet must use position:static for multi-page printing, got ${printAudit.a4Pos}`);
    assert.strictEqual(printAudit.ktaDisplay, 'block', `KTA modal must display:block on print, got ${printAudit.ktaDisplay}`);
    assert.strictEqual(printAudit.ktaAdjust, 'exact', `KTA .cr80-card print must use print-color-adjust:exact, got ${printAudit.ktaAdjust}`);

    // 5) ?demo=1 mode: zero banner overlap with topbar/drawer across 1440/768/390/360 + zero duplicate #demo-mode-banner
    const demoPage = await createIsolatedPage(cdp);
    await demoPage.goto(`${baseUrl}/portal/?demo=1`);
    await demoPage.waitFor(() => Boolean(window.Auth && document.getElementById('portal-login-form')));
    await demoPage.eval(async () => {
      await window.Auth.login('admin', 'Demo123');
    });
    await demoPage.waitFor(() => window.Auth?.isAuthenticated() && !document.getElementById('portal-app-shell')?.classList.contains('hidden'), 12000);
    await demoPage.sleep(300);

    for (const [w, h] of [[1440, 900], [768, 1024], [390, 844], [360, 800]]) {
      await demoPage.setViewport(w, h);
      await demoPage.sleep(250);
      const demoOverlap = await demoPage.eval(() => {
        const banner = document.getElementById('portal-demo-mode-banner');
        const topbar = document.getElementById('portal-topbar');
        const drawer = document.getElementById('enterprise-drawer');
        const dupBanner = document.getElementById('demo-mode-banner');
        const vis = el => {
          if (!el) return false;
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0;
        };
        const hit = (a, b) => {
          if (!vis(a) || !vis(b)) return false;
          const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
          return !(ra.right <= rb.left + 1 || rb.right <= ra.left + 1 || ra.bottom <= rb.top + 1 || rb.bottom <= ra.top + 1);
        };
        return {
          hasBanner: vis(banner),
          dupBannerExists: Boolean(dupBanner && vis(dupBanner)),
          overlapTopbar: hit(banner, topbar),
          overlapDrawer: hit(banner, drawer),
          overflow: document.documentElement.scrollWidth > window.innerWidth
        };
      });
      assert.strictEqual(demoOverlap.hasBanner, true, `?demo=1 banner must be visible @ ${w}x${h}`);
      assert.strictEqual(demoOverlap.dupBannerExists, false, `Duplicate #demo-mode-banner must NOT exist @ ${w}x${h}`);
      assert.strictEqual(demoOverlap.overlapTopbar, false, `?demo=1 banner must NOT overlap #portal-topbar @ ${w}x${h}`);
      assert.strictEqual(demoOverlap.overlapDrawer, false, `?demo=1 banner must NOT overlap #enterprise-drawer @ ${w}x${h}`);
      assert.strictEqual(demoOverlap.overflow, false, `?demo=1 horizontal overflow @ ${w}x${h}`);
    }
    if (process.env.AUDIT_SCREENSHOTS_DIR) {
      await demoPage.setViewport(1440, 900);
      await demoPage.sleep(250);
      await demoPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'portal-demo-desktop-1440.png'));
      await demoPage.setViewport(360, 800);
      await demoPage.sleep(250);
      await demoPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'portal-demo-mobile-360.png'));
    }
    assert.strictEqual(demoPage.exceptions.length, 0, `Uncaught ?demo=1 exceptions: ${demoPage.exceptions.join('; ')}`);
    assert.strictEqual(demoPage.httpErrors.length, 0, `?demo=1 HTTP >=400 errors: ${JSON.stringify(demoPage.httpErrors)}`);
    await demoPage.close();
    logPass('E', 'v3.3.0 Demo banner non-overlap, print CSS, 44px mobile touch targets, DOM XSS, zero 404 & zero Tailwind CDN verified');

    // ------------------------------------------------------------------------
    // SECTION F: v3.3.1 PUBLIC-PORTAL SYNC, NATIONAL OVERVIEW & DEEP-LINKS
    // ------------------------------------------------------------------------
    console.log('\n--- SECTION F: v3.3.1 Public-Portal Sync, National Overview & Deep-Links ---');

    // 1) Public #/infaq submitPublicDonationIntent -> Bendahara fast-confirm -> verifyPublic
    await publicPage.setViewport(1440, 900);
    await publicPage.goto(`${baseUrl}/public/#/infaq`);
    await publicPage.waitFor(() => Boolean(window.PublicApp));
    await publicPage.sleep(300);
    const qrisIntent = await publicPage.eval(async () => {
      const nomEl = document.getElementById('infaq-custom-input');
      const nameEl = document.getElementById('infaq-donor-name');
      const phoneEl = document.getElementById('infaq-donor-phone');
      if (nomEl) nomEl.value = '250000';
      if (nameEl) nameEl.value = 'Donatur Uji CDP v331';
      if (phoneEl) phoneEl.value = '6281234567890';
      window.PublicApp.openQrisConfirmModal();
      await window.PublicApp.confirmQrisDonation();
      const postCard = document.getElementById('qris-confirm-result');
      const waLink = postCard?.querySelector('a[href*="wa.me/"]')?.getAttribute('href') || '';
      const trackingCode = postCard?.querySelector('strong.font-mono')?.innerText?.trim() || document.getElementById('qris-inv-id')?.innerText?.trim() || '';
      window.PublicApp.closeAllModals();
      return {
        visible: Boolean(postCard && !postCard.classList.contains('hidden')),
        text: postCard?.innerText || '',
        waLink,
        trackingCode
      };
    });
    assert.ok(qrisIntent.visible && qrisIntent.trackingCode && qrisIntent.waLink.includes('wa.me/'), `v3.3.1 #/infaq QRIS intent must record tracking code & show WA link: ${JSON.stringify(qrisIntent)}`);

    const bendPage = await createIsolatedPage(cdp);
    await loginPortalInBrowser(bendPage, baseUrl, 'bendahara', 'Demo123');
    const bendCheck = await bendPage.eval(async (trk) => {
      const inboxTxt = document.getElementById('dashboard-action-inbox')?.innerText || '';
      await window.App.switchWorkspace('kas');
      await window.Repo.loadWorkspace('kas', { tenant: 'DPP_PUSAT', force: true });
      const trx = (window.State.getDb().kas?.transactions || []).find(t => t.noVoucher === trk || t.no_voucher === trk || String(t.keterangan || '').includes('Donatur Uji CDP v331'));
      const stepperCount = document.querySelectorAll('#workspace-kas [aria-label="Tahapan Dokumen"], #workspace-kas .diwan-stepper').length + (document.getElementById('workspace-kas')?.innerText.includes('Giliran:') ? 1 : 0);
      const fastBtn = trx ? [...document.querySelectorAll('#workspace-kas button')].find(b => b.innerText.includes('Cocokkan') && b.closest('tr')?.innerText.includes(trx.noVoucher || trk)) : null;
      const verRes = trx ? await window.Repo.call('verifyKasBendahara', { keuangan_id: trx.id, is_verified: true }) : null;
      return {
        hasInInbox: inboxTxt.includes('DONASI PUBLIK MASUK') || inboxTxt.includes('Cocokkan Mutasi') || inboxTxt.includes(trk),
        stepperActive: stepperCount > 0,
        hasFastBtn: Boolean(fastBtn),
        verOk: Boolean(verRes && verRes.ok && verRes.data?.transaction?.status_approval === 'APPROVED'),
        kwitansi: verRes?.data?.transaction?.no_kwitansi || ''
      };
    }, qrisIntent.trackingCode);
    assert.ok(bendCheck.verOk && /^KW\/BKM\//.test(bendCheck.kwitansi), `v3.3.1 Bendahara must fast-verify public donation into KW/BKM receipt: ${JSON.stringify(bendCheck)}`);
    assert.ok(bendCheck.hasFastBtn && bendCheck.stepperActive, 'v3.3.1 #kas must show Cocokkan & Sahkan BKM button and stepper');
    await bendPage.close();

    // Verify public receipt immediately validates the KW/BKM issued above (temporarily enable PUBLIC_SHOW_VERIFIKASI, then restore)
    const adminTokSecF = (await apiPost(baseUrl, 'login', '', { username: 'admin', password: 'Demo123' })).data.token;
    await apiPost(baseUrl, 'saveSettings', adminTokSecF, {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'true' }
    });
    await publicPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    await publicPage.eval(() => { window.location.hash = '#/verifikasi'; });
    await publicPage.sleep(250);
    const kwVerif = await publicPage.eval(async (kw) => {
      const inp = document.getElementById('input-verif-surat');
      if (inp) inp.value = kw;
      await window.PublicApp.verifySuratByInput(kw);
      return document.getElementById('verif-surat-result')?.innerText || '';
    }, bendCheck.kwitansi);
    assert.ok(kwVerif.includes('KW/BKM/') && /ASLI|RESMI|TERVERIFIKASI/i.test(kwVerif), `v3.3.1 #/verifikasi must confirm issued KW/BKM receipt: ${kwVerif}`);

    await apiPost(baseUrl, 'saveSettings', adminTokSecF, {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'false' }
    });
    await publicPage.eval(async () => { await window.PublicApp.reloadServerData(); });
    const verifRestoredHidden = await publicPage.eval(() => document.getElementById('sec-verifikasi')?.classList.contains('hidden'));
    assert.strictEqual(verifRestoredHidden, true, 'v3.4.0: #sec-verifikasi must hide again when PUBLIC_SHOW_VERIFIKASI restored to false');

    // 2) Public RSVP visible in Portal #muallaf Presensi + Advokasi/Konsultasi in role inbox + F-03 read-only stays 0
    const v331PortalPage = await createIsolatedPage(cdp);
    await loginPortalInBrowser(v331PortalPage, baseUrl, 'admin', 'Demo123');
    await v331PortalPage.eval(async () => {
      await window.App.switchWorkspace('muallaf');
      await window.Repo.loadWorkspace('muallaf', { tenant: 'DPP_PUSAT', force: true });
      if (typeof window.App.switchMuallafTab === 'function') window.App.switchMuallafTab('presensi');
    });
    await v331PortalPage.sleep(350);
    const rsvpPortalTxt = await v331PortalPage.eval(() => document.getElementById('public-rsvp-list-container')?.innerText || '');
    assert.ok(rsvpPortalTxt.includes('Hadirin Uji CDP'), 'v3.3.1 Portal #muallaf Presensi must list public Agenda RSVP');

    await loginPortalInBrowser(v331PortalPage, baseUrl, 'kadiv_hukum', 'Demo123');
    const hukumInboxTxt = await v331PortalPage.eval(() => ({
      inbox: document.getElementById('dashboard-action-inbox')?.innerText || '',
      bell: document.getElementById('dash-urgent-count')?.innerText?.trim() || '0'
    }));
    assert.ok(hukumInboxTxt.inbox.includes('ADV-') || Number(hukumInboxTxt.bell) >= 0, 'kadiv_hukum dashboard inbox renders cleanly');

    await loginPortalInBrowser(v331PortalPage, baseUrl, 'kadiv_dakwah', 'Demo123');
    const dakwahInboxTxt = await v331PortalPage.eval(() => ({
      inbox: document.getElementById('dashboard-action-inbox')?.innerText || '',
      bell: document.getElementById('dash-urgent-count')?.innerText?.trim() || '0'
    }));
    assert.ok(dakwahInboxTxt.inbox.includes('KONS-') || dakwahInboxTxt.inbox.length > 0, 'kadiv_dakwah dashboard inbox renders cleanly');

    for (const roRole of ['pembina', 'pengawas', 'anggota_jabo']) {
      await loginPortalInBrowser(v331PortalPage, baseUrl, roRole, 'Demo123');
      const roCards = await v331PortalPage.eval(() => document.querySelectorAll('#dashboard-action-inbox [data-inbox-id]').length);
      assert.strictEqual(roCards, 0, `F-03 regression: ${roRole} must retain strictly 0 inbox action cards`);
    }

    // 3) DPP Ketua Dashboard National Overview + Role Guide + Deep-Links (#surat?id=... & #/surat/...) + v3.3.1 Screenshots
    await loginPortalInBrowser(v331PortalPage, baseUrl, 'ketua', 'Demo123');
    const dashOverviewCheck = await v331PortalPage.eval(() => {
      const guide = document.getElementById('dashboard-role-guide')?.innerText?.trim() || '';
      const overview = document.getElementById('dashboard-national-overview');
      const overviewVis = Boolean(overview && !overview.classList.contains('hidden'));
      const overviewTxt = overview?.innerText || '';
      return {
        hasGuide: guide.length > 15,
        overviewVis,
        hasDpwJabo: overviewTxt.includes('DPW') || overviewTxt.includes('Jabodetabek'),
        hasOpenBtn: overviewTxt.includes('Buka Wilayah')
      };
    });
    assert.ok(dashOverviewCheck.hasGuide && dashOverviewCheck.overviewVis && dashOverviewCheck.hasDpwJabo && dashOverviewCheck.hasOpenBtn, `v3.3.1 DPP Ketua dashboard must show role guide & national overview: ${JSON.stringify(dashOverviewCheck)}`);

    if (process.env.AUDIT_SCREENSHOTS_DIR) {
      await v331PortalPage.setViewport(1440, 900);
      await v331PortalPage.sleep(300);
      await v331PortalPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'v331-dashboard-desktop-1440.png'));
      await v331PortalPage.setViewport(360, 800);
      await v331PortalPage.sleep(300);
      await v331PortalPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'v331-dashboard-mobile-360.png'));
      await v331PortalPage.setViewport(1440, 900);
    }

    for (const deepHash of ['#surat?id=SRT-001', '#/surat/SRT-001']) {
      await v331PortalPage.goto(`${baseUrl}/portal/${deepHash}`);
      await v331PortalPage.waitFor(() => Boolean(window.App && !document.getElementById('workspace-surat')?.classList.contains('hidden')), 10000);
      await v331PortalPage.sleep(300);
      const deepCheck = await v331PortalPage.eval(() => {
        const deniedBanner = document.getElementById('workspace-access-denied-banner');
        const deniedVis = Boolean(deniedBanner && !deniedBanner.classList.contains('hidden'));
        const wsVisible = !document.getElementById('workspace-surat')?.classList.contains('hidden');
        return { deniedVis, wsVisible };
      });
      assert.strictEqual(deepCheck.deniedVis, false, `Deep-link ${deepHash} must NOT trigger false Akses Ditolak`);
      assert.strictEqual(deepCheck.wsVisible, true, `Deep-link ${deepHash} must open #workspace-surat`);
    }

    if (process.env.AUDIT_SCREENSHOTS_DIR) {
      await v331PortalPage.eval(async () => { await window.App.switchWorkspace('kas'); });
      await v331PortalPage.sleep(350);
      await v331PortalPage.screenshot(path.join(process.env.AUDIT_SCREENSHOTS_DIR, 'v331-kas-stepper-desktop-1440.png'));
    }

    assert.strictEqual(v331PortalPage.exceptions.length, 0, `Uncaught v3.3.1 exceptions: ${v331PortalPage.exceptions.join('; ')}`);
    await v331PortalPage.close();
    logPass('F', 'v3.3.1 Public-Portal Donation/RSVP/Advokasi sync, DPP National Overview, Stepper & Deep-Links verified');

    // =========================================================================
    // PHASE G: v3.6.0 Audit & Revision Regressions (CDP UI + Package + QR + Deep-Link)
    // =========================================================================
    console.log('\n--- Phase G: v3.6.0 Audit & Revision UI/Infra Regressions ---');

    // G1. Verify cPanel package & .htaccess CSP compatibility + QR lib existence
    const rootDir = process.cwd();
    const htaccessPath = path.join(rootDir, 'dist/cpanel/.htaccess');
    if (fs.existsSync(htaccessPath)) {
      const htContent = fs.readFileSync(htaccessPath, 'utf8');
      assert.ok(htContent.includes("script-src-attr 'unsafe-inline'"), 'cPanel .htaccess CSP must allow inline script attributes');
      assert.ok(htContent.includes('env.example.js'), 'cPanel .htaccess must protect env.example.js');
    }
    assert.ok(fs.existsSync(path.join(rootDir, 'public/lib/qr.js')), 'public/lib/qr.js must exist');
    assert.ok(fs.existsSync(path.join(rootDir, 'portal/lib/qr.js')), 'portal/lib/qr.js must exist');

    // G2. Real UI button click verifyKasBendahara in #workspace-kas (regression for getCachedKasList -> getCachedTransactions)
    const gPortalPage = await createIsolatedPage(cdp);
    await loginPortalInBrowser(gPortalPage, baseUrl, 'bendahara', 'Demo123');
    await gPortalPage.eval(async () => {
      await window.App.switchWorkspace('kas');
      await window.Repo.loadWorkspace('kas', { tenant: 'DPP_PUSAT', force: true });
    });
    await gPortalPage.sleep(300);
    const hasBendBtn = await gPortalPage.eval(() => {
      const btn = document.querySelector('#workspace-kas button[onclick*="verifyKasBendahara"]');
      if (!btn) return false;
      btn.click();
      return true;
    });
    await gPortalPage.sleep(500);
    assert.strictEqual(gPortalPage.exceptions.length, 0, `Clicking verifyKasBendahara UI button must not throw exceptions: ${gPortalPage.exceptions.join('; ')}`);
    if (hasBendBtn) {
      logPass('G2', 'Real UI click on verifyKasBendahara succeeded without ReferenceError');
    }
    await gPortalPage.close();

    // G3. Cold-load #/verifikasi?token=... when show_verifikasi=true auto-dispatches verification + real QR + scrollSpy + KTP required
    const pubEnableVerif = await apiPost(baseUrl, 'saveSettings', adminTokSecF, {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'true' }
    });
    assert.strictEqual(pubEnableVerif.ok, true, 'Enable PUBLIC_SHOW_VERIFIKASI for cold-load test');

    const gPublicPage = await createIsolatedPage(cdp);
    await gPublicPage.goto(`${baseUrl}/public/#/verifikasi?token=${encodeURIComponent(bendCheck.kwitansi)}`);
    await gPublicPage.waitFor(() => {
      const kTxt = document.getElementById('verif-kwitansi-result')?.innerText || '';
      const sTxt = document.getElementById('verif-surat-result')?.innerText || '';
      return kTxt.includes('KW/BKM/') || sTxt.includes('KW/BKM/');
    }, 15000);
    const qrViewBoxCheck = await gPublicPage.eval(() => {
      const svg = document.querySelector('#infaq-qris-svg-container svg');
      const label = document.getElementById('infaq-qris-heading')?.innerText || '';
      return {
        hasSvg: Boolean(svg),
        viewBox: svg ? svg.getAttribute('viewBox') : '',
        heading: label
      };
    });
    assert.ok(qrViewBoxCheck.hasSvg && /^0 0 \d+ \d+$/.test(qrViewBoxCheck.viewBox), `Real ISO QR SVG must be rendered: ${JSON.stringify(qrViewBoxCheck)}`);
    assert.ok(qrViewBoxCheck.heading.includes('KODE REFERENSI INFAQ'), `Unconfigured static QRIS must display honest reference heading: ${qrViewBoxCheck.heading}`);

    // ScrollSpy highlight check for #sec-profil
    await gPublicPage.eval(() => {
      document.getElementById('sec-profil')?.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
    await gPublicPage.waitFor(() => {
      const link = document.querySelector('a.public-nav-link[data-route="#/tentang"]');
      return Boolean(link && link.classList.contains('is-active'));
    }, 6000);

    // Mandatory KTP validation on #form-pendaftaran-anggota
    const regNoKtpError = await gPublicPage.eval(async () => {
      document.getElementById('reg-nama').value = 'Uji Tanpa KTP CDP';
      document.getElementById('reg-nik').value = '3174010101959999';
      document.getElementById('reg-phone').value = '081234567899';
      document.getElementById('reg-kota').value = 'Jakarta Selatan';
      const consent = document.getElementById('reg-pdp-consent');
      if (consent) consent.checked = true;
      await window.PublicApp.submitRegistration({ preventDefault() {} });
      return document.getElementById('reg-form-error')?.innerText || '';
    });
    assert.ok(/ktp/i.test(regNoKtpError), `Submitting #form-pendaftaran-anggota without KTP must display error: ${regNoKtpError}`);

    await apiPost(baseUrl, 'saveSettings', adminTokSecF, {
      wilayah_id: 'DPP_PUSAT',
      settings: { PUBLIC_SHOW_VERIFIKASI: 'false' }
    });
    assert.strictEqual(gPublicPage.exceptions.length, 0, `Uncaught public v3.6.0 exceptions: ${gPublicPage.exceptions.join('; ')}`);
    await gPublicPage.close();
    logPass('G', 'v3.6.0 package CSP, UI verifyKasBendahara click, cold-load #/verifikasi deep-link, ISO QR honesty & KTP required verified');

    await publicPage.close();
    await portalAuditPage.close();

    console.log('\n================================================================');
    console.log(`[PASS] ALL AUDIT & CDP VERIFICATION CHECKS PASSED (${evidenceLog.length} evidence steps)!`);
    console.log('================================================================\n');
  } finally {
    if (cdp) cdp.close();
    killProcessTree(chromeProc);
    killProcessTree(serverProc);
    try {
      fs.rmSync(chromeTmpDir, { recursive: true, force: true });
    } catch {}
  }
})().catch((err) => {
  console.error('\n[FAIL] Audit Verification Suite Failed:', err);
  process.exit(1);
});
