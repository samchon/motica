import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IFeetFirstWaterPath } from "./IFeetFirstWaterPath";

export type PrepareFeetFirstWaterPath = (
  release: number,
  origin: IAutoMovieVector3,
  drop: number,
  velocity: IAutoMovieVector3,
  gravity: number,
) => IAutoMovieResult<IFeetFirstWaterPath, IAutoMovieMotionError, null>;
