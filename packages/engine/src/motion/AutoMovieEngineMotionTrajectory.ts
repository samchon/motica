import type {
  IAutoMovieClassifyLocomoteGroundDisplacement,
  IAutoMovieFollowPathMotion,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotion,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionTrajectoryInterval,
  IAutoMoviePathLocomotion,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieError,
  IAutoMovieSpeedProfile,
  IAutoMovieSuperposeMinimumJerk,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieWarpRoot,
} from "@automovie/interface";

import { integrateMotionTrajectoryStepImplementation } from "../internal/motion-trajectory/integrateMotionTrajectoryStepImplementation";
import { integrateMotionTrajectoryDynamics } from "../internal/motion-trajectory/integration/integrateMotionTrajectoryDynamics";
import { prepareMotionSuperposedMinimumJerk } from "../internal/motion-trajectory/minimum-jerk/prepareMotionSuperposedMinimumJerk";
import { prepareMotionSuperposedMinimumJerkPosition } from "../internal/motion-trajectory/minimum-jerk/prepareMotionSuperposedMinimumJerkPosition";
import { classifyMotionLocomoteGroundDisplacement } from "../internal/motion-trajectory/root-motion/classifyMotionLocomoteGroundDisplacement";
import { prepareFollowPathMotion } from "../internal/motion-trajectory/root-motion/prepareFollowPathMotion";
import { prepareLocomoteMotion } from "../internal/motion-trajectory/root-motion/prepareLocomoteMotion";
import { prepareMotionWarpRoot } from "../internal/motion-trajectory/root-motion/prepareMotionWarpRoot";
import { prepareTravelMotion } from "../internal/motion-trajectory/root-motion/prepareTravelMotion";
import { scaleMotionClipTime } from "../internal/motion-trajectory/root-motion/scaleMotionClipTime";
import { prepareMotionSpeedProfile } from "../internal/motion-trajectory/speed-profile/prepareMotionSpeedProfile";
import { readMotionSpeedProfileReach } from "../internal/motion-trajectory/speed-profile/readMotionSpeedProfileReach";

/** Public operations for Auto Movie Engine Motion Trajectory. */
export namespace AutoMovieEngineMotionTrajectory {
  /**
   * Progress along a path in time from speed marks: how far a moving thing has
   * gone and how fast it goes at any film second, with its acceleration and
   * braking bounded, in closed form.
   *
   * The path is cut into stretches, each ending at a speed mark. A distance
   * stretch covers a stated length and ends at its mark: from the speed it
   * enters at, the mover accelerates at the profile's acceleration toward the
   * stretch's cap, holds it, and brakes at the profile's deceleration so as to
   * reach the mark exactly at the stretch's end; a stretch too short to reach
   * its cap peaks where accelerating and braking meet. A seconds stretch lasts
   * a stated time and changes speed at a constant rate from its entry to its
   * mark, the one profile two speeds and a duration fix. The mover may start
   * already moving and end still moving, and it holds at the path's start until
   * the profile's first second. A distance stretch entered and left at its cap
   * holds that speed throughout and reads neither rate, so a path run at one
   * speed needs none; a stretch that changes speed needs the rates it uses.
   * Every phase therefore has a constant acceleration, so distance is quadratic
   * in time and time a square root of distance.
   *
   * A braking phase is evaluated back from its end, so a distance stretch ends
   * at its stretch's length and its mark exactly, with no rounding carried in
   * from the phases before it.
   *
   * @param props The start, the rates and the stretches.
   * @returns The profile or its admitted prefix with the finding for the
   *   first stretch that cannot run. Refused entry settings have no prefix.
   */
  export function speedProfile(
    props: IAutoMovieSpeedProfile.IProps,
  ): IAutoMovieResult<
    IAutoMovieSpeedProfile.IProfile,
    IAutoMovieMotionTrajectory.IError,
    IAutoMovieSpeedProfile.IProfile | null
  > {
    return prepareMotionSpeedProfile(props);
  }

  /**
   * The speeds a stretch of a length can end at from an entry speed under the
   * rates: from braking all the way to accelerating all the way.
   *
   * @param speed The entry speed, metres per second.
   * @param length The stretch's length, metres.
   * @param acceleration The acceleration, metres per second squared.
   * @param deceleration The braking, metres per second squared.
   * @returns The least and greatest end speed, metres per second; the least is
   *   0 when the stretch is long enough to stop in.
   */
  export function speedProfileReach(
    speed: number,
    length: number,
    acceleration: number,
    deceleration: number,
  ): IAutoMovieSpeedProfile.IReachResult {
    return readMotionSpeedProfileReach(
      speed,
      length,
      acceleration,
      deceleration,
    );
  }

