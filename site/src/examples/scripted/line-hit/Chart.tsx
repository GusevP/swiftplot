import { useState } from 'react';
import { HistogramChart, LineChart } from '@swiftplot/react';
import type { Hover } from 'swiftplot';

const months = [
  { month: 0, treated: 1, control: 1, treatedAtRisk: 120, controlAtRisk: 118 },
  { month: 2, treated: 0.97, control: 0.93, treatedAtRisk: 115, controlAtRisk: 108 },
  { month: 4, treated: 0.93, control: 0.86, treatedAtRisk: 108, controlAtRisk: 97 },
  { month: 6, treated: 0.9, control: 0.78, treatedAtRisk: 101, controlAtRisk: 86 },
  { month: 8, treated: 0.86, control: 0.71, treatedAtRisk: 94, controlAtRisk: 76 },
  { month: 10, treated: 0.83, control: 0.65, treatedAtRisk: 88, controlAtRisk: 67 },
  { month: 12, treated: 0.79, control: 0.58, treatedAtRisk: 80, controlAtRisk: 57 },
  { month: 14, treated: 0.76, control: 0.53, treatedAtRisk: 73, controlAtRisk: 50 },
  { month: 16, treated: 0.74, control: 0.49, treatedAtRisk: 66, controlAtRisk: 43 },
  { month: 18, treated: 0.71, control: 0.44, treatedAtRisk: 58, controlAtRisk: 36 },
  { month: 20, treated: 0.69, control: 0.41, treatedAtRisk: 50, controlAtRisk: 30 },
  { month: 22, treated: 0.67, control: 0.38, treatedAtRisk: 43, controlAtRisk: 24 },
  { month: 24, treated: 0.66, control: 0.36, treatedAtRisk: 37, controlAtRisk: 19 },
];
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const loads = Array.from({ length: 400 }, () => Math.round(180 + 900 * random() ** 2));
const reaches = [0, 20, Infinity];

function describe(hit: Hover['hit'] | undefined) {
  const row = hit?.source === undefined ? undefined : months[hit.source];
  if (!row) return 'Point at a step of either line.';
  const treated = hit?.mark.label === 'Treated';
  const survival = treated ? row.treated : row.control;
  const atRisk = treated ? row.treatedAtRisk : row.controlAtRisk;
  return `${hit?.mark.label}, month ${row.month}: ${Math.round(survival * 100)}% event-free, ${atRisk} at risk`;
}

function bin(hit: Hover['hit'] | undefined) {
  return hit ? `${hit.y} loads in the bin at ${Math.round(hit.x)} ms` : 'Point at a bin.';
}

export function Chart() {
  const [step, setStep] = useState(1);
  const [lineText, setLineText] = useState(describe(null));
  const [binText, setBinText] = useState(bin(null));
  const reach = reaches[step];
  return (
    <>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        Reach
        <input
          type="range"
          min={0}
          max={2}
          step={1}
          value={step}
          onChange={e => setStep(Number(e.target.value))}
        />
        <span>{reach === Infinity ? 'Infinity' : `${reach} px`}</span>
      </label>
      <LineChart
        data={months}
        x="month"
        y={[
          { field: 'treated', label: 'Treated' },
          { field: 'control', label: 'Control' },
        ]}
        curve="step"
        tooltip={false}
        reach={reach}
        xAxis={{ label: 'Months' }}
        yAxis={{ domain: [0, 1], label: 'Event-free' }}
        height={220}
        onHover={hover => setLineText(describe(hover?.hit))}
      />
      <p>{lineText}</p>
      <HistogramChart
        data={loads}
        bins={120}
        tooltip={false}
        reach={reach}
        xAxis={{ label: 'Load time (ms)' }}
        height={180}
        onHover={hover => setBinText(bin(hover?.hit))}
      />
      <p>{binText}</p>
    </>
  );
}
