import type {
  IAutoMovieGeometryError,
  IAutoMoviePlanarPoint,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { planarRegionFailure } from "../planar-region/planarRegionFailure";
import { measureDoubledPlanarArea } from "../planar-area/measureDoubledPlanarArea";
import { cornerTriangle } from "./cornerTriangle";
import { coverAt } from "./coverAt";
import { inTriangle } from "./inTriangle";
import { scoreCorner } from "./scoreCorner";
import { turnAt } from "./turnAt";

export function triangulatePolygon(
  polygon: readonly IAutoMoviePlanarPoint[],
): IAutoMovieResult<[number, number, number][], IAutoMovieGeometryError, null> {
  if (polygon.length < 3)
    return refuseGeometry(
      "mesh",
      `a polygon needs at least 3 corners to triangulate, but had ${polygon.length}`,
      { path: "$input.polygon", value: polygon },
    );
  const failure = planarRegionFailure({ outer: polygon }, "polygon");
  if (failure !== null)
    return {
      ...failure,
      errors: failure.errors.map((finding) => ({ ...finding, path: "$input.polygon" })),
    };
  // Walked counter-clockwise whatever the authored winding, because the turn
  // test reads a positive turn as convex.
  const ring: number[] = polygon.map(
    (_: IAutoMoviePlanarPoint, index: number): number => index,
  );
  if (measureDoubledPlanarArea(polygon) < 0) ring.reverse();
  const turns: number[] = ring.map((_: number, index: number): number =>
    turnAt(polygon, ring, index),
  );
  const covers: number[] = ring.map((_: number, index: number): number =>
    coverAt(polygon, ring, index),
  );
  const triangles: Array<[number, number, number]> = [];
  while (ring.length > 3) {
    const size: number = ring.length;
    let pick: number = 0;
    let best: number = scoreCorner(turns[0]!, covers[0]!);
    for (let index: number = 1; index < size; ++index) {
      const candidate: number = scoreCorner(turns[index]!, covers[index]!);
      if (candidate > best) {
        best = candidate;
        pick = index;
      }
    }
    const previous: number = (pick + size - 1) % size;
    const next: number = (pick + 1) % size;
    triangles.push([ring[previous]!, ring[pick]!, ring[next]!]);
    // The clipped corner leaves every triangle that counted it. Only the two
    // neighbours' triangles change shape, so only they are recounted below.
    const clipped: IAutoMoviePlanarPoint = polygon[ring[pick]!]!;
    for (let index: number = 0; index < size; ++index) {
      if (index === pick || index === previous || index === next) continue;
      if (inTriangle(clipped, ...cornerTriangle(polygon, ring, index)))
        --covers[index];
    }
    ring.splice(pick, 1);
    turns.splice(pick, 1);
    covers.splice(pick, 1);
    for (const neighbour of [
      pick === 0 ? ring.length - 1 : pick - 1,
      pick % ring.length,
    ]) {
      turns[neighbour] = turnAt(polygon, ring, neighbour);
      covers[neighbour] = coverAt(polygon, ring, neighbour);
    }
  }
  triangles.push([ring[0]!, ring[1]!, ring[2]!]);
  return { success: true, value: triangles };
}
