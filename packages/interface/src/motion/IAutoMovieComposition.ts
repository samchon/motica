import type { IAutoMovieChain } from "./IAutoMovieChain";
import type { IAutoMovieCompositionAt } from "./IAutoMovieCompositionAt";
import type { IAutoMovieCompositionIntent } from "./IAutoMovieCompositionIntent";
import type { IAutoMovieCompositionParallel } from "./IAutoMovieCompositionParallel";
import type { IAutoMovieCompositionSequence } from "./IAutoMovieCompositionSequence";
import type { IAutoMovieIntent } from "./IAutoMovieIntent";

/**
 * A time-scoped composition of intents: a caller-owned tree the schedule
 * resolver places on the film clock.
 *
 * - An intent is a leaf;
 * - `sequence` places its parts one after another;
 * - `parallel` starts its parts together and ends with the longest;
 * - `at` starts its part at an earlier part's anchor (its contact instant when
 *   the timing declares one, else its start) plus an offset, so a reaction
 *   aligns to the action it answers without coordinates or ordinals. It may
 *   name which instant of the anchor it means (`event`, with `index` where the
 *   name repeats) and which instant of its own part falls there (`align`), as
 *   BML's synchronisation constraints do; the anchor may then also be a cue
 *   track the laws declare, such as a dialogue's accents or a score's beats.
 */
export type IAutoMovieComposition =
  | IAutoMovieCompositionIntent
  | IAutoMovieCompositionSequence
  | IAutoMovieCompositionParallel
  | IAutoMovieCompositionAt;

/**
 * The four scheduling nodes and accepted builder inputs. Constructors share
 * intent and child-node references; keep the tree stable while resolving it.
 */
export namespace IAutoMovieComposition {
  /** The instants an `at` node aligns: the anchor's and its part's own. */
  export interface IAlignment {
    /**
     * The anchor's named instant: one of its events, or `start` or `end`.
     * Absent, an intent's contact instant when its timing declares one, else
     * its start. Required when the anchor is a cue track.
     */
    event?: string;

    /**
     * Which occurrence of `event`, from 0, where the anchor has several of that
     * name; 0 when absent.
     *
     * @minimum 0
     * @multipleOf 1
     */
    index?: number;

    /**
     * The instant of the part's own first intent that falls on the anchor's
     * instant: one of its events. Absent, the part starts there.
     */
    align?: string;
  }

  /** Anything a combinator accepts: a composition node, intent, or chain. */
  export type IPart =
    | IAutoMovieComposition
    | IAutoMovieIntent
    | IAutoMovieChain;
}
