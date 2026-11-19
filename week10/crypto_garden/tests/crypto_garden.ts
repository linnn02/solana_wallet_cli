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

describe("crypto_garden week 8-10 vault", function () {
  this.timeout(120_000);

  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = (anchor.workspace as any).cryptoGarden as Program;
  const accountNamespace = program.account as Record<string, { fetch: (address: PublicKey) => Promise<any> }>;
  const payer = (provider.wallet as anchor.Wallet & { payer: Keypair }).payer;
  const connection = provider.connection;

  const deriveGarden = (mint: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("garden"), mint.toBuffer()],
      program.programId,
    );

  const deriveVault = (mint: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("garden_tokens"), mint.toBuffer()],
      program.programId,
    );

  const deriveShareMint = (mint: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), mint.toBuffer()],
      program.programId,
    );

  const deriveCard = (garden: PublicKey, user: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("gardener_card"), garden.toBuffer(), user.toBuffer()],
      program.programId,
    );

  async function fund(key: PublicKey): Promise<void> {
    const signature = await connection.requestAirdrop(key, 2 * LAMPORTS_PER_SOL);
    const latest = await connection.getLatestBlockhash();
    await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  }

  async function createVault() {
    const user = Keypair.generate();
    const attacker = Keypair.generate();
    await Promise.all([fund(user.publicKey), fund(attacker.publicKey)]);

    const tokenMint = await createMint(
      connection,
      payer,
      payer.publicKey,
      null,
      6,
    );
    const [gardenState, gardenBump] = deriveGarden(tokenMint);
    const [vaultTokenAccount] = deriveVault(tokenMint);
    const [shareMint] = deriveShareMint(tokenMint);
    const [gardenerCard, cardBump] = deriveCard(gardenState, user.publicKey);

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

    const userTokenAccount = await createAssociatedTokenAccount(
      connection,
      payer,
      tokenMint,
      user.publicKey,
    );
    const userShareAccount = await createAssociatedTokenAccount(
      connection,
      payer,
      shareMint,
      user.publicKey,
    );
    const attackerTokenAccount = await createAssociatedTokenAccount(
      connection,
      payer,
      tokenMint,
      attacker.publicKey,
    );
    const attackerShareAccount = await createAssociatedTokenAccount(
      connection,
      payer,
      shareMint,
      attacker.publicKey,
    );
    await mintTo(connection, payer, tokenMint, userTokenAccount, payer.publicKey, 5_000);

    return {
      user,
      attacker,
      tokenMint,
      gardenState,
      gardenBump,
      vaultTokenAccount,
      shareMint,
      gardenerCard,
      cardBump,
      userTokenAccount,
      userShareAccount,
      attackerTokenAccount,
      attackerShareAccount,
    };
  }

  it("initializes a vault, deposits, withdraws proportionally, and closes an empty card", async () => {
    const state = await createVault();
    const initialUserTokens = (await getAccount(connection, state.userTokenAccount)).amount;

    await assert.rejects(
      program.methods.deposit(new anchor.BN(1_000)).accounts({
        gardenState: state.gardenState,
        gardenerCard: state.gardenerCard,
        tokenMint: state.tokenMint,
        vaultTokenAccount: state.vaultTokenAccount,
        shareMint: state.shareMint,
        userTokenAccount: state.userTokenAccount,
        userShareAccount: state.attackerShareAccount,
        user: state.user.publicKey,
        owner: state.user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([state.user]).rpc(),
    );
    assert.equal((await getAccount(connection, state.userTokenAccount)).amount, initialUserTokens);

    await program.methods.deposit(new anchor.BN(1_000)).accounts({
      gardenState: state.gardenState,
      gardenerCard: state.gardenerCard,
      tokenMint: state.tokenMint,
      vaultTokenAccount: state.vaultTokenAccount,
      shareMint: state.shareMint,
      userTokenAccount: state.userTokenAccount,
      userShareAccount: state.userShareAccount,
      user: state.user.publicKey,
      owner: state.user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([state.user]).rpc();

    const gardenAfterDeposit = await accountNamespace.gardenState.fetch(state.gardenState);
    assert.equal(gardenAfterDeposit.totalDeposited.toNumber(), 1_000);
    assert.equal(gardenAfterDeposit.totalShares.toNumber(), 1_000);
    assert.equal((await getAccount(connection, state.userShareAccount)).amount, 1_000n);

    await assert.rejects(
      program.methods.withdraw(new anchor.BN(0)).accounts({
        gardenState: state.gardenState,
        gardenerCard: state.gardenerCard,
        tokenMint: state.tokenMint,
        vaultTokenAccount: state.vaultTokenAccount,
        shareMint: state.shareMint,
        userTokenAccount: state.userTokenAccount,
        userShareAccount: state.userShareAccount,
        user: state.user.publicKey,
        owner: state.user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([state.user]).rpc(),
    );

    await assert.rejects(
      program.methods.withdraw(new anchor.BN(1_001)).accounts({
        gardenState: state.gardenState,
        gardenerCard: state.gardenerCard,
        tokenMint: state.tokenMint,
        vaultTokenAccount: state.vaultTokenAccount,
        shareMint: state.shareMint,
        userTokenAccount: state.userTokenAccount,
        userShareAccount: state.userShareAccount,
        user: state.user.publicKey,
        owner: state.user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([state.user]).rpc(),
    );

    // Simulate the pool earning 1,000 tokens before a partial withdrawal.
    await mintTo(
      connection,
      payer,
      state.tokenMint,
      state.vaultTokenAccount,
      payer.publicKey,
      1_000,
    );

    await assert.rejects(
      program.methods.withdraw(new anchor.BN(400)).accounts({
        gardenState: state.gardenState,
        gardenerCard: state.gardenerCard,
        tokenMint: state.tokenMint,
        vaultTokenAccount: state.vaultTokenAccount,
        shareMint: state.shareMint,
        userTokenAccount: state.attackerTokenAccount,
        userShareAccount: state.userShareAccount,
        user: state.user.publicKey,
        owner: state.user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([state.user]).rpc(),
    );
    assert.equal((await getAccount(connection, state.userShareAccount)).amount, 1_000n);
    assert.equal((await getAccount(connection, state.attackerTokenAccount)).amount, 0n);

    await program.methods.withdraw(new anchor.BN(400)).accounts({
      gardenState: state.gardenState,
      gardenerCard: state.gardenerCard,
      tokenMint: state.tokenMint,
      vaultTokenAccount: state.vaultTokenAccount,
      shareMint: state.shareMint,
      userTokenAccount: state.userTokenAccount,
      userShareAccount: state.userShareAccount,
      user: state.user.publicKey,
      owner: state.user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([state.user]).rpc();
    assert.equal((await getAccount(connection, state.userShareAccount)).amount, 600n);
    assert.equal((await getAccount(connection, state.userTokenAccount)).amount, 4_800n);

    await program.methods.withdrawAll().accounts({
      gardenState: state.gardenState,
      gardenerCard: state.gardenerCard,
      tokenMint: state.tokenMint,
      vaultTokenAccount: state.vaultTokenAccount,
      shareMint: state.shareMint,
      userTokenAccount: state.userTokenAccount,
      userShareAccount: state.userShareAccount,
      user: state.user.publicKey,
      owner: state.user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([state.user]).rpc();

    const card = await accountNamespace.gardenerCard.fetch(state.gardenerCard);
    assert.equal(card.shares.toNumber(), 0);
    assert.equal(card.deposited.toNumber(), 0);
    assert.equal((await getAccount(connection, state.userTokenAccount)).amount, 6_000n);

    await program.methods.closeGardenerCard().accounts({
      gardenState: state.gardenState,
      gardenerCard: state.gardenerCard,
      user: state.user.publicKey,
      owner: state.user.publicKey,
    }).signers([state.user]).rpc();
    assert.equal(await connection.getAccountInfo(state.gardenerCard), null);
  });

  it("rejects zero and sub-minimum deposits without moving tokens", async () => {
    const state = await createVault();
    const originalBalance = (await getAccount(connection, state.userTokenAccount)).amount;
    const makeDeposit = (amount: number) => program.methods.deposit(new anchor.BN(amount)).accounts({
      gardenState: state.gardenState,
      gardenerCard: state.gardenerCard,
      tokenMint: state.tokenMint,
      vaultTokenAccount: state.vaultTokenAccount,
      shareMint: state.shareMint,
      userTokenAccount: state.userTokenAccount,
      userShareAccount: state.userShareAccount,
      user: state.user.publicKey,
      owner: state.user.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
    }).signers([state.user]).rpc();

    await assert.rejects(makeDeposit(0));
    await assert.rejects(makeDeposit(999));
    assert.equal((await getAccount(connection, state.userTokenAccount)).amount, originalBalance);
    assert.equal((await getAccount(connection, state.vaultTokenAccount)).amount, 0n);
  });

  it("allows only the configured admin to pause the garden and blocks deposits while paused", async () => {
    const state = await createVault();
    const originalBalance = (await getAccount(connection, state.userTokenAccount)).amount;

    await assert.rejects(
      program.methods.setPaused(true).accounts({
        gardenState: state.gardenState,
        admin: state.user.publicKey,
      }).signers([state.user]).rpc(),
    );

    await program.methods.setPaused(true).accounts({
      gardenState: state.gardenState,
      admin: payer.publicKey,
    }).rpc();

    await assert.rejects(
      program.methods.deposit(new anchor.BN(1_000)).accounts({
        gardenState: state.gardenState,
        gardenerCard: state.gardenerCard,
        tokenMint: state.tokenMint,
        vaultTokenAccount: state.vaultTokenAccount,
        shareMint: state.shareMint,
        userTokenAccount: state.userTokenAccount,
        userShareAccount: state.userShareAccount,
        user: state.user.publicKey,
        owner: state.user.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([state.user]).rpc(),
    );
    assert.equal((await getAccount(connection, state.userTokenAccount)).amount, originalBalance);
  });
});
