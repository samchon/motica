import type {
  IAutoMovieQuaternion,
  IAutoMovieSwingTwistResult,
} from "@automovie/interface";

/** A twist-swing helper's source and the frames its turn needs, prepared once. */
export interface IHelperTwistSwingTurn {
  /** The helper's place in the skeleton's helpers. */
  slot: number;

  /** The source's bone index. */
  source: number;

  /** The inverse of the source's rest local rotation. */
  restInverse: IAutoMovieQuaternion;

  /** The split of the source's articulation about its twist axis. */
  split: (rotation: IAutoMovieQuaternion) => IAutoMovieSwingTwistResult;

  /** The source's rest frame in the helper parent's rest frame. */
  conjugate: IAutoMovieQuaternion;

  /** The inverse of `conjugate`. */
  conjugateInverse: IAutoMovieQuaternion;

  /** Share of the source's twist. */
  twist: number;

  /** Share of the source's swing. */
  swing: number;
}
