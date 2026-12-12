import type {
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  IAutoMoviePhysicalHullFaces,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import type { IHumanAuditProbeBall } from "./IHumanAuditProbeBall";

/**
 * Prepared bounding spheres, hull face tables, and non-hull distance readers
 * for one collider segment's immutable shape list.
 */
export interface IHumanAuditPreparedShapes {
  /**
   * The segment's shapes, in their original order.
   */
  readonly shapes: readonly IAutoMoviePhysicalShape[];

  /**
   * Each shape's bounding sphere in the segment's frame.
   */
  readonly balls: readonly IHumanAuditProbeBall[];

  /**
   * Each hull shape's inverse local rotation, undefined for non-hulls.
   */
  readonly inverses: readonly (IAutoMovieQuaternion | undefined)[];

  /**
   * Each hull shape's face planes, undefined for non-hulls.
   */
  readonly hulls: readonly (
    | readonly IAutoMoviePhysicalHullFaces.IFace[]
    | undefined
  )[];

  /**
   * Each non-hull shape's segment distance reader, undefined for hulls.
   */
  readonly distances: readonly (
    | AutoMovieEnginePhysics.SegmentDistance
    | undefined
  )[];

  /**
   * Whether every shape in the segment is a convex hull with no deferred
   * non-hull distance reader.
   */
  readonly allHulls: boolean;
}
