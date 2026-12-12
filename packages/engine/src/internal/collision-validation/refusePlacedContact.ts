import type {
  IAutoMovieConstraintError,
  IAutoMovieConstraintViolation,
  IAutoMoviePlacedContactInvalidResult,
  IAutoMovieResult,
} from "@automovie/interface";

import { foldConstraintFindings } from "../validation-shared/foldConstraintFindings";

/** Keep each input or measurement violation that prevented the contact read. */
export function refusePlacedContact(
  violations: readonly IAutoMovieConstraintViolation[],
): IAutoMovieResult.IFailure<IAutoMoviePlacedContactInvalidResult, IAutoMovieConstraintError> {
  return {
    success: false,
    value: { type: "invalid" },
    ...foldConstraintFindings(violations),
  };
}
