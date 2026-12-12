import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { FOOD_BANDS } from "../internal/handheld-accessories/FOOD_BANDS";
import { FOOD_ESTIMATES } from "../internal/handheld-accessories/FOOD_ESTIMATES";
import { FOOD_KNUCKLE } from "../internal/handheld-accessories/FOOD_KNUCKLE";
import { FOOD_MODELS } from "../internal/handheld-accessories/FOOD_MODELS";
import { FOOD_STALK } from "../internal/handheld-accessories/FOOD_STALK";
import { FOOD_TEAR } from "../internal/handheld-accessories/FOOD_TEAR";
import { FOOD_UNITS } from "../internal/handheld-accessories/FOOD_UNITS";
import { createFoodArchetype } from "../internal/handheld-accessories/createFoodArchetype";

/** Constructs the food archetype from its recipe. */
export namespace AutoMovieArchetypeFood {
  /**
   * Food a hand takes to the mouth: a loaf of bread, an apple or a chicken
   * drumstick.
   *
   * Each lies on the floor of its own space at rest, as it lies on a plate's
   * `top`. `grip` is where the hand holds it and `bite` the place `handToFace`
   * brings to the mouth, as its `drink` task brings a cup's `lip`:
   *
   * - A loaf lies along `X` in two halves that meet at its middle; the hand at
   *   `grip` holds it from above at its middle, and `bite` is its `-X` end. Two
   *   hands tear it: one holds the `-X` half at `hold`, the other draws the
   *   `+X` half away along `+X` on the `tear` slider.
   * - An apple sits on its base with its stalk up; `grip` closes round it and
   *   `bite` is its side toward `+Z`, `+Y` the skin's outward normal.
   * - A drumstick lies along `X`, its meat toward `-X` and its bare knuckle
   *   toward `+X`; `grip` closes round the knuckle and `bite` is the meat's
   *   `-X` end.
   *
   * @param params The kind, the kind's model where it has read models, and any
   *   dimension the author fixes.
   * @param seed The seed that picks the model when none is given and draws
   *   every dimension left free inside its band; absent, the first model and
   *   the middle of each band.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeFood.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFood.Affordance,
    AutoMovieArchetypeFood.Dimension
  > {
    return createFoodArchetype(params, seed);
  }

  /** The kinds of food: a loaf of `bread`, an `apple` and a `drumstick`. */
  export type Kind = "bread" | "apple" | "drumstick";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["bread", "apple", "drumstick"];

  /**
   * An apple's stalk, metres: a construction estimate that no act reads and no
   * band declares.
   */
  export const STALK: Readonly<IStalk> = FOOD_STALK;

  /**
   * A drumstick's bare knuckle, metres, its length along the drumstick and its
   * diameter: an estimate no source gives, which sets the grip's length and
   * aperture.
   */
  export const KNUCKLE: Readonly<IKnuckle> = FOOD_KNUCKLE;

  /**
   * How far a loaf's torn half is drawn away, metres: a provisional estimate,
   * since the search 'tearing bread by hand distance halves pulled apart' found
   * recipes and customs that pull a loaf into halves, none giving how far.
   */
  export const TEAR: number = FOOD_TEAR;

  /**
   * A drumstick's length and its meat's diameter, metres: provisional estimates
   * that its bands declare, no source read giving either.
   */
  export const ESTIMATES: Readonly<IEstimates> = FOOD_ESTIMATES;

  /**
   * The affordance ids:
   *
   * - `grip`: where the hand holds it; a loaf from above at its middle, an apple
   *   round it, a drumstick round its knuckle.
   * - `bite`: the place brought to the mouth.
   * - `hold`: a loaf's `-X` half from above, held while the other half is torn
   *   away.
   * - `tear`: a loaf's `+X` half from above, a slider drawing that half away
   *   along `+X`.
   */
  export type Affordance = "grip" | "bite" | "hold" | "tear";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`, `width`, `height`: a loaf's along `X`, across and up; `length`
   *   also a drumstick's along `X`.
   * - `diameter`: an apple's, or a drumstick's meat across.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "width" | "height" | "diameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = FOOD_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which food. */
    kind: K;

    /** An apple's portion size; drawn from the seed when absent. */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `food` when absent. */
    id?: string;
  }

  /** A model's read figures, by dimension. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** None: a loaf has no read models. */
    bread: never;

    /** USDA's extra small, small, medium and large apple portions. */
    apple: "extraSmall" | "small" | "medium" | "large";

    /** None: a drumstick has no read models. */
    drumstick: never;
  }

  /** The apples read: USDA's extra small, small, medium and large portions. */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models whole, the default first: USDA FoodData Central 171688,
   * Apples, raw, with skin, its portions 2 1/2, 2 3/4, 3 and 3 1/4 in across at
   * 101, 149, 182 and 223 g (https://api.nal.usda.gov/fdc/v1/food/171688).
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<Record<IKindModels[K], Figures>>;
  }> = FOOD_MODELS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = FOOD_BANDS;

  /** An apple stalk's size, the shape of `STALK`. */
  export interface IStalk {
    /** The apple stalk's radius, metres. */
    radius: number;

    /** The apple stalk's length, metres. */
    length: number;
  }

  /** A drumstick's bare knuckle, the shape of `KNUCKLE`. */
  export interface IKnuckle {
    /** The bare knuckle's length along the drumstick, metres. */
    length: number;

    /** The bare knuckle's diameter, metres. */
    diameter: number;
  }

  /** A drumstick's estimated size, the shape of `ESTIMATES`. */
  export interface IEstimates {
    /** The drumstick's length, metres. */
    length: number;

    /** The drumstick meat's diameter, metres. */
    diameter: number;
  }
}
