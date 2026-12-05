/**
 * Spine-owned `IReputationSource` envelope constants and validators.
 * Reconciles Tiplyfi's live 7-event producer with Jubile's symmetric buyer/seller,
 * category-scoped, decay-weighted reputation requirements.
 */

export const REPUTATION_SCHEMA_VERSION = '1.0';

export const REPUTATION_SOURCES = Object.freeze([
  'tiplyfi',
  'parte',
  'safemi',
  'jubile',
]);

export const SUBJECT_TYPES = Object.freeze([
  'weself_id',
  'username',
  'wallet',
]);

export const REPUTATION_ROLES = Object.freeze([
  'buyer',
  'seller',
  'creator',
  'supporter',
  'member',
  'saver',
]);

export const TIPLYFI_EVENTS = Object.freeze({
  ACCOUNT_CREATED: 'account_created',
  TIP_RECEIVED: 'tip_received',
  TIP_SENT: 'tip_sent',
  PLATFORM_SUPPORTED: 'platform_supported',
  REPORT_FILED: 'report_filed',
  PAGE_UNDER_REVIEW: 'page_under_review',
  ESCROW_CLAIMED: 'escrow_claimed',
});

export const JUBILE_EVENTS = Object.freeze({
  SETTLED_ORDER: 'settled_order',
  DISPUTE_LOST: 'dispute_lost',
  DISPUTE_FRIVOLOUS: 'dispute_frivolous',
  CHARGEBACK: 'chargeback',
  POLICY_STRIKE: 'policy_strike',
  MODERATION_STRIKE: 'moderation_strike',
  CANCELLATION: 'cancellation',
  FAULT_RETURN: 'fault_return',
  STRIKE_REVERSED: 'strike_reversed',
});

const SOURCE_SET = new Set(REPUTATION_SOURCES);
const SUBJECT_TYPE_SET = new Set(SUBJECT_TYPES);
const ROLE_SET = new Set(REPUTATION_ROLES);
const INTEGER_STRING_RE = /^-?\d+$/;

/**
 * Canonical cross-product reputation idempotency key:
 * UNIQUE (source, event_type, subject_id, ref)
 * @param {{ source: string, event_type: string, subject_id: string, ref: string }} ev
 * @returns {string}
 */
export function reputationIdempotencyKey(ev) {
  return `${ev.source}:${ev.event_type}:${ev.subject_id}:${ev.ref}`;
}

/**
 * Validate a single ReputationEventEnvelope against v1.0 schema rules.
 * Throws on any schema or cross-app invariant violation.
 * @param {Record<string, any>} ev
 */
