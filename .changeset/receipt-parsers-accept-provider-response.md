---
'@klever/connect-contracts': patch
---

The receipt parsers accept the transaction that `provider.waitForTransaction()` and `tx.wait()` return, with no cast.

**Before:** `ContractFactory.getDeployedAddress`, `parseDeployReceipt` and `parseCallReceipt` took a `TransactionReceipt` that the provider's `ITransactionResponse` was not assignable to. TypeScript needed `receipt as unknown as TransactionReceipt`.

**Now:** `TransactionReceipt` is wider, so the result can be passed as it is, after the `null` check `waitForTransaction()` needs:

- `hash` is a `string` instead of the branded `TransactionHash`.
- `receipts[].type` is optional.
- `contract[].parameter` accepts any object, including the provider's `ISCData`.

Every receipt that was accepted before is still accepted. `raw.hash` on the parsed result, and `receipt.hash` on `ContractReceiptError`, are now typed `string`.
