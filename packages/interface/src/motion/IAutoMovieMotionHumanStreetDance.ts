import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanDance } from "./IAutoMovieMotionHumanDance";

/**
 * Street grooves on the beat clock: the rock, a bounce of the knees with the
 * chest and the head isolating side to side and popping hits that stop sharp on
 * their beat subdivisions; and the moonwalk's backslide, one foot standing on
 * its ball while the other slides back flat, the roles changing every beat. If
 * the score starts on the entry pose, the groove uses the first half-beat to
 * establish its stance without delaying that cue.
 */
export namespace IAutoMovieMotionHumanStreetDance {
  /** The grooves. */
  export type Groove = "rock" | "moonwalk";

  /** Parameters. */
  export interface IParams {
    /** The groove. */
    groove: Groove;

    /**
     * Beats per minute, positive; the dance law's `BPM` when absent.
     *
     * @exclusiveMinimum 0
     */
    bpm?: number;

    /**
     * How many beats, a whole number of at least 1; 8 when absent, at the dance
     * law's tempo (`dance.BPM`, 0.5 s a beat): 4 s plus one beat.
     *
     * @minimum 1
     * @multipleOf 1
     */
    count?: number;

    /**
     * The rock's popping hits, in quarter beats from the first beat; one on
     * each beat's "and" when absent.
     */
    hits?: number[];

    /**
     * Bounds the seeded timing offset for a free or regularized tempo, in
     * seconds. The nonnegative value defaults to 0.02. A novice can use the
     * full bound, an elite one quarter. Anticipation ends at the action's
     * start. An exact lock keeps every cue even when `vary` is positive.
     *
     * @minimum 0
     */
    vary?: number;

    /** The moonwalk's first sliding foot; `right` when absent. */
    side?: AutoMovieHumanSide;

    /** A cue track to follow exactly, or regularize when `mode` requests it. */
    lock?: IAutoMovieMotionHumanDance.IParams["lock"];
  }
}
