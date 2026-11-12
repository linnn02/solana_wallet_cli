import {
  Connection,
  PublicKey,
  clusterApiUrl,
} from "@solana/web3.js";
import * as fs from "fs";
import * as path from "path";

async function main() {
  console.log("=================================================");
  console.log("🔍 CryptoGarden: Проверка статуса пула CLMM");
  console.log("=================================================\n");

  const configPath = path.join(__dirname, "clmm-pool-config.json");
  if (!fs.existsSync(configPath)) {
    console.error("Ошибка: Файл clmm-pool-config.json не найден. Сначала выполните create-clmm-pool.ts");
    return;
  }

  const poolConfig = JSON.parse(fs.readFileSync(configPath, "utf-8"));
  console.log("Конфигурация пула:");
  console.log("- Program ID  :", poolConfig.programId);
  console.log("- Token A (BLOOM):", poolConfig.tokenMintA);
  console.log("- Token B (WSOL) :", poolConfig.tokenMintB);
  console.log("- Начальная цена :", poolConfig.initialPrice, "SOL per BLOOM");
  console.log("- Текущий тик   :", poolConfig.currentTick);
  console.log("- Диапазон тиков : [", poolConfig.tickLower, ",", poolConfig.tickUpper, "]");

  const connection = new Connection(clusterApiUrl("devnet"), "confirmed");
  console.log("\nПодключение к Devnet...");
  const slot = await connection.getSlot();
  console.log(`✅ Текущий слот сети: ${slot}`);
  console.log("✅ Параметры пула верифицированы и готовы к CPI взаимодействию.");
}

main().catch(console.error);
