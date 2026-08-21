# @weself/core

Canonical shared primitives for the Weself ecosystem. **Products consume; they do
not reimplement.** A spec that five products implement independently will diverge;
a package they import cannot.

## identity

Derives the on-chain `subjectId` from a text `weself_id`, in two layers:

1. `weselfIdBytes32(weselfId, namespace?)` — text → `bytes32`, **off-chain only**.
   The chain never sees the text, which is what keeps `weself_id` off-chain and a
   GDPR erasure survivable.
2. `idFor(weselfIdBytes32, owner)` — `(bytes32, owner)` → `subjectId`. This is the
   value a vault factory's `bind` / `predictVault` take and the value a Rule's
   `subjectId` field carries — **not** the layer-1 hash. Getting this wrong routes
   funds to an address nobody controls, with no on-chain error.

```js
import { weselfIdBytes32, idFor, NAMESPACE } from '@weself/core/identity';

const b32 = weselfIdBytes32(weselfId);        // NAMESPACE.USER by default
const subjectId = idFor(b32, ownerAddress);   // goes in Rule.subjectId
```

Use `NAMESPACE.GROUP` for Parte groups and `NAMESPACE.ORDER` for Jubile orders.

## The test vectors are canonical and chain-verified

`subjectId.test.js` asserts against values that `ReferenceVaultFactory` v3 at
`0x86CD3841bcE21e588D78F0091f37EA274Df81723` returned on Arc testnet — not against
the JS itself. If you must vendor this logic before the package is installable,
copy these vectors with it and assert them in your CI. A vendored copy that
matches the vectors cannot silently drift; one that drifts fails loudly.

## Consuming

`viem` is a peer dependency — supply your own, so there is never a second copy.
The package ships source `.js` (ESM); no build step. Works under plain `node`,
Vite, and Next alike.
