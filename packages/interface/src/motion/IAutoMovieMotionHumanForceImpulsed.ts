import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** A body's summed pushes (`AutoMovieMotionHumanForce.impulse`). */
export interface IAutoMovieMotionHumanForceImpulsed {
  /** The impulse, world newton seconds. */
  impulse: IAutoMovieVector3;

  /** The velocity it gives the body's whole mass, world metres per second. */
  velocity: IAutoMovieVector3;

  /** Its height above the floor, metres: the pushes' weighted mean. */
  height: number;
}
