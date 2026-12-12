import type {
  IAutoMovieAffordance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { measureTowingAxle } from "./measureTowingAxle";

/**
 * Read a wheel pair's shared transverse axis without guessing part names.
 *
 * @param left Producer-declared left wheel spin contact.
 * @param right Producer-declared right wheel spin contact.
 * @returns A fresh model-space midpoint, metres, at the neutral wheel
 *   clearance.
 * @throws {RangeError} For noncollinear centres, unsupported spin axes or
 *   nonpositive clearance.
 */
export function towingAxle(
  left: IAutoMovieAffordance,
  right: IAutoMovieAffordance,
): IAutoMovieVector3 {
  const axle: IAutoMovieVector3 | null = measureTowingAxle(
    left,
    right,
    (_contact: IAutoMovieAffordance, reason: string): never => {
      throw new RangeError(reason);
    },
  );
  if (axle === null) throw new Error("Declared stock wheel pair has no axle");
  return axle;
}
