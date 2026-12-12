import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IShotObjects } from "./IShotObjects";
import type { ObjectRowReader } from "./ObjectRowReader";

/** A selector whose object channels are known before its row is projected. */
export interface ISelectorPlan {
  /** The shot objects an actor selector reads; absent for a fixed point. */
  readonly objects?: IShotObjects;

  /** Channel keys the selector reads from `objects`. */
  readonly keys: readonly string[];

  /** Bind the selector to its keys' slots in a projected row. */
  bind(slots: readonly number[]): (t: number, row: ObjectRowReader) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieGeometryError, null>;
}
