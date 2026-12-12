import type {
  IAutoMovieMotionHumanConditioning,
  IAutoMovieMotionHumanGymMachine,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDance,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
  IAutoMovieMotionHumanStand,
  IAutoMovieMotionHumanWorkoutLoad,
  IAutoMovieMotionManner,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import { prepareASkip } from "../internal/workout-planning/standing-exercise/prepareASkip";
import { prepareRopeTurns } from "../internal/workout-planning/standing-exercise/prepareRopeTurns";
import { prepareCycling } from "../internal/workout-planning/machine/prepareCycling";
import { prepareMachineRowing } from "../internal/workout-planning/machine/prepareMachineRowing";

import { prepareDanceTurn } from "../internal/dance-choreography/prepareDanceTurn";
import { prepareWorkoutDance } from "../internal/dance-choreography/prepareWorkoutDance";
import { prepareFloorWorkoutHold } from "../internal/workout-planning/prepareFloorWorkoutHold";
import { prepareMountainPose } from "../internal/workout-planning/prepareMountainPose";
import { prepareStandingExercise } from "../internal/workout-planning/prepareStandingExercise";
import { prepareStandingWorkout } from "../internal/workout-planning/prepareStandingWorkout";
import { prepareWallSit } from "../internal/workout-planning/prepareWallSit";
import { workoutDeadHang } from "../internal/workout/workoutDeadHang";
import { workoutHangRings } from "../internal/workout/workoutHangRings";
import type { AutoMovieMotionHumanApparatus } from "./AutoMovieMotionHumanApparatus";

/** Standing workouts, staged floor holds and fixed apparatus hangs. */
export namespace AutoMovieMotionHumanWorkout {
  /**
   * Turn a staged rope and skip it with simultaneous take-off and landing.
   *
   * Both hands take their real grips and the cable's lower crossing occurs
   * at each `ropeUnder<n>`, in the middle of the ballistic hop. Authored
   * period and flight are seconds. The cable keeps its two modeled outlets.
   *
   * @param context The standing entry, rope geometry and repetition clock.
   * @returns The prepared footfalls, handle grips and cable rotation.
   * @throws {Error} For invalid support, rhythm, reach,
   *   or an arch that misses the floor-to-foot crossing or head clearance.
   * @see https://doi.org/10.5007/1980-0037.2009v11n4p379
   * @mechanics local ballistic flight sets the underpass and ground-depth keys
   */
  export function jumpRope(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConditioning.IRope>,
  ): ReturnType<typeof prepareRopeTurns> {
    return prepareRopeTurns(context);
  }

  /**
   * Turn an exercise bike's crank while the seated rider holds both grips and pedals.
   *
   * The rider follows the model's pedal sites kinematically as the shared
   * crank turns. Park et al. model the foot-to-crank coupling with springs.
   *
   * @param context The seated rider, rigged machine and revolution clock.
   * @returns The five material contacts on the machine and its driven crank.
   * @throws {Error} For invalid timing, support, crank or reach.
   * @see https://doi.org/10.1371/journal.pone.0264346
   * @mechanics delegated
   */
  export function cycling(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymMachine.ICycling>,
  ): ReturnType<typeof prepareCycling> {
    return prepareCycling(context);
  }

  /**
   * Pull a rowing ergometer while its seat, handle and feet remain connected.
   *
   * The seat and handle move together through the leg drive. The handle
   * then comes to its finish and moves away before the seat returns.
   * The seated ride fits the torso and arms to the moving contacts.
   *
   * @param context The seated rower, rigged ergometer and stroke clock.
   * @returns The synchronized seated contacts and machine travels.
   * @throws {Error} For invalid timing, support, travel or reach.
   * @see https://www.concept2.com/training/rowing-technique
   * @mechanics delegated
   */
  export function rowing(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymMachine.IRowing>,
  ): ReturnType<typeof prepareMachineRowing> {
    return prepareMachineRowing(context);
  }

  /**
   * Alternate a knee drive with a real hop on the opposite foot.
   *
   * Each repetition loads the support, leaves it at `takeoff<n>`, returns
   * on the same foot at `landed<n>` and regathers the other foot before the
   * next knee drive. The arm angles and phase seconds are authored.
   *
   * @param context The standing entry, first knee and rhythmic key poses.
   * @returns The prepared one-foot contacts and airborne intervals.
   * @throws {Error} For missing standing support, a
   *   holding hand, invalid timing or an infeasible foot or joint fit.
   * @mechanics delegated
   */
  export function aSkip(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConditioning.ISkip>,
  ): ReturnType<typeof prepareASkip> {
    return prepareASkip(context);
  }

  /** Rows performed on the entry stance with no loaded-bar constraint. */
  export type Standing =
    | "arabesque"
    | "armCircles"
    | "backSquat"
    | "bentOverRow"
    | "calfRaise"
    | "chestStretch"
    | "chestTrap"
    | "closedHold"
    | "curl"
    | "deadlift"
    | "frontRaise"
    | "frontSquat"
    | "gobletSquat"
    | "goodMorning"
    | "kettlebellSwing"
    | "lateralRaise"
    | "legSwings"
    | "lowBlock"
    | "overheadPress"
    | "powerClean"
    | "risingBlock"
    | "romanianDeadlift"
    | "shrug"
    | "snatch"
    | "streetRock"
    | "thighTrap"
    | "tricepsExtension"
    | "tricepsStretch";

  /** Rows whose arms can carry a prop from one existing hand grip. */
  export type SingleHandLoad =
    | "bentOverRow"
    | "curl"
    | "frontRaise"
    | "lateralRaise"
    | "shrug"
    | "tricepsExtension";

  /** The workout rows that use a standing entry. */
  export interface IStanding {
    /** Selects the joint keys, cue names and provisional timing. */
    kind: Standing;

    /**
     * Positive whole repetitions. Omit to use the row's default.
     * @minimum 1
     * @multipleOf 1
     */
    count?: number;

    /** Seconds to hold a stretch, arabesque or closed hold, at least zero. */
    hold?: number;

    /** Keep the last exercise pose through the end when true. */
    stay?: boolean;

    /** Tempo of the moving phases and scale of the holds. */
    manner?: IAutoMovieMotionManner;

    /** Unloaded entry. Choose a load-capable row to name a held prop. */
    load?: never;
  }

  /** A row with a prop already held in one hand at entry. */
  export interface ILoaded extends Omit<IStanding, "kind" | "load"> {
    /** The row, one whose arms can carry the held prop. */
    kind: SingleHandLoad;

    /** The prop and the hand that already holds it. */
    load: Pick<IAutoMovieMotionHumanWorkoutLoad.IParams, "prop" | "hand">;
  }

  /** A wall sit against an upright wall behind the sitter. */
  export interface IWallSit {
    /** The row. */
    kind: "wallSit";

    /**
     * The upright face of the wall the lower back bears on, standing behind
     * the sitter and facing the way the sitter faces, such as a wall's
     * `face`.
     */
    on: IAutoMovieMotionTarget;

    /** Seconds held seated, at least zero; 30 when absent. */
    hold?: number;

    /** Tempo of the way down and up and scale of the hold. */
    manner?: IAutoMovieMotionManner;
  }

  /** A floor hold entered near its supported pose. */
  export interface IFloorHold {
    /** Plank bears on the toe tips, downward dog on the soles. */
    kind: "plank" | "downwardDog";

    /** The two palm stations. Each frame's +Y points out of the floor. */
    palms: IContacts;

    /** The two toe or sole stations, with the same frame convention. */
    feet: IContacts;

    /** Seconds to settle, greater than zero. */
    approach: number;

    /** Seconds to hold, greater than zero. */
    hold: number;
  }

  /** Left and right material contact stations. */
  export interface IContacts {
    /** The left station. */
    left: IAutoMovieMotionFrameTarget;

    /** The right station. */
    right: IAutoMovieMotionFrameTarget;
  }

  /** A stationary hang from two staged grips. */
  export type IHang = Omit<AutoMovieMotionHumanApparatus.IHold, "apparatus">;

  /**
   * The solo figures of a beat-locked dance: a floor pattern the feet walk,
   * the hips bouncing or swaying over planted feet, or a turn on the spot.
   */
  export type IDance = IDanceSteps | IDancePlanted | IDanceTurn;

  /** A full turn on the spot in pivot steps, one a beat. */
  export interface IDanceTurn extends Pick<
    IAutoMovieMotionHumanDance.IParams,
    "bpm" | "side"
  > {
    /**
     * The turn: a `spin` on the spot, or an `underarmTurn` under the raised
     * hand on the pivot's side, the follower's led turn.
     */
    kind: "spin" | "underarmTurn";

    /**
     * Beats the turn takes, one pivot step a beat, a whole number of at least
     * 3. No measured duration of a social-dance turn backs a default.
     * @minimum 3
     * @multipleOf 1
     */
    count: number;
  }

  /** A floor pattern walked by the feet. */
  export interface IDanceSteps extends Pick<
    IAutoMovieMotionHumanDance.IParams,
    "bpm" | "count" | "lock" | "side" | "manner"
  > {
    /** The pattern: a lateral step-touch or a six-step box. */
    kind: "stepTouch" | "boxStep";
  }

  /** The hips moving on each beat over both feet planted. */
  export interface IDancePlanted extends Pick<
    IAutoMovieMotionHumanDance.IParams,
    "bpm" | "count" | "lock" | "side"
  > {
    /**
     * The figure: the hips dropping into the knees (`bounce`), or travelling
     * over each foot in turn (`sway`).
     */
    kind: "bounce" | "sway";

    /**
     * Metres the hips drop on each beat, or travel from the feet's centre
     * toward each foot; positive, and for a sway no more than half the
     * stance's width.
     * @exclusiveMinimum 0
     */
    excursion: number;
  }

  /**
   * Step through a repeating lateral step-touch or six-step box, or bounce on
   * the spot.
   *
   * Each footprint is placed relative to its own entry foot. A forward step
   * is 0.35 of the hip height, and the box's side step opens the stance by
   * half a shoulder width. A foot swings over the last 80 % of the
   * preceding beat interval, a walking step's swing share, and lands on its
   * beat. In `bounce` both feet stay planted: the hips drop on each beat by
   * the `excursion` and rise to standing again by the next beat's lead-in.
   * The last beat opens a settled hold one beat long and admits cuts to
   * standing, walking or another dance. The figure starts on `side`, else
   * the dancer's dominant foot; the beat fixes the timing, and the
   * manner's extent scales a stepping figure's swing-foot lift. In `sway`
   * both feet stay planted too: the hips travel the `excursion` toward one
   * foot on each beat, alternating from `side`, leaving the middle through
   * the first beat and centring again by the end.
   *
   * A `spin` is a paddle turn: the `side` foot, else the dominant one, turns
   * in place on its ball while the other foot steps around it, landing on
   * each of `count` beats a `count`th of a full turn further, toward the
   * pivot's side; the act then settles one beat on both feet. Through the
   * steps the head leads the turn by the defaults' `turn.headLead`, and each
   * free arm is carried rounded before the waist at the `dance.carriage*`
   * angles. An `underarmTurn` is the same turn under the raised hand on the
   * pivot's side: the hand rises as the `raiseHand` gesture's stroke, the
   * steps fill its held stroke, and the hand comes down after the last.
   *
   * @param context The standing entry, figure and tempo or score.
   * @returns The prepared figure with one beat cue per beat, and one footfall
   *   cue per landing of a stepping figure; a turn's `step<k>` at each
   *   landing.
   * @throws {Error} For an invalid beat clock, an
   *   unplanted entry foot or an infeasible footfall; `parameter` on
   *   `excursion` for a planted figure's excursion that is not positive, or
   *   a sway's past one ankle; `parameter` on `count` for a turn of fewer
   *   than three whole beats.
   * @mechanics delegated
   */
  export function dance(
    context: IAutoMovieMotionHumanActionContext<IDance>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    const { params } = context;
    // A turn's kind is itself a union, so only a switch over both of its
    // kinds narrows the figure to the turn.
    switch (params.kind) {
      case "spin":
      case "underarmTurn":
        return prepareDanceTurn({ ...context, params });
      case "stepTouch":
      case "boxStep":
      case "bounce":
      case "sway":
        return prepareWorkoutDance({ ...context, params });
    }
  }

  /**
   * Hold the yoga mountain pose on the standing base for ten seconds.
   *
   * The provisional hold is the historical mountain-pose row's fixed duration.
   * The stand's sway, support and cuts apply.
   *
   * @param context The occurrence with the stand's optional sway and support.
   * @returns The standing plan and its settled cue or the standing entry findings.
   * @mechanics delegated
   */
  export function mountainPose(
    context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanStand.IParams, "hold">>,
  ): ReturnType<typeof prepareMountainPose> {
    return prepareMountainPose(context);
  }

  /**
   * Repeat a standing bodyweight exercise from quiet standing.
   *
   * - `squat`: lowers over both planted feet to the depth's thighs, 60, 45 or
   *   0 degrees above the horizontal, the shanks leaning 15, 25 or 35 degrees
   *   and the trunk pitching 15, 25 or 40, the arms rising ahead.
   * - `lunge`: the `side` foot (right when absent) swings a thigh and a shank
   *   ahead and lands at `plant<n>`; from `lower<n>` the hips come down until
   *   the lead thigh is level and the trailing knee hangs under its hip on
   *   the trailing foot's ball; the hips rise to `push<n>` and from
   *   `recover<n>` the foot swings back beside the other.
   * - `lungeTwist`: the lunge, its lead alternating from `side`, the trunk
   *   turning toward the lead leg on the way down, the lumbar spine 30
   *   degrees and the thoracic 25, with both arms ahead at shoulder height,
   *   and back on the way up; both feet stand on their balls between
   *   repetitions.
   * - `splitSquat`: the `side` foot steps into the lunge's stance over 0.5 s
   *   from `enter`; each repetition lowers to the lunge's bottom and rises
   *   with both feet kept, and from `release` the foot steps back beside the
   *   other, standing on both from `relax` for the pause on top.
   * - `stepUp`: one foot moves per stance onto the `on` surface and off it,
   *   over the support planner: the `side` foot steps up at `stepOn<n>`, the
   *   other follows it to stand on the surface at `top<n>`, steps back down
   *   at `stepOff<n>`, and the lead foot follows at `down<n>`; each foot on
   *   the surface lies half a forearm and hand in from its near edge. The two
   *   moves up share the concentric seconds and the two down the eccentric
   *   ones, each a moving span of the performer's clock.
   * - `highKnees`: one knee rises per repetition until its thigh is level,
   *   alternating from `side`, the arms swinging opposite with bent elbows,
   *   the hips kept over the standing foot; after the last knee the act
   *   stands one more concentric span on both feet, from `settle`.
   * - `buttKicks`: as `highKnees`, the thigh kept 10 degrees ahead of the
   *   hip while the knee folds to 130 degrees (Novacheck 1998, the running
   *   swing's peak) or the performer's own flexion range if less, with the
   *   ankle pointed, so the heel swings up behind.
   * - `jumpingJack`: the feet jump apart to 1.5 half shoulder widths from the
   *   midline with the arms swept overhead and jump back together. Each jump
   *   is a declared flight of the support fit, the body on gravity's arc, from
   *   `eccentricStart<n>` to `bottom<n>` and from `concentricStart<n>` to
   *   `top<n>`. Each pause is a bounce on the balls of the feet: the knees give
   *   to `dipApart<n>` or `dipTogether<n>` and drive into the next take-off.
   *   The dip sinks `v t / 2` for each half's flight rate `v` over its seconds
   *   `t` on the timed clock, the deeper half's depth, so it follows the
   *   manner and each repetition's seconds. The set opens with a dip from the
   *   stand over `enter` and rises out of the last from `release`.
   *
   * Each repetition but a step-up's emits `eccentricStart<n>`, `bottom<n>`,
   * `concentricStart<n>` and `top<n>`, takes the tempo's eccentric, pause and
   * concentric seconds and pauses on top: 2-0-1 and 0.3 s for the squat, the
   * lunge and the split squat, 2-0.5-1 and 0.3 s for the lunge twist,
   * 2-0-2 for the step-up, 0.35-0-0.35 and none for high knees, 0.3-0-0.3 and none for butt kicks,
   * and for the jumping jack 0.18 s flights, the flight of a 4 cm hop, 0.3 s
   * apart and 0.3 s together, each pause shared between its sink and its
   * push. Each moving span is its own trial of the
   * performer's timing, a novice's less regular than an elite's. A cut at
   * `relax` into standing, walking, a workout or another exercise keeps both
   * feet. The angles and seconds are provisional (ACSM's Guidelines, 11th
   * ed.).
   *
   * @param context The standing entry and the exercise.
   * @returns The prepared repetitions with their cues and the feet's
   *   supports.
   * @throws {Error} `base` on a nonstanding or
   *   unplanted entry; `parameter` on a count that is not a positive whole
   *   number or a negative tempo span, on `on` missing from a step-up or
   *   given to another kind, on a step-up's bottom pause or zero-second
   *   move, and on `tempo` for a jumping jack whose bounce sinks deeper than
   *   the performer's knees and ankles bend; and the support fit's refusals.
   * @mechanics local the rows' keyed postures and footprints in closed form
   *   from the leg's lengths and the joints' ranges: the stride's lead
   *   footprint and trailing knee (`standingExerciseStride`), the butt kick's
   *   knee within its flexion range (`standingExerciseButtKicks`), and the
   *   jumping jack's bounce depth from its flights' rates and the knee bend
   *   that sinks it (`standingExerciseJumpingJack`), which the declared
   *   flights' landing and take-off would own in `Base.support`
   */
  export function exercise(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  ): ReturnType<typeof prepareStandingExercise> {
    return prepareStandingExercise(context);
  }

  /**
   * Run a keyed exercise cycle on a standing entry, or hold a wall sit.
   *
   * Each repetition emits its departure and arrival cues in order with a
   * one-based suffix, such as `lower1`, `bottom1`, `rise1`, `top1`.
   * `enter` sets up the first pose. `release` returns to the entry unless
   * `stay` is set. At `relax`, cuts to `stand`, `walk` and `workout`
   * keep the stance foot. Start with both feet planted on level ground.
   * The closed hold is a solo ballroom pose. The chest and thigh traps
   * stage the body around a contact cue; a header is
   * `AutoMovieMotionHumanSport.header`, which heads a live ball. Arabesque, leg swings and thigh trap bear
   * on the left foot. Calf raises bear through the balls of the feet. Other
   * rows keep both feet planted. Power clean keys show an unloaded lift
   * with separate extension, catch and standing rack cues; snatch keys show
   * an unloaded wide-grip lift with separate extension, overhead-squat
   * catch and standing `overhead` cues, the arms locked overhead from the
   * catch. A named load
   * follows its existing grip.
   *
   * Row angles and nominal seconds are the workout table's provisional
   * staging values from ACSM's Guidelines, 11th ed., and NSCA's Essentials
   * of Strength Training and Conditioning, 4th ed. Manner scales moving
   * phases and holds through the shared phase clock.
   *
   * A wall sit (`IWallSit`) keeps both feet where they stand: from `enter`
   * the hips travel back and down over 1.5 s until the thighs are level over
   * upright shanks and the lower back bears on the `on` face at `seated`,
   * where it lands on the face's point nearest where it stood lowered by a
   * thigh; it holds `hold` seconds and rises over 1.5 s from `release`, and
   * cuts to `stand`, `walk` and `workout` keep both feet at `relax`.
   *
   * @param context The performer, standing entry and selected exercise.
   * @returns The prepared exercise, including its cues and support windows.
   * @throws {Error} `base` on a nonstanding entry or
   *   an unplanted entry foot,
   *   `parameter` on an invalid count or negative hold, `reach` on a
   *   stance beyond the contact fit, `affordance` on a load absent
   *   from its named hand, and `affordance` on a wall sit's `on` face that
   *   is not upright or does not face the sitter's back.
   * @mechanics delegated
   */
  export function workout(
    context: IAutoMovieMotionHumanActionContext<IStanding | ILoaded | IWallSit>,
  ): ReturnType<typeof prepareStandingWorkout> {
    const { params } = context;
    return params.kind === "wallSit"
      ? prepareWallSit({ ...context, params })
      : prepareStandingWorkout({ ...context, params });
  }

  /**
   * Retain a staged straight-arm plank or downward dog.
   *
   * Stage the entry near the pose with both palms and feet close to their
   * stations. The four contacts bear throughout. A plank uses the toe tips
   * and downward dog uses the soles. The fit keeps the entry shape close to
   * the named stations. It ends on a leaning base at `held` with no cuts.
   * The approach and hold are fixed scene seconds.
   *
   * @param context The staged pose, floor frames and fixed clock.
   * @returns The prepared floor hold and its four support windows.
   * @throws {Error} `parameter` for nonpositive
   *   approach or hold, `reach` if the stations cannot be reached together,
   *   or `base` if the fitted body is outside its support polygon.
   * @mechanics delegated
   */
  export function floorHold(
    context: IAutoMovieMotionHumanActionContext<IFloorHold>,
  ): ReturnType<typeof prepareFloorWorkoutHold> {
    return prepareFloorWorkoutHold(context);
  }

  /**
   * Hold the body at arm's length from a bar with two fixed grip sites.
   *
   * Stage the entry close to the dead hang. Use distinct reachable sites on
   * the same bar. `supported` opens both grips and `held` marks the
   * end of the fixed hold. A cut at `held` retains both grips.
   *
   * @param context The staged dead hang, both grip sites and the fixed clock.
   * @returns The prepared static bar hang.
   * @throws {Error} `parameter` for nonpositive
   *   approach or hold or a site on the performer, and `reach` when both
   *   grips cannot be reached together.
   * @mechanics delegated
   */
  export function deadHang(
    context: IAutoMovieMotionHumanActionContext<IHang>,
  ): ReturnType<typeof workoutDeadHang> {
    return workoutDeadHang(context);
  }

  /**
   * Settle into a hang from two still rings and retain both grips.
   *
   * Stage the performer close to the suspended pose, with each ring's
   * own grip site reachable overhead. `supported` opens both grips and
   * `held` marks the end of the hold. The approach and hold are fixed
   * seconds. A cut at `held` preserves the grips.
   *
   * @param context The staged performer, ring sites and fixed seconds.
   * @returns The prepared two-grip hang.
   * @throws {Error} `parameter` for nonpositive
   *   approach or hold or a site on the performer, and `reach` when both
   *   grips cannot be reached together.
   * @mechanics delegated
   */
  export function hangRings(
    context: IAutoMovieMotionHumanActionContext<IHang>,
  ): ReturnType<typeof workoutHangRings> {
    return workoutHangRings(context);
  }
}
