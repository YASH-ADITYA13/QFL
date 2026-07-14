import Phaser from 'phaser';
import { ScoreManager } from './ScoreManager';
import { AnimationManager } from './AnimationManager';
import { PowerUpManager } from './PowerUpManager';
import { SkillPlayManager } from './SkillPlayManager';
import { PressureMeterManager } from './PressureMeterManager';
import { KickMeterManager } from './KickMeterManager';
import { PlayType, PLAY_DIFFICULTY, RiskLevel, RISK_CONFIG, PLAY_RISK, PLAY_NEEDLE_HZ } from '../quiz/types';
import { Quarterback } from '../entities/Quarterback';
import { Receiver } from '../entities/Receiver';
import { Defender } from '../entities/Defender';
import { Football } from '../entities/Football';
import { Field } from '../entities/Field';

type GamePhase = 'PRE_SNAP' | 'QUESTION' | 'ANIMATE' | 'PRESSURE' | 'SKILL' | 'POST_PLAY' | 'POWER_UP' | 'GAME_OVER';

export class GameStateManager {
  private scene: Phaser.Scene;
  private scoreManager: ScoreManager;
  private animManager: AnimationManager;
  private powerUpManager: PowerUpManager;
  private store: any;
  private phase: GamePhase = 'PRE_SNAP';
  private currentPlay: PlayType | null = null;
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

    // Reset entity positions
    this.resetFormation();

    // Update field markers
    this.field.drawMarkers(
      this.scoreManager.fieldPosition,
      this.scoreManager.firstDownLine
    );

    // Pan camera to line of scrimmage
    const targetX = Field.yardToPixel(this.scoreManager.fieldPosition) - this.scene.cameras.main.width / 2;
    this.scene.tweens.add({
      targets: this.scene.cameras.main,
      scrollX: Math.max(0, targetX),
      duration: 500,
      ease: 'Power2',
    });

    // Show play selector via Vue bridge
    (window as any).qfl?.showPlaySelector();

