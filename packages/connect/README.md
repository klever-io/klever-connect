# @klever/connect

The official JavaScript SDK for interacting with Klever Blockchain - a unified, developer-friendly interface inspired by industry leaders like ethers.js, CosmJS, and @solana/web3.js.

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [What's Included](#whats-included)
- [Choosing the Right Package](#choosing-the-right-package)
- [Complete Example](#complete-example)
- [Architecture Overview](#architecture-overview)
- [Migration from Other SDKs](#migration-from-other-sdks)
- [Key Features](#key-features)
- [Documentation](#documentation)

## Installation

```bash
npm install @klever/connect
# or
yarn add @klever/connect
# or
pnpm add @klever/connect
```

## Quick Start

Get started with a simple transfer in just a few lines:

```typescript
import { KleverProvider, Wallet, parseKLV } from '@klever/connect'

// 1. Connect to the network
const provider = new KleverProvider('testnet')

// 2. Create a wallet
const wallet = new Wallet(provider, privateKey)
await wallet.connect()

// 3. Send KLV
const { hash } = await wallet.transfer({
  receiver: 'klv1fpwjz234gy8aaae3gx0e8q9f52vymzzn3z5q0s5h60pvktzx0n0qwvtux5',
  amount: parseKLV('100'),
})

// 4. Wait for confirmation: null when it times out
const tx = await provider.waitForTransaction(hash)
console.log(`Transaction ${hash}: ${tx?.status ?? 'not confirmed in time'}`)
```

## What's Included

The `@klever/connect` package is a **meta-package** that re-exports the main functionality of the SDK's modular sub-packages. Think of it as your one-stop-shop for everything Klever blockchain.

### Core Packages

#### [@klever/connect-core](../connect-core/README.md)

**Foundation layer** - Core types, branded types, errors, constants, and utilities

```typescript
import {
  parseKLV,
  formatKLV,
  createKleverAddress,
  KleverError,
  createLogger,
} from '@klever/connect'
import type { KleverAddress, TransactionHash } from '@klever/connect'
```

**Use cases:**

- Type-safe address and hash handling
- KLV amount parsing and formatting
- Custom error handling
- Logging and debugging
- Environment detection

---

#### [@klever/connect-provider](../connect-provider/README.md)

**Network layer** - Blockchain communication and data fetching

```typescript
import { KleverProvider, createKleverAddress } from '@klever/connect'

const provider = new KleverProvider('mainnet')
const address = createKleverAddress('klv1...')
const balance = await provider.getBalance(address)
const account = await provider.getAccount(address)
```

**Use cases:**

- Reading blockchain data
- Account and balance queries
- Block and transaction information
- Network configuration
- Transaction broadcasting

---

#### [@klever/connect-transactions](../connect-transactions/README.md)

**Transaction layer** - Transaction building, with the node or offline

```typescript
import { TransactionBuilder, parseKLV } from '@klever/connect'

const tx = await TransactionBuilder.create(provider)
  .sender(myAddress)
  .transfer({
    receiver: recipientAddress,
    amount: parseKLV('100'),
  })
  .build()
```

**Use cases:**

- Building transactions offline
- All transaction types (transfer, freeze, delegate, etc.)
- Nonce and fee management
- Multi-operation transactions

---

#### [@klever/connect-wallet](../connect-wallet/README.md)

**Wallet layer** - Key management and transaction signing

```typescript
import { Wallet, BrowserWallet, createWallet } from '@klever/connect'

// Node.js environment
const wallet = new Wallet(provider, privateKey)

// Browser environment, with the Klever extension
const browserWallet = new BrowserWallet(provider)

// Auto-detect environment
const autoWallet = await createWallet({ provider, privateKey })

// Connect a wallet before using it
await wallet.connect()
```

**Use cases:**

- Private key management
- Transaction signing
- Browser and Node.js support
- HD wallets from a mnemonic, with `WalletFactory.fromMnemonic()`
- Hardware wallet integration (coming soon)

---

#### [@klever/connect-contracts](../connect-contracts/README.md)

**Smart contract layer** - ABI-based contract interactions

```typescript
import { Contract, parseKLV } from '@klever/connect'

const contract = new Contract(contractAddress, abi, wallet)

// Call read-only function
const balance = await contract.call('balanceOf', userAddress)

// Invoke state-changing function
const { hash } = await contract.invoke('transfer', recipient, parseKLV('50'))
const tx = await provider.waitForTransaction(hash)

// Read the events it emitted
const events = contract.parseEvents(tx?.logs)
```

**Use cases:**

- Smart contract deployment
- Contract function calls (read and write)
- Event parsing and filtering
- Type-safe contract interactions

---

#### [@klever/connect-crypto](../connect-crypto/README.md)

**Cryptography layer** - Low-level cryptographic operations

```typescript
import { crypto, generateKeyPair, verifySignature } from '@klever/connect'

// Generate new key pair
const { privateKey, publicKey } = await generateKeyPair()

// Sign data
const data = new TextEncoder().encode('Hello, Klever!')
const signature = await crypto.signMessage(data, privateKey)

// Verify signature
const isValid = await verifySignature(data, signature.bytes, publicKey.bytes)
```

**Use cases:**

- Key pair generation
- Message signing and verification
- PEM file handling
- Low-level cryptographic operations

---

#### [@klever/connect-encoding](../connect-encoding/README.md)

**Encoding layer** - Protocol Buffer encoding/decoding

```typescript
import { Transaction } from '@klever/connect'
import { base64Encode } from '@klever/connect-encoding'

// A transaction to its Protocol Buffer bytes, in hex, and back
const hex = transaction.toHex()
const decoded = Transaction.fromHex(hex)

// Transaction data for wallet.sendTransaction(), such as a smart contract call
const txData = [base64Encode(new TextEncoder().encode('functionName@<hexArg1>'))]
```

**Use cases:**

- Protocol Buffer encoding/decoding
- Transaction serialization
- Binary data handling

---

#### [@klever/connect-react](../connect-react/README.md)

**React layer** - React hooks and components

```tsx
import { parseKLV } from '@klever/connect'
import { useBalance, useTransaction } from '@klever/connect-react'

function MyComponent({ recipient }: { recipient: string }) {
  const { balance } = useBalance()
  const { sendKLV } = useTransaction()

  return (
    <div>
      <p>Balance: {balance?.formatted} KLV</p>
      <button onClick={() => sendKLV(recipient, parseKLV('10'))}>Send 10 KLV</button>
    </div>
  )
}
```

**Use cases:**

- React dApp development
- State management for balances and transactions
- Staking operations UI
- Real-time transaction monitoring

**Note:** Install separately with `npm install @klever/connect-react` (not included in the main package to keep bundle size small for non-React projects)

## Choosing the Right Package

### Should I use `@klever/connect` or individual packages?

#### Use `@klever/connect` (unified package) when:

✅ **You're building a complete dApp**

```typescript
// Everything in one import
import { KleverProvider, Wallet, Contract, parseKLV } from '@klever/connect'
```

✅ **You want the simplest developer experience**

- Single package to install and update
- No need to manage multiple versions
- All exports in one place

✅ **Bundle size is not a critical concern**

- Server-side applications
- Desktop apps (Electron)
- Internal tools

#### Use individual packages when:

✅ **You need minimal bundle size**

```typescript
// Only import what you need
import { parseKLV } from '@klever/connect-core'
import { KleverProvider } from '@klever/connect-provider'
```

✅ **You're building a library**

- Avoid forcing users to install unused dependencies
- Better dependency management

✅ **You only need specific functionality**

- Backend service that only reads data → `@klever/connect-provider`
- Utility library for address validation → `@klever/connect-core`
- Transaction signing service → `@klever/connect-crypto` + `@klever/connect-transactions`

### Bundle Size Comparison

| Package                        | Gzipped     | What's Included                       |
| ------------------------------ | ----------- | ------------------------------------- |
| `@klever/connect-core`         | ~6 KB       | Types, utilities, errors              |
| `@klever/connect-provider`     | ~17 KB      | Network communication                 |
| `@klever/connect-transactions` | ~13 KB      | Transaction building                  |
| `@klever/connect-wallet`       | ~10 KB      | Wallet management                     |
| `@klever/connect-contracts`    | ~18 KB      | Smart contracts                       |
| `@klever/connect-crypto`       | ~7 KB       | Cryptographic operations              |
| `@klever/connect-encoding`     | ~38 KB      | Protocol buffers                      |
| **Full SDK (@klever/connect)** | **~110 KB** | Everything above, and its entry point |

Each size is the package's own code, without third-party dependencies.

**Tree-shaking benefits:**
Modern bundlers (webpack 5+, Vite, esbuild) can tree-shake unused exports from `@klever/connect`, so you only pay for what you use!

```typescript
// Only KleverProvider code is included in your bundle
import { KleverProvider } from '@klever/connect'
```

## Complete Example

Here's a complete dApp example showing how all packages work together:

```typescript
import {
  Contract,
  ContractFactory,
  KleverError,
  KleverProvider,
  TransactionBuilder,
  createKleverAddress,
  createLogger,
  createWallet,
  formatKLV,
  parseKLV,
  parseUnits,
} from '@klever/connect'
import type { ContractABI } from '@klever/connect'

// Enable logging
const logger = createLogger('my-dapp', { level: 'info' })

// 1. Setup provider
const provider = new KleverProvider({ network: 'testnet', timeout: 30000 })

// 2. Create wallet: a NodeWallet in Node.js, a BrowserWallet in a browser
const wallet = await createWallet({ provider, privateKey })
await wallet.connect()
logger.info(`Wallet address: ${wallet.address}`)

// 3. Check balance
const account = await provider.getAccount(createKleverAddress(wallet.address))
logger.info(`Balance: ${formatKLV(account.balance)} KLV`)

// Wait for a transaction. It can fail on chain, so check its status too
async function confirm(hash: string) {
  const tx = await provider.waitForTransaction(hash) // null when it times out
  if (!tx) throw new Error(`Transaction ${hash} was not confirmed in time`)
  logger.info(`Transaction ${hash}: ${tx.status} in block ${tx.blockNum}`)
  return tx
}

// 4. Send a simple transfer: the wallet builds, signs and broadcasts it
async function sendKLV(receiver: string, amount: bigint) {
  const { hash } = await wallet.transfer({ receiver, amount })
  return confirm(hash)
}

// 5. Deploy a smart contract
async function deployContract(abi: ContractABI, bytecode: string, ...constructorArgs: unknown[]) {
  const factory = new ContractFactory(abi, bytecode, wallet)
  const pending = await factory.deploy(...constructorArgs)

  // The address is only known once the deployment is confirmed
  const { hash } = pending.deployTransaction as { hash: string }
  const contract = factory.attach(ContractFactory.getDeployedAddress(await confirm(hash)))

  logger.info(`Contract deployed at: ${contract.address}`)
  return contract
}

// 6. Interact with a smart contract
async function interactWithContract(contractAddress: string, abi: ContractABI) {
  const contract = new Contract(contractAddress, abi, wallet)

  // Read data (no fee)
  const name = await contract.call('name')
  const totalSupply = await contract.call('totalSupply')
  logger.info(`Token: ${name}, Total Supply: ${totalSupply}`)

  // Write data (sends a transaction)
  const { hash } = await contract.invoke('transfer', 'klv1recipient...', parseKLV('100'))
  const tx = await confirm(hash)

  // Parse events
  for (const event of contract.parseEvents(tx.logs)) {
    logger.info(`Event: ${event.identifier}`, event.topics)
  }
  return tx
}

// 7. Advanced: Multi-operation transaction
async function complexTransaction() {
  const tx = await TransactionBuilder.create(provider)
    .sender(wallet.address)
    .transfer({ receiver: 'klv1recipient1...', amount: parseKLV('50') })
    .transfer({ receiver: 'klv1recipient2...', amount: parseUnits('30', 6), kda: 'MY-TOKEN' })
    .freeze({ amount: parseKLV('100'), kda: 'KLV' })
    .build()

  const signedTx = await wallet.signTransaction(tx)
  return confirm(await provider.sendRawTransaction(signedTx))
}

// 8. Error handling: every SDK error class is a KleverError with a code
async function main() {
  try {
    await sendKLV('klv1fpwjz234gy8aaae3gx0e8q9f52vymzzn3z5q0s5h60pvktzx0n0qwvtux5', parseKLV('10'))
    await complexTransaction()
    logger.info('All operations completed!')
  } catch (error) {
    if (error instanceof KleverError) {
      // Such as WALLET_ERROR, NETWORK_ERROR or VALIDATION_ERROR
      logger.error(`${error.code}: ${error.message}`)
    } else {
      logger.error('Failed:', error)
    }
  }
}

await main()
```

### React dApp Example

```tsx
import { parseKLV } from '@klever/connect'
import { KleverProvider, useBalance, useKlever, useTransaction } from '@klever/connect-react'

// 1. Wrap your app
function App() {
  return (
    <KleverProvider config={{ network: 'testnet' }}>
      <DApp />
    </KleverProvider>
  )
}

// 2. Use hooks in components
function DApp() {
  const { connect, isConnected } = useKlever()
  const { balance, isLoading: balanceLoading } = useBalance()
  const { sendKLV, isLoading: txLoading } = useTransaction({
    onSuccess: (receipt) => {
      console.log('Transaction sent:', receipt.hash)
    },
    onError: (error) => {
      console.error('Transaction failed:', error)
    },
  })

  if (!isConnected) return <button onClick={connect}>Connect Wallet</button>

  return (
    <div>
      <h1>My Klever dApp</h1>
      {balanceLoading ? <p>Loading balance...</p> : <p>Balance: {balance?.formatted} KLV</p>}
      <button onClick={() => sendKLV('klv1recipient...', parseKLV('10'))} disabled={txLoading}>
        {txLoading ? 'Sending...' : 'Send 10 KLV'}
      </button>
    </div>
  )
}
```

## Architecture Overview

The SDK follows a layered architecture where each package has a specific responsibility:

```
┌─────────────────────────────────────────────────┐
│           @klever/connect (Unified API)         │
│          Re-exports everything below            │
└─────────────────────────────────────────────────┘
                      │
         ┌────────────┼────────────┐
         ▼            ▼            ▼
┌─────────────┐ ┌──────────┐ ┌──────────────┐
│   React     │ │ Wallet   │ │  Contracts   │
│   Layer     │ │  Layer   │ │    Layer     │
└─────────────┘ └──────────┘ └──────────────┘
         │            │            │
         └────────────┼────────────┘
                      ▼
         ┌────────────────────────┐
         │    Transaction Layer   │
         │  (Transaction Builder) │
         └────────────────────────┘
                      │
         ┌────────────┼────────────┐
         ▼            ▼            ▼
┌─────────────┐ ┌──────────┐ ┌──────────┐
│  Provider   │ │  Crypto  │ │ Encoding │
│    Layer    │ │   Layer  │ │   Layer  │
└─────────────┘ └──────────┘ └──────────┘
         │            │            │
         └────────────┼────────────┘
                      ▼
         ┌────────────────────────┐
         │      Core Layer        │
         │  (Types, Errors, Utils)│
         └────────────────────────┘
```

### Design Principles

1. **Layered Architecture** - Clear separation of concerns
2. **Offline-First** - Build transactions without network connectivity
3. **Type Safety** - Full TypeScript with branded types for addresses, hashes, etc.
4. **Modular** - Use only what you need
5. **Provider/Signer Pattern** - Familiar to Ethereum developers (inspired by ethers.js)
6. **Proto-Based** - Native Protocol Buffer support for Klever's transaction format
7. **Environment Agnostic** - Works in Node.js, browsers, and React Native

### Data Flow

```
User Input → Core (Validation) → Transaction Builder (Build) →
Crypto (Sign) → Encoding (Serialize) → Provider (Broadcast) →
Provider (Poll) → Core (Parse) → User Output
```

### Package Dependencies

```
connect-react → connect-wallet → connect-transactions → connect-provider
                                           ↓                    ↓
connect-contracts → connect-encoding → connect-crypto → connect-core
```

## Migration from Other SDKs

### Coming from ethers.js?

The SDK is heavily inspired by ethers.js - you'll feel right at home!

| ethers.js                                | @klever/connect                           | Notes                                                 |
| ---------------------------------------- | ----------------------------------------- | ----------------------------------------------------- |
| `new ethers.providers.JsonRpcProvider()` | `new KleverProvider()`                    | Similar provider pattern                              |
| `new ethers.Wallet(pk, provider)`        | `new Wallet(provider, pk)`                | The provider comes first; call `connect()` before use |
| `ethers.utils.parseEther('1.0')`         | `parseKLV('1.0')`                         | Parse human-readable amounts                          |
| `ethers.utils.formatEther(wei)`          | `formatKLV(amount)`                       | Format to human-readable                              |
| `provider.getBalance(address)`           | `provider.getBalance(address)`            | Same method name                                      |
| `wallet.sendTransaction({ to, value })`  | `wallet.transfer({ receiver, amount })`   | `sendTransaction()` takes any contract type           |
| `contract.balanceOf(address)`            | `contract.call('balanceOf', address)`     | `contract.balanceOf(address)` works too               |
| `contract.transfer(to, amount)`          | `contract.invoke('transfer', to, amount)` | `contract.transfer(to, amount)` works too             |

**Key Differences:**

```typescript
// ethers.js - Gas-based fee system
const tx = await wallet.sendTransaction({
  to: recipient,
  value: ethers.utils.parseEther('1.0'),
  gasLimit: 21000,
  gasPrice: ethers.utils.parseUnits('10', 'gwei'),
})

// @klever/connect - Bandwidth and kApp fees (no gas)
const tx = await wallet.transfer({
  receiver: recipient,
  amount: parseKLV('1.0'),
  // No gas parameters needed!
})
```

### Coming from web3.js?

| web3.js                            | @klever/connect                   | Notes                |
| ---------------------------------- | --------------------------------- | -------------------- |
| `new Web3(provider)`               | `new KleverProvider()`            | Provider setup       |
| `web3.eth.accounts.create()`       | `await generateKeyPair()`         | Generate new account |
| `web3.eth.getBalance(address)`     | `provider.getBalance(address)`    | Get account balance  |
| `web3.eth.sendTransaction(tx)`     | `provider.sendRawTransaction(tx)` | Send transaction     |
| `web3.utils.toWei('1', 'ether')`   | `parseKLV('1')`                   | Parse amounts        |
| `web3.utils.fromWei(wei, 'ether')` | `formatKLV(amount)`               | Format amounts       |

### Coming from @solana/web3.js?

| @solana/web3.js                 | @klever/connect                                                      | Notes              |
| ------------------------------- | -------------------------------------------------------------------- | ------------------ |
| `new Connection(endpoint)`      | `new KleverProvider({ network })`                                    | Network connection |
| `Keypair.generate()`            | `await generateKeyPair()`                                            | Generate key pair  |
| `connection.getBalance(pubkey)` | `provider.getBalance(address)`                                       | Get balance        |
| `transaction.add(instruction)`  | `builder.transfer().freeze()`                                        | Multi-operation tx |
| `sendAndConfirmTransaction()`   | `provider.waitForTransaction(await provider.sendRawTransaction(tx))` | Send and wait      |

### Coming from CosmJS?

| CosmJS                                      | @klever/connect                               | Notes                |
| ------------------------------------------- | --------------------------------------------- | -------------------- |
| `SigningStargateClient.connectWithSigner()` | `new Wallet(provider, pk)`                    | Connect wallet       |
| `client.signAndBroadcast()`                 | `tx.sign()` + `provider.sendRawTransaction()` | Sign and send        |
| `MsgSend`                                   | `builder.transfer()`                          | Transfer message     |
| `MsgDelegate`                               | `builder.delegate()`                          | Delegate message     |
| Proto encoding                              | `builder.buildProto()`                        | Native proto support |

## Key Features

✅ **Developer-First Design**

- Clean, intuitive API inspired by ethers.js
- Comprehensive TypeScript support with branded types
- Excellent IDE autocomplete and type inference

✅ **Offline-First Architecture**

- Build and encode transactions without network
- Sign transactions offline for security
- Only network needed for broadcasting and queries

✅ **Type Safety**

- Branded types prevent mixing addresses, hashes, and strings
- Compile-time validation of transaction parameters
- Full IntelliSense support

✅ **Modular & Tree-Shakeable**

- Import only what you need
- Optimized bundle sizes
- Zero unused code in production

✅ **React-Ready**

- Built-in hooks for common operations
- Context provider for global state
- Real-time balance and transaction monitoring

✅ **Multi-Environment**

- Node.js, Browser, React Native support
- Auto-detection of environment
- Platform-specific optimizations

✅ **Production-Ready**

- Comprehensive error handling
- Automatic retry logic
- Request caching and optimization
- Extensive test coverage

✅ **Protocol Buffer Native**

- Efficient binary encoding
- Full Klever transaction type support
- Metadata preservation

## Documentation

### Package Documentation

- [Core Types & Utilities](../connect-core/README.md)
- [Provider & Network](../connect-provider/README.md)
- [Transaction Building](../connect-transactions/README.md)
- [Wallet Management](../connect-wallet/README.md)
- [Smart Contracts](../connect-contracts/README.md)
- [Cryptography](../connect-crypto/README.md)
- [Protocol Encoding](../connect-encoding/README.md)
- [React Hooks](../connect-react/README.md)

### API Reference

Full API documentation available at [docs.klever.org/javascript-sdk](https://docs.klever.org/javascript-sdk)

### Examples

See the [examples/](../../examples) directory:

- **common/** - Flows that run in Node.js and browsers
- **nodejs/** - Server-side and CLI flows
- **reactjs/** - React dApps with the browser extension

## Support & Community

- 📚 [Documentation](https://docs.klever.org/javascript-sdk)
- 💬 [Discord](https://discord.gg/klever)
- 🐦 [Twitter](https://twitter.com/klever_io)
- 🐛 [Issue Tracker](https://github.com/klever-io/klever-connect/issues)
- 📖 [Changelog](./CHANGELOG.md)

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](../../CONTRIBUTING.md) for details.

## License

MIT License - see [LICENSE](../../LICENSE) for details

---

Made with ❤️ by the Klever team
