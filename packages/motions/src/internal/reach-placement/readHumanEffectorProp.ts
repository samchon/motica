import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanEffectorWorn,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/** Read the carried site once for both its travel origin and its wrist offset. */
export function readHumanEffectorProp(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffectorHeld | IAutoMovieMotionHumanEffectorWorn,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  return prepareHumanFrame(
    context,
    effector.site === undefined
      ? { type: "root", entity: effector.prop }
      : { type: "site", entity: effector.prop, site: effector.site },
  )().at(0);
}
