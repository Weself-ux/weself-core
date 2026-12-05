import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARC_TESTNET_CHAIN, ensureChain, reconnectWallet } from './index.js';

test('ensureChain no-ops when provider is already on Arc Testnet', async () => {
  const calls = [];
  const provider = {
    async request({ method }) {
      calls.push(method);
      if (method === 'eth_chainId') return '0x4CEF52';
      throw new Error(`Unexpected call: ${method}`);
    },
  };

  const res = await ensureChain(provider);
  assert.deepEqual(res, { switched: false, added: false, chainIdHex: '0x4cef52' });
  assert.deepEqual(calls, ['eth_chainId']);
});

test('ensureChain switches chain without adding when chain is known', async () => {
  const calls = [];
  const provider = {
    async request({ method, params }) {
      calls.push([method, params]);
      if (method === 'eth_chainId') return '0x14a34'; // Base Sepolia
      if (method === 'wallet_switchEthereumChain') return null;
      throw new Error(`Unexpected call: ${method}`);
    },
  };

  const res = await ensureChain(provider, ARC_TESTNET_CHAIN);
  assert.deepEqual(res, { switched: true, added: false, chainIdHex: '0x4cef52' });
  assert.equal(calls[1][0], 'wallet_switchEthereumChain');
  assert.deepEqual(calls[1][1], [{ chainId: '0x4cef52' }]);
});

test('ensureChain adds Arc Testnet when switch throws 4902', async () => {
  const calls = [];
  const provider = {
    async request({ method, params }) {
      calls.push([method, params]);
      if (method === 'eth_chainId') return '0x1';
      if (method === 'wallet_switchEthereumChain') {
        const err = new Error('Unrecognized chain');
        err.code = 4902;
        throw err;
      }
      if (method === 'wallet_addEthereumChain') return null;
      throw new Error(`Unexpected call: ${method}`);
    },
  };

  const res = await ensureChain(provider);
  assert.deepEqual(res, { switched: true, added: true, chainIdHex: '0x4cef52' });
  assert.equal(calls[2][0], 'wallet_addEthereumChain');
  assert.equal(calls[2][1][0].chainName, 'Arc Testnet');
});

test('ensureChain propagates user rejection (4001)', async () => {
  const provider = {
    async request({ method }) {
      if (method === 'eth_chainId') return '0x1';
      const err = new Error('User rejected');
      err.code = 4001;
      throw err;
    },
  };

  await assert.rejects(() => ensureChain(provider), /User rejected/);
});

test('reconnectWallet revokes, requests permissions, and returns accounts', async () => {
  const methods = [];
  const provider = {
    async request({ method }) {
      methods.push(method);
      if (method === 'eth_requestAccounts') return ['0xBcB1192526aFCC7De0171D253761BdfEdba12195'];
      return null;
    },
  };

  const accounts = await reconnectWallet(provider);
  assert.deepEqual(methods, [
    'wallet_revokePermissions',
    'wallet_requestPermissions',
    'eth_requestAccounts',
  ]);
  assert.deepEqual(accounts, ['0xBcB1192526aFCC7De0171D253761BdfEdba12195']);
});
