import assert from 'node:assert/strict';
import { createGasVmRuntime } from './lib/gas-vm.mjs';

const source = createGasVmRuntime({ runSetup: true, seedFixtures: true });
const call = (runtime, action, token = '', payload = {}) => runtime.post(action, token, payload);
const login = (runtime, username, password = 'Demo123') => call(runtime, 'login', '', {
  username, password, meta: { device: 'Synthetic restore rehearsal', ipAddress: '127.0.0.1' }
});

const secretary = login(source, 'sekretaris');
const chairman = login(source, 'ketua');
const treasurer = login(source, 'bendahara');
const regionalChair = login(source, 'ketua_jabo');
for (const [name, result] of [['secretary', secretary], ['chairman', chairman], ['treasurer', treasurer], ['DPW chair', regionalChair]]) {
  assert.equal(result.ok, true, `${name} source login: ${result.error || result.code}`);
}

const kas = call(source, 'saveKasMasuk', treasurer.data.token, {
  wilayah_id: 'DPP_PUSAT', nominal: 125000, kantong_syariah: 'INFAQ_DAKWAH',
  kategori: 'Infaq Dakwah Umum', keterangan: 'Penerimaan sintetis pemulihan', metode: 'TRANSFER_BANK'
});
assert.equal(kas.ok, true, `Synthetic receipt: ${kas.error || kas.code}`);
assert.ok(String(kas.data.transaction.no_voucher).startsWith('BKM-'));

const draft = call(source, 'saveSurat', secretary.data.token, {
  wilayah_id: 'DPP_PUSAT', tipe: 'Surat Tugas', perihal: 'Rehearsal pemulihan sintetis',
  tujuan: 'Arsip uji pemulihan', status: 'AJUKAN', konten_json: { body: 'Tidak berisi data nyata.' }
});
assert.equal(draft.ok, true, `Synthetic letter: ${draft.error || draft.code}`);
const approved = call(source, 'approveSurat', chairman.data.token, { surat_id: draft.data.surat.id, is_approved: true });
assert.equal(approved.ok, true, `Synthetic numbered letter: ${approved.error || approved.code}`);
assert.equal(approved.data.surat.status, 'APPROVED');
assert.ok(approved.data.surat.nomor_surat && approved.data.surat.nomor_surat !== 'DRAFT / BELUM DITERBITKAN');

const admin = login(source, 'admin');
assert.equal(admin.ok, true);
assert.ok(call(source, 'registerNewWilayah', admin.data.token, { kode: 'RESTORE', nama: 'Uji pemulihan', slug: 'restore' }).ok);
assert.ok(call(source, 'processWilayahDecision', secretary.data.token, {
  id: 'DPW_RESTORE', action_type: 'PROPOSE', version: 0, note: 'Uji pemulihan'
}).ok);
assert.ok(call(source, 'processPaymentDecision', treasurer.data.token, {
  wilayah_id: 'DPP_PUSAT', action_type: 'PROPOSE', note: 'Uji pemulihan', nama_akun: 'Bank Uji',
  atas_nama: 'Simulasi', no_rekening: '000012345', tipe_akun: 'BANK'
}).ok);
const sourceTables = [...source.sheetsMap.keys()].sort();
assert.equal(sourceTables.length, Object.keys(source.context.TABLES_SCHEMA).length, 'Source runtime must have every declared sheet');
const sourceSnapshot = new Map(sourceTables.map(name => [name, source.sheetsMap.get(name)._dumpRows().map(row => Array.from(row))]));
const oldToken = secretary.data.token;
const expectedNumbering = JSON.stringify(source.context.dbFind('Sheet_Sequences', null));
const expectedAudits = JSON.stringify(source.context.dbFind('Sheet_AuditLogs', null));
const externalSecretBundle = {
  passwordSalt: source.context.PropertiesService.getScriptProperties().getProperty('APII_PASSWORD_SALT')
};
assert.ok(externalSecretBundle.passwordSalt, 'Synthetic rehearsal requires an out-of-band password salt backup');

