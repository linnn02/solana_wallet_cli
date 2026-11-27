import React, { useState } from "react";
import { WalletGardenState } from "../solana/useSolanaGarden";

interface SwapModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletData: WalletGardenState;
}

export const SwapModal: React.FC<SwapModalProps> = ({ isOpen, onClose, walletData }) => {
  const [fromType, setFromType] = useState<"SOL" | "BLOOM">("SOL");
  const [amount, setAmount] = useState<string>("0.5");

  if (!isOpen) return null;

  const numAmount = parseFloat(amount) || 0;
  const toType = fromType === "SOL" ? "BLOOM" : "SOL";
  const rate = 500; // 1 SOL = 500 BLOOM
  const estimatedReceive = fromType === "SOL" ? numAmount * rate : numAmount / rate;

  const handleSwap = async () => {
    if (numAmount <= 0) return;
    await walletData.swapTokens(fromType, numAmount);
  };

  const handleSwitch = () => {
    setFromType((prev) => (prev === "SOL" ? "BLOOM" : "SOL"));
    setAmount("100");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans select-none">
      <div className="relative w-full max-w-md bg-[#251733] border-4 border-[#528aae] rounded-2xl p-6 text-white shadow-2xl">
        {/* Кнопка закрытия */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-[#213547] border border-[#64b5f6] rounded-lg text-cyan-200 hover:text-white hover:bg-[#2b445c] transition-colors"
        >
          ✕
        </button>

        {/* Заголовок */}
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#314a61]">
          <div className="text-3xl p-2 bg-[#1b3447] border border-[#42a5f5] rounded-xl">🔄</div>
          <div>
            <h2 className="text-lg font-bold text-cyan-100">Торговая лавка Swap</h2>
            <p className="text-xs text-cyan-300">Мгновенный обмен SOL ↔ BLOOM</p>
          </div>
        </div>

        {/* Курс обмена */}
        <div className="mb-4 p-2.5 bg-[#142330] border border-[#2b4b66] rounded-xl flex items-center justify-between text-xs">
          <span className="text-cyan-400">Рыночный курс:</span>
          <span className="font-bold text-white">1 SOL = 500.00 BLOOM</span>
        </div>

        {/* Вы отдаете */}
        <div className="mb-3 p-3 bg-[#151d29] border border-[#2c3e50] rounded-xl">
          <div className="flex justify-between text-xs text-cyan-300 mb-1">
            <span>Вы отдаете:</span>
            <span>
              Баланс: {fromType === "SOL" ? walletData.solBalance.toFixed(2) : walletData.bloomBalance.toFixed(2)} {fromType}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="flex-1 bg-[#0f1722] border border-[#34495e] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-[#42a5f5]"
              placeholder="0.0"
            />
            <span className="px-3 py-1.5 bg-[#1b2b3d] border border-[#3e5f80] rounded-lg text-xs font-bold text-cyan-200">
              {fromType}
            </span>
          </div>
        </div>

        {/* Кнопка смены направления */}
        <div className="flex justify-center -my-1 mb-2">
          <button
            onClick={handleSwitch}
            className="p-1.5 bg-[#203a4f] border border-[#42a5f5] rounded-full text-xs text-cyan-200 hover:rotate-180 transition-transform"
            title="Поменять направление"
          >
            ⇅
          </button>
        </div>

        {/* Вы получаете */}
        <div className="mb-5 p-3 bg-[#151d29] border border-[#2c3e50] rounded-xl">
          <div className="flex justify-between text-xs text-cyan-300 mb-1">
            <span>Вы получаете (оценка):</span>
          </div>
          <div className="flex items-center justify-between bg-[#0f1722] border border-[#34495e] rounded-lg px-3 py-2 text-sm text-white">
            <span className="font-bold text-emerald-400">
              {estimatedReceive.toFixed(fromType === "SOL" ? 2 : 4)}
            </span>
            <span className="text-xs font-bold text-cyan-200">{toType}</span>
          </div>
        </div>

        {/* Кнопка действия */}
        <button
          onClick={handleSwap}
          disabled={walletData.txState === "signing" || walletData.txState === "confirming"}
          className="w-full py-3 bg-gradient-to-r from-[#2980b9] to-[#3498db] border-2 border-[#7fb3d5] rounded-xl font-bold text-sm text-white shadow-lg hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-50"
        >
          {walletData.txState === "signing" || walletData.txState === "confirming"
            ? "Обмен выполняется..."
            : "Обменять токены"}
        </button>
      </div>
    </div>
  );
};
