import type { IAutoMovieError } from "../errors/IAutoMovieError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieIntentTiming } from "./IAutoMovieIntentTiming";
import type { IAutoMovieScheduleEntry } from "./IAutoMovieScheduleEntry";

/** What the laws see while an intent is placed. */
export interface IAutoMovieScheduleContext {
  /**
   * Proposed start on the film clock, seconds from composition origin zero;
   * during align this is the anchor instant plus offset.
   */
  start: number;

  /**
   * Borrowed live walk-order array, excluding the entry currently being timed
   * or decided; take an explicit copy for a snapshot.
   */
  entries: readonly IAutoMovieScheduleEntry[];

  /** Reserve the same placement index for the timing reader and the schedule. */
  reserveEntry?: () => number;

  /**
   * Admit a static cut before its placement is published.
   *
   * The admitted duration is in seconds. Proximity cuts use the placed action.
   */
  checkCut?: (
    timing: IAutoMovieIntentTiming,
  ) => IAutoMovieResult<number, IAutoMovieError.Mapper["schedule" | "motion"], null>;

  /**
   * Place a subject's actions that a parallel group declares but has not placed
   * yet, so a law that reads that subject at a later second finds it placed:
   * "placed" when a waiting part was placed, "cycle" when the only part holding
   * the subject's actions is itself waiting on this read (two parts that read
   * each other), "none" when no part holds any. Absent where the walk places in
   * declaration order only.
   * When `through` is given, a sequential part advances only as far as that
   * film second or the first blocked dependency.
   */
  demand?: (
    subject: string,
    through?: number,
  ) => IAutoMovieResult<IAutoMovieScheduleContext.Demand, IAutoMovieError.Mapper["schedule" | "motion"], null>;

  /**
   * The next unplaced instant of the parallel part holding the subject's
   * actions, film seconds; undefined when no such part remains.
   * Up to it the subject is known, holding their last placed pose (the entry
   * pose at a group's start), so only a read past it needs that part placed
   * (`demand`). Absent where the walk places in declaration order only.
   */
  horizon?: (subject: string) => number | undefined;

  /**
   * The start of the parallel group a subject shares with the action being
   * timed, film seconds, when a part of that group other than the reader's own
   * holds the subject's actions; undefined otherwise. A law reads such a
   * partner no later than its own action's start: as placed there where the
   * partner acted first inside the group, and at their last placed pose where
   * the partner's part is itself being placed (two actions that start together
   * and read each other). Absent where the walk places in declaration order
   * only.
   */
  meeting?: (subject: string) => number | undefined;

  /**
   * Place the waiting parallel part that holds an anchored intent, so a read of
   * that anchor finds it placed: "placed" when such a part was placed, "none"
   * when no waiting part holds it. Absent where the walk places in declaration
   * order only.
   */
  demandAnchor?: (
    anchor: string,
  ) => IAutoMovieResult<IAutoMovieScheduleContext.Demand, IAutoMovieError.Mapper["schedule" | "motion"], null>;
}

/** Companion types of `IAutoMovieScheduleContext`. */
export namespace IAutoMovieScheduleContext {
  /**
   * What a demand for a subject's placement found
   * (`IAutoMovieScheduleContext.demand`).
   */
  export type Demand = "placed" | "cycle" | "none";
}
