import type { IAutoMovieSubjectBox } from "@automovie/interface";

import type { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import type { CollisionSolidResult } from "./CollisionSolidResult";
import type { CollisionSurfaceRead } from "./CollisionSurfaceRead";
import type { CollisionWitnessOutcome } from "./CollisionWitnessOutcome";
import type { IFindCollisionWitnessProps } from "./IFindCollisionWitnessProps";
import type { IRigidSurfaceSnapshot } from "./IRigidSurfaceSnapshot";
import { RIGID_SURFACE_SNAPSHOTS } from "./RIGID_SURFACE_SNAPSHOTS";
import { areLocalRigidSurfacesSeparated } from "./areLocalRigidSurfacesSeparated";
import { areRigidBoxesSeparated } from "./areRigidBoxesSeparated";
import { isLocalRigidSurfaceOutside } from "./isLocalRigidSurfaceOutside";
import { readCollisionWorldBox } from "./readCollisionWorldBox";
import { readRigidTopologyCache } from "./readRigidTopologyCache";
import { searchDirection } from "./searchDirection";
import { spendTriangles } from "./spendTriangles";

/**
 * Search the drawn surface of each part of a candidate pair for a point inside
 * the other part's solid deeper than the allowance at that point.
 *
 * Vertices are tested first, then drawn edges: two penetrating closed surfaces
 * meet along curves that end where an edge of one crosses the other, so when
 * both directions are searched completely without a witness the drawn surfaces
 * do not penetrate beyond the tolerance, and the pair is clear.
 *
 * @param props The pair, the part solids and surfaces, the allowance law and
 *   the shared work budget.
 * @returns A witness, a proof of clearance, an exhausted budget, or an
 *   incomplete search.
 */
export function findCollisionWitness(
  props: IFindCollisionWitnessProps,
): CollisionWitnessOutcome {
  const { pair, surfaces, solidOf, allowance, budget } = props;
  // Rigid OBB early rejection (JoltPhysics `AABox::Transformed` / FCL `OBB::overlap`):
  // when both parts are closed rigid snapshots whose local bounding boxes are
  // strictly separated in either part's local frame, clear the pair without
  // posing vertices or building triangle hierarchies.
  const firstSurface: AutoMovieRenderInspectionGeometry.IPartSurface | undefined =
    surfaces.get(pair.first);
  const secondSurface: AutoMovieRenderInspectionGeometry.IPartSurface | undefined =
    surfaces.get(pair.second);
  if (
    firstSurface !== undefined &&
    secondSurface !== undefined &&
    firstSurface.owns === undefined &&
    secondSurface.owns === undefined
  ) {
    const snapA: IRigidSurfaceSnapshot | undefined =
      RIGID_SURFACE_SNAPSHOTS.get(firstSurface);
    const snapB: IRigidSurfaceSnapshot | undefined =
      RIGID_SURFACE_SNAPSHOTS.get(secondSurface);
    if (
      snapA !== undefined &&
      snapB !== undefined &&
      snapA.topology.closed &&
      snapB.topology.closed
    ) {
      const boxA: IAutoMovieSubjectBox = readCollisionWorldBox(
        snapA.topology.bounds,
        snapA.world,
      );
      const boxB: IAutoMovieSubjectBox = readCollisionWorldBox(
        snapB.topology.bounds,
        snapB.world,
      );
      const scale: number = Math.max(
        1,
        Math.abs(boxA.min.x),
        Math.abs(boxA.min.y),
        Math.abs(boxA.min.z),
        Math.abs(boxA.max.x),
        Math.abs(boxA.max.y),
        Math.abs(boxA.max.z),
        Math.abs(boxB.min.x),
        Math.abs(boxB.min.y),
        Math.abs(boxB.min.z),
        Math.abs(boxB.max.x),
        Math.abs(boxB.max.y),
        Math.abs(boxB.max.z),
      );
      const minAllowance: number = Math.min(
        allowance(pair.first, undefined, undefined),
        allowance(pair.second, undefined, undefined),
      );
      const worldMargin: number =
        Math.max(0, -minAllowance) + 64 * 2 ** -23 * scale;
      // Both proofs failed for the caller at a margin no wider than this one,
      // so they fail here too and spend nothing.
      const rejected: boolean =
        props.rejected !== undefined && worldMargin >= props.rejected;
      if (
        !rejected &&
        areRigidBoxesSeparated(
          snapA.topology.bounds,
          snapA.world,
          snapB.topology.bounds,
          snapB.world,
          worldMargin,
        )
      ) {
        const cost: number =
          Math.min(
            snapA.topology.triangles.length,
            snapB.topology.triangles.length,
          ) / 3;
        if (budget.comparisons === 0 || !spendTriangles(budget, cost))
          return { success: false, type: "budget" };
        --budget.comparisons;
        return { success: true, type: "clear" };
      }
      // Tier 2 local-space dual-BVH separation + Jordan-Brouwer exterior check
      // (FCL `MeshDistanceTraversalNode`): when both rigid meshes are strictly
      // separated beyond `worldMargin` and every connected component of each
      // lies outside the other, clear the pair without posing full vertex
      // buffers or refitting world-space triangle hierarchies.
      if (
        !rejected &&
        minAllowance >= 0 &&
        areLocalRigidSurfacesSeparated(
          snapA.topology,
          snapA.world,
          snapB.topology,
          snapB.world,
          worldMargin,
        ) !== null &&
        isLocalRigidSurfaceOutside(
          snapA.topology,
          snapA.world,
          snapB.topology,
          snapB.world,
        ) &&
        isLocalRigidSurfaceOutside(
          snapB.topology,
          snapB.world,
          snapA.topology,
          snapA.world,
        )
      ) {
        const compA: number = readRigidTopologyCache(snapA.topology).components()
          .length;
        const compB: number = readRigidTopologyCache(snapB.topology).components()
          .length;
        const triCost: number =
          compA * (snapB.topology.triangles.length / 3) +
          compB * (snapA.topology.triangles.length / 3);
        const cmpCost: number = compA + compB;
        if (budget.comparisons < cmpCost || !spendTriangles(budget, triCost))
          return { success: false, type: "budget" };
        budget.comparisons -= cmpCost;
        return { success: true, type: "clear" };
      }
    }
  }
  let limited: boolean = false;
  let complete: boolean = true;
  let separatedMargin: number | undefined;
  for (const [mover, holder] of [
    [pair.first, pair.second],
    [pair.second, pair.first],
  ] as const) {
    const source: AutoMovieRenderInspectionGeometry.IPartSurface | undefined =
      surfaces.get(mover);
    const holderSolid: CollisionSolidResult = solidOf(holder);
    if (
      source === undefined ||
      (!holderSolid.success && holderSolid.type === "incomplete")
    ) {
      complete = false;
      continue;
    }
    if (!holderSolid.success && holderSolid.type === "budget") {
      limited = true;
      continue;
    }
    const posed: CollisionSurfaceRead = source.read();
    if (!posed.success && posed.type === "budget") {
      limited = true;
      continue;
    }
    if (!posed.success && posed.type === "incomplete") {
      complete = false;
      continue;
    }
    const found: CollisionWitnessOutcome = searchDirection({
      mover,
      holder,
      source,
      posed: posed.surface,
      solid: holderSolid.solid,
      allowance,
      budget,
      ...(props.observeAllowed === undefined ? {} : { observeAllowed: props.observeAllowed }),
      ...(separatedMargin === undefined ? {} : { separatedMargin }),
      onSeparated: (margin: number): void => {
        if (separatedMargin === undefined || margin > separatedMargin)
          separatedMargin = margin;
      },
    });
    if (found.success && found.type === "witness") return found;
    if (!found.success && found.type === "budget") limited = true;
  }
  return limited
    ? { success: false, type: "budget" }
    : complete
      ? { success: true, type: "clear" }
      : { success: false, type: "incomplete" };
}
