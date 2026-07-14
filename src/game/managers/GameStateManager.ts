import Phaser from 'phaser';
import { ScoreManager } from './ScoreManager';
import { AnimationManager } from './AnimationManager';
import { PowerUpManager } from './PowerUpManager';
import { SkillPlayManager } from './SkillPlayManager';
import { PressureMeterManager } from './PressureMeterManager';
import type { MeterResult } from './PressureMeterManager';
import { KickMeterManager } from './KickMeterManager';
import { PlayType, PLAY_DIFFICULTY, RiskLevel, RISK_CONFIG } from '../quiz/types';
import type { Direction, RiskConfig } from '../quiz/types';
import { Quarterback } from '../entities/Quarterback';
import { Receiver } from '../entities/Receiver';
import { Defender } from '../entities/Defender';
import { Football } from '../entities/Football';
import { Field } from '../entities/Field';


type GamePhase = 'PRE_SNAP' | 'BLUFF' | 'QUESTION' | 'ANIMATE' | 'PRESSURE' | 'SKILL' | 'POST_PLAY' | 'POWER_UP' | 'GAME_OVER';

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

  private enterPreSnap() {
    this.phase = 'PRE_SNAP';
    this.store.phase = 'PRE_SNAP';

    this.resetFormation();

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

    // Show direction picker — attacker chooses left or right
    (window as any).qfl?.showDirectionPicker();

    this.scene.events.once('directionPicked', (direction: Direction) => {
      this.enterBluff(direction);
    });
  }

  private async enterBluff(direction: Direction) {
    this.phase = 'BLUFF';
    this.store.phase = 'BLUFF';

    // Brief delay so the DirectionPicker confirmation animation is visible
    await this.delay(420);

    const cpuGuess: Direction = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';

    if (cpuGuess === direction) {
      // CPU read the play — show interception animation then turnover
      this.phase = 'ANIMATE';
      this.store.phase = 'ANIMATE';
      await this.animManager.animateBluffIntercepted(
        this.qb, this.receivers, this.defenders, this.ball,
        this.scoreManager.fieldPosition
      );
      this.scoreManager.turnover();
      this.scoreManager.resetAfterScore();
      this.enterPostPlay(false);
    } else {
      // CPU guessed wrong — attacker gets to run the play
      this.enterQuestion();
    }
  }

  private enterQuestion() {
    this.phase = 'QUESTION';
    this.store.phase = 'QUESTION';

    // All plays go through STANDARD difficulty now — play type is determined by meter accuracy
    (window as any).qfl?.showQuestion('standard');

    this.scene.events.once('questionAnswered', (correct: boolean) => {
      (window as any).qfl?.hideQuestion();
      this.store.totalAnswered++;
      if (correct) {
        this.store.totalCorrect++;
        this.store.streak++;
      } else {
        this.store.streak = 0;
      }
      this.enterAnimate(correct);
    });
  }

  private async enterAnimate(correct: boolean) {
    this.phase = 'ANIMATE';
    this.store.phase = 'ANIMATE';

    const lineOfScrimmage = this.scoreManager.fieldPosition;

    if (correct) {
      const doublePoints = this.powerUpManager.hasDoublePoints;
      if (doublePoints) this.powerUpManager.consumeDoublePoints();

      // All plays run through the pressure meter — needle position determines play type
      this.phase = 'PRESSURE';
      this.store.phase = 'PRESSURE';

      const throwDepth = Math.min(lineOfScrimmage + 45, 100); // max possible depth
      const meterResult = await this.pressureMeter.runMeter(throwDepth);

      this.phase = 'ANIMATE';
      this.store.phase = 'ANIMATE';

      if (meterResult.outcome === 'sacked') {
        await this.animManager.animateWrong(PlayType.QB_RUN, this.qb, this.defenders, this.ball, lineOfScrimmage);
        this.scoreManager.loseYards(5);
        this.enterPostPlay(false);
        return;
      }

      // Derive play type + run config from outcome zone
      const { playType, config } = this.meterResultToConfig(meterResult);

      const { carrier } = await this.animManager.animateCatch(
        playType, this.qb, this.receivers, this.ball, lineOfScrimmage,
        meterResult.catchYard
      );

      this.phase = 'SKILL';
      this.store.phase = 'SKILL';
      const yards = await this.skillManager.runYac({ carrier, lineOfScrimmage, config });
      this.phase = 'ANIMATE';
      this.store.phase = 'ANIMATE';

      this.scoreManager.advanceYards(yards, doublePoints);
      if (this.store.fieldPosition >= 100) await this.animManager.touchdownCelebration();

    } else {
      // Wrong answer — incomplete, down advances
      await this.animManager.animateWrong(
        PlayType.SHORT_PASS, this.qb, this.defenders, this.ball, lineOfScrimmage
      );
      this.scoreManager.incrementDown();
    }

    this.enterPostPlay(correct);
  }

  /**
   * Derive play type and YAC config from the meter outcome zone:
   *   green  → Hail Mary  (6 defenders, tight)
   *   yellow → Deep Pass  (4 defenders, medium)
   *   red    → QB Run     (3 defenders, open)
   */
  private meterResultToConfig(result: MeterResult): PlayConfig {
    switch (result.outcome) {
      case 'green':
        return {
          playType: PlayType.HAIL_MARY,
          config: { ...RISK_CONFIG[RiskLevel.RISKY], baseYards: 45 },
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

  /** 2-down rule: turnover on downs after down > 2. */
  private isDownFailed(): boolean {
    return this.store.down > 2;
  }

  private enterPostPlay(wasCorrect: boolean) {
    this.phase = 'POST_PLAY';
    this.store.phase = 'POST_PLAY';

    if (this.store.fieldPosition >= 100) {
      this.scene.time.delayedCall(1000, () => {
        this.scoreManager.resetAfterScore();
        this.checkPowerUpOrContinue();
      });
      return;
    }

    if (this.isDownFailed()) {
      this.scoreManager.turnover();
      this.scoreManager.resetAfterScore();
      this.scene.time.delayedCall(500, () => {
        this.checkPowerUpOrContinue();
      });
      return;
    }

    this.scene.time.delayedCall(300, () => {
      this.checkPowerUpOrContinue();
    });
  }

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

  private showFeedback(text: string, color: number) {
    const cam = this.scene.cameras.main;
    const t = this.scene.add.text(
      cam.width / 2,
      cam.height / 2,
      text,
      {
        fontSize: '44px',
        fontFamily: 'Arial Black, monospace',
        color: `#${color.toString(16).padStart(6, '0')}`,
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 6,
      }
    );
    t.setOrigin(0.5);
    t.setDepth(300);
    t.setScrollFactor(0);
    this.scene.tweens.add({
      targets: t,
      scaleX: 1.3,
      scaleY: 1.3,
      alpha: 0,
      duration: 1000,
      ease: 'Power2',
      onComplete: () => t.destroy(),
    });
  }

  private delay(ms: number): Promise<void> {
    return new Promise((r) => this.scene.time.delayedCall(ms, r));
  }

  private resetFormation() {
    const fp = this.scoreManager.fieldPosition;
    const cy = Field.fieldHeight / 2;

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
  }
}
