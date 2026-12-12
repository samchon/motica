import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanToolWork } from "./IHumanToolWork";
import type { IStir } from "./prepare-human-tool-stir/IStir";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Place the stirring circle between the vessel floor and rim. */
export function prepareHumanToolStir(
  stir: IStir,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IHumanToolWork, IAutoMovieMotionError, null> {
  const { subject, inside, rim, frame } = stir;
  if ((inside.width ?? 0) <= 0)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "affordance",
      axis: "on",
      value: subject,
      reason: `${subject}'s inside declares no width to stir in`,
      fix: "give the vessel's inside its width, as createVessel does",
    }, context?.offset);
  const place: (point: IAutoMovieVector3) => IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(frame);
  const floor: IAutoMovieVector3 = place(inside.frame.translation);
  const top: number = place(rim.frame.translation).y;
  const depth: number = (top - floor.y) / 2;
  if (stir.length <= depth)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "reach",
      axis: "prop",
      value: stir.length,
      feasible: { kind: "range", minimum: depth, maximum: null, unit: "m" },
      reason: `the spoon reaches ${stir.length.toFixed(3)} m from its grip, short of the ${depth.toFixed(3)} m from ${subject}'s rim to the stirring depth`,
      fix: "stir with a longer spoon, or a shallower vessel",
    }, context?.offset, floor);
  const radius: number = Math.min(stir.forearm / 3, inside.width! / 4);
  return { success: true, value: {
    on: AutoMovieEngineVector3.subtract(
      { x: floor.x, y: floor.y + depth, z: floor.z },
      AutoMovieEngineVector3.scale(stir.forward, radius),
    ),
    radius,
  } };
}
