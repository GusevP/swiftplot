<script setup lang="ts">
import { LineChart } from '@swiftplot/vue';
import 'swiftplot/sync'; // once in the app, or the charts are not linked

const days = Array.from({ length: 60 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 9, 1 + i)),
  visits: Math.round(900 + 260 * Math.sin(i / 5) + (i % 7) * 35),
  errors: Math.round(14 + 9 * Math.cos(i / 4) + (i === 37 ? 30 : 0)),
}));
const sync = { key: 'traffic', view: true };
</script>

<template>
  <LineChart :data="days" x="date" y="visits" :height="200" :zoom="true" :sync="sync" />
  <LineChart :data="days" x="date" y="errors" :height="200" :zoom="true" :sync="sync" />
</template>
