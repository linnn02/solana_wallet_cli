import { PublicKey, TransactionInstruction } from '@solana/web3.js';
import { encodeInstructionData } from './instruction-data.mjs';

const SET_PAUSED_DISCRIMINATOR = [91, 60, 125, 192, 176, 225, 166, 218];
const SET_SECONDARY_ADMIN_DISCRIMINATOR = [201, 219, 152, 184, 207, 248, 204, 135];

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

export function createSetSecondaryAdminInstruction({ programId, gardenState, admin, secondaryAdmin }) {
  const primary = new PublicKey(admin);
  const secondary = new PublicKey(secondaryAdmin);
  if (primary.equals(secondary)) {
    throw new Error('Secondary administrator must be different from the primary administrator.');
  }
  if (secondary.equals(PublicKey.default)) {
    throw new Error('Secondary administrator address cannot be empty.');
  }

  return new TransactionInstruction({
    programId: new PublicKey(programId),
    keys: [
      { pubkey: new PublicKey(gardenState), isSigner: false, isWritable: true },
      { pubkey: primary, isSigner: true, isWritable: false },
      { pubkey: secondary, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(SET_SECONDARY_ADMIN_DISCRIMINATOR),
  });
}
