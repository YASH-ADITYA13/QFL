<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import type { Direction } from '../game/quiz/types';

const props = withDefaults(defineProps<{ mode?: 'attack' | 'defend' }>(), { mode: 'attack' });

const emit = defineEmits<{
  select: [payload: { direction: Direction }];
}>();

const chosen = ref<Direction | null>(null);

const title   = computed(() => props.mode === 'defend' ? 'READ THE PLAY'             : 'CALL YOUR PLAY');
const hint    = computed(() => props.mode === 'defend' ? 'Guess their direction · ↑ / ↓' : 'Choose your receiver · ↑ / ↓');
const accent  = computed(() => props.mode === 'defend' ? '#3b82f6' : '#f59e0b');

function pick(dir: Direction) {
  if (chosen.value) return; // already animating
  chosen.value = dir;
  // Brief confirmation animation, then emit
  setTimeout(() => emit('select', { direction: dir }), 320);
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') pick('LEFT');
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') pick('RIGHT');
}

onMounted(() => window.addEventListener('keydown', onKeyDown));
onUnmounted(() => window.removeEventListener('keydown', onKeyDown));
</script>

<template>
  <div class="dp-backdrop">
    <div class="dp-panel">
      <div class="dp-title" :style="{ color: accent }">{{ title }}</div>
      <div class="dp-hint">{{ hint }}</div>

      <div class="dp-buttons">
        <button
          class="dp-btn dp-left"
          :class="{ chosen: chosen === 'LEFT', unchosen: chosen === 'RIGHT' }"
          :style="chosen !== 'RIGHT' && chosen !== 'LEFT' ? { '--dp-accent': accent } : {}"
          @click="pick('LEFT')"
        >
          <span class="dp-arrow">↑</span>
          <span class="dp-label">Split End</span>
        </button>

        <button
          class="dp-btn dp-right"
          :class="{ chosen: chosen === 'RIGHT', unchosen: chosen === 'LEFT' }"
          :style="chosen !== 'LEFT' && chosen !== 'RIGHT' ? { '--dp-accent': accent } : {}"
          @click="pick('RIGHT')"
        >
          <span class="dp-arrow">↓</span>
          <span class="dp-label">Flanker</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dp-backdrop {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.65);
  z-index: 20;
}

.dp-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.dp-title {
  font-size: 1.6rem;
  font-weight: 900;
  letter-spacing: 0.15em;
  font-family: 'Arial Black', monospace;
  text-shadow: 0 2px 8px rgba(0,0,0,0.8);
}

.dp-hint {
  color: #94a3b8;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  margin-bottom: 8px;
}

.dp-buttons {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dp-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 140px;
  padding: 28px 16px;
  background: rgba(255, 255, 255, 0.08);
  border: 3px solid rgba(255, 255, 255, 0.2);
  border-radius: 16px;
  color: #fff;
  cursor: pointer;
  transition: transform 0.15s, border-color 0.15s, background 0.15s, box-shadow 0.15s;
  font-family: inherit;
}

.dp-btn:hover:not(.unchosen) {
  border-color: var(--dp-accent, #f59e0b);
  background: color-mix(in srgb, var(--dp-accent, #f59e0b) 18%, transparent);
  transform: scale(1.05);
}

.dp-btn.chosen {
  border-color: #22c55e;
  background: rgba(34, 197, 94, 0.25);
  box-shadow: 0 0 24px rgba(34, 197, 94, 0.5);
  transform: scale(1.12);
  animation: pulse-chosen 0.3s ease-out;
}

.dp-btn.unchosen {
  opacity: 0.35;
  transform: scale(0.95);
  cursor: default;
}

.dp-arrow {
  font-size: 3rem;
  line-height: 1;
}

.dp-label {
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0.1em;
}


@keyframes pulse-chosen {
  0%   { transform: scale(1.0); }
  50%  { transform: scale(1.18); }
  100% { transform: scale(1.12); }
}
</style>
