import Decimal from "decimal.js";
import { Connection, PublicKey } from "@solana/web3.js";
import {
  DEV_API_URLS,
  DEVNET_PROGRAM_ID,
  Raydium,
  TxVersion,
} from "@raydium-io/raydium-sdk-v2";
import {
  executeRequested,
  explorerAddress,
  explorerTx,
  getConnectionEndpoint,
  loadDeployment,
  loadWallet,
  saveDeployment,
} from "./config";

const INITIAL_PRICE = new Decimal(1);

async function main(): Promise<void> {
  const deployment = loadDeployment();
  if (deployment.pool) {
    throw new Error(`A pool is already recorded for this deployment: ${deployment.pool.poolId}`);
  }
  if (deployment.tokens.length < 2) {
    throw new Error("Two confirmed test-token mints are required; run create-tokens --execute first");
  }

  const connection = new Connection(getConnectionEndpoint(), "confirmed");
  const owner = loadWallet();
  const execute = executeRequested();
  const raydium = await Raydium.load({
    connection,
    owner,
    cluster: "devnet",
    urlConfigs: DEV_API_URLS,
    disableFeatureCheck: true,
    disableLoadToken: true,
    blockhashCommitment: "confirmed",
  });

  const [tokenA, tokenB] = await Promise.all(
    deployment.tokens.slice(0, 2).map((token) => raydium.token.getTokenInfo(token.mint)),
  );
  const configs = await raydium.api.getClmmConfigs();
  if (configs.length === 0) throw new Error("Raydium Devnet returned no CLMM configurations");
  const config = configs.find((item) => item.tickSpacing === 60) ?? configs[0];
  const ammConfig = {
    ...config,
    id: new PublicKey(config.id),
    fundOwner: "",
    description: "",
  };

  console.log("Raydium CLMM pool setup (Devnet)");
  console.log(`Pool program: ${DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID.toBase58()}`);
  console.log(`AMM config: ${ammConfig.id.toBase58()} (tick spacing ${ammConfig.tickSpacing})`);
  console.log(`Mint 1: ${tokenA.symbol} ${tokenA.address} (${tokenA.decimals} decimals)`);
  console.log(`Mint 2: ${tokenB.symbol} ${tokenB.address} (${tokenB.decimals} decimals)`);
  console.log(`Initial price: ${INITIAL_PRICE.toString()} token 2 per token 1`);
  console.log(execute ? "--execute set: pool transaction will be simulated and sent." : "Preview only. Add --execute to simulate and send the pool transaction.");

  const poolBuild = await raydium.clmm.createPool({
    programId: DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID,
    mint1: tokenA,
    mint2: tokenB,
    ammConfig,
    initialPrice: INITIAL_PRICE,
    txVersion: TxVersion.V0,
  });

  const poolKeys = poolBuild.extInfo.address;
  const poolId = poolKeys.id;
  console.log(`Pool address (derived): ${poolId}`);
  if (!execute) return;

  const simulation = await connection.simulateTransaction(poolBuild.transaction, {
    sigVerify: false,
    replaceRecentBlockhash: true,
  });
  if (simulation.value.err) {
    throw new Error(`Pool transaction simulation failed: ${JSON.stringify(simulation.value.err)}\n${simulation.value.logs?.join("\n") ?? ""}`);
  }

  const { txId } = await poolBuild.execute({ sendAndConfirm: true });
  const confirmedPool = await connection.getAccountInfo(new PublicKey(poolId), "confirmed");
  if (!confirmedPool || !confirmedPool.owner.equals(DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID)) {
    throw new Error("Pool transaction confirmed but the derived pool account is missing or has an unexpected owner");
  }
  deployment.pool = {
    programId: poolKeys.programId,
    poolId,
    ammConfigId: poolKeys.config.id,
    observationId: poolKeys.observationId,
    tickSpacing: ammConfig.tickSpacing,
    initialPrice: INITIAL_PRICE.toString(),
    tokenMintA: poolKeys.mintA.address,
    tokenMintB: poolKeys.mintB.address,
    createTx: txId,
  };
  deployment.createdAt = new Date().toISOString();
  saveDeployment(deployment);
  console.log(`Pool confirmed: ${explorerAddress(poolId)}`);
  console.log(`Transaction: ${explorerTx(txId)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
