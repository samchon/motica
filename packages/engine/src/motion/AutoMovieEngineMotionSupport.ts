import type {
  IAutoMovieLinkBody,
  IAutoMovieMotionSupport,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { supportPrepareCentre } from "../internal/motion-support/supportPrepareCentre";
import { supportPrepareMargin } from "../internal/motion-support/supportPrepareMargin";
import { supportPrepareMasses } from "../internal/motion-support/supportPrepareMasses";
import { supportPreparePolygon } from "../internal/motion-support/supportPreparePolygon";

/**
 * Measure static support from link masses and world contact points.
 */
export namespace AutoMovieEngineMotionSupport {
  /**
   * Prepare the placement of link mass centres in world space.
   *
   * Apply each link's world scale, rotation and translation to its declared
   * centre. Skip massless bodies. A positive mass needs a declared centre.
   *
   * @param bodies The link bodies, each massless or with a positive mass.
   * @returns The reader of the world frame of a link at the sampled second: the
   *   world point masses of the bodies with mass, in `bodies` order, or a
   *   refusal naming each body with mass but no declared centre.
   */
  export function prepareMasses<Link extends string>(
    bodies: readonly IAutoMovieLinkBody<Link>[],
  ): (
    frame: (link: Link) => IAutoMovieTransform,
  ) => IAutoMovieMotionSupport.IResult<IAutoMovieMotionSupport.IMass[]> {
    return supportPrepareMasses<Link>(bodies);
  }

  /**
   * Prepare the total mass of point masses and its centre: the mass-weighted
   * mean of their centres.
   *
   * See Drake `a09e1934c7ef`, `multibody/tree/multibody_tree.cc`,
   * `MultibodyTree::CalcCenterOfMassPositionInWorld`.
   *
   * @returns The reader of world point masses, each positive: the total at its
   *   centre, or a refusal for no mass.
   */
  export function prepareCentre(): (
    masses: readonly IAutoMovieMotionSupport.IMass[],
  ) => IAutoMovieMotionSupport.IResult<IAutoMovieMotionSupport.IMass> {
    return supportPrepareCentre();
  }

  /**
   * Prepare the convex hull of planted contacts projected onto world XZ.
   *
   * The vertices run counter-clockwise in the `(x, z)` coordinate plane, which
   * is clockwise seen from above. Points on a straight edge are dropped except
   * its ends. One contact gives one vertex and two give a segment. The
   * vertices are fresh copies of the chosen contacts, heights kept.
   *
   * @returns A reader of planted contact points in world metres.
   */
  export function preparePolygon(): (
    contacts: readonly IAutoMovieVector3[],
  ) => IAutoMovieVector3[] {
    return supportPreparePolygon();
  }

  /**
   * Prepare the static stability margin of a point over a support polygon: its
   * plan distance to the polygon's boundary, positive inside and negative
   * outside (McGhee and Frank, "On the stability properties of quadruped creeping
   * gaits", Mathematical Biosciences 3, 1968).
   *
   * Inside a convex polygon the distance to the boundary is the least signed
   * distance to its edges' lines; outside it is the least distance to its
   * edge segments. A polygon of one or two vertices, or of collinear ones,
   * has no inside: the margin is minus the distance to it, 0 on it. An empty
   * polygon supports nothing, and the margin is `-Infinity`.
   *
   * @param polygon Convex vertices in order, as the hull reader returns them.
   * @returns The reader of the point, usually a centre of mass, whose height is
   *   ignored: the margin, metres.
   */
  export function prepareMargin(
    polygon: readonly IAutoMovieVector3[],
  ): (point: IAutoMovieVector3) => number {
    return supportPrepareMargin(polygon);
  }
}
