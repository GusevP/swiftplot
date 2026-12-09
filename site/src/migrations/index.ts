import { chartjs } from './chartjs';
import { recharts } from './recharts';
import type { Migration } from './types';

export const migrations: readonly Migration[] = [recharts, chartjs];

export const unmapped = (ours: null | false) => (ours === null ? 'not yet' : 'not needed');
