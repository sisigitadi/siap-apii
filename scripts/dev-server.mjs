/**
 * SIAP APII Enterprise v3.2.0
 * Lightweight Zero-Dependency Local Dev Server + Local GAS VM Bridge (/api)
 * Yayasan Apologet Islam Indonesia
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGasVmRuntime } from './lib/gas-vm.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_GAS_PATH = path.join(ROOT_DIR, 'build', 'dist_Code.gs');
const MAX_API_BODY_BYTES = 12 * 1024 * 1024; // 12 MB for base64 file uploads

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8'
};

let cachedGasRuntime = null;
let cachedGasMtimeMs = 0;

function getGasRuntime() {
  if (!fs.existsSync(DIST_GAS_PATH)) {
    return null;
  }
  const stat = fs.statSync(DIST_GAS_PATH);
  if (!cachedGasRuntime || stat.mtimeMs !== cachedGasMtimeMs) {
    const code = fs.readFileSync(DIST_GAS_PATH, 'utf8');
    cachedGasRuntime = createGasVmRuntime({
      distCode: code,
      runSetup: true,
      seedFixtures: true
    });
    cachedGasMtimeMs = stat.mtimeMs;
    console.log(`[GAS-VM] Loaded build/dist_Code.gs (${cachedGasRuntime.sheetsMap.size} sheets initialized + dev fixtures seeded)`);
  }
  return cachedGasRuntime;
}

function sendJson(res, statusCode, obj) {
  const payload = JSON.stringify(obj);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(payload);
}

function handleApiBridge(req, res, parsedUrl) {
  let runtime;
  try {
    runtime = getGasRuntime();
  } catch (err) {
    console.error('[GAS-VM] Init error:', err);
    sendJson(res, 500, { ok: false, error: 'Gagal memuat build/dist_Code.gs: ' + err.message });
    return;
  }

  if (!runtime) {
    sendJson(res, 503, {
      ok: false,
      error: 'build/dist_Code.gs belum tersedia. Jalankan "npm run build:gas" terlebih dahulu.'
    });
    return;
  }

  const params = Object.fromEntries(parsedUrl.searchParams.entries());
  const multiParams = {};
  for (const [k, v] of parsedUrl.searchParams.entries()) {
    if (!multiParams[k]) multiParams[k] = [];
    multiParams[k].push(v);
  }

  if (req.method === 'GET') {
    try {
      const output = runtime.context.doGet({ parameter: params, parameters: multiParams });
      const body = output && typeof output.getContent === 'function'
        ? output.getContent()
        : JSON.stringify(output);
      const mime = output && typeof output.getMimeType === 'function'
        ? output.getMimeType()
        : 'application/json; charset=utf-8';
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
      res.end(body);
    } catch (err) {
      console.error('[GAS-VM] doGet error:', err);
      sendJson(res, 500, { ok: false, error: err.message });
    }
    return;
  }

  if (req.method === 'POST') {
    const chunks = [];
    let totalBytes = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_API_BODY_BYTES) {
        aborted = true;
        sendJson(res, 413, { ok: false, error: 'Payload terlalu besar (> 12 MB).' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      const rawBody = Buffer.concat(chunks).toString('utf8');
      try {
        const output = runtime.context.doPost({
          parameter: params,
          parameters: multiParams,
          postData: {
            contents: rawBody,
            length: rawBody.length,
            type: req.headers['content-type'] || 'application/json'
          }
        });
        const body = output && typeof output.getContent === 'function'
          ? output.getContent()
          : JSON.stringify(output);
        const mime = output && typeof output.getMimeType === 'function'
          ? output.getMimeType()
          : 'application/json; charset=utf-8';
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
        res.end(body);
      } catch (err) {
        console.error('[GAS-VM] doPost error:', err);
        sendJson(res, 500, { ok: false, error: err.message });
      }
    });
    return;
  }

  sendJson(res, 405, { ok: false, error: `Method ${req.method} tidak didukung pada /api.` });
}

const BLOCKED_TOP_PATHS = new Set([
  '.git', '.github', '.vscode', '.idea', '.env',
  'apps-script', 'scripts', 'docs', 'build', 'dist', 'node_modules',
  'outputs', 'graphify-out'
]);

function isBlockedPathname(pathname) {
  const normalized = path.posix.normalize(String(pathname || '/').replace(/\\/g, '/'));
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length === 0) return false;
  const first = segments[0].toLowerCase();
  if (BLOCKED_TOP_PATHS.has(first)) return true;
  if (segments.some((seg) => seg.startsWith('.') && seg !== '.well-known')) return true;
  if (segments.length === 1 && /\.(md|pdf|mp4|pptx|gs|json|lock|mjs|cjs|js|html|txt|css)$/i.test(first)) {
    const allowedInPublic = fs.existsSync(path.join(ROOT_DIR, 'public', first));
    return !allowedInPublic;
  }
  return false;
}

function getFilePath(pathname) {
  if (pathname === '/' || pathname === '') {
    return path.join(ROOT_DIR, 'public', 'index.html');
  }
  if (pathname === '/portal/module-catalog.js') {
    return path.join(ROOT_DIR, 'public', 'module-catalog.js');
  }
  if (pathname === '/portal/') {
    return path.join(ROOT_DIR, 'portal', 'index.html');
  }
  if (pathname === '/pengurus/') {
    return path.join(ROOT_DIR, 'portal', 'index.html');
  }
  if (pathname.startsWith('/pengurus/')) {
    return getFilePath('/portal/' + pathname.slice('/pengurus/'.length));
  }
  if (pathname === '/public/') {
    return path.join(ROOT_DIR, 'public', 'index.html');
  }

  // Prevent path traversal strictly within allowed runtime directories
  const safePath = path.posix.normalize(String(pathname || '/').replace(/\\/g, '/')).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, safePath);
  const publicRoot = path.resolve(ROOT_DIR, 'public');
  const portalRoot = path.resolve(ROOT_DIR, 'portal');
  const inAllowedSubtree = fullPath.startsWith(publicRoot + path.sep) || fullPath.startsWith(portalRoot + path.sep);

  if (inAllowedSubtree && fs.existsSync(fullPath)) {
    if (fs.statSync(fullPath).isDirectory()) {
      const candidateIndex = path.join(fullPath, 'index.html');
      if (fs.existsSync(candidateIndex)) {
        return candidateIndex;
      }
    }
    return fullPath;
  }

  // [W-06] Clean SPA fallback for /public/* and /portal/* subpaths without file extension
  if (pathname.startsWith('/public/') && !path.extname(pathname)) {
    return path.join(publicRoot, 'index.html');
  }
  if (pathname.startsWith('/portal/') && !path.extname(pathname)) {
    return path.join(portalRoot, 'index.html');
  }
  if (pathname.startsWith('/pengurus/') && !path.extname(pathname)) {
    return path.join(portalRoot, 'index.html');
  }

  // Root-level public SPA assets fallback (./config.js, ./app.js, ./sw.js, etc. when loaded via http://localhost:PORT/)
  const firstSegment = safePath.split('/')[0].toLowerCase();
  const reservedTopDirs = ['portal', 'apps-script', 'build', 'dist', 'scripts', 'docs', '.git', '.github', 'node_modules'];
  if (!reservedTopDirs.includes(firstSegment)) {
    const publicFallbackPath = path.resolve(publicRoot, safePath);
    if (publicFallbackPath.startsWith(publicRoot + path.sep) && fs.existsSync(publicFallbackPath)) {
      if (fs.statSync(publicFallbackPath).isDirectory()) {
        const candidateIndex = path.join(publicFallbackPath, 'index.html');
        if (fs.existsSync(candidateIndex)) {
          return candidateIndex;
        }
      }
      return publicFallbackPath;
    }
  }

  return path.join(ROOT_DIR, '__nonexistent__');
}

const server = http.createServer((req, res) => {
  const reqOrigin = req.headers.origin || '';
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let parsedUrl;
  let pathname;
  try {
    parsedUrl = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request - URL tidak valid.');
    return;
  }

  // [T-03] Trailing-slash 302 redirect so relative ./assets resolve properly
  if (pathname === '/portal' || pathname === '/public' || pathname === '/pengurus') {
    const location = `${pathname}/${parsedUrl.search}`;
    res.writeHead(302, { Location: location });
    res.end();
    return;
  }

  // [T-05] Local /api GAS VM Bridge (GET /api & POST /api)
  if (pathname === '/api' || pathname === '/api/') {
    handleApiBridge(req, res, parsedUrl);
    return;
  }

  // Keep local dev-server and CDP tests strictly isolated from live production GAS
  if (/(?:^|\/)env\.js$/i.test(pathname)) {
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate'
    });
    res.end("window.__APII_CONFIG__ = { API_URL: '/api' };\n");
    return;
  }

  if (isBlockedPathname(pathname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden - Akses jalur internal diblokir.');
    return;
  }

  // [T-04] All dynamic ?dpw=<slug> parameters pass directly to /public/index.html SPA
  const filePath = getFilePath(pathname);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(`
        <!DOCTYPE html>
        <html lang="id">
        <head><meta charset="utf-8"><title>404 Not Found - SIAP APII</title></head>
        <body style="font-family:sans-serif;padding:40px;text-align:center;background:#FAF6EC;color:#1B1712">
          <h1 style="color:#9A3412">404 - Halaman Tidak Ditemukan</h1>
          <p>Berkas yang Anda tuju tidak ditemukan di server lokal SIAP APII.</p>
          <div style="margin-top:20px;">
            <a href="/" style="display:inline-block;padding:10px 20px;background:#1B1712;color:#FAF6EC;text-decoration:none;">Kembali ke Beranda Resmi APII</a>
          </div>
        </body>
        </html>
      `);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

const DEFAULT_PORT = Number(process.env.PORT) || 3000;
const DEV_HOST = process.env.HOST || '127.0.0.1';

function startServer(port) {
  server.listen(port, DEV_HOST, () => {
    console.log('\n=============================================================');
    console.log('  SIAP APII ENTERPRISE v3.2.1 - LIVE DEV SERVER RUNNING');
    console.log('  Yayasan Apologet Islam Indonesia');
    console.log('=============================================================');
    console.log(`  -> Portal Publik          : http://localhost:${port}/`);
    console.log(`  -> Portal Pengurus (SPA)  : http://localhost:${port}/pengurus/`);
    console.log(`  -> Dynamic DPW Route      : http://localhost:${port}/?dpw=jabo (dan slug DPW dinamis lainnya)`);
    console.log(`  -> Local GAS VM Bridge    : http://localhost:${port}/api`);
    console.log('-------------------------------------------------------------');
    console.log('  * Auto-Demo + Local GAS VM Bridge siap digunakan.');
    console.log('  * Tekan Ctrl+C untuk menghentikan server.');
    console.log('=============================================================\n');
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[WARN] Port ${port} sedang digunakan, mencoba port ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('[ERROR] Gagal menjalankan server:', err);
    }
  });
}

startServer(DEFAULT_PORT);
