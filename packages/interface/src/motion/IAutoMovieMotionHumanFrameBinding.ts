import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";

/** A board's bindings (`AutoMovieMotionHumanFrame.binding`). */
export interface IAutoMovieMotionHumanFrameBinding {
  /** The left foot's sole frame, world metres, +Y up out of the board. */
  left: IAutoMovieRigidTransform;

  /** The right foot's sole frame, likewise. */
  right: IAutoMovieRigidTransform;

  /** The greatest declared bite angle from flat, in degrees, when available. */
  bite: number | undefined;
}