  /**
   * A point moved by overlapping minimum-jerk units, each adding its own
   * displacement over its own time window.
   *
   * Flash and Henis (1991, J. Cogn. Neurosci. 3:220) and Henis and Flash (1995)
   * found that when a target jumps during a reach, the observed hand path is
   * fitted best by superposing a second minimum-jerk unit, from the old target
   * to the new one, on the unmodified first, rather than by aborting and
   * re-planning; Meyer et al. (1988) model corrective submovements the same
   * way. Because every unit is a quintic with zero velocity and acceleration at
   * its ends, the sum is continuous in position, velocity and acceleration at
   * every unit's start and end, ends at rest at the origin plus every
   * displacement, and equals the first unit alone when a later unit's
   * displacement is zero. position reads only that same accumulated point,
   * omitting derivative profiles and velocity/acceleration/state records. Every
   * unit still receives its original positive-duration check and
   * normalized-time admission; an empty unit list performs no time admission,
   * as in the complete reader.
   *
   * @param units Displacements in metres with their start and end in seconds.
   * @returns A reader of the position (m), velocity (m/s) and acceleration
   *   (m/s²) by where the point starts, metres, and `t` seconds.
   */
  export function prepareSuperposeMinimumJerk(
    units: readonly IAutoMovieSuperposeMinimumJerk.IUnit[],
  ): (
    origin: IAutoMovieVector3,
    t: number,
  ) => IAutoMovieSuperposeMinimumJerk.IState {
    return prepareMotionSuperposedMinimumJerk(units);
  }

  /**
   * The same accumulated position in metres, with one fresh point and no
   * velocity/acceleration/state records. Original unit order, positive-duration
   * admission, normalized-time refusal and position arithmetic remain; empty
   * units return a fresh origin clone without adding a time check.
   */
  export function prepareSuperposeMinimumJerkPosition(
    units: readonly IAutoMovieSuperposeMinimumJerk.IUnit[],
  ): (origin: IAutoMovieVector3, t: number) => IAutoMovieVector3 {
    return prepareMotionSuperposedMinimumJerkPosition(units);
  }

  /**
   * Integrate a trajectory once and read it by time.
   *
   * Fixed steps use fourth-order Runge–Kutta and Runge–Kutta–Munthe–Kaas for
   * orientation. Cubic Hermite interpolation uses retained states and endpoint
   * rates, including body-frame angular rates. The final step reaches the
   * requested end or an admitted event and may be shorter than the nominal step.
   *
   * An exact interior knot selects the following fixed interval. At or beyond
   * the trajectory's end, `interval(t)` selects the last retained interval.
   * Before the start it selects the first. Each read copies all four endpoint
   * vectors. State and orientation reads hold the nearer endpoint outside
   * the solved range and return independent records. Orientation-only reads
   * skip the vector state.
   *
   * Adaptive steps use Dormand–Prince 5(4) with a quartic continuous extension.
   * `rotationDefect` uses the paired quintics of Enright and Hayes and controls
   * the larger of the endpoint RMS and sampled physical estimates. The
   * controller uses these estimates on each attempted step.
   *
   * When adaptive integration stops, the value holds the admitted interval
   * ending at the last accepted knot. Errors thrown by the model propagate.
   */
  export function integrateMotionTrajectory(
    props: IAutoMovieIntegrateMotionTrajectory.IFixedProps,
  ): IAutoMovieResult.ISuccess<IAutoMovieIntegrateMotionTrajectory.ITrajectory, IAutoMovieTrajectoryIntegrationError>;
  export function integrateMotionTrajectory(
    props: IAutoMovieIntegrateMotionTrajectory.IProps,
  ): IAutoMovieResult<IAutoMovieIntegrateMotionTrajectory.ITrajectory, IAutoMovieTrajectoryIntegrationError>;
  export function integrateMotionTrajectory<Finding extends IAutoMovieError>(
    props: IAutoMovieIntegrateMotionTrajectory.IFixedReadProps<Finding>,
  ): IAutoMovieResult<IAutoMovieIntegrateMotionTrajectory.ITrajectory, Finding, IAutoMovieIntegrateMotionTrajectory.ITrajectory | null>;
  export function integrateMotionTrajectory<Finding extends IAutoMovieError>(
    props: IAutoMovieIntegrateMotionTrajectory.IProps | IAutoMovieIntegrateMotionTrajectory.IFixedReadProps<Finding>,
  ): IAutoMovieResult<IAutoMovieIntegrateMotionTrajectory.ITrajectory, IAutoMovieTrajectoryIntegrationError | Finding, IAutoMovieIntegrateMotionTrajectory.ITrajectory | null> {
    return integrateMotionTrajectoryDynamics(props);
  }

