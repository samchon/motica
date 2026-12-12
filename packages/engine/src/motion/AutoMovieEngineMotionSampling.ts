import {
  AutoMovieHumanoidBone,
  IAutoMovieMotion,
  IAutoMoviePose,
  IAutoMovieTransform,
  type AutoMovieEasing,
  type AutoMovieMotionLoop,
  type AutoMovieMotionSampleSide,
  type IAutoMovieConstraintError,
  type IAutoMovieInertializeOffset,
  type IAutoMovieMinimumJerk,
  type IAutoMovieMotionFrameSample,
  type IAutoMovieMotionInterval,
  type IAutoMovieMotionSample,
  type IAutoMovieMotionTimePlacement,
  type IAutoMoviePoseJointCodec,
  type IAutoMoviePoseLayer,
  type IAutoMoviePoseRig,
  type IAutoMoviePoseState,
  type IAutoMovieQuaternion,
  type IAutoMovieRandom,
  type IAutoMovieResult,
  type IAutoMovieRigidTransform,
  type IAutoMovieVector3,
} from "@automovie/interface";

import {
  carriedAccelerationPeak as carriedAccelerationPeakImplementation,
  carriedRatePeak as carriedRatePeakImplementation,
  composeTimePlacement as composeTimePlacementImplementation,
  prepareBlendPoses as prepareBlendPosesImplementation,
  prepareCarriedAcceleration as prepareCarriedAccelerationImplementation,
  prepareCarriedRate as prepareCarriedRateImplementation,
  prepareContains as prepareContainsImplementation,
  prepareCubicBezierEasing as prepareCubicBezierEasingImplementation,
  prepareDeadBlend as prepareDeadBlendImplementation,
  prepareDeadTransform as prepareDeadTransformImplementation,
  prepareEase as prepareEaseImplementation,
  prepareInertialRotation as prepareInertialRotationImplementation,
  prepareInertialTransform as prepareInertialTransformImplementation,
  prepareInertializeOffset as prepareInertializeOffsetImplementation,
  prepareInertializePose as prepareInertializePoseImplementation,
  prepareMergePoses as prepareMergePosesImplementation,
  prepareMinimumJerk as prepareMinimumJerkImplementation,
  prepareMinimumJerkRemainder as prepareMinimumJerkRemainderImplementation,
  prepareMinimumJerkTime as prepareMinimumJerkTimeImplementation,
  preparePlaybackTime as preparePlaybackTimeImplementation,
  prepareSampleJointAngle as prepareSampleJointAngleImplementation,
  prepareSampleMotion as prepareSampleMotionImplementation,
  prepareSamplePose as prepareSamplePoseImplementation,
  prepareSamplePoseVelocity as prepareSamplePoseVelocityImplementation,
  prepareSampleRoot as prepareSampleRootImplementation,
  prepareSmoothMinimum as prepareSmoothMinimumImplementation,
  prepareWindowSampleTimes as prepareWindowSampleTimesImplementation,
  samplePoseVelocityRotationVector as samplePoseVelocityRotationVectorImplementation,
  samplePoseVelocityTolerance as samplePoseVelocityToleranceImplementation,
} from "../internal/keyframes/motionSampling";
import { prepareQuietMotionNoise as prepareQuietMotionNoiseImplementation } from "../internal/keyframes/prepareQuietMotionNoise";
import {
  prepareSeededSmoothNoise as prepareSeededSmoothNoiseImplementation,
} from "../internal/keyframes/prepareSeededSmoothNoise";

/** Public operations for Auto Movie Engine Motion Sampling. */
export namespace AutoMovieEngineMotionSampling {
  /** Bind exact half-open membership on one clock. */
  export function prepareContains(
    interval: IAutoMovieMotionInterval,
  ): (t: number) => boolean {
    return prepareContainsImplementation(interval);
  }

  /** Compose placements from source to middle to parent. */
  export function composeTimePlacement(
    outer: IAutoMovieMotionTimePlacement,
    inner: IAutoMovieMotionTimePlacement,
  ): IAutoMovieMotionTimePlacement {
    return composeTimePlacementImplementation(outer, inner);
  }

  /** A constraint on the source clock, its placement or its window. */
  export type PlaybackTimeFailure = "interval" | "scale" | "loop";

