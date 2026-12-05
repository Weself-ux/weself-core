import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CALLER_CLASS,
  REDISTRIBUTABLE,
  filterQuotesForCaller,
  rankQuotes,
  validatePayoutQuote,
} from './index.js';

const QUOTE_A = {
  provider: 'provider_a',
  rate: '58.10',
  fx_spread_bps: 55,
  provider_fee_usd: '1.50',
  all_in_cost_usd: '4.24',
  recipient_receives: '29050.00',
  destination_currency: 'PHP',
  settlement: 'minutes',
  confidence: 'high',
  quote_expires_in_s: 45,
  redistributable: REDISTRIBUTABLE.NONE,
};

const QUOTE_B = {
  provider: 'provider_b',
  rate: '57.80',
  fx_spread_bps: 106,
  provider_fee_usd: '0.00',
  all_in_cost_usd: '5.31',
  recipient_receives: '28900.00',
  destination_currency: 'PHP',
  settlement: '1-2 hours',
  confidence: 'high',
  quote_expires_in_s: 60,
  redistributable: REDISTRIBUTABLE.CACHED,
  cache_ttl_seconds: 60,
};

test('validatePayoutQuote enforces itemised spread/fee and redistributable enum', () => {
  assert.equal(validatePayoutQuote(QUOTE_A).provider, 'provider_a');
  assert.equal(validatePayoutQuote(QUOTE_B).provider, 'provider_b');

  // Missing fx_spread_bps fails itemisation rule
  assert.throws(() => validatePayoutQuote({ ...QUOTE_A, fx_spread_bps: undefined }));
  // Invalid redistributable fails
  assert.throws(() => validatePayoutQuote({ ...QUOTE_A, redistributable: 'public' }));
  // cached without cache_ttl_seconds fails
  assert.throws(() => validatePayoutQuote({ ...QUOTE_B, cache_ttl_seconds: undefined }));
});

test('filterQuotesForCaller excludes non-redistributable quotes for third-party agents only', () => {
  const agentView = filterQuotesForCaller([QUOTE_A, QUOTE_B], CALLER_CLASS.THIRD_PARTY_AGENT);
  assert.equal(agentView.quotes.length, 1);
  assert.equal(agentView.quotes[0].provider, 'provider_b');
  assert.equal(agentView.excluded_provider_count, 1);
  assert.equal(agentView.partial_coverage, true);

  const userView = filterQuotesForCaller([QUOTE_A, QUOTE_B], CALLER_CLASS.END_USER);
  assert.equal(userView.quotes.length, 2);
  assert.equal(userView.excluded_provider_count, 0);
  assert.equal(userView.partial_coverage, false);
});

test('rankQuotes ranks by lowest all-in cost using exact integer math', () => {
  const ranked = rankQuotes([QUOTE_B, QUOTE_A]);
  assert.deepEqual(
    ranked.map((q) => q.provider),
    ['provider_a', 'provider_b'],
  );
});
