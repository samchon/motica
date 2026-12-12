/** A span endpoint or a feasible interior event where planes coincide. */
export interface IAutoMovieSupportLoftStation64 {
  /**
   * Local span phase in [0, 1].
   *
   * Merged roots satisfy all incident planes.
   *
   * @minimum 0
   * @maximum 1
   */
  phase: number;

  /** Ascending incident plane ordinal triples, possibly empty at ends. */
  triples: [number, number, number][];
}
