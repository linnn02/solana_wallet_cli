import React, { useState } from "react";
import { PositionSettingsForm } from "./PositionSettingsForm";
import type { PositionSettings } from "../solana/useSolanaGarden";
import { Shield, PauseCircle, PlayCircle, RefreshCw, Award, Activity } from "lucide-react";

interface AdminPanelProps {
  positionSettings: PositionSettings;
  onPositionSettingsChange: (settings: PositionSettings) => void;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  primaryAdminAddress: string | null;
  secondaryAdminAddress: string | null;
  isPaused: boolean;
  totalFees: number;
  activePositions: number;
  onTogglePause: () => Promise<boolean>;
  onCollectFees: () => Promise<boolean>;
  onRebalanceCLMM: () => Promise<boolean>;
  onOpenPosition: () => Promise<boolean>;
  onClosePosition: () => Promise<boolean>;
  onSetSecondaryAdmin: (address: string) => Promise<boolean>;
  onConfigureBloomMinting: () => Promise<boolean>;
  onMintBloom: (amount: string) => Promise<boolean>;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  positionSettings,
  onPositionSettingsChange,
  isAdmin,
  isPrimaryAdmin,
  primaryAdminAddress,
  secondaryAdminAddress,
  isPaused,
  totalFees,
  activePositions,
  onTogglePause,
  onCollectFees,
  onRebalanceCLMM,
  onOpenPosition,
  onClosePosition,
  onSetSecondaryAdmin,
  onConfigureBloomMinting,
  onMintBloom,
}) => {
  const [loading, setLoading] = useState(false);
  const [secondaryAdminInput, setSecondaryAdminInput] = useState("GKrPvGKS6H4CXxjD53VKmgfzkGE4sJxpvMrQ7z8cNv8m");
  const [mintAmount, setMintAmount] = useState("100");

  const handleAction = async (action: () => void | Promise<unknown>) => {
    setLoading(true);
    try {
      await action();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#121f15] border border-amber-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none"></div>

      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-amber-300">Панель Управления Садом (Admin)</h3>
            <p className="text-xs text-gray-400">Управление Raydium CLMM позициями и статусом протокола</p>
          </div>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase ${isPaused ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"}`}>
          {isPaused ? "ПАУЗА (PAUSED)" : "РАБОТАЕТ (ACTIVE)"}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="bg-[#0b150d] border border-[#1d3b25] p-3 rounded-xl">
          <span className="text-[11px] text-gray-400">Собранные комиссии:</span>
          <div className="text-lg font-mono font-bold text-amber-400 mt-0.5">
            {totalFees.toLocaleString()} BLOOM
          </div>
        </div>
        <div className="bg-[#0b150d] border border-[#1d3b25] p-3 rounded-xl">
          <span className="text-[11px] text-gray-400">Активных Raydium позиций:</span>
          <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
            {activePositions} CLMM
          </div>
        </div>
        <div className="bg-[#0b150d] border border-[#1d3b25] p-3 rounded-xl">
          <span className="text-[11px] text-gray-400">Статус контракта:</span>
          <div className="text-sm font-semibold text-gray-200 mt-1 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-emerald-400" />
            Devnet
          </div>
        </div>
      </div>

      <div className="mb-4 rounded-xl border border-[#1d3b25] bg-[#0b150d] p-3 text-xs text-gray-300">
        <p className="font-semibold text-amber-200">Основной администратор</p>
        <p className="mt-1 break-all font-mono">{primaryAdminAddress ?? "Состояние Vault загружается"}</p>
        <p className="mt-3 font-semibold text-amber-200">Второй администратор</p>
        <p className="mt-1 break-all font-mono">{secondaryAdminAddress ?? "Не назначен"}</p>
        {isPrimaryAdmin && (
          <form
            className="mt-3 flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              void handleAction(async () => {
                await onSetSecondaryAdmin(secondaryAdminInput);
              });
            }}
          >
            <input
              aria-label="Адрес второго администратора"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-lg border border-[#31533a] bg-[#07100a] px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400"
              onChange={(event) => setSecondaryAdminInput(event.target.value)}
              placeholder="Публичный адрес Solana"
              value={secondaryAdminInput}
            />
            <button
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 disabled:opacity-40"
              disabled={loading || !secondaryAdminInput.trim()}
              type="submit"
            >
              Назначить адрес
            </button>
          </form>
        )}
        {isPrimaryAdmin && <p className="mt-2 text-gray-400">Подтвердите транзакцию основным кошельком. Он останется главным администратором.</p>}
      </div>

      <PositionSettingsForm value={positionSettings} onChange={onPositionSettingsChange} disabled={loading} />
      <section className="my-4 rounded-xl border border-fuchsia-500/30 bg-[#0b150d] p-4 text-sm text-gray-200">
        <h4 className="font-bold text-fuchsia-200">Выпуск тестовых BLOOM</h4>
        <p className="mt-1 text-xs text-gray-400">Основной администратор настраивает общий multisig. Затем любой из двух администраторов может выпустить токены на свой кошелёк.</p>
        {isPrimaryAdmin && (
          <button
            className="mt-3 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-2 text-xs font-bold text-fuchsia-100 disabled:opacity-40"
            disabled={loading}
            onClick={() => void handleAction(onConfigureBloomMinting)}
            type="button"
          >
            Включить выпуск для обоих администраторов
          </button>
        )}
        {isAdmin && (
          <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => {
            event.preventDefault();
            void handleAction(() => onMintBloom(mintAmount));
          }}>
            <input aria-label="Количество BLOOM для выпуска" className="min-w-0 flex-1 rounded-lg border border-fuchsia-500/30 bg-[#07100a] px-3 py-2 text-white" min="0.000001" onChange={(event) => setMintAmount(event.target.value)} step="0.000001" type="number" value={mintAmount} />
            <button className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-2 text-xs font-bold text-fuchsia-100 disabled:opacity-40" disabled={loading} type="submit">Выпустить на свой кошелёк</button>
          </form>
        )}
      </section>
      <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#1d3b25]">
        <button
          onClick={() => handleAction(onOpenPosition)}
          disabled={loading || activePositions > 0}
          className="flex-1 min-w-[140px] py-2 px-3 bg-emerald-950/60 text-emerald-200 border border-emerald-500/40 text-xs font-bold rounded-xl disabled:opacity-40"
        >
          Открыть позицию
        </button>
        <button
          onClick={() => handleAction(onClosePosition)}
          disabled={loading || activePositions === 0}
          className="flex-1 min-w-[140px] py-2 px-3 bg-rose-950/60 text-rose-200 border border-rose-500/40 text-xs font-bold rounded-xl disabled:opacity-40"
        >
          Закрыть позицию
        </button>
        <button
          onClick={() => handleAction(onTogglePause)}
          disabled={loading}
          className={`flex-1 min-w-[140px] py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition ${
            isPaused
              ? "bg-emerald-600 hover:bg-emerald-500 text-black"
              : "bg-red-950 hover:bg-red-900 text-red-200 border border-red-800"
          }`}
        >
          {isPaused ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
          {isPaused ? "Возобновить сад" : "Приостановить (Pause)"}
        </button>

        <button
          onClick={() => handleAction(onCollectFees)}
          disabled={loading}
          className="flex-1 min-w-[140px] py-2 px-3 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
        >
          <Award className="w-4 h-4" />
          Собрать комиссии CLMM
        </button>

        <button
          onClick={() => handleAction(onRebalanceCLMM)}
          disabled={loading}
          className="flex-1 min-w-[140px] py-2 px-3 bg-[#152e1d] hover:bg-[#1c3d27] text-emerald-300 border border-emerald-500/30 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
        >
          <RefreshCw className="w-4 h-4" />
          Ребалансировка пула
        </button>
      </div>
    </div>
  );
};
