import type {
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMovieScanJointRom,
  IAutoMovieSwingTwistLimit,
  IAutoMovieValidateJointRom,
  IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import { prepareSwingTwistRange } from "../kinematics/swing-twist/prepareSwingTwistRange";
import type { IRomReport } from "./IRomReport";
import { prepareFlexedRange } from "./prepareFlexedRange";
import { prepareScanJointRom } from "./prepareScanJointRom";

export function prepareValidateJointRom(
  bone: AutoMovieHumanoidBone,
  constraint: IAutoMovieJointConstraint,
  rig?: IAutoMovieValidateJointRom.IProps["rig"],
): (
  joint: IAutoMovieJointPose,
  path: string,
  collector: IAutoMovieViolationAppendSink,
) => void {
  const flexed: Record<
    "abduction" | "twist",
    (flexion: number | null) => IAutoMovieAngleRange | null
  > = {
    abduction: prepareFlexedRange(constraint, "abduction"),
    twist: prepareFlexedRange(constraint, "twist"),
  };
  // The faults and their distances come from `prepareScanJointRom`, the measure the solvers rank candidates by; only their wording is decided here.
  const scanned: (joint: IAutoMovieJointPose, report: IRomReport) => void =
    prepareScanJointRom(
      bone,
      constraint,
      rig === undefined ||
        constraint.swingTwist === undefined ||
        constraint.swingTwist === null
        ? undefined
        : prepareSwingTwistRange(bone, rig, constraint),
    );
  return (
    joint: IAutoMovieJointPose,
    path: string,
    collector: IAutoMovieViolationAppendSink,
  ): void =>
  scanned(
    joint,
    (
      part: IAutoMovieScanJointRom.Part,
      actual: number,
      overshoot: number,
    ): void => {
      const swingTwist: IAutoMovieSwingTwistLimit | null =
        constraint.swingTwist ?? null;
      if (swingTwist !== null) {
        collector.push(
          "rom",
          `${path}.${part}`,
          part === "swing"
            ? `${joint.bone} must point where its flexion and abduction ranges reach, but points ${actual.toFixed(1)}° from rest, ${overshoot.toFixed(1)}° past that reach on its great circle`
            : `${joint.bone} turn about its own axis must be within [${swingTwist.twist.min}, ${swingTwist.twist.max}]° from its rest (swing and twist), but was ${actual.toFixed(1)} (${overshoot.toFixed(1)}° past limit)`,
          actual,
          overshoot,
        );
        return;
      }
      if (part === "swing") {
        collector.push(
          "rom",
          `${path}.swing`,
          `${joint.bone} combined flexion+abduction swing must be within ${constraint.swingDeg}° of neutral (the joint's reachable cone), but was ${actual.toFixed(1)}° (${overshoot.toFixed(1)}° past the cone)`,
          actual,
          overshoot,
        );
        return;
      }
      const allowed: IAutoMovieAngleRange | null =
        part === "flexion"
          ? constraint.flexion
          : flexed[part](joint.flexion);
      if (allowed === null)
        collector.push(
          "rom",
          `${path}.${part}`,
          `${joint.bone} does not move in ${part}; this axis must be null or 0, but was ${actual} (${overshoot}° off)`,
          actual,
          overshoot,
        );
      else
        collector.push(
          "rom",
          `${path}.${part}`,
          `${joint.bone} ${part} must be within [${allowed.min}, ${allowed.max}]° (anatomical ROM), but was ${actual} (${overshoot}° past limit)`,
          actual,
          overshoot,
        );
    },
  );
}
