import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionWidths,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

/*
 * The turn between the outward normals of the result's two faces at a traced
 * point: the host's outward normal and the part's, turned inward for a diff.
 * Parameter curve: The traced curve and its sides.
 * Parameter p: The point.
 * Returns: The angle, radians in `[0, pi]`.
 */
export function createConstructionWidthsTurn(
  curve: IAutoMovieConstructionWidths.ITraced,
  p: IAutoMovieSolidIntersection.IPoint,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const face: IAutoMovieSolidSurface = curve.host.faces[p.face]!;
  const host = face.jet(p.y, p.theta);
  if (!host.success) return host;
  const part = curve.part.jet(p.s, p.phi);
  if (!part.success) return part;
  const h = host.value;
  const q = part.value;
  const nh: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    AutoMovieEngineSolidVector.cross(h.u, h.v),
    face.orientation,
  );
  const np: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    AutoMovieEngineSolidVector.cross(q.u, q.v),
    curve.part.orientation * (curve.diff ? -1 : 1),
  );
  const c: number = AutoMovieEngineSolidVector.dot(nh, np) / (AutoMovieEngineSolidVector.norm(nh) * AutoMovieEngineSolidVector.norm(np));
  return { success: true, value: Math.acos(Math.max(-1, Math.min(1, c))) };
}
