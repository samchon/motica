import { COPLANAR_AXIS_GAP } from "./COPLANAR_AXIS_GAP";
import type { SelfContactBoxRelation } from "./SelfContactBoxRelation";

/** Apply the same search margin and plane allowance to nodes and triangles. */
export function classifySelfContactBoxes(
  bounds: Float64Array,
  p: number,
  q: number,
  margin: number,
): SelfContactBoxRelation {
  let overlap: boolean = true;
  for (let axis: number = 0; axis < 3; ++axis) {
    const a: number = p + axis;
    const b: number = q + axis;
    if (bounds[a]! - margin > bounds[b + 3]! || bounds[b]! - margin > bounds[a + 3]!)
      return "apart";
    if (
      bounds[a]! - COPLANAR_AXIS_GAP > bounds[b + 3]! ||
      bounds[b]! - COPLANAR_AXIS_GAP > bounds[a + 3]!
    )
      overlap = false;
  }
  return overlap ? "overlap" : "near";
}
