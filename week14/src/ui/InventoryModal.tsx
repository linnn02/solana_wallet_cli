import React from "react";

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const inventoryItems = [
    { id: 1, name: "Медная мотыга", type: "Инструмент", icon: "⛏️", count: 1, desc: "Вскапывает почву для грядок" },
    { id: 2, name: "Лейка садовника", type: "Инструмент", icon: "🫖", count: 1, desc: "Поливает растения, ускоряя их рост" },
    { id: 3, name: "Семена Magic Bloom", type: "Семена", icon: "🌱", count: 12, desc: "Редкие фиолетовые цветы Solana" },
    { id: 4, name: "Урожай Magic Bloom", type: "Урожай", icon: "🌸", count: 8, desc: "Готов к стейкингу в Granary Vault" },
    { id: 5, name: "Ягоды Sol-Berry", type: "Урожай", icon: "🍒", count: 5, desc: "Сладкие питательные ягоды" },
    { id: 6, name: "Цветы Golden Bloom", type: "Урожай", icon: "🌼", count: 3, desc: "Светящиеся золотые бутоны" },
    { id: 7, name: "Семена Sol-Berry", type: "Семена", icon: "🌱", count: 6, desc: "Кустарник с красными плодами" },
    { id: 8, name: "Удобрение Devnet", type: "Расходник", icon: "🧪", count: 2, desc: "Ускоряет рост в 2 раза" },
  ];

  // Дополняем до 24 слотов (4 ряда x 6 колонок)
  const allSlots = Array.from({ length: 24 }).map((_, idx) => inventoryItems[idx] || null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans select-none">
      <div className="relative w-full max-w-lg bg-[#24171d] border-4 border-[#824424] rounded-2xl p-6 text-white shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-[#422212] border border-[#a1552e] rounded-lg text-amber-200 hover:text-white hover:bg-[#572e18] transition-colors"
        >
          ✕
        </button>

        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#522a16]">
          <div className="text-3xl p-2 bg-[#3b1f11] border border-[#854523] rounded-xl">🎒</div>
          <div>
            <h2 className="text-lg font-bold text-amber-100">Рюкзак садовника</h2>
            <p className="text-xs text-amber-300">Инвентарь, семена и инструменты (Клавиша [I])</p>
          </div>
        </div>

        {/* Сетка инвентаря 6x4 */}
        <div className="grid grid-cols-6 gap-2 mb-4 p-3 bg-[#170e12] border-2 border-[#542b16] rounded-xl">
          {allSlots.map((item, idx) => (
            <div
              key={idx}
              className={`relative h-14 flex items-center justify-center rounded-lg border-2 ${
                item
                  ? "bg-[#381c15] border-[#7d4128] hover:border-amber-400 cursor-pointer"
                  : "bg-[#241310] border-[#381c15]"
              }`}
              title={item ? `${item.name} (${item.type}) - ${item.desc}` : "Пустой слот"}
            >
              {item && (
                <>
                  <span className="text-2xl filter drop-shadow">{item.icon}</span>
                  {item.count > 1 && (
                    <span className="absolute bottom-1 right-1 text-[10px] font-mono font-bold text-amber-200">
                      {item.count}
                    </span>
                  )}
                </>
              )}
            </div>
          ))}
        </div>

        <div className="text-[11px] text-amber-300/80 bg-[#170e12] p-2.5 rounded-lg border border-[#452312]">
          💡 Выбирайте активный предмет клавишами <span className="text-amber-100 font-bold">[1-9]</span> на клавиатуре.
        </div>
      </div>
    </div>
  );
};
