<script setup lang="ts">
import { useGameStore } from '../stores/gameStore';

const store = useGameStore();
</script>

<template>
  <div class="hud">
    <div class="hud-left">
      <div class="hud-item score">
        <span class="label">HOME</span>
        <span class="value">{{ store.score }}</span>
      </div>
      <div class="hud-item score opponent">
        <span class="label">AWAY</span>
        <span class="value">{{ store.opponentScore }}</span>
      </div>
    </div>
    <div class="hud-center">
      <div class="hud-item clock">
        <span class="label">Q{{ store.quarter }}</span>
        <span class="value">{{ store.timeDisplay }}</span>
      </div>
    </div>
    <div class="hud-right">
      <div class="hud-item">
        <span class="label">DOWN</span>
        <span class="value">{{ store.down }}&amp;{{ store.yardsToFirst }}</span>
      </div>
      <div class="hud-item">
        <span class="label">BALL ON</span>
        <span class="value">{{ store.fieldPosition > 50 ? 100 - store.fieldPosition : store.fieldPosition }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hud {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 16px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.85), rgba(0, 0, 0, 0.5));
  z-index: 10;
  pointer-events: none;
}

.hud-left, .hud-right {
  display: flex;
  gap: 16px;
}

.hud-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.label {
  font-size: 0.65rem;
  color: #9ca3af;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.value {
  font-size: 1.4rem;
  font-weight: 800;
  color: #fff;
}

.score .value {
  color: #f59e0b;
}

.opponent .value {
  color: #60a5fa;
}

.clock .value {
  font-variant-numeric: tabular-nums;
}
</style>
