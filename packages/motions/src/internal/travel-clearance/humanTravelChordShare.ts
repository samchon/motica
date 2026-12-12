import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

/** Locate a closest horizontal witness on its source chord. */
export function humanTravelChordShare(from: IAutoMovieVector3, to: IAutoMovieVector3, point: IAutoMovieVector3): number {
  const x: number = to.x - from.x;
  const z: number = to.z - from.z;
  return x === 0 && z === 0 ? 0 : AutoMovieEngineMath.clampUnitInterval(
    Math.abs(x) >= Math.abs(z) ? (point.x - from.x) / x : (point.z - from.z) / z,
  );
}
