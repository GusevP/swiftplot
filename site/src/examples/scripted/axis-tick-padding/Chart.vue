<script setup lang="ts">
import { BarChart } from '@swiftplot/vue';
import type { Layout } from 'swiftplot';

const regions = [
  { region: 'North', sales: 42 },
  { region: 'East', sales: 35 },
  { region: 'South', sales: 51 },
  { region: 'West', sales: 28 },
  { region: 'Centre', sales: 46 },
];
const trends = ['up', 'down', 'up', 'flat', 'up'];
const symbols: Record<string, string> = { up: '▲', down: '▼', flat: '●' };
const colors: Record<string, string> = { up: '#16a34a', down: '#dc2626', flat: '#64748b' };

const markAt = ({ height, margin, xPx }: Layout, i: number, trend: string) =>
  xPx
    ? { left: `${xPx(i)}px`, top: `${height - margin.bottom}px`, color: colors[trend] }
    : { display: 'none' };
</script>

<template>
  <BarChart
    :data="regions"
    x="region"
    y="sales"
    :x-axis="{ label: '', tickPadding: 26 }"
    :y-axis="{ label: 'Sales (k)' }"
    :height="320"
    v-slot="{ layout }"
  >
    <span v-for="(trend, i) in trends" :key="i" class="mark" :style="markAt(layout, i, trend)">
      {{ symbols[trend] }}
    </span>
  </BarChart>
</template>

<style scoped>
.mark {
  position: absolute;
  transform: translateX(-50%);
  margin-top: 6px;
  font-size: 12px;
  line-height: 1;
}
</style>
