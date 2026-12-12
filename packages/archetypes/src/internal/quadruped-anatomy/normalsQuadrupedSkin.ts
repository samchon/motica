import type { IQuadrupedSkinMesh } from "./IQuadrupedSkinMesh";

/**
 * Each vertex's unit normal at rest: the sum of its triangles' cross products,
 * which weights each face by its area. A ring shared by the side and a dome
 * shades smoothly. A flat cap's own ring takes only the disc's faces, so the
 * cap shades flat.
 *
 * @param mesh The written skin.
 * @returns Normals `[x,y,z,...]`, aligned with the positions.
 */
export function normalsQuadrupedSkin(
  mesh: Pick<IQuadrupedSkinMesh, "positions" | "indices">,
): number[] {
  const p: readonly number[] = mesh.positions;
  const sums: number[] = new Array<number>(p.length).fill(0);
  for (let t: number = 0; t < mesh.indices.length; t += 3) {
    const a: number = mesh.indices[t]! * 3;
    const b: number = mesh.indices[t + 1]! * 3;
    const c: number = mesh.indices[t + 2]! * 3;
    const ux: number = p[b]! - p[a]!;
    const uy: number = p[b + 1]! - p[a + 1]!;
    const uz: number = p[b + 2]! - p[a + 2]!;
    const vx: number = p[c]! - p[a]!;
    const vy: number = p[c + 1]! - p[a + 1]!;
    const vz: number = p[c + 2]! - p[a + 2]!;
    const nx: number = uy * vz - uz * vy;
    const ny: number = uz * vx - ux * vz;
    const nz: number = ux * vy - uy * vx;
    for (const corner of [a, b, c]) {
      sums[corner] = sums[corner]! + nx;
      sums[corner + 1] = sums[corner + 1]! + ny;
      sums[corner + 2] = sums[corner + 2]! + nz;
    }
  }
  for (let v: number = 0; v < sums.length; v += 3) {
    const size: number = Math.hypot(sums[v]!, sums[v + 1]!, sums[v + 2]!);
    if (size > 0) {
      sums[v] = sums[v]! / size;
      sums[v + 1] = sums[v + 1]! / size;
      sums[v + 2] = sums[v + 2]! / size;
    }
  }
  return sums;
}
