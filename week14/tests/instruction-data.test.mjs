import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeInstructionData } from '../src/solana/instruction-data.mjs';

test('encodes Anchor discriminator followed by little-endian u64 argument', () => {
  const data = encodeInstructionData([1, 2, 3, 4, 5, 6, 7, 8], [{ type: 'u64', value: 500n }]);
  assert.deepEqual([...data], [1, 2, 3, 4, 5, 6, 7, 8, 244, 1, 0, 0, 0, 0, 0, 0]);
});

test('encodes u128 and boolean arguments and rejects overflow', () => {
  const data = encodeInstructionData(Array(8).fill(0), [
    { type: 'u128', value: 1n << 80n },
    { type: 'bool', value: true },
  ]);
  assert.equal(data.readBigUInt64LE(8), 0n);
  assert.equal(data.readBigUInt64LE(16), 65536n);
  assert.equal(data.readUInt8(24), 1);
  assert.throws(() => encodeInstructionData(Array(8).fill(0), [{ type: 'u64', value: -1n }]));
});
