import { registry } from './charts/registry.js';
import { geometries } from './features/geometry.js';

registry.geometry = geometries;

export { geometry, geometryOf } from './features/geometry.js';
export type {
  Box,
  Geometry,
  GeometryItem,
  GeometryKey,
  GeometryKind,
  GeometryReport,
} from './features/geometry.js';
