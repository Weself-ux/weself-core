import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  JUBILE_POLICY_CONFIG_V1,
  evaluateHardPolicyGuards,
  validatePolicyCheckRequest,
  validatePolicyVerdict,
} from './index.js';

const BASE_REQ = {
  weself_id: '00000000-0000-0000-0000-000000000001',
  actor_type: 'human',
  action: 'OPEN_ORDER_AS_BUYER',
  product: 'jubile',
  category_id: 'digital/commissions',
  risk_band: 'B',
  payment_rail: 'wallet',
  order_amount_usdc_minor: '500000000',
  jurisdiction_origin: 'NG',
};

test('validatePolicyCheckRequest accepts valid requests and rejects invalid enums/amounts', () => {
  assert.equal(validatePolicyCheckRequest(BASE_REQ).product, 'jubile');
  assert.throws(() => validatePolicyCheckRequest({ ...BASE_REQ, action: 'UNKNOWN' }));
  assert.throws(() => validatePolicyCheckRequest({ ...BASE_REQ, risk_band: 'E' }));
  assert.throws(() => validatePolicyCheckRequest({ ...BASE_REQ, order_amount_usdc_minor: '500.00' }));
  assert.throws(() => validatePolicyCheckRequest({ ...BASE_REQ, jurisdiction_origin: 'NGA' }));
});

test('validatePolicyVerdict enforces required fields and minor-unit integer strings', () => {
  const verdict = {
    allowed: true,
    account_status: 'ACTIVE',
    reason_codes: [],
    effective_order_ceiling_usdc_minor: '10000000000',
    effective_exposure_cap_usdc_minor: '15000000000',
    effective_card_exposure_cap_usdc_minor: '3000000000',
    restrictions: {
      card_disabled: false,
      cross_border_disabled: false,
      max_risk_band: 'B',
      bond_multiplier_bps: 10000,
    },
    policy_config_version: JUBILE_POLICY_CONFIG_V1.version,
    evaluated_at: '2026-12-05T08:00:00Z',
  };
  assert.equal(validatePolicyVerdict(verdict).allowed, true);
  assert.throws(() =>
    validatePolicyVerdict({
      ...verdict,
      restrictions: { ...verdict.restrictions, bond_multiplier_bps: 9000 },
    }),
  );
});

test('evaluateHardPolicyGuards enforces AI agent Band B cap, Band D card block, and buyer geo-block', () => {
  assert.deepEqual(evaluateHardPolicyGuards(BASE_REQ), { passed: true, reason_codes: [] });

  const agentBandC = evaluateHardPolicyGuards({
    ...BASE_REQ,
    actor_type: 'agent',
    action: 'AGENT_AUTONOMOUS_BUY',
    risk_band: 'C',
    order_amount_usdc_minor: '15000000000',
  });
  assert.equal(agentBandC.passed, false);
  assert.deepEqual(agentBandC.reason_codes, ['AI_AGENT_BAND_CAP', 'AI_AGENT_ORDER_CEILING']);

  const cardBandD = evaluateHardPolicyGuards({
    ...BASE_REQ,
    risk_band: 'D',
    payment_rail: 'card',
    action: 'USE_CARD_RAIL',
  });
  assert.equal(cardBandD.passed, false);
  assert.ok(cardBandD.reason_codes.includes('CARD_FORBIDDEN_BAND_D'));

  const geoBlocked = evaluateHardPolicyGuards({
    ...BASE_REQ,
    jurisdiction_origin: 'CN',
  });
  assert.equal(geoBlocked.passed, false);
  assert.deepEqual(geoBlocked.reason_codes, ['GEO_BLOCKED_BUYER']);
});
