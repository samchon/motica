import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieMotionHumanChannel,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import type { IPrepareSupportHelperGripArm as IArm } from "./IPrepareSupportHelperGripArm";
import type { SupportHelperFollow } from "./SupportHelperFollow";
import type { SupportHelperRead } from "./SupportHelperRead";

/**
 * Keep a helper's palm on the rising person's displayed palm throughout a
 * closed grip. The rising person's planted trajectory is evaluated first, so their
 * limb never asks the helper for the same instant in return.
 */
export function prepareSupportHelperGrip(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IParams>,
  contacts: readonly IAutoMovieMotionHumanContactWindow[],
  duration: number,
): IAutoMovieResult<SupportHelperFollow | undefined, IAutoMovieMotionError, null> {
  const assist: IAutoMovieMotionHumanSupport.IParams["assist"] =
    context.params.assist;
  if (assist?.role !== "helper") return { success: true, value: undefined };
  const grip: IAutoMovieMotionHumanContactWindow | undefined = contacts.find(
    (w: IAutoMovieMotionHumanContactWindow): boolean =>
      w.kind === "grip" &&
      w.support.kind === "person" &&
      w.support.subject === assist.partner,
  );
  if (grip === undefined) return { success: true, value: undefined };
  const start: number = grip.start * duration;
  const bound: ReturnType<typeof readHumanPerformerBinding> = readHumanPerformerBinding(context, assist.partner, start);
  if (!bound.success) return bound;
  const partner: IAutoMovieMotionHumanPerformerReader = bound.value;
  const region: AutoMovieHumanoidRegion =
    assist.hand === "left" ? "palmLeft" : "palmRight";
  const own: IAutoMovieHumanoidSurfaces.IFrame =
    context.body.surfaces.regions[region];
  const other: IAutoMovieHumanoidSurfaces.IFrame =
    partner.body.surfaces.regions[region];
  const requested: readonly AutoMovieHumanoidBone[] = [other.bone];
  const bones: ReturnType<IAutoMovieMotionHumanPerformerReader["prepareBones"]> =
    partner.prepareBones(requested);
  const index: number = AutoMovieEngineBoneIndex[other.bone];
  const pointOn: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint
  > = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
    other,
  );
  const limb: "leftArm" | "rightArm" =
    assist.hand === "left" ? "leftArm" : "rightArm";
  const { goalOf, written }: IArm =
    assist.hand === "left"
      ? {
          goalOf: ({ limbs }) => limbs.leftArm,
          written: (posture, goal) => ({
            ...posture,
            limbs: { ...posture.limbs, leftArm: goal },
          }),
        }
      : {
          goalOf: ({ limbs }) => limbs.rightArm,
          written: (posture, goal) => ({
            ...posture,
            limbs: { ...posture.limbs, rightArm: goal },
          }),
        };
  const end: number = grip.end * duration;
  // The grip's last second is read where it is the sequence's own.
  const closes: boolean = end >= duration;
  const read: SupportHelperRead = (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieMotionHumanPosture => {
    const goal: IAutoMovieHumanLimbGoal | undefined = goalOf(posture);
    if (
      t < start ||
      (t >= end && !closes) ||
      goal?.rotation === undefined
    )
      return posture;
    const bone: IAutoMovieResolvedBone = bones(context.offset + t)[index]!;
    const point: IAutoMovieVector3 = pointOn(bone);
    const wrist: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      point,
      AutoMovieEngineQuaternion.rotateVector(goal.rotation, own.point),
    );
    return written(posture, { ...goal, point: wrist });
  };
  const follow: SupportHelperFollow = (channels?: readonly AutoMovieMotionHumanChannel[]): SupportHelperRead =>
    channels === undefined || channels.includes(limb)
      ? read
      : (posture: IAutoMovieMotionHumanPosture): IAutoMovieMotionHumanPosture => posture;
  return { ...bound, value: follow };
}
