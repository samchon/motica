import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSplitBand,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

/**
 * Read the strip columns per mesh column for a curved seam, at most 16.
 *
 * At a fork a chord deviates from its side's tangent by half that side's
 * turn per column, out of the host's tangent plane (O(h kappa); 7.0 deg at
 * 11.25 deg per column). `F` is the largest adjacent-chord turn next to
 * either fork in degrees, rounded up, so each chord deviates at most half a
 * degree; mesh columns are every `F`-th strip column. A straight chord,
 * whose corners are declared creases, takes 1.
 */
export function createConstructionSplitBandRefine(
  input: IAutoMovieConstructionSplitBand.IInput,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const seam: IAutoMovieConstructionSplitBand.IInput["seam"] = input.seam;
  if (seam === undefined) return { success: true, value: 1 };
  // Bound after the straight-chord return, so the hoisted reader below sees
  // a present seam curve.
  const curve: NonNullable<
    IAutoMovieConstructionSplitBand.IInput["seam"]
  >["curve"] = seam.curve;
  const n: number = input.count;
  const m: number = n / 2;
  const [alpha, beta]: [number, number] = input.arc;
  const points: Map<number, AutoMovieVector3Tuple> = new Map();
  const warnings: IAutoMovieGeometryError[] = [];
  for (const k of new Set([0, m, 1, 2, m - 2, m - 1])) {
    const point: ReturnType<IAutoMovieSolidSurface["jet"]> = input.host.surface.jet(
      input.host.station,
      alpha + ((beta - alpha) * k) / m,
    );
    if (point.warnings !== undefined) warnings.push(...point.warnings);
    if (!point.success)
      return warnings.length === 0 ? point : { ...point, warnings };
    points.set(k, point.value.p);
  }
  const start: AutoMovieVector3Tuple = points.get(0)!;
  const finish: AutoMovieVector3Tuple = points.get(m)!;
  const reversed: boolean =
    AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(curve.ends[0], finish)) > AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(curve.ends[0], start));
  /** Read the seam's point at seam column `k`, from `m` to `n`. */
  function onSeam(k: number): AutoMovieVector3Tuple {
    return curve.at(reversed ? 1 - (k - m) / m : (k - m) / m).point;
  }
  /** Measure the turn between chords `ab` and `bc`, in degrees. */
  function turn(
    a: AutoMovieVector3Tuple,
    b: AutoMovieVector3Tuple,
    c: AutoMovieVector3Tuple,
  ): number {
    const u: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(b, a),
    );
    const v: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(c, b),
    );
    return u === null || v === null
      ? 0
      : (Math.acos(Math.max(-1, Math.min(1, AutoMovieEngineSolidVector.dot(u, v)))) * 180) / Math.PI;
  }
  const turns: number[] = [
    turn(start, points.get(1)!, points.get(2)!),
    turn(points.get(m - 2)!, points.get(m - 1)!, finish),
    turn(finish, onSeam(m + 1), onSeam(m + 2)),
    turn(onSeam(n - 2), onSeam(n - 1), start),
  ];
  return {
    success: true,
    value: Math.min(16, Math.max(1, Math.ceil(Math.max(...turns)))),
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
