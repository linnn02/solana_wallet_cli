const SIZES = { u8: 1, bool: 1, u64: 8, u128: 16, i32: 4 };

function writeInteger(buffer, offset, value, type) {
  const size = SIZES[type];
  if (!Number.isInteger(size)) throw new TypeError(`Unsupported Anchor argument type: ${type}`);
  if (type === 'bool') {
    if (typeof value !== 'boolean') throw new TypeError('Anchor bool arguments must be booleans.');
    buffer.writeUInt8(value ? 1 : 0, offset);
    return;
  }
  if (type === 'i32') {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      throw new RangeError('Anchor i32 argument is out of range.');
    }
    buffer.writeInt32LE(value, offset);
    return;
  }
  if (type === 'u8') {
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      throw new RangeError('Anchor u8 argument is out of range.');
    }
    buffer.writeUInt8(value, offset);
    return;
  }
  const integer = BigInt(value);
  const max = (1n << BigInt(size * 8)) - 1n;
  if (integer < 0n || integer > max) throw new RangeError(`${type} Anchor argument is out of range.`);
  if (type === 'u64') buffer.writeBigUInt64LE(integer, offset);
  else buffer.writeBigUInt64LE(integer & ((1n << 64n) - 1n), offset);
  if (type === 'u128') buffer.writeBigUInt64LE(integer >> 64n, offset + 8);
}

export function encodeInstructionData(discriminator, args = []) {
  if (!Array.isArray(discriminator) || discriminator.length !== 8 || discriminator.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
    throw new RangeError('Anchor instruction discriminator must contain 8 bytes.');
  }
  const size = args.reduce((total, arg) => total + (SIZES[arg.type] ?? 0), 8);
  if (size < 8 || args.some((arg) => !SIZES[arg.type])) throw new TypeError('Unsupported Anchor argument type.');
  const buffer = Buffer.alloc(size);
  Buffer.from(discriminator).copy(buffer);
  let offset = 8;
  for (const arg of args) {
    writeInteger(buffer, offset, arg.value, arg.type);
    offset += SIZES[arg.type];
  }
  return buffer;
}
