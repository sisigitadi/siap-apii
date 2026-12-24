import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { performance } from 'node:perf_hooks';

const DURATION_MS = Number(process.env.V56_DURATION_MS) > 0 ? Number(process.env.V56_DURATION_MS) : 15 * 60 * 1000;
const THINK_TIME_MS = Number(process.env.V56_THINK_TIME_MS) > 0 ? Number(process.env.V56_THINK_TIME_MS) : 1000;
const PUBLIC_READERS = Number(process.env.V56_PUBLIC_READERS) > 0 ? Number(process.env.V56_PUBLIC_READERS) : 20;
const STAFF_READERS = Number(process.env.V56_STAFF_READERS) > 0 ? Number(process.env.V56_STAFF_READERS) : 5;
if (!Number.isSafeInteger(PUBLIC_READERS) || PUBLIC_READERS > 2000 || !Number.isSafeInteger(STAFF_READERS) || STAFF_READERS > 500 || !Number.isSafeInteger(DURATION_MS) || !Number.isSafeInteger(THINK_TIME_MS)) {
  throw new Error('V56 profile settings must be positive integers; public readers <= 2000 and staff readers <= 500.');
}
const STAFF_USERS = ['ketua', 'sekretaris', 'bendahara', 'pembina', 'pengawas'];

async function reserveLoopbackPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function jsonRequest(url, init) {
  const response = await fetch(url, init);
  const body = await response.json();
  return { response, body };
}

function percentile(samples, fraction) {
  if (!samples.length) return 0;
  const ordered = samples.slice().sort((a, b) => a - b);
  return ordered[Math.min(ordered.length - 1, Math.ceil(fraction * ordered.length) - 1)];
}

const port = await reserveLoopbackPort();
const baseUrl = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['scripts/dev-server.mjs'], {
  cwd: process.cwd(),
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: ['ignore', 'ignore', 'pipe'],
  windowsHide: true
});
let stderrBytes = 0;
server.stderr.on('data', chunk => { stderrBytes += chunk.length; });

const stopServer = async () => {
  if (server.exitCode !== null || server.signalCode !== null) return;
  server.kill();
  await Promise.race([
    new Promise(resolve => server.once('close', resolve)),
    new Promise(resolve => setTimeout(resolve, 5000))
  ]);
};

