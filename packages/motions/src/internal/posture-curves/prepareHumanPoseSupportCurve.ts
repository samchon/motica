import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieVector3,
} from "@automovie/interface";

import { polynomialThroughReads } from "../prepared-tracks/polynomialThroughReads";
import type { IPrepareHumanAdaptiveKnotsKnots } from "./IPrepareHumanAdaptiveKnotsKnots";
import { prepareHumanAdaptiveKnotsResult } from "./prepareHumanAdaptiveKnots";

/** Bake the rested root, preserving its exact authored and rotation keys. */
export function prepareHumanPoseSupportCurve(
  stops: readonly number[],
  keys: readonly number[],
  evaluate: (t: number) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedCurve, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const times: number[] = [stops[0]!];
  const coefficients: number[] = [];
  const degree: IAutoMovieMotionHumanPreparedCurve["degree"] = 5;
  for (let i: number = 1; i < stops.length; ++i) {
    const start: number = stops[i - 1]!;
    const end: number = stops[i]!;
    const result: ReturnType<typeof prepareHumanAdaptiveKnotsResult> = prepareHumanAdaptiveKnotsResult({
      start,
      end,
      requiredTimes: keys,
      // The lowest collider can change inside a short interval. Fit its
      // continuous envelope to the spatial bound even there.
      tolerance: {
        kind: "absolute",
        absolute: AutoMovieEngineFilmTolerance.REFINEMENT,
      },
      evaluate: (t: number): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> => {
        const sample: ReturnType<typeof evaluate> = evaluate(t);
        if (!sample.success) return sample;
        const { x, y, z }: IAutoMovieVector3 = sample.value;
        return { ...sample, value: [x, y, z] };
      },
    });
    warnings.push(...(result.warnings ?? []));
    if (!result.success) return { ...result, warnings };
    const fitted: IPrepareHumanAdaptiveKnotsKnots = result.value;
    for (let j: number = 1; j < fitted.times.length; ++j) {
      const from: number = fitted.times[j - 1]!;
      const to: number = fitted.times[j]!;
      const span: number = to - from;
      const reads: readonly (readonly number[])[] = Array.from(
        { length: degree + 1 },
        (_: unknown, k: number): readonly number[] =>
          fitted.trajectory.position(
            k === degree ? to : from + (span * k) / degree,
          ),
      );
      for (let axis: number = 0; axis < 3; ++axis)
        coefficients.push(
          ...polynomialThroughReads(
            reads.map((row: readonly number[]): number => row[axis]!),
            span,
          ),
        );
      times.push(to);
    }
  }
  return {
    success: true,
    value: { times, width: 3, degree, coefficients },
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
