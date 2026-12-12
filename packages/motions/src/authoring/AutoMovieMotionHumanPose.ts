import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGetUp,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { fitAuthoredHumanPose } from "../internal/body-fit/fitAuthoredHumanPose";
import { humanPostureHeading } from "../internal/body-kinematics/humanPostureHeading";
import { GET_UP_POSES } from "../internal/floor-support/recovery/GET_UP_POSES";
import { LIE_DOWN_POSES } from "../internal/floor-support/recovery/LIE_DOWN_POSES";
import {
  readLyingOrientation,
} from "../internal/floor-support/recovery/readLyingOrientation";
import {
  writeLyingOrientation,
} from "../internal/floor-support/recovery/writeLyingOrientation";
import { poseAdd } from "../internal/pose/poseAdd";
import { poseAngles } from "../internal/pose/poseAngles";
import { poseExercise } from "../internal/pose/poseExercise";
import { poseKeysResult } from "../internal/pose/poseKeys";
import { posePrepareCarry } from "../internal/pose/posePrepareCarry";
import { posePrepareHips } from "../internal/pose/posePrepareHips";
import { posePrepareLower } from "../internal/pose/posePrepareLower";
import { posePrepareResolve } from "../internal/pose/posePrepareResolve";
import { posePrepareRest } from "../internal/pose/posePrepareRest";
import { poseRoot } from "../internal/pose/poseRoot";
import { poseTrajectory } from "../internal/pose/poseTrajectory";

/**
 * Poses the whole body: key postures on the act's clock, angles added over
 * the posture before them, the root's keyed rigid placement off the feet, and
 * a lying body's attitude.
 *
 * These commands move the body. A base (`AutoMovieMotionHumanBase`) holds
 * what carries it. Keyed channels pass through their values at the named
 * instants with a continuous rate. A key marked `stop` has zero tangent.
 *
 * Use it when no mechanism owner states the movement: a stage pose, a startle,
 * a body tipping off its feet. Prefer the owner that names the mechanism, since
 * it keeps contacts and ranges for you: a planted lean is
 * `AutoMovieMotionHumanTrunk.lean`'s, a head roll
 * `AutoMovieMotionHumanLook.tilt`'s, a moving hand or foot
 * `AutoMovieMotionHumanReach`'s or `AutoMovieMotionHumanFoot`'s, and a
 * ballistic arc `AutoMovieMotionHumanFlight.ballistic`'s. A key is exactly
 * what the law states; skill and seed reach the owner only through an added
 * angle the law gives as a skill range (`add`).
 *
 * The example adds a startle's 20 degree neck flexion over a walk: the angle
 * rises from `start`, holds, and is gone by `end`, leaving the walk as it was.
 *
 * @example
 *   const startle = AutoMovieMotionHumanPose.add(context, {
 *     phases,
 *     start: "start",
 *     end: "end",
 *     angles: { neck: [20, 0, 0] },
 *   });
 */
