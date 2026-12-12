import * as THREE from "three";

import type { IAutoMovieRenderFilmResponseRenderer } from "../../scene/IAutoMovieRenderFilmResponseRenderer";

/** The `props` argument of `addFilmSample`. */
export interface IFilmSampleSumProps {
  /**
   * The renderer.
   */
  renderer: IAutoMovieRenderFilmResponseRenderer;

  /**
   * The scene, placed at this sample's second.
   */
  scene: THREE.Scene;

  /**
   * The camera of this sample.
   */
  camera: THREE.Camera;

  /**
   * The stage's linear half-float target with its depth.
   */
  linear: THREE.WebGLRenderTarget;

  /**
   * This sample's index, from 0.
   *
   * @minimum 0
   * @multipleOf 1
   */
  index: number;

  /**
   * The number of samples of the second, at least 2.
   *
   * @minimum 2
   * @multipleOf 1
   */
  count: number;

  /**
   * Work on the sample's linear light before it is added, such as the
   * medium's march; absent adds the scene's light as drawn.
   */
  march?: () => void;
}
