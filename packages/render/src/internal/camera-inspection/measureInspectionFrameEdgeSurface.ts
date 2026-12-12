import type { IAutoMovieFrameEdgeError, IAutoMovieResult } from "@automovie/interface";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { measureCameraFrameEdgeSurface } from "./measureCameraFrameEdgeSurface";

/** Check drawn surfaces against frustum sides under the triangle budget. */
export function measureInspectionFrameEdgeSurface(
  props: AutoMovieRenderInspectionCamera.IFrameEdgeSurfaceProps,
): IAutoMovieResult<AutoMovieRenderInspectionCamera.IFrameEdgeSurfaceClear | AutoMovieRenderInspectionCamera.IFrameEdgeSurfaceCut, IAutoMovieFrameEdgeError, null> {
  return measureCameraFrameEdgeSurface(props);
}
