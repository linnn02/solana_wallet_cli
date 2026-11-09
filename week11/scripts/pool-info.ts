import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";
import type { SimpleClmmPoolInfo } from "@raydium-io/raydium-sdk-v2";

export interface RpcPoolIdentity {
  mintA: PublicKey;
  mintB: PublicKey;
  vaultA: PublicKey;
  vaultB: PublicKey;
  configId: PublicKey;
  programId: PublicKey;
  mintDecimalsA: number;
  mintDecimalsB: number;
}

export function buildSimplePoolInputs(
  poolId: string,
  rpcPool: RpcPoolIdentity,
  tickSpacing: number,
): {
  poolInfo: SimpleClmmPoolInfo;
  poolKeys: { vault: { A: string; B: string } };
} {
  if (!Number.isInteger(tickSpacing) || tickSpacing <= 0) {
    throw new Error("Pool config has invalid tick spacing");
  }
  if (
    !Number.isInteger(rpcPool.mintDecimalsA) ||
    !Number.isInteger(rpcPool.mintDecimalsB) ||
    rpcPool.mintDecimalsA < 0 ||
    rpcPool.mintDecimalsB < 0
  ) {
    throw new Error("Pool mints have invalid decimals");
  }

  return {
    poolInfo: {
      id: poolId,
      programId: rpcPool.programId.toBase58(),
      mintA: {
        address: rpcPool.mintA.toBase58(),
        programId: TOKEN_PROGRAM_ID.toBase58(),
        decimals: rpcPool.mintDecimalsA,
      },
      mintB: {
        address: rpcPool.mintB.toBase58(),
        programId: TOKEN_PROGRAM_ID.toBase58(),
        decimals: rpcPool.mintDecimalsB,
      },
      config: { id: rpcPool.configId.toBase58(), tickSpacing },
    },
    poolKeys: {
      vault: { A: rpcPool.vaultA.toBase58(), B: rpcPool.vaultB.toBase58() },
    },
  };
}
