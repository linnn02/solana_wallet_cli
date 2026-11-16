const GARDEN_STATE_DISCRIMINATOR = Buffer.from([191, 224, 150, 244, 221, 220, 99, 45]);
const GARDENER_CARD_DISCRIMINATOR = Buffer.from([130, 29, 57, 112, 213, 128, 160, 120]);

function assertAccount(data, discriminator, expectedLength, name) {
  if (!Buffer.isBuffer(data) || data.length < expectedLength) {
    throw new RangeError(`${name} account data is truncated.`);
  }
  if (!data.subarray(0, 8).equals(discriminator)) {
    throw new Error(`${name} account discriminator does not match.`);
  }
}

function readPubkey(data, offset) {
  return data.subarray(offset, offset + 32);
}

export function decodeGardenState(data) {
  assertAccount(data, GARDEN_STATE_DISCRIMINATOR, 302, 'GardenState');
  return {
    admin: readPubkey(data, 8),
    harvestMint: readPubkey(data, 40),
    vaultTokenAccount: readPubkey(data, 72),
    shareMint: readPubkey(data, 104),
    totalDeposited: data.readBigUInt64LE(136),
    totalShares: data.readBigUInt64LE(144),
    totalFeesHarvested: data.readBigUInt64LE(152),
    activePositionsCount: data.readUInt32LE(160),
    paused: data.readUInt8(164) !== 0,
    bump: data.readUInt8(165),
    secondMint: readPubkey(data, 166),
    secondVault: readPubkey(data, 198),
    secondTokenFeesHarvested: data.readBigUInt64LE(230),
    positionNftMint: readPubkey(data, 238),
    secondaryAdmin: readPubkey(data, 270),
  };
}

export function decodeGardenerCard(data) {
  assertAccount(data, GARDENER_CARD_DISCRIMINATOR, 107, 'GardenerCard');
  return {
    gardener: readPubkey(data, 8),
    garden: readPubkey(data, 40),
    plots: data.readUInt8(72),
    level: data.readUInt8(73),
    shares: data.readBigUInt64LE(74),
    totalDeposited: data.readBigUInt64LE(82),
    totalHarvested: data.readBigUInt64LE(90),
    createdAt: data.readBigInt64LE(98),
    bump: data.readUInt8(106),
  };
}
