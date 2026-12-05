/**
 * Spine-owned `IPolicySubject` schemas, locked launch thresholds (`jubile-v1`),
 * validators, and hard guard evaluators.
 */

export const POLICY_ACTIONS = Object.freeze([
  'LIST_ITEM',
  'OPEN_ORDER_AS_BUYER',
  'OPEN_ORDER_AS_SELLER',
  'ACCEPT_CARD_RAIL',
  'USE_CARD_RAIL',
  'OPEN_DISPUTE',
  'FILE_APPEAL',
  'AGENT_AUTONOMOUS_BUY',
]);

export const ACCOUNT_STATUSES = Object.freeze([
  'ACTIVE',
  'RESTRICTED',
  'SUSPENDED',
  'PERMANENTLY_BANNED',
]);

export const POLICY_PRODUCTS = Object.freeze([
  'jubile',
  'parte',
  'safemi',
  'tiplyfi',
]);

export const RISK_BANDS = Object.freeze(['A', 'B', 'C', 'D']);
export const PAYMENT_RAILS = Object.freeze(['wallet', 'bank', 'card']);

/**
 * Locked config-driven enforcement thresholds (version `jubile-v1`).
 * Tunable in Spine policy config without contract or app redeploys.
 */
export const JUBILE_POLICY_CONFIG_V1 = Object.freeze({
  version: 'jubile-v1',
  min_settled_orders_for_ban: 20,
  fault_return_window_days: 90,
  fault_return_warn_multiplier: 2,
  fault_return_restrict_multiplier: 3,
  fault_return_ban_rate_bps: 2500,
  cancel_window_days: 30,
  cancel_restrict_rate_bps: 300,
  cancel_ban_rate_bps: 500,
  cb_ban_monthly_count: 2,
  cb_ban_consecutive_months: 3,
  agent_max_risk_band: 'B',
  agent_max_order_usdc_minor: '10000000000', // $10,000 in 6dp
  card_max_order_usdc_minor: '3000000000',   // $3,000 in 6dp
  seller_exposure_k: 3,
  card_exposure_bond_multiplier: 1.5,
  geo_block_buyers: Object.freeze(['EU', 'US', 'CN']),
});

const ACTION_SET = new Set(POLICY_ACTIONS);
const STATUS_SET = new Set(ACCOUNT_STATUSES);
const PRODUCT_SET = new Set(POLICY_PRODUCTS);
const BAND_SET = new Set(RISK_BANDS);
const RAIL_SET = new Set(PAYMENT_RAILS);
const BAND_ORDER = Object.freeze({ A: 0, B: 1, C: 2, D: 3 });
const UINT_STRING_RE = /^\d+$/;
const ISO2_RE = /^[A-Z]{2}$/;

/**
 * Validate a PolicyCheckRequest before policy evaluation.
 * @param {Record<string, any>} req
 */
export function validatePolicyCheckRequest(req) {
  if (!req || typeof req !== 'object') {
    throw new Error('PolicyCheckRequest must be an object');
  }
  if (typeof req.weself_id !== 'string' || !req.weself_id.trim()) {
    throw new Error('PolicyCheckRequest.weself_id is required');
  }
  if (req.actor_type !== 'human' && req.actor_type !== 'agent') {
    throw new Error(`Invalid actor_type: ${req.actor_type}`);
  }
  if (!ACTION_SET.has(req.action)) {
    throw new Error(`Invalid PolicyAction: ${req.action}`);
  }
  if (!PRODUCT_SET.has(req.product)) {
    throw new Error(`Invalid product: ${req.product}`);
  }
  if (req.category_id !== undefined && typeof req.category_id !== 'string') {
    throw new Error('category_id must be a string when provided');
  }
  if (req.risk_band !== undefined && !BAND_SET.has(req.risk_band)) {
    throw new Error(`Invalid risk_band: ${req.risk_band}`);
  }
  if (req.payment_rail !== undefined && !RAIL_SET.has(req.payment_rail)) {
    throw new Error(`Invalid payment_rail: ${req.payment_rail}`);
  }
  if (req.order_amount_usdc_minor !== undefined) {
    if (
      typeof req.order_amount_usdc_minor !== 'string' ||
      !UINT_STRING_RE.test(req.order_amount_usdc_minor)
    ) {
      throw new Error('order_amount_usdc_minor must be a non-negative integer string (6dp)');
    }
  }
  if (req.jurisdiction_origin !== undefined && !ISO2_RE.test(req.jurisdiction_origin)) {
    throw new Error(`Invalid ISO-3166-1 alpha-2 jurisdiction_origin: ${req.jurisdiction_origin}`);
  }
  if (req.jurisdiction_destination !== undefined && !ISO2_RE.test(req.jurisdiction_destination)) {
    throw new Error(
      `Invalid ISO-3166-1 alpha-2 jurisdiction_destination: ${req.jurisdiction_destination}`,
    );
  }
  return req;
}

