import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/** Findings from the engine constraint checks that ran for an artifact. */
export type IAutoMovieConstraintValidation = IAutoMovieResult<null, IAutoMovieConstraintError>;
