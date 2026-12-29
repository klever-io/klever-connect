# @klever/connect-contracts

## 0.3.0

### Minor Changes

- 771cbc6: The receipt parsers accept the transaction that `provider.waitForTransaction()` and `tx.wait()` return, with no cast.
  
  **Before:** `ContractFactory.getDeployedAddress`, `parseDeployReceipt` and `parseCallReceipt` took a `TransactionReceipt` that the provider's `ITransactionResponse` was not assignable to. TypeScript needed `receipt as unknown as TransactionReceipt`.
  
  **Now:** `TransactionReceipt` is wider, so the result can be passed as it is, after the `null` check `waitForTransaction()` needs. Every receipt that was accepted before is still accepted.
  
  **Reading a `TransactionReceipt` gives wider types**, for example `raw` on the parsed result, `receipt` on `ContractReceiptError`, or a value you typed as `TransactionReceipt` yourself:
  
  - `hash` is a `string` instead of the branded `TransactionHash`. Assigning it to a `TransactionHash` needs a cast, or `createTransactionHash()`, which also throws unless the hash is 64 hex characters.
  - `contract[].parameter` is an `object` instead of `Record<string, unknown>`, so it accepts the provider's `ISCData`. Reading a key needs a cast: `(parameter as Record<string, unknown> | undefined)?.['owner']`.
  - `receipts[].type` is optional, so it reads as `number | undefined`.

### Patch Changes

- Updated dependencies [2abb252]
- Updated dependencies [250d265]
- Updated dependencies [db10237]
- Updated dependencies [db10237]
  - @klever/connect-transactions@0.3.0
  - @klever/connect-encoding@0.2.1
  - @klever/connect-core@0.2.0
  - @klever/connect-provider@0.3.1

## 0.2.5

### Patch Changes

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
- 2bb1ee0: fix(contracts): reject malformed hex in bytecode, encoders and decoders
  
  `ContractFactory` bytecode, `hexToBytes`, `hexToBase64` and
  `decodeResultsWithMetadata` (with `'hex'` encoding) parsed hex with their own
  `parseInt` loops. An unparseable pair became `0` (`'zz'` → `[0]`), a valid prefix
  was accepted (`'7z'` → `[7]`), and the bytecode and decoder paths did not check
  the length, so a corrupted bytecode string could deploy different bytes. They now
  use `hexDecode` and throw on odd-length or non-hex input. All of them also accept
  a `0X` prefix now.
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
  - @klever/connect-transactions@0.2.0
  - @klever/connect-provider@0.3.0
  - @klever/connect-encoding@0.2.0
  - @klever/connect-core@0.1.5

## 0.2.4

### Patch Changes

- Updated dependencies [bde148e]
  - @klever/connect-transactions@0.1.8

## 0.2.3

### Patch Changes

- @klever/connect-provider@0.2.2
- @klever/connect-transactions@0.1.7

## 0.2.2

### Patch Changes

- ab9a82b: Support smart contract transaction building without a contract address for deploy-style calls.
- e65a5de: Validate smart contract addresses using the Klever VM address marker. Smart contract builders and contract instances now reject regular Klever addresses for invoke and upgrade calls. The contracts package also re-exports `isValidContractAddress`.
- Updated dependencies [ab9a82b]
- Updated dependencies [f57e9e6]
- Updated dependencies [e65a5de]
  - @klever/connect-provider@0.2.1
  - @klever/connect-transactions@0.1.6
  - @klever/connect-core@0.1.4

## 0.2.1

### Patch Changes

- Updated dependencies [4c310fc]
  - @klever/connect-transactions@0.1.5

## 0.2.0

### Minor Changes

- f734f59: feat(contracts): add ABI type mapper utilities (ABITypeMap, getCleanType, getJSType) for mapping smart contract types to JS/UI categories
- fca12aa: feat(contracts): add deploy metadata support (upgradeable, readable, payable, payableBySC)

### Patch Changes

- Updated dependencies [f667c43]
  - @klever/connect-provider@0.2.0
  - @klever/connect-transactions@0.1.4

## 0.1.4

### Patch Changes

- 5e09d0a: Fix Dependabot security alerts by updating dependencies and resolving vulnerabilities in transitive packages
- 4f27155: Remove incorrect "type": "module" from package.json to align with all other packages in the monorepo
- Updated dependencies [5e09d0a]
  - @klever/connect-core@0.1.3
  - @klever/connect-encoding@0.1.3
  - @klever/connect-provider@0.1.3
  - @klever/connect-transactions@0.1.3

## 0.1.3

### Patch Changes

- 637a53e: Replace Node.js Buffer API with browser-compatible alternatives for Web/Node compatibility
- Updated dependencies [637a53e]
  - @klever/connect-encoding@0.1.2
  - @klever/connect-transactions@0.1.2
  - @klever/connect-core@0.1.2
  - @klever/connect-provider@0.1.2

## 0.1.2

### Patch Changes

- d869790: Fix encoding of `arrayN<u8>` types in ABI encoder to accept hex strings and `Uint8Array` inputs, with proper validation for length and hex characters

## 0.1.1

### Patch Changes

- 4ee03b5: Update vite to fix security vulnerability GHSA-93m4-6634-74q7
- Updated dependencies [4ee03b5]
  - @klever/connect-core@0.1.1
  - @klever/connect-encoding@0.1.1
  - @klever/connect-provider@0.1.1
  - @klever/connect-transactions@0.1.1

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
  - @klever/connect-encoding@0.1.0
  - @klever/connect-provider@0.1.0
  - @klever/connect-transactions@0.1.0
