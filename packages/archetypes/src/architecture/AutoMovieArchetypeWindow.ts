import { AutoMovieEngineGravity } from "@automovie/engine";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeUnits } from "../core/AutoMovieArchetypeUnits";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import "../internal/building-access/ADA_RANGES";
import { WINDOW_BANDS } from "../internal/building-openings/WINDOW_BANDS";
import { WINDOW_UNITS } from "../internal/building-openings/WINDOW_UNITS";
import { createWindowArchetype } from "../internal/building-openings/createWindowArchetype";

/** Constructs a composite window with a movable glazed sash and fixed sill. */
export namespace AutoMovieArchetypeWindow {
  /**
   * The kinds of window sash:
   *
   * - `casement`: a hinged casement turning about its right edge.
   * - `hung`: a vertically hung sash sliding up.
   * - `sliding`: a horizontally sliding sash moving along `-X`.
   */
  export type Kind = "casement" | "hung" | "sliding";

  /**
   * Movable `sash`, its riding `handle`, fixed `sill` ledge and fixed frame
   * `aperture`.
   */
  export type Affordance = "sash" | "handle" | "sill" | "aperture";

  /**
   * Opening width and height, sill height, applicable handle height and linear
   * travel in metres. `swing` is in degrees and mass in kilograms.
   */
  export type Dimension =
    | "width"
    | "height"
    | "sillHeight"
    | "handleHeight"
    | "swing"
    | "travel"
    | "mass";

  /**
   * Required sash kind, optional scene ID, applicable measurements and optional
   * pane fracture calibration.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Selects the sash structure, travel axis and applicable bands. */
    kind: Kind;

    /** Scene object ID, defaulting to `window`. */
    id?: string;

    /**
     * Optional finite positive scene-specific parameter for simulated pane
     * fracture, in joules.
     */
    fractureEnergy?: number;
  }

  /**
   * Build a casement, hung or sliding window above its floor-level base.
   *
   * A casement turns about its right edge on the `-Y` hinge axis. A hung sash
   * slides along `+Y`, and a sliding sash moves along `-X`. The `handle`
   * travels with the sash. The `sill` and `aperture` stay fixed.
   *
   * @param params Required kind, optional scene ID, applicable measurements and
   *   optional simulated pane fracture calibration.
   * @param seed Numeric seed for omitted measurements. With no seed, the frame
   *   opening is 0.9 metres wide by 1.05 metres high.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeWindow.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWindow.Affordance,
    AutoMovieArchetypeWindow.Dimension
  > {
    return createWindowArchetype(params, seed);
  }

  /**
   * Historical pane-test reference energy, in joules. A simulated pane uses the
   * scene's independently authored `fractureEnergy` calibration.
   *
   * @see https://iibec.org/publication-post/on-the-weakening-of-weathered-window-glass-and-its-effect-on-human-impact-resistance-two-fatality-case-studies/
   */
  export const BREAKING: number =
    25 *
    AutoMovieArchetypeUnits.FOOT *
    AutoMovieArchetypeUnits.POUND *
    AutoMovieEngineGravity.STANDARD;

  /** The three accepted sash kinds in casement, hung and sliding order. */
  export const KINDS: readonly Kind[] = ["casement", "hung", "sliding"];

  /** Units used for window sizes, sash motion and assembled mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = WINDOW_UNITS;

  /**
   * Applicable dimensions by sash kind. Casements draw a swing angle and
   * sliding kinds draw a linear travel.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = WINDOW_BANDS;
}
