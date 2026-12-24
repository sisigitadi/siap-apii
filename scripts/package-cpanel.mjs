/**
 * SIAP APII Enterprise v3.3.0 - package-cpanel.mjs
 * Builds clean production deployment bundle in dist/cpanel/ containing ONLY:
 *   - public/ (runtime assets)
 *   - portal/ (runtime assets)
 *   - env.example.js (deployment configuration template)
 *   - .htaccess (hardened Apache security headers, clean routes, cache & dotfile protection)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_CPANEL = path.join(ROOT_DIR, 'dist', 'cpanel');

const PUBLIC_FILES = [
  'module-catalog.js',
  'tenant-theme.css',
  'index.html',
  'app.js',
  'config.js',
  'env.js',
  'sw.js',
  'manifest.json',
  'logo_apii.png',
  'styles.css'
];

const PORTAL_EXACT_FILES = [
  'tenant-theme.css',
  'responsive.css',
  'index.html',
  'app.js',
  'auth.js',
  'config.js',
  'env.js',
  'state.js',
  'repo.js',
  'adapters.js',
  'sw.js',
  'manifest.json',
  'logo_apii.png',
  'styles.css'
];

const PORTAL_SUBDIRS = ['demo', 'lib', 'modules', 'workspaces'];
const PUBLIC_SUBDIRS = ['lib'];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFileSafe(src, dest) {
  if (!fs.existsSync(src)) return false;
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return true;
}

function copyDirJs(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return 0;
  let count = 0;
  ensureDir(destDir);
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const src = path.join(srcDir, ent.name);
    const dest = path.join(destDir, ent.name);
    if (ent.isDirectory()) {
      count += copyDirJs(src, dest);
    } else if (ent.isFile() && /\.(js|mjs|css|json|png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(ent.name)) {
      fs.copyFileSync(src, dest);
      count++;
    }
  }
  return count;
}

try {
  fs.rmSync(DIST_CPANEL, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
} catch (err) {
  if (fs.existsSync(DIST_CPANEL)) {
    fs.rmSync(DIST_CPANEL, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
}
ensureDir(DIST_CPANEL);

let copied = 0;
for (const file of PUBLIC_FILES) {
  if (copyFileSafe(path.join(ROOT_DIR, 'public', file), path.join(DIST_CPANEL, 'public', file))) {
    copied++;
  }
}
for (const sub of PUBLIC_SUBDIRS) {
  copied += copyDirJs(path.join(ROOT_DIR, 'public', sub), path.join(DIST_CPANEL, 'public', sub));
}

for (const file of PORTAL_EXACT_FILES) {
  if (copyFileSafe(path.join(ROOT_DIR, 'portal', file), path.join(DIST_CPANEL, 'portal', file))) {
    copied++;
  }
}

// Keep the /pengurus alias independent of any older public site on the same host.
fs.copyFileSync(path.join(ROOT_DIR, 'public', 'module-catalog.js'), path.join(DIST_CPANEL, 'portal', 'module-catalog.js'));
copied++;

for (const sub of PORTAL_SUBDIRS) {
  copied += copyDirJs(path.join(ROOT_DIR, 'portal', sub), path.join(DIST_CPANEL, 'portal', sub));
}

const envExample = `/**
 * SIAP APII Enterprise v3.3.0 - Production Runtime Config Template (cPanel / Static Host)
 * Copy/rename to public/env.js and portal/env.js on your server and set your deployed Apps Script Web App URL.
 */
window.__APII_CONFIG__ = {
  API_URL: 'https://script.google.com/macros/s/REPLACE_WITH_YOUR_DEPLOYMENT_ID/exec'
};
`;
fs.writeFileSync(path.join(DIST_CPANEL, 'env.example.js'), envExample, 'utf8');

const htaccess = `# SIAP APII Enterprise v3.3.0 - Hardened cPanel Apache Configuration
Options -Indexes

# Block dotfiles and sensitive extensions
<FilesMatch "^\\.">
  Require all denied
</FilesMatch>
<FilesMatch "\\.(md|pdf|mp4|pptx|gs|lock|log)$">
  Require all denied
</FilesMatch>
<Files "env.example.js">
  Require all denied
</Files>

<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" env=HTTPS
  Header always set Permissions-Policy "geolocation=(), microphone=(), camera=(self)"
  Header always set Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https://script.google.com https://script.googleusercontent.com; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://script.google.com https://script.googleusercontent.com; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"
  <FilesMatch "^(sw|env)\\.js$">
    Header set Cache-Control "no-cache, no-store, must-revalidate"
  </FilesMatch>
</IfModule>

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml
</IfModule>

<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType text/html "access plus 0 seconds"
  ExpiresByType application/javascript "access plus 1 hour"
  ExpiresByType text/css "access plus 1 hour"
  ExpiresByType image/png "access plus 30 days"
</IfModule>

<IfModule mod_rewrite.c>
  RewriteEngine On

  # Enforce HTTPS in production (proxy/Cloudflare aware)
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP:X-Forwarded-Proto} !https [NC]
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

  # Trailing slash normalization for /portal, /pengurus and /public
  RewriteRule ^portal$ /portal/ [R=302,L]
  RewriteRule ^pengurus$ /pengurus/ [R=302,L]
  RewriteRule ^public$ /public/ [R=302,L]

  # Clean /verifikasi redirect (preserves relative ./ assets at /)
  RewriteRule ^verifikasi/?$ /#/verifikasi [NE,R=302,L]

  # Direct portal routing
  RewriteRule ^portal/?$ portal/index.html [L]
  RewriteRule ^pengurus/?$ portal/index.html [L]
  RewriteRule ^pengurus/logo_apii\\.png$ portal/logo_apii.png [L]
  RewriteRule ^pengurus/(.*)$ portal/$1 [L]

  # Map root public SPA entrypoint before the existing-directory short-circuit
  RewriteRule ^$ public/index.html [L]

  # Serve existing files inside public/ or portal/ directly
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]

  # Map root and nested public SPA assets (e.g. /lib/qr.js) without breaking ./ relative paths
  RewriteCond %{REQUEST_URI} !^/(public|portal|api|siap-demo-live)(/|$) [NC]
  RewriteCond %{DOCUMENT_ROOT}/public/$1 -f
  RewriteRule ^(.+)$ public/$1 [L]
</IfModule>
`;
fs.writeFileSync(path.join(DIST_CPANEL, '.htaccess'), htaccess, 'utf8');

console.log(`[PASS] Packaged cPanel bundle -> ${path.relative(ROOT_DIR, DIST_CPANEL)} (${copied} runtime files + env.example.js + .htaccess)`);
