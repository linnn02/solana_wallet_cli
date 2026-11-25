import React, { useState } from "react";
import { PositionSettingsForm } from "../components/PositionSettingsForm";
import { WalletGardenState } from "../solana/useSolanaGarden";

interface SwapModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletData: WalletGardenState;
}

export const SwapModal: React.FC<SwapModalProps> = ({ isOpen, onClose, walletData }) => {
  const [amount, setAmount] = useState("10");
  const [direction, setDirection] = useState<"BLOOM" | "SOLBERRY">("BLOOM");
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans select-none">
      <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#251733] border-4 border-[#528aae] rounded-2xl p-6 text-white shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-[#213547] border border-[#64b5f6] rounded-lg text-cyan-200 hover:text-white hover:bg-[#2b445c] transition-colors"
          aria-label="Закрыть"
        >×</button>
        <div className="mb-4 pb-3 border-b border-[#314a61]">
          <h2 className="text-lg font-bold text-cyan-100">Обмен vault через Raydium</h2>
          <p className="text-xs text-cyan-300">Devnet · средства Vault · проскальзывание 1%</p>
        </div>
        <p className="mb-4 p-3 bg-[#142330] border border-[#2b4b66] rounded-xl text-sm text-cyan-100">
          BLOOM обменивается на SOLBERRY из пула ликвидности Raydium.
        </p>
        <div className="space-y-3 mb-5">
            <p className="text-xs text-cyan-300">В Vault: {walletData.tvl.toFixed(2)} BLOOM · доля: {walletData.sharesBalance.toFixed(2)} SHARES</p>
            <select aria-label="Направление обмена" value={direction} onChange={event => setDirection(event.target.value as "BLOOM" | "SOLBERRY")} className="w-full rounded-lg bg-[#142330] p-2 text-cyan-100"><option value="BLOOM">BLOOM → SOLBERRY</option><option value="SOLBERRY">SOLBERRY → BLOOM</option></select>
            <label className="block text-xs text-cyan-200">
              Сумма {direction}
              <input type="number" min="0" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 w-full rounded-lg border border-[#528aae] bg-[#142330] p-2 text-white" />
            </label>
            <p className="text-xs text-cyan-300">Минимальная сумма получения рассчитывается по текущей цене пула с допуском проскальзывания 1%.</p>
            <button onClick={() => void walletData.swapTokens(direction, Number(amount))} disabled={(Number(amount) || 0) <= 0 || walletData.txState === "signing" || walletData.txState === "confirming"} className="w-full rounded-lg border border-cyan-400 bg-[#203a4f] p-2 font-bold text-cyan-100 disabled:opacity-40">Обменять</button>
            <PositionSettingsForm value={walletData.positionSettings} onChange={walletData.setPositionSettings} disabled={walletData.txState === "signing" || walletData.txState === "confirming"} />
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => void walletData.openPosition()} disabled={walletData.hasActivePosition || walletData.txState === "signing" || walletData.txState === "confirming"} className="rounded-lg border border-emerald-500/60 p-2 text-xs text-emerald-200 disabled:opacity-40">Открыть позицию</button>
              <button onClick={() => void walletData.closePosition()} disabled={!walletData.hasActivePosition || walletData.txState === "signing" || walletData.txState === "confirming"} className="rounded-lg border border-amber-500/60 p-2 text-xs text-amber-200 disabled:opacity-40">Закрыть позицию</button>
              <button onClick={() => void walletData.collectFees()} disabled={!walletData.hasActivePosition || walletData.txState === "signing" || walletData.txState === "confirming"} className="rounded-lg border border-purple-400/60 p-2 text-xs text-purple-200 disabled:opacity-40">Собрать комиссии</button>
              <button onClick={() => void walletData.rebalancePosition()} disabled={!walletData.hasActivePosition || walletData.txState === "signing" || walletData.txState === "confirming"} className="rounded-lg border border-cyan-400/60 p-2 text-xs text-cyan-200 disabled:opacity-40">Ребалансировать</button>
            </div>
            {walletData.txMessage && <p className={`rounded-lg bg-black/20 p-2 text-xs ${walletData.txState === "error" ? "text-rose-300" : "text-white"}`} role="status">{walletData.txMessage}</p>}
        </div>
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
