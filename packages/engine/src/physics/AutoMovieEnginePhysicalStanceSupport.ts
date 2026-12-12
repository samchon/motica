import type {
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalProfile,
  IAutoMovieVector3,
} from "@automovie/interface";

import { centroidPhysicalStanceSupport } from "../internal/physical-stance/centroidPhysicalStanceSupport";
import { preparePhysicalStanceSupport } from "../internal/physical-stance/preparePhysicalStanceSupport";
import { preparePhysicalStanceSupportClip } from "../internal/physical-stance/preparePhysicalStanceSupportClip";
import { preparePhysicalStanceSupportPolygon } from "../internal/physical-stance/preparePhysicalStanceSupportPolygon";
import { preparePhysicalStanceSupportShrink } from "../internal/physical-stance/preparePhysicalStanceSupportShrink";
import { shortenPhysicalStanceSupport } from "../internal/physical-stance/shortenPhysicalStanceSupport";
import type { AutoMovieEnginePhysicalBalanceTypes } from "./AutoMovieEnginePhysicalBalanceTypes";

/**
 * The stance's support polygons (`AutoMovieEnginePhysicalStanceBalance`): the
 * planted outlines, their shrinking by the margin, the shared support and its
 * clipping.
 */
export namespace AutoMovieEnginePhysicalStanceSupport {
  /**
   * Prepare the support polygon the stance holds its centre of pressure within,
   * read from the carriers' poses: the limbs' bearing faces
   * (`physicalSupportFootprint`) joined and shrunk by `MARGIN`. The controller
   * and the push bounds read the same one.
   */
  export function preparePolygon(
    profile: IAutoMoviePhysicalProfile,
    limbs: readonly IAutoMovieFootfallPattern.ILimb[],
    floor: number,
  ): (
    poses: AutoMovieEnginePhysicalBalanceTypes.PoseSource,
  ) => IAutoMovieVector3[] {
    return preparePhysicalStanceSupportPolygon(profile, limbs, floor);
  }

  /**
   * Prepare the support, which reads what the bearing feet can carry, each
   * foot's bearing set: a seated foot's
   * outline; an unseated foot that still bears, its edge where it bears now,
   * the vertices of its bearing face at its present pose (Koolen et al.,
   * Section III-B: the hull of the points in contact); its ankle point only
   * when that edge is unknown. Their vertices are the contact points the stance
   * may load, and the command's polygon is the union of them shrunk by `MARGIN`
   * (Pratt et al., M2V2, footnote 2); the union unshrunk, the hull, is the
   * support itself (`allocate`). The margin is kept on the whole support, not
   * on each foot, so a narrow foot (a heel point and a forefoot edge) keeps its
   * own vertices instead of collapsing to one point that bears no moment. A
   * foot with a bearing share under one is drawn that share of the way out from
   * the fully bearing feet's hull; an absent share is one.
   */
  export function prepareSupport(): <T>(
    feet: readonly ISupportFeetItem<T>[],
  ) => ISupportResult<T> {
    return preparePhysicalStanceSupport();
  }

  /**
   * An edge's points shortened by a margin along its own length: the two points
   * farthest apart are moved toward each other by the margin each, meeting at
   * their middle when shorter than twice it; a single point stays.
   */
  export function shorten(
    points: readonly IAutoMovieVector3[],
    margin: number,
  ): IAutoMovieVector3[] {
    return shortenPhysicalStanceSupport(points, margin);
  }

  /**
   * Prepare the shrinking by a margin, which reads a convex polygon shrunk by
   * it: each edge moved inward and the neighbours intersected; a polygon
   * narrower than twice the margin collapses to its vertices' mean.
   */
  export function prepareShrink(
    margin: number,
  ): (polygon: readonly IAutoMovieVector3[]) => IAutoMovieVector3[] {
    return preparePhysicalStanceSupportShrink(margin);
  }

  /**
   * The part of a convex polygon on a half-plane's side, (q - point) . normal
   *
   * > = 0, as a counter-clockwise hull (Sutherland and Hodgman 1974, one clipping
   * > edge).
   */
  export function prepareClip(): (
    polygon: readonly IAutoMovieVector3[],
    point: IAutoMovieVector3,
    normal: IAutoMovieVector3,
  ) => IAutoMovieVector3[] {
    return preparePhysicalStanceSupportClip();
  }

  /**
   * A convex polygon's area centroid on the floor; its vertices' mean when it
   * has no area.
   */
  export function centroid(
    polygon: readonly IAutoMovieVector3[],
    floor: number,
  ): IAutoMovieVector3 {
    return centroidPhysicalStanceSupport(polygon, floor);
  }

  /** One element of the `feet` argument of `support`. */
  export interface ISupportFeetItem<T> {
    /** The caller's limb, returned with the foot's bearing set. */
    limb: T;

    /** The seated foot's outline, world metres. */
    outline: readonly IAutoMovieVector3[];

    /**
     * The bearing share in [0, 1]; under one draws the foot's contacts that
     * share of the way out from the fully bearing feet's hull. Absent is one.
     *
     * @minimum 0
     * @maximum 1
     */
    bearing?: number;

    /**
     * The flatness share; above zero the foot bears on its outline, at zero on
     * its edge or ankle point.
     */
    flat: number;

    /**
     * The ankle point, world metres, the bearing set of an unseated foot whose
     * edge is unknown.
     */
    ankle: IAutoMovieVector3;

    /**
     * Where an unseated foot bears now: the vertices of its bearing face at its
     * present pose, world metres.
     */
    edge?: readonly IAutoMovieVector3[];
  }

  /** One element of `feet` of the result of `support`. */
  export interface ISupportResultFeetItem<T> {
    /** The caller's limb. */
    limb: T;

    /** The foot's bearing set, fresh copies, world metres. */
    points: IAutoMovieVector3[];
  }

  /** The result of `support`. */
  export interface ISupportResult<T> {
    /** Each foot's bearing set, in input order. */
    feet: ISupportResultFeetItem<T>[];

    /** The command's polygon: the hull shrunk by `MARGIN`. */
    polygon: IAutoMovieVector3[];

    /** The support itself, the hull of every bearing contact. */
    hull: IAutoMovieVector3[];
  }
}
