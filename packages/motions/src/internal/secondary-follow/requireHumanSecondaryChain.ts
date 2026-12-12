import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionFinding } from "../human-refusal-diagnostics/IHumanMotionFinding";

/** Require an ordered chain of children attached to the driving bone. */
export function requireHumanSecondaryChain(
  context: IAutoMovieMotionHumanActionContext,
  driver: AutoMovieHumanoidBone,
  chain: readonly AutoMovieHumanoidBone[],
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const findings: IHumanMotionFinding[] = [];
  if (chain.length === 0)
    findings.push({
      kind: "parameter",
      axis: "chain",
      value: chain,
      reason: "a follow needs at least one bone to swing",
      fix: "name the chain's bones from the driver outward",
    });
  for (const [i, id] of chain.entries()) {
    const parent: AutoMovieHumanoidBone = chain[i - 1] ?? driver;
    const found: IAutoMovieBone | undefined = context.body.skeleton.bones.find(
      (bone: IAutoMovieBone): boolean => bone.bone === id,
    );
    if (found === undefined || found.parent !== parent)
      findings.push({
        kind: "parameter",
        axis: `chain[${i}]`,
        value: id,
        reason:
          found === undefined
            ? `the body has no bone ${id}`
            : `${id} hangs from ${found.parent ?? "nothing"}, not from ${parent}`,
        fix: "name the chain's bones in order, each the child of the one before, the first a child of the driver",
      });
  }
  return findings.length === 0
    ? { success: true, value: undefined }
    : humanValidationFailure(context, findings);
}
