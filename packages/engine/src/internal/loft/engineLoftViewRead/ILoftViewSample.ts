/** One fully read section at a physical station. */
export interface ILoftViewSample<T> {
  extents: T[];
  shoulders: T[];
  touch?: T[];
  splits?: T[][];
  pieces?: T[][][];
}
