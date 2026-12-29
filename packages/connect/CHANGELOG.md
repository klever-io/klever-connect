# @klever/connect

## 0.1.11

### Patch Changes

- Updated dependencies [2abb252]
- Updated dependencies [250d265]
- Updated dependencies [db10237]
- Updated dependencies [771cbc6]
- Updated dependencies [db10237]
  - @klever/connect-wallet@0.3.0
  - @klever/connect-transactions@0.3.0
  - @klever/connect-encoding@0.2.1
  - @klever/connect-contracts@0.3.0
  - @klever/connect-core@0.2.0
  - @klever/connect-crypto@0.2.2
  - @klever/connect-provider@0.3.1

## 0.1.10

### Patch Changes

- 8a486a1: chore(deps): refresh dev dependencies to clear audit advisories
  
  Published bundles are now built with tsup 8.5.1 and its updated esbuild. Vite,
  Vitest, ESLint and typescript-eslint were refreshed to clear dependency audit
  advisories. Runtime dependencies and public APIs are unchanged.
- Updated dependencies [2ff1ee2]
- Updated dependencies [30405a8]
- Updated dependencies [2bb1ee0]
- Updated dependencies [2bb1ee0]
- Updated dependencies [bffeb35]
- Updated dependencies [357ec7a]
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
  - @klever/connect-contracts@0.2.5
  - @klever/connect-crypto@0.2.1
  - @klever/connect-wallet@0.2.5
  - @klever/connect-core@0.1.5

## 0.1.9

### Patch Changes

- Updated dependencies [bde148e]
  - @klever/connect-transactions@0.1.8
  - @klever/connect-contracts@0.2.4
  - @klever/connect-wallet@0.2.4

## 0.1.8

### Patch Changes

- Updated dependencies [57108a5]
  - @klever/connect-crypto@0.2.0
  - @klever/connect-provider@0.2.2
  - @klever/connect-transactions@0.1.7
  - @klever/connect-wallet@0.2.3
  - @klever/connect-contracts@0.2.3

## 0.1.7

### Patch Changes

- Updated dependencies [ab9a82b]
- Updated dependencies [f57e9e6]
- Updated dependencies [e65a5de]
  - @klever/connect-contracts@0.2.2
  - @klever/connect-provider@0.2.1
  - @klever/connect-transactions@0.1.6
  - @klever/connect-core@0.1.4
  - @klever/connect-wallet@0.2.2
  - @klever/connect-crypto@0.1.4

## 0.1.6

### Patch Changes

- Updated dependencies [4c310fc]
  - @klever/connect-transactions@0.1.5
  - @klever/connect-contracts@0.2.1
  - @klever/connect-wallet@0.2.1

## 0.1.5

### Patch Changes

- Updated dependencies [f734f59]
- Updated dependencies [f734f59]
- Updated dependencies [f667c43]
- Updated dependencies [fca12aa]
  - @klever/connect-contracts@0.2.0
  - @klever/connect-wallet@0.2.0
  - @klever/connect-provider@0.2.0
  - @klever/connect-transactions@0.1.4

## 0.1.4

### Patch Changes

- 5e09d0a: Fix Dependabot security alerts by updating dependencies and resolving vulnerabilities in transitive packages
- Updated dependencies [5e09d0a]
- Updated dependencies [4f27155]
  - @klever/connect-core@0.1.3
  - @klever/connect-crypto@0.1.3
  - @klever/connect-encoding@0.1.3
  - @klever/connect-provider@0.1.3
  - @klever/connect-transactions@0.1.3
  - @klever/connect-contracts@0.1.4
  - @klever/connect-wallet@0.1.3

## 0.1.3

### Patch Changes

- Updated dependencies [637a53e]
  - @klever/connect-encoding@0.1.2
  - @klever/connect-contracts@0.1.3
  - @klever/connect-transactions@0.1.2
  - @klever/connect-wallet@0.1.2
  - @klever/connect-core@0.1.2
  - @klever/connect-crypto@0.1.2
  - @klever/connect-provider@0.1.2

## 0.1.2

### Patch Changes

- Updated dependencies [d869790]
  - @klever/connect-contracts@0.1.2

## 0.1.1

### Patch Changes

- 4ee03b5: Update vite to fix security vulnerability GHSA-93m4-6634-74q7
- Updated dependencies [4ee03b5]
  - @klever/connect-contracts@0.1.1
  - @klever/connect-core@0.1.1
  - @klever/connect-crypto@0.1.1
  - @klever/connect-encoding@0.1.1
  - @klever/connect-provider@0.1.1
  - @klever/connect-transactions@0.1.1
  - @klever/connect-wallet@0.1.1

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
  - @klever/connect-contracts@0.1.0
  - @klever/connect-core@0.1.0
  - @klever/connect-crypto@0.1.0
  - @klever/connect-encoding@0.1.0
  - @klever/connect-provider@0.1.0
  - @klever/connect-transactions@0.1.0
  - @klever/connect-wallet@0.1.0
