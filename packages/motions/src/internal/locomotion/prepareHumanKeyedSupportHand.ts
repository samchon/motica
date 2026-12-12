import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import type { IHumanKeyedSupportContact } from "./IHumanKeyedSupportContact";
import type { IPrepareHumanKeyedSupportKey as IKey } from "./IPrepareHumanKeyedSupportKey";

/** Keep a fixed hand on its material site as the fitted trunk moves. */
export function prepareHumanKeyedSupportHand(
  context: IAutoMovieMotionHumanActionContext,
  contact: IHumanKeyedSupportContact,
  keys: readonly IKey[],
  pose: (key: IKey) => IAutoMoviePose,
  bones: (pose: IAutoMoviePose) => IAutoMovieResolvedBones,
): ReturnType<typeof prepareHumanLimbTrackResult> {
  const side: AutoMovieHumanSide = contact.window.part === "leftHand" ? "left" : "right";
  const fitted = keys.map((key) => {
    const posed: IAutoMoviePose = pose(key);
    return { key, posed, bones: bones(posed) };
  });
  const hand: IAutoMovieResolvedBone =
    fitted[0]!.bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
  const local: IAutoMovieVector3 = contact.frame.point;
  const wrist: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    contact.fixed!.position,
    AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, local),
  );
  return prepareHumanLimbTrackResult({
    body: context.body,
    limb: `${side}Arm`,
    start: contact.start,
    end: contact.end,
    command: "AutoMovieMotionHumanBase.support",
    ...(context.work === undefined ? {} : { work: context.work }),
    keys: fitted.map(({ key, posed, bones: resolved }): IHumanLimbKey => ({
      time: key.time,
      type: key.type,
      pose: posed,
      fixedWrist: true,
      goal: {
        point: wrist,
        bend: resolved[AutoMovieEngineBoneIndex[`${side}LowerArm`]]!.worldPosition,
        rotation: hand.worldRotation,
        contact: local,
        reach: "exact",
        planted: true,
      },
    })),
  });
}
