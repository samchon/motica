import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanEffectorFoot,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import type { IHumanReachMeasuring as IMeasuring } from "./IHumanReachMeasuring";
import {
  readHumanReachEntryEffector as effectorAtEntry,
} from "./readHumanReachEntryEffector";
import { readHumanReachEntryHand as handAtEntry } from "./readHumanReachEntryHand";
import { readHumanReachSocketName as socketName } from "./readHumanReachSocketName";

/**
 * The effector's distance from the limb's end joint: a hand surface's from
 * the wrist (the palm when unnamed), a held or worn point's from the arm's
 * wrist at the entry, a sole point's from the ankle.
 */
export function measureHumanReachEffectorExtent(
  context: IAutoMovieMotionHumanActionContext,
  props: IMeasuring,
  stood?: IAutoMovieVector3,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const arm: boolean = props.limb === "leftArm" || props.limb === "rightArm";
  const effector: IAutoMovieMotionHumanEffector | undefined = props.effector;
  if (arm && (effector?.type === "held" || effector?.type === "worn")) {
    const entry: ReturnType<typeof effectorAtEntry> = stood === undefined
      ? effectorAtEntry(context, props)
      : { success: true, value: stood };
    if (!entry.success) return entry;
    return { ...entry, value: AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        entry.value,
        handAtEntry(context, props.side).position,
      ),
    ) };
  }
  if (arm)
    return { success: true, value: AutoMovieEngineVector3.length(
      humanHandPrepareOffset(
        context.body,
        props.side,
        effector?.type === "hand" ? (effector.surface ?? "palm") : "palm",
        "relaxed",
      )().point,
    ) };
  const point: NonNullable<IAutoMovieMotionHumanEffectorFoot["point"]> =
    effector?.type === "foot" ? (effector.point ?? "sole") : "sole";
  return { success: true, value: AutoMovieEngineVector3.length(
    context.body.surfaces.sockets[socketName(point, props.side)].point,
  ) };
}