  /** A playback constraint and the clock rule that owns it. */
  export interface IPlaybackTimeError extends IAutoMovieConstraintError {
    cause: PlaybackTimeFailure;
  }

  /** The bound playback clock or the findings that prevent binding it. */
  export type PlaybackTimeResult<T> = IAutoMovieResult<T, IPlaybackTimeError, null>;

  /** Select a source-side reader before sampling parent seconds. */
  export interface IBindPlaybackSide {
    /** Bind the reader of the source second for one sampling `side`. */
    (side: AutoMovieMotionSampleSide): (t: number) => IPlaybackSecond;
  }

  /** Source domain and presentation in parent seconds. */
  export interface IPlaybackTime {
    /** The source's domain, source seconds. */
    readonly source: IAutoMovieMotionInterval;

    /** Maps source seconds to parent seconds. */
    readonly placement: IAutoMovieMotionTimePlacement;

    /** How the source repeats past its domain. */
    readonly loop: AutoMovieMotionLoop;

    /** Display window with a separately readable closing instant. */
    readonly parent: IAutoMovieMotionInterval;

    /** Approach for a point window, with `"after"` as the default. */
    readonly pointSide?: "before" | "after";
  }

  /** Selected source state and clock differential. */
  export interface IPlaybackSecond {
    /** The selected source second. */
    readonly time: number;

    /** The side the source is read from at `time`. */
    readonly side: AutoMovieMotionSampleSide;

    /**
     * Source seconds per parent second, zero on a hold. Undefined when the
     * requested two-sided differential crosses a clock boundary.
     */
    readonly rate: number | undefined;
  }

  /**
   * Prepare a playback clock before choosing an approach side.
   *
   * The initial and final instants pin the interior approach of the window.
   * Use finite queries on an unbounded periodic clock. The source reader owns
   * its value and any derivative at the selected time and side.
   */
  export function preparePlaybackTime(
    props: IPlaybackTime,
  ): PlaybackTimeResult<IBindPlaybackSide> {
    return preparePlaybackTimeImplementation(props);
  }

  /**
   * Prepare the quintic displacement per unit initial velocity.
   *
   * Read at seconds since the cut to get a displacement factor in seconds.
   * The right-hand limits at the cut are unit slope and zero acceleration.
   * At a finite end, both derivatives are zero. The factor is zero before
   * and at the cut and from the finite end onward.
   *
   * @param duration Carry time in seconds. Infinity keeps the unit slope
   *   after the cut.
   * @throws {Error} When reading a carry prepared with a nonpositive duration.
   */
  export function prepareCarriedRate(duration: number): (t: number) => number {
    return prepareCarriedRateImplementation(duration);
  }

  /**
   * Return the peak of {@link prepareCarriedRate} divided by its finite duration.
   *
   * The peak occurs one third of the way through the carry.
   */
  export function carriedRatePeak(): number {
    return carriedRatePeakImplementation();
  }

  /**
   * Prepare the quintic displacement per unit initial acceleration.
   *
   * Read at seconds since the cut to get a displacement factor in seconds
   * squared. The right-hand limits at the cut are zero slope and unit acceleration.
   * At a finite end, both derivatives are zero. The factor is zero before
   * and at the cut and from the finite end onward.
   *
   * @param duration Carry time in seconds. Infinity keeps the unit acceleration
   *   after the cut.
   * @throws {Error} When reading a carry prepared with a nonpositive duration.
   */
  export function prepareCarriedAcceleration(
    duration: number,
  ): (t: number) => number {
    return prepareCarriedAccelerationImplementation(duration);
  }

  /**
   * Return the peak of {@link prepareCarriedAcceleration} divided by its
   * squared finite duration.
   *
   * The peak occurs two fifths of the way through the carry.
   */
  export function carriedAccelerationPeak(): number {
    return carriedAccelerationPeakImplementation();
  }

  /**
   * Prepare deterministic seeded smooth variation over one fixed action window,
   * by the window's ratio. It vanishes with its first two derivatives at both
   * endpoints.
   */
  export function prepareSeededSmoothNoise(
    random: IAutoMovieRandom,
    duration: number,
    maxFrequency: number,
    terms: number | undefined = undefined,
  ): (ratio: number) => number {
    return prepareSeededSmoothNoiseImplementation(
      random,
      duration,
      maxFrequency,
      terms,
    );
  }

