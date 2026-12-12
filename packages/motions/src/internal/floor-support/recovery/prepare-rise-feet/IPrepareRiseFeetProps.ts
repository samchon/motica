import type {
  AutoMovieHumanSide,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  prepareStandingLegs,
} from "../../../foot-support/prepareStandingLegs";

/**
 * The record of `IPrepareRiseFeetProps`'s site.
 */
export type IPrepareRiseFeetProps = {
  /**
   * The entry's ankle points, world metres.
   */
  feet: Record<AutoMovieHumanSide, IAutoMovieVector3>;

  /**
   * The ankles drawn beneath the pelvis, world metres.
   */
  drawn: Record<AutoMovieHumanSide, IAutoMovieVector3>;

  /**
   * Liftoff/touchdown seconds of each moving foot; absent feet stay planted.
   */
  swings: Partial<Record<AutoMovieHumanSide, readonly [number, number]>>;

  /**
   * Positive seconds of each swing.
   *
   * @exclusiveMinimum 0
   */
  draw: number;

  /**
   * The sine clearance's height, metres.
   */
  lift: number;

  /**
   * Fixed-yaw standing geometry with current-root knee goals.
   */
  legged: ReturnType<ReturnType<typeof prepareStandingLegs>>;
};
