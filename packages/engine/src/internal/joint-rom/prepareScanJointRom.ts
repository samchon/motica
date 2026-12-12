import type {
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMoviePreparedJointRotationFrame,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { normalizeClinicalJointAxes } from "../kinematics/joint-axes/normalizeClinicalJointAxes";
import type { IJointComposer } from "../kinematics/joint-rotation/IJointComposer";
import { prepareJointToQuaternionOnBasis } from "../kinematics/joint-rotation/prepareJointToQuaternionOnBasis";
import type { IRomGate } from "./IRomGate";
import type { IRomReport } from "./IRomReport";
import type { IRomScan } from "./IRomScan";
import { SCANNED_AXES } from "./SCANNED_AXES";
import { gatedRange } from "./gatedRange";
import { prepareFlexedRange } from "./prepareFlexedRange";
import { prepareGate } from "./prepareGate";
import { swingConeAngle } from "./swingConeAngle";

export function prepareScanJointRom(
  bone: AutoMovieHumanoidBone,
  constraint: IAutoMovieJointConstraint,
  rig?: IAutoMoviePreparedJointRotationFrame,
): IRomScan {
  const range: IAutoMoviePreparedJointRotationFrame | undefined = gatedRange(
    bone,
    constraint,
    rig,
  );

  // A ball joint gated by swing and twist reads its rotation, not its three
  // angles: the swing past the reach of its flexion and abduction ranges,
  // then the twist past its interval, in the frame its clinical angles are
  // written in: the caller's rig's, or the humanoid tables'.
  if (
    range !== undefined &&
    constraint.swingTwist !== undefined &&
    constraint.swingTwist !== null
  ) {
    const gate: IRomGate = prepareGate(constraint.swingTwist, range);
    const compose: IJointComposer =
      prepareJointToQuaternionOnBasis(
        normalizeClinicalJointAxes(range.axes, "jointToQuaternion axes"),
        range.frame,
      );

    // The rotation the angles were read from, when the caller has it on
    // the range's own frame, is what composing them gives back.
    return (
      joint: IAutoMovieJointPose,
      report: IRomReport,
      rotation?: IAutoMovieQuaternion,
    ): void => gate(rotation ?? compose(joint), report);
  }
  // A hip's abduction and external-rotation ceilings rise with its flexion (`prepareFlexedRange`).
  const flexed: Record<
    "abduction" | "twist",
    (flexion: number | null) => IAutoMovieAngleRange | null
  > = {
    abduction: prepareFlexedRange(constraint, "abduction"),
    twist: prepareFlexedRange(constraint, "twist"),
  };
  return (
    joint: IAutoMovieJointPose,
    report: IRomReport,
  ): void => {
    for (const axis of SCANNED_AXES) {
      const angle: number | null = joint[axis];
      const allowed: IAutoMovieAngleRange | null =
        axis === "flexion" ? constraint.flexion : flexed[axis](joint.flexion);
      if (angle === null) continue;
      // 0 is only implicitly fine on an IMMOBILE axis (it is that axis's rest);
      // against a zero-excluding override like [10, 90] it must report, or
      // validate would call clean what the clamp moves to the min (#1057)
      if (angle === 0 && allowed === null) continue;
      // immobile axis: the gap is the whole distance from the required 0
      if (allowed === null) report(axis, angle, Math.abs(angle));
      else if (angle < allowed.min) report(axis, angle, allowed.min - angle);
      else if (angle > allowed.max) report(axis, angle, angle - allowed.max);
    }

    // Combined swing cone (ball joints): caps the corner the per-axis boxes miss.
    // The cone is a COUPLING between the two axes, not a per-axis check, so a
    // resting (`null`) axis is not exempt. It contributes its actual rotation, 0,
    // exactly as the renderer reads it (`prepareJointToQuaternion`'s `?? 0`).
    // Gating on both axes being non-null made `{flexion:150, abduction:null}` pass
    // while its identical twin `{flexion:150, abduction:0}` (the same quaternion)
    // failed (#1245).
    if (constraint.swingDeg !== undefined && constraint.swingDeg !== null) {
      const swing: number = swingConeAngle(
        joint.flexion ?? 0,
        joint.abduction ?? 0,
      );
      if (swing > constraint.swingDeg)
        report("swing", swing, swing - constraint.swingDeg);
    }
  };
}
