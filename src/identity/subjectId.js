import {
  bytesToHex,
  hexToBytes,
  keccak256Bytes,
  keccak256Utf8,
  normalizeAddress,
} from '../crypto/keccak256.js';
import { NAMESPACE } from './namespaces.js';

/**
 * Layer 1: a text weself_id -> bytes32, off-chain only.
 *
 * Zero runtime dependencies (works identically in ethers, viem, Node, Vite, Next).
 * The chain never sees the text. It sees only this hash, which is what keeps
 * weself_id off-chain and a GDPR erasure survivable.
 *
 * @param {string} weselfId - the id exactly as stored. No trimming, no case
 *   folding, no hyphen stripping. Byte-for-byte.
 * @param {string} [namespace=NAMESPACE.USER] - subject kind. Use NAMESPACE.GROUP
 *   for Parte groups, NAMESPACE.ORDER for Jubile orders.
 * @returns {`0x${string}`} 32-byte hash
 */
export function weselfIdBytes32(weselfId, namespace = NAMESPACE.USER) {
  if (typeof weselfId !== 'string' || weselfId.length === 0) {
    throw new Error('weselfId must be a non-empty string');
  }
  if (typeof namespace !== 'string' || namespace.length === 0) {
    throw new Error('namespace must be a non-empty string');
  }
  return keccak256Utf8(namespace + weselfId);
}

/**
 * Layer 2: (weselfIdBytes32, owner) -> subjectId.
 *
 * Must match the factory exactly: keccak256(abi.encode(bytes32, address)).
 * abi.encode, never encodePacked -- 64 bytes: 32-byte hash followed by 12 zero
 * bytes and the 20-byte owner address. Asserted against a live-chain vector.
 *
 * @param {`0x${string}`} weselfIdB32 - output of weselfIdBytes32
 * @param {`0x${string}`} owner - the SCA/wallet address that will own the vault
 * @returns {`0x${string}`} the subjectId
 */
export function idFor(weselfIdB32, owner) {
  if (typeof weselfIdB32 !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(weselfIdB32)) {
    throw new Error(`weselfIdB32 must be a 32-byte hex string: ${weselfIdB32}`);
  }
  const normalizedOwner = normalizeAddress(owner);
  const encoded = new Uint8Array(64);
  encoded.set(hexToBytes(weselfIdB32), 0);
  // Bytes 32..43 remain 0x00 (left-padded 20-byte address per Solidity abi.encode)
  encoded.set(hexToBytes(normalizedOwner), 44);
  return bytesToHex(keccak256Bytes(encoded));
}

/**
 * Convenience composition: text weself_id + owner -> subjectId.
 * @param {string} weselfId
 * @param {`0x${string}`} owner
 * @param {string} [namespace=NAMESPACE.USER]
 * @returns {`0x${string}`}
 */
export function subjectId(weselfId, owner, namespace = NAMESPACE.USER) {
  return idFor(weselfIdBytes32(weselfId, namespace), owner);
}
