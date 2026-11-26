import React, { useMemo, useState, useEffect, useCallback } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletAdapterNetwork } from "@solana/wallet-adapter-base";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl } from "@solana/web3.js";
import Phaser from "phaser";

import { PhaserGame } from "./game/PhaserGame";
import { HudOverlay } from "./ui/HudOverlay";
import { VaultModal } from "./ui/VaultModal";
import { SwapModal } from "./ui/SwapModal";
import { InventoryModal } from "./ui/InventoryModal";
import { MapModal } from "./ui/MapModal";
import { AdminPanel } from "./components/AdminPanel";
import { useSolanaGarden } from "./solana/useSolanaGarden";

function GardenGameApp() {
  const walletData = useSolanaGarden();

  const [gameInstance, setGameInstance] = useState<Phaser.Game | null>(null);
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [isSwapOpen, setIsSwapOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [activeHotbarSlot, setActiveHotbarSlot] = useState(2); // по умолчанию семена

  useEffect(() => {
    gameInstance?.events.emit("hotbar-slot-changed", activeHotbarSlot);
  }, [activeHotbarSlot, gameInstance]);

  const walletDataRef = React.useRef(walletData);
  walletDataRef.current = walletData;

  // Слушатель событий игрового мира Phaser
  const handleGameReady = useCallback((game: Phaser.Game) => {
    setGameInstance(game);

    game.events.on("open-vault", () => setIsVaultOpen(true));
    game.events.on("open-swap", () => setIsSwapOpen(true));
    game.events.on("toggle-inventory", () => setIsInventoryOpen((prev) => !prev));
    game.events.on("toggle-map", () => setIsMapOpen((prev) => !prev));

    game.events.on("harvest-success", (data: { cropType: number; amount: number }) => {
      walletDataRef.current.addHarvestedBloom(data.amount);
    });
  }, []);

  // Закрытие всех модальных окон по кнопке Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsVaultOpen(false);
        setIsSwapOpen(false);
        setIsInventoryOpen(false);
        setIsMapOpen(false);
        setIsAdminOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#2b4c2a]">
      {/* 1. Полноэкранный 2D Pixel-Art игровой движок Phaser */}
      <PhaserGame onGameReady={handleGameReady} />

      {/* 2. Игровой HUD оверлей (Stardew Valley / RPG стиль) */}
      <HudOverlay
        walletData={walletData}
        onOpenVault={() => setIsVaultOpen(true)}
        onOpenSwap={() => setIsSwapOpen(true)}
        onOpenInventory={() => setIsInventoryOpen(true)}
        onOpenMap={() => setIsMapOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
        activeHotbarSlot={activeHotbarSlot}
        setActiveHotbarSlot={setActiveHotbarSlot}
      />

      {/* 3. Игровые окна и модальные меню */}
      <VaultModal
        isOpen={isVaultOpen}
        onClose={() => setIsVaultOpen(false)}
        walletData={walletData}
      />

      <SwapModal
        isOpen={isSwapOpen}
        onClose={() => setIsSwapOpen(false)}
        walletData={walletData}
      />

      <InventoryModal
        isOpen={isInventoryOpen}
        onClose={() => setIsInventoryOpen(false)}
      />

      <MapModal
        isOpen={isMapOpen}
        onClose={() => setIsMapOpen(false)}
      />

      {isAdminOpen && walletData.isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl">
            <button onClick={() => setIsAdminOpen(false)} className="mb-2 rounded-lg border border-amber-400/50 bg-[#241a16] px-4 py-2 text-sm font-bold text-amber-200">Закрыть управление</button>
            <AdminPanel
              positionSettings={walletData.positionSettings}
              onPositionSettingsChange={walletData.setPositionSettings}
              isAdmin={walletData.isAdmin}
              isPrimaryAdmin={walletData.isPrimaryAdmin}
              primaryAdminAddress={walletData.primaryAdminAddress}
              secondaryAdminAddress={walletData.secondaryAdminAddress}
              isPaused={walletData.paused}
              totalFees={walletData.totalFeesHarvested}
              activePositions={walletData.hasActivePosition ? 1 : 0}
              onTogglePause={() => walletData.setVaultPaused(!walletData.paused)}
              onCollectFees={() => walletData.collectFees()}
              onRebalanceCLMM={() => walletData.rebalancePosition()}
              onOpenPosition={() => walletData.openPosition()}
              onClosePosition={() => walletData.closePosition()}
              onSetSecondaryAdmin={walletData.setSecondaryAdmin}
              onConfigureBloomMinting={walletData.configureBloomMinting}
              onMintBloom={walletData.mintBloom}
            />
            {walletData.txMessage && <p role="status" className="mt-2 rounded-xl bg-[#161616] p-3 text-sm text-white">{walletData.txMessage}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const network = WalletAdapterNetwork.Devnet;
  const endpoint = useMemo(() => clusterApiUrl(network), [network]);
  const wallets = useMemo(() => [], []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <GardenGameApp />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