  /**
   * Bind the quiet-motion spectrum on elapsed seconds. The result is the
   * sum of unit oscillations, normalized by their square-root count.
   * Apply the owning action's contact envelope to limit an open-ended hold.
   */
  export function prepareQuietMotionNoise(
    random: IAutoMovieRandom,
    maxFrequency: number,
    terms: number = 4,
  ): (time: number) => number {
    return prepareQuietMotionNoiseImplementation(random, maxFrequency, terms);
  }

  /**
   * Prepare a pose and its rate of change at one instant, read from the pure
   * function of time that produces it.
   *
   * Read from both sides, the rate is the symmetric difference `(f(t + h) - f(t -
   * h)) / 2h` of every clinical angle and of the root translation, and the root's
   * angular velocity is the rotation vector of `q(t + h) q(t - h)^-1` over `2h`.
   * A motion that only exists on one side of the instant (the action a cut ends,
   * the action a cut begins) is read from that side alone, by the three-point
   * difference `s (-3 f(t) + 4 f(t + s h) - f(t + 2 s h)) / 2h` with `s` the
   * side's sign, the rotation vectors taken from `q(t)`: a symmetric difference
   * would average the motion's rate with whatever its function returns across the
   * instant. Differencing the source function, never emitted frames, keeps the
   * estimate free of the frame grid: either difference is second order, its error
   * `O(h^2)` times the third derivative. An angle absent from a sample counts as
   * zero, its clinical neutral.
   *
   * Each joint's angular velocity (`spins`) is read the way the root's is, from
   * the rotation vectors of its articulation at the same samples
   * (AutoMovieEngineKinematics.preparePoseJointCodec), never from the angle
   * rates: at an angle chart's gimbal the angle rates of a smooth rotation are
   * unbounded, while its angular velocity is not.
   *
   * A pose whose limbs are fitted to targets carries each fit's resolution into
   * the difference, divided by `h`. With `continued`, the rate is read from the
   * instant's own fits continued to its neighbours (each seeded with the
   * instant's choice and refined to samplePoseVelocity.tolerance,
   * `IAutoMovieSwivelNear`), the instant's sample included, while the pose
   * returned is still `sample`'s: the difference then sees the motion, not the
   * fits' resolution, and a fit whose best basin changes inside the step is read
   * on the branch the instant is on.
   *
   * @param codec The codec of the rig the joints' angles are read through for
   *   `spins`.
   * @param step The difference interval `h`, seconds; 1 ms by default.
   * @param side Which side of the instant the motion is read from: both by
   *   default.
   * @returns The reader of the pose as a pure function of seconds, the instant,
   *   and the pose as a pure function of seconds with every fit continued from
   *   the instant's, the rate's samples, `sample` when omitted: the pose at the
   *   instant and its velocity.
   */
  export function prepareSamplePoseVelocity(
    codec: IAutoMoviePoseJointCodec.ICodec,
    step: number | undefined = undefined,
    side: AutoMovieMotionSampleSide | undefined = undefined,
  ): (
    sample: (t: number) => IAutoMoviePose,
    t: number,
    continued?: (t: number) => IAutoMoviePose,
  ) => IAutoMoviePoseState {
    return prepareSamplePoseVelocityImplementation(codec, step, side);
  }

