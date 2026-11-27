import React, { useState } from "react";
import { Sprout, Droplets, Sun, Sparkles, TrendingUp } from "lucide-react";

interface Plot {
  id: number;
  plantName: string;
  stage: number; // 1 to 4
  water: number; // 0 to 100
  sun: number; // 0 to 100
  bloomReady: boolean;
}

export const GardenScene: React.FC<{
  userShares: number;
  onHarvest: () => void;
}> = ({ userShares, onHarvest }) => {
  const [plots, setPlots] = useState<Plot[]>([
    { id: 1, plantName: "Соланум Золотистый", stage: 4, water: 80, sun: 95, bloomReady: true },
    { id: 2, plantName: "Крипто-Орхидея", stage: 3, water: 65, sun: 70, bloomReady: false },
    { id: 3, plantName: "Raydium Лилия", stage: 2, water: 90, sun: 85, bloomReady: false },
    { id: 4, plantName: "Блум Росток", stage: 1, water: 50, sun: 60, bloomReady: false },
  ]);

  const waterPlot = (id: number) => {
    setPlots((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, water: Math.min(100, p.water + 20) } : p
      )
    );
  };

  const stageIcons = ["🌱", "🌿", "🪴", "🌸"];

  return (
    <div className="bg-[#102316] border border-[#1f442d] rounded-2xl p-6 shadow-xl shadow-black/40">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-emerald-400 flex items-center gap-2">
            <Sprout className="w-6 h-6 text-emerald-400" />
            Ваш Садовый Участок
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Количество грядок зависит от уровня карточки садовода • Доли в пуле: <span className="text-amber-400 font-semibold">{userShares.toLocaleString()} Shares</span>
          </p>
        </div>
        <button
          onClick={onHarvest}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-bold text-sm rounded-xl shadow-lg transition active:scale-95"
        >
          <Sparkles className="w-4 h-4" />
          Собрать Урожай
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {plots.map((plot) => (
          <div
            key={plot.id}
            className="bg-[#0b170e] border border-[#1b3825] hover:border-emerald-500/50 rounded-xl p-4 transition-all duration-200 relative group flex flex-col justify-between"
          >
            {plot.bloomReady && (
              <span className="absolute -top-2 -right-2 bg-gradient-to-r from-amber-400 to-yellow-500 text-black text-[10px] font-black uppercase px-2 py-0.5 rounded-full shadow">
                Готово к сбору!
              </span>
            )}

            <div className="text-center py-6">
              <div className="text-5xl select-none transition-transform duration-300 group-hover:scale-110 drop-shadow-[0_0_15px_rgba(46,204,113,0.3)]">
                {stageIcons[plot.stage - 1]}
              </div>
              <h4 className="text-sm font-semibold text-gray-200 mt-3">{plot.plantName}</h4>
              <p className="text-[11px] text-emerald-400/80 mt-0.5">Стадия {plot.stage} из 4</p>
            </div>

            <div className="space-y-2 mt-2 pt-2 border-t border-[#1b3825]">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1"><Droplets className="w-3.5 h-3.5 text-blue-400" /> Влага:</span>
                <span className="font-mono text-gray-300">{plot.water}%</span>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
                <div className="bg-blue-400 h-full rounded-full transition-all" style={{ width: `${plot.water}%` }}></div>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1"><Sun className="w-3.5 h-3.5 text-amber-400" /> Солнце:</span>
                <span className="font-mono text-gray-300">{plot.sun}%</span>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
                <div className="bg-amber-400 h-full rounded-full transition-all" style={{ width: `${plot.sun}%` }}></div>
              </div>

              <button
                onClick={() => waterPlot(plot.id)}
                className="w-full mt-2 py-1.5 bg-[#152e1c] hover:bg-emerald-600/30 text-emerald-300 text-xs font-semibold rounded-lg border border-emerald-500/20 transition flex items-center justify-center gap-1.5"
              >
                <Droplets className="w-3.5 h-3.5 text-blue-400" />
                Полить грядку
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
