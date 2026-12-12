import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * The left hand's frame in a volleyball set, in the posture's own frame (x to
 * the performer's left, z ahead), unit vectors; the right hand mirrors it
 * across the midline. The palm faces up, forward and in toward the ball, and
 * the fingers point up, back and out, so the thumbs point toward each other
 * and back toward the eyes, the window the overhead pass is coached to frame
 * the ball in. Provisional: no measured hand angles of a set were located.
 */
export const SET_HAND: {
  /** The palm's normal. */
  readonly facing: IAutoMovieVector3;

  /** The fingers' direction, square to the palm's normal. */
  readonly fingers: IAutoMovieVector3;
} = {
  facing: { x: -0.3, y: 0.7, z: 0.648 },
  fingers: { x: 0.356, y: 0.712, z: -0.605 },
};
