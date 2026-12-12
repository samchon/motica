import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAngleRange,
  IAutoMovieJointAxes,
  IAutoMovieJointLimitRotation,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineJointLimits } from "../../animals/AutoMovieArchetypeEquineJointLimits";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { readEquineJointLimits } from "../equine-body-placement/readEquineJointLimits";
import { EQUINE_LATERAL } from "../equine-body-placement/EQUINE_LATERAL";
import { UP } from "../world-axes/UP";
import { CANINE_JOINT_LIMITS } from "./CANINE_JOINT_LIMITS";
import { DOG_ZERO_SEGMENTS } from "./DOG_ZERO_SEGMENTS";
import type { IQuadrupedJointSource } from "./IQuadrupedJointSource";
import { QUADRUPED_JOINT_SOURCES } from "./QUADRUPED_JOINT_SOURCES";
import { QUADRUPED_SKELETON_PARENTS } from "./QUADRUPED_SKELETON_PARENTS";

/** A clinical axis of a bar's joint. */
type Axis = "flexion" | "abduction" | "twist";

/**
 * Prepare a quadruped bar's joint axes and limit from its rest frame.
 *
 * The axes are the bar's anatomical ones: twist about its own length, the
 * local +Y from its joint to its far end; flexion about the model's lateral
 * axis (+X, the animal's left) made square to the bar, so positive flexion
 * swings the far end of a hanging bar backward; abduction about their cross
 * product. An axis no source bounds turns freely, the whole circle, as the
 * coarse bar carries turns the source's finer chain shares.
 *
 * Each source degree of freedom (`QUADRUPED_JOINT_SOURCES`) bounds the
 * clinical axis its own axis lies nearest, with the sign that projection
 * gives, over all the source joints the bar stands for. A source range is an
 * offset from the source's own zero pose. A limb bar whose segment the
 * dm_control dog measures (`DOG_ZERO_SEGMENTS`) reads that nearest axis on the
 * dog's segment at its zero pose, and its flexion range moves by the
 * difference between the sagittal angle the dog's segment makes with its
 * parent's there and the one the bar makes with its parent at rest; a parent
 * the dog does not measure, the trunk or the hindquarters, keeps its rest
 * direction in both, as both trunks lie level. An axial bar, a chord of a
 * vertebral chain the rig does not curve, reads its axes at rest, the dog's
 * zero pose being its neutral spine.
 *
 * Joints that goniometry measures take their flexion instead from its
 * included angles, converted to the rig's rest by the included angle the bar
 * and its parent make on the side the joint's flexion closes: an equid's six
 * distal joints from the clinical tables (`readEquineJointLimits`), any other
 * quadruped's elbows, carpi, stifles and tarsi from the dog's
 * (`CANINE_JOINT_LIMITS`). A joint the tables measure extended only standing
 * under full weight is bounded on its flexion side alone: a loaded joint
 * extends past its standing angle, and no table measures how far.
 *
 * Every range holds the bar's rest: a side that does not reach this animal's
 * rest is unmeasured for it and opens to the whole circle, as the dog's
 * moved hock range would otherwise exclude a camel's standing hock.
 * @param bone The bar.
 * @param frame The bar's rest frame in the model, at its joint.
 * @param parent Its parent's rest frame, or null for the root.
 * @param equid Whether the animal is an equid.
 * @returns The joint's axes in the bar's own frame, and its limit: free for a
 * bar with no measured joint.
 * @throws {RangeError} When two sources bound one axis of the bar.
 */
