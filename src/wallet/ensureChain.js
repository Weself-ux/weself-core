import {
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_CHAIN_ID_HEX,
  ARC_TESTNET_EXPLORER_URL,
  ARC_TESTNET_RPC_URL,
} from '../addresses/arcTestnet.js';

export const ARC_TESTNET_CHAIN = Object.freeze({
  chainId: ARC_TESTNET_CHAIN_ID,
  chainIdHex: ARC_TESTNET_CHAIN_ID_HEX,
  chainName: 'Arc Testnet',
  nativeCurrency: Object.freeze({
    name: 'USDC',
    symbol: 'USDC',
    decimals: 18,
  }),
  rpcUrls: Object.freeze([ARC_TESTNET_RPC_URL]),
  blockExplorerUrls: Object.freeze([ARC_TESTNET_EXPLORER_URL]),
});

function toHexChainId(chainId) {
  if (typeof chainId === 'string') {
    if (chainId.startsWith('0x') || chainId.startsWith('0X')) {
      return '0x' + BigInt(chainId).toString(16);
    }
    return '0x' + BigInt(chainId).toString(16);
  }
  if (typeof chainId === 'number' || typeof chainId === 'bigint') {
    return '0x' + BigInt(chainId).toString(16);
  }
  throw new Error(`Invalid chainId: ${chainId}`);
}

function extractErrorCode(err) {
  return err?.code ?? err?.data?.originalError?.code ?? err?.cause?.code ?? null;
}

/**
 * Ensure an EIP-1193 wallet provider is connected to the target chain before
 * invoking Bridge Kit, Unified Balance Kit, or Arc contract calls.
 * Neither Bridge Kit nor Unified Balance Kit switches the wallet network on its own.
 *
 * @param {{ request: (args: { method: string, params?: any[] }) => Promise<any> }} provider
 * @param {typeof ARC_TESTNET_CHAIN} [chain=ARC_TESTNET_CHAIN]
 * @returns {Promise<{ switched: boolean, added: boolean, chainIdHex: string }>}
 */
export async function ensureChain(provider, chain = ARC_TESTNET_CHAIN) {
  if (!provider || typeof provider.request !== 'function') {
    throw new Error('EIP-1193 provider with request() is required');
  }

  const targetHex = toHexChainId(chain.chainIdHex ?? chain.chainId);
  const currentRaw = await provider.request({ method: 'eth_chainId' });
  const currentHex = toHexChainId(currentRaw);

  if (currentHex === targetHex) {
    return { switched: false, added: false, chainIdHex: targetHex };
  }

  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: targetHex }],
    });
    return { switched: true, added: false, chainIdHex: targetHex };
  } catch (err) {
    const code = extractErrorCode(err);
    if (code !== 4902) throw err;

    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: targetHex,
          chainName: chain.chainName,
          nativeCurrency: chain.nativeCurrency,
          rpcUrls: [...chain.rpcUrls],
          blockExplorerUrls: chain.blockExplorerUrls ? [...chain.blockExplorerUrls] : undefined,
        },
      ],
    });
    return { switched: true, added: true, chainIdHex: targetHex };
  }
}

/**
 * Reconnect a wallet cleanly so account pickers (MetaMask / Rabby) allow
 * selecting a different account: best-effort wallet_revokePermissions followed
 * by wallet_requestPermissions (falling back to eth_requestAccounts).
 *
 * @param {{ request: (args: { method: string, params?: any[] }) => Promise<any> }} provider
 * @returns {Promise<string[]>}
 */
export async function reconnectWallet(provider) {
  if (!provider || typeof provider.request !== 'function') {
    throw new Error('EIP-1193 provider with request() is required');
  }
  try {
    await provider.request({
      method: 'wallet_revokePermissions',
      params: [{ eth_accounts: {} }],
    });
  } catch {
    // Not all injected wallets implement EIP-2255 revoke; safe to continue.
  }

  try {
    await provider.request({
      method: 'wallet_requestPermissions',
      params: [{ eth_accounts: {} }],
    });
  } catch (err) {
    // User explicitly rejected permission prompt -> propagate; otherwise fall back.
    if (extractErrorCode(err) === 4001) throw err;
  }

  return provider.request({ method: 'eth_requestAccounts' });
}
