/** A straight, right-handed stroke of a held violin bow over a fixed violin. */
export interface IAutoMovieMotionHumanBowViolinParams {
  /**
   * Subject of the bow already held in the right hand, with hairFrog and
   * hairTip contacts.
   */
  bow: string;

  /**
   * Subject of the violin staged as a fixed prop, with the instrument's
   * string convention.
   */
  violin: string;

  /**
   * Outer string in the coplanar violin archetype: high E or low G,
   * respectively.
   */
  string: "string1" | "string4";

  /**
   * Which way the hair passes the sounding point. Down proceeds from frog
   * toward tip. Defaults to down.
   */
  direction?: "down" | "up";

  /**
   * Positive seconds on the string, from `contact` to `lift`. Defaults to one
   * second. The performer can vary how they lift clear after this interval.
   *
   * @exclusiveMinimum 0
   */
  duration?: number;
}