export function prepareQuadrupedJointLimit(
  bone: AutoMovieArchetypeQuadrupedBody.Bone,
  frame: IAutoMovieTransform,
  parent: IAutoMovieTransform | null,
  equid: boolean,
): { axes: IAutoMovieJointAxes; limit: IAutoMovieJointLimitRotation } {
  const twist: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const lateral: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(frame.rotation),
    EQUINE_LATERAL,
  );
  const flexion: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: lateral.x,
    y: 0,
    z: lateral.z,
  });
  const axes: IAutoMovieJointAxes = {
    flexion,
    abduction: AutoMovieEngineVector3.cross(flexion, twist),
    twist,
  };
  const sources: readonly IQuadrupedJointSource[] | null =
    QUADRUPED_JOINT_SOURCES[bone];
  if (sources === null) return { axes, limit: { type: "free" } };

  // The bar's own direction, and its clinical axes in the model at rest.
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    frame.rotation,
    twist,
  );
  const world: Readonly<Record<Axis, IAutoMovieVector3>> = {
    flexion: AutoMovieEngineQuaternion.rotateVector(frame.rotation, axes.flexion),
    abduction: AutoMovieEngineQuaternion.rotateVector(frame.rotation, axes.abduction),
    twist: along,
  };
  const zero: IAutoMovieVector3 | undefined = DOG_ZERO_SEGMENTS[bone];
  // The axes each source reads its nearest one from: the dog's segment at its zero pose, else the bar at rest.
  const basis: Readonly<Record<Axis, IAutoMovieVector3>> =
    zero === undefined ? world : clinical(model(zero));
  const ranges: Partial<Record<Axis, IAutoMovieAngleRange>> = {};
  for (const source of sources) {
    let axis: Axis;
    let sign: number = 1;
    if (typeof source.axis === "string") axis = source.axis;
    else {
      const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        model(source.axis),
      );
      axis = (["flexion", "abduction", "twist"] as const).reduce(
        (best: Axis, each: Axis): Axis =>
          Math.abs(AutoMovieEngineVector3.dot(direction, basis[each])) >
          Math.abs(AutoMovieEngineVector3.dot(direction, basis[best]))
            ? each
            : best,
      );
      sign = Math.sign(AutoMovieEngineVector3.dot(direction, basis[axis]));
    }
    if (ranges[axis] !== undefined)
      throw new RangeError(`Two sources bound the quadruped ${bone}'s ${axis}`);
    const low: number = source.range[0] * source.count;
    const high: number = source.range[1] * source.count;
    // Flexion moves from the dog's zero pose to the bar's rest; no other axis is turned at either.
    const offset: number =
      axis === "flexion" && zero !== undefined && parent !== null
        ? restOffset(zero, parent)
        : 0;
    ranges[axis] = circle(
      (sign < 0 ? -high : low) + offset,
      (sign < 0 ? -low : high) + offset,
    );
  }

  const reference: AutoMovieArchetypeEquineJointLimits.IReference | null =
    equid ? readEquineJointLimits(bone) : null;
  const included: AutoMovieArchetypeEquineJointLimits.ILimits | null =
    reference === null ? (CANINE_JOINT_LIMITS[bone] ?? null) : reference.limits;
  if (included !== null && parent !== null) {
    // The included angle on the joint's back, from the parent's bar up to this bar down, turning through the back of the limb.
    const toward = (v: IAutoMovieVector3): number =>
      (Math.atan2(-v.z, AutoMovieEngineVector3.dot(v, UP)) * 180) / Math.PI;
    const back: number =
      (((toward(along) -
        toward(
          AutoMovieEngineVector3.scale(
            AutoMovieEngineQuaternion.rotateVector(parent.rotation, twist),
            -1,
          ),
        )) %
        360) +
        360) %
      360;
    const limits: AutoMovieArchetypeEquineJointLimits.ILimits = included;
    // Measured only standing, the extension is no bound on a loaded joint.
    const standing: boolean =
      reference !== null &&
      (reference.observations ?? []).every(
        (row: AutoMovieArchetypeEquineJointLimits.IObservation): boolean =>
          row.extensionProtocol === "full-weight-standing",
      );
    ranges.flexion =
      limits.side === "caudal"
        ? circle(
            standing ? -180 : back - limits.extension,
            back - limits.flexion,
          )
        : circle(
            limits.flexion - (360 - back),
            standing ? 180 : limits.extension - (360 - back),
          );
  }
  return {
    axes,
    limit: {
      type: "clinical",
      constraint: {
        flexion: holding(ranges.flexion),
        abduction: holding(ranges.abduction),
        twist: holding(ranges.twist),
      },
    },
  };

  /**
   * A range that holds the bar's own rest: a side that does not reach the
   * rest is unmeasured for this animal, as a side measured only standing is,
   * and opens to the whole circle; an unbounded axis is the whole circle.
   */
  function holding(range: IAutoMovieAngleRange | undefined): IAutoMovieAngleRange {
    if (range === undefined) return circle(-180, 180);
    if (range.min > 0) return circle(-180, range.max);
    if (range.max < 0) return circle(range.min, 180);
    return range;
  }

  /**
   * The degrees the bar's flexion at rest lies from the dog's zero pose: the
   * sagittal angle the dog's segment turns from its parent's, less the one
   * the bar turns from its parent at rest.
   */
  function restOffset(
    segment: IAutoMovieVector3,
    rest: IAutoMovieTransform,
  ): number {
    const parentAlong: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rest.rotation,
      twist,
    );
    const above: AutoMovieArchetypeQuadrupedBody.Bone | null =
      QUADRUPED_SKELETON_PARENTS[bone];
    const measured: IAutoMovieVector3 | undefined =
      above === null ? undefined : DOG_ZERO_SEGMENTS[above];
    const turned: number =
      pitch(model(segment)) -
      pitch(measured === undefined ? parentAlong : model(measured)) -
      (pitch(along) - pitch(parentAlong));
    return Math.atan2(
      Math.sin((turned * Math.PI) / 180),
      Math.cos((turned * Math.PI) / 180),
    ) * (180 / Math.PI);
  }

  /** A range within the whole circle a clinical angle takes. */
  function circle(min: number, max: number): IAutoMovieAngleRange {
    return { min: Math.max(-180, min), max: Math.min(180, max) };
  }

  /** A source vector in the model: the source's x forward, y left and z up are the model's +Z, +X and +Y. */
  function model(source: IAutoMovieVector3): IAutoMovieVector3 {
    return { x: source.y, y: source.z, z: source.x };
  }

  /** A direction's sagittal angle from straight down, degrees, positive toward the back. */
  function pitch(direction: IAutoMovieVector3): number {
    return (Math.atan2(-direction.z, -direction.y) * 180) / Math.PI;
  }

  /** The clinical axes of a segment running along `direction`, built as the rig builds a bar's. */
  function clinical(
    direction: IAutoMovieVector3,
  ): Readonly<Record<Axis, IAutoMovieVector3>> {
    const length: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(direction);
    const square: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(
        EQUINE_LATERAL,
        AutoMovieEngineVector3.scale(
          length,
          AutoMovieEngineVector3.dot(EQUINE_LATERAL, length),
        ),
      ),
    );
    return {
      flexion: square,
      abduction: AutoMovieEngineVector3.cross(square, length),
      twist: length,
    };
  }
}
