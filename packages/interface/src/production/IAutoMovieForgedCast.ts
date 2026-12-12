import type { IAutoMovieModel } from "../model/IAutoMovieModel";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/** Validated stand-in models keyed by cast node, retaining each authored model. */
export type IAutoMovieForgedCast = IAutoMovieResult<Record<string, IAutoMovieModel>, IAutoMovieConstraintError, null>;