  /**
   * The swivel tolerance, degrees, a continued fit is refined to for the
   * `continued` samples of a velocity read at `step` that an inertialization of
   * `duration` decays.
   *
   * A continued fit lies within its tolerance `τ` of its bracket's best
   * (`IAutoMovieSwivelNear`), and a swivel turns its chain's root about one
   * axis, so the joint's turn is off by at most `τ`. The three-point difference
   * weighs its samples `(3, 4, 1) / 2h`, so one read's rate is off by at most
   * `4 τ / h`, and the offset an inertialization decays is the difference of
   * two reads, the source's and the target's, off by at most `8 τ / h`. An
   * offset velocity error `δv` moves the decayed offset by at most `256 / 3125
   * δv duration`, the peak of its quintic's signed lobe (`inertializeOffset`,
   * linear in the velocity over a fixed duration). That is held to
   * `AutoMovieEngineRomTolerance`, the resolution a solver need resolve a joint's angle to,
   * so `τ = AutoMovieEngineRomTolerance h 3125 / (8 256 duration)`: 3.8e-5 degrees for a 1 ms
   * step and a 0.4 s decay, where a fit's own resolution
   * (`hingedArmSwivel.RESOLUTION`, 0.0062 degrees) bounds the displacement at
   * 1.6 degrees.
   * @param step The difference interval `h`, seconds; positive.
   * @param duration The decay the read feeds, seconds; positive.
   * @returns Degrees.
   */
  export function samplePoseVelocityTolerance(
    step: number,
    duration: number,
  ): number {
    return samplePoseVelocityToleranceImplementation(step, duration);
  }

  /**
   * The rotation vector (axis times angle in radians) of a unit quaternion,
   * taking the shorter of the two equivalent rotations.
   * @param q A unit quaternion.
   * @returns Its rotation vector.
   */
  export function samplePoseVelocityRotationVector(
    q: IAutoMovieQuaternion,
  ): IAutoMovieVector3 {
    return samplePoseVelocityRotationVectorImplementation(q);
  }

  /** One clip's caller-owned read position for {@link prepareSampleMotion}. */
  export interface ISegmentCursor {
    /** Segment index this clip's sampler last wrote, or 0 for a fresh cursor. */
    segment: number;
  }

  /**
   * Prepare caller-admitted clinical motion by seconds, using clamped or looping
   * clip time and the outgoing segment's easing. Ordered keyframes and valid
   * pose/easing data are validateMotion's premise. End samples shallowly share
   * frame data; interior samples interpolate joints, roots and expressions,
   * treating unauthored values as neutral.
   *
   * The optional cursor carries one clip's read position between calls: an
   * interior read starts its keyframe search at the cursor's segment, checks
   * that segment and the next before it bisects, and writes back the segment it
   * found. Give each clip its own cursor, starting at segment 0; frame-ordered
   * reads then cost constant time per frame and every read returns the same
   * sample it would without the cursor.
   */
  export function prepareSampleMotion(
    motion: IAutoMovieMotion,
  ): (t: number, cursor?: ISegmentCursor) => IAutoMovieMotionSample {
    return prepareSampleMotionImplementation(motion);
  }

  /**
   * Prepare the clinical pose of admitted motion by clip-local seconds. This
   * uses the full sample's skeleton, joint order, easing and neutral values.
   * Endpoint pose wrappers borrow their key's joints and root.
   */
  export function prepareSamplePose(
    motion: IAutoMovieMotion,
  ): (t: number) => IAutoMoviePose {
    return prepareSamplePoseImplementation(motion);
  }

  /** Prepare the same angle a sampled pose exposes for one joint axis. */
  export function prepareSampleJointAngle(
    motion: IAutoMovieMotion,
    bone: AutoMovieHumanoidBone,
    axis: "flexion" | "abduction" | "twist",
  ): (t: number) => number {
    return prepareSampleJointAngleImplementation(motion, bone, axis);
  }

  /**
   * Prepare the root of an admitted motion by clip-local seconds, borrowing
   * endpoint transforms.
   */
  export function prepareSampleRoot(
    motion: IAutoMovieMotion,
  ): (t: number) => IAutoMovieTransform | null {
    return prepareSampleRootImplementation(motion);
  }

  /**
   * Prepare a CSS-style cubic Bézier easing `[x1, y1, x2, y2]`.
   *
   * A read solves the parametric x(s) = ratio for the curve parameter `s`
   * (Newton with a bisection fallback), then returns y(s). Endpoints are fixed
   * at (0,0)–(1,1). The caller supplies CSS-legal x controls in [0,1], as
   * validateMotion requires; finite y controls may overshoot the output
   * interval. The ratio is clamped to [0,1].
   */
  export function prepareCubicBezierEasing(
    control: readonly [number, number, number, number],
  ): (ratio: number) => number {
    return prepareCubicBezierEasingImplementation(control);
  }

