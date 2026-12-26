<script setup lang="ts">
import { BarChart, LineChart } from '@swiftplot/vue';
import 'swiftplot/sync'; // once in the app, or the charts are not linked

const days = Array.from({ length: 14 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 10, 2 + i)),
  visits: Math.round(1200 + 380 * Math.sin(i / 2) + (i % 7 > 4 ? -300 : 0)),
  signups: Math.round(40 + 14 * Math.cos(i / 3) + (i % 7 > 4 ? -12 : 0)),
}));
</script>

<template>
  <LineChart :data="days" x="date" y="visits" :height="200" :zoom="true" sync="week" />
  <BarChart :data="days" x="date" y="signups" :height="200" sync="week" />
</template>
