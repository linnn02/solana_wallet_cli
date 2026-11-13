import { useState, useEffect, useCallback } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  PublicKey,
  LAMPORTS_PER_SOL,
  Transaction,
  TransactionInstruction,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { decodeGardenState, decodeGardenerCard } from "./garden-state.mjs";
import { parseTokenAmount } from "./amounts.mjs";
import { encodeInstructionData } from "./instruction-data.mjs";
import { readDeploymentConfig } from "./deployment-config.mjs";
import { createSetPausedInstruction } from "./garden-instructions.mjs";

const DEFAULT_PROGRAM_ID = "8K3c4xy3q98QMtRAB6xdCWQppj6sS6XGp7NLqrUVRQpA";
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";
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

export interface WalletGardenState {
  connected: boolean;
  solBalance: number;
  bloomBalance: number;
  sharesBalance: number;
  tvl: number;
  totalShares: number;
  isLoading: boolean;
  isConfigured: boolean;
  paused: boolean;
  isAdmin: boolean;
  hasActivePosition: boolean;
  demoMode: boolean;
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
  swapTokens: (fromType: "SOL" | "BLOOM", amount: number) => Promise<boolean>;
  addHarvestedBloom: (amount: number) => void;
  refresh: () => Promise<void>;
  canInitialize: boolean;
  initializeVault: () => Promise<boolean>;
  setVaultPaused: (paused: boolean) => Promise<boolean>;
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
  const [programId, setProgramId] = useState(PROGRAM_ID);
  const [bloomMint, setBloomMint] = useState<PublicKey | null>(ENV_BLOOM_MINT);
  const [secondMint, setSecondMint] = useState<PublicKey | null>(ENV_SECOND_MINT);
  const [solBalance, setSolBalance] = useState(DEMO_MODE ? 5 : 0);
  const [bloomBalance, setBloomBalance] = useState(DEMO_MODE ? 500 : 0);
  const [sharesBalance, setSharesBalance] = useState(0);
  const [tvl, setTvl] = useState(0);
  const [totalShares, setTotalShares] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isAdmin, setIsAdmin] = useState(DEMO_MODE);
  const [hasActivePosition, setHasActivePosition] = useState(false);
  const [isConfigured, setIsConfigured] = useState(DEMO_MODE);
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
      })
      .catch((error) => console.warn("Devnet deployment metadata not loaded:", error));
    return () => { disposed = true; };
  }, []);

  const refresh = useCallback(async () => {
    if (DEMO_MODE) return;
    if (!connected || !publicKey || !bloomMint || !secondMint) {
      setBloomBalance(0);
      setSharesBalance(0);
      setTvl(0);
      setTotalShares(0);
      setSolBalance(0);
      setPaused(false);
      setIsAdmin(false);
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
        const programInfo = await connection.getAccountInfo(programId, "confirmed");
        const deployed = !!programInfo?.executable;
        setProgramDeployed(deployed);
        setIsConfigured(false);
        setSetupMessage(deployed
          ? "Программа найдена, но Vault PDA ещё не инициализирован."
          : `Vault-программа ${programId.toBase58()} не задеплоена в Devnet.`);
        return;
      }
      if (!gardenInfo.owner.equals(programId)) throw new Error("Garden PDA принадлежит другой программе.");
      const garden = decodeGardenState(gardenInfo.data);
      const [bloomAccount, shareAccount, tokenBalance, solLamports] = await Promise.all([
        connection.getAccountInfo(addresses.userBloom, "confirmed"),
        connection.getAccountInfo(addresses.userShares, "confirmed"),
        connection.getTokenAccountBalance(addresses.vault, "confirmed").catch(() => null),
        connection.getBalance(publicKey, "confirmed"),
      ]);
      if (bloomAccount && !bloomAccount.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("BLOOM token account has an unexpected owner.");
      if (shareAccount && !shareAccount.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Share token account has an unexpected owner.");
      const [bloomMintInfo, shareMintInfo] = await Promise.all([
        connection.getAccountInfo(bloomMint, "confirmed"),
        connection.getAccountInfo(addresses.shareMint, "confirmed"),
      ]);
      if (!bloomMintInfo || !bloomMintInfo.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Configured BLOOM mint is missing or is not an SPL Token mint.");
      if (!shareMintInfo || !shareMintInfo.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Vault share mint is missing.");
      const bloomDecimals = bloomMintInfo.data.readUInt8(44);
      const shareDecimals = shareMintInfo.data.readUInt8(44);
      setBloomBalance(bloomAccount ? Number((await connection.getTokenAccountBalance(addresses.userBloom, "confirmed")).value.uiAmount ?? 0) : 0);
      setSharesBalance(shareAccount ? Number((await connection.getTokenAccountBalance(addresses.userShares, "confirmed")).value.uiAmount ?? 0) : 0);
      setTvl(asTokenUiAmount(garden.totalDeposited, bloomDecimals));
      setTotalShares(asTokenUiAmount(garden.totalShares, shareDecimals));
      setPaused(garden.paused);
      setIsAdmin(new PublicKey(garden.admin).equals(publicKey));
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

  const sendAndConfirm = useCallback(async (transaction: Transaction, successText: string): Promise<boolean> => {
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
      const signature = await sendTransaction(transaction, connection);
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
    if (DEMO_MODE) {
      setSolBalance((balance) => balance + 1);
      setTxState("success");
      setTxMessage("Демо: добавлен 1 SOL только в локальный баланс интерфейса; транзакция не отправлялась.");
      return;
    }
    if (!publicKey) {
      setTxState("error");
      setTxMessage("Сначала подключите кошелёк.");
      return;
    }
    try {
      setTxState("confirming");
      setTxMessage("Запрос Devnet airdrop отправлен.");
      const signature = await connection.requestAirdrop(publicKey, LAMPORTS_PER_SOL);
      const latest = await connection.getLatestBlockhash("confirmed");
      const result = await connection.confirmTransaction({ signature, ...latest }, "confirmed");
      if (result.value.err) throw new Error("Airdrop транзакция отклонена.");
      setLastTxSignature(signature);
      setTxState("success");
      setTxMessage("Получен 1 Devnet SOL.");
      await refresh();
    } catch (error) {
      setTxState("error");
      setTxMessage(error instanceof Error ? error.message : "Devnet airdrop не выполнен.");
    }
  }, [connection, publicKey, refresh]);

  const depositBloom = useCallback(async (amount: string): Promise<boolean> => {
    if (DEMO_MODE) {
      const deposit = Number(amount);
      if (!Number.isFinite(deposit) || deposit <= 0 || deposit > bloomBalance) {
        setTxState("error");
        setTxMessage("Введите сумму больше нуля и не выше демонстрационного баланса.");
        return false;
      }
      if (deposit < 0.0001) {
        setTxState("error");
        setTxMessage("Минимальный депозит — 0.0001 BLOOM.");
        return false;
      }
      const netDeposit = deposit * 0.99;
      const mintedShares = totalShares === 0 ? netDeposit : netDeposit * totalShares / (tvl || 1);
      setBloomBalance((balance) => balance - deposit);
      setTvl((value) => value + netDeposit);
      setTotalShares((value) => value + mintedShares);
      setSharesBalance((value) => value + mintedShares);
      setTxState("success");
      setLastTxSignature(null);
      setTxMessage(`ДЕМО: внесено ${deposit.toFixed(2)} BLOOM, выпущено ${mintedShares.toFixed(2)} SHARE. Это локальная симуляция, транзакции Devnet нет.`);
      return true;
    }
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
    if (DEMO_MODE) {
      const burn = Number(shares);
      if (hasActivePosition) {
        setTxState("error");
        setTxMessage("Сначала закройте демонстрационную CLMM-позицию.");
        return false;
      }
      if (!Number.isFinite(burn) || burn <= 0 || burn > sharesBalance || totalShares <= 0) {
        setTxState("error");
        setTxMessage("Укажите число долей в пределах демонстрационного баланса.");
        return false;
      }
      const returned = burn * tvl / totalShares;
      setSharesBalance((value) => value - burn);
      setTotalShares((value) => Math.max(0, value - burn));
      setTvl((value) => Math.max(0, value - returned));
      setBloomBalance((value) => value + returned);
      setTxState("success");
      setLastTxSignature(null);
      setTxMessage(`ДЕМО: сожжено ${burn.toFixed(2)} SHARE, возвращено ${returned.toFixed(2)} BLOOM. Транзакции Devnet нет.`);
      return true;
    }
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
      if (!cardInfo || !cardInfo.owner.equals(programId)) throw new Error("GardenerCard не найдена в Devnet.");
      const card = decodeGardenerCard(cardInfo.data);
      if (rawShares > card.shares) throw new Error("Недостаточно shares в карточке садовода.");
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

  const swapTokens = useCallback(async (_fromType: "SOL" | "BLOOM", _amount: number): Promise<boolean> => {
    if (DEMO_MODE) {
      if (!Number.isFinite(_amount) || _amount <= 0 || _amount > tvl) {
        setTxState("error");
        setTxMessage("Введите сумму обмена в пределах баланса Vault.");
        return false;
      }
      setTxState("success");
      setLastTxSignature(null);
      setTxMessage(`ДЕМО: смоделирован swap ${_amount.toFixed(2)} BLOOM через CLMM с min-out ${(_amount * 0.99).toFixed(2)} SOLBERRY. Транзакции Devnet нет.`);
      return true;
    }
    setTxState("error");
    setTxMessage("On-chain swap через Raydium пока не подключён к интерфейсу.");
    return false;
  }, []);

  const initializeVault = useCallback(async (): Promise<boolean> => {
    if (DEMO_MODE) {
      setIsConfigured(true);
      setTxState("success");
      setTxMessage("ДЕМО: Vault создан только в состоянии интерфейса; on-chain аккаунты не создавались.");
      return true;
    }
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
    if (DEMO_MODE) {
      setPaused(nextPaused);
      setTxState("success");
      setTxMessage(`ДЕМО: Vault ${nextPaused ? "приостановлен" : "возобновлён"} локально; транзакции Devnet нет.`);
      return true;
    }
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

  const addHarvestedBloom = useCallback((_amount: number) => {
    if (DEMO_MODE && Number.isFinite(_amount) && _amount > 0) {
      setBloomBalance((balance) => balance + _amount);
      setTxMessage(`ДЕМО: собрано ${_amount.toFixed(2)} BLOOM в локальный инвентарь.`);
      return;
    }
    // Phaser harvest inventory is local game state; it does not change SPL balances.
  }, []);

  const openPosition = useCallback(async (): Promise<boolean> => {
    if (!DEMO_MODE) return false;
    if (hasActivePosition) return false;
    setHasActivePosition(true);
    setTxState("success");
    setTxMessage("ДЕМО: CLMM-позиция открыта в симуляции; on-chain позиция не создавалась.");
    return true;
  }, [hasActivePosition]);

  const closePosition = useCallback(async (): Promise<boolean> => {
    if (!DEMO_MODE || !hasActivePosition) return false;
    setHasActivePosition(false);
    setTxState("success");
    setTxMessage("ДЕМО: CLMM-позиция закрыта в симуляции; on-chain транзакции не было.");
    return true;
  }, [hasActivePosition]);

  const collectFees = useCallback(async (): Promise<boolean> => {
    if (!DEMO_MODE || !hasActivePosition) return false;
    setTotalFeesHarvested((fees) => fees + 2.5);
    setTvl((value) => value + 2.5);
    setTxState("success");
    setTxMessage("ДЕМО: собрано 2.50 BLOOM комиссий в симуляции; on-chain транзакции не было.");
    return true;
  }, [hasActivePosition]);

  const rebalancePosition = useCallback(async (): Promise<boolean> => {
    if (!DEMO_MODE) return false;
    setHasActivePosition(true);
    setTxState("success");
    setTxMessage("ДЕМО: диапазон позиции смещён вокруг текущей цены; изменения только локальные.");
    return true;
  }, []);

  return {
    connected: DEMO_MODE || connected,
    solBalance,
    bloomBalance,
    sharesBalance,
    tvl,
    totalShares,
    isLoading,
    isConfigured: DEMO_MODE || (isConfigured && !!bloomMint && !!secondMint),
    paused,
    isAdmin: DEMO_MODE || isAdmin,
    hasActivePosition,
    demoMode: DEMO_MODE,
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
    refresh,
    canInitialize: !DEMO_MODE && connected && !!bloomMint && !!secondMint && programDeployed && !isConfigured,
    initializeVault,
    setVaultPaused,
  };
}
