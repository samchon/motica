import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import type { IFramed } from "./IFramed";
import type { IHumanStandFoot } from "./IHumanStandFoot";
import type { IKey } from "./IKey";
import type { IWindow } from "./IWindow";

/**
 * A leg on its foot, fitted at each key of the settle.
 */
export function leg(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  keys: readonly IKey[],
  window: IWindow,
  frame: IAutoMovieRigidTransform | undefined,
  foot: IHumanStandFoot,
): ReturnType<typeof prepareHumanLimbTrackResult> {
  const left: boolean = side === "left";
  const framed: IFramed | undefined =
    frame === undefined
      ? undefined
      : {
          frame,
          local: AutoMovieEngineRigidTransform.prepareLocalPoint(frame),
          inverse: AutoMovieEngineQuaternion.inverse(frame.rotation),
        };
  const goals: readonly IHumanLimbKey[] = keys.map((key: IKey): IHumanLimbKey => {
    const { leftLeg, rightLeg } = key.posture.limbs;
    const goal: IAutoMovieHumanLimbGoal = (left ? leftLeg : rightLeg)!;
    const rotation: IAutoMovieRigidTransform["rotation"] = goal.rotation!;
    return {
      type: key.type,
      time: key.time,
      pose: key.pose,
      ...(framed === undefined
        ? { goal: { ...goal, rotation } }
        : {
            frame: framed.frame,
            goal: {
              ...goal,
              point: framed.local(goal.point),
              rotation: AutoMovieEngineQuaternion.multiply(
                framed.inverse,
                rotation,
              ),
              bend: framed.local(goal.bend!),
            },
          }),
    };
  });
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    ...window,
    body: context.body,
    limb: left ? "leftLeg" : "rightLeg",
    command: "AutoMovieMotionHumanBase.stand",
    ...(context.work === undefined ? {} : { work: context.work }),
    keys: goals,
  });
  if (!track.success || foot.type !== "planted") return track;
  const pivot: IAutoMovieVector3 = goals[0]!.goal.contact!;
  if (goals.some(({ goal }): boolean =>
    AutoMovieEngineVector3.distance(goal.contact!, pivot) !== 0)) return track;
  // A fixed socket stays keyed in the supporting frame. Compute the ankle
  // from it and the interpolated rotation so rocking the foot cannot move
  // the socket between keys.
  return {
    ...track,
    value: {
      ...track.value,
      pivot,
      position: prepareHumanCurve({
        type: "vector",
        keys: [{
          type: "stop",
          time: window.start,
          value: framed?.local(foot.pivot.point) ?? foot.pivot.point,
        }],
      }),
    },
  };
}
