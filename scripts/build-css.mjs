/**
 * SIAP APII Enterprise v3.3.0 - build-css.mjs
 * Compiles static Tailwind CSS bundles for Public & Portal PWAs (eliminates runtime Tailwind CDN).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function resolveTailwindCli() {
  const localCli = path.join(ROOT_DIR, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
  if (fs.existsSync(localCli) && fs.statSync(localCli).size > 0) {
    return { cmd: process.execPath, prefixArgs: [localCli] };
  }

  if (process.platform === 'win32' && process.env.APPDATA) {
    const winGlobalCli = path.join(process.env.APPDATA, 'npm', 'node_modules', 'tailwindcss', 'lib', 'cli.js');
    if (fs.existsSync(winGlobalCli) && fs.statSync(winGlobalCli).size > 0) {
      return { cmd: process.execPath, prefixArgs: [winGlobalCli] };
    }
  }

  try {
    const globalRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32' && false }).trim();
    if (globalRoot) {
      const globalCli = path.join(globalRoot, 'tailwindcss', 'lib', 'cli.js');
      if (fs.existsSync(globalCli) && fs.statSync(globalCli).size > 0) {
        return { cmd: process.execPath, prefixArgs: [globalCli] };
      }
    }
  } catch {}

  return null;
}

const TARGETS = [
  {
    name: 'Public Site',
    config: path.join(ROOT_DIR, 'tailwind.public.config.js'),
    input: path.join(ROOT_DIR, 'public', 'src.css'),
    output: path.join(ROOT_DIR, 'public', 'styles.css')
  },
  {
    name: 'Enterprise Portal',
    config: path.join(ROOT_DIR, 'tailwind.portal.config.js'),
    input: path.join(ROOT_DIR, 'portal', 'src.css'),
    output: path.join(ROOT_DIR, 'portal', 'styles.css')
  }
];

const cli = resolveTailwindCli();
if (!cli) {
  console.error('[FAIL] tailwindcss v3 CLI not found locally or globally.');
  console.error('       Run "npm install" (or "npm install -g tailwindcss@^3.4.0" on Google Drive mounts).');
  process.exit(1);
}

let builtCount = 0;
let skippedCount = 0;

for (const t of TARGETS) {
  if (!fs.existsSync(t.input)) {
    console.warn(`[SKIP] ${t.name}: source stylesheet not found at ${path.relative(ROOT_DIR, t.input)}`);
    skippedCount++;
    continue;
  }
  const result = spawnSync(
    cli.cmd,
    [...cli.prefixArgs, '-c', t.config, '-i', t.input, '-o', t.output, '--minify'],
    { cwd: ROOT_DIR, stdio: 'inherit' }
  );
  if (result.status !== 0) {
    console.error(`[FAIL] Tailwind build failed for ${t.name}`);
    process.exit(result.status || 1);
  }
  const bytes = fs.statSync(t.output).size;
  console.log(`[PASS] ${t.name.padEnd(20)} -> ${path.relative(ROOT_DIR, t.output)} (${(bytes / 1024).toFixed(2)} KB)`);
  builtCount++;
}

if (builtCount === 0 && skippedCount > 0) {
  console.warn('[WARN] No src.css files found yet; CSS build completed with skips.');
}
