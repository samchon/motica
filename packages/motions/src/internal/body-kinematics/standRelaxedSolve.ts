import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineRomTolerance,
} from "@automovie/engine";
import type {
  IAutoMovieAngleRange,
  IAutoMovieClampPose,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareStandStance } from "../foot-support/prepareStandStance";
import {
  prepareHumanDigitColliders,
} from "../hand-kinematics/prepareHumanDigitColliders";
import { prepareTestHumanDigitPenetration } from "../hand-kinematics/prepareTestHumanDigitPenetration";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_BONES_ARMS } from "./HUMAN_BONES_ARMS";
import { preparePoseBones } from "./preparePoseBones";
import { readHumanBone } from "./readHumanBone";
import type { IHangingParts } from "./stand-relaxed-solve/IHangingParts";
import type { IHangingResolved } from "./stand-relaxed-solve/IHangingResolved";
import { prepareHanging } from "./stand-relaxed-solve/prepareHanging";
import { prepareHangingArmPenetration } from "./stand-relaxed-solve/prepareHangingArmPenetration";
import { prepareHangingParts } from "./stand-relaxed-solve/prepareHangingParts";
import {
  prepareHangingResolved,
} from "./stand-relaxed-solve/prepareHangingResolved";

/**
 * Solve the relaxed hanging arms beside the trunk.
 *
 * Keep the standing elbow and the relaxed fingers. Measure the phalanges
 * before digit clearing and the forearms and palms against the trunk.
 *
 * @param body The body.
 * @returns The arms' and hands' clinical angles, or the shoulder finding.
 */
export function standRelaxedSolve(
  body: IAutoMovieMotionHumanBody,
): IAutoMovieResult<IAutoMovieMotionHumanBody["relaxed"], IAutoMovieMotionError, null> {
  const standing: IAutoMovieMotionHumanPosture = prepareStandStance(body)(
    { x: 0, y: 0, z: 0 },
    0,
    {},
  );
  const digitColliders: ReturnType<typeof prepareHumanDigitColliders> =
    prepareHumanDigitColliders(body);
  const penetrates: ReturnType<typeof prepareTestHumanDigitPenetration> =
    prepareTestHumanDigitPenetration(body, digitColliders());
  const hanging: ReturnType<typeof prepareHanging> = prepareHanging(
    HumanHandShape("left", "relaxed"),
    HumanHandShape("right", "relaxed"),
  );
  const resolved: ReturnType<typeof prepareHangingResolved> =
    prepareHangingResolved(body, hanging, standing);
  // The stance is resolved once. A candidate differs from it in the two
  // upper arms' direct angles alone: assembly clamps each direct joint on
  // its own, the stance's leg fits read no arm, and it asks no arm or digit
  // goal, so the pose of another candidate is the first one's with those two
  // records clamped anew. The bones an upper arm carries are then the only
  // frames and colliders that move; the rest of the body is placed once.
  // Only a stance that leaves the arms to their direct angles is one pose
  // with two records varying; any other keeps the whole resolve a candidate.
  const clampJoint: IAutoMovieClampPose.IJoints = body.projection.joints;
  const first: IHangingResolved = resolved(0);
  const armContact: ReturnType<typeof prepareHangingArmPenetration> =
    prepareHangingArmPenetration(body);
  const fixedTrunk: ReturnType<typeof armContact> = armContact(first.bones);
  const parts: IHangingParts | undefined =
    clampJoint !== undefined &&
    standing.digits === undefined &&
    standing.limbs.leftArm === undefined &&
    standing.limbs.rightArm === undefined &&
    standing.joints.leftUpperArm === undefined &&
    standing.joints.rightUpperArm === undefined
      ? prepareHangingParts(body, digitColliders)(first.bones)
      : undefined;

  // The upper arms' places among the first candidate's joints.
  const shoulders: readonly ("leftUpperArm" | "rightUpperArm" | undefined)[] =
    first.pose.joints.map(({ bone }: IAutoMovieJointPose) =>
      bone === "leftUpperArm" || bone === "rightUpperArm" ? bone : undefined,
    );
  const armsOf: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    HUMAN_BONES_ARMS,
  );
  const carriedOf: ReturnType<typeof preparePoseBones> | undefined =
    parts === undefined ? undefined : preparePoseBones(body, parts.carried);

  // Read the stated shape before the posture resolver's digit clearing.
  function sinks(abduction: number): boolean {
    if (parts === undefined || carriedOf === undefined) {
      const { bones } = resolved(abduction);
      return armContact(bones)(bones) || penetrates(bones);
    }
    const turned: IAutoMoviePose = {
      ...first.pose,
      joints: first.pose.joints.map(
        (j: IAutoMovieJointPose, place: number): IAutoMovieJointPose => {
          const bone: "leftUpperArm" | "rightUpperArm" | undefined =
            shoulders[place];
          return bone === undefined
            ? j
            : clampJoint!({ bone, flexion: 0, abduction, twist: 0 });
        },
      ),
    };
    const arms: IAutoMovieResolvedBones = armsOf(turned);
    if (fixedTrunk(arms)) return true;
    const status: boolean | undefined = parts.clearance?.(arms);
    if (status !== undefined) return status;
    const moved: IAutoMovieResolvedBones = carriedOf(turned);
    return penetrates(moved, [...parts.still, ...parts.placeCarried(moved)]);
  }
  if (!fixedTrunk(first.bones) && !penetrates(first.bones, parts?.placed))
    return { success: true, value: hanging(0) };

  const limits: number[] = [];
  for (const bone of ["leftUpperArm", "rightUpperArm"] as const) {
    const range: IAutoMovieAngleRange | null | undefined =
      AutoMovieEngineKinematics.getConstraint(
        bone,
        readHumanBone(body, bone)?.constraint ?? null,
      )?.abduction;
    if (range === null || range === undefined)
      return refuseHumanMotion({
        kind: "base",
        axis: `${bone}.abduction`,
        value: range,
        reason: `The ${bone} has no abduction range to hang the arm in`,
        fix: "give the shoulder an abduction range that can clear the quiet stance",
      });
    limits.push(range.max);
  }
  // The hanging arc ends with the arm horizontal. A higher angle can bring
  // the forearm toward the head again. Each candidate passes the rig's own
  // joint clamp, including the side with the smaller abduction range.
  const high: number = Math.min(90, Math.max(...limits));
  if (high <= 0 || sinks(high))
    return refuseHumanMotion({
      kind: "base",
      axis: "body.relaxed",
      value: high,
      reason: "The forearms or hands cannot clear the body in the shoulders' hanging ranges",
      fix: "give the shoulders enough range for the arms and hands to hang clear",
    });
  const abduction: number = AutoMovieEngineMath.bracketedBisection(
    sinks,
    0,
    high,
    AutoMovieEngineRomTolerance,
  );
  const angles: ReturnType<typeof hanging> = hanging(abduction);
  for (const bone of ["leftUpperArm", "rightUpperArm"] as const) {
    const joint: IAutoMovieJointPose = body.projection.values(bone, 0, abduction, 0);
    angles[bone] = [joint.flexion ?? 0, joint.abduction ?? 0, joint.twist ?? 0];
  }
  return { success: true, value: angles };
}
