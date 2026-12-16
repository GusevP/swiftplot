import cities from '../data/cities.json';
import daily from '../data/daily.json';
import { dateRange, heatWave, highsByDegree, newestDays, yearlyMeans } from '../derive';

export const files: Readonly<Record<string, () => unknown>> = {
  'periods-years.json': () => yearlyMeans(daily),
  'periods-degrees.json': () => highsByDegree(daily),
  'heat-wave.json': () => heatWave(daily),
  'cities.json': () => cities,
  'newest-days.json': () => newestDays(daily, 60),
  'newest-range.json': () => dateRange(daily),
};
