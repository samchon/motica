import { AutoMovieEngineMotionJet } from "@automovie/engine";

import { jet as jetImplementation } from "../internal/nonhuman-propulsion/squid-motion/jet";

/** Jet swimming for a squid mantle. */
export namespace AutoMovieMotionSquid {
  /** The mantle and funnel dimensions, pulse timing and initial world course. */
  export interface IJet extends AutoMovieEngineMotionJet.IProps {
    /**
     * The later pulse whose thrust reverses, a zero-based index from 1 to `count - 1`.
     *
     * @minimum 1
     * @multipleOf 1
     */
    reverseAt?: number;
  }

  /**
   * Swim by mantle pulses with an optional reversal.
   *
   * The half-ellipsoid mantle has fixed depth and opening. Its radii and
   * depth are in metres, period in seconds and contraction, refill and
   * closing in shares. The first contraction starts at settled inlet speed.
   *
   * `at(t)` points +Z along the initial course and holds the endpoints.
   * Bind the leading end toward +Z. A reversal keeps that attitude and
   * reverses thrust, carrying velocity into the pulse before travel reverses.
   * `closing(t)` reads normalized contraction. Each pulse emits
   * `contract<k>`, `refill<k>` and `coast<k>` from index zero.
   * Oblique steering and escape jets require separate motion.
   *
   * @param props Mantle and funnel dimensions, timing, water and world placement.
   * @returns The prepared swim or the jet kernel's refusal and correction.
   * @mechanics delegated
   * @see {@link AutoMovieEngineMotionJet.prepare} for admission and the pulse model.
   * @see {@link https://doi.org/10.1093/icb/icad086 | York et al., mantle contraction and jet direction}
   * @see {@link https://doi.org/10.1093/icb/icn043 | Bartol et al., arms-first and tail-first jetting}
   */
  export function jet(
    props: IJet,
  ): ReturnType<typeof AutoMovieEngineMotionJet.prepare> {
    return jetImplementation(props);
  }
}
