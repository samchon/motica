import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRange,
} from "@automovie/interface";

import { prepareHumanLimitsNarrowing } from "../internal/reach-range/prepareHumanLimitsNarrowing";
import { prepareHumanRangeLimit } from "../internal/reach-range/prepareHumanRangeLimit";
import { readHumanLimits } from "../internal/reach-range/readHumanLimits";

/**
 * The body's joint ranges, the one source every fit and every check reads, and
 * their narrowing over a window.
 *
 * A spherical joint is bounded by a swing region and a twist interval
 * (Dobrowolski 2015; Baerlocher and Boulic 2001), a hinge by one interval, and
 * any axis may be locked. The ranges are the engine's humanoid range of motion
 * for this body: a bone's own constraint on the rig where it has one, else the
 * engine's default humanoid table (`AutoMovieEngineDefaultHumanoidRom`), the
 * same pair the posture's projection clamps by.
 */
export namespace AutoMovieMotionHumanLimits {
  /**
   * Read the signed default joint limit in clinical degrees from neutral.
   *
   * | Motion      | Default range endpoint |
   * | ----------- | ---------------------- |
   * | `flexion`   | `flexion.max`          |
   * | `extension` | `flexion.min`          |
   * | `abduction` | `abduction.max`        |
   * | `adduction` | `abduction.min`        |
   * | `external`  | `twist.max`            |
   * | `internal`  | `twist.min`            |
   *
   * The endpoints are from `AutoMovieEngineDefaultHumanoidRom` under the
   * `IAutoMovieJointConstraint` clinical sign convention. Rotation uses
   * the clinical `twist` interval. Use `of` for a particular body's ranges.
   *
   * @param props The humanoid bone and clinical direction to query.
   * @returns The signed endpoint in degrees, or `null` if the bone has no
   *   default range, the axis is locked, or the endpoint is zero.
   */
  export function limit(props: IAutoMovieMotionHumanRange.ILimit): number | null {
    return prepareHumanRangeLimit(props.bone)(props.motion);
  }

  /**
   * The body's joint ranges.
   *
   * Each constrained bone of the rig is listed once, by its first occurrence,
   * with its three clinical axes. An axis the joint does not have (a hinge's
   * abduction and twist) is locked at 0. A ball joint gated by swing and twist
   * reports its twist as the swing-twist interval measured from the rig's rest
   * pose, and its flexion and abduction as the intervals that bound its swing,
   * so the box of the three is the region's bounding box: the swing region
   * itself is narrower where the joint's combined cap (`swingDeg`) applies. A
   * bone with no constraint is free and absent.
   *
   * Use it to read how far a joint can turn before authoring an angle or a
   * narrowing; to narrow a range over a window, use `narrow`. Skill and seed
   * change nothing. No refusal.
   *
   * @param context The action's context, whose body is read.
   * @returns The ranges, degrees.
   */
  export function of(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanLimits {
    return readHumanLimits(context);
  }

  /**
   * Joint ranges narrowed over a window (a cast, a tight sleeve, an injury).
   *
   * Use it for a body whose joints cannot reach their usual range for a
   * while; to read the ranges, use `of`.
   *
   * The part carries one joint limit (`IAutoMovieMotionHumanAuthoring.ILimit`)
   * over the window's seconds and writes no channel. `act` gathers it into the
   * plan's `limits`, intersecting it with every other narrowing of the same
   * joint that overlaps it in time. The posture resolver and the arm planner
   * fit within the narrowed ranges while they fit, so a narrowing never breaks
   * a contact by clamping after the fit. Ranges only shrink: each narrowed axis
   * lies within the body's own (`of`), and a bone the body leaves free may be
   * narrowed to any range. Skill and seed change nothing.
   *
   * @param context The action's context, whose body is narrowed.
   * @param props The phases, the narrowed ranges and the window.
   * @returns The part or all parameter findings when the window closes
   *   before it opens (axis `to`), or an axis is narrowed to no range or past
   *   the body's own range (axis `joints.<bone>.<axis>`, `feasible` the
   *   body's range in degrees).
   */
  export function narrow<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanLimits.INarrow<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return prepareHumanLimitsNarrowing<Instant>(context, props);
  }
}
