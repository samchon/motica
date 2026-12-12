import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMoviePhysicalHullFaces,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  MOTION_KEY_ZERO,
  addMotionKeyFractions,
  compareMotionKeyFractions,
  divideMotionKeyFractions,
  maxMotionKeyFraction,
  multiplyMotionKeyFractions,
  roundMotionKeyFraction,
  scaleMotionKeyFraction,
  subtractMotionKeyFractions,
  toMotionKeyFraction,
  type IMotionKeyFraction,
} from "../internal/exact-polynomials/motionKeyFraction";
import { refuseGeometry } from "../internal/geometry-result/refuseGeometry";
import { AutoMovieEnginePhysicalHullFaces } from "../physics/AutoMovieEnginePhysicalHullFaces";
import { AutoMovieEngineGeometry } from "./AutoMovieEngineGeometry";

/*
 * Voronoi clipping adapted to exact local coordinates from Bullet's
 * VoronoiFractureDemo, copyright (c) 2011 Alain Ducharme.
 *
 * Bullet Continuous Collision Detection and Physics Library
 * Copyright (c) 2003-2006 Erwin Coumans  https://bulletphysics.org
 *
 * This software is provided 'as-is', without any express or implied warranty.
 * In no event will the authors be held liable for any damages arising from the
 * use of this software.
 * Permission is granted to anyone to use this software for any purpose,
 * including commercial applications, and to alter it and redistribute it
 * freely, subject to the following restrictions:
 *
 * 1. The origin of this software must not be misrepresented; you must not
 *    claim that you wrote the original software. If you use this software in
 *    a product, an acknowledgment in the product documentation would be
 *    appreciated but is not required.
 * 2. Altered source versions must be plainly marked as such, and must not be
 *    misrepresented as being the original software.
 * 3. This notice may not be removed or altered from any source distribution.
 */

type Scalar = IMotionKeyFraction;

interface IPoint {
  x: Scalar;
  y: Scalar;
  z: Scalar;
}

interface IPlane {
  normal: IPoint;
  offset: Scalar;
}

interface INeighbor {
  index: number;
  plane: IPlane;
  squared: Scalar;
}

/** Prepare deterministic convex fragments before their displayed motion. */
export namespace AutoMovieEngineConvexFracture {
  /** One closed shard of the source hull. */
  export interface IShard {
    /** Ordinal of the site that owns this shard. */
    readonly site: number;
    /** Outward mesh in the source hull's local metre frame. */
    readonly mesh: IAutoMovieMesh;
  }

  /**
   * Partition a convex hull into the bounded Voronoi cells of its sites.
   *
   * Process bisectors in distance order. Each clips the current vertices and
   * introduces only intersections containing the new plane. A site at least
   * twice the distance of the current cell's farthest corner cannot cut it.
   * Bisector side tests, intersections and this cutoff use exact rationals.
   * Vertex positions are rounded once for the standard mesh builder. A
   * represented corner must remain inside its source hull and site cell.
   *
   * @param corners Finite shape-local points defining the convex hull, metres.
   * @param sites Distinct finite sites on or inside the hull, in the same frame.
   * @returns Closed shards in site order and findings from unresolved cells.
   *   Their shared faces belong to both cells without overlapping volume.
   * @see https://github.com/bulletphysics/bullet3/blob/d3afe76132fc76b0f9b2359cbaef47a3766e7fbb/examples/VoronoiFracture/VoronoiFractureDemo.cpp
   */
  export function partition(
    corners: readonly IAutoMovieVector3[],
    sites: readonly IAutoMovieVector3[],
  ): IAutoMovieResult<IShard[], IAutoMovieGeometryError, IShard[] | null> {
    if (sites.length === 0)
      return refuseGeometry("mesh", "Convex fracture needs at least one site.", {
        path: "$input.sites",
        value: sites,
      });
    const hull: IAutoMoviePhysicalHullFaces.IHull =
      AutoMovieEnginePhysicalHullFaces.build(corners);
    if (hull.faces.length === 0)
      return refuseGeometry("mesh", "Convex fracture needs a hull with positive volume.", {
        path: "$input.corners",
        value: corners,
      });
    const authored: Map<IAutoMovieVector3, IPoint> = new Map();
    for (const corner of corners) authored.set(corner, exactPoint(corner));
    const planes: IPlane[] = [];
    for (const face of hull.faces) {
      const plane = supportPlane(face, authored);
      if (!plane.success) return plane;
      planes.push(plane.value);
    }
    for (const [point, exact] of authored)
      if (planes.some((plane: IPlane): boolean => side(plane, exact) > 0))
        return refuseGeometry("mesh", "A convex fracture face does not support the input hull.", {
          path: "$input.corners",
          value: point,
        });

    const seeds: IPoint[] = sites.map(exactPoint);
    const keys: Set<string> = new Set();
    for (const [site, seed] of seeds.entries()) {
      const key: string = pointKey(seed);
      if (keys.has(key))
        return refuseGeometry("mesh", "Convex fracture sites must be distinct.", {
          path: `$input.sites[${site}]`,
          value: sites[site],
        });
      if (planes.some((plane: IPlane): boolean => side(plane, seed) > 0))
        return refuseGeometry("mesh", "A convex fracture site lies outside the source hull.", {
          path: `$input.sites[${site}]`,
          value: sites[site],
        });
      keys.add(key);
    }

    const vertices: IPoint[] = hull.vertices.map(
      (point: IAutoMovieVector3): IPoint => authored.get(point)!,
    );
    const shards: IShard[] = [];
    const errors: IAutoMovieGeometryError[] = [];
    for (const [site, seed] of seeds.entries()) {
      const clipped = clipCell(planes, vertices, seeds, site, seed);
      if (!clipped.success) {
        errors.push(...clipped.errors);
        continue;
      }
      const mesh: IAutoMovieMesh = AutoMovieEngineGeometry.buildConvexHull(clipped.value);
      const report = AutoMovieEngineGeometry.inspectMeshTopology(mesh);
      if (!report.watertight || report.degenerate !== 0 || !(report.volume > 0)) {
        errors.push(...refuseGeometry("mesh", "A convex fracture cell did not produce a closed shard.", {
          path: `$input.sites[${site}]`,
          value: sites[site],
        }).errors);
        continue;
      }
      shards.push({ site, mesh });
    }
    if (errors.length !== 0)
      return { success: false, value: shards.length === 0 ? null : shards, errors };
    return { success: true, value: shards };
  }
}

