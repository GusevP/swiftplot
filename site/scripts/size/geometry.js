import { barChart } from 'swiftplot/charts';
import { geometry, geometryOf } from 'swiftplot/geometry';

barChart(document.body, { data: [] });
Object.assign(window, { geometry, geometryOf });
