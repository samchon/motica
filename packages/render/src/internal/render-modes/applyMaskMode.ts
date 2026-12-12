import * as THREE from "three";

import type { IAutoMovieRenderFormationCycle } from "../../scene/IAutoMovieRenderFormationCycle";
import type { IAutoMovieRenderModeHandle } from "../../scene/IAutoMovieRenderModeHandle";
import { applyFormationCycleMaterial } from "../formation-instancing/applyFormationCycleMaterial";
import { readBoundFormationCycle } from "../formation-instancing/readBoundFormationCycle";
import { collectSceneMeshes } from "../scene-assembly/collectSceneMeshes";
import { colorForSemanticMaskIndex } from "../semantic-mask/colorForSemanticMaskIndex";
import { applyDualQuaternionSkinning } from "../skeletal-pose/applyDualQuaternionSkinning";
import { readDualQuaternionSkinning } from "../skeletal-pose/readDualQuaternionSkinning";
import type { IMaterialSwap } from "./IMaterialSwap";
import type { RenderModeMesh } from "./RenderModeMesh";
import { guardRenderModeRetirement } from "./guardRenderModeRetirement";
import { restoreRenderModeState } from "./restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "./restoreSceneRenderModeOnce";

/**
 * Per-top-level-node flat colors on a black background.
 *
 * This index palette records top-level child position, so inserting a child
 * changes later identities. A semantic-palette host uses applySemanticMaskMode.
 * Returned restore returns original materials/background and retires overrides.
 * Active or failed scene retirement refuses before setup; failed restore keeps
 * its original-material snapshots, owned overrides and cause reachable.
 */
export function applyMaskMode(scene: THREE.Scene): IAutoMovieRenderModeHandle {
  guardRenderModeRetirement(scene);
  const background:
    | THREE.Color
    | THREE.Texture<unknown, THREE.TextureEventMap>
    | null = scene.background;
  scene.background = new THREE.Color(0x000000);
  const originals: IMaterialSwap[] = [];
  const created: THREE.Material[] = [];
  scene.children.forEach(
    (child: THREE.Object3D<THREE.Object3DEventMap>, index: number): void => {
      const meshes: RenderModeMesh[] = collectSceneMeshes(child);
      // Create only for mesh-bearing children (a camera/light child would leak
      // an unassigned material); the palette index stays the CHILD index, so the
      // deterministic node→color mapping is unchanged.
      if (meshes.length === 0) return;
      // One child can hold several formation tiers, each deforming by its own
      // baked table, so the flat color is shared by cycle rather than by child.
      // The color is still the child's: a segmentation pass keeps naming nodes,
      // and only the vertex stage differs between the materials under one node.
      // A dual-quaternion skin deforms in its own vertex stage as well, so
      // the skinning method splits the material beside the cycle.
      const materials: Map<
        IAutoMovieRenderFormationCycle | null,
        Map<boolean, THREE.Material<THREE.MaterialEventMap>>
      > = new Map<
        IAutoMovieRenderFormationCycle | null,
        Map<boolean, THREE.Material>
      >();
      for (const mesh of meshes) {
        const cycle: IAutoMovieRenderFormationCycle | null =
          readBoundFormationCycle(mesh);
        const dual: boolean = readDualQuaternionSkinning(mesh);
        let byMethod: Map<boolean, THREE.Material> | undefined =
          materials.get(cycle);
        if (byMethod === undefined) {
          byMethod = new Map<boolean, THREE.Material>();
          materials.set(cycle, byMethod);
        }
        let material: THREE.Material<THREE.MaterialEventMap> | undefined =
          byMethod.get(dual);
        if (material === undefined) {
          material = new THREE.MeshBasicMaterial({
            color: colorForSemanticMaskIndex(index),
          });
          if (cycle !== null)
            applyFormationCycleMaterial(
              material,
              cycle,
            );
          if (dual) applyDualQuaternionSkinning(material);
          byMethod.set(dual, material);
          created.push(material);
        }
        originals.push({ mesh, material: mesh.material });
        mesh.material = material;
      }
    },
  );
  return {
    mode: "mask",
    semantic: null,
    restore: restoreSceneRenderModeOnce((): void => {
      guardRenderModeRetirement(scene, {
        run: (): void => {
          restoreRenderModeState([
            ...originals.map(
              ({ mesh, material }: IMaterialSwap): (() => void) =>
                (): void => {
                  mesh.material = material;
                },
            ),
            ...created.map(
              (material: THREE.Material): (() => void) =>
                (): void => {
                  material.dispose();
                },
            ),
            (): void => {
              scene.background = background;
            },
          ]);
        },
      });
    }),
  };
}
