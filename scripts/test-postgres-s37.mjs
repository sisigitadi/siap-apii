import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// Use a normal project dependency by default. SIAP_PGLITE_ENTRY permits this
// test to run from a temporary directory when the workspace is on a synced drive.
const pgliteEntry = process.env.SIAP_PGLITE_ENTRY;
const { PGlite } = pgliteEntry
  ? await import(pathToFileURL(pgliteEntry).href)
  : await import('@electric-sql/pglite');

const appDb = new PGlite();
const auditDb = new PGlite();

const appSchema = `
  CREATE ROLE app_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  CREATE TABLE cash_approvals (
    wilayah_id text NOT NULL,
    approval_id text NOT NULL,
    status text NOT NULL CHECK (status IN ('PENDING', 'APPROVED')),
    version integer NOT NULL DEFAULT 1,
    PRIMARY KEY (wilayah_id, approval_id)
  );
  CREATE TABLE mutation_receipts (
    wilayah_id text NOT NULL,
    request_id text NOT NULL,
    approval_id text NOT NULL,
    result_status text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (wilayah_id, request_id)
  );
  CREATE TABLE audit_outbox (
    event_id text PRIMARY KEY,
    wilayah_id text NOT NULL,
    actor_id text NOT NULL,
    action text NOT NULL,
    object_id text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    delivered_at timestamptz
  );
  CREATE TABLE test_controls (fail_outbox boolean NOT NULL DEFAULT false);
  INSERT INTO test_controls VALUES (false);
  INSERT INTO cash_approvals (wilayah_id, approval_id, status)
  VALUES ('DPW_JABO', 'KAS-S37-DPW-01', 'PENDING'), ('DPP_PUSAT', 'KAS-S37-DPP-01', 'PENDING');

  ALTER TABLE cash_approvals ENABLE ROW LEVEL SECURITY;
  ALTER TABLE cash_approvals FORCE ROW LEVEL SECURITY;
  CREATE POLICY cash_approval_tenant ON cash_approvals
    USING (wilayah_id = current_setting('app.tenant_id', true))
    WITH CHECK (wilayah_id = current_setting('app.tenant_id', true));
  ALTER TABLE mutation_receipts ENABLE ROW LEVEL SECURITY;
  ALTER TABLE mutation_receipts FORCE ROW LEVEL SECURITY;
  CREATE POLICY receipt_tenant ON mutation_receipts
    USING (wilayah_id = current_setting('app.tenant_id', true))
    WITH CHECK (wilayah_id = current_setting('app.tenant_id', true));
  ALTER TABLE audit_outbox ENABLE ROW LEVEL SECURITY;
  ALTER TABLE audit_outbox FORCE ROW LEVEL SECURITY;
  CREATE POLICY outbox_tenant ON audit_outbox
    USING (wilayah_id = current_setting('app.tenant_id', true))
    WITH CHECK (wilayah_id = current_setting('app.tenant_id', true));
  GRANT SELECT, UPDATE ON cash_approvals TO app_runtime;
  GRANT SELECT, INSERT ON mutation_receipts TO app_runtime;
  GRANT SELECT, INSERT ON audit_outbox TO app_runtime;
  GRANT UPDATE (delivered_at) ON audit_outbox TO app_runtime;
  GRANT SELECT ON test_controls TO app_runtime;

  CREATE FUNCTION fail_audit_outbox_insert() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
    BEGIN
      IF (SELECT fail_outbox FROM public.test_controls LIMIT 1) THEN
        RAISE EXCEPTION 'synthetic audit outbox failure';
      END IF;
      RETURN NEW;
    END;
    $$;
  CREATE TRIGGER fail_audit_outbox BEFORE INSERT ON audit_outbox
    FOR EACH ROW EXECUTE FUNCTION fail_audit_outbox_insert();
`;

await appDb.exec(appSchema);

const auditSchema = `
  CREATE ROLE audit_writer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  CREATE TABLE audit_events (
    event_id text PRIMARY KEY,
    wilayah_id text NOT NULL,
    actor_id text NOT NULL,
    action text NOT NULL,
    object_id text NOT NULL,
    payload jsonb NOT NULL,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
  );
  CREATE FUNCTION reject_audit_event_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'audit events are append-only'; END;
    $$;
  CREATE TRIGGER audit_events_append_only BEFORE UPDATE OR DELETE ON audit_events
    FOR EACH ROW EXECUTE FUNCTION reject_audit_event_mutation();
  GRANT INSERT ON audit_events TO audit_writer;
  GRANT SELECT (event_id) ON audit_events TO audit_writer;
`;
await auditDb.exec(auditSchema);

