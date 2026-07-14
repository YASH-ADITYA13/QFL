<script setup lang="ts">
import { PlayType } from '../game/quiz/types';

const props = defineProps<{
  isFourthDownAndInRange?: boolean;
}>();

const emit = defineEmits<{
  select: [payload: { play: PlayType }];
}>();

const plays = [
  { type: PlayType.SHORT_PASS, label: 'Short Pass', desc: '+10 yds · Low risk',    icon: '🏈' },
  { type: PlayType.QB_RUN,     label: 'QB Run',     desc: '+10 yds · Low risk',    icon: '🏃' },
  { type: PlayType.DEEP_PASS,  label: 'Deep Pass',  desc: '+25 yds · Medium risk', icon: '🎯' },
  { type: PlayType.HAIL_MARY,  label: 'Hail Mary',  desc: '+50 yds · Max risk',    icon: '🔥' },
];
</script>

<template>
  <div class="play-selector-backdrop">
    <div class="play-selector">
      <h2 class="title">CHOOSE YOUR PLAY</h2>

      <div class="plays">
        <button
          v-for="play in plays"
          :key="play.type"
          class="play-btn"
          @click="emit('select', { play: play.type })"
        >
          <span class="play-icon">{{ play.icon }}</span>
          <span class="play-label">{{ play.label }}</span>
          <span class="play-desc">{{ play.desc }}</span>
        </button>
      </div>

      <button
        v-if="props.isFourthDownAndInRange"
        class="fg-btn"
        @click="emit('select', { play: PlayType.FIELD_GOAL })"
      >
        <span class="play-icon">🏆</span>
        <span class="play-label">Field Goal</span>
        <span class="play-desc">3 pts · No run</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.play-selector-backdrop {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  z-index: 20;
}

.play-selector {
  text-align: center;
}

.title {
  color: #f59e0b;
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: 0.15em;
  margin-bottom: 1.5rem;
}

.plays {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  max-width: 400px;
}

.play-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 16px 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-radius: 12px;
  color: #fff;
  cursor: pointer;
  transition: all 0.15s;
}

.play-btn:hover {
  background: rgba(245, 158, 11, 0.2);
  border-color: #f59e0b;
  transform: scale(1.05);
}

.play-icon {
  font-size: 2rem;
}

.play-label {
  font-size: 1rem;
  font-weight: 700;
}

.play-desc {
  font-size: 0.7rem;
  color: #9ca3af;
}

.fg-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  max-width: 400px;
  margin: 10px auto 0;
  padding: 14px 12px;
  background: rgba(245, 158, 11, 0.15);
  border: 2px solid rgba(245, 158, 11, 0.6);
  border-radius: 12px;
  color: #fff;
  cursor: pointer;
  transition: all 0.15s;
}

.fg-btn:hover {
  background: rgba(245, 158, 11, 0.3);
  border-color: #f59e0b;
  transform: scale(1.02);
}
</style>
