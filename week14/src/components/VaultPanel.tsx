import React, { useState } from "react";
import { ArrowDownRight, ArrowUpRight, ShieldCheck, Percent, HelpCircle } from "lucide-react";

interface VaultPanelProps {
  gardenTvl: number;
  totalShares: number;
  userTokens: number;
  userShares: number;
  onDeposit: (amount: number) => void;
  onWithdraw: (shares: number) => void;
  onWithdrawAll: () => void;
}

export const VaultPanel: React.FC<VaultPanelProps> = ({
  gardenTvl,
  totalShares,
  userTokens,
  userShares,
  onDeposit,
  onWithdraw,
  onWithdrawAll,
}) => {
  const [activeTab, setActiveTab] = useState<"deposit" | "withdraw">("deposit");
  const [depositAmount, setDepositAmount] = useState<string>("500");
  const [withdrawShares, setWithdrawShares] = useState<string>("250");

  const depositNum = parseFloat(depositAmount) || 0;
  const withdrawNum = parseFloat(withdrawShares) || 0;

  // 1% Garden maintenance fee
  const gardenFee = depositNum * 0.01;
  const netDeposit = Math.max(0, depositNum - gardenFee);
  const estimatedShares = totalShares === 0 ? netDeposit : (netDeposit * totalShares) / (gardenTvl || 1);

  // Withdraw calculation
  const estimatedReturnedTokens = totalShares === 0 ? 0 : (withdrawNum * gardenTvl) / (totalShares || 1);

  return (
    <div className="bg-[#102316] border border-[#1f442d] rounded-2xl p-6 shadow-xl shadow-black/40">
      <div className="flex bg-[#0a150e] p-1 rounded-xl mb-6 border border-[#183621]">
        <button
          onClick={() => setActiveTab("deposit")}
          className={`flex-1 py-2 text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition ${
            activeTab === "deposit"
              ? "bg-emerald-500 text-black shadow-md"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          <ArrowDownRight className="w-4 h-4" />
          Депозит урожая (Deposit)
        </button>
        <button
          onClick={() => setActiveTab("withdraw")}
          className={`flex-1 py-2 text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition ${
            activeTab === "withdraw"
              ? "bg-amber-500 text-black shadow-md"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          <ArrowUpRight className="w-4 h-4" />
          Вывод долей (Withdraw)
        </button>
      </div>

      {activeTab === "deposit" ? (
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs text-gray-400 mb-1.5">
              <span>Сумма взноса ($BLOOM):</span>
              <span>Доступно: {userTokens.toLocaleString()} BLOOM</span>
            </div>
            <div className="relative">
              <input
                type="number"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder="Минимум 100"
                className="w-full bg-[#0a150e] border border-[#1b3825] focus:border-emerald-500 rounded-xl px-4 py-3 text-lg font-mono text-white focus:outline-none"
              />
              <button
                onClick={() => setDepositAmount(userTokens.toString())}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs bg-emerald-950 text-emerald-400 hover:bg-emerald-900 border border-emerald-800 px-2.5 py-1 rounded-md font-semibold"
              >
                МАКС
              </button>
            </div>
          </div>

          <div className="bg-[#0b170e] border border-[#1b3825] rounded-xl p-3.5 space-y-2 text-xs">
            <div className="flex justify-between text-gray-400">
              <span className="flex items-center gap-1"><Percent className="w-3.5 h-3.5 text-amber-400" /> Комиссия сада (1%):</span>
              <span className="font-mono text-amber-400">-{gardenFee.toFixed(2)} BLOOM</span>
            </div>
            <div className="flex justify-between text-gray-400">
              <span>Чистый депозит:</span>
              <span className="font-mono text-gray-200">{netDeposit.toFixed(2)} BLOOM</span>
            </div>
            <div className="flex justify-between text-gray-300 font-semibold pt-1 border-t border-[#1b3825]">
              <span>Ожидаемые share-токены:</span>
              <span className="font-mono text-emerald-400">~{estimatedShares.toFixed(2)} Shares</span>
            </div>
          </div>

          <button
            onClick={() => onDeposit(depositNum)}
            disabled={depositNum < 100}
            className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 disabled:opacity-50 text-black font-bold text-base rounded-xl shadow-lg transition active:scale-[0.99]"
          >
            Внести урожай в хранилище
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-xs text-gray-400 mb-1.5">
              <span>Доли к выводу (Shares):</span>
              <span>Баланс: {userShares.toLocaleString()} Shares</span>
            </div>
            <div className="relative">
              <input
                type="number"
                value={withdrawShares}
                onChange={(e) => setWithdrawShares(e.target.value)}
                placeholder="Количество shares"
                className="w-full bg-[#0a150e] border border-[#1b3825] focus:border-amber-500 rounded-xl px-4 py-3 text-lg font-mono text-white focus:outline-none"
              />
              <button
                onClick={() => setWithdrawShares(userShares.toString())}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs bg-amber-950 text-amber-400 hover:bg-amber-900 border border-amber-800 px-2.5 py-1 rounded-md font-semibold"
              >
                МАКС
              </button>
            </div>
          </div>

          <div className="bg-[#0b170e] border border-[#1b3825] rounded-xl p-3.5 space-y-2 text-xs">
            <div className="flex justify-between text-gray-400">
              <span>Сжигаемые доли:</span>
              <span className="font-mono text-red-400">-{withdrawNum.toFixed(2)} Shares</span>
            </div>
            <div className="flex justify-between text-gray-300 font-semibold pt-1 border-t border-[#1b3825]">
              <span>Возврат токенов урожая:</span>
              <span className="font-mono text-amber-400">~{estimatedReturnedTokens.toFixed(2)} BLOOM</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onWithdraw(withdrawNum)}
              disabled={withdrawNum <= 0 || withdrawNum > userShares}
              className="py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-bold text-sm rounded-xl shadow transition"
            >
              Вывести часть
            </button>
            <button
              onClick={onWithdrawAll}
              disabled={userShares <= 0}
              className="py-3 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow transition"
            >
              Вывести ВСЁ (100%)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
