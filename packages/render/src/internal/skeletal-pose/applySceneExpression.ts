import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  IAutoMovieExpression,
  IAutoMovieHumanVisemeWeights,
} from "@automovie/interface";

import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import { EXPRESSION_SINK_CHANNELS } from "./EXPRESSION_SINK_CHANNELS";
import { applyExpressionMorphTargets } from "./applyExpressionMorphTargets";
import { invalidateSkinnedPose } from "./invalidateSkinnedPose";
import { layerVisemeWeights } from "./layerVisemeWeights";

/**
 * Apply a sampled automovie expression to a viewer model.
 *
 * VRM-style expression targets receive preset and ARKit names directly.
 * Imported meshes with `morphTargetDictionary` receive exact or
 * case-insensitive matching names; generated primitive models simply no-op.
 * Skinned meshes then start a new pose revision, because morphs precede
 * skinning and move their bounds.
 *
 * Optional dialogue viseme weights layer over the authored expression: each
 * MPEG-4 viseme maps onto one of the five mouth presets, and the presets'
 * ARKit channels are summed by weight, so `{ aa: 0.5, O: 0.5 }` opens
 * `jawOpen` to 0.5 × 1 + 0.5 × 0.6 = 0.8. The mouth layer's channels replace
 * the authored values of the same channels.
 *
 * A model that carries `viseme_<name>` targets (`visemeTargets`) takes its
 * visemes' own shapes instead: each viseme weighs its target, 0 outside a
 * line, and the channels of the joints its visemes own yield by the speaking
 * share, so a held viseme alone sets the jaw and the tongue
 * (`AutoMovieEngineKinematics.visemeExpressionWeights`). Every other channel
 * keeps its authored weight.
 */
export function applySceneExpression(
  target: IAutoMovieRenderModelObject,
  expression: IAutoMovieExpression | null,
  visemes?: IAutoMovieHumanVisemeWeights,
): void {
  const weights: Map<string, number> =
    AutoMovieEngineKinematics.expressionChannelWeights(expression);
  if (target.visemeTargets === true)
    for (const [name, weight] of AutoMovieEngineKinematics.visemeExpressionWeights(
      weights,
      visemes,
      target.expressionJoints ?? [],
      target.visemeJoints ?? [],
    ))
      weights.set(name, weight);
  else if (visemes !== undefined) layerVisemeWeights(weights, visemes);
  applyExpressionMorphTargets(target.object, weights);

  // Morphs precede skinning, so a skinned mesh's bounds follow the new weights.
  invalidateSkinnedPose(target.object);
  for (const sink of target.expressionTargets ?? []) {
    for (const name of EXPRESSION_SINK_CHANNELS) sink.setExpressionValue(name, 0);
    for (const [name, weight] of weights) sink.setExpressionValue(name, weight);
  }
}
