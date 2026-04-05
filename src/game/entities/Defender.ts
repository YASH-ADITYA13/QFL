import { Player } from './Player';
import { Field } from './Field';

export class Defender extends Player {
  constructor(scene: Phaser.Scene, textureKey: string, yardLine: number, laneY: number) {
    super(scene, textureKey, yardLine, laneY);
  }

  rushQB(qbYard: number, qbY: number, duration: number): Promise<void> {
    return this.moveTo(qbYard, qbY, duration);
  }

  intercept(): Promise<void> {
    return new Promise((resolve) => {
      // Jump animation
      this.scene.tweens.add({
        targets: this.sprite,
        y: this.sprite.y - 30,
        scaleX: 1.3,
        scaleY: 1.3,
        duration: 200,
        yoyo: true,
        onComplete: () => resolve(),
      });
    });
  }

  tackle(): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        scaleX: 1.2,
        scaleY: 0.8,
        duration: 150,
        yoyo: true,
        onComplete: () => resolve(),
      });
    });
  }
}
