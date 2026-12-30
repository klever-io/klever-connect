---
'@klever/connect-transactions': patch
'@klever/connect-wallet': patch
---

- `TransactionBuilder.buildProto()` copies `Uint8Array` data entries. Changing the array after building no longer changes the transaction, which broke a signature already made.
- `sendTransaction()` ignores an empty `data` array on the contract, as it does an empty string. Next to `txData`, it used to throw "Pass the call data in txData or on the contract, not both".
