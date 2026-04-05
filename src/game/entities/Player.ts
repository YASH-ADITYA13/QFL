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
