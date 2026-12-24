import assert from 'node:assert/strict';
import { createGasVmRuntime } from './lib/gas-vm.mjs';

const gas = createGasVmRuntime({ runSetup: true, seedFixtures: true });
const login = username => gas.post('login', '', { username, password: 'Demo123' });
function requireOk(value) {
  assert.equal(value.ok, true, value.error || value.code);
  return value.data;
}
const [admin, secretary, chair, local] = ['admin', 'sekretaris', 'ketua', 'ketua_jabo'].map(name => requireOk(login(name)).token);
const list = () => requireOk(gas.get({ action: 'getWilayahList' })).list.map(row => row.id);
const region = id => requireOk(gas.post('getWilayahRegistry', admin)).list.find(w => w.id === id);
const act = (id, token, action_type, version, note = 'SK simulasi R07') =>
  gas.post('processWilayahDecision', token, { id, version, action_type, note });
function advance(id, expectedPhase) {
  const version = region(id).decision.version;
  requireOk(act(id, secretary, 'PROPOSE', version));
  requireOk(act(id, chair, 'APPROVE', version + 1));
  requireOk(act(id, admin, 'EXECUTE', version + 2));
  assert.equal(region(id).decision.phase, expectedPhase);
  assert.equal(act(id, admin, 'EXECUTE', version + 2).code, 'STALE_VERSION');
}

const id = requireOk(gas.post('registerNewWilayah', admin, {
  kode: 'SIM12', nama: 'Wilayah Simulasi 12', slug: 'simulasi-12', is_active: true
})).wilayah.id;
assert.equal(region(id).is_active, false);
assert.ok(!list().includes(id));
assert.equal(gas.post('getWilayahRegistry', local).code, 'FORBIDDEN_ROLE');
assert.equal(gas.post('updateWilayah', admin, { id, is_active: true }).code, 'DECISION_REQUIRED');
assert.equal(gas.post('deleteWilayah', admin, { id }).code, 'DECISION_REQUIRED');
assert.equal(act(id, admin, 'EXECUTE', 0).code, 'DECISION_REQUIRED');
requireOk(act(id, secretary, 'PROPOSE', 0));
assert.equal(act(id, local, 'APPROVE', 1).code, 'FORBIDDEN_ROLE');
requireOk(act(id, chair, 'RETURN', 1));
requireOk(act(id, secretary, 'PROPOSE', 2));
requireOk(act(id, chair, 'APPROVE', 3));
requireOk(gas.post('updateWilayah', admin, { id, nama: 'Simulasi revisi' }));
assert.equal(act(id, admin, 'EXECUTE', 4).code, 'STALE_VERSION');
assert.equal(act(id, admin, 'EXECUTE', 5).code, 'DECISION_REQUIRED');
advance(id, 'PORTAL');
assert.ok(!list().includes(id));
assert.equal(requireOk(gas.get({ action: 'getPublicContent', wilayah: id })).public_config.site_status, 'PREPARATION');
assert.equal(gas.get({ action: 'getPublicPaymentAccounts', wilayah: id }).ok, false);
advance(id, 'LIVE');
assert.ok(list().includes(id));
assert.equal(requireOk(gas.get({ action: 'getPublicPaymentAccounts', wilayah: id })).accounts.length, 0);
console.log('[PASS] Synthetic expansion, stale decisions, two launch steps, no inherited accounts');

const jabo = 'DPW_JABO';
const before = JSON.stringify(gas.context.dbFind('Sheet_Keuangan', null));
requireOk(act(jabo, admin, 'PAUSE', 0));
assert.equal(gas.post('getBootstrap', local).code, 'AUTH_EXPIRED');
assert.equal(login('ketua_jabo').code, 'PORTAL_CLOSED');
const info = requireOk(gas.get({ action: 'getPublicContent', wilayah: jabo })).public_config;
assert.equal(info.site_status, 'ACTIVE');
for (const field of ['show_donasi', 'show_agenda', 'show_advokasi', 'show_konsultasi', 'show_daftar']) assert.equal(info[field], false);
assert.equal(gas.post('submitPublicDonationIntent', '', { wilayah_id: jabo, nominal: 100000, donor_name: 'Simulasi', inv_id: 'SIM12-INV' }).code, 'FEATURE_DISABLED');
requireOk(act(jabo, admin, 'FREEZE', 1));
assert.ok(!list().includes(jabo));
assert.equal(gas.get({ action: 'getPublicContent', wilayah: 'jabodetabek' }).ok, false);
assert.equal(requireOk(gas.get({ action: 'getPublicContent', wilayah: 'pusat' })).public_config.site_status, 'ACTIVE');
advance(jabo, 'PORTAL');
assert.equal(gas.post('getBootstrap', local).code, 'AUTH_EXPIRED');
requireOk(login('ketua_jabo'));
advance(jabo, 'LIVE');
assert.ok(list().includes(jabo));
assert.equal(JSON.stringify(gas.context.dbFind('Sheet_Keuangan', null)), before);
const regionalChair = requireOk(login('ketua_jabo')).token;
const regionalTreasurer = requireOk(login('bendahara_jabo')).token;
const payment = (token, action_type, data = {}) => gas.post('processPaymentDecision', token,
  { wilayah_id: jabo, action_type, note: 'Bukti sintetis pengurus wilayah', ...data });
