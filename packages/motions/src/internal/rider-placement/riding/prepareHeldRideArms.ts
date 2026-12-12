import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanRide,
  IAutoMovieMotionPropHold,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { humanHeldGrip } from "../../held-prop/humanHeldGrip";
import { humanHeldHold } from "../../held-prop/humanHeldHold";
import type { IHeldRideArmsKept } from "./IHeldRideArmsKept";

/**
 * Keep each hand that holds a prop and takes none of the ride's grips.
 * Parameter context: The ride's context.
 * Returns: The available holds and their posture, with findings for each missing hand or prop.
 */
export function prepareHeldRideArms(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams>,
): IAutoMovieResult<IHeldRideArmsKept, IAutoMovieMotionError> {
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
  const limbs: IAutoMovieMotionHumanPosture["limbs"] = { ...posture.limbs };
  let joints: IAutoMovieMotionHumanPosture["joints"] = posture.joints;
  const contacts: IAutoMovieMotionHumanContactWindow[] = [];
  const holds: IAutoMovieMotionPropHold[] = [];
  for (const side of [
    "left",
    "right",
  ] as const satisfies readonly AutoMovieHumanSide[]) {
    const left: boolean = side === "left";
    const prop: string | undefined = context.entry.holds[side];
    if (
      prop === undefined ||
      (left ? context.params.hands?.left : context.params.hands?.right) !==
        undefined
    )
      continue;
    const held: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
      context,
      side,
      prop,
    );
    warnings.push(...(held.warnings ?? []));
    if (!held.success) {
      errors.push(...held.errors);
      continue;
    }
    const chain: readonly AutoMovieHumanoidBone[] = left
      ? ["leftLowerArm", "leftHand"]
      : ["rightLowerArm", "rightHand"];
    const shown: IAutoMovieResolvedBones = preparePoseBones(
      context.body,
      chain,
    )(context.entry.pose);
    const wrist: IAutoMovieResolvedBone =
      shown[
        left
          ? AutoMovieEngineBoneIndex.leftHand
          : AutoMovieEngineBoneIndex.rightHand
      ]!;
    const goal: IAutoMovieHumanLimbGoal = {
      point: wrist.worldPosition,
      rotation: wrist.worldRotation,
      bend: shown[
        left
          ? AutoMovieEngineBoneIndex.leftLowerArm
          : AutoMovieEngineBoneIndex.rightLowerArm
      ]!.worldPosition,
    };
    if (left) limbs.leftArm = goal;
    else limbs.rightArm = goal;
    const angles: IAutoMovieMotionHumanArmAngles.IAngles =
      prepareHumanArmAnglesAngles(side)(context.entry.pose);
    joints = { ...joints, ...angles.fingers };
    contacts.push(humanHeldGrip(held.value));
    holds.push(humanHeldHold(context, held.value));
  }
  const value: IHeldRideArmsKept = {
    posture: holds.length === 0 ? posture : { ...posture, limbs, joints },
    contacts,
    holds,
  };
  const findings: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value, ...findings }
    : { success: false, value, errors, ...findings };
}
