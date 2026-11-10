export interface DevnetDeploymentConfig {
  network: 'devnet';
  programId: string | null;
  bloomMint: string | null;
  secondMint: string | null;
  poolId: string | null;
  ammConfigId: string | null;
  observationId: string | null;
  tickSpacing: number | null;
  tickLower: number | null;
  tickUpper: number | null;
  positionNftMint: string | null;
  positionNftAccount: string | null;
  personalPosition: string | null;
}
export function readDeploymentConfig(value: unknown): DevnetDeploymentConfig;
