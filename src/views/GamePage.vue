<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useGameStore } from '../stores/gameStore';
import { useQuizQuestions } from '../composables/useQuizQuestions';
import { GameManager } from '../game/GameManager';
import type { Direction } from '../game/quiz/types';
import type { Question } from '../game/quiz/types';
import HUD from '../components/HUD.vue';
import DirectionPicker from '../components/DirectionPicker.vue';
import QuestionPanel from '../components/QuestionPanel.vue';
import PowerUpSelector from '../components/PowerUpSelector.vue';
import GameOverOverlay from '../components/GameOverOverlay.vue';

const router = useRouter();
const store = useGameStore();
const { getQuestion, reset: resetQuestions } = useQuizQuestions();

const showDirectionPicker = ref<'attack' | 'defend' | false>(false);
const showQuestion = ref(false);
const showPowerUp = ref(false);
const currentQuestion = ref<Question | null>(null);
const questionTimeLimit = ref(15);
const useFiftyFifty = ref(false);

let gameManager: GameManager | null = null;

// Bridge callbacks set on window for Phaser → Vue communication
function setupBridge() {
  (window as any).qfl = {
    showDirectionPicker: (mode: 'attack' | 'defend' = 'attack') => {
      showDirectionPicker.value = mode;
    },
    hideDirectionPicker: () => {
      showDirectionPicker.value = false;
    },
    showQuestion: (difficulty: string) => {
      const q = getQuestion(difficulty as any);
      if (!q) return;
      currentQuestion.value = q;
      questionTimeLimit.value = store.activePowerUp === 'time_freeze' ? 30 : 15;
      useFiftyFifty.value = store.activePowerUp === 'fifty_fifty';
      showQuestion.value = true;
    },
    hideQuestion: () => {
      showQuestion.value = false;
      currentQuestion.value = null;
      useFiftyFifty.value = false;
    },
    showPowerUp: () => {
      showPowerUp.value = true;
    },
    showGameOver: () => {
      store.phase = 'GAME_OVER';
    },
    gameStore: store,
  };
}

function onDirectionSelected(payload: { direction: Direction }) {
  showDirectionPicker.value = false;
  const scene = gameManager?.getScene();
  if (scene) {
    scene.events.emit('directionPicked', payload.direction);
  }
}

function onAnswer(optionIndex: number) {
  if (!currentQuestion.value) return;
  const correct = optionIndex === currentQuestion.value.correct_answer;
  showQuestion.value = false;
  // Consume power-ups
  if (store.activePowerUp === 'fifty_fifty' || store.activePowerUp === 'time_freeze') {
    store.activePowerUp = null;
  }
  const scene = gameManager?.getScene();
  if (scene) {
    scene.events.emit('questionAnswered', correct);
  }
}

function onTimeout() {
  showQuestion.value = false;
  const scene = gameManager?.getScene();
  if (scene) {
    scene.events.emit('questionAnswered', false);
  }
}

function onPowerUpSelected(powerUp: string) {
  showPowerUp.value = false;
  store.activePowerUp = powerUp;
  if (powerUp === 'extra_down') {
    // Extra down is applied immediately
    store.activePowerUp = null;
  }
  const scene = gameManager?.getScene();
  if (scene) {
    scene.events.emit('powerUpSelected', powerUp);
  }
}

function onPlayAgain() {
  store.reset();
  resetQuestions();
  gameManager?.destroy();
  gameManager = new GameManager();
  gameManager.init('game-container');
}

onMounted(() => {
  store.reset();
  resetQuestions();
  setupBridge();
  gameManager = new GameManager();
  gameManager.init('game-container');
});

onUnmounted(() => {
  gameManager?.destroy();
  delete (window as any).qfl;
});
</script>

<template>
  <div class="game-page">
    <div id="game-container" />
    <div id="ui-overlay">
      <HUD />
      <DirectionPicker
        v-if="showDirectionPicker"
        :mode="(showDirectionPicker as 'attack' | 'defend')"
        @select="onDirectionSelected"
      />
      <QuestionPanel
        v-if="showQuestion && currentQuestion"
        :question="currentQuestion"
        :time-limit="questionTimeLimit"
        :fifty-fifty="useFiftyFifty"
        @answer="onAnswer"
        @timeout="onTimeout"
      />
      <PowerUpSelector v-if="showPowerUp" @select="onPowerUpSelected" />
      <GameOverOverlay v-if="store.phase === 'GAME_OVER'" @play-again="onPlayAgain" />
    </div>
  </div>
</template>

<style scoped>
.game-page {
  width: 100%;
  height: 100%;
  position: relative;
  background: #0a0a0a;
}

#game-container {
  width: 100%;
  height: 100%;
}

#game-container canvas {
  display: block;
}

#ui-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

#ui-overlay > * {
  pointer-events: auto;
}
</style>
