# @weself/core (v0.2.0)

Canonical, **zero-runtime-dependency** shared primitives for the Weself ecosystem
(**Tiplyfi · Parte · Safemi · Jubile · Spine**) on Arc.

> **Products consume; they do not reimplement.** Works identically under plain
> Node, Vite, Next, `ethers`, and `viem` with no build step and no peer
> dependency on either wallet library.

## Subpath Exports

| Import | What it provides |
|---|---|
| `@weself/core/identity` | Two-layer `weselfIdBytes32` + `idFor` + `subjectId` + `NAMESPACE` (pure JS Keccak-256, chain-verified vectors) |
| `@weself/core/multicall` | `buildAggregate3` / `encodeAggregate3` for `Multicall3From` batches (Tiplyfi & Parte single-challenge UCW flows) |
| `@weself/core/wallet` | `ensureChain` (Arc Testnet switch/add) & `reconnectWallet` (EIP-1193 provider helpers) |
| `@weself/core/addresses` | Canonical EIP-55 checksum-verified Arc Testnet address registry + checksum utilities |
| `@weself/core/money` | ISO-4217 `Money` value type (`bigint` minor units, zero floats) + Arc 18dp ↔ 6dp USDC helpers |
| `@weself/core/payout` | `PayoutAdapter` / `CorridorQuote` itemisation validator, `REDISTRIBUTABLE` caller filtering, deterministic ranking |
| `@weself/core/reputation` | `IReputationSource` v1.0 schema, event enums (Tiplyfi + Jubile), idempotency key, export/ack validators |
| `@weself/core/policy` | `IPolicySubject` request/verdict schemas, locked `JUBILE_POLICY_CONFIG_V1`, hard guard evaluators |

## Verification

```bash
npm test
```

All cryptographic primitives (`keccak256`, `idFor`, `encodeAggregate3`, EIP-55)
are verified against both **live Arc Testnet vectors** and `viem` (used solely
as a devDependency for cross-checking).
