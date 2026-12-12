import type { IAutoMovieScheduleSite } from "../motion/IAutoMovieScheduleSite";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A placement missed a schedule constraint at an authored site. */
export interface IAutoMovieScheduleError
  extends IAutoMovieErrorBase<"schedule", IAutoMovieScheduleError.Code> {
  readonly subject?: string;
  readonly capability?: string;
  readonly of?: string;
  readonly value: string | number;
  readonly alternatives: readonly string[];
  readonly site: IAutoMovieScheduleSite;
}

export namespace IAutoMovieScheduleError {
  /**
   * The checks:
   *
   * - `anchor`: an anchor or cue track named by an `at` or an `until` is not
   *   placed earlier in walk order;
   * - `event`: the anchor, the track or the intent itself has no event of that
   *   name;
   * - `index`: the event exists but not that occurrence of it, or an occurrence
   *   is named of no event;
   * - `duplicate`: an anchor id is used twice, or names a cue track;
   * - `share`: a cut falls outside the intent's span;
   * - `timing`: the laws gave an invalid duration or contact;
   * - `law`: the laws lack what the composition asks of them (a proximity cut, an
   *   alignment).
   */
  export type Code =
    | "anchor"
    | "event"
    | "index"
    | "duplicate"
    | "share"
    | "timing"
    | "law";
}
