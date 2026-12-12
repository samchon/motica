import type {
  IAutoMovieMotionTargetProp,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanConditioning,
  IAutoMovieMotionHumanGymMachine,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanSupport,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../authoring/AutoMovieMotionHumanLimits";
import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../authoring/AutoMovieMotionHumanBase";
import { admitHumanEntryBase } from "../internal/action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../internal/action-entry/requireHumanEntryPlanted";
import { AutoMovieMotionHumanPhases } from "../authoring/AutoMovieMotionHumanPhases";
import type { IMatRow } from "../internal/exercise-floor/IMatRow";
import { MAT_PUSH_UP_ROWS } from "../internal/exercise-floor/MAT_PUSH_UP_ROWS";
import { MAT_ROWS } from "../internal/exercise-floor/MAT_ROWS";
import { MAT_POSES } from "../internal/exercise-floor/MAT_POSES";
import type { MatFamily } from "../internal/exercise-floor/MatFamily";
import { matSalutationPoses } from "../internal/exercise-floor/matSalutationPoses";
import { matStances } from "../internal/exercise-floor/matStances";
import { prepareBurpee } from "../internal/exercise-floor/prepareBurpee";
import { prepareBenchPress } from "../internal/workout-planning/machine/prepareBenchPress";
import { AutoMovieMotionHumanTerrain } from "../terrain/AutoMovieMotionHumanTerrain";
import { admitHumanNumericRange } from "../internal/human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../internal/human-refusal-diagnostics/refuseHumanMotion";
import { humanValidationFailure } from "../internal/human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../internal/partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../internal/human-refusal-diagnostics/noHumanMotionValue";

/**
 * Floor exercises on a mat, each a row of the supported-stance planner
 * ({@link AutoMovieMotionHumanTerrain.support}).
 *
 * Every exercise rests in one support: the straight-arm front support on
 * palms and toes, lying on the back with the knees bent, the leaning seat, or
 * hands and knees. From standing the body crouches with the palms on the
 * floor ahead (`palms`) or behind, then steps the feet back into the front
 * support (`stepBack`, `plank`), sits (`seated`) and lies back (`lying`) or
 * leans with the hands free, the feet set again (`sat`), or kneels
 * (`kneeled`). Entered resting
 * in the exercise's own support, as after a set that stayed down, it starts
 * there; entered lying or sitting for the other, it props on the hands
 * (`propped`) and lies or sits. Unless `stay` is set it comes up to the
 * crouch (`crouched`) and stands at `stood`, the palms let go. A push-up on a
 * raised surface rests in the front support with its palms or its toes on
 * that surface, entered from standing and left by standing up. Moves take a
 * provisional second, each one the performer's own trial of it.
 */
export namespace AutoMovieMotionHumanMat {
  /**
   * Plant both palms, kick to a long plank, lower to the chest, press and jump.
   *
   * @param context The standing entry with foot and palm stations and an authored clock.
   * @returns The support sequence through the last landing.
   * @throws {Error} For a missing support, invalid timing or an infeasible fit.
   * @see https://www.crossfit.com/essentials/the-burpee
   * @mechanics delegated
   */
  export function burpee(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConditioning.IBurpee>,
  ): ReturnType<typeof prepareBurpee> {
    return prepareBurpee(context);
  }

  /**
   * Lie onto a bench with a held bar, take its second grip, lower and press.
   *
   * The back bears on the real bench and both feet keep their stations.
   * The bar keeps custody through the authored chest pauses and lockouts.
   *
   * @param context The standing lifter, bench, bar and authored placement keys.
   * @returns The support transfer, chest pauses and final lockout.
   * @throws {Error} For a bad entry, occupied hand, unsupported bench or unreachable bar pose.
   * @see https://www.powerlifting.sport/about-ipf/disciplines
   * @mechanics delegated
   */
  export function benchPress(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymMachine.IBenchPress>,
  ): ReturnType<typeof prepareBenchPress> {
    return prepareBenchPress(context);
  }

  /** A set of repetitions. */
  export interface ISet {
    /**
     * Positive whole repetitions.
     * @minimum 1
     * @multipleOf 1
     */
    count: number;

    /** Seconds each repetition's top is held still, at least zero; none when absent. */
    hold?: number;

    /** Stay in the exercise's support at the end; come up and stand when absent. */
    stay?: boolean;
  }

  /** A supported hip thrust set at a bench. */
  export interface IHipThrust extends Pick<ISet, "count" | "hold"> {
    /** The level bench edge that bears the upper back. */
    on: IAutoMovieMotionTargetProp;
    /** Seconds to lower from standing into the ready position. */
    enter: number;
    /** Seconds of the hip extension in each repetition. */
    rise: number;
    /** Seconds of the hip flexion in each repetition. */
    lower: number;
    /** Seconds to return to standing. */
    recover: number;
    /** The angle of the lowered trunk above horizontal, in degrees. */
    loweredAngle: number;
  }

  /**
   * Lower onto a bench edge, drive the hips up with both feet planted, and
   * stand after the last repetition. The upper back bears at the same point
   * throughout the set. Each `thrust<i>` reaches the open hip key and each
   * `lower<i>` returns to the authored trunk angle.
   *
   * @param context The standing performer, bench edge and repetition clock.
   * @returns The prepared transfers and repetitions, with findings for an
   *   unsupported entry, unreachable bench edge, invalid times or lowering angle.
   * @mechanics delegated
   */
  export function hipThrust(
    context: IAutoMovieMotionHumanActionContext<IHipThrust>,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const { on, enter, rise, lower, recover, loweredAngle, count, hold = 0 }: IHipThrust = context.params;
    const errors: IAutoMovieMotionError[] = [];
    for (const check of [
      admitHumanEntryBase(context, ["standing"]),
      admitHumanEntryPlanted(context),
      admitHumanNumericRange("count", count, { kind: "range", minimum: 1, maximum: null, whole: true, unit: "" }),
      ...(["enter", "rise", "lower", "recover"] as const).map(
        (axis: "enter" | "rise" | "lower" | "recover"): ReturnType<typeof admitHumanNumericRange> =>
          admitHumanNumericRange(axis, context.params[axis], { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" }),
      ),
      admitHumanNumericRange("loweredAngle", loweredAngle, { kind: "range", minimum: 0, maximum: 90, open: "both", unit: "deg" }),
      admitHumanNumericRange("hold", hold, { kind: "range", minimum: 0, maximum: null, unit: "s" }),
    ]) if (!check.success) errors.push(...check.errors);
    if (errors.length !== 0) return humanValidationFailure(context, errors);
    const feet: readonly IAutoMovieMotionHumanSupport.IContact[] = [
      { part: "leftFoot", kind: "bear" },
      { part: "rightFoot", kind: "bear" },
    ];
    const back: IAutoMovieMotionHumanSupport.IContact = { part: "back", kind: "bear", target: "on" };
    const support: readonly IAutoMovieMotionHumanSupport.IContact[] = [back, ...feet];
    const down: IAutoMovieMotionHumanLieDown.IPose = { ...MAT_POSES.hook, pitch: -90 + loweredAngle };
    // At full extension the torso and thighs continue horizontally from the
    // bench, with a right angle at the knees to plant the soles below them.
    const open: IAutoMovieMotionHumanLieDown.IPose = {
      ...MAT_POSES.bridged, pitch: -90,
      joints: {
        ...MAT_POSES.bridged.joints,
        leftLowerLeg: [90, 0, 0], rightLowerLeg: [90, 0, 0],
        leftFoot: [0, 0, 0], rightFoot: [0, 0, 0],
      },
    };
    const { pitch, roll, joints }: IAutoMovieMotionHumanPosture = context.entry.posture;
    const stances: IAutoMovieMotionHumanSupport.IStance[] = [
      {
        contacts: [back, ...feet.map((foot: IAutoMovieMotionHumanSupport.IContact): IAutoMovieMotionHumanSupport.IContact => ({ ...foot, step: true }))],
        prefer: down, duration: enter, event: "benchOn",
      },
      ...matStances.repeat(count, [
        { name: "thrust", contacts: support, prefer: open, seconds: rise, top: true },
        { name: "lower", contacts: support, prefer: down, seconds: lower },
      ], hold),
      {
        contacts: feet, free: ["back"], prefer: { pitch, roll, joints },
        duration: recover, event: "stood",
      },
    ];
    const supported: ReturnType<typeof AutoMovieMotionHumanBase.support> = AutoMovieMotionHumanBase.support(context, { stances, on, ends: { kind: "standing" } });
    if (supported.value === null) return noHumanMotionValue(supported);
    const end: number | undefined = supported.value.end;
    if (end === undefined) {
      if (supported.success) throw new Error("Prepared hip thrust stances must provide their end.");
      return { ...supported, value: null };
    }
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"support">> =
      AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "support", length: end, fixed: true, event: false }],
      });
    if (!clock.success) return withContactWarnings({
      ...clock,
      errors: [...(supported.success ? [] : supported.errors), ...clock.errors],
    }, supported);
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: clock.value, base: supported, parts: [],
      ...(supported.success ? { decisive: `thrust${count}` } : {}),
    }), clock);
  }

  /**
   * The push-up's variant: `standard`, the hands under the shoulders; `wide`,
   * the hands set wide; `pike`, the hips raised to a right angle so the head
   * lowers between the hands; `incline`, the palms on a raised surface ahead;
   * `decline`, the toes on a raised surface behind.
   */
  export type PushUpVariant = "standard" | "wide" | "pike" | "incline" | "decline";

  /** A set of push-ups. */
  export interface IPushUp {
    /**
     * Positive whole repetitions.
     * @minimum 1
     * @multipleOf 1
     */
    count: number;

    /** The variant; `standard` when absent. */
    variant?: PushUpVariant;

    /**
     * The raised surface an `incline` set's palms or a `decline` set's toes
     * bear on, such as a bench's top; required by those two variants and
     * refused by the others.
     */
    on?: IAutoMovieMotionTarget;

    /**
     * Stay in the push-up's support at the end, for a plank or another set to
     * follow; step in and stand when absent.
     */
    stay?: boolean;
  }

  /** A held straight-arm side plank. */
  export interface ISidePlank {
    /** Seconds held still on the one arm, greater than zero. */
    hold: number;

    /** The hand that bears; `right` when absent. */
    side?: AutoMovieHumanSide;

    /** Stay in the front support at the end; step in and stand when absent. */
    stay?: boolean;
  }

  /** One round of the sun salutation. */
  export interface ISunSalutation {
    /** Seconds the downward dog is held still, at least zero; none when absent. */
    hold?: number;

    /** Stay in the downward dog at the end; step in and stand when absent. */
    stay?: boolean;
  }

  /** A held straight-arm plank. */
  export interface IPlank {
    /** Seconds held still, greater than zero. */
    hold: number;

    /** Stay in the front support at the end; step in and stand when absent. */
    stay?: boolean;
  }

  /**
   * Do a set of push-ups in one of their variants.
   *
   * In the variant's support each repetition lowers the chest to `bottom<i>`
   * and presses back to `top<i>`, one-based, a provisional second each. The
   * `wide` hands are set with the upper arms abducted 25° and the elbows
   * flare to 55° at the bottom (after the wide base of Cogley et al. 2005).
   * The `pike` set first raises the hips to a right angle at `piked`, lowers
   * the head between the hands, and returns to the front support at
   * `rested`. An `incline` set bends from standing onto its palms on `on`
   * (`palms`) and steps the feet back; it ends stepping in under them
   * (`upright`) and standing. A `decline` set crouches, steps back into the
   * front support on the floor (`floorPlank`), lifts the feet one by one
   * onto `on` at the toes (`footUp`, `plank`) and ends stepping them down to
   * the floor by the palms. The front support's second step sets both feet
   * down anew, where the straight body reaches from the palms. The support
   * planner fits every key to the surfaces, so the body's line follows the
   * surface's height; the keyed angles are provisional, after ACSM's
   * Guidelines, 11th ed.
   *
   * Scenarios:
   * 1. A member drops from standing, does two push-ups and stands.
   * 2. A set that stays down hands over to a plank.
   * 3. A member does incline push-ups with the palms on a bench ahead.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} `parameter` on `count` when it is
   *   not a positive whole number, on `on` when an `incline` or `decline`
   *   set lacks it or another variant names it, and as
   *   {@link AutoMovieMotionHumanTerrain.support} when a stance cannot be
   *   reached.
   * @mechanics delegated
   */
  export function pushUp(
    context: IAutoMovieMotionHumanActionContext<IPushUp>,
  ): ReturnType<typeof set> {
    const { count, stay, on } = context.params;
    const variant: PushUpVariant = context.params.variant ?? "standard";
    const surface: boolean = variant === "incline" || variant === "decline";
    if (surface !== (on !== undefined))
      return refuseHumanMotion({
        kind: "parameter",
        axis: "on",
        value: on ?? null,
        reason: surface
          ? `an ${variant} push-up bears on a raised surface`
          : `a ${variant} push-up bears on the floor alone`,
        fix: surface
          ? "name the surface the set bears on"
          : "omit on, or choose the incline or decline variant",
      });
    return set(
      context,
      MAT_ROWS[MAT_PUSH_UP_ROWS[variant]],
      { count, ...(stay === undefined ? {} : { stay }) },
      on,
    );
  }

  /**
   * Hold a straight-arm side plank on one hand.
   *
   * The body goes into the front support, turns a quarter onto the bearing
   * arm at `sided`, the free hand lifted to rest along the trunk and the feet
   * set down stacked, holds still until `held`, and comes back down onto both
   * palms at `plank`. The pose rolls the plank's straight body line onto its
   * side (provisional, after ACSM's Guidelines, 11th ed.).
   *
   * Scenarios:
   * 1. A member holds a side plank on each arm between core exercises.
   *
   * @param context The standing or floor entry and the hold.
   * @returns The prepared side plank on the support planner's clock.
   * @throws {Error} `parameter` on `hold` when it is not
   *   above zero, and as {@link AutoMovieMotionHumanTerrain.support} when a
   *   stance cannot be reached.
   * @mechanics delegated
   */
  export function sidePlank(
    context: IAutoMovieMotionHumanActionContext<ISidePlank>,
  ): ReturnType<typeof planned> {
    const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!held.success) return held;
    const hold: typeof held.value = held.value;
    return planned(
      context,
      "front",
      context.params.stay,
      matStances.side(context.params.side ?? "right", hold),
    );
  }

  /**
   * Hold a straight-arm plank on the floor.
   *
   * The body goes into the front support, then holds it still until `held`.
   *
   * Scenarios:
   * 1. A member holds a three-second plank after bird dogs.
   *
   * @param context The standing or floor entry and the hold.
   * @returns The prepared plank on the support planner's clock.
   * @throws {Error} `parameter` on `hold` when it is not
   *   above zero, and as {@link AutoMovieMotionHumanTerrain.support} when a
   *   stance cannot be reached.
   * @mechanics delegated
   */
  export function plank(
    context: IAutoMovieMotionHumanActionContext<IPlank>,
  ): ReturnType<typeof planned> {
    const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!held.success) return held;
    const hold: typeof held.value = held.value;
    return planned(
      context,
      "front",
      context.params.stay,
      matStances.still("front", hold),
    );
  }

  /**
   * Do mountain climbers in the front support.
   *
   * Each repetition drives the left knee toward the chest at `left<i>`, back
   * at `leftBack<i>`, then the right at `right<i>` and `rightBack<i>`, 0.4 s
   * each.
   *
   * Scenarios:
   * 1. After a glute bridge that stayed down, six climbers and a stand.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link pushUp}, and `parameter`
   *   on a negative `hold`.
   * @mechanics delegated
   */
  export function mountainClimber(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.mountainClimber, context.params);
  }

  /**
   * Do crunches lying on the back, knees bent.
   *
   * Each repetition curls the shoulders off the floor at `curl<i>` and lays
   * them back at `lower<i>`.
   *
   * Scenarios:
   * 1. Two crunches that stay down for bicycle crunches.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link mountainClimber}.
   * @mechanics delegated
   */
  export function crunch(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.crunch, context.params);
  }

  /**
   * Do sit-ups lying on the back, knees bent.
   *
   * Each repetition brings the trunk up toward the knees at `up<i>` and lays
   * it back at `down<i>`, 1.2 s each.
   *
   * Scenarios:
   * 1. Two sit-ups before a lying leg raise.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link mountainClimber}.
   * @mechanics delegated
   */
  export function sitUp(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.sitUp, context.params);
  }

  /**
   * Do bicycle crunches lying on the back.
   *
   * The shoulders curl and the feet leave the floor; each repetition turns
   * the trunk toward the left knee drawn in at `left<i>` and the right at
   * `right<i>`, and the body lies back with the soles down at `rested`.
   *
   * Scenarios:
   * 1. Four bicycle crunches after crunches that stayed down.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link mountainClimber}.
   * @mechanics delegated
   */
  export function bicycleCrunch(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.bicycleCrunch, context.params);
  }

  /**
   * Raise the straight legs lying on the back.
   *
   * Each repetition raises the legs square to the floor at `raise<i>` and
   * lowers them straight at `lower<i>`, 1.2 s each; the knees bend back to
   * the soles at `rested`.
   *
   * Scenarios:
   * 1. One leg raise after sit-ups.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link mountainClimber}.
   * @mechanics delegated
   */
  export function lyingLegRaise(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.lyingLegRaise, context.params);
  }

  /**
   * Bridge the hips lying on the back, knees bent.
   *
   * Each repetition lifts the hips in line with the thighs at `bridge<i>` and
   * lowers them at `lower<i>`.
   *
   * Scenarios:
   * 1. Two bridges that stay down for mountain climbers.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link mountainClimber}.
   * @mechanics delegated
   */
  export function gluteBridge(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.gluteBridge, context.params);
  }

  /**
   * Turn side to side in the leaning seat.
   *
   * Each repetition turns the trunk and the clasped hands to the left at
   * `left<i>` and to the right at `right<i>`, 0.6 s each, and the trunk faces
   * ahead again at `rested`.
   *
   * Scenarios:
   * 1. Six twists after bicycle crunches.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link mountainClimber}.
   * @mechanics delegated
   */
  export function russianTwist(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.russianTwist, context.params);
  }

  /**
   * Reach an arm and the other leg out on hands and knees.
   *
   * Each repetition reaches the right arm ahead and the left leg back at
   * `reachRight<i>`, returns at `returnRight<i>`, then the other pair at
   * `reachLeft<i>` and `returnLeft<i>`, 1.2 s each.
   *
   * Scenarios:
   * 1. Two bird dogs that stay down before a plank.
   *
   * @param context The standing or floor entry and the set.
   * @returns The prepared set on the support planner's clock.
   * @throws {Error} As {@link mountainClimber}.
   * @mechanics delegated
   */
  export function birdDog(
    context: IAutoMovieMotionHumanActionContext<ISet>,
  ): ReturnType<typeof set> {
    return set(context, MAT_ROWS.birdDog, context.params);
  }

  /**
   * Flow through one round of the sun salutation (K. Pattabhi Jois, Yoga
   * Mala, 1999, Surya Namaskara A).
   *
   * From standing the arms rise overhead at `raised`; the body folds forward
   * over straight legs onto the palms on the floor before the feet at `palms`
   * and steps
   * back into the front support (`stepBack`, `plank`), lowers into the
   * push-up's bottom at `lowered`, lifts the chest over straight arms with
   * the hips low at `upward`, and raises the hips to a right angle, the head
   * between the arms, into the downward dog at `downward`, held still to
   * `downwardHeld` when `hold` is above zero. Unless `stay` is set, the feet
   * step in between the palms into the fold (`stepIn`, `folded`), the body
   * rises with the arms overhead at `reached`, and they lower at `stood`.
   * Entered in the front support, as after a set that stayed down, it starts
   * lowering. Moves take the mat's provisional second. The raised arms, the
   * fold and both dogs go to the ends of the performer's own ranges, as
   * Iyengar's techniques direct (Light on Yoga, 1966): the shoulders at full
   * flexion overhead, the fold's spine and chest at full flexion over hips
   * folded on straight legs as far as the pike's (Uttanasana), and the upward
   * dog's hips, spine, chest and neck at full extension. The downward dog
   * keeps the pike's legs. The fold's hips and the dog's heels stop at the
   * pike's straight legs, since the limits give the hip's range with no
   * coupling to the knee.
   *
   * Scenarios:
   * 1. A class flows through a round of the sun salutation between standing
   *    poses.
   *
   * @param context The standing or floor entry and the round.
   * @returns The prepared round on the support planner's clock, with
   *   `parameter` findings on a negative `hold`,
   *   on `body` when the body leaves free a range the postures reach the end
   *   of, and as {@link AutoMovieMotionHumanTerrain.support} when a stance
   *   cannot be reached.
   * @mechanics local the raised arms, the fold, the upward dog and the
   *   downward dog at the ends of the performer's joint ranges, the fold's
   *   pelvis pitched by the pike's straight-legged hip flexion with the spine
   *   and chest sharing the rest of the trunk's hang and the arms plumb, the
   *   upward dog's pelvis pitched by the hips' extension and its arms plumb
   *   under the shoulders (`matSalutationPoses`)
   */
  export function sunSalutation(
    context: IAutoMovieMotionHumanActionContext<ISunSalutation>,
  ): ReturnType<typeof AutoMovieMotionHumanTerrain.support> {
    const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold ?? 0, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
    });
    const poses: ReturnType<typeof matSalutationPoses> =
      matSalutationPoses(AutoMovieMotionHumanLimits.of(context));
    if (!held.success || !poses.success)
      return humanValidationFailure(context, [
        ...(held.success ? [] : held.errors),
        ...(poses.success ? [] : poses.errors),
      ]);
    return AutoMovieMotionHumanTerrain.support({
      ...context,
      params: {
        stances: matStances.salute(
          context.entry,
          poses.value,
          held.value,
          context.params.stay === true,
        ),
      },
    });
  }

  /** Bound the set and plan the row's repetitions. */
  function set<Params>(
    context: IAutoMovieMotionHumanActionContext<Params>,
    row: IMatRow,
    params: ISet,
    on?: IAutoMovieMotionTarget,
  ): ReturnType<typeof planned> {
    const repetitions: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", params.count, {
      kind: "range", minimum: 1, maximum: Number.MAX_SAFE_INTEGER, whole: true, unit: "",
    });
    if (!repetitions.success) return repetitions;
    const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", params.hold ?? 0, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
    });
    if (!held.success) return held;
    const count: typeof repetitions.value = repetitions.value;
    const hold: typeof held.value = held.value;
    const rest = matStances.rest(row.family);
    return planned(
      context,
      row.family,
      params.stay,
      [
        ...(row.open === undefined ? [] : [matStances.once(row.open)]),
        ...matStances.repeat(count, row.cycle, hold),
        ...(row.close === true ? [{ contacts: rest.contacts, prefer: rest.prefer, duration: 1, event: "rested" }] : []),
      ],
      on,
    );
  }

  /** Wrap the exercise's stances in the entry and exit its family needs. */
  function planned<Params>(
    context: IAutoMovieMotionHumanActionContext<Params>,
    family: MatFamily,
    stay: boolean | undefined,
    work: readonly IAutoMovieMotionHumanSupport.IStance[],
    on?: IAutoMovieMotionTarget,
  ): ReturnType<typeof AutoMovieMotionHumanTerrain.support> {
    const stances: IAutoMovieMotionHumanSupport.IStance[] = [
      ...matStances.enter(context.entry, family),
      ...work,
      ...(stay === true ? [] : matStances.leave(family)),
    ];
    return AutoMovieMotionHumanTerrain.support({
      ...context,
      params: { stances, ...(on === undefined ? {} : { on }) },
    });
  }
}
