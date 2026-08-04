import Phaser from 'phaser';
import { Quarterback } from '../entities/Quarterback';
import { Receiver } from '../entities/Receiver';
import { Defender } from '../entities/Defender';
import { Football } from '../entities/Football';
import { Player } from '../entities/Player';
import { Field } from '../entities/Field';
import { PlayType } from '../quiz/types';

export interface CatchResult {
  /** The player who now has the ball and will be controlled during the run. */
  carrier: Player;
  /** The yard line where the ball was caught / handed off (run starts here). */
  catchYard: number;
}

export class AnimationManager {
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /**
   * Play the pre-run choreography (throw + catch, or hand-off for a QB run)
   * and hand the ball to a carrier. The interactive YAC run takes over from here.
   */
  async animateCatch(
    play: PlayType,
    qb: Quarterback,
    receivers: Receiver[],
    ball: Football,
    fieldPos: number,
    overrideCatchYard?: number
  ): Promise<CatchResult> {
    const wr = receivers[0];
    const centerY = Field.fieldHeight / 2;

    switch (play) {
      case PlayType.SHORT_PASS: {
        const catchYard = overrideCatchYard ?? Math.min(fieldPos + 8, 100);
        const wrTargetY = centerY - 40;
        await qb.throwPulse();
        ball.show();
        wr.runRoute(catchYard, wrTargetY, 400);
        await ball.throwTo(catchYard, wrTargetY, 500, 40);
        await wr.catchBall();
        return { carrier: wr, catchYard };
      }
      case PlayType.DEEP_PASS: {
        const catchYard = overrideCatchYard ?? Math.min(fieldPos + 20, 100);
        const wrTargetY = centerY + 50;
        await qb.throwPulse();
        ball.show();
        wr.runRoute(catchYard, wrTargetY, 600);
        this.panCameraTo(catchYard, 700);
        await ball.throwTo(catchYard, wrTargetY, 700, 80);
        await wr.catchBall();
        return { carrier: wr, catchYard };
      }
      case PlayType.HAIL_MARY: {
        const catchYard = overrideCatchYard ?? Math.min(fieldPos + 50, 100);
        const wrTargetY = centerY;
        await qb.throwPulse();
        ball.show();
        wr.runRoute(catchYard, wrTargetY, 800);
        this.panCameraTo(catchYard, 900);
        await ball.throwTo(catchYard, wrTargetY, 900, 120);
        await wr.catchBall();
        return { carrier: wr, catchYard };
      }
      case PlayType.QB_RUN:
      default: {
        // QB tucks the ball — keep it visible in his hands
        ball.show();
        ball.sprite.setPosition(qb.sprite.x + 10, qb.sprite.y + 6);
        const catchYard = fieldPos;
        return { carrier: qb, catchYard };
      }
    }
  }

