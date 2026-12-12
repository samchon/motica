import type { IRayHierarchy } from "../spatial-search/IRayHierarchy";
import { refitRayHierarchyBoxes } from "./refitRayHierarchyBoxes";

// Refit a median-split ray hierarchy to moved vertices of the same topology:
// the node boxes by `refitRayHierarchyBoxes`, and the edge table rewritten from
// the current corners with the same arithmetic as the initial build, so a
// triangle's intersection reads match a fresh build bit for bit.
// https://github.com/flexible-collision-library/fcl/blob/ae86ecde788086110f8a4cea54ae1949df8a21d3/include/fcl/geometry/bvh/BVH_model-inl.h#L942-L1027
export function refitRayHierarchy(
  tree: IRayHierarchy,
  positions: readonly number[],
  indices: readonly number[],
): IRayHierarchy {
  const { leftChild, rightChild, first, span, order } = tree;
  const count: number = order.length;
  const edge: Float64Array = new Float64Array(9 * count);
  for (let i: number = 0; i < count; ++i) {
    const t: number = order[i]!;
    const a: number = 3 * indices[3 * t]!;
    const b: number = 3 * indices[3 * t + 1]!;
    const c: number = 3 * indices[3 * t + 2]!;
    for (let axis: number = 0; axis < 3; ++axis) {
      const origin: number = positions[a + axis]!;
      edge[9 * i + axis] = origin;
      edge[9 * i + 3 + axis] = positions[b + axis]! - origin;
      edge[9 * i + 6 + axis] = positions[c + axis]! - origin;
    }
  }
  return {
    box: refitRayHierarchyBoxes(tree, positions, indices),
    leftChild,
    rightChild,
    first,
    span,
    order,
    edge,
  };
}
