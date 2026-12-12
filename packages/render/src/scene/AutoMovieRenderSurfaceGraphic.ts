import type * as THREE from "three";

import { hideSurfaceGraphic } from "../internal/surface-graphics/hideSurfaceGraphic";
import { measureSurfaceGraphicLegibility } from "../internal/surface-graphics/measureSurfaceGraphicLegibility";
import { prepare as prepareInternal } from "../internal/surface-graphics/prepare";
import type { IAutoMovieRenderSurfaceGraphicLegibility } from "./IAutoMovieRenderSurfaceGraphicLegibility";

/** Mount surface graphics and control their pass visibility. */
export namespace AutoMovieRenderSurfaceGraphic {
  /**
   * Hide the visible graphic roots for a pass that omits surface graphics.
   *
   * The returned function restores those roots. Hidden roots and selected keys
   * retain their previous state.
   *
   * @param scene The scene containing the mounted graphics.
   * @returns The restore function for this pass.
   */
  export function hide(scene: THREE.Scene): () => void {
    return hideSurfaceGraphic(scene);
  }

  /**
   * Mount the graphics of one shot and prepare their key playback.
   *
   * Each track mounts a named group half a millimetre above its surface. A
   * fixed surface rides the mounted model root. An articulated surface rides
   * its built rigid part, keeping the authored model-rest reading frame even
   * when that part is already posed.
   *
   * Each root holds one group per key, clipped to a declared outline. Use the
   * returned `apply` to select the key at a shot-local second. Each placed prop
   * keeps its own key state.
   *
   * Listed fonts decode before graphics are built. Text with no font uses the
   * system UI font. Images carried by the model decode from their PNG bytes.
   * Other images use the supplied loader. Textures use sRGB and start with the
   * image's top row at the face's top.
   *
   * @param props The shot, scene, model registry and mounted model lookup.
   * @returns A shot-owned graphics handle. Dispose it when the shot retires.
   * A refusal keeps independently mounted layers and tracks. Missing host bindings and
   * unsupported image resources can throw and release acquired resources.
   */
  export const prepare: typeof prepareInternal = prepareInternal;

  /**
   * Read how a mounted graphic shows through a delivery camera at the current
   * pose: whether the surface's whole rectangle is in frame with its printed
   * side toward the camera, how squarely it faces the camera and how many
   * pixels it spans. A graphic on an articulated panel is read where the panel
   * is posed now. Update the scene's world matrices and the camera's projection
   * first.
   *
   * @param scene The scene holding the mounted graphics.
   * @param camera The delivery camera.
   * @param node The placed prop's node id.
   * @param surface The surface affordance id.
   * @param size The surface's width and depth, metres.
   * @param viewport The delivered frame's size, pixels.
   * @returns The reading; ound is false when the graphic is not mounted.
   */
  export function legibility(
    scene: THREE.Object3D,
    camera: THREE.Camera,
    node: string,
    surface: string,
    size: IAutoMovieRenderSurfaceGraphicLegibility.ISize,
    viewport: IAutoMovieRenderSurfaceGraphicLegibility.IViewport,
  ): IAutoMovieRenderSurfaceGraphicLegibility {
    return measureSurfaceGraphicLegibility(
      scene,
      camera,
      node,
      surface,
      size,
      viewport,
    );
  }
}
