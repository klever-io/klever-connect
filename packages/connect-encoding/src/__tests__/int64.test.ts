import { readFileSync } from 'node:fs'
import { describe, it, expect, afterEach } from 'vitest'
import * as $protobuf from 'protobufjs/minimal'
import { blake2b } from '@noble/hashes/blake2b'
import { proto, Transaction, TransferContract, base64Decode } from '../index'

const fixtures = JSON.parse(
  readFileSync(
    new URL(
      '../../../connect-transactions/src/__tests__/fixtures/node-built-transactions.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as {
  cases: {
    name: string
    rawData: { Contract: { Parameter: { type_url: string; value?: string } }[] }
    nodeHash: string
  }[]
}

/** The 64-bit fields of the messages a transaction carries, as the descriptor declares them. */
const INT64_FIELDS: Record<string, string[]> = {
  Transaction: ['Block', 'GasLimit', 'GasMultiplier'],
  Raw: ['Nonce', 'KAppFee', 'BandwidthFee'],
  KDAFee: ['Amount'],
  TransferContract: ['Amount', 'KDARoyalties', 'KLVRoyalties'],
  FreezeContract: ['Amount'],
  VoteContract: ['ProposalID', 'Amount'],
}

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString('hex')

/** Every own 64-bit field of a decoded message must be a bigint. */
function expectBigints(message: object, type: string, label: string): number {
  let seen = 0
  for (const field of INT64_FIELDS[type] ?? []) {
    if (Object.hasOwnProperty.call(message, field)) {
      expect(typeof (message as Record<string, unknown>)[field], `${label} ${type}.${field}`).toBe(
        'bigint',
      )
      seen++
    }
  }
  return seen
}

describe('64-bit fields decode to bigint', () => {
  it('should decode every node-built transaction with bigint fields and re-encode it byte for byte', () => {
    let checked = 0
    for (const f of fixtures.cases) {
      const nodeBytes = Transaction.Raw.encode(Transaction.Raw.fromObject(f.rawData)).finish()
      expect(hex(blake2b(nodeBytes, { dkLen: 32 })), f.name).toBe(f.nodeHash)

      const raw = Transaction.Raw.decode(nodeBytes)
      checked += expectBigints(raw, 'Raw', f.name)
      if (raw.KDAFee) checked += expectBigints(raw.KDAFee, 'KDAFee', f.name)
      expect(hex(Transaction.Raw.encode(raw).finish()), f.name).toBe(hex(nodeBytes))

      for (const contract of f.rawData.Contract) {
        const name = contract.Parameter.type_url.split('.').pop() as string
        const cls = (proto as unknown as Record<string, { decode(b: Uint8Array): object }>)[name]
        if (!cls || !contract.Parameter.value) continue
        const decoded = cls.decode(base64Decode(contract.Parameter.value))
        checked += expectBigints(decoded, name, f.name)
      }
    }
    // The fixtures carry fees, nonces and amounts, so this checked something
    expect(checked).toBeGreaterThan(fixtures.cases.length)
  })

  it.each([
    ['2^53 + 1', 'KAppFee', 2n ** 53n + 1n],
    ['int64 max', 'KAppFee', 2n ** 63n - 1n],
    ['a negative int64', 'KAppFee', -1n],
    ['int64 min', 'BandwidthFee', -(2n ** 63n)],
    ['a uint64 above 2^63', 'Nonce', 2n ** 64n - 1n],
  ] as const)('should round-trip %s exactly', (_, field, value) => {
    const bytes = Transaction.Raw.encode({ [field]: value }).finish()
    const decoded = Transaction.Raw.decode(bytes)

    expect(decoded[field]).toBe(value)
    expect(hex(Transaction.Raw.encode(decoded).finish())).toBe(hex(bytes))
    expect(Transaction.Raw.toObject(decoded, { longs: String })[field]).toBe(value.toString())
    expect(Transaction.Raw.fromObject({ [field]: value.toString() })[field]).toBe(value)
  })

  it('should write the same varints Go writes', () => {
    // Field 13 (KAppFee): -1 is ten bytes of two's complement
    expect(hex(Transaction.Raw.encode({ KAppFee: -1n }).finish())).toBe('68ffffffffffffffffff01')
    // Field 1 (Nonce): 2^64 - 1 as a uint64 is the same ten bytes
    expect(hex(Transaction.Raw.encode({ Nonce: 2n ** 64n - 1n }).finish())).toBe(
      '08ffffffffffffffffff01',
    )
    // 2^53 + 1
    expect(hex(Transaction.Raw.encode({ KAppFee: 2n ** 53n + 1n }).finish())).toBe(
      '688180808080808010',
    )
    // A safe number encodes as the equal bigint does
    expect(hex(Transaction.Raw.encode({ KAppFee: 1000000 }).finish())).toBe(
      hex(Transaction.Raw.encode({ KAppFee: 1000000n }).finish()),
    )
  })

  it('should reject a varint longer than ten bytes, or cut short', () => {
    expect(() => Transaction.Raw.decode(Buffer.from('68ffffffffffffffffffff01', 'hex'))).toThrow(
      'invalid varint encoding',
    )
    expect(() => Transaction.Raw.decode(Buffer.from('68ffff', 'hex'))).toThrow(/index out of range/)
  })

  describe('without the long package', () => {
    const util = $protobuf.util as { Long: unknown }
    const saved = util.Long
    afterEach(() => {
      util.Long = saved
    })

    it('should still decode and encode exactly, since no field goes through Long', () => {
      util.Long = null
      const value = 2n ** 63n - 1n
      const bytes = Transaction.Raw.encode({ KAppFee: value, Nonce: 2n ** 53n + 1n }).finish()
      const decoded = Transaction.Raw.decode(bytes)

      expect(decoded.KAppFee).toBe(value)
      expect(decoded.Nonce).toBe(2n ** 53n + 1n)
    })
  })
})

describe('every generated 64-bit field', () => {
  // Found from the classes themselves: a 64-bit field's prototype default is 0n
  const found: [string, { decode(b: Uint8Array): Record<string, unknown> }, string][] = []
  const walk = (ns: Record<string, unknown>, path: string): void => {
    for (const [name, value] of Object.entries(ns)) {
      if (typeof value !== 'function') continue
      const cls = value as unknown as {
        prototype: Record<string, unknown>
        decode(b: Uint8Array): Record<string, unknown>
        encode(m: object): { finish(): Uint8Array }
      } & Record<string, unknown>
      for (const field of Object.keys(cls.prototype)) {
        if (typeof cls.prototype[field] === 'bigint') found.push([`${path}${name}`, cls, field])
      }
      walk(cls, `${path}${name}.`)
    }
  }
  walk(proto as unknown as Record<string, unknown>, '')

  it('should cover the 23 fields the build rewrote', () => {
    expect(found).toHaveLength(23)
  })

  it('should round-trip a value above 2^53 in each of them', () => {
    for (const [type, cls, field] of found) {
      const value = 2n ** 53n + 1n
      const bytes = (cls as unknown as { encode(m: object): { finish(): Uint8Array } })
        .encode({ [field]: value })
        .finish()
      expect(cls.decode(bytes)[field], `${type}.${field}`).toBe(value)
    }
  })
})

describe('64-bit field inputs', () => {
  it('should store a number given to the constructor as a bigint', () => {
    expect(new Transaction.Raw({ KAppFee: 5, Nonce: 7 })).toMatchObject({ KAppFee: 5n, Nonce: 7n })
    expect(new Transaction({ GasLimit: 9 }).GasLimit).toBe(9n)
  })

  it('should read bigints, safe numbers, decimal strings and Long-shaped objects in fromObject', () => {
    expect(Transaction.Raw.fromObject({ KAppFee: 5n }).KAppFee).toBe(5n)
    expect(Transaction.Raw.fromObject({ KAppFee: 5 }).KAppFee).toBe(5n)
    expect(Transaction.Raw.fromObject({ KAppFee: '-5' }).KAppFee).toBe(-5n)
    // A Long: low/high words, as JSON.stringify(Long) wrote them before
    expect(Transaction.Raw.fromObject({ KAppFee: { low: 1, high: 1 } }).KAppFee).toBe(
      2n ** 32n + 1n,
    )
    expect(Transaction.Raw.fromObject({ KAppFee: { low: -1, high: -1 } }).KAppFee).toBe(-1n)
    expect(Transaction.Raw.fromObject({ Nonce: { low: -1, high: -1 } }).Nonce).toBe(2n ** 64n - 1n)
  })

  it('should read a Long with its own signedness and range-check it against the field', () => {
    // An unsigned Long of 2^64 - 1 fits a uint64, and a signed Long of -1 an int64
    expect(Transaction.Raw.fromObject({ Nonce: { low: -1, high: -1, unsigned: true } }).Nonce).toBe(
      2n ** 64n - 1n,
    )
    expect(
      Transaction.Raw.fromObject({ KAppFee: { low: -1, high: -1, unsigned: false } }).KAppFee,
    ).toBe(-1n)
    // Neither is reinterpreted as the other field's type
    expect(() =>
      Transaction.Raw.fromObject({ Nonce: { low: -1, high: -1, unsigned: false } }),
    ).toThrow(/out of range for uint64/)
    expect(() =>
      Transaction.Raw.fromObject({ KAppFee: { low: -1, high: -1, unsigned: true } }),
    ).toThrow(/out of range for int64/)
  })

  it('should reject a Long whose words are wider than 32 bits', () => {
    expect(() => Transaction.Raw.fromObject({ KAppFee: { low: 2 ** 32, high: 0 } })).toThrow(
      /32-bit/,
    )
    expect(() => Transaction.Raw.fromObject({ KAppFee: { low: 0, high: -(2 ** 31) - 1 } })).toThrow(
      /32-bit/,
    )
  })

  it.each([
    ['an unsafe number', { KAppFee: 2 ** 53 }, /safe integer/],
    ['a fraction', { KAppFee: 1.5 }, /safe integer/],
    ['a string that is not decimal', { KAppFee: '12abc' }, /decimal string/],
    ['a hex string', { KAppFee: '0x10' }, /decimal string/],
    ['a value above int64', { KAppFee: 2n ** 63n }, /out of range for int64/],
    ['a negative uint64', { Nonce: -1n }, /out of range for uint64/],
    ['a value above uint64', { Nonce: 2n ** 64n }, /out of range for uint64/],
  ])('should reject %s rather than round or wrap it', (_, value, error) => {
    expect(() => Transaction.Raw.fromObject(value)).toThrow(error)
    expect(() => Transaction.Raw.encode(value as Record<string, unknown>).finish()).toThrow(error)
    expect(Transaction.Raw.verify(value)).toMatch(/integer\|bigint expected/)
  })

  it('should accept bigints in verify', () => {
    expect(Transaction.Raw.verify({ KAppFee: 2n ** 63n - 1n, Nonce: 2n ** 64n - 1n })).toBeNull()
  })

  it('should write decimal strings in toJSON and refuse an unsafe number for longs: Number', () => {
    const raw = Transaction.Raw.decode(
      Transaction.Raw.encode({ KAppFee: 2n ** 53n + 1n, Nonce: 3n }).finish(),
    )

    expect(raw.toJSON()).toMatchObject({ KAppFee: '9007199254740993', Nonce: '3' })
    expect(Transaction.Raw.toObject(new Transaction.Raw({ Nonce: 3 }), { longs: Number })).toEqual({
      Nonce: 3,
    })
    expect(() => Transaction.Raw.toObject(raw, { longs: Number })).toThrow(/not a safe integer/)
    expect(Transaction.Raw.toObject(raw).KAppFee).toBe(2n ** 53n + 1n)
    expect(Transaction.Raw.toObject(raw, { defaults: true, longs: String }).BandwidthFee).toBe('0')
  })

  it('should decode a contract amount above 2^53 exactly', () => {
    const amount = 2n ** 62n + 3n
    const bytes = TransferContract.encode({ Amount: amount }).finish()

    expect(TransferContract.decode(bytes).Amount).toBe(amount)
  })
})