export namespace AutoMovieMotionHumanPose {
  /**
   * Resolve a posture into the pose it shows: the root placed and turned, every
   * set joint clamped to the rig's range of motion, then each limb goal fitted
   * by the closed-form two-bone fit on its bend hint, legs before arms, and
   * each digit goal from the hand its arm placed.
   *
   * Use it to read a posture's bones in a law's own geometry, such as where a
   * key posture puts the hips or a hand before the law keys the next one. A
   * performance's displayed pose is read from the performance instead. Inputs:
   * `posture`, the posture; `base`, a pose whose joints stand for the bones the
   * posture neither sets nor solves, such as the entry pose, clinical zero when
   * absent (its root is ignored). Result: every rig bone's joint and the root,
   * a fresh pose. A limb goal out of reach is fitted as near as the limb
   * reaches, so read the result back where the reach matters. No refusal;
   * skill and seed change nothing here.
   *
   * Modeled on ozz-animation `LocalToModelJob` after Godot `TwoBoneIK3D` per limb.
   *
   * @param context The action's context.
   * @param base The pose for unset bones; clinical zero when absent.
   * @returns The reader of a posture: the pose.
   */
  export function prepareResolve(
    context: IAutoMovieMotionHumanActionContext,
    base?: IAutoMoviePose,
  ): (posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose {
    return posePrepareResolve(context, base);
  }

  /**
   * A posture's root rotation: its heading (`yaw`) about world +Y, then its
   * `pitch` about the turned left axis and its `roll` about the turned forward
   * axis, degrees.
   *
   * Use it to turn a law's local geometry with the body, such as an offset
   * that rides the root. Read the angles back from a rotation with `angles`.
   * No refusal; skill and seed change nothing here.
   *
   * Modeled on Unity `Quaternion.Euler` (yaw, then pitch, then roll).
   *
   * @param posture The posture's heading, pitch and roll, degrees.
   * @returns The root's world rotation.
   */
  export function heading(
    posture: Pick<IAutoMovieMotionHumanPosture, "yaw" | "pitch" | "roll">,
  ): IAutoMovieQuaternion {
    return humanPostureHeading(posture);
  }

  /**
   * A root rotation's heading, pitch and roll, degrees, as `heading` composes
   * them.
   *
   * Modeled on Unity `Quaternion.eulerAngles`.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param rotation The root's world rotation.
   * @returns Its `yaw`, `pitch` and `roll`, degrees.
   */
  export function angles(
    rotation: IAutoMovieQuaternion,
  ): Pick<IAutoMovieMotionHumanPosture, "yaw" | "pitch" | "roll"> {
    return poseAngles(rotation);
  }

  /**
   * Lower a posture's root straight down until every planted leg reaches its
   * goal with its knee bent at least a least flexion: a standing body bends
   * its knees rather than lift a planted foot, the root adjustment of
   * footskate cleanup (Kovar, Schreiner and Gleicher 2002).
   *
   * Use it on a key posture whose root a law places by its own geometry, so a
   * planted foot stays planted; `Base` and `Step` lower their own roots. The
   * hips are read from the posture's root, heading and pelvis, so a turned or
   * listed pelvis counts. A leg whose goal lies horizontally beyond its reach
   * cannot be helped by lowering and is left as it is; check the result's legs
   * where that matters. Inputs: `knee`, the least knee flexion, degrees, 5°
   * when absent (the knee's greatest extension in stance, Perry and Burnfield
   * 2010, ch. 7, provisional). No refusal; skill and seed change nothing here.
   *
   * Modeled on Final IK `GrounderFBBIK`'s pelvis lowering over planted feet.
   *
   * @param context The action's context.
   * @param knee The least knee flexion, degrees; 5 when absent.
   * @returns The reader of a posture, whose legs with `planted` goals are kept
   *   reachable: the posture, its root lowered where needed, a fresh posture or
   *   the same one when nothing lowers.
   */
  export function prepareLower(
    context: IAutoMovieMotionHumanActionContext,
    knee?: number,
  ): (posture: IAutoMovieMotionHumanPosture) => IAutoMovieMotionHumanPosture {
    return posePrepareLower(context, knee);
  }

  /**
   * Carry a posture rigidly with a frame that moved: its root and every limb
   * goal not attached to a bone go where the frame's motion takes them, and
   * its heading turns with the frame.
   *
   * Use it for a body a moving thing carries as it stands, such as a rider on
   * a car or a person on another's back, keyed once in the carrier's frame. A
   * goal attached to a bone rides that bone already and is kept. No refusal;
   * skill and seed change nothing here.
   *
   * Modeled on three.js `Object3D.attach`, the posture riding its carrier's frame.
   *
   * @param posture The posture when the frame was at `origin`.
   * @param origin The carrying frame then, world metres.
   * @returns The reader of the carrying frame at the instant read, world
   *   metres: the carried posture, a fresh posture.
   */
  export function prepareCarry(
    posture: IAutoMovieMotionHumanPosture,
    origin: IAutoMovieRigidTransform,
  ): (now: IAutoMovieRigidTransform) => IAutoMovieMotionHumanPosture {
    return posePrepareCarry(posture, origin);
  }

  /**
   * Where a posture puts the two hip joints: they follow from its root, its
   * heading and its pelvis joint alone, so no other joint is posed.
   *
   * Use it to measure a leg's reach from a key posture, such as whether a
   * foothold lies within a leg's length of the hip. No refusal; skill and seed
   * change nothing here.
   *
   * Modeled on ozz-animation `LocalToModelJob` limited to the root and the hips.
   *
   * @param context The action's context.
   * @returns The reader of a posture: each hip joint, world metres.
   */
  export function prepareHips(
    context: IAutoMovieMotionHumanActionContext,
  ): (
    posture: IAutoMovieMotionHumanPosture,
  ) => Record<AutoMovieHumanSide, IAutoMovieVector3> {
    return posePrepareHips(context);
  }

  /**
   * The rising key postures' joint angles, clinical degrees by bone, each a
   * stage `AutoMovieMotionHumanBase.getUp` passes through: `sit`, `squat`,
   * `prone`, `quadruped`, `halfKneel` (right knee leading; mirror it for the
   * left) and `stood` (provisional angles).
   *
   * Use them as a law's key postures for an act that passes through rising,
   * with `keys`; to get a body up from the floor, compose `Base.getUp`.
   */
  export const RISING: Readonly<
    Record<IAutoMovieMotionHumanGetUp.Stage, IAutoMovieMotionHumanJoints.Angles>
  > = {
    get sit(): IAutoMovieMotionHumanJoints.Angles {
      return GET_UP_POSES.sit.joints;
    },
    get squat(): IAutoMovieMotionHumanJoints.Angles {
      return GET_UP_POSES.squat.joints;
    },
    get prone(): IAutoMovieMotionHumanJoints.Angles {
      return GET_UP_POSES.prone.joints;
    },
    get quadruped(): IAutoMovieMotionHumanJoints.Angles {
      return GET_UP_POSES.quadruped.joints;
    },
    get halfKneel(): IAutoMovieMotionHumanJoints.Angles {
      return GET_UP_POSES.halfKneel.joints;
    },
    get stood(): IAutoMovieMotionHumanJoints.Angles {
      return GET_UP_POSES.stood.joints;
    },
  };

  /**
   * Fit a value a law computes at seconds as a prepared trajectory, so later reads
   * are a closed form instead of a recomputation.
   *
   * Knots are placed adaptively where the trajectory misses the value by more than
   * `tolerance` (AutoKnots, Vitenti et al. 2024), down to a finest spacing of
   * `step` seconds. A `mark` is a knot the trajectory passes without stopping; a
   * `break` splits the trajectory, at rest on both sides. Outside `[start, end]` the
   * trajectory holds its end values. No refusal.
   *
   * @param props The window, the value, its tolerance and its knots.
   * @returns The value at a second, one number per component.
   */
  export function trajectory(
    props: IAutoMovieMotionHumanPose.ITrajectory,
  ): (t: number) => number[] {
    return poseTrajectory(props);
  }

  /**
   * The lying key postures' joint angles: on the back (`supine`), on the front
   * (`prone`) and on either side (`lateralLeft`, `lateralRight`), clinical
   * degrees by bone, the postures `AutoMovieMotionHumanBase.lieDown` lays a
   * body in (provisional angles).
   *
   * Use them as a law's key postures for an act that passes through lying, a
   * log roll, a turn over or a throw that lands a body, with `hold` or `lying`;
   * for laying a body down from its entry, compose `Base.lieDown` itself. Skill
   * and seed change nothing here.
   */
  export const LYING: Readonly<
    Record<
      "supine" | "prone" | "lateralLeft" | "lateralRight",
      IAutoMovieMotionHumanJoints.Angles
    >
  > = {
    get supine(): IAutoMovieMotionHumanJoints.Angles {
      return LIE_DOWN_POSES.supine.joints;
    },
    get prone(): IAutoMovieMotionHumanJoints.Angles {
      return LIE_DOWN_POSES.prone.joints;
    },
    get lateralLeft(): IAutoMovieMotionHumanJoints.Angles {
      return LIE_DOWN_POSES.lateralLeft.joints;
    },
    get lateralRight(): IAutoMovieMotionHumanJoints.Angles {
      return LIE_DOWN_POSES.lateralRight.joints;
    },
  };

  /**
   * Holds whole-body key postures at instants of the act and moves between
   * them.
   *
   * The root's position, the heading and tips (yaw, pitch, roll) and every
   * joint any key names pass through their values at the named instants.
   * The first and last keys and any key marked `stop` have zero tangent.
   * A joint a key leaves out is zero there. Keys that state a `lying` attitude move its
   * heading (the short way) and its turn (as far as the keys say) instead:
   * the rotation is keyed at each key's {@link lying} attitude and at even
   * seconds between keys where the heading or the turn would move more than a
   * quarter turn, so a log roll's half turns roll the way the keys say. The path never leaves a joint's range: each joint axis's extrema
   * on every segment are found at preparation (bracketed on a grid and refined
   * by Brent's method), and a path that passes the range is refused, never
   * clamped. A limb goal stands still: each limb either holds the same goal in
   * every key or none, since a moving goal is `AutoMovieMotionHumanReach`'s or
   * `AutoMovieMotionHumanFoot`'s.
   *
   * Use it for a held stage pose, a sequence of shapes the law states outright,
   * or a whole-body movement through named attitudes; for angles over whatever
   * the body already does use `add`, and to move the body off its feet with
   * the joints untouched use `root`. Root positions are metres and angles
   * degrees, in the world, as a posture holds them.
   *
   * With `support`, the posture is lifted or lowered along +Y so its
   * lowest collider lies at the support frame's height to film precision,
   * so a body rolling or lying down touches its floor or bed with whatever
   * part is lowest. With `pivot`, the keys' root X and Z are the named bone's
   * horizontal place, and each key's root moves so the bone stands on that
   * path, as a body rolling about its long axis keeps its pelvis over one spot
   * or carries it along the floor. Preparation evaluates the body's colliders
   * and bones at the posed keys and adds knots where the root path exceeds
   * the film's position resolution.
   *
   * The part is one replacing joint track per keyed bone whose channel is in
   * `channels` (every channel when absent), and one root track, the place and
   * the whole-body rotation, when `channels` holds `root`; each runs from the
   * first key's instant to the last's. The keys' whole-body rotation turns the
   * root track, each limb goal is one limb track that keeps it at every sample,
   * in its bone's frame when it is attached to one, and each digit goal is its
   * bones' joint tracks. It reports no defaults and emits no events.
   *
   * @param context The occurrence's context.
   * @param props The phases, the keys, the channels, the support and the
   *   pivot.
   * @returns The fitted part or a `parameter` finding on `keys` for fewer
   *   than two keys (fix: give at least two keys at rising instants); on
   *   `keys[i].time` for an instant not after the one before (fix: order the
   *   keys by their instants); on `keys[i].lying` for a key that states a
   *   lying attitude when the first does not, or the reverse (fix: give it in
   *   every key or in none); on `keys[i].posture.limbs` (or `.rotation`,
   *   `.digits`) for a limb goal, whole-body rotation or digit goal that
   *   differs from the first key's (fix: hold the same goals in every key and
   *   move a limb with `AutoMovieMotionHumanReach` or
   *   `AutoMovieMotionHumanFoot`); on `keys[i].posture` for the key nearest a
   *   second where a joint axis's path passes its range, with the overshoot in
   *   degrees and the range as feasible (fix: keep the keys' angles farther
   *   from the range's end, space the keys farther apart, or stop at the key
   *   with a second key of the same posture).
   *   A missing support entity or site returns the original frame finding.
   */
  export function keys<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPose.IKeys<Instant>,
  ): ReturnType<typeof poseKeysResult<Instant>> {
    return poseKeysResult(context, props);
  }

