import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const checks = [];
function check(name, fn) {
  fn();
  checks.push(name);
}

const expectedAudience = 'synthetic-v60-client';
const nowSeconds = 1_800_000_000;
const accounts = new Map();
const providerSubjects = new Map();
const sessions = new Map();

function makeToken(claims = {}) {
  return {
    fixtureOnly: true,
    signatureStatus: 'synthetic-valid',
    claims: {
      iss: 'https://accounts.google.com',
      aud: expectedAudience,
      exp: nowSeconds + 300,
      email: 'pengurus@example.invalid',
      email_verified: true,
      sub: 'google-sub-001',
      ...claims
    }
  };
}

function verifyFixtureToken(token) {
  assert.equal(token?.fixtureOnly, true, 'Only synthetic fixture tokens are accepted by this harness');
  assert.equal(token?.signatureStatus, 'synthetic-valid', 'Fixture signature marker must be valid');
  const claims = token.claims || {};
  assert.ok(['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss), 'Invalid issuer');
  assert.equal(claims.aud, expectedAudience, 'Invalid audience');
  assert.ok(Number(claims.exp) > nowSeconds, 'Expired token');
  assert.equal(claims.email_verified, true, 'Unverified email');
  assert.ok(String(claims.sub || '').trim(), 'Missing stable provider subject');
  return claims;
}

function createPendingAccount({ userId, email }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  assert.match(normalizedEmail, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  assert.ok(userId && !accounts.has(userId), 'Account ID must be unique');
  assert.ok(![...accounts.values()].some(account => account.email === normalizedEmail), 'Email already provisioned');
  const account = {
    userId,
    email: normalizedEmail,
    status: 'PENDING_IDENTITY_AND_MANDATE',
    mandate: { status: 'PENDING_APPROVAL', proposedBy: 'USR-SUPERADMIN', approvedBy: '' },
    googleSub: '',
    version: 1
  };
  accounts.set(userId, account);
  return account;
}

function approveMandate(userId, approverId) {
  const account = accounts.get(userId);
  assert.ok(account, 'Account not found');
  assert.ok(approverId && approverId !== account.mandate.proposedBy && approverId !== userId, 'Independent approver required');
  assert.equal(account.mandate.status, 'PENDING_APPROVAL', 'Mandate already decided');
  account.mandate = { ...account.mandate, status: 'ACTIVE', approvedBy: approverId };
  account.version += 1;
  syncAccountStatus(account);
  return account;
}

function syncAccountStatus(account) {
  if (account.mandate.status === 'REVOKED') account.status = 'REVOKED';
  else account.status = account.googleSub && account.mandate.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_IDENTITY_AND_MANDATE';
}

function linkGoogleIdentity(userId, token) {
  const account = accounts.get(userId);
  assert.ok(account, 'Account not found');
  const claims = verifyFixtureToken(token);
  const email = String(claims.email || '').trim().toLowerCase();
  assert.equal(email, account.email, 'Verified email does not match the provisioned account');
  const existingOwner = providerSubjects.get(claims.sub);
  assert.ok(!existingOwner || existingOwner === userId, 'Google subject already linked to another account');
  assert.ok(!account.googleSub || account.googleSub === claims.sub, 'A different provider identity is already linked');
  if (!account.googleSub) {
    account.googleSub = claims.sub;
    providerSubjects.set(claims.sub, userId);
    account.version += 1;
  }
  syncAccountStatus(account);
  return account;
}

function login(userId) {
  const account = accounts.get(userId);
  assert.equal(account?.status, 'ACTIVE', 'Account is not activated by mandate and verified identity');
  const session = { userId, accountVersion: account.version, active: true };
  sessions.set(`${userId}:${sessions.size + 1}`, session);
  return session;
}

function revokeMandate(userId, actorId) {
  const account = accounts.get(userId);
  assert.ok(account, 'Account not found');
  assert.notEqual(actorId, userId, 'Recipient cannot revoke their own mandate');
  account.mandate = { ...account.mandate, status: 'REVOKED' };
  account.version += 1;
  syncAccountStatus(account);
  for (const session of sessions.values()) if (session.userId === userId) session.active = false;
}

const account = createPendingAccount({ userId: 'USR-SYN-V60-01', email: 'pengurus@example.invalid' });

check('Provisioning creates an inactive identity with no permissions', () => {
  assert.equal(account.status, 'PENDING_IDENTITY_AND_MANDATE');
  assert.equal(account.googleSub, '');
  assert.throws(() => login(account.userId), /not activated/);
  assert.throws(() => createPendingAccount({ userId: 'USR-SYN-V60-DUP', email: account.email }), /Email already provisioned/);
});

check('Mandate approval requires an independent actor', () => {
  assert.throws(() => approveMandate(account.userId, account.mandate.proposedBy), /Independent approver/);
  approveMandate(account.userId, 'USR-KETUA-DPP');
  assert.equal(account.mandate.status, 'ACTIVE');
  assert.throws(() => login(account.userId), /not activated/);
});

check('Invalid issuer, audience, expiry, email verification and signature are rejected', () => {
  for (const claims of [
    { iss: 'https://attacker.invalid' },
    { aud: 'another-client' },
    { exp: nowSeconds },
    { email_verified: false }
  ]) assert.throws(() => linkGoogleIdentity(account.userId, makeToken(claims)));
  const invalidSignature = makeToken();
  invalidSignature.signatureStatus = 'invalid';
  assert.throws(() => linkGoogleIdentity(account.userId, invalidSignature), /signature marker/);
});

check('Verified identity must match the provisioned email and cannot reuse another subject', () => {
  assert.throws(() => linkGoogleIdentity(account.userId, makeToken({ email: 'other@example.invalid' })), /does not match/);
  const other = createPendingAccount({ userId: 'USR-SYN-V60-02', email: 'other@example.invalid' });
  providerSubjects.set('google-sub-reserved', 'USR-SYN-EXISTING');
  assert.throws(() => linkGoogleIdentity(other.userId, makeToken({ email: 'other@example.invalid', sub: 'google-sub-reserved' })), /already linked/);
  assert.equal(other.status, 'PENDING_IDENTITY_AND_MANDATE');
});

check('Successful identity link activates only after approved mandate; retries are idempotent', () => {
  const beforeVersion = account.version;
  linkGoogleIdentity(account.userId, makeToken());
  const linkedVersion = account.version;
  assert.ok(linkedVersion > beforeVersion);
  assert.equal(account.status, 'ACTIVE');
  linkGoogleIdentity(account.userId, makeToken());
  assert.equal(account.version, linkedVersion);
  assert.throws(() => linkGoogleIdentity(account.userId, makeToken({ sub: 'google-sub-replacement' })), /different provider identity/);
  const session = login(account.userId);
  assert.equal(session.active, true);
});

check('Mandate revocation deactivates the identity and invalidates active sessions', () => {
  const userSessions = [...sessions.values()].filter(item => item.userId === account.userId);
  assert.ok(userSessions.length > 0);
  revokeMandate(account.userId, 'USR-SEKRETARIS-DPP');
  assert.equal(account.status, 'REVOKED');
  assert.ok(userSessions.every(item => item.active === false));
  assert.throws(() => login(account.userId), /not activated/);
});

const report = {
  id: 'V60-SYNTHETIC-ONBOARDING',
  created_at: new Date().toISOString(),
  outcome: 'PASS',
  checks: checks.map(name => ({ name, result: 'PASS' })),
  limitations: [
    'State-machine fixture only; no portal, GAS endpoint or production data changed.',
    'The signature marker is synthetic and does not validate Google JWT cryptography or key rotation.',
    'OAuth Client ID, origin, redirect, trusted backend verifier, account recovery and production session controls remain unconfigured.'
  ]
};
const outputPath = resolve('outputs/v60-synthetic-onboarding.json');
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

console.log(`[PASS] V60 synthetic onboarding: ${checks.length} lifecycle checks.`);
console.log('[LIMIT] Fixture-only state model; no real Google token or production integration was verified.');
