import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { createMint, getMint, getAccount, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { Keypair, PublicKey, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import assert from "node:assert/strict";

describe("crypto_garden week 8 vault skeleton", function () {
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

  it("initializes PDA vault accounts, creates a user card, enforces pause admin, and closes the card", async () => {
    const mint = await createMint(connection, payer, payer.publicKey, null, 6);
    const [gardenState] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden"), mint.toBuffer()],
      program.programId,
    );
    const [vaultTokenAccount] = PublicKey.findProgramAddressSync(
      [Buffer.from("garden_tokens"), mint.toBuffer()],
      program.programId,
    );
    const [shareMint] = PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), mint.toBuffer()],
      program.programId,
    );

    await program.methods.initializeGarden().accounts({
      gardenState,
      tokenMint: mint,
      vaultTokenAccount,
      shareMint,
      admin: payer.publicKey,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      rent: anchor.web3.SYSVAR_RENT_PUBKEY,
    }).rpc();

    const garden = await (program.account as any).gardenState.fetch(gardenState);
    assert.ok(garden.admin.equals(payer.publicKey));
    assert.ok(garden.tokenMint.equals(mint));
    assert.ok(garden.vaultTokenAccount.equals(vaultTokenAccount));
    assert.ok(garden.shareMint.equals(shareMint));
    assert.equal(garden.paused, false);
    assert.ok((await getAccount(connection, vaultTokenAccount)).owner.equals(gardenState));
    assert.ok((await getMint(connection, shareMint)).mintAuthority?.equals(gardenState));

    const user = Keypair.generate();
    const secondUser = Keypair.generate();
    await Promise.all([fund(user.publicKey), fund(secondUser.publicKey)]);
    const [gardenerCard] = PublicKey.findProgramAddressSync(
      [Buffer.from("gardener_card"), gardenState.toBuffer(), user.publicKey.toBuffer()],
      program.programId,
    );

    await program.methods.createGardenerCard().accounts({
      gardenState,
      gardenerCard,
      user: user.publicKey,
      systemProgram: SystemProgram.programId,
    }).signers([user]).rpc();

    const card = await (program.account as any).gardenerCard.fetch(gardenerCard);
    assert.ok(card.garden.equals(gardenState));
    assert.ok(card.owner.equals(user.publicKey));
    assert.equal(card.plotsCount, 3);
    assert.equal(card.level, 1);
    assert.equal(card.shares.toNumber(), 0);

    await assert.rejects(
      program.methods.setPaused(true).accounts({
        gardenState,
        admin: user.publicKey,
      }).signers([user]).rpc(),
    );

    await program.methods.setPaused(true).accounts({ gardenState, admin: payer.publicKey }).rpc();
    const [secondCard] = PublicKey.findProgramAddressSync(
      [Buffer.from("gardener_card"), gardenState.toBuffer(), secondUser.publicKey.toBuffer()],
      program.programId,
    );
    await assert.rejects(
      program.methods.createGardenerCard().accounts({
        gardenState,
        gardenerCard: secondCard,
        user: secondUser.publicKey,
        systemProgram: SystemProgram.programId,
      }).signers([secondUser]).rpc(),
    );

    await program.methods.setPaused(false).accounts({ gardenState, admin: payer.publicKey }).rpc();
    await program.methods.closeGardenerCard().accounts({
      gardenState,
      gardenerCard,
      user: user.publicKey,
      owner: user.publicKey,
    }).signers([user]).rpc();
    assert.equal(await connection.getAccountInfo(gardenerCard), null);
  });
});