export function validateReputationEvent(ev) {
  if (!ev || typeof ev !== 'object') {
    throw new Error('ReputationEventEnvelope must be an object');
  }
  if (!Number.isInteger(ev.id) || ev.id < 0) {
    throw new Error('ReputationEventEnvelope.id must be a non-negative integer');
  }
  if (ev.schema_version !== REPUTATION_SCHEMA_VERSION) {
    throw new Error(`Unsupported schema_version: ${ev.schema_version}`);
  }
  if (!SOURCE_SET.has(ev.source)) {
    throw new Error(`Invalid reputation source: ${ev.source}`);
  }
  if (typeof ev.event_type !== 'string' || !ev.event_type.trim()) {
    throw new Error('event_type must be a non-empty string');
  }
  if (!SUBJECT_TYPE_SET.has(ev.subject_type)) {
    throw new Error(`Invalid subject_type: ${ev.subject_type}`);
  }
  if (typeof ev.subject_id !== 'string' || !ev.subject_id.trim()) {
    throw new Error('subject_id must be a non-empty string');
  }

  // weself_id is nullable ONLY for pre-backfill Tiplyfi rows
  if (ev.source !== 'tiplyfi') {
    if (typeof ev.weself_id !== 'string' || !ev.weself_id.trim()) {
      throw new Error(`weself_id is mandatory for source="${ev.source}"`);
    }
  } else if (ev.weself_id !== null && (typeof ev.weself_id !== 'string' || !ev.weself_id.trim())) {
    throw new Error('weself_id must be a non-empty string or null');
  }

  // Jubile MUST emit subject_type = "weself_id" and subject_id === weself_id
  if (ev.source === 'jubile') {
    if (ev.subject_type !== 'weself_id' || ev.subject_id !== ev.weself_id) {
      throw new Error('Jubile events must set subject_type="weself_id" and subject_id=weself_id');
    }
    if (ev.role !== 'buyer' && ev.role !== 'seller') {
      throw new Error('Jubile events must declare role="buyer" or role="seller"');
    }
  } else if (ev.role !== null && !ROLE_SET.has(ev.role)) {
    throw new Error(`Invalid role: ${ev.role}`);
  }

  if (ev.category_id !== null && typeof ev.category_id !== 'string') {
    throw new Error('category_id must be a string or null');
  }
  if (ev.counterparty_weself_id !== null && typeof ev.counterparty_weself_id !== 'string') {
    throw new Error('counterparty_weself_id must be a string or null');
  }
  if (ev.counterparty !== null && typeof ev.counterparty !== 'string') {
    throw new Error('counterparty must be a string or null');
  }

  if (ev.amount_usdc_minor !== null) {
    if (typeof ev.amount_usdc_minor !== 'string' || !INTEGER_STRING_RE.test(ev.amount_usdc_minor)) {
      throw new Error('amount_usdc_minor must be a stringified integer (6dp) or null');
    }
  }

  if (typeof ev.ref !== 'string' || !ev.ref.trim()) {
    throw new Error('ref must be a non-empty string');
  }
  if (typeof ev.occurred_at !== 'string' || Number.isNaN(Date.parse(ev.occurred_at))) {
    throw new Error(`occurred_at must be a valid ISO-8601 timestamp: ${ev.occurred_at}`);
  }

  if (ev.meta !== undefined) {
    if (!ev.meta || typeof ev.meta !== 'object' || Array.isArray(ev.meta)) {
      throw new Error('meta must be a plain key/value object');
    }
    for (const [k, v] of Object.entries(ev.meta)) {
      const t = typeof v;
      if (v !== null && t !== 'string' && t !== 'number' && t !== 'boolean') {
        throw new Error(`meta["${k}"] must be string | number | boolean | null`);
      }
    }
  }

  return ev;
}

/**
 * Validate a pull-export batch response from `GET /api/reputation/export`.
 * @param {Record<string, any>} resp
 */
export function validateReputationExportResponse(resp) {
  if (!resp || typeof resp !== 'object') {
    throw new Error('ReputationExportResponse must be an object');
  }
  if (resp.schema_version !== REPUTATION_SCHEMA_VERSION) {
    throw new Error(`Unsupported schema_version: ${resp.schema_version}`);
  }
  if (!SOURCE_SET.has(resp.source)) {
    throw new Error(`Invalid export source: ${resp.source}`);
  }
  if (!Array.isArray(resp.events)) {
    throw new Error('events must be an array');
  }
  if (resp.count !== resp.events.length) {
    throw new Error(`count mismatch: count=${resp.count} vs events.length=${resp.events.length}`);
  }
  for (const ev of resp.events) {
    validateReputationEvent(ev);
    if (ev.source !== resp.source) {
      throw new Error(`Event source "${ev.source}" does not match export source "${resp.source}"`);
    }
  }
  return resp;
}

/**
 * Validate an acknowledgement payload for `POST /api/reputation/export`.
 * @param {Record<string, any>} req
 */
export function validateReputationAckRequest(req) {
  if (!req || typeof req !== 'object' || !Array.isArray(req.ids) || req.ids.length === 0) {
    throw new Error('ReputationAckRequest.ids must be a non-empty array of integers');
  }
  if (req.ids.length > 2000) {
    throw new Error('ReputationAckRequest.ids cannot exceed 2000 items');
  }
  for (const id of req.ids) {
    if (!Number.isInteger(id) || id < 0) {
      throw new Error(`Invalid ack id: ${id}`);
    }
  }
  return req;
}
