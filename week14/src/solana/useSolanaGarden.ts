import { useState, useEffect, useCallback } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  PublicKey,
  LAMPORTS_PER_SOL,
  Transaction,
  TransactionInstruction,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
  Signer,
  Keypair,
} from "@solana/web3.js";
import {
  AuthorityType,
  createInitializeMultisigInstruction,
  createMintToInstruction,
  createSetAuthorityInstruction,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getMinimumBalanceForRentExemptMultisig,
  getAssociatedTokenAddressSync,
  getMint,
  getMultisig,
  MULTISIG_SIZE,
} from "@solana/spl-token";
import { decodeGardenState, decodeGardenerCard } from "./garden-state.mjs";
import { parseTokenAmount } from "./amounts.mjs";
import { encodeInstructionData } from "./instruction-data.mjs";
import { readDeploymentConfig } from "./deployment-config.mjs";
import { createSetPausedInstruction, createSetSecondaryAdminInstruction } from "./garden-instructions.mjs";

const DEFAULT_PROGRAM_ID = "7PpJ7DWV2npEGKyUbJGnY6NuFoCcEAPD2aMWnmMoVKPE";
export const PROGRAM_ID = new PublicKey(import.meta.env.VITE_GARDEN_PROGRAM_ID || DEFAULT_PROGRAM_ID);
const ENV_BLOOM_MINT = import.meta.env.VITE_BLOOM_MINT ? new PublicKey(import.meta.env.VITE_BLOOM_MINT) : null;
const ENV_SECOND_MINT = import.meta.env.VITE_SECOND_MINT ? new PublicKey(import.meta.env.VITE_SECOND_MINT) : null;
const IX = {
  initializeGarden: [23, 148, 216, 67, 46, 4, 251, 207],
  createGardenerCard: [252, 234, 88, 146, 109, 199, 104, 54],
  deposit: [242, 35, 198, 137, 82, 225, 242, 182],
  withdraw: [183, 18, 70, 156, 148, 109, 161, 34],
};

export type TxState = "idle" | "signing" | "confirming" | "success" | "error";

export interface PositionSettings {
  tickLower: string;
  tickUpper: string;
  maxBloom: string;
  maxSolberry: string;
}

export interface WalletGardenState {
  positionSettings: PositionSettings;
  setPositionSettings: (settings: PositionSettings) => void;
  connected: boolean;
  solBalance: number;
  bloomBalance: number;
  solberryBalance: number;
  sharesBalance: number;
  tvl: number;
  totalShares: number;
  isLoading: boolean;
  isConfigured: boolean;
  paused: boolean;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  primaryAdminAddress: string | null;
  secondaryAdminAddress: string | null;
  hasActivePosition: boolean;
  programDeployed: boolean;
  setupMessage: string | null;
  totalFeesHarvested: number;
  openPosition: () => Promise<boolean>;
  closePosition: () => Promise<boolean>;
  collectFees: () => Promise<boolean>;
  rebalancePosition: () => Promise<boolean>;
  txState: TxState;
  txMessage: string | null;
  lastTxSignature: string | null;
  requestAirdrop: () => Promise<void>;
  depositBloom: (amount: string) => Promise<boolean>;
  withdrawShares: (shares: string) => Promise<boolean>;
  swapTokens: (fromType: "SOLBERRY" | "BLOOM", amount: number) => Promise<boolean>;
  addHarvestedBloom: (amount: number) => void;
  harvestedBloom: number;
  configureBloomMinting: () => Promise<boolean>;
  mintBloom: (amount: string) => Promise<boolean>;
  refresh: () => Promise<void>;
  canInitialize: boolean;
  initializeVault: () => Promise<boolean>;
  setVaultPaused: (paused: boolean) => Promise<boolean>;
  setSecondaryAdmin: (address: string) => Promise<boolean>;
}

type GardenAddresses = {
  garden: PublicKey;
  card: PublicKey;
  vault: PublicKey;
  secondVault: PublicKey;
  shareMint: PublicKey;
  secondMint: PublicKey;
  userBloom: PublicKey;
  userShares: PublicKey;
};

function deriveAddresses(user: PublicKey, programId: PublicKey, bloomMint: PublicKey, secondMint: PublicKey): GardenAddresses {
  const [garden] = PublicKey.findProgramAddressSync([Buffer.from("garden"), bloomMint.toBuffer()], programId);
  const [card] = PublicKey.findProgramAddressSync([Buffer.from("gardener"), user.toBuffer(), garden.toBuffer()], programId);
  const [vault] = PublicKey.findProgramAddressSync([Buffer.from("garden_vault"), garden.toBuffer()], programId);
  const [secondVault] = PublicKey.findProgramAddressSync([Buffer.from("garden_vault_second"), garden.toBuffer()], programId);
  const [shareMint] = PublicKey.findProgramAddressSync([Buffer.from("share_mint"), garden.toBuffer()], programId);
  const userBloom = getAssociatedTokenAddressSync(bloomMint, user);
  const userShares = getAssociatedTokenAddressSync(shareMint, user);
  return { garden, card, vault, secondVault, shareMint, userBloom, userShares, secondMint };
}

