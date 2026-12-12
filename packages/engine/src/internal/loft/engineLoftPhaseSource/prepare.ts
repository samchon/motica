import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieLoftPhaseSource,
  IAutoMovieViewConic,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { readLoftSeamCurvatures } from "../loftSeamSpline/readLoftSeamCurvatures";
import { readLoftSeamSlopes } from "../loftSeamSpline/readLoftSeamSlopes";
import { finiteWeights } from "./finiteWeights";

/**
 * Prepare a native phase source from station coordinates and conic curves.
 *
 * Refuses fewer than two strictly increasing coordinates or a curve count that
 * differs.
 */
export function prepare(
  coordinates: readonly number[],
  curves: readonly IAutoMovieViewConic.ICurve[],
): IAutoMovieResult<IAutoMovieLoftPhaseSource.ISource, IAutoMovieGeometryError, null> {
  const knots: number[] = [...coordinates];
  const n: number = knots.length;
  if (
    n < 2 ||
    curves.length !== n ||
    !knots.every((value: number, i: number): boolean => {
      if (i === 0) return true;
      const width: number = value - knots[i - 1]!;
      // The upper bound detects overflow of this code's own subtraction,
      // not an invalid input.
      return width > 0 && width < Infinity;
    })
  )
    return refuseGeometry("surface", "native phase source needs matching curves and at least two increasing coordinates of representable width");
  for (const curve of curves) {
    if (curve.failure !== null || curve.quarters.length !== 4)
      return refuseGeometry("surface", `native phase source is not admitted: ${curve.failure ?? "four quarters required"}`);
    if (
      !curve.quarters.every(
        (quarter: IAutoMovieViewConic.IQuarter): boolean =>
          quarter.extents.length === 2 &&
          quarter.extents[0] > 0 &&
          quarter.extents[1] > 0 &&
          quarter.shoulder > 0 &&
          quarter.shoulder < 1,
      )
    )
      return refuseGeometry("surface", "native phase source has malformed quarter data");
  }
  const identity: number[][] = knots.map((_: number, i: number): number[] =>
    Array.from({ length: n }, (_unused: unknown, j: number): number =>
      i === j ? 1 : 0,
    ),
  );
  const curvatures: number[][] = readLoftSeamCurvatures(knots, identity);
  const slopes: number[][] = readLoftSeamSlopes(knots, identity, curvatures);
  if (!slopes.every(finiteWeights) || !curvatures.every(finiteWeights))
    return refuseGeometry("surface", "native phase source has no cardinal station derivatives");
  return {
    success: true,
    value: { coordinates: knots, curves: [...curves], slopes, curvatures },
  };
}
