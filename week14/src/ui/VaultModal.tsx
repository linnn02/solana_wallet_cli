import React, { useState } from "react";
import { WalletGardenState } from "../solana/useSolanaGarden";
import { questManager } from "../game/systems/QuestManager";

interface VaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletData: WalletGardenState;
}

export const VaultModal: React.FC<VaultModalProps> = ({ isOpen, onClose, walletData }) => {
  const [tab, setTab] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState<string>("100");

  if (!isOpen) return null;

  const numAmount = Number(amount) || 0;

  const handleDeposit = async () => {
    if (numAmount <= 0) return;
    const ok = await walletData.depositBloom(amount);
    if (ok) {
      questManager.recordVaultDeposit();
    }
  };

  const handleWithdraw = async () => {
    if (numAmount <= 0) return;
    await walletData.withdrawShares(amount);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans select-none">
      <div className="relative w-full max-w-md bg-[#251733] border-4 border-[#7b4d99] rounded-2xl p-6 text-white shadow-2xl">
        {/* Кнопка закрытия */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-[#3b2054] border border-[#9b63c2] rounded-lg text-purple-200 hover:text-white hover:bg-[#4d296e] transition-colors"
        >
          ✕
        </button>

        {/* Заголовок */}
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#4d2f69]">
          <div className="text-3xl p-2 bg-[#361e4f] border border-[#8e4cb8] rounded-xl">🏛️</div>
          <div>
            <h2 className="text-lg font-bold text-purple-100">Granary Vault</h2>
            <p className="text-sm text-purple-300">Хранилище семян и стейкинг токенов BLOOM</p>
          </div>
        </div>

        {/* Статистика хранилища */}
        <div className="grid grid-cols-2 gap-3 mb-5 p-3 bg-[#1c1126] border border-[#523370] rounded-xl text-sm">
          <div>
            <span className="text-purple-400 block text-[11px]">Общий TVL Vault:</span>
            <span className="font-bold text-amber-300 text-sm">{walletData.tvl.toLocaleString()} BLOOM</span>
          </div>
          <div>
            <span className="text-purple-400 block text-[11px]">Ваша доля (Shares):</span>
            <span className="font-bold text-emerald-300 text-sm">{walletData.sharesBalance.toFixed(2)} SHARES</span>
          </div>
        </div>

        {/* Переключатель вкладок */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setTab("deposit")}
            className={`flex-1 py-2 text-sm font-bold rounded-lg border-2 transition-all ${
              tab === "deposit"
                ? "bg-[#6c3483] border-[#a569bd] text-white shadow-[0_0_10px_#a569bd]"
                : "bg-[#2d1b3e] border-[#4a2d66] text-purple-300 hover:bg-[#38224d]"
            }`}
          >
            Внести BLOOM
          </button>
          <button
            onClick={() => setTab("withdraw")}
            className={`flex-1 py-2 text-sm font-bold rounded-lg border-2 transition-all ${
              tab === "withdraw"
                ? "bg-[#6c3483] border-[#a569bd] text-white shadow-[0_0_10px_#a569bd]"
                : "bg-[#2d1b3e] border-[#4a2d66] text-purple-300 hover:bg-[#38224d]"
            }`}
          >
            Забрать SHARES
          </button>
        </div>

        {/* Поле ввода суммы */}
        <div className="mb-4">
          <div className="flex justify-between text-sm text-purple-300 mb-1">
            <span>Сумма:</span>
            <span>
              Доступно:{" "}
              {tab === "deposit"
                ? `${walletData.bloomBalance.toFixed(2)} BLOOM`
                : `${walletData.sharesBalance.toFixed(2)} SHARES`}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="flex-1 bg-[#1a0f24] border-2 border-[#5d3b7d] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#a569bd]"
              placeholder="0.0"
            />
            <button
              onClick={() =>
                setAmount(
                  tab === "deposit"
                    ? walletData.bloomBalance.toString()
                    : walletData.sharesBalance.toString()
                )
              }
              className="px-3 py-2 bg-[#3d2357] border border-[#7f4ca6] rounded-xl text-sm font-bold text-purple-200 hover:bg-[#522e75]"
            >
              MAX
            </button>
          </div>
        </div>

        {/* Описание операции */}
        <div className="mb-5 p-2.5 bg-[#170c21] rounded-xl border border-[#3b1f52] text-[11px] text-purple-300">
          {walletData.demoMode
            ? "ДЕМО РЕЖИМ: балансы и операции симулируются локально. Ничего не отправляется в Solana Devnet."
            : !walletData.connected
            ? "Подключите Phantom или Solflare в сети Devnet."
            : walletData.canInitialize
            ? "Vault ещё не создан. Подключённый кошелёк станет администратором и сможет инициализировать PDA в Devnet."
            : !walletData.isConfigured
            ? walletData.setupMessage ?? "Vault ещё не настроен в Devnet."
            : walletData.hasActivePosition
            ? "Средства размещены в CLMM. Администратор должен закрыть позицию перед выводом."
            : walletData.paused
            ? "Vault приостановлен администратором."
            : "Баланс и доли читаются из SPL token accounts и аккаунта vault в Devnet."}
        </div>

        {walletData.canInitialize && (
          <button
            onClick={walletData.initializeVault}
            disabled={walletData.txState === "signing" || walletData.txState === "confirming"}
            className="w-full mb-3 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-bold rounded-xl"
          >
            Инициализировать vault в Devnet
          </button>
        )}

        {/* Кнопка действия */}
        <button
          onClick={tab === "deposit" ? handleDeposit : handleWithdraw}
          disabled={!walletData.connected || !walletData.isConfigured || walletData.paused || (tab === "withdraw" && walletData.hasActivePosition) || walletData.txState === "signing" || walletData.txState === "confirming"}
          className="w-full py-3 bg-gradient-to-r from-[#8e44ad] to-[#9b59b6] border-2 border-[#bb8fce] rounded-xl font-bold text-sm text-white shadow-lg hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-50"
        >
          {walletData.txState === "signing"
            ? "Ожидание подписи..."
            : walletData.txState === "confirming"
            ? "Подтверждение в блокчейне..."
            : tab === "deposit"
            ? "Подтвердить депозит"
            : "Забрать токены"}
        </button>

        {/* Дополнительный запрос тестового SOL или локальная демо-симуляция */}
        <div className="mt-3 pt-3 border-t border-[#44275c] flex justify-between items-center text-[11px] text-purple-300">
          <span>Нужны SOL для комиссий?</span>
          <button
            onClick={walletData.requestAirdrop}
            className="text-amber-400 hover:underline font-semibold"
          >
            {walletData.demoMode ? "+ Демо: добавить 1 SOL" : "+ Запросить 1 SOL (Devnet)"}
          </button>
        </div>
      </div>
    </div>
  );
};
