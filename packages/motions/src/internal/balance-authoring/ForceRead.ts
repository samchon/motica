import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanBalanceAppliedForce } from "./IHumanBalanceAppliedForce";

/** Forces are usable together only when all of their application points resolve. */
export type ForceRead = IAutoMovieResult<IHumanBalanceAppliedForce[], IAutoMovieMotionError, null>;
