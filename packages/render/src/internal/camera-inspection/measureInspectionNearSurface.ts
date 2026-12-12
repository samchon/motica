import { AutoMovieEngineText } from "@automovie/engine";
import type {
  IAutoMovieMeshRayHit,
  IAutoMovieNearSurfaceError,
  IAutoMovieResult,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import type { IInspectionSurface } from "../collision-inspection/IInspectionSurface";
import type { InspectionSurfacesResult } from "../collision-inspection/InspectionSurfacesResult";
import { snapshotInspectionSurfaces } from "../collision-inspection/snapshotInspectionSurfaces";
import type { IInspectionFrameRay } from "../diagnostic-overlays/IInspectionFrameRay";
import { frameInspectionRay } from "../diagnostic-overlays/frameInspectionRay";
import type { INearSurfaceTally } from "./INearSurfaceTally";
import { NEAR_SURFACE_GRID } from "./NEAR_SURFACE_GRID";
import { drawnHit } from "./drawnHit";
import { refuseCameraMeasurement } from "./refuseCameraMeasurement";

/**
 * Estimate near non-subject coverage from a 24 by 24 ray grid.
 *
 * Use the first opaque surface in view-axis depth. Report unreadable meshes
 * within the requested distance.
 */
export function measureInspectionNearSurface(
  props: AutoMovieRenderInspectionCamera.INearSurfaceProps,
): IAutoMovieResult<AutoMovieRenderInspectionCamera.INearSurface, IAutoMovieNearSurfaceError, null> {
  const {
    scene,
    camera,
    subjects,
    distance,
    triangleBudget,
  }: AutoMovieRenderInspectionCamera.INearSurfaceProps = props;
  const corner: THREE.Vector3 = new THREE.Vector3();
  const view: THREE.Matrix4 = camera.matrixWorldInverse;
  scene.updateMatrixWorld();
  camera.updateMatrixWorld();
  const snapshot: InspectionSurfacesResult =
    snapshotInspectionSurfaces({
      scene,
      camera,
      // The camera looks down its local -z, so depth is the negated view z. A
      // box wholly behind the eye shows nothing, however near.
      admit: (box: THREE.Box3): boolean => {
        let nearest: number = Infinity;
        let farthest: number = -Infinity;
        for (const x of [box.min.x, box.max.x])
          for (const y of [box.min.y, box.max.y])
            for (const z of [box.min.z, box.max.z]) {
              const depth: number = -corner.set(x, y, z).applyMatrix4(view).z;
              nearest = Math.min(nearest, depth);
              farthest = Math.max(farthest, depth);
            }
        return nearest < distance && farthest > 0;
      },
      opaqueOnly: true,
      triangleBudget,
    });
  if (!snapshot.success)
    return refuseCameraMeasurement(
      "near-surface", "over-budget", "$input.triangleBudget", triangleBudget,
      snapshot.reason, "Increase the triangle budget for the near-surface measurement.",
    );

  // Which snapshotted surfaces a subject root holds.
  const held: Set<THREE.Object3D> = new Set<THREE.Object3D>();
  for (const root of subjects)
    root.traverse((object: THREE.Object3D): void => {
      held.add(object);
    });

  const nodes: Map<string, INearSurfaceTally> = new Map<
    string,
    INearSurfaceTally
  >();
  const at: THREE.Vector3 = new THREE.Vector3();
  let near: number = 0;
  let rays: number = 0;
  for (let row: number = 0; row < NEAR_SURFACE_GRID; ++row)
    for (let column: number = 0; column < NEAR_SURFACE_GRID; ++column) {
      ++rays;
      const ray: IInspectionFrameRay | null = frameInspectionRay(
        camera,
        ((column + 0.5) / NEAR_SURFACE_GRID) * 2 - 1,
        1 - ((row + 0.5) / NEAR_SURFACE_GRID) * 2,
      );
      if (ray === null || ray.along <= 0) continue;
      // Travel at which the ray reaches the distance, clipped to the far plane.
      const reach: number = Math.min(
        ray.travel,
        (distance - ray.originDepth) / ray.along,
      );
      if (reach < 0) continue;
      let first: IAutoMovieMeshRayHit | null = null;
      let owner: IInspectionSurface | null = null;
      for (const surface of snapshot.value.surfaces) {
        const hit: IAutoMovieMeshRayHit | null = drawnHit(
          surface,
          ray,
          first === null ? reach : first.distance,
        );
        if (hit !== null && (first === null || hit.distance < first.distance)) {
          first = hit;
          owner = surface;
        }
      }
      if (first === null || owner === null || held.has(owner.object)) continue;
      at.set(...ray.origin).addScaledVector(
        new THREE.Vector3(...ray.direction),
        first.distance,
      );
      const depth: number = ray.depth(at);
      // The reach rounds; the depth decides.
      if (depth >= distance) continue;
      ++near;
      const node: INearSurfaceTally | undefined = nodes.get(owner.path);
      if (node === undefined)
        nodes.set(owner.path, {
          rays: 1,
          depth,
          point: { x: at.x, y: at.y, z: at.z },
        });
      else {
        ++node.rays;
        if (depth < node.depth) {
          node.depth = depth;
          node.point = { x: at.x, y: at.y, z: at.z };
        }
      }
    }
  return {
    success: true,
    value: {
      rays,
      fraction: near / rays,
      triangles: snapshot.value.triangles,
      skipped: snapshot.value.skipped,
      nodes: [...nodes.entries()]
        .map(
          ([path, node]: [
            string,
            INearSurfaceTally,
          ]): AutoMovieRenderInspectionCamera.INearSurfaceNode => ({
            path,
            fraction: node.rays / rays,
            depth: node.depth,
            point: node.point,
          }),
        )
        .sort(
          (
            a: AutoMovieRenderInspectionCamera.INearSurfaceNode,
            b: AutoMovieRenderInspectionCamera.INearSurfaceNode,
          ): number =>
            b.fraction - a.fraction ||
            AutoMovieEngineText.compareCodeUnits(a.path, b.path),
        ),
    },
  };
}
