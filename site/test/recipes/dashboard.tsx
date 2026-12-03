'use client';

import { BarChart, LineChart, SankeyChart } from '@swiftplot/react';

export type Day = { date: string; revenue: number; previous: number; orders: number };
export type Flow = { from: string; to: string; orders: number };

const money = { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 } as const;
const lines = { revenue: 'var(--brand)', previous: 'var(--muted-line)' };
const statuses = { Paid: 'var(--ok)', Delivered: 'var(--brand)', Cancelled: 'var(--danger)' };

export function Dashboard({ days, flows, locale }: { days: Day[]; flows: Flow[]; locale: string }) {
  return (
    <div className="dashboard">
      <LineChart
        className="dashboard-chart"
        data={days}
        x="date"
        y={[
          { field: 'revenue', label: 'This period' },
          { field: 'previous', label: 'Previous period' },
        ]}
        colors={lines}
        dashes={{ previous: [6, 4] }}
        yAxis={{ label: 'Revenue', format: money }}
        locale={locale}
      />
      <BarChart
        className="dashboard-chart"
        data={days}
        x="date"
        y={{ field: 'orders', label: 'Paid orders' }}
        colors={['var(--brand)']}
        text
        yAxis={false}
        grid={false}
        locale={locale}
      />
      <SankeyChart
        className="dashboard-chart"
        data={flows}
        source="from"
        target="to"
        value="orders"
        colors={statuses}
        locale={locale}
      />
    </div>
  );
}
