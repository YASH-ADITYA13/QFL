import Phaser from 'phaser';
import { Football } from '../entities/Football';
import { Field } from '../entities/Field';

export type KickResult = 'made' | 'missed';

type KickStage = 'power' | 'accuracy' | 'flight' | 'done';

const BAR_W     = 300;
const BAR_H     = 22;
const FILL_MS   = 2200; // time for power bar to fill completely
const NEEDLE_HZ = 1.5;  // oscillations per second for accuracy needle

/** Min and max target zone width in pixels, based on distance to goal. */
const ZONE_MIN = 24;
const ZONE_MAX = 90;

/** ≥60 yards = ~40-yard attempt is the realistic floor. Goal posts are at yard 100. */
const MAX_FG_DIST = 40; // yards from goal posts at fieldPos 60

export class KickMeterManager {
  private scene: Phaser.Scene;
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private ball?: Football;

  private stage: KickStage = 'done';
  private startTime  = 0;
  private fieldPos   = 60;
  private zoneW      = 60;
  private powerRatio = 0;   // 0–1, locked on first tap
  private resolve: ((r: KickResult) => void) | null = null;

  // Graphics
  private bgBar?:      Phaser.GameObjects.Graphics;
  private fillBar?:    Phaser.GameObjects.Graphics;
  private zoneGfx?:   Phaser.GameObjects.Graphics;
  private needleGfx?: Phaser.GameObjects.Graphics;
  private label?:     Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  setSpaceKey(key: Phaser.Input.Keyboard.Key) {
    this.spaceKey = key;
  }

  setBall(ball: Football) {
    this.ball = ball;
  }

  get isActive(): boolean {
    return this.stage !== 'done';
  }

  runKick(fieldPosition: number): Promise<KickResult> {
    return new Promise((resolve) => {
      this.resolve   = resolve;
      this.fieldPos  = fieldPosition;
      this.startTime = this.scene.time.now;
      this.stage     = 'power';

      // Zone width: wider when closer (easier), narrower when far (harder)
      const dist = 100 - fieldPosition; // yards to goal posts
      const t    = Math.min(dist / MAX_FG_DIST, 1); // 0 = close, 1 = far
      this.zoneW = Math.round(Phaser.Math.Linear(ZONE_MAX, ZONE_MIN, t));

      this.buildGraphics();
      this.updateLabel();
    });
  }

