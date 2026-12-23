<script setup lang="ts">
import { shallowRef } from 'vue';
import { BarChart } from '@swiftplot/vue';
import 'swiftplot/geometry'; // once in the app, or the slot's geometry is undefined
import type { Geometry } from 'swiftplot/geometry';

const quarters = [
  { quarter: 'Q1', northPhones: 42, northLaptops: 31, southPhones: 36, southLaptops: 22 },
  { quarter: 'Q2', northPhones: 51, northLaptops: 28, southPhones: 33, southLaptops: 40 },
  { quarter: 'Q3', northPhones: 38, northLaptops: 45, southPhones: 47, southLaptops: 26 },
  { quarter: 'Q4', northPhones: 64, northLaptops: 39, southPhones: 52, southLaptops: 48 },
];
/** Each region's stack: the series at its bottom and the one on its top. */
const stacks = [
  { symbol: 'N', bottom: 'northPhones', top: 'northLaptops' },
  { symbol: 'S', bottom: 'southPhones', top: 'southLaptops' },
] as const;
const series = [
  { field: 'northPhones', label: 'North, phones' },
  { field: 'northLaptops', label: 'North, laptops' },
  { field: 'southPhones', label: 'South, phones' },
  { field: 'southLaptops', label: 'South, laptops' },
] as const;
const regions = { northPhones: 'North', northLaptops: 'North', southPhones: 'South', southLaptops: 'South' };
const sold = () => Math.round(20 + Math.random() * 45);
const sell = ({ quarter }: (typeof quarters)[number]) => ({
  quarter,
  northPhones: sold(),
  northLaptops: sold(),
  southPhones: sold(),
  southLaptops: sold(),
});

const rows = shallowRef(quarters);

/** What stands at each stack the chart drew, by its region and its row. */
const placed = (geometry: Geometry) => {
  const timing = geometry.transition;
  const transition = timing ? `all ${timing.duration}ms ${timing.easing}` : 'none';
  return rows.value.flatMap((r, row) =>
    stacks.flatMap(({ symbol, bottom, top }) => {
      const [foot, head] = [geometry.box(bottom, row), geometry.box(top, row)];
      // A series hidden in the legend has no box: the other one carries both nodes.
      const bar = head ?? foot;
      if (!bar) return [];
      const left = `${(bar.x1 + bar.x2) / 2}px`;
      return {
        key: `${bottom} ${row}`,
        symbol,
        total: (foot ? r[bottom] : 0) + (head ? r[top] : 0),
        badge: { left, top: `${geometry.plot.y2}px`, transition },
        above: { left, top: `${bar.y1}px`, transition },
      };
    }),
  );
};
</script>

<template>
  <p>
    <button @click="rows = rows.map(sell)">New sales</button>
  </p>
  <BarChart
    :data="rows"
    x="quarter"
    :y="series"
    stack
    :group="regions"
    :max-bar-width="36"
    :x-axis="{ tickPadding: 30 }"
    :y-axis="{ domain: [0, 150] }"
    :height="320"
    v-slot="{ geometry }"
  >
    <template v-if="geometry">
      <template v-for="at in placed(geometry)" :key="at.key">
        <span class="badge" :style="at.badge">{{ at.symbol }}</span>
        <span class="total" :style="at.above">{{ at.total }}</span>
      </template>
    </template>
  </BarChart>
</template>

<style scoped>
.badge {
  position: absolute;
  width: 18px;
  margin: 6px 0 0 -9px;
  border-radius: 9px;
  background: light-dark(#e2e8f0, #334155);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}
.total {
  position: absolute;
  transform: translate(-50%, -100%);
  margin-top: -3px;
  font-size: 11px;
  font-weight: 600;
}
</style>