  /** Fit the supplied postures or return the first invalid key or interval. */
  export function keysResult<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPose.IKeys<Instant>,
  ): ReturnType<typeof poseKeysResult<Instant>> {
    return poseKeysResult(context, props);
  }

  /**
   * Prepare exercise postures, bearing windows and an existing one-hand grip.
   *
   * Without support, key the body over its entry root using clinical degrees
   * and a vertical lift scaled by stature. Omitted joints retain their entry
   * angles. With support, the postures guide Base's fit at keys and contact
   * boundaries. The fitted joint curves can drift from a station between keys.
   * Supply supported exercise parts as the action's base.
   *
   * A load follows the hand throughout the action. Its fingers keep their
   * entry grip, including at posture keys that author those digits.
   *
   * @see AutoMovieMotionHumanBase.support
   * @see AutoMovieMotionHumanCustody.carry
   * @param context The performer, displayed entry and staged prop readers.
   * @param props Keys and optional supports and load, on one action clock.
   * @returns Prepared tracks, contact windows and the retained hold.
   * @throws {Error} `parameter` for invalid key timing,
   *   a free curve outside its joint range or an invalid support window.
   *   `reach` or `base` for an infeasible support fit. `affordance` when the
   *   hand does not hold the load at entry. `participant` for a missing hand.
   */
  export function exercise<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPose.IExercise<Instant>,
  ): ReturnType<typeof poseExercise<Instant>> {
    return poseExercise<Instant>(context, props);
  }

  /**
   * The whole-body attitude of a lying body at a heading and a turn about its
   * own long axis.
   *
   * The supine body is turned a quarter turn back from standing about its
   * left-right axis and yawed to the heading; the turn then rolls it about
   * the root's +Y, its long axis: `Ry(yaw) Rx(-90) Ry(turn)`. Use it to key a
   * lying body's attitude in `keys`, as a turn over or a log roll does; read
   * a lying posture's own attitude with {@link lain}. Angles are degrees.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param props The heading and the turn.
   * @returns The posture's yaw, pitch and roll.
   */
  export function lying(
    props: IAutoMovieMotionHumanPose.ILying,
  ): Pick<IAutoMovieMotionHumanPosture, "yaw" | "pitch" | "roll"> {
    return writeLyingOrientation(props);
  }

  /**
   * The heading and the turn a lying posture shows: the inverse of
   * {@link lying}, the turn in (-180, 180].
   *
   * The heading is read from where the head points, the turn from where the
   * chest faces about that long axis. Angles are degrees.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param posture The lying posture's attitude.
   * @returns Its heading and turn.
   */
  export function lain(
    posture: Pick<IAutoMovieMotionHumanPosture, "yaw" | "pitch" | "roll">,
  ): IAutoMovieMotionHumanPose.ILying {
    return readLyingOrientation(posture);
  }

  /**
   * The root height at which a posture rests on a level support: its lowest
   * collider touching the support frame's height, its limb goals set aside
   * so only its joint angles and attitude decide what touches.
   *
   * Use it to place a body that ends on the floor by another owner's path (a
   * thrown body landing on its back, a slide down a wall into a sit), where
   * `keys` with a `support` cannot rest it because another part drives the
   * root. The posture's own root height is ignored; its X and Z place it on
   * the support, which is read there at the action's start. Metres, world.
   * Skill and seed change nothing here.
   *
   * @example
   *   const height = AutoMovieMotionHumanPose.prepareRest(context, {
   *     support: { type: "surface", under: supine.root },
   *   });
   *   if (!height.success) return height;
   *   const y = height.value(supine);
   *
   * @param context The occurrence's context.
   * @param props The support.
   * @returns The reader of the root's world height, or the support frame's
   *   finding without a reader for an unknown entity or site.
   */
  export function prepareRest(
    context: IAutoMovieMotionHumanActionContext,
    props: Omit<IAutoMovieMotionHumanPose.IRest, "posture">,
  ): ReturnType<typeof posePrepareRest> {
    return posePrepareRest(context, props);
  }

  /**
   * Adds clinical angles over the posture before them through a window: a
   * startle's neck flexion, a fist's curl, a stage's angles over a fall.
   *
   * Each bone's `[flexion, abduction, twist]` is added to what the posture
   * before it holds, a bone it holds none for read as zero. The part is one
   * additive joint track per bone over the window, weighed by the phases'
   * influence (`IAutoMovieMotionHumanPhases.influence`): its ramps are
   * minimum-jerk (Flash and Hogan 1985), so the angles leave and return to the
   * posture before it. It claims no channel, reports no defaults and emits no
   * events.
   *
   * Use it to flavour an action another owner drives: a flinch over a walk, a
   * curled hand over a reach. For a whole pose stated outright use `keys`; for
   * a head roll use `AutoMovieMotionHumanLook.tilt`. Angles are degrees in
   * each bone's clinical axes; the evaluator clamps the sum into the joint's
   * range, so keep the added angles within what the posture beneath leaves,
   * or the joint stops at its end. An angle
   * given as a skill range is read once, at the performer's skill with their
   * style and the instance's scatter (`AutoMovieMotionHumanVariation.quantity`),
   * and reported in the part's `variations`; every other angle is as given.
   *
   * @param context The occurrence's context, whose performer reads a ranged
   *   angle.
   * @param props The phases, the window and the angles.
   * @returns The part, or a parameter finding on
   *   `end` when it does not follow `start`, on
   *   `rise` or `fall` when the ramps exceed the window, on `peak` outside 0
   *   to 1 (fix: close the window after it opens, with ramps that fit and a
   *   peak from 0 to 1).
   */
  export function add<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPose.IAdd<Instant>,
  ): ReturnType<typeof poseAdd<Instant>> {
    return poseAdd<Instant>(context, props);
  }

  /**
   * Places the root rigidly along keys, keeping no plant: a body falling,
   * tipping or carried off its feet.
   *
   * Each key is the rig origin's position and the whole body's attitude, in
   * the root's placement as the act was entered (`frame: "entry"`, the
   * default) or in the world. The position and the attitude's heading and tips
   * (yaw, pitch, roll, each the short way round, so attitudes stay within one
   * chart: pitch within a quarter turn) move through the keys at their
   * instants on prepared key curves (`AutoMovieEngineMotionKeyCurve`): at rest
   * at the first and the last key unless a key declares a `velocity`, through
   * the others on their neighbours' slopes, every segment monotone. A key's
   * `velocity` (metres per second in the keys' frame, with `after` where a
   * push changes it) is the root path's tangent there: a push that leaves a
   * body coasting at constant speed, a brake to rest. The joints and limb
   * goals stay as the posture before it holds them.
   *
   * Use it for a fall, a tip, a lift or a carry, where nothing plants the
   * feet; a body travelling on its feet is `AutoMovieMotionHumanStep`'s, and a
   * free flight under gravity `AutoMovieMotionHumanFlight.ballistic`'s.
   * Positions are metres. Skill and seed change nothing here.
   *
   * The part is one root track, the place and the whole-body rotation, from
   * the first key's instant to the last's; the rotation turns the short way
   * between keys (`AutoMovieEngineMotionKeyCurve.prepareRotation`). It reports
   * no defaults and emits no events.
   *
   * @param context The occurrence's context; its entry posture is the `entry`
   *   frame.
   * @param props The phases, the keys and the frame.
   * @returns The fitted part or a `parameter` finding on `keys` for fewer
   *   than two keys (fix: give at least two keys at rising instants); on
   *   `keys[i].time` for an instant not after the one before (fix: order the
   *   keys by their instants); on `keys[i].velocity` for a velocity that
   *   would turn the path back between that key and a neighbour, with the
   *   rates the segment admits in the world (fix: declare a velocity in that
   *   range, or add a key where the motion turns).
   */
  export function root<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPose.IRoot<Instant>,
  ): ReturnType<typeof poseRoot<Instant>> {
    return poseRoot<Instant>(context, props);
  }

  /**
   * Fits one static whole-body posture to its supports and its measured
   * relations: every hold exactly on its target, every included angle at a
   * value drawn from its measured range, and the centre of mass a drawn
   * distance behind a frame, solved together over the whole body within its
   * joint ranges.
   *
   * Use it to find a set stance a law then moves into: a sprinter's set on
   * the blocks, a four-point stance, a brace against a wall. It returns a
   * posture and moves nothing; give it to `AutoMovieMotionHumanBase.hang` as a
   * stance's `prefer` (whose holds are the same, so the hang lands on it
   * exactly) or key it with `keys`. For a reach that only has to be within
   * range use `AutoMovieMotionHumanReach.measure`; for a body hanging on
   * holds without measured angles, `Base.hang` alone.
   *
   * Inputs:
   *
   * - `holds`: at least one hand, foot or knee on a target frame whose origin
   *   is the contact point and whose +Y is the surface's outward normal, read
   *   at the act's start. A foot lays its sole socket (`point`, the sole's
   *   middle when absent) on the origin with the foot turned to the frame; a
   *   hand lays its surface (`surface`, the palm when absent) on the origin
   *   facing into the frame; a knee sets its joint on the origin. `slide`
   *   frees the frame's axes the contact may move along.
   * - `angles`: included angles between landmarks (a bone's origin, or the
   *   mean of several), each a measured range in degrees drawn for this
   *   performer and occurrence (`AutoMovieMotionHumanVariation.quantity`).
   * - `centre`: the centre of mass `behind` metres behind `of`'s origin along
   *   its -Z on the floor, drawn the same way.
   * - `seed`: the posture the solve starts from, near the one wanted; the
   *   entry posture when absent. `hands`: each hand's shape during the fit.
   *
   * Result: the fitted posture (root, attitude and joints; its limb goals
   * cleared, since the joints carry the holds) and the draws it used, for the
   * part's `variations`. The fit is solved at the ranges' nominal values
   * first, so a refusal never depends on the seed; when the drawn values
   * cannot all be met together, the nominal fit is returned with its values.
   *
   * Refusals, judged at the nominal values:
   *
   * - `parameter` (axis `holds`) for no hold; give at least one;
   * - `reach` (axis `holds[i]`) for the hold missed most when no posture meets
   *   every row; bring the holds within the body's reach of one another;
   * - `parameter` (axis `angles[i].degrees`) for the angle missed most, and
   *   (axis `centre.behind`) for the centre, when the holds are met but they
   *   are not; widen the measured ranges or move the holds.
   *
   * Variation: each angle and the centre distance are drawn per performer and
   * occurrence, so two sprinters set at slightly different knees.
   *
   * Source: the static multi-contact posture problem solved by sequential
   * convex programming within the joint ranges (Bouyarmane and Kheddar 2010;
   * Wright and Tenny 2004).
   *
   * @example
   *   const set = AutoMovieMotionHumanPose.fit(context, {
   *     holds: [
   *       { effector: { type: "foot", side: "left", point: "ball" }, target: frontPlate },
   *       { effector: { type: "hand", side: "left", surface: "indexPad" }, target: line },
   *     ],
   *     angles: [{ at: [[{ bone: "leftUpperLeg" }], [{ bone: "leftLowerLeg" }], [{ bone: "leftFoot" }]], degrees: frontKnee }],
   *   });
   *   const posture = set.success ? set.value.posture : context.entry.posture;
   *
   * @param context The occurrence's context; its body is fitted and its entry
   *   seeds the solve.
   * @param props The holds, the angles, the centre, the seed and the hands.
   * @returns The fitted posture and its draws, or findings on the requested fit.
   */
  export function fit(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPose.IFit,
  ): ReturnType<typeof fitAuthoredHumanPose> {
    return fitAuthoredHumanPose(context, props);
  }
}
