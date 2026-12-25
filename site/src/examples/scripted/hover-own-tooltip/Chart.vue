<script setup lang="ts">
import { beside, ComboChart } from '@swiftplot/vue';
import type { Hover } from 'swiftplot';
import { ref } from 'vue';

const nights = [
  { night: 'Mon', booked: 82, seats: 240 },
  { night: 'Tue', booked: 96, seats: 240 },
  { night: 'Wed', booked: 128, seats: 240 },
  { night: 'Thu', booked: 104, seats: 240 },
  { night: 'Fri', booked: 167, seats: 240 },
  { night: 'Sat', booked: 176, seats: 240 },
  { night: 'Sun', booked: 121, seats: 240 },
];

const dim = ref(true);
const crosshair = ref(true);
const hoverColor = ref(true);

const nightOf = (hover: Hover | null) => nights[hover?.hit?.source ?? -1];
</script>

<template>
  <p style="display: flex; gap: 16px">
    <label><input v-model="dim" type="checkbox" /> Dim</label>
    <label><input v-model="crosshair" type="checkbox" /> Crosshair</label>
    <label><input v-model="hoverColor" type="checkbox" /> Hover colour</label>
  </p>
  <ComboChart
    :data="nights"
    x="night"
    bars="booked"
    lines="seats"
    :height="320"
    :tooltip="false"
    :dim="dim ? 0.3 : false"
    :crosshair="crosshair"
    :hover-color="hoverColor ? '#f59e0b' : undefined"
    v-slot="{ layout, hover }"
  >
    <div
      v-if="hover?.hit && nightOf(hover)"
      class="card"
      :style="{ transform: beside(hover.hit.px, hover.hit.py, layout) }"
    >
      <b>{{ nightOf(hover)?.night }}</b>
      <div>{{ nightOf(hover)?.booked }} of {{ nightOf(hover)?.seats }} seats booked</div>
    </div>
  </ComboChart>
</template>

<style scoped>
.card {
  position: absolute;
  left: 0;
  top: 0;
  width: max-content;
  padding: 8px 12px;
  border: 1px solid;
  border-radius: 8px;
  background: Canvas;
  color: CanvasText;
}
</style>
