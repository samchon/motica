import type {
  IAutoMovieLowerWaterFeature,
  IAutoMovieWaterFeatureFrame,
} from "@automovie/interface";

import { prepareLowerWaterFeature } from "./prepareLowerWaterFeature";

/**
 * Lower one bound water feature to its state, surface and spray at a shot
 * second; a static feature reads step zero.
 */
export function lowerWaterFeature(
  props: IAutoMovieLowerWaterFeature.IProps,
): IAutoMovieWaterFeatureFrame {
  return prepareLowerWaterFeature(props)(props.time, props.cameraDistance);
}
