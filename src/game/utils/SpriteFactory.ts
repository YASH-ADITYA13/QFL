import Phaser from 'phaser';

export class SpriteFactory {
  static generateTextures(scene: Phaser.Scene) {
    // QB - red rectangle with white number
    SpriteFactory.makePlayerTexture(scene, 'qb', 0xcc2222, '12');
    // Receiver - blue
    SpriteFactory.makePlayerTexture(scene, 'wr1', 0x2255cc, '81');
    SpriteFactory.makePlayerTexture(scene, 'wr2', 0x2255cc, '88');
    // Defenders - white
    SpriteFactory.makePlayerTexture(scene, 'def1', 0xdddddd, '24');
    SpriteFactory.makePlayerTexture(scene, 'def2', 0xdddddd, '55');
    SpriteFactory.makePlayerTexture(scene, 'def3', 0xdddddd, '99');
    // Football - brown oval
    SpriteFactory.makeFootballTexture(scene);
  }

  private static makePlayerTexture(
    scene: Phaser.Scene,
    key: string,
    color: number,
    number: string
  ) {
    const w = 32;
    const h = 40;
    const gfx = scene.add.graphics();
    // Body
    gfx.fillStyle(color, 1);
    gfx.fillRoundedRect(0, 0, w, h, 6);
    // Helmet (top stripe)
    gfx.fillStyle(0x333333, 1);
    gfx.fillRoundedRect(4, 0, w - 8, 10, 4);
    // Jersey number
    const text = scene.add.text(w / 2, h / 2 + 2, number, {
      fontSize: '14px',
      fontFamily: 'monospace',
      color: '#ffffff',
      fontStyle: 'bold',
    });
    text.setOrigin(0.5);

    const rt = scene.textures.createCanvas(key, w, h);
    if (rt) {
      const canvas = rt.getCanvas();
      const ctx = canvas.getContext('2d')!;

      // Body
      ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, 6);
      ctx.fill();

      // Helmet
      ctx.fillStyle = '#333333';
      ctx.beginPath();
      ctx.roundRect(4, 0, w - 8, 10, 4);
      ctx.fill();

      // Number
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(number, w / 2, h / 2 + 2);

      rt.refresh();
    }

    gfx.destroy();
    text.destroy();
  }

  private static makeFootballTexture(scene: Phaser.Scene) {
    const w = 20;
    const h = 12;
    const rt = scene.textures.createCanvas('football', w, h);
    if (rt) {
      const ctx = rt.getCanvas().getContext('2d')!;
      // Brown oval
      ctx.fillStyle = '#8B4513';
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      // White laces
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, 2);
      ctx.lineTo(w / 2, h - 2);
      ctx.stroke();
      // Cross laces
      for (let y = 3; y < h - 2; y += 3) {
        ctx.beginPath();
        ctx.moveTo(w / 2 - 2, y);
        ctx.lineTo(w / 2 + 2, y);
        ctx.stroke();
      }
      rt.refresh();
    }
  }
}
