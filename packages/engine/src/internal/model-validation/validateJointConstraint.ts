import {
  IAutoMovieAngleRange,
  IAutoMovieFlexedCeiling,
  IAutoMovieJointConstraint,
  type IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import { swingConeAngle } from "../joint-rom/swingConeAngle";
import { CONSTRAINT_AXES } from "../motion-validation/CONSTRAINT_AXES";
import { constraintSwingCandidates } from "../motion-validation/constraintSwingCandidates";
import { validateAngleRange } from "./validateAngleRange";

/**
 * Check ordered degree intervals and whether the admitted flexion/abduction
 * box reaches the declared swing cone.
 */
export function validateJointConstraint(
  constraint: IAutoMovieJointConstraint,
  path: string,
  collector: IAutoMovieViolationAppendSink,
): void {
  for (const axis of CONSTRAINT_AXES) {
    const range: IAutoMovieAngleRange | null = constraint[axis];
    if (range !== null) validateAngleRange(range, `${path}.${axis}`, collector);
  }

  if (constraint.swingTwist !== undefined && constraint.swingTwist !== null) {
    validateAngleRange(
      constraint.swingTwist.twist,
      `${path}.swingTwist.twist`,
      collector,
    );
    // The swing is read from the flexion and abduction intervals, so a
    // swing-twist joint must have both.
    for (const axis of ["flexion", "abduction"] as const)
      if (constraint[axis] === null)
        collector.push(
          "range",
          `${path}.${axis}`,
          `a swing-twist joint reads its swing from its flexion and abduction ranges, so ${axis} must not be null`,
          null,
        );
  }

  // A flexed ceiling rises from a moving axis's own ceiling at a positive
  // flexion.
  for (const [axis, key] of [
    ["abduction", "abductionFlexed"],
    ["twist", "twistFlexed"],
  ] as const) {
    const flexed: IAutoMovieFlexedCeiling | null | undefined = constraint[key];
    if (flexed === undefined || flexed === null) continue;
    const allowed: IAutoMovieAngleRange | null = constraint[axis];
    if (allowed === null || flexed.flexion <= 0 || flexed.max < allowed.max)
      collector.push(
        "range",
        `${path}.${key}`,
        `a flexed ${axis} ceiling needs a moving ${axis}, a flexion above 0 and a ceiling at least the ${axis}'s own max, but was flexion ${flexed.flexion}, max ${flexed.max}`,
        flexed.max,
      );
  }

  if (constraint.swingDeg !== undefined && constraint.swingDeg !== null) {
    const swingDeg: number = constraint.swingDeg;
    if (swingDeg <= 0)
      collector.push(
        "range",
        `${path}.swingDeg`,
        `swingDeg must be > 0, but was ${swingDeg}`,
        swingDeg,
      );
    else {
      const flexion: number[] | null = constraintSwingCandidates(
        constraint.flexion,
      );
      const abduction: number[] | null = constraintSwingCandidates(
        constraint.abduction,
      );
      if (flexion === null || abduction === null) return;
      let minimumSwing: number = Number.POSITIVE_INFINITY;
      for (const flex of flexion)
        for (const abduct of abduction)
          minimumSwing = Math.min(
            minimumSwing,
            swingConeAngle(flex, abduct),
          );
      if (minimumSwing > swingDeg)
        collector.push(
          "range",
          `${path}.swingDeg`,
          `a swing-coned joint must admit at least one pose: the minimum swing within its flexion/abduction ranges is ${minimumSwing.toFixed(1)} degrees, past this ${swingDeg} degree cone, so no pose satisfies both the ranges and the cone`,
          swingDeg,
        );
    }
  }
}
