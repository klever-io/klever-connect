---
'@klever/connect-encoding': minor
'@klever/connect-transactions': minor
---

64-bit integer fields in the proto classes are now `bigint`, at runtime and in the types.

**Before:** the generated types said `number`, but decoding returned a protobufjs `Long` object. Without the `long` package it returned a plain number instead, which rounds above 2^53. This affected fields such as `Nonce`, `KAppFee`, `BandwidthFee`, `KDAFee.Amount`, `GasLimit`, `Block` and contract amounts.

**Now:**

- **Decoding** (`decode()`, `fromObject()`, `Transaction.fromHex()`/`fromBytes()`) returns a `bigint` for every int64/uint64 field. Values stay exact up to the full 64-bit range, and the result doesn't depend on whether the `long` package is present.
- **`build()`** also returns bigint fields, but the node's response is parsed with `response.json()`, so its 64-bit fields are JS numbers before the SDK sees them. A value above 2^53 there now throws a `RangeError` instead of being rounded silently; the same applies to `BrowserWallet.signTransaction`.
- **Input interfaces** (`IRaw`, `ITransferContract`, …) take `bigint | number`. A number must be a safe integer.
- **Out-of-range values throw** (above int64/uint64 or a negative uint64), and so do unsafe numbers and non-decimal strings, in `encode()`, `fromObject()` and the constructors. They used to be rounded or wrapped silently. `verify()` reports them. A `Long` is read with its own signedness and then range-checked, so a negative `Long` for a uint64 field throws instead of wrapping.
- **Conversion output:** `toObject()` returns bigints by default and decimal strings with `longs: String`; `toJSON()` uses `longs: String`. With `longs: Number`, a value above 2^53 now throws instead of rounding.
- **`buildProto()`** stores `Nonce`, the fees and `KDAFee.Amount` as bigints in `RawData`. Amounts and call values above 2^53 are now encoded exactly (they used to throw), and can be broadcast, since they travel inside the contract's bytes. `fees.kAppFee` and `fees.bandwidthFee` accept a bigint or a decimal string, so the fees of a transaction from `build()` can be passed straight to `buildProto()`.
- **RawData fields above 2^53** (`Nonce`, `KAppFee`, `BandwidthFee`, `KDAFee.Amount`) can be built, hashed and signed exactly, but not broadcast yet: the node's JSON format carries them as numbers, so `toJSON()` through the provider and `transactionBytesToJSON()` reject them with `Invalid <field> value`.
- **Broadcasting `toObject()` output:** the provider accepts the default bigints of `toObject()` in those fields and sends them as numbers, under the same safe-integer limit.

**Code that has to change:**

- Code that read `.low`/`.high`, called `Long` methods, or compared a decoded field with a number has to switch to bigint, for example `raw.KAppFee === 1000000n` or `Number(raw.Nonce)`.
- `JSON.stringify` can't serialize a bigint, so pass `toObject()`'s default output through `toJSON()` (decimal strings) or use `longs: String` instead. The same goes for `JSON.stringify(tx.RawData)` on a `buildProto()` transaction, whose `RawData` is a plain object holding bigints; `JSON.stringify(tx)` still works, through `toJSON()`.
- The new errors for out-of-range or unsafe values are plain `RangeError`/`TypeError`. They also come from `new Transaction(...)`, `build()`, and `getHash()`/`getTotalFee()` when a field set by hand holds such a value.
