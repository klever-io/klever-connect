---
'@klever/connect-contracts': minor
---

The receipt parsers accept the transaction that `provider.waitForTransaction()` and `tx.wait()` return, with no cast.

**Before:** `ContractFactory.getDeployedAddress`, `parseDeployReceipt` and `parseCallReceipt` took a `TransactionReceipt` that the provider's `ITransactionResponse` was not assignable to. TypeScript needed `receipt as unknown as TransactionReceipt`.

**Now:** `TransactionReceipt` is wider, so the result can be passed as it is, after the `null` check `waitForTransaction()` needs. Every receipt that was accepted before is still accepted.

**Reading a `TransactionReceipt` gives wider types**, for example `raw` on the parsed result, `receipt` on `ContractReceiptError`, or a value you typed as `TransactionReceipt` yourself:

- `hash` is a `string` instead of the branded `TransactionHash`. Assigning it to a `TransactionHash` needs a cast, or `createTransactionHash()`, which also throws unless the hash is 64 hex characters.
- `contract[].parameter` is an `object` instead of `Record<string, unknown>`, so it accepts the provider's `ISCData`. Reading a key needs a cast: `(parameter as Record<string, unknown> | undefined)?.['owner']`.
- `receipts[].type` is optional, so it reads as `number | undefined`.