  /** The minimum-jerk profile's readers, by normalized time. */
  export interface IMinimumJerk {
    /** The share `s`, its rate `ds` and its acceleration `dds`. */
    profile: (u: number) => IAutoMovieMinimumJerk.IProfile;

    /**
     * The same normalized displacement fraction s, without derivative work or a
     * profile record. A time outside [0,1] holds the corresponding endpoint.
     */
    share: (u: number) => number;

    /**
     * The first derivative ds with respect to normalized time, without the
     * displacement, second derivative or profile record. Times outside [0,1]
     * return literal zero.
     */
    rate: (u: number) => number;
  }

  /**
   * Prepare the minimum-jerk normalized profile and its first two derivatives:
   * the share of a point-to-point movement completed at normalized time `u`.
   *
   * Flash and Hogan (1985, J. Neurosci. 5:1688) showed that unconstrained
   * point-to-point arm movements follow the trajectory minimizing integrated
   * squared jerk, which for rest-to-rest motion is the quintic `s(u) = 10 u^3 -
   * 15 u^4 + 6 u^5`: zero velocity and acceleration at both ends and a
   * bell-shaped speed profile peaking at `u = 0.5` with 1.875 times the mean
   * speed. Outside `[0, 1]` the profile holds its end value with zero
   * derivatives, so a sum of units can be evaluated at any time.
   *
   * Derivatives are with respect to `u`; divide the first by the duration and
   * the second by its square for seconds. share reads only the displacement
   * fraction and rate only the first derivative, with identical admission,
   * endpoint clipping and the selected polynomial arithmetic, without the
   * unused fields or a profile record. The position uses `s(u) = 1 - s(1 - u)`
   * above one half to keep the share in [0, 1] even at representable times
   * immediately before the endpoint.
   *
   * @returns The readers of a normalized time; outside [0, 1] the profile holds
   *   an end.
   */
  export function prepareMinimumJerk(): IMinimumJerk {
    return prepareMinimumJerkImplementation();
  }

  /**
   * Prepare the minimum-jerk share's quadratic factor `10 - 15 u + 6 u^2`, so
   * that `s(u) = u^3 (10 - 15 u + 6 u^2)`.
   *
   * A caller that keeps the cube separate, as scale-aware or logarithmic
   * arithmetic does for tiny phases, reads the same polynomial as the share
   * without underflowing it. The factor falls from 10 at zero to 1 at one.
   *
   * @returns The reader of a normalized time, inside [0, 1] for a point on the
   *   profile: the factor, between 1 and 10 on [0, 1].
   */
  export function prepareMinimumJerkRemainder(): (u: number) => number {
    return prepareMinimumJerkRemainderImplementation();
  }

  /**
   * Prepare the normalized time at which the profile has covered a share of its
   * travel, the inverse of `share`: 0 for a share of none or less, 1 for the
   * whole travel or more, and otherwise the time `share` reaches it at, by
   * bisection to 2^-48 of the unit, since the quintic is strictly increasing on
   * [0, 1] and has no closed-form inverse.
   */
  export function prepareMinimumJerkTime(): (travel: number) => number {
    return prepareMinimumJerkTimeImplementation();
  }

  /**
   * Prepare a normalized easing curve: maps a linear ratio in `[0, 1]` between
   * two keyframes to an eased ratio in `[0, 1]`.
   *
   * Covers the named {@link AutoMovieEasing} curves. `cubicBezier` is handled
   * separately by {@link prepareCubicBezierEasing} since it needs the
   * keyframe's control points; passing `"cubicBezier"` here falls back to
   * linear.
   */
  export function prepareEase(
    curve: AutoMovieEasing,
  ): (ratio: number) => number {
    return prepareEaseImplementation(curve);
  }

