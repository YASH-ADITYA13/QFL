export class PowerUpManager {
  private store: any;

  constructor() {
    this.store = (window as any).qfl?.gameStore;
  }

  /** Check if player earned a power-up (every 3 correct in a row) */
  shouldOfferPowerUp(): boolean {
    return this.store.streak > 0 && this.store.streak % 3 === 0;
  }

  applyPowerUp(powerUp: string) {
    switch (powerUp) {
      case 'extra_down':
        // Allow a 5th down — handled in state machine
        break;
      case 'double_points':
      case 'fifty_fifty':
      case 'time_freeze':
        // These are stored in gameStore.activePowerUp and consumed during question/scoring
        this.store.activePowerUp = powerUp;
        break;
    }
  }

  get hasDoublePoints(): boolean {
    return this.store.activePowerUp === 'double_points';
  }

  consumeDoublePoints() {
    if (this.store.activePowerUp === 'double_points') {
      this.store.activePowerUp = null;
    }
  }
}
