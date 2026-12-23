import { Fragment, useState, type CSSProperties } from 'react';
import { BarChart } from '@swiftplot/react';
import 'swiftplot/geometry'; // once in the app, or the third argument is undefined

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

const badge: CSSProperties = {
  position: 'absolute',
  width: 18,
  margin: '6px 0 0 -9px',
  borderRadius: 9,
  background: 'light-dark(#e2e8f0, #334155)',
  fontSize: 11,
  lineHeight: '18px',
  textAlign: 'center',
};
const total: CSSProperties = {
  position: 'absolute',
  transform: 'translate(-50%, -100%)',
  marginTop: -3,
  fontSize: 11,
  fontWeight: 600,
};

export function Chart() {
  const [rows, setRows] = useState(quarters);
  return (
    <>
      <p>
        <button onClick={() => setRows(rows.map(sell))}>New sales</button>
      </p>
      <BarChart
        data={rows}
        x="quarter"
        y={series}
        stack
        group={regions}
        maxBarWidth={36}
        xAxis={{ tickPadding: 30 }}
        yAxis={{ domain: [0, 150] }}
        height={320}
      >
        {(_layout, _hover, geometry) => {
          if (!geometry) return null;
          const timing = geometry.transition;
          const transition = timing ? `all ${timing.duration}ms ${timing.easing}` : 'none';
          return rows.flatMap((r, row) =>
            stacks.map(({ symbol, bottom, top }) => {
              const [foot, head] = [geometry.box(bottom, row), geometry.box(top, row)];
              // A series hidden in the legend has no box: the other one carries both nodes.
              const bar = head ?? foot;
              if (!bar) return null;
              const left = (bar.x1 + bar.x2) / 2;
              const sum = (foot ? r[bottom] : 0) + (head ? r[top] : 0);
              return (
                <Fragment key={`${bottom} ${row}`}>
                  <span style={{ ...badge, left, top: geometry.plot.y2, transition }}>{symbol}</span>
                  <span style={{ ...total, left, top: bar.y1, transition }}>{sum}</span>
                </Fragment>
              );
            }),
          );
        }}
      </BarChart>
    </>
  );
}
