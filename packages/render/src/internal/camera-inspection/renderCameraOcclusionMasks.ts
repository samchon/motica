import type { IAutoMoviePlacedPixelsError, IAutoMovieResult } from "@automovie/interface";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import type { ICameraOcclusionLease } from "./ICameraOcclusionLease";
import type { ICameraOcclusionScratch } from "./ICameraOcclusionScratch";
import type { IRenderCameraOcclusionMasksProps } from "./IRenderCameraOcclusionMasksProps";
import { renderMasks } from "./renderMasks";
import { withCameraOcclusionScratch } from "./withCameraOcclusionScratch";

/**
 * Paint the admitted binary variant of the scene in a depth-matched scratch
 * framebuffer the size of the subject's region, viewed through the full
 * delivery viewport, and count the subject's delivered pixels.
 *
 * The first pass draws the subject white alone; the second draws every
 * drawable, the subject white and the rest black, so a subject pixel stays
 * white only where nothing nearer covers it.
 *
 * @param props The admitted scene, drawables, region and pass count.
 * @returns The measured isolated and visible pixel counts, or the reason the
 *   scratch framebuffer could not reproduce the delivered raster.
 */
export function renderCameraOcclusionMasks(
  props: IRenderCameraOcclusionMasksProps,
  lease?: ICameraOcclusionLease,
): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
  return lease !== undefined && lease.renderer === props.renderer
    ? renderMasks(props, lease.scratch)
    : withCameraOcclusionScratch(
        (owned: ICameraOcclusionScratch): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> =>
          renderMasks(props, owned),
      );
}
