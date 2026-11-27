import React, { useState, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { questManager, QuestItem } from "../game/systems/QuestManager";
import { WalletGardenState } from "../solana/useSolanaGarden";

interface HudOverlayProps {
  walletData: WalletGardenState;
  onOpenVault: () => void;
  onOpenSwap: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  activeHotbarSlot: number;
  setActiveHotbarSlot: (slot: number) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  walletData,
  onOpenVault,
  onOpenSwap,
  onOpenInventory,
  onOpenMap,
  activeHotbarSlot,
  setActiveHotbarSlot,
}) => {
  const { connected, publicKey } = useWallet();
  const [quests, setQuests] = useState<QuestItem[]>(questManager.quests);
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
    : "7xK9...3vP2";

  return (
    <div className="pointer-events-none absolute inset-0 select-none overflow-hidden font-sans">
      {/* ─── 1. Верхний левый угол: Логотип и Панель заданий ───────────────── */}
      <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-auto">
        {/* Логотип CryptoGarden */}
        <div className="flex items-center gap-2 px-3 py-1.5 bg-[#1b1126]/85 border-2 border-[#573d6b] rounded-xl text-white shadow-lg backdrop-blur-sm">
          <span className="text-lg">🌿</span>
          <span className="font-bold text-sm tracking-wide text-purple-100">CryptoGarden</span>
        </div>

        {/* Панель Заданий (как на референсе) */}
        <div className="w-56 p-3 bg-[#1b1126]/90 border-2 border-[#573d6b] rounded-xl text-white shadow-xl backdrop-blur-sm">
          <div className="flex items-center gap-1.5 mb-2 pb-1 border-b border-[#3b244d] text-xs font-semibold text-purple-200">
            <span>📋</span>
            <span>Задания</span>
          </div>
          <div className="flex flex-col gap-2 text-[11px]">
            {quests.map((q) => (
              <div key={q.id} className="flex items-start gap-2">
                <span className={`text-xs mt-0.5 ${q.completed ? "text-emerald-400" : "text-purple-400"}`}>
                  {q.completed ? "☑" : "☐"}
                </span>
                <span className={q.completed ? "line-through text-purple-300/60" : "text-purple-100"}>
                  {q.title} ({q.progress}/{q.target})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── 2. Верхний правый угол: Devnet статус, Кошелек и Балансы ─────── */}
      <div className="absolute top-4 right-4 flex items-center gap-2 pointer-events-auto">
        {/* Статус сети Devnet */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#171022]/90 border-2 border-[#452d57] rounded-xl text-xs font-semibold text-emerald-400 shadow-md">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Devnet</span>
        </div>

        {/* Кнопка / Адрес кошелька */}
        <div className="wallet-button-wrapper">
          <WalletMultiButton className="!bg-[#221633] !border-2 !border-[#5b3d75] !rounded-xl !h-[34px] !px-3 !text-xs !font-semibold hover:!bg-[#2f1f45]" />
        </div>

        {/* Баланс BLOOM */}
        <div
          onClick={onOpenVault}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1e132c]/90 border-2 border-[#5e3d7a] rounded-xl text-xs text-white shadow-md cursor-pointer hover:border-purple-400 transition-colors"
          title="Открыть Granary Vault"
        >
          <span className="text-sm">🌸</span>
          <span className="text-purple-300 font-medium">BLOOM</span>
          <span className="font-bold text-purple-100">{walletData.bloomBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>

        {/* Баланс SOL */}
        <div
          onClick={onOpenSwap}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#171022]/90 border-2 border-[#452d57] rounded-xl text-xs text-white shadow-md cursor-pointer hover:border-emerald-400 transition-colors"
          title="Открыть Торговую лавку Swap"
        >
          <span className="text-cyan-400 font-black">◎</span>
          <span className="text-cyan-200 font-medium">SOL</span>
          <span className="font-bold text-white">{walletData.solBalance.toFixed(2)}</span>
        </div>
      </div>

      {/* ─── 3. Нижний левый угол: Подсказки управления ────────────────────── */}
      <div className="absolute bottom-4 left-4 p-3 bg-[#1b1126]/90 border-2 border-[#573d6b] rounded-xl text-white shadow-xl backdrop-blur-sm pointer-events-auto">
        <div className="flex flex-col gap-1.5 text-[11px] text-purple-200">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 bg-[#2d1b40] border border-[#6b4785] rounded text-[10px] font-mono font-bold text-white">W A S D</span>
            <span>Движение</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 bg-[#2d1b40] border border-[#6b4785] rounded text-[10px] font-mono font-bold text-white">E</span>
            <span>Взаимодействие</span>
          </div>
          <div className="flex items-center gap-2 cursor-pointer hover:text-white" onClick={onOpenInventory}>
            <span className="px-1.5 py-0.5 bg-[#2d1b40] border border-[#6b4785] rounded text-[10px] font-mono font-bold text-white">I</span>
            <span>Инвентарь</span>
          </div>
          <div className="flex items-center gap-2 cursor-pointer hover:text-white" onClick={onOpenMap}>
            <span className="px-1.5 py-0.5 bg-[#2d1b40] border border-[#6b4785] rounded text-[10px] font-mono font-bold text-white">M</span>
            <span>Карта</span>
          </div>
        </div>
      </div>

      {/* ─── 4. Нижний центр: Панель быстрого доступа (9 слотов Hotbar) ────── */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div className="flex items-center gap-1.5 p-2 bg-[#2d1a1d]/90 border-4 border-[#734226] rounded-2xl shadow-2xl backdrop-blur-sm">
          {hotbarItems.map((slot, idx) => {
            const isSelected = activeHotbarSlot === idx;
            return (
              <div
                key={slot.id}
                onClick={() => setActiveHotbarSlot(idx)}
                className={`relative w-11 h-11 flex items-center justify-center rounded-lg cursor-pointer transition-all ${
                  isSelected
                    ? "bg-[#543322] border-2 border-[#f5b041] shadow-[0_0_8px_#f5b041]"
                    : "bg-[#3e2316] border-2 border-[#543322] hover:bg-[#4b2a1a]"
                }`}
                title={slot.name}
              >
                {/* Номер слота */}
                <span className="absolute top-0.5 left-1 text-[9px] font-mono text-amber-200/50">
                  {idx + 1}
                </span>

                {/* Иконка предмета */}
                {slot.icon && (
                  <span className="text-xl filter drop-shadow">{slot.icon}</span>
                )}

                {/* Количество предметов */}
                {slot.count !== null && (
                  <span className="absolute bottom-0.5 right-1 text-[10px] font-mono font-bold text-amber-100">
                    {slot.count}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── 5. Нижний правый угол: Время, Сезон и Индикатор Прогресса ─────── */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 pointer-events-auto">
        <div className="p-3 bg-[#1b1126]/90 border-2 border-[#573d6b] rounded-xl text-white shadow-xl backdrop-blur-sm min-w-[140px]">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-amber-400 text-sm">☀️</span>
            <span className="text-xs font-semibold text-purple-100">День 5, Весна</span>
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-purple-300 text-sm">🕒</span>
            <span className="text-xs font-mono font-bold text-white">{gameTime}</span>
          </div>

          {/* Индикатор EXP / Bloom Energy */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs">🌸</span>
            <div className="flex-1 h-2 bg-[#2d1b40] rounded-full overflow-hidden border border-[#6b4785]">
              <div className="h-full bg-gradient-to-r from-purple-500 to-pink-400 w-3/4 rounded-full shadow-[0_0_6px_#c084fc]" />
            </div>
          </div>
        </div>
      </div>

      {/* ─── Всплывающие уведомления (Транзакции и действия) ────────────────── */}
      {walletData.txMessage && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#1d122b]/95 border-2 border-[#8e44ad] rounded-xl text-white text-xs font-semibold shadow-2xl flex items-center gap-2 animate-bounce pointer-events-auto">
          <span>
            {walletData.txState === "confirming" || walletData.txState === "signing"
              ? "⏳"
              : walletData.txState === "success"
              ? "✨"
              : "⚠️"}
          </span>
          <span>{walletData.txMessage}</span>
        </div>
      )}
    </div>
  );
};
