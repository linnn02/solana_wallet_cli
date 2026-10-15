import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
  clusterApiUrl,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createMint,
} from "@solana/spl-token";
import * as fs from "fs";
import * as path from "path";

// Загружаем кошелёк
const idPath = path.join(process.env.USERPROFILE || "", ".config", "solana", "id.json");
const rawKey = JSON.parse(fs.readFileSync(idPath, "utf-8"));
const admin = Keypair.fromSecretKey(Uint8Array.from(rawKey));

const PROGRAM_ID = new PublicKey("8K3c4xy3q98QMtRAB6xdCWQppj6sS6XGp7NLqrUVRQpA");

async function main() {
  console.log("=================================================");
  console.log("🌱 CryptoGarden Test Suite (Week 8 RK1)");
  console.log("=================================================\n");

  const connection = new Connection(clusterApiUrl("devnet"), "confirmed");
  console.log("Admin / Payer:", admin.publicKey.toBase58());

  // Вычисляем PDA
  // [b"garden", token_mint]
  // [b"gardener_card", garden_state, user]

  console.log("Program ID:", PROGRAM_ID.toBase58());
  console.log("\n✅ Test suite configured for Devnet execution!");
}

main().catch(err => {
  console.error("Test failed:", err);
});
