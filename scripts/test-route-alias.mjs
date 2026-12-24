import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = 3200 + Math.floor(Math.random() * 1000);
const server = spawn(process.execPath, ['scripts/dev-server.mjs'], {
  env: { ...process.env, PORT: String(port) },
  stdio: 'ignore'
});

try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`);
      if (response.ok) { ready = true; break; }
    } catch {}
    await delay(150);
  }
  assert.ok(ready, 'local development server should start');

  const redirect = await fetch(`http://127.0.0.1:${port}/pengurus`, { redirect: 'manual' });
  assert.equal(redirect.status, 302, '/pengurus should normalize to trailing slash');
  assert.equal(redirect.headers.get('location'), '/pengurus/');

  const [page, css, app] = await Promise.all([
    fetch(`http://127.0.0.1:${port}/pengurus/`),
    fetch(`http://127.0.0.1:${port}/pengurus/styles.css`),
    fetch(`http://127.0.0.1:${port}/pengurus/app.js`)
  ]);
  assert.equal(page.status, 200, '/pengurus/ should serve the portal entry point');
  assert.match(await page.text(), /portal-login-form/);
  assert.equal(css.status, 200, '/pengurus/styles.css should resolve through portal assets');
  assert.equal(app.status, 200, '/pengurus/app.js should resolve through portal assets');

  console.log('[PASS] /pengurus route and portal assets resolve correctly.');
} finally {
  server.kill();
}
