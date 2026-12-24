import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch {}

const pgliteEntry = process.env.SIAP_PGLITE_ENTRY;
const { PGlite } = pgliteEntry
  ? await import(pathToFileURL(pgliteEntry).href)
  : await import('@electric-sql/pglite');

const SCHEMA_VERSION = 'SIAP-PORTABLE-0.1.0';
const TABLES = [
  { name: 'tenants', key: 'wilayah_id', columns: ['wilayah_id', 'name', 'status'] },
  { name: 'people', key: 'person_id', uniqueBy: [['wilayah_id', 'username']], columns: ['person_id', 'wilayah_id', 'username', 'role'] },
  { name: 'mandates', key: 'mandate_id', columns: ['mandate_id', 'wilayah_id', 'person_id', 'position', 'starts_on', 'status'] },
  { name: 'payment_accounts', key: 'account_id', columns: ['account_id', 'wilayah_id', 'bank_code', 'account_name', 'account_tail', 'active'] },
  { name: 'ledger_entries', key: 'entry_id', uniqueBy: [['wilayah_id', 'request_id']], columns: ['entry_id', 'wilayah_id', 'account_id', 'request_id', 'direction', 'fund_pocket', 'amount', 'status'] },
  { name: 'file_metadata', key: 'file_id', uniqueBy: [['wilayah_id', 'storage_key']], columns: ['file_id', 'wilayah_id', 'storage_key', 'sha256', 'size_bytes', 'owner_ref'] },
  { name: 'public_links', key: 'link_id', uniqueBy: [['wilayah_id', 'slug']], columns: ['link_id', 'wilayah_id', 'slug', 'target_url', 'label'] }
];

const schemaSql = `
  CREATE TABLE tenants (
    wilayah_id text PRIMARY KEY,
    name text NOT NULL,
    status text NOT NULL CHECK (status IN ('ACTIVE', 'PREPARATION'))
  );
  CREATE TABLE people (
    person_id text PRIMARY KEY,
    wilayah_id text NOT NULL REFERENCES tenants(wilayah_id),
    username text NOT NULL,
    role text NOT NULL,
    UNIQUE (wilayah_id, username),
    UNIQUE (wilayah_id, person_id)
  );
  CREATE TABLE mandates (
    mandate_id text PRIMARY KEY,
    wilayah_id text NOT NULL REFERENCES tenants(wilayah_id),
    person_id text NOT NULL,
    position text NOT NULL,
    starts_on date NOT NULL,
    status text NOT NULL CHECK (status IN ('ACTIVE', 'ENDED')),
    FOREIGN KEY (wilayah_id, person_id) REFERENCES people(wilayah_id, person_id),
    UNIQUE (wilayah_id, mandate_id)
  );
  CREATE TABLE payment_accounts (
    account_id text PRIMARY KEY,
    wilayah_id text NOT NULL REFERENCES tenants(wilayah_id),
    bank_code text NOT NULL,
    account_name text NOT NULL,
    account_tail text NOT NULL CHECK (account_tail ~ '^[0-9]{4}$'),
    active boolean NOT NULL,
    UNIQUE (wilayah_id, account_id)
  );
  CREATE TABLE ledger_entries (
    entry_id text PRIMARY KEY,
    wilayah_id text NOT NULL REFERENCES tenants(wilayah_id),
    account_id text NOT NULL,
    request_id text NOT NULL,
    direction text NOT NULL CHECK (direction IN ('IN', 'OUT')),
    fund_pocket text NOT NULL CHECK (fund_pocket IN ('DAKWAH', 'ZAKAT', 'WAKAF', 'AMIL')),
    amount numeric(16,2) NOT NULL CHECK (amount > 0),
    status text NOT NULL CHECK (status IN ('POSTED', 'PENDING')),
    FOREIGN KEY (wilayah_id, account_id) REFERENCES payment_accounts(wilayah_id, account_id),
    UNIQUE (wilayah_id, request_id)
  );
  CREATE TABLE file_metadata (
    file_id text PRIMARY KEY,
    wilayah_id text NOT NULL REFERENCES tenants(wilayah_id),
    storage_key text NOT NULL,
    sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
    size_bytes integer NOT NULL CHECK (size_bytes >= 0),
    owner_ref text NOT NULL,
    UNIQUE (wilayah_id, storage_key)
  );
  CREATE TABLE public_links (
    link_id text PRIMARY KEY,
    wilayah_id text NOT NULL REFERENCES tenants(wilayah_id),
    slug text NOT NULL,
    target_url text NOT NULL CHECK (target_url ~ '^https://'),
    label text NOT NULL,
    UNIQUE (wilayah_id, slug)
  );
`;