const publicAccounts = () => requireOk(gas.get({ action: 'getPublicPaymentAccounts', wilayah: jabo })).accounts;
const proposal = { tipe_akun: 'BANK', nama_akun: 'Bank Uji', no_rekening: '000012345', atas_nama: 'Simulasi Jabodetabek' };
const pending = requireOk(payment(regionalTreasurer, 'PROPOSE', proposal)).event;
assert.equal(payment(regionalTreasurer, 'PROPOSE', proposal).code, 'DUPLICATE');
assert.equal(publicAccounts().length, 0);
const ref = { id: pending.id, version: 1 };
assert.equal(payment(chair, 'APPROVE', ref).code, 'FORBIDDEN_TENANT');
assert.equal(payment(regionalTreasurer, 'APPROVE', ref).ok, false);
requireOk(payment(regionalChair, 'APPROVE', ref));
assert.equal(payment(regionalChair, 'APPROVE', ref).code, 'STALE_VERSION');
assert.equal(publicAccounts()[0].no_rekening, proposal.no_rekening);
assert.equal(publicAccounts()[0].evidence, undefined);
const other = requireOk(payment(regionalTreasurer, 'PROPOSE', { ...proposal, no_rekening: '000012346' })).event;
requireOk(payment(regionalChair, 'APPROVE', { id: other.id, version: 1 }));
const qr = requireOk(payment(regionalTreasurer, 'PROPOSE', { ...proposal, tipe_akun: 'QRIS', no_rekening: 'SIM-QRIS-001' })).event;
requireOk(payment(regionalChair, 'APPROVE', { id: qr.id, version: 1 }));
assert.equal(publicAccounts().length, 3);
requireOk(payment(regionalTreasurer, 'FREEZE', { id: pending.id, version: 2 }));
assert.ok(publicAccounts().every(a => a.id !== pending.id));
const donation = { nominal: 100000, donor_name: 'Simulasi', inv_id: 'SIM-DPW-001', wilayah_id: jabo, destination_id: pending.id };
assert.equal(gas.post('submitPublicDonationIntent', '', donation).code, 'PAYMENT_DESTINATION_UNAVAILABLE');
assert.equal(gas.post('submitPublicDonationIntent', '', { ...donation, wilayah_id: 'DPP_PUSAT', destination_id: other.id }).code, 'PAYMENT_DESTINATION_UNAVAILABLE');
const submit = (inv_id, fields = {}) => gas.post('submitPublicDonationIntent', '', {
  ...donation, destination_id: other.id, inv_id, ...fields
});
const confirm = (id, token = regionalTreasurer, fields = {}) =>
  gas.post('verifyKasBendahara', token, { keuangan_id: id, is_verified: true, ...fields });
assert.equal(submit('INV-INVALID', { nominal: 12345.5 }).code, 'VALIDATION');
assert.equal(submit('INV-QR', { destination_id: qr.id }).code, 'PAYMENT_DESTINATION_UNAVAILABLE');
const ctx = gas.context;
const cause_id = 'SIM-CAUSE';
ctx.dbInsert('Sheet_Causes', [cause_id, jabo, 'Uji', 'dakwah', 500000, 0, 'Uji', '', 'AKTIF', '2000-01-01']);
assert.equal(submit('INV-PAST', { cause_id }).code, 'CAUSE_UNAVAILABLE');
ctx.dbUpdate('Sheet_Causes', { id: cause_id }, { expires_at: '' });
const waiting = requireOk(submit('INV-WAIT', { cause_id })).transaction.id;
assert.equal(confirm(waiting, admin).ok, false);
assert.equal(confirm(waiting, regionalTreasurer, { cause_id: 'LAIN' }).code, 'CAUSE_UNAVAILABLE');
ctx.dbUpdate('Sheet_Causes', { id: cause_id }, { status: 'NONAKTIF' });
assert.equal(confirm(waiting).code, 'CAUSE_UNAVAILABLE');
assert.equal(ctx.dbFindOne('Sheet_Keuangan', { id: waiting })[ctx.COL_KEUANGAN.STATUS_APPROVAL], 'VERIFIKASI_BENDAHARA');
ctx.dbUpdate('Sheet_Causes', { id: cause_id }, { status: 'AKTIF' });
ctx.dbInsert('Sheet_Sequences', [jabo, 'KAS_BKM', 999, '01-01-2026 00:00:00']);
const confirmed = requireOk(confirm(waiting)).transaction;
assert.match(confirmed.no_kwitansi, /DPW_JABO-1000$/);
assert.equal(confirm(waiting).ok, false);
assert.equal(Number(ctx.dbFindOne('Sheet_Causes', { id: cause_id })[ctx.COL_CAUSES.TERKUMPUL_NOMINAL]), donation.nominal);
const late = requireOk(submit(donation.inv_id)).transaction;
requireOk(payment(regionalChair, 'FREEZE', { id: other.id, version: 2 }));
assert.equal(confirm(late.id).code, 'PAYMENT_DESTINATION_UNAVAILABLE');
assert.equal(ctx.dbFindOne('Sheet_Keuangan', { id: late.id })[ctx.COL_KEUANGAN.NO_KWITANSI], '');
console.log('[PASS] Changed program and frozen account hold funds for review, receipt 1000 stays unique');
console.log('[PASS] Local bank and QRIS review, multiple destinations, freeze and exact donation target');
gas.context.SIAP_SYNTHETIC_RUNTIME = false;
assert.equal(act(jabo, admin, 'FREEZE', region(jabo).decision.version).code, 'POLICY_PENDING');
console.log('[PASS] DPP and Jabodetabek pause, freeze, recovery, session revocation and ledger reconciliation');
