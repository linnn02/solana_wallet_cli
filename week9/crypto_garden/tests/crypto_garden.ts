import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import {
  createAssociatedTokenAccount,
  createMint,
  getAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Keypair, PublicKey, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import assert from "node:assert/strict";

describe("crypto_garden week 9 deposits", function () {
  this.timeout(120_000);

  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = (anchor.workspace as any).cryptoGarden as Program;
  const payer = (provider.wallet as anchor.Wallet & { payer: Keypair }).payer;
  const connection = provider.connection;

  async function fund(key: PublicKey): Promise<void> {
    const signature = await connection.requestAirdrop(key, 2 * LAMPORTS_PER_SOL);
    const latest = await connection.getLatestBlockhash();
    await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  }

  it("initializes the vault, issues shares to the depositor, and updates both on-chain accounts", async () => {
    const user = Keypair.generate();
    const attacker = Keypair.generate();
    await Promise.all([fund(user.publicKey), fund(attacker.publicKey)]);

    const tokenMint = await createMint(connection, payer, payer.publicKey, null, 6);
    const [gardenState] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden"), tokenMint.toBuffer()],
      program.programId,
    );
    const [vaultTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden_tokens"), tokenMint.toBuffer()],
      program.programId,
    );
    const [shareMint] = PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), tokenMint.toBuffer()],
      program.programId,
    );
    const [gardenerCard] = PublicKey.findProgramAddressSync(
      [Buffer.from("gardener_card"), gardenState.toBuffer(), user.publicKey.toBuffer()],
      program.programId,
    );

    await program.methods.initializeGarden().accounts({
      gardenState,
      tokenMint,
      vaultTokenAccount,
      shareMint,
      admin: payer.publicKey,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      rent: anchor.web3.SYSVAR_RENT_PUBKEY,
    }).rpc();
    await program.methods.createGardenerCard().accounts({
      gardenState,
      gardenerCard,
      user: user.publicKey,
      systemProgram: SystemProgram.programId,
    }).signers([user]).rpc();

    const userTokenAccount = await createAssociatedTokenAccount(connection, payer, tokenMint, user.publicKey);
    const userShareAccount = await createAssociatedTokenAccount(connection, payer, shareMint, user.publicKey);
    const attackerShareAccount = await createAssociatedTokenAccount(connection, payer, shareMint, attacker.publicKey);
    await mintTo(connection, payer, tokenMint, userTokenAccount, payer.publicKey, 50_000);
    const originalBalance = (await getAccount(connection, userTokenAccount)).amount;

    await assert.rejects(
      program.methods.deposit(new anchor.BN(10_000)).accounts({
        gardenState,
        gardenerCard,
        tokenMint,
        vaultTokenAccount,
        shareMint,
        userTokenAccount,
        userShareAccount: attackerShareAccount,
        user: user.publicKey,
        owner: user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([user]).rpc(),
      "deposit must reject an attacker-controlled share destination",
    );
    assert.equal((await getAccount(connection, userTokenAccount)).amount, originalBalance);

    await program.methods.deposit(new anchor.BN(10_000)).accounts({
      gardenState,
      gardenerCard,
      tokenMint,
      vaultTokenAccount,
      shareMint,
      userTokenAccount,
      userShareAccount,
      user: user.publicKey,
      owner: user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([user]).rpc();

    const garden = await (program.account as any).gardenState.fetch(gardenState);
    const card = await (program.account as any).gardenerCard.fetch(gardenerCard);
    assert.equal(garden.totalDeposited.toNumber(), 10_000);
    assert.equal(garden.totalShares.toNumber(), 10_000);
    assert.equal(card.deposited.toNumber(), 10_000);
    assert.equal(card.shares.toNumber(), 10_000);
    assert.equal((await getAccount(connection, vaultTokenAccount)).amount, 10_000n);
    assert.equal((await getAccount(connection, userShareAccount)).amount, 10_000n);
    assert.equal((await getAccount(connection, attackerShareAccount)).amount, 0n);

    // Simulate pool profit: the vault has 11,000 tokens while 10,000 shares remain.
    await mintTo(connection, payer, tokenMint, vaultTokenAccount, payer.publicKey, 1_000);
    const attackerTokenAccount = await createAssociatedTokenAccount(
      connection,
      payer,
      tokenMint,
      attacker.publicKey,
    );
    const [attackerCard] = PublicKey.findProgramAddressSync(
      [Buffer.from("gardener_card"), gardenState.toBuffer(), attacker.publicKey.toBuffer()],
      program.programId,
    );
    await program.methods.createGardenerCard().accounts({
      gardenState,
      gardenerCard: attackerCard,
      user: attacker.publicKey,
      systemProgram: SystemProgram.programId,
    }).signers([attacker]).rpc();
    await mintTo(connection, payer, tokenMint, attackerTokenAccount, payer.publicKey, 1_100);

    await program.methods.deposit(new anchor.BN(1_100)).accounts({
      gardenState,
      gardenerCard: attackerCard,
      tokenMint,
      vaultTokenAccount,
      shareMint,
      userTokenAccount: attackerTokenAccount,
      userShareAccount: attackerShareAccount,
      user: attacker.publicKey,
      owner: attacker.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([attacker]).rpc();

    const proportionalGarden = await (program.account as any).gardenState.fetch(gardenState);
    assert.equal((await getAccount(connection, attackerShareAccount)).amount, 1_000n);
    assert.equal(proportionalGarden.totalDeposited.toNumber(), 12_100);
    assert.equal(proportionalGarden.totalShares.toNumber(), 11_000);
  });

  it("rejects zero and below-minimum deposits atomically", async () => {
    const user = Keypair.generate();
    await fund(user.publicKey);
    const tokenMint = await createMint(connection, payer, payer.publicKey, null, 6);
    const [gardenState] = PublicKey.findProgramAddressSync([Buffer.from("garden"), tokenMint.toBuffer()], program.programId);
    const [vaultTokenAccount] = PublicKey.findProgramAddressSync([Buffer.from("garden_tokens"), tokenMint.toBuffer()], program.programId);
    const [shareMint] = PublicKey.findProgramAddressSync([Buffer.from("share_mint"), tokenMint.toBuffer()], program.programId);
    const [gardenerCard] = PublicKey.findProgramAddressSync([Buffer.from("gardener_card"), gardenState.toBuffer(), user.publicKey.toBuffer()], program.programId);

    await program.methods.initializeGarden().accounts({ gardenState, tokenMint, vaultTokenAccount, shareMint, admin: payer.publicKey, systemProgram: SystemProgram.programId, tokenProgram: TOKEN_PROGRAM_ID, rent: anchor.web3.SYSVAR_RENT_PUBKEY }).rpc();
    await program.methods.createGardenerCard().accounts({ gardenState, gardenerCard, user: user.publicKey, systemProgram: SystemProgram.programId }).signers([user]).rpc();
    const userTokenAccount = await createAssociatedTokenAccount(connection, payer, tokenMint, user.publicKey);
    const userShareAccount = await createAssociatedTokenAccount(connection, payer, shareMint, user.publicKey);
    await mintTo(connection, payer, tokenMint, userTokenAccount, payer.publicKey, 5_000);

    const deposit = (amount: number) => program.methods.deposit(new anchor.BN(amount)).accounts({ gardenState, gardenerCard, tokenMint, vaultTokenAccount, shareMint, userTokenAccount, userShareAccount, user: user.publicKey, owner: user.publicKey, tokenProgram: TOKEN_PROGRAM_ID }).signers([user]).rpc();
    await assert.rejects(deposit(0));
    await assert.rejects(deposit(999));
    assert.equal((await getAccount(connection, userTokenAccount)).amount, 5_000n);
    assert.equal((await getAccount(connection, vaultTokenAccount)).amount, 0n);
  });
});
