export interface GardenStateSnapshot {
  admin: Buffer;
  harvestMint: Buffer;
  vaultTokenAccount: Buffer;
  shareMint: Buffer;
  totalDeposited: bigint;
  totalShares: bigint;
  totalFeesHarvested: bigint;
  activePositionsCount: number;
  paused: boolean;
  bump: number;
  secondMint: Buffer;
  secondVault: Buffer;
  secondTokenFeesHarvested: bigint;
  positionNftMint: Buffer;
  secondaryAdmin: Buffer;
}

export interface GardenerCardSnapshot {
  gardener: Buffer;
  garden: Buffer;
  plots: number;
  level: number;
  shares: bigint;
  totalDeposited: bigint;
  totalHarvested: bigint;
  createdAt: bigint;
  bump: number;
}

export function decodeGardenState(data: Buffer): GardenStateSnapshot;
export function decodeGardenerCard(data: Buffer): GardenerCardSnapshot;
