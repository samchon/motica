import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IShapeKey as IPrepareHumanFlightDiveLineupShapeKey } from "./IShapeKey";

/** Prepare the dry line-up part that ends at a flight second. */
export type PlaceLineup = (
  end: number,
  keys?: readonly IPrepareHumanFlightDiveLineupShapeKey[],
  placedHips?: IAutoMovieVector3,
) => IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>;
