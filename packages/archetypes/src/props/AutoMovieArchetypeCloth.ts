import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CLOTH_BANDS } from "../internal/textile-geometry/CLOTH_BANDS";
import { CLOTH_UNITS } from "../internal/textile-geometry/CLOTH_UNITS";
import { createCloth } from "../internal/textile-geometry/createCloth";

/** Public operations for Auto Movie Archetype Cloth. */
export namespace AutoMovieArchetypeCloth {
  /**
   * A cloth held in the hands: a towel or a sheet laid flat, or a flag on its
   * staff.
   *
   * A towel or a sheet lies flat on the floor, centred over the origin, its
   * `width` along `+X` and its `length` along `+Z`. A flag's staff stands on
   * the origin along `+Y`, and its panel hangs from the staff's top, its
   * `width` (the hoist) down the staff and its `length` (the fly) out along
   * `+X`, square to `+Z`. The drawn panel is the cloth at rest, flat and
   * unstrained. The record ({@link IRecord}, `AutoMovieArchetype.record`)
   * publishes that rest panel, its thickness and areal mass, and a flag's hoist
   * edge, so a soft law draping the cloth reads them from the model.
   *
   * @param params The model, and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The cloth or independent findings on its model and fixed dimensions.
   */
  export function create(
    params: AutoMovieArchetypeCloth.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCloth.Affordance,
    AutoMovieArchetypeCloth.Dimension
  > {
    return createCloth(params, seed);
  }

  /**
   * The cloths:
   *
   * - `towel`: a bath towel.
   * - `sheet`: a flat bed sheet.
   * - `flag`: a flag on a staff carried in the hands.
   */
  export type Model = "towel" | "sheet" | "flag";

  /** Every model. */
  export const MODELS: readonly Model[] = ["towel", "sheet", "flag"];

  /**
   * The affordance ids; a model lacks the ids it does not have:
   *
   * - `frontLeftCorner`, `frontRightCorner`, `backLeftCorner`,
   *   `backRightCorner`: a towel's or a sheet's corners on its top face, `+Z`
   *   front and `+X` left. Each is a handle pinched in a precision grip across
   *   the cloth's thickness, `+Y` up out of the face and `+X` out along the
   *   width.
   * - `grip`: a flag's clear staff below the panel, a handle the carrying hands
   *   hold anywhere along it in a power grip round the staff's diameter, `+X`
   *   up the staff.
   */
  export type Affordance =
    | "frontLeftCorner"
    | "frontRightCorner"
    | "backLeftCorner"
    | "backRightCorner"
    | "grip";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`: the cloth's shorter side; a flag's hoist, along the staff.
   * - `length`: its longer side; a flag's fly, away from the staff.
   * - `thickness`: the cloth's.
   * - `arealMass`: its mass per square metre, `kg/m2`.
   * - `staffLength`, `staffDiameter`: a flag's staff, floor to top.
   */
  export type Dimension =
    | "width"
    | "length"
    | "thickness"
    | "arealMass"
    | "staffLength"
    | "staffDiameter";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CLOTH_UNITS;

  /** The parameters: the model and any free dimension fixed inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The cloth. */
    model: Model;

    /** The model's id, unique in a scene; the model's name when absent. */
    id?: string;
  }

  /** The band of each free dimension, by model. */
  export const BANDS: Readonly<
    Record<Model, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = CLOTH_BANDS;

  /** What a cloth is built from, published with the model. */
  export interface IRecord {
    /** The record's kind. */
    kind: "cloth";

    /** The cloth. */
    model: Model;

    /**
     * The panel at rest, flat and unstrained: its centre, `+X` along its
     * `width`, `+Z` along its `length` and `+Y` out of its front face.
     */
    panel: IAutoMovieTransform;

    /** The panel's side along its `+X`, metres. */
    width: number;

    /** The panel's side along its `+Z`, metres. */
    length: number;

    /** The cloth's thickness, metres. */
    thickness: number;

    /** The cloth's mass per square metre, kilograms. */
    arealMass: number;

    /**
     * A flag's hoist, the panel edge sewn to the staff, from its top end to its
     * bottom; `null` for a loose cloth.
     */
    hoist: { from: IAutoMovieVector3; to: IAutoMovieVector3 } | null;
  }
}