const sourceRows = {
  tenants: [
    { wilayah_id: 'DPP_PUSAT', name: 'APII Nasional (Data Sintetis)', status: 'ACTIVE' },
    { wilayah_id: 'DPW_JABO', name: 'APII Jabodetabek (Data Sintetis)', status: 'ACTIVE' },
    { wilayah_id: 'DPW_SUMATERA', name: 'APII Sumatera (Data Sintetis)', status: 'PREPARATION' }
  ],
  people: [
    { person_id: 'SYN-PER-DPP-01', wilayah_id: 'DPP_PUSAT', username: 'sekretaris_demo', role: 'sekretaris' },
    { person_id: 'SYN-PER-JABO-01', wilayah_id: 'DPW_JABO', username: 'bendahara_demo', role: 'bendahara' },
    { person_id: 'SYN-PER-SUM-01', wilayah_id: 'DPW_SUMATERA', username: 'ketua_demo', role: 'ketua' }
  ],
  mandates: [
    { mandate_id: 'SYN-MAN-DPP-01', wilayah_id: 'DPP_PUSAT', person_id: 'SYN-PER-DPP-01', position: 'Sekretaris DPP', starts_on: '2026-01-01', status: 'ACTIVE' },
    { mandate_id: 'SYN-MAN-JABO-01', wilayah_id: 'DPW_JABO', person_id: 'SYN-PER-JABO-01', position: 'Bendahara DPW', starts_on: '2026-01-01', status: 'ACTIVE' },
    { mandate_id: 'SYN-MAN-SUM-01', wilayah_id: 'DPW_SUMATERA', person_id: 'SYN-PER-SUM-01', position: 'Ketua DPW', starts_on: '2026-01-01', status: 'ACTIVE' }
  ],
  payment_accounts: [
    { account_id: 'SYN-ACC-DPP-01', wilayah_id: 'DPP_PUSAT', bank_code: 'BANK-SAMPLE', account_name: 'APII Pusat Data Uji', account_tail: '1001', active: true },
    { account_id: 'SYN-ACC-JABO-01', wilayah_id: 'DPW_JABO', bank_code: 'BANK-SAMPLE', account_name: 'APII Jabodetabek Data Uji', account_tail: '2002', active: true },
    { account_id: 'SYN-ACC-SUM-01', wilayah_id: 'DPW_SUMATERA', bank_code: 'BANK-SAMPLE', account_name: 'APII Sumatera Data Uji', account_tail: '3003', active: true }
  ],
  ledger_entries: [
    { entry_id: 'SYN-LED-DPP-IN-01', wilayah_id: 'DPP_PUSAT', account_id: 'SYN-ACC-DPP-01', request_id: 'SYN-REQ-DPP-01', direction: 'IN', fund_pocket: 'DAKWAH', amount: '1500000.00', status: 'POSTED' },
    { entry_id: 'SYN-LED-DPP-OUT-01', wilayah_id: 'DPP_PUSAT', account_id: 'SYN-ACC-DPP-01', request_id: 'SYN-REQ-DPP-02', direction: 'OUT', fund_pocket: 'DAKWAH', amount: '250000.00', status: 'POSTED' },
    { entry_id: 'SYN-LED-JABO-IN-01', wilayah_id: 'DPW_JABO', account_id: 'SYN-ACC-JABO-01', request_id: 'SYN-REQ-JABO-01', direction: 'IN', fund_pocket: 'WAKAF', amount: '875000.00', status: 'POSTED' },
    { entry_id: 'SYN-LED-SUM-IN-01', wilayah_id: 'DPW_SUMATERA', account_id: 'SYN-ACC-SUM-01', request_id: 'SYN-REQ-SUM-01', direction: 'IN', fund_pocket: 'ZAKAT', amount: '420000.00', status: 'POSTED' }
  ],
  file_metadata: [
    { file_id: 'SYN-FILE-DPP-LOGO', wilayah_id: 'DPP_PUSAT', storage_key: 'synthetic/dpp/logo.webp', sha256: createHash('sha256').update('synthetic dpp logo bytes').digest('hex'), size_bytes: 1024, owner_ref: 'TENANT:DPP_PUSAT' },
    { file_id: 'SYN-FILE-JABO-LOGO', wilayah_id: 'DPW_JABO', storage_key: 'synthetic/jabo/logo.webp', sha256: createHash('sha256').update('synthetic jabo logo bytes').digest('hex'), size_bytes: 2048, owner_ref: 'TENANT:DPW_JABO' },
    { file_id: 'SYN-FILE-SUM-LOGO', wilayah_id: 'DPW_SUMATERA', storage_key: 'synthetic/sumatera/logo.webp', sha256: createHash('sha256').update('synthetic sumatera logo.webp bytes').digest('hex'), size_bytes: 3072, owner_ref: 'TENANT:DPW_SUMATERA' }
  ],
  public_links: [
    { link_id: 'SYN-LINK-DPP-01', wilayah_id: 'DPP_PUSAT', slug: 'mualaf', target_url: 'https://apologetislamindonesia.org/donasimualaf', label: 'Donasi mualaf' },
    { link_id: 'SYN-LINK-JABO-01', wilayah_id: 'DPW_JABO', slug: 'acara', target_url: 'https://jabodetabek.apologetislamindonesia.org/agenda', label: '=HYPERLINK("https://example.invalid","unsafe spreadsheet formula")' },
    { link_id: 'SYN-LINK-SUM-01', wilayah_id: 'DPW_SUMATERA', slug: 'kajian', target_url: 'https://sumatera.apologetislamindonesia.org/kajian', label: 'Kajian wilayah data uji' }
  ]
};

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function hashableBundle(bundle) {
  const { integrity, ...hashable } = bundle;
  return hashable;
}

