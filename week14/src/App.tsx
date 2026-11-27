import React, { useMemo, useState } from "react";
import {
  ConnectionProvider,
  WalletProvider,
  useConnection,
  useWallet,
} from "@solana/wallet-adapter-react";
import { WalletAdapterNetwork } from "@solana/wallet-adapter-base";
import { PhantomWalletAdapter, SolflareWalletAdapter } from "@solana/wallet-adapter-wallets";
import {
  WalletModalProvider,
  WalletMultiButton,
} from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl, PublicKey } from "@solana/web3.js";
import { GardenScene } from "./components/GardenScene";
import { VaultPanel } from "./components/VaultPanel";
import { AdminPanel } from "./components/AdminPanel";
import { TxHistory } from "./components/TxHistory";
import { useGardenWebSocket } from "./hooks/useGardenWebSocket";
import { Sprout, ShieldAlert, Sparkles, Database, Wifi } from "lucide-react";

const PROGRAM_ID = new PublicKey("8K3c4xy3q98QMtRAB6xdCWQppj6sS6XGp7NLqrUVRQpA");

function GardenApp() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();

  const [tvl, setTvl] = useState(125_000);
  const [totalShares, setTotalShares] = useState(125_000);
  const [userTokens, setUserTokens] = useState(25_000);
  const [userShares, setUserShares] = useState(5_000);
  const [gardenerLevel, setGardenerLevel] = useState(2);
  const [notification, setNotification] = useState<string | null>(null);

  const { gardenData, isSubscribed, setGardenData } = useGardenWebSocket(connection, PROGRAM_ID);

  const showNotify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleDeposit = (amount: number) => {
    if (amount <= 0 || amount > userTokens) return;
    const fee = amount * 0.01;
    const net = amount - fee;
    const sharesToMint = (net * totalShares) / tvl;

    setUserTokens((prev) => prev - amount);
    setUserShares((prev) => prev + sharesToMint);
    setTvl((prev) => prev + net);
    setTotalShares((prev) => prev + sharesToMint);
    showNotify(`✅ Успешно внесено ${amount} BLOOM! Начислено ~${sharesToMint.toFixed(1)} Shares.`);
  };

  const handleWithdraw = (shares: number) => {
    if (shares <= 0 || shares > userShares) return;
    const tokensOut = (shares * tvl) / totalShares;

    setUserShares((prev) => prev - shares);
    setUserTokens((prev) => prev + tokensOut);
    setTvl((prev) => prev - tokensOut);
    setTotalShares((prev) => prev - shares);
    showNotify(`🌾 Сожжено ${shares} Shares. Получено ${tokensOut.toFixed(1)} BLOOM!`);
  };

  const handleWithdrawAll = () => {
    if (userShares <= 0) return;
    handleWithdraw(userShares);
  };

  const handleHarvest = () => {
    const reward = 350;
    setUserTokens((prev) => prev + reward);
    showNotify(`🌸 Урожай собран! Получено +${reward} BLOOM!`);
  };

  const handleTogglePause = () => {
    setGardenData((prev) => {
      const next = !prev.paused;
      showNotify(next ? "⚠️ Сад переведен в режим паузы!" : "▶️ Сад снова активен!");
      return { ...prev, paused: next };
    });
  };

  const handleCollectFees = () => {
    const collected = 650;
    setGardenData((prev) => ({
      ...prev,
      totalFeesHarvested: prev.totalFeesHarvested + collected,
      totalDeposited: prev.totalDeposited + collected,
    }));
    setTvl((prev) => prev + collected);
    showNotify(`💎 Собрано ${collected} BLOOM торговых комиссий из Raydium CLMM!`);
  };

  const handleRebalanceCLMM = () => {
    showNotify("🔄 Ликвидность Raydium CLMM успешно перебалансирована в оптимальный коридор тиков!");
  };

  return (
    <div className="min-h-screen bg-[#08120c] text-gray-100 flex flex-col justify-between">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-500 text-black px-4 py-3 rounded-xl shadow-2xl font-semibold text-sm flex items-center gap-2 animate-bounce">
          <Sparkles className="w-5 h-5" />
          {notification}
        </div>
      )}

      {/* Header */}
      <header className="border-b border-[#183621] bg-[#0c1a11]/90 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-tr from-emerald-600 to-green-400 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-900/50">
              <Sprout className="w-6 h-6 text-black" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-white">CryptoGarden</h1>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                  Devnet
                </span>
              </div>
              <p className="text-xs text-gray-400">Solana DeFi Garden Vault & Raydium CLMM Game</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 text-xs text-gray-300 bg-[#07130b] border border-[#1b3825] px-3.5 py-2 rounded-xl">
              <Wifi className={`w-3.5 h-3.5 ${isSubscribed ? "text-emerald-400 animate-pulse" : "text-amber-400"}`} />
              <span>WebSocket: {isSubscribed ? "On-Chain Live" : "Active"}</span>
            </div>
            <WalletMultiButton className="!bg-emerald-500 hover:!bg-emerald-400 !text-black !font-bold !rounded-xl !transition !text-sm" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        {/* Protocol Stats Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-[#0f2115] border border-[#1b3825] p-4 rounded-2xl">
            <span className="text-xs text-gray-400">TVL Сада ($BLOOM):</span>
            <div className="text-2xl font-black font-mono text-emerald-400 mt-1">
              {tvl.toLocaleString()}
            </div>
            <span className="text-[10px] text-gray-400">Общие депозиты урожая</span>
          </div>

          <div className="bg-[#0f2115] border border-[#1b3825] p-4 rounded-2xl">
            <span className="text-xs text-gray-400">Выпущено Долей (Shares):</span>
            <div className="text-2xl font-black font-mono text-amber-400 mt-1">
              {totalShares.toLocaleString()}
            </div>
            <span className="text-[10px] text-gray-400">Коэффициент 1:1 с пулом</span>
          </div>

          <div className="bg-[#0f2115] border border-[#1b3825] p-4 rounded-2xl">
            <span className="text-xs text-gray-400">Ваш Баланс BLOOM:</span>
            <div className="text-2xl font-black font-mono text-white mt-1">
              {userTokens.toLocaleString()}
            </div>
            <span className="text-[10px] text-emerald-400">Доступно для взноса</span>
          </div>

          <div className="bg-[#0f2115] border border-[#1b3825] p-4 rounded-2xl">
            <span className="text-xs text-gray-400">Ваши Доли Садовода:</span>
            <div className="text-2xl font-black font-mono text-emerald-400 mt-1">
              {userShares.toLocaleString()}
            </div>
            <span className="text-[10px] text-amber-400">Уровень садовода: {gardenerLevel}</span>
          </div>
        </div>

        {/* Garden Interactive Grid */}
        <GardenScene userShares={userShares} onHarvest={handleHarvest} />

        {/* Vault Controls & Admin Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <VaultPanel
            gardenTvl={tvl}
            totalShares={totalShares}
            userTokens={userTokens}
            userShares={userShares}
            onDeposit={handleDeposit}
            onWithdraw={handleWithdraw}
            onWithdrawAll={handleWithdrawAll}
          />

          <div className="space-y-6">
            <AdminPanel
              isAdmin={true}
              isPaused={gardenData.paused}
              totalFees={gardenData.totalFeesHarvested}
              activePositions={gardenData.activePositions}
              onTogglePause={handleTogglePause}
              onCollectFees={handleCollectFees}
              onRebalanceCLMM={handleRebalanceCLMM}
            />

            <TxHistory connection={connection} address={publicKey || PROGRAM_ID} />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#183621] py-6 text-center text-xs text-gray-400 bg-[#060e09]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 CryptoGarden • Университетский проект Solana Anchor & Raydium CLMM</p>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <span>Program: 8K3c...QpA</span>
            <span>Cluster: Devnet</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const network = WalletAdapterNetwork.Devnet;
  const endpoint = useMemo(() => clusterApiUrl(network), [network]);
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <GardenApp />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
