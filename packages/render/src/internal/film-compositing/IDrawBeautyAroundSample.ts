import type * as THREE from "three";

/** One shutter or lens sample a beauty layer's accumulation draws around. */
export interface IDrawBeautyAroundSample {
  /** The camera the sample is drawn through. */
  camera: THREE.Camera;

  /** The sample's output second. */
  seconds: number;

  /**
   * The sample's index, from 0.
   *
   * @minimum 0
   * @multipleOf 1
   */
  index: number;
}
