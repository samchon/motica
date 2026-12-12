import type { IAutoMovieMedium } from "@automovie/interface";
import type * as THREE from "three";

import { SCENE_MEDIUM_KEY } from "./SCENE_MEDIUM_KEY";

/**
 * Attach the scene's physical haze to a built `three.js` scene.
 *
 * An undeclared medium removes any attached haze. Like `applySceneFog`, it is
 * separate from `buildScene` so a production that assembles its own scene
 * graph attaches the film's medium with this one call. A copy of the three
 * coefficients is stored under {@link SCENE_MEDIUM_KEY}; the film response
 * stage reads it with `readSceneMedium` and draws it in the linear beauty
 * target.
 *
 * @param scene The built scene.
 * @param medium The medium, or `null` or absent for clear air.
 */
export function applySceneMedium(
  scene: THREE.Scene,
  medium: IAutoMovieMedium | null | undefined,
): void {
  if (medium === null || medium === undefined) {
    delete scene.userData[SCENE_MEDIUM_KEY];
    return;
  }
  scene.userData[SCENE_MEDIUM_KEY] = {
    scattering: medium.scattering,
    absorption: medium.absorption,
    anisotropy: medium.anisotropy,
  } satisfies IAutoMovieMedium;
}
