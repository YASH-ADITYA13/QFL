import { Player } from './Player';

export class Receiver extends Player {
  constructor(scene: Phaser.Scene, textureKey: string, yardLine: number, laneY: number) {
    super(scene, textureKey, yardLine, laneY);
  }

  runRoute(targetYard: number, targetY: number, duration: number): Promise<void> {
    return this.moveTo(targetYard, targetY, duration);
  }

  catchBall(): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        scaleX: 1.2,
        scaleY: 1.2,
        duration: 150,
        yoyo: true,
        onComplete: () => resolve(),
      });
    });
  }

  runAfterCatch(targetYard: number, duration: number): Promise<void> {
    return this.moveTo(targetYard, this.sprite.y, duration);
  }
}
