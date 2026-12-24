import assert from 'node:assert/strict';
import { createGasVmRuntime } from './lib/gas-vm.mjs';

const gas = createGasVmRuntime({ runSetup: true, seedFixtures: true });
const { context } = gas;

function call(action, token = '', payload = {}) {
  return gas.post(action, token, payload);
}

function login(username, mandateId = '') {
  const result = call('login', '', {
    username,
    password: 'Demo123',
    meta: { device: 'V59 synthetic test', ipAddress: '127.0.0.1' },
    ...(mandateId ? { mandate_id: mandateId } : {})
  });
  return result;
}

function assertOk(result, label) {
  assert.equal(result.ok, true, `${label}: ${result.error || result.code || 'unknown error'}`);
}

const adminLogin = login('admin');
const ketuaLogin = login('ketua');
const sekretarisLogin = login('sekretaris');
const dpwKetuaLogin = login('ketua_jabo');
assertOk(adminLogin, 'Superadmin login');
assertOk(ketuaLogin, 'Ketua login');
assertOk(sekretarisLogin, 'Sekretaris login');
assertOk(dpwKetuaLogin, 'DPW Ketua login');

const evidenceBytes = 'SYNTHETIC PRIVATE MEETING DECISION - V59';
const folder = context.DriveApp.createFolder('10_RISALAH_RAPAT');
const file = folder.createFile('synthetic-decision.pdf', evidenceBytes, 'application/pdf');
context.dbInsert('Sheet_Vault_Files', [
  'VF-SYN-V59-01', file.getId(), 'DPP_PUSAT', '10_RISALAH_RAPAT',
  'Keputusan sintetis V59', 'application/pdf', Buffer.byteLength(evidenceBytes),
  'PRIVATE', file.getUrl(), 'USR-SUPERADMIN-01', new Date().toISOString()
]);

