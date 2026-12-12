import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CANE_HANDLE } from "../internal/mobility-aid-geometry/CANE_HANDLE";
import { INFUSION_STAND } from "../internal/mobility-aid-geometry/INFUSION_STAND";
import { MOBILITY_AID_BANDS } from "../internal/mobility-aid-geometry/MOBILITY_AID_BANDS";
import { MOBILITY_AID_MODELS } from "../internal/mobility-aid-geometry/MOBILITY_AID_MODELS";
import { MOBILITY_AID_UNITS } from "../internal/mobility-aid-geometry/MOBILITY_AID_UNITS";
import { WALKER_HANDLE_HEIGHTS } from "../internal/mobility-aid-geometry/WALKER_HANDLE_HEIGHTS";
import { createMobilityAidArchetype } from "../internal/mobility-aid-geometry/createMobilityAidArchetype";
import { AutoMovieArchetypeCane } from "./AutoMovieArchetypeCane";
import { AutoMovieArchetypeInfusionStand } from "./AutoMovieArchetypeInfusionStand";
import { AutoMovieArchetypeWalker } from "./AutoMovieArchetypeWalker";

/** Constructs the mobility aid archetype from its recipe. */
export namespace AutoMovieArchetypeMobilityAid {
  /**
   * Replay a saved mobilityAid variant with the original dimensions, identifier
   * and model choices.
   *
   * @param params The historic selector and optional fixed settings in the
   *   original units.
   * @param seed Draws the omitted settings. Omit it for the original seedless
   *   defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeMobilityAid.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeMobilityAid.Affordance,
    AutoMovieArchetypeMobilityAid.Dimension
  > {
    return createMobilityAidArchetype(params, seed);
  }

  /** Each saved selector's named producer. */
  export interface IProducers {
    /** The named producer for the saved `cane` selector. */
    cane: typeof AutoMovieArchetypeCane.create;

    /** The named producer for the saved `walker` selector. */
    walker: typeof AutoMovieArchetypeWalker.create;

    /** The named producer for the saved `infusionStand` selector. */
    infusionStand: typeof AutoMovieArchetypeInfusionStand.create;
  }

  /** Resolve the exact named producer for a saved selector on demand. */
  export const PRODUCERS: Readonly<IProducers> = {
    get cane(): typeof AutoMovieArchetypeCane.create {
      return AutoMovieArchetypeCane.create;
    },
    get walker(): typeof AutoMovieArchetypeWalker.create {
      return AutoMovieArchetypeWalker.create;
    },
    get infusionStand(): typeof AutoMovieArchetypeInfusionStand.create {
      return AutoMovieArchetypeInfusionStand.create;
    },
  };

  /**
   * The kinds, each built by its own producer:
   *
   * - `cane`: an offset walking cane, `AutoMovieArchetypeCane`.
   * - `walker`: a walking frame, `AutoMovieArchetypeWalker`.
   * - `infusionStand`: a wheeled infusion stand,
   *   `AutoMovieArchetypeInfusionStand`.
   */
  export type Kind = "cane" | "walker" | "infusionStand";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["cane", "walker", "infusionStand"];

  /**
   * The infusion stand's read construction, metres and kilograms: its castors'
   * and base legs' diameters, its outer tube's length, its inner tube's
   * diameter and its weighted base's mass, Provita's I-PRE003 / I-PRE013; its
   * five legs are counted in the catalogue's photographs of the stand (pp. 13
   * and 16), as its text states no count.
   */
  export const STAND: Readonly<IStand> = INFUSION_STAND;

  /**
   * The cane's offset handle, forward of the shaft, metres: the 120 mm CCOHS
   * recommends for a tool handle
   * (https://www.ccohs.ca/oshanswers/ergonomics/handtools/tooldesign.html), the
   * length a hand closes round.
   */
  export const HANDLE: number = CANE_HANDLE;

  /**
   * The affordance ids:
   *
   * - `grip`: a cane's handle, taken from above.
   * - `leftGrip`, `rightGrip`: a walker's side rails at `+X` and `-X`, taken from
   *   above.
   * - `tip`: the foot on the floor, facing down.
   * - `hook`: an infusion stand's hooks at its top, where the bags hang.
   */
  export type Affordance = "grip" | "leftGrip" | "rightGrip" | "tip" | "hook";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the handle's top above the floor; an infusion stand's top, where
   *   its hooks are.
   * - `diameter`: a cane's shaft, a walker's tube, an infusion stand's outer
   *   tube.
   * - `width`, `depth`: a walker's across `X` and along `Z`; `width` an infusion
   *   stand's base diameter.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "diameter" | "width" | "depth" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = MOBILITY_AID_UNITS;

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
    /** Which aid. */
    kind: K;

    /** A walker's model; drawn from the seed when absent. */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `mobilityAid` when absent. */
    id?: string;
  }

  /** A model's read figures, by dimension. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** None: a cane has no read models. */
    cane: never;

    /** Drive Medical's adult and junior deluxe folding walkers. */
    walker: "adult" | "junior";

    /** None: an infusion stand has no read models. */
    infusionStand: never;
  }

  /**
   * The walkers read: Drive Medical's deluxe two-button folding walker, adult
   * (10210-1, 10210-4ASM) and junior (10211-4ASM).
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models whole, the default first: the adult walker 7.5 lb and
   * the junior 7 lb, the sheet's weights in the order of its item rows
   * (https://shop.drivemedical.com/us/en/products/mobility/walkers/push-button/deluxe-folding-walker-two-button-with-5-wheels/p/10210-1/downloadPdf).
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<Record<IKindModels[K], Figures>>;
  }> = MOBILITY_AID_MODELS;

  /**
   * Each walker model's own handle height range, metres: the sheet's 32 to 39
   * in for the adult and 25 to 32.25 in for the junior.
   */
  export const HANDLE_HEIGHTS: Readonly<
    Partial<Record<Model, IAutoMovieArchetypeBand>>
  > = WALKER_HANDLE_HEIGHTS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = MOBILITY_AID_BANDS;

  /** The infusion stand's measured construction, the shape of `STAND`. */
  export interface IStand {
    /** The number of base legs. */
    legs: number;

    /** Each castor's diameter, metres. */
    castor: number;

    /** Each base leg's diameter, metres. */
    leg: number;

    /** The outer tube's length, metres. */
    outer: number;

    /** The inner tube's diameter, metres. */
    inner: number;

    /** The weighted base's mass, kilograms. */
    base: number;
  }
}
