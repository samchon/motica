import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * Normalized sum of the area-weighted normals of the triangles around each
 * vertex. A caller may supply the normal for vertices outside its triangles.
 */
export function vertexNormals(
  positions: number[],
  indices: number[],
  unusedVertexNormal?: IAutoMovieVector3,
): number[] {
  const normals: number[] = new Array<number>(positions.length).fill(0);
  for (let index: number = 0; index < indices.length; index += 3) {
    const a: number = indices[index]! * 3;
    const b: number = indices[index + 1]! * 3;
    const c: number = indices[index + 2]! * 3;
    const abx: number = positions[b]! - positions[a]!;
    const aby: number = positions[b + 1]! - positions[a + 1]!;
    const abz: number = positions[b + 2]! - positions[a + 2]!;
    const acx: number = positions[c]! - positions[a]!;
    const acy: number = positions[c + 1]! - positions[a + 1]!;
    const acz: number = positions[c + 2]! - positions[a + 2]!;
    const nx: number = aby * acz - abz * acy;
    const ny: number = abz * acx - abx * acz;
    const nz: number = abx * acy - aby * acx;
    for (const offset of [a, b, c]) {
      normals[offset] += nx;
      normals[offset + 1] += ny;
      normals[offset + 2] += nz;
    }
  }
  for (let index: number = 0; index < normals.length; index += 3) {
    const length: number = Math.hypot(
      normals[index]!,
      normals[index + 1]!,
      normals[index + 2]!,
    );
    if (length === 0 && unusedVertexNormal !== undefined) {
      normals[index] = unusedVertexNormal.x;
      normals[index + 1] = unusedVertexNormal.y;
      normals[index + 2] = unusedVertexNormal.z;
    } else {
      normals[index] /= length;
      normals[index + 1] /= length;
      normals[index + 2] /= length;
    }
  }
  return normals;
}
