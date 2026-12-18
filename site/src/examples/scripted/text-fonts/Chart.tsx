import { useEffect, useRef, useState } from 'react';
import type { ChartRef, FontFace, FontOptions } from 'swiftplot';
import { BarChart } from '@swiftplot/react';

const revenue = [
  { quarter: 'Q1', online: 42, retail: 31 },
  { quarter: 'Q2', online: 48, retail: 29 },
  { quarter: 'Q3', online: 57, retail: 27 },
  { quarter: 'Q4', online: 69, retail: 33 },
];

const css = `
.roles {
  --swiftplot-tick-font-weight: 600;
  --swiftplot-axis-title-font-style: italic;
  --swiftplot-data-label-font-size: 14px;
  --swiftplot-legend-font-weight: 600;
  --swiftplot-annotation-font-style: italic;
}
`;

const roles = [
  ['tick', 'Ticks'],
  ['axisTitle', 'Axis titles'],
  ['dataLabel', 'Values on bars'],
  ['legend', 'Legend'],
  ['annotation', 'Rule text'],
] as const;
const looks: Record<string, FontFace> = { 'as the chart': {}, bold: { weight: 700 }, larger: { size: 15 } };

export function Chart() {
  const [font, setFont] = useState<FontOptions>({});
  const [fromCss, setFromCss] = useState(false);
  const chart = useRef<ChartRef>(null);
  useEffect(() => chart.current?.refresh(), [fromCss]);
  return (
    <div>
      <style>{css}</style>
      <section className={fromCss ? 'roles' : undefined}>
        <BarChart
          ref={chart}
          data={revenue}
          x="quarter"
          y={['online', 'retail']}
          text
          rules={[{ y: 60, text: 'Target', dash: true }]}
          xAxis={{ label: 'Quarter' }}
          yAxis={{ label: 'Revenue (k)' }}
          font={font}
          height={320}
        />
      </section>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', margin: '8px 0 0' }}>
        <label>
          Whole chart{' '}
          <select
            onChange={e => {
              const next = { ...font };
              if (e.target.value === 'bold') next.weight = 'bold';
              else delete next.weight;
              setFont(next);
            }}
          >
            <option>normal</option>
            <option>bold</option>
          </select>
        </label>
        {roles.map(([role, label]) => (
          <label key={role}>
            {label}{' '}
            <select onChange={e => setFont({ ...font, [role]: looks[e.target.value] })}>
              {Object.keys(looks).map(look => (
                <option key={look}>{look}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          <input type="checkbox" checked={fromCss} onChange={e => setFromCss(e.target.checked)} /> From CSS
        </label>
      </div>
    </div>
  );
}
