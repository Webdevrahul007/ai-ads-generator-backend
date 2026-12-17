import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  parseDurationToMs,
  sha256Hex,
  timingSafeEqualStrings,
  verifyPassword,
} from './crypto.util';

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

test('hashPassword and verifyPassword use salted scrypt and validate correctly', async () => {
  const hashA = await hashPassword('SuperSecretPass123!');
  const hashB = await hashPassword('SuperSecretPass123!');

  assert.notEqual(hashA, hashB);
  assert.equal(hashA.startsWith('scrypt$'), true);
  assert.equal(await verifyPassword('SuperSecretPass123!', hashA), true);
  assert.equal(await verifyPassword('WrongPassword', hashA), false);
  assert.equal(await verifyPassword('SuperSecretPass123!', 'invalid-hash'), false);
});

test('encryptSecret and decryptSecret round-trip with AES-256-GCM and reject tampered ciphertext', () => {
  const ciphertext = encryptSecret('shpat_test_secret_token_999', TEST_KEY_HEX);
  assert.equal(ciphertext.startsWith('v1:'), true);
  assert.equal(decryptSecret(ciphertext, TEST_KEY_HEX), 'shpat_test_secret_token_999');

  const wrongKey = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
  assert.throws(() => decryptSecret(ciphertext, wrongKey));
});

test('sha256Hex, timingSafeEqualStrings, and parseDurationToMs work deterministically', () => {
  assert.equal(sha256Hex('token-abc').length, 64);
  assert.equal(timingSafeEqualStrings('abc123', 'abc123'), true);
  assert.equal(timingSafeEqualStrings('abc123', 'abc124'), false);
  assert.equal(timingSafeEqualStrings('short', 'much-longer'), false);

  assert.equal(parseDurationToMs('15m'), 15 * 60 * 1000);
  assert.equal(parseDurationToMs('7d'), 7 * 24 * 60 * 60 * 1000);
  assert.throws(() => parseDurationToMs('invalid'));
});
