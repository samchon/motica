import { Box3, Mesh } from "three";
import type { ICameraPixelRectangle } from "./ICameraPixelRectangle";
import type { ICameraRayScene } from "./ICameraRayScene";
import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";

export interface IPreparedCameraSubject {
  meshes?: Mesh[];
  bounds?: Box3;
  readScreenBox?: true;
  screenBox?: ICameraPixelRectangle;
  /** Scene and camera world matrices are current for every target in this sample. */
  worldCurrent?: true;
  /** Known Three entry points for a Node pre-check. */
  three?: readonly ICameraThreeRuntime[];
  /** Shared visibility reads for the settled headless sample. */
  cameraScene?: ICameraRayScene;
}
