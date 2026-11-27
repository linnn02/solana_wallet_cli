import Phaser from "phaser";
import { FarmScene } from "./scenes/FarmScene";

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "phaser-game-container",
  width: 1024,
  height: 680,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: "#1f3820",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [FarmScene],
};
