import Phaser from 'phaser';
import { Field } from '../entities/Field';
import { Player } from '../entities/Player';
import { Football } from '../entities/Football';
import { RiskConfig } from '../quiz/types';

const CARRIER_SPEED = 280; // px/sec
const TACKLE_RADIUS = 26; // px
const Y_INSET = 28; // keep carrier off the sidelines
const DEFENDER_TEXTURES = ['def1', 'def2', 'def3'];
const DEFENDER_BASE_SPEED = 110; // px/sec — slower than carrier so player can outrun

export interface YacOptions {
  carrier: Player;
  /** Line of scrimmage — yards are measured as advance from here. */
  lineOfScrimmage: number;
  config: RiskConfig;
  ball?: Football;
}

interface RunInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dive: boolean;
}

/**
 * Owns the real-time "yards after catch" run. The player steers the ball
 * carrier downfield through a gauntlet of static defenders. The run ends on a
 * tackle, a dive (Space), reaching the end zone, or the timer expiring. It
 * resolves with the actual yards gained (floored at config.baseYards).
 */
export class SkillPlayManager {
  private scene: Phaser.Scene;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: Record<string, Phaser.Input.Keyboard.Key>;
  private diveKey?: Phaser.Input.Keyboard.Key;

  private active = false;
  private diving = false; // true while slide animation is playing
  private carrier: Player | null = null;
  private ball: Football | null = null;
  private startYard = 20; // line of scrimmage (pre-snap field position)
  private baseYards = 0; // floor so a correct answer never nets less than this
  private endTime = 0;
  private defenderSprites: Phaser.GameObjects.Sprite[] = [];
  private prompt: Phaser.GameObjects.Text | null = null;
  private resolveRun: ((yards: number) => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  setInput(
    cursors: Phaser.Types.Input.Keyboard.CursorKeys,
    wasd: Record<string, Phaser.Input.Keyboard.Key>,
    diveKey: Phaser.Input.Keyboard.Key
  ) {
    this.cursors = cursors;
    this.wasd = wasd;
    this.diveKey = diveKey;
  }

  get isActive(): boolean {
    return this.active;
  }

  /** Spawn (or re-spawn) defenders downfield. Safe to call at any time. */
  preSpawn(lineOfScrimmage: number, config: RiskConfig) {
    // Clear any existing gauntlet sprites first
    this.defenderSprites.forEach((s) => s.destroy());
    this.defenderSprites = [];
    const startX = Field.yardToPixel(lineOfScrimmage + config.baseYards);
    this.spawnDefendersAt(startX, config);
  }

  runYac(opts: YacOptions): Promise<number> {
    return new Promise((resolve) => {
      this.resolveRun = resolve;
      this.carrier = opts.carrier;
      this.ball = opts.ball ?? null;
      this.startYard = opts.lineOfScrimmage;
      this.baseYards = opts.config.baseYards;
      this.endTime = this.scene.time.now + opts.config.runTimeMs;

      // Spawn defenders now only if preSpawn wasn't called earlier
      if (this.defenderSprites.length === 0) {
        this.spawnDefenders(opts);
      }
      this.showPrompt();

      const cam = this.scene.cameras.main;
      cam.startFollow(opts.carrier.sprite, true, 0.1, 0.1);

      this.active = true;
    });
  }

  /** Called every frame from GameScene.update while a run is active. */
  tick(_time: number, delta: number) {
    if (!this.active || !this.carrier) return;

    // During slide animation: no movement, no tackle detection
    if (this.diving) return;

    const input = this.readInput();

    // Dive: play slide animation, lock out physics, then resolve
    if (input.dive) {
      this.startDive();
      return;
    }

    // Move the carrier by velocity.
    let vx = 0;
    let vy = 0;
    if (input.left) vx -= CARRIER_SPEED;
    if (input.right) vx += CARRIER_SPEED;
    if (input.up) vy -= CARRIER_SPEED;
    if (input.down) vy += CARRIER_SPEED;
    // Normalize diagonal so it isn't faster than orthogonal movement.
    if (vx !== 0 && vy !== 0) {
      const inv = 1 / Math.SQRT2;
      vx *= inv;
      vy *= inv;
    }
    this.carrier.moveByVelocity(vx, vy, delta, Y_INSET);

    // Keep ball tucked in carrier's right arm
    if (this.ball) {
      this.ball.sprite.setPosition(
        this.carrier.sprite.x + 10,
        this.carrier.sprite.y + 6
      );
    }

    // Touchdown: reached the opponent goal line.
    if (Field.pixelToYard(this.carrier.sprite.x) >= 100) {
      this.finish('TOUCHDOWN');
      return;
    }

    // Defenders chase the carrier (only once run is active)
    const cx = this.carrier.sprite.x;
    const cy = this.carrier.sprite.y;
    for (const d of this.defenderSprites) {
      const speed: number = d.getData('speed') ?? DEFENDER_BASE_SPEED;
      const dx = cx - d.x;
      const dy = cy - d.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 1) {
        const step = speed * (delta / 1000);
        d.x += (dx / dist) * step;
        d.y += (dy / dist) * step;
      }
      if (dist < TACKLE_RADIUS) {
        this.finish('TACKLED');
        return;
      }
    }

    // Timer expired.
    if (this.scene.time.now >= this.endTime) {
      this.finish('TIME');
      return;
    }
  }

