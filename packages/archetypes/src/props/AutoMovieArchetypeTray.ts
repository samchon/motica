import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { createTrayArchetype } from "../internal/seeded-parameters/createTrayArchetype";
import { TRAY_BANDS } from "../internal/tableware-geometry/TRAY_BANDS";
import { TRAY_CLEARANCE } from "../internal/tableware-geometry/TRAY_CLEARANCE";
import { TRAY_GRIP } from "../internal/tableware-geometry/TRAY_GRIP";
import { TRAY_MODELS } from "../internal/tableware-geometry/TRAY_MODELS";
import { TRAY_UNITS } from "../internal/tableware-geometry/TRAY_UNITS";
import { TRAY_WALL } from "../internal/tableware-geometry/TRAY_WALL";
import { AutoMovieArchetypeCarryBasket } from "./AutoMovieArchetypeCarryBasket";
import { AutoMovieArchetypeServingTray } from "./AutoMovieArchetypeServingTray";

/** Constructs the tray archetype from its recipe. */
export namespace AutoMovieArchetypeTray {
  /**
   * Replay a saved tray variant with the original dimensions, identifier and
   * model choices.
   *
   * @param params The historic selector and optional fixed settings in the
   *   original units.
   * @param seed Draws the omitted settings. Omit it for the original seedless
   *   defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeTray.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTray.Affordance,
    AutoMovieArchetypeTray.Dimension
  > {
    return createTrayArchetype(params, seed);
  }

  /** Each saved selector's named producer. */
  export interface IProducers {
    /** The named producer for the saved `tray` selector. */
    tray: typeof AutoMovieArchetypeServingTray.create;

    /** The named producer for the saved `basket` selector. */
    basket: typeof AutoMovieArchetypeCarryBasket.create;
  }

  /** Resolve the exact named producer for a saved selector on demand. */
  export const PRODUCERS: Readonly<IProducers> = {
    get tray(): typeof AutoMovieArchetypeServingTray.create {
      return AutoMovieArchetypeServingTray.create;
    },
    get basket(): typeof AutoMovieArchetypeCarryBasket.create {
      return AutoMovieArchetypeCarryBasket.create;
    },
  };

  /**
   * The kinds:
   *
   * - `tray`: a low serving tray with end grips.
   * - `basket`: a deep carry basket with an overhead handle.
   */
  export type Kind = "tray" | "basket";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["tray", "basket"];

  /** The floor's and the walls' thickness, metres: an estimate. */
  export const WALL: number = TRAY_WALL;

  /** A basket handle's diameter, metres: an estimate. */
  export const GRIP: number = TRAY_GRIP;

  /**
   * A basket handle's height above the rim, metres: a hand's clearance, an
   * estimate.
   */
  export const CLEARANCE: number = TRAY_CLEARANCE;

  /**
   * The affordance ids:
   *
   * - `inside`: the floor inside, facing up.
   * - `leftHandle`, `rightHandle`: a tray's short end rims at `+X` and `-X`,
   *   taken from outside.
   * - `handle`: a basket's bar over its middle, along `Z`.
   * - `palm`: a serving tray's flat-hand hold under its floor's centre.
   * - `rest`: a serving tray's socket on its floor's centre, where a glass
   *   stands.
   */
  export type Affordance =
    | "inside"
    | "leftHandle"
    | "rightHandle"
    | "handle"
    | "palm"
    | "rest";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`: along `X`.
   * - `depth`: along `Z`.
   * - `height`: the walls' top above the base.
   * - `mass`: kilograms.
   */
  export type Dimension = "width" | "depth" | "height" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = TRAY_UNITS;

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
    /** Which carrier. */
    kind: K;

    /** The kind's model; drawn from the seed when absent. */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `tray` when absent. */
    id?: string;
  }

  /** A model's read figures, by dimension. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** IKEA's SMÖRLING, GRILLTIDER and SMULA trays. */
    tray: "smorling" | "grilltider" | "smula";

    /** IKEA's two RISATORP baskets. */
    basket: "risatorp25" | "risatorp42";
  }

  /**
   * The models read: IKEA's SMÖRLING, GRILLTIDER and SMULA trays and its two
   * RISATORP baskets. GOKVÄLLÅ is not built: its page gives no height.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models whole, the default first, width x depth x height:
   * SMÖRLING 36 x 20 x 3, GRILLTIDER 40 x 30 x 2 and SMULA 52 x 35 x 3 cm
   * (https://www.ikea.com/gb/en/p/smoerling-serving-tray-set-of-2-beech-10570660/,
   * https://www.ikea.com/gb/en/p/grilltider-serving-tray-stainless-steel-40615153/,
   * https://www.ikea.com/gb/en/p/smula-tray-transparent-40041131/); RISATORP 25
   * x 26 x 18 and 42 x 27 x 23 cm
   * (https://www.ikea.com/au/en/p/risatorp-basket-white-60480544/,
   * https://www.ikea.com/gb/en/p/risatorp-basket-white-20527633/).
   */
  export const MODELS: Readonly<{
    [K in Kind]: Readonly<Record<IKindModels[K], Figures>>;
  }> = TRAY_MODELS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = TRAY_BANDS;
}
