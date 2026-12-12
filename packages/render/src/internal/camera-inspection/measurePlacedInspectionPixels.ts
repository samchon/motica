import type { IAutoMoviePlacedPixelsError, IAutoMovieResult } from "@automovie/interface";
import { Object3D } from "three";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { measureCameraOcclusionPixels } from "./measureCameraOcclusionPixels";
import { refuseCameraMeasurement } from "./refuseCameraMeasurement";

/**
 * Measure native isolated and visible pixels for a unique semantic root.
 *
 * Refuse opaque surfaces whose overlapping depth ranges leave draw order unknown.
 */
export function measurePlacedInspectionPixels(
  sample: IAutoMovieRenderDrawScene.IPlacedSample,
  target: Object3D | undefined,
): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
  if (sample.mode === "viewer" || sample.auditRaster === undefined)
    return refuseCameraMeasurement(
      "placed-pixels", "unmeasured", "$input.sample.auditRaster", sample.mode,
      "Native placed pixels require a capture or delivery renderer audit.",
      "Measure the sample in a capture or delivery renderer with its raster audit enabled.",
    );
  if (target === undefined)
    return refuseCameraMeasurement(
      "placed-pixels", "unmeasured", "$input.target", null,
      "The source supplied no placed target root.",
      "Select the world root of a required drawable in the placed sample.",
    );
  return measureCameraOcclusionPixels({
    ...sample.auditRaster,
    scene: sample.scene,
    camera: sample.camera,
    target,
    width: sample.width,
    height: sample.height,
  });
}
