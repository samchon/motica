import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IStyledSportBallThrow } from "./IStyledSportBallThrow";

/** A planted one-handed delivery of a held rigid prop. */
export interface IHeldThrow {
  /** The throwing hand, which holds `prop` alone. */
  side: AutoMovieHumanSide;
  /** The held prop that flies. */
  prop: string;
  /** The point of the prop, in its own frame, that passes the target. */
  point: IAutoMovieVector3;
  /** The delivery's style: its release landmark, angle and clock. */
  style: IStyledSportBallThrow["style"];
  /** The release angle above the horizontal, degrees; the style's when absent. */
  elevation?: number;
  /** The world point the prop's `point` passes, read at the release second. */
  target: (t: number) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
}
