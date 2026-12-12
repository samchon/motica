import type { IAutoMovieScheduleContext } from "./IAutoMovieScheduleContext";
import type { IAutoMovieScheduleCue } from "./IAutoMovieScheduleCue";
import type { IAutoMovieScheduleEntry } from "./IAutoMovieScheduleEntry";
import type { IAutoMovieScheduleLaws } from "./IAutoMovieScheduleLaws";

/** Data and callback contracts shared by the ScheduleWalk operations. */
export namespace IAutoMovieScheduleWalk {
  /** The instants available from one anchored action or cue track. */
  export interface IAnchorReading {
    /** Contact or start of an anchored action, absent for a cue track. */
    readonly time?: number;

    /** The instants available to name or count, in declaration order. */
    readonly events: readonly IAutoMovieScheduleCue[];
  }

  /** What one walk keeps. */
  export interface IWalk {
    /** The production's pure laws. */
    laws: IAutoMovieScheduleLaws;

    /** Entries placed so far, in walk order. */
    entries: IAutoMovieScheduleEntry[];

    /**
     * The index an entry's cut is followed by, by the cut entry's index;
     * absent where nothing follows a cut.
     */
    interrupted: (number | undefined)[];

    /**
     * The placed entries whose intent names an anchor, in walk order. An
     * anchor's instant is its entry's contact, or its start when it has none.
     */
    anchored: IAutoMovieScheduleEntry[];

    /**
     * Places a subject's waiting parallel part on a law's read
     * (`IAutoMovieScheduleContext.demand`); absent where the walk places in
     * declaration order only.
     */
    demand?: IAutoMovieScheduleContext["demand"];

    /**
     * The start of the first waiting or placing part that holds a subject's
     * next actions (`IAutoMovieScheduleContext.horizon`); absent where the walk
     * places in declaration order only.
     */
    horizon?: (subject: string) => number | undefined;

    /**
     * The start of the parallel group a subject shares with the action being
     * timed (`IAutoMovieScheduleContext.meeting`); absent where the walk places
     * in declaration order only.
     */
    meeting?: (subject: string) => number | undefined;

    /**
     * Places the waiting part that holds an anchored intent
     * (`IAutoMovieScheduleContext.demandAnchor`); absent where the walk places
     * in declaration order only.
     */
    demandAnchor?: IAutoMovieScheduleContext["demandAnchor"];

    /** The index of the entry the last placed intent pushed. */
    last?: number;
  }
}
