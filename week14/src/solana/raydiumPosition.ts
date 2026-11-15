import {
  LiquidityMathUtil, MAX_TICK, MIN_TICK, PersonalPositionLayout, PoolUtil, TickArrayUtil,
  TickUtil, getPdaExBitmapAccount, getPdaPersonalPositionAddress, getPdaProtocolPositionAddress,
  getPdaTickArrayAddress, parseBigNumberish,
} from "@raydium-io/raydium-sdk-v2";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Keypair, PublicKey, SYSVAR_RENT_PUBKEY, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import { parseTokenAmount } from "./amounts.mjs";
import { checkSlippage, clmm, loadVault, memo, plan, ro, rw, signer, tokens } from "./raydiumContext";
import type { VaultContext } from "./raydiumContext";

type Vault = Awaited<ReturnType<typeof loadVault>>;
export interface OpenPositionLimits {
  maxBloom: string;
  maxSolberry: string;
  slippageBps: number;
  tickLower?: number;
  tickUpper?: number;
}

function positionAddresses(c: VaultContext, v: Vault, mint: PublicKey, lower: number, upper: number) {
  const spacing = v.pool.tickSpacing;
  if (![lower, upper].every(t => Number.isInteger(t) && t % spacing === 0 && t >= MIN_TICK && t <= MAX_TICK) || lower >= upper) {
    throw new Error("Границы позиции должны соответствовать шагу тиков пула.");
  }
  const starts = [lower, upper].map(tick => TickArrayUtil.getTickArrayStartIndex(tick, spacing));
  return {
    starts, ticks: starts.map(i => rw(getPdaTickArrayAddress(clmm, c.poolId, i).publicKey)),
    nft: getAssociatedTokenAddressSync(mint, v.garden, true, TOKEN_2022_PROGRAM_ID),
    personal: getPdaPersonalPositionAddress(clmm, mint).publicKey,
    protocol: getPdaProtocolPositionAddress(clmm, c.poolId, lower, upper).publicKey,
    bitmap: PoolUtil.isOverflowDefaultTickarrayBitmap({ tickSpacing: spacing, tickIndexs: starts })
      ? [rw(getPdaExBitmapAccount(clmm, c.poolId).publicKey)] : [],
  };
}

function parseLimit(text: string, decimals: number) {
  return /^0(?:\.0+)?$/.test(text.trim()) ? 0n : parseTokenAmount(text, decimals);
}

export async function buildVaultOpen(c: VaultContext, limits: OpenPositionLimits) {
  checkSlippage(limits.slippageBps);
  const v = await loadVault(c);
  if (v.state.activePositionsCount || !PublicKey.default.equals(new PublicKey(v.state.positionNftMint))) throw new Error("У Vault уже есть открытая позиция.");
  const { pool } = v;
  const maxBloom = parseLimit(limits.maxBloom, v.bloomFirst ? pool.mintDecimalsA : pool.mintDecimalsB);
  const maxSolberry = parseLimit(limits.maxSolberry, v.bloomFirst ? pool.mintDecimalsB : pool.mintDecimalsA);
  if (maxBloom > v.bloom.amount || maxSolberry > v.second.amount) throw new Error("Максимум для позиции превышает баланс Vault.");
  const [maxA, maxB] = v.bloomFirst ? [maxBloom, maxSolberry] : [maxSolberry, maxBloom];
  const spacing = pool.tickSpacing;
  const halfWidth = Math.log(1.05) / Math.log(1.0001);
  const lower = limits.tickLower ?? Math.max(Math.ceil(MIN_TICK / spacing), Math.floor((pool.tickCurrent - halfWidth) / spacing)) * spacing;
  const upper = limits.tickUpper ?? Math.min(Math.floor(MAX_TICK / spacing), Math.ceil((pool.tickCurrent + halfWidth) / spacing)) * spacing;
  const mint = Keypair.generate();
  const p = positionAddresses(c, v, mint.publicKey, lower, upper);
  const budget = (cap: bigint) => parseBigNumberish((cap * 10000n / BigInt(10000 + limits.slippageBps)).toString());
  const liquidity = LiquidityMathUtil.getLiquidityFromAmounts(
    pool.sqrtPriceX64, TickUtil.getSqrtPriceAtTick(lower), TickUtil.getSqrtPriceAtTick(upper), budget(maxA), budget(maxB),
  );
  if (liquidity.isZero()) throw new Error("Для выбранного диапазона требуется больший баланс соответствующих токенов.");
  const keys = [...v.baseKeys, signer(mint.publicKey), rw(p.nft), rw(p.personal), rw(p.protocol), ...p.ticks,
    rw(pool.vaultA), rw(pool.vaultB), ro(pool.mintA), ro(pool.mintB), ro(clmm), ro(SYSVAR_RENT_PUBKEY),
    ro(SystemProgram.programId), ...tokens, ro(ASSOCIATED_TOKEN_PROGRAM_ID), ...p.bitmap];
  return { ...plan(c, keys, [78,47,106,78,6,21,133,178], [
    {type:"i32",value:lower}, {type:"i32",value:upper}, {type:"i32",value:p.starts[0]}, {type:"i32",value:p.starts[1]},
    {type:"u128",value:liquidity.toString()}, {type:"u64",value:maxA}, {type:"u64",value:maxB},
  ], [mint]), tickLower: lower, tickUpper: upper, maxBloom, maxSolberry, positionMint: mint.publicKey };
}

