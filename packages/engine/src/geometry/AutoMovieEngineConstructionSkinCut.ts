import type {
  IAutoMovieResult,
  IAutoMovieConstructionSkinCut,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { createConstructionSkinCut } from "../internal/construction-skin/createConstructionSkinCut";

/**
 * A face's skin cut by a surface fixed in space: the curve `u = rho(v)` on the
 * face's chart along which the skin enters the region a set of planes keeps,
 * read with the two derivatives a band's edge needs
 * (`IAutoMovieConstructionSplit.ICut`).
 *
 * The region is `G(x) >= 0`, `G` the minimum of the planes' signed distances
 * `g_i(x) = n_i . (x - q_i)`, or with a rounding length `r` their smooth
 * minimum `-r ln(sum_i exp(-g_i / r))`, which lies below the minimum by at most
 * `r ln(planes)` and has the gradient `sum_i w_i n_i`, `w_i = exp(-g_i / r) /
 * sum`, and the Hessian `-(sum_i w_i n_i n_i^T - grad grad^T) / r`. On the skin
 * `S(u, v)` the residual is `F(u, v) = G(S(u, v))`; the rail's station at a
 * phase is the first root of `F` in `u` from the end that faces the band, and
 * by the implicit function theorem `rho' = -F_v / F_u` and `rho'' = -(F_vv + 2
 * F_uv rho' + F_uu rho'^2) / F_u`, every term the chain rule on the skin's own
 * 2-jet, so no derivative is differenced.
 */
export namespace AutoMovieEngineConstructionSkinCut {
  /**
   * Build a cut, or the reason it cannot be built.
   *
   * At each of `samples` phases the residual is read along the face's own
   * stations from the end that faces the band; the first station at which it
   * turns positive brackets the root, found by bisection to the last bit. A
   * reading at any phase starts Newton's iteration from the two nearest
   * admitted roots joined linearly and falls back to that bracketing when the
   * iteration leaves the domain or does not settle, so a reading depends on its
   * phase alone.
   *
   * @param input The skin, the planes and the sampling.
   * @returns The cut, or the refusal naming the phase.
   */
  export function create(
    input: IAutoMovieConstructionSkinCut.IInput,
  ): IAutoMovieResult<IAutoMovieConstructionSkinCut.ICut, IAutoMovieGeometryError, null> {
    return createConstructionSkinCut(input);
  }
}
