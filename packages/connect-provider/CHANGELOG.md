# @klever/connect-provider

## 0.3.1

### Patch Changes

- Updated dependencies [250d265]
- Updated dependencies [db10237]
  - @klever/connect-encoding@0.2.1
  - @klever/connect-core@0.2.0
  - @klever/connect-crypto@0.2.2

## 0.3.0

### Minor Changes

- 2ff1ee2: fix(transactions,provider): build() sends permission ID, data, amounts and scType the way the node reads them
  
  `build()` posts the builder's request to the node's `/transaction/send`, and
  several fields were sent in a form the node reads differently, so it silently
  built a different transaction from the one the caller asked for:
  
  - **Permission ID:** the node reads `permID`, so `permissionId` was dropped and
    the transaction was built with permission 0. `provider.buildTransaction()`
    now sends it as `permID` (the request type keeps `permissionId`), and
    `buildRequest()` checks it is a non-negative int32.
  - **Data:** the node base64-decodes `data` for every transaction type, but it
    was encoded only for smart contracts, so a memo on a transfer arrived as
    different bytes. `buildRequest()` now base64-encodes data on every
    transaction. If you worked around this by passing base64 data to a
    non-smart-contract transaction, pass the plain string instead; it would now
    be encoded twice.
  - **Amounts above 2^53:** a bigint amount that a JSON number can't carry exactly
    was changed on the way: `9007199254740993n` was rounded by `Number()`, and
    `2n ** 60n` was written by `JSON.stringify` as `1152921504606847000`. The node
    built, and the caller signed, a different amount. `buildRequest()` now throws
    a `ValidationError` naming the field. A large amount whose JSON digits are
    exact, such as `10n ** 17n`, is still sent as before.
  - **Call values:** the node reads `callValue` as `map[string]int64` and refused
    a string amount such as `{ KLV: '1000000' }`. `smartContract()` now reads
    each amount like `transfer()` does (bigint, safe integer or decimal string,
    not negative) and sends it as a number.
  - **String amounts on other contracts:** `createAsset()`, `vote()`, `withdraw()`,
    `createValidator()` and the contracts `addContract()` passes through sent a
    decimal-string amount (such as `maxSupply: '1000000000000'`) as a JSON
    string, which the node refuses. `buildRequest()` now sends every amount field
    of the contract request types as a number, and throws a `ValidationError` for
    a string amount that isn't a decimal integer or a number amount that isn't a
    safe integer (`NaN` was sent as `null`, which the node reads as 0). `uris`
    values are left as they are.
  - **scType 2 (upgrade):** the node defines only invoke (0) and deploy (1) and
    rejects 2 with "invalid smart contract type". `smartContract()` now throws
    for it, and `SmartContractRequest` no longer accepts `scType: 2`.
- dc17992: feat(provider): add getTransactions with address filters and pagination response

### Patch Changes

- 2bb1ee0: fix(provider): reject odd-length hex in raw transactions
  
  `sendRawTransaction` and `sendRawTransactions` accepted hex of odd length and
  decoded the last single digit as its own byte (`'0xabc'` → `[0xab, 0x0c]`), so a
  truncated transaction could be broadcast. They now throw a `ValidationError`
  before broadcasting.
  
  A string is now treated as a JSON transaction only when it parses to an object
  or array. Hex made only of digits (`'1234'`) or exponent syntax (`'1e5'`) used to
  parse as a JSON number and be broadcast as that number; it is now decoded and
  checked as hex. A `0X` prefix is accepted, as in `hexDecode`.