function asTokenUiAmount(raw: bigint, decimals: number): number {
  return Number(raw) / (10 ** decimals);
}

export function useSolanaGarden(): WalletGardenState {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();
  const [positionSettings, setPositionSettings] = useState<PositionSettings>({ tickLower: "-540", tickUpper: "540", maxBloom: "10", maxSolberry: "10" });
  const [programId, setProgramId] = useState(PROGRAM_ID);
  const [bloomMint, setBloomMint] = useState<PublicKey | null>(ENV_BLOOM_MINT);
  const [secondMint, setSecondMint] = useState<PublicKey | null>(ENV_SECOND_MINT);
  const [poolId, setPoolId] = useState<PublicKey | null>(null);
  const [solBalance, setSolBalance] = useState(0);
  const [bloomBalance, setBloomBalance] = useState(0);
  const [solberryBalance, setSolberryBalance] = useState(0);
  const [harvestedBloom, setHarvestedBloom] = useState(() => Number(localStorage.getItem("cryptogarden_harvested_bloom") ?? 0));
  const [sharesBalance, setSharesBalance] = useState(0);
  const [tvl, setTvl] = useState(0);
  const [totalShares, setTotalShares] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false);
  const [primaryAdminAddress, setPrimaryAdminAddress] = useState<string | null>(null);
  const [secondaryAdminAddress, setSecondaryAdminAddress] = useState<string | null>(null);
  const [hasActivePosition, setHasActivePosition] = useState(false);
  const [isConfigured, setIsConfigured] = useState(false);
  const [programDeployed, setProgramDeployed] = useState(false);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [totalFeesHarvested, setTotalFeesHarvested] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [txState, setTxState] = useState<TxState>("idle");
  const [txMessage, setTxMessage] = useState<string | null>(null);
  const [lastTxSignature, setLastTxSignature] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    void fetch("/devnet.json")
      .then((response) => {
        if (!response.ok) throw new Error("Devnet deployment metadata is unavailable.");
        return response.json();
      })
      .then((data: unknown) => {
        if (disposed) return;
        const config = readDeploymentConfig(data);
        if (!import.meta.env.VITE_GARDEN_PROGRAM_ID && config.programId) setProgramId(new PublicKey(config.programId));
        if (!ENV_BLOOM_MINT && config.bloomMint) setBloomMint(new PublicKey(config.bloomMint));
        if (!ENV_SECOND_MINT && config.secondMint) setSecondMint(new PublicKey(config.secondMint));
        if (config.poolId) setPoolId(new PublicKey(config.poolId));
      })
      .catch((error) => console.warn("Devnet deployment metadata not loaded:", error));
    return () => { disposed = true; };
  }, []);

  const refresh = useCallback(async () => {
    if (!connected || !publicKey || !bloomMint || !secondMint) {
      setBloomBalance(0);
      setSolberryBalance(0);
      setSharesBalance(0);
      setTvl(0);
      setTotalShares(0);
      setSolBalance(0);
      setPaused(false);
      setIsAdmin(false);
      setIsPrimaryAdmin(false);
      setPrimaryAdminAddress(null);
      setSecondaryAdminAddress(null);
      setHasActivePosition(false);
      setIsConfigured(false);
      setProgramDeployed(false);
      setSetupMessage("Подключите кошелёк, чтобы прочитать состояние Devnet.");
      return;
    }

    setIsLoading(true);
    try {
      const addresses = deriveAddresses(publicKey, programId, bloomMint, secondMint);
      const gardenInfo = await connection.getAccountInfo(addresses.garden, "confirmed");
      if (!gardenInfo) {
        const userSecond = getAssociatedTokenAddressSync(secondMint, publicKey);
        const [programInfo, bloomAccount, secondAccount, solLamports] = await Promise.all([
          connection.getAccountInfo(programId, "confirmed"),
          connection.getAccountInfo(addresses.userBloom, "confirmed"),
          connection.getAccountInfo(userSecond, "confirmed"),
          connection.getBalance(publicKey, "confirmed"),
        ]);
        if (bloomAccount && !bloomAccount.owner.equals(TOKEN_PROGRAM_ID)) {
          throw new Error("BLOOM token account has an unexpected owner.");
        }
        if (secondAccount && !secondAccount.owner.equals(TOKEN_PROGRAM_ID)) {
          throw new Error("SOLBERRY token account has an unexpected owner.");
        }
        const bloomBalance = bloomAccount
          ? await connection.getTokenAccountBalance(addresses.userBloom, "confirmed")
          : null;
        const solberryBalance = secondAccount
          ? await connection.getTokenAccountBalance(userSecond, "confirmed")
          : null;
        const deployed = !!programInfo?.executable;
        setBloomBalance(Number(bloomBalance?.value.uiAmount ?? 0));
        setSolberryBalance(Number(solberryBalance?.value.uiAmount ?? 0));
        setSharesBalance(0);
        setTvl(0);
        setTotalShares(0);
        setSolBalance(solLamports / LAMPORTS_PER_SOL);
        setPaused(false);
        setIsAdmin(false);
        setIsPrimaryAdmin(false);
        setPrimaryAdminAddress(null);
        setSecondaryAdminAddress(null);
        setHasActivePosition(false);
        setProgramDeployed(deployed);
        setIsConfigured(false);
        setSetupMessage(deployed
          ? "Программа найдена, но Vault PDA ещё не инициализирован."
          : `Vault-программа ${programId.toBase58()} не задеплоена в Devnet.`);
        return;
      }
      if (!gardenInfo.owner.equals(programId)) throw new Error("Garden PDA принадлежит другой программе.");
      const garden = decodeGardenState(gardenInfo.data);
      const userSecond = getAssociatedTokenAddressSync(secondMint, publicKey);
      const [bloomAccount, shareAccount, secondAccount, tokenBalance, solLamports] = await Promise.all([
        connection.getAccountInfo(addresses.userBloom, "confirmed"),
        connection.getAccountInfo(addresses.userShares, "confirmed"),
        connection.getAccountInfo(userSecond, "confirmed"),
        connection.getTokenAccountBalance(addresses.vault, "confirmed").catch(() => null),
        connection.getBalance(publicKey, "confirmed"),
      ]);
      if (bloomAccount && !bloomAccount.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("BLOOM token account has an unexpected owner.");
      if (shareAccount && !shareAccount.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Share token account has an unexpected owner.");
      if (secondAccount && !secondAccount.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("SOLBERRY token account has an unexpected owner.");
      const [bloomMintInfo, shareMintInfo] = await Promise.all([
        connection.getAccountInfo(bloomMint, "confirmed"),
        connection.getAccountInfo(addresses.shareMint, "confirmed"),
      ]);
      if (!bloomMintInfo || !bloomMintInfo.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Configured BLOOM mint is missing or is not an SPL Token mint.");
      if (!shareMintInfo || !shareMintInfo.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Vault share mint is missing.");
      const bloomDecimals = bloomMintInfo.data.readUInt8(44);
      const shareDecimals = shareMintInfo.data.readUInt8(44);
      setBloomBalance(bloomAccount ? Number((await connection.getTokenAccountBalance(addresses.userBloom, "confirmed")).value.uiAmount ?? 0) : 0);
      setSolberryBalance(secondAccount ? Number((await connection.getTokenAccountBalance(userSecond, "confirmed")).value.uiAmount ?? 0) : 0);
      setSharesBalance(shareAccount ? Number((await connection.getTokenAccountBalance(addresses.userShares, "confirmed")).value.uiAmount ?? 0) : 0);
      setTvl(asTokenUiAmount(garden.totalDeposited, bloomDecimals));
      setTotalShares(asTokenUiAmount(garden.totalShares, shareDecimals));
      setPaused(garden.paused);
      const primaryAdmin = new PublicKey(garden.admin);
      const secondaryAdmin = new PublicKey(garden.secondaryAdmin);
      const isPrimary = primaryAdmin.equals(publicKey);
      setIsPrimaryAdmin(isPrimary);
      setPrimaryAdminAddress(primaryAdmin.toBase58());
      setSecondaryAdminAddress(secondaryAdmin.equals(PublicKey.default) ? null : secondaryAdmin.toBase58());
      setIsAdmin(isPrimary || secondaryAdmin.equals(publicKey));
      setHasActivePosition(!new PublicKey(garden.positionNftMint).equals(PublicKey.default));
      setProgramDeployed(true);
      setSetupMessage(null);
      setTotalFeesHarvested(asTokenUiAmount(garden.totalFeesHarvested, bloomDecimals));
      setSolBalance(solLamports / LAMPORTS_PER_SOL);
      setIsConfigured(true);
    } catch (error) {
      setIsConfigured(false);
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось прочитать состояние Devnet.");
      setSetupMessage(error instanceof Error ? error.message : "Не удалось прочитать состояние Devnet.");
    } finally {
      setIsLoading(false);
    }
  }, [bloomMint, connected, connection, programId, publicKey, secondMint]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!connected || !publicKey || !bloomMint || !secondMint) return;
    const addresses = deriveAddresses(publicKey, programId, bloomMint, secondMint);
    let gardenSubscription: number | undefined;
    let bloomSubscription: number | undefined;
    let shareSubscription: number | undefined;
    let disposed = false;
    void connection.getAccountInfo(addresses.garden, "confirmed").then((info) => {
      if (disposed || !info || !info.owner.equals(programId)) return;
      gardenSubscription = connection.onAccountChange(addresses.garden, () => void refresh(), "confirmed");
      bloomSubscription = connection.onAccountChange(addresses.userBloom, () => void refresh(), "confirmed");
      shareSubscription = connection.onAccountChange(addresses.userShares, () => void refresh(), "confirmed");
    }).catch((error) => console.warn("Garden subscriptions unavailable:", error));
    return () => {
      disposed = true;
      if (gardenSubscription !== undefined) void connection.removeAccountChangeListener(gardenSubscription);
      if (bloomSubscription !== undefined) void connection.removeAccountChangeListener(bloomSubscription);
      if (shareSubscription !== undefined) void connection.removeAccountChangeListener(shareSubscription);
    };
  }, [bloomMint, connection, connected, programId, publicKey, refresh, secondMint]);

  const sendAndConfirm = useCallback(async (transaction: Transaction, successText: string, signers: Signer[] = []): Promise<boolean> => {
    if (!connected || !publicKey) {
      setTxState("error");
      setTxMessage("Сначала подключите кошелёк.");
      return false;
    }
    try {
      setLastTxSignature(null);
      setTxState("signing");
      setTxMessage("Подтвердите транзакцию в кошельке.");
      const latest = await connection.getLatestBlockhash("confirmed");
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = latest.blockhash;
      const signature = await sendTransaction(transaction, connection, { signers });
      setTxState("confirming");
      setTxMessage("Транзакция отправлена. Ожидаю подтверждение Devnet.");
      const confirmation = await connection.confirmTransaction({ signature, ...latest }, "confirmed");
      if (confirmation.value.err) throw new Error(`Транзакция отклонена: ${JSON.stringify(confirmation.value.err)}`);
      setLastTxSignature(signature);
      setTxState("success");
      setTxMessage(successText);
      await refresh();
      return true;
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Операция не подтверждена.");
      return false;
    }
  }, [connected, connection, publicKey, refresh, sendTransaction]);

  const requestAirdrop = useCallback(async () => {
    window.open("https://faucet.solana.com/", "_blank", "noopener,noreferrer");
  }, []);

  const depositBloom = useCallback(async (amount: string): Promise<boolean> => {
    const addresses = publicKey && bloomMint && secondMint ? deriveAddresses(publicKey, programId, bloomMint, secondMint) : null;
    if (!addresses || !bloomMint || !isConfigured) {
      setTxState("error");
      setTxMessage("Vault не настроен в Devnet или адрес BLOOM не задан.");
      return false;
    }
    try {
      const mintInfo = await connection.getAccountInfo(bloomMint, "confirmed");
      if (!mintInfo || !mintInfo.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("BLOOM mint не найден в Devnet.");
      const decimals = mintInfo.data.readUInt8(44);
      const rawAmount = parseTokenAmount(amount, decimals);
      if (rawAmount < 100n) throw new Error("Сумма депозита ниже минимального порога программы.");
      const userBloomAccount = await connection.getAccountInfo(addresses.userBloom, "confirmed");
      if (!userBloomAccount) throw new Error("На этом кошельке пока нет BLOOM. Сначала получите BLOOM в Devnet, затем внесите депозит.");
      if (!userBloomAccount.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Счёт BLOOM принадлежит другой программе.");
      const userTokenBalance = await connection.getTokenAccountBalance(addresses.userBloom, "confirmed");
      if (rawAmount > BigInt(userTokenBalance.value.amount)) throw new Error("Недостаточно BLOOM на кошельке.");
      const transaction = new Transaction();
      if (!await connection.getAccountInfo(addresses.userShares, "confirmed")) {
        transaction.add(createAssociatedTokenAccountIdempotentInstruction(publicKey!, addresses.userShares, publicKey!, addresses.shareMint));
      }
      if (!await connection.getAccountInfo(addresses.card, "confirmed")) {
        transaction.add(new TransactionInstruction({
          programId,
          keys: [
            { pubkey: addresses.card, isSigner: false, isWritable: true },
            { pubkey: addresses.garden, isSigner: false, isWritable: false },
            { pubkey: publicKey!, isSigner: true, isWritable: true },
            { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          ],
          data: encodeInstructionData(IX.createGardenerCard),
        }));
      }
      transaction.add(new TransactionInstruction({
        programId,
        keys: [
          { pubkey: addresses.garden, isSigner: false, isWritable: true },
          { pubkey: addresses.card, isSigner: false, isWritable: true },
          { pubkey: addresses.vault, isSigner: false, isWritable: true },
          { pubkey: addresses.shareMint, isSigner: false, isWritable: true },
          { pubkey: addresses.userBloom, isSigner: false, isWritable: true },
          { pubkey: addresses.userShares, isSigner: false, isWritable: true },
          { pubkey: publicKey!, isSigner: true, isWritable: true },
          { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: addresses.secondVault, isSigner: false, isWritable: false },
        ],
        data: encodeInstructionData(IX.deposit, [{ type: "u64", value: rawAmount }]),
      }));
      return sendAndConfirm(transaction, "Депозит подтверждён в Devnet.");
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Депозит не выполнен.");
      return false;
    }
  }, [bloomMint, connection, isConfigured, programId, publicKey, secondMint, sendAndConfirm]);

  const withdrawShares = useCallback(async (shares: string): Promise<boolean> => {
    const addresses = publicKey && bloomMint && secondMint ? deriveAddresses(publicKey, programId, bloomMint, secondMint) : null;
    if (!addresses || !bloomMint || !isConfigured) {
      setTxState("error");
      setTxMessage("Vault не настроен в Devnet или адрес BLOOM не задан.");
      return false;
    }
    if (hasActivePosition) {
      setTxState("error");
      setTxMessage("Сначала администратор должен закрыть позицию CLMM, затем можно вывести shares.");
      return false;
    }
    try {
      const rawShares = parseTokenAmount(shares, 6);
      const cardInfo = await connection.getAccountInfo(addresses.card, "confirmed");
      if (!cardInfo || !cardInfo.owner.equals(programId)) {
        throw new Error("Для этого кошелька ещё нет GardenerCard. Внесите BLOOM, чтобы создать карточку и получить SHARES.");
      }
      const card = decodeGardenerCard(cardInfo.data);
      if (rawShares > card.shares) throw new Error("Недостаточно shares в карточке садовода.");
      const userShareAccount = await connection.getAccountInfo(addresses.userShares, "confirmed");
      if (!userShareAccount) throw new Error("У этого кошелька нет SHARES для вывода. Сначала внесите BLOOM в Vault.");
      if (!userShareAccount.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Счёт SHARES принадлежит другой программе.");
      const shareBalance = await connection.getTokenAccountBalance(addresses.userShares, "confirmed");
      if (rawShares > BigInt(shareBalance.value.amount)) throw new Error("Недостаточно share-токенов в кошельке.");
      const transaction = new Transaction().add(new TransactionInstruction({
        programId,
        keys: [
          { pubkey: addresses.garden, isSigner: false, isWritable: true },
          { pubkey: addresses.card, isSigner: false, isWritable: true },
          { pubkey: addresses.vault, isSigner: false, isWritable: true },
          { pubkey: addresses.shareMint, isSigner: false, isWritable: true },
          { pubkey: addresses.userBloom, isSigner: false, isWritable: true },
          { pubkey: addresses.userShares, isSigner: false, isWritable: true },
          { pubkey: publicKey!, isSigner: true, isWritable: true },
          { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: addresses.secondVault, isSigner: false, isWritable: false },
        ],
        data: encodeInstructionData(IX.withdraw, [{ type: "u64", value: rawShares }]),
      }));
      return sendAndConfirm(transaction, "Вывод подтверждён в Devnet.");
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Вывод не выполнен.");
      return false;
    }
  }, [bloomMint, connection, hasActivePosition, isConfigured, programId, publicKey, secondMint, sendAndConfirm]);

  const swapTokens = useCallback(async (_fromType: "SOLBERRY" | "BLOOM", _amount: number): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !secondMint || !poolId || !isConfigured || !isAdmin) {
      setTxState("error");
      setTxMessage("Требуются подключённый кошелёк администратора и настроенный Vault.");
      return false;
    }
    if (!Number.isFinite(_amount) || _amount <= 0) {
      setTxState("error");
      setTxMessage("Укажите положительную сумму для обмена.");
      return false;
    }
    try {
      const { buildVaultSwap } = await import("./raydiumSwap");
      const swap = await buildVaultSwap({ connection, programId, admin: publicKey, bloomMint, secondMint, poolId }, _fromType, String(_amount), 100);
      return sendAndConfirm(
        swap.transaction,
        `Обмен подтверждён: ${_amount} ${_fromType} → не менее ${asTokenUiAmount(swap.minOut, swap.outputDecimals).toFixed(6)} ${_fromType === "BLOOM" ? "SOLBERRY" : "BLOOM"}.`,
        swap.signers,
      );
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось подготовить обмен Raydium.");
      return false;
    }
  }, [bloomMint, connected, connection, isAdmin, isConfigured, poolId, programId, publicKey, secondMint, sendAndConfirm]);

  const initializeVault = useCallback(async (): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !secondMint) {
      setTxState("error");
      setTxMessage("Нужны подключённый кошелёк администратора и два тестовых mint из Devnet.");
      return false;
    }
    try {
      const programInfo = await connection.getAccountInfo(programId, "confirmed");
      if (!programInfo?.executable) throw new Error("Программа не задеплоена в Devnet по указанному Program ID.");
      const [bloomInfo, secondInfo] = await Promise.all([
        connection.getAccountInfo(bloomMint, "confirmed"),
        connection.getAccountInfo(secondMint, "confirmed"),
      ]);
      if (!bloomInfo?.owner.equals(TOKEN_PROGRAM_ID) || !secondInfo?.owner.equals(TOKEN_PROGRAM_ID)) {
        throw new Error("Оба mint должны существовать в Devnet и принадлежать SPL Token Program.");
      }
      const addresses = deriveAddresses(publicKey, programId, bloomMint, secondMint);
      if (await connection.getAccountInfo(addresses.garden, "confirmed")) {
        throw new Error("Garden PDA уже создан. Обновите состояние vault.");
      }
      const transaction = new Transaction().add(new TransactionInstruction({
        programId,
        keys: [
          { pubkey: addresses.garden, isSigner: false, isWritable: true },
          { pubkey: addresses.vault, isSigner: false, isWritable: true },
          { pubkey: addresses.secondVault, isSigner: false, isWritable: true },
          { pubkey: addresses.shareMint, isSigner: false, isWritable: true },
          { pubkey: bloomMint, isSigner: false, isWritable: false },
          { pubkey: secondMint, isSigner: false, isWritable: false },
          { pubkey: publicKey, isSigner: true, isWritable: true },
          { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
        ],
        data: encodeInstructionData(IX.initializeGarden),
      }));
      return sendAndConfirm(transaction, "Vault инициализирован в Devnet. Вы подключённый администратор.");
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось создать vault.");
      return false;
    }
  }, [bloomMint, connected, connection, programId, publicKey, secondMint, sendAndConfirm]);

  const setVaultPaused = useCallback(async (nextPaused: boolean): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !isConfigured || !isAdmin) {
      setTxState("error");
      setTxMessage("Только администратор настроенного vault может менять режим паузы.");
      return false;
    }
    const addresses = deriveAddresses(publicKey, programId, bloomMint, secondMint!);
    const instruction = createSetPausedInstruction({
      programId,
      gardenState: addresses.garden,
      admin: publicKey,
      paused: nextPaused,
    });
    const transaction = new Transaction().add(instruction);
    return sendAndConfirm(transaction, nextPaused ? "Vault приостановлен в Devnet." : "Vault возобновлён в Devnet.");
  }, [bloomMint, connected, isAdmin, isConfigured, programId, publicKey, secondMint, sendAndConfirm]);

  const setSecondaryAdmin = useCallback(async (address: string): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !secondMint || !isConfigured || !isPrimaryAdmin) {
      setTxState("error");
      setTxMessage("Назначить второго администратора может только основной администратор настроенного Vault.");
      return false;
    }
    try {
      const secondaryAdmin = new PublicKey(address.trim());
      const addresses = deriveAddresses(publicKey, programId, bloomMint, secondMint);
      const instruction = createSetSecondaryAdminInstruction({
        programId,
        gardenState: addresses.garden,
        admin: publicKey,
        secondaryAdmin,
      });
      return sendAndConfirm(new Transaction().add(instruction), "Второй администратор назначен в Devnet.");
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось назначить второго администратора.");
      return false;
    }
  }, [bloomMint, connected, isConfigured, isPrimaryAdmin, programId, publicKey, secondMint, sendAndConfirm]);

  const addHarvestedBloom = useCallback((amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setHarvestedBloom((current) => {
      const next = current + amount;
      localStorage.setItem("cryptogarden_harvested_bloom", String(next));
      return next;
    });
  }, []);

  const configureBloomMinting = useCallback(async (): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !isConfigured || !isPrimaryAdmin || !secondaryAdminAddress) {
      setTxState("error");
      setTxMessage("Настроить выпуск BLOOM может основной администратор Vault после назначения второго администратора.");
      return false;
    }
    try {
      const mintState = await getMint(connection, bloomMint, "confirmed", TOKEN_PROGRAM_ID);
      if (!mintState.mintAuthority) throw new Error("Для BLOOM отключено право выпуска.");
      const signers = [publicKey, new PublicKey(secondaryAdminAddress)].sort((left, right) => left.toBase58().localeCompare(right.toBase58()));
      if (signers[0].equals(signers[1])) throw new Error("Основной и второй администраторы должны быть разными кошельками.");

      if (!mintState.mintAuthority.equals(publicKey)) {
        const currentAuthority = await getMultisig(connection, mintState.mintAuthority, "confirmed", TOKEN_PROGRAM_ID).catch(() => null);
        const configuredSigners = currentAuthority?.n === 2
          ? [currentAuthority.signer1, currentAuthority.signer2].map((key) => key.toBase58()).sort()
          : [];
        const expectedSigners = signers.map((key) => key.toBase58()).sort();
        if (currentAuthority?.isInitialized && currentAuthority.m === 1 && configuredSigners.join(":") === expectedSigners.join(":")) {
          setTxState("success");
          setTxMessage("Выпуск BLOOM уже включён для обоих администраторов.");
          return true;
        }
        throw new Error("Подключённый основной администратор должен владеть правом выпуска BLOOM.");
      }

      const multisig = Keypair.generate();
      const rent = await getMinimumBalanceForRentExemptMultisig(connection, "confirmed");
      const transaction = new Transaction().add(
        SystemProgram.createAccount({ fromPubkey: publicKey, newAccountPubkey: multisig.publicKey, lamports: rent, space: MULTISIG_SIZE, programId: TOKEN_PROGRAM_ID }),
        createInitializeMultisigInstruction(multisig.publicKey, signers, 1, TOKEN_PROGRAM_ID),
        createSetAuthorityInstruction(bloomMint, publicKey, AuthorityType.MintTokens, multisig.publicKey, [], TOKEN_PROGRAM_ID),
      );
      return sendAndConfirm(transaction, "Оба администратора теперь могут выпускать BLOOM для своего кошелька.", [multisig]);
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось включить выпуск BLOOM для администраторов.");
      return false;
    }
  }, [bloomMint, connected, connection, isConfigured, isPrimaryAdmin, publicKey, secondaryAdminAddress, sendAndConfirm]);

  const mintBloom = useCallback(async (amount: string): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !isConfigured || !isAdmin) {
      setTxState("error");
      setTxMessage("Выпуск BLOOM доступен только администраторам настроенного Vault.");
      return false;
    }
    try {
      const mintState = await getMint(connection, bloomMint, "confirmed", TOKEN_PROGRAM_ID);
      if (!mintState.mintAuthority) throw new Error("Для BLOOM отключено право выпуска.");
      const multisig = await getMultisig(connection, mintState.mintAuthority, "confirmed", TOKEN_PROGRAM_ID);
      const expectedAdmins = [primaryAdminAddress, secondaryAdminAddress].filter((key): key is string => !!key).sort();
      const configuredSigners = [multisig.signer1, multisig.signer2].slice(0, multisig.n).map((key) => key.toBase58()).sort();
      if (!multisig.isInitialized || multisig.m !== 1 || multisig.n !== 2 || expectedAdmins.length !== 2 || configuredSigners.join(":") !== expectedAdmins.join(":")) {
        throw new Error("Сначала основной администратор должен включить выпуск BLOOM для обоих администраторов.");
      }
      if (!configuredSigners.includes(publicKey.toBase58())) throw new Error("Подключите один из двух кошельков администратора.");
      const rawAmount = parseTokenAmount(amount, mintState.decimals);
      const destination = getAssociatedTokenAddressSync(bloomMint, publicKey);
      const transaction = new Transaction().add(
        createAssociatedTokenAccountIdempotentInstruction(publicKey, destination, publicKey, bloomMint),
        createMintToInstruction(bloomMint, destination, mintState.mintAuthority, rawAmount, [publicKey], TOKEN_PROGRAM_ID),
      );
      return sendAndConfirm(transaction, `${amount} BLOOM выпущено на подключённый кошелёк.`);
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось выпустить BLOOM.");
      return false;
    }
  }, [bloomMint, connected, connection, isAdmin, isConfigured, primaryAdminAddress, publicKey, secondaryAdminAddress, sendAndConfirm]);

  const positionLimits = useCallback(() => {
    const tickLower = Number(positionSettings.tickLower);
    const tickUpper = Number(positionSettings.tickUpper);
    if (!positionSettings.tickLower.trim() || !positionSettings.tickUpper.trim() || !Number.isInteger(tickLower) || !Number.isInteger(tickUpper) || tickLower >= tickUpper) throw new Error("Укажите целые тики: нижний меньше верхнего.");
    for (const amount of [positionSettings.maxBloom, positionSettings.maxSolberry]) {
      if (!/^\d+(?:\.\d{1,6})?$/.test(amount.trim())) throw new Error("Максимумы токенов должны быть неотрицательными числами с точностью до 6 знаков.");
    }
    if (Number(positionSettings.maxBloom) === 0 && Number(positionSettings.maxSolberry) === 0) throw new Error("Укажите ненулевой максимум хотя бы одного токена.");
    return { tickLower, tickUpper, maxBloom: positionSettings.maxBloom, maxSolberry: positionSettings.maxSolberry, slippageBps: 100 };
  }, [positionSettings]);

  const openPosition = useCallback(async (): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !secondMint || !poolId || !isConfigured || !isAdmin) {
      setTxState("error");
      setTxMessage("Только администратор настроенного Vault может открыть позицию.");
      return false;
    }
    try {
      const { buildVaultOpen } = await import("./raydiumPosition");
      const position = await buildVaultOpen(
        { connection, programId, admin: publicKey, bloomMint, secondMint, poolId },
        positionLimits(),
      );
      return sendAndConfirm(position.transaction, `Позиция CLMM открыта в диапазоне ${position.tickLower}–${position.tickUpper}.`, position.signers);
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось открыть позицию CLMM.");
      return false;
    }
  }, [bloomMint, connected, connection, isAdmin, isConfigured, poolId, positionLimits, programId, publicKey, secondMint, sendAndConfirm]);

  const closePosition = useCallback(async (): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !secondMint || !poolId || !isConfigured || !isAdmin) {
      setTxState("error");
      setTxMessage("Только администратор настроенного Vault может закрыть позицию.");
      return false;
    }
    try {
      const { buildVaultClose } = await import("./raydiumPosition");
      const position = await buildVaultClose({ connection, programId, admin: publicKey, bloomMint, secondMint, poolId }, 100);
      return sendAndConfirm(position.transaction, "Позиция закрыта, средства и комиссии возвращены в Vault.", position.signers);
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось закрыть позицию CLMM.");
      return false;
    }
  }, [bloomMint, connected, connection, isAdmin, isConfigured, poolId, programId, publicKey, secondMint, sendAndConfirm]);

  const collectFees = useCallback(async (): Promise<boolean> => {
    if (!connected || !publicKey || !bloomMint || !secondMint || !poolId || !isConfigured || !isAdmin) {
      setTxState("error");
      setTxMessage("Только администратор настроенного Vault может собрать комиссии.");
      return false;
    }
    try {
      const { buildVaultCollect } = await import("./raydiumPosition");
      const position = await buildVaultCollect({ connection, programId, admin: publicKey, bloomMint, secondMint, poolId });
      return sendAndConfirm(position.transaction, "Комиссии Raydium собраны в Vault.", position.signers);
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Не удалось собрать комиссии CLMM.");
      return false;
    }
  }, [bloomMint, connected, connection, isAdmin, isConfigured, poolId, programId, publicKey, secondMint, sendAndConfirm]);

  const rebalancePosition = useCallback(async (): Promise<boolean> => {
    if (!hasActivePosition) {
      setTxState("error");
      setTxMessage("Для ребалансировки сначала откройте позицию.");
      return false;
    }
    try {
      const limits = positionLimits();
      if (!publicKey || !bloomMint || !secondMint || !poolId || !isAdmin) throw new Error("Подключите администратора настроенного Vault.");
      const { loadVault } = await import("./raydiumContext");
      const { MIN_TICK, MAX_TICK } = await import("@raydium-io/raydium-sdk-v2");
      const vault = await loadVault({ connection, programId, admin: publicKey, bloomMint, secondMint, poolId });
      if ([limits.tickLower, limits.tickUpper].some(tick => tick < MIN_TICK || tick > MAX_TICK || tick % vault.pool.tickSpacing !== 0)) {
        throw new Error(`Границы должны быть кратны шагу ${vault.pool.tickSpacing} и находиться между ${MIN_TICK} и ${MAX_TICK}.`);
      }
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Проверьте параметры новой позиции.");
      return false;
    }
    if (!await closePosition()) return false;
    return openPosition();
  }, [bloomMint, closePosition, connection, hasActivePosition, isAdmin, openPosition, poolId, positionLimits, programId, publicKey, secondMint]);

  return {
    positionSettings,
    setPositionSettings,
    connected,
    solBalance,
    bloomBalance,
    solberryBalance,
    sharesBalance,
    tvl,
    totalShares,
    isLoading,
    isConfigured: isConfigured && !!bloomMint && !!secondMint,
    paused,
    isAdmin,
    isPrimaryAdmin,
    primaryAdminAddress,
    secondaryAdminAddress,
    hasActivePosition,
    programDeployed,
    setupMessage,
    totalFeesHarvested,
    openPosition,
    closePosition,
    collectFees,
    rebalancePosition,
    txState,
    txMessage,
    lastTxSignature,
    requestAirdrop,
    depositBloom,
    withdrawShares,
    swapTokens,
    addHarvestedBloom,
    harvestedBloom,
    configureBloomMinting,
    mintBloom,
    refresh,
    canInitialize: connected && !!bloomMint && !!secondMint && programDeployed && !isConfigured,
    initializeVault,
    setVaultPaused,
    setSecondaryAdmin,
  };
}
