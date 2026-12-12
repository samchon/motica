import { COPLANAR_DISTANCE } from "./COPLANAR_DISTANCE";
import { dominantAxis } from "./dominantAxis";
import { dropAxis } from "./dropAxis";
import { segmentsCrossProperly2D } from "./segmentsCrossProperly2D";
import { strictlyInsideTriangle2D } from "./strictlyInsideTriangle2D";

/**
 * True when two triangles lie in one plane and their areas overlap.
 *
 * Coplanarity alone is not a crossing: two triangles can share a plane and sit
 * apart. Overlap is decided in the plane by properly crossing edges or by
 * either triangle strictly containing the other's first corner, which together
 * cover partial overlap and full containment, and both tests are strict so a
 * shared corner or edge is touching, not overlapping. Normals shorter than
 * 1e-15 never count, and plane distances below 1e-9 count as in-plane.
 */
export function coplanarTrianglesOverlap(
  first: number[][],
  second: number[][],
): boolean {
  // The rejection almost every candidate takes, written out as scalars.
  const f0: number[] = first[0]!;
  const f1: number[] = first[1]!;
  const f2: number[] = first[2]!;
  const ux: number = f1[0]! - f0[0]!;
  const uy: number = f1[1]! - f0[1]!;
  const uz: number = f1[2]! - f0[2]!;
  const vx: number = f2[0]! - f0[0]!;
  const vy: number = f2[1]! - f0[1]!;
  const vz: number = f2[2]! - f0[2]!;
  const nx: number = uy * vz - uz * vy;
  const ny: number = uz * vx - ux * vz;
  const nz: number = ux * vy - uy * vx;
  const length: number = Math.hypot(nx, ny, nz);
  if (length < 1e-15) return false;
  for (const point of second)
    if (
      Math.abs(
        ((point[0]! - f0[0]!) * nx +
          (point[1]! - f0[1]!) * ny +
          (point[2]! - f0[2]!) * nz) /
          length,
      ) >= COPLANAR_DISTANCE
    )
      return false;
  const drop: number = dominantAxis([nx, ny, nz]);
  const here: number[][] = first.map((point: number[]): number[] =>
    dropAxis(point, drop),
  );
  const there: number[][] = second.map((point: number[]): number[] =>
    dropAxis(point, drop),
  );
  if (strictlyInsideTriangle2D(here, there[0]!) || strictlyInsideTriangle2D(there, here[0]!))
    return true;
  for (let a: number = 0; a < 3; a++)
    for (let b: number = 0; b < 3; b++)
      if (
        segmentsCrossProperly2D(
          here[a]!,
          here[(a + 1) % 3]!,
          there[b]!,
          there[(b + 1) % 3]!,
        )
      )
        return true;
  return false;
}
