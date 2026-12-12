import type { IAutoMovieMotionHumanBearing } from "./IAutoMovieMotionHumanBearing";

/**
 * The lift into a carry and the set-down out of it, shared by both roles of a
 * named carry (`borne` and `bearing`), so their clocks agree. Over the first `lift` seconds the carried body leaves the
 * posture it was entered in for the carry's, rising above where it will ride
 * before it crosses onto the carrier, while the carrier's hands reach their
 * holds; over the last `setDown` seconds it comes down to stand in its own
 * entry posture where the carrier has brought it, while the hands let go
 * (`AutoMovieMotionHumanBearing.couple`, `reach` and `back`).
 */
export namespace IAutoMovieMotionHumanCarriedLift {
  /** The two phases' lengths. */
  export interface IParams {
    /**
     * Seconds the lift into the carry takes, at the start, at least 0; none
     * when absent.
     *
     * @minimum 0
     */
    lift?: number;

    /**
     * Seconds the set-down takes, at the end, at least 0; none when absent.
     *
     * @minimum 0
     */
    setDown?: number;

    /**
     * How the set-down ends: on the feet in the carried person's own entry
     * posture, or laid on the floor, as an assisted lowering of a person who
     * faints or falls; on the feet when absent.
     */
    down?: IAutoMovieMotionHumanBearing.ICoupleDown;
  }
}
