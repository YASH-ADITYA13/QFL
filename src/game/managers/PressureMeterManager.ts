import Phaser from 'phaser';

export type PressureOutcome = 'green' | 'yellow' | 'red' | 'sacked';

export interface MeterResult {
  outcome: PressureOutcome;
  catchYard: number;
  /** 0–1: needle position on the bar when Space was pressed (0=left, 1=right). */
  needleRatio: number;
}

const BAR_W        = 340;
const BAR_H        = 34;
const PRESSURE_H   = 6;    // thin time-depletion strip below the zone bar
const PRESSURE_MS  = 3200;
const OSCILLATE_HZ = 0.9;

// Fixed zone boundaries (pixels from bar left)
// Red  (0–15%, 85–100%) → QB Run
// Yellow (15–35%, 65–85%) → Deep Pass
// Green (35–65%) → Hail Mary  [center 45–55% = Hail Mary, outer green = also Hail Mary]
const YELLOW_L = BAR_W * 0.15;  // 51
const GREEN_L  = BAR_W * 0.45;  // 153
const GREEN_R  = BAR_W * 0.55;  // 187
const YELLOW_R = BAR_W * 0.85;  // 289

export class PressureMeterManager {
  private scene: Phaser.Scene;
  private spaceKey?: Phaser.Input.Keyboard.Key;

  private active     = false;
  private startTime  = 0;
  private throwDepth = 0;
  private resolve: ((r: MeterResult) => void) | null = null;

  private bgGfx?:      Phaser.GameObjects.Graphics;
  private zoneGfx?:    Phaser.GameObjects.Graphics;
  private needleGfx?:  Phaser.GameObjects.Graphics;
  private pressureGfx?: Phaser.GameObjects.Graphics;
  private labelText?:  Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  setSpaceKey(key: Phaser.Input.Keyboard.Key) {
    this.spaceKey = key;
  }

  get isActive(): boolean {
    return this.active;
  }

  private gracePeriod = false;

  runMeter(throwDepth: number, gracePeriod = false): Promise<MeterResult> {
    return new Promise((resolve) => {
      this.resolve     = resolve;
      this.throwDepth  = throwDepth;
      this.startTime   = this.scene.time.now;
      this.gracePeriod = gracePeriod;
      this.active      = true;
      this.buildGraphics();
    });
  }

