import Phaser from 'phaser';
import { ScoreManager } from './ScoreManager';
import { AnimationManager } from './AnimationManager';
import { PowerUpManager } from './PowerUpManager';
import { SkillPlayManager } from './SkillPlayManager';
import { PressureMeterManager } from './PressureMeterManager';
import type { MeterResult } from './PressureMeterManager';
import { KickMeterManager } from './KickMeterManager';
import { MashMeterManager } from './MashMeterManager';
import { PlayType, PLAY_DIFFICULTY, RiskLevel, RISK_CONFIG, RiskConfig } from '../quiz/types';
import type { Direction } from '../quiz/types';
import { Quarterback } from '../entities/Quarterback';
import { Receiver } from '../entities/Receiver';
import { Defender } from '../entities/Defender';
import { Football } from '../entities/Football';
import { Field } from '../entities/Field';


type GamePhase =
  | 'PRE_SNAP' | 'BLUFF' | 'QUESTION' | 'ANIMATE' | 'PRESSURE' | 'SKILL'
  | 'POST_PLAY' | 'POWER_UP' | 'GAME_OVER'
  | 'CPU_PRE_SNAP' | 'CPU_BLUFF' | 'CPU_QUESTION' | 'CPU_ANIMATE';

interface PlayConfig {
  playType: PlayType;
  config: RiskConfig;
}

export class GameStateManager {
  private scene: Phaser.Scene;
  private scoreManager: ScoreManager;
  private animManager: AnimationManager;
  private powerUpManager: PowerUpManager;
  private store: any;
  private phase: GamePhase = 'PRE_SNAP';
  private clockTimer: Phaser.Time.TimerEvent | null = null;
  private hasExtraDown = false;

  // Entities (set externally by GameScene)
  public qb!: Quarterback;
  public receivers!: Receiver[];
  public defenders!: Defender[];
  public ball!: Football;
  public field!: Field;
  public skillManager!: SkillPlayManager;
  public pressureMeter!: PressureMeterManager;
  public kickMeter!: KickMeterManager;
  public mashMeter!: MashMeterManager;

