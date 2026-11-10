export function readDeploymentConfig(value) {
  if (!value || value.network !== 'devnet') {
    throw new Error('Only verified Devnet deployment metadata is supported.');
  }
  const tokens = Array.isArray(value.tokens) ? value.tokens : [];
  const bloom = tokens.find((token) => token?.symbol === 'BLOOM');
  const second = tokens.find((token) => token?.mint && token.mint !== bloom?.mint);
  return {
    network: 'devnet',
    programId: typeof value.programId === 'string' ? value.programId : null,
    bloomMint: typeof bloom?.mint === 'string' ? bloom.mint : null,
    secondMint: typeof second?.mint === 'string' ? second.mint : null,
    poolId: typeof value.pool?.poolId === 'string' ? value.pool.poolId : null,
    ammConfigId: typeof value.pool?.ammConfigId === 'string' ? value.pool.ammConfigId : null,
    observationId: typeof value.pool?.observationId === 'string' ? value.pool.observationId : null,
    tickSpacing: Number.isInteger(value.pool?.tickSpacing) ? value.pool.tickSpacing : null,
    tickLower: Number.isInteger(value.pool?.tickLower) ? value.pool.tickLower : null,
    tickUpper: Number.isInteger(value.pool?.tickUpper) ? value.pool.tickUpper : null,
    positionNftMint: typeof value.position?.nftMint === 'string' ? value.position.nftMint : null,
    positionNftAccount: typeof value.position?.nftAccount === 'string' ? value.position.nftAccount : null,
    personalPosition: typeof value.position?.personalPosition === 'string' ? value.position.personalPosition : null,
  };
}
