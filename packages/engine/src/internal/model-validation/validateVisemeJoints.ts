import type {
  AutoMovieSkinJoint,
  IAutoMovieBone,
  IAutoMovieHelperBone,
  IAutoMovieSkeleton,
  IAutoMovieViolationAppendSink,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import { VISEMES } from "../dialogue-visemes/VISEMES";

/**
 * Admit a model's viseme-to-joint bindings against its skeleton.
 *
 * Each binding needs one of the 15 visemes, a joint among the skeleton's
 * bones and helpers, finite angles and, only on a helper, a finite slide; a
 * viseme binds a joint once. `sil` moves nothing, so a binding of it is
 * refused.
 *
 * @param bindings The model's `visemeJoints`.
 * @param skeleton The model's rig, or `null` for an unrigged model.
 * @param path Diagnostic path of `bindings`.
 * @param collector Receives the violations.
 */
export function validateVisemeJoints(
  bindings: readonly IAutoMovieVisemeJoint[],
  skeleton: IAutoMovieSkeleton | null,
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
  bindings.forEach((binding: IAutoMovieVisemeJoint, i: number): void => {
    const bp: string = `${path}[${i}]`;
    if (!VISEMES.has(binding.viseme))
      collector.push(
        "type",
        `${bp}.viseme`,
        `"${binding.viseme}" is not a viseme`,
        binding.viseme,
      );
    else if (binding.viseme === "sil")
      collector.push(
        "type",
        `${bp}.viseme`,
        `"sil" moves nothing`,
        binding.viseme,
      );
    const helper: boolean = helpers.has(binding.joint);
    if (!bones.has(binding.joint) && !helper)
      collector.push(
        "type",
        `${bp}.joint`,
        `"${binding.joint}" is neither a bone nor a helper of this model's skeleton`,
        binding.joint,
      );
    const key: string = `${binding.viseme}\u0000${binding.joint}`;
    if (seen.has(key))
      collector.push(
        "type",
        bp,
        `"${binding.viseme}" binds "${binding.joint}" more than once`,
        binding.viseme,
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
        `humanoid bone "${binding.joint}" does not slide; carry its translation as the viseme's morph target`,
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
