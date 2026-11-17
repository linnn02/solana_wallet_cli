import * as anchor from "@coral-xyz/anchor";
import { expect } from "chai";
import {
  createMint,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import * as fs from "fs";
import * as path from "path";

const provider = anchor.AnchorProvider.env();
anchor.setProvider(provider);
const idlPath = path.join(process.cwd(), "target/idl/crypto_garden.json");
const idl = JSON.parse(fs.readFileSync(idlPath, "utf8"));
const program = new anchor.Program(idl, provider) as any;
const payer = (provider.wallet as anchor.Wallet & { payer: Keypair }).payer;
const bn = (value: number) => new anchor.BN(value);

async function expectFailure(action: Promise<unknown>, expectedMessage?: string) {
  let thrown: unknown;
  try {
    await action;
  } catch (error) {
    thrown = error;
  }
  expect(thrown, "expected the transaction to fail").to.exist;
  if (expectedMessage) {
    expect(String(thrown)).to.include(expectedMessage);
  }
}

async function airdrop(publicKey: PublicKey) {
  const signature = await provider.connection.requestAirdrop(publicKey, LAMPORTS_PER_SOL);
  const latest = await provider.connection.getLatestBlockhash();
  await provider.connection.confirmTransaction({ signature, ...latest }, "confirmed");
}

describe("CryptoGarden Devnet CPI and position invariants (local validator)", () => {
  it("initializes the two-token vault, deposits shares, withdraws, and closes the user card", async () => {
    const user = Keypair.generate();
    await airdrop(user.publicKey);

    const harvestMint = await createMint(provider.connection, payer, payer.publicKey, null, 6);
    const secondMint = await createMint(provider.connection, payer, payer.publicKey, null, 9);
    const [gardenState] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden"), harvestMint.toBuffer()],
      program.programId,
    );
    const [vaultTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden_vault"), gardenState.toBuffer()],
      program.programId,
    );
    const [secondVaultTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden_vault_second"), gardenState.toBuffer()],
      program.programId,
    );
    const [shareMint] = PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), gardenState.toBuffer()],
      program.programId,
    );
    const [gardenerCard] = PublicKey.findProgramAddressSync(
      [Buffer.from("gardener"), user.publicKey.toBuffer(), gardenState.toBuffer()],
      program.programId,
    );

    const harvestAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      harvestMint,
      user.publicKey,
    );
    await mintTo(provider.connection, payer, harvestMint, harvestAccount.address, payer, 100_000);

    await program.methods.initializeGarden().accounts({
      gardenState,
      vaultTokenAccount,
      secondVaultTokenAccount,
      shareMint,
      harvestMint,
      secondMint,
      admin: payer.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      rent: SYSVAR_RENT_PUBKEY,
    }).rpc();

    const shareAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      shareMint,
      user.publicKey,
      true,
    );

    await program.methods.createGardenerCard().accounts({
      gardenerCard,
      gardenState,
      gardener: user.publicKey,
      systemProgram: SystemProgram.programId,
    }).signers([user]).rpc();

    await expectFailure(
      program.methods.deposit(bn(0)).accounts({
        gardenState,
        gardenerCard,
        vaultTokenAccount,
        shareMint,
        gardenerHarvestAccount: harvestAccount.address,
        gardenerShareAccount: shareAccount.address,
        gardener: user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([user]).rpc(),
      "DepositTooSmall",
    );

    await program.methods.deposit(bn(10_000)).accounts({
      gardenState,
      gardenerCard,
      vaultTokenAccount,
      shareMint,
      gardenerHarvestAccount: harvestAccount.address,
      gardenerShareAccount: shareAccount.address,
      gardener: user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([user]).rpc();

    const sharesAfterDeposit = await getAccount(provider.connection, shareAccount.address);
    expect(Number(sharesAfterDeposit.amount)).to.equal(10_000);

    await program.methods.withdraw(bn(5_000)).accounts({
      gardenState,
      gardenerCard,
      vaultTokenAccount,
      shareMint,
      gardenerHarvestAccount: harvestAccount.address,
      gardenerShareAccount: shareAccount.address,
      gardener: user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([user]).rpc();

    const cardAfterPartialWithdraw = await program.account.gardenerCard.fetch(gardenerCard);
    expect(Number(cardAfterPartialWithdraw.shares)).to.equal(5_000);

    await program.methods.withdrawAll().accounts({
      gardenState,
      gardenerCard,
      vaultTokenAccount,
      shareMint,
      gardenerHarvestAccount: harvestAccount.address,
      gardenerShareAccount: shareAccount.address,
      gardener: user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([user]).rpc();

    const sharesAfterWithdraw = await getAccount(provider.connection, shareAccount.address);
    expect(Number(sharesAfterWithdraw.amount)).to.equal(0);
    await program.methods.closeGardenerCard().accounts({
      gardenerCard,
      gardenState,
      gardener: user.publicKey,
    }).signers([user]).rpc();
  });

  it("rejects non-admin pause changes and blocks deposits while paused", async () => {
    const unauthorized = Keypair.generate();
    await airdrop(unauthorized.publicKey);
    const admin = payer.publicKey;
    const harvestMint = await createMint(provider.connection, payer, admin, null, 6);
    const secondMint = await createMint(provider.connection, payer, admin, null, 6);
    const [gardenState] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden"), harvestMint.toBuffer()],
      program.programId,
    );
    const [vaultTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden_vault"), gardenState.toBuffer()],
      program.programId,
    );
    const [secondVaultTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden_vault_second"), gardenState.toBuffer()],
      program.programId,
    );
    const [shareMint] = PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), gardenState.toBuffer()],
      program.programId,
    );

    await program.methods.initializeGarden().accounts({
      gardenState,
      vaultTokenAccount,
      secondVaultTokenAccount,
      shareMint,
      harvestMint,
      secondMint,
      admin,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      rent: SYSVAR_RENT_PUBKEY,
    }).rpc();

    await expectFailure(
      program.methods.setPaused(true).accounts({
        gardenState,
        admin: unauthorized.publicKey,
      }).signers([unauthorized]).rpc(),
      "Unauthorized",
    );

    await program.methods.setPaused(true).accounts({ gardenState, admin }).rpc();
    const user = Keypair.generate();
    await airdrop(user.publicKey);
    const [gardenerCard] = PublicKey.findProgramAddressSync(
      [Buffer.from("gardener"), user.publicKey.toBuffer(), gardenState.toBuffer()],
      program.programId,
    );
    await expectFailure(
      program.methods.createGardenerCard().accounts({
        gardenerCard,
        gardenState,
        gardener: user.publicKey,
        systemProgram: SystemProgram.programId,
      }).signers([user]).rpc(),
      "GardenPaused",
    );

    await program.methods.setPaused(false).accounts({ gardenState, admin }).rpc();
    await program.methods.createGardenerCard().accounts({
      gardenerCard,
      gardenState,
      gardener: user.publicKey,
      systemProgram: SystemProgram.programId,
    }).signers([user]).rpc();

    const harvestAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      harvestMint,
      user.publicKey,
    );
    const shareAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      shareMint,
      user.publicKey,
      true,
    );
    await mintTo(provider.connection, payer, harvestMint, harvestAccount.address, payer, 10_000);

    await program.methods.setPaused(true).accounts({ gardenState, admin }).rpc();
    await expectFailure(
      program.methods.deposit(bn(1_000)).accounts({
        gardenState,
        gardenerCard,
        vaultTokenAccount,
        shareMint,
        gardenerHarvestAccount: harvestAccount.address,
        gardenerShareAccount: shareAccount.address,
        gardener: user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([user]).rpc(),
      "GardenPaused",
    );
  });
});
