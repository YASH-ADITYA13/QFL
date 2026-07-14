import Phaser from 'phaser';

export type MashOutcome = 'escaped' | 'sacked';

const BAR_H      = 200;
const BAR_W      = 28;
const DECAY_RATE = 0.55;  // fraction of bar lost per second
const FILL_PER_PRESS = 0.10; // fraction added per Space press
const THRESHOLD  = 0.65;  // fill fraction needed to escape
const TIME_LIMIT = 3500;  // ms before auto-sack

export class MashMeterManager {
  private scene: Phaser.Scene;
  private spaceKey?: Phaser.Input.Keyboard.Key;

  private active    = false;
  private fill      = 0;
  private startTime = 0;
  private resolve: ((r: MashOutcome) => void) | null = null;

  private overlayGfx?: Phaser.GameObjects.Graphics;
  private bgGfx?:    Phaser.GameObjects.Graphics;
  private fillGfx?:  Phaser.GameObjects.Graphics;
  private labelText?: Phaser.GameObjects.Text;
  private mashText?:  Phaser.GameObjects.Text;
  private timerGfx?: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  setSpaceKey(key: Phaser.Input.Keyboard.Key) {
    this.spaceKey = key;
  }

  get isActive(): boolean {
    return this.active;
  }

  runMeter(): Promise<MashOutcome> {
    return new Promise((resolve) => {
      this.resolve   = resolve;
      this.fill      = 0;
      this.startTime = this.scene.time.now;
      this.active    = true;
      this.build();
    });
  }

  tick(time: number, delta: number) {
    if (!this.active) return;

    const elapsed  = time - this.startTime;
    const progress = Math.min(elapsed / TIME_LIMIT, 1);

    // Decay fill
    this.fill = Math.max(0, this.fill - DECAY_RATE * (delta / 1000));

    // Space press boosts fill
    if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
      this.fill = Math.min(1, this.fill + FILL_PER_PRESS);
    }

    this.redraw(progress);

