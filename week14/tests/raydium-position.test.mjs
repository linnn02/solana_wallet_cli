import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import { Keypair, PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { createRequire } from "node:module";
import { createServer } from "vite";

const require = createRequire(import.meta.url);
const { PoolInfoLayout, PersonalPositionLayout, Q64, parseBigNumberish, DEVNET_PROGRAM_ID, getPdaProtocolPositionAddress } = require("@raydium-io/raydium-sdk-v2");
const key = () => Keypair.generate().publicKey;
let server, builders, swap;
before(async () => {
  server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: "custom" });
  builders = await server.ssrLoadModule("/src/solana/raydiumPosition.ts");
  swap = await server.ssrLoadModule("/src/solana/raydiumSwap.ts");
});
after(async () => { await server?.close(); });

function fixture(active) {
  const [programId, poolId, admin, bloomMint, secondMint, nft] = Array.from({length: 6}, key);
  const clmm = DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID;
  const pda = (name, base) => PublicKey.findProgramAddressSync([Buffer.from(name), base.toBuffer()], programId)[0];
  const garden = pda("garden", bloomMint), vault = pda("garden_vault", garden), second = pda("garden_vault_second", garden);
  const gardenData = Buffer.alloc(334);
  gardenData.set([191,224,150,244,221,220,99,45]);
  for (const [address, offset] of [[admin,8],[bloomMint,40],[vault,72],[secondMint,166],[second,198]]) gardenData.set(address.toBuffer(), offset);
  if (active) { gardenData.writeUInt32LE(1,160); gardenData.set(nft.toBuffer(),238); }
  const poolBytes = Buffer.alloc(PoolInfoLayout.span);
  const pool = PoolInfoLayout.decode(poolBytes);
  PoolInfoLayout.encode({...pool, mintA: secondMint, mintB:bloomMint, vaultA:key(),vaultB:key(),mintDecimalsA:6,mintDecimalsB:6,tickSpacing:60,sqrtPriceX64:Q64}, poolBytes);
  poolBytes.set([247,237,227,245,215,195,222,70]);
  const positionBytes = Buffer.alloc(PersonalPositionLayout.span);
  const position = PersonalPositionLayout.decode(positionBytes);
  PersonalPositionLayout.encode({...position, tickLower:-540,tickUpper:540,nftMint:nft,poolId,liquidity:parseBigNumberish("123456789")},positionBytes);
  positionBytes.set([70,111,150,126,230,15,25,117]);
  const token = mint => {
    const data = Buffer.alloc(165);
    data.set(mint.toBuffer()); data.set(garden.toBuffer(),32); data.writeBigUInt64LE(1000000000n,64); data[108] = 1;
    return {owner:TOKEN_PROGRAM_ID, data};
  };
  const connection = {
    getMultipleAccountsInfo: async () => [{owner:programId,data:gardenData},{owner:clmm,data:poolBytes},token(bloomMint),token(secondMint)],
    getAccountInfo: async () => ({owner:clmm,data:positionBytes}),
  };
  return {connection,programId,poolId,admin,bloomMint,secondMint};
}

test("open sends the user's maxima in pool mint order and requires a fresh Token-2022 NFT signer", async () => {
  const c = fixture(false);
  const result = await builders.buildVaultOpen(c,{maxBloom:"3.5",maxSolberry:"1.75",slippageBps:100});
  const ix = result.transaction.instructions.at(-1);
  assert.equal(ix.data.readBigUInt64LE(40),1750000n);
  assert.equal(ix.data.readBigUInt64LE(48),3500000n);
  assert.ok(ix.programId.equals(c.programId));
  assert.equal(result.signers.length,1);
  assert.ok(ix.keys[6].isSigner && ix.keys[6].pubkey.equals(result.signers[0].publicKey));
  const expected = getPdaProtocolPositionAddress(DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID,c.poolId,result.tickLower,result.tickUpper).publicKey;
  assert.ok(ix.keys[9].pubkey.equals(expected));
  assert.ok(!ix.keys[8].pubkey.equals(expected));
});

test("close protects the real principal and collection uses a distinct IDL instruction", async () => {
  const c = fixture(true);
  const closed = await builders.buildVaultClose(c,100);
  const collected = await builders.buildVaultCollect(c);
  const close = closed.transaction.instructions.at(-1), collect = collected.transaction.instructions.at(-1);
  assert.ok(closed.minBloom > 0n && closed.minSolberry > 0n);
  assert.equal(close.data.readBigUInt64LE(8),closed.minSolberry);
  assert.equal(close.data.readBigUInt64LE(16),closed.minBloom);
  assert.equal(collect.data.length,8);
  assert.deepEqual(Array.from(collect.data),[13,156,183,52,13,103,122,12]);
  assert.equal(close.keys.length, collect.keys.length+1);
});

test("admin, vault-balance, and range limits fail before any signing request", async () => {
  const c = fixture(false);
  const params = {maxBloom:"1",maxSolberry:"1",slippageBps:100};
  await assert.rejects(builders.buildVaultOpen({...c,admin:key()},params), /администратору/);
  await assert.rejects(builders.buildVaultOpen(c,{...params,tickLower:1}),/шага|шагу/);
  await assert.rejects(builders.buildVaultOpen(c,{...params,maxBloom:"1001"}),/баланс/);
  await assert.rejects(swap.buildVaultSwap(c,"BLOOM","501",100),/половины/);
  await assert.rejects(builders.buildVaultClose(c,100),/нет активной/);
});
