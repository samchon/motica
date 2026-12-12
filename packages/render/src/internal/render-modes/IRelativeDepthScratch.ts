import type * as THREE from "three";

/**
 * The GPU state a relative-inverse depth draw reuses across frames: the float
 * target the scene's reciprocals render into, the min/max mip chain that
 * reduces them, and the fullscreen quad both post passes draw. Everything is
 * replaced when the raster size changes and released by
 * `disposeRelativeDepthScratch`.
 */
export interface IRelativeDepthScratch {
  /** Float target holding the reciprocal of camera-space depth per pixel. */
  inverse: THREE.WebGLRenderTarget | undefined;
  /** The raster width `inverse` was built for. */
  inverseWidth: number;
  /** The raster height `inverse` was built for. */
  inverseHeight: number;
  /**
   * Min/max mip chain, halving to one texel: each texel holds the chain's
   * minimum in R and maximum in G, `(0, 0)` where nothing covered it.
   */
  mips: THREE.WebGLRenderTarget[];
  /** Fullscreen triangle geometry shared by both post materials. */
  geometry: THREE.PlaneGeometry | undefined;
  /** The 2x2 min/max reduction. */
  reduceMaterial: THREE.RawShaderMaterial | undefined;
  /** The per-frame normalization composite. */
  normalizeMaterial: THREE.RawShaderMaterial | undefined;
  /** The post passes' own scene holding the quad. */
  scene: THREE.Scene | undefined;
  /** The post passes' own camera. */
  camera: THREE.OrthographicCamera | undefined;
  /** True once `disposeRelativeDepthScratch` ran. */
  disposed: boolean;
}