/**
 * Validate a PolicyVerdict returned by the Spine policy engine.
 * @param {Record<string, any>} verdict
 */
export function validatePolicyVerdict(verdict) {
  if (!verdict || typeof verdict !== 'object') {
    throw new Error('PolicyVerdict must be an object');
  }
  if (typeof verdict.allowed !== 'boolean') {
    throw new Error('PolicyVerdict.allowed must be a boolean');
  }
  if (!STATUS_SET.has(verdict.account_status)) {
    throw new Error(`Invalid account_status: ${verdict.account_status}`);
  }
  if (
    !Array.isArray(verdict.reason_codes) ||
    verdict.reason_codes.some((c) => typeof c !== 'string' || !c.trim())
  ) {
    throw new Error('reason_codes must be an array of non-empty strings');
  }

  for (const field of [
    'effective_order_ceiling_usdc_minor',
    'effective_exposure_cap_usdc_minor',
    'effective_card_exposure_cap_usdc_minor',
  ]) {
    if (typeof verdict[field] !== 'string' || !UINT_STRING_RE.test(verdict[field])) {
      throw new Error(`${field} must be a non-negative integer string (6dp)`);
    }
  }

  const r = verdict.restrictions;
  if (!r || typeof r !== 'object') {
    throw new Error('PolicyVerdict.restrictions is required');
  }
  if (typeof r.card_disabled !== 'boolean' || typeof r.cross_border_disabled !== 'boolean') {
    throw new Error('restrictions.card_disabled and cross_border_disabled must be booleans');
  }
  if (!BAND_SET.has(r.max_risk_band)) {
    throw new Error(`Invalid restrictions.max_risk_band: ${r.max_risk_band}`);
  }
  if (!Number.isInteger(r.bond_multiplier_bps) || r.bond_multiplier_bps < 10000) {
    throw new Error('restrictions.bond_multiplier_bps must be an integer >= 10000');
  }
  if (typeof verdict.policy_config_version !== 'string' || !verdict.policy_config_version.trim()) {
    throw new Error('policy_config_version is required');
  }
  if (typeof verdict.evaluated_at !== 'string' || Number.isNaN(Date.parse(verdict.evaluated_at))) {
    throw new Error('evaluated_at must be a valid ISO-8601 timestamp');
  }
  return verdict;
}

/**
 * Evaluate stateless hard policy invariants (AI agent Band B ceiling, card
 * forbidden at Band D, buyer geo-block) before stateful account checks.
 * @param {Record<string, any>} req
 * @param {typeof JUBILE_POLICY_CONFIG_V1} [config=JUBILE_POLICY_CONFIG_V1]
 * @returns {{ passed: boolean, reason_codes: string[] }}
 */
export function evaluateHardPolicyGuards(req, config = JUBILE_POLICY_CONFIG_V1) {
  validatePolicyCheckRequest(req);
  const reasons = [];

  if (req.actor_type === 'agent' || req.action === 'AGENT_AUTONOMOUS_BUY') {
    if (
      req.risk_band &&
      BAND_ORDER[req.risk_band] > BAND_ORDER[config.agent_max_risk_band]
    ) {
      reasons.push('AI_AGENT_BAND_CAP');
    }
    if (
      req.order_amount_usdc_minor &&
      BigInt(req.order_amount_usdc_minor) > BigInt(config.agent_max_order_usdc_minor)
    ) {
      reasons.push('AI_AGENT_ORDER_CEILING');
    }
  }

  if (
    (req.payment_rail === 'card' ||
      req.action === 'USE_CARD_RAIL' ||
      req.action === 'ACCEPT_CARD_RAIL') &&
    req.risk_band === 'D'
  ) {
    reasons.push('CARD_FORBIDDEN_BAND_D');
  }

  if (
    req.product === 'jubile' &&
    req.jurisdiction_origin &&
    config.geo_block_buyers.includes(req.jurisdiction_origin) &&
    (req.action === 'OPEN_ORDER_AS_BUYER' || req.action === 'USE_CARD_RAIL')
  ) {
    reasons.push('GEO_BLOCKED_BUYER');
  }

  return { passed: reasons.length === 0, reason_codes: reasons };
}
