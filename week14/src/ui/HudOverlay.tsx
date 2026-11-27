import React, { useState, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { questManager, Quest } from "../game/systems/QuestManager";
import { WalletGardenState } from "../solana/useSolanaGarden";

interface HudOverlayProps {
  walletData: WalletGardenState;
  onOpenVault: () => void;
  onOpenSwap: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  onOpenAdmin: () => void;
  activeHotbarSlot: number;
  setActiveHotbarSlot: (slot: number) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  walletData,
  onOpenVault,
  onOpenSwap,
  onOpenInventory,
  onOpenMap,
  onOpenAdmin,
  activeHotbarSlot,
  setActiveHotbarSlot,
}) => {
  const { connected, publicKey } = useWallet();
  const [quests, setQuests] = useState<Quest[]>(questManager.quests);
  const [gameTime, setGameTime] = useState("08:40");

  useEffect(() => {
    // Слушатель обновления квестов
    const interval = setInterval(() => {
      setQuests([...questManager.quests]);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Горячие клавиши 1-9 для слотов инвентаря
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const num = parseInt(e.key);
      if (num >= 1 && num <= 9) {
        setActiveHotbarSlot(num - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setActiveHotbarSlot]);

  // Слоты панели быстрого доступа (Hotbar)
  const hotbarItems = [
    { id: 0, name: "Мотыга", icon: "⛏️", count: null },
    { id: 1, name: "Лейка", icon: "🫖", count: null },
    { id: 2, name: "Семена Bloom", icon: "🌱", count: 12 },
    { id: 3, name: "Magic Bloom", icon: "🌸", count: 8 },
    { id: 4, name: "Sol-Berry", icon: "🍒", count: 5 },
    { id: 5, name: "Golden Bloom", icon: "🌼", count: 3 },
    { id: 6, name: "Пусто", icon: null, count: null },
    { id: 7, name: "Пусто", icon: null, count: null },
    { id: 8, name: "Пусто", icon: null, count: null },
  ];

  const shortAddress = publicKey
    ? `${publicKey.toBase58().slice(0, 4)}...${publicKey.toBase58().slice(-4)}`
    : "Кошелёк не подключён";

  return (
    <div className="pointer-events-none absolute inset-0 select-none overflow-hidden font-sans">
      {/* ─── 1. Верхний левый угол: Логотип и Панель заданий ───────────────── */}
      <div className="absolute top-5 left-5 flex flex-col gap-3 pointer-events-auto">
        {/* Логотип CryptoGarden */}
        <div className="flex items-center gap-2.5 px-4 py-2 bg-[#1b1126]/90 border-2 border-[#6b4785] rounded-2xl text-white shadow-xl backdrop-blur-md">
          <span className="text-2xl">🌿</span>
          <span className="font-extrabold text-base tracking-wide text-purple-100">CryptoGarden</span>
        </div>

        {/* Панель Заданий (увеличенная, крупный четкий шрифт) */}
        <div className="w-72 p-4 bg-[#1b1126]/95 border-2 border-[#6b4785] rounded-2xl text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#442759] text-sm font-bold text-purple-200">
            <span className="text-base">📋</span>
            <span className="text-sm uppercase tracking-wider font-bold">Задания</span>
          </div>
          <div className="flex flex-col gap-2.5 text-xs font-medium">
            {quests.map((q) => (
              <div key={q.id} className="flex items-start gap-2.5 leading-relaxed">
                <span className={`text-sm mt-0.5 font-bold ${q.completed ? "text-emerald-400" : "text-purple-400"}`}>
                  {q.completed ? "☑" : "☐"}
                </span>
                <span className={q.completed ? "line-through text-purple-300/60" : "text-purple-100 font-semibold"}>
                  {q.title} ({q.current}/{q.target})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── 2. Верхний правый угол: Devnet статус, Кошелек и Балансы ─────── */}
      <div className="absolute top-5 right-5 flex items-center gap-3 pointer-events-auto">
        {walletData.isAdmin && walletData.isConfigured && (
          <button
            type="button"
            onClick={() => void walletData.setVaultPaused(!walletData.paused)}
            disabled={walletData.txState === "signing" || walletData.txState === "confirming"}
            className="rounded-2xl border-2 border-amber-500/50 bg-[#241a16]/95 px-3 py-2 text-xs font-bold text-amber-200 shadow-lg hover:border-amber-300 disabled:opacity-50"
          >
            {walletData.paused ? "Возобновить vault" : "Пауза vault"}
          </button>
        )}

        {/* Статус сети Devnet */}
        <div className="flex items-center gap-2 px-4 py-2 bg-[#171022]/95 border-2 border-[#54356e] rounded-2xl text-sm font-bold text-emerald-400 shadow-lg">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Devnet</span>
        </div>

        {walletData.isAdmin && walletData.isConfigured && (
          <button type="button" onClick={onOpenAdmin} className="rounded-2xl border-2 border-amber-500/50 bg-[#241a16]/95 px-3 py-2 text-xs font-bold text-amber-200 shadow-lg hover:border-amber-300">
            Управление Vault
          </button>
        )}

        {/* Кнопка / Адрес кошелька */}
        <div className="wallet-button-wrapper">
          <WalletMultiButton className="!bg-[#221633] !border-2 !border-[#6d468e] !rounded-2xl !h-[42px] !px-4 !text-sm !font-bold hover:!bg-[#321f4c] shadow-lg" />
        </div>

        {/* Баланс BLOOM */}
        <div
          onClick={onOpenVault}
          className="flex items-center gap-2 px-4 py-2 bg-[#1e132c]/95 border-2 border-[#764b9b] rounded-2xl text-sm text-white shadow-lg cursor-pointer hover:border-purple-300 transition-all hover:scale-105"
          title="Открыть Granary Vault"
        >
          <span className="text-lg">🌸</span>
          <span className="text-purple-300 font-semibold">BLOOM</span>
          <span className="font-extrabold text-base text-purple-100">{walletData.bloomBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>

        {/* Баланс SOLBERRY */}
        <div
          onClick={onOpenSwap}
          className="flex items-center gap-2 px-4 py-2 bg-[#1e132c]/95 border-2 border-[#9b5945] rounded-2xl text-sm text-white shadow-lg cursor-pointer hover:border-orange-300 transition-all hover:scale-105"
          title="Баланс SOLBERRY в подключённом кошельке. Открыть обмен"
        >
          <span className="text-lg">🍒</span>
          <span className="text-orange-200 font-semibold">SOLBERRY</span>
          <span className="font-extrabold text-base text-white">{walletData.solberryBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>

        <div className="flex items-center gap-2 px-4 py-1.5 bg-[#1e132c]/90 border border-[#764b9b]/60 rounded-xl text-xs text-white shadow-lg" title="Урожай игрового сада; это не баланс SPL токенов">
          <span>🌱</span>
          <span className="text-purple-300 font-semibold">Игровой урожай</span>
          <span className="font-bold text-purple-100">{walletData.harvestedBloom.toFixed(0)} BLOOM</span>
        </div>

        {/* Баланс SOL */}
        <div
          onClick={onOpenSwap}
          className="flex items-center gap-2 px-4 py-2 bg-[#171022]/95 border-2 border-[#386b70] rounded-2xl text-sm text-white shadow-lg cursor-pointer hover:border-cyan-300 transition-all hover:scale-105"
          title="Открыть Торговую лавку Swap"
        >
          <span className="text-cyan-400 font-black text-base">◎</span>
          <span className="text-cyan-200 font-semibold">SOL</span>
          <span className="font-extrabold text-base text-white">{walletData.solBalance.toFixed(2)}</span>
        </div>
      </div>

      {/* ─── 3. Нижний левый угол: Подсказки управления ────────────────────── */}
      <div className="absolute bottom-5 left-5 p-4 bg-[#1b1126]/95 border-2 border-[#6b4785] rounded-2xl text-white shadow-2xl backdrop-blur-md pointer-events-auto">
        <div className="flex flex-col gap-2.5 text-xs font-semibold text-purple-200">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-1 bg-[#2d1b40] border border-[#7d529c] rounded-md text-xs font-mono font-bold text-white shadow">W A S D</span>
            <span className="text-purple-100">Движение</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 bg-[#2d1b40] border border-[#7d529c] rounded-md text-xs font-mono font-bold text-white shadow">E</span>
            <span className="text-purple-100">Взаимодействие</span>
          </div>
          <div className="flex items-center gap-2.5 cursor-pointer hover:text-white" onClick={onOpenInventory}>
            <span className="px-2.5 py-1 bg-[#2d1b40] border border-[#7d529c] rounded-md text-xs font-mono font-bold text-white shadow">I</span>
            <span className="text-purple-100">Инвентарь</span>
          </div>
          <div className="flex items-center gap-2.5 cursor-pointer hover:text-white" onClick={onOpenMap}>
            <span className="px-2.5 py-1 bg-[#2d1b40] border border-[#7d529c] rounded-md text-xs font-mono font-bold text-white shadow">M</span>
            <span className="text-purple-100">Карта</span>
          </div>
        </div>
      </div>

      {/* ─── 4. Нижний центр: Панель быстрого доступа (9 слотов Hotbar) ────── */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div className="flex items-center gap-2 p-2.5 bg-[#2d1a1d]/95 border-4 border-[#824b2b] rounded-2xl shadow-2xl backdrop-blur-md">
          {hotbarItems.map((slot, idx) => {
            const isSelected = activeHotbarSlot === idx;
            return (
              <div
                key={slot.id}
                onClick={() => setActiveHotbarSlot(idx)}
                className={`relative w-14 h-14 flex items-center justify-center rounded-xl cursor-pointer transition-all ${
                  isSelected
                    ? "bg-[#5c3724] border-3 border-[#f5b041] shadow-[0_0_12px_#f5b041] scale-105"
                    : "bg-[#3e2316] border-2 border-[#543322] hover:bg-[#4b2a1a]"
                }`}
                title={slot.name}
              >
                {/* Номер слота */}
                <span className="absolute top-1 left-1.5 text-[11px] font-mono font-bold text-amber-200/70">
                  {idx + 1}
                </span>

                {/* Иконка предмета */}
                {slot.icon && (
                  <span className="text-2xl filter drop-shadow">{slot.icon}</span>
                )}

                {/* Количество предметов */}
                {slot.count !== null && (
                  <span className="absolute bottom-1 right-1.5 text-xs font-mono font-bold text-amber-100 bg-black/40 px-1 rounded">
                    {slot.count}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── 5. Нижний правый угол: Время, Сезон и Индикатор Прогресса ─────── */}
      <div className="absolute bottom-5 right-5 flex flex-col gap-2.5 pointer-events-auto">
        <div className="p-4 bg-[#1b1126]/95 border-2 border-[#6b4785] rounded-2xl text-white shadow-2xl backdrop-blur-md min-w-[170px]">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-amber-400 text-base">☀️</span>
            <span className="text-sm font-bold text-purple-100">День 5, Весна</span>
          </div>
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-purple-300 text-base">🕒</span>
            <span className="text-sm font-mono font-bold text-white">{gameTime}</span>
          </div>

          {/* Индикатор EXP / Bloom Energy */}
          <div className="flex items-center gap-2">
            <span className="text-sm">🌸</span>
            <div className="flex-1 h-2.5 bg-[#2d1b40] rounded-full overflow-hidden border border-[#6b4785]">
              <div className="h-full bg-gradient-to-r from-purple-500 to-pink-400 w-3/4 rounded-full shadow-[0_0_8px_#c084fc]" />
            </div>
          </div>
        </div>
      </div>

      {/* ─── Всплывающие уведомления (Транзакции и действия) ────────────────── */}
      {walletData.txMessage && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 px-6 py-3 bg-[#1d122b]/95 border-2 border-[#a550ca] rounded-2xl text-white text-sm font-bold shadow-2xl flex items-center gap-3 animate-bounce pointer-events-auto">
          <span className="text-lg">
            {walletData.txState === "confirming" || walletData.txState === "signing"
              ? "⏳"
              : walletData.txState === "success"
              ? "✨"
              : "⚠️"}
          </span>
          <span>{walletData.txMessage}</span>
          {walletData.lastTxSignature && walletData.txState === "success" && (
            <a
              href={`https://explorer.solana.com/tx/${walletData.lastTxSignature}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-300 underline"
            >
              Открыть в Explorer
            </a>
          )}
        </div>
      )}
    </div>
  );
};
