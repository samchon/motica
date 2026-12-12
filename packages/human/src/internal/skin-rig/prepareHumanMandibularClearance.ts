import { AutoMovieEngineGeometry } from "@automovie/engine";
import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import { smoothstep5 } from "./smoothstep5";

/**
 * Bound soft motion relative to the rigid lower vestibule in speech.
 *
 * At a rest distance g from the attached lining a relative displacement
 * shorter than g cannot reach it. Apply the lip compression law to that
 * length. The wall moves rigidly, so the same distance serves every pose.
 * See docs/sources/birkholz-2013-vocal-tract.md and IPC Toolkit 1.3.1,
 * additive_ccd, initial advancement bound.
 *
 * @param mouth Rest anatomy in millimetres.
 * @param positions Skin positions in metres.
 * @param indices Triangles of the skin including the lining.
 * @param lining One for each lining vertex.
 * @param jawWeights Mandibular weight per vertex.
 * @param free The lining vertices following the free lips.
 * @returns The constraint on the soft displacement, or null without a wall.
 */
export function prepareHumanMandibularClearance(
  mouth: IAutoMovieHumanOralAnatomy,
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  lining: Uint8Array,
  jawWeights: Float64Array,
  free: Int32Array,
): ((
  v: number, point: readonly number[], carried: readonly number[], soft: Float64Array,
  place: (point: readonly number[], out: number[]) => void,
) => void) | null {
  const bound: Uint8Array = lining.slice();
  for (const v of free) bound[v] = 0;
  const remap: Map<number, number> = new Map();
  const vertices: number[] = [];
  const faces: number[] = [];
  const low: number[] = [Infinity, Infinity, Infinity];
  const high: number[] = [-Infinity, -Infinity, -Infinity];
  for (let i: number = 0; i < indices.length; i += 3) {
    const a: number = indices[i]!;
    const b: number = indices[i + 1]!;
    const c: number = indices[i + 2]!;
    if (!bound[a] || !bound[b] || !bound[c] ||
        jawWeights[a] !== 1 || jawWeights[b] !== 1 || jawWeights[c] !== 1) continue;
    for (const v of [a, b, c]) {
      if (!remap.has(v)) {
        remap.set(v, remap.size);
        for (let k: number = 0; k < 3; ++k) {
          const value: number = positions[3 * v + k]!;
          vertices.push(value);
          low[k] = Math.min(low[k]!, value);
          high[k] = Math.max(high[k]!, value);
        }
      }
      faces.push(remap.get(v)!);
    }
  }
  if (!faces.length) return null;
  const nearest: ReturnType<typeof AutoMovieEngineGeometry.createSignedMeshQuery> =
    AutoMovieEngineGeometry.createSignedMeshQuery(
      { positions: vertices, indices: faces, normals: null, uvs: null, skin: null },
      { boundary: "open" },
    );
  interface IDepth {
    gap: number;
    support: number;
  }
  const depths: Map<number, IDepth> = new Map();
  const line: number = mouth.stomion / 1000;
  const height: number = mouth.lower / 1000;
  const moved: number[] = [0, 0, 0];
  return (
    v: number, point: readonly number[], carried: readonly number[], soft: Float64Array,
    place: (point: readonly number[], out: number[]) => void,
  ): void => {
    const i: number = 3 * v;
    const y: number = positions[i + 1]!;
    if (y >= line) return;
    const rigid: readonly number[] = jawWeights[v] === 1 ? carried : moved;
    if (rigid === moved) place(point, moved);
    const dx: number = carried[0]! - rigid[0]! + soft[i]!;
    const dy: number = carried[1]! - rigid[1]! + soft[i + 1]!;
    const dz: number = carried[2]! - rigid[2]! + soft[i + 2]!;
    const travel: number = Math.hypot(dx, dy, dz);
    if (travel === 0) return;
    const reach: number = 2 * travel;
    let depth: IDepth | undefined = depths.get(v);
    if (depth === undefined) {
      for (let k: number = 0; k < 3; ++k) {
        const value: number = positions[i + k]!;
        if (value < low[k]! - reach || value > high[k]! + reach) return;
      }
      depth = {
        gap: nearest([positions[i]!, y, positions[i + 2]!]).distance,
        support: smoothstep5((line - y) / height),
      };
      depths.set(v, depth);
    }
    // Blend back to the requested shift where at most half the gap
    // is consumed. The full bound applies before the shift reaches it.
    const { gap, support }: IDepth = depth;
    if (gap >= reach) return;
    const relief: number = support * smoothstep5(2 - gap / travel) *
      (1 - gap / Math.hypot(gap, travel));
    soft[i]! -= relief * dx;
    soft[i + 1]! -= relief * dy;
    soft[i + 2]! -= relief * dz;
  };
}
