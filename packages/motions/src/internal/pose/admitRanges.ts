import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanBone } from "../body-kinematics/readHumanBone";
import type { IKeyed } from "./IKeyed";
import type { IViaPoints } from "./IViaPoints";
import { RANGE_TOLERANCE } from "./RANGE_TOLERANCE";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a key path whose joint coordinate passes its joint's range between
 * the keys, with no sampling: each segment is a cubic Hermite, whose Bernstein
 * control points are its ends and the ends moved a third of the segment along
 * their tangents (Farin 2002, Curves and Surfaces for CAGD, 5th ed., section
 * 7.5), and a Bezier curve lies in the convex hull of its control points
 * (section 4.2), so a segment whose control points all lie in the range stays
 * in it. The test is sufficient, not necessary, so a failing segment is split
 * once at its middle (de Casteljau) and each half tested again, as Drake bounds
 * a trajectory's B-spline control points (`AddPositionBounds`,
 * kinematic_trajectory_optimization.cc, lines 647-690). A segment still failing
 * is refused, never clamped, since a clamp would change the authored pose.
 */
export function admitRanges(
  body: IAutoMovieMotionHumanActionContext["body"],
  times: readonly number[],
  path: IViaPoints,
  bones: readonly AutoMovieHumanoidBone[],
  keyed: readonly IKeyed<string>[],
  offset?: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  for (const [b, bone] of bones.entries()) {
    const limits: IAutoMovieJointConstraint | null =
      AutoMovieEngineKinematics.getConstraint(
        bone,
        readHumanBone(body, bone)?.constraint ?? null,
      );
    for (const axis of [0, 1, 2] as const) {
      const range: IAutoMovieAngleRange | null | undefined =
        axis === 0
          ? limits?.flexion
          : axis === 1
            ? limits?.abduction
            : limits?.twist;
      if (range === null || range === undefined) continue;
      const least: number = range.min - RANGE_TOLERANCE;
      const most: number = range.max + RANGE_TOLERANCE;
      const name: string =
        axis === 0 ? "flexion" : axis === 1 ? "abduction" : "twist";
      const curve: AutoMovieEngineMotionKeyCurve.IPrepared =
        path.curves[6 + 3 * b + axis]!;
      const certification: AutoMovieEngineMotionKeyCurve.IWithin =
        curve.within({ low: least, high: most });
      if (certification.within) continue;
      for (const [s, certified] of certification.segments.entries()) {
        if (certified) continue;
        const { range: hull }: AutoMovieEngineMotionKeyCurve.IScalarSegment =
          curve.segments[s]!;
        const high: boolean = hull.high > most;
        const reached: number = high ? hull.high : hull.low;
        const nearest: number =
          Math.abs(reached - curve.at(times[s]!)) <=
          Math.abs(reached - curve.at(times[s + 1]!))
            ? s
            : s + 1;
        return refuseHumanMotion({
          kind: "parameter",
          axis: `keys[${nearest}].posture`,
          value: keyed[nearest]!.time,
          feasible: {
            kind: "range",
            minimum: range.min,
            maximum: range.max,
            unit: "degrees",
          },
          reason: `between "${keyed[s]!.time}" and "${keyed[s + 1]!.time}" the ${bone}'s ${name} may reach ${reached.toFixed(2)} degrees, past its ${high ? "maximum" : "minimum"} of ${(high ? range.max : range.min).toFixed(2)}`,
          fix: "keep the keys' angles farther from the range's end, space the keys farther apart, or stop at the key with a second key of the same posture",
        }, offset === undefined ? undefined : offset + times[nearest]!);
      }
    }
  }
  return { success: true, value: undefined };
}
