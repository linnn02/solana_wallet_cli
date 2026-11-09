import BN from "bn.js";
import Decimal from "decimal.js";
import { TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { Connection, PublicKey } from "@solana/web3.js";
import { DEV_API_URLS, DEVNET_PROGRAM_ID, PersonalPositionLayout, Raydium, TxVersion } from "@raydium-io/raydium-sdk-v2";
import { computeRangeTicks } from "./tick-math";
import { buildSimplePoolInputs } from "./pool-info";
import {
  executeRequested,
  explorerAddress,
  explorerTx,
  getConnectionEndpoint,
  loadDeployment,
  loadWallet,
  saveDeployment,
} from "./config";

const BASE_AMOUNT_HUMAN = new Decimal(10_000);
const OTHER_AMOUNT_MAX_HUMAN = new Decimal(20_000);
const RANGE_DEVIATION = new Decimal(0.05);

async function main(): Promise<void> {
  const deployment = loadDeployment();
  if (!deployment.pool) throw new Error("No pool is recorded; run create-clmm-pool --execute first");
  if (deployment.position) throw new Error(`A position is already recorded for this pool: ${deployment.position.nftMint}`);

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

  const rpcPoolInfo = await raydium.clmm.getRpcClmmPoolInfo({ poolId: deployment.pool.poolId });
  if (!rpcPoolInfo.programId.equals(DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID)) {
    throw new Error(`Pool is owned by unexpected program ${rpcPoolInfo.programId.toBase58()}`);
  }
  if (rpcPoolInfo.configId.toBase58() !== deployment.pool.ammConfigId) {
    throw new Error("On-chain pool config does not match the saved deployment metadata");
  }
  const currentPrice = new Decimal(rpcPoolInfo.currentPrice);
  const { poolInfo, poolKeys } = buildSimplePoolInputs(
    deployment.pool.poolId,
    rpcPoolInfo,
    deployment.pool.tickSpacing,
  );
  const { tickLower, tickUpper, priceLower, priceUpper } = computeRangeTicks({
    lowerPrice: currentPrice.mul(new Decimal(1).minus(RANGE_DEVIATION)).toNumber(),
    upperPrice: currentPrice.mul(new Decimal(1).plus(RANGE_DEVIATION)).toNumber(),
    mintADecimals: poolInfo.mintA.decimals,
    mintBDecimals: poolInfo.mintB.decimals,
    tickSpacing: poolInfo.config.tickSpacing,
  });
  const baseAmount = new BN(BASE_AMOUNT_HUMAN.mul(new Decimal(10).pow(poolInfo.mintA.decimals)).toFixed(0));
  const otherAmountMax = new BN(OTHER_AMOUNT_MAX_HUMAN.mul(new Decimal(10).pow(poolInfo.mintB.decimals)).toFixed(0));

  const positionBuild = await raydium.clmm.openPositionFromBase({
    poolInfo,
    poolKeys,
    ownerInfo: { useSOLBalance: false },
    tickLower,
    tickUpper,
    base: "MintA",
    baseAmount,
    otherAmountMax,
    nft2022: true,
    txVersion: TxVersion.V0,
  });

  console.log("Raydium CLMM initial liquidity position (Devnet)");
  console.log(`Pool: ${deployment.pool.poolId}`);
  console.log(`Current price: ${currentPrice.toString()} token B per token A`);
  console.log(`Range: ${priceLower.toFixed(8)} to ${priceUpper.toFixed(8)} (ticks ${tickLower} to ${tickUpper})`);
  console.log(`Max deposit: ${BASE_AMOUNT_HUMAN.toString()} token A and ${OTHER_AMOUNT_MAX_HUMAN.toString()} token B`);
  console.log(execute ? "--execute set: position transaction will be simulated and sent." : "Preview only. Add --execute to simulate and send the position transaction.");

  if (!execute) return;
  const simulation = await connection.simulateTransaction(positionBuild.transaction, {
    sigVerify: false,
    replaceRecentBlockhash: true,
  });
  if (simulation.value.err) {
    throw new Error(`Position transaction simulation failed: ${JSON.stringify(simulation.value.err)}\n${simulation.value.logs?.join("\n") ?? ""}`);
  }

  const { txId } = await positionBuild.execute({ sendAndConfirm: true });
  const extInfo = positionBuild.extInfo;
  const [positionAccount, nftMintAccount, nftTokenAccount] = await Promise.all([
    connection.getAccountInfo(extInfo.personalPosition, "confirmed"),
    connection.getAccountInfo(extInfo.nftMint, "confirmed"),
    connection.getAccountInfo(extInfo.positionNftAccount, "confirmed"),
  ]);
  if (!positionAccount || !positionAccount.owner.equals(DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID)) {
    throw new Error("Confirmed position transaction did not create a Raydium personal position account");
  }
  if (!nftMintAccount || !nftMintAccount.owner.equals(TOKEN_2022_PROGRAM_ID)) {
    throw new Error("Confirmed position transaction did not create the expected Token-2022 NFT mint");
  }
  if (!nftTokenAccount || !nftTokenAccount.owner.equals(TOKEN_2022_PROGRAM_ID)) {
    throw new Error("Confirmed position transaction did not create the expected Token-2022 NFT account");
  }
  const nftTokenState = await connection.getTokenAccountBalance(extInfo.positionNftAccount, "confirmed");
  if (nftTokenState.value.amount !== "1") {
    throw new Error(`Position NFT account has unexpected balance ${nftTokenState.value.amount}; expected 1`);
  }
  const positionState = PersonalPositionLayout.decode(positionAccount.data);
  if (!positionState.poolId.equals(new PublicKey(deployment.pool.poolId)) || !positionState.nftMint.equals(extInfo.nftMint)) {
    throw new Error("Raydium position account does not match the requested pool and NFT");
  }
  deployment.position = {
    nftMint: extInfo.nftMint.toBase58(),
    nftAccount: extInfo.positionNftAccount.toBase58(),
    personalPosition: extInfo.personalPosition.toBase58(),
    tickLower,
    tickUpper,
    liquidity: positionState.liquidity.toString(),
    openTx: txId,
  };
  deployment.pool.tickLower = tickLower;
  deployment.pool.tickUpper = tickUpper;
  deployment.pool.priceLower = priceLower;
  deployment.pool.priceUpper = priceUpper;
  deployment.createdAt = new Date().toISOString();
  saveDeployment(deployment);
  console.log(`Position NFT: ${explorerAddress(extInfo.nftMint.toBase58())}`);
  console.log(`Position transaction: ${explorerTx(txId)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
