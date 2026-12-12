import type { IAutoMovieMotionError, IAutoMovieMotionHumanPreparedCurve, IAutoMovieResult } from "@automovie/interface";

import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";

/** The given wrist's fits at the response's landmarks and its refined position. */
export interface IGiven {
  /** One key per landmark, in landmark order: a pass at the meeting, then stops. */
  keys: readonly IHumanLimbKey[];

  /** The wrist's position, refined between the landmarks and the window's end. */
  position(): IAutoMovieResult<IAutoMovieMotionHumanPreparedCurve, IAutoMovieMotionError, null>;
}
