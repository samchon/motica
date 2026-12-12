import type {
  IAutoMovieMotionGroundFit,
  IAutoMovieVector3,
} from "@automovie/interface";

import { COLLINEAR } from "./COLLINEAR";
import { refuseEmptyGroundFit } from "./refuseEmptyGroundFit";

/**
 * The least-squares height plane `y = a + b x + c z` through world points.
 */
export function groundFitPlane(
  points: readonly IAutoMovieVector3[],
): IAutoMovieMotionGroundFit.IResult<IAutoMovieMotionGroundFit.IPlane> {
  if (points.length === 0)
    return refuseEmptyGroundFit("$input");
  let cx: number = 0;
  let cy: number = 0;
  let cz: number = 0;
  for (const p of points) {
    cx += p.x;
    cy += p.y;
    cz += p.z;
  }
  cx /= points.length;
  cy /= points.length;
  cz /= points.length;
  let xx: number = 0;
  let xz: number = 0;
  let zz: number = 0;
  let xy: number = 0;
  let zy: number = 0;
  for (const p of points) {
    const dx: number = p.x - cx;
    const dy: number = p.y - cy;
    const dz: number = p.z - cz;
    xx += dx * dx;
    xz += dx * dz;
    zz += dz * dz;
    xy += dx * dy;
    zy += dz * dy;
  }
  const spread: number = xx + zz;
  const determinant: number = xx * zz - xz * xz;
  let sx: number = 0;
  let sz: number = 0;
  if (determinant > COLLINEAR * spread * spread) {
    sx = (xy * zz - zy * xz) / determinant;
    sz = (zy * xx - xy * xz) / determinant;
  } else if (spread > 0) {
    // The plan positions lie on a line: its direction is the scatter
    // matrix's principal axis, read from its larger row.
    const ex: number = xx >= zz ? xx : xz;
    const ez: number = xx >= zz ? xz : zz;
    const norm: number = Math.hypot(ex, ez);
    const ux: number = ex / norm;
    const uz: number = ez / norm;
    const along: number =
      (xy * ux + zy * uz) / (xx * ux * ux + 2 * xz * ux * uz + zz * uz * uz);
    sx = along * ux;
    sz = along * uz;
  }
  const length: number = Math.hypot(sx, 1, sz);
  return {
    success: true,
    value: {
      point: { x: cx, y: cy, z: cz },
      normal: { x: -sx / length, y: 1 / length, z: -sz / length },
      slope: { x: sx, z: sz },
    },
  };
}
