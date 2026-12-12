import type { IAutoMovieMotionHumanColliders } from "@automovie/interface";

import type {
  IHumanColliderPlacementPlaced,
} from "../collider-placement/IHumanColliderPlacementPlaced";
import type {
  IHumanColliderDistanceRead as IDistance,
} from "./IHumanColliderDistanceRead";
import type {
  IHumanColliderDistanceShapes as IShapes,
} from "./IHumanColliderDistanceShapes";
import {
  prepareHumanPlacedColliderDistance,
} from "./prepareHumanPlacedColliderDistance";

function prepareDistance(
  placements: readonly IHumanColliderPlacementPlaced<IShapes>[],
): IDistance {
  return prepareHumanPlacedColliderDistance(
    placements,
    (metres: number, bone: IAutoMovieMotionHumanColliders.IPlaced["bone"]): IAutoMovieMotionHumanColliders.IDistance => ({
      distance: metres,
      bone,
    }),
  );
}

export { prepareDistance as prepareHumanColliderPartDistance };
