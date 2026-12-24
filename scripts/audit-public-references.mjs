import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const routeSource = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const routeBlock = routeSource.match(/const ROUTE_SECTION_MAP\s*=\s*\{([\s\S]*?)\n\s*\};/);
if (!routeBlock) throw new Error('ROUTE_SECTION_MAP tidak ditemukan.');
const knownRoutes = new Set([...routeBlock[1].matchAll(/['"](#\/[^'"]*)['"]\s*:/g)].map(match => match[1]));
const issues = [];
const portalHtml = fs.readFileSync(path.join(root, 'portal/index.html'), 'utf8');
for (const [page, source, locations, brandClass, expectedText] of [
  ['public', html, ['public-site-header', 'id="mobile-nav-drawer"', 'public-site-footer'], 'public-org-brand', 'APOLOGET ISLAM INDONESIA'],
  ['portal', portalHtml, ['id="portal-login-screen"', 'id="portal-topbar"', 'id="enterprise-drawer"'], 'siap-brand', 'SIAP APII V3.6.0']
]) {
  const labelRe = new RegExp(`<strong\\b[^>]*class="[^"]*\\b${brandClass}\\b[^"]*"[^>]*>(.*?)<\\/strong>`, 'g');
  const labels = [...source.matchAll(labelRe)];
  for (const [index, location] of locations.entries()) {
    const label = labels[index];
    const start = source.indexOf(location);
    const end = index + 1 < locations.length ? source.indexOf(locations[index + 1], start) : source.length;
    if (start < 0 || !label || label.index < start || label.index >= end ||
        label[1].replace(/<[^>]+>/g, '').trim() !== expectedText) {
      issues.push(`Identitas ${expectedText} tidak sesuai di ${page}/${location}.`);
    }
  }
  if (/brand-sub-(siap|apii|pair)/.test(source)) issues.push(`Subjudul merek lama masih ada di ${page}.`);
}
let localRefs = 0;
let manualExternalRefs = 0;

for (const match of html.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
  const ref = match[1].trim();
  if (/^#\//.test(ref)) {
    const route = ref.split('?')[0];
    if (!knownRoutes.has(route)) issues.push(`Rute publik tidak dikenal: ${ref}`);
    continue;
  }
  if (/^https?:\/\//i.test(ref) || /^\/\//.test(ref)) { manualExternalRefs++; continue; }
  if (/^(?:data:|mailto:|tel:|#)/i.test(ref)) continue;
  const clean = ref.split(/[?#]/)[0];
  if (!clean) continue;
  const target = path.resolve(path.dirname(path.join(root, 'public/index.html')), clean);
  if (!target.startsWith(path.join(root, 'public') + path.sep)) {
    issues.push(`Referensi lokal keluar dari folder publik: ${ref}`);
    continue;
  }
  localRefs++;
  if (!fs.existsSync(target)) issues.push(`Berkas publik tidak ditemukan: ${ref}`);
}

const explicitRedirects = (vercel.redirects || []).filter(rule =>
  typeof rule.source === 'string' && typeof rule.destination === 'string' &&
  !/[:*()]/.test(rule.source) && !/[:*()]/.test(rule.destination) && !rule.destination.includes('#/')
);
const redirectMap = new Map(explicitRedirects.map(rule => [rule.source, rule.destination]));
for (const start of redirectMap.keys()) {
  const seen = new Set();
  let cursor = start;
  while (redirectMap.has(cursor)) {
    if (seen.has(cursor)) { issues.push(`Siklus pengalihan terdeteksi: ${[...seen, cursor].join(' -> ')}`); break; }
    seen.add(cursor);
    cursor = redirectMap.get(cursor);
  }
}

console.log(`Audit referensi publik: ${knownRoutes.size} rute, ${localRefs} berkas lokal, ${manualExternalRefs} referensi eksternal untuk tinjauan manual.`);
if (issues.length) {
  console.error(issues.map(issue => `- ${issue}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log('Tidak ada rute mati, berkas lokal hilang, atau siklus pengalihan statis.');
}
