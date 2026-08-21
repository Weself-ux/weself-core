import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weselfIdBytes32, idFor } from './subjectId.js';
import { NAMESPACE } from './namespaces.js';

// These vectors were VERIFIED on Arc testnet: calling
// bind(0xf776c53c..., 0x40C7...04b7) on the live ReferenceVaultFactory v3 at
// 0x86CD3841... returned the subjectId below. This test asserts the JS matches
// the CONTRACT's own output, not merely itself -- any product vendoring a copy
// of this logic that drifts will fail here.
const WESELF_ID = '00000000-0000-0000-0000-000000000001';
const OWNER = '0x40C7329C3B39EBece3e0883DaF0dd1Eab6F504b7';
const EXPECT_B32 =
  '0xf776c53c2d36ffac1e6fd2ee1f65dbc47b624e949fe81fcd79aea14694441dc1';
const EXPECT_SUBJECT =
  '0x853537b2b565467d15dfeb22b03d80a899d228b0cab2947933b424b677e0fb29';

test('layer 1 matches the chain-verified vector', () => {
  assert.equal(weselfIdBytes32(WESELF_ID), EXPECT_B32);
});

test('layer 2 matches the chain-verified vector', () => {
  assert.equal(idFor(EXPECT_B32, OWNER), EXPECT_SUBJECT);
});

test('full derivation composes to the chain-verified subjectId', () => {
  assert.equal(idFor(weselfIdBytes32(WESELF_ID), OWNER), EXPECT_SUBJECT);
});

test('default namespace is USER', () => {
  assert.equal(
    weselfIdBytes32(WESELF_ID),
    weselfIdBytes32(WESELF_ID, NAMESPACE.USER),
  );
});

test('a different namespace yields a different hash', () => {
  assert.notEqual(
    weselfIdBytes32(WESELF_ID, NAMESPACE.USER),
    weselfIdBytes32(WESELF_ID, NAMESPACE.GROUP),
  );
});

test('empty or non-string weselfId throws', () => {
  assert.throws(() => weselfIdBytes32(''));
  assert.throws(() => weselfIdBytes32(null));
});
