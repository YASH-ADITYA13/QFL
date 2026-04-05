<script setup lang="ts">
const emit = defineEmits<{
  select: [powerUp: string];
}>();

const powerUps = [
  { id: 'fifty_fifty', label: '50/50', desc: 'Remove 2 wrong answers', icon: '✂️' },
  { id: 'double_points', label: 'Double Points', desc: 'Next score is doubled', icon: '✖️2' },
  { id: 'extra_down', label: 'Extra Down', desc: 'Get a 5th down', icon: '🛡️' },
  { id: 'time_freeze', label: 'Time Freeze', desc: 'Double answer time', icon: '❄️' },
];
</script>

<template>
  <div class="powerup-backdrop">
    <div class="powerup-panel">
      <h2 class="title">POWER-UP!</h2>
      <p class="subtitle">3 correct in a row — choose your reward</p>
      <div class="powerups">
        <button
          v-for="pu in powerUps"
          :key="pu.id"
          class="pu-btn"
          @click="emit('select', pu.id)"
        >
          <span class="pu-icon">{{ pu.icon }}</span>
          <span class="pu-label">{{ pu.label }}</span>
          <span class="pu-desc">{{ pu.desc }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.powerup-backdrop {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.7);
  z-index: 30;
}

.powerup-panel {
  text-align: center;
}

.title {
  font-size: 2rem;
  font-weight: 900;
  color: #f59e0b;
  margin-bottom: 0.5rem;
}

.subtitle {
  color: #9ca3af;
  margin-bottom: 1.5rem;
  font-size: 0.9rem;
}

.powerups {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  max-width: 400px;
}

.pu-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 16px 12px;
  background: rgba(245, 158, 11, 0.1);
  border: 2px solid rgba(245, 158, 11, 0.3);
  border-radius: 12px;
  color: #fff;
  cursor: pointer;
  transition: all 0.15s;
}

.pu-btn:hover {
  background: rgba(245, 158, 11, 0.25);
  border-color: #f59e0b;
  transform: scale(1.05);
}

.pu-icon {
  font-size: 2rem;
}

.pu-label {
  font-size: 1rem;
  font-weight: 700;
}

.pu-desc {
  font-size: 0.7rem;
  color: #9ca3af;
}
</style>
