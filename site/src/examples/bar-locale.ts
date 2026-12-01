import { harvest } from './data/harvest';
import { example } from './define';
import { omit } from './tree';

export default example({
  id: 'bar-locale',
  title: 'Numbers in a locale',
  summary:
    'A made-up harvest in tonnes, with the ticks and the tooltip written the way a reader of each locale writes numbers.',
  group: 'Bar',
  tags: ['compare'],
  chart: 'barChart',
  data: { file: 'harvest.json', rows: harvest },
  props: {},
  switches: [
    {
      prop: 'locale',
      label: 'Locale',
      kind: 'choice',
      values: ['none', 'de-DE', 'fr-FR', 'en-IN'],
      value: 'de-DE',
      puts: { none: omit, 'de-DE': 'de-DE', 'fr-FR': 'fr-FR', 'en-IN': 'en-IN' },
    },
  ],
  notes: [
    'locale is a language tag, or a list of them, given to Intl.NumberFormat: it sets the separators, not the precision.',
    'Ticks, tooltip values, bin edges, shares and the ends of a colour strip follow it. Dates, and a format you pass, do not.',
    'Left out, ticks are written as String writes them and other numbers as in en-US.',
  ],
});
