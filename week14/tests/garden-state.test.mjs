import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGardenState, decodeGardenerCard } from '../src/solana/garden-state.mjs';

const GARDEN_STATE_DISCRIMINATOR = Buffer.from([191, 224, 150, 244, 221, 220, 99, 45]);
const GARDENER_CARD_DISCRIMINATOR = Buffer.from([130, 29, 57, 112, 213, 128, 160, 120]);

test('decodes canonical GardenState totals and appended second-token fields', () => {
  const data = Buffer.alloc(334);
  GARDEN_STATE_DISCRIMINATOR.copy(data, 0);
  data.fill(1, 8, 40);
  data.fill(2, 40, 72);
  data.fill(3, 72, 104);
  data.fill(4, 104, 136);
  data.writeBigUInt64LE(12_345n, 136);
  data.writeBigUInt64LE(6_789n, 144);
  data.writeBigUInt64LE(234n, 152);
  data.writeUInt32LE(1, 160);
  data.writeUInt8(1, 164);
  data.writeUInt8(250, 165);
  data.fill(5, 166, 198);
  data.fill(6, 198, 230);
  data.writeBigUInt64LE(99n, 230);
  data.fill(7, 238, 270);
  data.fill(8, 270, 302);

  const state = decodeGardenState(data);
  assert.equal(state.totalDeposited, 12345n);
  assert.equal(state.totalShares, 6789n);
  assert.equal(state.totalFeesHarvested, 234n);
  assert.equal(state.activePositionsCount, 1);
  assert.equal(state.paused, true);
  assert.deepEqual([...state.secondMint], Array(32).fill(5));
  assert.deepEqual([...state.secondVault], Array(32).fill(6));
  assert.equal(state.secondTokenFeesHarvested, 99n);
  assert.deepEqual([...state.positionNftMint], Array(32).fill(7));
  assert.deepEqual([...state.secondaryAdmin], Array(32).fill(8));
});

test('decodes a gardener card and validates the Anchor account discriminator', () => {
  const data = Buffer.alloc(107);
  GARDENER_CARD_DISCRIMINATOR.copy(data, 0);
  data.writeBigUInt64LE(600n, 74);
  data.writeBigUInt64LE(700n, 82);
  data.writeBigUInt64LE(100n, 90);
  data.writeBigInt64LE(1_700_000_000n, 98);
  const card = decodeGardenerCard(data);
  assert.equal(card.shares, 600n);
  assert.equal(card.totalDeposited, 700n);
  assert.equal(card.totalHarvested, 100n);
  assert.equal(card.createdAt, 1_700_000_000n);

  data[0] = 0;
  assert.throws(() => decodeGardenerCard(data), /discriminator/);
});
