import type {
  AutoMovieSkinJoint,
  IAutoMovieConstructionRealization,
  IAutoMovieHumanSkinWeightBinding,
} from "@automovie/interface";

import { truncateAndNormalizeWeights } from "../skin-rig/truncateAndNormalizeWeights";
import type { IHumanLidRig } from "./IHumanLidRig";
import { extendHumanLidShares } from "./extendHumanLidShares";
import { prepareHumanLidSurface } from "./prepareHumanLidSurface";

/**
 * Give each eye's lid helpers their shares of the skin's head weight.
 *
 * A vertex near an eye keeps its weight of the head and divides it between
 * the head and that eye's lids by the lid rig's shares, as MPFB2 divides the
 * head's subtree between `head` and `orbicularis03`/`orbicularis04`; its other
 * joints keep theirs. Coincident vertices take equal shares, the rig reading
 * them from equal positions and carried weights.
 *
 * @param rig The lids' rig and shares.
 * @param palette The skin's joints, holding the lid helpers.
 * @param boneIndices Four palette indices per vertex, rewritten.
 * @param weights Four weights per vertex, rewritten.
 * @param mesh Skin triangulation and material owners.
 * @param coincident First vertex at each weld position.
 */
export function weighHumanLids(
  rig: IHumanLidRig,
  palette: readonly AutoMovieSkinJoint[],
  boneIndices: number[],
  weights: number[],
  mesh: Pick<
    IAutoMovieConstructionRealization.IMesh,
    "positions" | "indices" | "coordinates" | "owners"
  >,
  coincident: Int32Array,
): void {
  // The influence map still contains exactly the strip and its two rims.
  for (const side of rig.sides) {
    const surface: IHumanLidRig.ISide["surface"] =
      prepareHumanLidSurface(side, mesh, rig.influence, coincident);
    if (surface !== undefined) side.surface = surface;
  }
  extendHumanLidShares(rig, mesh, coincident);
  const head: number = palette.indexOf("head");
  const index: Map<AutoMovieSkinJoint, number> = new Map(
    palette.map((j: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [j, i]),
  );
  for (const side of rig.sides)
    for (const v of side.vertices) {
      const u: number = rig.upper[v]!;
      const l: number = rig.lower[v]!;
      if (u <= 0 && l <= 0) continue;
      const pairs: [AutoMovieSkinJoint, number][] = [];
      let total: number = 0;
      for (let s: number = 0; s < 4; ++s) {
        const w: number = weights[4 * v + s]!;
        if (w <= 0) continue;
        const b: number = boneIndices[4 * v + s]!;
        if (b === head) total += w;
        else pairs.push([palette[b]!, w]);
      }
      if (total <= 0) continue;
      pairs.push(
        ["head", total * (1 - u - l)],
        [side.upper, total * u],
        [side.lower, total * l],
      );
      const shared: IAutoMovieHumanSkinWeightBinding =
        truncateAndNormalizeWeights(pairs.filter(([, w]) => w > 0));
      for (let s: number = 0; s < 4; ++s) {
        boneIndices[4 * v + s] = index.get(shared.joints[s]!)!;
        weights[4 * v + s] = shared.weights[s]!;
      }
    }
}