  /**
   * CPU guessed the direction correctly — show QB throw, receiver runs the route,
   * defender cuts across and intercepts the ball before it arrives.
   */
  async animateBluffIntercepted(
    qb: Quarterback,
    receivers: Receiver[],
    defenders: Defender[],
    ball: Football,
    fieldPos: number
  ): Promise<void> {
    const wr  = receivers[0];
    const centerY = Field.fieldHeight / 2;

    // Route side is derived from where the receiver starts (above or below center)
    const side    = wr.sprite.y < centerY ? -1 : 1;  // -1=left/top, +1=right/bottom
    const def     = side < 0 ? defenders[0] : defenders[1];

    // WR runs their route to the same side they started on
    const wrTargetYard = Math.min(fieldPos + 15, 95);
    const wrTargetY    = centerY + side * 50;
    wr.runRoute(wrTargetYard, wrTargetY, 750);

    // Interception point: midway along the ball's path, same side as the route
    const interceptYard = fieldPos + 7;
    const interceptY    = centerY + side * 20;

    // QB throws
    await qb.throwPulse();
    ball.show();

    // Defender and ball race to the SAME interception point at the same time
    def.rushQB(interceptYard, interceptY, 500);
    await ball.throwTo(interceptYard, interceptY, 500, 45);

    // Ball is now at the defender's position — defender jumps on it
    await def.intercept();
    ball.hide();

    this.scene.cameras.main.shake(180, 0.009);
    this.showText('INTERCEPTED!', 0xff4444);
    await new Promise<void>((r) => this.scene.time.delayedCall(700, r));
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
    const cam = this.scene.cameras.main;
    const cx = cam.width / 2;
    const cy = cam.height / 2;

    // Big centred TOUCHDOWN! label — screen-fixed
    const label = this.scene.add.text(cx, cy, 'TOUCHDOWN!', {
      fontSize: '72px',
      fontFamily: 'Arial Black, monospace',
      color: '#ffdd00',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 8,
    });
    label.setOrigin(0.5);
    label.setScrollFactor(0);
    label.setDepth(300);
    label.setScale(0.4);

    // Pop-in then fade-out
    this.scene.tweens.add({
      targets: label,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 400,
      ease: 'Back.easeOut',
      yoyo: false,
      onComplete: () => {
        this.scene.tweens.add({
          targets: label,
          alpha: 0,
          scaleX: 1.3,
          scaleY: 1.3,
          delay: 900,
          duration: 600,
          ease: 'Power2',
          onComplete: () => label.destroy(),
        });
      },
    });

    // Confetti burst — all screen-fixed (scrollFactor 0), burst from top
    const colors = [0xff3333, 0x33ff66, 0x3399ff, 0xffee00, 0xff44ee, 0xffffff, 0xff8800];
    for (let i = 0; i < 80; i++) {
      const startX = Phaser.Math.Between(40, cam.width - 40);
      const startY = Phaser.Math.Between(-20, 60);
      const size   = Phaser.Math.Between(5, 10);
      const color  = Phaser.Utils.Array.GetRandom(colors);
      // Mix rectangles and squares for variety
      const w = size;
      const h = Phaser.Math.Between(size, size * 2);
      const particle = this.scene.add.rectangle(startX, startY, w, h, color);
      particle.setScrollFactor(0);
      particle.setDepth(250);
      particle.setAngle(Phaser.Math.Between(0, 360));
      this.scene.tweens.add({
        targets: particle,
        y: startY + Phaser.Math.Between(cam.height * 0.5, cam.height * 1.1),
        x: startX + Phaser.Math.Between(-120, 120),
        angle: `+=${Phaser.Math.Between(180, 720)}`,
        alpha: { from: 1, to: 0.1 },
        duration: Phaser.Math.Between(1000, 2000),
        ease: 'Quad.easeIn',
        delay: Phaser.Math.Between(0, 400),
        onComplete: () => particle.destroy(),
      });
    }

    await new Promise<void>((r) => this.scene.time.delayedCall(2000, r));
  }

  async animateSack(
    qb: Quarterback,
    defenders: Defender[],
    ball: Football,
    fieldPos: number
  ): Promise<void> {
    const centerY = Field.fieldHeight / 2;
    ball.hide();

    // All defenders rush the QB simultaneously from slightly different angles
    const offsets = [-35, 0, 35];
    defenders.forEach((def, i) =>
      def.rushQB(fieldPos - 2, centerY + offsets[i], 280 + i * 40)
    );
    await new Promise<void>((r) => this.scene.time.delayedCall(360, r));

    // Pile-on: each defender squashes down on QB
    await Promise.all(defenders.map((d) => d.tackle()));
    await qb.sacked();

    this.scene.cameras.main.shake(220, 0.012);
    this.showText('SACKED!', 0xef4444, 38);
    await new Promise<void>((r) => this.scene.time.delayedCall(700, r));
  }

  showPlayAnnouncement(label: string, color: number): Promise<void> {
    const cam = this.scene.cameras.main;
    const cx  = cam.width / 2;
    const cy  = cam.height / 2;

    const t = this.scene.add.text(cx, cy, label, {
      fontSize: '46px',
      fontFamily: 'Arial Black, monospace',
      color: `#${color.toString(16).padStart(6, '0')}`,
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 8,
    });
    t.setOrigin(0.5).setScrollFactor(0).setDepth(300).setScale(0.5).setAlpha(0);

    return new Promise((resolve) => {
      // Pop in
      this.scene.tweens.add({
        targets: t,
        scaleX: 1,
        scaleY: 1,
        alpha: 1,
        duration: 220,
        ease: 'Back.easeOut',
        onComplete: () => {
          // Hold then fade out
          this.scene.tweens.add({
            targets: t,
            alpha: 0,
            scaleX: 1.15,
            scaleY: 1.15,
            delay: 500,
            duration: 300,
            ease: 'Power2',
            onComplete: () => {
              t.destroy();
              resolve();
            },
          });
        },
      });
    });
  }

  private panCameraTo(yard: number, duration: number) {
    const cam = this.scene.cameras.main;
    const targetX = Math.max(0, Field.yardToPixel(yard) - cam.width / 2);
    this.scene.tweens.killTweensOf(cam);
    this.scene.tweens.add({
      targets: cam,
      scrollX: targetX,
      duration,
      ease: 'Sine.easeInOut',
    });
  }

  private showText(text: string, color: number, size: number = 32) {
    const cam = this.scene.cameras.main;
    const t = this.scene.add.text(
      cam.width / 2,
      cam.height / 2,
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
