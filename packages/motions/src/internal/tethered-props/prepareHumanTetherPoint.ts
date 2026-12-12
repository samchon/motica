import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { HumanTetherPointReader } from "./HumanTetherPointReader";
import { refuseHumanTether as refuse } from "./refuseHumanTether";

/** Bind a prop's named local point to its later world frame. */
export function prepareHumanTetherPoint(owner: IAutoMovieMotionHumanProp, id: string): IAutoMovieResult<HumanTetherPointReader, IAutoMovieMotionError, null> {
  const site: IAutoMovieAffordance | undefined = owner.affordances?.find(
    (a: IAutoMovieAffordance): boolean => a.id === id,
  );
  if (site === undefined)
    return refuse(
        "tether",
        id,
        `the prop ${owner.subject} declares no point named ${id}`,
      );
  return { success: true, value: (frame: IAutoMovieRigidTransform): IAutoMovieVector3 =>
    AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        site.frame.translation,
      ),
    ),
  };
}
