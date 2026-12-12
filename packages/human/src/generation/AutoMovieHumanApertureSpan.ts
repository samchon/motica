import type {
  IAutoMovieHumanApertureSpan,
  IAutoMovieHumanBodyApertures,
  IAutoMovieHumanBranchEvent,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanApertureSpanKey } from "../internal/root-attachment/aperture-span/humanApertureSpanKey";
import { humanApertureSpanOf } from "../internal/root-attachment/aperture-span/humanApertureSpanOf";
import { humanApertureSpanPhaseOf } from "../internal/root-attachment/aperture-span/humanApertureSpanPhaseOf";

/**
 * The chains an opening is trimmed from, and its trim loop in each of their
 * parameter domains.
 *
 * Each point of the opening's margin is taken to its foot on every chain
 * whose sections pass near the margin: the front-most chain point
 * nearest the margin point's line of sight along the opening's `forward`
 * axis, solved by Gauss-Newton from the previous foot and once more from a
 * coarse search where that stalls. Where the line meets the skin the foot
 * lies on it, so the rim projects onto the margin's outline (the cut's own
 * definition). Where it meets none, because it runs along a slit's groove
 * between the lips or passes a nostril's outer end that overhangs the
 * nose's turning base, the point has no foot and the loop runs on through
 * the feet that exist. A point belongs to the chain whose foot lies on its
 * line, inside the chain (a foot held at a chain's end ring and pulling past
 * it belongs to the chain beyond).
 *
 * When the feet fall on two chains, those chains must meet at one shared ring
 * (an event's contact layer): the loop is split there, and each crossing of
 * the ring is solved once on the ring's owner (the event's parent, whose layer
 * the child copies) and its phase on the neighbour read from the same point on
 * the neighbour's section at that station, so both sides of the split share
 * one boundary point. Each chain then holds its part of the loop, closed past
 * the ring, as a polygon in its own chart for the cells it leaves out; the rim
 * is one closed loop of points, each on its own chain. An opening on one chain
 * is the case with no crossing.
 *
 * Every derivative is a difference taken inside the chain's station range,
 * one-sided at its ends, so no read leaves the chain.
 */
export namespace AutoMovieHumanApertureSpan {
  /**
   * The key of the one hole the chains of a spanning opening leave their
   * cells in, apart from the holes keyed by chain name.
   *
   * @param opening The opening's name.
   */
  export function key(opening: string): string {
    return humanApertureSpanKey(opening);
  }

  /**
   * The span of an opening, or the reason, with its numbers, why its margin
   * lies on no chain or pair of chains that share a ring.
   *
   * @param prepared The opening.
   * @param chains The candidate chains: the declared base alone, or every chain of the calibration.
   * @param events The calibration's events, which name the owner of a shared ring.
   */
  export function of(
    prepared: IAutoMovieHumanBodyApertures.IPrepared,
    chains: readonly IAutoMovieLoftChain[],
    events: readonly IAutoMovieHumanBranchEvent[],
  ): IAutoMovieResult<IAutoMovieHumanApertureSpan.ISpan, IAutoMovieGeometryError, null> {
    return humanApertureSpanOf(prepared, chains, events);
  }

  /**
   * The phase at which a chain's section at a station passes nearest a
   * point: the copy of an owner's ring point in a neighbour's chart.
   *
   * @param chain The chain.
   * @param s Its station, inside its range.
   * @param point The point, mm.
   * @param guess A phase near the answer.
   */
  export function phaseOf(
    chain: IAutoMovieLoftChain,
    s: number,
    point: readonly number[],
    guess: number,
  ): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    return humanApertureSpanPhaseOf(chain, s, point, guess);
  }
}