  tick(time: number, _delta: number) {
    if (this.stage === 'done' || this.stage === 'flight') return;

    if (this.stage === 'power') {
      const elapsed = time - this.startTime;
      const fill    = Math.min(elapsed / FILL_MS, 1);
      this.redrawPower(fill);

      if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
        this.powerRatio = fill;
        this.startTime  = time;
        this.stage      = 'accuracy';
        this.updateLabel();
        // Transition graphics to needle display
        this.fillBar?.clear();
        this.fillBar?.destroy();
        this.fillBar = undefined;
        this.buildNeedle();
      }
    } else if (this.stage === 'accuracy') {
      const elapsed  = time - this.startTime;
      const t        = elapsed / 1000;
      const needleX  = ((Math.sin(t * Math.PI * 2 * NEEDLE_HZ) + 1) / 2) * BAR_W;
      this.redrawNeedle(needleX);

      if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
        const accuracyRatio = needleX / BAR_W;   // 0 = left, 1 = right
        const centreRatio   = 0.5;
        const zoneHalf      = (this.zoneW / 2) / BAR_W;
        const accurate      = Math.abs(accuracyRatio - centreRatio) <= zoneHalf;
        const goodPower     = this.powerRatio >= 0.3; // must put at least 30% power
        this.resolveKick(accurate && goodPower ? 'made' : 'missed');
      }
    }
  }

  private async resolveKick(result: KickResult) {
    this.stage = 'flight';
    this.destroyGraphics();

    // Short kick-flight animation reusing Football.throwTo
    if (this.ball) {
      this.ball.show();
      const goalX = 100;
      const uprightY = Field.fieldHeight / 2 - 60;
      await this.ball.throwTo(goalX, uprightY, 900, 140);
      this.ball.hide();
    }

    this.stage = 'done';
    const resolve = this.resolve;
    this.resolve  = null;
    resolve?.(result);
  }

  private buildGraphics() {
    const cx  = this.scene.cameras.main.width  / 2;
    const top = this.scene.cameras.main.height - 80;

    this.bgBar = this.scene.add.graphics();
    this.bgBar.setScrollFactor(0);
    this.bgBar.setDepth(200);
    this.bgBar.setPosition(cx - BAR_W / 2, top);
    this.bgBar.fillStyle(0x1e293b, 0.9);
    this.bgBar.fillRoundedRect(0, 0, BAR_W, BAR_H, 4);
    this.bgBar.lineStyle(2, 0x475569, 1);
    this.bgBar.strokeRoundedRect(0, 0, BAR_W, BAR_H, 4);

    this.fillBar = this.scene.add.graphics();
    this.fillBar.setScrollFactor(0);
    this.fillBar.setDepth(201);
    this.fillBar.setPosition(cx - BAR_W / 2, top);

    this.zoneGfx = this.scene.add.graphics();
    this.zoneGfx.setScrollFactor(0);
    this.zoneGfx.setDepth(202);
    this.zoneGfx.setPosition(cx - BAR_W / 2, top);

    this.label = this.scene.add.text(cx, top + BAR_H + 20, '', {
      fontSize: '13px',
      fontFamily: 'monospace',
      color: '#e2e8f0',
      fontStyle: 'bold',
      stroke: '#000',
      strokeThickness: 3,
    });
    this.label.setOrigin(0.5, 0);
    this.label.setScrollFactor(0);
    this.label.setDepth(203);

    // Draw power zone overlay (right third = green zone for power)
    this.zoneGfx.fillStyle(0x22c55e, 0.35);
    this.zoneGfx.fillRoundedRect(BAR_W * 0.65, 0, BAR_W * 0.35, BAR_H, 4);
  }

  private buildNeedle() {
    const cx  = this.scene.cameras.main.width  / 2;
    const top = this.scene.cameras.main.height - 80;

    this.needleGfx = this.scene.add.graphics();
    this.needleGfx.setScrollFactor(0);
    this.needleGfx.setDepth(203);
    this.needleGfx.setPosition(cx - BAR_W / 2, top);

    // Draw accuracy zone (centred on the bar)
    if (this.zoneGfx) {
      this.zoneGfx.clear();
      this.zoneGfx.fillStyle(0x22c55e, 0.45);
      const zoneX = (BAR_W - this.zoneW) / 2;
      this.zoneGfx.fillRoundedRect(zoneX, 0, this.zoneW, BAR_H, 3);
    }
  }

  private redrawPower(fill: number) {
    if (!this.fillBar) return;
    const cx  = this.scene.cameras.main.width  / 2;
    const top = this.scene.cameras.main.height - 80;
    this.fillBar.setPosition(cx - BAR_W / 2, top);
    this.fillBar.clear();
    // Colour: green up to 65%, amber above, red if over 95% (over-power)
    const color = fill < 0.65 ? 0x22c55e : fill < 0.95 ? 0xeab308 : 0xef4444;
    this.fillBar.fillStyle(color, 0.9);
    this.fillBar.fillRoundedRect(0, 0, BAR_W * fill, BAR_H, 4);
  }

  private redrawNeedle(needleX: number) {
    if (!this.needleGfx) return;
    const cx  = this.scene.cameras.main.width  / 2;
    const top = this.scene.cameras.main.height - 80;
    this.needleGfx.setPosition(cx - BAR_W / 2, top);
    this.needleGfx.clear();
    this.needleGfx.fillStyle(0xffffff, 1);
    this.needleGfx.fillRect(needleX - 2, 0, 4, BAR_H);
  }

  private updateLabel() {
    if (!this.label) return;
    if (this.stage === 'power') {
      const dist = 100 - this.fieldPos;
      this.label.setText(`FIELD GOAL (${dist} YDS) — TAP SPACE: POWER`);
    } else {
      this.label.setText('TAP SPACE: ACCURACY');
    }
  }

  private destroyGraphics() {
    this.bgBar?.destroy();
    this.fillBar?.destroy();
    this.zoneGfx?.destroy();
    this.needleGfx?.destroy();
    this.label?.destroy();
    this.bgBar = this.fillBar = this.zoneGfx = this.needleGfx = this.label = undefined;
  }
}
