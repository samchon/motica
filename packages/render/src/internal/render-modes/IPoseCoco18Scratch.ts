import type * as THREE from "three";

/**
 * The GPU state a COCO-18 pose draw reuses across frames: the dynamic
 * geometry the rasterizer rewrites per frame, its material, and the overlay's
 * own scene and camera. Released by `disposePoseCoco18Scratch`.
 */
export interface IPoseCoco18Scratch {
  /** Triangle geometry: `xy` clip-space, `rgb` the limb's colour. */
  geometry: THREE.BufferGeometry | undefined;
  /** Clip-space x/y per vertex, capacity-grown and draw-ranged per frame. */
  xy: THREE.BufferAttribute | undefined;
  /** RGB per vertex, parallel to `xy`. */
  rgb: THREE.BufferAttribute | undefined;
  /** The unlit clip-space material. */
  material: THREE.RawShaderMaterial | undefined;
  /** The overlay's own scene holding the mesh. */
  scene: THREE.Scene | undefined;
  /** The overlay's own camera. */
  camera: THREE.OrthographicCamera | undefined;
  /** True once `disposePoseCoco18Scratch` ran. */
  disposed: boolean;
}
