/** A heading independent of the direction the walk travels. */
export interface IAutoMovieMotionHumanWalkFacingYaw {
  /** Discriminant of the authored heading. */
  type: "yaw";

  /** Opening heading in degrees about world +Y, zero toward +Z. */
  yaw: number;

  /** Later headings on the action clock, held at the last key. */
  keys?: readonly IAutoMovieMotionHumanWalkFacingYaw.IKey[];

  /** Never present: a fixed heading names no point. */
  toward?: never;

  /** Never present: a fixed heading takes no turn off a point. */
  turn?: never;
}

/** Time-varying heading keys for a walk that faces a moving focus. */
export namespace IAutoMovieMotionHumanWalkFacingYaw {
  /** A desired heading at an action second after the opening. */
  export interface IKey {
    /** Seconds after the action starts, in increasing order. */
    time: number;

    /** Degrees about +Y. Each key follows the shorter turn from its predecessor. */
    yaw: number;
  }
}
