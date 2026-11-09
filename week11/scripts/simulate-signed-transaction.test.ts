import assert from "node:assert/strict";
import test from "node:test";
import { Connection, Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { simulateSignedTransaction } from "./simulate-signed-transaction";

test("signers are passed to RPC transaction simulation", async () => {
  const payer = Keypair.generate();
  const recipient = Keypair.generate().publicKey;
  const transaction = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: recipient, lamports: 1 }),
  );
  let signerCount = 0;
  const connection = {
    simulateTransaction: async (_transaction: Transaction, signers?: Keypair[]) => {
      signerCount = signers?.length ?? 0;
      return { value: { err: null, logs: [] } };
    },
  } as unknown as Connection;

  await simulateSignedTransaction(connection, transaction, [payer]);

  assert.equal(signerCount, 1);
});

test("simulation errors include the RPC logs", async () => {
  const payer = Keypair.generate();
  const transaction = new Transaction();
  const connection = {
    simulateTransaction: async () => ({ value: { err: { InstructionError: [0, "Custom"] }, logs: ["program failed"] } }),
  } as unknown as Connection;

  await assert.rejects(
    simulateSignedTransaction(connection, transaction, [payer]),
    /program failed/,
  );
});
