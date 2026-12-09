import type { ChartName } from '../examples/define';

export type MigrationId = 'recharts' | 'chartjs';
export type MigrationChartId = 'line' | 'stacked-bar' | 'area';

/** `ours`: prop paths such as `xAxis.format`; `null` renders "not yet", `false` "not needed" with the note saying why. */
export type OptionRow = { theirs: string; ours: string[] | null | false; note?: string };

export type Migration = {
  id: MigrationId;
  name: string;
  /** Plain text with backtick code spans. */
  intro: string;
  charts: { id: MigrationChartId; title: string; ours: string; reshape?: string }[];
  options: { chart: ChartName; rows: OptionRow[] }[];
  /** What the other library does that swiftplot does not. */
  gaps: string[];
};

/** The shape of `theirs.json`, written by `site/scripts/migration-snippets.mjs`. */
export type Theirs = {
  generated: string;
  commit: string;
  libraries: Record<
    MigrationId,
    { version: string; charts: Record<MigrationChartId, { path: string; code: string }> }
  >;
};
