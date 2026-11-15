import { DEVNET_PROGRAM_ID, PoolInfoLayout, MEMO_PROGRAM_ID } from "@raydium-io/raydium-sdk-v2";
import { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID, unpackAccount } from "@solana/spl-token";
import { ComputeBudgetProgram, Connection, Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import type { AccountMeta } from "@solana/web3.js";
import { decodeGardenState } from "./garden-state.mjs";
import { encodeInstructionData } from "./instruction-data.mjs";
import type { AnchorArgument } from "./instruction-data.mjs";

export interface VaultContext {
  connection: Connection;
  programId: PublicKey;
  admin: PublicKey;
  bloomMint: PublicKey;
  secondMint: PublicKey;
  poolId: PublicKey;
}

export const clmm = DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID;
export const memo = MEMO_PROGRAM_ID;
export const ro = (pubkey: PublicKey): AccountMeta => ({ pubkey, isWritable: false, isSigner: false });
export const rw = (pubkey: PublicKey): AccountMeta => ({ pubkey, isWritable: true, isSigner: false });
export const signer = (pubkey: PublicKey): AccountMeta => ({ pubkey, isWritable: true, isSigner: true });
export const tokens = [ro(TOKEN_PROGRAM_ID), ro(TOKEN_2022_PROGRAM_ID)];

export function checkSlippage(bps: number) {
  if (!Number.isInteger(bps) || bps < 0 || bps >= 10_000) throw new Error("Укажите допустимое проскальзывание от 0 до 99,99%.");
}

export function plan(c: VaultContext, keys: AccountMeta[], discriminator: number[], args: AnchorArgument[], signers: Keypair[] = []) {
  const ix = new TransactionInstruction({ programId: c.programId, keys, data: encodeInstructionData(discriminator, args) });
  const transaction = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), ix);
  return { transaction, signers };
}

export async function loadVault(c: VaultContext) {
  const pda = (label: string, key: PublicKey) => PublicKey.findProgramAddressSync([Buffer.from(label), key.toBuffer()], c.programId)[0];
  const garden = pda("garden", c.bloomMint);
  const vault = pda("garden_vault", garden);
  const secondVault = pda("garden_vault_second", garden);
  const [gardenInfo, poolInfo, bloomInfo, secondInfo] = await c.connection.getMultipleAccountsInfo(
    [garden, c.poolId, vault, secondVault], "confirmed",
  );
  if (!gardenInfo?.owner.equals(c.programId)) throw new Error("Аккаунт Vault не найден.");
  if (!poolInfo?.owner.equals(clmm) || poolInfo.data.length < PoolInfoLayout.span ||
      !poolInfo.data.subarray(0, 8).equals(Buffer.from([247, 237, 227, 245, 215, 195, 222, 70]))) throw new Error("Пул Raydium CLMM не найден в Devnet.");
  const pool = PoolInfoLayout.decode(poolInfo.data);
  const state = decodeGardenState(gardenInfo.data);
  const bloomFirst = pool.mintA.equals(c.bloomMint);
  if (!(bloomFirst ? pool.mintB.equals(c.secondMint) : pool.mintA.equals(c.secondMint) && pool.mintB.equals(c.bloomMint))) {
    throw new Error("Токены пула и Vault не совпадают.");
  }
  if (!c.admin.equals(new PublicKey(state.admin))) throw new Error("Операция доступна администратору Vault.");
  if (!c.bloomMint.equals(new PublicKey(state.harvestMint)) || !c.secondMint.equals(new PublicKey(state.secondMint)) ||
      !vault.equals(new PublicKey(state.vaultTokenAccount)) || !secondVault.equals(new PublicKey(state.secondVault))) {
    throw new Error("Аккаунты хранилища не совпадают с настройками Vault.");
  }
  const bloom = unpackAccount(vault, bloomInfo);
  const second = unpackAccount(secondVault, secondInfo);
  if (!bloom.owner.equals(garden) || !second.owner.equals(garden) || !bloom.mint.equals(c.bloomMint) || !second.mint.equals(c.secondMint)) {
    throw new Error("Не удалось подтвердить владельца или mint хранилища.");
  }
  const baseKeys = [signer(c.admin), rw(garden), rw(vault), rw(secondVault), ro(c.secondMint), rw(c.poolId)];
  return { pool, garden, vault, secondVault, baseKeys, state, bloom, second, bloomFirst };
}
