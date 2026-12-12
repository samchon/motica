import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import type { ObjectRowReader } from "./ObjectRowReader";

/** An actor's bound shot-local reader and whether its motion is held. */
export interface IPreparedActorSample<Result> {
  /** Read the actor at shot-local seconds from its slots in a row. */
  readonly sample: (t: number, row: ObjectRowReader) => IAutoMovieResult<Result, IAutoMovieGeometryError, null>;

  /** Whether the actor holds its node pose with no motion. */
  readonly held: boolean;
}
