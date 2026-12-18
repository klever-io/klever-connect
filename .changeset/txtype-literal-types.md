---
'@klever/connect-core': minor
---

The `TXType` constants have literal types. `{ contractType: TXType.Transfer, receiver, amount }` now type-checks as a `ContractRequestData`; before, every constant was typed `number`, and it needed a cast.

The values are the same. Two things no longer compile: assigning a plain `number` to `TXTypeValue`, and giving another constant to a variable declared as `let type = TXType.Transfer`. Declare that variable as `TXTypeValue`.
