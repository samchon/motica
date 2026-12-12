import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";

/** Walkable boundary readers and their ordered plan rings. */
export interface IBuiltRouteFloorBoundary extends Pick<
  IBuiltRouteFloor,
  "placeOuter" | "cuts"
> {
  rings: IAutoMovieVector3[][];
}
