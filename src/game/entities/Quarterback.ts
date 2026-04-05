import Phaser from 'phaser';
import { Player } from './Player';

export class Quarterback extends Player {
  constructor(scene: Phaser.Scene, yardLine: number, laneY: number) {
    super(scene, 'qb', yardLine, laneY);
  }

  throwPulse(): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        scaleX: 1.3,
        scaleY: 0.8,
        duration: 150,
        yoyo: true,
        onComplete: () => resolve(),
      });
    });
  }

  sacked(): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        angle: 90,
        duration: 300,
        ease: 'Power2',
        onComplete: () => {
          this.scene.cameras.main.shake(200, 0.01);
          resolve();
        },
      });
    });
  }

  resetPose() {
    this.sprite.setAngle(0);
    this.sprite.setScale(1);
  }
}
