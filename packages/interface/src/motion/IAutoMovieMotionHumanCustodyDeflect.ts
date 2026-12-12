/** A struck prop that rebounds off the striking effector's surface. */
export interface IAutoMovieMotionHumanCustodyDeflect {
  /** The variant's tag. */
  type: "deflect";

  /**
   * The share of the normal speed kept, 0 to 1; the prop's own when absent.
   *
   * @minimum 0
   * @maximum 1
   */
  restitution?: number;
}
