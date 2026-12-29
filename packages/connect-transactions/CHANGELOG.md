# @klever/connect-transactions

## 0.3.0

### Minor Changes

- db10237: Every wallet builds a transaction the same way: `TransactionBuilder` through the provider. `BrowserWallet` in extension mode now uses the extension only to sign.
  
  **Before:** in extension mode, `BrowserWallet` built and broadcast through the extension, and `sendTransaction()` sent the extension only 24 whitelisted fields. A vote lost `proposalId` and `type`, a claim lost `claimType`. A bigint amount threw in the extension, and a string amount was refused by the node. `buildTransaction()` returned the node's plain object instead of a `Transaction`. In every other wallet, `sendTransaction()` had no way to send a smart contract call's data: the invoke went out with no function name.
  
  **Now:**
  
  - `buildTransaction(contracts, txData?, options?)` is on every wallet (`BaseWallet`). `txData` entries are base64 and reach the node as those exact bytes, text or not. `options` takes `nonce`, `kdaFee` (an asset ID) and `permissionId`.
  - `sendTransaction(contract, txData?, options?)` builds with `buildTransaction()`, signs with `signTransaction()` and broadcasts with `broadcastTransaction()`. `transfer()` sends through it.
  - A smart contract invoke without call data is refused before it is built. An empty `txData` sends no data, the same as leaving it out.
  - `kdaFee: 'KLV'` pays the fees in KLV in any case (`'klv'` too), where `'klv'` used to reach the node as an unknown asset ID. `TransactionBuilder.kdaFee()` refuses KLV in any case.
  - In extension mode, transactions are built and broadcast through the provider, and the extension signs them. A provider on a chain other than mainnet (108) or testnet (109) is refused before building, since the extension signs only those. The provider must be on the signing account's network; the extension refuses to sign for the other one.
  - `TransactionBuilder` refuses a smart contract next to other contracts in one transaction, as the node does.
  - `function`/`args` on a smart contract, and `data` on other contracts, still work in `sendTransaction()`, in every wallet, and warn once: pass `txData` instead. Passing both throws. `data` is read as base64: plain text throws, unless it is also valid base64 (`memo` is), and then the bytes it decodes to are sent. An empty `data` is ignored.
  - `sendTransaction()` and `transfer()` throw a build or signing error as it is ("Failed to build transaction: …"). "Failed to send transaction: …" is now only for what fails after that, such as the broadcast.
  - `BrowserWallet.buildTransfer()` is deprecated: use `buildTransaction()` and `signTransaction()`.
  - `TransactionBuilder.data()` takes `Uint8Array` entries as well as strings.
  - `useTransaction().sendTransaction(contract, txData?, options?)` passes both on to the wallet.

### Patch Changes

- 2abb252: `BrowserWallet.buildTransaction()` in private key mode now sends `txData` and `options.kdaFee` to the node.
  
  **Before:** without the extension, `buildTransaction(contracts, txData, { kdaFee })` built the transaction from the contracts, the sender and the nonce only. A memo or smart contract call data in `txData` was dropped without an error, and the fee was paid in KLV instead of the asset asked for. Extension mode already passed both on.
  
  **Now:**
  
  - `txData` reaches the node exactly as in extension mode: each entry is base64-encoded, as the extension takes it, and is sent as is. In private key mode an entry must decode to UTF-8 text (smart contract calls such as `func@args` and text memos do); any other entry, such as plain text that was not base64-encoded, is refused with an error instead of being sent altered.
  - `options.kdaFee` makes the transaction pay its fees in that asset. `'KLV'` keeps the fees in KLV, as the node reads it.
  - `TransactionBuilder.kdaFee()` takes the asset ID alone, `kdaFee({ kda: 'KFI' })`, since `build()` sends only the asset ID and the node computes the amount. `buildProto()` still needs `amount` and throws without it.
- Updated dependencies [250d265]
- Updated dependencies [db10237]
  - @klever/connect-encoding@0.2.1
  - @klever/connect-core@0.2.0
  - @klever/connect-crypto@0.2.2
  - @klever/connect-provider@0.3.1

## 0.2.0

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
- 8a486a1: chore(deps): refresh dev dependencies to clear audit advisories
  
  Published bundles are now built with tsup 8.5.1 and its updated esbuild. Vite,
  Vitest, ESLint and typescript-eslint were refreshed to clear dependency audit
  advisories. Runtime dependencies and public APIs are unchanged.
- Updated dependencies [2ff1ee2]
- Updated dependencies [30405a8]
- Updated dependencies [2bb1ee0]
- Updated dependencies [bffeb35]
- Updated dependencies [5db4d9e]
- Updated dependencies [6c90ce5]
- Updated dependencies [2bb1ee0]
- Updated dependencies [dc17992]
- Updated dependencies [a4111ab]
- Updated dependencies [999e824]
- Updated dependencies [8a486a1]
  - @klever/connect-provider@0.3.0
  - @klever/connect-encoding@0.2.0
  - @klever/connect-crypto@0.2.1
  - @klever/connect-core@0.1.5

## 0.1.8

### Patch Changes

- bde148e: fix(transactions): convert nested KDAFee.Amount (int64) from string to number in transaction JSON so the extension can unmarshal it

## 0.1.7

### Patch Changes

- Updated dependencies [57108a5]
  - @klever/connect-crypto@0.2.0
  - @klever/connect-provider@0.2.2

## 0.1.6

### Patch Changes

- ab9a82b: Support smart contract transaction building without a contract address for deploy-style calls.
- e65a5de: Validate smart contract addresses using the Klever VM address marker. Smart contract builders and contract instances now reject regular Klever addresses for invoke and upgrade calls. The contracts package also re-exports `isValidContractAddress`.
- Updated dependencies [ab9a82b]
- Updated dependencies [f57e9e6]
- Updated dependencies [e65a5de]
  - @klever/connect-provider@0.2.1
  - @klever/connect-core@0.1.4
  - @klever/connect-crypto@0.1.4

## 0.1.5

### Patch Changes

- 4c310fc: fix(transactions): convert GasLimit from string to number when parsing transaction JSON

## 0.1.4

### Patch Changes

- Updated dependencies [f667c43]
  - @klever/connect-provider@0.2.0

## 0.1.3

### Patch Changes

- 5e09d0a: Fix Dependabot security alerts by updating dependencies and resolving vulnerabilities in transitive packages
- Updated dependencies [5e09d0a]
  - @klever/connect-core@0.1.3
  - @klever/connect-crypto@0.1.3
  - @klever/connect-encoding@0.1.3
  - @klever/connect-provider@0.1.3

## 0.1.2

### Patch Changes

- 637a53e: Replace Node.js Buffer API with browser-compatible alternatives for Web/Node compatibility
- Updated dependencies [637a53e]
  - @klever/connect-encoding@0.1.2
  - @klever/connect-core@0.1.2
  - @klever/connect-crypto@0.1.2
  - @klever/connect-provider@0.1.2

## 0.1.1

### Patch Changes

- 4ee03b5: Update vite to fix security vulnerability GHSA-93m4-6634-74q7
- Updated dependencies [4ee03b5]
  - @klever/connect-core@0.1.1
  - @klever/connect-crypto@0.1.1
  - @klever/connect-encoding@0.1.1
  - @klever/connect-provider@0.1.1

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
  - @klever/connect-encoding@0.1.0
  - @klever/connect-provider@0.1.0
