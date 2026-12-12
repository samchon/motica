import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanTravelObstacle } from "./IHumanTravelObstacle";

/** The closest plan-time approach to a body or obstacle. */
export interface IHumanTravelClearance {
  gap: number;
  point: IAutoMovieVector3;
  time: number;
  obstacle: IHumanTravelObstacle;
}
