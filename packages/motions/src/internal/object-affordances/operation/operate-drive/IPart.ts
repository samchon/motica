import type {
  IAutoMovieMotionHumanOperateDrive,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieMotionError,
} from "@automovie/interface";

/** The operated surface and its full contact frame on the same stroke. */
export interface IPart extends IAutoMovieMotionHumanOperateDrive.IPart {
  frame(ratio: number, t?: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null>;
}