  tick(time: number, _delta: number) {
    if (!this.active) return;

    const elapsed  = time - this.startTime;
    const progress = Math.min(elapsed / PRESSURE_MS, 1);

    if (progress >= 1) {
      this.finish({ outcome: 'sacked', catchYard: 0, needleRatio: 0 });
      return;
    }

    const needleX = ((Math.sin((elapsed / 1000) * Math.PI * 2 * OSCILLATE_HZ) + 1) / 2) * BAR_W;

    this.redraw(progress, needleX);

    // Grace period only applied when coming from the mash meter
    if (this.gracePeriod && elapsed < 1500) return;

    if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
      const ratio = needleX / BAR_W;
      if (needleX >= GREEN_L && needleX <= GREEN_R) {
        this.finish({ outcome: 'green',  catchYard: this.throwDepth, needleRatio: ratio });
      } else if (needleX >= YELLOW_L && needleX <= YELLOW_R) {
        this.finish({ outcome: 'yellow', catchYard: this.throwDepth, needleRatio: ratio });
      } else {
        this.finish({ outcome: 'red',    catchYard: this.throwDepth, needleRatio: ratio });
      }
    }
  }

  private buildGraphics() {
    const cam     = this.scene.cameras.main;
    const offsetX = cam.width / 2 - BAR_W / 2;
    const top     = cam.height - 80;

    // Dark backing panel
    this.bgGfx = this.scene.add.graphics();
    this.bgGfx.setScrollFactor(0).setDepth(200).setPosition(offsetX, top);
    this.bgGfx.fillStyle(0x0f172a, 0.95);
    this.bgGfx.fillRoundedRect(-10, -22, BAR_W + 20, BAR_H + PRESSURE_H + 32, 8);
    this.bgGfx.lineStyle(2, 0x334155, 1);
    this.bgGfx.strokeRoundedRect(-10, -22, BAR_W + 20, BAR_H + PRESSURE_H + 32, 8);

    // Fixed zone bar (static, redrawn each tick only when zone highlight changes)
    this.zoneGfx = this.scene.add.graphics();
    this.zoneGfx.setScrollFactor(0).setDepth(201).setPosition(offsetX, top);

    // Needle (redrawn every tick)
    this.needleGfx = this.scene.add.graphics();
    this.needleGfx.setScrollFactor(0).setDepth(203).setPosition(offsetX, top);

    // Pressure depletion strip (below the zone bar)
    this.pressureGfx = this.scene.add.graphics();
    this.pressureGfx.setScrollFactor(0).setDepth(202).setPosition(offsetX, top + BAR_H + 5);

    // Dynamic label above the bar
    this.labelText = this.scene.add.text(cam.width / 2, top - 8, 'TAP SPACE WHEN NEEDLE HITS GREEN', {
      fontSize: '12px',
      fontFamily: 'monospace',
      color: '#94a3b8',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    this.labelText.setOrigin(0.5, 1).setScrollFactor(0).setDepth(204);
  }

  private drawZones(inGreen: boolean) {
    const g = this.zoneGfx!;
    g.clear();

    // Red outer zones
    g.fillStyle(0xef4444, 0.7);
    g.fillRoundedRect(0, 0, YELLOW_L, BAR_H, { tl: 5, tr: 0, br: 0, bl: 5 });
    g.fillRoundedRect(YELLOW_R, 0, BAR_W - YELLOW_R, BAR_H, { tl: 0, tr: 5, br: 5, bl: 0 });

    // Yellow zones
    g.fillStyle(0xeab308, 0.75);
    g.fillRect(YELLOW_L, 0, GREEN_L - YELLOW_L, BAR_H);
    g.fillRect(GREEN_R, 0, YELLOW_R - GREEN_R, BAR_H);

    // Green zone — brighter + outer glow ring when needle is inside
    if (inGreen) {
      // Glow halo behind
      g.fillStyle(0x4ade80, 0.25);
      g.fillRoundedRect(GREEN_L - 4, -4, GREEN_R - GREEN_L + 8, BAR_H + 8, 5);
      g.fillStyle(0x22c55e, 1.0);
    } else {
      g.fillStyle(0x16a34a, 0.8);
    }
    g.fillRect(GREEN_L, 0, GREEN_R - GREEN_L, BAR_H);

    // "SWEET SPOT" label baked into green zone
    if (!inGreen) {
      g.lineStyle(1, 0x4ade80, 0.5);
      g.strokeRect(GREEN_L, 0, GREEN_R - GREEN_L, BAR_H);
    }

    // Zone boundary dividers
    g.lineStyle(1, 0x00000044, 1);
    [YELLOW_L, GREEN_L, GREEN_R, YELLOW_R].forEach(x => {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, BAR_H); g.strokePath();
    });

    // Outer border
    g.lineStyle(2, 0x475569, 1);
    g.strokeRoundedRect(0, 0, BAR_W, BAR_H, 5);
  }

  private redraw(progress: number, needleX: number) {
    if (!this.needleGfx || !this.pressureGfx || !this.zoneGfx || !this.labelText) return;

    const inGreen  = needleX >= GREEN_L  && needleX <= GREEN_R;
    const inYellow = !inGreen && needleX >= YELLOW_L && needleX <= YELLOW_R;

    // Zones (redrawn each frame — cheap since no text in Graphics)
    this.drawZones(inGreen);

    // Needle
    this.needleGfx.clear();
    const needleColor = inGreen ? 0xffffff : inYellow ? 0xfde68a : 0xfca5a5;
    const glowW       = inGreen ? 18 : inYellow ? 10 : 6;
    const glowAlpha   = inGreen ? 0.4  : 0.2;

    // Glow bloom behind needle
    this.needleGfx.fillStyle(needleColor, glowAlpha);
    this.needleGfx.fillRect(needleX - glowW / 2, 0, glowW, BAR_H);

    // Solid needle shaft
    this.needleGfx.fillStyle(needleColor, 1);
    this.needleGfx.fillRect(needleX - 2, 0, 4, BAR_H);

    // Arrow head pointing down from above
    this.needleGfx.fillTriangle(
      needleX,     -2,
      needleX - 7, -12,
      needleX + 7, -12
    );

    // Pressure depletion strip
    const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
    let pr: number, pg: number, pb: number;
    if (progress < 0.5) {
      const t = progress / 0.5;
      pr = lerp(34, 234, t); pg = lerp(197, 179, t); pb = lerp(94, 8, t);
    } else {
      const t = (progress - 0.5) / 0.5;
      pr = lerp(234, 239, t); pg = lerp(179, 68, t); pb = lerp(8, 68, t);
    }
    const fillW = Math.max(0, BAR_W * (1 - progress));
    this.pressureGfx.clear();
    this.pressureGfx.fillStyle(0x1e293b, 1);
    this.pressureGfx.fillRoundedRect(0, 0, BAR_W, PRESSURE_H, 2);
    this.pressureGfx.fillStyle(Phaser.Display.Color.GetColor(pr, pg, pb), 1);
    this.pressureGfx.fillRoundedRect(0, 0, fillW, PRESSURE_H, 2);

    // Dynamic label — shows what play the current needle position would earn
    if (inGreen) {
      this.labelText.setText('🔥 HAIL MARY!');
      this.labelText.setStyle({ color: '#f97316', fontSize: '17px', stroke: '#000000', strokeThickness: 4, fontStyle: 'bold' });
    } else if (inYellow) {
      this.labelText.setText('🎯 DEEP PASS');
      this.labelText.setStyle({ color: '#4ade80', fontSize: '15px', stroke: '#000000', strokeThickness: 4, fontStyle: 'bold' });
    } else {
      this.labelText.setText('🏃 QB RUN');
      this.labelText.setStyle({ color: '#94a3b8', fontSize: '13px', stroke: '#000000', strokeThickness: 3, fontStyle: 'bold' });
    }
  }

  private finish(result: MeterResult) {
    if (!this.active) return;
    this.active = false;

    this.bgGfx?.destroy();
    this.zoneGfx?.destroy();
    this.needleGfx?.destroy();
    this.pressureGfx?.destroy();
    this.labelText?.destroy();
    this.bgGfx = this.zoneGfx = this.needleGfx = this.pressureGfx = this.labelText = undefined;

    const resolve = this.resolve;
    this.resolve  = null;
    resolve?.(result);
  }
}