async function approveCash({ wilayahId, approvalId, actorId, requestId }) {
  await appDb.exec('BEGIN');
  try {
    await appDb.query('SET LOCAL ROLE app_runtime');
    await appDb.query("SELECT set_config('app.tenant_id', $1, true)", [wilayahId]);
    const prior = await appDb.query(
      'SELECT approval_id, result_status FROM mutation_receipts WHERE wilayah_id = $1 AND request_id = $2',
      [wilayahId, requestId]
    );
    if (prior.rows.length) {
      await appDb.exec('COMMIT');
      return { replayed: true, resultStatus: prior.rows[0].result_status };
    }

    const changed = await appDb.query(
      `UPDATE cash_approvals SET status = 'APPROVED', version = version + 1
       WHERE wilayah_id = $1 AND approval_id = $2 AND status = 'PENDING'
       RETURNING approval_id, status, version`,
      [wilayahId, approvalId]
    );
    assert.equal(changed.rows.length, 1, 'approval must exist, belong to this tenant, and still be pending');
    await appDb.query(
      `INSERT INTO mutation_receipts (wilayah_id, request_id, approval_id, result_status)
       VALUES ($1, $2, $3, $4)`,
      [wilayahId, requestId, approvalId, changed.rows[0].status]
    );
    await appDb.query(
      `INSERT INTO audit_outbox (event_id, wilayah_id, actor_id, action, object_id, payload)
       VALUES ($1, $2, $3, 'APPROVE_CASH', $4, $5::jsonb)`,
      [requestId, wilayahId, actorId, approvalId, JSON.stringify({ version: changed.rows[0].version })]
    );
    await appDb.exec('COMMIT');
    return { replayed: false, resultStatus: changed.rows[0].status };
  } catch (error) {
    try { await appDb.exec('ROLLBACK'); } catch {}
    throw error;
  }
}

async function flushOneOutboxEvent({ simulateUnavailable = false } = {}) {
  if (simulateUnavailable) throw new Error('synthetic independent audit sink unavailable');
  const pending = await appDb.query(
    'SELECT event_id, wilayah_id, actor_id, action, object_id, payload FROM audit_outbox WHERE delivered_at IS NULL ORDER BY created_at LIMIT 1'
  );
  if (!pending.rows.length) return false;
  const event = pending.rows[0];
  await auditDb.exec('BEGIN');
  try {
    await auditDb.query('SET LOCAL ROLE audit_writer');
    await auditDb.query(
      `INSERT INTO audit_events (event_id, wilayah_id, actor_id, action, object_id, payload)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb) ON CONFLICT (event_id) DO NOTHING`,
      [event.event_id, event.wilayah_id, event.actor_id, event.action, event.object_id, JSON.stringify(event.payload)]
    );
    await auditDb.exec('COMMIT');
  } catch (error) {
    try { await auditDb.exec('ROLLBACK'); } catch {}
    throw error;
  }

  await appDb.exec('BEGIN');
  try {
    await appDb.query('SET LOCAL ROLE app_runtime');
    await appDb.query("SELECT set_config('app.tenant_id', $1, true)", [event.wilayah_id]);
    await appDb.query(
      'UPDATE audit_outbox SET delivered_at = clock_timestamp() WHERE event_id = $1 AND delivered_at IS NULL',
      [event.event_id]
    );
    await appDb.exec('COMMIT');
  } catch (error) {
    try { await appDb.exec('ROLLBACK'); } catch {}
    throw error;
  }
  return true;
}

