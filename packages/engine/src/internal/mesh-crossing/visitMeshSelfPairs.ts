import type { IRayHierarchy } from "../spatial-search/IRayHierarchy";
import { COPLANAR_AXIS_GAP } from "./COPLANAR_AXIS_GAP";
import type { SelfContactBoxRelation } from "./SelfContactBoxRelation";
import { classifySelfContactBoxes } from "./classifySelfContactBoxes";

/**
 * Visit candidate crossings and facing pairs, each unordered pair once.
 *
 * Beyond the coplanar gap a pair can only face. Bound the dot product of
 * the nodes' winding normals from below to discard directions that cannot
 * oppose one another. A positive margin needs one XYZ normal per triangle.
 *
 * Bullet's `btDbvt::collideTT` walks a tree against itself: a node paired with
 * itself descends to its children paired with themselves and with each other,
 * and two distinct nodes descend while their boxes meet, splitting each one
 * that is internal. A leaf paired with itself visits its own triangles pair by
 * pair, which Bullet's single-object leaves never hold.
 * https://github.com/bulletphysics/bullet3/blob/d3afe76132fc76b0f9b2359cbaef47a3766e7fbb/src/BulletCollision/BroadphaseCollision/btDbvt.h#L822-L880
 * (zlib)
 */
export function visitMeshSelfPairs(
  tree: Pick<IRayHierarchy, "leftChild" | "rightChild" | "first" | "span" | "order">,
  box: Float64Array,
  margin: number,
  visit: (triangle: number, other: number) => void,
  normals: Float64Array,
): void {
  const { leftChild, rightChild, first, span, order } = tree;
  if (leftChild.length === 0) return;
  const bounds: Float64Array = new Float64Array(
    margin > COPLANAR_AXIS_GAP ? box.length : 0,
  );
  // Refit component intervals bottom-up like the position boxes.
  for (let node: number = bounds.length / 6 - 1; node >= 0; --node) {
    const left: number = leftChild[node]!;
    const right: number = rightChild[node]!;
    for (let axis: number = 0; axis < 3; ++axis) {
      const at: number = 6 * node + axis;
      if (left >= 0) {
        const l: number = 6 * left + axis;
        const r: number = 6 * right + axis;
        bounds[at] = Math.min(bounds[l]!, bounds[r]!);
        bounds[at + 3] = Math.max(bounds[l + 3]!, bounds[r + 3]!);
      } else {
        let low: number = Infinity;
        let high: number = -Infinity;
        const end: number = first[node]! + span[node]!;
        for (let i: number = first[node]!; i < end; ++i) {
          const value: number = normals[3 * order[i]! + axis]!;
          low = Math.min(low, value);
          high = Math.max(high, value);
        }
        bounds[at] = low;
        bounds[at + 3] = high;
      }
    }
  }
  function meet(a: number, b: number): boolean {
    const p: number = 6 * a;
    const q: number = 6 * b;
    const relation: SelfContactBoxRelation =
      classifySelfContactBoxes(box, p, q, margin);
    if (relation !== "near") return relation === "overlap";
    // PBRT v4 Interval::operator* uses the four endpoint products.
    // Here the predicate uses the same floating operations and axis order
    // as the bound, so monotonic rounding preserves the lower bound.
    // https://github.com/mmp/pbrt-v4/blob/20e41fd83789f12550e2c31b2047898c9e20e46c/src/pbrt/util/math.h#L825-L833
    let least: number = 0;
    for (let axis: number = 0; axis < 3; ++axis) {
      const al: number = bounds[p + axis]!;
      const ah: number = bounds[p + 3 + axis]!;
      const bl: number = bounds[q + axis]!;
      const bh: number = bounds[q + 3 + axis]!;
      least += Math.min(al * bl, ah * bl, al * bh, ah * bh);
    }
    return least < 0;
  }
  const stack: number[] = [0, 0];
  while (stack.length !== 0) {
    const b: number = stack.pop()!;
    const a: number = stack.pop()!;
    const aLeaf: boolean = leftChild[a]! < 0;
    const bLeaf: boolean = leftChild[b]! < 0;
    if (a === b) {
      if (aLeaf) {
        const end: number = first[a]! + span[a]!;
        for (let i: number = first[a]!; i < end; ++i)
          for (let j: number = i + 1; j < end; ++j) visit(order[i]!, order[j]!);
      } else {
        const l: number = leftChild[a]!;
        const r: number = rightChild[a]!;
        stack.push(l, l, r, r, l, r);
      }
      continue;
    }
    if (!meet(a, b)) continue;
    if (aLeaf && bLeaf) {
      const aEnd: number = first[a]! + span[a]!;
      const bEnd: number = first[b]! + span[b]!;
      for (let i: number = first[a]!; i < aEnd; ++i)
        for (let j: number = first[b]!; j < bEnd; ++j)
          visit(order[i]!, order[j]!);
    } else if (aLeaf) stack.push(a, leftChild[b]!, a, rightChild[b]!);
    else if (bLeaf) stack.push(leftChild[a]!, b, rightChild[a]!, b);
    else
      stack.push(
        leftChild[a]!,
        leftChild[b]!,
        rightChild[a]!,
        leftChild[b]!,
        leftChild[a]!,
        rightChild[b]!,
        rightChild[a]!,
        rightChild[b]!,
      );
  }
}
