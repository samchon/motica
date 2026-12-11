import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IStagedCatchTime } from "./IStagedCatchTime";

/**
 * A staged intercept read from the canonical prop at one authored second.
 */
export interface ICatchObjectInterception {
  /**
   * The contact's action-local second.
   */
  contact: number;

  /**
   * World velocity immediately before contact, in metres per second.
   */
  speed: IAutoMovieVector3;

  /**
   * The ball's world centre on the action clock up to contact.
   */
  before(t: number): IAutoMovieVector3;

  /**
   * The explicit ungloved two-hand sphere uses its fitted palm material.
   */
  sphereHands?: true;

  /** The explicitly prepared posture that carries the catch. */
  staged?: IStagedCatchTime;
}
