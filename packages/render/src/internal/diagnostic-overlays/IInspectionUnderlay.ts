import * as THREE from "three";

/**
 * The plane and the call that releases what it owns.
 */
export interface IInspectionUnderlay {
  /**
   * The plane, to add to the inspection's own group.
   */
  object: THREE.Mesh;

  /**
   * Release the plane's geometry and material.
   */
  dispose: () => void;
}
