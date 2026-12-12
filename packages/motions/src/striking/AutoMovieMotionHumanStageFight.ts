import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconStageFightParams,
  IAutoMovieMotionHumanStageProp,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanVariation } from "../authoring/AutoMovieMotionHumanVariation";
import { HumanStageProp } from "../internal/motion-vocabulary/choreography/HumanStageProp";
import { stagePropCue } from "../internal/staged-motion/partner-sequences/stagePropCue";
import { AutoMovieMotionHumanTouch } from "../touch/AutoMovieMotionHumanTouch";
import { AutoMovieMotionHumanStrike } from "./AutoMovieMotionHumanStrike";

/**
 * Stage-fight strikes with the open hand or a finger: a slap, a stage slap
 * that passes clear, a backhand, a poke and a shove. Each is a row of
 * `AutoMovieMotionHumanTouch.touch` that fixes the hand's part, the touch
 * kind and the stroke's count and direction, so the reach, the arm's path,
 * the stroke's timing at the performer's skill and every refusal are the
 * touch's. The stage palm strike and the stage headbutt are rows of
 * `AutoMovieMotionHumanStrike`'s punch and close strike, stopped short.
 *
 * Each touch strikes with the hand the author names, else the performer's
 * dominant hand (`AutoMovieMotionHumanDominance.hand`), as a fighter strikes
 * with the strong hand, not the touch's least-strained one.
 *
 * A strike on a person aims where the performer's seeded strike offset
 * (`AutoMovieMotionHumanVariation.strike`) lays it within the struck region,
 * read at the performer's path skill and spread by `manner.variation`, as a
 * punch aims; an authored `tangent` on the target is the point it spreads
 * around. Absent a manner variation the hand lands on the authored point.
 */
export namespace AutoMovieMotionHumanStageFight {
  /**
   * Play an authored stage beat with a held prop.
   *
   * @param context The occurrence, prop and choreography beat.
   * @returns The prepared beat and its held-prop track.
   */
  export function stageProp(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp>,
  ): ReturnType<typeof HumanStageProp> {
    return HumanStageProp(context);
  }

  /**
   * Show a held digital prop at an authored pose on a screen cue.
   *
   * The named hand keeps its entry grip, reaches `pose` at `accent`, holds
   * until `restore`, and returns. The pose is relative to the performer's
   * root, so the same beat can ride a moving base. The action carries only
   * the visible prop and its gripping arm. Other performers and prop
   * articulations are cued independently.
   *
   * @param context The occurrence, already holding the prop in the named hand.
   * @returns The prepared upper-body overlay, with `accent` decisive.
   *   A nonpositive phase, a missing or second grip, or an unreachable
   *   pose returns findings with any admitted motion.
   * @mechanics delegated
   */
  export function propCue(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp.ICue>,
  ): ReturnType<typeof stagePropCue> {
    return stagePropCue(context);
  }

  /**
   * Slap a partner's region with the open palm: one tap swung across the
   * region (`palm`, `tap`, one stroke, `across`).
   *
   * Events: the touch's `ready` (the palm on the region, decisive),
   * `strokeStart`, `strokeEnd` and `relax`. A reaction syncs its start to
   * `ready`.
   *
   * @param context The occurrence, with the struck region as `target`.
   * @returns The prepared slap or the findings from
   *   `AutoMovieMotionHumanTouch.touch`, such as a region out of the arm's
   *   reach.
   * @mechanics delegated
   */
  export function slap(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["slap"]
    >,
  ): ReturnType<typeof strike> {
    return strike(context, {
      ...context.params,
      effector: "palm",
      kind: "tap",
      count: 1,
      tangent: "across",
    }, "slap");
  }

