import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { STICK_BUILD_BANDS } from "../internal/sport-implements/STICK_BUILD_BANDS";
import { STICK_BUILD_UNITS } from "../internal/sport-implements/STICK_BUILD_UNITS";
import { createStickArchetype } from "../internal/sport-implements/createStickArchetype";
import { AutoMovieArchetypeCricketBat } from "./AutoMovieArchetypeCricketBat";
import { AutoMovieArchetypeFieldHockeyStick } from "./AutoMovieArchetypeFieldHockeyStick";
import { AutoMovieArchetypeIceHockeyStick } from "./AutoMovieArchetypeIceHockeyStick";
import { AutoMovieArchetypeLacrosseCrosse } from "./AutoMovieArchetypeLacrosseCrosse";

/** Constructs the stick archetype from its recipe. */
export namespace AutoMovieArchetypeStick {
  /**
   * Reads a saved stick recipe using its canonical producer.
   *
   * @param params The saved kind, optional identifier and any dimensions or
   *   choices the author supplied.
   * @param seed The seed used by the selected producer.
   * @returns The admitted model and its contacts, or findings on the saved recipe.
   */
  export function create(
    params: AutoMovieArchetypeStick.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStick.Affordance,
    AutoMovieArchetypeStick.Dimension
  > {
    return createStickArchetype(params, seed);
  }

  /**
   * The kinds of stick, each built by its own producer:
   *
   * - `iceHockey`: an ice hockey stick, `AutoMovieArchetypeIceHockeyStick`.
   * - `fieldHockey`: a field hockey stick, `AutoMovieArchetypeFieldHockeyStick`.
   * - `lacrosse`: a lacrosse crosse, `AutoMovieArchetypeLacrosseCrosse`.
   * - `cricketBat`: a cricket bat, `AutoMovieArchetypeCricketBat`.
   */
  export type Kind = "iceHockey" | "fieldHockey" | "lacrosse" | "cricketBat";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "iceHockey",
    "fieldHockey",
    "lacrosse",
    "cricketBat",
  ];

  /**
   * The affordance ids:
   *
   * - `grip`: where both hands hold the stick.
   * - `blade`: the striking face, its `+Y` out of it.
   * - `pocket`, `scoop`: the lacrosse ball's rest socket and the front edge of
   *   the head.
   */
  export type Affordance = "grip" | "blade" | "pocket" | "scoop";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: from the striking end's bottom to the shaft's or handle's top.
   * - `head`: an ice hockey blade's height, a field hockey head's height, a
   *   cricket bat blade's length.
   * - `reach`: an ice hockey blade's length from the heel.
   * - `width`, `depth`: an ice hockey shaft's section, a field hockey stick's
   *   diameter, a cricket bat blade's width and depth.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "length"
    | "head"
    | "reach"
    | "width"
    | "depth"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: typeof STICK_BUILD_UNITS = STICK_BUILD_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which stick. */
    kind: Kind;

    /** The model's id, unique in a scene; `stick` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: typeof STICK_BUILD_BANDS = STICK_BUILD_BANDS;

  /** Each saved selector's named producer. */
  export interface IProducers {
    /** The named producer for the saved `iceHockey` selector. */
    iceHockey: typeof AutoMovieArchetypeIceHockeyStick.create;

    /** The named producer for the saved `fieldHockey` selector. */
    fieldHockey: typeof AutoMovieArchetypeFieldHockeyStick.create;

    /** The named producer for the saved `lacrosse` selector. */
    lacrosse: typeof AutoMovieArchetypeLacrosseCrosse.create;

    /** The named producer for the saved `cricketBat` selector. */
    cricketBat: typeof AutoMovieArchetypeCricketBat.create;
  }

  /** The canonical producer for each saved kind. */
  export const PRODUCERS: Readonly<IProducers> = {
    iceHockey: AutoMovieArchetypeIceHockeyStick.create,
    fieldHockey: AutoMovieArchetypeFieldHockeyStick.create,
    lacrosse: AutoMovieArchetypeLacrosseCrosse.create,
    cricketBat: AutoMovieArchetypeCricketBat.create,
  };
}
