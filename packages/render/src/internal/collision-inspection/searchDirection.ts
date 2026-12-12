import * as THREE from "three";

import type { CollisionWitnessOutcome } from "./CollisionWitnessOutcome";
import type { ICollisionDepth } from "./ICollisionDepth";
import type { IEdgeQueryResult } from "./IEdgeQueryResult";
import type { ISearchDirection } from "./ISearchDirection";
import { readDrawnCollisionEdges } from "./readDrawnCollisionEdges";
import { readSurfaceComponents } from "./readSurfaceComponents";
import { spendTriangles } from "./spendTriangles";
import { tolerance } from "./tolerance";
import { witness } from "./witness";

/**
 * Test one part's drawn vertices, then its drawn edges, against the other's
 * solid.
 */
export function searchDirection(
  direction: ISearchDirection,
): CollisionWitnessOutcome {
  const { mover, source, posed, solid, allowance, budget, observeAllowed } = direction;
  const reach: THREE.Box3 | null =
    solid.bounds === null
      ? null
      : solid.bounds.clone().expandByScalar(solid.error + posed.error);
  function spend(cost: number): boolean {
    if (budget.comparisons === 0 || !spendTriangles(budget, cost)) return false;
    --budget.comparisons;
    return true;
  }

  // When unlabelled, `allowance(mover, undefined, undefined)` is constant for
  // the pair (negative only in `readAssemblyContacts`'s `-TOUCH` check).
  // Named allowances in `allowanceLaw` are always non-negative.
  const floorAllowance: number =
    posed.label === undefined && !solid.hasLabels
      ? allowance(mover, undefined, undefined)
      : 0;
  const outsideCutoff: boolean = floorAllowance >= 0;

  // Dual-BVH separation + Jordan-Brouwer component check: if no triangle of
  // `posed` comes within `pad` of `solid`'s certified closed boundary, every
  // connected component of `posed` lies strictly on one side of `solid`.
  // Testing one representative vertex per component proves exterior clearance
  // in O(log T) instead of O(V * T + E * T).
  if (source.owns === undefined && solid.separateFrom !== undefined) {
    const pad: number =
      posed.error + solid.error + Math.max(0, -floorAllowance);
    const alreadySeparated: boolean =
      direction.separatedMargin !== undefined &&
      direction.separatedMargin >= pad;
    const separated: boolean =
      alreadySeparated || solid.separateFrom(posed, pad);
    if (separated) {
      if (!alreadySeparated) direction.onSeparated?.(pad);
      const components: Uint32Array = readSurfaceComponents(posed);
      let allOutside: boolean = true;
      for (let i: number = 0; i < components.length; ++i) {
        const rep: number = components[i]!;
        const point: THREE.Vector3 = posed.values[rep]!;
        if (!spend(solid.cost)) return { success: false, type: "budget" };
        const depth: ICollisionDepth = solid.distance(point, outsideCutoff);
        if (depth.separation <= 0) {
          const limit: number =
            -allowance(mover, posed.label?.(rep), depth.joint) -
            tolerance(posed.error + solid.error, point);
          if (depth.separation < limit) return witness(point, depth.separation);
          allOutside = false;
          break;
        }
      }
      if (allOutside) return { success: true, type: "clear" };
    }
  }

  const outsideVertex: Uint8Array | undefined = outsideCutoff
    ? new Uint8Array(posed.values.length)
    : undefined;
  for (const vertex of posed.drawn) {
    const point: THREE.Vector3 = posed.values[vertex]!;
    if (reach !== null && !reach.containsPoint(point)) {
      if (outsideVertex !== undefined) outsideVertex[vertex] = 1;
      continue;
    }
    if (source.owns !== undefined && !source.owns(point)) continue;
    if (!spend(solid.cost)) return { success: false, type: "budget" };
    const depth: ICollisionDepth = solid.distance(point, outsideCutoff);
    if (outsideVertex !== undefined && depth.separation > 0)
      outsideVertex[vertex] = 1;
    const joint: string | undefined = posed.label?.(vertex);
    const allowed: number = allowance(mover, joint, depth.joint);
    const error: number = tolerance(posed.error + solid.error, point);
    const limit: number = -allowed - error;
    if (depth.separation < limit) return witness(point, depth.separation);
    if (observeAllowed !== undefined && allowed > 0 && depth.separation < -error)
      observeAllowed(point, depth.separation, mover, joint, depth.joint);
  }
  const box: THREE.Box3 = new THREE.Box3();
  for (const [a, b] of readDrawnCollisionEdges(posed)) {
    const start: THREE.Vector3 = posed.values[a]!;
    const end: THREE.Vector3 = posed.values[b]!;
    if (reach !== null && !reach.intersectsBox(box.setFromPoints([start, end])))
      continue;
    if (source.owns !== undefined && !source.owns(start) && !source.owns(end))
      continue;
    if (!spend(0)) return { success: false, type: "budget" };
    // Before the deepest point and its joints are known, only the bare
    // tolerance can reject the edge: no window can be tighter than zero.
    const edgeTolerance: number = tolerance(
      posed.error + solid.error,
      start,
      end,
    );
    const deepest: IEdgeQueryResult = solid.deepest(
      start,
      end,
      -edgeTolerance,
      budget,
      outsideVertex !== undefined && outsideVertex[a] === 1,
    );
    if (deepest === "budget") return { success: false, type: "budget" };
    if (deepest === null) continue;
    const near: number =
      deepest.point.distanceToSquared(start) <=
      deepest.point.distanceToSquared(end)
        ? a
        : b;
    const joint: string | undefined = posed.label?.(near);
    const allowed: number = allowance(mover, joint, deepest.joint);
    const limit: number = -allowed - edgeTolerance;
    const violates: boolean = deepest.separation < limit;
    const permitted: boolean = observeAllowed !== undefined && allowed > 0 && deepest.separation < -edgeTolerance;
    if ((!violates && !permitted) || (source.owns !== undefined && !source.owns(deepest.point))) continue;
    if (violates) return witness(deepest.point, deepest.separation);
    observeAllowed!(deepest.point, deepest.separation, mover, joint, deepest.joint);
  }
  return { success: true, type: "clear" };
}
