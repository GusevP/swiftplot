'use client';

import { LineChart } from '@swiftplot/react';

export type Day = { date: string; orders: number };

export function Tile({ title, days }: { title: string; days: Day[] }) {
  return (
    <figure className="tile">
      <figcaption>
        {title} <strong>{days.at(-1)?.orders}</strong>
      </figcaption>
      <LineChart className="tile-chart" data={days} x="date" y="orders" sparkline />
    </figure>
  );
}
