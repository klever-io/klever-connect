# @klever/connect-wallet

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
- Updated dependencies [2abb252]
- Updated dependencies [250d265]
- Updated dependencies [db10237]
- Updated dependencies [db10237]
  - @klever/connect-transactions@0.3.0
  - @klever/connect-encoding@0.2.1
  - @klever/connect-core@0.2.0
  - @klever/connect-crypto@0.2.2
  - @klever/connect-provider@0.3.1

## 0.2.5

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
- 357ec7a: fix(wallet): stop treating a numeric KLV chain code as a chain switch. The extension renumbered its chains (KLV 1 → 38, and 1 is now TRX), so `BrowserWallet` disconnected itself right after connecting. Numeric codes are now decided by the account address. Also exports the `KleverHubAccountEvent` type used by `KleverHub.onAccountChanged`.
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
  - @klever/connect-crypto@0.2.1
  - @klever/connect-core@0.1.5

## 0.2.4

### Patch Changes

- Updated dependencies [bde148e]
  - @klever/connect-transactions@0.1.8

## 0.2.3

### Patch Changes

- Updated dependencies [57108a5]
  - @klever/connect-crypto@0.2.0
  - @klever/connect-provider@0.2.2
  - @klever/connect-transactions@0.1.7

## 0.2.2

### Patch Changes

- Updated dependencies [ab9a82b]
- Updated dependencies [f57e9e6]
- Updated dependencies [e65a5de]
  - @klever/connect-provider@0.2.1
  - @klever/connect-transactions@0.1.6
  - @klever/connect-core@0.1.4
  - @klever/connect-crypto@0.1.4

## 0.2.1

### Patch Changes

- Updated dependencies [4c310fc]
  - @klever/connect-transactions@0.1.5

## 0.2.0

### Minor Changes

- f734f59: fix(wallet): update validateSignature to accept separate message, signature, and address parameters matching KleverWeb extension API

### Patch Changes

- Updated dependencies [f667c43]
  - @klever/connect-provider@0.2.0
  - @klever/connect-transactions@0.1.4

## 0.1.3

### Patch Changes

- 5e09d0a: Fix Dependabot security alerts by updating dependencies and resolving vulnerabilities in transitive packages
- Updated dependencies [5e09d0a]
  - @klever/connect-core@0.1.3
  - @klever/connect-crypto@0.1.3
  - @klever/connect-encoding@0.1.3
  - @klever/connect-provider@0.1.3
  - @klever/connect-transactions@0.1.3

## 0.1.2

### Patch Changes

- 637a53e: Replace Node.js Buffer API with browser-compatible alternatives for Web/Node compatibility
- Updated dependencies [637a53e]
  - @klever/connect-encoding@0.1.2
  - @klever/connect-transactions@0.1.2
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
  - @klever/connect-crypto@0.1.0
  - @klever/connect-encoding@0.1.0
  - @klever/connect-provider@0.1.0
  - @klever/connect-transactions@0.1.0
