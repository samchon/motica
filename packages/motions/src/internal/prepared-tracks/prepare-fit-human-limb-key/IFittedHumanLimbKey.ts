import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanLimbKey } from "../IHumanLimbKey";

/** A fit seed, with its wrist in key coordinates for a material contact. */
export interface IFittedHumanLimbKey extends NonNullable<IHumanLimbKey["fitted"]> {
  /** Refit a straight key toward its neighbours' swivel, in degrees. */
  continueSwivel?: (swivel: number) => IAutoMovieResult<IFittedHumanLimbKey, IAutoMovieMotionError, null>;
}
