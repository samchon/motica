import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

/**
 * Every one-axis joint's value from the travels given, by place, and their
 * places in the order the caller gave them.
 */
export type ITravels = (
  travels: readonly (number | undefined)[],
  order: readonly number[],
) => IAutoMovieResult<readonly (number | undefined)[], IAutoMovieConstraintError, null>;
