import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareDartThrow } from "../internal/darts/prepareDartThrow";

/** Target darts action templates. */
export namespace AutoMovieMotionHumanDarts {
  /** One staged delivery of a held sporting dart. */
  export interface IThrow {
    /** The sporting dart already in the selected hand. */
    dart: string;
    /** The hand holding the dart at entry. */
    side: AutoMovieHumanSide;
    /** The scoring site on the placed dartboard. */
    board: IAutoMovieMotionFrameTargetSite & { entity: string };
    /** Seconds from release to the nominal board arrival. */
    flight: number;
    /** Seconds from entry to the ready arm key. */
    prepare: number;
    /** Seconds from ready to release. */
    deliver: number;
    /** Seconds from release to the follow-through key. */
    follow: number;
    /** Seconds from follow-through back to the entry arm. */
    recover: number;
    /** Clinical joint angles for the throwing arm at the ready key. */
    ready: IAutoMovieMotionHumanPosture["joints"];
    /** Clinical joint angles for the throwing arm at release. */
    released: IAutoMovieMotionHumanPosture["joints"];
    /** Clinical joint angles for the throwing arm at the follow-through key. */
    followed: IAutoMovieMotionHumanPosture["joints"];
  }

  /**
   * Deliver a held sporting dart toward a dartboard from planted feet.
   *
   * Key the throwing arm at `ready`, `release` and `relax`. Custody ends
   * at `release`. The hand opens and relaxes within follow-through. The dart's
   * origin flies from its displayed grip toward the board site. Custody applies the
   * shared skill and seeded arrival scatter. The arm keys and clock stay
   * authored. A stand may cut in from `relax`.
   *
   * @param context The thrower, held dart, board site, arm keys and clock.
   * @returns The delivery plan with one launch and `release` decisive.
   *   Returns admitted parts and findings on an unsupported stance, missing
   *   dart custody, or timing, joint or aim inputs refused by the commands.
   * @see https://doi.org/10.1371/journal.pone.0088536 Nasu, Matsuo and Kadota (2014), release timing and throwing-arm trajectory.
   * @mechanics delegated
   */
  export function throwDart(
    context: IAutoMovieMotionHumanActionContext<IThrow>,
  ): ReturnType<typeof prepareDartThrow> {
    return prepareDartThrow(context);
  }
}
