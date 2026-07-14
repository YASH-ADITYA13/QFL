import type { GamePhase } from '../../stores/gameStore';

export interface ScoreState {
  score: number;
  opponentScore: number;
  down: number;
  yardsToFirst: number;
  fieldPosition: number;
  touchdowns: number;
  turnovers: number;
}

export class ScoreManager {
  private store: any; // Pinia store via window bridge

  constructor() {
    this.store = (window as any).qfl?.gameStore;
  }

  advanceYards(yards: number, doublePoints: boolean) {
    const s = this.store;
    s.fieldPosition = Math.min(s.fieldPosition + yards, 100);
    s.yardsToFirst -= yards;

    if (s.fieldPosition >= 100) {
      this.touchdown(doublePoints);
      return;
    }

    if (s.yardsToFirst <= 0) {
      // First down
      s.down = 1;
      s.yardsToFirst = Math.min(10, 100 - s.fieldPosition);
      const points = doublePoints ? 2 : 1;
      s.score += points;
    }
  }

  loseYards(yards: number) {
    const s = this.store;
    s.fieldPosition = Math.max(s.fieldPosition - yards, 1);
    s.down++;
  }

  incrementDown() {
    this.store.down++;
  }

  touchdown(doublePoints: boolean) {
    const s = this.store;
    const points = doublePoints ? 12 : 6;
    s.score += points;
    s.touchdowns++;
    s.fieldPosition = 100;
  }

  extraPoint() {
    this.store.score += 1;
  }

  fieldGoal() {
    this.store.score += 3;
    this.store.touchdowns++;
    this.resetAfterScore();
  }

  turnover() {
    const s = this.store;
    s.turnovers++;
    s.opponentScore += 3; // Opponent FG
  }

  resetAfterScore() {
    const s = this.store;
    s.fieldPosition = 20;
    s.down = 1;
    s.yardsToFirst = 10;
  }

  isFourthDownFailed(): boolean {
    return this.store.down > 4;
  }

  isExtraDown(): boolean {
    return this.store.down > 4 && this.store.down <= 5;
  }

  get fieldPosition(): number {
    return this.store.fieldPosition;
  }

  get down(): number {
    return this.store.down;
  }

  get firstDownLine(): number {
    return Math.min(this.store.fieldPosition + this.store.yardsToFirst, 100);
  }
}
