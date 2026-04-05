import type { Question } from '../game/quiz/types';

/**
 * Placeholder service for future API integration.
 * Currently loads questions from local JSON.
 * When ported to monorepo, this will call the Quizizz API.
 */
export class GameService {
  static async fetchQuestions(): Promise<Question[]> {
    // Placeholder — in production, this calls the API
    const data = await import('../data/questions.json');
    return data.default as Question[];
  }

  static async submitScore(_score: number, _accuracy: number): Promise<void> {
    // Placeholder — in production, this submits to leaderboard API
    console.log('[GameService] Score submitted (placeholder)');
  }
}
