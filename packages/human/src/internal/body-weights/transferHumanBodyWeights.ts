import type {
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieHumanSkinWeightBinding,
} from "@automovie/interface";

import { projectHumanSkinWeights } from "../skin-rig/projectHumanSkinWeights";
import { swapSkinJointSide } from "../skin-rig/swapSkinJointSide";
import { truncateAndNormalizeWeights } from "../skin-rig/truncateAndNormalizeWeights";
import { HUMAN_BODY_WEIGHTS_HM08 } from "./HUMAN_BODY_WEIGHTS_HM08";
import type { IHumanBodyWeightBinding } from "./IHumanBodyWeightBinding";
import { inpaintHumanBodyWeights } from "./inpaintHumanBodyWeights";
import { prepareHumanBodyWeightQuery } from "./prepareHumanBodyWeightQuery";

/**
 * Transfer MPFB2's body weights at rest, before splitting helper families.
 *
 * The independent face binding owns facial rows. At the neck, transfer
 * only the fraction outside the destination head mask. Evaluate the right
 * half of the registered template and reflect
 * its names across the sagittal plane, as the ramp evaluator does. Inpaint
 * unmatched points on the welded topology before copying each seam row.
 */
export function transferHumanBodyWeights(input: IHumanBodyWeightBinding): void {
  const { positions, normals, coincident, palette, paletteIndex, boneIndices, weights } = input;
  const min: number[] = [Infinity, Infinity, Infinity];
  const max: number[] = [-Infinity, -Infinity, -Infinity];
  for (let i: number = 0; i < positions.length; ++i) {
    const axis: number = i%3;
    min[axis] = Math.min(min[axis]!, positions[i]!);
    max[axis] = Math.max(max[axis]!, positions[i]!);
  }
  const query: ReturnType<typeof prepareHumanBodyWeightQuery> = prepareHumanBodyWeightQuery(
    HUMAN_BODY_WEIGHTS_HM08,
    input.jointPositions,
    Math.hypot(max[0]!-min[0]!, max[1]!-min[1]!, max[2]!-min[2]!),
  );
  const body: Set<AutoMovieSkinJoint> = new Set<AutoMovieSkinJoint>(HUMAN_BODY_WEIGHTS_HM08.palette);
  body.delete("head");
  for (const side of ["left", "right"] as const)
    for (const segment of ["UpperArm", "LowerArm", "UpperLeg"] as const)
      body.add(`${side}${segment}Twist`);
  const enabled: boolean[] = palette.map((bone: AutoMovieSkinJoint): boolean => body.has(bone));
  const row: Map<AutoMovieSkinJoint, number> = new Map();
  const mapped: Map<AutoMovieSkinJoint, number> = new Map();
  const point: AutoMovieVector3Tuple = [0, 0, 0];
  const normal: AutoMovieVector3Tuple = [0, 0, 0];
  const missing: number[] = [];
  const largest: Float64Array = new Float64Array(5);
  for (let v: number = 0; v < coincident.length; ++v) {
    if (coincident[v] !== v) continue;
    let eligible: boolean = true;
    let head: number = 0;
    for (let k: number = 4 * v; k < 4 * v + 4; ++k) {
      if (weights[k]! <= 0 || enabled[boneIndices[k]!]) continue;
      if (palette[boneIndices[k]!] === "head") head += weights[k]!;
      else eligible = false;
    }
    if (!eligible || head >= 1) continue;
    const side: number = Math.sign(positions[3 * v + 2]!);
    for (let d: number = 0; d < 3; ++d) {
      const direction: number = d === 2 && side < 0 ? -1 : 1;
      point[d] = direction * positions[3 * v+d]!;
      normal[d] = direction * normals[3 * v+d]!;
    }
    if (!query(point, normal, row)) {
      missing.push(v);
      continue;
    }
    // The destination mask above owns the independent face. A trace of
    // source head weight near the collar cannot veto a matched body row.
    row.delete("head");
    if (row.size === 0) {
      missing.push(v);
      continue;
    }
    mapped.clear();
    for (const [joint, w] of row) {
      const reflected: AutoMovieSkinJoint = swapSkinJointSide(joint);
      if (side === 0) {
        mapped.set(joint,(mapped.get(joint) ?? 0) + w/2);
        mapped.set(reflected,(mapped.get(reflected) ?? 0) + w/2);
      } else mapped.set(side < 0 ? reflected : joint, w);
    }
    if (head > 0) {
      let sum: number = 0;
      for (const weight of mapped.values()) sum += weight;
      for (const [joint, weight] of mapped) mapped.set(joint, (1 - head) * weight / sum);
      mapped.set("head", head);
    }
    projectHumanSkinWeights(mapped, largest);
    const binding: IAutoMovieHumanSkinWeightBinding = truncateAndNormalizeWeights(mapped, "hips", swapSkinJointSide);
    for (let k: number = 0; k < 4; ++k) {
      boneIndices[4 * v+k] = paletteIndex.get(binding.joints[k]!)!;
      weights[4 * v+k] = binding.weights[k]!;
    }
  }
  inpaintHumanBodyWeights(input, missing);
  // The consumer copies seam rows after it has split the helper families.
}
