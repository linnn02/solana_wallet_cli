import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readDeploymentConfig } from '../src/solana/deployment-config.mjs';

test('maps public Week 11 deployment metadata into app config', () => {
  const result = readDeploymentConfig({
    network: 'devnet',
    programId: 'Program111',
    tokens: [{ symbol: 'BLOOM', mint: 'Bloom111' }, { symbol: 'WSOL', mint: 'Wsol111' }],
    pool: { poolId: 'Pool111', ammConfigId: 'Amm111', observationId: 'Obs111', tickSpacing: 60, tickLower: -600, tickUpper: 600 },
    position: { nftMint: 'Nft111', nftAccount: 'NftAta111', personalPosition: 'Position111' },
  });
  assert.equal(result.bloomMint, 'Bloom111');
  assert.equal(result.secondMint, 'Wsol111');
  assert.equal(result.poolId, 'Pool111');
  assert.equal(result.positionNftMint, 'Nft111');
});

test('keeps deployment addresses unset when the metadata is not populated', () => {
  const result = readDeploymentConfig({ network: 'devnet', tokens: [], pool: {}, position: {} });
  assert.equal(result.bloomMint, null);
  assert.equal(result.secondMint, null);
  assert.equal(result.poolId, null);
  assert.equal(result.positionNftMint, null);
});
