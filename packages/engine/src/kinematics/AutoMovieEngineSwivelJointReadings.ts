import {
  type IAutoMovieAngleRange,
  type IAutoMovieAxisFrame,
  type IAutoMovieJointAxes,
  type IAutoMovieJointConstraint,
  type IAutoMovieQuaternion,
  type IAutoMovieRestFrame,
  type IAutoMovieSwivelArcs,
} from "@automovie/interface";

import type { ILegacyMiddleSwivelRead } from "../internal/kinematics/swivel-readings/ILegacyMiddleSwivelRead";
import type { ILegacyOuterSwivelRead } from "../internal/kinematics/swivel-readings/ILegacyOuterSwivelRead";
import type { IMiddleSwivelRead } from "../internal/kinematics/swivel-readings/IMiddleSwivelRead";
import type { IOuterSwivelRead } from "../internal/kinematics/swivel-readings/IOuterSwivelRead";
import type { ISwivelJointRead } from "../internal/kinematics/swivel-readings/ISwivelJointRead";
import type { ISwivelReadingCone } from "../internal/kinematics/swivel-readings/ISwivelReadingCone";
import { SWIVEL_READING_AXES } from "../internal/kinematics/swivel-readings/SWIVEL_READING_AXES";
import type { SwivelReadInput } from "../internal/kinematics/swivel-readings/SwivelReadInput";
import type { SwivelReadingAxis } from "../internal/kinematics/swivel-readings/SwivelReadingAxis";
import { prepareSwivelConeExceeded } from "../internal/kinematics/swivel-readings/prepareSwivelConeExceeded";
import { prepareSwivelConeWithin } from "../internal/kinematics/swivel-readings/prepareSwivelConeWithin";
import { prepareSwivelJointReading } from "../internal/kinematics/swivel-readings/prepareSwivelJointReading";
import { prepareSwivelReadingBounds } from "../internal/kinematics/swivel-readings/prepareSwivelReadingBounds";
import { prepareSwivelReadingCone } from "../internal/kinematics/swivel-readings/prepareSwivelReadingCone";
import { swivelReadingInterval } from "../internal/kinematics/swivel-readings/swivelReadingInterval";
import { swivelReadingRig } from "../internal/kinematics/swivel-readings/swivelReadingRig";

/**
 * How a joint's three clinical angles read from its rotation as a swivel turns
 * it: for a bone-local rotation that is a fixed rotation turned about a fixed
 * axis by the swivel, every entry of its matrix on the clinical basis is `a + b
 * cos ψ + c sin ψ` (Rodrigues' formula between two fixed rotations), fitted
 * exactly from the rotation at 0, 90 and 180 degrees, and each clinical angle
 * is read from those entries as the joint rotation decomposition reads it: the
 * middle angle of the composition by its sine, an outer angle by the vector
 * `atan2` takes.
 */
export namespace AutoMovieEngineSwivelJointReadings {
  /** A clinical axis. */
  export type Axis = SwivelReadingAxis;

  /**
   * How an axis is read: the middle angle's sine, or an outer angle's vector
   * and the sign its rest-relative angle takes.
   */
  export type IRead = ISwivelJointRead;

  /**
   * An axis reading the public readers accept: a tagged reading, or an untagged
   * one they tag by whether it has a `sine`. `of` emits the tagged form.
   */
  export type ReadInput = SwivelReadInput;

  /** The middle angle of the composition, read by its sine. */
  export type IMiddleRead = IMiddleSwivelRead;

  /** An outer angle of the composition, read as `atan2(y, x)`. */
  export type IOuterRead = IOuterSwivelRead;

  /** An untagged middle-angle reading, recognized by its `sine`. */
  export type ILegacyMiddleRead = ILegacyMiddleSwivelRead;

  /** An untagged outer-angle reading, recognized by its missing `sine`. */
  export type ILegacyOuterRead = ILegacyOuterSwivelRead;

