import type {
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMoviePreparedJointRotationFrame,
  IAutoMovieQuaternion,
  IAutoMovieResolvedJointAngles,
  IAutoMovieSwingTwistRange,
} from "@automovie/interface";

import type { IJointComposer } from "../kinematics/joint-rotation/IJointComposer";
import { prepareProjectSwingTwist } from "../kinematics/swing-twist/prepareProjectSwingTwist";
import { prepareReadSwingTwist } from "../kinematics/swing-twist/prepareReadSwingTwist";
import { prepareSwingTwistOvershoot } from "../kinematics/swing-twist/prepareSwingTwistOvershoot";
import { prepareDecomposeJointRotation } from "../pose-resolution/prepareDecomposeJointRotation";
import { prepareJointToQuaternion } from "../pose-resolution/prepareJointToQuaternion";
import type { IJointRecord } from "./IJointRecord";
import { SWING_TWIST_EDGE } from "./SWING_TWIST_EDGE";
import { gatedRange } from "./gatedRange";
import { nearestNeutral } from "./nearestNeutral";
import { prepareFlexedCeiling } from "./prepareFlexedCeiling";
import { prepareRecord } from "./prepareRecord";
import { prepareSwingConeBlend } from "./prepareSwingConeBlend";
import { swingConeAngle } from "./swingConeAngle";

/**
 * Prepare one joint, given as its bone and its range, for the projection of its
 * three clinical angles into that range: the projection `clampJointRom`
 * documents, read from the angles themselves so a writer that has them (a posture's assembly) makes the
 * projected record without first making the record it projects. Null rest
 * stays null, an immobile axis
 * is forced to zero and a swing cap blends toward the box point nearest
 * neutral; a ball joint gated by swing and twist is brought into its range as a
 * rotation and read back in the reading the box prefers, a joint already inside
 * coming back as given.
 * Parameter bone: The joint's bone.
 * Parameter constraint: Its resolved range.
 * Parameter rig: The bone's frame as the caller's rig resolves it; the humanoid
 * tables' when absent.
 * Returns: A reader of a fresh joint record in range, or of the input record
 * where its own angles are the projected ones, from the joint's flexion,
 * abduction and twist, degrees, each null at rest.
 */
