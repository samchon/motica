/** The `props` of `orderedMinimum`. */
export interface IOrderedMinimumProps<T> {
  /** The candidate at an argument, read only inside the interval. */
  probe: (x: number) => T;

  /** Whether `a` is strictly ahead of `b`. */
  better: (a: T, b: T) => boolean;

  /** The number the parabolic proposal fits through. */
  value: (candidate: T) => number;

  /** One end of the interval. */
  low: number;

  /** The other end. */
  high: number;

  /**
   * The absolute width the best candidate is located to, positive.
   *
   * @exclusiveMinimum 0
   */
  tolerance: number;

  /** The most probes, 64 by default. */
  limit?: number;
}
