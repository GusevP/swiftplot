import { LineChart } from '@swiftplot/react';

function walk(n: number) {
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  for (let i = 0, v = 0; i < n; i++) {
    v += Math.random() - 0.5;
    x[i] = i;
    y[i] = v;
  }
  return { x, y };
}

const steps = walk(1_000_000);

export function Chart() {
  return (
    <LineChart
      data={steps}
      x="x"
      y="y"
      xAxis={{ label: 'Step' }}
      yAxis={{ label: 'Value' }}
      zoom
      height={320}
    />
  );
}
