import assert from "node:assert/strict";
import test from "node:test";
import { PublicKey } from "@solana/web3.js";
import { buildSimplePoolInputs } from "./pool-info";

test("builds position inputs directly from RPC pool state without requiring tick arrays", () => {
  const poolId = KeypairPublicKey(1);
  const mintA = KeypairPublicKey(2);
  const mintB = KeypairPublicKey(3);
  const vaultA = KeypairPublicKey(4);
  const vaultB = KeypairPublicKey(5);
  const configId = KeypairPublicKey(6);
  const programId = KeypairPublicKey(7);

  const inputs = buildSimplePoolInputs(poolId.toBase58(), {
    mintA,
    mintB,
    vaultA,
    vaultB,
    configId,
    programId,
    mintDecimalsA: 6,
    mintDecimalsB: 9,
  }, 60);

  assert.deepEqual(inputs.poolInfo, {
    id: poolId.toBase58(),
    programId: programId.toBase58(),
    mintA: { address: mintA.toBase58(), programId: TOKEN_PROGRAM, decimals: 6 },
    mintB: { address: mintB.toBase58(), programId: TOKEN_PROGRAM, decimals: 9 },
    config: { id: configId.toBase58(), tickSpacing: 60 },
  });
  assert.deepEqual(inputs.poolKeys.vault, { A: vaultA.toBase58(), B: vaultB.toBase58() });
});

const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
function KeypairPublicKey(byte: number): PublicKey {
  return new PublicKey(new Uint8Array(32).fill(byte));
}
