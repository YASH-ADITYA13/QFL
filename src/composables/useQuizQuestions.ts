import { ref } from 'vue';
import type { Question } from '../game/quiz/types';
import { Difficulty } from '../game/quiz/types';
import questionsData from '../data/questions.json';

interface QuestionBank {
  [Difficulty.STANDARD]: Question[];
  [Difficulty.HARD]: Question[];
  [Difficulty.EXTREME]: Question[];
}

export function useQuizQuestions() {
  const usedIds = ref<Set<number>>(new Set());

  const bank: QuestionBank = {
    [Difficulty.STANDARD]: (questionsData as Question[]).filter(
      (_, i) => i < 20
    ),
    [Difficulty.HARD]: (questionsData as Question[]).filter(
      (_, i) => i >= 20 && i < 40
    ),
    [Difficulty.EXTREME]: (questionsData as Question[]).filter(
      (_, i) => i >= 40
    ),
  };

  function getQuestion(difficulty: Difficulty): Question | null {
    const pool = bank[difficulty].filter(
      (q) => !usedIds.value.has(q.question_number)
    );
    if (pool.length === 0) {
      // Reset used IDs for this difficulty if exhausted
      bank[difficulty].forEach((q) => usedIds.value.delete(q.question_number));
      return getQuestion(difficulty);
    }
    const q = pool[Math.floor(Math.random() * pool.length)];
    usedIds.value.add(q.question_number);
    return q;
  }

  function reset() {
    usedIds.value.clear();
  }

  return { getQuestion, reset };
}
