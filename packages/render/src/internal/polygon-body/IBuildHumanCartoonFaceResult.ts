import type * as THREE from "three";
import type { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";

export interface IBuildHumanCartoonFaceResult {
  /**
   * Add once to the polygon head's already posed group.
   */
  object: THREE.Group;

  /**
   * Requested fields outside this cartoon's supported subset.
   */
  unsupported: readonly string[];

  /** Place pupils on the current head while preserving the other marks. */
  look: (eyes: AutoMovieRenderHumanCartoon.IHeadPose["eyes"] | undefined) => void;

  /**
   * Release every created geometry and material.
   */
  dispose: () => void;
}
