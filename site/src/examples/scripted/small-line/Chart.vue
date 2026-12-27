<script setup lang="ts">
import { BarePlot } from '@swiftplot/vue/bare';
import { line, type Axis, type TooltipOptions } from 'swiftplot';

const hours = Array.from({ length: 24 }, (_, h) => h);
const requests = hours.map(h =>
  Math.round(420 - 300 * Math.cos((Math.PI * (h - 3)) / 12) + ((h * 37) % 11) * 9),
);

const clock = (h: number) => `${String(h).padStart(2, '0')}:00`;
const tip: TooltipOptions = { mode: 'x', snap: Math.round, title: clock, value: v => v.toFixed(0) };

const x: Axis = { domain: [0, 23], label: 'Hour', format: clock };
const y: Axis = { domain: 'nice', label: 'Requests' };
const marks = [line({ x: hours, y: requests, color: '#0891b2', label: 'Requests' })];
</script>

<template>
  <BarePlot
    :x="x"
    :y="y"
    :marks="marks"
    description="Requests in each hour of one day"
    :tooltip="tip"
    :a11y="tip"
    :height="320"
  />
</template>
