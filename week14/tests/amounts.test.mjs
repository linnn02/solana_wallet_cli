import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTokenAmount, decodeAnchorU64 } from '../src/solana/amounts.mjs';

test('parses decimal UI values exactly to token base units', () => {
  assert.equal(parseTokenAmount('1.234567', 6), 1234567n);
  assert.equal(parseTokenAmount('0.01', 9), 10000000n);
});

test('rejects non-positive, malformed, and over-precision token amounts', () => {
  for (const value of ['0', '-1', '1e4', 'NaN', '1.0000001']) {
    assert.throws(() => parseTokenAmount(value, 6));
  }
});

test('decodes an unsigned 64-bit integer from Borsh account data', () => {
  const data = Buffer.alloc(12);
  data.writeBigUInt64LE(9007199254740993n, 4);
  assert.equal(decodeAnchorU64(data, 4), 9007199254740993n);
});

test('rejects truncated and invalid offsets when decoding account data', () => {
  assert.throws(() => decodeAnchorU64(Buffer.alloc(8), 4));
  assert.throws(() => decodeAnchorU64(Buffer.alloc(16), -1));
});
