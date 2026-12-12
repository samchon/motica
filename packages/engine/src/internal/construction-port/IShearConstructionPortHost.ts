import type { IAutoMovieSolidSurface } from "@automovie/interface";

/**
 * A port's host read in its bent loop's sheared chart, with the maps between
 * that chart and the host's own. Chart points are `[station mm, phase rad]`.
 */
export interface IShearConstructionPortHost {
  /** The host as a surface of the sheared chart. */
  surface: IAutoMovieSolidSurface;

  /** Move a sheared chart point to the host's chart. */
  toHost: (point: readonly [number, number]) => [number, number];

  /** Move a host chart point to the sheared chart. */
  fromHost: (u: number, v: number) => [number, number];
}
