import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/**
 * A world key held in a live input's frame read at its second: its point and
 * bend placed in the frame, its turn composed after the frame's inverse.
 */
export function prepareRidden(
  context: IAutoMovieMotionHumanActionContext,
  input: IAutoMovieMotionHumanPreparedInput,
): {
  frame: (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieRigidTransform;
  local: (goal: IHumanLimbKey["goal"], frame: IAutoMovieRigidTransform) => IHumanLimbKey["goal"];
} {
  function local(
    goal: IHumanLimbKey["goal"],
    frame: IAutoMovieRigidTransform,
  ): IHumanLimbKey["goal"] {
    const local: (world: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(frame);
    return {
      ...goal,
      point: local(goal.point),
      bend: local(goal.bend),
      rotation: AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(frame.rotation),
        goal.rotation,
      ),
    };
  }
  if (input.target.type === "site") {
    const at: (t: number) => IAutoMovieRigidTransform =
      prepareHumanFrame(context, input.target)().pose;
    return { frame: (_posture, time) => at(time), local };
  }
  const prepared: ReturnType<typeof prepareHumanFrame> =
    prepareHumanFrame(context, input.target);
  return { frame: (posture: IAutoMovieMotionHumanPosture, time: number): IAutoMovieRigidTransform =>
    prepared((): IAutoMovieMotionHumanPosture => posture).pose(time), local };
}
