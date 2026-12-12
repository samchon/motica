import { withContactWarnings } from "../internal/partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSword,
  IAutoMovieMotionHumanSwordGuard,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanWeapon } from "../authoring/AutoMovieMotionHumanWeapon";

/**
 * Fencing with a held blade in the words of any school: a named guard, a cut
 * on any of the eight lines and a thrust, each a beat of the staged blade
 * ({@link AutoMovieMotionHumanWeapon.stageBlade}). Footwork, parries, binds
 * and ripostes are `AutoMovieMotionHumanStrike`'s.
 */
export namespace AutoMovieMotionHumanFencing {
  /**
   * Take a named guard and hold it.
   *
   * The hilt reaches the guard's place after the 0.5 s (provisional) setting
   * time and stays to the end. The German school's guards are `high` (vom
   * Tag above the head), `shoulder` (vom Tag at the shoulder), `ox` (Ochs),
   * `middle` (Pflug) and `low` (Alber, the fool); `hanging` and `tail`
   * (Nebenhut) complete the set. The guard is `middle` when absent.
   *
   * Scenarios:
   * 1. A longsword fencer takes the roof guard, then ox after an exchange.
   * 2. The other fencer waits in the plough and ends in the fool.
   *
   * @param context The occurrence holding the blade, the guard and its seconds.
   * @returns The prepared guard.
   * @throws {Error} As the staged guard refuses a
   *   negative duration or an unreachable guard.
   * @mechanics delegated
   */
  export function guard(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwordGuard.IParams>,
  ): ReturnType<typeof stage> {
    return stage(context, { type: "guard", params: context.params });
  }

  /**
   * Cut from one of the eight lines at the target.
   *
   * `from` names the side the cut comes from as the performer sees it:
   * `above` for a descending cut (the default), `forehand` for a horizontal
   * slash from the blade hand's side, `backhand` for its return, and
   * `belowBackhand` for a rising cut as a blade leaves its scabbard. A
   * `feint` shows that share of the stroke and withdraws it.
   *
   * Scenarios:
   * 1. A fencer feints a cut at the shoulder before the riposte.
   * 2. A rising cut from the off side opens a sabre exchange.
   *
   * @param context The occurrence holding the blade, and the cut.
   * @returns The prepared cut.
   * @throws {Error} As the staged cut refuses its target
   *   or feint share.
   * @mechanics delegated
   */
  export function cut(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.ICut>,
  ): ReturnType<typeof stage> {
    return stage(context, { type: "cut", params: context.params });
  }

  /**
   * Thrust the point at the target.
   *
   * The body goes with it by `advance`: none, a step or a lunge, the least
   * that reaches when absent. Out of a bind it is the wind, past a parry the
   * disengage. A `parried` thrust stops short for the parry to meet it.
   *
   * Scenarios:
   * 1. A fencer winds out of the bind and thrusts at the chest, parried.
   *
   * @param context The occurrence holding the blade, and the thrust.
   * @returns The prepared thrust.
   * @throws {Error} As the staged thrust refuses its
   *   target or feint share.
   * @mechanics delegated
   */
  export function thrust(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.IAttack>,
  ): ReturnType<typeof stage> {
    return stage(context, { type: "riposte", params: context.params });
  }
}

/** Assemble the fencing beat from the staged blade command's admitted value. */
function stage(
  context: IAutoMovieMotionHumanActionContext,
  blade: AutoMovieMotionHumanWeapon.StagedBlade,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const staging: ReturnType<typeof AutoMovieMotionHumanWeapon.stageBlade> = AutoMovieMotionHumanWeapon.stageBlade(context, blade);
  if (!staging.success) return staging;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, staging.value), staging);
}
