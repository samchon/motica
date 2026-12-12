import type {
  IAutoMovieResult,
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskError,
} from "@automovie/interface";

import { verifySemanticMask } from "./verifySemanticMask";

/** Serialize the canonical mask only after verification. */
export function renderSemanticMaskSidecar(
  input: unknown,
): IAutoMovieResult<string, IAutoMovieSemanticMaskError, null> {
  const result: IAutoMovieResult<
    IAutoMovieSemanticMask,
    IAutoMovieSemanticMaskError,
    null
  > = verifySemanticMask(input);
  if (!result.success) return result;
  return {
    success: true,
    value: `${JSON.stringify(result.value, null, 2)}\n`,
  };
}
