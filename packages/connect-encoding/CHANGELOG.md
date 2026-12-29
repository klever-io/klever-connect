# @klever/connect-encoding

## 0.2.1

### Patch Changes

- 250d265: chore(deps): bundle protobufjs 7.6.6
  
  The protobuf runtime bundled into the package moves from 7.6.5 to 7.6.6, which no longer lets malformed protobuf input decode across field and message boundaries (GHSA-85hq-9rm8-3w8q). Valid data decodes as before, and the public API is unchanged.

## 0.2.0

### Minor Changes

- 30405a8: fix(transactions): buildProto() encodes the transaction's contracts
  
  `TransactionBuilder.buildProto()` returned every transaction with
  `Contract: null` and no `Version`, so anything built offline was dropped by
  the node. It now encodes each contract into `RawData.Contract` the way the
  node's `/transaction/send` does: Transfer, Freeze, Unfreeze, Delegate,
  Undelegate, Withdraw, Claim, Vote and SmartContract (invoke and deploy, with
  `callValue`). For the same inputs, the offline transaction has the same
  `RawData` and hash as the one the node builds. Tests check this against 21
  transactions captured from testnet; a call value in two assets is compared by
  its decoded contract, since Go writes map entries in random order. `kdaFee` has
  no node capture yet.
  
  - Any other contract type throws a `ValidationError` instead of being dropped.
    Build those with `build()`.
  - `Version` defaults to 1, the version the node sets; `buildProto({ version })`
    overrides it.
  - Fields that are 0 or empty (nonce, fees, permission ID, a contract with no
    fields set) are left out, as the node's encoding does, so the signed bytes
    match what the node checks.
  - A smart contract `scType` other than 0 (invoke) or 1 (deploy) throws; the
    node rejects it with "invalid smart contract type".
  - Amounts, fees, the nonce and `kdaFee.amount` must be non-negative safe
    integers, `version` a uint32 of at least 1 and `permissionId` a non-negative
    int32; anything else throws instead of being rounded or misread. The node
    rejects version 0 (its minimum is 1 on testnet and mainnet).
  - `transfer()`, `freeze()` and `kdaFee()` take amount strings only as decimal
    digits, in every build mode. `BigInt()` used to read '0x10' as 16 and ' 10 '
    as 10, and threw a `RangeError` for 1.5; these now throw `ValidationError`.
    A number amount must be a safe integer (for example 1e18 now throws); pass a
    bigint or a decimal string for larger values.
  - `callOptions()` now keeps `chainId`, `fees` and `version` for `buildProto()`;
    it used to drop them, so a transaction built that way had no fees and the
    wrong chain ID or version. Options passed to `buildProto()` still win.
  - A `kdaFee` passed to `buildProto()` is checked like `.kdaFee()`: `KLV` throws,
    and so does an amount of 0, since the node only writes a KDA fee for another
    asset, with the amount its fee pool computes. The KLV `fees` are still
    required alongside a KDA fee, as the node sets both.
  - Royalties: the node reads a KDA's royalties from chain state. Offline, pass
    both `kdaRoyalties` and `klvRoyalties` to `transfer()`. A smart-contract call
    value is encoded without royalties, so a call in an asset with transfer
    royalties fails on chain; build it with `build()`.
  
  `@klever/connect-encoding`: `proto/contracts.proto` is now klever-go's
  `data/transaction/proto/contracts.proto`. The SDK's earlier copy numbered fields
  differently from the node (for example `TransferContract` had `Amount` = 2 and
  `AssetID` = 3; the node has `AssetID` = 2, `Amount` = 3, and royalty fields), so
  any contract encoded with it was misread by the node. The generated classes and
  types now follow the node:
  
  - `TransferContract` gains `KDARoyalties` and `KLVRoyalties`; `SmartContract`
    has `Type`, `Address` and a `CallValue` map of asset ID to `CallValue`
    (`Input` and `VirtualMachine` are gone); `WithdrawContract` uses
    `WithdrawType` and `amount`; `ClaimContract` uses `ClaimType`.
  - Only the messages the SDK uses are generated (Transaction and the ten contract
    messages it exports, with what they reference), as before.
  - `WithdrawType`, `ClaimType`, `VoteType` and `AssetType` still export the
    node's enums under these names. Values the node doesn't define are gone:
    `WithdrawType` 2-4, `VoteType.Abstain` and `SCType` upgrade. `SCType` and
    `ICallValue` are new exports, and `IAssetProperties`/`IAssetAttributes` now
    alias `IPropertiesInfo`/`IAttributesInfo`.
  
  Breaking for code that builds proto messages directly:
  
  - Renamed enum members: `WithdrawType.StakingReward` is `Staking`;
    `SmartContract.SCType.SCInvokeType`/`SCDeployType` are `SCInvoke`/`SCDeploy`;
    `CreateAssetContract.AssetType` is `EnumAssetType`.
  - Removed nested types: `SmartContract.CallValueData`/`ICallValueData`, and
    `CreateAssetContract.AssetProperties`/`AssetAttributes` (now the top-level
    `PropertiesInfo`/`AttributesInfo`, with the node's fields).
  - `CreateAssetContract`: `Name` and `Ticker` are bytes, `URIs` is a
    `map<string, string>`, `Properties`/`Attributes` move to fields 11/12, and
    `Royalties`, `Staking`, `Roles` and `AdminAddress` are added.
  - Renumbered fields: `FreezeContract` swaps fields 1 and 2, `VoteContract`
    swaps `Amount` and `Type`, and `WithdrawContract` moves `Type` and `AssetID`.
    A message encoded with the old classes decodes differently on the node.
  
  `@klever/connect-contracts`: an offline call with `nonce: 0`, the first
  transaction of a new account, no longer fails with "Nonce is required".
  A trailing options object with only `version` is now read as call options
  instead of an ABI argument. The last argument is read as call options only when
  it is one past the endpoint's inputs, so a struct argument with a field named
  like a call option (`version`, `value`, `data`…) is encoded as an argument.
  
  The vote docs said 0 = abstain, 1 = yes and 2 = no; klever-go defines
  0 = yes and 1 = no.
- bffeb35: 64-bit integer fields in the proto classes are now `bigint`, at runtime and in the types.
  
  **Before:** the generated types said `number`, but decoding returned a protobufjs `Long` object. Without the `long` package it returned a plain number instead, which rounds above 2^53. This affected fields such as `Nonce`, `KAppFee`, `BandwidthFee`, `KDAFee.Amount`, `GasLimit`, `Block` and contract amounts.
  
  **Now:**
  
  - **Decoding** (`decode()`, `fromObject()`, `Transaction.fromHex()`/`fromBytes()`) returns a `bigint` for every int64/uint64 field. Values stay exact up to the full 64-bit range, and the result doesn't depend on whether the `long` package is present.
  - **`build()`** also returns bigint fields, but the node's response is parsed with `response.json()`, so its 64-bit fields are JS numbers before the SDK sees them. A value above 2^53 there now throws a `RangeError` instead of being rounded silently; the same applies to `BrowserWallet.signTransaction`.
  - **Input interfaces** (`IRaw`, `ITransferContract`, …) take `bigint | number`. A number must be a safe integer.
  - **Out-of-range values throw** (above int64/uint64 or a negative uint64), and so do unsafe numbers and non-decimal strings, in `encode()`, `fromObject()` and the constructors. They used to be rounded or wrapped silently. `verify()` reports them. A `Long` is read with its own signedness and then range-checked, so a negative `Long` for a uint64 field throws instead of wrapping.
  - **Conversion output:** `toObject()` returns bigints by default and decimal strings with `longs: String`; `toJSON()` uses `longs: String`. With `longs: Number`, a value above 2^53 now throws instead of rounding.
  - **`buildProto()`** stores `Nonce`, the fees and `KDAFee.Amount` as bigints in `RawData`. Amounts and call values above 2^53 are now encoded exactly (they used to throw), and can be broadcast, since they travel inside the contract's bytes. `fees.kAppFee` and `fees.bandwidthFee` accept a bigint or a decimal string, so the fees of a transaction from `build()` can be passed straight to `buildProto()`.
  - **RawData fields above 2^53** (`Nonce`, `KAppFee`, `BandwidthFee`, `KDAFee.Amount`) can be built, hashed and signed exactly, but not broadcast yet: the node's JSON format carries them as numbers, so `toJSON()` through the provider and `transactionBytesToJSON()` reject them with `Invalid <field> value`.
  - **Broadcasting `toObject()` output:** the provider accepts the default bigints of `toObject()` in those fields and sends them as numbers, under the same safe-integer limit.
  
  **Code that has to change:**
  
  - Code that read `.low`/`.high`, called `Long` methods, or compared a decoded field with a number has to switch to bigint, for example `raw.KAppFee === 1000000n` or `Number(raw.Nonce)`.
  - `JSON.stringify` can't serialize a bigint, so pass `toObject()`'s default output through `toJSON()` (decimal strings) or use `longs: String` instead. The same goes for `JSON.stringify(tx.RawData)` on a `buildProto()` transaction, whose `RawData` is a plain object holding bigints; `JSON.stringify(tx)` still works, through `toJSON()`.
  - The new errors for out-of-range or unsafe values are plain `RangeError`/`TypeError`. They also come from `new Transaction(...)`, `build()`, and `getHash()`/`getTotalFee()` when a field set by hand holds such a value.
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

### Patch Changes

- 2bb1ee0: fix(encoding): reject malformed hex instead of decoding a valid prefix
  
  `hexDecode` parsed each byte with `parseInt`, which reads a valid prefix and
  ignores the rest, so `'7z'` decoded to `[7]`, `'-1'` to `[255]` and `' 7'` to
  `[7]`. A mistyped private key passed to `NodeWallet` or `PrivateKeyImpl.fromHex`
  therefore imported as a different key without any error. Every byte must now be
  exactly two hex digits (after an optional `0x` prefix), or `hexDecode` throws.
  This applies wherever `hexDecode` is used: keys, signatures, keystores, PEM
  files, `Transaction.fromHex` and `verifyMessage`. `importPrivateKey` no longer
  accepts a doubled prefix such as `0x0x`.
- 5db4d9e: chore(deps): bump protobufjs to 7.6.5 and regenerate proto output
  
  Regenerated `compiled.js` picks up upstream generator hardening: `encodeDelimited`
  now forks a non-empty writer, `verify`/`toObject` use `Object.hasOwnProperty.call`
  instead of the shadowable `message.hasOwnProperty`, and `fromObject` validates that
  its input is an object. Wire format and the `encode`/`decode` paths are unchanged.
- 6c90ce5: fix(crypto): keep private key material out of PEM loader and hex decode errors
  
  `loadPrivateKeyFromPem` no longer appends the private key in hex to its
  address-mismatch error; the message names only the header and derived
  addresses. `hexDecode` no longer echoes the invalid characters it rejects,
  since its input may be key material. Earlier versions could expose a key
  to anything that logs or reports errors.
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

## 0.1.3

### Patch Changes

- 5e09d0a: Fix Dependabot security alerts by updating dependencies and resolving vulnerabilities in transitive packages

## 0.1.2

### Patch Changes

- 637a53e: Replace Node.js Buffer API with browser-compatible alternatives for Web/Node compatibility

## 0.1.1

### Patch Changes

- 4ee03b5: Update vite to fix security vulnerability GHSA-93m4-6634-74q7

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
