import type {
  IAutoMovieBodyMeasure,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanApproach,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProxemics,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanGap } from "../internal/approach-placement/humanGap";
import { walkApproachChest } from "../internal/locomotion/walkApproachChest";
import { measureStepOver } from "../internal/prepared-tracks/prepare-step-over/measureStepOver";
import { prepare as prepareStepOverPrepare } from "../internal/prepared-tracks/prepare-step-over/prepare";
import { prepareStepBoard } from "../internal/prepared-tracks/prepareStepBoard";
import { prepareStepDock } from "../internal/prepared-tracks/prepareStepDock";
import { prepareStepFollow } from "../internal/secondary-follow/prepareStepFollow";
import { measureStairClimb } from "../internal/stair-contact/measureStairClimb";
import { prepareStairClimb } from "../internal/stair-contact/prepareStairClimb";
import { prepareStepCross } from "../internal/step-authoring/prepareStepCross";
import { prepareStepLunge } from "../internal/step-authoring/prepareStepLunge";
import { stepApproach } from "../internal/step/stepApproach";
import { stepCapture } from "../internal/step/stepCapture";
import { stepCuts } from "../internal/step/stepCuts";
import { stepGait } from "../internal/step/stepGait";
import { stepLocomote } from "../internal/step/stepLocomote";
import { stepMeasureLocomote } from "../internal/step/stepMeasureLocomote";
import { stepPrepareLocomote } from "../internal/step/stepPrepareLocomote";
import { stepPrepareWalk } from "../internal/step/stepPrepareWalk";
import { stepShuffleResult } from "../internal/step/stepShuffleResult";
import { stepSlip } from "../internal/step/stepSlip";
import { stepStance } from "../internal/step/stepStance";
import { stepToward } from "../internal/step/stepToward";
import { stepYields } from "../internal/step/stepYields";

/**
 * Moves the body's support in whole steps: travelling to a root frame, catching
 * a push with capture steps, and choosing a base pose that brings a set of
 * goals within reach.
 *
 * A normal step is `step.length` of stature (0.41, Murray, Drought and Kory
 * 1964; Grieve and Gear 1966), the first and last shortened to
 * `step.firstShare`; the weight moves to the landing foot before the trailing
 * foot lifts, and the swinging sole clears the ground by `step.clearance`.
 */
export namespace AutoMovieMotionHumanStep {
  /**
   * The distance two people keep, chest to target, by what they are doing.
   *
   * Use it to place a person by another: to stage an entry, to size a walk, or
   * to read whether two people stand where an act needs them. `approach` and
   * `toward` read the same gaps on the way.
   *
   * `request` is metres or a named gap: `intimate` 0.3, `faceToFace` 0.6,
   * `personal` 1.0, `fighting` 1.5 and `social` 1.6 (Hall 1966; Hayduk 1978;
   * Maloney, Renshaw and Farrow 2021), or `handing`, where both people's hands
   * meet midway with the elbows flexed 35 degrees (provisional). Skill and seed
   * change nothing.
   *
   * @param request The named gap or metres.
   * @param self The person's measure.
   * @param other The other person's measure; the person's own when absent.
   * @returns The horizontal gap in metres from the front of the chest, or
   *   the `parameter` or `reach` finding on `at`.
   */
  export function gap(
    request: IAutoMovieMotionHumanProxemics.Band | number,
    self: IAutoMovieBodyMeasure,
    other: IAutoMovieBodyMeasure = self,
  ): ReturnType<typeof humanGap> {
    return humanGap(request, self, other);
  }

  /**
   * Read the cuts a walk declares: the actions it may be cut into, and in
   * which windows and how. A law that walks as its own act (an approach)
   * declares these as its `interrupts`. No refusal.
   *
   * @returns The walk's cut table.
   */
  export function cuts(): IAutoMovieMotionHumanActionLaw["interrupts"] {
    return stepCuts();
  }

  /**
   * Read the channels a walk lets an overlay take: the head, the hands and the
   * arms it would swing. A law that walks as its own act declares these as
   * its `yields`. No refusal.
   *
   * @returns The walk's yielded channels.
   */
  export function yields(): IAutoMovieMotionHumanActionLaw["yields"] {
    return stepYields();
  }

  /**
   * Read how far the front of the chest stands ahead of the ankles' midpoint
   * in this body's standing posture, metres: the gap a walk toward a person
   * or a wall leaves for the chest. No refusal.
   *
   * @param body The body.
   * @returns Metres, positive.
   */
  export function chest(body: IAutoMovieMotionHumanBody): number {
    return walkApproachChest(body);
  }

