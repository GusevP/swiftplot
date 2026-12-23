import { mountBare, type BarePlotOptions } from 'swiftplot/charts';
import type { VNode } from 'vue';

import { bind, type Context } from './bind.js';
import type { HostProps, Listeners } from './index.js';
import { plotProps } from './props.js';

export type { HostProps, Listeners };
export type {
  Box,
  Geometry,
  GeometryItem,
  GeometryKey,
  GeometryKind,
  GeometryReport,
} from 'swiftplot/geometry';
export type BarePlotProps = BarePlotOptions & Listeners;

export const BarePlot = /*#__PURE__*/ bind(mountBare, plotProps) as unknown as (
  props: BarePlotProps & HostProps,
  ctx?: Context,
) => VNode;
