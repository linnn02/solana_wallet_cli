export function readDeploymentConfig(value) {
  if (!value || value.network !== 'devnet') {
    throw new Error('Only verified Devnet deployment metadata is supported.');
  }
  const tokens = Array.isArray(value.tokens) ? value.tokens : [];
  const bloom = tokens.find((token) => token?.symbol === 'BLOOM');
  const second = tokens.find((token) => token?.mint && token.mint !== bloom?.mint);
  const pool = value.pool ?? {};
  const position = value.position ?? {};
  return {
    network: 'devnet',
    programId: typeof value.programId === 'string' ? value.programId : null,
    bloomMint: firstString(value.bloomMint, bloom?.mint),
    secondMint: firstString(value.secondMint, second?.mint),
    poolId: firstString(value.poolId, pool.poolId),
    ammConfigId: firstString(value.ammConfigId, pool.ammConfigId),
    observationId: firstString(value.observationId, pool.observationId),
    tickSpacing: firstInteger(value.tickSpacing, pool.tickSpacing),
    tickLower: firstInteger(value.tickLower, pool.tickLower),
    tickUpper: firstInteger(value.tickUpper, pool.tickUpper),
    positionNftMint: firstString(value.positionNftMint, position.nftMint),
    positionNftAccount: firstString(value.positionNftAccount, position.nftAccount),
    personalPosition: firstString(value.personalPosition, position.personalPosition),
  };
}

function firstString(...values) {
  return values.find((value) => typeof value === 'string') ?? null;
}

function firstInteger(...values) {
  return values.find((value) => Number.isInteger(value)) ?? null;
}