  /** The three clinical axes, in the order a constraint lists them. */
  export const AXES: readonly Axis[] = SWIVEL_READING_AXES;

  /**
   * Prepare a joint's three angles as sinusoids of the swivel.
   *
   * @param basis The joint's clinical basis, admitted and normalized
   *   (`normalizeJointAxes`).
   * @returns A reader of each axis's reading from the joint's bone-local
   *   rotation at a swivel, degrees: a fixed rotation turned about a fixed axis
   *   by the swivel.
   */
  export function prepareOf(
    basis: IAutoMovieJointAxes,
  ): (
    rotation: (swivel: number) => IAutoMovieQuaternion,
  ) => Record<Axis, IRead> {
    return prepareSwivelJointReading(basis);
  }

  /**
   * Prepare a box's swing cone (`swingDeg`) as the swivel reads it: the cone
   * holds where `(1 + cos f)(1 + cos a) >= 2 (1 + cos swingDeg)`, since the
   * cone (`swingConeAngle`) is `2 acos(cos(f/2) cos(a/2))`.
   *
   * Of flexion `f` and abduction `a`, one is the composition's middle angle,
   * whose sine is a sinusoid `s` and whose cosine is `sqrt(1 - s²)`, and the
   * other an outer angle, whose vector `x` is that cosine times its own cosine
   * (the vector's length is the middle angle's cosine), so both cosines are
   * read off two sinusoids. The alternate chart's half turns negate both
   * cosines. The cone reads clinical angles, whose cosines are the
   * rest-relative ones' only where the rest frame's flexion and abduction
   * neutrals are zero; another frame gives none.
   *
   * @param constraint The joint's box.
   * @param frame The joint's rest frame; omitted, its angles are clinical.
   * @returns A reader of the cone of a joint's reading (`prepareOf`); null
   *   without a cone, under a frame with a nonzero flexion or abduction
   *   neutral, or for a reading whose flexion and abduction are not one middle
   *   and one outer angle, which no composition order gives.
   */
  export function prepareCone(
    constraint: IAutoMovieJointConstraint,
    frame: IAutoMovieRestFrame | undefined,
  ): (reading: Record<Axis, ReadInput>) => ICone | null {
    return prepareSwivelReadingCone(constraint, frame);
  }

  /**
   * Prepare whether a swing cone is certainly exceeded by more than `margin`
   * radians at every swivel from `low` to `high` degrees, in one chart.
   *
   * Over the interval each sinusoid's range is read in closed form (its two
   * ends, and its peak or trough where the interval holds one). The middle
   * cosine `ρ = sqrt(1 - s²)` then lies in the range the sine's square gives,
   * and the outer cosine `x / ρ`, monotone in each of `x` and `ρ` for a
   * positive `ρ`, at the corners of their ranges. The product `(1 ± cos f)(1 ±
   * cos a)` of two non-negative factors is at most the product of their
   * greatest values, so the cone is at least `2 acos(sqrt(that) / 2)` over the
   * whole interval.
   *
   * @param cone The cone's reading (`prepareCone`).
   * @param alternate Whether the chart is the alternate one, whose cosines are
   *   negated.
   * @param margin Radians the cone must exceed its limit by.
   * @returns A reader of whether the cone is certainly exceeded over an
   *   interval, its start and end in degrees; false where the middle cosine may
   *   vanish, which leaves the outer cosine unbounded.
   */
  export function prepareConeExceeded(
    cone: ICone,
    alternate: boolean,
    margin: number,
  ): (low: number, high: number) => boolean {
    return prepareSwivelConeExceeded(cone, alternate, margin);
  }

