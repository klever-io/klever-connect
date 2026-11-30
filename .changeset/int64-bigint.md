---
'@klever/connect-encoding': minor
'@klever/connect-transactions': minor
---

64-bit integer fields in the proto classes are now `bigint`, at runtime and in the types.

**Before:** the generated types said `number`, but decoding returned a protobufjs `Long` object. Without the `long` package it returned a plain number instead, which rounds above 2^53. This affected fields such as `Nonce`, `KAppFee`, `BandwidthFee`, `KDAFee.Amount`, `GasLimit`, `Block` and contract amounts.

**Now:**

- **Decoding** (`decode()`, `fromObject()`, `Transaction.fromHex()`/`fromBytes()`, `build()`) returns a `bigint` for every int64/uint64 field. Values stay exact up to the full 64-bit range, and the result doesn't depend on whether the `long` package is present.
- **Input interfaces** (`IRaw`, `ITransferContract`, …) take `bigint | number`. A number must be a safe integer.
- **Out-of-range values throw** (above int64/uint64 or a negative uint64), and so do unsafe numbers and non-decimal strings, in `encode()`, `fromObject()` and the constructors. They used to be rounded or wrapped silently. `verify()` reports them.
- **Conversion output:** `toObject()` returns bigints by default and decimal strings with `longs: String`; `toJSON()` uses `longs: String`. With `longs: Number`, a value above 2^53 now throws instead of rounding.
- **`buildProto()`** stores `Nonce`, the fees and `KDAFee.Amount` as bigints in `RawData`. Amounts, call values and fees above 2^53 are now encoded exactly (they used to throw). `fees.kAppFee` and `fees.bandwidthFee` accept a bigint or a decimal string, so the fees of a transaction from `build()` can be passed straight to `buildProto()`.

**Code that has to change:**

- Code that read `.low`/`.high`, called `Long` methods, or compared a decoded field with a number has to switch to bigint, for example `raw.KAppFee === 1000000n` or `Number(raw.Nonce)`.
- `JSON.stringify` can't serialize a bigint, so pass `toObject()`'s default output through `toJSON()` (decimal strings) or use `longs: String` instead.
- The new errors for out-of-range or unsafe values are plain `RangeError`/`TypeError`. They also come from `new Transaction(...)` and from `getHash()` when a field set by hand holds such a value.
