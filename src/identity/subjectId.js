import { keccak256, toBytes, encodeAbiParameters } from 'viem';
import { NAMESPACE } from './namespaces.js';

/**
 * Layer 1: a text weself_id -> bytes32, off-chain only.
 *
 * The chain never sees the text. It sees only this hash, which is what keeps
 * weself_id off-chain and a GDPR erasure survivable: there is no preimage stored
 * anywhere on chain to erase.
 *
 * Hashing (rather than left-padding raw bytes) is not a preference. A UUID's text
 * form is 36 bytes and does not fit in 32 -- padding would force truncation, the
 * exact silent-collision failure this function exists to prevent. Hashing also
 * removes enumeration: sequential integer ids would let an attacker count their
 * way to every user's deterministic vault address.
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
  return keccak256(toBytes(namespace + weselfId));
}

/**
 * Layer 2: (weselfIdBytes32, owner) -> subjectId.
 *
 * This is the value the vault factory's bind() and predictVault() take, and the
 * value that goes in a Rule's subjectId field -- NOT the layer-1 hash. Getting
 * this wrong routes funds to an address nobody controls, with no on-chain error.
 *
 * Must match the factory exactly: keccak256(abi.encode(bytes32, address)).
 * abi.encode, never encodePacked -- 64 bytes, the hash then the left-padded
 * address. Asserted against a live-chain vector in the test file.
 *
 * @param {`0x${string}`} weselfIdB32 - output of weselfIdBytes32
 * @param {`0x${string}`} owner - the SCA/wallet address that will own the vault
 * @returns {`0x${string}`} the subjectId
 */
export function idFor(weselfIdB32, owner) {
  return keccak256(
    encodeAbiParameters(
      [{ type: 'bytes32' }, { type: 'address' }],
      [weselfIdB32, owner],
    ),
  );
}
