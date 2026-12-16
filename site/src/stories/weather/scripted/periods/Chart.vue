<script setup lang="ts">
import { computed, ref } from 'vue';
import { LineChart } from '@swiftplot/vue';
import degrees from './periods-degrees.json';
import years from './periods-years.json';

type Period = readonly [number, number];

const base: Period = [1961, 1990];
const latest: Period = [1991, 2020];
const periods: Period[] = [[1941, 1970], [1971, 2000], latest];
const first = Math.min(...years.map(y => y.year));
const last = Math.max(...years.map(y => y.year));
/** The year nearest x, held to the data's. */
const year = (x: number) => Math.min(Math.max(Math.round(x), first), last);
const none = degrees.years[0]?.days.map(() => 0) ?? [];
const warmest = degrees.from + none.length - 1;

/** The whole years a brushed or typed range rounds to inside the data, or null for none or fewer than ten. */
function wholeYears(range: { x: readonly [number, number] } | null): Period | null {
  if (!range) return null;
  const from = Math.max(Math.round(range.x[0]), first);
  const to = Math.min(Math.round(range.x[1]), last);
  return to - from + 1 >= 10 ? [from, to] : null;
}

/** The percent of the period's days whose high fell in each whole degree. */
function shares([from, to]: Period) {
  const sums = degrees.years
    .filter(y => y.year >= from && y.year <= to)
    .reduce((sum, y) => sum.map((s, k) => s + (y.days[k] ?? 0)), none);
  const all = sums.reduce((a, b) => a + b, 0);
  return sums.map(s => (100 * s) / all);
}

const before = shares(base);
const name = ([from, to]: Period) => `${from}-${to}`;

const period = ref<Period>(latest);
const short = ref(false);
const typed = ref<(number | string)[]>([...latest]);
const pick = (next: Period) => {
  period.value = next;
  short.value = false;
  typed.value = [...next];
};
const compare = (range: { x: readonly [number, number] } | null) => {
  const picked = wholeYears(range);
  if (picked) pick(picked);
  else short.value = true;
};
const onBrush = (range: { x: readonly [number, number] } | null) => {
  if (range) compare(range);
};
const rows = computed(() => {
  const after = shares(period.value);
  const bins = before.map((share, k) => ({ degree: degrees.from + k, before: share, after: after[k] ?? 0 }));
  return [...bins, ...bins.slice(-1).map(r => ({ ...r, degree: r.degree + 1 }))];
});
const series = computed(
  () =>
    [
      { field: 'before', label: name(base) },
      { field: 'after', label: name(period.value) },
    ] as const,
);
const zones = computed(() => [{ x: period.value, text: name(period.value) }]);
const xAxis = { label: '', format: { useGrouping: false }, valueFormat: { useGrouping: false } };
/** The whole degree x falls in, held to the binned ones, as the closing row and a pointer past either end read. */
const bin = (x: number) => Math.min(Math.max(Math.floor(x), degrees.from), warmest);
const tooltip = {
  snap: bin,
  title: (x: number) => {
    const d = bin(x);
    return `${d} to ${d + 1} C`;
  },
};
</script>

<template>
  <form @submit.prevent="compare({ x: [Number(typed[0]), Number(typed[1])] })">
    <p style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0">
      <button
        v-for="p in periods"
        :key="name(p)"
        type="button"
        :aria-pressed="name(p) === name(period)"
        :style="{ fontWeight: name(p) === name(period) ? 'bold' : undefined }"
        @click="pick(p)"
      >
        {{ name(p) }}
      </button>
      <label v-for="(text, k) in ['From', 'to']" :key="text">
        {{ text }}
        <input v-model="typed[k]" type="number" :min="first" :max="last" required style="width: 5em" />
      </label>
      <button>Compare</button>
    </p>
  </form>
  <p role="status" style="margin: 4px 0; min-height: 1.5em">
    {{ short ? 'Pick ten years or more to compare them.' : '' }}
  </p>
  <LineChart
    :data="years"
    x="year"
    :y="[{ field: 'high', label: 'Mean daily high' }]"
    :brush="true"
    :tooltip="{ snap: year }"
    :zones="zones"
    :xAxis="xAxis"
    :yAxis="{ label: 'Mean daily high (C)' }"
    :height="240"
    @brush="onBrush"
  />
  <LineChart
    :data="rows"
    x="degree"
    :y="series"
    curve="step"
    :tooltip="tooltip"
    :xAxis="{ label: 'Daily high, from (C)' }"
    :yAxis="{ label: 'Share of days (%)' }"
    :height="360"
  />
</template>
