import type {
  IAutoMoviePolarSector,
  IAutoMovieViewConic,
} from "@automovie/interface";

import { read } from "./read";
import { unread } from "./unread";

/**
 * Read the conic or G2-end source at a periodic angle.
 *
 * Throws for a failed curve or a phase without an admitted ray; `read` is the
 * nullable reading.
 */
export function radius(
  curve: IAutoMovieViewConic.ICurve,
  phi: number,
): IAutoMoviePolarSector.Jet {
  const ray: IAutoMovieViewConic.IRay | null = read(curve, phi);
  if (ray === null) throw new Error(unread(curve, phi));
  return ray.radial;
}
