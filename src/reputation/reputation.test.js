import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  JUBILE_EVENTS,
  REPUTATION_SCHEMA_VERSION,
  TIPLYFI_EVENTS,
  reputationIdempotencyKey,
  validateReputationAckRequest,
  validateReputationEvent,
  validateReputationExportResponse,
} from './index.js';

const UUID_BUYER = '00000000-0000-0000-0000-000000000001';
const UUID_SELLER = '00000000-0000-0000-0000-000000000002';

test('validates backward-compatible pre-backfill Tiplyfi events (nullable weself_id)', () => {
  const ev = {
    id: 1,
    schema_version: REPUTATION_SCHEMA_VERSION,
    source: 'tiplyfi',
    event_type: TIPLYFI_EVENTS.TIP_RECEIVED,
    subject_type: 'username',
    subject_id: 'creator_handle',
    weself_id: null,
    role: 'creator',
    category_id: null,
    counterparty_weself_id: null,
    counterparty: '0x40c7329c3b39ebece3e0883daf0dd1eab6f504b7',
    amount_usdc_minor: '940000',
    ref: '0x69b0728032ea9d30f739731be6288cee11c219cc54bd831b513b84804b9f55e6:0',
    occurred_at: '2026-08-21T06:00:00Z',
  };
  assert.equal(validateReputationEvent(ev).id, 1);
  assert.equal(
    reputationIdempotencyKey(ev),
    'tiplyfi:tip_received:creator_handle:0x69b0728032ea9d30f739731be6288cee11c219cc54bd831b513b84804b9f55e6:0',
  );
});

test('validates Jubile symmetric buyer/seller events and rejects missing weself_id or float amounts', () => {
  const jubileEv = {
    id: 42,
    schema_version: '1.0',
    source: 'jubile',
    event_type: JUBILE_EVENTS.SETTLED_ORDER,
    subject_type: 'weself_id',
    subject_id: UUID_SELLER,
    weself_id: UUID_SELLER,
    role: 'seller',
    category_id: 'digital/commissions',
    counterparty_weself_id: UUID_BUYER,
    counterparty: UUID_BUYER,
    amount_usdc_minor: '176800000',
    ref: 'order-0001',
    occurred_at: '2026-12-04T20:00:00Z',
    meta: { band: 'B', split_pct: 50 },
  };
  assert.equal(validateReputationEvent(jubileEv).source, 'jubile');

  // Null weself_id rejected for Jubile/Parte/Safemi
  assert.throws(() => validateReputationEvent({ ...jubileEv, weself_id: null }));
  // Non-weself_id subject_type rejected for Jubile
  assert.throws(() => validateReputationEvent({ ...jubileEv, subject_type: 'username' }));
  // Float string amount rejected
  assert.throws(() => validateReputationEvent({ ...jubileEv, amount_usdc_minor: '176.80' }));

  const exportResp = {
    schema_version: '1.0',
    source: 'jubile',
    events: [jubileEv],
    count: 1,
  };
  assert.equal(validateReputationExportResponse(exportResp).count, 1);
  assert.throws(() => validateReputationExportResponse({ ...exportResp, count: 2 }));
});

test('validateReputationAckRequest enforces non-empty integer ID list <= 2000', () => {
  assert.deepEqual(validateReputationAckRequest({ ids: [1, 2, 3] }).ids, [1, 2, 3]);
  assert.throws(() => validateReputationAckRequest({ ids: [] }));
  assert.throws(() => validateReputationAckRequest({ ids: [-1] }));
  assert.throws(() => validateReputationAckRequest({ ids: ['1'] }));
});
