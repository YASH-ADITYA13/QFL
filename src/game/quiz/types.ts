export interface Question {
  question_number: number;
  question: string;
  question_image: { type: string; url: string } | null;
  options: Record<string, string>;
  option_images: Record<string, string>;
  correct_answer: number;
}

export enum Difficulty {
  STANDARD = 'standard',
  HARD = 'hard',
  EXTREME = 'extreme',
}

export enum PlayType {
  SHORT_PASS = 'SHORT_PASS',
  DEEP_PASS = 'DEEP_PASS',
  HAIL_MARY = 'HAIL_MARY',
  QB_RUN = 'QB_RUN',
  FIELD_GOAL = 'FIELD_GOAL',
}

export const PLAY_DIFFICULTY: Record<PlayType, Difficulty> = {
  [PlayType.SHORT_PASS]: Difficulty.STANDARD,
  [PlayType.DEEP_PASS]: Difficulty.HARD,
  [PlayType.HAIL_MARY]: Difficulty.EXTREME,
  [PlayType.QB_RUN]: Difficulty.STANDARD,
  [PlayType.FIELD_GOAL]: Difficulty.STANDARD,
};

export const PLAY_YARDS: Record<PlayType, number> = {
  [PlayType.SHORT_PASS]: 10,
  [PlayType.DEEP_PASS]: 25,
  [PlayType.HAIL_MARY]: 50,
  [PlayType.QB_RUN]: 10,
  [PlayType.FIELD_GOAL]: 0, // scoring handled separately
};

export enum RiskLevel {
  SAFE = 'SAFE',
  BALANCED = 'BALANCED',
  RISKY = 'RISKY',
}

/**
 * Tuning for the after-catch (YAC) run, scaled by the player's risk choice.
 * Scored yards always equal where the carrier actually stops (floored at
 * baseYards), so risk differentiates via catch depth, gauntlet density, and
 * time — never a hidden score multiplier.
 */
export interface RiskConfig {
  /** Minimum yards banked from the catch (floor for the run outcome). */
  baseYards: number;
  /** Number of static defenders in the gauntlet. */
  defenderCount: number;
  /** Vertical spread of defender lanes (px). Smaller = tighter, harder. */
  laneSpread: number;
  /** How long the run lasts before yards lock (ms). */
  runTimeMs: number;
}

export const RISK_CONFIG: Record<RiskLevel, RiskConfig> = {
  [RiskLevel.SAFE]: {
    baseYards: 4,
    defenderCount: 3,
    laneSpread: 140,
    runTimeMs: 3500,
  },
  [RiskLevel.BALANCED]: {
    baseYards: 7,
    defenderCount: 4,
    laneSpread: 100,
    runTimeMs: 4500,
  },
  [RiskLevel.RISKY]: {
    baseYards: 10,
    defenderCount: 6,
    laneSpread: 70,
    runTimeMs: 5500,
  },
};

/** Risk level baked into each play — no separate dial needed. */
export const PLAY_RISK: Record<PlayType, RiskLevel> = {
  [PlayType.SHORT_PASS]:  RiskLevel.SAFE,
  [PlayType.QB_RUN]:      RiskLevel.SAFE,
  [PlayType.DEEP_PASS]:   RiskLevel.BALANCED,
  [PlayType.FIELD_GOAL]:  RiskLevel.BALANCED,
  [PlayType.HAIL_MARY]:   RiskLevel.RISKY,
};

/** Pressure-meter needle speed (Hz) per play — slow for safe plays, fast for risky. */
export const PLAY_NEEDLE_HZ: Record<PlayType, number> = {
  [PlayType.SHORT_PASS]:  0.55,
  [PlayType.QB_RUN]:      0.55,
  [PlayType.DEEP_PASS]:   0.85,
  [PlayType.FIELD_GOAL]:  0.85,
  [PlayType.HAIL_MARY]:   1.35,
};
