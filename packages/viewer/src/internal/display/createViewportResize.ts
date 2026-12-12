import * as THREE from "three";

import type { AutoMovieViewerDisplay } from "../../display/AutoMovieViewerDisplay";

/**
 * Create the resizer that keeps a renderer's drawing buffer and a camera's
 * aspect on the viewport. Each call reports whether the raster or projection
 * changed, and refuses nonpositive sizes or drawing-buffer extents a canvas
 * cannot hold.
 *
 * @param request Renderer and perspective camera to keep in step.
 * @returns The resizer taking CSS width, height and pixel ratio.
 */
export function createViewportResize(
  request: AutoMovieViewerDisplay.IViewportResizeRequest,
): (width: number, height: number, pixelRatio: number) => boolean {
  const { renderer, camera } = request;
  const size: THREE.Vector2 = new THREE.Vector2();
  return (width: number, height: number, pixelRatio: number): boolean => {
    if (width <= 0 || height <= 0 || pixelRatio <= 0)
      throw new Error(
        "Viewer viewport requires positive CSS dimensions and a positive pixel ratio.",
      );
    if (
      ![Math.floor(width * pixelRatio), Math.floor(height * pixelRatio)].every(
        (extent: number): boolean => extent > 0 && extent <= 0xffffffff,
      )
    )
      throw new Error(
        "Viewer drawing-buffer dimensions must fit positive canvas unsigned-long extents.",
      );
    renderer.getSize(size);
    const rasterChanged: boolean =
      size.x !== width ||
      size.y !== height ||
      renderer.getPixelRatio() !== pixelRatio;
    const projectionChanged: boolean = camera.aspect !== width / height;
    if (!rasterChanged && !projectionChanged) return false;
    if (rasterChanged) renderer.setDrawingBufferSize(width, height, pixelRatio);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    return true;
  };
}
