import type {
  AutoMovieInspectionDepthPreset,
  AutoMovieInspectionPosePreset,
} from "@automovie/interface";

import type { AutoMovieRenderSceneRenderMode } from "../../scene/AutoMovieRenderSceneRenderMode";

/**
 * The render-mode overrides an inspection shade selects: the direct-embedder
 * options, plus the pass presets a capture request carries. The presets draw
 * correctly only through the pipeline the inspection hosts run, so the public
 * `AutoMovieRenderSceneRenderMode.IApplyOptions` does not expose them.
 */
export interface IApplyRenderModeOptions
  extends AutoMovieRenderSceneRenderMode.IApplyOptions {
  /** The depth pass's normalization; `linear` when absent. */
  depthPreset?: AutoMovieInspectionDepthPreset;

  /** What the pose pass draws; `bone-segments` when absent. */
  posePreset?: AutoMovieInspectionPosePreset;
}
