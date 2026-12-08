/**
 * Canonical Arc Testnet (chain ID 5042002) address registry for the Weself
 * ecosystem. Every address is verified EIP-55 checksummed (asserted in CI).
 *
 * Products should import from `@weself/core/addresses` (with env overrides where
 * appropriate) rather than scattering hardcoded constants across repos.
 */

export const ARC_TESTNET_CHAIN_ID = 5042002;
export const ARC_TESTNET_CHAIN_ID_HEX = '0x4cef52';
export const ARC_TESTNET_RPC_URL = 'https://rpc.testnet.arc.io';
export const ARC_TESTNET_EXPLORER_URL = 'https://testnet.arcscan.app';

export const ARC_TESTNET_ADDRESSES = Object.freeze({
  chainId: ARC_TESTNET_CHAIN_ID,
  chainIdHex: ARC_TESTNET_CHAIN_ID_HEX,
  rpcUrl: ARC_TESTNET_RPC_URL,
  explorerUrl: ARC_TESTNET_EXPLORER_URL,

  arc: Object.freeze({
    usdc: '0x3600000000000000000000000000000000000000',
    usdcPrecompile: '0x1800000000000000000000000000000000000000',
    callFrom: '0x1800000000000000000000000000000000000003',
    systemTransferEmitter: '0xffffFFFfFFffffffffffffffFfFFFfffFFFfFFfE',
    permit2: '0x000000000022D473030F116dDEE9F6B43aC78BA3',
    multicall3: '0xcA11bde05977b3631167028862bE2a173976CA11',
    multicall3From: '0x522fAf9A91c41c443c66765030741e4AaCe147D0',
    memo: '0x5294E9927c3306DcBaDb03fe70b92e01cCede505',
    blocklistedTestAddress: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  }),

  spine: Object.freeze({
    policyExecutor: '0xccAdE206373A5E845E0cdca1b7A7247769771c84',
    tipSplitBatcher: '0x00D7771d4ddb60Da2EAd156C9c131942dA62A8b8',
    referenceVaultFactory: '0x86CD3841bcE21e588D78F0091f37EA274Df81723',
    keeper: '0xe8207182feE17FB5C6F0297aE7cCD0BAD6b8C7e6',
    deployer: '0x40C7329C3B39EBece3e0883DaF0dd1Eab6F504b7',
  }),

  tiplyfi: Object.freeze({
    tipRouter: '0x707BBFCE1Ca35e72Bd40B1B6671b0807896a2f98',
    treasury: '0x0fB13B58737D522Ee9DAd2D3539dA95cBb3a5530',
  }),

  safemi: Object.freeze({
    factory: '0x7DC7A5fee8001638A87E7a451B706bD7d3847E03',
    vaultImpl: '0x90648228574C537e6bcfC7aAC73f54750999D3E5',
    yieldPool: '0xe2a92Aac8625E0Cf470C226949020a8c1bC35fc5',
    simulatedStrategy: '0x499bbC9c1608e24eB01C089E5b77a9Dcf6f4dB3c',
    treasury: '0x098C3932EF036E7Bb9FECd350ba00c860aDcce3E',
    keeper: '0x1B111F02Ec84B79e5E634b367DA7Bae008F3a077',
  }),

  parte: Object.freeze({
    groupVaultFactory: '0x1D1945CDaC2F72a1E4a70258729dBE8FEf904674',
    groupVaultImpl: '0x05f839c529Ac7FdD76192D5f1E0B690aBE25716E',
    personalVaultFactory: '0xeb835aB92C27ebb141BAd371306f80EbfD89C7b6',
    personalVaultImpl: '0x1570f2f8DEcf4E610d8F3A4C3b1Ca1B9565e08ad',
    claimReceiverFactory: '0xdC471109b629372Fe9A345d6AbcD73af8F1D9C71',
    claimReceiverImpl: '0x987c0ac5A80e0B21c80dA4ecFAc0cC62265eedEC',
  }),

  superseded: Object.freeze({
    policyExecutorV1: '0xEA21A74ab8bC14542AEc2B4a78Cc5570E2dD433d',
    tipRouterV1: '0xb8BEb5F544143754072Ac715C7573B36ffcbd2aF',
    referenceVaultFactoryV1: '0xD65A1Bed72A66B3a4BdDA0fAb9b112ed47F6f4d1',
    referenceVaultFactoryV2: '0xB64c4ed4271f07977FAC2Dd86fF78db19A6BC0bA',
    safemiFactoryV1: '0xB61C8649253fB13215AC8FE6445DEA4219De175F',
    safemiFactoryV2: '0xCC62763B033b8f52523c25f41c7D9DcECE3150E7',
    groupVaultFactoryV1: '0x02e76aFE28055Dea0532aeC8659cC8BA748751a8',
    personalVaultFactoryV1: '0x0b9F3b19B7993311C6dE1f71831998DcF7d5588b',
  }),
});
