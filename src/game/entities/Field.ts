import Phaser from 'phaser';

const YARD_WIDTH = 16; // pixels per yard
const FIELD_YARDS = 120; // 100 yards + 2 end zones (10 each)
const FIELD_WIDTH = FIELD_YARDS * YARD_WIDTH;
const ENDZONE_YARDS = 10;

let FIELD_HEIGHT = 320; // updated dynamically from canvas size

export class Field {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    // Use the actual game canvas height so the field fills the viewport
    FIELD_HEIGHT = scene.cameras.main.height;
    this.container = scene.add.container(0, 0);
    this.draw();
  }

  private draw() {
    const gfx = this.scene.add.graphics();

    // Main field green
    gfx.fillStyle(0x2d8a4e, 1);
    gfx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

    // Alternating green stripes every 5 yards
    for (let y = 0; y < FIELD_YARDS; y += 10) {
      gfx.fillStyle(0x267a43, 1);
      gfx.fillRect(
        (y + ENDZONE_YARDS) * YARD_WIDTH,
        0,
        5 * YARD_WIDTH,
        FIELD_HEIGHT
      );
    }

    // Left end zone (offense - red)
    gfx.fillStyle(0x991111, 1);
    gfx.fillRect(0, 0, ENDZONE_YARDS * YARD_WIDTH, FIELD_HEIGHT);

    // Right end zone (opponent - blue)
    gfx.fillStyle(0x113399, 1);
    gfx.fillRect(
      (FIELD_YARDS - ENDZONE_YARDS) * YARD_WIDTH,
      0,
      ENDZONE_YARDS * YARD_WIDTH,
      FIELD_HEIGHT
    );

    // End zone text
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '24px',
      fontFamily: 'monospace',
      color: '#ffffff44',
      fontStyle: 'bold',
    };
    const leftText = this.scene.add.text(
      ENDZONE_YARDS * YARD_WIDTH / 2,
      FIELD_HEIGHT / 2,
      'HOME',
      style
    );
    leftText.setOrigin(0.5);
    leftText.setRotation(-Math.PI / 2);
    this.container.add(leftText);

    const rightText = this.scene.add.text(
      (FIELD_YARDS - ENDZONE_YARDS / 2) * YARD_WIDTH,
      FIELD_HEIGHT / 2,
      'AWAY',
      style
    );
    rightText.setOrigin(0.5);
    rightText.setRotation(Math.PI / 2);
    this.container.add(rightText);

    // Yard lines every 5 yards
    gfx.lineStyle(2, 0xffffff, 0.5);
    for (let y = ENDZONE_YARDS; y <= FIELD_YARDS - ENDZONE_YARDS; y += 5) {
      const x = y * YARD_WIDTH;
      gfx.beginPath();
      gfx.moveTo(x, 0);
      gfx.lineTo(x, FIELD_HEIGHT);
      gfx.strokePath();
    }

    // Yard numbers every 10 yards
    const numStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '16px',
      fontFamily: 'monospace',
      color: '#ffffff66',
      fontStyle: 'bold',
    };
    for (let y = 10; y <= 90; y += 10) {
      const display = y <= 50 ? y : 100 - y;
      const x = (y + ENDZONE_YARDS) * YARD_WIDTH;
      const topNum = this.scene.add.text(x, 20, display.toString(), numStyle);
      topNum.setOrigin(0.5);
      this.container.add(topNum);
      const botNum = this.scene.add.text(
        x,
        FIELD_HEIGHT - 20,
        display.toString(),
        numStyle
      );
      botNum.setOrigin(0.5);
      this.container.add(botNum);
    }

    // Field borders
    gfx.lineStyle(4, 0xffffff, 0.8);
    gfx.strokeRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    gfx.strokeRect(
      ENDZONE_YARDS * YARD_WIDTH,
      0,
      (FIELD_YARDS - ENDZONE_YARDS * 2) * YARD_WIDTH,
      FIELD_HEIGHT
    );

    this.container.add(gfx);
  }

  /** Draw the line of scrimmage and first down marker */
  drawMarkers(
    lineOfScrimmage: number,
    firstDownLine: number
  ) {
    // Remove old markers
    const existing = this.container.getByName('markers') as Phaser.GameObjects.Graphics;
    if (existing) existing.destroy();

    const gfx = this.scene.add.graphics();
    gfx.setName('markers');

    // Line of scrimmage (yellow)
    const losX = Field.yardToPixel(lineOfScrimmage);
    gfx.lineStyle(3, 0xffff00, 0.8);
    gfx.beginPath();
    gfx.moveTo(losX, 0);
    gfx.lineTo(losX, FIELD_HEIGHT);
    gfx.strokePath();

    // First down marker (orange) — only if within the field
    if (firstDownLine <= 100) {
      const fdX = Field.yardToPixel(firstDownLine);
      gfx.lineStyle(3, 0xff6600, 0.8);
      gfx.beginPath();
      gfx.moveTo(fdX, 0);
      gfx.lineTo(fdX, FIELD_HEIGHT);
      gfx.strokePath();
    }

    this.container.add(gfx);
  }

  /** Convert game yard line (0-100) to pixel X position */
  static yardToPixel(yard: number): number {
    return (yard + ENDZONE_YARDS) * YARD_WIDTH;
  }

  static get fieldHeight(): number {
    return FIELD_HEIGHT;
  }

  static get fieldWidth(): number {
    return FIELD_WIDTH;
  }

  static get yardWidth(): number {
    return YARD_WIDTH;
  }
}
