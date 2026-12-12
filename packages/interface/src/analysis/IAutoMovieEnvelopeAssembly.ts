import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieEnvelopeLayer } from "./IAutoMovieEnvelopeLayer";

/**
 * One envelope build-up between indoor and outdoor air.
 *
 * The production declares its layers and surface films.
 * `AutoMovieEngineAnalysis.envelope` computes
 * `U = 1 / (Rsi + sum(t / lambda) + Rse)` and an interior surface temperature;
 * without an outdoor air temperature both runs are `not-run`.
 */
export interface IAutoMovieEnvelopeAssembly {
  /**
   * Stable assembly identity, unique within the request; reused as the sample
   * id.
   */
  id: string;

  /** Building boundary this assembly realizes; non-blank, not resolved here. */
  boundary: string;

  /**
   * Layers from the interior face outward; at least one, with unique ids. The
   * series sum is order-independent.
   */
  layers: readonly IAutoMovieEnvelopeLayer[];

  /**
   * Interior surface film resistance in m^2*K/W; finite, strictly positive.
   *
   * @exclusiveMinimum 0
   */
  interiorFilm: number;

  /**
   * Exterior surface film resistance in m^2*K/W; finite, strictly positive.
   *
   * @exclusiveMinimum 0
   */
  exteriorFilm: number;

  /**
   * Area in m^2, finite and above zero; weights the means and scales the fabric
   * heat loss.
   */
  area: number;

  /** Representative world point on the interior face, for the field overlay. */
  position: IAutoMovieVector3;
}
