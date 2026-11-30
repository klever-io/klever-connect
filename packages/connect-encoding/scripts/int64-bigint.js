/**
 * Rewrites the pbjs static module so every int64/uint64 field is a `bigint`.
 *
 * pbjs reads and writes 64-bit integers through protobufjs's `Long`, and only
 * when it finds the `long` package at runtime; otherwise it falls back to plain
 * numbers, which round above 2^53. Its `--force-number` flag changes the
 * declared types but not the decoder. The generated code is regular, so each of
 * the six places a 64-bit field appears (prototype default, encode, decode,
 * verify, fromObject, toObject) is replaced here with calls to helpers that
 * convert to and from bigint directly, with no `Long` involved.
 *
 * Every pattern must match once per 64-bit field the descriptor declares, and no
 * `Long` reference may survive; otherwise the build fails, so a protobufjs
 * upgrade that changes the generated code can't silently skip a field.
 */

const protobuf = require('protobufjs')

/** Inserted after the `$Reader`/`$Writer`/`$util` aliases. */
const HELPERS = `
// 64-bit integer fields are bigint. They are read and written here rather than
// through protobufjs's Long, so values above 2^53 stay exact whether or not
// protobufjs finds the long package (scripts/int64-bigint.js). The helpers use
// line comments: pbts would declare a JSDoc-commented function as an export.
const $INT64_MIN = -(BigInt(1) << BigInt(63)), $INT64_MAX = (BigInt(1) << BigInt(63)) - BigInt(1), $UINT64_MAX = (BigInt(1) << BigInt(64)) - BigInt(1);

// A 64-bit field value as a bigint: from a bigint, a safe integer, a decimal string or a Long. Never rounds.
function $toBigInt(value, unsigned, field) {
    let v;
    if (typeof value === "bigint")
        v = value;
    else if (typeof value === "number") {
        if (!Number.isSafeInteger(value))
            throw RangeError(field + ": a number must be a safe integer; pass a bigint or a decimal string");
        v = BigInt(value);
    } else if (typeof value === "string") {
        if (!/^-?[0-9]+$/.test(value))
            throw TypeError(field + ": decimal string expected");
        v = BigInt(value);
    } else if (value && $util.isInteger(value.low) && $util.isInteger(value.high)) {
        // A Long: two 32-bit words, read with the Long's own signedness, then
        // range-checked against the field's like any other value
        if (value.low < -0x80000000 || value.low > 0xffffffff || value.high < -0x80000000 || value.high > 0xffffffff)
            throw RangeError(field + ": Long words must be 32-bit integers");
        const bits = (BigInt(value.high >>> 0) << BigInt(32)) | BigInt(value.low >>> 0);
        const longUnsigned = typeof value.unsigned === "boolean" ? value.unsigned : unsigned;
        v = longUnsigned ? bits : BigInt.asIntN(64, bits);
    } else
        throw TypeError(field + ": integer|bigint expected");
    if (unsigned ? v < BigInt(0) || v > $UINT64_MAX : v < $INT64_MIN || v > $INT64_MAX)
        throw RangeError(field + ": out of range for " + (unsigned ? "uint64" : "int64"));
    return v;
}

// Whether a value can be written to a 64-bit field.
function $isInt64(value, unsigned) {
    try {
        $toBigInt(value, unsigned, "");
        return true;
    } catch (e) {
        return false;
    }
}

// A 64-bit field value as the low/high words protobufjs's Writer encodes.
function $int64Bits(value, unsigned, field) {
    const v = BigInt.asUintN(64, $toBigInt(value, unsigned, field));
    return { low: Number(v & BigInt(0xffffffff)) | 0, high: Number(v >> BigInt(32)) | 0 };
}

// Read a varint as a bigint: at most 10 bytes, two's complement for int64.
function $readInt64(reader, unsigned) {
    let v = BigInt(0);
    for (let shift = 0; ; shift += 7) {
        if (reader.pos >= reader.len)
            throw RangeError("index out of range: " + reader.pos + " + 1 > " + reader.len);
        const b = reader.buf[reader.pos++];
        v |= BigInt(b & 127) << BigInt(shift);
        if (b < 128)
            break;
        if (shift === 63)
            throw Error("invalid varint encoding");
    }
    v = BigInt.asUintN(64, v);
    return unsigned ? v : BigInt.asIntN(64, v);
}

// A 64-bit field value as toObject returns it: options.longs String or Number, else bigint.
function $int64Out(v, options, field) {
    if (options.longs === String)
        return v.toString();
    if (options.longs === Number) {
        if (v > BigInt(Number.MAX_SAFE_INTEGER) || v < -BigInt(Number.MAX_SAFE_INTEGER))
            throw RangeError(field + ": not a safe integer; use longs: String or BigInt");
        return Number(v);
    }
    return v;
}
`

