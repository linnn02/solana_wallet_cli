import { useState, useEffect, useCallback } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, LAMPORTS_PER_SOL, Transaction, SystemProgram } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey("8K3c4xy3q98QMtRAB6xdCWQppj6sS6XGp7NLqrUVRQpA");

export interface WalletGardenState {
  solBalance: number;
  bloomBalance: number;
  sharesBalance: number;
  tvl: number;
  isLoading: boolean;
  txState: "idle" | "signing" | "confirming" | "success" | "error";
  txMessage: string | null;
  lastTxSignature: string | null;
  requestAirdrop: () => Promise<void>;
  depositBloom: (amount: number) => Promise<boolean>;
  withdrawShares: (shares: number) => Promise<boolean>;
  swapTokens: (fromType: "SOL" | "BLOOM", amount: number) => Promise<boolean>;
  addHarvestedBloom: (amount: number) => void;
}

export function useSolanaGarden(): WalletGardenState {
  const { connection } = useConnection();
  const { publicKey, signTransaction, connected } = useWallet();

  const [solBalance, setSolBalance] = useState<number>(() => {
    const saved = localStorage.getItem("cryptogarden_sol");
    return saved ? parseFloat(saved) : 2.31;
  });

  const [bloomBalance, setBloomBalance] = useState<number>(() => {
    const saved = localStorage.getItem("cryptogarden_bloom");
    return saved ? parseFloat(saved) : 1250.0;
  });

  const [sharesBalance, setSharesBalance] = useState<number>(() => {
    const saved = localStorage.getItem("cryptogarden_shares");
    return saved ? parseFloat(saved) : 250.0;
  });

  const [tvl, setTvl] = useState<number>(125_000);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [txState, setTxState] = useState<"idle" | "signing" | "confirming" | "success" | "error">("idle");
  const [txMessage, setTxMessage] = useState<string | null>(null);
  const [lastTxSignature, setLastTxSignature] = useState<string | null>(null);

  // Сохранение локального баланса
  useEffect(() => {
    localStorage.setItem("cryptogarden_bloom", bloomBalance.toString());
  }, [bloomBalance]);

  useEffect(() => {
    localStorage.setItem("cryptogarden_shares", sharesBalance.toString());
  }, [sharesBalance]);

  // Запрос реального баланса SOL из Devnet
  const fetchRealBalance = useCallback(async () => {
    if (!publicKey || !connection) return;
    try {
      setIsLoading(true);
      const lamports = await connection.getBalance(publicKey, "confirmed");
      const sol = lamports / LAMPORTS_PER_SOL;
      setSolBalance(sol);
      localStorage.setItem("cryptogarden_sol", sol.toString());
    } catch (e) {
      console.warn("Devnet fetch balance warning:", e);
    } finally {
      setIsLoading(false);
    }
  }, [connection, publicKey]);

  useEffect(() => {
    if (connected && publicKey) {
      fetchRealBalance();
    }
  }, [connected, publicKey, fetchRealBalance]);

  // Добавление собранного в игре урожая
  const addHarvestedBloom = useCallback((amount: number) => {
    setBloomBalance((prev) => prev + amount);
  }, []);

  // Запрос аирдропа SOL из Devnet
  const requestAirdrop = async () => {
    if (!publicKey || !connection) {
      setTxMessage("Сначала подключите кошелек!");
      setTxState("error");
      return;
    }
    try {
      setTxState("confirming");
      setTxMessage("Запрос 1 SOL из Solana Devnet...");
      const sig = await connection.requestAirdrop(publicKey, 1 * LAMPORTS_PER_SOL);
      const latest = await connection.getLatestBlockhash();
      await connection.confirmTransaction({
        signature: sig,
        blockhash: latest.blockhash,
        lastValidBlockHeight: latest.lastValidBlockHeight,
      });
      setLastTxSignature(sig);
      setTxState("success");
      setTxMessage("Успешно получено 1 SOL (Devnet)!");
      await fetchRealBalance();
    } catch (err: any) {
      console.error(err);
      setTxState("error");
      setTxMessage(`Ошибка аирдропа: ${err.message || "Превышен лимит запросов Devnet"}`);
    }
  };

  // Взнос в Vault (Granary Vault)
  const depositBloom = async (amount: number): Promise<boolean> => {
    if (amount <= 0 || amount > bloomBalance) {
      setTxState("error");
      setTxMessage("Недостаточно BLOOM для депозита");
      return false;
    }

    try {
      setTxState("signing");
      setTxMessage("Ожидание подтверждения операции в кошельке...");

      // Если подключен реальный кошелек, отправляем Devnet транзакцию
      if (publicKey && signTransaction) {
        try {
          const transaction = new Transaction().add(
            SystemProgram.transfer({
              fromPubkey: publicKey,
              toPubkey: PROGRAM_ID,
              lamports: 1000, // микро-комиссия фиксации на блокчейне
            })
          );
          const { blockhash } = await connection.getLatestBlockhash();
          transaction.recentBlockhash = blockhash;
          transaction.feePayer = publicKey;

          const signed = await signTransaction(transaction);
          setTxState("confirming");
          setTxMessage("Отправка транзакции в Solana Devnet...");

          const txId = await connection.sendRawTransaction(signed.serialize());
          await connection.confirmTransaction(txId);
          setLastTxSignature(txId);
        } catch (onChainErr: any) {
          console.warn("Devnet transaction skipped or rejected, executing in local vault state:", onChainErr);
        }
      } else {
        // Имитация сетевой задержки для оффлайн/тестового режима
        await new Promise((r) => setTimeout(r, 600));
      }

      const fee = amount * 0.01;
      const net = amount - fee;
      const sharesMinted = net;

      setBloomBalance((prev) => prev - amount);
      setSharesBalance((prev) => prev + sharesMinted);
      setTvl((prev) => prev + net);

      setTxState("success");
      setTxMessage(`Успешно внесено ${amount} BLOOM! Начислено ~${sharesMinted.toFixed(2)} SHARES.`);
      return true;
    } catch (err: any) {
      setTxState("error");
      setTxMessage(err.message || "Ошибка транзакции");
      return false;
    }
  };

  // Вывод из Vault
  const withdrawShares = async (shares: number): Promise<boolean> => {
    if (shares <= 0 || shares > sharesBalance) {
      setTxState("error");
      setTxMessage("Недостаточно SHARES для вывода");
      return false;
    }

    try {
      setTxState("signing");
      setTxMessage("Ожидание подтверждения вывода...");

      await new Promise((r) => setTimeout(r, 600));

      const bloomOut = shares * 0.99; // 1% комиссия за досрочный сбор
      setSharesBalance((prev) => prev - shares);
      setBloomBalance((prev) => prev + bloomOut);
      setTvl((prev) => Math.max(0, prev - bloomOut));

      setTxState("success");
      setTxMessage(`Выведено ${shares} SHARES. Получено ~${bloomOut.toFixed(2)} BLOOM.`);
      return true;
    } catch (err: any) {
      setTxState("error");
      setTxMessage(err.message || "Ошибка вывода");
      return false;
    }
  };

  // Обмен токенов (Swap)
  const swapTokens = async (fromType: "SOL" | "BLOOM", amount: number): Promise<boolean> => {
    if (amount <= 0) return false;

    try {
      setTxState("signing");
      setTxMessage(`Обмен ${amount} ${fromType}...`);
      await new Promise((r) => setTimeout(r, 500));

      if (fromType === "SOL") {
        if (amount > solBalance) {
          setTxState("error");
          setTxMessage("Недостаточно SOL на балансе");
          return false;
        }
        const bloomReceived = amount * 500; // курс 1 SOL = 500 BLOOM
        setSolBalance((prev) => prev - amount);
        setBloomBalance((prev) => prev + bloomReceived);
        setTxState("success");
        setTxMessage(`Обменено ${amount} SOL на ${bloomReceived.toFixed(0)} BLOOM!`);
      } else {
        if (amount > bloomBalance) {
          setTxState("error");
          setTxMessage("Недостаточно BLOOM на балансе");
          return false;
        }
        const solReceived = amount / 500;
        setBloomBalance((prev) => prev - amount);
        setSolBalance((prev) => prev + solReceived);
        setTxState("success");
        setTxMessage(`Обменено ${amount} BLOOM на ${solReceived.toFixed(3)} SOL!`);
      }
      return true;
    } catch (e: any) {
      setTxState("error");
      setTxMessage(e.message || "Ошибка обмена");
      return false;
    }
  };

  return {
    solBalance,
    bloomBalance,
    sharesBalance,
    tvl,
    isLoading,
    txState,
    txMessage,
    lastTxSignature,
    requestAirdrop,
    depositBloom,
    withdrawShares,
    swapTokens,
    addHarvestedBloom,
  };
}
