import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Address available to a time-based inspection or overlay. */
export interface IAutoMovieErrorLocation {
  /** Name of the affected subject. */
  readonly subject?: string;

  /** Name of the affected action. */
  readonly act?: string;

  /** One-based occurrence of the action. */
  readonly instance?: number;

  /** Second on the film clock. */
  readonly filmTime?: number;

  /** Witness position in metres in the scene's world frame. */
  readonly point?: IAutoMovieVector3;
}
