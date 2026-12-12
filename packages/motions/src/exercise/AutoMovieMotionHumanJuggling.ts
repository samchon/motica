import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
} from "@automovie/interface";

import { prepareAuthoredJuggling } from "../internal/juggling/prepareAuthoredJuggling";

/** Toss juggling on an authored action clock. */
export namespace AutoMovieMotionHumanJuggling {
  /** A siteswap pattern and the time set aside to enter and perform it. */
  export interface IParams extends Omit<
    IAutoMovieMotionHumanCustody.IJuggle,
    "phases" | "start"
  > {
    /** Seconds before the first throw. */
    prepare: number;

    /** Seconds from the first throw through the final catch or release. */
    perform: number;
  }

  /**
   * Juggle staged props across both hands.
   *
   * Name the held props in first-release order. The first throw is at
   * `juggling`. The siteswap keeps its own throw and catch cues. The decisive
   * `relax` cue and the cut are at the end of the authored juggling window.
   *
   * @param context The performer, staged props, pattern and phase lengths.
   * @returns The prepared hand course, launches and catches or findings from
   *   the siteswap, entry custody and available time.
   * @mechanics delegated
   */
  export function juggle(
    context: IAutoMovieMotionHumanActionContext<IParams>,
  ): ReturnType<typeof prepareAuthoredJuggling> {
    return prepareAuthoredJuggling(context);
  }
}
