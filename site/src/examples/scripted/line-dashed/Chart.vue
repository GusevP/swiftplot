<script setup lang="ts">
import { computed, ref } from 'vue';
import { LineChart } from '@swiftplot/vue';

const names = ['api', 'web', 'jobs'];
const days = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 10, 1 + i)),
  api: Math.round(120 + i * 3 + 30 * Math.sin(i / 3)),
  web: Math.round(80 + i * 1.5 + 18 * Math.cos(i / 4)),
  jobs: Math.round(40 + 12 * Math.sin(i / 2) + i),
}));
const today = new Date(Date.UTC(2026, 10, 20));
const dashes = { web: [8, 4], jobs: [0, 6] };

const hovered = ref<string | null>(null);
const pinned = ref<string[]>([]);
const toggle = (name: string) =>
  (pinned.value = pinned.value.includes(name)
    ? pinned.value.filter(n => n !== name)
    : [...pinned.value, name]);
const focused = computed(() => (pinned.value.length ? { ids: pinned.value, pin: true } : hovered.value));
</script>

<template>
  <p style="display: flex; gap: 8px">
    <button
      v-for="name in names"
      :key="name"
      type="button"
      :aria-pressed="pinned.includes(name)"
      @click="toggle(name)"
      @pointerenter="hovered = name"
      @pointerleave="hovered = null"
      @focus="hovered = name"
      @blur="hovered = null"
    >
      {{ name }}
    </button>
  </p>
  <LineChart :data="days" x="date" :dashes="dashes" :dashFrom="today" :focused="focused" :height="320" />
</template>