async function readPosition(c: VaultContext, v: Vault) {
  const mint = new PublicKey(v.state.positionNftMint);
  if (v.state.activePositionsCount !== 1 || mint.equals(PublicKey.default)) throw new Error("У Vault нет активной позиции.");
  const personal = getPdaPersonalPositionAddress(clmm, mint).publicKey;
  const info = await c.connection.getAccountInfo(personal, "confirmed");
  if (!info?.owner.equals(clmm) || info.data.length < PersonalPositionLayout.span ||
      !info.data.subarray(0, 8).equals(Buffer.from([70, 111, 150, 126, 230, 15, 25, 117]))) throw new Error("Позиция Raydium не найдена.");
  const position = PersonalPositionLayout.decode(info.data);
  if (!position.nftMint.equals(mint) || !position.poolId.equals(c.poolId)) throw new Error("Позиция принадлежит другому пулу.");
  return { mint, position, ...positionAddresses(c, v, mint, position.tickLower, position.tickUpper) };
}

async function rewardDestinations(c: VaultContext, v: Vault) {
  const rewards = v.pool.rewardInfos.filter(reward => !reward.mint.equals(PublicKey.default));
  const keys: ReturnType<typeof rw>[] = [];
  const create: TransactionInstruction[] = [];
  if (rewards.length === 0) return { keys, create };
  const mints = await c.connection.getMultipleAccountsInfo(rewards.map(r => r.mint), "confirmed");
  for (const [index, reward] of rewards.entries()) {
    const program = mints[index]?.owner;
    if (!program || !(program.equals(TOKEN_PROGRAM_ID) || program.equals(TOKEN_2022_PROGRAM_ID))) throw new Error("Неизвестная программа токена награды.");
    let destination = v.vault;
    if (reward.mint.equals(c.secondMint)) destination = v.secondVault;
    else if (!reward.mint.equals(c.bloomMint)) {
      destination = getAssociatedTokenAddressSync(reward.mint, v.garden, true, program);
      create.push(createAssociatedTokenAccountIdempotentInstruction(c.admin, destination, v.garden, reward.mint, program));
    }
    keys.push(rw(reward.vault), rw(destination), ro(reward.mint));
  }
  return { keys, create };
}

async function decrease(c: VaultContext, close: boolean, bps: number) {
  checkSlippage(bps);
  const v = await loadVault(c);
  const p = await readPosition(c, v);
  const reward = await rewardDestinations(c, v);
  const { pool } = v;
  const amounts = LiquidityMathUtil.getAmountsForLiquidity(pool.sqrtPriceX64, TickUtil.getSqrtPriceAtTick(p.position.tickLower),
    TickUtil.getSqrtPriceAtTick(p.position.tickUpper), p.position.liquidity, false);
  const minimum = (amount: string) => {
    const value = BigInt(amount);
    const bound = value * BigInt(10000 - bps) / 10000n;
    return value > 0n && bound === 0n ? 1n : bound;
  };
  const minA = minimum(amounts.amountA.toString()), minB = minimum(amounts.amountB.toString());
  if (close && !p.position.liquidity.isZero() && minA + minB === 0n) throw new Error("Ожидаемый возврат меньше минимальной единицы токена.");
  const keys = [...v.baseKeys, close ? rw(p.mint) : ro(p.mint), rw(p.nft), rw(p.personal), rw(p.protocol),
    rw(pool.vaultA), rw(pool.vaultB), ro(pool.mintA), ro(pool.mintB), ...p.ticks, ro(clmm), ...tokens, ro(memo),
    ...(close ? [ro(SystemProgram.programId)] : []), ...p.bitmap, ...reward.keys];
  const result = close
    ? plan(c, keys, [245,239,22,13,21,246,210,205], [{type:"u64",value:minA},{type:"u64",value:minB}])
    : plan(c, keys, [13,156,183,52,13,103,122,12], []);
  const [compute, ix] = result.transaction.instructions;
  result.transaction.instructions = [compute, ...reward.create, ix];
  return { ...result, minBloom: v.bloomFirst ? minA : minB, minSolberry: v.bloomFirst ? minB : minA };
}

export const buildVaultClose = (c: VaultContext, slippageBps: number) => decrease(c, true, slippageBps);
export const buildVaultCollect = (c: VaultContext) => decrease(c, false, 0);
