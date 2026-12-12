/**
 * Prepare the storing of a skin's morph targets from their vertex shifts.
 *
 * A target lists every vertex of a triangle with a moved corner, a moved
 * vertex with its shift and every other with none. Its normal delta is the
 * moved surface's area-weighted vertex normal, the rest normals' rule, minus
 * the rest normal, so the shading follows the shape the target makes. The
 * triangles round each vertex are gathered once and serve every target.
 *
 * A target the skinning turns as it applies, a corrective stored by the
 * skinning's inverse (Lewis, Cordner and Fong 2000), takes its normal from
 * the posed surface it makes instead, carried back by the same inverse: the
 * renderer adds the normal delta to the rest normal and turns the sum with
 * the vertex's skinning, so the delta that shades the posed surface is that
 * surface's normal turned back, less the rest normal. The rest-frame shape
 * of such a target, the rest positions plus shifts that undo a blend whose
 * weight varies across the skin, is no surface anyone sees.
 *
 * @param mesh The skin's rest positions, area-weighted unit normals and
 *   triangles.
 * @returns For a shift per vertex and the vertices it moves, and for a
 *   target the skinning turns its posed surface by vertex and the inverse
 *   that carries a normal back to the rest frame, the target's ascending
 *   indices, position deltas and normal deltas; the caller clears its shifts.
 */
export function prepareHumanSkinTargetShape(mesh: {
  positions: ArrayLike<number>;
  normals: ArrayLike<number>;
  indices: ArrayLike<number>;
}): (
  shift: Float64Array,
  moved: readonly number[],
  pose?: {
    at: (v: number, out: number[]) => void;
    back: (v: number, normal: readonly number[], out: number[]) => void;
  },
) => { indices: number[]; positions: number[]; normals: number[] } {
  const vertexCount: number = mesh.positions.length / 3;
  const triangleCount: number = mesh.indices.length / 3;
  const fanStarts: Int32Array = new Int32Array(vertexCount + 1);
  for (let k: number = 0; k < 3 * triangleCount; ++k)
    ++fanStarts[mesh.indices[k]! + 1]!;
  for (let v: number = 0; v < vertexCount; ++v)
    fanStarts[v + 1]! += fanStarts[v]!;
  const fans: Int32Array = new Int32Array(3 * triangleCount);
  const next: Int32Array = fanStarts.slice(0, vertexCount);
  for (let k: number = 0; k < 3 * triangleCount; ++k)
    fans[next[mesh.indices[k]!]!++] = Math.floor(k / 3);
  const turned: Uint8Array = new Uint8Array(vertexCount);
  const stamps: Int32Array = new Int32Array(triangleCount);
  let stamp: number = 0;
  const accumulated: Float64Array = new Float64Array(3 * vertexCount);
  const posed: Float64Array = new Float64Array(3 * vertexCount);
  const posedStamps: Int32Array = new Int32Array(vertexCount);
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  const sum: number[] = [0, 0, 0];
  return (
    shift: Float64Array,
    moved: readonly number[],
    pose?: {
      at: (v: number, out: number[]) => void;
      back: (v: number, normal: readonly number[], out: number[]) => void;
    },
  ): { indices: number[]; positions: number[]; normals: number[] } => {
    // A corner's posed position is computed once per call.
    const corner = (v: number, out: number[]): void => {
      if (pose === undefined) {
        for (let k: number = 0; k < 3; ++k)
          out[k] = mesh.positions[3 * v + k]! + shift[3 * v + k]!;
        return;
      }
      if (posedStamps[v] !== stamp) {
        posedStamps[v] = stamp;
        pose.at(v, out);
        for (let k: number = 0; k < 3; ++k) posed[3 * v + k] = out[k]!;
        return;
      }
      for (let k: number = 0; k < 3; ++k) out[k] = posed[3 * v + k]!;
    };
    const turnedVertices: number[] = [];
    for (const v of moved)
      for (let q: number = fanStarts[v]!; q < fanStarts[v + 1]!; ++q)
        for (let k: number = 3 * fans[q]!; k < 3 * fans[q]! + 3; ++k) {
          const u: number = mesh.indices[k]!;
          if (turned[u] === 1) continue;
          turned[u] = 1;
          turnedVertices.push(u);
        }
    ++stamp;
    for (const u of turnedVertices)
      for (let q: number = fanStarts[u]!; q < fanStarts[u + 1]!; ++q) {
        const t: number = fans[q]!;
        if (stamps[t] === stamp) continue;
        stamps[t] = stamp;
        corner(mesh.indices[3 * t]!, a);
        corner(mesh.indices[3 * t + 1]!, b);
        corner(mesh.indices[3 * t + 2]!, c);
        const abx: number = b[0]! - a[0]!;
        const aby: number = b[1]! - a[1]!;
        const abz: number = b[2]! - a[2]!;
        const acx: number = c[0]! - a[0]!;
        const acy: number = c[1]! - a[1]!;
        const acz: number = c[2]! - a[2]!;
        const nx: number = aby * acz - abz * acy;
        const ny: number = abz * acx - abx * acz;
        const nz: number = abx * acy - aby * acx;
        for (let k: number = 3 * t; k < 3 * t + 3; ++k) {
          const v: number = mesh.indices[k]!;
          if (turned[v] === 0) continue;
          accumulated[3 * v]! += nx;
          accumulated[3 * v + 1]! += ny;
          accumulated[3 * v + 2]! += nz;
        }
      }

    turnedVertices.sort((a: number, b: number): number => a - b);
    const positions: number[] = new Array<number>(3 * turnedVertices.length);
    const normals: number[] = new Array<number>(3 * turnedVertices.length);
    turnedVertices.forEach((v: number, r: number): void => {
      sum[0] = accumulated[3 * v]!;
      sum[1] = accumulated[3 * v + 1]!;
      sum[2] = accumulated[3 * v + 2]!;
      if (pose !== undefined) pose.back(v, sum, a);
      else for (let k: number = 0; k < 3; ++k) a[k] = sum[k]!;
      const x: number = a[0]!;
      const y: number = a[1]!;
      const z: number = a[2]!;
      const length: number = Math.hypot(x, y, z);
      const scale: number = length > 1e-12 ? 1 / length : 0;
      for (let k: number = 0; k < 3; ++k)
        positions[3 * r + k] = shift[3 * v + k]!;
      normals[3 * r] = length > 1e-12 ? x * scale - mesh.normals[3 * v]! : 0;
      normals[3 * r + 1] =
        length > 1e-12 ? y * scale - mesh.normals[3 * v + 1]! : 0;
      normals[3 * r + 2] =
        length > 1e-12 ? z * scale - mesh.normals[3 * v + 2]! : 0;
    });
    for (const v of turnedVertices) {
      turned[v] = 0;
      accumulated.fill(0, 3 * v, 3 * v + 3);
    }
    return { indices: turnedVertices, positions, normals };
  };
}
