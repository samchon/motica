import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanSkeletonLaw,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSkeletonLawDefine } from "./humanSkeletonLawDefine";

/**
 * Preserve the existing bones-only reader while production consumes the
 * complete anatomical definition.
 *
 * @evidence contracts/common.md#principled-implementation Returns the bones of the same pure source definition.
 * @evidence contracts/common.md#clear-and-simple-design One wrapper retains the existing array contract.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No skin solve or second skeleton rule is introduced.
 * @evidence contracts/common.md#meaningful-documentation Names the complete source owner and the retained bones-only boundary.
 * @evidence contracts/performance.md#efficient-algorithms Delegates once to the fixed-size anatomy placement.
 * @evidence contracts/performance.md#reuse-equivalent-work Reuses the actual definition result rather than deriving a parallel skeleton.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns call-owned bones and retains no source globally.
 */
export function humanSkeletonLawDerive(
  root: IAutoMovieHumanBodyCalibration,
  inputs: IAutoMovieHumanSkeletonLaw.IInputs,
): IAutoMovieResult<IAutoMovieHumanCalibrationBone[], IAutoMovieGeometryError, null> {
  const law = humanSkeletonLawDefine(root, inputs);
  return law.success ? { success: true, value: law.value.bones } : law;
}
