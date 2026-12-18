---
'@klever/connect-wallet': minor
'@klever/connect-transactions': minor
'@klever/connect-react': minor
---

Every wallet builds a transaction the same way: `TransactionBuilder` through the provider. `BrowserWallet` in extension mode now uses the extension only to sign.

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
