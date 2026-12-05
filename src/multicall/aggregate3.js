import {
  bytesToHex,
  hexToBytes,
  normalizeAddress,
} from '../crypto/keccak256.js';
import { ARC_TESTNET_ADDRESSES } from '../addresses/arcTestnet.js';

export const MULTICALL3_FROM_ADDRESS = ARC_TESTNET_ADDRESSES.arc.multicall3From;
export const AGGREGATE3_SELECTOR = '0x82ad56cb'; // keccak256("aggregate3((address,bool,bytes)[])")[0..4]

function encodeUint256Word(n) {
  const big = BigInt(n);
  if (big < 0n) throw new Error(`Negative uint256: ${n}`);
  const hex = big.toString(16).padStart(64, '0');
  return hexToBytes('0x' + hex);
}

function encodeAddressWord(addr) {
  const word = new Uint8Array(32);
  word.set(hexToBytes(normalizeAddress(addr)), 12);
  return word;
}

function encodeBoolWord(flag) {
  const word = new Uint8Array(32);
  word[31] = flag ? 1 : 0;
  return word;
}

function concatBytes(chunks) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Validate and normalize Call3 structs for Multicall3From.aggregate3.
 * Note: Multicall3From omits aggregate3Value — only non-payable calls are supported.
 * @param {Array<{ target: string, allowFailure?: boolean, callData: string }>} calls
 */
export function buildAggregate3Calls(calls) {
  if (!Array.isArray(calls) || calls.length === 0) {
    throw new Error('aggregate3 requires a non-empty array of calls');
  }
  return calls.map((c, idx) => {
    if (!c || typeof c !== 'object') {
      throw new Error(`Call at index ${idx} must be an object`);
    }
    const target = normalizeAddress(c.target);
    const allowFailure = c.allowFailure === undefined ? false : Boolean(c.allowFailure);
    if (
      typeof c.callData !== 'string' ||
      !/^0x[0-9a-fA-F]*$/.test(c.callData) ||
      c.callData.length % 2 !== 0
    ) {
      throw new Error(`Invalid callData hex at index ${idx}`);
    }
    return { target, allowFailure, callData: c.callData.toLowerCase() };
  });
}

/**
 * Pure zero-dependency ABI encoder for Multicall3From.aggregate3((address,bool,bytes)[]).
 * @param {Array<{ target: string, allowFailure?: boolean, callData: string }>} calls
 * @returns {`0x${string}`}
 */
export function encodeAggregate3(calls) {
  const normalized = buildAggregate3Calls(calls);

  // Encode each dynamic Call3 tuple:
  //   [0..32)   target (address)
  //   [32..64)  allowFailure (bool)
  //   [64..96)  offset to callData bytes = 96 (0x60)
  //   [96..128) callData byte length
  //   [128..)   callData right-padded to 32-byte boundary
  const encodedTuples = normalized.map((c) => {
    const dataBytes = hexToBytes(c.callData);
    const paddedLen = Math.ceil(dataBytes.length / 32) * 32;
    const paddedData = new Uint8Array(paddedLen);
    paddedData.set(dataBytes, 0);

    return concatBytes([
      encodeAddressWord(c.target),
      encodeBoolWord(c.allowFailure),
      encodeUint256Word(96),
      encodeUint256Word(dataBytes.length),
      paddedData,
    ]);
  });

  // Dynamic array offsets relative to start of array head (immediately after length word)
  const headSize = normalized.length * 32;
  const heads = [];
  let cursor = headSize;
  for (const tup of encodedTuples) {
    heads.push(encodeUint256Word(cursor));
    cursor += tup.length;
  }

  const payload = concatBytes([
    hexToBytes(AGGREGATE3_SELECTOR),
    encodeUint256Word(32), // offset to dynamic Call3[] argument
    encodeUint256Word(normalized.length),
    ...heads,
    ...encodedTuples,
  ]);

  return bytesToHex(payload);
}

/**
 * Build a ready-to-submit Multicall3From batch object for Circle UCW
 * `contractExecution` or direct EIP-1193 transactions.
 *
 * @param {Array<{ target: string, allowFailure?: boolean, callData: string }>|{ calls: Array<{ target: string, allowFailure?: boolean, callData: string }>, multicallAddress?: string }} input
 * @param {string} [multicallAddress=MULTICALL3_FROM_ADDRESS]
 * @returns {{ contractAddress: `0x${string}`, callData: `0x${string}`, calls: Array<{ target: `0x${string}`, allowFailure: boolean, callData: string }>, tuples: Array<[string, boolean, string]> }}
 */
export function buildAggregate3(input, multicallAddress = MULTICALL3_FROM_ADDRESS) {
  const isArray = Array.isArray(input);
  const rawCalls = isArray ? input : input?.calls;
  const targetMulticall = normalizeAddress(
    isArray ? multicallAddress : input?.multicallAddress || multicallAddress,
  );
  const calls = buildAggregate3Calls(rawCalls);
  const callData = encodeAggregate3(calls);
  const tuples = calls.map((c) => [c.target, c.allowFailure, c.callData]);
  return {
    contractAddress: targetMulticall,
    callData,
    calls,
    tuples,
  };
}
