import type { IAutoMovieMotionError, IAutoMovieMotionHumanProp } from "@automovie/interface";

import type { IHeld } from "./prepare-initial-prop-holds/IHeld";

/** The admitted prop declarations and the fitted holds they give the people. */
export interface IInitialHumanPropCustody {
  props: readonly IAutoMovieMotionHumanProp[];
  holds: ReadonlyMap<string, readonly IHeld[]>;
  diagnostics: readonly IAutoMovieMotionError[];
}
