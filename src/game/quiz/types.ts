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
}

export const PLAY_DIFFICULTY: Record<PlayType, Difficulty> = {
  [PlayType.SHORT_PASS]: Difficulty.STANDARD,
  [PlayType.DEEP_PASS]: Difficulty.HARD,
  [PlayType.HAIL_MARY]: Difficulty.EXTREME,
  [PlayType.QB_RUN]: Difficulty.STANDARD,
};

export const PLAY_YARDS: Record<PlayType, number> = {
  [PlayType.SHORT_PASS]: 10,
  [PlayType.DEEP_PASS]: 25,
  [PlayType.HAIL_MARY]: 50,
  [PlayType.QB_RUN]: 10,
};
