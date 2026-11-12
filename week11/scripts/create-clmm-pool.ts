/**
 * CryptoGarden: Скрипт создания пула Raydium CLMM (Concentrated Liquidity)
 * для торговой пары BLOOM / WSOL на Devnet.
 *
 * Архитектура CLMM:
 *   - Raydium Concentrated Liquidity Market Maker
 *   - Диапазонная ликвидность с тиками (Tick Spacing)
 *   - Высокая капиталоэффективность по сравнению с x*y=k
 */

import {
  Connection,
  Keypair,
  PublicKey,
  clusterApiUrl,
} from "@solana/web3.js";
import { NATIVE_MINT } from "@solana/spl-token";
import Decimal from "decimal.js";
import * as fs from "fs";
import * as path from "path";

// Raydium CLMM Program ID на Devnet
const RAYDIUM_CLMM_DEVNET = new PublicKey("DRayAUgENGQBKVaX8owNhgzkEDyoHTGVEGHVJT1E9pfH");

function loadWallet(): Keypair {
  const keyPath = path.join(process.env.USERPROFILE || "", ".config", "solana", "id.json");
  const raw = JSON.parse(fs.readFileSync(keyPath, "utf-8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

async function main() {
  console.log("============================================================");
  console.log("🌸 CryptoGarden: Создание Raydium CLMM пула (BLOOM / WSOL)");
  console.log("============================================================\n");

  const connection = new Connection(clusterApiUrl("devnet"), "confirmed");
  const wallet = loadWallet();

  console.log("Владелец / Payer :", wallet.publicKey.toBase58());
  console.log("Raydium CLMM Devnet:", RAYDIUM_CLMM_DEVNET.toBase58());

  // Токены пары
  const WSOL_MINT = NATIVE_MINT; // So11111111111111111111111111111111111111112
  
  // Читаем BLOOM Mint из конфига или используем фиксированный девнет адрес
  let bloomMintStr = "8K3c4xy3q98QMtRAB6xdCWQppj6sS6XGp7NLqrUVRQpA";
  const configPath = path.join(__dirname, "tokens-config.json");
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    bloomMintStr = config.bloomMint || bloomMintStr;
  }
  const BLOOM_MINT = new PublicKey(bloomMintStr);

  console.log("Token A (BLOOM):", BLOOM_MINT.toBase58());
  console.log("Token B (WSOL) :", WSOL_MINT.toBase58());

  // 1. Расчет начальной цены: 1 BLOOM = 0.001 SOL (1 SOL = 1000 BLOOM)
  const initialPrice = new Decimal(0.001);
  console.log(`\n1. Начальная цена пула: 1 BLOOM = ${initialPrice.toString()} SOL`);

  // 2. Расчет тиков (Ticks)
  // В CLMM цена связана с тиком формулой: P = 1.0001^tick
  // tick = ln(price) / ln(1.0001)
  const tickSpacing = 60; // стандартный шаг тиков для 0.25% комиссии
  const rawTick = Math.round(Math.log(initialPrice.toNumber()) / Math.log(1.0001));
  const currentTick = Math.floor(rawTick / tickSpacing) * tickSpacing;

  console.log(`- Вычисленный начальный тик (currentTick): ${currentTick}`);
  console.log(`- Шаг тиков (tickSpacing): ${tickSpacing}`);

  // 3. Диапазон концентрации ликвидности для сада
  // Например, концентрируем ликвидность в диапазоне [-30%, +50%] от текущей цены
  const tickLower = currentTick - 10 * tickSpacing;
  const tickUpper = currentTick + 10 * tickSpacing;

  const priceLower = Math.pow(1.0001, tickLower);
  const priceUpper = Math.pow(1.0001, tickUpper);

  console.log("\n2. Параметры диапазона ликвидности (Concentrated Range):");
  console.log(`- Нижний тик: ${tickLower} (Цена: ${priceLower.toFixed(6)} SOL)`);
  console.log(`- Верхний тик: ${tickUpper} (Цена: ${priceUpper.toFixed(6)} SOL)`);
  console.log(`- Эффективность капитала: ~${(1 / (1 - Math.sqrt(priceLower / priceUpper))).toFixed(1)}x по сравнению с classic AMM (x*y=k)`);

  // 4. Подготовка параметров пула для Raydium SDK
  const poolParams = {
    programId: RAYDIUM_CLMM_DEVNET.toBase58(),
    tokenMintA: BLOOM_MINT.toBase58(),
    tokenMintB: WSOL_MINT.toBase58(),
    initialPrice: initialPrice.toString(),
    currentTick,
    tickSpacing,
    tickLower,
    tickUpper,
    ammConfigIndex: 0, // 0.25% fee tier
  };

  const poolConfigPath = path.join(__dirname, "clmm-pool-config.json");
  fs.writeFileSync(poolConfigPath, JSON.stringify(poolParams, null, 2));

  console.log(`\n✅ Конфигурация пула CLMM сформирована и записана в:`);
  console.log(`   ${poolConfigPath}`);
  console.log("\nГотово для открытия позиций и CPI интеграции на Неделях 12-13!");
}

main().catch(console.error);
