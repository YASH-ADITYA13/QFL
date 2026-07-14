import Phaser from 'phaser';

const W = 56;
const H = 72;

export class SpriteFactory {
  static generateTextures(scene: Phaser.Scene) {
    SpriteFactory.makePlayerTexture(scene, 'qb',   0xcc2222, 0xee4444, '12', true);
    SpriteFactory.makePlayerTexture(scene, 'wr1',  0xcc2222, 0xee4444, '81');
    SpriteFactory.makePlayerTexture(scene, 'wr2',  0xcc2222, 0xee4444, '88');
    SpriteFactory.makePlayerTexture(scene, 'def1', 0x1144bb, 0x3366dd, '24');
    SpriteFactory.makePlayerTexture(scene, 'def2', 0x1144bb, 0x3366dd, '55');
    SpriteFactory.makePlayerTexture(scene, 'def3', 0x1144bb, 0x3366dd, '99');
    SpriteFactory.makeFootballTexture(scene);
  }

  /**
   * Draws a recognisable top-down NFL player silhouette:
   *   helmet (top) → shoulder pads (wide) → jersey torso → two legs (bottom)
   *
   * primaryColor  — jersey + legs
   * padColor      — slightly lighter pads
   */
  private static makePlayerTexture(
    scene: Phaser.Scene,
    key: string,
    primaryColor: number,
    padColor: number,
    number: string,
    isQB: boolean = false
  ) {
    const rt = scene.textures.createCanvas(key, W, H);
    if (!rt) return;

    const ctx = rt.getCanvas().getContext('2d')!;
    const primary = `#${primaryColor.toString(16).padStart(6, '0')}`;
    const pad     = `#${padColor.toString(16).padStart(6, '0')}`;

    // ── Shadow pass (drawn once before all fills for depth) ──────────────
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur  = 5;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    // ── Arms + hands (drawn first so pads/torso paint over the inner ends) ─
    ctx.fillStyle = primary;
    // Left arm
    ctx.beginPath();
    ctx.roundRect(0, 28, 8, 10, 3);
    ctx.fill();
    // Left fist (white)
    ctx.fillStyle = '#f0f0f0';
    ctx.beginPath();
    ctx.arc(2, 38, 4, 0, Math.PI * 2);
    ctx.fill();
    // Right arm
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.roundRect(W - 8, 28, 8, 10, 3);
    ctx.fill();
    // Right fist (white)
    ctx.fillStyle = '#f0f0f0';
    ctx.beginPath();
    ctx.arc(W - 2, 38, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = primary;

    // ── Legs (bottom third, two rounded columns) ─────────────────────────
    ctx.fillStyle = primary;
    // left leg
    ctx.beginPath();
    ctx.roundRect(8,  52, 16, 18, 4);
    ctx.fill();
    // right leg
    ctx.beginPath();
    ctx.roundRect(32, 52, 16, 18, 4);
    ctx.fill();

    // ── Jersey torso (mid section) ───────────────────────────────────────
    ctx.beginPath();
    ctx.roundRect(10, 30, 36, 28, 5);
    ctx.fill();

    // ── Shoulder pads (widest, upper body) ───────────────────────────────
    ctx.shadowBlur = 8;
    ctx.fillStyle = pad;
    ctx.beginPath();
    ctx.roundRect(4, 20, 48, 20, 6);
    ctx.fill();

    // Clear shadow for outline + helmet so they aren't doubled
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur  = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Shoulder pad outline (2px, slightly lighter)
    ctx.strokeStyle = SpriteFactory.lighten(padColor, 0.3);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(4, 20, 48, 20, 6);
    ctx.stroke();

    // ── Jersey number on chest ───────────────────────────────────────────
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(number, W / 2, 42);

    // ── Helmet shell (dark, covers the whole head) ───────────────────────
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.ellipse(W / 2, 13, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Helmet shine highlight
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(W / 2 - 4, 8, 8, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Face opening — white oval visible through the facemask
    ctx.fillStyle = '#f8f8f8';
    ctx.beginPath();
    ctx.ellipse(W / 2, 18, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Facemask cage — red for QB, silver for everyone else
    ctx.strokeStyle = isQB ? '#f59e0b' : '#aaaaaa';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(W / 2, 18, 12, 0.25, Math.PI - 0.25);
    ctx.stroke();

    // Facemask horizontal bar
    ctx.beginPath();
    ctx.moveTo(W / 2 - 10, 21);
    ctx.lineTo(W / 2 + 10, 21);
    ctx.stroke();

    // QB-only: gold centre stripe down the helmet crown
    if (isQB) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(W / 2, 1);
      ctx.lineTo(W / 2, 22);
      ctx.stroke();
    }

    rt.refresh();
  }

  private static makeFootballTexture(scene: Phaser.Scene) {
    const w = 20;
    const h = 12;
    const rt = scene.textures.createCanvas('football', w, h);
    if (!rt) return;
    const ctx = rt.getCanvas().getContext('2d')!;

    // Shadow
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur  = 3;
    ctx.fillStyle = '#8B4513';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // White laces
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.lineTo(w / 2, h - 2);
    ctx.stroke();
    for (let y = 3; y < h - 2; y += 3) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 2, y);
      ctx.lineTo(w / 2 + 2, y);
      ctx.stroke();
    }
    rt.refresh();
  }

  /** Blend a hex colour toward white by `amount` (0–1). */
  private static lighten(color: number, amount: number): string {
    const r = (color >> 16) & 0xff;
    const g = (color >>  8) & 0xff;
    const b =  color        & 0xff;
    const lr = Math.round(r + (255 - r) * amount);
    const lg = Math.round(g + (255 - g) * amount);
    const lb = Math.round(b + (255 - b) * amount);
    return `rgb(${lr},${lg},${lb})`;
  }
}
