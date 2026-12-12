/** Which way an impulse tips a body (`AutoMovieMotionHumanForce.direction`). */
export interface IAutoMovieMotionHumanForceDirected {
  /** The quarter it pushes the body toward, by the body's own heading. */
  toward: "front" | "back" | "left" | "right";

  /**
   * Degrees from the heading, positive to the left, in (-180, 180].
   *
   * @exclusiveMinimum -180
   * @maximum 180
   */
  angle: number;

  /** Its horizontal size, newton seconds. */
  size: number;
}
