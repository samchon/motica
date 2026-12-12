import type {
  AutoMovieSkinJoint,
  IAutoMovieExpressionJoint,
  IAutoMovieHumanVisemeWeights,
  IAutoMovieJointMotion,
  IAutoMovieMotionSample,
  IAutoMoviePose,
  IAutoMovieSkeleton,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import { expressionChannelWeights } from "../expression-channels/expressionChannelWeights";
import { prepareAddJointMotions } from "../joint-motions/prepareAddJointMotions";
import { speakingVisemeShare } from "./speakingVisemeShare";

/**
 * Prepare the joint motions a model binds to expression channels and visemes,
 * resolved on a sampled pose before gaze, as RigLogic sums a joint's control
 * deltas.
 *
 * Each channel's weight is the one `expressionChannelWeights` gives the
 * morph targets: its own listed weight, else its preset's share of the
 * intensity, clamped to `[0, 1]`. Each binding moves its joint by that weight
 * times its motion, added to the pose's own articulation and the other
 * bindings on the joint, and the sum is clamped to the joint's constraint and
 * slide range. The expression is kept, so the channel still drives the morph
 * target of its name.
 *
 * While the model speaks, the visemes take over every joint a viseme binding
 * moves by the speaking share `s` (`speakingVisemeShare`): each viseme
 * binding moves its joint at its viseme's weight, clamped to `[0, 1]`, and
 * the channel bindings on those joints at `1 - s` of their weight. A held
 * viseme (`s = 1`) owns the joint alone, `{ sil: 1 }` or no visemes resolve
 * the channels alone, as without viseme bindings, and a line's onset blends
 * between them without a jump. Every other joint keeps its channels.
 *
 * @param skeleton The model's skeleton, with the bones' ROM and the helpers.
 * @param bindings The model's `expressionJoints`.
 * @param visemeBindings The model's `visemeJoints`.
 * @returns The reader of a sample and the speaking visemes; the sample itself
 *   when no binding carries weight.
 */
export function prepareResolveExpressionJoints(
  skeleton: IAutoMovieSkeleton,
  bindings: readonly IAutoMovieExpressionJoint[],
  visemeBindings: readonly IAutoMovieVisemeJoint[] = [],
): (
  sample: IAutoMovieMotionSample,
  visemes?: IAutoMovieHumanVisemeWeights,
) => IAutoMovieMotionSample {
  if (bindings.length === 0 && visemeBindings.length === 0)
    return (sample: IAutoMovieMotionSample): IAutoMovieMotionSample => sample;
  const motions: IAutoMovieJointMotion[] = [...bindings, ...visemeBindings];
  const add: (pose: IAutoMoviePose, weights: readonly number[]) => IAutoMoviePose =
    prepareAddJointMotions(skeleton, motions);
  const owned: Set<AutoMovieSkinJoint> = new Set(
    visemeBindings.map((b: IAutoMovieVisemeJoint): AutoMovieSkinJoint => b.joint),
  );
  const weights: number[] = new Array<number>(motions.length).fill(0);

  return (
    sample: IAutoMovieMotionSample,
    visemes?: IAutoMovieHumanVisemeWeights,
  ): IAutoMovieMotionSample => {
    const share: number =
      visemeBindings.length === 0 ? 0 : speakingVisemeShare(visemes);
    if (sample.expression === null && share === 0) return sample;
    const channels: Map<string, number> = expressionChannelWeights(
      sample.expression,
    );
    for (let i: number = 0; i < bindings.length; ++i) {
      const binding: IAutoMovieExpressionJoint = bindings[i]!;
      const weight: number = channels.get(binding.channel) ?? 0;
      weights[i] = owned.has(binding.joint) ? weight * (1 - share) : weight;
    }
    for (let i: number = 0; i < visemeBindings.length; ++i)
      weights[bindings.length + i] =
        share === 0
          ? 0
          : Math.max(0, Math.min(1, visemes![visemeBindings[i]!.viseme] ?? 0));
    const pose: IAutoMoviePose = add(sample.pose, weights);
    return pose === sample.pose ? sample : { pose, expression: sample.expression };
  };
}
