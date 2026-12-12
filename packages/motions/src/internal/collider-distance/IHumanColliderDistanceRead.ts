import type {
  IAutoMovieMotionHumanColliders,
  IAutoMovieVector3,
} from "@automovie/interface";

/** Distance reader over the shapes present in a single posed placement. */
export interface IHumanColliderDistanceRead<
  Result = IAutoMovieMotionHumanColliders.IDistance,
> {
  readonly empty: boolean;
  (
    a: IAutoMovieVector3,
    b: IAutoMovieVector3,
    taper?: readonly [number, number],
    widest?: number,
  ): Result;
}
