import * as THREE from "three";

import type { AutoMovieRenderFormationCycle } from "../../scene/AutoMovieRenderFormationCycle";
import type { IAutoMovieRenderFormationCycle } from "../../scene/IAutoMovieRenderFormationCycle";
import type { IOwnedResource } from "../scene-assembly/IOwnedResource";
import { constructOwnedSceneResources } from "../scene-assembly/constructOwnedSceneResources";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import { applyFormationCycleMaterial } from "./applyFormationCycleMaterial";

/**
 * Create this cycle tier's owned shadow projections and palette selector.
 *
 * Both projections read the uniform cells and instance attributes that beauty
 * reads. Each palette material has one shadow program; repeated palette
 * references share it, and a temporary structural override adds none to the
 * tier's program cache.
 *
 * @param cycle The tier's resolved cycle.
 * @param palette The beauty materials of the tier's geometry groups.
 * @returns The depth and distance projections, the per-draw palette selector
 *   and their release.
 */
export function createFormationCycleShadowMaterials(
  cycle: IAutoMovieRenderFormationCycle,
  palette: readonly THREE.Material[],
): AutoMovieRenderFormationCycle.IShadowMaterials {
  return constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(
        resource: Resource,
      ) => Resource,
    ): {
      depth: THREE.MeshDepthMaterial;
      distance: THREE.MeshDistanceMaterial;
      beforeDraw: (
        material: THREE.Material,
        paletteMaterial: THREE.Material,
      ) => void;
      dispose: () => void;
    } => {
      const depth: THREE.MeshDepthMaterial = own(new THREE.MeshDepthMaterial());
      const distance: THREE.MeshDistanceMaterial = own(
        new THREE.MeshDistanceMaterial(),
      );
      applyFormationCycleMaterial(depth, cycle);
      applyFormationCycleMaterial(distance, cycle);
      const cycleProgramKey: string = depth.customProgramCacheKey();
      // Local ordinals let another LOD reuse the same shader program while its
      // distinct material object still owns its own table and uniform uploads.
      const identities: Map<
        THREE.Material<THREE.MaterialEventMap>,
        number
      > = new Map(
        [...new Set(palette)].map(
          (
            material: THREE.Material<THREE.MaterialEventMap>,
            index: number,
          ): readonly [THREE.Material<THREE.MaterialEventMap>, number] =>
            [material, index] as const,
        ),
      );
      let paletteIdentity: number = 0;
      function programKey(): string {
        return `${cycleProgramKey}:shadow-palette:${paletteIdentity}`;
      }
      depth.customProgramCacheKey = programKey;
      distance.customProgramCacheKey = programKey;
      return {
        depth,
        distance,
        beforeDraw: (
          material: THREE.Material,
          paletteMaterial: THREE.Material,
        ): void => {
          // Three copies the drawn group's alpha, side, clipping and
          // displacement into a custom shadow material before each shadow
          // draw, and a custom material bypasses its per-group variant cache.
          // One program per palette material keeps the groups' uniform uploads
          // apart even when their shader features match; the update flag makes
          // Three select that program.
          paletteIdentity = identities.get(paletteMaterial)!;
          material.needsUpdate = true;
        },
        dispose: (): void => {
          reportSceneRetirement([
            (): void => depth.dispose(),
            (): void => distance.dispose(),
          ]);
        },
      };
    },
  );
}