- a4111ab: fix(provider): broadcast hex and byte transactions as the JSON the node accepts
  
  `sendRawTransaction`, `sendRawTransactions`, `broadcastTransaction` and
  `broadcastTransactions` posted hex and `Uint8Array` input as a `Uint8Array`,
  which `JSON.stringify` writes as an index-keyed object (`{"0":10,"1":32,...}`).
  So the documented `provider.sendRawTransaction(tx.toHex())` could not broadcast:
  the node only accepts each transaction as a JSON object. These calls now decode
  hex and bytes and send the same JSON body as the `Transaction` object.
  
  Input that is not a transaction now throws a `ValidationError` before anything
  is broadcast, instead of being posted for the node to reject: bytes that do not
  decode, any object without `RawData` (such as `{ tx: 'data' }`), JSON arrays,
  `ArrayBuffer`s, number arrays and primitives. These errors do not carry the
  rejected input.
  
  All four accept a signed transaction in any form: a `Transaction` instance
  (from connect-transactions or connect-encoding), `tx.toHex()` (with or without
  `0x`/`0X`), `tx.toBytes()`, `tx.toJSON()`, a JSON string, or a proto-shaped
  `ITransaction` object with `Uint8Array` fields. Bytes are recognized from any
  realm (an iframe, `vm`, jsdom) and as a `Buffer`. protobuf.js-style JSON
  (int64s as strings, contract types as enum names) is normalized too; it used to
  be sent unchanged and rejected by the node. The caller's object is not modified.
  `sendRawTransaction(tx)` is now the documented form, since it skips the hex
  round trip.
  
  `@klever/connect-encoding` adds `normalizeTransactionJSON`,
  `transactionBytesToJSON` and `transactionObjectToJSON`, which convert a
  transaction into the node's broadcast format. `Transaction.toJSON` now uses
  `normalizeTransactionJSON`, so every input format produces the same body.
  
  Every 64-bit integer field (`Nonce`, `KAppFee`, `BandwidthFee`, `KDAFee.Amount`,
  `GasLimit`, `GasMultiplier`, `Block`) given as a string must be a plain decimal
  that fits a safe integer, or normalization throws naming the field.
  `Transaction.toJSON` throws `TransactionError` for such a value, where it used
  to send `null`, a hex reading or a rounded number, which changed the signed
  data. `GasMultiplier` and `Block` are now sent as numbers, as the node expects;
  `toJSON` output is otherwise unchanged.
