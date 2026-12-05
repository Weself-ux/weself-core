import { parseMoney } from '../money/money.js';

/**
 * Redistribution rights for a provider's quote data.
 * Binding architecture rule: read every provider's ToS before writing its adapter
 * and tag redistributable from day one (applied to both responses and storage).
 * @readonly
 * @enum {string}
 */
export const REDISTRIBUTABLE = Object.freeze({
  NONE: 'none',             // End-user transacting only; NEVER expose to third-party agents or store for resale
  ATTRIBUTED: 'attributed', // Exposable to third-party agents with provider attribution
  CACHED: 'cached',         // Exposable & cacheable up to cache_ttl_seconds
});

/**
 * Caller class — MUST be bound to the caller's credential, never self-declared
 * in the request body.
 * @readonly
 * @enum {string}
 */
export const CALLER_CLASS = Object.freeze({
  END_USER: 'end_user',
  THIRD_PARTY_AGENT: 'third_party_agent',
  INTERNAL: 'internal',
});

/**
 * @typedef {Object} CorridorQuote
 * @property {string} provider - Canonical provider slug (e.g. "yellow_card")
 * @property {string} rate - Quoted FX rate as decimal string
 * @property {number} fx_spread_bps - Itemised FX spread vs mid-market (bps); NEVER bundled with provider_fee_usd
 * @property {string} provider_fee_usd - Itemised explicit provider fee in USD decimal string
 * @property {string} all_in_cost_usd - Total all-in cost (spread + provider fee) in USD decimal string
 * @property {string} recipient_receives - Destination currency amount as decimal string
 * @property {string} destination_currency - ISO-4217 destination code (e.g. "NGN", "PHP")
 * @property {string} settlement - Estimated settlement window (e.g. "minutes", "1-2 hours")
 * @property {'high'|'medium'|'low'} confidence
 * @property {number} quote_expires_in_s - Positive integer seconds until quote expiry
 * @property {'none'|'attributed'|'cached'} redistributable - Contractual data redistribution policy
 * @property {number} [cache_ttl_seconds] - Required non-negative integer when redistributable === 'cached'
 * @property {boolean} [is_mock] - True if served by a testnet mock adapter (must be disclosed)
 */

/**
 * @typedef {Object} PayoutAdapter
 * @property {string} provider
 * @property {'none'|'attributed'|'cached'} redistributable
 * @property {number} [cacheTtlSeconds]
 * @property {(req: { from: string, to: string, amount: string, rail: string, destination_country: string }) => Promise<CorridorQuote>} quote
 * @property {(req: { quote_id: string, payout_id: string, destination: Record<string, unknown> }) => Promise<{ payout_id: string, status: string, external_ref: string }>} execute
 * @property {(payout_id: string) => Promise<{ payout_id: string, status: string, receipt?: string }>} status
 */

const VALID_REDIST = new Set(Object.values(REDISTRIBUTABLE));
const VALID_CONFIDENCE = new Set(['high', 'medium', 'low']);

/**
 * Validate a corridor quote against binding Weself itemisation and
 * redistribution rules. Throws an Error describing the first violation.
 * @param {CorridorQuote} q
 * @returns {CorridorQuote}
 */
export function validatePayoutQuote(q) {
  if (!q || typeof q !== 'object') throw new Error('Quote must be an object');
  if (typeof q.provider !== 'string' || !q.provider.trim()) {
    throw new Error('Quote.provider must be a non-empty string');
  }
  if (typeof q.rate !== 'string' || !/^\d+(\.\d+)?$/.test(q.rate)) {
    throw new Error('Quote.rate must be a non-negative decimal string');
  }
  if (!Number.isInteger(q.fx_spread_bps) || q.fx_spread_bps < 0) {
    throw new Error('Quote.fx_spread_bps must be a non-negative integer (itemisation is binding)');
  }
  // Enforce separate itemised USD amounts (never bundled, parsed via integer money)
  parseMoney(q.provider_fee_usd, 'USDC');
  parseMoney(q.all_in_cost_usd, 'USDC');

  if (typeof q.recipient_receives !== 'string' || !/^\d+(\.\d+)?$/.test(q.recipient_receives)) {
    throw new Error('Quote.recipient_receives must be a non-negative decimal string');
  }
  if (typeof q.destination_currency !== 'string' || !/^[A-Z]{3,6}$/.test(q.destination_currency)) {
    throw new Error('Quote.destination_currency must be an uppercase currency code');
  }
  if (typeof q.settlement !== 'string' || !q.settlement.trim()) {
    throw new Error('Quote.settlement must be a non-empty string');
  }
  if (!VALID_CONFIDENCE.has(q.confidence)) {
    throw new Error(`Invalid Quote.confidence: ${q.confidence}`);
  }
  if (!Number.isInteger(q.quote_expires_in_s) || q.quote_expires_in_s <= 0) {
    throw new Error('Quote.quote_expires_in_s must be a positive integer');
  }
  if (!VALID_REDIST.has(q.redistributable)) {
    throw new Error(`Invalid Quote.redistributable: ${q.redistributable}`);
  }
  if (q.redistributable === REDISTRIBUTABLE.CACHED) {
    if (!Number.isInteger(q.cache_ttl_seconds) || q.cache_ttl_seconds < 0) {
      throw new Error('Quote.cache_ttl_seconds must be a non-negative integer when redistributable="cached"');
    }
  }
  return q;
}

/**
 * Filter quotes according to caller class and provider redistribution rights.
 * Third-party agents never receive `redistributable: "none"` quotes; end users
 * transacting and internal callers receive full comparison.
 * @param {CorridorQuote[]} quotes
 * @param {'end_user'|'third_party_agent'|'internal'} callerClass
 * @returns {{ quotes: CorridorQuote[], excluded_provider_count: number, partial_coverage: boolean }}
 */
export function filterQuotesForCaller(quotes, callerClass) {
  if (!Object.values(CALLER_CLASS).includes(callerClass)) {
    throw new Error(`Invalid callerClass: ${callerClass}`);
  }
  const validated = quotes.map(validatePayoutQuote);

  if (callerClass !== CALLER_CLASS.THIRD_PARTY_AGENT) {
    return {
      quotes: validated,
      excluded_provider_count: 0,
      partial_coverage: false,
    };
  }

  const allowed = [];
  let excluded = 0;
  for (const q of validated) {
    if (q.redistributable === REDISTRIBUTABLE.NONE) {
      excluded++;
    } else {
      allowed.push(q);
    }
  }

  return {
    quotes: allowed,
    excluded_provider_count: excluded,
    partial_coverage: excluded > 0,
  };
}

/**
 * Deterministically rank quotes by lowest all-in cost using 6dp bigint math
 * (zero floats). Ties break by lower fx_spread_bps, then provider name asc.
 * @param {CorridorQuote[]} quotes
 * @returns {CorridorQuote[]}
 */
export function rankQuotes(quotes) {
  const validated = quotes.map(validatePayoutQuote);
  return [...validated].sort((a, b) => {
    const costA = parseMoney(a.all_in_cost_usd, 'USDC').amount;
    const costB = parseMoney(b.all_in_cost_usd, 'USDC').amount;
    if (costA < costB) return -1;
    if (costA > costB) return 1;
    if (a.fx_spread_bps !== b.fx_spread_bps) return a.fx_spread_bps - b.fx_spread_bps;
    return a.provider.localeCompare(b.provider);
  });
}
