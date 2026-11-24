import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PublicKey } from '@solana/web3.js';
import { createSetPausedInstruction, createSetSecondaryAdminInstruction } from '../src/solana/garden-instructions.mjs';

test('builds the admin-only Anchor pause instruction with the canonical discriminator', () => {
  const programId = new PublicKey('11111111111111111111111111111111');
  const gardenState = new PublicKey('SysvarRent111111111111111111111111111111111');
  const admin = new PublicKey('Vote111111111111111111111111111111111111111');

  const instruction = createSetPausedInstruction({ programId, gardenState, admin, paused: true });

  assert.ok(instruction.programId.equals(programId));
  assert.deepEqual(instruction.keys.map(({ pubkey, isSigner, isWritable }) => ({
    pubkey: pubkey.toBase58(), isSigner, isWritable,
  })), [
    { pubkey: gardenState.toBase58(), isSigner: false, isWritable: true },
    { pubkey: admin.toBase58(), isSigner: true, isWritable: false },
  ]);
  assert.deepEqual([...instruction.data], [91, 60, 125, 192, 176, 225, 166, 218, 1]);
});

test('rejects a non-boolean pause value before constructing a transaction', () => {
  assert.throws(() => createSetPausedInstruction({
    programId: PublicKey.default,
    gardenState: PublicKey.default,
    admin: PublicKey.default,
    paused: 1,
  }), /boolean/);
});

test('builds the primary-admin-only instruction to assign a secondary administrator', () => {
  const programId = new PublicKey('11111111111111111111111111111111');
  const gardenState = new PublicKey('SysvarRent111111111111111111111111111111111');
  const admin = new PublicKey('Vote111111111111111111111111111111111111111');
  const secondaryAdmin = new PublicKey('Stake11111111111111111111111111111111111111');

  const instruction = createSetSecondaryAdminInstruction({ programId, gardenState, admin, secondaryAdmin });

  assert.ok(instruction.programId.equals(programId));
  assert.deepEqual(instruction.keys.map(({ pubkey, isSigner, isWritable }) => ({
    pubkey: pubkey.toBase58(), isSigner, isWritable,
  })), [
    { pubkey: gardenState.toBase58(), isSigner: false, isWritable: true },
    { pubkey: admin.toBase58(), isSigner: true, isWritable: false },
    { pubkey: secondaryAdmin.toBase58(), isSigner: false, isWritable: false },
  ]);
  assert.deepEqual([...instruction.data], [201, 219, 152, 184, 207, 248, 204, 135]);
});

test('rejects assigning the primary administrator as the secondary administrator', () => {
  const admin = new PublicKey('Vote111111111111111111111111111111111111111');
  assert.throws(() => createSetSecondaryAdminInstruction({
    programId: PublicKey.default,
    gardenState: PublicKey.default,
    admin,
    secondaryAdmin: admin,
  }), /different from the primary administrator/);
});
