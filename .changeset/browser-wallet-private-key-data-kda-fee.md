---
'@klever/connect-wallet': patch
'@klever/connect-transactions': patch
---

`BrowserWallet.buildTransaction()` in private key mode now sends `txData` and `options.kdaFee` to the node.

**Before:** without the extension, `buildTransaction(contracts, txData, { kdaFee })` built the transaction from the contracts, the sender and the nonce only. A memo or smart contract call data in `txData` was dropped without an error, and the fee was paid in KLV instead of the asset asked for. Extension mode already passed both on.

**Now:**

- `txData` reaches the node exactly as in extension mode: each entry is base64-encoded, as the extension takes it, and is sent as is. In private key mode an entry must decode to UTF-8 text (smart contract calls such as `func@args` and text memos do); any other entry, such as plain text that was not base64-encoded, is refused with an error instead of being sent altered.
- `options.kdaFee` makes the transaction pay its fees in that asset. `'KLV'` keeps the fees in KLV, as the node reads it.
- `TransactionBuilder.kdaFee()` takes the asset ID alone, `kdaFee({ kda: 'KFI' })`, since `build()` sends only the asset ID and the node computes the amount. `buildProto()` still needs `amount` and throws without it.
