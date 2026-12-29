# Klever Connect SDK

> **The official JavaScript/TypeScript SDK for Klever Blockchain** - A comprehensive Web3 library inspired by ethers.js, CosmJS, and @solana/web3.js

[![npm version](https://img.shields.io/npm/v/@klever/connect.svg)](https://www.npmjs.com/package/@klever/connect)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

## 🚀 Quick Start

```bash
npm install @klever/connect
# or
yarn add @klever/connect
# or
pnpm add @klever/connect
```

```typescript
import { KleverProvider, Wallet, parseKLV } from '@klever/connect'

// Connect to the network
const provider = new KleverProvider('mainnet')

// Create wallet (signer)
const wallet = new Wallet(provider, privateKey)
await wallet.connect()

// Send transaction
const result = await wallet.transfer({
  receiver: 'klv1abc...',
  amount: parseKLV('100'),
})

console.log('Transaction hash:', result.hash)
```

## 🎯 Why Klever Connect?

Built by Web3 developers, for Web3 developers. If you've used ethers.js or web3.js, you'll feel right at home.

### Key Features

- 🔐 **Offline Transaction Building** - Build and sign transactions without network access using Proto encoding
- 📦 **Modular Architecture** - Import only what you need, tree-shakeable design
- 🔷 **Full TypeScript Support** - First-class TypeScript with branded types for safety
- ⚡ **Modern Async/Await API** - Clean, promise-based interfaces
- 🔌 **Multiple Wallet Support** - Private key, mnemonic (HD), and browser extension
- ⚛️ **React Ready** - Built-in hooks and components for dApps
- 🛡️ **Security First** - Audited cryptographic operations
- 📱 **Works Everywhere** - Node.js, browsers, React Native

## 📚 Documentation

### Core Concepts

#### Provider (Read-Only Access)

Connect to Klever blockchain to read data:

```typescript
import { KleverProvider, createKleverAddress } from '@klever/connect'

const provider = new KleverProvider('mainnet')

// Read blockchain data
const balance = await provider.getBalance(createKleverAddress('klv1...'))
const block = await provider.getBlock('latest')
const tx = await provider.getTransaction(txHash)
```

#### Wallet/Signer (Write Access)

Sign and send transactions:

```typescript
import { BrowserWallet, Wallet, WalletFactory } from '@klever/connect'

// From private key
const wallet = new Wallet(provider, privateKey)

// From mnemonic (HD Wallet)
const hdWallet = await new WalletFactory(provider).fromMnemonic(mnemonic)

// Klever browser extension
const browserWallet = new BrowserWallet(provider)

// Connect a wallet before using it
await wallet.connect()
```

#### Offline Transaction Building

Build transactions without network access:

```typescript
import { TransactionBuilder, crypto, parseKLV } from '@klever/connect'

// Everything the node would fill in is given here: sender, nonce, chain ID and fees
const tx = TransactionBuilder.create()
  .sender('klv1...')
  .nonce(5)
  .transfer({ receiver: 'klv1...', amount: parseKLV('100') })
  .buildProto({
    chainId: '108', // Mainnet (testnet is '109')
    fees: { kAppFee: 1000000, bandwidthFee: 2000000 },
  })

// Sign offline, with the private key in hex
await tx.sign(crypto.importPrivateKey(privateKey))

// Broadcast later, from a connected machine
const hash = await provider.sendRawTransaction(tx.toHex())
```

`buildProto()` encodes transfers, staking (freeze, unfreeze, delegate,
undelegate, withdraw, claim), votes and smart-contract invokes and deploys.
Other contract types throw; build them with `build()`.

### Smart Contracts

```typescript
import { Contract } from '@klever/connect'

const contract = new Contract(address, abi, wallet)

// Read contract state
const balance = await contract.call('balanceOf', wallet.address)

// Send transaction
const result = await contract.invoke('transfer', recipient, amount)
await provider.waitForTransaction(result.hash) // Wait for confirmation
```

### React Integration

```tsx
import { parseKLV } from '@klever/connect-core'
import { KleverProvider, useBalance, useKlever, useTransaction } from '@klever/connect-react'

function App() {
  return (
    <KleverProvider config={{ network: 'mainnet' }}>
      <MyDApp />
    </KleverProvider>
  )
}

function MyDApp() {
  const { connect, isConnected, address } = useKlever()
  const { balance } = useBalance()
  const { sendKLV, isLoading } = useTransaction()

  if (!isConnected) return <button onClick={connect}>Connect Wallet</button>

  const handleSend = async () => {
    const result = await sendKLV('klv1recipient...', parseKLV('10'))
    console.log('Sent:', result.hash)
  }

  return (
    <div>
      <p>Account: {address}</p>
      <p>Balance: {balance?.formatted} KLV</p>
      <button onClick={handleSend} disabled={isLoading}>
        Send 10 KLV
      </button>
    </div>
  )
}
```

## 🏗️ Package Structure

The SDK is organized into focused, modular packages:

| Package                        | Description                                                           | Gzipped |
| ------------------------------ | --------------------------------------------------------------------- | ------- |
| `@klever/connect`              | Main entry point: re-exports every package below except the React one | ~1KB    |
| `@klever/connect-core`         | Core types, constants, and errors                                     | ~6KB    |
| `@klever/connect-encoding`     | Protocol Buffer encoding                                              | ~38KB   |
| `@klever/connect-crypto`       | Signing, keys, and HD wallets                                         | ~7KB    |
| `@klever/connect-provider`     | Network communication layer                                           | ~17KB   |
| `@klever/connect-transactions` | Transaction building                                                  | ~13KB   |
| `@klever/connect-contracts`    | Smart contract interactions                                           | ~18KB   |
| `@klever/connect-wallet`       | Wallet and signer implementations                                     | ~10KB   |
| `@klever/connect-react`        | React hooks and components, installed separately                      | ~5KB    |

Each size is the package's own code, without its dependencies.

### Advanced Usage - Selective Imports

```typescript
// Import only what you need for smaller bundles
import { KleverProvider } from '@klever/connect-provider'
import { NodeWallet } from '@klever/connect-wallet'
import { parseKLV } from '@klever/connect-core'
```

## 🔄 Migration Guides

### From Ethereum (ethers.js/web3.js)

```typescript
// Ethereum (ethers.js)
const provider = new ethers.JsonRpcProvider('...')
const wallet = new ethers.Wallet(privateKey, provider)
const tx = await wallet.sendTransaction({
  to: address,
  value: ethers.parseEther('1.0'),
})

// Klever (similar API)
const provider = new KleverProvider('mainnet')
const wallet = new Wallet(provider, privateKey) // the provider comes first
await wallet.connect()
const tx = await wallet.transfer({
  receiver: address,
  amount: parseKLV('1.0'),
})
```

### Key Differences from EVM Chains

- **Address Format**: Bech32 format (`klv1...`) instead of hex
- **No Gas**: Uses bandwidth/kAppFee model
- **Proto Encoding**: Transactions use Protocol Buffers
- **Native Multi-Asset**: Built-in support for multiple assets

## 🛠️ Advanced Features

### Staking Operations

```typescript
import { TXType, parseKLV } from '@klever/connect'

// Freeze KLV: this creates a bucket
await wallet.sendTransaction({
  contractType: TXType.Freeze,
  amount: parseKLV('1000'),
  kda: 'KLV',
})

// Delegate the bucket to a validator
await wallet.sendTransaction({
  contractType: TXType.Delegate,
  receiver: validatorAddress,
  bucketId,
})

// Undelegate
await wallet.sendTransaction({ contractType: TXType.Undelegate, bucketId })

// Claim staking rewards
await wallet.sendTransaction({ contractType: TXType.Claim, claimType: 0, id: 'KLV' })
```

### Asset Management

```typescript
import { TXType, parseUnits } from '@klever/connect'

// Create custom token
await wallet.sendTransaction({
  contractType: TXType.CreateAsset,
  type: 0, // 0 = fungible token, 1 = NFT collection
  name: 'MyToken',
  ticker: 'MTK',
  ownerAddress: wallet.address,
  precision: 6,
  maxSupply: parseUnits('1000000', 6),
})

// Freeze/unfreeze assets
await wallet.sendTransaction({ contractType: TXType.Freeze, amount, kda: assetId })
await wallet.sendTransaction({ contractType: TXType.Unfreeze, kda: assetId })
```

### Transaction Monitoring

```typescript
// Watch for events
provider.on('block', ({ blockNumber }) => {
  console.log('New block:', blockNumber)
})
provider.connect()

// Wait for a transaction: null when it times out
const tx = await provider.waitForTransaction(result.hash)
console.log('Status:', tx?.status)
console.log('Events:', tx?.logs?.events)
```

## 🧪 Testing

Try your code on testnet, with KLV from the faucet:

```typescript
import { KleverProvider, createKleverAddress } from '@klever/connect'

const provider = new KleverProvider('testnet')
const { txHash } = await provider.requestTestKLV(createKleverAddress('klv1...'))
await provider.waitForTransaction(txHash)
```

## 📊 Performance

- ⚡ **< 100ms** transaction building
- 🚀 **< 50ms** encoding/decoding
- 📦 **< 10KB** minimal bundle size (with tree-shaking)
- 🔄 **WebSocket** support for real-time updates

## 🔒 Security

- ✅ Audited cryptographic operations
- ✅ Secure key generation using Web Crypto API
- ✅ Constant-time operations for sensitive data
- ✅ No private keys in memory longer than necessary
- ✅ Full input validation and sanitization

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

```bash
# Clone the repo
git clone https://github.com/klever-io/klever-connect.git

# Install dependencies
pnpm install

# Run tests
pnpm test

# Build packages
pnpm build
```

## 📖 Resources

- 📚 [Full Documentation](https://docs.klever.org)
- 💬 [Forum Community](https://forum.klever.org)
- 🐛 [Issue Tracker](https://github.com/klever-io/klever-connect/issues)

## 🏆 Projects Using Klever Connect

- [KleverScan](https://kleverscan.org) - Blockchain Explorer
- [Klever Wallet](https://klever.io) - Official Wallet
- [BitcoinME](https://defi.bitcoin.me) - Decentralized Exchange on Klever Blockchain

## 📄 License

MIT License - see [LICENSE](LICENSE) for details

## 🙏 Acknowledgments

Inspired by the excellent work of:

- [ethers.js](https://github.com/ethers-io/ethers.js/)
- [CosmJS](https://github.com/cosmos/cosmjs)
- [@solana/web3.js](https://github.com/solana-labs/solana-web3.js)

---

<div align="center">
  <b>Built with ❤️ by the Klever Team</b>
  <br />
  <a href="https://klever.org">klever.org</a> •
  <a href="https://twitter.com/klever_io">Twitter</a> •
  <a href="https://github.com/klever-io">GitHub</a>
</div>
