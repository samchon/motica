import type {
  IAutoMovieResult,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { applyConstructionContinuation } from "../internal/solid-construction/applyConstructionContinuation";
import { signConstructionContinuation } from "../internal/solid-construction/signConstructionContinuation";

/**
 * A continuation's shared end layer: the host chain's end layer re-expressed as
 * the part chain's end layer. With complete consistent source jets, the part
 * carries the host's section and both station derivatives at the shared ring,
 * giving the two faces the same C2 boundary data.
 *
 * The part's stations leave the ring the way the host's continue it when the
 * two ends differ (a host's top under a part's bottom): the layer is copied as
 * it is. When the two ends are the same (top on top, bottom on bottom), the
 * part's stations run against the host's, so the part's layer is the host's in
 * the frame `(u, -v)`, whose normal `v x u` is reversed: its control points are
 * reindexed `m -> -m mod N` with their `z` negated, which keeps every point of
 * the ring and its counter-clockwise turn about the new normal; the phase `psi`
 * on the part is then `-psi` on the host. First station derivatives change sign
 * with the station's direction, second ones do not; the lift along the normal
 * changes sign with the normal.
 *
 * Different orders retain their original chains only when ConstructionBoundary
 * admits already equal whole native scalar2, frame2 and absent/constant lift2.
 * Their compatibility rows are separate density-specific projections, not the
 * native geometry; no endpoint or adjoining interval is rewritten on that
 * path.
 */
export namespace AutoMovieEngineConstructionContinuation {
  /**
   * The direction sign of a pair of ends.
   *
   * @param hostEnd The host face's shared end.
   * @param partEnd The part face's shared end.
   * @returns 1 when the part's stations continue the host's, -1 when they run
   *   against them.
   */
  export function sign(
    hostEnd: "bottom" | "top",
    partEnd: "bottom" | "top",
  ): 1 | -1 {
    return signConstructionContinuation(hostEnd, partEnd);
  }

  /**
   * The part chain with its end layer replaced by the host's.
   *
   * @param host The host chain.
   * @param hostEnd The host's shared end.
   * @param part The part chain.
   * @param partEnd The part's shared end.
   * @returns The part chain, or the premise the pair breaks.
   */
  export function apply(
    host: IAutoMovieLoftChain,
    hostEnd: "bottom" | "top",
    part: IAutoMovieLoftChain,
    partEnd: "bottom" | "top",
  ): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
    return applyConstructionContinuation(host, hostEnd, part, partEnd);
  }
}