function isoDay(offsetDays) {
  const value = new Date();
  value.setDate(value.getDate() + offsetDays);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function proposal(referenceNo, role, wilayahId, userId = 'USR-014', validFrom = isoDay(-1), validUntil = '') {
  const meetingDate = isoDay(-1);
  const result = call('proposeMandate', adminLogin.data.token, {
    user_id: userId,
    role,
    wilayah_id: wilayahId,
    divisi: '',
    valid_from: validFrom,
    valid_until: validUntil,
    reference_no: referenceNo,
    meeting_date: meetingDate,
    summary: 'Keputusan sintetis untuk uji alur mandat V59.',
    evidence_file_id: file.getId()
  });
  assertOk(result, `Proposal ${referenceNo}`);
  return result.data.mandate;
}

const first = proposal('SYN-V59-001', 'bendahara', 'DPW_JABO');
const legacyLoginWithPendingProposal = login('anggota');
assertOk(legacyLoginWithPendingProposal, 'Pending proposal must not disable legacy mandate');
const duplicateProposal = call('proposeMandate', adminLogin.data.token, {
  user_id: 'USR-014', role: 'bendahara', wilayah_id: 'DPW_JABO', divisi: '',
  valid_from: first.valid_from, valid_until: '', reference_no: 'SYN-V59-DUP',
  meeting_date: first.valid_from, summary: 'Keputusan duplikat sintetis.', evidence_file_id: file.getId()
});
assert.equal(duplicateProposal.ok, false, 'An identical pending mandate must not be proposed twice');
assert.equal(duplicateProposal.code, 'MANDATE_DUPLICATE');

const crossTenantRead = call('getMandates', dpwKetuaLogin.data.token, {});
assert.equal(crossTenantRead.ok, false, 'DPW leader must not list DPP mandate records');
assert.equal(crossTenantRead.code, 'FORBIDDEN_ROLE');

const proposerAttempt = call('decideMandate', adminLogin.data.token, {
  mandate_id: first.mandate_id, decision_id: first.decision_id, action: 'APPROVE'
});
assert.equal(proposerAttempt.ok, false, 'Superadmin proposer must not bypass the independent DPP approval role');
assert.equal(proposerAttempt.code, 'FORBIDDEN_ROLE');

const recipientConflictMandate = proposal('SYN-V59-RECIPIENT-CONFLICT', 'bendahara', 'DPW_JABO', 'USR-002');
const recipientConflict = call('decideMandate', ketuaLogin.data.token, {
  mandate_id: recipientConflictMandate.mandate_id,
  decision_id: recipientConflictMandate.decision_id,
  action: 'APPROVE'
});
assert.equal(recipientConflict.ok, false, 'Mandate recipient must not approve their own mandate');
assert.equal(recipientConflict.code, 'MANDATE_APPROVAL_CONFLICT');
const rejected = call('decideMandate', sekretarisLogin.data.token, {
  mandate_id: recipientConflictMandate.mandate_id,
  decision_id: recipientConflictMandate.decision_id,
  action: 'REJECT', reason: 'Dokumen sintetis ditolak untuk pengujian.'
});
assertOk(rejected, 'Independent rejection with a recorded reason');
assert.equal(rejected.data.status, 'REJECTED');
const rejectedRecipientLegacyLogin = login('ketua');
assertOk(rejectedRecipientLegacyLogin, 'Rejected proposal must not invalidate unrelated legacy mandate');

const inactiveTenantProposal = proposal('SYN-V59-INACTIVE-TENANT', 'pengawas', 'DPW_JABO');
context.dbUpdate('Sheet_Wilayah', 'id', 'DPW_JABO', { 5: 'FALSE' });
const inactiveTenantApproval = call('decideMandate', sekretarisLogin.data.token, {
  mandate_id: inactiveTenantProposal.mandate_id,
  decision_id: inactiveTenantProposal.decision_id,
  action: 'APPROVE'
});
assert.equal(inactiveTenantApproval.ok, false, 'Inactive tenant must block mandate approval');
assert.equal(inactiveTenantApproval.code, 'STALE_RECORD');
context.dbUpdate('Sheet_Wilayah', 'id', 'DPW_JABO', { 5: 'TRUE' });
const inactiveTenantRejection = call('decideMandate', sekretarisLogin.data.token, {
  mandate_id: inactiveTenantProposal.mandate_id,
  decision_id: inactiveTenantProposal.decision_id,
  action: 'REJECT', reason: 'Wilayah sintetis sedang tidak aktif.'
});
assertOk(inactiveTenantRejection, 'Rejected inactive-tenant proposal after tenant restoration');

const firstApproval = call('decideMandate', sekretarisLogin.data.token, {
  mandate_id: first.mandate_id,
  decision_id: first.decision_id,
  action: 'APPROVE'
});
assert.equal(firstApproval.ok, true, 'Independent DPP approver can approve first proposal');

const second = proposal('SYN-V59-002', 'ketua', 'DPP_PUSAT');
const originalDbUpdate = context.dbUpdate;
let injectedDecisionFailure = false;
context.dbUpdate = function(tableName, ...args) {
  if (tableName === 'Sheet_MandateDecisions' && !injectedDecisionFailure) {
    injectedDecisionFailure = true;
    throw new Error('Synthetic partial-write interruption');
  }
  return originalDbUpdate(tableName, ...args);
};
const interruptedApproval = call('decideMandate', ketuaLogin.data.token, {
  mandate_id: second.mandate_id,
  decision_id: second.decision_id,
  action: 'APPROVE'
});
context.dbUpdate = originalDbUpdate;
assert.equal(interruptedApproval.ok, false, 'Synthetic failure after mandate write must report an incomplete decision');
const partialMandate = context.dbFindOne('Sheet_Mandates', { mandate_id: second.mandate_id });
assert.equal(partialMandate[14], '2', 'Partial write should increment mandate version once');
const secondApproval = call('decideMandate', ketuaLogin.data.token, {
  mandate_id: second.mandate_id,
  decision_id: second.decision_id,
  action: 'APPROVE'
});
assertOk(secondApproval, 'Independent DPP approval for second proposal');
const repairedMandate = context.dbFindOne('Sheet_Mandates', { mandate_id: second.mandate_id });
assert.equal(repairedMandate[14], '2', 'Retry repair must not increment mandate version twice');
const repeatedApproval = call('decideMandate', ketuaLogin.data.token, {
  mandate_id: second.mandate_id, decision_id: second.decision_id, action: 'APPROVE'
});
assertOk(repeatedApproval, 'Repeated identical approval');
assert.equal(context.dbFindOne('Sheet_Mandates', { mandate_id: second.mandate_id })[14], '2', 'Repeated approval must remain idempotent');

const expired = proposal('SYN-V59-EXPIRED', 'pembina', 'DPW_JABO', 'USR-014', isoDay(-4), isoDay(-2));
const expiredApproval = call('decideMandate', sekretarisLogin.data.token, {
  mandate_id: expired.mandate_id, decision_id: expired.decision_id, action: 'APPROVE'
});
assertOk(expiredApproval, 'Expired mandate decision can be recorded for history');
const future = proposal('SYN-V59-FUTURE', 'pengawas', 'DPP_PUSAT', 'USR-014', isoDay(2), '');
const futureApproval = call('decideMandate', sekretarisLogin.data.token, {
  mandate_id: future.mandate_id, decision_id: future.decision_id, action: 'APPROVE'
});
assertOk(futureApproval, 'Future mandate decision can be recorded for scheduled activation');

const chooseContext = login('anggota');
assert.equal(chooseContext.ok, false, 'Multi-mandate login must require selecting context');
assert.equal(chooseContext.code, 'MANDATE_SELECTION_REQUIRED');
assert.equal(chooseContext.data.mandates.length, 2);

const selected = login('anggota', first.mandate_id);
assertOk(selected, 'Selected mandate login');
assert.equal(selected.data.user.mandate_id, first.mandate_id);
assert.equal(selected.data.user.role, 'bendahara');
assert.equal(selected.data.user.wilayah_id, 'DPW_JABO');
const bootstrap = call('getBootstrap', selected.data.token, {});
assertOk(bootstrap, 'Selected mandate session bootstrap');
assert.equal(bootstrap.data.user.role, 'bendahara');
assert.equal(bootstrap.data.user.wilayah_id, 'DPW_JABO');

const fileRecord = gas.driveFiles.get(file.getId());
const originalBytes = fileRecord.bytes.slice();
fileRecord.bytes.push(0x21);
const tamperedEvidenceLogin = login('anggota', first.mandate_id);
assert.equal(tamperedEvidenceLogin.ok, false, 'Changed decision file must invalidate mandate login');
assert.equal(tamperedEvidenceLogin.code, 'MANDATE_INVALID');
const tamperedEvidenceSession = call('getBootstrap', selected.data.token, {});
assert.equal(tamperedEvidenceSession.ok, false, 'Changed decision file must invalidate an already active mandate session');
assert.equal(tamperedEvidenceSession.code, 'AUTH_EXPIRED');
fileRecord.bytes = originalBytes;

const tenantSession = login('anggota', first.mandate_id);
assertOk(tenantSession, 'Mandate login before tenant deactivation check');
context.dbUpdate('Sheet_Wilayah', 'id', 'DPW_JABO', { 5: 'FALSE' });
const inactiveTenantSession = call('getBootstrap', tenantSession.data.token, {});
assert.equal(inactiveTenantSession.ok, false, 'Tenant deactivation must invalidate active mandate session');
assert.equal(inactiveTenantSession.code, 'AUTH_EXPIRED');
context.dbUpdate('Sheet_Wilayah', 'id', 'DPW_JABO', { 5: 'TRUE' });

const revoked = call('revokeMandate', sekretarisLogin.data.token, {
  mandate_id: first.mandate_id,
  reason: 'Uji pencabutan sintetis.'
});
assertOk(revoked, 'Mandate revocation');
assert.equal(revoked.data.status, 'REVOKED');
const oldSessionAfterRevoke = call('getBootstrap', selected.data.token, {});
assert.equal(oldSessionAfterRevoke.ok, false, 'Revocation must invalidate existing recipient session');
assert.equal(oldSessionAfterRevoke.code, 'AUTH_EXPIRED');

const remainingMandateLogin = login('anggota');
assertOk(remainingMandateLogin, 'Remaining mandate login after revocation');
assert.equal(remainingMandateLogin.data.user.mandate_id, second.mandate_id);
assert.equal(remainingMandateLogin.data.user.role, 'ketua');
assert.equal(remainingMandateLogin.data.user.wilayah_id, 'DPP_PUSAT');
const finalRevoke = call('revokeMandate', sekretarisLogin.data.token, {
  mandate_id: second.mandate_id, reason: 'Cabut mandat sintetis terakhir.'
});
assertOk(finalRevoke, 'Final mandate revocation');
const noLegacyFallback = login('anggota');
assert.equal(noLegacyFallback.ok, false, 'User with only inactive official mandates must not fall back to the legacy role');
assert.equal(noLegacyFallback.code, 'MANDATE_REQUIRED');

console.log('[PASS] V59 synthetic proposal, SoD, tenant scope, approval/rejection, expiry, context selection, evidence integrity, idempotent repair, revocation, and no legacy fallback');
