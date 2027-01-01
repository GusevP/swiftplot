import { dots } from '../marks/dots.js';
import { ticks } from '../marks/ticks.js';
import type { DotShape, Mark } from '../types.js';
import { defined, easyChart } from './build.js';
import { counting } from '../scales/ticked.js';
import { asChart } from './defaults.js';
import { xy } from './xy.js';
import type { Drawing, Parts, Placed } from './xyShared.js';

function drawDots(i: number, r: Placed, drawing: Drawing): Mark {
  const { name, colors, ticked, radius, radii, shapes, alpha, ring, tickWidth, answering } = drawing;
  const at = {
    key: `series:${r.name}`,
    label: r.label ?? r.name,
    group: r.name,
    x: r.x,
    y: r.y,
    yAxis: r.yAxis,
    color: colors[i]!,
    alpha,
  };
  return answering(
    i,
    ticked
      ? ticks(defined({ ...at, size: radius, width: tickWidth }))
      : asChart(name, () =>
          dots(defined({ ...at, r: radii![i]!, ring, shape: shapes[i] as DotShape | undefined })),
        ),
  );
}

export const dotParts: Parts = { draw: drawDots };

export const scatterChart = /* @__PURE__ */ easyChart(
  'scatter',
  /* @__PURE__ */ xy('scatterChart', 'scatter', dotParts),
  counting,
);