  /**
   * Prepare whether a swing cone certainly stays within its limit plus `margin`
   * radians at every swivel from `low` to `high` degrees, in one chart: the
   * counterpart of `prepareConeExceeded`, which then refuses no part of the
   * interval.
   *
   * The middle cosine `ρ` and the outer cosine `x / ρ` lie in the ranges
   * `prepareConeExceeded` reads, and the product `(1 ± cos f)(1 ± cos a)` of
   * two non-negative factors is at least the product of their least values, so
   * the cone is at most `2 acos(sqrt(that) / 2)` over the whole interval. Every
   * part's `prepareConeExceeded` bound reads the product at its greatest there,
   * no less than this least, so none of them exceeds the limit by more than
   * `margin` either.
   *
   * @param cone The cone's reading (`prepareCone`).
   * @param alternate Whether the chart is the alternate one, whose cosines are
   *   negated.
   * @param margin Radians the cone may exceed its limit by.
   * @returns A reader of whether the cone certainly stays within over an
   *   interval, its start and end in degrees; false where the middle cosine may
   *   vanish, which leaves the outer cosine unbounded.
   */
  export function prepareConeWithin(
    cone: ICone,
    alternate: boolean,
    margin: number,
  ): (low: number, high: number) => boolean {
    return prepareSwivelConeWithin(cone, alternate, margin);
  }

  /** A swing cone as the swivel reads it (`prepareCone`). */
  export type ICone = ISwivelReadingCone;

  /**
   * The interval a swivel analysis reads an axis of a three-angle box by: the
   * axis's own interval, and for an abduction or external-rotation ceiling
   * that rises with flexion (`AutoMovieEngineKinematics.prepareFlexedRange`)
   * the highest ceiling the coupling reaches, which bounds it at every flexion
   * since the coupled ceiling is at least the neutral one
   * (`validateJointConstraint`). A box's refused arcs then read the coupled
   * ceiling itself at the flexion each swivel reads, on the cone's piece grid.
   *
   * @param constraint The joint's box.
   * @param axis The axis.
   * @returns The clinical interval, degrees; null for an axis without one.
   */
  export function interval(
    constraint: IAutoMovieJointConstraint,
    axis: Axis,
  ): IAutoMovieAngleRange | null {
    return swivelReadingInterval(constraint, axis);
  }

  /**
   * Prepare the sinusoids positive where one chart's reading of an axis lies
   * past its rest-relative interval `[lo, hi]`, any full-turn alias of the
   * angle considered (`prepareNearestAngleAlias`); none where the analysis
   * cannot tell.
   *
   * The middle angle of the composition (`atan2(s, cos)` with a non-negative
   * cosine, so `asin(s)`) lies past a bound `q` where `s - sin q` is positive;
   * an outer angle `atan2(y, x)` lies past the upper end `β` of an interval no
   * wider than a half turn where `y cos β - x sin β` (the vector's length times
   * `sin(δ - β)`) is positive, and past the lower end `α` where `x sin α - y
   * cos α` is. The alternate chart (`alternateRigJointAngles`) turns each outer
   * angle by a half turn, negating its vector, and reflects the middle angle
   * about its right angle. An interval of a full turn or more, an outer
   * interval wider than a half turn (whose outside is an intersection, not a
   * union, of two arcs) and a middle interval met twice by the half turn the
   * middle angle covers give none.
   *
   * @param range The rest-relative interval (`rig`), degrees.
   * @param alternate Whether the reading is the alternate chart's.
   * @returns A reader of the sinusoids, each positive exactly past one end, by
   *   how the axis reads from the swivel (`prepareOf`).
   */
  export function prepareBounds(
    range: [number, number],
    alternate: boolean,
  ): (source: ReadInput) => IAutoMovieSwivelArcs.ISinusoid[] {
    return prepareSwivelReadingBounds(range, alternate);
  }

  /**
   * A clinical interval as rest-relative degrees, ordered (the inverse of the
   * clinical angle).
   *
   * @param range The clinical interval, degrees.
   * @param frame The axis's rest frame; omitted, the interval is already
   *   rest-relative.
   * @returns Its two ends, the lesser first.
   */
  export function rig(
    range: IAutoMovieAngleRange,
    frame: IAutoMovieAxisFrame | undefined,
  ): [number, number] {
    return swivelReadingRig(range, frame);
  }
}
