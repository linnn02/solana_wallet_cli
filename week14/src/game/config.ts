import Phaser from "phaser";
import { FarmScene } from "./scenes/FarmScene";

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "phaser-game-container",
  width: "100%",
  height: "100%",
  pixelArt: true,
  roundPixels: true,
  backgroundColor: "#345c33",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [FarmScene],
};
