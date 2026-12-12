import type {
  IAutoMovieBoundaryFace,
  IAutoMovieDrawingTriangle,
  IAutoMoviePlanarPoint,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { measureDoubledPlanarArea } from "../planar-area/measureDoubledPlanarArea";
import { boundaryFacePoint } from "./boundaryFacePoint";
import { triangulatePolygon } from "./triangulatePolygon";

export function boundaryShellTriangles(
  face: IAutoMovieBoundaryFace,
): IAutoMovieDrawingTriangle[] {
  const outline: readonly IAutoMoviePlanarPoint[] =
    measureDoubledPlanarArea(face.outline) < 0
      ? [...face.outline].reverse()
      : face.outline;
  const caps = triangulatePolygon(outline);
  if (!caps.success) throw new Error(readGeometryFailureReason(caps));
  const near: IAutoMovieVector3[] = outline.map(
    (point: IAutoMoviePlanarPoint): IAutoMovieVector3 =>
      boundaryFacePoint(face, point, 0),
  );
  const far: IAutoMovieVector3[] = outline.map(
    (point: IAutoMoviePlanarPoint): IAutoMovieVector3 =>
      boundaryFacePoint(face, point, face.thickness),
  );
  const triangles: IAutoMovieDrawingTriangle[] = [];
  for (let index: number = 0; index < outline.length; ++index) {
    const next: number = (index + 1) % outline.length;
    triangles.push(
      { a: near[index]!, b: near[next]!, c: far[next]! },
      { a: near[index]!, b: far[next]!, c: far[index]! },
    );
  }
  for (const [first, second, third] of caps.value) {
    triangles.push({ a: far[first]!, b: far[second]!, c: far[third]! });
    triangles.push({ a: near[third]!, b: near[second]!, c: near[first]! });
  }
  return triangles;
}
