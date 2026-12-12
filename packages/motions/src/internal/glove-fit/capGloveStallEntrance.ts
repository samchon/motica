import {
  AutoMovieEnginePlanarRegion,
  AutoMovieEngineVector3 as vector,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieMotionError,
  IAutoMoviePlanarPoint,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { measureHumanThreadOpening } from "../apparel/overhead/measureHumanThreadOpening";

/** Close a cuff-side entrance with triangles opposite its selected cloth. */
export function capGloveStallEntrance(
  seam: readonly number[], points: readonly IAutoMovieVector3[],
): IAutoMovieResult<number[], IAutoMovieMotionError | IAutoMovieGeometryError, null> {
  const opening: ReturnType<typeof measureHumanThreadOpening> = measureHumanThreadOpening(points);
  if (!opening.success) return opening;
  const { normal, centre }: NonNullable<typeof opening.value> = opening.value;
  const edge: IAutoMovieVector3 = vector.subtract(points[1]!, points[0]!);
  const x: IAutoMovieVector3 = vector.normalize(
    vector.addScaled(edge, normal, -vector.dot(edge, normal)),
  );
  const y: IAutoMovieVector3 = vector.cross(normal, x);
  const ring: IAutoMoviePlanarPoint[] = points.map(
    (point): IAutoMoviePlanarPoint => {
      const q: IAutoMovieVector3 = vector.subtract(point, centre);
      return { x: vector.dot(q, x), y: vector.dot(q, y) };
    },
  );
  const prepared: ReturnType<typeof AutoMovieEnginePlanarRegion.triangulate> = AutoMovieEnginePlanarRegion.triangulate(
    { outer: ring },
    "glove stall",
  );
  const warnings: readonly (IAutoMovieGeometryError | IAutoMovieMotionError)[] = [
    ...(opening.warnings ?? []),
    ...(prepared.warnings ?? []),
  ];
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  if (!prepared.success) return { ...prepared, ...findings };
  const region: NonNullable<typeof prepared.value> = prepared.value;
  const cap: number[] = [];
  for (let at: number = 0; at < region.triangles.length; at += 3)
    for (const index of [at, at + 2, at + 1])
      cap.push(seam[region.sourceIndices[region.triangles[index]!]!]!);
  return { success: true, value: cap, ...findings };
}
