import type { IAutoMovieRigidTransform } from "@automovie/interface";

import type { IAdvancePause } from "../IAdvancePause";
import type { IBracedAdvance } from "./IBracedAdvance";

/**
 * One prop advance and the floor poses it joins, in film seconds and world
 * metres.
 */
export interface IAdvance {
  /**
   * Lift begins.
   */
  start: number;

  /**
   * The next tip becomes planted.
   */
  end: number;

  /** Floor pose at lift. */
  from: IAutoMovieRigidTransform;

  /** Floor pose at touchdown. */
  to: IAutoMovieRigidTransform;

  /** The stationary aid's braced support window, when authored. */
  brace?: IBracedAdvance;

  /**
   * The optional hold after both feet reach this station.
   */
  pause: IAdvancePause | undefined;
}
