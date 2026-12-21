import { siteColors } from '../codegen/index';
import { trial } from './data/trial';
import { example } from './define';

const [control, treated] = [siteColors[0]!, siteColors[1]!];

export default example({
  id: 'scatter-shapes',
  title: 'A glyph per cohort, a colour per arm',
  summary:
    'Forty-eight made-up patients of two cohorts and two arms, by their baseline score and its change: the glyph tells the cohort, the colour the arm.',
  group: 'Scatter',
  tags: ['compare', 'rows'],
  chart: 'scatterChart',
  data: { file: 'trial.json', rows: trial },
  props: {
    x: 'baseline',
    y: 'change',
    series: 'group',
    r: 5,
    shapes: {
      'A control': 'circle',
      'A treated': 'circle',
      'B control': 'triangle',
      'B treated': 'triangle',
    },
    colors: { 'A control': control, 'A treated': treated, 'B control': control, 'B treated': treated },
    xAxis: { label: 'Baseline score' },
    yAxis: { label: 'Change' },
  },
  switches: [
    {
      id: 'glyph',
      label: 'Glyph of B',
      kind: 'choice',
      values: ['triangle', 'square', 'star', 'star4'],
      value: 'triangle',
      sets: Object.fromEntries(
        (['triangle', 'square', 'star', 'star4'] as const).map(g => [
          g,
          [
            { prop: 'shapes.B control', value: g },
            { prop: 'shapes.B treated', value: g },
          ],
        ]),
      ),
    },
    {
      prop: 'grid',
      label: 'Grid',
      kind: 'choice',
      values: ['y', 'x', 'both', 'none'],
      value: 'both',
      puts: { y: 'y', x: 'x', both: 'both', none: false },
    },
  ],
  notes: [
    'series splits the rows into four series, one per cohort and arm.',
    'shapes and colors take an object by series id, so each series gets its glyph and colour by name, whatever order the rows come in; a series left out keeps its slot of the palette.',
    "The glyphs are 'circle', 'square', 'triangle', 'star' and 'star4', a star of four points, each drawn inside the circle of radius r, on the canvas and on WebGL alike; the legend shows them.",
    "grid takes 'x' for the vertical lines at the x ticks, 'y' for the horizontal ones, 'both', or false for none.",
    'The patients are made up for this page.',
  ],
});
