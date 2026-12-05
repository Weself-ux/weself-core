import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keccak256, toBytes, encodeAbiParameters } from 'viem';
import { weselfIdBytes32, idFor, subjectId, NAMESPACE } from './index.js';

// These vectors were VERIFIED on Arc testnet: calling
// bind(0xf776c53c..., 0x40C7...04b7) on the live ReferenceVaultFactory v3 at
// 0x86CD3841... returned the subjectId below. This test asserts our zero-dep JS
// matches the CONTRACT's own output AND matches viem independently.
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
  assert.equal(subjectId(WESELF_ID, OWNER), EXPECT_SUBJECT);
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
  assert.notEqual(
    weselfIdBytes32(WESELF_ID, NAMESPACE.USER),
    weselfIdBytes32(WESELF_ID, NAMESPACE.ORDER),
  );
});

test('empty or non-string weselfId throws', () => {
  assert.throws(() => weselfIdBytes32(''));
  assert.throws(() => weselfIdBytes32(null));
});

test('zero-dep implementation matches viem across UTF-8, long inputs, and all namespaces', () => {
  const samples = [
    'weself-test-creator-001',
    'a'.repeat(200), // > 136-byte Keccak block rate (multi-block)
    'creator-lagos-🚀-ñ',
  ];
  for (const s of samples) {
    for (const ns of Object.values(NAMESPACE)) {
      const oursB32 = weselfIdBytes32(s, ns);
      const viemB32 = keccak256(toBytes(ns + s));
      assert.equal(oursB32, viemB32);

      const oursSub = idFor(oursB32, OWNER);
      const viemSub = keccak256(
        encodeAbiParameters([{ type: 'bytes32' }, { type: 'address' }], [viemB32, OWNER]),
      );
      assert.equal(oursSub, viemSub);
    }
  }
});

test('idFor rejects invalid mixed-case EIP-55 owner checksum', () => {
  // Known bad treasury checksum (lowercase a instead of A)
  assert.throws(() => idFor(EXPECT_B32, '0x0fB13B58737D522Ee9DAd2D3539da95cBb3a5530'));
  // Valid checksummed and all-lowercase both work and produce identical output
  assert.equal(
    idFor(EXPECT_B32, '0x0fB13B58737D522Ee9DAd2D3539dA95cBb3a5530'),
    idFor(EXPECT_B32, '0x0fb13b58737d522ee9dad2d3539da95cbb3a5530'),
  );
});
