import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieVector3,
} from "@automovie/interface";

import { sockFaceBoundsGap } from "../footwear/sockFaceBoundsGap";
import { HUMAN_GROUP_SHAPES_PER_RANGE as SHAPES_PER_RANGE } from "./HUMAN_GROUP_SHAPES_PER_RANGE";
import type { IHumanGroupEdge } from "./IHumanGroupEdge";
import type { IHumanGroupMargin } from "./IHumanGroupMargin";
import type { IHumanGroupPlacedEdge } from "./IHumanGroupPlacedEdge";
import type { IHumanGroupPose } from "./IHumanGroupPose";
import type { IHumanGroupShape } from "./IHumanGroupShape";
import type { IHumanGroupShapeRange } from "./IHumanGroupShapeRange";
import type { IHumanGroupSite } from "./IHumanGroupSite";
import { NO_EDGES } from "./NO_EDGES";
import { finiteHumanGroupBounds } from "./finiteHumanGroupBounds";
import { isOnHumanGroupSurface } from "./isOnHumanGroupSurface";
import { refuseHumanGroupContact as refuse } from "./refuseHumanGroupContact";
import { translateHumanGroupBounds } from "./translateHumanGroupBounds";

/** The least remaining allowance for all clearances and active contacts. */
export function readGroupContactMargin(
  axis: string,
  a: string,
  left: IHumanGroupPose,
  b: string,
  right: IHumanGroupPose,
  edges: readonly IHumanGroupPlacedEdge[],
  offset: IAutoMovieVector3 | undefined,
  time: number,
): IAutoMovieResult<IHumanGroupMargin, IAutoMovieMotionError, null> {
  const site = AutoMovieEngineFilmTolerance.SITE;
  const skin = AutoMovieEngineFilmTolerance.SELF;
  let margin: number = Infinity;
  let facing: number = Infinity;
  const material = new Map<IHumanGroupPlacedEdge, number>();
  const shifted: (IAutoMoviePhysicalShapeBounds.IResult | undefined)[] = [];
  const ranges: readonly IHumanGroupShapeRange[] = right.shapes.length < 2 * SHAPES_PER_RANGE
    ? []
    : right.ranges();
  const placedRanges: readonly IHumanGroupShapeRange[] = offset === undefined
    ? ranges
    : ranges.map(({ start, end, bounds }) => ({
        start,
        end,
        bounds: bounds === undefined
          ? undefined
          : finiteHumanGroupBounds(translateHumanGroupBounds(bounds, offset)),
      }));
  const separation: number = edges.length === 0 ? 0 : site;
  for (const x of left.shapes) {
    if (placedRanges.length === 0) {
      const failure: ReturnType<typeof readRange> = readRange(x, 0, right.shapes.length);
      if (failure !== undefined) return failure;
      continue;
    }
    for (const { start, end, bounds } of placedRanges) {
      if (bounds !== undefined) {
        const lower: number = sockFaceBoundsGap(x.bounds, bounds);
        // A union's axis gap bounds every leaf gap from below, also after
        // translating both extrema by the same offset. Every skipped leaf
        // would take the separated branch and leave the minimum as it is.
        if (lower > separation && lower + skin >= margin) continue;
      }
      const failure: ReturnType<typeof readRange> = readRange(x, start, end);
      if (failure !== undefined) return failure;
    }
  }
  for (const edge of edges) {
    const { aSite, bSite } = edge;
    const [p, q]: readonly [IHumanGroupSite, IHumanGroupSite] = edge.b.subject === b
      ? [aSite, bSite]
      : [bSite, aSite];
    const distance: number = AutoMovieEngineVector3.distance(
      p.point,
      offset === undefined
        ? q.point
        : AutoMovieEngineVector3.add(q.point, offset),
    );
    const dot: number = AutoMovieEngineVector3.dot(p.normal, q.normal);
    if (distance > site || dot >= 0)
      return refuse(
        axis, { a, b, time, distance }, "the displayed contact points must coincide and face each other",
        { subject: a, time, point: p.point },
      );
    const held: number | undefined = material.get(edge);
    if (held === undefined)
      return refuse(
        axis, { a, b, time }, "the named regions have no corresponding material contact",
        { subject: a, time, point: p.point },
      );
    margin = Math.min(margin, held, site - distance);
    if (offset === undefined)
      // The change of the dot of two unit normals is bounded by their total
      // angle travelled. Use that margin without taking an inverse cosine.
      facing = Math.min(facing, AutoMovieEngineMath.adjacentFloat64(-dot, false));
  }
  return { success: true, value: { distance: margin, angle: facing } };

  function readRange(x: IHumanGroupShape, start: number, end: number): ReturnType<typeof refuse> | undefined {
    for (let i: number = start; i < end; ++i) {
      const y: IHumanGroupShape = right.shapes[i]!;
      const yBounds: IAutoMoviePhysicalShapeBounds.IResult = offset === undefined
        ? y.bounds
        : shifted[i] ??= translateHumanGroupBounds(y.bounds, offset);
      const gap: number = sockFaceBoundsGap(x.bounds, yBounds);
      const matching: readonly IHumanGroupPlacedEdge[] = gap <= site && edges.length !== 0
        ? edges.filter((edge): boolean => matches(edge, x, y))
        : NO_EDGES;
      if (gap > 0 && matching.length === 0) {
        margin = Math.min(margin, gap + skin);
        continue;
      }
      const shapeA: ReturnType<typeof AutoMovieEnginePhysics.prepareShapeContact> = x.query.prepared ??= AutoMovieEnginePhysics.prepareShapeContact(x.query.shape);
      const shapeB: ReturnType<typeof AutoMovieEnginePhysics.prepareShapeContact> = y.query.prepared ??= AutoMovieEnginePhysics.prepareShapeContact(y.query.shape);
      const distance = AutoMovieEnginePhysics.readShapePairContact(
        shapeA,
        shapeB,
        x.pose,
        offset === undefined
          ? y.pose
          : {
              ...y.pose,
              position: AutoMovieEngineVector3.add(y.pose.position, offset),
            },
        [x.bounds, yBounds],
      ).distance;
      if (distance < -skin)
        return refuse(
          axis,
          {
            first: { subject: a, bone: x.bone, shape: x.query.shape.id, position: x.pose.position },
            second: { subject: b, bone: y.bone, shape: y.query.shape.id },
            time,
            distance,
          },
          "the placed bodies interpenetrate beyond the film bound",
          { subject: a, time, point: x.pose.position },
        );
      margin = Math.min(margin, distance + skin);
      if (distance <= site)
        for (const edge of matching) {
          const p = edge.a.subject === a ? edge.aSite : edge.bSite;
          const q = edge.a.subject === a ? edge.bSite : edge.aSite;
          if (isOnHumanGroupSurface(p, x.pose, shapeA) && isOnHumanGroupSurface(q, y.pose, shapeB))
            material.set(edge, Math.max(material.get(edge) ?? 0, site - distance));
        }
    }
  }

  function matches(edge: IHumanGroupEdge, x: IHumanGroupShape, y: IHumanGroupShape): boolean {
    return edge.a.subject === a
      ? edge.a.bone === x.bone && edge.b.bone === y.bone
      : edge.b.bone === x.bone && edge.a.bone === y.bone;
  }
}
