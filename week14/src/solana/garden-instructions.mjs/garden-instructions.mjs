import { PublicKey, TransactionInstruction } from '@solana/web3.js';
import { encodeInstructionData } from './instruction-data.mjs';

const SET_PAUSED_DISCRIMINATOR = [91, 60, 125, 192, 176, 225, 166, 218];

export function createSetPausedInstruction({ programId, gardenState, admin, paused }) {
  if (typeof paused !== 'boolean') {
    throw new TypeError('Anchor setPaused argument must be a boolean.');
  }

  return new TransactionInstruction({
    programId: new PublicKey(programId),
    keys: [
      { pubkey: new PublicKey(gardenState), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(admin), isSigner: true, isWritable: false },
    ],
    data: encodeInstructionData(SET_PAUSED_DISCRIMINATOR, [{ type: 'bool', value: paused }]),
  });
}
