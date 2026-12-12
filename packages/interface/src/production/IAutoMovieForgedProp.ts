import type { IAutoMoviePropSpec } from "../harness/IAutoMoviePropSpec";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/** Admission of the authored prop spec against its model and articulation rules. */
export type IAutoMovieForgedProp = IAutoMovieResult<IAutoMoviePropSpec, IAutoMovieConstraintError, null>;
