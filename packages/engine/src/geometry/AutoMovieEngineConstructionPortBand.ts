import type {
  IAutoMovieResult,
  IAutoMovieConstructionBandEdge,
  IAutoMovieConstructionPortBand,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { IConstructionPortBandCurve2 } from "../internal/construction-port/IConstructionPortBandCurve2";
import type { IConstructionPortBandJet2 } from "../internal/construction-port/IConstructionPortBandJet2";
import { carriedConstructionPortBand } from "../internal/construction-port/carriedConstructionPortBand";
import { createConstructionPortBand } from "../internal/construction-port/createConstructionPortBand";
import { extendKeptSideConstructionPortBand } from "../internal/construction-port/extendKeptSideConstructionPortBand";

/**
 * A port's band whose seams are exact at every clock, each meeting its side G2.
 *
 * The band blends each side's own surface read past its seam (construction.md,
 * Ports), with `s` the cross share and `c` the clock:
 *
 * ```text
 * S(s, c) = W(s) A(sigma(s), c) + W(1 - s) B(sigma(1 - s), c),   W(s) = (1 - s)^3 (1 + 3 s + 6 s^2),   sigma(s) = s (1 + 3 s) / (1 + 3 s + 6 s^2)
 * ```
 *
 * `W` is the quintic Hermite value weight, flat to second order at both ends,
 * and `W sigma` the first-derivative weight, so at a column the band leaves
 * each seam with the column strip's ribbons. `A` reads the host from the port
 * curve inward; `B` reflects the part across its rail (`REFLECTED`), reading
 * only its rail and kept side. A weight flat to order n blends Gn (E.
 * Hartmann, "Parametric Gn blending of curves and surfaces", The Visual
 * Computer 17, 2001). Every derivative is the chain rule on the sides' own
 * 2-jets, so no third derivative is needed, unlike a band spanned from seam
 * 2-jets alone. Each side is read at most `sigma(1) = 0.4` of its ribbon.
 *
 * Clock fields join per-column values by the periodic cubic: the port curve's
 * share, each side's cross speed `g`, the part's phase `chi(c) = sense c +
 * delta(c)`, and a curved rail's station `rho`. The host's trim and the part's
 * rail cycle read the same fields (`IAutoMovieSolidCycle.IExact`). Between
 * seams the band differs from the column strip by third-order terms.
 */
export namespace AutoMovieEngineConstructionPortBand {
  /**
   * Build the band, or the reason it cannot be built.
   *
   * @param input The sides, the port curve and the column strip's results.
   * @returns The band, or the refusal.
   */
  export function create(
    input: IAutoMovieConstructionPortBand.IInput,
  ): IAutoMovieResult<IAutoMovieConstructionBandEdge, IAutoMovieGeometryError, null> {
    return createConstructionPortBand(input);
  }

  /**
   * Carry a band in by a cross profile: `band + shaped - plain`.
   *
   * `shaped` and `plain` are the profiled and plain column strips
   * (`AutoMovieEngineConstructionSplitBand.profiled`), all in the band's
   * chart. The result keeps the band's name, orientation, period and domain.
   *
   * @param band The exact band's surface.
   * @param shaped The profiled column strip's surface.
   * @param plain The plain column strip's surface.
   * @returns The carried band's surface, with the band's name, orientation,
   *   period and domain.
   */
  export function carried(
    band: IAutoMovieSolidSurface,
    shaped: IAutoMovieSolidSurface,
    plain: IAutoMovieSolidSurface,
  ): IAutoMovieSolidSurface {
    return carriedConstructionPortBand(band, shaped, plain);
  }

  /**
   * Extend a kept surface across a chart edge with the port's reflected
   * two-jet. The share advances away from the edge into the blend.
   */
  export function extendKeptSide(
    surface: IAutoMovieSolidSurface,
    edge: IConstructionPortBandCurve2,
    direction: IConstructionPortBandCurve2,
    share: number,
  ): IAutoMovieResult<IConstructionPortBandJet2, IAutoMovieGeometryError, null> {
    return extendKeptSideConstructionPortBand(surface, edge, direction, share);
  }
}
