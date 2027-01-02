import { siteColors } from '../codegen/index';
import { signups } from './data/signups';
import { example } from './define';
import { call, omit } from './tree';

export default example({
  id: 'funnel',
  title: 'Funnel',
  summary: 'How many of a thousand visitors reach each stage, from a first visit to a renewal.',
  tags: ['share', 'gradient'],
  chart: 'funnelChart',
  palette: true,
  data: { file: 'signups.json', rows: signups },
  props: {},
  switches: [
    {
      prop: 'fill',
      label: 'Gradient fill',
      kind: 'boolean',
      value: false,
      puts: { on: call('gradient', [siteColors[0]!, siteColors[2]!]), off: omit },
    },
  ],
  notes: [
    'Every stage is as tall as the others and as wide as its value against the largest.',
    'Each stage shows its name and its share of the first stage, so the chart has no legend. It has one where a name does not fit, or with text: false; legend: true always shows it.',
    'A fill gradient runs one blend down the whole funnel in place of a colour per stage.',
  ],
});
