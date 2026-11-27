import React, { useEffect, useRef } from "react";
import Phaser from "phaser";
import { gameConfig } from "./config";

interface PhaserGameProps {
  onGameReady?: (game: Phaser.Game) => void;
}

export const PhaserGame: React.FC<PhaserGameProps> = ({ onGameReady }) => {
  const gameRef = useRef<Phaser.Game | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const onGameReadyRef = useRef(onGameReady);
  onGameReadyRef.current = onGameReady;

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      ...gameConfig,
      parent: containerRef.current,
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    if (onGameReadyRef.current) {
      onGameReadyRef.current(game);
    }

    return () => {
      // Очистка только при реальном размонтировании всего приложения
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []); // Пустой массив зависимостей: Phaser создается строго 1 раз

  return (
    <div
      ref={containerRef}
      id="phaser-game-container"
      className="w-full h-full flex items-center justify-center overflow-hidden bg-[#181124]"
      style={{
        imageRendering: "pixelated",
      }}
    />
  );
};