  /** Return the default fixed integration step in seconds. */
  export function integrateMotionTrajectoryStep(): number {
    return integrateMotionTrajectoryStepImplementation();
  }

  /** The actual fixed Hermite knot data retained by an integrated trajectory. */
  export type IInterval = IAutoMovieMotionTrajectoryInterval;

  /**
   * Bake an admitted in-place gait along an authored world XZ polyline.
   *
   * Supply a finite positive speed in m/s and gait duration in seconds. The
   * corner blend width is a finite nonnegative distance in metres. It defaults
   * to 0.5 m, and zero disables blending. Ground supplies Y independently of
   * waypoint height. Whole gait cycles determine the exact-arrival duration.
   * Facing follows the tangent through the shortest turn and carries the gait's
   * local root offsets with it.
   *
   * A refused waypoint retains any usable path prefix. Invalid entry timing
   * has no baked value.
   */
  export function followPathMotion(
    props: IAutoMovieFollowPathMotion.IProps,
  ): IAutoMovieResult<
    IAutoMoviePathLocomotion,
    IAutoMovieMotionTrajectory.IError,
    IAutoMoviePathLocomotion | null
  > {
    return prepareFollowPathMotion(props);
  }

  /**
   * Multiply an admitted clip's seconds clock by a positive factor. Keyframe
   * times, duration and optional stride period/phase scale together; pose and
   * expression values are borrowed and unchanged.
   */
  export function timeScaleMotion(
    clip: IAutoMovieMotion,
    k: number,
  ): IAutoMovieMotion {
    return scaleMotionClipTime(clip, k);
  }

  /**
   * Repeat an admitted in-place clip a positive safe-integer number of cycles
   * and add velocity times global seconds to its root. Velocity uses the
   * receiving motion's metre frame, not necessarily the final staged world
   * frame; optional facing rotates base root translation and orientation.
   * A nonadvancing baked clock retains the usable keyframe prefix.
   */
  export function travelMotion(
    id: string,
    base: IAutoMovieMotion,
    cycles: number,
    velocity: IAutoMovieVector3,
    facing?: IAutoMovieQuaternion,
  ): ReturnType<typeof prepareTravelMotion> {
    return prepareTravelMotion(id, base, cycles, velocity, facing);
  }

  /**
   * Warp a motion's root so it arrives at a different place and heading by a
   * named instant, leaving the motion's own shape intact.
   *
   * Motion warping (Witkin and Popović, SIGGRAPH 1995) adds a smooth
   * displacement map to a clip so it meets new keyframe constraints. Here the
   * displacement (`translation`, metres, and `yaw`, degrees about +Y) is spread
   * over `[start, end]` seconds by the minimum-jerk profile, so the warp adds
   * no velocity or acceleration discontinuity at either end of the window;
   * before the window the root is the source's, after it the full displacement
   * holds. The yaw turns the root about +Y in the parent frame before the
   * translation is added.
   *
   * @param warp The displacement and its window.
   * @returns A reader of the warped root by the source root at `t` seconds.
   */
  export function prepareWarpRoot(
    warp: IAutoMovieWarpRoot.IWarp,
  ): (root: IAutoMovieTransform, t: number) => IAutoMovieTransform {
    return prepareMotionWarpRoot(warp);
  }

  /**
   * Carry an admitted gait over a positive metre distance in a nonzero
   * direction at a requested positive speed. Whole cycles determine duration; a
   * trip shorter than half a nominal stride compresses one cycle, and optional
   * faceTravel aligns model +Z with the horizontal heading.
   * Refused inputs and any baked prefix are carried by the trajectory result.
   */
  export function locomoteMotion(
    id: string,
    gait: IAutoMovieMotion,
    distance: number,
    speed: number,
    direction: IAutoMovieVector3,
    faceTravel: boolean | undefined = undefined,
  ): ReturnType<typeof prepareLocomoteMotion> {
    return prepareLocomoteMotion(
      id,
      gait,
      distance,
      speed,
      direction,
      faceTravel,
    );
  }

  /**
   * Classify an admitted root displacement in metres into no travel,
   * vertical-only travel or ground-plan travel using the shared locomotion
   * epsilon.
   */
  export function classifyLocomoteGroundDisplacement(
    displacement: IAutoMovieVector3,
  ): IAutoMovieClassifyLocomoteGroundDisplacement.IResult {
    return classifyMotionLocomoteGroundDisplacement(displacement);
  }
}
