<script setup lang="ts">
import { useRouter } from 'vue-router';

const router = useRouter();

function kickOff() {
  router.push('/game');
}
</script>

<template>
  <div class="home">
    <div class="title-container">
      <h1 class="title">GRIDIRON<br />QUIZ</h1>
      <p class="subtitle">Quizizz Football League</p>
      <button class="kick-off-btn" @click="kickOff">
        KICK OFF
      </button>
    </div>
    <div class="field-lines">
      <div v-for="i in 10" :key="i" class="yard-line" />
    </div>
  </div>
</template>

<style scoped>
.home {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.title-container {
  text-align: center;
  z-index: 2;
}

.title {
  font-size: 5rem;
  font-weight: 900;
  color: #fff;
  text-shadow: 0 0 40px rgba(255, 165, 0, 0.5), 0 4px 8px rgba(0, 0, 0, 0.5);
  letter-spacing: 0.1em;
  line-height: 1.1;
  margin-bottom: 0.5rem;
}

.subtitle {
  font-size: 1.2rem;
  color: #f59e0b;
  text-transform: uppercase;
  letter-spacing: 0.3em;
  margin-bottom: 3rem;
}

.kick-off-btn {
  font-size: 1.5rem;
  font-weight: 800;
  padding: 1rem 3rem;
  background: linear-gradient(180deg, #f59e0b, #d97706);
  color: #1a1a2e;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  transition: transform 0.15s, box-shadow 0.15s;
  box-shadow: 0 4px 20px rgba(245, 158, 11, 0.4);
}

.kick-off-btn:hover {
  transform: scale(1.05);
  box-shadow: 0 6px 30px rgba(245, 158, 11, 0.6);
}

.kick-off-btn:active {
  transform: scale(0.98);
}

.field-lines {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: space-evenly;
  opacity: 0.06;
  pointer-events: none;
}

.yard-line {
  width: 2px;
  height: 100%;
  background: #fff;
}
</style>
