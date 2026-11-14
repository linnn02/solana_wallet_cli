import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.resolve(root, '../week11/deployments/devnet.json');
const targetPath = path.join(root, 'public/devnet.json');
const fallback = {
  network: 'devnet',
  programId: process.env.VITE_GARDEN_PROGRAM_ID || '7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE',
  bloomMint: process.env.VITE_BLOOM_MINT || null,
  secondMint: process.env.VITE_SECOND_MINT || null,
  poolId: null,
  ammConfigId: null,
  observationId: null,
  tickSpacing: null,
  tickLower: null,
  tickUpper: null,
  positionNftMint: null,
  positionNftAccount: null,
  personalPosition: null,
};

try {
  const deployment = JSON.parse(await readFile(sourcePath, 'utf8'));
  const bloom = deployment.tokens?.find((token) => token.symbol === 'BLOOM') ?? deployment.tokens?.[0];
  const second = deployment.tokens?.find((token) => token.symbol !== bloom?.symbol);
  const config = {
    ...fallback,
    programId: process.env.VITE_GARDEN_PROGRAM_ID || deployment.programId || fallback.programId,
    bloomMint: process.env.VITE_BLOOM_MINT || bloom?.mint || null,
    secondMint: process.env.VITE_SECOND_MINT || second?.mint || null,
    poolId: deployment.pool?.poolId || null,
    ammConfigId: deployment.pool?.ammConfigId || null,
    observationId: deployment.pool?.observationId || null,
    tickSpacing: deployment.pool?.tickSpacing ?? null,
    tickLower: deployment.pool?.tickLower ?? null,
    tickUpper: deployment.pool?.tickUpper ?? null,
    positionNftMint: deployment.position?.nftMint || null,
    positionNftAccount: deployment.position?.nftAccount || null,
    personalPosition: deployment.position?.personalPosition || null,
  };
  await writeFile(targetPath, `${JSON.stringify(config, null, 2)}\n`);
  process.stdout.write('Loaded public Devnet deployment metadata.\n');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  await writeFile(targetPath, `${JSON.stringify(fallback, null, 2)}\n`);
  process.stdout.write('Devnet deployment metadata not found; app will show setup instructions.\n');
}
