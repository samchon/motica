import {
  AutoMovieEngineMotionTrajectory,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanWater,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { ZERO } from "../../reference-frames/ZERO";
import type { ISegment } from "./ISegment";
import type { IStrokeKnot } from "./IStrokeKnot";
import { STROKE_INTERVALS } from "./STROKE_INTERVALS";
import { prepareSegments } from "./prepareSegments";
import { prepareStrokeRate } from "./prepareStrokeRate";

type IStrokeResult = IAutoMovieResult<IAutoMovieIntegrateMotionTrajectory.ITrajectory, IAutoMovieMotionError, null>;

/**
 * Integrate heading travel over the prescribed stroke in local seconds.
 *
 * Sample each segment's position and immersed drag on the stroke's 120
 * intervals. Difference the positions at internal knots and hold zero
 * prescribed velocity at either end. Interpolate both quantities during
 * integration. Nakashima et al. (2007) §2 uses prescribed segment motion and
 * segment fluid loads. This solve keeps only the heading component of drag.
 *
 * @see https://doi.org/10.1299/jfst.2.56
 */
export function prepareStroke(
  body: IAutoMovieMotionHumanBody,
  water: IAutoMovieMotionHumanWater,
): (
  stroke: IAutoMovieMotionHumanWater.IStroke,
) => IStrokeResult {
  const segments: readonly ISegment[] = prepareSegments(body, water);
  const inverseMass: number = 1 / body.profile.mass;
  return ({
    duration,
    direction,
    bonesAt,
  }: IAutoMovieMotionHumanWater.IStroke): IStrokeResult => {
    // At half the least positive substep, division still rounds to zero.
    const clock: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, {
      kind: "range",
      minimum: (STROKE_INTERVALS * Number.MIN_VALUE) / 2,
      maximum: Number.MAX_VALUE,
      open: "minimum",
      unit: "s",
    });
    if (!clock.success) return clock;
    const step: number = clock.value / STROKE_INTERVALS;
    const times: readonly number[] = Array.from(
      { length: STROKE_INTERVALS + 1 },
      (_value: unknown, i: number): number =>
        i === STROKE_INTERVALS ? duration : i * step,
    );
    const centres: readonly (readonly IAutoMovieVector3[])[] = times.map(
      (time: number): readonly IAutoMovieVector3[] => {
        const bones: IAutoMovieResolvedBones = bonesAt(time);
        return segments.map((segment: ISegment): IAutoMovieVector3 =>
          segment.centreAt(bones),
        );
      },
    );
    const knots: readonly (readonly IStrokeKnot[])[] = centres.map(
      (
        positions: readonly IAutoMovieVector3[],
        k: number,
      ): readonly IStrokeKnot[] => {
        const first: readonly IAutoMovieVector3[] | undefined =
          centres[k - 1];
        const last: readonly IAutoMovieVector3[] | undefined = centres[k + 1];
        const inverseSpan: number =
          first === undefined || last === undefined
            ? 0
            : 1 / (times[k + 1]! - times[k - 1]!);
        return positions.map(
          (centre: IAutoMovieVector3, i: number): IStrokeKnot => ({
            velocity:
              first === undefined || last === undefined
                ? ZERO
                : AutoMovieEngineVector3.scale(
                    AutoMovieEngineVector3.subtract(last[i]!, first[i]!),
                    inverseSpan,
                  ),
            resistance:
              -AutoMovieEngineVector3.dot(
                segments[i]!.resolve({ centre, velocity: direction }).drag,
                direction,
              ) * inverseMass,
          }),
        );
      },
    );
    const readRate: IAutoMovieIntegrateMotionTrajectory.IProps["f"] =
      prepareStrokeRate(times, knots, direction);
    const integrated: IAutoMovieResult.ISuccess<
      IAutoMovieIntegrateMotionTrajectory.ITrajectory,
      IAutoMovieTrajectoryIntegrationError
    > = AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      x0: [0, 0],
      start: 0,
      end: duration,
      h: step,
      f: readRate,
    });
    const warnings: IAutoMovieMotionError[] = (integrated.warnings ?? []).map((source): IAutoMovieMotionError =>
      toHumanMotionError({
        kind: "reach", axis: "stroke", value: source.time,
        reason: source.reason, fix: source.fix, source,
      }, undefined, undefined, source.severity),
    );
    return { success: true, value: integrated.value, ...(warnings.length === 0 ? {} : { warnings }) };
  };
}
