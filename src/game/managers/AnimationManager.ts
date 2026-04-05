import Phaser from 'phaser';
import { Quarterback } from '../entities/Quarterback';
import { Receiver } from '../entities/Receiver';
import { Defender } from '../entities/Defender';
import { Football } from '../entities/Football';
import { Field } from '../entities/Field';
import { PlayType, PLAY_YARDS } from '../quiz/types';

export class AnimationManager {
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  async animateCorrect(
    play: PlayType,
    qb: Quarterback,
    receivers: Receiver[],
    ball: Football,
    fieldPos: number
  ): Promise<void> {
    const yards = PLAY_YARDS[play];
    const targetYard = Math.min(fieldPos + yards, 100);
    const wr = receivers[0];
    const centerY = Field.fieldHeight / 2;

    switch (play) {
      case PlayType.SHORT_PASS: {
        // QB throw → ball arcs to WR → WR catches → WR runs
        await qb.throwPulse();
        ball.show();
        const wrTargetY = centerY - 40;
        wr.runRoute(fieldPos + 8, wrTargetY, 400);
        await ball.throwTo(fieldPos + 8, wrTargetY, 500, 40);
        ball.hide();
        await wr.catchBall();
        await wr.runAfterCatch(targetYard, 400);
        break;
      }
      case PlayType.DEEP_PASS: {
        await qb.throwPulse();
        ball.show();
        const wrTargetY = centerY + 50;
        wr.runRoute(fieldPos + 20, wrTargetY, 600);
        await ball.throwTo(fieldPos + 20, wrTargetY, 700, 80);
        ball.hide();
        await wr.catchBall();
        await wr.runAfterCatch(targetYard, 300);
        break;
      }
      case PlayType.HAIL_MARY: {
        await qb.throwPulse();
        ball.show();
        const wrTargetY = centerY;
        wr.runRoute(Math.min(fieldPos + 45, 100), wrTargetY, 800);
        await ball.throwTo(Math.min(fieldPos + 45, 100), wrTargetY, 900, 120);
        ball.hide();
        await wr.catchBall();
        if (targetYard >= 100) {
          await wr.runAfterCatch(100, 300);
          await this.touchdownCelebration();
        } else {
          await wr.runAfterCatch(targetYard, 300);
        }
        break;
      }
      case PlayType.QB_RUN: {
        ball.hide();
        // QB tucks and runs
        await qb.moveTo(fieldPos + 3, centerY + 20, 200);
        await qb.moveTo(fieldPos + 7, centerY - 10, 200); // juke
        await qb.moveTo(targetYard, centerY, 300);
        break;
      }
    }

    // Touchdown check
    if (targetYard >= 100 && play !== PlayType.HAIL_MARY) {
      await this.touchdownCelebration();
    }
  }

  async animateWrong(
    play: PlayType,
    qb: Quarterback,
    defenders: Defender[],
    ball: Football,
    fieldPos: number
  ): Promise<void> {
    const def = defenders[0];
    const centerY = Field.fieldHeight / 2;

    const isRisky = play === PlayType.DEEP_PASS || play === PlayType.HAIL_MARY;

    if (play === PlayType.QB_RUN) {
      // Sacked
      await def.rushQB(fieldPos, centerY, 400);
      await def.tackle();
      await qb.sacked();
      this.scene.cameras.main.shake(200, 0.01);
    } else if (isRisky && Math.random() > 0.5) {
      // Interception
      await qb.throwPulse();
      ball.show();
      const defY = centerY - 30;
      await ball.throwTo(fieldPos + 15, defY, 500, 50);
      await def.intercept();
      ball.hide();
      // Signal interception
      this.showText('INTERCEPTED!', 0xff4444);
    } else {
      // Incomplete pass
      await qb.throwPulse();
      ball.show();
      await ball.throwTo(fieldPos + 12, centerY + 20, 500, 40);
      await ball.incomplete();
      ball.hide();
      this.showText('INCOMPLETE', 0xffaa00);
    }
  }

  async touchdownCelebration(): Promise<void> {
    this.showText('TOUCHDOWN!', 0xffdd00, 64);

    // Confetti particles
    const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff];
    for (let i = 0; i < 30; i++) {
      const x = Phaser.Math.Between(
        this.scene.cameras.main.scrollX + 100,
        this.scene.cameras.main.scrollX + this.scene.cameras.main.width - 100
      );
      const color = Phaser.Utils.Array.GetRandom(colors);
      const particle = this.scene.add.rectangle(x, -10, 6, 6, color);
      particle.setDepth(100);
      this.scene.tweens.add({
        targets: particle,
        y: Phaser.Math.Between(50, Field.fieldHeight - 50),
        x: x + Phaser.Math.Between(-60, 60),
        angle: Phaser.Math.Between(0, 360),
        duration: Phaser.Math.Between(800, 1500),
        ease: 'Bounce.easeOut',
        onComplete: () => particle.destroy(),
      });
    }

    await new Promise<void>((r) => this.scene.time.delayedCall(1500, r));
  }

  private showText(text: string, color: number, size: number = 32) {
    const cam = this.scene.cameras.main;
    const t = this.scene.add.text(
      cam.scrollX + cam.width / 2,
      cam.scrollY + cam.height / 2,
      text,
      {
        fontSize: `${size}px`,
        fontFamily: 'monospace',
        color: `#${color.toString(16).padStart(6, '0')}`,
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4,
      }
    );
    t.setOrigin(0.5);
    t.setDepth(200);
    t.setScrollFactor(0);

    this.scene.tweens.add({
      targets: t,
      scaleX: 1.3,
      scaleY: 1.3,
      alpha: 0,
      duration: 1200,
      ease: 'Power2',
      onComplete: () => t.destroy(),
    });
  }
}
