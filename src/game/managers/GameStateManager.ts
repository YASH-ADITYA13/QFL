import Phaser from 'phaser';
import { ScoreManager } from './ScoreManager';
import { AnimationManager } from './AnimationManager';
import { PowerUpManager } from './PowerUpManager';
import { PlayType, PLAY_DIFFICULTY, PLAY_YARDS } from '../quiz/types';
import { Quarterback } from '../entities/Quarterback';
import { Receiver } from '../entities/Receiver';
import { Defender } from '../entities/Defender';
import { Football } from '../entities/Football';
import { Field } from '../entities/Field';

type GamePhase = 'PRE_SNAP' | 'QUESTION' | 'ANIMATE' | 'POST_PLAY' | 'POWER_UP' | 'GAME_OVER';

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

    // Listen for play selection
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

      await this.animManager.animateCorrect(
        this.currentPlay!,
        this.qb,
        this.receivers,
        this.ball,
        this.scoreManager.fieldPosition
      );

      const yards = PLAY_YARDS[this.currentPlay!];
      this.scoreManager.advanceYards(yards, doublePoints);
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
