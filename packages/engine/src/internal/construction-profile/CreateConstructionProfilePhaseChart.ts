import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfilePiece,
  IAutoMovieConstructionProfileSource,
} from "@automovie/interface";

/** One admitted original chart and the stations it owns. */
export interface CreateConstructionProfilePhaseChart {
  /** Physical station interval, in kernel millimetres. */
  domain: IAutoMovieConstructionProfile.IInterval;
  /** Original clock interval and direction. */
  piece: IAutoMovieConstructionProfilePiece;
  /** Borrowed immutable generating curve. */
  curve: IAutoMovieConstructionProfileSource.ICurve | undefined;
}
