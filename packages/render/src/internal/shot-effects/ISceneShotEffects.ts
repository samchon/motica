import type * as THREE from "three";

import type { IShotEffectPlacement } from "./IShotEffectPlacement";

/** A scene's built shot effects and water features. */
export interface ISceneShotEffects {
  /**
   * Sample each placed shot's effects and water at its second through the
   * camera, and hide every other shot's.
   */
  update(
    camera: THREE.PerspectiveCamera,
    placements: readonly IShotEffectPlacement[],
  ): void;

  /** Remove the objects from the scene and release them, exactly once. */
  dispose(): void;
}
