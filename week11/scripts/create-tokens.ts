import {
  Connection,
  Keypair,
  clusterApiUrl,
} from "@solana/web3.js";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import * as fs from "fs";
import * as path from "path";

function loadWallet(): Keypair {
  const keyPath = path.join(process.env.USERPROFILE || "", ".config", "solana", "id.json");
  const raw = JSON.parse(fs.readFileSync(keyPath, "utf-8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

async function main() {
  console.log("=================================================");
  console.log("🌱 CryptoGarden: Создание игровых токенов (BLOOM)");
  console.log("=================================================\n");

  const connection = new Connection(clusterApiUrl("devnet"), "confirmed");
  const payer = loadWallet();

  console.log("Кошелек создателя:", payer.publicKey.toBase58());

  // 1. Создаем токен BLOOM (6 знаков после запятой, как у USDC)
  console.log("\n1. Создание Mint токена $BLOOM...");
  const bloomMint = await createMint(
    connection,
    payer,
    payer.publicKey, // mint authority
    payer.publicKey, // freeze authority
    6
  );
  console.log("✅ Токен BLOOM Mint создан:", bloomMint.toBase58());

  // 2. Создаем ATA для пользователя
  console.log("\n2. Создание ассоциированного аккаунта (ATA)...");
  const userAta = await getOrCreateAssociatedTokenAccount(
    connection,
    payer,
    bloomMint,
    payer.publicKey
  );
  console.log("✅ ATA пользователя:", userAta.address.toBase58());

  // 3. Минтим стартовый запас для ликвидности (1,000,000 BLOOM)
  const initialSupply = 1_000_000 * 1e6;
  console.log(`\n3. Минтинг начального запаса (1,000,000 BLOOM)...`);
  await mintTo(
    connection,
    payer,
    bloomMint,
    userAta.address,
    payer.publicKey,
    initialSupply
  );
  console.log("✅ Начальная эмиссия успешно начислена!");

  // Сохраняем адреса в конфиг
  const config = {
    network: "devnet",
    bloomMint: bloomMint.toBase58(),
    creator: payer.publicKey.toBase58(),
    decimals: 6,
    initialSupply: 1_000_000,
    createdAt: new Date().toISOString(),
  };

  const configPath = path.join(__dirname, "tokens-config.json");
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  console.log(`\n📄 Конфигурация токенов сохранена в ${configPath}`);
}

main().catch(console.error);
