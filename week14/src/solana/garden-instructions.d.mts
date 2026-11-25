import { PublicKey, TransactionInstruction } from '@solana/web3.js';

export function createSetPausedInstruction(input: {
  programId: PublicKey;
  gardenState: PublicKey;
  admin: PublicKey;
  paused: boolean;
}): TransactionInstruction;

export function createSetSecondaryAdminInstruction(input: {
  programId: PublicKey;
  gardenState: PublicKey;
  admin: PublicKey;
  secondaryAdmin: PublicKey;
}): TransactionInstruction;
