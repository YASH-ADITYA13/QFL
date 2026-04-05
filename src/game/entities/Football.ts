import Phaser from 'phaser';
import { Field } from './Field';

export class Football {
  public sprite: Phaser.GameObjects.Sprite;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, yardLine: number, laneY: number) {
    this.scene = scene;
    this.sprite = scene.add.sprite(
      Field.yardToPixel(yardLine),
      laneY,
      'football'
    );
    this.sprite.setOrigin(0.5);
    this.sprite.setDepth(5);
  }

  setPosition(yardLine: number, laneY: number) {
    this.sprite.setPosition(Field.yardToPixel(yardLine), laneY);
  }

  /** Parabolic arc from current position to target */
  throwTo(
    targetYard: number,
    targetY: number,
    duration: number,
    arcHeight: number = 60
  ): Promise<void> {
    const startX = this.sprite.x;
    const startY = this.sprite.y;
    const endX = Field.yardToPixel(targetYard);
    const endY = targetY;

    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: {},
        t: { from: 0, to: 1 },
        duration,
        ease: 'Linear',
        onUpdate: (_tween, _target, _key, current: number) => {
          const t = current as number;
          const x = Phaser.Math.Linear(startX, endX, t);
          const y = Phaser.Math.Linear(startY, endY, t) - arcHeight * Math.sin(Math.PI * t);
          this.sprite.setPosition(x, y);
          // Spin the football
          this.sprite.setAngle(t * 720);
          // Scale based on height (perspective)
          const scale = 1 + 0.3 * Math.sin(Math.PI * t);
          this.sprite.setScale(scale);
        },
        onComplete: () => {
          this.sprite.setAngle(0);
          this.sprite.setScale(1);
          resolve();
        },
      });
    });
  }

  /** Ball hits ground and bounces */
  incomplete(): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        y: this.sprite.y + 40,
        duration: 200,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          this.scene.tweens.add({
            targets: this.sprite,
            alpha: 0.3,
            duration: 300,
            onComplete: () => {
              this.sprite.setAlpha(1);
              resolve();
            },
          });
        },
      });
    });
  }

  hide() {
    this.sprite.setVisible(false);
  }

  show() {
    this.sprite.setVisible(true);
  }

  destroy() {
    this.sprite.destroy();
  }
}