/**
 * The 64-bit fields of every message, by the message's simple name:
 * Map<typeName, Map<fieldName, unsigned>>.
 */
function int64Fields(descriptor) {
  const root = protobuf.Root.fromJSON(descriptor)
  const byType = new Map()
  const visit = (ns) => {
    for (const nested of ns.nestedArray || []) {
      if (nested instanceof protobuf.Type) {
        for (const field of nested.fieldsArray) {
          if (/^(s?fixed64|sint64)$/.test(field.type)) {
            throw new Error(`${nested.fullName}.${field.name}: ${field.type} is not handled`)
          }
          if (field.type !== 'int64' && field.type !== 'uint64') continue
          if (field.repeated || field.map) {
            throw new Error(
              `${nested.fullName}.${field.name}: repeated/map 64-bit fields are not handled`,
            )
          }
          if (!byType.has(nested.name)) byType.set(nested.name, new Map())
          else if (byType.get(nested.name).owner !== nested.fullName) {
            throw new Error(`Two messages named ${nested.name} have 64-bit fields`)
          }
          byType.get(nested.name).owner = nested.fullName
          byType.get(nested.name).set(field.name, field.type === 'uint64')
        }
      }
      visit(nested)
    }
  }
  visit(root)
  return byType
}

/** Replace every match, counting them; `fn` returns the replacement. */
function replaceCounted(source, regex, fn, counts, key) {
  return source.replace(regex, (...args) => {
    counts[key] = (counts[key] || 0) + 1
    return fn(...args)
  })
}

