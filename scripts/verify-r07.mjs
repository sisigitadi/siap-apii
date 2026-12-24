// Only local tests with simulated data. Live users and capacity need separate evidence.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const report = new URL('../outputs/r07-local-verification.json', import.meta.url);
const steps = [
  'build-apps-script', 'build-css', 'audit-public-references',
  'test-superadmin-suite', 'test-fullstack-e2e', 'test-regional-pilot',
  'test-synthetic-backup-restore', 'test-postgres-s37', 'test-v57-portability',
  'test-v59-mandates', 'test-v60-onboarding'
];
const result = { scope: 'local-synthetic', started: new Date().toISOString(),
  status: 'running', checks: steps.map(name => ({ name, status: 'pending' })) };
mkdirSync(new URL('.', report), { recursive: true });
const save = () => writeFileSync(report, JSON.stringify(result, null, 2) + '\n');
save();
for (const check of result.checks) {
  console.log('\nR07', check.name);
  const run = spawnSync(process.execPath, ['scripts/' + check.name + '.mjs'], {
    cwd: root, stdio: 'inherit', windowsHide: true
  });
  if (run.error) console.error(run.error.message);
  check.status = run.status === 0 ? 'passed' : 'failed';
  save();
}
result.finished = new Date().toISOString();
result.status = result.checks.every(item => item.status === 'passed') ? 'passed' : 'failed';
save();
console.log('R07 local:', result.status);
if (result.status !== 'passed') process.exitCode = 1;
