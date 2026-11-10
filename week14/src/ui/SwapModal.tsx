import React from "react";
import { WalletGardenState } from "../solana/useSolanaGarden";

interface SwapModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletData: WalletGardenState;
}

export const SwapModal: React.FC<SwapModalProps> = ({ isOpen, onClose, walletData }) => {
  if (!isOpen) return null;

  const message = !walletData.connected
    ? "Подключите кошелёк администратора в сети Devnet."
    : !walletData.isConfigured
    ? "Сначала настройте и разверните vault и Raydium CLMM pool в Devnet."
    : !walletData.isAdmin
    ? "Менять токены через пул может только администратор vault."
    : "Для обмена нужны проверенные адреса CLMM pool и все его PDA аккаунты.";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans select-none">
      <div className="relative w-full max-w-md bg-[#251733] border-4 border-[#528aae] rounded-2xl p-6 text-white shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-[#213547] border border-[#64b5f6] rounded-lg text-cyan-200 hover:text-white hover:bg-[#2b445c] transition-colors"
          aria-label="Закрыть"
        >×</button>
        <div className="mb-4 pb-3 border-b border-[#314a61]">
          <h2 className="text-lg font-bold text-cyan-100">Обмен vault через Raydium</h2>
          <p className="text-xs text-cyan-300">Devnet · только администратор · slippage limit обязателен</p>
        </div>
        <p className="mb-4 p-3 bg-[#142330] border border-[#2b4b66] rounded-xl text-sm text-cyan-100">
          Этот экран не меняет личные SOL и BLOOM. По методичке программа vault обменивает свои токены через CLMM pool.
        </p>
        <p className="mb-5 text-xs text-cyan-300">{message}</p>
        <button
          onClick={onClose}
          className="w-full py-3 bg-[#203a4f] border border-[#42a5f5] rounded-xl font-bold text-sm text-cyan-100"
        >
          Закрыть
        </button>
      </div>
    </div>
  );
};
