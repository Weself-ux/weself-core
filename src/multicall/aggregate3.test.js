import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeFunctionData, parseAbi } from 'viem';
import {
  AGGREGATE3_SELECTOR,
  MULTICALL3_FROM_ADDRESS,
  buildAggregate3,
  encodeAggregate3,
} from './index.js';
import { ARC_TESTNET_ADDRESSES } from '../addresses/index.js';

const MULTICALL_ABI = parseAbi([
  'function aggregate3((address target, bool allowFailure, bytes callData)[] calls) returns ((bool success, bytes returnData)[])',
]);

test('encodeAggregate3 matches viem encodeFunctionData byte-for-byte', () => {
  const calls = [
    {
      target: ARC_TESTNET_ADDRESSES.arc.usdc,
      allowFailure: false,
      callData:
        '0x095ea7b3000000000000000000000000000000000022d473030f116ddee9f6b43ac78ba3ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
    },
    {
      target: ARC_TESTNET_ADDRESSES.arc.permit2,
      allowFailure: true,
      callData: '0x',
    },
    {
      target: ARC_TESTNET_ADDRESSES.spine.policyExecutor,
      allowFailure: false,
      callData: '0x1234567890abcdef', // 8 bytes -> non-32-aligned padding check
    },
  ];

  const ours = encodeAggregate3(calls);
  const viemEncoded = encodeFunctionData({
    abi: MULTICALL_ABI,
    functionName: 'aggregate3',
    args: [calls],
  });

  assert.ok(ours.startsWith(AGGREGATE3_SELECTOR));
  assert.equal(ours, viemEncoded);
});

test('buildAggregate3 targets Multicall3From by default and defaults allowFailure to false', () => {
  const res = buildAggregate3([
    { target: ARC_TESTNET_ADDRESSES.arc.usdc, callData: '0xdeadbeef' },
  ]);
  assert.equal(res.contractAddress, MULTICALL3_FROM_ADDRESS);
  assert.equal(res.calls[0].allowFailure, false);
  assert.deepEqual(res.tuples, [
    [ARC_TESTNET_ADDRESSES.arc.usdc, false, '0xdeadbeef'],
  ]);
});

test('buildAggregate3 rejects empty call lists and invalid hex/checksums', () => {
  assert.throws(() => buildAggregate3([]));
  assert.throws(() =>
    buildAggregate3([{ target: ARC_TESTNET_ADDRESSES.arc.usdc, callData: '0x123' }]),
  );
  assert.throws(() =>
    buildAggregate3([
      {
        target: '0x0fB13B58737D522Ee9DAd2D3539da95cBb3a5530', // bad checksum
        callData: '0x',
      },
    ]),
  );
});