    // Listen for play selection — risk is derived from the play type
    this.scene.events.once('playSelected', (play: PlayType) => {
      this.currentPlay = play;
      this.enterQuestion();
    });
  }

  private enterQuestion() {
    this.phase = 'QUESTION';
    this.store.phase = 'QUESTION';

    const difficulty = PLAY_DIFFICULTY[this.currentPlay!];
    (window as any).qfl?.showQuestion(difficulty);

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

    if (correct) {
      const doublePoints = this.powerUpManager.hasDoublePoints;
      if (doublePoints) this.powerUpManager.consumeDoublePoints();

      const lineOfScrimmage = this.scoreManager.fieldPosition;

      // ── Field Goal: two-tap kick meter, no YAC run ───────────────────
      if (this.currentPlay === PlayType.FIELD_GOAL) {
        this.phase = 'SKILL';
        this.store.phase = 'SKILL';
        const kickResult = await this.kickMeter.runKick(lineOfScrimmage);
        this.phase = 'ANIMATE';
        this.store.phase = 'ANIMATE';

        if (kickResult === 'made') {
          this.showFeedback('FIELD GOAL!', 0xf59e0b);
          this.scoreManager.fieldGoal();
        } else {
          this.showFeedback('NO GOOD', 0xef4444);
          this.scoreManager.turnover();
          this.scoreManager.resetAfterScore();
        }
        this.enterPostPlay(true);
        return;
      }

      const isPass = this.currentPlay !== PlayType.QB_RUN;

      // ── Pocket pressure meter (pass plays only) ──────────────────────
      if (isPass) {
        this.phase = 'PRESSURE';
        this.store.phase = 'PRESSURE';

        const defaultDepths: Record<PlayType, number> = {
          [PlayType.SHORT_PASS]:  Math.min(lineOfScrimmage + 8,  100),
          [PlayType.DEEP_PASS]:   Math.min(lineOfScrimmage + 20, 100),
          [PlayType.HAIL_MARY]:   Math.min(lineOfScrimmage + 45, 100),
          [PlayType.QB_RUN]:      lineOfScrimmage,
          [PlayType.FIELD_GOAL]:  lineOfScrimmage,
        };
        const throwDepth = defaultDepths[this.currentPlay!];
        const needleHz = PLAY_NEEDLE_HZ[this.currentPlay!];
        const meterResult = await this.pressureMeter.runMeter(throwDepth, needleHz);

        this.phase = 'ANIMATE';
        this.store.phase = 'ANIMATE';

        if (meterResult.outcome === 'sacked') {
          await this.animManager.animateWrong(PlayType.QB_RUN, this.qb, this.defenders, this.ball, lineOfScrimmage);
          this.scoreManager.loseYards(5);
          this.enterPostPlay(false);
          return;
        }
        if (meterResult.outcome === 'incomplete') {
          await this.animManager.animateWrong(this.currentPlay!, this.qb, this.defenders, this.ball, lineOfScrimmage);
          this.scoreManager.incrementDown();
          this.enterPostPlay(false);
          return;
        }

        // Green or yellow — animate the catch at the (possibly reduced) depth
        const { carrier } = await this.animManager.animateCatch(
          this.currentPlay!, this.qb, this.receivers, this.ball, lineOfScrimmage,
          meterResult.catchYard
        );
        this.phase = 'SKILL';
        this.store.phase = 'SKILL';
        const yards = await this.skillManager.runYac({
          carrier,
          lineOfScrimmage,
          config: RISK_CONFIG[PLAY_RISK[this.currentPlay!]],
        });
        this.phase = 'ANIMATE';
        this.store.phase = 'ANIMATE';
        this.scoreManager.advanceYards(yards, doublePoints);
        if (this.store.fieldPosition >= 100) await this.animManager.touchdownCelebration();
      } else {
        // ── QB Run: no pressure meter, hand off straight to YAC run ────
        const { carrier } = await this.animManager.animateCatch(
          this.currentPlay!, this.qb, this.receivers, this.ball, lineOfScrimmage
        );
        this.phase = 'SKILL';
        this.store.phase = 'SKILL';
        const yards = await this.skillManager.runYac({
          carrier,
          lineOfScrimmage,
          config: RISK_CONFIG[PLAY_RISK[this.currentPlay!]],
        });
        this.phase = 'ANIMATE';
        this.store.phase = 'ANIMATE';
        this.scoreManager.advanceYards(yards, doublePoints);
        if (this.store.fieldPosition >= 100) await this.animManager.touchdownCelebration();
      }
    } else {
      if (this.currentPlay === PlayType.FIELD_GOAL) {
        // Blocked field goal — turnover
        this.showFeedback('BLOCKED!', 0xef4444);
        this.scoreManager.turnover();
        this.scoreManager.resetAfterScore();
      } else {
        await this.animManager.animateWrong(
          this.currentPlay!,
          this.qb,
          this.defenders,
          this.ball,
          this.scoreManager.fieldPosition
        );

        if (this.currentPlay === PlayType.QB_RUN) {
          this.scoreManager.loseYards(5);
        } else {
          this.scoreManager.incrementDown();
        }
      }
    }

    this.enterPostPlay(correct);
  }

  private enterPostPlay(wasCorrect: boolean) {
    this.phase = 'POST_PLAY';
    this.store.phase = 'POST_PLAY';

    // Check touchdown
    if (this.store.fieldPosition >= 100) {
      // Reset after TD
      this.scene.time.delayedCall(1000, () => {
        this.scoreManager.resetAfterScore();
        this.checkPowerUpOrContinue();
      });
      return;
    }

    // Check turnover on downs
    if (this.scoreManager.isFourthDownFailed()) {
      if (this.hasExtraDown && this.store.down === 5) {
        // Extra down used
        this.hasExtraDown = false;
      } else {
        // Turnover
        this.scoreManager.turnover();
        this.scoreManager.resetAfterScore();
        this.scene.time.delayedCall(500, () => {
          this.checkPowerUpOrContinue();
        });
        return;
      }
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
        if (powerUp === 'extra_down') {
          this.hasExtraDown = true;
        } else {
          this.powerUpManager.applyPowerUp(powerUp);
        }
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
      cam.scrollX + cam.width / 2,
      cam.scrollY + cam.height / 2,
      text,
      {
        fontSize: '40px',
        fontFamily: 'monospace',
        color: `#${color.toString(16).padStart(6, '0')}`,
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 5,
      }
    );
    t.setOrigin(0.5);
    t.setDepth(200);
    t.setScrollFactor(0);
    this.scene.tweens.add({
      targets: t,
      scaleX: 1.3,
      scaleY: 1.3,
      alpha: 0,
      duration: 1200,
      ease: 'Power2',
      onComplete: () => t.destroy(),
    });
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
