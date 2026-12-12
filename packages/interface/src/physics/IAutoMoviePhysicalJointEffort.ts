/** Effective tracking fraction of one joint motor at one native tick. */
export namespace IAutoMoviePhysicalJointEffort {
  /**
   * Effective tracking fraction of one joint motor at one native tick.
   *
   * An explicit per-joint override replaces the body's effort. A joint in a
   * moving recovery limb also takes the balance policy's joint fraction. If
   * the current tick is strictly before the child's softening deadline, the
   * joint effort is further multiplied by the declared compliance fraction.
   */
  export interface IInput {
    /**
     * Body tracking fraction for this interval, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    effort: number;
    /** Explicit per-joint fraction, when the target declares one. */
    override?: number;
    /**
     * Balance joint fraction, present only while this joint's limb is a moving
     * recovery limb.
     */
    recovery?: number;
    /**
     * Exclusive end time of the child's softening interval, in seconds.
     */
    softenedEnd?: number;
    /** Current native tick time, seconds. */
    time: number;
    /**
     * Tracking fraction while compliant, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    compliance: number;
  }
}
