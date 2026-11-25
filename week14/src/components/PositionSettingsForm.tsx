import React from "react";
import type { PositionSettings } from "../solana/useSolanaGarden";

export function PositionSettingsForm({ value, onChange, disabled = false }: {
  value: PositionSettings;
  onChange: (settings: PositionSettings) => void;
  disabled?: boolean;
}) {
  const fields: Array<[keyof PositionSettings, string]> = [
    ["tickLower", "Нижняя граница (тик)"], ["tickUpper", "Верхняя граница (тик)"],
    ["maxBloom", "Максимум BLOOM"], ["maxSolberry", "Максимум SOLBERRY"],
  ];
  return <fieldset disabled={disabled} className="mb-4 rounded-xl border border-cyan-500/30 p-3 text-xs text-cyan-100">
    <legend className="px-1 font-semibold">Параметры новой позиции</legend>
    <div className="grid grid-cols-2 gap-3">
      {fields.map(([key, label]) => <label key={key} className="block">{label}
        <input type="number" step={key.startsWith("tick") ? "1" : "0.000001"} min={key.startsWith("max") ? "0" : undefined}
          value={value[key]} onChange={event => onChange({ ...value, [key]: event.target.value })}
          className="mt-1 w-full rounded-lg border border-cyan-500/30 bg-[#142330] p-2 text-white disabled:opacity-50" />
      </label>)}
    </div>
    <p className="mt-2 text-cyan-200/80">Тики задают ценовые границы пула и должны совпадать с его шагом. Максимумы ограничивают расход токенов Vault. Проскальзывание — 1%.</p>
    <p className="mt-1 text-cyan-200/80">Ребалансировка закрывает текущую позицию и открывает новую с этими параметрами: понадобятся две подписи.</p>
  </fieldset>;
}