function rewriteInt64(source, descriptor) {
  const fields = int64Fields(descriptor)
  let total = 0
  for (const f of fields.values()) total += f.size

  const lookup = (type, field, unsignedInSource) => {
    const unsigned = fields.get(type)?.get(field)
    if (unsigned === undefined) throw new Error(`${type}.${field} is not a 64-bit field`)
    if (unsignedInSource !== undefined && unsigned !== unsignedInSource) {
      throw new Error(`${type}.${field}: signedness differs from the descriptor`)
    }
    return unsigned
  }
  const counts = {}
  let out = source

  // Helpers, once
  out = out.replace(
    /^(const \$Reader = \$protobuf\.Reader, \$Writer = \$protobuf\.Writer, \$util = \$protobuf\.util;\n)/m,
    (m) => {
      counts.helpers = 1
      return m + HELPERS
    },
  )

  // JSDoc, so pbts declares bigint: interface property and class member
  out = out.replace(/@property \{number\|null\} \[(\w+)\] (\w+) \1$/gm, (m, field, type) => {
    if (!fields.get(type)?.has(field)) return m
    return `@property {bigint|number|null} [${field}] ${type} ${field}`
  })
  counts.property = (out.match(/@property \{bigint\|number\|null\}/g) || []).length
  out = out.replace(
    /^(\s*\* )(\w+) (\w+)\.\n(\s*\* )@member \{number\} \3$/gm,
    (m, p1, type, field, p4) => {
      if (!fields.get(type)?.has(field)) return m
      return `${p1}${type} ${field}.\n${p4}@member {bigint} ${field}`
    },
  )
  // The replacer above returns unmatched members unchanged; count only 64-bit ones
  counts.member = (out.match(/@member \{bigint\}/g) || []).length

  // Prototype default
  out = replaceCounted(
    out,
    /^(\s*)(\w+)\.prototype\.(\w+) = \$util\.Long \? \$util\.Long\.fromBits\(0,0,(true|false)\) : 0;$/gm,
    (m, indent, type, field, u) => {
      lookup(type, field, u === 'true')
      return `${indent}${type}.prototype.${field} = BigInt(0);`
    },
    counts,
    'default',
  )

  // The remaining single-line sites name only the field, so track which
  // message's static method each line belongs to
  const lines = out.split('\n')
  let current
  for (let i = 0; i < lines.length; i++) {
    const header = lines[i].match(/^\s*(\w+)\.(\w+) = function \w+\(/)
    if (header) current = header[1]

    // encode
    lines[i] = lines[i].replace(/\.(u?int64)\(message\.(\w+)\);$/, (m, fn, field) => {
      const unsigned = lookup(current, field, fn === 'uint64')
      counts.encode = (counts.encode || 0) + 1
      return `.${fn}($int64Bits(message.${field}, ${unsigned}, "${field}"));`
    })
    // decode
    lines[i] = lines[i].replace(/message\.(\w+) = reader\.(u?int64)\(\);$/, (m, field, fn) => {
      const unsigned = lookup(current, field, fn === 'uint64')
      counts.decode = (counts.decode || 0) + 1
      return `message.${field} = $readInt64(reader, ${unsigned});`
    })
    // verify
    const check = lines[i].match(
      /^(\s*)if \(!\$util\.isInteger\(message\.(\w+)\) && !\(message\.\2 && \$util\.isInteger\(message\.\2\.low\) && \$util\.isInteger\(message\.\2\.high\)\)\)$/,
    )
    if (check) {
      const [, indent, field] = check
      const unsigned = lookup(current, field)
      const ret = lines[i + 1].match(/^(\s*)return "(\w+): integer\|Long expected";$/)
      if (!ret || ret[2] !== field) throw new Error(`${current}.${field}: unexpected verify code`)
      lines[i] = `${indent}if (!$isInt64(message.${field}, ${unsigned}))`
      lines[i + 1] = `${ret[1]}return "${field}: integer|bigint expected";`
      counts.verify = (counts.verify || 0) + 1
    }
  }
  out = lines.join('\n')

  // fromObject
  out = replaceCounted(
    out,
    /^( *)if \(\$util\.Long\)\n *message\.(\w+) = \$util\.Long\.fromValue\(object\.\2, (true|false)\);\n *else if \(typeof object\.\2 === "string"\)\n *message\.\2 = parseInt\(object\.\2, 10\);\n *else if \(typeof object\.\2 === "number"\)\n *message\.\2 = object\.\2;\n *else if \(typeof object\.\2 === "object"\)\n *message\.\2 = new \$util\.LongBits\(object\.\2\.low >>> 0, object\.\2\.high >>> 0\)\.toNumber\((?:true)?\);$/gm,
    (m, indent, field, u) =>
      `${indent}message.${field} = $toBigInt(object.${field}, ${u}, "${field}");`,
    counts,
    'fromObject',
  )

  // toObject, defaults
  out = replaceCounted(
    out,
    /^( *)if \(\$util\.Long\) \{\n *let long = new \$util\.Long\(0, 0, (?:true|false)\);\n *object\.(\w+) = options\.longs === String \? long\.toString\(\) : .*\n *\} else\n *object\.\2 = options\.longs === String \? "0" : .*$/gm,
    (m, indent, field) => `${indent}object.${field} = $int64Out(BigInt(0), options, "${field}");`,
    counts,
    'toObjectDefault',
  )

  // toObject, values
  out = replaceCounted(
    out,
    /^( *)if \(typeof BigInt !== "undefined" && options\.longs === BigInt\)\n *object\.(\w+) = typeof message\.\2 === "number" \? BigInt\(message\.\2\) : \$util\.Long\.fromBits\(message\.\2\.low >>> 0, message\.\2\.high >>> 0, (true|false)\)\.toBigInt\(\);\n *else if \(typeof message\.\2 === "number"\)\n.*\n *else\n.*$/gm,
    (m, indent, field, u) =>
      `${indent}object.${field} = $int64Out($toBigInt(message.${field}, ${u}, "${field}"), options, "${field}");`,
    counts,
    'toObject',
  )

  // Constructor: a number given for one of the message's own 64-bit fields is
  // stored as a bigint, so the instance holds the type it declares
  out = out.replace(
    /^( *)function (\w+)\(properties\) \{\n(?: *this\.\w+ = .*;\n)*( *)if \(properties\)\n *for \(let keys = Object\.keys\(properties\), i = 0; i < keys\.length; \+\+i\)\n *if \(properties\[keys\[i\]\] != null && keys\[i\] !== "__proto__"\)\n *this\[keys\[i\]\] = properties\[keys\[i\]\];\n/gm,
    (m, indent, type, inner) => {
      void indent
      const own = fields.get(type)
      if (!own) return m
      counts.ctor = (counts.ctor || 0) + 1
      const conv = [...own]
        .map(
          ([field, unsigned]) =>
            `${inner}if (this.${field} != null && Object.hasOwnProperty.call(this, "${field}"))\n` +
            `${inner}    this.${field} = $toBigInt(this.${field}, ${unsigned}, "${field}");\n`,
        )
        .join('')
      return m + conv
    },
  )

  const expected = {
    helpers: 1,
    property: total,
    member: total,
    default: total,
    encode: total,
    decode: total,
    verify: total,
    fromObject: total,
    toObjectDefault: total,
    toObject: total,
    ctor: fields.size,
  }
  for (const [key, want] of Object.entries(expected)) {
    if ((counts[key] || 0) !== want) {
      throw new Error(`int64 rewrite: ${key} matched ${counts[key] || 0} times, expected ${want}`)
    }
  }
  const leftover = out.match(/.*\$util\.(Long|LongBits)\b.*/)
  if (leftover) throw new Error(`int64 rewrite: Long still referenced: ${leftover[0].trim()}`)

  return { source: out, fields: total }
}

module.exports = { rewriteInt64 }
