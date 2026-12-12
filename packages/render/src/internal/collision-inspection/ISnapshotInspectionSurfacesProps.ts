import * as THREE from "three";

/**
 * The scene, the camera whose layers choose what is drawn, and the filters.
 */
export interface ISnapshotInspectionSurfacesProps {
  /**
   * The settled scene, before inspection overlays are installed.
   */
  scene: THREE.Scene;

  /**
   * The camera the frame is drawn through.
   */
  camera: THREE.Camera;

  /**
   * Whether a mesh's posed world box can matter to the query.
   */
  admit: (box: THREE.Box3) => boolean;

  /**
   * Whether to leave out triangles of transparent or transmissive materials.
   */
  opaqueOnly: boolean;

  /**
   * Most triangles the snapshot may read.
   */
  triangleBudget: number;
}
