import type { Object3D } from "three";

/**
 * Requires an unsuppressed chain all the way to the supplied beauty scene.
 */
export function isDisplayed(scene: Object3D, target: Object3D): boolean {
  for (
    let object: Object3D | null = target;
    object !== null;
    object = object.parent
  ) {
    if (!object.visible) return false;
    if (object === scene) return true;
  }
  return false;
}