async function createDb() {
  const db = new PGlite();
  await db.exec(schemaSql);
  return db;
}

const sqliteSchemaSql = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE tenants (wilayah_id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('ACTIVE','PREPARATION')));
  CREATE TABLE people (person_id TEXT PRIMARY KEY, wilayah_id TEXT NOT NULL REFERENCES tenants(wilayah_id), username TEXT NOT NULL, role TEXT NOT NULL, UNIQUE(wilayah_id, username), UNIQUE(wilayah_id, person_id));
  CREATE TABLE mandates (mandate_id TEXT PRIMARY KEY, wilayah_id TEXT NOT NULL, person_id TEXT NOT NULL, position TEXT NOT NULL, starts_on TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('ACTIVE','ENDED')), FOREIGN KEY(wilayah_id, person_id) REFERENCES people(wilayah_id, person_id), UNIQUE(wilayah_id, mandate_id));
  CREATE TABLE payment_accounts (account_id TEXT PRIMARY KEY, wilayah_id TEXT NOT NULL REFERENCES tenants(wilayah_id), bank_code TEXT NOT NULL, account_name TEXT NOT NULL, account_tail TEXT NOT NULL CHECK(length(account_tail)=4 AND account_tail NOT GLOB '*[^0-9]*'), active TEXT NOT NULL CHECK(active IN ('true','false')), UNIQUE(wilayah_id, account_id));
  CREATE TABLE ledger_entries (entry_id TEXT PRIMARY KEY, wilayah_id TEXT NOT NULL, account_id TEXT NOT NULL, request_id TEXT NOT NULL, direction TEXT NOT NULL CHECK(direction IN ('IN','OUT')), fund_pocket TEXT NOT NULL CHECK(fund_pocket IN ('DAKWAH','ZAKAT','WAKAF','AMIL')), amount TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('POSTED','PENDING')), FOREIGN KEY(wilayah_id, account_id) REFERENCES payment_accounts(wilayah_id, account_id), UNIQUE(wilayah_id, request_id));
  CREATE TABLE file_metadata (file_id TEXT PRIMARY KEY, wilayah_id TEXT NOT NULL REFERENCES tenants(wilayah_id), storage_key TEXT NOT NULL, sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^a-f0-9]*'), size_bytes TEXT NOT NULL, owner_ref TEXT NOT NULL, UNIQUE(wilayah_id, storage_key));
  CREATE TABLE public_links (link_id TEXT PRIMARY KEY, wilayah_id TEXT NOT NULL REFERENCES tenants(wilayah_id), slug TEXT NOT NULL, target_url TEXT NOT NULL CHECK(substr(target_url,1,8)='https://'), label TEXT NOT NULL, UNIQUE(wilayah_id, slug));
`;

function sqliteStoreValue(value) {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return value === null || value === undefined ? null : String(value);
}

function sqliteRowToPortable(table, row) {
  const normalized = { ...row };
  if (table.name === 'payment_accounts') normalized.active = normalized.active === 'true';
  if (table.name === 'file_metadata') normalized.size_bytes = Number(normalized.size_bytes);
  return normalized;
}

function restoreBundleToSqlite(db, bundle) {
  const issues = validateBundle(bundle);
  if (issues.length) return { ok: false, code: 'BUNDLE_HELD', issues };
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of TABLES) {
      const columns = table.columns;
      const insert = db.prepare(`INSERT INTO ${table.name} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')}) ON CONFLICT (${table.key}) DO NOTHING`);
      const find = db.prepare(`SELECT ${columns.join(', ')} FROM ${table.name} WHERE ${table.key} = ?`);
      for (const row of bundle.tables[table.name]) {
        insert.run(...columns.map(column => sqliteStoreValue(row[column])));
        const existing = find.get(row[table.key]);
        if (!existing || canonical(sqliteRowToPortable(table, existing)) !== canonical(row)) {
          throw Object.assign(new Error('ID sudah ada dengan isi berbeda'), { code: 'ROW_CONFLICT', table: table.name, id: row[table.key] });
        }
      }
    }
    db.exec('COMMIT');
    return { ok: true, code: 'IMPORTED' };
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch {}
    return { ok: false, code: error.code || 'IMPORT_FAILED', table: error.table || null, id: error.id || null };
  }
}

