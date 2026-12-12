import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** Two declarations claim the same semantic identity. */
export interface IAutoMovieSemanticMaskDuplicateIdentityError
  extends IAutoMovieErrorBase<"semantic-mask", "duplicate-identity"> {
  /** Stable semantic identity shared by the declarations. */
  readonly semanticId: string;
}
