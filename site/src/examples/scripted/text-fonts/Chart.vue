<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { ChartRef, FontFace, FontOptions } from 'swiftplot';
import { BarChart } from '@swiftplot/vue';

const revenue = [
  { quarter: 'Q1', online: 42, retail: 31 },
  { quarter: 'Q2', online: 48, retail: 29 },
  { quarter: 'Q3', online: 57, retail: 27 },
  { quarter: 'Q4', online: 69, retail: 33 },
];

const roles = [
  ['tick', 'Ticks'],
  ['axisTitle', 'Axis titles'],
  ['dataLabel', 'Values on bars'],
  ['legend', 'Legend'],
  ['annotation', 'Rule text'],
] as const;
const looks: Record<string, FontFace> = { 'as the chart': {}, bold: { weight: 700 }, larger: { size: 15 } };

const weight = ref('normal');
const picked = reactive<Record<string, string>>(
  Object.fromEntries(roles.map(([role]) => [role, 'as the chart'])),
);
const font = computed<FontOptions>(() => ({
  ...(weight.value === 'bold' && { weight: 'bold' }),
  ...Object.fromEntries(roles.map(([role]) => [role, looks[picked[role]!]])),
}));
const fromCss = ref(false);
const chart = ref<ChartRef | null>(null);
watch(fromCss, () => chart.value?.refresh(), { flush: 'post' });
</script>

<template>
  <div style="display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 0 0 8px">
    <label>
      Whole chart
      <select v-model="weight">
        <option>normal</option>
        <option>bold</option>
      </select>
    </label>
    <label v-for="[role, label] in roles" :key="role">
      {{ label }}
      <select v-model="picked[role]">
        <option v-for="look in Object.keys(looks)" :key="look">{{ look }}</option>
      </select>
    </label>
    <label><input v-model="fromCss" type="checkbox" /> From CSS</label>
  </div>
  <section :class="{ roles: fromCss }">
    <BarChart
      ref="chart"
      :data="revenue"
      x="quarter"
      :y="['online', 'retail']"
      text
      :rules="[{ y: 60, text: 'Target', dash: true }]"
      :x-axis="{ label: 'Quarter' }"
      :y-axis="{ label: 'Revenue (k)' }"
      :font="font"
      :height="320"
    />
  </section>
</template>

<style>
.roles {
  --swiftplot-tick-font-weight: 600;
  --swiftplot-axis-title-font-style: italic;
  --swiftplot-data-label-font-size: 14px;
  --swiftplot-legend-font-weight: 600;
  --swiftplot-annotation-font-style: italic;
}
</style>
