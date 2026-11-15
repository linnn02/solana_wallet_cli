import { DEV_API_URLS, PoolUtils, Raydium, parseBigNumberish } from "@raydium-io/raydium-sdk-v2";
import { parseTokenAmount } from "./amounts.mjs";
import { checkSlippage, clmm, loadVault, memo, plan, ro, rw, tokens } from "./raydiumContext";
import type { VaultContext } from "./raydiumContext";

export async function buildVaultSwap(c: VaultContext, input: "BLOOM" | "SOLBERRY", amount: string, slippageBps: number) {
  checkSlippage(slippageBps);
  const v = await loadVault(c);
  const { pool } = v;
  const bloomIn = input === "BLOOM";
  const mintIn = bloomIn ? c.bloomMint : c.secondMint;
  const mintOut = bloomIn ? c.secondMint : c.bloomMint;
  const inputA = mintIn.equals(pool.mintA);
  const raw = parseTokenAmount(amount, inputA ? pool.mintDecimalsA : pool.mintDecimalsB);
  if (raw > (bloomIn ? v.bloom.amount : v.second.amount) / 2n) throw new Error("За один обмен можно использовать до половины баланса хранилища.");
  const sdk = await Raydium.load({ connection: c.connection, cluster: "devnet", disableFeatureCheck: true, disableLoadToken: true, urlConfigs: DEV_API_URLS });
  const [market, epochInfo] = await Promise.all([sdk.clmm.getPoolInfoFromRpc(c.poolId.toBase58()), c.connection.getEpochInfo("confirmed")]);
  const blockTimestamp = await c.connection.getBlockTime(epochInfo.absoluteSlot);
  if (blockTimestamp === null) throw new Error("Не удалось получить время блока для котировки.");
  const quote = PoolUtils.computeAmountOut({
    poolInfo: market.computePoolInfo, tickarrayBitmapExtension: market.computePoolInfo.exBitmapInfo,
    tickArrayCache: market.tickData[c.poolId.toBase58()], baseMint: mintIn, epochInfo,
    amountIn: parseBigNumberish(raw.toString()), slippage: slippageBps / 10_000, blockTimestamp, catchLiquidityInsufficient: false,
  });
  const minOut = BigInt(quote.minAmountOut.amount.toString());
  if (!quote.allTrade || minOut <= 0n || quote.remainingAccounts.length === 0) throw new Error("Недостаточно ликвидности для этого обмена.");
  const keys = [
    ...v.baseKeys, ro(pool.configId), rw(bloomIn ? v.vault : v.secondVault), rw(bloomIn ? v.secondVault : v.vault),
    rw(inputA ? pool.vaultA : pool.vaultB), rw(inputA ? pool.vaultB : pool.vaultA), rw(pool.observationId),
    ro(mintIn), ro(mintOut), ro(clmm), ...tokens, ro(memo), rw(market.computePoolInfo.exBitmapAccount), ...quote.remainingAccounts.map(rw),
  ];
  return {
    ...plan(c, keys, [74,142,78,26,182,48,82,118], [
      {type:"u64",value:raw}, {type:"u64",value:minOut}, {type:"u128",value:0n}, {type:"bool",value:true},
    ]),
    amountIn: raw, expectedOut: BigInt(quote.amountOut.amount.toString()), minOut,
    outputDecimals: inputA ? pool.mintDecimalsB : pool.mintDecimalsA,
  };
}