  private startDive() {
    if (!this.carrier) return;
    this.diving = true;

    const sprite = this.carrier.sprite;
    const slidePixels = 60; // forward lunge distance
    const targetX = Phaser.Math.Clamp(sprite.x + slidePixels, 0, Field.fieldWidth);

    // Flash a "SLIDE!" label
    const cam = this.scene.cameras.main;
    const label = this.scene.add.text(cam.width / 2, cam.height / 2 - 40, 'SLIDE!', {
      fontSize: '36px',
      fontFamily: 'Arial Black, monospace',
      color: '#facc15',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 5,
    });
    label.setOrigin(0.5).setScrollFactor(0).setDepth(300);
    this.scene.tweens.add({
      targets: label,
      alpha: 0,
      y: label.y - 30,
      duration: 600,
      ease: 'Power2',
      onComplete: () => label.destroy(),
    });

    // Tilt sprite horizontal (90° = looks like a dive) and lunge forward
    this.scene.tweens.add({
      targets: sprite,
      x: targetX,
      angle: 90,
      scaleX: 1.2,
      scaleY: 0.7,
      duration: 280,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        // Hold for a beat then stand back up
        this.scene.time.delayedCall(120, () => {
          this.scene.tweens.add({
            targets: sprite,
            angle: 0,
            scaleX: 1,
            scaleY: 1,
            duration: 160,
            ease: 'Power1',
            onComplete: () => {
              this.finish('DIVE');
            },
          });
        });
      },
    });
  }

  private readInput(): RunInput {
    const c = this.cursors;
    const w = this.wasd;
    return {
      up: !!(c?.up.isDown || w?.W.isDown),
      down: !!(c?.down.isDown || w?.S.isDown),
      left: !!(c?.left.isDown || w?.A.isDown),
      right: !!(c?.right.isDown || w?.D.isDown),
      dive: !!(this.diveKey && Phaser.Input.Keyboard.JustDown(this.diveKey)),
    };
  }

  private spawnDefenders(opts: YacOptions) {
    const startX = opts.carrier.sprite.x + 130;
    this.spawnDefendersAt(startX, opts.config);
  }

  private spawnDefendersAt(firstX: number, config: RiskConfig) {
    const goalX = Field.yardToPixel(100);
    const height = Field.fieldHeight;
    const bandSpan = Math.max(120, goalX - firstX - 40);

    for (let i = 0; i < config.defenderCount; i++) {
      const t = config.defenderCount === 1 ? 0.5 : i / (config.defenderCount - 1);
      const x = firstX + t * bandSpan + Phaser.Math.Between(-24, 24);
      const laneCenter = Phaser.Math.Between(Y_INSET, height - Y_INSET);
      const jitter = Phaser.Math.Between(-config.laneSpread / 2, config.laneSpread / 2);
      const y = Phaser.Math.Clamp(laneCenter + jitter, Y_INSET, height - Y_INSET);

      const tex = DEFENDER_TEXTURES[i % DEFENDER_TEXTURES.length];
      const sprite = this.scene.add.sprite(x, y, tex);
      sprite.setOrigin(0.5);
      sprite.setDepth(4);
      sprite.setData('speed', DEFENDER_BASE_SPEED + Phaser.Math.Between(-20, 30));
      this.defenderSprites.push(sprite);
    }
  }

  private showPrompt() {
    const cam = this.scene.cameras.main;
    this.prompt = this.scene.add.text(
      cam.width / 2,
      36,
      'RUN! ↑↓←→ / WASD to steer · SPACE to dive',
      {
        fontSize: '18px',
        fontFamily: 'monospace',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4,
      }
    );
    this.prompt.setOrigin(0.5, 0);
    this.prompt.setDepth(200);
    this.prompt.setScrollFactor(0);
  }

  private finish(outcome: 'TACKLED' | 'DIVE' | 'TOUCHDOWN' | 'TIME') {
    if (!this.active || !this.carrier) return;
    this.active = false;
    this.diving = false;

    // Ensure sprite isn't left in a tilted/scaled state from a dive
    this.carrier.sprite.setAngle(0);
    this.carrier.sprite.setScale(1);

    const cam = this.scene.cameras.main;
    cam.stopFollow();

    // Yards advanced from the line of scrimmage, floored at the base yards so
    // a correct answer never gains less than the catch was worth.
    const rawYards = Field.pixelToYard(this.carrier.sprite.x) - this.startYard;
    const yards = Math.max(Math.round(rawYards), this.baseYards);

    // Hide ball
    if (this.ball) {
      this.ball.hide();
      this.ball = null;
    }

    // Clean up gauntlet + prompt.
    this.defenderSprites.forEach((s) => s.destroy());
    this.defenderSprites = [];
    if (this.prompt) {
      this.prompt.destroy();
      this.prompt = null;
    }

    if (outcome === 'TACKLED') {
      cam.shake(150, 0.012);
    }

    const resolve = this.resolveRun;
    this.resolveRun = null;
    this.carrier = null;
    resolve?.(yards);
  }
}
