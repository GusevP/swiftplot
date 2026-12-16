<script setup lang="ts">
import { computed, ref } from 'vue';
import { ScatterChart } from '@swiftplot/vue';
import data from './cities.json';

type Metric = 'hot' | 'above';

const metrics: { metric: Metric; label: string }[] = [
  { metric: 'hot', label: 'Days of 30 C or more' },
  { metric: 'above', label: "Days above the city's 1961-1990 95th percentile" },
];
const change = new Intl.NumberFormat('en', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const names = data.periods.map(([from = 0, to = 0]) => `${from}-${to}`);
const years = data.periods.map(([from = 0, to = 0]) => to - from + 1);

/** A row for each city and period, the cities by the change in days a year, the largest rise first, each named with it. */
function rowsFor(metric: Metric) {
  return data.cities
    .map(c => {
      const [early = 0, late = 0] = c[metric];
      const [ya = 1, yb = 1] = years;
      // Over whole counts, so that two equal changes tie exactly.
      return { c, by: (late * ya - early * yb) / (ya * yb) };
    })
    .sort((a, b) => b.by - a.by || a.c.city.localeCompare(b.c.city))
    .flatMap(({ c, by }) =>
      c[metric].map((n, i) => ({
        city: `${c.city} (${change.format(by)})`,
        period: names[i] ?? '',
        days: Math.round((10 * n) / (years[i] ?? 1)) / 10,
      })),
    );
}

const metric = ref<Metric>('hot');
const rows = computed(() => rowsFor(metric.value));
</script>

<template>
  <p style="display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 8px">
    <button
      v-for="m in metrics"
      :key="m.metric"
      type="button"
      :aria-pressed="m.metric === metric"
      :style="{ fontWeight: m.metric === metric ? 'bold' : undefined }"
      @click="metric = m.metric"
    >
      {{ m.label }}
    </button>
  </p>
  <ScatterChart
    :data="rows"
    x="days"
    y="city"
    series="period"
    :xAxis="{ label: 'Days a year' }"
    :height="320"
  />
</template>
