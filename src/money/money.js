/**
 * Ecosystem Money value type (integer minor units as bigint, zero floats) and
 * Arc 18dp <-> 6dp USDC precision conversion helpers mirroring ArcDecimals.sol.
 */

export const ARC_USDC_SCALE = 1000000000000n; // 1e12

/**
 * Canonical ISO-4217 currency minor-unit exponents plus Arc USDC precisions.
 * CI asserts every entry; callers never hardcode currency decimals by hand.
 */
export const ISO4217_DECIMALS = Object.freeze({
  // 0-decimal currencies
  JPY: 0,
  KRW: 0,
  VND: 0,
  XAF: 0,
  XOF: 0,

  // 2-decimal currencies (supported Weself corridors & major fiat)
  USD: 2,
  EUR: 2,
  GBP: 2,
  NGN: 2,
  KES: 2,
  GHS: 2,
  ZAR: 2,
  INR: 2,
  BRL: 2,
  PHP: 2,
  IDR: 2,
  CAD: 2,
  AED: 2,
  EGP: 2,
  PKR: 2,
  ARS: 2,
  SGD: 2,
  HKD: 2,
  TWD: 2,
  MYR: 2,
  MXN: 2,

  // 3-decimal currencies
  KWD: 3,
  BHD: 3,
  OMR: 3,
  JOD: 3,

  // On-chain Arc USDC precisions
  USDC: 6,
  USDC_NATIVE: 18,
});

/**
 * @typedef {Object} Money
 * @property {bigint} amount - Integer minor units (never a float)
 * @property {string} currency - Uppercase ISO-4217 code or "USDC" / "USDC_NATIVE"
 * @property {number} decimals - Minor-unit exponent matching ISO4217_DECIMALS
 */

/**
 * Construct an immutable Money value. Enforces bigint amount and canonical
 * currency exponent.
 * @param {bigint} amount
 * @param {string} currency
 * @param {number} [decimals]
 * @returns {Readonly<Money>}
 */
export function createMoney(amount, currency, decimals) {
  if (typeof amount !== 'bigint') {
    throw new Error('Money amount must be a bigint (integer minor units; no floats)');
  }
  if (typeof currency !== 'string' || currency.trim() === '') {
    throw new Error('Money currency must be a non-empty string');
  }
  const code = currency.trim().toUpperCase();
  const knownDecimals = ISO4217_DECIMALS[code];

  if (decimals !== undefined) {
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
      throw new Error(`Invalid decimals for ${code}: ${decimals}`);
    }
    if (knownDecimals !== undefined && decimals !== knownDecimals) {
      throw new Error(
        `Decimal mismatch for ${code}: expected ${knownDecimals}, got ${decimals}`,
      );
    }
  } else if (knownDecimals === undefined) {
    throw new Error(`Unknown currency ${code}; supply explicit decimals or add to ISO4217_DECIMALS`);
  }

  return Object.freeze({
    amount,
    currency: code,
    decimals: decimals ?? knownDecimals,
  });
}

/**
 * Parse a decimal string (e.g. "500.25", "-0.094") into a Money value using
 * pure string/bigint arithmetic (zero floats).
 * @param {string} value
 * @param {string} currency
 * @param {number} [decimals]
 * @returns {Readonly<Money>}
 */
export function parseMoney(value, currency, decimals) {
  if (typeof value !== 'string' || !/^-?\d+(\.\d+)?$/.test(value.trim())) {
    throw new Error(`Invalid decimal money string: ${value}`);
  }
  const probe = createMoney(0n, currency, decimals);
  const trimmed = value.trim();
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [wholeStr, fracStr = ''] = unsigned.split('.');

  if (fracStr.length > probe.decimals) {
    throw new Error(
      `Precision overflow for ${probe.currency} (${probe.decimals}dp): ${value}`,
    );
  }
  const paddedFrac = fracStr.padEnd(probe.decimals, '0');
  const scale = 10n ** BigInt(probe.decimals);
  const absMinor = BigInt(wholeStr) * scale + (paddedFrac ? BigInt(paddedFrac) : 0n);
  return createMoney(negative ? -absMinor : absMinor, probe.currency, probe.decimals);
}

/**
 * Format a Money value to an exact decimal string using integer math only.
 * @param {Money} money
 * @param {{ trimTrailingZeros?: boolean }} [opts]
 * @returns {string}
 */
export function formatMoney(money, { trimTrailingZeros = false } = {}) {
  const checked = createMoney(money.amount, money.currency, money.decimals);
  if (checked.decimals === 0) return checked.amount.toString();

  const negative = checked.amount < 0n;
  const abs = negative ? -checked.amount : checked.amount;
  const scale = 10n ** BigInt(checked.decimals);
  const whole = abs / scale;
  let frac = (abs % scale).toString().padStart(checked.decimals, '0');
  if (trimTrailingZeros) frac = frac.replace(/0+$/, '');
  const body = frac.length > 0 ? `${whole}.${frac}` : `${whole}`;
  return negative ? `-${body}` : body;
}

export function assertSameCurrency(a, b) {
  if (a.currency !== b.currency || a.decimals !== b.decimals) {
    throw new Error(
      `Currency mismatch: ${a.currency}(${a.decimals}) vs ${b.currency}(${b.decimals})`,
    );
  }
}

export function addMoney(a, b) {
  assertSameCurrency(a, b);
  return createMoney(a.amount + b.amount, a.currency, a.decimals);
}

export function subMoney(a, b) {
  assertSameCurrency(a, b);
  return createMoney(a.amount - b.amount, a.currency, a.decimals);
}

/** 18dp native Arc USDC -> 6dp ERC-20 USDC. Throws on precision loss. */
export function toUsdc6(amount18) {
  if (typeof amount18 !== 'bigint') throw new Error('amount18 must be a bigint');
  if (amount18 % ARC_USDC_SCALE !== 0n) {
    throw new Error(`Precision loss converting 18dp -> 6dp: ${amount18}`);
  }
  return amount18 / ARC_USDC_SCALE;
}

/** 18dp native Arc USDC -> 6dp ERC-20 USDC, flooring sub-cent dust explicitly. */
export function toUsdc6Floor(amount18) {
  if (typeof amount18 !== 'bigint') throw new Error('amount18 must be a bigint');
  return amount18 / ARC_USDC_SCALE;
}

/** 6dp ERC-20 Arc USDC -> 18dp native Arc USDC. Always exact. */
export function toUsdc18(amount6) {
  if (typeof amount6 !== 'bigint') throw new Error('amount6 must be a bigint');
  return amount6 * ARC_USDC_SCALE;
}
