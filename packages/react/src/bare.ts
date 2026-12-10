'use client';
import type { ReactElement } from 'react';
import { mountBare, type BarePlotOptions } from 'swiftplot/charts';

import { bind, type HostProps } from './bind.js';

export type { HostProps };
export type BarePlotProps = BarePlotOptions & HostProps;

export const BarePlot = /*#__PURE__*/ bind(mountBare) as (props: BarePlotProps) => ReactElement;
