import type {
  IAutoMovieConicArc,
  IAutoMoviePolarSector,
} from "@automovie/interface";

import { locate } from "./locate";
import { outside } from "./outside";

/**
 * Read the polar radius and two derivatives at a phase in the quarter.
 *
 * Evaluation near the second endpoint is reflected. Throws outside `[0, π/2]`;
 * `locate` is the nullable reading.
 */
export function radius(
  a: number,
  b: number,
  r: number,
  phi: number,
): IAutoMoviePolarSector.Jet {
  const ray: IAutoMovieConicArc.IRay | null = locate(a, b, r, phi);
  if (ray === null) throw new Error(outside(phi));
  return ray.radial;
}
