export function parseTokenAmount(value, decimals) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new RangeError('Token decimals must be an integer between 0 and 18.');
  }

  const text = typeof value === 'string' ? value.trim() : String(value);
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(text);
  if (!match || !/[1-9]/.test(text)) {
    throw new RangeError('Token amount must be a positive plain decimal value.');
  }

  const fraction = match[2] ?? '';
  if (fraction.length > decimals) {
    throw new RangeError(`Token amount supports at most ${decimals} decimal places.`);
  }

  const wholeUnits = BigInt(match[1]) * 10n ** BigInt(decimals);
  const fractionalUnits = BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0');
  return wholeUnits + fractionalUnits;
}

export function decodeAnchorU64(data, offset) {
  if (!Number.isInteger(offset) || offset < 0) {
    throw new RangeError('Account data offset must be a non-negative integer.');
  }
  if (!data || typeof data.readBigUInt64LE !== 'function' || offset + 8 > data.length) {
    throw new RangeError('Account data is truncated or not a Buffer.');
  }
  return data.readBigUInt64LE(offset);
}
