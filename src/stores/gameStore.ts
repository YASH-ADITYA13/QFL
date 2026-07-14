import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { PlayType } from '../game/quiz/types';

export type GamePhase =
  | 'TITLE'
  | 'PRE_SNAP'
  | 'BLUFF'
  | 'QUESTION'
  | 'ANIMATE'
  | 'PRESSURE'
  | 'SKILL'
  | 'POST_PLAY'
  | 'POWER_UP'
  | 'GAME_OVER'
  | 'CPU_PRE_SNAP'
  | 'CPU_BLUFF'
  | 'CPU_QUESTION'
  | 'CPU_ANIMATE';

export interface GameState {
  score: number;
  opponentScore: number;
  down: number;
  yardsToFirst: number;
  fieldPosition: number;
  phase: GamePhase;
  quarter: number;
  timeRemaining: number;
  streak: number;
  totalCorrect: number;
  totalAnswered: number;
  touchdowns: number;
  turnovers: number;
  selectedPlay: PlayType | null;
  activePowerUp: string | null;
}

export const useGameStore = defineStore('game', () => {
  const score = ref(0);
  const opponentScore = ref(0);
  const down = ref(1);
  const yardsToFirst = ref(10);
  const fieldPosition = ref(20); // own 20-yard line
  const phase = ref<GamePhase>('TITLE');
  const quarter = ref(1);
  const timeRemaining = ref(300); // 5 minutes in seconds
  const streak = ref(0);
  const totalCorrect = ref(0);
  const totalAnswered = ref(0);
  const touchdowns = ref(0);
  const turnovers = ref(0);
  const selectedPlay = ref<PlayType | null>(null);
  const activePowerUp = ref<string | null>(null);
  const isPlayerAttacking = ref(true);
  const cpuFieldPosition = ref(20);
  const cpuDown = ref(1);

  const accuracy = computed(() =>
    totalAnswered.value === 0 ? 0 : Math.round((totalCorrect.value / totalAnswered.value) * 100)
  );

  const totalYards = computed(() => fieldPosition.value - 20);

  const timeDisplay = computed(() => {
    const mins = Math.floor(timeRemaining.value / 60);
    const secs = timeRemaining.value % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  });

  function reset() {
    score.value = 0;
    opponentScore.value = 0;
    down.value = 1;
    yardsToFirst.value = 10;
    fieldPosition.value = 20;
    phase.value = 'PRE_SNAP';
    quarter.value = 1;
    timeRemaining.value = 300;
    streak.value = 0;
    totalCorrect.value = 0;
    totalAnswered.value = 0;
    touchdowns.value = 0;
    turnovers.value = 0;
    selectedPlay.value = null;
    activePowerUp.value = null;
    isPlayerAttacking.value = true;
    cpuFieldPosition.value = 20;
    cpuDown.value = 1;
  }

  return {
    score,
    opponentScore,
    down,
    yardsToFirst,
    fieldPosition,
    phase,
    quarter,
    timeRemaining,
    streak,
    totalCorrect,
    totalAnswered,
    touchdowns,
    turnovers,
    selectedPlay,
    activePowerUp,
    isPlayerAttacking,
    cpuFieldPosition,
    cpuDown,
    accuracy,
    totalYards,
    timeDisplay,
    reset,
  };
});
