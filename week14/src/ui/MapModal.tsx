import React from "react";

interface MapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MapModal: React.FC<MapModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans select-none">
      <div className="relative w-full max-w-lg bg-[#1c1829] border-4 border-[#6a5499] rounded-2xl p-6 text-white shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-[#2f2545] border border-[#836cb5] rounded-lg text-purple-200 hover:text-white hover:bg-[#3d3059] transition-colors"
        >
          ✕
        </button>

        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#3c2f57]">
          <div className="text-3xl p-2 bg-[#2c2242] border border-[#745ba6] rounded-xl">🗺️</div>
          <div>
            <h2 className="text-lg font-bold text-purple-100">Карта долины CryptoGarden</h2>
            <p className="text-xs text-purple-300">План усадьбы и ключевые локации (Клавиша [M])</p>
          </div>
        </div>

        {/* Схема локаций */}
        <div className="relative w-full h-64 bg-[#142619] border-2 border-[#3d6e49] rounded-xl overflow-hidden p-4 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="p-2 bg-[#311f42]/90 border border-purple-400 rounded-lg text-xs">
              🏡 Домик Садовода
            </div>
            <div className="flex gap-2">
              <div className="p-2 bg-[#422054]/90 border border-amber-400 rounded-lg text-xs">
                🏛️ Granary Vault
              </div>
              <div className="p-2 bg-[#1b3d52]/90 border border-cyan-400 rounded-lg text-xs">
                🔄 Лавка Swap
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center">
            <div className="p-3 bg-[#422617]/90 border-2 border-[#b5733c] rounded-xl text-center text-xs font-bold text-amber-200">
              🌱 Грядки с культурами BLOOM
            </div>
          </div>

          <div className="flex justify-between items-end">
            <div className="p-2 bg-[#173042]/90 border border-blue-400 rounded-lg text-xs">
              🌊 Водопад и Пруд с кои
            </div>
            <div className="p-2 bg-[#2d1b40]/90 border border-pink-400 rounded-lg text-xs">
              🌸 Сакура и фонари
            </div>
          </div>
        </div>

        <div className="mt-4 text-[11px] text-purple-300/80 bg-[#120e1a] p-2.5 rounded-lg border border-[#2e2342]">
          📍 Нажмите в любую точку карты левой кнопкой мыши (Click-to-Move), чтобы персонаж подошел туда автоматически.
        </div>
      </div>
    </div>
  );
};