  /**
   * Prepare the decaying offset of one channel after a transition, by
   * inertialization.
   *
   * Bollo (Inertialization: High-Performance Animation Transitions in Gears of
   * War, GDC 2018) replaces a cross-fade with an offset: at the cut the new
   * motion starts at once, and the difference between the old and the new value
   * (`x0`) and velocity (`v0`) decays to zero over `t1` seconds on a quintic
   * with zero value, velocity and acceleration at `t1`. Written about `s = t1 -
   * t`, that quintic is `x(t) = s^4 (b + c s)` with `b = (5 x0 + v0 t1) / t1^4`
   * and `c = -(4 x0 + v0 t1) / t1^5`: it starts at `x0` with slope `v0`, so the
   * displayed value and velocity are continuous at the cut, and it keeps the
   * sign of `x0` exactly when `b` does, that is when `t1 <= -5 x0 / v0` for a
   * velocity heading toward zero. Bollo's clamp shortens `t1` to that bound, so
   * the offset never overshoots; a velocity heading away needs no clamp. A zero
   * offset leaves the signed lobe `v0 s^4 t / t1^4`, which returns to zero
   * without crossing it.
   *
   * Unlike a critically damped spring, which only approaches zero, the quintic
   * ends at exactly zero at `t1`, so a transition has a finite, known end; it
   * is closed-form in the elapsed time, so any frame can be evaluated alone.
   *
   * The clamp buys its guarantee with acceleration: the quintic starts at `-(8
   * v0 t1 + 20 x0) / t1^2`, which at the clamped time is `4 v0^2 / (5 x0)`,
   * without bound as a channel is cut nearer the instant it passes its target.
   * A channel cut there stops within milliseconds, a step in velocity in all
   * but name. With `through` the clamp is not taken: the same quintic runs the
   * whole `duration`, so its starting acceleration stays within `(8 |v0|
   * duration + 20 |x0|) / duration^2`, and the offset passes through zero and
   * returns, by no more than the velocity in excess of `5 |x0| / duration`
   * times `256 duration / 3125`, the peak of the signed lobe. That is the
   * follow-through of a body that reaches a pose at speed.
   *
   * @param x0 Offset at the cut, any unit.
   * @param v0 Offset velocity at the cut, that unit per second.
   * @param duration Requested decay time `t1`, seconds; positive.
   * @param through Whether an offset heading to zero faster than the decay
   *   absorbs passes through it, bounded as above, instead of stopping short.
   * @returns The reader of the seconds since the cut: the offset, its velocity
   *   and the decay time used.
   */
  export function prepareInertializeOffset(
    x0: number,
    v0: number,
    duration: number,
    through?: boolean,
  ): (t: number) => IAutoMovieInertializeOffset.IState {
    return prepareInertializeOffsetImplementation(x0, v0, duration, through);
  }

  /**
   * Prepare a rigid frame to carry its motion into a new path at a cut.
   *
   * Capture the source's offset from the target and one-sided velocity
   * differences, then decay them by {@link prepareInertializeOffset}. This is
   * the rigid counterpart of {@link prepareInertializePose} when no clinical
   * angles need
   * decoding. Evaluate the returned function at the elapsed second with the
   * target frame at that second. It reads no other times and copies the
   * target's scale.
   *
   * @param source The displayed frame one step before and exactly at the cut.
   * @param target The incoming frame at the cut and one step after it.
   * @param step Common difference step in seconds, positive.
   * @param duration Requested decay in seconds, positive.
   * @param through Whether to keep bounded follow-through for the full
   *   duration.
   * @returns A sampler of the offset applied to a live target frame.
   * @throws {RangeError} If the difference step or duration is not positive.
   */
  export function prepareInertialTransform(
    source: readonly [before: IAutoMovieTransform, cut: IAutoMovieTransform],
    target: readonly [cut: IAutoMovieTransform, after: IAutoMovieTransform],
    step: number,
    duration: number,
    through: boolean | undefined = undefined,
  ): (t: number, frame: IAutoMovieTransform) => IAutoMovieTransform {
    return prepareInertialTransformImplementation(
      source,
      target,
      step,
      duration,
      through,
    );
  }

  /**
   * Prepare the angular carry into a new rotation without moving its origin.
   *
   * Read both motions in the same world or parent-local frame. The shorter
   * rotation-vector offset and one-sided rate difference decay on
   * {@link prepareInertializeOffset}. The normalized result applies the offset before
   * the supplied live target rotation. Use {@link prepareInertialTransform} when
   * translation also carries.
   *
   * @param source Rotations one step before and exactly at the cut.
   * @param target Rotations at the cut and one step after it.
   * @param step Common difference step in seconds, positive.
   * @param duration Requested decay in seconds, positive.
   * @param through Whether to keep bounded follow-through for the full
   *   duration.
   * @returns A sampler of the offset applied to a live target rotation.
   * @throws {RangeError} If the difference step or duration is not positive.
   */
  export function prepareInertialRotation(
    source: readonly [before: IAutoMovieQuaternion, cut: IAutoMovieQuaternion],
    target: readonly [cut: IAutoMovieQuaternion, after: IAutoMovieQuaternion],
    step: number,
    duration: number,
    through: boolean | undefined = undefined,
  ): (t: number, rotation: IAutoMovieQuaternion) => IAutoMovieQuaternion {
    return prepareInertialRotationImplementation(
      source,
      target,
      step,
      duration,
      through,
    );
  }

