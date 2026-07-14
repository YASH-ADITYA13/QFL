import Phaser from 'phaser';
import { Field } from './Field';

export class Player {
  public sprite: Phaser.GameObjects.Sprite;
  protected scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, textureKey: string, yardLine: number, laneY: number) {
    this.scene = scene;
    const x = Field.yardToPixel(yardLine);
    const y = laneY;
    this.sprite = scene.add.sprite(x, y, textureKey);
    this.sprite.setOrigin(0.5);
  }

  setPosition(yardLine: number, laneY: number) {
    this.sprite.setPosition(Field.yardToPixel(yardLine), laneY);
  }

  /**
   * Move the sprite by a per-frame velocity (pixels/second), integrated over dt (ms).
   * X is clamped to the field width; Y is clamped to a playable inset so the
   * carrier can't run off the top/bottom sidelines.
   */
  moveByVelocity(vx: number, vy: number, dtMs: number, yInset: number = 24) {
    const dt = dtMs / 1000;
    const nextX = this.sprite.x + vx * dt;
    const nextY = this.sprite.y + vy * dt;
    this.sprite.x = Phaser.Math.Clamp(nextX, 0, Field.fieldWidth);
    this.sprite.y = Phaser.Math.Clamp(nextY, yInset, Field.fieldHeight - yInset);
  }

  moveTo(yardLine: number, laneY: number, duration: number): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        x: Field.yardToPixel(yardLine),
        y: laneY,
        duration,
        ease: 'Power2',
        onComplete: () => resolve(),
      });
    });
  }

  destroy() {
    this.sprite.destroy();
  }
}
