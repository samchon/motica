import type { IAutoMovieMotionHumanHandVoicedNote } from "./IAutoMovieMotionHumanHandVoicedNote";

/**
 * A voiced passage (`AutoMovieMotionHumanHand.measureVoice`).
 *
 * @evidence contracts/development/common.md#meaningful-documentation The notes are in their authored order.
 * @evidence contracts/development/design.md#principled-representation The measurement fixes both timing fields with the same release instant.
 * @evidence contracts/development/design.md#minimal-and-owned-surface Callers can size a score phase that includes the initial rest with the end, or use the onset-relative duration for spacing the performance itself.
 * @evidence contracts/development/design.md#principled-representation The success payload has only the measured score. The shared validation error list reports independent score input findings at their authored film seconds.
 */
export interface IAutoMovieMotionHumanHandVoiced {
  /** Each note's digit and place, in the notes' order. */
  notes: readonly IAutoMovieMotionHumanHandVoicedNote[];

  /** Seconds from the first onset to the last release. */
  duration: number;

  /** The last release or key return, in seconds from the score's origin. */
  end: number;
}
