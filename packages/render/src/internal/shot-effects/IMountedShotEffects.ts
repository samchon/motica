import type { IAutoMovieRenderEffectViewerObject } from "../../scene/IAutoMovieRenderEffectViewerObject";
import type { IMountedWaterFeature } from "./IMountedWaterFeature";

/** The drawn effects and water features of one shot. */
export interface IMountedShotEffects {
  /** One billboard emitter per compiled effect, in declaration order. */
  readonly effects: readonly IAutoMovieRenderEffectViewerObject[];

  /** One surface and spray per water feature, in declaration order. */
  readonly water: readonly IMountedWaterFeature[];
}
