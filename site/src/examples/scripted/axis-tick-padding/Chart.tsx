import type { CSSProperties } from 'react';
import { BarChart } from '@swiftplot/react';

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

const mark: CSSProperties = {
  position: 'absolute',
  transform: 'translateX(-50%)',
  marginTop: 6,
  fontSize: 12,
  lineHeight: 1,
};

export function Chart() {
  return (
    <BarChart
      data={regions}
      x="region"
      y="sales"
      xAxis={{ label: '', tickPadding: 26 }}
      yAxis={{ label: 'Sales (k)' }}
      height={320}
    >
      {({ height, margin, xPx }) =>
        xPx &&
        trends.map((trend, i) => (
          <span
            key={regions[i]!.region}
            style={{ ...mark, left: xPx(i), top: height - margin.bottom, color: colors[trend] }}
          >
            {symbols[trend]}
          </span>
        ))
      }
    </BarChart>
  );
}
