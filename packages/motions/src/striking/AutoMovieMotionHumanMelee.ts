import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconWeaponMeleeParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanFencing } from "./AutoMovieMotionHumanFencing";
import { toHumanMotionError } from "../internal/human-refusal-diagnostics/toHumanMotionError";

/**
 * Street and stage melee with a club or a knife: a level club swing, a club
 * brought down from overhead, a knife's slash, backslash, stab and overhand
 * stab. Each is a
 * row of `AutoMovieMotionHumanFencing.cut` or `.thrust` that fixes the line
 * the stroke comes from and, for a club, the implement's working point, so
 * the wind-up, the stroke's path and timing at the performer's skill, the
 * advance that reaches and every refusal are the staged blade's.
 *
 * A club (`AutoMovieArchetypeClub`, a bat or a baton) meets what it hits at
 * its `strike` affordance, which serves as the stroke's tip and, absent an
 * authored `edge`, as its edge. Absent a held prop (`blade`), the bare hand
 * mimes the stroke.
 */
export namespace AutoMovieMotionHumanMelee {
  /**
   * Swing a club or a bat level at a person or a thing, from the club hand's
   * side (`forehand`, the club's `strike` place leading).
   *
   * Events: the staged cut's, its decisive instant the club's meeting. A
   * reaction syncs its start to the decisive instant.
   *
   * Scenarios:
   * 1. A brawler swings a bat at the other's shoulder; the other ducks it.
   * 2. A mimed swing with the bare hand sells a stage hit.
   *
   * @param context The occurrence holding the club, and the swing.
   * @returns The prepared swing.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanFencing.cut`.
   * @mechanics delegated
   */
  export function clubSwing(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconWeaponMeleeParams["clubSwing"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanFencing.cut> {
    return club(context, "forehand");
  }

  /**
   * Bring a club or a baton down from overhead (`above`, the club's `strike`
   * place leading).
   *
   * Events: as `clubSwing`.
   *
   * @param context The occurrence holding the club, and the strike.
   * @returns The prepared strike.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanFencing.cut`.
   * @mechanics delegated
   */
  export function clubStrike(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconWeaponMeleeParams["clubStrike"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanFencing.cut> {
    return club(context, "above");
  }

  /**
   * Slash a knife across from the knife hand's side (`forehand`).
   *
   * Events: as `clubSwing`.
   *
   * @param context The occurrence holding the knife, and the slash.
   * @returns The prepared slash.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanFencing.cut`.
   * @mechanics delegated
   */
  export function knifeSlash(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconWeaponMeleeParams["knifeSlash"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanFencing.cut> {
    return AutoMovieMotionHumanFencing.cut({
      ...context,
      params: { ...context.params, from: "forehand" },
    });
  }

  /**
   * Slash a knife back across from the off side (`backhand`).
   *
   * Events: as `clubSwing`.
   *
   * @param context The occurrence holding the knife, and the backslash.
   * @returns The prepared backslash.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanFencing.cut`.
   * @mechanics delegated
   */
  export function knifeBackslash(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconWeaponMeleeParams["knifeBackslash"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanFencing.cut> {
    return AutoMovieMotionHumanFencing.cut({
      ...context,
      params: { ...context.params, from: "backhand" },
    });
  }

  /**
   * Drive a knife forward, the point first, with the least advance that
   * reaches unless one is authored: the staged thrust.
   *
   * Events: as `clubSwing`.
   *
   * @param context The occurrence holding the knife, and the stab.
   * @returns The prepared stab.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanFencing.thrust`.
   * @mechanics delegated
   */
  export function knifeStab(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconWeaponMeleeParams["knifeStab"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanFencing.thrust> {
    return AutoMovieMotionHumanFencing.thrust(context);
  }

  /**
   * Drive a knife held point down onto its target from overhead: the staged
   * cut from `above` with the knife's `point` meeting what it hits, absent an
   * authored `edge`.
   *
   * The knife is held by its `reverseGrip` (`pickUp` with `handle:
   * "reverseGrip"`), so its point runs below the fist, and the staged blade
   * reads the knife as it lies in the hand. An entry that records no grip for
   * the blade hand is taken to hold it so.
   *
   * Events: as `clubSwing`.
   *
   * @param context The occurrence holding the knife, and the stab.
   * @returns The prepared stab.
   * @throws {Error} `parameter` (axis `blade`) when the
   *   blade hand records another grip site than `reverseGrip`; take the knife
   *   by its `reverseGrip`. Each refusal of `AutoMovieMotionHumanFencing.cut`.
   * @mechanics delegated
   */
  export function stabOverhand(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconWeaponMeleeParams["stabOverhand"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanFencing.cut> {
    const site: string | undefined =
      context.entry.holdSites?.[context.params.hand ?? "right"]?.site;
    if (context.params.blade !== undefined && site !== undefined && site !== "reverseGrip")
      return { success: false, value: null, errors: [toHumanMotionError({
        kind: "parameter",
        axis: "blade",
        value: site,
        reason: "an overhand stab holds the knife point down, by its reverseGrip",
        fix: "take the knife by its reverseGrip before the stab",
      })] };
    return AutoMovieMotionHumanFencing.cut({
      ...context,
      params: {
        ...context.params,
        from: "above",
        edge: context.params.edge ?? "point",
      },
    });
  }

  /** A club's cut from a line, its `strike` place leading. */
  function club(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconWeaponMeleeParams["clubSwing"]
    >,
    from: "forehand" | "above",
  ): ReturnType<typeof AutoMovieMotionHumanFencing.cut> {
    return AutoMovieMotionHumanFencing.cut({
      ...context,
      params: {
        ...context.params,
        from,
        tip: "strike",
        edge: context.params.edge ?? "strike",
      },
    });
  }
}
