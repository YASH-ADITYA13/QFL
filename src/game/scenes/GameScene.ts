import Phaser from 'phaser';
import { Field } from '../entities/Field';
import { Quarterback } from '../entities/Quarterback';
import { Receiver } from '../entities/Receiver';
import { Defender } from '../entities/Defender';
import { Football } from '../entities/Football';
import { GameStateManager } from '../managers/GameStateManager';
import { SkillPlayManager } from '../managers/SkillPlayManager';
import { PressureMeterManager } from '../managers/PressureMeterManager';
import { KickMeterManager } from '../managers/KickMeterManager';
import { MashMeterManager } from '../managers/MashMeterManager';

export class GameScene extends Phaser.Scene {
  private field!: Field;
  private stateManager!: GameStateManager;
  private skillManager!: SkillPlayManager;
  private pressureMeter!: PressureMeterManager;
  private kickMeter!: KickMeterManager;
  private mashMeter!: MashMeterManager;

  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    // Draw field
    this.field = new Field(this);

    // Set camera bounds to field size
    this.cameras.main.setBounds(0, 0, Field.fieldWidth, Field.fieldHeight);
    this.cameras.main.setBackgroundColor('#2d8a4e');

    // Create entities
    const startYard = 20;
    const cy = Field.fieldHeight / 2;

    const qb = new Quarterback(this, startYard - 2, cy);
    const wr1 = new Receiver(this, 'wr1', startYard, cy - 60);
    const wr2 = new Receiver(this, 'wr2', startYard, cy + 60);
    const def1 = new Defender(this, 'def1', startYard + 5, cy - 40);
    const def2 = new Defender(this, 'def2', startYard + 5, cy + 40);
    const def3 = new Defender(this, 'def3', startYard + 8, cy);
    const ball = new Football(this, startYard - 1, cy);
    ball.hide();

    // Skill mini-game manager (real-time YAC run) + keyboard input.
    this.skillManager = new SkillPlayManager(this);
    const kb = this.input.keyboard!;
    const cursors = kb.createCursorKeys();
    const wasd = kb.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    const diveKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.skillManager.setInput(cursors, wasd, diveKey);

    // Pressure meter (shares Space key — only active during different phases)
    this.pressureMeter = new PressureMeterManager(this);
    this.pressureMeter.setSpaceKey(diveKey);

    // Kick meter for field goals
    this.kickMeter = new KickMeterManager(this);
    this.kickMeter.setSpaceKey(diveKey);
    this.kickMeter.setBall(ball);

    // Mash meter for pocket pressure escape
    this.mashMeter = new MashMeterManager(this);
    this.mashMeter.setSpaceKey(diveKey);

    // State manager
    this.stateManager = new GameStateManager(this);
    this.stateManager.qb = qb;
    this.stateManager.receivers = [wr1, wr2];
    this.stateManager.defenders = [def1, def2, def3];
    this.stateManager.ball = ball;
    this.stateManager.field = this.field;
    this.stateManager.skillManager = this.skillManager;
    this.stateManager.pressureMeter = this.pressureMeter;
    this.stateManager.kickMeter = this.kickMeter;
    this.stateManager.mashMeter = this.mashMeter;

    // Initial camera position
    const targetX = Field.yardToPixel(startYard) - this.cameras.main.width / 2;
    this.cameras.main.scrollX = Math.max(0, targetX);

    // Start game loop
    this.stateManager.start();
  }

  update(time: number, delta: number) {
    if (this.pressureMeter?.isActive) {
      this.pressureMeter.tick(time, delta);
    }
    if (this.kickMeter?.isActive) {
      this.kickMeter.tick(time, delta);
    }
    if (this.skillManager?.isActive) {
      this.skillManager.tick(time, delta);
    }
    if (this.mashMeter?.isActive) {
      this.mashMeter.tick(time, delta);
    }
  }
}