    if (this.fill >= THRESHOLD) {
      this.finish('escaped');
    } else if (progress >= 1) {
      this.finish('sacked');
    }
  }

  private build() {
    const cam = this.scene.cameras.main;
    const cx  = cam.width / 2;
    const bottom = cam.height - 80;
    const left   = cx - BAR_W / 2;
    const top    = bottom - BAR_H;

    // Full-screen dim overlay
    this.overlayGfx = this.scene.add.graphics();
    this.overlayGfx.setScrollFactor(0).setDepth(199);
    this.overlayGfx.fillStyle(0x000000, 0.60);
    this.overlayGfx.fillRect(0, 0, cam.width, cam.height);

    // Dark backing panel
    this.bgGfx = this.scene.add.graphics();
    this.bgGfx.setScrollFactor(0).setDepth(200);
    this.bgGfx.fillStyle(0x0f172a, 0.92);
    this.bgGfx.fillRoundedRect(left - 18, top - 40, BAR_W + 36, BAR_H + 56, 10);
    this.bgGfx.lineStyle(2, 0x334155, 1);
    this.bgGfx.strokeRoundedRect(left - 18, top - 40, BAR_W + 36, BAR_H + 56, 10);

    // Threshold marker line
    const thresholdY = bottom - BAR_H * THRESHOLD;
    this.bgGfx.lineStyle(2, 0xffffff, 0.7);
    this.bgGfx.beginPath();
    this.bgGfx.moveTo(left - 6, thresholdY);
    this.bgGfx.lineTo(left + BAR_W + 6, thresholdY);
    this.bgGfx.strokePath();
    // Small arrow pointing right at threshold
    this.bgGfx.fillStyle(0xffffff, 0.7);
    this.bgGfx.fillTriangle(
      left + BAR_W + 8, thresholdY,
      left + BAR_W + 16, thresholdY - 5,
      left + BAR_W + 16, thresholdY + 5
    );

    // Fill bar (redrawn each tick)
    this.fillGfx = this.scene.add.graphics();
    this.fillGfx.setScrollFactor(0).setDepth(201);

    // Time depletion arc (thin ring around the panel, redrawn each tick)
    this.timerGfx = this.scene.add.graphics();
    this.timerGfx.setScrollFactor(0).setDepth(202);

    // Title
    this.labelText = this.scene.add.text(cx, top - 24, 'ESCAPE THE POCKET!', {
      fontSize: '13px',
      fontFamily: 'Arial Black, monospace',
      color: '#f97316',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    });
    this.labelText.setOrigin(0.5, 1).setScrollFactor(0).setDepth(203);

    // Mash prompt — pulsing handled via tween
    this.mashText = this.scene.add.text(cx, bottom + 12, 'MASH SPACE', {
      fontSize: '11px',
      fontFamily: 'monospace',
      color: '#94a3b8',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    this.mashText.setOrigin(0.5, 0).setScrollFactor(0).setDepth(203);
    this.scene.tweens.add({
      targets: this.mashText,
      alpha: 0.3,
      duration: 400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private redraw(progress: number) {
    if (!this.fillGfx || !this.timerGfx) return;

    const cam    = this.scene.cameras.main;
    const cx     = cam.width / 2;
    const bottom = cam.height - 80;
    const left   = cx - BAR_W / 2;
    const top    = bottom - BAR_H;

    // Fill color: green when above threshold, yellow in mid range, red below
    let fillColor: number;
    if (this.fill >= THRESHOLD) {
      fillColor = 0x22c55e;
    } else if (this.fill >= 0.35) {
      fillColor = 0xeab308;
    } else {
      fillColor = 0xef4444;
    }

    const fillH = Math.max(0, this.fill * BAR_H);

    this.fillGfx.clear();
    // Track background
    this.fillGfx.fillStyle(0x1e293b, 1);
    this.fillGfx.fillRoundedRect(left, top, BAR_W, BAR_H, 4);
    // Fill from bottom up
    if (fillH > 0) {
      this.fillGfx.fillStyle(fillColor, 1);
      this.fillGfx.fillRoundedRect(left, bottom - fillH, BAR_W, fillH, 4);
    }
    // Outer border
    this.fillGfx.lineStyle(2, 0x475569, 1);
    this.fillGfx.strokeRoundedRect(left, top, BAR_W, BAR_H, 4);

    // Timer ring — thin arc depleting clockwise around the panel
    const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
    let tr: number, tg: number, tb: number;
    if (progress < 0.5) {
      const t = progress / 0.5;
      tr = lerp(34, 234, t); tg = lerp(197, 179, t); tb = lerp(94, 8, t);
    } else {
      const t = (progress - 0.5) / 0.5;
      tr = lerp(234, 239, t); tg = lerp(179, 68, t); tb = lerp(8, 68, t);
    }
    const timerColor = Phaser.Display.Color.GetColor(tr, tg, tb);
    const panelCX = cx;
    const panelCY = (top - 40 + bottom + 16) / 2;
    const radius  = Math.max(BAR_H / 2 + 30, 50);
    const endAngle = -Math.PI / 2 + (1 - progress) * Math.PI * 2;

    this.timerGfx.clear();
    this.timerGfx.lineStyle(4, timerColor, 0.85);
    this.timerGfx.beginPath();
    this.timerGfx.arc(panelCX, panelCY, radius, -Math.PI / 2, endAngle, false);
    this.timerGfx.strokePath();
  }

  private finish(outcome: MashOutcome) {
    if (!this.active) return;
    this.active = false;

    this.overlayGfx?.destroy();
    this.bgGfx?.destroy();
    this.fillGfx?.destroy();
    this.timerGfx?.destroy();
    this.labelText?.destroy();
    if (this.mashText) {
      this.scene.tweens.killTweensOf(this.mashText);
      this.mashText.destroy();
    }
    this.overlayGfx = this.bgGfx = this.fillGfx = this.timerGfx = this.labelText = this.mashText = undefined;

    const resolve = this.resolve;
    this.resolve  = null;
    resolve?.(outcome);
  }
}
