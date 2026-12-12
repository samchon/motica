import type { IAutoMovieSceneCollision } from "@automovie/interface";
import * as THREE from "three";

/**
 * One source-owned layer, after its exact placement and world-matrix update.
 */
export interface ICollisionPartLayer {
  /**
   * Placed root whose visible descendants are drawn.
   */
  root: THREE.Object3D;

  /**
   * Named identities and exemptions given by a model or formation owner.
   */
  ownership?: ReadonlyMap<THREE.Object3D, Omit<IAutoMovieSceneCollision.IPart, "geometry">>;

  /**
   * Roots whose source already supplied placed parts. Their descendants are
   * not scanned.
   */
  opaque?: ReadonlyMap<THREE.Object3D, readonly IAutoMovieSceneCollision.IPart[]>;
}
