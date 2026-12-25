<script setup lang="ts">
import { beside, LineChart, place } from '@swiftplot/vue';
import type { Layout, LoupeAt, LoupeOptions } from 'swiftplot';
import 'swiftplot/loupe';

const minutes = Array.from({ length: 1440 }, (_, m) => {
  const busy = Math.sin((Math.PI * m) / 1440) ** 2;
  return {
    minute: m,
    api: Math.round(90 + 90 * busy + 14 * Math.sin(m / 9) + ((m * 7919) % 11)),
    web: Math.round(220 + 60 * busy + 18 * Math.sin(m / 13) + ((m * 6151) % 13)),
  };
});

const clock = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** The minute nearest the pointer's x, the earlier of two as near, which the crosshair and the loupe read. */
const minuteAt = ({ xValue }: Layout, px: number) =>
  minutes[Math.max(0, Math.min(Math.ceil(Number(xValue?.(px)) - 0.5), minutes.length - 1))];

/** The card's height at most, its border included, in CSS pixels. */
const CARD = 72;

/** Over or under the point, across it from the card; with no room there, past the card on its own side. */
const clear = ({ hit, x, y, w, h, width, height }: LoupeAt) => {
  // No hit, no card, as under a linked chart's pointer: the loupe stands where a tooltip would.
  if (!hit) return place(x, y, w, h, { width, height });
  const py = Math.max(0, Math.min(hit.py, height)); // a point the y axis cuts off can be outside the chart
  const { left } = place(hit.px, py, w, h, { width, height });
  const cardAbove = py > height / 2; // the half in which beside() puts the card above the point
  const across = cardAbove ? py + 12 : py - 12 - h;
  const past = cardAbove ? py - 24 - CARD - h : py + 24 + CARD;
  return { left, top: across >= 0 && across <= height - h ? across : past };
};

const loupe: LoupeOptions = {
  size: [180, 90],
  parts: ['line', 'dot', 'grid', 'badge', 'window'],
  place: clear,
};
</script>

<template>
  <LineChart
    :data="minutes"
    x="minute"
    :y="['api', 'web']"
    :x-axis="{ format: clock, step: 240 }"
    :y-axis="{ label: 'Response, ms' }"
    :height="320"
    :tooltip="false"
    :reach="Infinity"
    :loupe="loupe"
    v-slot="{ layout, hover }"
  >
    <div
      v-if="hover?.hit"
      class="card"
      :style="{ maxHeight: `${CARD}px`, transform: beside(hover.hit.px, hover.hit.py, layout) }"
    >
      <b>{{ clock(minuteAt(layout, hover.px)?.minute ?? 0) }}</b>
      <div>api {{ minuteAt(layout, hover.px)?.api }} ms, web {{ minuteAt(layout, hover.px)?.web }} ms</div>
    </div>
  </LineChart>
</template>

<style scoped>
.card {
  position: absolute;
  left: 0;
  top: 0;
  width: max-content;
  box-sizing: border-box;
  overflow: auto;
  padding: 8px 12px;
  border: 1px solid;
  border-radius: 8px;
  background: Canvas;
  color: CanvasText;
}
</style>
