import type {
  IAutoMovieMotionError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

/** Select one fixed roll that reaches the entry, plane and exit keys. */
export type SelectWardrobeSleeveRoll = (
  points: readonly IAutoMovieVector3[],
  rotations: readonly IAutoMovieQuaternion[],
) => IAutoMovieResult<IAutoMovieQuaternion, IAutoMovieMotionError, null>;
