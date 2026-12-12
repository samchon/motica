import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import type { IOn } from "./IOn";
import { prepareTurnUp } from "./prepareTurnUp";

/**
 * Prepare the holds of a rope's line.
 * Parameter context: The crossing's context.
 * Parameter rope: The rope prop.
 * Parameter id: Its line affordance.
 * Returns: The hold builder.
 */
export function on(
  context: IAutoMovieMotionHumanActionContext,
  rope: string,
  id: string,
): IAutoMovieResult<IOn, IAutoMovieMotionError, null> {
  const site: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: rope,
    site: id,
  };
  const read: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: site },
  )(0);
  if (!read.success) return read;
  const frame: IAutoMovieRigidTransform = read.value;
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    frame.rotation,
  );
  const turnUp: ReturnType<typeof prepareTurnUp> = prepareTurnUp();
  const value: IOn = {
    at: (
      point: IAutoMovieVector3,
      normal: IAutoMovieVector3,
    ): IAutoMovieMotionHumanBase.IHoldTarget => ({
      type: "offset",
      of: site,
      axes: "world",
      transform: {
        position: AutoMovieEngineVector3.subtract(point, frame.position),
        rotation: turnUp(
          AutoMovieEngineQuaternion.rotateVector(inverse, normal),
        ),
      },
    }),
  };
  return { ...read, value };
}