- 999e824: fix(encoding,provider): sendRawTransaction rejects hex and bytes it can't broadcast byte-for-byte
  
  The provider decodes a hex or bytes transaction with this SDK's proto and sends
  the node its JSON, and the node checks the signature against the RawData it
  rebuilds from that JSON. A RawData field this SDK's proto doesn't know, such as
  one written by a tool with a newer proto, was dropped on decode, so the node
  hashed different bytes than were signed and refused the transaction with a
  signature error that didn't say why.
  
  `transactionBytesToJSON()`, and so `sendRawTransaction()` and
  `broadcastTransaction()`, now rebuild RawData the way the node does and compare
  it with the signed bytes. That catches both an unknown field and a zero value
  the signer wrote explicitly (such as a transfer's `Type: 0`), which Go's encoding
  leaves out. When they differ, they throw before broadcasting: "Encoded
  transaction's RawData would not reach the node as it was signed: it has fields
  this SDK does not know, or values the node encodes differently; update
  @klever/connect-encoding, or re-sign it". Fields outside RawData aren't signed
  and are still accepted. Every transaction the node builds passes unchanged,
  checked against 22 node-built transactions across the contract types in use.
- 8a486a1: chore(deps): refresh dev dependencies to clear audit advisories
  
  Published bundles are now built with tsup 8.5.1 and its updated esbuild. Vite,
  Vitest, ESLint and typescript-eslint were refreshed to clear dependency audit
  advisories. Runtime dependencies and public APIs are unchanged.
- Updated dependencies [30405a8]
- Updated dependencies [2bb1ee0]
- Updated dependencies [bffeb35]
- Updated dependencies [5db4d9e]
- Updated dependencies [6c90ce5]
- Updated dependencies [a4111ab]
- Updated dependencies [999e824]
- Updated dependencies [8a486a1]
  - @klever/connect-encoding@0.2.0
  - @klever/connect-crypto@0.2.1
  - @klever/connect-core@0.1.5

## 0.2.2

### Patch Changes

- Updated dependencies [57108a5]
  - @klever/connect-crypto@0.2.0

## 0.2.1

### Patch Changes

- ab9a82b: Support smart contract transaction building without a contract address for deploy-style calls.
- f57e9e6: Treat transaction lookup 404 responses as pending while waiting for transaction confirmation.
- Updated dependencies [e65a5de]
  - @klever/connect-core@0.1.4
  - @klever/connect-crypto@0.1.4

## 0.2.0

### Minor Changes

- f667c43: add typed event system (on/off/once) to KleverProvider with WebSocket and polling support

## 0.1.3

### Patch Changes

- 5e09d0a: Fix Dependabot security alerts by updating dependencies and resolving vulnerabilities in transitive packages
- Updated dependencies [5e09d0a]
  - @klever/connect-core@0.1.3
  - @klever/connect-crypto@0.1.3

## 0.1.2

### Patch Changes

- @klever/connect-core@0.1.2
- @klever/connect-crypto@0.1.2

## 0.1.1

### Patch Changes

- 4ee03b5: Update vite to fix security vulnerability GHSA-93m4-6634-74q7
- Updated dependencies [4ee03b5]
  - @klever/connect-core@0.1.1
  - @klever/connect-crypto@0.1.1

## 0.1.0

### Minor Changes

- b723d4f: [Replace this with a clear description of what changed]

  Example summaries:

  For initial release:
  Initial public release of Klever Connect SDK v0.1.0

  A complete TypeScript SDK for Klever blockchain with wallet management,
  transaction building, smart contract support, and React hooks.

  For feature releases:
  Add [feature name] support

  [1-2 sentences explaining what it does and why users would use it]

  For bug fixes:
  Fix [issue description]

  [1-2 sentences explaining what was broken and how it's fixed]

  For breaking changes (use "major" version above):
  BREAKING: [What changed]

  [Explanation of the breaking change]

  Migration guide:
  - Old: [old code]
  * New: [new code]

- b723d4f: First public release - Klever Connect SDK v0.1.0

  ⚠️ **Beta Release**: This is an early release. APIs may change before v1.0.0.
  Please report issues and feedback on GitHub.

  A comprehensive TypeScript SDK for Klever blockchain, designed for Web3 developers
  with an API inspired by ethers.js, CosmJS, and @solana/web3.js.

  **Key Features:**
  - **Wallet Management**: Support for Node.js wallets, browser extensions, and hardware wallets
  - **Transaction Building**: Offline transaction creation with Proto encoding
  - **Smart Contracts**: Complete ABI-based contract interactions with event parsing and type-safe encoding/decoding
  - **Provider System**: Network communication with caching and error handling
  - **React Integration**: Ready-to-use hooks (`useWallet`, `useBalance`, `useTransaction`, `useStaking`) for dApp development
  - **Cryptographic Operations**: Secure key management, PEM file support, and signature verification
  - **Type Safety**: Full TypeScript support with branded types for addresses, hashes, and amounts
  - **Modular Design**: Tree-shakeable packages - use only what you need (88KB gzipped for full SDK)

  **Packages Included:**
  - `@klever/connect` - Main entry point with unified API
  - `@klever/connect-core` - Core types, constants, and utilities
  - `@klever/connect-crypto` - Cryptographic operations and key management
  - `@klever/connect-encoding` - Proto encoding/decoding
  - `@klever/connect-provider` - Network provider for blockchain queries
  - `@klever/connect-transactions` - Transaction builder and signing
  - `@klever/connect-contracts` - Smart contract interactions with ABI support
  - `@klever/connect-wallet` - Wallet implementations (Node.js and Browser)
  - `@klever/connect-react` - React hooks and context providers

  **Getting Started:**

  ```bash
  npm install @klever/connect
  ```

  ```typescript
  import { Klever, Wallet, parseKLV } from '@klever/connect'

  const klever = new Klever({ network: 'mainnet' })
  const wallet = new Wallet(privateKey, klever)
  const tx = await wallet.sendTransaction({
    to: 'klv1abc...',
    value: parseKLV('100'),
  })
  ```

  See documentation for detailed guides and API reference.

### Patch Changes

- Updated dependencies [b723d4f]
- Updated dependencies [b723d4f]
  - @klever/connect-core@0.1.0
  - @klever/connect-crypto@0.1.0