  /**
   * Strike a partner's region with the back of the hand: one tap swung across
   * the region (`handBack`, `tap`, one stroke, `across`).
   *
   * Events: as `slap`.
   *
   * @param context The occurrence, with the struck region as `target`.
   * @returns The prepared backhand or the findings from
   *   `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function backhand(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["backhand"]
    >,
  ): ReturnType<typeof strike> {
    return strike(context, {
      ...context.params,
      effector: "handBack",
      kind: "tap",
      count: 1,
      tangent: "across",
    }, "backhand");
  }

  /**
   * Poke a partner's region with the forefinger's tip (`forefinger`, `tap`),
   * `count` times, three when absent (the touch's tap count).
   *
   * Events: as `slap`, the repetitions between `strokeStart` and
   * `strokeEnd`.
   *
   * @param context The occurrence, with the poked region as `target`.
   * @returns The prepared poke or the findings from
   *   `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function poke(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["poke"]
    >,
  ): ReturnType<typeof strike> {
    return strike(context, {
      ...context.params,
      effector: "forefinger",
      kind: "tap",
    }, "poke");
  }

  /**
   * Shove a partner: the palm pressed once on the region (`palm`, `press`, one
   * stroke) and held for the press's dwell, the second palm on `other` when
   * given. The receiver's `AutoMovieMotionHumanReaction.pushed` sells it from
   * `ready`.
   *
   * Events: as `slap`.
   *
   * @param context The occurrence, with the pushed region as `target` and the
   *   other hand's as `other`.
   * @returns The prepared shove or the findings from
   *   `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function shove(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["shove"]
    >,
  ): ReturnType<typeof strike> {
    return strike(context, {
      ...context.params,
      effector: "palm",
      kind: "press",
      count: 1,
    }, "shove");
  }

  /**
   * Slap past a partner's region for the stage, the slap that never lands:
   * the slap's open palm swung across the region half a hand's length clear
   * of its surface (provisional), at the stroke's full speed, with no contact
   * declared (`palm`, `tap`, one stroke, `across`, `clear` 0.5). The
   * receiver's `AutoMovieMotionHumanReaction.slapped` sells it.
   *
   * Events: as `slap`, `ready` the palm passing the region.
   *
   * @param context The occurrence, with the region passed as `target`.
   * @returns The prepared stage slap or the findings from
   *   `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function stageSlap(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["stageSlap"]
    >,
  ): ReturnType<typeof strike> {
    return strike(context, {
      ...context.params,
      effector: "palm",
      kind: "tap",
      count: 1,
      tangent: "across",
      clear: 0.5,
    }, "stageSlap");
  }

  /**
   * A stage palm strike: the rear palm heel driven at the target and stopped
   * short at 0.85 of its delivery (provisional), with no contact declared, a
   * row of `AutoMovieMotionHumanStrike.punch` (`palmHeel`, `rear`, `feint`
   * 0.85).
   *
   * Events: the feinted punch's.
   *
   * @param context The occurrence, with the target `at` and the punch's
   *   options.
   * @returns The prepared stage palm strike or the findings from
   *   `AutoMovieMotionHumanStrike.punch`.
   * @mechanics delegated
   */
  export function stagePalmStrike(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["stagePalmStrike"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanStrike.punch> {
    return AutoMovieMotionHumanStrike.punch({
      ...context,
      params: { ...context.params, technique: "palmHeel", hand: "rear", feint: 0.85 },
    });
  }

  /**
   * A stage headbutt: the forehead driven at the target and stopped short at
   * 0.85 of its delivery (provisional), the hands on a person's neck, with no
   * contact declared, a row of `AutoMovieMotionHumanStrike.closeStrike`
   * (`headbutt`, `feint` 0.85).
   *
   * Events: the feinted close strike's.
   *
   * @param context The occurrence, with the target `at` and the close
   *   strike's options.
   * @returns The prepared stage headbutt or the findings from
   *   `AutoMovieMotionHumanStrike.closeStrike`.
   * @mechanics delegated
   */
  export function stageHeadbutt(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["stageHeadbutt"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanStrike.closeStrike> {
    return AutoMovieMotionHumanStrike.closeStrike({
      ...context,
      params: { ...context.params, technique: "headbutt", feint: 0.85 },
    });
  }

  /** Plan the row on the touch law with the named or dominant hand. */
  function strike(
    context: IAutoMovieMotionHumanActionContext<{ manner?: IAutoMovieMotionHumanTouch.IParams["manner"] }>,
    params: IAutoMovieMotionHumanTouch.IParams,
    key: string,
  ): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
    const aimed: ReturnType<typeof aim> = aim(context, params.target, key);
    if (!aimed.success) return aimed;
    const prepared: ReturnType<typeof AutoMovieMotionHumanTouch.touch> = AutoMovieMotionHumanTouch.touch({
      ...context,
      params: {
        ...params,
        target: aimed.value,
        hand: AutoMovieMotionHumanDominance.hand(context, params.hand),
      },
    });
    return aimed.warnings === undefined ? prepared : { ...prepared, warnings: [...aimed.warnings, ...(prepared.warnings ?? [])] };
  }

  /**
   * The target with the performer's seeded strike offset laid around its
   * authored point, for a person's region under a manner variation; the
   * target as authored otherwise.
   */
  function aim(
    context: IAutoMovieMotionHumanActionContext<{
      manner?: IAutoMovieMotionHumanTouch.IParams["manner"];
    }>,
    target: IAutoMovieMotionTarget,
    key: string,
  ): IAutoMovieResult<IAutoMovieMotionTarget, IAutoMovieMotionError, null> {
    const variation: number = context.params.manner?.variation ?? 0;
    if (target.kind !== "person" || variation <= 0) return { success: true, value: target };
    const spread: ReturnType<typeof AutoMovieMotionHumanVariation.strike> =
      AutoMovieMotionHumanVariation.strike(context, {
        key,
        radius:
          context.performer(target.subject).body.surfaces.regions[
            target.region
          ].radius ?? 0,
        scatter: 0,
        manner: {
          variation,
          ...(context.params.manner?.consistency === undefined
            ? {}
            : { consistency: context.params.manner.consistency }),
        },
      });
    if (!spread.success) return spread;
    const tangent: IAutoMovieHumanoidSurfaces.ITangent = {
      up: (target.tangent?.up ?? 0) + spread.value.up,
      out: (target.tangent?.out ?? 0) + spread.value.out,
    };
    return { ...spread, value: { ...target, tangent } };
  }
}
