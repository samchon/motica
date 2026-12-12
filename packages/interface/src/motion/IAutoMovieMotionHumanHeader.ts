import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * A football header (`AutoMovieMotionHumanSport.header`): the trunk leans back,
 * hinges forward about the hips and drives the forehead through the back of
 * the ball, read live where it is at the contact second, along the level line
 * toward `target`, then rises back to the stance.
 *
 * The forehead strike is `AutoMovieMotionHumanWeapon.strike`'s head strike. With
 * `speed` the ball leaves the forehead at the contact with the authored
 * velocity (`AutoMovieMotionHumanCustody.strike`); without, the forehead only
 * meets it. The feet stay planted and the arms keep their entry pose. No study
 * of a header's lean and recovery times was located, so both spans are the
 * author's.
 *
 * Events: `ready`, `stroke` (the contact, decisive) and `relax`.
 */
export namespace IAutoMovieMotionHumanHeader {
  /** Parameters. */
  export interface IParams {
    /** The ball prop headed; its first shape is its sphere. */
    ball: string;

    /**
     * Where the ball is sent, read at the contact second; along the heading
     * when absent.
     */
    target?: IAutoMovieMotionTarget;

    /**
     * Seconds from the act's start to the contact; positive.
     *
     * @exclusiveMinimum 0
     */
    impact: number;

    /**
     * Seconds from the contact back to the stance; positive.
     *
     * @exclusiveMinimum 0
     */
    recovery: number;

    /** The ball's launch speed along the line, m/s; a contact only when absent. */
    speed?: number;

    /** The launch's upward speed, m/s, at least 0; read only with `speed`. */
    lift?: number;

    /** How it is performed; the manner times both spans. */
    manner?: IAutoMovieMotionManner;
  }
}
