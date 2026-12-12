import type { IAutoMoviePlacedPixelsError, IAutoMovieResult } from "@automovie/interface";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import * as THREE from "three";

import { captureFramebufferRestore } from "../raster-processing/captureFramebufferRestore";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import type { ICameraOcclusionMasks } from "./ICameraOcclusionMasks";
import { refuseCameraMeasurement } from "./refuseCameraMeasurement";
import type { ICameraOcclusionScratch } from "./ICameraOcclusionScratch";
import type { IRenderCameraOcclusionMasksProps } from "./IRenderCameraOcclusionMasksProps";
import { countCameraOcclusionPixels } from "./countCameraOcclusionPixels";

export function renderMasks(
  props: IRenderCameraOcclusionMasksProps,
  scratch: ICameraOcclusionScratch,
): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
  const {
    renderer,
    scene,
    camera,
    sampleWidth,
    sampleHeight,
    region,
    factor,
    depthBits,
    drawables,
    passes,
  } = props;
  const context: WebGLRenderingContext | WebGL2RenderingContext =
    renderer.getContext();
  const restoreFramebuffer: () => void = captureFramebufferRestore(renderer);
  const background: THREE.Scene["background"] = scene.background;
  const {
    target: renderTarget,
    white,
    black,
  }: ICameraOcclusionMasks = scratch.masks(region.width, region.height);

  // The delivered raster's viewport, shifted so the region's corner is the origin.
  renderTarget.viewport.set(-region.x, -region.y, sampleWidth, sampleHeight);
  const restore: (() => void)[] = [
    (): void => {
      for (const drawable of drawables) {
        drawable.mesh.layers.mask = drawable.layers;
        drawable.mesh.material = drawable.material;
      }
    },
    (): void => {
      scene.background = background;
    },
    restoreFramebuffer,
  ];
  let result: IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null>;
  try {
    result = draw();
  } catch (error: unknown) {
    return restoreRenderModeState(restore, { error });
  }
  restoreRenderModeState(restore);
  if (!result.success) scratch.discardTarget();
  return result;

  /**
   * Reads one indistinguishable-depth output raster without changing the
   * camera.
   */
  function draw(): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
    renderer.setRenderTarget(renderTarget);
    if (
      context.checkFramebufferStatus(context.FRAMEBUFFER) !==
        context.FRAMEBUFFER_COMPLETE ||
      context.getParameter(context.DEPTH_BITS) !== depthBits
    )
      return unavailable("delivery scratch depth precision mismatch");
    const bytes: Uint8Array = scratch.readback(region.width, region.height);
    function read(
      pack: boolean,
      isolated?: Uint8Array,
    ): ReturnType<typeof countCameraOcclusionPixels> {
      bytes.fill(127);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(
        renderTarget,
        0,
        0,
        region.width,
        region.height,
        bytes,
      );
      return countCameraOcclusionPixels({
        bytes,
        sampleWidth: region.width,
        sampleHeight: region.height,
        factor,
        pack,
        isolated,
      });
    }
    scene.background = new THREE.Color(0x000000);
    for (const drawable of drawables) {
      drawable.mesh.material = drawable.required ? white : black;
      if (!drawable.required) drawable.mesh.layers.mask = 0;
    }
    const isolated: ReturnType<typeof countCameraOcclusionPixels> = read(
      passes === 2,
    );
    if (isolated === undefined)
      return unavailable("invalid isolated delivery pixels");
    if (passes === 1 || isolated.count === 0)
      return {
        success: true,
        value: { passes: 1, pixels: { isolated: isolated.count, visible: isolated.count } },
      };
    for (const drawable of drawables)
      drawable.mesh.layers.mask = drawable.layers;
    const composite: ReturnType<typeof countCameraOcclusionPixels> = read(
      false,
      isolated.occupancy,
    );
    if (composite === undefined)
      return unavailable("composite pixels fall outside the isolated subject");
    return {
      success: true,
      value: { passes, pixels: { isolated: isolated.count, visible: composite.count } },
    };
  }

  function unavailable(reason: string): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
    return refuseCameraMeasurement(
      "placed-pixels", "unmeasured", "$input.auditRaster", { width: region.width, height: region.height },
      reason, "Use a delivery raster whose isolated and composite masks share the same depth and coverage.",
    );
  }
}
