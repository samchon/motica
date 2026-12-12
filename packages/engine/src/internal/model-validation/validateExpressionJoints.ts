import type {
  AutoMovieSkinJoint,
  IAutoMovieBone,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperBone,
  IAutoMovieLookAt,
  IAutoMovieSkeleton,
  IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import { GAZE_CHANNELS } from "../gaze-aim/GAZE_CHANNELS";
import { ARKIT_CHANNELS } from "../shape-validation/ARKIT_CHANNELS";

/**
 * Admit a model's channel-to-joint bindings against its skeleton and gaze.
 *
 * Each binding needs an ARKit channel, a joint among the skeleton's bones and
 * helpers, finite angles and, only on a helper, a finite slide; a channel binds
 * a joint once. A `"bone"` gaze already turns the eyes by the `eyeLook*`
 * channels, so a binding of one is refused, as it would turn the eyes twice.
 *
 * @param bindings The model's `expressionJoints`.
 * @param skeleton The model's rig, or `null` for an unrigged model.
 * @param lookAt The model's gaze declaration, if any.
 * @param path Diagnostic path of `bindings`.
 * @param collector Receives the violations.
 */
export function validateExpressionJoints(
  bindings: readonly IAutoMovieExpressionJoint[],
  skeleton: IAutoMovieSkeleton | null,
  lookAt: IAutoMovieLookAt | undefined,
  path: string,
  collector: IAutoMovieViolationAppendSink,
): void {
  const bones: Set<AutoMovieSkinJoint> = new Set(
    (skeleton?.bones ?? []).map(
      (bone: IAutoMovieBone): AutoMovieSkinJoint => bone.bone,
    ),
  );
  const helpers: Set<AutoMovieSkinJoint> = new Set(
    (skeleton?.helpers ?? []).map(
      (helper: IAutoMovieHelperBone): AutoMovieSkinJoint => helper.bone,
    ),
  );
  const seen: Set<string> = new Set();
  bindings.forEach((binding: IAutoMovieExpressionJoint, i: number): void => {
    const bp: string = `${path}[${i}]`;
    if (!ARKIT_CHANNELS.has(binding.channel))
      collector.push(
        "type",
        `${bp}.channel`,
        `"${binding.channel}" is not an ARKit channel`,
        binding.channel,
      );
    else if (lookAt?.type === "bone" && GAZE_CHANNELS.includes(binding.channel))
      collector.push(
        "type",
        `${bp}.channel`,
        `the "bone" lookAt already turns the eyes by "${binding.channel}"`,
        binding.channel,
      );
    const helper: boolean = helpers.has(binding.joint);
    if (!bones.has(binding.joint) && !helper)
      collector.push(
        "type",
        `${bp}.joint`,
        `"${binding.joint}" is neither a bone nor a helper of this model's skeleton`,
        binding.joint,
      );
    const key: string = `${binding.channel}\u0000${binding.joint}`;
    if (seen.has(key))
      collector.push(
        "type",
        bp,
        `"${binding.channel}" binds "${binding.joint}" more than once`,
        binding.channel,
      );
    seen.add(key);
    for (const axis of ["flexion", "abduction", "twist"] as const)
      if (!Number.isFinite(binding[axis]))
        collector.push(
          "range",
          `${bp}.${axis}`,
          `${axis} must be finite degrees`,
          binding[axis],
        );
    const slide = binding.translation;
    if (slide === undefined || slide === null) return;
    if (!helper && bones.has(binding.joint))
      collector.push(
        "type",
        `${bp}.translation`,
        `humanoid bone "${binding.joint}" does not slide; carry its translation as the channel's morph target`,
        binding.joint,
      );
    for (const key of ["x", "y", "z"] as const)
      if (!Number.isFinite(slide[key]))
        collector.push(
          "range",
          `${bp}.translation.${key}`,
          "slide must be finite metres",
          slide[key],
        );
  });
}
