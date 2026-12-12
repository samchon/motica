import type {
  AutoMovieSkinJoint,
  IAutoMovieExpressionJoint,
  IAutoMovieHumanVisemeWeights,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import { VISEMES } from "../dialogue-visemes/VISEMES";
import { speakingVisemeShare } from "./speakingVisemeShare";

/**
 * The morph target weights a model's visemes set over its expression's, for a
 * model that carries `viseme_<name>` targets.
 *
 * Each viseme but `sil` weighs its target `viseme_<name>` by its weight,
 * clamped to `[0, 1]`, and 0 outside speech, so a target never outlasts its
 * line. Each channel whose expression joint moves a joint a viseme binds
 * keeps `1 - s` of its weight, `s` the speaking share
 * (`speakingVisemeShare`): the visemes take that joint over by `s`, so its
 * channel's target, what the channel's joint motion leaves, yields to the
 * visemes' by the same share, as `prepareResolveExpressionJoints` yields the
 * joint. Every other channel keeps the expression's weight.
 *
 * @param channels The expression's channel weights
 *   (`expressionChannelWeights`).
 * @param visemes The viseme weights, or `undefined` outside speech.
 * @param bindings The model's `expressionJoints`.
 * @param visemeBindings The model's `visemeJoints`.
 * @returns The weights to set over the expression's channel weights.
 */
export function visemeExpressionWeights(
  channels: ReadonlyMap<string, number>,
  visemes: IAutoMovieHumanVisemeWeights | undefined,
  bindings: readonly IAutoMovieExpressionJoint[],
  visemeBindings: readonly IAutoMovieVisemeJoint[],
): Map<string, number> {
  const share: number = speakingVisemeShare(visemes);
  const out: Map<string, number> = new Map();
  for (const viseme of VISEMES)
    if (viseme !== "sil")
      out.set(
        `viseme_${viseme}`,
        share === 0 ? 0 : Math.max(0, Math.min(1, visemes![viseme] ?? 0)),
      );
  if (share === 0) return out;
  const owned: Set<AutoMovieSkinJoint> = new Set(
    visemeBindings.map((b: IAutoMovieVisemeJoint): AutoMovieSkinJoint => b.joint),
  );
  for (const binding of bindings)
    if (owned.has(binding.joint))
      out.set(binding.channel, (channels.get(binding.channel) ?? 0) * (1 - share));
  return out;
}