try {
  let ready = false;
  const startupDeadline = Date.now() + 30000;
  while (Date.now() < startupDeadline && !ready) {
    if (server.exitCode !== null) throw new Error(`Isolated dev server exited before readiness (exit ${server.exitCode}).`);
    try {
      const { body } = await jsonRequest(`${baseUrl}/api?action=ping`);
      ready = body?.ok === true;
    } catch {}
    if (!ready) await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.equal(ready, true, 'isolated local GAS VM must become ready');

  const staffTokens = [];
  for (const username of STAFF_USERS) {
    const { body } = await jsonRequest(`${baseUrl}/api`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'login', payload: { username, password: 'Demo123' } })
    });
    assert.equal(body?.ok, true, `synthetic staff login must work for ${username}: ${body?.code || body?.error || 'unknown error'}`);
    assert.ok(body?.data?.token, `synthetic login token is required for ${username}`);
    staffTokens.push(body.data.token);
  }

  const result = {
    startedAt: new Date().toISOString(),
    durationMs: DURATION_MS,
    public: { requests: 0, failures: 0, latenciesMs: [] },
    staff: { requests: 0, failures: 0, latenciesMs: [] },
    failureCodes: new Map()
  };
  let running = true;
  const deadline = performance.now() + DURATION_MS;
  const reportTimer = setInterval(() => {
    const elapsedSeconds = Math.floor((performance.now() - (deadline - DURATION_MS)) / 1000);
    console.log(`[V56 local] elapsed=${elapsedSeconds}s public=${result.public.requests} staff=${result.staff.requests} failures=${result.public.failures + result.staff.failures}`);
  }, 60000);

  async function virtualUser(kind, index) {
    const target = kind === 'public' ? result.public : result.staff;
    while (running && performance.now() < deadline) {
      const start = performance.now();
      try {
        const requestResult = kind === 'public'
          ? await jsonRequest(`${baseUrl}/api?action=getPublicContent&wilayah=pusat`)
          : await jsonRequest(`${baseUrl}/api`, {
              method: 'POST',
              headers: { 'content-type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({ action: 'getDashboardStats', token: staffTokens[index % staffTokens.length], payload: { target_wilayah: 'DPP_PUSAT' } })
            });
        const { response, body } = requestResult;
        if (!response.ok || body?.ok !== true) {
          target.failures++;
          const code = `${response.status}:${body?.code || 'API_ERROR'}`;
          result.failureCodes.set(code, (result.failureCodes.get(code) || 0) + 1);
        }
      } catch (error) {
        target.failures++;
        const code = error?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR';
        result.failureCodes.set(code, (result.failureCodes.get(code) || 0) + 1);
      } finally {
        target.requests++;
        target.latenciesMs.push(performance.now() - start);
      }
      const remainingThinkTime = THINK_TIME_MS - (performance.now() - start);
      if (remainingThinkTime > 0) await new Promise(resolve => setTimeout(resolve, remainingThinkTime));
    }
  }

  console.log(`[V56 local] starting isolated profile: ${PUBLIC_READERS} public readers + ${STAFF_READERS} staff readers for ${Math.round(DURATION_MS / 60000)} minutes; no writes.`);
  await Promise.all([
    ...Array.from({ length: PUBLIC_READERS }, (_, index) => virtualUser('public', index)),
    ...Array.from({ length: STAFF_READERS }, (_, index) => virtualUser('staff', index))
  ]);
  running = false;
  clearInterval(reportTimer);

  const finishedAt = new Date().toISOString();
  const summarize = value => ({
    requests: value.requests,
    failures: value.failures,
    errorRatePercent: value.requests ? Number((value.failures / value.requests * 100).toFixed(4)) : 0,
    p50Ms: Number(percentile(value.latenciesMs, 0.50).toFixed(2)),
    p95Ms: Number(percentile(value.latenciesMs, 0.95).toFixed(2)),
    p99Ms: Number(percentile(value.latenciesMs, 0.99).toFixed(2)),
    maxMs: Number(Math.max(0, ...value.latenciesMs).toFixed(2))
  });
  const report = {
    scope: 'local isolated synthetic dev server using in-memory GAS VM fixtures',
    startedAt: result.startedAt,
    finishedAt,
    durationMs: DURATION_MS,
    virtualUsers: { publicReaders: PUBLIC_READERS, staffReaders: STAFF_READERS },
    thinkTimeMs: THINK_TIME_MS,
    metrics: { public: summarize(result.public), staff: summarize(result.staff) },
    failureCodes: Object.fromEntries(result.failureCodes),
    serverStderrBytes: stderrBytes,
    acceptance: {
      publicP95Under3000Ms: summarize(result.public).p95Ms <= 3000,
      totalErrorRateUnder1Percent: (result.public.failures + result.staff.failures) / Math.max(1, result.public.requests + result.staff.requests) < 0.01
    },
    limitation: 'local laptop and in-memory simulator only; not national capacity, GAS quota, hosting provider, production isolation or approved V56 acceptance'
  };
  if (process.env.V56_REPORT_PATH) {
    const reportPath = path.resolve(process.env.V56_REPORT_PATH);
    await mkdir(path.dirname(reportPath), { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`[V56 local] report written to ${reportPath}`);
  }
  console.log(JSON.stringify(report, null, 2));
  assert.ok(result.public.requests > 0 && result.staff.requests > 0, 'both client groups must send requests');
  assert.equal(result.public.failures + result.staff.failures, 0, 'local synthetic load must have zero API/network errors');
  assert.ok(summarize(result.public).p95Ms <= 3000, 'local public read p95 must remain under the preliminary 3 second target');
} finally {
  await stopServer();
}