function sqliteCounts(db) {
  return Object.fromEntries(TABLES.map(table => [table.name, db.prepare(`SELECT count(*) AS count FROM ${table.name}`).get().count]));
}

function sqliteBalanceCents(db) {
  const rows = db.prepare("SELECT wilayah_id, account_id, fund_pocket, direction, amount FROM ledger_entries WHERE status='POSTED' ORDER BY wilayah_id, account_id, fund_pocket, entry_id").all();
  const balances = new Map();
  for (const row of rows) {
    const key = `${row.wilayah_id}|${row.account_id}|${row.fund_pocket}`;
    const [whole, fraction = '00'] = String(row.amount).split('.');
    const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2));
    balances.set(key, (balances.get(key) || 0n) + (row.direction === 'IN' ? cents : -cents));
  }
  return Object.fromEntries([...balances.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, amount]) => [key, amount.toString()]));
}

async function seedSource(db) {
  for (const table of TABLES) {
    for (const row of sourceRows[table.name]) {
      const columns = table.columns;
      await db.query(
        `INSERT INTO ${table.name} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
        columns.map(column => row[column])
      );
    }
  }
}

async function exportBundle(db) {
  const tables = {};
  for (const table of TABLES) {
    const result = await db.query(`SELECT ${table.columns.join(', ')} FROM ${table.name} ORDER BY ${table.key}`);
    tables[table.name] = result.rows;
  }
  const bundle = {
    format: 'SIAP-APII-PORTABLE-EXPORT',
    schema_version: SCHEMA_VERSION,
    source_reference: 'SYNTHETIC-LOCAL-S37-V57',
    exported_at: new Date().toISOString(),
    last_change_reference: 'SYNTHETIC-CHANGE-0007',
    counts: Object.fromEntries(TABLES.map(table => [table.name, tables[table.name].length])),
    tables
  };
  bundle.integrity = { algorithm: 'SHA-256', digest: sha256(canonical(bundle)) };
  return bundle;
}

function validateBundle(bundle) {
  const issues = [];
  if (!bundle || bundle.format !== 'SIAP-APII-PORTABLE-EXPORT') issues.push({ code: 'FORMAT_INVALID' });
  if (bundle?.schema_version !== SCHEMA_VERSION) issues.push({ code: 'SCHEMA_VERSION_UNSUPPORTED' });
  if (!bundle?.tables || !bundle?.counts) issues.push({ code: 'TABLES_MISSING' });
  if (issues.length) return issues;
  const allowedTopLevel = ['counts', 'exported_at', 'format', 'integrity', 'last_change_reference', 'schema_version', 'source_reference', 'tables'];
  for (const key of Object.keys(bundle)) {
    if (!allowedTopLevel.includes(key)) issues.push({ code: /token|password|session|secret/i.test(key) ? 'SENSITIVE_PROPERTY_REJECTED' : 'UNKNOWN_BUNDLE_PROPERTY', property: key });
  }
  if (bundle.integrity?.algorithm !== 'SHA-256' || bundle.integrity.digest !== sha256(canonical(hashableBundle(bundle)))) {
    issues.push({ code: 'CHECKSUM_MISMATCH' });
  }
  const expectedTableNames = TABLES.map(table => table.name).sort();
  const actualTableNames = Object.keys(bundle.tables || {}).sort();
  if (canonical(actualTableNames) !== canonical(expectedTableNames)) issues.push({ code: 'TABLE_SET_MISMATCH' });
  const tenantIds = new Set((bundle.tables.tenants || []).map(row => row.wilayah_id));
  if (tenantIds.size !== (bundle.tables.tenants || []).length) issues.push({ code: 'DUPLICATE_TENANT_ID' });

  for (const table of TABLES) {
    const rows = bundle.tables[table.name];
    if (!Array.isArray(rows)) {
      issues.push({ code: 'TABLE_MISSING', table: table.name });
      continue;
    }
    if (bundle.counts[table.name] !== rows.length) issues.push({ code: 'ROW_COUNT_MISMATCH', table: table.name });
    const ids = new Set();
    const uniqueKeys = (table.uniqueBy || []).map(columns => ({ columns, seen: new Set() }));
    for (const row of rows) {
      for (const column of Object.keys(row)) {
        if (!table.columns.includes(column)) issues.push({ code: /token|password|session|secret/i.test(column) ? 'SENSITIVE_PROPERTY_REJECTED' : 'UNKNOWN_COLUMN', table: table.name, column });
      }
      for (const column of table.columns) {
        if (!Object.hasOwn(row, column)) issues.push({ code: 'COLUMN_MISSING', table: table.name, column });
      }
      if (!row.wilayah_id || !tenantIds.has(row.wilayah_id)) {
        issues.push({ code: row.wilayah_id ? 'TENANT_UNKNOWN' : 'TENANT_MISSING', table: table.name, id: row[table.key] || null });
      }
      if (ids.has(row[table.key])) issues.push({ code: 'DUPLICATE_PRIMARY_ID', table: table.name, id: row[table.key] });
      ids.add(row[table.key]);
      for (const unique of uniqueKeys) {
        const key = canonical(unique.columns.map(column => row[column]));
        if (unique.seen.has(key)) issues.push({ code: 'DUPLICATE_UNIQUE_KEY', table: table.name, columns: unique.columns, id: row[table.key] });
        unique.seen.add(key);
      }
    }
  }

  const personRefs = new Set((bundle.tables.people || []).map(row => `${row.wilayah_id}:${row.person_id}`));
  for (const row of bundle.tables.mandates || []) {
    if (!personRefs.has(`${row.wilayah_id}:${row.person_id}`)) issues.push({ code: 'PERSON_REFERENCE_MISSING', id: row.mandate_id });
  }
  const accountRefs = new Set((bundle.tables.payment_accounts || []).map(row => `${row.wilayah_id}:${row.account_id}`));
  for (const row of bundle.tables.ledger_entries || []) {
    if (!accountRefs.has(`${row.wilayah_id}:${row.account_id}`)) issues.push({ code: 'ACCOUNT_REFERENCE_MISSING', id: row.entry_id });
  }
  return issues;
}

async function importBundle(db, bundle) {
  const issues = validateBundle(bundle);
  if (issues.length) return { ok: false, code: 'BUNDLE_HELD', issues };
  await db.exec('BEGIN');
  try {
    for (const table of TABLES) {
      for (const row of bundle.tables[table.name]) {
        const columns = table.columns;
        await db.query(
          `INSERT INTO ${table.name} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) ON CONFLICT (${table.key}) DO NOTHING`,
          columns.map(column => row[column])
        );
        const existing = await db.query(`SELECT ${columns.join(', ')} FROM ${table.name} WHERE ${table.key} = $1`, [row[table.key]]);
        if (!existing.rows.length || canonical(existing.rows[0]) !== canonical(row)) {
          throw Object.assign(new Error('ID sudah ada dengan isi berbeda'), { code: 'ROW_CONFLICT', table: table.name, id: row[table.key] });
        }
      }
    }
    await db.exec('COMMIT');
    return { ok: true, code: 'IMPORTED' };
  } catch (error) {
    try { await db.exec('ROLLBACK'); } catch {}
    return { ok: false, code: error.code || 'IMPORT_FAILED', table: error.table || null, id: error.id || null };
  }
}

function quoteCsv(value) {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/^[\s\uFEFF]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv(tableName, rows) {
  const table = TABLES.find(item => item.name === tableName);
  return [
    table.columns.map(quoteCsv).join(','),
    ...rows.map(row => table.columns.map(column => quoteCsv(row[column])).join(','))
  ].join('\r\n') + '\r\n';
}

async function readBalances(db) {
  const result = await db.query(`
    SELECT wilayah_id, account_id, fund_pocket,
      SUM(CASE WHEN direction = 'IN' THEN amount ELSE -amount END)::numeric(16,2)::text AS balance
    FROM ledger_entries WHERE status = 'POSTED'
    GROUP BY wilayah_id, account_id, fund_pocket
    ORDER BY wilayah_id, account_id, fund_pocket
  `);
  return result.rows;
}

async function snapshotCounts(db) {
  const output = {};
  for (const table of TABLES) {
    const result = await db.query(`SELECT count(*)::int AS count FROM ${table.name}`);
    output[table.name] = result.rows[0].count;
  }
  return output;
}

function countRowsByTenant(tables) {
  const tenantIds = (tables.tenants || []).map(row => row.wilayah_id);
  return Object.fromEntries(tenantIds.map(wilayahId => [wilayahId, Object.fromEntries(
    TABLES.map(table => [table.name, (tables[table.name] || []).filter(row => row.wilayah_id === wilayahId).length])
  )]));
}

const source = await createDb();
const target = await createDb();
const conflictTarget = await createDb();
let sqliteTarget = null;
let sqliteConflictTarget = null;

try {
  await seedSource(source);
  const beforeBalances = await readBalances(source);
  const bundle = await exportBundle(source);
  assert.equal(validateBundle(bundle).length, 0, 'fresh source export must validate');
  assert.equal(bundle.schema_version, SCHEMA_VERSION);
  assert.deepEqual(bundle.counts, await snapshotCounts(source), 'manifest row counts must match the source snapshot');
  assert.ok(!/"(?:token|password|session|secret)"\s*:/i.test(JSON.stringify(bundle)), 'credential and session material must not be present in export');
  const jsonBytes = Buffer.from(JSON.stringify(bundle), 'utf8');
  const jsonRoundTrip = JSON.parse(jsonBytes.toString('utf8'));
  const jsonIssues = validateBundle(jsonRoundTrip);
  assert.deepEqual(jsonIssues, [], `UTF-8 JSON file round-trip must retain checksum and schema: ${JSON.stringify(jsonIssues)}`);
  assert.ok(jsonBytes.length > 0);
  console.log('[PASS] V57-PG-01 versioned JSON export includes stable IDs, tenant scope, manifest counts and SHA-256 integrity without credentials');

  const csv = Object.fromEntries(TABLES.map(table => [table.name, exportCsv(table.name, bundle.tables[table.name])]));
  assert.match(csv.public_links, /'=HYPERLINK/,
    'CSV output must neutralize spreadsheet formulas while the signed JSON preserves the original label');
  assert.equal(bundle.tables.public_links.find(row => row.link_id === 'SYN-LINK-JABO-01').label.startsWith('='), true);
  assert.ok(csv.public_links.includes('https://jabodetabek.apologetislamindonesia.org/agenda'));
  console.log('[PASS] V57-PG-02 CSV export neutralizes formula injection and retains permanent URLs as text');

  const restored = await importBundle(target, jsonRoundTrip);
  assert.deepEqual(restored, { ok: true, code: 'IMPORTED' });
  assert.deepEqual(await snapshotCounts(target), bundle.counts, 'restored row counts must match manifest');
  assert.deepEqual(await readBalances(target), beforeBalances, 'computed balances by tenant, account and fund pocket must match');
  const restoredFiles = await target.query('SELECT file_id, wilayah_id, storage_key, sha256, size_bytes, owner_ref FROM file_metadata ORDER BY file_id');
  assert.deepEqual(restoredFiles.rows, bundle.tables.file_metadata, 'file metadata and hashes must be preserved without copying blobs');
  const restoredLinks = await target.query('SELECT link_id, wilayah_id, slug, target_url, label FROM public_links ORDER BY link_id');
  assert.deepEqual(restoredLinks.rows, bundle.tables.public_links, 'tenant-specific permanent links must be preserved');
  const accounts = await target.query('SELECT account_id, wilayah_id, account_tail FROM payment_accounts ORDER BY account_id');
  assert.ok(accounts.rows.some(row => row.wilayah_id === 'DPW_JABO' && row.account_tail === '2002'));
  console.log('[PASS] V57-PG-03 restore preserves mandate, account, ledger balance, file metadata and tenant URL references');

  const repeatRestore = await importBundle(target, bundle);
  assert.deepEqual(repeatRestore, { ok: true, code: 'IMPORTED' });
  assert.deepEqual(await snapshotCounts(target), bundle.counts, 'restoring the same export again must not duplicate rows');
  console.log('[PASS] V57-PG-04 repeat restore is idempotent and does not duplicate IDs');

  const sourceTenantCounts = countRowsByTenant(bundle.tables);
  const targetTables = {};
  for (const table of TABLES) {
    const result = await target.query(`SELECT ${table.columns.join(', ')} FROM ${table.name} ORDER BY ${table.key}`);
    targetTables[table.name] = result.rows;
  }
  assert.deepEqual(Object.keys(sourceTenantCounts).sort(), ['DPW_JABO', 'DPW_SUMATERA', 'DPP_PUSAT'].sort());
  assert.deepEqual(countRowsByTenant(targetTables), sourceTenantCounts, 'source and restored rows must reconcile per tenant and table');
  assert.equal(validateBundle(bundle).length, 0, 'the clean three-tenant fixture must contain no orphan or duplicate keys');
  assert.deepEqual(await readBalances(target), beforeBalances, 'per-tenant posted balances must have zero reconciliation variance');
  assert.deepEqual(beforeBalances, [
    { wilayah_id: 'DPP_PUSAT', account_id: 'SYN-ACC-DPP-01', fund_pocket: 'DAKWAH', balance: '1250000.00' },
    { wilayah_id: 'DPW_JABO', account_id: 'SYN-ACC-JABO-01', fund_pocket: 'WAKAF', balance: '875000.00' },
    { wilayah_id: 'DPW_SUMATERA', account_id: 'SYN-ACC-SUM-01', fund_pocket: 'ZAKAT', balance: '420000.00' }
  ]);
  console.log('[PASS] V57-PG-09 three-tenant row counts, references, files and per-pocket balances reconcile with zero variance');

  const duplicateIdBundle = structuredClone(bundle);
  duplicateIdBundle.tables.people.push({ ...duplicateIdBundle.tables.people[0], username: 'second_username_demo' });
  duplicateIdBundle.counts.people++;
  duplicateIdBundle.integrity.digest = sha256(canonical(hashableBundle(duplicateIdBundle)));
  const beforeDuplicateIdCounts = await snapshotCounts(target);
  const duplicateIdResult = await importBundle(target, duplicateIdBundle);
  assert.equal(duplicateIdResult.ok, false);
  assert.ok(duplicateIdResult.issues.some(issue => issue.code === 'DUPLICATE_PRIMARY_ID'));
  assert.deepEqual(await snapshotCounts(target), beforeDuplicateIdCounts, 'duplicate primary ID must be rejected before writes');

  const duplicateRequestBundle = structuredClone(bundle);
  duplicateRequestBundle.tables.ledger_entries.push({ ...duplicateRequestBundle.tables.ledger_entries[0], entry_id: 'SYN-LED-DUPLICATE-REQUEST-01' });
  duplicateRequestBundle.counts.ledger_entries++;
  duplicateRequestBundle.integrity.digest = sha256(canonical(hashableBundle(duplicateRequestBundle)));
  const duplicateRequestResult = await importBundle(target, duplicateRequestBundle);
  assert.equal(duplicateRequestResult.ok, false);
  assert.ok(duplicateRequestResult.issues.some(issue => issue.code === 'DUPLICATE_UNIQUE_KEY'));
  assert.deepEqual(await snapshotCounts(target), beforeDuplicateIdCounts, 'duplicate business key must be rejected before writes');
  console.log('[PASS] V57-PG-10 duplicate primary IDs and tenant-scoped business keys are held before writes');

  const changedBundle = structuredClone(bundle);
  changedBundle.tables.public_links[0].slug = 'tampered-mualaf';
  const beforeChecksumCounts = await snapshotCounts(target);
  const checksumResult = await importBundle(target, changedBundle);
  assert.equal(checksumResult.ok, false);
  assert.equal(checksumResult.code, 'BUNDLE_HELD');
  assert.ok(checksumResult.issues.some(issue => issue.code === 'CHECKSUM_MISMATCH'));
  assert.deepEqual(await snapshotCounts(target), beforeChecksumCounts, 'tampered bundle must cause zero writes');
  console.log('[PASS] V57-PG-05 tampered export is held before import because the checksum does not match');

  const orphanBundle = structuredClone(bundle);
  orphanBundle.tables.ledger_entries.push({
    entry_id: 'SYN-LED-ORPHAN-01', wilayah_id: 'DPW_JABO', account_id: 'SYN-ACC-MISSING',
    request_id: 'SYN-REQ-ORPHAN-01', direction: 'IN', fund_pocket: 'DAKWAH', amount: '100.00', status: 'POSTED'
  });
  orphanBundle.counts.ledger_entries++;
  orphanBundle.integrity.digest = sha256(canonical(hashableBundle(orphanBundle)));
  const beforeOrphanCounts = await snapshotCounts(target);
  const orphanResult = await importBundle(target, orphanBundle);
  assert.equal(orphanResult.ok, false);
  assert.ok(orphanResult.issues.some(issue => issue.code === 'ACCOUNT_REFERENCE_MISSING'));
  assert.deepEqual(await snapshotCounts(target), beforeOrphanCounts, 'orphan reference must cause zero writes');
  console.log('[PASS] V57-PG-06 correctly checksummed orphan account reference is held for review');

  const sensitiveBundle = structuredClone(bundle);
  sensitiveBundle.tables.people[0].password_hash = 'synthetic-should-not-be-exported';
  sensitiveBundle.integrity.digest = sha256(canonical(hashableBundle(sensitiveBundle)));
  const beforeSensitiveCounts = await snapshotCounts(target);
  const sensitiveResult = await importBundle(target, sensitiveBundle);
  assert.equal(sensitiveResult.ok, false);
  assert.ok(sensitiveResult.issues.some(issue => issue.code === 'SENSITIVE_PROPERTY_REJECTED'));
  assert.deepEqual(await snapshotCounts(target), beforeSensitiveCounts, 'sensitive property must be held before any write');
  console.log('[PASS] V57-PG-07 even a correctly checksummed bundle with a credential column is rejected');

  await conflictTarget.query("INSERT INTO tenants VALUES ('DPW_JABO', 'Conflicting prior tenant', 'ACTIVE')");
  const preImportCounts = await snapshotCounts(conflictTarget);
  const conflictResult = await importBundle(conflictTarget, bundle);
  const postConflictCounts = await snapshotCounts(conflictTarget);
  assert.equal(conflictResult.ok, false);
  assert.equal(conflictResult.code, 'ROW_CONFLICT');
  assert.deepEqual(postConflictCounts, preImportCounts, 'conflicting restore must roll back earlier inserts from the same bundle');
  const conflictTenant = await conflictTarget.query("SELECT name FROM tenants WHERE wilayah_id = 'DPW_JABO'");
  assert.equal(conflictTenant.rows[0].name, 'Conflicting prior tenant', 'import must not overwrite a conflicting target row');
  console.log('[PASS] V57-PG-08 target conflict rolls back the whole restore and never overwrites prior data');

  let sqliteChecks = [];
  if (DatabaseSync) {
    sqliteTarget = new DatabaseSync(':memory:');
    sqliteTarget.exec(sqliteSchemaSql);
    const sqliteRestore = restoreBundleToSqlite(sqliteTarget, jsonRoundTrip);
    assert.deepEqual(sqliteRestore, { ok: true, code: 'IMPORTED' }, 'portable JSON bundle must restore into an independent SQLite runtime');
    assert.deepEqual(sqliteCounts(sqliteTarget), bundle.counts, 'SQLite counts must match the PGlite export manifest');
    const expectedCents = Object.fromEntries(beforeBalances.map(row => {
      const [whole, fraction = '00'] = row.balance.split('.');
      return [`${row.wilayah_id}|${row.account_id}|${row.fund_pocket}`, (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2))).toString()];
    }).sort(([a], [b]) => a.localeCompare(b)));
    assert.deepEqual(sqliteBalanceCents(sqliteTarget), expectedCents, 'SQLite posted ledger cents must reconcile per tenant, account and fund pocket');
    sqliteChecks.push('versioned PGlite JSON bundle restores into SQLite with matching counts and exact integer-cent balances');

    const sqliteRepeat = restoreBundleToSqlite(sqliteTarget, bundle);
    assert.deepEqual(sqliteRepeat, { ok: true, code: 'IMPORTED' });
    assert.deepEqual(sqliteCounts(sqliteTarget), bundle.counts, 'SQLite repeat restore must remain idempotent');
    sqliteChecks.push('SQLite repeat restore is idempotent');

    sqliteConflictTarget = new DatabaseSync(':memory:');
    sqliteConflictTarget.exec(sqliteSchemaSql);
    sqliteConflictTarget.prepare('INSERT INTO tenants (wilayah_id,name,status) VALUES (?,?,?)').run('DPW_JABO', 'Conflicting prior tenant', 'ACTIVE');
    const sqliteConflict = restoreBundleToSqlite(sqliteConflictTarget, bundle);
    assert.equal(sqliteConflict.ok, false);
    assert.equal(sqliteConflict.code, 'ROW_CONFLICT');
    assert.deepEqual(sqliteCounts(sqliteConflictTarget), { tenants: 1, people: 0, mandates: 0, payment_accounts: 0, ledger_entries: 0, file_metadata: 0, public_links: 0 }, 'SQLite conflict must roll back earlier bundle inserts');
    assert.equal(sqliteConflictTarget.prepare("SELECT name FROM tenants WHERE wilayah_id='DPW_JABO'").get().name, 'Conflicting prior tenant');
    sqliteChecks.push('SQLite conflicting target row rolls back the full import without overwrite');
    console.log('[PASS] V57-SQLITE-01 cross-runtime restore reconciles counts and exact balances, repeats idempotently, and rolls back conflicts');
  }

  const report = {
    scope: DatabaseSync ? 'synthetic three-tenant export from PGlite to PGlite and Node built-in SQLite' : 'synthetic three-tenant export and restore between two local PGlite databases',
    schemaVersion: SCHEMA_VERSION,
    tableCounts: bundle.counts,
    checksPassed: 10 + sqliteChecks.length,
    checks: [
      'versioned manifest, stable IDs and SHA-256 integrity; no credentials',
      'CSV formula neutralization and permanent URL text preservation',
      'restore reconciles mandates, accounts, balances, file metadata and links',
      'repeat restore is idempotent',
      'three-tenant table counts, references, files and per-pocket balances reconcile with zero variance',
      'duplicate primary IDs and tenant-scoped business keys are held before writes',
      'modified bundle is held before writes',
      'orphan account reference is held before writes',
      'sensitive credential property is rejected even with a valid checksum',
      'conflicting target causes atomic rollback without overwrite',
      ...sqliteChecks
    ],
    sourceBalances: beforeBalances,
    sqliteRuntime: DatabaseSync ? 'Node built-in SQLite in-memory runtime' : 'not available; cross-runtime SQLite checks skipped',
    limitation: 'SQLite is an in-memory local runtime, not a selected production database; this does not prove managed PostgreSQL/MySQL compatibility, object-store migration, backup, network cutover or production restore'
  };
  if (process.env.V57_REPORT_PATH) {
    const reportPath = path.resolve(process.env.V57_REPORT_PATH);
    await mkdir(path.dirname(reportPath), { recursive: true });
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }
  console.log(`\n[PASS] V57 synthetic portability prototype: ${10 + sqliteChecks.length} checks passed.`);
  console.log(DatabaseSync
    ? '[LIMIT] PGlite and Node built-in SQLite local only; selected provider exit and production restoration remain unverified.'
    : '[LIMIT] Local PGlite only; SQLite runtime unavailable and provider exit/production restoration remain unverified.');
} finally {
  sqliteTarget?.close();
  sqliteConflictTarget?.close();
  await Promise.all([source.close(), target.close(), conflictTarget.close()]);
}
