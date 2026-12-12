import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDrinkingArm,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { prepareProjectHumanLimb } from "../arm-pose-planning/prepareProjectHumanLimb";
import { prepareHumanLimbReference } from "../mobility-aids/crutches/prepareHumanLimbReference";
import type { HumanDrinkingArmSelectReference } from "../touch-placement/drinking/HumanDrinkingArmSelectReference";
import type { IHumanDrinkingArmObservation } from "../touch-placement/drinking/IHumanDrinkingArmObservation";
import { prepareDrinkingShoulder } from "../touch-placement/drinking/prepareDrinkingShoulder";
import { prepareHumanTouchArmReference } from "../touch-placement/prepareHumanTouchArmReference";
import { prepareHumanTouchArmReferenceBoundedReference } from "../touch-placement/prepareHumanTouchArmReferenceBoundedReference";
import type { IHumanPoseBones } from "./IHumanPoseBones";
import { angle } from "./prepare-human-drinking-arm/angle";
import { degrees } from "./prepare-human-drinking-arm/degrees";
import { preparePoseBones } from "./preparePoseBones";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";
import { readHumanBone } from "./readHumanBone";

/**
 * The arm the resolver fits for a goal, read on its displayed bones.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Returns: The stage of the posture the arm is solved on, with the pose of that
 * posture with this arm's goal left out where a search lends it
 * (`prepareHumanDrinkingArmRead`): then only the arm is fitted on it. Its
 * reader takes the arm's goal, whose rotation lays the vessel's axis; whether
 * the fit is held to the goal's own reference (`humanTouchArmReference`), as a
 * touch stroke holds it, or fitted on the posture alone; and the vessel's axis
 * in the hand's frame, whose reached direction the tilt measures against the
 * asked one, without which the tilt is how far the reached hand carries the
 * direction the goal stands on the world's up.
 */
export function prepareHumanDrinkingArm(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (
  posture: IAutoMovieMotionHumanPosture,
  base?: IAutoMoviePose,
) => (
  goal: IAutoMovieHumanLimbGoal,
  referred: boolean,
  axis?: IAutoMovieVector3,
  select?: HumanDrinkingArmSelectReference,
) => IHumanDrinkingArmObservation {
  const left: boolean = side === "left";
  const limb: "leftArm" | "rightArm" = left ? "leftArm" : "rightArm";
  const forearm: "leftLowerArm" | "rightLowerArm" = left
    ? "leftLowerArm"
    : "rightLowerArm";
  const hand: number = left
    ? AutoMovieEngineBoneIndex.leftHand
    : AutoMovieEngineBoneIndex.rightHand;
  const requested: readonly AutoMovieHumanoidBone[] = left
    ? ["leftUpperArm", "leftLowerArm", "leftHand", "leftUpperLeg"]
    : ["rightUpperArm", "rightLowerArm", "rightHand", "rightUpperLeg"];
  const frames: IHumanPoseBones = preparePoseBones(body, requested);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body, requested);
  const fit: ReturnType<typeof prepareProjectHumanLimb> = prepareProjectHumanLimb(
    body,
    limb,
  );
  const measured: ReturnType<typeof prepareDrinkingShoulder> =
    prepareDrinkingShoulder(side);
  const referenced: ReturnType<typeof prepareHumanTouchArmReference> =
    prepareHumanTouchArmReference(body, side);
  const bounded: ReturnType<
    typeof prepareHumanTouchArmReferenceBoundedReference
  > = prepareHumanTouchArmReferenceBoundedReference(body, side);
  const reached: ReturnType<typeof prepareHumanLimbReference> =
    prepareHumanLimbReference(limb);
  const angles: ReturnType<typeof prepareHumanArmAnglesAngles> =
    prepareHumanArmAnglesAngles(side);
  const range: IAutoMovieAngleRange | null =
    AutoMovieEngineKinematics.getConstraint(
      forearm,
      readHumanBone(body, forearm)?.constraint ?? null,
    )?.twist ?? null;
  return (
    posture: IAutoMovieMotionHumanPosture,
    base?: IAutoMoviePose,
  ): ((
    goal: IAutoMovieHumanLimbGoal,
    referred: boolean,
    axis?: IAutoMovieVector3,
    select?: HumanDrinkingArmSelectReference,
  ) => IHumanDrinkingArmObservation) => {
    const only:
      | ((fitted: IAutoMovieHumanLimbGoal) => IAutoMoviePose)
      | undefined =
      base === undefined
        ? undefined
        : (fitted: IAutoMovieHumanLimbGoal): IAutoMoviePose =>
            fit(base, fitted, ["left", "right"]).pose;
    return (
      goal: IAutoMovieHumanLimbGoal,
      referred: boolean,
      axis?: IAutoMovieVector3,
      select?: HumanDrinkingArmSelectReference,
    ): IHumanDrinkingArmObservation => {
      const attached: IAutoMovieHumanLimbGoal = referred
        ? {
            ...goal,
            reference: referenced(posture, goal, only),
          }
        : goal;
      const pose: IAutoMoviePose =
        only !== undefined
          ? only(attached)
          : resolve({
              ...posture,
              limbs: left
                ? { ...posture.limbs, leftArm: attached }
                : { ...posture.limbs, rightArm: attached },
            }).pose;
      const bones: IAutoMovieResolvedBones = frames(pose);
      const shoulder: IAutoMovieMotionHumanDrinkingArm.IMeasuredResult =
        measured(bones, posture.yaw);
      const twist: number = angles(pose).lower[2];
      const arm: IHumanDrinkingArmObservation = {
        tilt:
          axis === undefined
            ? angle(bones[hand]!.worldRotation, goal)
            : degrees(
                AutoMovieEngineVector3.dot(
                  AutoMovieEngineVector3.normalize(
                    AutoMovieEngineQuaternion.rotateVector(
                      bones[hand]!.worldRotation,
                      axis,
                    ),
                  ),
                  AutoMovieEngineVector3.normalize(
                    AutoMovieEngineQuaternion.rotateVector(
                      goal.rotation!,
                      axis,
                    ),
                  ),
                ),
              ),
        flexion: shoulder.flexion,
        abduction: shoulder.abduction,
        room:
          range === null
            ? Infinity
            : Math.min(twist - range.min, range.max - twist),
        twist,
      };
      // Only the independent-arm solve has the exact same dependency set as
      // the reference fit. Other postures keep their full reference solve.
      if (only !== undefined && !referred && select?.(arm))
        arm.reference = bounded(reached(pose));
      return arm;
    };
  };
}
