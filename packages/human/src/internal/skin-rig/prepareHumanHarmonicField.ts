import type { IHumanHarmonicField } from "./IHumanHarmonicField";

/**
 * Prepare the skin's harmonic extension once for all scalar channels.
 *
 * The mouth lining and the outer lid skin use the same discrete Dirichlet
 * problem. Compare PMP 1c0820b1, harmonic_parameterization and laplace_matrix
 * with clamping. Here the fixed values are skin shares on the actual boundary
 * instead of texture coordinates on a circle. Sum the two half cotangents
 * before dropping a negative edge so the solution stays inside the boundary
 * range. Solve (D - W_ff) x = W_fb b by diagonally preconditioned conjugate
 * gradients, as in the original mouth lining solve.
 *
 * @param positions Rest positions in metres.
 * @param indices Triangle vertex indices.
 * @param coincident First vertex at each weld position.
 * @param free One on the canonical vertices to solve.
 * @param fixed Driven copy of a welded boundary vertex, when distinct.
 * @returns The operator or null when no free vertex has a positive edge.
 */
export function prepareHumanHarmonicField(
  positions: readonly number[],
  indices: readonly number[],
  coincident: Int32Array,
  free: Uint8Array,
  fixed?: ReadonlyMap<number, number>,
): IHumanHarmonicField | null {
  const vertexCount: number = positions.length / 3;
  // Cotangent weights of the edges touching a free node, summed per edge.
  const edges: Map<number, number> = new Map();
  function corner(o: number, a: number, b: number): number {
    const ux: number = positions[3 * a]! - positions[3 * o]!;
    const uy: number = positions[3 * a + 1]! - positions[3 * o + 1]!;
    const uz: number = positions[3 * a + 2]! - positions[3 * o + 2]!;
    const vx: number = positions[3 * b]! - positions[3 * o]!;
    const vy: number = positions[3 * b + 1]! - positions[3 * o + 1]!;
    const vz: number = positions[3 * b + 2]! - positions[3 * o + 2]!;
    const cross: number = Math.hypot(
      uy * vz - uz * vy,
      uz * vx - ux * vz,
      ux * vy - uy * vx,
    );
    return cross > 0 ? (ux * vx + uy * vy + uz * vz) / cross : 0;
  }
  function add(a: number, b: number, w: number): void {
    const key: number = a < b ? a * vertexCount + b : b * vertexCount + a;
    edges.set(key, (edges.get(key) ?? 0) + w);
  }
  for (let t: number = 0; t < indices.length; t += 3) {
    const a: number = indices[t]!;
    const b: number = indices[t + 1]!;
    const c: number = indices[t + 2]!;
    const na: number = coincident[a]!;
    const nb: number = coincident[b]!;
    const nc: number = coincident[c]!;
    if (na === nb || nb === nc || nc === na) continue;
    if (free[nb] || free[nc]) add(nb, nc, 0.5 * corner(a, b, c));
    if (free[nc] || free[na]) add(nc, na, 0.5 * corner(b, c, a));
    if (free[na] || free[nb]) add(na, nb, 0.5 * corner(c, a, b));
  }

  // The free nodes' unknowns, their degrees and their free neighbours.
  const unknown: Int32Array = new Int32Array(vertexCount).fill(-1);
  const nodes: number[] = [];
  const degree: number[] = [];
  const count: number[] = [];
  for (const [key, w] of edges) {
    if (w <= 0) continue;
    for (const node of [Math.floor(key / vertexCount), key % vertexCount]) {
      if (free[node] === 0) continue;
      if (unknown[node] === -1) {
        unknown[node] = nodes.length;
        nodes.push(node);
        degree.push(0);
        count.push(0);
      }
      const i: number = unknown[node]!;
      degree[i] = degree[i]! + w;
      count[i] = count[i]! + 1;
    }
  }
  const n: number = nodes.length;
  if (n === 0) return null;
  const offsets: Int32Array = new Int32Array(n + 1);
  for (let i: number = 0; i < n; ++i) offsets[i + 1] = offsets[i]! + count[i]!;
  // A free neighbour by its unknown; a bound one by its node, as -1 - node.
  const neighbour: Int32Array = new Int32Array(offsets[n]!);
  const weight: Float64Array = new Float64Array(offsets[n]!);
  const cursor: Int32Array = offsets.slice(0, n);
  function put(i: number, j: number, w: number): void {
    neighbour[cursor[i]!] = free[j] === 1 ? unknown[j]! : -1 - (fixed?.get(j) ?? j);
    weight[cursor[i]!] = w;
    cursor[i] = cursor[i]! + 1;
  }
  for (const [key, w] of edges) {
    if (w <= 0) continue;
    const a: number = Math.floor(key / vertexCount);
    const b: number = key % vertexCount;
    if (free[a] === 1) put(unknown[a]!, b, w);
    if (free[b] === 1) put(unknown[b]!, a, w);
  }

  function boundary(
    visit: (i: number, vertex: number, weight: number) => void,
  ): void {
    for (let i: number = 0; i < n; ++i)
      for (let e: number = offsets[i]!; e < offsets[i + 1]!; ++e)
        if (neighbour[e]! < 0) visit(i, -1 - neighbour[e]!, weight[e]!);
  }
  function apply(p: Float64Array, out: Float64Array): void {
    for (let i: number = 0; i < n; ++i) {
      let s: number = degree[i]! * p[i]!;
      for (let e: number = offsets[i]!; e < offsets[i + 1]!; ++e) {
        const j: number = neighbour[e]!;
        if (j >= 0) s -= weight[e]! * p[j]!;
      }
      out[i] = s;
    }
  }
  function solve(rhs: Float64Array): Float64Array {
    const x: Float64Array = new Float64Array(n);
    const r: Float64Array = rhs.slice();
    const z: Float64Array = new Float64Array(n);
    let scale: number = 0;
    let rz: number = 0;
    for (let i: number = 0; i < n; ++i) {
      z[i] = r[i]! / degree[i]!;
      scale += r[i]! * r[i]!;
      rz += r[i]! * z[i]!;
    }
    const p: Float64Array = z.slice();
    const q: Float64Array = new Float64Array(n);
    const tolerance: number = 1e-12 * scale;
    for (let iteration: number = 0; iteration < n; ++iteration) {
      apply(p, q);
      let pq: number = 0;
      for (let i: number = 0; i < n; ++i) pq += p[i]! * q[i]!;
      if (!(pq > 0)) break;
      const alpha: number = rz / pq;
      let rr: number = 0;
      let next: number = 0;
      for (let i: number = 0; i < n; ++i) {
        x[i] = x[i]! + alpha * p[i]!;
        r[i] = r[i]! - alpha * q[i]!;
        z[i] = r[i]! / degree[i]!;
        rr += r[i]! * r[i]!;
        next += r[i]! * z[i]!;
      }
      if (rr <= tolerance) break;
      const beta: number = next / rz;
      rz = next;
      for (let i: number = 0; i < n; ++i) p[i] = z[i]! + beta * p[i]!;
    }
    return x;
  }
  return { unknown, nodes, boundary, solve };
}
