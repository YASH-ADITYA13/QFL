<script setup lang="ts">
import { useGameStore } from '../stores/gameStore';

const store = useGameStore();

const emit = defineEmits<{
  playAgain: [];
}>();
</script>

<template>
  <div class="gameover-backdrop">
    <div class="gameover-panel">
      <h1 class="title">GAME OVER</h1>
      <div class="final-score">
        <div class="team home">
          <span class="team-label">HOME</span>
          <span class="team-score">{{ store.score }}</span>
        </div>
        <span class="vs">—</span>
        <div class="team away">
          <span class="team-label">AWAY</span>
          <span class="team-score">{{ store.opponentScore }}</span>
        </div>
      </div>
      <div
        class="result"
        :class="{ win: store.score > store.opponentScore, loss: store.score < store.opponentScore }"
      >
        {{ store.score > store.opponentScore ? 'YOU WIN!' : store.score < store.opponentScore ? 'YOU LOSE' : 'TIE GAME' }}
      </div>
      <div class="stats">
        <div class="stat">
          <span class="stat-value">{{ store.accuracy }}%</span>
          <span class="stat-label">Accuracy</span>
        </div>
        <div class="stat">
          <span class="stat-value">{{ store.totalYards }}</span>
          <span class="stat-label">Yards</span>
        </div>
        <div class="stat">
          <span class="stat-value">{{ store.touchdowns }}</span>
          <span class="stat-label">TDs</span>
        </div>
        <div class="stat">
          <span class="stat-value">{{ store.totalCorrect }}/{{ store.totalAnswered }}</span>
          <span class="stat-label">Correct</span>
        </div>
      </div>
      <button class="replay-btn" @click="emit('playAgain')">PLAY AGAIN</button>
    </div>
  </div>
</template>

<style scoped>
.gameover-backdrop {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.85);
  z-index: 50;
}

.gameover-panel {
  text-align: center;
  max-width: 420px;
  width: 90%;
}

.title {
  font-size: 2.5rem;
  font-weight: 900;
  color: #fff;
  margin-bottom: 1.5rem;
  letter-spacing: 0.1em;
}

.final-score {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  margin-bottom: 1rem;
}

.team {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.team-label {
  font-size: 0.75rem;
  color: #9ca3af;
  letter-spacing: 0.1em;
}

.team-score {
  font-size: 3rem;
  font-weight: 900;
}

.home .team-score { color: #f59e0b; }
.away .team-score { color: #60a5fa; }
.vs { font-size: 2rem; color: #6b7280; }

.result {
  font-size: 1.5rem;
  font-weight: 800;
  margin-bottom: 2rem;
  color: #9ca3af;
}

.result.win { color: #22c55e; }
.result.loss { color: #ef4444; }

.stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 2rem;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-value {
  font-size: 1.3rem;
  font-weight: 800;
  color: #fff;
}

.stat-label {
  font-size: 0.7rem;
  color: #9ca3af;
  text-transform: uppercase;
}

.replay-btn {
  font-size: 1.3rem;
  font-weight: 800;
  padding: 0.8rem 2.5rem;
  background: linear-gradient(180deg, #f59e0b, #d97706);
  color: #1a1a2e;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  letter-spacing: 0.1em;
  transition: transform 0.15s;
}

.replay-btn:hover { transform: scale(1.05); }
</style>