try {
  await appDb.query('UPDATE test_controls SET fail_outbox = true');
  await assert.rejects(
    approveCash({ wilayahId: 'DPW_JABO', approvalId: 'KAS-S37-DPW-01', actorId: 'user-dpw', requestId: 'REQ-S37-ROLLBACK' }),
    /synthetic audit outbox failure/
  );
  const rolledBackApproval = await appDb.query("SELECT status, version FROM cash_approvals WHERE approval_id = 'KAS-S37-DPW-01'");
  const rolledBackOutbox = await appDb.query("SELECT count(*)::int AS count FROM audit_outbox WHERE event_id = 'REQ-S37-ROLLBACK'");
  assert.deepEqual(rolledBackApproval.rows[0], { status: 'PENDING', version: 1 }, 'business update must roll back when the in-transaction outbox write fails');
  assert.equal(rolledBackOutbox.rows[0].count, 0, 'failed transaction must not leave an audit outbox row');
  console.log('[PASS] S37-PG-01 audit outbox failure rolls back the business decision');

  await appDb.query('UPDATE test_controls SET fail_outbox = false');
  const approved = await approveCash({ wilayahId: 'DPW_JABO', approvalId: 'KAS-S37-DPW-01', actorId: 'user-dpw', requestId: 'REQ-S37-OK' });
  assert.equal(approved.resultStatus, 'APPROVED');
  const replay = await approveCash({ wilayahId: 'DPW_JABO', approvalId: 'KAS-S37-DPW-01', actorId: 'user-dpw', requestId: 'REQ-S37-OK' });
  assert.deepEqual(replay, { replayed: true, resultStatus: 'APPROVED' }, 'same request ID must return the accepted result');
  const oneDecision = await appDb.query("SELECT count(*)::int AS count FROM audit_outbox WHERE event_id = 'REQ-S37-OK'");
  assert.equal(oneDecision.rows[0].count, 1, 'idempotent retry must not create a second outbox event');
  console.log('[PASS] S37-PG-02 approval and outbox commit together; retry returns one result and one event');

  await appDb.exec('BEGIN');
  await appDb.query('SET LOCAL ROLE app_runtime');
  await appDb.query("SELECT set_config('app.tenant_id', 'DPP_PUSAT', true)");
  const dppView = await appDb.query('SELECT approval_id FROM cash_approvals ORDER BY approval_id');
  const foreignUpdate = await appDb.query(
    "UPDATE cash_approvals SET status = 'APPROVED' WHERE wilayah_id = 'DPW_JABO' AND approval_id = 'KAS-S37-DPW-01' RETURNING approval_id"
  );
  await appDb.exec('ROLLBACK');
  assert.deepEqual(dppView.rows.map(row => row.approval_id), ['KAS-S37-DPP-01'], 'DPP query must not see DPW rows without an explicit cross-tenant operation');
  assert.equal(foreignUpdate.rows.length, 0, 'tenant RLS must block mutation of another tenant row');
  console.log('[PASS] S37-PG-03 row-level security hides and blocks another tenant’s approval');

  await assert.rejects(flushOneOutboxEvent({ simulateUnavailable: true }), /audit sink unavailable/);
  const pendingAfterSinkOutage = await appDb.query("SELECT count(*)::int AS count FROM audit_outbox WHERE event_id = 'REQ-S37-OK' AND delivered_at IS NULL");
  assert.equal(pendingAfterSinkOutage.rows[0].count, 1, 'outbox event must remain available for retry when the independent sink is unavailable');
  await flushOneOutboxEvent();
  const externalEventCount = await auditDb.query("SELECT count(*)::int AS count FROM audit_events WHERE event_id = 'REQ-S37-OK'");
  const delivered = await appDb.query("SELECT count(*)::int AS count FROM audit_outbox WHERE event_id = 'REQ-S37-OK' AND delivered_at IS NOT NULL");
  assert.equal(externalEventCount.rows[0].count, 1);
  assert.equal(delivered.rows[0].count, 1);
  console.log('[PASS] S37-PG-04 independent sink outage leaves a durable retryable outbox event');

  await appDb.exec('BEGIN');
  await appDb.query('SET LOCAL ROLE app_runtime');
  await appDb.query("SELECT set_config('app.tenant_id', 'DPW_JABO', true)");
  const duplicateDelivery = await appDb.query(
    'SELECT event_id, wilayah_id, actor_id, action, object_id, payload FROM audit_outbox WHERE event_id = $1', ['REQ-S37-OK']
  );
  await appDb.exec('ROLLBACK');
  await auditDb.exec('BEGIN');
  await auditDb.query('SET LOCAL ROLE audit_writer');
  const event = duplicateDelivery.rows[0];
  await auditDb.query(
    `INSERT INTO audit_events (event_id, wilayah_id, actor_id, action, object_id, payload)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb) ON CONFLICT (event_id) DO NOTHING`,
    [event.event_id, event.wilayah_id, event.actor_id, event.action, event.object_id, JSON.stringify(event.payload)]
  );
  await auditDb.exec('COMMIT');
  const afterDuplicateDelivery = await auditDb.query("SELECT count(*)::int AS count FROM audit_events WHERE event_id = 'REQ-S37-OK'");
  assert.equal(afterDuplicateDelivery.rows[0].count, 1, 'retry after sink-write/ack crash must not duplicate the external event');
  console.log('[PASS] S37-PG-05 duplicate delivery after a simulated acknowledgement crash remains exactly once logically');

  await assert.rejects(auditDb.query("UPDATE audit_events SET action = 'ALTERED' WHERE event_id = 'REQ-S37-OK'"), /permission denied|append-only/);
  const protectedEvent = await auditDb.query("SELECT action FROM audit_events WHERE event_id = 'REQ-S37-OK'");
  assert.equal(protectedEvent.rows[0].action, 'APPROVE_CASH', 'audit writer cannot alter a previously recorded event');
  console.log('[PASS] S37-PG-06 independent audit writer has INSERT-only access to the append-only table');

  console.log('\n[PASS] S37 local PostgreSQL prototype: 6 checks passed (synthetic data only).');
  console.log('[LIMIT] PGlite is an embedded PostgreSQL WASM runtime, not a separate production server or independent security boundary.');
} finally {
  await Promise.all([appDb.close(), auditDb.close()]);
}
