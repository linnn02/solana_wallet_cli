import { Connection, Signer, Transaction } from "@solana/web3.js";

export async function simulateSignedTransaction(
  connection: Connection,
  transaction: Transaction,
  signers: Signer[],
): Promise<void> {
  const simulation = await connection.simulateTransaction(transaction, signers);
  if (simulation.value.err) {
    throw new Error(
      `Transaction simulation failed: ${JSON.stringify(simulation.value.err)}\n${simulation.value.logs?.join("\n") ?? ""}`,
    );
  }
}
