<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import type { Question } from '../game/quiz/types';

const props = defineProps<{
  question: Question;
  timeLimit: number;
  fiftyFifty: boolean;
}>();

const emit = defineEmits<{
  answer: [optionIndex: number];
  timeout: [];
}>();

const timeLeft = ref(props.timeLimit);
const selectedOption = ref<number | null>(null);
const showResult = ref(false);
let timer: ReturnType<typeof setInterval> | null = null;

const optionEntries = computed(() => {
  const entries = Object.entries(props.question.options).map(
    ([key, value]) => ({ index: parseInt(key), text: value })
  );
  if (props.fiftyFifty) {
    const correct = props.question.correct_answer;
    const wrong = entries.filter((e) => e.index !== correct);
    const kept = wrong[Math.floor(Math.random() * wrong.length)];
    return entries.filter((e) => e.index === correct || e.index === kept?.index);
  }
  return entries;
});

function selectOption(index: number) {
  if (selectedOption.value !== null) return;
  selectedOption.value = index;
  showResult.value = true;
  if (timer) clearInterval(timer);
  setTimeout(() => emit('answer', index), 800);
}

onMounted(() => {
  timer = setInterval(() => {
    timeLeft.value--;
    if (timeLeft.value <= 0) {
      if (timer) clearInterval(timer);
      emit('timeout');
    }
  }, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <div class="question-backdrop">
    <div class="question-panel">
      <div class="timer-bar">
        <div class="timer-fill" :style="{ width: `${(timeLeft / timeLimit) * 100}%` }" />
      </div>
      <div class="timer-text">{{ timeLeft }}s</div>

      <div class="question-text">{{ question.question }}</div>

      <div class="options">
        <button
          v-for="opt in optionEntries"
          :key="opt.index"
          class="option-btn"
          :class="{
            correct: showResult && opt.index === question.correct_answer,
            wrong: showResult && selectedOption === opt.index && opt.index !== question.correct_answer,
          }"
          @click="selectOption(opt.index)"
        >
          {{ opt.text }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.question-backdrop {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.7);
  z-index: 25;
}

.question-panel {
  background: #1e293b;
  border-radius: 16px;
  padding: 24px;
  max-width: 500px;
  width: 90%;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
}

.timer-bar {
  height: 4px;
  background: #374151;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 8px;
}

.timer-fill {
  height: 100%;
  background: #f59e0b;
  transition: width 1s linear;
}

.timer-text {
  text-align: right;
  font-size: 0.8rem;
  color: #9ca3af;
  margin-bottom: 16px;
}

.question-text {
  font-size: 1.2rem;
  font-weight: 600;
  color: #fff;
  text-align: center;
  margin-bottom: 24px;
  line-height: 1.4;
}

.options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.option-btn {
  padding: 14px 12px;
  font-size: 1rem;
  font-weight: 600;
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}

.option-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.option-btn.correct {
  background: rgba(34, 197, 94, 0.3);
  border-color: #22c55e;
}

.option-btn.wrong {
  background: rgba(239, 68, 68, 0.3);
  border-color: #ef4444;
}
</style>
