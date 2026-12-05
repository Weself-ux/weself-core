/**
 * Zero-dependency Keccak-256 (Ethereum / Solidity SHA3-256, 0x01 pad) and
 * EIP-55 address checksum utilities. Plain ESM JavaScript; works identically
 * under Node, Vite, Next, ethers, and viem environments with zero runtime deps.
 */

const MASK64 = (1n << 64n) - 1n;

const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

// Rotation offsets indexed by x + 5 * y
const RHO = [
  0n, 1n, 62n, 28n, 27n,
  36n, 44n, 6n, 55n, 20n,
  3n, 10n, 43n, 25n, 39n,
  41n, 45n, 15n, 21n, 8n,
  18n, 2n, 61n, 56n, 14n,
];

function rotl64(x, n) {
  if (n === 0n) return x;
  return ((x << n) | (x >> (64n - n))) & MASK64;
}

function keccakF1600(state) {
  const C = new Array(5);
  const D = new Array(5);
  const B = new Array(25);

  for (let round = 0; round < 24; round++) {
    // Theta
    for (let x = 0; x < 5; x++) {
      C[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    for (let x = 0; x < 5; x++) {
      D[x] = C[(x + 4) % 5] ^ rotl64(C[(x + 1) % 5], 1n);
    }
    for (let i = 0; i < 25; i++) {
      state[i] ^= D[i % 5];
    }

    // Rho and Pi
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const idx = x + 5 * y;
        const newX = y;
        const newY = (2 * x + 3 * y) % 5;
        B[newX + 5 * newY] = rotl64(state[idx], RHO[idx]);
      }
    }

    // Chi
    for (let y = 0; y < 5; y++) {
      const row = 5 * y;
      for (let x = 0; x < 5; x++) {
        state[row + x] = B[row + x] ^ ((~B[row + ((x + 1) % 5)] & MASK64) & B[row + ((x + 2) % 5)]);
      }
    }

    // Iota
    state[0] ^= RC[round];
  }
}

/**
 * Convert bytes to lowercase 0x-prefixed hex.
 * @param {Uint8Array} bytes
 * @returns {`0x${string}`}
 */
export function bytesToHex(bytes) {
  let out = '0x';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return /** @type {`0x${string}`} */ (out);
}

/**
 * Parse a 0x-prefixed even-length hex string into Uint8Array.
 * @param {string} hex
 * @returns {Uint8Array}
 */
export function hexToBytes(hex) {
  if (typeof hex !== 'string' || !/^0x[0-9a-fA-F]*$/.test(hex) || hex.length % 2 !== 0) {
    throw new Error(`Invalid hex string: ${hex}`);
  }
  const len = (hex.length - 2) / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(2 + i * 2, 4 + i * 2), 16);
  }
  return out;
}

/**
 * Compute raw 32-byte Keccak-256 digest of a Uint8Array.
 * @param {Uint8Array} input
 * @returns {Uint8Array}
 */
export function keccak256Bytes(input) {
  const RATE = 136; // 1088 bits
  const state = new Array(25).fill(0n);

  const fullBlocks = Math.floor(input.length / RATE);
  for (let b = 0; b < fullBlocks; b++) {
    const base = b * RATE;
    for (let lane = 0; lane < 17; lane++) {
      const off = base + lane * 8;
      let v = 0n;
      for (let k = 0; k < 8; k++) {
        v |= BigInt(input[off + k]) << BigInt(k * 8);
      }
      state[lane] ^= v;
    }
    keccakF1600(state);
  }

  // Final padded block (Keccak 0x01 ... 0x80)
  const rem = input.length - fullBlocks * RATE;
  const block = new Uint8Array(RATE);
  block.set(input.subarray(fullBlocks * RATE));
  block[rem] ^= 0x01;
  block[RATE - 1] ^= 0x80;

  for (let lane = 0; lane < 17; lane++) {
    const off = lane * 8;
    let v = 0n;
    for (let k = 0; k < 8; k++) {
      v |= BigInt(block[off + k]) << BigInt(k * 8);
    }
    state[lane] ^= v;
  }
  keccakF1600(state);

  const digest = new Uint8Array(32);
  for (let lane = 0; lane < 4; lane++) {
    const v = state[lane];
    for (let k = 0; k < 8; k++) {
      digest[lane * 8 + k] = Number((v >> BigInt(k * 8)) & 0xffn);
    }
  }
  return digest;
}

/**
 * Compute 0x-prefixed Keccak-256 hex digest of bytes or 0x hex string.
 * @param {Uint8Array|string} input
 * @returns {`0x${string}`}
 */
export function keccak256Hex(input) {
  const bytes = input instanceof Uint8Array ? input : hexToBytes(input);
  return bytesToHex(keccak256Bytes(bytes));
}

const utf8Encoder = new TextEncoder();

/**
 * Compute 0x-prefixed Keccak-256 hex digest of a UTF-8 string.
 * @param {string} str
 * @returns {`0x${string}`}
 */
export function keccak256Utf8(str) {
  if (typeof str !== 'string') throw new Error('Expected string input for keccak256Utf8');
  return bytesToHex(keccak256Bytes(utf8Encoder.encode(str)));
}

/**
 * Compute EIP-55 checksummed address from any valid 20-byte hex address.
 * @param {string} address
 * @returns {`0x${string}`}
 */
export function toChecksumAddress(address) {
  if (typeof address !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
    throw new Error(`Invalid Ethereum address: ${address}`);
  }
  const lower = address.slice(2).toLowerCase();
  const hash = keccak256Utf8(lower).slice(2);
  let out = '0x';
  for (let i = 0; i < 40; i++) {
    out += parseInt(hash[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
  }
  return /** @type {`0x${string}`} */ (out);
}

/**
 * Return true iff `address` is a valid 20-byte address with exact EIP-55 casing.
 * @param {string} address
 * @returns {boolean}
 */
export function isValidChecksumAddress(address) {
  if (typeof address !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(address)) return false;
  return address === toChecksumAddress(address);
}

/**
 * Normalize and validate an address: rejects malformed addresses AND rejects
 * invalid mixed-case EIP-55 checksums (all-lowercase or all-uppercase allowed).
 * @param {string} address
 * @returns {`0x${string}`} checksummed address
 */
export function normalizeAddress(address) {
  if (typeof address !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
    throw new Error(`Invalid address: ${address}`);
  }
  const body = address.slice(2);
  const isAllLower = body === body.toLowerCase();
  const isAllUpper = body === body.toUpperCase();
  const checksummed = toChecksumAddress(address);
  if (!isAllLower && !isAllUpper && address !== checksummed) {
    throw new Error(`Invalid EIP-55 checksum for address: ${address}`);
  }
  return checksummed;
}