function supportPlane(
  face: IAutoMoviePhysicalHullFaces.IFace,
  authored: ReadonlyMap<IAutoMovieVector3, IPoint>,
): IAutoMovieResult<IPlane, IAutoMovieGeometryError, null> {
  const origin: IPoint = authored.get(face.loop[0]!)!;
  const axis: IPoint = subtract(authored.get(face.loop[1]!)!, origin);
  for (let i: number = 2; i < face.loop.length; i++) {
    const normal: IPoint = cross(
      axis,
      subtract(authored.get(face.loop[i]!)!, origin),
    );
    if (dot(normal, normal).numerator === 0n) continue;
    const plane: IPlane = { normal, offset: dot(normal, origin) };
    if (
      face.loop.some(
        (point: IAutoMovieVector3): boolean =>
          side(plane, authored.get(point)!) !== 0,
      )
    )
      return refuseGeometry("mesh", "Convex fracture requires planar supporting faces.", {
        path: "$input.corners",
        value: face.loop,
      });
    return { success: true, value: plane };
  }
  return refuseGeometry("mesh",
    "Convex fracture requires supporting faces of positive area.",
    { path: "$input.corners", value: face.loop },
  );
}

function clipCell(
  hull: readonly IPlane[],
  corners: IPoint[],
  sites: readonly IPoint[],
  site: number,
  seed: IPoint,
): IAutoMovieResult<IAutoMovieVector3[], IAutoMovieGeometryError, null> {
  const neighbors: INeighbor[] = [];
  for (const [index, other] of sites.entries()) {
    if (index === site) continue;
    const normal: IPoint = subtract(other, seed);
    const squared: Scalar = dot(normal, normal);
    neighbors.push({
      index,
      plane: {
        normal,
        offset: addMotionKeyFractions(
          dot(normal, seed),
          scaleMotionKeyFraction(squared, 1n, 2n),
        ),
      },
      squared,
    });
  }
  neighbors.sort(
    (a: INeighbor, b: INeighbor): number =>
      compareMotionKeyFractions(a.squared, b.squared) || a.index - b.index,
  );
  let planes: IPlane[] = hull.slice();
  let vertices: IPoint[] = corners;
  let reach: Scalar = cellReach(vertices, seed);
  for (const neighbor of neighbors) {
    if (compareMotionKeyFractions(neighbor.squared, reach) >= 0) break;
    const plane: IPlane = neighbor.plane;
    const outside: number = vertices.findIndex(
      (point: IPoint): boolean => side(plane, point) > 0,
    );
    if (outside < 0) continue;
    vertices = clipVertices(planes, vertices, plane, outside);
    planes.push(plane);
    planes = planes.filter((boundary: IPlane): boolean =>
      vertices.some((point: IPoint): boolean => side(boundary, point) === 0),
    );
    reach = cellReach(vertices, seed);
  }
  const roundedVertices: IAutoMovieVector3[] = [];
  for (const point of vertices) {
    const rounded: IAutoMovieVector3 = roundedPoint(point);
    const represented: IPoint = exactPoint(rounded);
    if (
      hull.some((plane: IPlane): boolean => side(plane, represented) > 0) ||
      neighbors.some(
        ({ plane }: INeighbor): boolean => side(plane, represented) > 0,
      )
    )
      return refuseGeometry("mesh", "Convex fracture rounding moves a corner outside its cell.", {
        path: `$input.sites[${site}]`,
        value: rounded,
      });
    roundedVertices.push(rounded);
  }
  return { success: true, value: roundedVertices };
}

