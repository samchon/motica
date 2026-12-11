import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { IHumanLimbBeneath } from "./IHumanLimbBeneath";
import type { IHumanLimbBeneathGoal } from "./IHumanLimbBeneathGoal";
import { prepareHumanLimbBeneath } from "./prepareHumanLimbBeneath";

/**
 * The goal the parts beneath hold an arm at, in the world, its elbow where they
 * place it; the hand as they place it where none holds the arm.
 * Parameter context: The occurrence's context.
 * Parameter side: The arm.
 * Returns: The reader of the posture beneath at a second and that second.
 */
export function prepareReadHumanArmBeneath(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
) => IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const left: boolean = side === "left";
  const elbowIndex: number = left
    ? AutoMovieEngineBoneIndex.leftLowerArm
    : AutoMovieEngineBoneIndex.rightLowerArm;
  const handIndex: number = left
    ? AutoMovieEngineBoneIndex.leftHand
    : AutoMovieEngineBoneIndex.rightHand;
  const beneath: (t: number) => IHumanLimbBeneath | undefined =
    prepareHumanLimbBeneath(context, left ? "leftArm" : "rightArm");
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  return (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> => {
    const bones: IAutoMovieResolvedBones = posed(assemble(posture).pose);
    const elbow: IAutoMovieResolvedBone = bones[elbowIndex]!;
    const hand: IAutoMovieResolvedBone = bones[handIndex]!;
    const source: IHumanLimbBeneath | undefined = beneath(t);
    // A posture goal already placed the hand in the supplied posture.
    const observed: ReturnType<IHumanLimbBeneath["goal"]> | undefined =
      source?.track === undefined ? undefined : source.goal(t);
    if (observed?.success === false) return observed;
    const goal: IHumanLimbBeneathGoal | undefined = observed?.value;
    return { success: true, ...(observed?.warnings === undefined ? {} : { warnings: observed.warnings }), value: {
      point: goal?.world ?? hand.worldPosition,
      rotation:
        goal === undefined || source?.track?.wrist !== undefined
          ? hand.worldRotation
          : goal.frame === undefined
            ? goal.rotation
            : AutoMovieEngineQuaternion.multiply(
                goal.frame.rotation,
                goal.rotation,
              ),
      bend: elbow.worldPosition,
    } };
  };
}
