import { Box3, Camera, Frustum, Matrix4, Object3D, Scene } from "three";

import type { ICameraRayScene } from "./ICameraRayScene";

/**
 * Actual delivery camera and one required subject passing coarse framing.
 */
export interface ISampleCameraOcclusionProps {
  /**
   * Original scene including candidate blockers.
   */
  scene: Scene;

  /**
   * Output camera with crop, viewport shape and world transform realized.
   */
  camera: Camera;

  /**
   * Resolved displayed root of the required subject.
   */
  target: Object3D;

  /**
   * Admitted enclosing world bounds of the required subject.
   */
  bounds: Box3;

  /**
   * Combined world-to-delivery clip projection.
   */
  projection: Matrix4;

  /**
   * Six delivery clip planes.
   */
  frustum: Frustum;

  /**
   * Total candidate triangle count allowed for this witness pass.
   */
  triangleBudget: number;

  /** Scene world matrices were updated for the whole sample by the caller. */
  worldCurrent?: true;

  /** Shared visibility reads for a Node pre-check. */
  cameraScene?: ICameraRayScene;
}
