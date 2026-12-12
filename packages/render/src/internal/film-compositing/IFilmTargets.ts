import * as THREE from "three";

import type { IFilmKernelTargets } from "./IFilmKernelTargets";

/**
 * The targets of one raster.
 */
export interface IFilmTargets {
  /**
   * Raster width in pixels.
   */
  width: number;

  /**
   * Raster height in pixels.
   */
  height: number;

  /**
   * The linear frame with its depth.
   */
  linear: THREE.WebGLRenderTarget;

  /**
   * Pyramid levels 1 and deeper, each half the one above, as deep as the
   * deepest kernel.
   */
  pyramid: THREE.WebGLRenderTarget[];

  /**
   * One pair of blur targets per glare kernel, in the kernels' order.
   */
  kernels: IFilmKernelTargets[];
}
