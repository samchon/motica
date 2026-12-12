import type { IAutoMovieMotionHumanResolveHumanPosture, IAutoMovieVector3 } from "@automovie/interface";

import type { prepareReadHumanFoot } from "../foot-support/prepareReadHumanFoot";

/**
 * Common solved geometry needed by all static balance measurements.
 */
export interface IHumanBalanceReadingPlaced {
  /** A partial display may still supply geometry after a limb refusal. */
  admission?: IAutoMovieMotionHumanResolveHumanPosture.ISeeded["admission"];

  /**
   * Borrowed sole geometry bound to this trial's complete displayed FK.
   */
  feet: ReturnType<ReturnType<typeof prepareReadHumanFoot>>;

  /**
   * Actual whole-body mass centre in world metres.
   */
  centre: IAutoMovieVector3;

  /**
   * Original foot-outline bearing points in their original order.
   */
  base: IAutoMovieVector3[];
}