export function prepareClampJointRomValues(
  bone: AutoMovieHumanoidBone,
  constraint: IAutoMovieJointConstraint,
  rig?: IAutoMoviePreparedJointRotationFrame,
): (
  flexion: number | null,
  abduction: number | null,
  twist: number | null,
  input?: IAutoMovieJointPose,
) => IAutoMovieJointPose {
  const record: IJointRecord = prepareRecord(bone);
  // A ball joint gated by swing and twist is brought into its range as a
  // rotation (`AutoMovieEngineSwingTwistRange.prepareProject`) and read back in the reading the
  // three-angle box prefers.
  const range: IAutoMoviePreparedJointRotationFrame | undefined = gatedRange(
    bone,
    constraint,
    rig,
  );
  if (range !== undefined) {
    const compose: IJointComposer =
      prepareJointToQuaternion(range.axes, range.frame);
    const readRotation: (
      q: IAutoMovieQuaternion,
    ) => IAutoMovieSwingTwistRange.IReading =
      prepareReadSwingTwist(range);
    const overshoot: (
      q: IAutoMovieQuaternion,
      reading?: IAutoMovieSwingTwistRange.IReading,
    ) => number = prepareSwingTwistOvershoot(constraint, range);
    const project: (
      q: IAutoMovieQuaternion,
      reading?: IAutoMovieSwingTwistRange.IReading,
    ) => IAutoMovieQuaternion = prepareProjectSwingTwist(constraint, range);
    const decompose: (
      q: IAutoMovieQuaternion,
    ) => IAutoMovieResolvedJointAngles =
      prepareDecomposeJointRotation(range.axes, range.frame, {
        bone,
        constraint,
      });
    return (
      flexion: number | null,
      abduction: number | null,
      twist: number | null,
      input?: IAutoMovieJointPose,
    ): IAutoMovieJointPose => {
      const sanitized: IAutoMovieJointPose = record(
        flexion,
        abduction,
        twist,
        input,
      );
      const q: IAutoMovieQuaternion = compose(sanitized);
      // A joint on the range's edge within a rounding error is inside, so a
      // clamped joint clamps to itself. The rotation is read once for both the
      // test and the projection.
      const reading: IAutoMovieSwingTwistRange.IReading = readRotation(q);
      if (overshoot(q, reading) <= SWING_TWIST_EDGE) return sanitized;
      const projected: IAutoMovieQuaternion = project(q, reading);
      const read: IAutoMovieResolvedJointAngles = decompose(projected);
      return {
        bone,
        flexion: read.flexion,
        abduction: read.abduction,
        twist: read.twist,
      };
    };
  }
  const fAllowed: IAutoMovieAngleRange | null = constraint.flexion;
  const aAllowed: IAutoMovieAngleRange | null = constraint.abduction;
  const tAllowed: IAutoMovieAngleRange | null = constraint.twist;
  const fMin: number = fAllowed !== null ? fAllowed.min : 0;
  const fMax: number = fAllowed !== null ? fAllowed.max : 0;
  const aMin: number = aAllowed !== null ? aAllowed.min : 0;
  const aMax: number = aAllowed !== null ? aAllowed.max : 0;
  const tMin: number = tAllowed !== null ? tAllowed.min : 0;
  const tMax: number = tAllowed !== null ? tAllowed.max : 0;
  // A hip's abduction and external-rotation ceilings rise with its flexion.
  const aCeiling: ((flexion: number | null) => number) | null =
    prepareFlexedCeiling(constraint, "abduction");
  const tCeiling: ((flexion: number | null) => number) | null =
    prepareFlexedCeiling(constraint, "twist");
  const anchorFlexion: number = nearestNeutral(fAllowed);
  const anchorAbduction: number = nearestNeutral(aAllowed);
  const swingDeg: number | null | undefined = constraint.swingDeg;
  const hasSwing: boolean = swingDeg !== undefined && swingDeg !== null;
  const swingLimit: number = hasSwing ? swingDeg! : 0;
  const blendBoth: ((flexion: number, abduction: number) => number) | undefined =
    hasSwing
      ? prepareSwingConeBlend(anchorFlexion, anchorAbduction, swingLimit)
      : undefined;
  const blendZeroF: ((flexion: number, abduction: number) => number) | undefined =
    hasSwing
      ? prepareSwingConeBlend(0, anchorAbduction, swingLimit)
      : undefined;
  const blendZeroA: ((flexion: number, abduction: number) => number) | undefined =
    hasSwing ? prepareSwingConeBlend(anchorFlexion, 0, swingLimit) : undefined;
  const blendZeroBoth: ((flexion: number, abduction: number) => number) | undefined =
    hasSwing ? prepareSwingConeBlend(0, 0, swingLimit) : undefined;
  return (
    flexion: number | null,
    abduction: number | null,
    twist: number | null,
    input?: IAutoMovieJointPose,
  ): IAutoMovieJointPose => {
    const f: number | null =
      flexion === null
        ? null
        : fAllowed === null
          ? 0
          : flexion < fMin
            ? fMin
            : flexion > fMax
              ? fMax
              : flexion;
    let a: number | null;
    if (abduction === null) a = null;
    else if (aAllowed === null) a = 0;
    else {
      const maxA: number = aCeiling === null ? aMax : aCeiling(f);
      a = abduction < aMin ? aMin : abduction > maxA ? maxA : abduction;
    }
    let t: number | null;
    if (twist === null) t = null;
    else if (tAllowed === null) t = 0;
    else {
      const maxT: number = tCeiling === null ? tMax : tCeiling(f);
      t = twist < tMin ? tMin : twist > maxT ? maxT : twist;
    }
    // Ball-joint swing cone: pull a corner pose back onto the cone. The cone is a
    // COUPLING between the two axes, not a per-axis check, so a resting (`null`)
    // axis is not exempt from it. It contributes its actual rotation, 0, exactly
    // as the renderer reads it (`jointToQuaternion`'s `?? 0`). Gating the cone on
    // both axes being non-null let `{flexion:150, abduction:null}` keep an angle
    // its identical twin `{flexion:150, abduction:0}` was clamped out of (#1245).
    if (hasSwing) {
      const fv: number = f ?? 0;
      const av: number = a ?? 0;
      if (swingConeAngle(fv, av) <= swingLimit) return record(f, a, t, input);
      // Pull toward the box point nearest neutral rather than toward neutral
      // itself: for a box that excludes neutral, shrinking toward the origin
      // leaves the box (#1245). A resting axis anchors at its own rest, 0.
      const anchorF: number = f === null ? 0 : anchorFlexion;
      const anchorA: number = a === null ? 0 : anchorAbduction;
      const blend: number = (
        f === null
          ? a === null
            ? blendZeroBoth!
            : blendZeroF!
          : a === null
            ? blendZeroA!
            : blendBoth!
      )(fv, av);
      return record(
        // A resting axis stays resting: blending 0 toward its own 0 rest is 0.
        f === null ? null : anchorF + (fv - anchorF) * blend,
        a === null ? null : anchorA + (av - anchorA) * blend,
        t,
        input,
      );
    }
    return record(f, a, t, input);
  };
}
