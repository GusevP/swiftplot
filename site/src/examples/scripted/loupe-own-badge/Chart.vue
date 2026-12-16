<script setup lang="ts">
import { Plot } from '@swiftplot/vue';
import { dark, light, line, loupe, ticked, tooltip } from 'swiftplot';

const minutes = Array.from({ length: 1440 }, (_, m) => m);
const perMinute = minutes.map(m =>
  Math.round(30 + 50 * Math.sin((Math.PI * m) / 1440) ** 2 + ((m * 7919) % 17)),
);
let total = 0;
const served = perMinute.map(n => (total += n));

const clock = (m: number) => {
  const r = Math.round(m);
  return `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`;
};

const x = ticked({ domain: [0, 1439], label: 'Time', format: clock }, { step: 180 });
const y = { domain: 'nice', label: 'Requests served' } as const;
const marks = [line({ x: minutes, y: served, label: 'served', color: '#0891b2' })];
const use = [
  tooltip({ mode: 'x', title: clock, snap: Math.round, value: v => `${v.toLocaleString('en')} so far` }),
  loupe({ size: [240, 160], badge: ({ x: m }) => `${perMinute[Math.round(m)]} a minute` }),
];
const theme = document.documentElement.dataset.theme === 'dark' ? dark : light;
</script>

<template>
  <Plot :x="x" :y="y" :theme="theme" :marks="marks" :use="use" :height="320" />
</template>
