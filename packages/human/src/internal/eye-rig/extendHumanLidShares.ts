import type { IAutoMovieConstructionRealization } from "@automovie/interface";

import type { IHumanHarmonicField } from "../skin-rig/IHumanHarmonicField";
import { prepareHumanHarmonicField } from "../skin-rig/prepareHumanHarmonicField";
import type { IHumanLidRig } from "./IHumanLidRig";

/**
 * Extend lid motion into the outer face on its welded surface. The lid
 * strip and the samples used to locate its moving contact edge keep their
 * prescribed binding. At the far end of the binding only the head moves.
 *
 * Extend the upper and lower shares and the amount of donor expression
 * replaced by the lid together. The same cotangent Dirichlet problem as
 * the mouth lining gives bounded shares between the two fixed boundaries.
 *
 * @param rig Bound eyes and head shares, changed in place.
 * @param mesh Rest skin with owner charts.
 * @param coincident First vertex at each weld position.
 */
export function extendHumanLidShares(
  rig: IHumanLidRig,
  mesh: Pick<
    IAutoMovieConstructionRealization.IMesh,
    "positions" | "indices" | "coordinates" | "owners"
  >,
  coincident: Int32Array,
): void {
  const { positions, indices, coordinates, owners } = mesh;
  // A fixed copy can appear after its host vertex in the weld order.
  const fixed: Map<number, number> = new Map();
  for (const v of rig.influence.keys()) {
    const node: number = coincident[v]!;
    if (!fixed.has(node)) fixed.set(node, v);
  }
  const free: Uint8Array = new Uint8Array(coincident.length);
  const face: number[] = [];
  for (const side of rig.sides)
    side.vertices.forEach((v: number, i: number): void => {
      const node: number = coincident[v]!;
      const owner: string = owners[coordinates[3 * v]!]!;
      if (owner === "trunk" && side.gaps[i]! > side.marginGap && indices.length !== 0) {
        face.push(v);
        free[node] = 1;
      } else if (!fixed.has(node)) fixed.set(node, v);
    });
  for (const [node, anchor] of fixed) {
    free[node] = 0;
    const t: number = Math.min(1, (rig.upper[anchor]! + rig.lower[anchor]!) / SHARE_FADE);
    rig.influence.set(anchor, t * t * (3 - 2 * t));
  }
  for (const side of rig.sides)
    for (const v of side.vertices) {
      const anchor: number | undefined = fixed.get(coincident[v]!);
      if (anchor === undefined || anchor === v) continue;
      rig.upper[v] = rig.upper[anchor]!;
      rig.lower[v] = rig.lower[anchor]!;
      rig.influence.set(v, rig.influence.get(anchor)!);
    }
  if (!face.length) return;
  const field: IHumanHarmonicField | null = prepareHumanHarmonicField(
    positions, indices, coincident, free, fixed,
  );
  if (field === null) return;
  const { nodes, unknown, boundary, solve } = field;
  const up: Float64Array = new Float64Array(nodes.length);
  const down: Float64Array = new Float64Array(nodes.length);
  const cover: Float64Array = new Float64Array(nodes.length);
  boundary((i: number, v: number, w: number): void => {
    const mask: number | undefined = rig.influence.get(v);
    if (mask === undefined) return;
    up[i]! += w * rig.upper[v]!;
    down[i]! += w * rig.lower[v]!;
    cover[i]! += w * mask;
  });
  const upper: Float64Array = solve(up);
  const lower: Float64Array = solve(down);
  const influence: Float64Array = solve(cover);
  for (const v of face) {
    const i: number = unknown[coincident[v]!]!;
    if (i === -1) continue;
    // Conjugate-gradient roundoff can put a share outside the simplex.
    const u: number = Math.max(0, upper[i]!);
    const l: number = Math.max(0, lower[i]!);
    const scale: number = Math.max(1, u + l);
    rig.upper[v] = u / scale;
    rig.lower[v] = l / scale;
    rig.influence.set(v, Math.max(0, Math.min(1, influence[i]!)));
  }
}

/** Own: the lid share past which a vertex takes no carried face shift. */
const SHARE_FADE: number = 0.05;
