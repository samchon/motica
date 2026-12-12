/** A node on a sweep. */
export interface IAutoMovieSurfaceNetworkSweepNode {
  /** Discriminator. */
  type: "sweep";

  /** Name of the sweep. */
  sweep: string;

  /**
   * Along the sweep's spine, 0 to 1.
   *
   * @minimum 0
   * @maximum 1
   */
  u: number;

  /** Around it, any real number, read modulo 1. */
  v: number;
}
