import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";
import type { IAutoMovieSemanticMaskCapacityError } from "./IAutoMovieSemanticMaskCapacityError";
import type { IAutoMovieSemanticMaskDuplicateIdentityError } from "./IAutoMovieSemanticMaskDuplicateIdentityError";

/** A semantic mask could not be derived or verified. */
export type IAutoMovieSemanticMaskError =
  | IAutoMovieSemanticMaskCapacityError
  | IAutoMovieSemanticMaskDuplicateIdentityError
  | IAutoMovieErrorBase<"semantic-mask", "unsupported" | "invalid" | "digest-mismatch">;
