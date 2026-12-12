import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePlanarGeometry,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMoviePlanarPoint,
  IAutoMoviePropBox,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ITrouserTube } from "./ITrouserTube";
import type { Projection } from "./Projection";
import { addToBox } from "./addToBox";
import { emptyBox } from "./emptyBox";
import { refuse } from "./refuse";
import { vertex } from "./vertex";

/** Find a cylinder the material walls leave open between its linear steps. */
export function prepareTube(
  indices: readonly number[],
  waist: readonly number[],
  cuff: readonly number[],
  project: Projection,
  offset: number,
  clothKeys: ReadonlyMap<number, readonly number[]>,
): IAutoMovieResult<ITrouserTube, IAutoMovieMotionError, null> {
  const origin: IAutoMoviePlanarPoint = { x: 0, y: 0 };
  const polygon: typeof AutoMovieEnginePlanarGeometry = AutoMovieEnginePlanarGeometry;
  let radius: number = Infinity;
  let min: number = Infinity;
  let max: number = -Infinity;
  const triangles: number[][] = Array.from(
    { length: indices.length / 3 },
    (_, i): number[] => indices.slice(i * 3, i * 3 + 3),
  );
  const walls: IAutoMoviePropBox[] = triangles.map(emptyBox);
  let prior: { vertices: readonly IAutoMovieVector3[]; margin: number } | undefined;
  for (const [time, positions] of clothKeys) {
    const vertices: IAutoMovieVector3[] = [];
    let travel: number = 0;
    for (let i: number = 0; i < positions.length / 3; ++i) {
      const point: IAutoMovieVector3 = project(vertex(positions, i));
      const previous: IAutoMovieVector3 | undefined = prior?.vertices[i];
      if (previous !== undefined)
        travel = Math.max(travel, Math.hypot(point.x - previous.x, point.y - previous.y));
      vertices.push(point);
      min = Math.min(min, point.z);
      max = Math.max(max, point.z);
    }
    if (!polygon.pointInPolygon(origin, waist.map((index) => vertices[index]!)) ||
      !polygon.pointInPolygon(origin, cuff.map((index) => vertices[index]!)))
      return refuse("affordance", "opening", offset + time, "the selected cuff line must stay inside both openings");
    let margin: number = Infinity;
    for (const [i, face] of triangles.entries()) {
      const wall: IAutoMoviePropBox = walls[i]!;
      const triangle: IAutoMovieVector3[] = face.map((index: number) => {
        const point: IAutoMovieVector3 = vertices[index]!;
        addToBox(wall, point);
        return { x: point.x, y: point.y, z: 0 };
      });
      if (polygon.pointInPolygon(origin, triangle)) margin = 0;
      for (const [edge, first] of triangle.entries()) {
        const last: IAutoMovieVector3 = triangle[(edge + 1) % 3]!;
        margin = Math.min(margin, AutoMovieEngineMath.preparePointSegmentDistance(first, last)({ x: 0, y: 0, z: 0 }));
      }
    }
    // Every projected triangle moves by at most the greatest movement of its
    // vertices. The nearer linear endpoint is at most half an interval away.
    radius = Math.min(radius, Math.min(margin, prior?.margin ?? margin) - travel / 2);
    prior = { vertices, margin };
  }
  if (radius <= AutoMovieEngineFilmTolerance.SITE)
    return refuse("affordance", "opening", radius, "the cloth walls leave no clear straight trouser passage");
  const margin: number = AutoMovieEngineFilmTolerance.REFINEMENT;
  for (const wall of walls) {
    addToBox(wall, {
      x: wall.min.x - margin,
      y: wall.min.y - margin,
      z: wall.min.z - margin,
    });
    addToBox(wall, {
      x: wall.max.x + margin,
      y: wall.max.y + margin,
      z: wall.max.z + margin,
    });
  }
  return { success: true, value: { min, max, radius, walls, triangles } };
}
