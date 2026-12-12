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
 * The traced curve's geodesic curvature in one side's surface, signed
 * positive where the curve turns toward that side's rail: the inverse radius
 * past which a square offset of the curve stops being regular.
 *
 * An offset of a curve at distance `d` across its surface moves along the
 * curve at `1 - kappa_g d` times the curve's speed, `kappa_g` the curve's
 * geodesic curvature toward the offset, so it stalls at `d = 1 / kappa_g` and
 * runs backward past it, a cusp that folds the blend (Farouki and Neff 1990,
 * analytic properties of offset curves; the cusp stands where the offset
 * distance reaches the radius of curvature). The curvature vector is the
 * intersection curve's own (Ye and Maekawa 1999, differential geometry of
 * intersection curves of two surfaces): the trace's `second`, the implicit
 * second derivative of both surfaces' meeting, less its part along the
 * tangent, over the squared speed. Its component along the unit direction `n
 * x T` square to the curve in the side's tangent plane is the geodesic
 * curvature there. The rail's side of that direction is
 * `AutoMovieEngineSolidRail.at`'s: the part's toward the host's outward normal for
 * a merge and against it for a diff, the host's toward the part's outward
 * normal.
 * Parameter curve: The traced curve and its sides.
 * Parameter p: The traced point.
 * Parameter side: Which surface's rail.
 * Returns: The curvature, 1 per mm; 0 where the speed, the normal or the side
 * vanishes, where the rail solve refuses too.
 */
export function createConstructionWidthsToward(
  curve: IAutoMovieConstructionWidths.ITraced,
  p: IAutoMovieSolidIntersection.IPoint,
  side: "part" | "host",
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const face: IAutoMovieSolidSurface = curve.host.faces[p.face]!;
  const part = curve.part.jet(p.s, p.phi);
  if (!part.success) return part;
  const host = face.jet(p.y, p.theta);
  if (!host.success) return host;
  const a = part.value;
  const b = host.value;
  const speed: number = AutoMovieEngineSolidVector.dot(p.tangent, p.tangent);
  if (speed <= 0) return { success: true, value: 0 };

  // The curve's curvature vector: the second derivative less its tangential part, over the squared speed.
  const along: number = AutoMovieEngineSolidVector.dot(p.second, p.tangent) / speed;
  const k: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    [
      p.second[0] - along * p.tangent[0],
      p.second[1] - along * p.tangent[1],
      p.second[2] - along * p.tangent[2],
    ],
    1 / speed,
  );

  // The side's square direction and the normal the rail turns toward (`AutoMovieEngineSolidRail.at`).
  const own: IAutoMovieSolidSurface.IJet = side === "part" ? a : b;
  const n: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    own.u,
    own.v,
  );
  const d: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    n,
    p.tangent,
  );
  const length: number = AutoMovieEngineSolidVector.norm(d);
  if (length <= 0) return { success: true, value: 0 };
  const target: AutoMovieVector3Tuple =
    side === "part"
      ? AutoMovieEngineSolidVector.scale(
          AutoMovieEngineSolidVector.cross(b.u, b.v),
          face.orientation * (curve.diff ? -1 : 1),
        )
      : AutoMovieEngineSolidVector.scale(
          AutoMovieEngineSolidVector.cross(a.u, a.v),
          curve.part.orientation,
        );
  const facing: number = AutoMovieEngineSolidVector.dot(d, target);
  if (Math.abs(facing) <= 0) return { success: true, value: 0 };
  return {
    success: true,
    value: (AutoMovieEngineSolidVector.dot(k, d) / length) * Math.sign(facing),
  };
}