  // Cycle: every 3rd play is a mash-meter turn (0,1=bluff, 2=mash)
  private playCycle = 0;
  // Which receiver runs the route (set from direction pick)
  private chosenDirection: Direction = 'LEFT';

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.scoreManager = new ScoreManager();
    this.animManager = new AnimationManager(scene);
    this.powerUpManager = new PowerUpManager();
    this.store = (window as any).qfl?.gameStore;
  }

  start() {
    this.store.phase = 'PRE_SNAP';
    this.startClock();
    this.enterPreSnap();
  }

  private startClock() {
    this.clockTimer = this.scene.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.phase === 'GAME_OVER') return;
        this.store.timeRemaining--;
        if (this.store.timeRemaining <= 0) {
          this.gameOver();
        }
      },
    });
  }

  // ─── Player attacks ──────────────────────────────────────────────────────────

  private enterPreSnap() {
    this.phase = 'PRE_SNAP';
    this.store.phase = 'PRE_SNAP';

    this.resetFormation();

    if (this.store.isPlayerAttacking) {
      this.field.drawMarkers(
        this.scoreManager.fieldPosition,
        this.scoreManager.firstDownLine
      );
      const targetX = Field.yardToPixel(this.scoreManager.fieldPosition) - this.scene.cameras.main.width / 2;
      this.scene.tweens.add({
        targets: this.scene.cameras.main,
        scrollX: Math.max(0, targetX),
        duration: 500,
        ease: 'Power2',
      });
      // Question gates entry into the play
      this.enterQuestion();
    } else {
      // CPU on offence — pick direction silently, player guesses
      this.field.drawMarkers(
        this.scoreManager.cpuFieldPos,
        Math.min(this.scoreManager.cpuFieldPos + 10, 100)
      );
      const targetX = Field.yardToPixel(this.scoreManager.cpuFieldPos) - this.scene.cameras.main.width / 2;
      this.scene.tweens.add({
        targets: this.scene.cameras.main,
        scrollX: Math.max(0, targetX),
        duration: 500,
        ease: 'Power2',
      });
      const cpuDir: Direction = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
      (window as any).qfl?.showDirectionPicker('defend');
      this.scene.events.once('directionPicked', (playerGuess: Direction) => {
        this.enterCpuBluff(cpuDir, playerGuess);
      });
    }
  }

  private enterPlay() {
    const isMashTurn = this.playCycle % 3 === 2;
    this.playCycle++;

    if (isMashTurn) {
      this.enterPocketPressure();
    } else {
      (window as any).qfl?.showDirectionPicker('attack');
      this.scene.events.once('directionPicked', (dir: Direction) => {
        this.chosenDirection = dir;
        this.enterBluff(dir);
      });
    }
  }

  private async enterBluff(direction: Direction) {
    this.phase = 'BLUFF';
    this.store.phase = 'BLUFF';

    await this.delay(420);

    const cpuGuess: Direction = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';

    if (cpuGuess === direction) {
      // CPU read the play — interception animation then CPU gets ball
      this.phase = 'ANIMATE';
      this.store.phase = 'ANIMATE';
      const orderedReceivers = this.chosenDirection === 'RIGHT'
        ? [this.receivers[1], this.receivers[0]]
        : this.receivers;
      await this.animManager.animateBluffIntercepted(
        this.qb, orderedReceivers, this.defenders, this.ball,
        this.scoreManager.fieldPosition
      );
      this.scoreManager.turnover();
      this.store.isPlayerAttacking = false;
      this.scoreManager.startCpuDrive();
      this.resetFormation();
      this.enterPreSnap();
    } else {
      // CPU guessed wrong — go straight to the sweet spot meter
      this.enterAnimate();
    }
  }

  private async enterPocketPressure() {
    this.phase = 'PRESSURE';
    this.store.phase = 'PRESSURE';

    const outcome = await this.mashMeter.runMeter();

    this.phase = 'ANIMATE';
    this.store.phase = 'ANIMATE';

    if (outcome === 'escaped') {
      this.enterAnimate(true);
    } else {
      await this.animManager.animateSack(
        this.qb, this.defenders, this.ball, this.scoreManager.fieldPosition
      );
      this.scoreManager.loseYards(5);
      this.enterPostPlay(false);
    }
  }

  private enterQuestion() {
    this.phase = 'QUESTION';
    this.store.phase = 'QUESTION';

    (window as any).qfl?.showQuestion('standard');

    this.scene.events.once('questionAnswered', async (correct: boolean) => {
      (window as any).qfl?.hideQuestion();
      this.store.totalAnswered++;
      if (correct) {
        this.store.totalCorrect++;
        this.store.streak++;
        // Correct → unlock the play (direction picker or mash turn)
        this.enterPlay();
      } else {
        this.store.streak = 0;
        // Wrong → incomplete pass, lose a down
        this.phase = 'ANIMATE';
        this.store.phase = 'ANIMATE';
        await this.animManager.animateWrong(
          PlayType.SHORT_PASS, this.qb, this.defenders, this.ball,
          this.scoreManager.fieldPosition
        );
        this.scoreManager.incrementDown();
        this.enterPostPlay(false);
      }
    });
  }

  private async enterAnimate(fromMash = false) {
    this.phase = 'ANIMATE';
    this.store.phase = 'ANIMATE';

    const lineOfScrimmage = this.scoreManager.fieldPosition;
    const doublePoints = this.powerUpManager.hasDoublePoints;
    if (doublePoints) this.powerUpManager.consumeDoublePoints();

    this.phase = 'PRESSURE';
    this.store.phase = 'PRESSURE';

    const meterResult = await this.pressureMeter.runMeter(lineOfScrimmage, fromMash);

    this.phase = 'ANIMATE';
    this.store.phase = 'ANIMATE';

    if (meterResult.outcome === 'sacked') {
      await this.animManager.animateWrong(PlayType.QB_RUN, this.qb, this.defenders, this.ball, lineOfScrimmage);
      this.scoreManager.loseYards(5);
      this.enterPostPlay(false);
      return;
    }

    const { playType, config } = this.meterResultToConfig(meterResult);

    const PLAY_LABELS: Record<string, { label: string; color: number }> = {
      [PlayType.HAIL_MARY]: { label: '🔥 HAIL MARY!', color: 0xf97316 },
      [PlayType.DEEP_PASS]:  { label: '🎯 DEEP PASS',  color: 0x22c55e },
      [PlayType.QB_RUN]:     { label: '🏃 QB RUN',     color: 0x94a3b8 },
    };
    const announcement = PLAY_LABELS[playType];
    if (announcement) {
      await this.animManager.showPlayAnnouncement(announcement.label, announcement.color);
    }

    const orderedReceivers = this.chosenDirection === 'RIGHT'
      ? [this.receivers[1], this.receivers[0]]
      : this.receivers;

    // Pre-spawn defenders downfield so they're visible during the throw
    this.skillManager.preSpawn(lineOfScrimmage, config);

    const { carrier } = await this.animManager.animateCatch(
      playType, this.qb, orderedReceivers, this.ball, lineOfScrimmage
    );

    this.phase = 'SKILL';
    this.store.phase = 'SKILL';
    const yards = await this.skillManager.runYac({ carrier, lineOfScrimmage, config, ball: this.ball });
    this.phase = 'ANIMATE';
    this.store.phase = 'ANIMATE';

    this.scoreManager.advanceYards(yards, doublePoints);
    if (this.store.fieldPosition >= 100) await this.animManager.touchdownCelebration();

    this.enterPostPlay(true);
  }

  private meterResultToConfig(result: MeterResult): PlayConfig {
    switch (result.outcome) {
      case 'green':
        return {
          playType: PlayType.HAIL_MARY,
          config: { ...RISK_CONFIG[RiskLevel.RISKY], baseYards: 50 },
        };
      case 'yellow':
        return {
          playType: PlayType.DEEP_PASS,
          config: { ...RISK_CONFIG[RiskLevel.BALANCED], baseYards: 20 },
        };
      case 'red':
      default:
        return {
          playType: PlayType.QB_RUN,
          config: { ...RISK_CONFIG[RiskLevel.SAFE], baseYards: 8 },
        };
    }
  }

  private isDownFailed(): boolean {
    return this.store.down > 2;
  }

  private enterPostPlay(wasCorrect: boolean) {
    this.phase = 'POST_PLAY';
    this.store.phase = 'POST_PLAY';

    if (this.store.fieldPosition >= 100) {
      this.scene.time.delayedCall(1000, () => {
        this.scoreManager.resetAfterScore();
        this.store.isPlayerAttacking = true;
        this.checkPowerUpOrContinue();
      });
      return;
    }

    if (this.isDownFailed()) {
      // Turnover on downs — CPU gets the ball
      this.scoreManager.turnover();
      this.store.isPlayerAttacking = false;
      this.scoreManager.startCpuDrive();
      this.resetFormation();
      this.scene.time.delayedCall(500, () => this.enterPreSnap());
      return;
    }

    this.scene.time.delayedCall(300, () => {
      this.checkPowerUpOrContinue();
    });
  }

  // ─── CPU attacks ─────────────────────────────────────────────────────────────

  private async enterCpuBluff(cpuDir: Direction, playerGuess: Direction) {
    this.phase = 'CPU_BLUFF';
    this.store.phase = 'CPU_BLUFF';

    await this.delay(420);

    if (playerGuess === cpuDir) {
      // Player read the play — defensive interception
      this.phase = 'CPU_ANIMATE';
      this.store.phase = 'CPU_ANIMATE';
      await this.animManager.animateBluffIntercepted(
        this.qb, this.receivers, this.defenders, this.ball,
        this.scoreManager.cpuFieldPos
      );
      this.store.isPlayerAttacking = true;
      this.scoreManager.resetAfterScore();
      this.resetFormation();
      this.enterPreSnap();
    } else {
      this.enterCpuQuestion();
    }
  }

  private async enterCpuQuestion() {
    this.phase = 'CPU_QUESTION';
    this.store.phase = 'CPU_QUESTION';

    await this.delay(700);

    const correct = Math.random() < 0.75;
    if (correct) {
      await this.enterCpuAnimate();
    } else {
      this.scoreManager.cpuIncrementDown();
      this.enterCpuPostPlay();
    }
  }

  private async enterCpuAnimate() {
    this.phase = 'CPU_ANIMATE';
    this.store.phase = 'CPU_ANIMATE';

    const los = this.scoreManager.cpuFieldPos;
    const playType = Math.random() < 0.5 ? PlayType.DEEP_PASS : PlayType.QB_RUN;
    const baseYards = playType === PlayType.DEEP_PASS ? 18 : 7;
    const catchYard = Math.min(los + baseYards, 100);

    await this.animManager.animateCatch(
      playType, this.qb, this.receivers, this.ball, los, catchYard
    );
    this.scoreManager.cpuAdvanceYards(baseYards);

    if (this.store.cpuFieldPosition >= 100) {
      await this.animManager.touchdownCelebration();
      this.store.opponentScore += 6;
      this.store.isPlayerAttacking = true;
      this.scoreManager.resetAfterScore();
      this.resetFormation();
      await this.delay(500);
      this.enterPreSnap();
    } else {
      this.enterCpuPostPlay();
    }
  }

  private enterCpuPostPlay() {
    this.phase = 'POST_PLAY';
    this.store.phase = 'POST_PLAY';

    if (this.scoreManager.isCpuDownFailed()) {
      // CPU out of downs — player gets ball
      this.store.isPlayerAttacking = true;
      this.scoreManager.resetAfterScore();
      this.resetFormation();
      this.scene.time.delayedCall(400, () => this.enterPreSnap());
    } else {
      // CPU gets another down
      this.scene.time.delayedCall(300, () => this.enterPreSnap());
    }
  }

  // ─── Shared helpers ───────────────────────────────────────────────────────────

  private checkPowerUpOrContinue() {
    if (this.store.timeRemaining <= 0) {
      this.gameOver();
      return;
    }

    if (this.powerUpManager.shouldOfferPowerUp()) {
      this.phase = 'POWER_UP';
      this.store.phase = 'POWER_UP';
      (window as any).qfl?.showPowerUp();

      this.scene.events.once('powerUpSelected', (powerUp: string) => {
        this.powerUpManager.applyPowerUp(powerUp);
        this.enterPreSnap();
      });
    } else {
      this.enterPreSnap();
    }
  }

  private gameOver() {
    this.phase = 'GAME_OVER';
    this.store.phase = 'GAME_OVER';
    if (this.clockTimer) {
      this.clockTimer.destroy();
    }
    (window as any).qfl?.showGameOver();
  }

  private delay(ms: number): Promise<void> {
    return new Promise((r) => this.scene.time.delayedCall(ms, r));
  }

  private resetFormation() {
    const fp = this.store.isPlayerAttacking
      ? this.scoreManager.fieldPosition
      : this.scoreManager.cpuFieldPos;
    const cy = Field.fieldHeight / 2;

    // Swap team colours depending on who has the ball
    if (this.store.isPlayerAttacking) {
      this.qb.sprite.setTexture('qb');
      this.receivers[0].sprite.setTexture('wr1');
      if (this.receivers[1]) this.receivers[1].sprite.setTexture('wr2');
      this.defenders[0].sprite.setTexture('def1');
      this.defenders[1].sprite.setTexture('def2');
      if (this.defenders[2]) this.defenders[2].sprite.setTexture('def3');
    } else {
      // CPU attacks — blue team on offence, red team defends
      this.qb.sprite.setTexture('def1');
      this.receivers[0].sprite.setTexture('def2');
      if (this.receivers[1]) this.receivers[1].sprite.setTexture('def3');
      this.defenders[0].sprite.setTexture('wr1');
      this.defenders[1].sprite.setTexture('wr2');
      if (this.defenders[2]) this.defenders[2].sprite.setTexture('qb');
    }

    this.qb.resetPose();
    this.qb.setPosition(fp - 2, cy);
    this.receivers[0].setPosition(fp, cy - 60);
    if (this.receivers[1]) {
      this.receivers[1].setPosition(fp, cy + 60);
    }
    this.defenders[0].setPosition(fp + 5, cy - 40);
    this.defenders[1].setPosition(fp + 5, cy + 40);
    if (this.defenders[2]) {
      this.defenders[2].setPosition(fp + 8, cy);
    }
    this.ball.setPosition(fp - 1, cy);
    this.ball.hide();

    // Pre-populate the YAC gauntlet so defenders are visible from snap time
    if (this.store.isPlayerAttacking) {
      this.skillManager.preSpawn(fp, RISK_CONFIG[RiskLevel.BALANCED]);
    }
  }
}
