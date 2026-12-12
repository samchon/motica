/** One region pair's crossings and contacts, gathered over a measurement. */
export interface IHumanContactAccumulator {
  /** The lower region number. */
  low: number;

  /** The higher region number. */
  high: number;

  /** Flat crossing triangle pairs, the lower region's triangle first. */
  crossings: number[];

  /** The distinct crossing triangles. */
  crossing: Set<number>;

  /** The distinct crossing or facing triangles. */
  touching: Set<number>;
}
