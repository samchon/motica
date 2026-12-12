import type {
  AutoMovieSkinJoint,
  IAutoMovieHumanSkinWeightBinding,
} from "@automovie/interface";

import { truncateAndNormalizeWeights } from "../skin-rig/truncateAndNormalizeWeights";
import type { IHumanFaceUnitsRegion } from "./IHumanFaceUnitsRegion";

/**
 * Split a prepared skin's face between the head and the jaw by MPFB2's
 * weights, carried from HM08 through the face's binding as MPFB2's
 * `ClothesService.interpolate_weights` carries a base mesh's weights to a
 * proxy.
 *
 * Each subdivided vertex takes its stencil's sum of HM08's weights of the
 * head bone's subtree and of the jaw bone's subtree, and each bound vertex the
 * sum of its samples' weighted by the binding. The jaw's share is their ratio:
 * the skin keeps its own weight of the two bones together, which the neck's
 * ramp sets, and divides it between them by that share. The binding keeps the
 * lips apart (`bindHumanFaceUnits`), so the upper lip takes the head's share
 * of HM08's upper lip and the lower lip the jaw's of its lower one. A vertex
 * whose samples no target moves stays unbound, where MPFB2 gives the jaw
 * nothing, and keeps the head. Seam copies take their bound copy's weights.
 *
 * Reference: MakeHuman community, MPFB2 d9648f3,
 * `src/mpfb/services/clothesservice.py` L465, `interpolate_weights` (GPL-3,
 * read as an algorithm only); `src/mpfb/data/rigs/standard/weights.default.json`
 * (CC0).
 *
 * @param region HM08's region bound to the face.
 * @param palette The skin's joints.
 * @param coincident The first coincident vertex of each skin vertex.
 * @param boneIndices Four palette indices per vertex, rewritten.
 * @param weights Four weights per vertex, rewritten.
 */
export function splitHumanFaceUnitJaw(
  region: IHumanFaceUnitsRegion,
  palette: readonly AutoMovieSkinJoint[],
  coincident: Int32Array,
  boneIndices: number[],
  weights: number[],
): void {
  const head: number = palette.indexOf("head");
  const jaw: number = palette.indexOf("jaw");
  const { units, subdivision, binding } = region;
  const { stencilStarts, stencilSources, stencilWeights } = subdivision;
  const subtree: Float64Array = new Float64Array(subdivision.vertexCount);
  const mandible: Float64Array = new Float64Array(subdivision.vertexCount);
  for (let v: number = 0; v < subdivision.vertexCount; ++v)
    for (let k: number = stencilStarts[v]!; k < stencilStarts[v + 1]!; ++k) {
      subtree[v]! += stencilWeights[k]! * units.head[stencilSources[k]!]!;
      mandible[v]! += stencilWeights[k]! * units.jaw[stencilSources[k]!]!;
    }

  const index: Map<AutoMovieSkinJoint, number> = new Map(
    palette.map((j: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [j, i]),
  );
  const split: Map<number, number> = new Map();
  binding.vertices.forEach((v: number, n: number): void => {
    const from: number = binding.starts[n]!;
    const to: number = binding.starts[n + 1]!;
    if (from === to) return;
    let h: number = 0;
    let j: number = 0;
    for (let k: number = from; k < to; ++k) {
      h += binding.weights[k]! * subtree[binding.sources[k]!]!;
      j += binding.weights[k]! * mandible[binding.sources[k]!]!;
    }
    const share: number = h > 0 ? Math.min(1, Math.max(0, j / h)) : 0;
    const pairs: [AutoMovieSkinJoint, number][] = [];
    let total: number = 0;
    for (let s: number = 0; s < 4; ++s) {
      const w: number = weights[4 * v + s]!;
      if (w <= 0) continue;
      const b: number = boneIndices[4 * v + s]!;
      if (b === head || b === jaw) total += w;
      else pairs.push([palette[b]!, w]);
    }
    if (total <= 0) return;
    pairs.push(["head", total * (1 - share)], ["jaw", total * share]);
    const shared: IAutoMovieHumanSkinWeightBinding =
      truncateAndNormalizeWeights(pairs);
    for (let s: number = 0; s < 4; ++s) {
      boneIndices[4 * v + s] = index.get(shared.joints[s]!)!;
      weights[4 * v + s] = shared.weights[s]!;
    }
    if (!split.has(coincident[v]!)) split.set(coincident[v]!, v);
  });

  // Seam copies of a split vertex take its weights.
  for (let u: number = 0; u < coincident.length; ++u) {
    const v: number | undefined = split.get(coincident[u]!);
    if (v === undefined || v === u) continue;
    for (let s: number = 0; s < 4; ++s) {
      boneIndices[4 * u + s] = boneIndices[4 * v + s]!;
      weights[4 * u + s] = weights[4 * v + s]!;
    }
  }
}
