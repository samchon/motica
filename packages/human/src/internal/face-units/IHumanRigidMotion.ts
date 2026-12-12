import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
} from "@automovie/interface";

/** A rigid motion `x -> R x + t`. */
export interface IHumanRigidMotion {
  /** The turn `R`, a unit quaternion. */
  rotation: AutoMovieQuaternionTuple;

  /** The slide `t`, metres. */
  translation: AutoMovieVector3Tuple;
}
