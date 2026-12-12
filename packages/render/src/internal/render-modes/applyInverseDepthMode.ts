import * as THREE from "three";

import type { IAutoMovieRenderModeHandle } from "../../scene/IAutoMovieRenderModeHandle";
import { guardRenderModeRetirement } from "./guardRenderModeRetirement";
import { makeInverseDepthMaterial } from "./makeInverseDepthMaterial";
import { overrideRenderModeMaterials } from "./overrideRenderModeMaterials";
import { restoreRenderModeState } from "./restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "./restoreSceneRenderModeOnce";

/**
 * Inverse-depth pass materials over a black (infinitely far) background: every
 * mesh writes the reciprocal of its camera-space depth. The picture is
 * meaningful only after the per-frame normalization the draw pipeline applies;
 * a plain render of the applied scene holds unbounded reciprocals.
 *
 * A clipping plane assigned to a pass material cuts the pass, so a section of
 * the scene is a section of its depth. Restoring the returned handle restores
 * borrowed materials/background and retires pass materials. Active or failed
 * scene retirement refuses before background mutation; failed restoration
 * retains its owned callback and original cause through that scene.
 */
export function applyInverseDepthMode(
  scene: THREE.Scene,
): IAutoMovieRenderModeHandle {
  guardRenderModeRetirement(scene);
  const background:
    | THREE.Color
    | THREE.Texture<unknown, THREE.TextureEventMap>
    | null = scene.background;
  scene.background = new THREE.Color(0x000000);
  const materials: IAutoMovieRenderModeHandle = overrideRenderModeMaterials(
    scene,
    "depth",
    (): THREE.ShaderMaterial => makeInverseDepthMaterial(),
  );
  return {
    mode: "depth",
    semantic: null,
    restore: restoreSceneRenderModeOnce((): void => {
      guardRenderModeRetirement(scene, {
        run: (): void => {
          restoreRenderModeState([
            materials.restore,
            (): void => {
              scene.background = background;
            },
          ]);
        },
      });
    }),
  };
}