  /**
   * Prepare the inertialized transition between two poses: the target motion
   * plays from the cut, and the source's offset from it decays to zero.
   *
   * At the cut the displayed pose was the source; from then on it is the target
   * plus an offset. Every rotation's offset `q_s q_t^-1` (each joint's
   * articulation and the root's rotation) decays as its rotation vector, per
   * axis, with the angular velocity offset, by {@link prepareInertializeOffset}
   * (Bollo, GDC 2018), and is applied before the target rotation; the root
   * translation decays per axis the same way. Each is therefore continuous in
   * value and
   * velocity at the cut, reaches the target exactly at its own clamped decay
   * time and never overshoots it.
   *
   * A ball joint is blended as a rotation, never per clinical angle: its
   * `[flexion, abduction, twist]` is an Euler chart, and at the chart's gimbal
   * nearly equal rotations have far apart triples, whose per-angle blend swings
   * the bone through poses neither side holds. The blended rotation is lowered
   * to angles through the rig
   * ({@link AutoMovieEngineKinematics.preparePoseJointCodec}), in the chart its range
   * of motion admits best. A joint with no offset left returns the target's own
   * angles untouched.
   *
   * A hinge or a two-axis joint (`IAutoMoviePoseJointCodec.ICodec.ball` false)
   * is blended per angle instead, each angle's offset decayed with its rate
   * offset: the rotations its angles span are a lower-dimensional set, and an
   * offset rotation applied to one of them leaves that set, which the lowering
   * would answer with motion on an axis the joint does not have. Its angles
   * have no gimbal inside their range, so the per-angle blend is the faithful
   * one.
   *
   * The result is a pure function of the elapsed time and the target pose at
   * that time, so a caller can evaluate it on any grid. Contact corrections
   * (foot planting, grips) belong after it: an inertialized planted foot would
   * slide in world space (Holden, Dead Blending, 2023).
   *
   * @param source The displayed pose and its velocity at the cut.
   * @param target The target's pose and velocity at the cut.
   * @param duration Requested decay time, seconds; positive.
   * @param through Whether an offset heading to its target faster than the
   *   decay absorbs passes through it and returns, as
   *   `prepareInertializeOffset` bounds, instead of stopping short of it within
   *   milliseconds: the "never overshoots" above is then given up for a bounded
   *   acceleration at the cut.
   * @param codec The codec of the rig the joints' angles are read through, the
   *   one both states' `spins` were sampled with.
   * @returns The reader of the seconds since the cut and the target pose at
   *   them: the displayed pose.
   */
  export function prepareInertializePose(
    source: IAutoMoviePoseState,
    target: IAutoMoviePoseState,
    duration: number,
    through: boolean,
    codec: IAutoMoviePoseJointCodec.ICodec,
  ): (t: number, pose: IAutoMoviePose) => IAutoMoviePose {
    return prepareInertializePoseImplementation(
      source,
      target,
      duration,
      through,
      codec,
    );
  }

  /**
   * Prepare the smaller of two values with the corner where they cross rounded
   * off, so a quantity that follows whichever of two curves is lower changes
   * over from one to the other with a continuous rate.
   *
   * It is the quadratic polynomial smooth minimum: with `h = max(width - |a -
   * b|, 0) / width`, the result is `min(a, b) - h² width / 4`. It equals the
   * plain minimum wherever the two values differ by `width` or more, never
   * exceeds it, and falls below it by at most a quarter of the width, where the
   * two are equal. Its first derivative in either argument is continuous. The
   * larger of two values is the same rule negated: `-smoothMinimum(-a, -b,
   * width)`, which never falls below the plain maximum.
   *
   * @param width The difference under which the two blend, in their unit;
   *   positive.
   * @returns The reader of the two values: the rounded minimum.
   * @throws If the width is not positive.
   */
  export function prepareSmoothMinimum(
    width: number,
  ): (a: number, b: number) => number {
    return prepareSmoothMinimumImplementation(width);
  }