function clipVertices(
  planes: readonly IPlane[],
  corners: readonly IPoint[],
  plane: IPlane,
  outside: number,
): IPoint[] {
  const vertices: Map<string, IPoint> = new Map();
  function keep(point: IPoint): void {
    vertices.set(pointKey(point), point);
  }
  for (let i: number = 0; i < corners.length; i++)
    if (i < outside || (i > outside && side(plane, corners[i]!) <= 0))
      keep(corners[i]!);
  for (let i: number = 0; i < planes.length; i++)
    for (let j: number = i + 1; j < planes.length; j++) {
      const point: IPoint | undefined = intersect(
        plane,
        planes[i]!,
        planes[j]!,
      );
      if (point === undefined) continue;
      if (
        planes.every((boundary: IPlane): boolean => side(boundary, point) <= 0)
      )
        keep(point);
    }
  return [...vertices.values()];
}

function intersect(a: IPlane, b: IPlane, c: IPlane): IPoint | undefined {
  const bc: IPoint = cross(b.normal, c.normal);
  const determinant: Scalar = dot(a.normal, bc);
  if (determinant.numerator === 0n) return undefined;
  const ca: IPoint = cross(c.normal, a.normal);
  const ab: IPoint = cross(a.normal, b.normal);
  function coordinate(key: keyof IPoint): Scalar {
    return divideMotionKeyFractions(
      addMotionKeyFractions(
        addMotionKeyFractions(
          multiplyMotionKeyFractions(a.offset, bc[key]),
          multiplyMotionKeyFractions(b.offset, ca[key]),
        ),
        multiplyMotionKeyFractions(c.offset, ab[key]),
      ),
      determinant,
    );
  }
  return { x: coordinate("x"), y: coordinate("y"), z: coordinate("z") };
}

function cellReach(vertices: readonly IPoint[], seed: IPoint): Scalar {
  let furthest: Scalar = MOTION_KEY_ZERO;
  for (const point of vertices) {
    const vector: IPoint = subtract(point, seed);
    furthest = maxMotionKeyFraction(furthest, dot(vector, vector));
  }
  return scaleMotionKeyFraction(furthest, 4n);
}

function side(plane: IPlane, point: IPoint): number {
  return compareMotionKeyFractions(dot(plane.normal, point), plane.offset);
}

function dot(a: IPoint, b: IPoint): Scalar {
  return addMotionKeyFractions(
    addMotionKeyFractions(
      multiplyMotionKeyFractions(a.x, b.x),
      multiplyMotionKeyFractions(a.y, b.y),
    ),
    multiplyMotionKeyFractions(a.z, b.z),
  );
}

function cross(a: IPoint, b: IPoint): IPoint {
  return {
    x: subtractMotionKeyFractions(
      multiplyMotionKeyFractions(a.y, b.z),
      multiplyMotionKeyFractions(a.z, b.y),
    ),
    y: subtractMotionKeyFractions(
      multiplyMotionKeyFractions(a.z, b.x),
      multiplyMotionKeyFractions(a.x, b.z),
    ),
    z: subtractMotionKeyFractions(
      multiplyMotionKeyFractions(a.x, b.y),
      multiplyMotionKeyFractions(a.y, b.x),
    ),
  };
}

function subtract(a: IPoint, b: IPoint): IPoint {
  return {
    x: subtractMotionKeyFractions(a.x, b.x),
    y: subtractMotionKeyFractions(a.y, b.y),
    z: subtractMotionKeyFractions(a.z, b.z),
  };
}

function exactPoint(point: IAutoMovieVector3): IPoint {
  return {
    x: toMotionKeyFraction(point.x),
    y: toMotionKeyFraction(point.y),
    z: toMotionKeyFraction(point.z),
  };
}

function roundedPoint(point: IPoint): IAutoMovieVector3 {
  return {
    x: roundMotionKeyFraction(point.x),
    y: roundMotionKeyFraction(point.y),
    z: roundMotionKeyFraction(point.z),
  };
}

function pointKey({ x, y, z }: IPoint): string {
  return `${x.numerator}/${x.denominator},${y.numerator}/${y.denominator},${z.numerator}/${z.denominator}`;
}