// Restoring a backup deliberately excludes all saved sessions. Every other
// declared sheet is copied verbatim into a separate synthetic spreadsheet.
const restored = createGasVmRuntime({ runSetup: false, seedFixtures: false });
for (const name of sourceTables) {
  const sourceRows = sourceSnapshot.get(name);
  restored.addMockSheet(name, name === 'Sheet_Sessions' ? [sourceRows[0]] : sourceRows);
}
// App secrets are restored separately from the workbook copy. The test bundle
// exists only in process memory and is not written to the synthetic workbook.
restored.context.PropertiesService.getScriptProperties().setProperty('APII_PASSWORD_SALT', externalSecretBundle.passwordSalt);
const preflight = restored.context.validateSetupSchemaPreflight_(restored.context.SpreadsheetApp.getActiveSpreadsheet());
assert.equal(preflight.ok, true, 'Restored copy must pass read-only schema preflight');
assert.equal(restored.context.dbFind('Sheet_Sessions', null).length, 0, 'Restored copy must not revive old login sessions');
const staleSession = call(restored, 'getBootstrap', oldToken, {});
assert.equal(staleSession.ok, false, 'A session from before restore must not work in the restored copy');
assert.ok(['UNAUTHORIZED', 'AUTH_EXPIRED'].includes(staleSession.code));

for (const name of sourceTables) {
  const actual = restored.sheetsMap.get(name)._dumpRows().map(row => Array.from(row));
  const expected = name === 'Sheet_Sessions' ? [sourceSnapshot.get(name)[0]] : sourceSnapshot.get(name);
  assert.equal(JSON.stringify(actual), JSON.stringify(expected), `${name} rows must reconcile after restore`);
}
assert.equal(JSON.stringify(restored.context.dbFind('Sheet_Sequences', null)), expectedNumbering, 'Sequence counters and numbering must reconcile');
assert.equal(JSON.stringify(restored.context.dbFind('Sheet_AuditLogs', null)), expectedAudits, 'Audit trail must reconcile');
assert.equal(restored.context.dbFind('Sheet_Keuangan', { id: kas.data.transaction.id }).length, 1, 'Synthetic financial transaction must reconcile');
assert.equal(restored.context.dbFind('Sheet_Surat', { id: approved.data.surat.id })[0][9], 'APPROVED', 'Approved and numbered letter must reconcile');

const restoredAdmin = login(restored, 'admin');
const restoredDpw = login(restored, 'ketua_jabo');
const restoredAdminRow = restored.context.dbFindOne('Sheet_Users', { username: 'admin' });
assert.equal(restored.context.verifyPassword_('Demo123', restoredAdminRow[6]), true, 'Restored Superadmin credential hash remains valid');
assert.equal(restoredAdmin.ok, true, `Superadmin can establish a fresh session after restore: ${restoredAdmin.error || restoredAdmin.code}`);
assert.equal(restoredDpw.ok, true, `DPW officer can establish a fresh session after restore: ${restoredDpw.error || restoredDpw.code}`);
assert.equal(restoredDpw.data.user.role, 'ketua');
assert.equal(restoredDpw.data.user.wilayah_id, 'DPW_JABO');
const adminUsers = call(restored, 'getUsersList', restoredAdmin.data.token, {});
assert.equal(adminUsers.ok, true, 'Superadmin permission remains intact after restore');
const dpwUsers = call(restored, 'getUsersList', restoredDpw.data.token, {});
assert.equal(dpwUsers.ok, false, 'DPW remains blocked from DPP-only IAM list after restore');
assert.equal(dpwUsers.code, 'FORBIDDEN_ROLE');

const malformed = createGasVmRuntime({ runSetup: false, seedFixtures: false });
for (const name of sourceTables) {
  const rows = sourceSnapshot.get(name);
  malformed.addMockSheet(name, name === 'Sheet_Users' ? [[...rows[0]].reverse(), ...rows.slice(1)] : rows);
}
assert.throws(
  () => malformed.context.validateSetupSchemaPreflight_(malformed.context.SpreadsheetApp.getActiveSpreadsheet()),
  /SETUP_SCHEMA_MISMATCH.*Sheet_Users/i,
  'A reordered user schema must be rejected before restore is accepted'
);

console.log(`[PASS] Synthetic restore rehearsal: ${sourceTables.length} declared sheets reconciled, session tokens discarded, roles/tenant scope retained, counters and audit exact, transaction and approved numbering preserved.`);
console.log('[LIMIT] Synthetic GAS VM copy only; no workbook file, backup target, production permissions or external drive was accessed.');
