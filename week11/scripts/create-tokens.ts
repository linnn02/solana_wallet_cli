import { existsSync } from "node:fs";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createInitializeMintInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  Connection,
  Keypair,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { deploymentPath, executeRequested, getConnectionEndpoint, loadDeployment, loadWallet, saveDeployment, type DevnetDeployment } from "./config";
import { simulateSignedTransaction } from "./simulate-signed-transaction";

const INITIAL_SUPPLY = 1_000_000n;
const TOKEN_DECIMALS = 6;

async function main(): Promise<void> {
  const connection = new Connection(getConnectionEndpoint(), "confirmed");
  const payer = loadWallet();
  const execute = executeRequested();
  const networkVersion = await connection.getVersion();
  const balance = await connection.getBalance(payer.publicKey, "confirmed");

  if (balance === 0) {
    throw new Error(`Devnet wallet ${payer.publicKey.toBase58()} has no SOL for mint/account rent and transaction fees`);
  }

  const deployment: DevnetDeployment = existsSync(deploymentPath)
    ? loadDeployment()
    : {
        network: "devnet",
        operator: payer.publicKey.toBase58(),
        createdAt: new Date().toISOString(),
        tokens: [],
      };
  if (deployment.operator !== payer.publicKey.toBase58()) {
    throw new Error(`Deployment is configured for ${deployment.operator}; use that wallet or a separate checkout/config`);
  }
  if (deployment.tokens.length >= 2) {
    throw new Error(`Both test token mints are already recorded in ${deploymentPath}`);
  }

  console.log(`Cluster: Devnet (${networkVersion['solana-core']})`);
  console.log(`Payer: ${payer.publicKey.toBase58()}`);
  console.log(`Payer balance: ${(balance / 1_000_000_000).toFixed(4)} SOL`);
  console.log("This creates two 6-decimal SPL mints, user token accounts, and 1,000,000 tokens per mint.");
  console.log(execute ? "--execute set: transactions will be simulated and sent." : "Preview only. Add --execute to simulate and send transactions.");

  for (const symbol of ["BLOOM", "SOLBERRY"].filter((name) => !deployment.tokens.some((token) => token.symbol === name))) {
    const mint = Keypair.generate();
    const ata = getAssociatedTokenAddressSync(mint.publicKey, payer.publicKey);
    const lamports = await connection.getMinimumBalanceForRentExemption(MINT_SIZE);
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
    const transaction = new Transaction({ feePayer: payer.publicKey, blockhash, lastValidBlockHeight }).add(
      SystemProgram.createAccount({
        fromPubkey: payer.publicKey,
        newAccountPubkey: mint.publicKey,
        lamports,
        space: MINT_SIZE,
        programId: TOKEN_PROGRAM_ID,
      }),
      createInitializeMintInstruction(mint.publicKey, TOKEN_DECIMALS, payer.publicKey, null, TOKEN_PROGRAM_ID),
      createAssociatedTokenAccountInstruction(
        payer.publicKey,
        ata,
        payer.publicKey,
        mint.publicKey,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      ),
      createMintToInstruction(
        mint.publicKey,
        ata,
        payer.publicKey,
        INITIAL_SUPPLY * 10n ** BigInt(TOKEN_DECIMALS),
        [],
        TOKEN_PROGRAM_ID,
      ),
    );

    console.log(`\n${symbol} mint: ${mint.publicKey.toBase58()}`);
    console.log(`Owner token account: ${ata.toBase58()}`);
    console.log(`Supply: ${INITIAL_SUPPLY.toString()} ${symbol}`);
    if (!execute) continue;

    await simulateSignedTransaction(connection, transaction, [payer, mint]);

    const mintTx = await sendAndConfirmTransaction(connection, transaction, [payer, mint], {
      commitment: "confirmed",
      preflightCommitment: "confirmed",
    });
    deployment.tokens.push({
      symbol,
      mint: mint.publicKey.toBase58(),
      decimals: TOKEN_DECIMALS,
      ownerAta: ata.toBase58(),
      supply: INITIAL_SUPPLY.toString(),
      mintTx,
    });
    deployment.createdAt = new Date().toISOString();
    saveDeployment(deployment);
    console.log(`Confirmed: https://explorer.solana.com/tx/${mintTx}?cluster=devnet`);
  }

  if (execute) {
    console.log("\nPublic mint addresses and confirmed transaction signatures saved to deployments/devnet.json.");
  } else {
    console.log("\nNo transactions were sent and no deployment addresses were saved.");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