  /**
   * Prepare the seconds of a finite ordered window at a finite positive Hz rate,
   * retaining both endpoints and coalescing instants that round together. A
   * zero-width window returns one instant; the caller owns the new array.
   */
  export function prepareWindowSampleTimes(
    start: number,
    end: number,
    sampleRate: number,
  ): number[] {
    return prepareWindowSampleTimesImplementation(start, end, sampleRate);
  }

  /**
   * Prepare the blend of a nonempty list of admitted same-skeleton clinical
   * poses by positive weights per non-null axis. Bone order follows first
   * appearance; root is the last owning layer's value, else the last non-null
   * root. The result does not clamp ROM.
   */
  export function prepareBlendPoses(): (
    layers: IAutoMoviePoseLayer[],
  ) => IAutoMoviePose {
    return prepareBlendPosesImplementation();
  }

  /**
   * Prepare the union of a nonempty list of admitted same-skeleton poses by bone
   * with later joints winning. Bone order follows first appearance, root is the
   * last non-null value, and the first pose supplies skeleton identity. Returned
   * joint/root objects are borrowed.
   */
  export function prepareMergePoses(): (
    poses: IAutoMoviePose[],
  ) => IAutoMoviePose {
    return prepareMergePosesImplementation();
  }

  /** A pose cut into a motion whose rate is unknown. */
  export interface IDeadBlend {
    /** The displayed pose and its velocity at the cut. */
    source: IAutoMoviePoseState;

    /**
     * Seconds the incoming motion takes to fade in, positive.
     *
     * @exclusiveMinimum 0
     */
    duration: number;

    /**
     * Seconds the outgoing velocity takes to halve, positive.
     *
     * @exclusiveMinimum 0
     */
    halflife: number;

    /** The rig the joints are read through; rest-relative when absent. */
    rig?: IAutoMoviePoseRig;
  }

  /** A frame cut into a motion whose rate is unknown. */
  export interface IDeadTransform {
    /** The displayed frame and its rates at the cut. */
    source: IAutoMovieMotionFrameSample;

    /**
     * Seconds the incoming motion takes to fade in, positive.
     *
     * @exclusiveMinimum 0
     */
    duration: number;

    /**
     * Seconds the outgoing velocity takes to halve, positive.
     *
     * @exclusiveMinimum 0
     */
    halflife: number;
  }

  /**
   * Smooths a cut into a motion whose rate at the cut is unknown.
   *
   * The outgoing pose runs on at a decaying rate while the incoming one fades
   * in, so pose and rate are continuous at the cut. Use it for an interruption.
   * Where the incoming rate is known use `prepareInertializePose`. Apply plants and
   * grips after it. No refusal.
   *
   * Skill and seed change nothing here.
   *
   * Follows Holden 2023, "Dead Blending".
   *
   * @param props The outgoing state, the fade and the halflife.
   * @returns The pose for the seconds since the cut and the incoming pose then.
   */
  export function prepareDeadBlend(
    props: IDeadBlend,
  ): (t: number, pose: IAutoMoviePose) => IAutoMoviePose {
    return prepareDeadBlendImplementation(props);
  }

  /**
   * Smooths one rigid frame's cut as `prepareDeadBlend` smooths a pose's.
   *
   * Use it for a prop or a root. Where the incoming rate is known use
   * `prepareInertialTransform`. No refusal.
   *
   * Skill and seed change nothing here.
   *
   * Follows Holden 2023, "Dead Blending".
   *
   * @param props The outgoing state, the fade and the halflife.
   * @returns The frame for the seconds since the cut and the incoming frame
   *   then, metres.
   */
  export function prepareDeadTransform(
    props: IDeadTransform,
  ): (t: number, frame: IAutoMovieRigidTransform) => IAutoMovieRigidTransform {
    return prepareDeadTransformImplementation(props);
  }
}