  /**
   * Steps over an obstacle: the lead foot swings over it and lands beyond, the
   * trail foot follows, each sole clearing the obstacle's collider at its
   * lowest toe and sole point.
   *
   * Use it for a stride over a low obstacle the feet must clear; to stand on
   * the obstacle, step onto it with `toward`. Lay the phases with
   * `measureOver`.
   *
   * The sole follows a rounded path over the declared edge and depth, with
   * 0.1 m lead and 0.146 m trail clearance (Patla and Rietdyk 1993, Chou and
   * Draganich 1997). Each swing's fitted height passes smoothly between its
   * planted endpoints. Ankle, toe and root tracks are prepared before playback.
   * Skill and seed change nothing.
   *
   * Result: root, trunk and leg tracks, plants on each foot outside its
   * swing, and events at the four instants. A named landing surface carries
   * both final plants; otherwise they stay on the starting floor.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, obstacle and lead foot.
   * @returns The crossing part or findings. `participant` on `obstacle` names a
   *   missing prop, `affordance` for one without fixed crossing geometry,
   *   `reach` for a near side outside the body's stride, `parameter` for
   *   excessive height or depth, or `parameter` on `times` for unordered
   *   swings. A crossing with either foot unplanted at entry refuses as `base`.
   */
  export function over<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IOver<Instant>,
  ): ReturnType<typeof prepareStepOverPrepare<Instant>> {
    return prepareStepOverPrepare(context, props);
  }

  /**
   * Measures swing times and this body's feasible stand-off from a fixed obstacle.
   *
   * Use it to lay the phases `over` reads. The crossing takes
   * `2.4 sqrt(l / 0.93)` seconds for a hip height `l` in metres, scaled with
   * the body by dynamic similarity (Alexander 1984); the lead swings over 34 %
   * of it and the trail over 32 % (provisional). Skill and seed change
   * nothing. The stand-off runs from the farthest entered toe to the limit of
   * the far-side landing. Its actual distance uses the midpoint of the ankles.
   *
   * @param context The occurrence's context.
   * @param props The obstacle and the optional choice of leading foot.
   * @returns The two swing durations and near-edge range, or findings for a
   *   missing prop, missing or moving geometry, or a kerb outside the body's range.
   */
  export function measureOver(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IMeasureOver,
  ): ReturnType<typeof measureStepOver> {
    return measureStepOver(context, props);
  }

  /**
   * Steps one foot behind and across the other, then plants both feet.
   *
   * Use it for the first step of a curtsy. The pelvis shifts over the supporting
   * footprint before the swing and lowers as the legs reach the crossed stance.
   * The stepping ankle lands `by` metres past the supporting ankle's fore-aft
   * line, with its toe behind the supporting heel. The path bows rearward.
   * The foot leaves at 18/35 of the time from action start to `time`, preserving
   * the weight-transfer and swing proportions from the source curtsy.
   *
   * Returns root and leg tracks, the entered upper-body joints, ground plants
   * and the named landing event. Both footprints hold from the landing to the
   * end of the phases.
   *
   * @param context The occurrence's context and displayed standing entry.
   * @param props The phases, landing instant, stepping side and distance in metres.
   * @returns The prepared crossing part, or a `base` finding for an entry without two
   *   uncrossed flat ground plants, `parameter` for a nonpositive distance
   *   or landing second, or `reach` for an unreachable footprint.
   */
  export function cross<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.ICross<Instant>,
  ): ReturnType<typeof prepareStepCross<Instant>> {
    return prepareStepCross(context, props);
  }

  /**
   * Keeps the entry offset to an earlier placed partner on stationary ground.
   *
   * A stationary partner leaves the entered base in place. For travel, match
   * a whole straight native walk from its first toe-off through the placed
   * action's uncut end. The same prepared body and a horizontally translated
   * entry stance let both performers use one root and footfall schedule.
   * The follower keeps its own upper-body carriage and holds the last stance
   * through the phases' end. Skill and seed are inherited through the walk.
   *
   * @param context The occurrence's context.
   * @param props The phases, partner, leader action anchor and window.
   * @returns The part.
   * @throws {Error} `participant` for a missing or
   *   mismatched anchor or one that does not cover the window, `parameter`
   *   for unordered instants, and `base` for an incompatible entry or gait.
   */
  export function follow<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IFollowPartner<Instant>,
  ): ReturnType<typeof prepareStepFollow> {
    return prepareStepFollow(context, props);
  }

  /**
   * Lunges onto the leading foot, then optionally returns to the entry stance.
   *
   * From `start` to `time`, the leading foot swings `travel` metres along
   * the entry heading. The rear foot stays planted and the pelvis advances
   * 55% as far and lowers to keep the legs within reach of their plants.
   * The swing lifts by 2% of stature at its midpoint and travels horizontally
   * above the sole's bearing height. The landed stance holds through the end
   * of the phases when `back` is absent. Otherwise the return uses the outbound
   * swing's duration, shortened to fit between landing and `back`.
   *
   * Returns root and leg tracks, the entered upper-body joints, plants outside
   * the swings, and events at `start`, `time` and `back` when supplied.
   *
   * @param context The occurrence's context and displayed standing entry.
   * @param props The phases, leading side, travel in metres and instants.
   * @returns The prepared lunge part, or a `base` finding for an entry without two
   *   standing ground plants, `parameter` for nonpositive travel or unordered
   *   instants, or `reach` for an unreachable leg goal.
   */
  export function lunge<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.ILunge<Instant>,
  ): ReturnType<typeof prepareStepLunge<Instant>> {
    return prepareStepLunge(context, props);
  }

  /**
   * Prepares a complete walk or run in the given gait.
   *
   * Use this to declare a gait with its own speed, footfalls and relaxed arm
   * carriage, or use a named running pace for its forefoot stance and flight.
   * Use {@link toward} for a few steps within an otherwise fixed act,
   * or `AutoMovieMotionHumanBase.travel` to place travel on an act's phased
   * clock. Its part lasts as long as the walk it plans.
   *
   * The destination and waypoints are in world metres. With `on`, they are read
   * where that support stands at the action's start and the feet travel with
   * the support. Without it, the walk keeps the level of the ground its entry
   * stands on, a raised floor the performance does not model included. Specify
   * the gait speed as a dimensionless Froude number and the step length and
   * swing lift in hip heights. Specify `armSwing` in [0, 2], `stride` in [0.6,
   * 1.3] and `elbows` in degrees in [0, 30]; the defaults are 1, 1 and 0
   * respectively. The plan's toe-offs, heel strikes and contact windows keep
   * one clock with the displayed posture. Skill and seed vary the free step
   * timing. Set `gait.called` to keep the planned step period unless a cadence
   * track supplies its own phase correction. In a neutral straight gait, that
   * period is the longest step in metres divided by the speed in m/s. For a
   * chosen period, set the gait's `step` to return speed times period divided
   * by the body's hip height. The same plan can be sampled in any order.
   *
   * Speed follows dynamic similarity (Alexander 1984). The stance rockers are
   * those of Perry and Burnfield's _Gait Analysis_, 2nd ed.
   *
   * @example
   *   const result = AutoMovieMotionHumanStep.gait(context, {
   *     gait: { ...gait, swing: 0.7 },
   *   });
   *
   * @param context The occurrence, its entry and the route parameters.
   * @param props The custom gait or named running pace and optional support.
   * @returns The admitted gait or its playable fallback and findings. Its end
   *   can lay out phases from the same foot events and contact windows.
   */
  export function gait(
    context: IAutoMovieMotionHumanActionContext<
      Omit<IAutoMovieMotionHumanWalkParams, "pace">
    >,
    props: IAutoMovieMotionHumanStep.IGait,
  ): IAutoMovieResult<IAutoMovieMotionHumanStep.IGaitPart, IAutoMovieMotionError, IAutoMovieMotionHumanStep.IGaitPart | null> {
    return stepGait(context, props);
  }

  /**
   * Prepare a walking route with a named pace and its complete foot schedule.
   *
   * The gait clock carries the outgoing landing of an airborne run. It also
   * serves stations, cadence, moving supports, manners, timed facing
   * changes and occurrence tempos. The stepped walker serves ordinary
   * walks. Both keep their events and plants on the walk's own clock.
   *
   * @param context The occurrence and its displayed entry.
   * @param props The destination, pace, facing and carriage choices.
   * @returns The phases and base, or the finding with any prepared walking
   *   prefix. A limp share lies in (0, 0.2]. Width and unevenness are nonnegative.
   */
  export function prepareWalk(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanWalkParams,
  ): IAutoMovieResult<IAutoMovieMotionHumanStep.IPreparedWalk, IAutoMovieMotionError, IAutoMovieMotionHumanStep.IPreparedWalk | null> {
    return stepPrepareWalk(context, props);
  }

  /**
   * Prepares a walk that stops a chest-relative gap from a target.
   *
   * Use it to approach a person, a prop or a point. Use {@link gait} when a
   * floor destination is already known or {@link toward} for steps on an
   * existing act's clock. The gap is horizontal world metres or a named
   * interpersonal band, `personal` when absent. A person can be approached from
   * a named side in their own frame. `avoid` names people to pass around in the
   * order given. The default pace is `normal`. Manner and effort vary pace,
   * stride and carriage, and the performer's skill and seed vary free step
   * timing without changing the stop gap.
   *
   * The target is read as perceived when the action starts. `track: true`
   * follows a person composed earlier to where they stop, keeping turns in
   * their path and waiting when needed to arrive 0.42 s after their measured
   * stop. `track: "pace"` matches their speed along the same route before
   * closing the distance as the walker can. Tracking follows Rio, Rhea and
   * Warren (2014). Passing clearance follows Gerin-Lajoie, Richards and
   * McFadyen (2005).
   *
   * @param context The action's occurrence and entering stance.
   * @param props The target, stop, route and walk options.
   * @returns The part and its end in seconds, with its toe-offs, heel strikes,
   *   `lastFootfall`, `arrive`, contact windows and a `depart` event if the
   *   walk waits. A refusal includes the original `at`, `from`, `track` or
   *   `path` finding and any playable prefix. Compose a tracked person before
   *   the performer following them.
   */
  export function approach(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanApproach.IParams,
  ): ReturnType<typeof stepApproach> {
    return stepApproach(context, props);
  }

  /**
   * Walks to a root frame in whole steps between two instants of the act and
   * stands on its arrival, facing the frame's heading.
   *
   * Use it for a few steps inside an act whose base is otherwise in place: to a
   * counter before a reach, back from a door, to the stance {@link stance}
   * chose. For the act's whole base crossing the floor, use
   * `AutoMovieMotionHumanBase.travel`; for fighting footwork, {@link shuffle};
   * for one push's catch, {@link capture}.
   *
   * The target is read once, at `start`; its position is where the root arrives
   * on the floor and its heading (+Z) the facing. The steps are the walk
   * planner's from the act's entry: a normal step of `step.length` of stature,
   * the first and last shortened, each foot rolling over its heel, flat foot
   * and forefoot with its contact fixed on the floor and swinging clear between
   * footprints, the weight on the landing foot before the trailing foot lifts.
   * Result: the walk's root, leg and arm tracks keyed at its footfalls from
   * `start`, holding the arrival stance after the last step, with each foot's
   * plants and the walk's numbered toe-offs and heel strikes, shifted into the
   * window. Skill and seed vary the step timing as the walk does.
   *
   * Source: step length as a share of stature (Grieve and Gear 1966; Murray,
   * Drought and Kory 1964); the stance rockers (Perry and Burnfield, Gait
   * Analysis, 2nd ed.); speed by Froude number (Alexander 1984).
   *
   * @param context The occurrence's context.
   * @param props The phases, the target and the window.
   * @returns The part, a `base` finding on `target` for an unplanted entry, or a
   *   `parameter` finding on `end` with the earliest feasible second.
   */
  export function toward<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IToward<Instant>,
  ): ReturnType<typeof stepToward<Instant>> {
    return stepToward<Instant>(context, props);
  }

  /**
   * Catches a push with capture steps: when the impulse carries the
   * extrapolated centre of mass outside the support, the feet step to where it
   * can be caught; when the base absorbs it, nothing moves.
   *
   * Use it for a shove, a bump in a crowd or a lurch the body recovers from on
   * its feet. For a push the body cannot recover from, a fall law; to keep the
   * centre over the feet without stepping, `AutoMovieMotionHumanBalance`.
   *
   * The impulse (newton-seconds, world) acts at `time` on the entry stance, which
   * must stand on both feet. The engine's balance outcome reads it on the
   * body's own mass, centre and support: the extrapolated centre `x + v /
   * omega` against the support and the capture point, the margin
   * `balance.margin` and a reach of `step.length` capped by the walk's longest
   * step. Each capture step swings one foot from `time` on, one per
   * `step.period`, the foot nearer the first landing first and then
   * alternating, on a minimum-jerk parabola clearing `step.clearance`. The
   * root follows the horizontal change of the ankles' mean. At a landing it
   * lowers only as far as needed for both ankles to stay within knee reach.
   *
   * Result: a root track keyed at the push and each landing, and a leg track
   * for each foot from the push. The leg track holds its plants and keys each
   * swing at its lift, apex and landing. The part reports the events
   * `capture<k>`, the plants and the defaults it reads. Skill and seed change
   * nothing here: the outcome is the push's.
   *
   * Source: the extrapolated centre of mass and the margin of stability (Hof,
   * Gazendam and Sinke 2005); the capture point (Pratt et al. 2006).
   * Landing height uses the planted-leg reach rule of Kovar, Schreiner and
   * Gleicher (2002).
   *
   * @param context The occurrence's context.
   * @param props The phases, the impulse and its instant.
   * @returns The part on success, with no track needed for an absorbed
   *   push. A refusal reports the unsupported entry, impulse, timing or
   *   landing reach and includes any completed capture steps.
   */
  export function capture<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.ICapture<Instant>,
  ): ReturnType<typeof stepCapture<Instant>> {
    return stepCapture<Instant>(context, props);
  }

  /**
   * Chooses the base pose for a set of goals: the first candidate, in the order
   * given, whose stance brings every goal within reach.
   *
   * Use it before a reach whose goals may lie beyond the standing body (a
   * shelf, a far handle, a pair of goals apart). Then walk to the chosen root
   * with {@link toward} when the candidate is `step`. For one goal's reach with
   * a lean, `AutoMovieMotionHumanReach.measure` alone.
   *
   * Each goal is measured from the entry at the act's start
   * (`AutoMovieMotionHumanReach.measure`): a hand, held prop or arm effector on
   * its arm, a foot or knee on its leg. `stay` holds when no goal needs a step
   * (a lean may close it); its root is the entry's. `step` is one adjustment
   * step of at most `step.length`: the root moves along the goals' needed
   * steps, weighted by each, far enough that every goal's needed step is
   * covered along its own direction; its heading is the entry's. Skill and seed
   * change nothing here.
   *
   * Source: base pose selection for reaching (Vahrenkamp, Asfour and Dillmann
   * 2013); step length as a share of stature (Grieve and Gear 1966).
   *
   * @param context The occurrence's context, whose entry is measured.
   * @param props The goals and the candidates in order.
   * @returns The chosen candidate and its world root frame, or the original
   *   goal findings if no candidate is admitted.
   */
  export function stance(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IStanceProps,
  ): ReturnType<typeof stepStance> {
    return stepStance(context, props);
  }

  /**
   * One fighting-stance step that keeps the stance: the foot nearer the
   * direction of travel moves first, and the other follows without crossing
   * (IBA coaching manual pp. 36 to 39: forward, the lead foot then the rear;
   * back, the rear then the lead; sideways, the near foot then the far).
   *
   * Use it for boxing and kickboxing footwork and for a strike's step-in: a
   * half-stance step-in is a `travel` of `step.stanceShare` of the stance's
   * length, and the stepping jab's rear foot is a `drag` follow from
   * mid-delivery to mid-return. For travel to a place in walking steps use
   * {@link toward}.
   *
   * Result: every step moves the stance rigidly: each foot's place turned about
   * the pivot's ball (or the middle of the ankles) by `turn` and moved by
   * `travel`; on a last step that changes `lead`, each foot lands on the
   * mirror, across the facing through the stance's middle, of the other foot's
   * place. Each foot travels on minimum-jerk progress, repeating `count` steps
   * and holding its final plant. A straight swing lifts its sole by
   * `step.clearance` at its apex and travels while clear of the bearing band.
   * A turning swing uses a parabolic ankle rise. A dragged foot slides on the
   * floor, and a pivot foot turns about its ball. A free ankle can pitch about
   * its toe joint, with reciprocal toe extension, to stay within its range.
   * The root follows the nominal ankle midpoint horizontally and fits its
   * height to the prepared ankle paths. Each foot plants between swings.
   * A pivot or held foot bears throughout. The events `step<k>` close each
   * step.
   *
   * An entry foot an interrupted step left in the air moves first and lands at
   * the height the other foot bears at.
   *
   * Refusals: `parameter` on a step that neither travels, turns, changes lead
   * nor lands an airborne foot (axis `travel`); a free foot without a pivot
   * (axis `free`); a pivot with travel or a lead change (axis `pivot`); a first
   * foot that is the pivot (axis `first`); a first foot that does not land
   * after it lifts (axis `to`); a follow that does not end after it starts
   * (axis `follow.to`); a trailing step that lifts before the first foot lands
   * or a drag that starts before the first foot lifts (axis `follow.from`); a
   * count that is not a whole number of at least 1, or steps that outlast the
   * phases (axis `count`).
   *
   * Variation: none of its own; the phases time the windows.
   *
   * Source: IBA coaching manual pp. 36 to 39; minimum-jerk motion (Flash and
   * Hogan 1985); toe clearance (`step.clearance`).
   *
   * @param context The occurrence's context, whose entry stands the feet.
   * @param props The phases, the travel, the first foot, its window and the
   *   follow.
   * @returns The leg and root tracks with their plants and default, or the
   *   findings about the step and its timing.
   */
  export function shuffle<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IShuffle<Instant>,
  ): ReturnType<typeof stepShuffleResult<Instant>> {
    return stepShuffleResult<Instant>(context, props);
  }

  /**
   * How long a flight of stairs takes to climb at the body's stair cadence: the
   * steps the pattern takes and their seconds, and the settle on the last
   * tread.
   *
   * Use it to lay out the phases of an act that climbs with {@link climb}: the
   * climb's phase lasts `duration` and the settle after it `settle`.
   *
   * Result: step over step takes one step per tread and a last step that brings
   * the trailing foot to the last tread; step by step takes two steps per
   * tread. Each step lasts `60 / 90` seconds at the reference hip height, 90
   * steps a minute (Mian, Narici, Minetti and Baltzopoulos 2007, Gait Posture
   * 26:463), scaled by the square root of the hip height (dynamic similarity,
   * Alexander 1984). The settle is `stairs.settle` steps. Skill and seed change
   * nothing here; the phases' manner varies the timing.
   *
   * @param context The occurrence's context, whose body is measured.
   * @param props The tread count and the pattern.
   * @returns The steps, their duration and settle time, or the refused count.
   */
  export function climbing(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IClimbing,
  ): ReturnType<typeof measureStairClimb> {
    return measureStairClimb(context, props);
  }

  /**
   * Climbs a flight of stairs up or down from the act's start, ending with both
   * feet on the last tread.
   *
   * Use it for a staircase, a step up onto a platform or the treads of a moving
   * escalator. Time its phases with {@link climbing}. For a ladder,
   * `AutoMovieMotionHumanBase.hang`; for level ground, {@link toward}.
   *
   * Inputs: the flight lies ahead along the entry heading, its first nosing
   * `start` metres ahead of the toes (`stairs.start` when absent), `count`
   * treads of `riser` and `tread` metres (0.17 and 0.28 when absent, inside the
   * 2010 ADA ranges of 504.2), rising for `up` and falling below the floor for
   * `down`. `pattern` steps one foot per tread (`stepOverStep`, the default) or
   * both feet on each (`stepByStep`), the `lead` foot first. `on` names the
   * prop the treads belong to; `rail` the hand and the bar it takes. Each step
   * takes its share of the time from the start to `end`. The feet hold on the
   * last tread after it.
   *
   * Result: each foot lands with the middle of its sole on the middle of its
   * tread at its standing lateral place; a sole too long for the tread with
   * `stairs.edge` to spare hangs its heel over the nosing going up and its toes
   * going down. A swinging foot takes the shortest path that keeps every sole
   * point above the surface under it and `stairs.clearance` above each edge it
   * passes: going up it lifts beside the riser and follows the nosings, going
   * down it moves forward and lowers once its heel is past the nosing. Each
   * swing takes `stairs.swingShare` of its step. The pelvis moves between
   * stances on minimum-jerk progress over the middle of the feet, as high as
   * both legs reach, and lowers wherever either leg could not reach its foot.
   * The trunk inclines by `stairs.lean` going up and by a walk's inclination
   * going down (McFadyen and Winter 1988, J Biomech 21:733), shared by the
   * lumbopelvic rhythm. The heel rises about the ball as the toes extend. The
   * hanging arms swing clear of the thighs; a rail hand closes on the bar,
   * slides along it while bearing and lets go before the last stance. A flight
   * on a moving prop is carried by it. The part claims the root, the trunk, the
   * legs, the arms and a rail hand over the whole act. Its contacts are each
   * foot's plants (on the floor, the fixed floor frame or the prop `on` names)
   * and the rail grip; its events `toeOff<n>` and `treadContact<n>` per step
   * from 1, and `railContact` and `railRelease` with a rail. Skill and seed
   * vary each step's share of the time to `end` (6 % scatter for a novice, 3 %
   * for an elite, provisional), reported in the part's `variations`; the
   * arrival stays at `end`.
   *
   * Source: tread footprints and clearance (2010 ADA Standards 504.2); the
   * stair cadence (Mian et al. 2007); the trunk's inclination on stairs
   * (McFadyen and Winter 1988).
   *
   * @param context The occurrence's context, whose entry stands before the
   *   flight.
   * @param props The phases, the flight, the pattern, the lead, the prop, the
   *   rail and the arrival instant.
   * @returns The prepared climb or findings with any admitted part.
   *   A `parameter` finding on `count` means the
   *   rounded count is below one, on `riser` above 0.35 of the hip height and
   *   on `tread` below 0.6 of the foot (fix: a flight the body can climb);
   *   `affordance` on `rail.point` when the bar is absent, moves or does not
   *   run along the flight, and `reach` on `rail.point` when the grip misses it
   *   (fix: stage the performer beside a fixed rail).
   */
  export function climb<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IClimb<Instant>,
  ): ReturnType<typeof prepareStairClimb<Instant>> {
    return prepareStairClimb(context, props);
  }

  /**
   * Walk over terrain, or walk, run, backpedal, crouch-walk, shuffle or
   * step-turn on a level floor.
   *
   * Give `face` or a fixed `facing` without a path to turn in place. In an
   * in-place turn toward a world point, the entry root sets its bearing.
   * A corner that changes travel direction by more than 90 degrees settles
   * at its waypoint. Path facing then steps toward the outgoing leg from
   * the stance at that waypoint. Fixed yaw or world-point facing is independent
   * of travel. Backpedal defaults to the entry yaw and a walking pace.
   * A numeric backpedal speed above the body's backward walk limit runs.
   * In walk mode `profile` selects the measured body's gait and `medium`
   * adapts pace, swing clearance and trunk lean to the supplied conditions.
   * A walk from rest to rest can give `ground` while facing the path, or give
   * a fixed yaw and one destination ahead of both the entry and that yaw.
   * Such a walk can `entrain` to a partner's prepared walk and step when it
   * steps, as a pair holding hands does, in as many steps as the partner's.
   * Enter with both soles on the ground. Each footprint fits the terrain's
   * upward normal before placement, and the heel and toe rock about that frame.
   * A shuffle travels to one lateral destination without changing heading or
   * crossing the feet. The nearer foot leads each pair of steps.
   *
   * The stepped gait publishes its toe-offs, heel strikes, and bearing
   * windows. Numbered events continue through each turn and departure.
   * It holds the entry until `start` and the settled pose from `arrive`
   * through the end of the phases. The arms ease from the entered pose
   * during gait initiation. `end` sets the latest allowed arrival.
   * Use {@link prepareLocomote} to get the duration before timing the phases.
   *
   * A moving stepped entry starts at the cut second with at least one ground
   * plant and its first leg in the incoming direction. The command checks
   * that the new gait can preserve the displayed hips, ankles and support.
   * Explicit turns use steps. Facing uses the path, a fixed yaw or a fixed
   * world point. The stepped gait accepts `stop: "rest"` and a level floor.
   *
   * @param context The occurrence's context. Enter standing on both feet
   *   when starting a stepped gait from rest.
   * @param props The mode, route in world metres, and window on the phases.
   * @returns The prepared base part.
   * @throws {Error} `base` for a non-standing stepped
   *   entry or a raised foot at rest; `cut` for a moving entry whose opening,
   *   displayed pose or ground plant the gait cannot carry; `parameter` for
   *   unsupported options, a first leg against the incoming direction, speed
   *   outside the gait's range, an end before settlement, or on `entrain` a
   *   partner walk of another step count or no walking schedule; `affordance` on
   *   `ground` for an unusable or slipping foothold; `reach` on `path`
   *   when an obstacle blocks the stepped route or `lead` when that foot would
   *   cross the foot it stands on.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the supported terrain routes, fixed yaw, entry plants and rocker frame.
   * @evidence contracts/development/implementation.md#principled-implementation Dispatches the supported terrain walks to the native footprint fitter with the chosen heading and preserves their fitted support frames.
   * @evidence contracts/development/implementation.md#efficient-algorithms Prepares the route and footprint fits once and samples prepared tracks during playback. The stance's exact toe-off position and velocity are carried into the prepared swing curve.
   */
  export function locomote<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.ILocomote<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
    return stepLocomote<Instant>(context, props);
  }

  /**
   * Slide both soles on a single inclined plane.
   *
   * The default starts at rest with both soles already fitted to the plane.
   * With `entry: "sliding"`, start at the preceding placed action's end on
   * the same fixed plane with both soles bearing and sharing the body's
   * tangential velocity. The two clocks must each cover the pose-rate reader's
   * two milliseconds. The stance translates as a unit under the Engine's
   * Coulomb slide and both soles bear for the full action. A straight uphill
   * slide slows to zero and turns downhill if the clock reaches that instant.
   * A transverse continuation keeps the Engine's prepared position path on
   * the plane and bounds the rate error over every interval. The displayed
   * exit carries its resulting velocity to the next action.
   * The coefficient must stay below the grade. The command emits `slip` from
   * rest and `slipTurn` at the uphill slide's zero-rate instant.
   *
   * @param context The occurrence's displayed entry.
   * @param props The inclined plane, common friction, and slip clock.
   * @returns The translated stance and bearing windows, or the findings
   *   about entry, clock, plane, friction or translation accuracy.
   */
  export function slip<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.ISlip<Instant>,
  ): ReturnType<typeof stepSlip<Instant>> {
    return stepSlip<Instant>(context, props);
  }

  /**
   * Prepare a foot schedule and its end before laying out the action's clock.
   * Each placement reuses that route and foot schedule.
   *
   * @param context The occurrence's context.
   * @param props The locomotion's route and parameters, as in {@link locomote}.
   * @returns The schedule's end in local seconds and its placement command, or
   *   the finding with any usable prefix of the schedule.
   */
  export function prepareLocomote(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IMeasureLocomote,
  ): IAutoMovieResult<IAutoMovieMotionHumanStep.IPreparedLocomotion, IAutoMovieMotionError, IAutoMovieMotionHumanStep.IPreparedLocomotion | null> {
    return stepPrepareLocomote(context, props);
  }

  /**
   * Read a locomotion's seconds and footfalls for this body.
   *
   * Use it for standalone inspection of the route's footfalls. Use
   * {@link prepareLocomote} when that route also supplies the prepared
   * locomotion. The inputs are `locomote`'s own.
   *
   * Modeled on towr `d6c6787`, `parameters.h`: phase durations.
   *
   * @param context The occurrence's context.
   * @param props The route and gait options, as in {@link locomote}.
   * @returns The schedule's duration and landing points, or the same refusal
   *   the preparation gives for those inputs.
   */
  export function measureLocomote(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IMeasureLocomote,
  ): IAutoMovieMotionHumanStep.ILocomoteMeasure {
    return stepMeasureLocomote(context, props);
  }

  /**
   * Step onto a moving support, off one, or from one to another.
   *
   * Use it to board a boat, a cart, a train or a moving walkway. Both supports may
   * move. To stay on a carrier afterwards use `AutoMovieMotionHumanBase.ride`; for
   * steps on fixed ground use `locomote`.
   *
   * The leading foot lands on its frame at `time` with that frame's velocity, the
   * weight moves over it, and the trailing foot lands at `end`. Each foot then
   * stays planted in its support's frame. The departing feet and root take
   * their source-frame offsets at the supplied entry second.
   *
   * Give the landing sole points on a world frame or a prop root or site,
   * optionally with local offsets. The trailing foot lifts halfway between
   * the two landings. The leading destination carries the root after boarding.
   * The part publishes `lead` and `boarded`, the foot plants and any rail grips.
   *
   * Modeled on JoltPhysics `7f019b7`, `CharacterSpaceShipTest.cpp` and
   * `CharacterPlanetTest.cpp`: inheritance of a support point's velocity.
   *
   * @param context The occurrence's context.
   * @param props The phases, landings, leading foot, instants and grips.
   * @returns The prepared boarding part or the original timing, entry,
   *   landing or grip findings. A failed independent grip retains the
   *   admitted foot transfer and any admitted grips.
   */
  export function board<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IBoard<Instant>,
  ): ReturnType<typeof prepareStepBoard<Instant>> {
    return prepareStepBoard(context, props);
  }

  /**
   * Cross between two level, rigid dock rectangles in two short steps.
   *
   * Enter with both soles on `from`. Each swing adds a 65 mm lift at its
   * deck-local midpoint. The first sole plants on `to` while the trailing
   * sole stays on `from`. At trailing contact the root takes its destination
   * offset from the same displayed pose and follows `to` through settlement.
   *
   * @param context The displayed entry and the prop readers on the film clock.
   * @param props The named surfaces, docking mode, landing, lead side, duration and cues.
   * @returns The fixed action clock and base with both live carrier inputs,
   *   or `base` findings on `from`, `to`, or `landing`
   *   for ineligible geometry, dock alignment, entry plants, or landing reach;
   *   on `seconds` outside 1.2 to 3 seconds, or on `docking` for an unsupported
   *   mode. `parameter` for a cue name rejected by `Phases.sequence`.
   */
  export function dock<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanStep.IDock<Instant>,
  ): ReturnType<typeof prepareStepDock<Instant>> {
    return prepareStepDock(context, props);
  }
}
