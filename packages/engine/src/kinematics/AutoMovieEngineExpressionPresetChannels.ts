import type {
  AutoMovieArkitChannel,
  AutoMovieExpressionPreset,
} from "@automovie/interface";

import { EXPRESSION_PRESET_CHANNELS } from "../internal/expression-channels/EXPRESSION_PRESET_CHANNELS";

/**
 * The ARKit channels each expression preset drives, with the factor its
 * intensity is multiplied by.
 *
 * `AutoMovieEngineKinematics.expressionChannelWeights` expands a preset by
 * this table for morph targets and for the joints a model binds to channels,
 * and the viewer sums the five mouth presets' channels by viseme weight from
 * it, so a preset means the same channels everywhere. Its gaze rows are
 * {@link AutoMovieEngineGazePresetChannels}.
 */
export const AutoMovieEngineExpressionPresetChannels: Readonly<
  Partial<
    Record<
      AutoMovieExpressionPreset,
      readonly (readonly [AutoMovieArkitChannel, number])[]
    >
  >
> = EXPRESSION_PRESET_CHANNELS;
