import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getAddress } from 'viem';
import {
  ARC_TESTNET_ADDRESSES,
  isValidChecksumAddress,
  toChecksumAddress,
} from './index.js';

function collectAddresses(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') {
      collectAddresses(v, path, out);
    } else if (typeof v === 'string' && v.startsWith('0x') && v.length === 42) {
      out.push([path, v]);
    }
  }
  return out;
}

test('every canonical Arc Testnet address passes strict EIP-55 checksum validation', () => {
  const entries = collectAddresses(ARC_TESTNET_ADDRESSES);
  assert.ok(entries.length >= 20, `expected >=20 canonical addresses, got ${entries.length}`);
  for (const [path, addr] of entries) {
    assert.equal(
      isValidChecksumAddress(addr),
      true,
      `Invalid EIP-55 checksum at ${path}: ${addr} (expected ${toChecksumAddress(addr)})`,
    );
    assert.equal(addr, getAddress(addr), `Disagrees with viem getAddress at ${path}`);
  }
});

test('Tiplyfi treasury uses the corrected EIP-55 spelling (...3539dA95c...)', () => {
  assert.equal(
    ARC_TESTNET_ADDRESSES.tiplyfi.treasury,
    '0x0fB13B58737D522Ee9DAd2D3539dA95cBb3a5530',
  );
  assert.equal(
    isValidChecksumAddress('0x0fB13B58737D522Ee9DAd2D3539da95cBb3a5530'),
    false,
  );
});
