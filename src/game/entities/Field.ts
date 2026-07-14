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
    // Add gfx to container first so all text objects added later render on top
    this.container.add(gfx);

    // Main field green
    gfx.fillStyle(0x2d8a4e, 1);
    gfx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

    // Alternating darker green stripes every 5 yards (mowing pattern)
    for (let y = 0; y < FIELD_YARDS - ENDZONE_YARDS * 2; y += 10) {
      gfx.fillStyle(0x267a43, 1);
      gfx.fillRect(
        (y + ENDZONE_YARDS) * YARD_WIDTH,
        0,
        5 * YARD_WIDTH,
        FIELD_HEIGHT
      );
    }

    // Left end zone (offense - red)
    gfx.fillStyle(0x881111, 1);
    gfx.fillRect(0, 0, ENDZONE_YARDS * YARD_WIDTH, FIELD_HEIGHT);

    // Right end zone (opponent - blue)
    const ezRight = (FIELD_YARDS - ENDZONE_YARDS) * YARD_WIDTH;
    gfx.fillStyle(0x112288, 1);
    gfx.fillRect(ezRight, 0, ENDZONE_YARDS * YARD_WIDTH, FIELD_HEIGHT);

    // End zone text
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '22px',
      fontFamily: 'Arial Black, monospace',
      color: '#ffffff55',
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

    // Hash mark Y positions — NFL hashes are ~18.5 yards from each sideline.
    // We map that proportionally: inset ~70px from top/bottom on our field height.
    const hashInset   = Math.round(FIELD_HEIGHT * 0.22); // ~22% from each edge
    const hashTopY    = hashInset;
    const hashBotY    = FIELD_HEIGHT - hashInset;
    const HASH_LEN    = 8;  // pixels long
    const HASH_HALF   = HASH_LEN / 2;

    // Hash marks at every 1-yard line (between the 10-yard end zones)
    gfx.lineStyle(1.5, 0xffffff, 0.55);
    for (let y = ENDZONE_YARDS + 1; y < FIELD_YARDS - ENDZONE_YARDS; y++) {
      const x = y * YARD_WIDTH;
      // Skip the 5-yard lines (they'll get their own full-height line below)
      const isMajor = (y - ENDZONE_YARDS) % 5 === 0;
      if (!isMajor) {
        // Top hash
        gfx.beginPath();
        gfx.moveTo(x - HASH_HALF, hashTopY);
        gfx.lineTo(x + HASH_HALF, hashTopY);
        gfx.strokePath();
        // Bottom hash
        gfx.beginPath();
        gfx.moveTo(x - HASH_HALF, hashBotY);
        gfx.lineTo(x + HASH_HALF, hashBotY);
        gfx.strokePath();
        // Sideline 1-yard ticks (very short, along the sidelines)
        gfx.lineStyle(1, 0xffffff, 0.35);
        gfx.beginPath();
        gfx.moveTo(x, 0);
        gfx.lineTo(x, 4);
        gfx.strokePath();
        gfx.beginPath();
        gfx.moveTo(x, FIELD_HEIGHT);
        gfx.lineTo(x, FIELD_HEIGHT - 4);
        gfx.strokePath();
        gfx.lineStyle(1.5, 0xffffff, 0.55);
      }
    }

    // 5-yard full-height lines (medium)
    gfx.lineStyle(2, 0xffffff, 0.45);
    for (let y = ENDZONE_YARDS; y <= FIELD_YARDS - ENDZONE_YARDS; y += 5) {
      const is10 = (y - ENDZONE_YARDS) % 10 === 0;
      if (!is10) {
        const x = y * YARD_WIDTH;
        gfx.beginPath();
        gfx.moveTo(x, 0);
        gfx.lineTo(x, FIELD_HEIGHT);
        gfx.strokePath();
      }
    }

    // 10-yard full-height lines (bold, bright)
    gfx.lineStyle(3, 0xffffff, 0.75);
    for (let y = ENDZONE_YARDS; y <= FIELD_YARDS - ENDZONE_YARDS; y += 10) {
      const x = y * YARD_WIDTH;
      gfx.beginPath();
      gfx.moveTo(x, 0);
      gfx.lineTo(x, FIELD_HEIGHT);
      gfx.strokePath();
    }

    // Yard numbers every 10 yards — large, rotated toward the direction of play
    const numStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '18px',
      fontFamily: 'Arial Black, monospace',
      color: '#ffffffaa',
      fontStyle: 'bold',
    };
    for (let y = 10; y <= 90; y += 10) {
      const display = y <= 50 ? y : 100 - y;
      const x = (y + ENDZONE_YARDS) * YARD_WIDTH;

      // Top number — slightly inset from sideline
      const topNum = this.scene.add.text(x, hashInset - 18, display.toString(), numStyle);
      topNum.setOrigin(0.5, 0.5);
      this.container.add(topNum);

      // Bottom number — mirrored
      const botNum = this.scene.add.text(x, FIELD_HEIGHT - hashInset + 18, display.toString(), numStyle);
      botNum.setOrigin(0.5, 0.5);
      botNum.setRotation(Math.PI); // NFL numbers flip upside-down on the far side
      this.container.add(botNum);
    }

    // Goal line hash marks (extra thick at the 0-yard and 100-yard lines)
    gfx.lineStyle(4, 0xffffff, 0.9);
    [ENDZONE_YARDS * YARD_WIDTH, (FIELD_YARDS - ENDZONE_YARDS) * YARD_WIDTH].forEach(x => {
      gfx.beginPath();
      gfx.moveTo(x, 0);
      gfx.lineTo(x, FIELD_HEIGHT);
      gfx.strokePath();
    });

    // Field borders (sidelines + end lines)
    gfx.lineStyle(4, 0xffffff, 0.9);
    gfx.strokeRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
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

  /** Convert a pixel X position back to a game yard line (0-100) */
  static pixelToYard(x: number): number {
    return x / YARD_WIDTH - ENDZONE_YARDS;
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
