import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import type { IHumanOralTransfer } from "./IHumanOralTransfer";
import type { IHumanOralTransferInput } from "./IHumanOralTransferInput";
import { smoothstep5 } from "./smoothstep5";

/**
 * Couple the skin and lining across the thickness of the lips and chin.
 *
 * Follow the affine particle transfer in Taichi v1.7.4, mpm128.substep.
 * The samples here carry displacement, with the jaw's affine part known.
 * For T(x) = (R - I)x about the hinge, scatter d_i - w_i T(p_i) and w_i
 * to the same lattice. Reconstruct the weighted average at p_j by adding
 * the averaged share times T(p_j). This preserves a rigid motion exactly.
 * No velocity integration or material simulation is involved.
 *
 * Use the opening to separate material neighbours from the opposing lip.
 * Average two half-cell-offset quadratic B-spline grids to reduce sensitivity
 * to a sample lying on a cell boundary. See docs/sources/birkholz-2013-vocal-tract.md.
 *
 * @param input The skin in metres, anatomical bounds in millimetres and
 *   unfiltered opening displacement in metres.
 * @returns The transfer over the active skin, or null for an empty patch.
 */
export function prepareHumanOralTransfer(input: IHumanOralTransferInput): IHumanOralTransfer | null {
  const { positions, indices, mouth, lining, liningField, pivot, jawWeights, opening }: typeof input = input;
  // ESTIMATE: use one and a half mucosal thicknesses per lattice cell.
  const cell: number = 1.5 * HUMAN_MOUTH_PRIOR_MUCOSA / 1000;
  const reach: number = 3 * cell;
  const low: number = mouth.menton[1] / 1000;
  const high: number = mouth.subnasale / 1000;
  const width: number = 2 * mouth.width / 1000;
  const hinge: number = mouth.jaw[0] / 1000;
  const attached: Uint8Array = lining.slice();
  if (liningField) {
    for (const v of liningField.vertices) attached[v] = 0;
    for (const v of liningField.crease.keys()) attached[v] = 0;
  }
  const nodes: number[] = [];
  const blend: number[] = [];
  const row: Int32Array = new Int32Array(lining.length).fill(-1);
  for (let v: number = 0; v < lining.length; ++v) {
    const i: number = 3 * v;
    const y: number = positions[i + 1]!;
    const outside: number = lining[v] ? 0 : Math.max(
      hinge - positions[i]!, low - y, y - high, Math.abs(positions[i + 2]!) - width, 0,
    );
    if (outside >= reach) continue;
    row[v] = nodes.length;
    nodes.push(v);
    blend.push(attached[v] ? 0 : smoothstep5(1 - outside / reach));
  }
  if (nodes.length === 0) return null;
  const area: Float64Array = new Float64Array(nodes.length);
  for (let t: number = 0; t < indices.length; t += 3) {
    const a: number = indices[t]!;
    const b: number = indices[t + 1]!;
    const c: number = indices[t + 2]!;
    const i: number = row[a]!;
    const j: number = row[b]!;
    const k: number = row[c]!;
    if (i < 0 || j < 0 || k < 0) continue;
    const x: number = positions[3 * b]! - positions[3 * a]!;
    const y: number = positions[3 * b + 1]! - positions[3 * a + 1]!;
    const z: number = positions[3 * b + 2]! - positions[3 * a + 2]!;
    const u: number = positions[3 * c]! - positions[3 * a]!;
    const v: number = positions[3 * c + 1]! - positions[3 * a + 1]!;
    const w: number = positions[3 * c + 2]! - positions[3 * a + 2]!;
    // Six times the barycentric area. The common factor cancels.
    const mass: number = Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u);
    area[i]! += mass;
    area[j]! += mass;
    area[k]! += mass;
  }
  // Isolated vertices have neither a mass to scatter nor a field to read.
  let size: number = 0;
  for (let i: number = 0; i < nodes.length; ++i) {
    if (area[i] === 0) continue;
    nodes[size] = nodes[i]!;
    area[size] = area[i]!;
    blend[size] = blend[i]!;
    ++size;
  }
  if (size === 0) return null;
  nodes.length = size;
  // Quadratic support has three samples per axis on each of two grids.
  const count: number = 2 * 3 ** 3;
  const columns: Int32Array = new Int32Array(size * count);
  const basis: Float64Array = new Float64Array(columns.length);
  const density: number[] = [];
  const shares: number[] = [];
  const weights: Float64Array = new Float64Array(9);
  const base: Int32Array = new Int32Array(3);
  const chart: Float64Array = new Float64Array(3 * size);
  let extent: number = 0;
  for (let i: number = 0; i < size; ++i) {
    const v: number = nodes[i]!;
    // ESTIMATE: a high finite penalty attracts nearby tissue to the
    // attached lining. Attached samples themselves remain exact.
    if (attached[v]) area[i]! *= 32;
    for (let a: number = 0; a < 3; ++a) {
      const j: number = 3 * v + a;
      // The mean along the straight displacement is invariant to
      // exchanging the two endpoints of the opening.
      const x: number = (positions[j]! - pivot[a]! + opening[j]! / 2) / cell;
      chart[3 * i + a] = x;
      extent = Math.max(extent, Math.abs(x));
    }
  }
  const stride: number = 2 * Math.ceil(extent) + 5;
  for (let phase: number = 0; phase < 2; ++phase) {
    const ids: Map<number, number> = new Map();
    for (let i: number = 0; i < size; ++i) {
      for (let a: number = 0; a < 3; ++a) {
        const u: number = chart[3 * i + a]! + phase / 2;
        base[a] = Math.floor(u - 0.5);
        const t: number = u - base[a]! - 1;
        weights[3 * a] = 0.5 * (0.5 - t) ** 2;
        weights[3 * a + 1] = 0.75 - t * t;
        weights[3 * a + 2] = 0.5 * (0.5 + t) ** 2;
      }
      let k: number = i * count + phase * count / 2;
      const origin: number = (base[0]! * stride + base[1]!) * stride + base[2]!;
      const share: number = jawWeights[nodes[i]!]!;
      for (let x: number = 0; x < 3; ++x)
        for (let y: number = 0; y < 3; ++y) {
          const start: number = origin + (x * stride + y) * stride;
          const xy: number = weights[x]! * weights[3 + y]!;
          for (let z: number = 0; z < 3; ++z, ++k) {
            const key: number = start + z;
            let j: number | undefined = ids.get(key);
            if (j === undefined) {
              j = density.length;
              ids.set(key, j);
              density.push(0);
              shares.push(0);
            }
            const f: number = xy * weights[6 + z]!;
            columns[k] = j;
            basis[k] = f;
            const mass: number = f * area[i]!;
            density[j]! += mass;
            shares[j]! += mass * share;
          }
        }
    }
  }
  const filteredShares: Float64Array = new Float64Array(size);
  const normalizer: Float64Array = Float64Array.from(
    density, (d: number): number => d > 0 ? 0.5 / d : 0,
  );
  for (let j: number = 0; j < shares.length; ++j)
    shares[j]! *= normalizer[j]!;
  for (let i: number = 0; i < size; ++i) {
    if (blend[i] === 0) continue;
    let share: number = 0;
    for (let k: number = count * i; k < count * (i + 1); ++k) {
      const j: number = columns[k]!;
      share += basis[k]! * shares[j]!;
    }
    filteredShares[i] = share;
  }

  const grid: Float64Array = new Float64Array(3 * density.length);
  const rigid: Float64Array = new Float64Array(3 * size);
  const point: number[] = [0, 0, 0];
  const turned: number[] = [0, 0, 0];
  function apply(shift: Float64Array, turn: (p: readonly number[], out: number[]) => void): void {
    grid.fill(0);
    for (let i: number = 0; i < size; ++i) {
      const v: number = nodes[i]!;
      for (let a: number = 0; a < 3; ++a) point[a] = positions[3 * v + a]!;
      turn(point, turned);
      for (let a: number = 0; a < 3; ++a) {
        const d: number = turned[a]! - point[a]!;
        rigid[3 * i + a] = d;
        turned[a] = area[i]! * (shift[3 * v + a]! - jawWeights[v]! * d);
      }
      for (let k: number = count * i; k < count * (i + 1); ++k) {
        const j: number = 3 * columns[k]!;
        const f: number = basis[k]!;
        grid[j]! += f * turned[0]!;
        grid[j + 1]! += f * turned[1]!;
        grid[j + 2]! += f * turned[2]!;
      }
    }
    for (let j: number = 0; j < normalizer.length; ++j) {
      const f: number = normalizer[j]!;
      grid[3 * j]! *= f;
      grid[3 * j + 1]! *= f;
      grid[3 * j + 2]! *= f;
    }
    for (let i: number = 0; i < size; ++i) {
      const weight: number = blend[i]!;
      if (weight === 0) continue;
      const v: number = nodes[i]!;
      const share: number = filteredShares[i]!;
      let x: number = share * rigid[3 * i]!;
      let y: number = share * rigid[3 * i + 1]!;
      let z: number = share * rigid[3 * i + 2]!;
      for (let k: number = count * i; k < count * (i + 1); ++k) {
        const j: number = 3 * columns[k]!;
        const f: number = basis[k]!;
        x += f * grid[j]!;
        y += f * grid[j + 1]!;
        z += f * grid[j + 2]!;
      }
      shift[3 * v]! += weight * (x - shift[3 * v]!);
      shift[3 * v + 1]! += weight * (y - shift[3 * v + 1]!);
      shift[3 * v + 2]! += weight * (z - shift[3 * v + 2]!);
    }
  }
  function bind(write: (vertex: number, share: number) => void): void {
    for (let i: number = 0; i < size; ++i) {
      if (blend[i] === 0) continue;
      const v: number = nodes[i]!;
      const prior: number = jawWeights[v]!;
      write(v, prior + blend[i]! * (filteredShares[i]! - prior));
    }
  }
  return { vertices: nodes, apply, bind };
}
