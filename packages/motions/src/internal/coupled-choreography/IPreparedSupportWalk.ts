import type {
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import type { SupportWalkInstant } from "./SupportWalkInstant";

/** One role's clock and walk in a supported walk. */
export interface IPreparedSupportWalk {
  /** The act's phases: the arms drawn and taken, then the walk. */
  phases: IAutoMovieMotionHumanPhases<SupportWalkInstant>;

  /** The walk, the act's base. */
  walk: IAutoMovieMotionHumanPreparedPart;
}
