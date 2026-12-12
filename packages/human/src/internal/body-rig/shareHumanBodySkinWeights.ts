import type {
  AutoMovieSkinJoint,
  IAutoMovieHumanSkinWeightBinding,
} from "@automovie/interface";

import { projectHumanSkinWeights } from "../skin-rig/projectHumanSkinWeights";
import { swapSkinJointSide } from "../skin-rig/swapSkinJointSide";
import { truncateAndNormalizeWeights } from "../skin-rig/truncateAndNormalizeWeights";
import type { IHumanBodyRig } from "./IHumanBodyRig";

/**
 * Share each vertex's weight on the body's segment families among their
 * helpers by the body rig's laws (`IHumanBodyRig.share`), in place, and keep
 * up to four influences. Fade the fourth to zero at a change of support.
 *
 * A vertex's share depends on its rest place alone, and each seam copy takes
 * its group's first vertex's binding, so copies move together.
 *
 * @param props The rest positions, each vertex's first coincident vertex, the
 *   palette and the packed four-influence binding, changed in place.
 */
export function shareHumanBodySkinWeights(props: {
  positions: ArrayLike<number>;
  coincident: Int32Array;
  palette: readonly AutoMovieSkinJoint[];
  paletteIndex: ReadonlyMap<AutoMovieSkinJoint, number>;
  boneIndices: number[];
  weights: number[];
  share: IHumanBodyRig["share"];
}): void {
  const { positions, coincident, palette, paletteIndex, boneIndices, weights } =
    props;
  const count: number = positions.length / 3;
  const accumulated: Map<AutoMovieSkinJoint, number> = new Map();
  const largest: Float64Array = new Float64Array(5);
  for (let v: number = 0; v < count; ++v) {
    const off: number = 4 * v;
    const first: number = coincident[v]!;
    if (first !== v) {
      const from: number = 4 * first;
      for (let k: number = 0; k < 4; ++k) {
        boneIndices[off + k] = boneIndices[from + k]!;
        weights[off + k] = weights[from + k]!;
      }
      continue;
    }
    accumulated.clear();
    for (let k: number = 0; k < 4; ++k) {
      const w: number = weights[off + k]!;
      if (w <= 0) continue;
      const joint: AutoMovieSkinJoint = palette[boneIndices[off + k]!]!;
      accumulated.set(joint, (accumulated.get(joint) ?? 0) + w);
    }
    props.share(
      [positions[3 * v]!, positions[3 * v + 1]!, positions[3 * v + 2]!],
      accumulated,
    );
    projectHumanSkinWeights(accumulated, largest);
    const binding: IAutoMovieHumanSkinWeightBinding =
      truncateAndNormalizeWeights(accumulated, "hips", swapSkinJointSide);
    for (let k: number = 0; k < 4; ++k) {
      const index: number | undefined = paletteIndex.get(binding.joints[k]!);
      if (index === undefined)
        throw new Error(
          `shareHumanBodySkinWeights: "${binding.joints[k]}" is not in the palette`,
        );
      boneIndices[off + k] = index;
      weights[off + k] = binding.weights[k]!;
    }
  }
}
