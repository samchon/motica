import type { IHumanFaceUnitsRegion } from "./IHumanFaceUnitsRegion";

/**
 * Carry MPFB2's lid weights onto a prepared skin's face as each vertex's share
 * of its head weight, as `splitHumanFaceUnitJaw` carries the jaw's.
 *
 * Each subdivided vertex takes its stencil's sum of HM08's `orbicularis03`
 * (upper lid), `orbicularis04` (lower lid) and head-subtree weights, and each
 * bound vertex the sum of its samples' weighted by the binding. A lid's share
 * is its weight over the head subtree's, which holds both lids. A vertex the
 * binding leaves unbound takes none, and a seam copy takes its bound copy's.
 *
 * Reference: MakeHuman community, MPFB2 d9648f3,
 * `src/mpfb/data/rigs/standard/weights.default.json` (CC0), the
 * `orbicularis03.L`/`.R` and `orbicularis04.L`/`.R` groups.
 *
 * @param region HM08's region bound to the face.
 * @param vertexCount The skin's vertex count.
 * @param coincident The first coincident vertex of each skin vertex.
 * @returns Each vertex's upper and lower lid share.
 */
export function carryHumanFaceUnitLids(
  region: IHumanFaceUnitsRegion,
  vertexCount: number,
  coincident: Int32Array,
): { upper: Float64Array; lower: Float64Array } {
  const { units, subdivision, binding } = region;
  const { stencilStarts, stencilSources, stencilWeights } = subdivision;
  const head: Float64Array = new Float64Array(subdivision.vertexCount);
  const upperLid: Float64Array = new Float64Array(subdivision.vertexCount);
  const lowerLid: Float64Array = new Float64Array(subdivision.vertexCount);
  for (let v: number = 0; v < subdivision.vertexCount; ++v)
    for (let k: number = stencilStarts[v]!; k < stencilStarts[v + 1]!; ++k) {
      const w: number = stencilWeights[k]!;
      const s: number = stencilSources[k]!;
      head[v]! += w * units.head[s]!;
      upperLid[v]! += w * units.upperLid[s]!;
      lowerLid[v]! += w * units.lowerLid[s]!;
    }
  const upper: Float64Array = new Float64Array(vertexCount);
  const lower: Float64Array = new Float64Array(vertexCount);
  const bound: Map<number, number> = new Map();
  binding.vertices.forEach((v: number, n: number): void => {
    let h: number = 0;
    let u: number = 0;
    let l: number = 0;
    for (let k: number = binding.starts[n]!; k < binding.starts[n + 1]!; ++k) {
      const w: number = binding.weights[k]!;
      const s: number = binding.sources[k]!;
      h += w * head[s]!;
      u += w * upperLid[s]!;
      l += w * lowerLid[s]!;
    }
    if (!(h > 0)) return;
    upper[v] = Math.min(1, Math.max(0, u / h));
    lower[v] = Math.min(1, Math.max(0, l / h));
    if (!bound.has(coincident[v]!)) bound.set(coincident[v]!, v);
  });
  for (let u: number = 0; u < vertexCount; ++u) {
    const v: number | undefined = bound.get(coincident[u]!);
    if (v === undefined || v === u) continue;
    upper[u] = upper[v]!;
    lower[u] = lower[v]!;
  }
  return { upper, lower };
}
