import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';

export class GameManager {
  private game: Phaser.Game | null = null;

  init(parentId: string) {
    if (this.game) return;

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: parentId,
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      pixelArt: true,
      roundPixels: true,
      backgroundColor: '#2d8a4e',
      scene: [BootScene, GameScene],
    });
  }

  destroy() {
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
    }
  }

  getScene(): Phaser.Scene | undefined {
    return this.game?.scene.getScene('GameScene');
  }
}
