import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ISO4217_DECIMALS,
  addMoney,
  createMoney,
  formatMoney,
  parseMoney,
  subMoney,
  toUsdc18,
  toUsdc6,
  toUsdc6Floor,
} from './index.js';

test('ISO4217_DECIMALS encodes 0, 2, 3, 6, and 18 decimal exponents accurately', () => {
  assert.equal(ISO4217_DECIMALS.JPY, 0);
  assert.equal(ISO4217_DECIMALS.PHP, 2);
  assert.equal(ISO4217_DECIMALS.NGN, 2);
  assert.equal(ISO4217_DECIMALS.KWD, 3);
  assert.equal(ISO4217_DECIMALS.USDC, 6);
  assert.equal(ISO4217_DECIMALS.USDC_NATIVE, 18);
});

test('createMoney rejects floats and mismatched exponents', () => {
  assert.throws(() => createMoney(100, 'USD'));
  assert.throws(() => createMoney(100n, 'JPY', 2));
  assert.throws(() => createMoney(100n, 'KWD', 2));
  const m = createMoney(94000n, 'USDC');
  assert.deepEqual(m, { amount: 94000n, currency: 'USDC', decimals: 6 });
});

test('parseMoney and formatMoney work with zero float drift', () => {
  const usdc = parseMoney('0.094', 'USDC');
  assert.equal(usdc.amount, 94000n);
  assert.equal(formatMoney(usdc), '0.094000');
  assert.equal(formatMoney(usdc, { trimTrailingZeros: true }), '0.094');

  const jpy = parseMoney('15000', 'JPY');
  assert.equal(jpy.amount, 15000n);
  assert.equal(formatMoney(jpy), '15000');
  assert.throws(() => parseMoney('15000.5', 'JPY'));

  const kwd = parseMoney('12.345', 'KWD');
  assert.equal(kwd.amount, 12345n);
  assert.equal(formatMoney(kwd), '12.345');
});

test('addMoney and subMoney enforce same currency', () => {
  const a = createMoney(500000n, 'USDC');
  const b = createMoney(250000n, 'USDC');
  assert.equal(addMoney(a, b).amount, 750000n);
  assert.equal(subMoney(a, b).amount, 250000n);
  assert.throws(() => addMoney(a, createMoney(100n, 'USD')));
});

test('Arc 18dp <-> 6dp conversions mirror ArcDecimals.sol', () => {
  assert.equal(toUsdc6(940000000000000000n), 940000n);
  assert.equal(toUsdc18(940000n), 940000000000000000n);
  assert.throws(() => toUsdc6(940000000000000001n));
  assert.equal(toUsdc6Floor(940000000000000001n), 940000n);
});
