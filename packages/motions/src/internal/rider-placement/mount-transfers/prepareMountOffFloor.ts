import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadHumanLimbSeed } from "../../body-kinematics/prepareReadHumanLimbSeed";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { prepareBlendHumanJointBetween } from "../../joint-interpolation/prepareBlendHumanJointBetween";
import type { MountOffInterval } from "./MountOffInterval";
import type { IKnot } from "./IKnot";
import type { IPrepareMountOffFloorPlaced } from "./IPrepareMountOffFloorPlaced";
import type { PrepareMountOffFloorRead } from "./PrepareMountOffFloorRead";
import type { JointRead } from "./JointRead";

/**
 * The ground plant after a dismount. At touchdown a leg acquires its own
 * floor placement, with no swivel carried over from its flight. Fit the
 * stance knots with the native contact re-aim, then keep its reached foot
 * turn and actual knee branch. Playback reconstructs the ankle about the
 * fixed stance contact and uses the prepared branch for closed-form placement.
 * Parameter body: The dismounting body.
 * Parameter side: The leg taking the floor.
 * Parameter start: The touchdown, on the action clock.
 * Parameter end: The end of the stance on that clock.
 * Parameter posture: The lower posture with the authored floor goal.
 * Returns: The floor goal and toes at a second of the plant.
 */
