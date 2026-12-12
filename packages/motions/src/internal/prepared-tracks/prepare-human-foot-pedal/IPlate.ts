import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IPlateFrame } from "./IPlateFrame";

export interface IPlate {
  prop: string;
  site: string;
  travel: number;
  halfWidth: number;
  halfDepth: number;
  at(travel: number, filmTime: number): IAutoMovieResult<IPlateFrame, IAutoMovieMotionError, null>;
}
