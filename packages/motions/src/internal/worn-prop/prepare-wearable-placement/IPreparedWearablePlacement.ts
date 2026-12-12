import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { prepareHumanTrunkRegion } from "../../trunk-pose/prepareHumanTrunkRegion";

/** A wear socket bound to a body region, ready to pose the wearable. */
export interface IPreparedWearablePlacement {
  wear: IAutoMovieAffordance;
  align: (
    at: IAutoMovieMotionHumanTrunk.IRegionResult,
    yaw: number,
  ) => IAutoMovieQuaternion;
  place: (
    at: IAutoMovieMotionHumanTrunk.IRegionResult,
    aligned: IAutoMovieQuaternion,
    turn: number,
  ) => IAutoMovieRigidTransform;
  trunk: ReturnType<typeof prepareHumanTrunkRegion>;
}