export function prepareMountOffFloor(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  start: number,
  end: number,
  posture: (t: number) => IAutoMovieMotionHumanPosture,
): PrepareMountOffFloorRead {
  const left: boolean = side === "left";
  const limb: AutoMovieHumanLimb = left ? "leftLeg" : "rightLeg";
  const foot: AutoMovieHumanoidBone = left ? "leftFoot" : "rightFoot";
  const toes: AutoMovieHumanoidBone = left ? "leftToes" : "rightToes";
  const bones: readonly AutoMovieHumanoidBone[] = [
    left ? "leftUpperLeg" : "rightUpperLeg",
    left ? "leftLowerLeg" : "rightLowerLeg",
    foot,
    toes,
  ];
  // One leg's goal written to its own field, or its seed read for the near fit.
  function goalOf(goal: IAutoMovieHumanLimbGoal): {
    leftLeg?: IAutoMovieHumanLimbGoal;
    rightLeg?: IAutoMovieHumanLimbGoal;
  } {
    return left ? { leftLeg: goal } : { rightLeg: goal };
  }
  const rest: IAutoMovieHumanLimbGoal = (
    left ? posture(end).limbs.leftLeg : posture(end).limbs.rightLeg
  )!;
  const contact: IAutoMovieVector3 = rest.contact!;
  const anchor: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    rest.point,
    AutoMovieEngineQuaternion.rotateVector(rest.rotation!, contact),
  );
  const readFoot: IHumanPoseBones = preparePoseBones(body, [foot]);
  const footIndex: number = AutoMovieEngineBoneIndex[foot];
  const resolve = prepareResolveHumanPosture(body);
  const readSeed = prepareReadHumanLimbSeed(body, limb);
  const jointsBetween = bones.map((bone) =>
    prepareBlendHumanJointBetween(body, bone),
  );
  const step: number = HUMAN_ARM_TRAJECTORY_STEP;
  const times: readonly number[] =
    AutoMovieEngineMotionSampling.prepareWindowSampleTimes(
      start,
      end,
      1 / step,
    );
  const knots: IKnot[] = [];
  for (const t of times) {
    const at: IAutoMovieMotionHumanPosture = posture(t);
    const asked: IAutoMovieHumanLimbGoal = (
      left ? at.limbs.leftLeg : at.limbs.rightLeg
    )!;
    const previous: IAutoMovieSwivelSeed | null = knots.at(-1)?.seed ?? null;
    const placed: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
      resolve(
        {
          ...at,
          limbs: goalOf({
            ...asked,
            point: AutoMovieEngineVector3.subtract(
              anchor,
              AutoMovieEngineQuaternion.rotateVector(asked.rotation!, contact),
            ),
          }),
        },
        {
          near: previous === null
            ? undefined
            : left
              ? {
                  leftLeg: {
                    ...previous,
                    tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
                  },
                }
              : {
                  rightLeg: {
                    ...previous,
                    tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
                  },
                },
        },
      );
    const joints: IAutoMovieMotionHumanPosture["joints"] = {};
    for (const joint of placed.pose.joints)
      if (
        joint.bone === bones[0] ||
        joint.bone === bones[1] ||
        joint.bone === foot ||
        joint.bone === toes
      )
        joints[joint.bone] = [
          joint.flexion ?? 0,
          joint.abduction ?? 0,
          joint.twist ?? 0,
        ];
    // A native fallback can still land exactly on the contact. Read its
    // achieved swivel from the real joints instead of keeping the old seed.
    knots.push({
      bend: asked.bend,
      rotation: readFoot(placed.pose)[footIndex]!.worldRotation,
      seed: readSeed(placed.pose),
      joints,
    });
  }
  const intervals: MountOffInterval[] = knots
    .slice(0, Math.max(1, knots.length - 1))
    .map((a: IKnot, index: number): MountOffInterval => {
      const b: IKnot = knots[index + 1] ?? a;
      // A free knee axis or a degenerate chain has no hinge coordinates. A
      // branch change likewise has no single swivel chart. Keep the actual
      // planted joint endpoints through that interval.
      if (
        a.seed === null ||
        b.seed === null ||
        a.seed.branch !== b.seed.branch
      ) {
        const reads: readonly (readonly [AutoMovieHumanoidBone, JointRead])[] =
          bones.flatMap((bone, i) => {
            const from = a.joints[bone];
            const to = b.joints[bone];
            return from === undefined || to === undefined
              ? []
              : [[bone, jointsBetween[i]!(from, to)] as const];
          });
        return (u: number): IPrepareMountOffFloorPlaced => {
          const joints: IAutoMovieMotionHumanPosture["joints"] = {};
          for (const [bone, read] of reads) joints[bone] = read(u);
          return { joints };
        };
      }
      const from: IAutoMovieSwivelSeed = a.seed;
      const to: IAutoMovieSwivelSeed = b.seed;
      const swivel: number = AutoMovieEngineMath.wrapDegrees(
        to.swivel - from.swivel,
      );
      const fromToes = a.joints[toes];
      const toToes = b.joints[toes];
      const toe: JointRead | undefined =
        fromToes === undefined || toToes === undefined
          ? undefined
          : jointsBetween[3]!(fromToes, toToes);
      const rotationAt = AutoMovieEngineQuaternion.prepareSlerp(a.rotation, b.rotation);
      const bendAt = AutoMovieEngineVector3.prepareLerp(a.bend, b.bend);
      return (u: number): IPrepareMountOffFloorPlaced => {
        const rotation: IAutoMovieQuaternion = rotationAt(u);
        return {
          goal: {
            point: AutoMovieEngineVector3.subtract(
              anchor,
              AutoMovieEngineQuaternion.rotateVector(rotation, contact),
            ),
            rotation,
            bend: bendAt(u),
            planted: true,
            contact,
            seed: { ...from, swivel: from.swivel + u * swivel },
          },
          joints:
            toe === undefined
              ? {}
              : left
                ? { leftToes: toe(u) }
                : { rightToes: toe(u) },
        };
      };
    });
  const reads: readonly PrepareMountOffFloorRead[] = intervals.map(
    (read: MountOffInterval, index: number): PrepareMountOffFloorRead => {
      const end: number | undefined = times[index + 1];
      if (end === undefined) return (): IPrepareMountOffFloorPlaced => read(0);
      const start: number = times[index]!;
      const length: number = end - start;
      return (t: number): IPrepareMountOffFloorPlaced =>
        read(Math.min(1, Math.max(0, (t - start) / length)));
    },
  );
  const firstAfter: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      times.length,
      (i: number): number => times[i]!,
    );
  return (t: number): IPrepareMountOffFloorPlaced => {
    // The last knot that has begun, kept within the knots that have a next.
    const low: number = Math.max(
      0,
      Math.min(times.length - 2, firstAfter(t) - 1),
    );
    return reads[low]!(t);
  };
}
