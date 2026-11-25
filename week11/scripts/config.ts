import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { Keypair, clusterApiUrl } from "@solana/web3.js";

export interface TokenDeployment {
  symbol: string;
  mint: string;
  decimals: number;
  ownerAta: string;
  supply: string;
  mintTx: string;
}

export interface PoolDeployment {
  programId: string;
  poolId: string;
  ammConfigId: string;
  observationId: string;
  tickSpacing: number;
  initialPrice: string;
  tokenMintA: string;
  tokenMintB: string;
  tickLower?: number;
  tickUpper?: number;
  priceLower?: number;
  priceUpper?: number;
  createTx: string;
}

export interface PositionDeployment {
  nftMint: string;
  nftAccount: string;
  personalPosition: string;
  tickLower: number;
  tickUpper: number;
  liquidity: string;
  openTx: string;
}

export interface DevnetDeployment {
  network: "devnet";
  operator: string;
  createdAt: string;
  tokens: TokenDeployment[];
  pool?: PoolDeployment;
  position?: PositionDeployment;
}

export const deploymentPath = path.resolve(__dirname, "../deployments/devnet.json");

export function getConnectionEndpoint(): string {
  return process.env.SOLANA_RPC_URL || clusterApiUrl("devnet");
}

export function loadWallet(): Keypair {
  const keyPath = process.env.SOLANA_KEYPAIR_PATH || path.join(os.homedir(), ".config", "solana", "id.json");
  let secret: unknown;
  try {
    secret = JSON.parse(fs.readFileSync(keyPath, "utf8"));
  } catch {
    throw new Error(`Cannot read Solana keypair at ${keyPath}; set SOLANA_KEYPAIR_PATH to a Devnet keypair file`);
  }
  if (!Array.isArray(secret) || secret.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
    throw new Error(`Invalid Solana keypair JSON at ${keyPath}`);
  }
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

export function loadDeployment(): DevnetDeployment {
  let value: unknown;
  try {
    value = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  } catch {
    throw new Error(`Deployment file not found at ${deploymentPath}; run npm run create-tokens -- --execute first`);
  }
  if (!value || typeof value !== "object" || (value as DevnetDeployment).network !== "devnet") {
    throw new Error(`Invalid or non-Devnet deployment file at ${deploymentPath}`);
  }
  return value as DevnetDeployment;
}

export function saveDeployment(deployment: DevnetDeployment): void {
  fs.mkdirSync(path.dirname(deploymentPath), { recursive: true });
  const temporaryPath = `${deploymentPath}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(deployment, null, 2)}\n`, { mode: 0o644 });
  fs.renameSync(temporaryPath, deploymentPath);
}

export function executeRequested(): boolean {
  return process.argv.includes("--execute");
}

export function explorerTx(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function explorerAddress(address: string): string {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}
