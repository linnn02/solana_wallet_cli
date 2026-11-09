import { Connection, PublicKey } from "@solana/web3.js";
import { DEV_API_URLS, DEVNET_PROGRAM_ID, PersonalPositionLayout, Raydium } from "@raydium-io/raydium-sdk-v2";
import { TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { explorerAddress, explorerTx, getConnectionEndpoint, loadDeployment, loadWallet } from "./config";

async function main(): Promise<void> {
  const deployment = loadDeployment();
  if (!deployment.pool) throw new Error("No pool is recorded; run create-clmm-pool --execute first");

  const connection = new Connection(getConnectionEndpoint(), "confirmed");
  const owner = loadWallet();
  const [version, slot, poolAccount] = await Promise.all([
    connection.getVersion(),
    connection.getSlot("confirmed"),
    connection.getAccountInfo(new PublicKey(deployment.pool.poolId), "confirmed"),
  ]);
  if (!poolAccount) throw new Error(`Pool account ${deployment.pool.poolId} does not exist on Devnet`);
  if (!poolAccount.owner.equals(DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID)) {
    throw new Error(`Pool owner is ${poolAccount.owner.toBase58()}, expected Raydium Devnet CLMM ${DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID.toBase58()}`);
  }

  const raydium = await Raydium.load({
    connection,
    owner,
    cluster: "devnet",
    urlConfigs: DEV_API_URLS,
    disableFeatureCheck: true,
    disableLoadToken: true,
    blockhashCommitment: "confirmed",
  });
  const poolInfo = await raydium.clmm.getRpcClmmPoolInfo({ poolId: deployment.pool.poolId });
  if (poolInfo.programId.toBase58() !== deployment.pool.programId || poolInfo.configId.toBase58() !== deployment.pool.ammConfigId) {
    throw new Error("On-chain pool identity does not match the saved deployment metadata");
  }

  console.log(`RPC cluster version: ${version["solana-core"]}`);
  console.log(`Confirmed slot: ${slot}`);
  console.log(`Pool: ${explorerAddress(deployment.pool.poolId)}`);
  console.log(`Program: ${poolAccount.owner.toBase58()}`);
  const mintASymbol = deployment.tokens.find((token) => token.mint === poolInfo.mintA.toBase58())?.symbol ?? "Token A";
  const mintBSymbol = deployment.tokens.find((token) => token.mint === poolInfo.mintB.toBase58())?.symbol ?? "Token B";
  console.log(`Mint A: ${mintASymbol} ${poolInfo.mintA.toBase58()}`);
  console.log(`Mint B: ${mintBSymbol} ${poolInfo.mintB.toBase58()}`);
  console.log(`Current price: ${poolInfo.currentPrice} ${mintBSymbol} per ${mintASymbol}`);
  console.log(`Tick spacing: ${deployment.pool.tickSpacing}`);
  if (deployment.position) {
    const [nft, nftAccount, position] = await Promise.all([
      connection.getAccountInfo(new PublicKey(deployment.position.nftMint), "confirmed"),
      connection.getAccountInfo(new PublicKey(deployment.position.nftAccount), "confirmed"),
      connection.getAccountInfo(new PublicKey(deployment.position.personalPosition), "confirmed"),
    ]);
    if (!nft || !nft.owner.equals(TOKEN_2022_PROGRAM_ID)) throw new Error("Recorded NFT mint is missing or is not owned by Token-2022");
    if (!nftAccount || !nftAccount.owner.equals(TOKEN_2022_PROGRAM_ID)) throw new Error("Recorded NFT account is missing or is not owned by Token-2022");
    if (!position || !position.owner.equals(DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID)) throw new Error("Recorded personal position is missing or is not owned by Raydium CLMM");
    const nftBalance = await connection.getTokenAccountBalance(new PublicKey(deployment.position.nftAccount), "confirmed");
    if (nftBalance.value.amount !== "1") throw new Error(`Position NFT balance is ${nftBalance.value.amount}, expected 1`);
    const positionState = PersonalPositionLayout.decode(position.data);
    if (!positionState.poolId.equals(new PublicKey(deployment.pool.poolId)) || !positionState.nftMint.equals(new PublicKey(deployment.position.nftMint))) {
      throw new Error("On-chain personal position does not match the saved pool and NFT");
    }
    console.log(`Position NFT: ${explorerAddress(deployment.position.nftMint)}`);
    console.log(`Position: ticks ${deployment.position.tickLower}..${deployment.position.tickUpper}`);
    console.log(`Position transaction: ${explorerTx(deployment.position.openTx)}`);
  } else {
    console.log("No initial liquidity position is recorded yet; run create-position --execute.");
  }
  console.log(`Pool transaction: ${explorerTx(deployment.pool.createTx)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
