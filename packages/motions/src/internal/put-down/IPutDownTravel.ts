import type { IAutoMovieMotionHumanPrehension } from "@automovie/interface";

import type { IFreePutDownRoute } from "./IFreePutDownRoute";

/**
 * The two paths and optional aperture crossing.
 */
export interface IPutDownTravel {
  /**
   * From the displayed entry wrist to the resting wrist.
   */
  carry: IAutoMovieMotionHumanPrehension.ITransport;
  /**
   * From the hanging wrist to the resting wrist, sampled backward on exit.
   */
  retreat: IAutoMovieMotionHumanPrehension.ITransport;
  /**
   * Seconds from entry to the aperture when specified.
   */
  aperture?: number;

  /** Action seconds at the approach, aperture and insertion stops of a routed carry. */
  stops?: readonly number[];

  /**
   * The free transports of an aperture's passage when one is specified:
   * the carry's from the entry wrist to the passage's first fixed stop (its
   * first approach stop, else the opening) and the retreat's between the
   * hanging wrist and that stop. Only the passage between them is a route
   * the hand must keep.
   */
  free?: IFreePutDownRoute;
}
