import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BED_BANDS } from "../internal/bed-geometry/BED_BANDS";
import { BED_UNITS } from "../internal/bed-geometry/BED_UNITS";
import { createBedArchetype } from "../internal/seeded-parameters/createBedArchetype";
import { AutoMovieArchetypeBunkBed } from "./AutoMovieArchetypeBunkBed";
import { AutoMovieArchetypeCrib } from "./AutoMovieArchetypeCrib";
import { AutoMovieArchetypeGurney } from "./AutoMovieArchetypeGurney";
import { AutoMovieArchetypeHospitalBed } from "./AutoMovieArchetypeHospitalBed";
import { AutoMovieArchetypeMattress } from "./AutoMovieArchetypeMattress";
import { AutoMovieArchetypePlatformBed } from "./AutoMovieArchetypePlatformBed";

/** Replays saved bed variants through the named furniture producers. */
export namespace AutoMovieArchetypeBed {
  /**
   * Replay a stored platform bed, loose mattress, care bed, crib or bunk.
   *
   * @param params Saved kind, scene ID and applicable fixed dimensions. Only a
   *   loose mattress accepts `size`. The ID defaults to `bed`.
   * @param seed Numeric seed for free dimensions and the loose mattress size.
   *   Omit it for band midpoints and a single loose mattress.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeBed.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBed.Affordance,
    AutoMovieArchetypeBed.Dimension
  > {
    return createBedArchetype(params, seed);
  }

  /** Resolves each saved bed kind to the named factory that builds it. */
  export interface IProducers {
    /** Platform bed factory accepting the `single` settings. */
    single: typeof AutoMovieArchetypePlatformBed.create;

    /** Platform bed factory accepting the `double` settings. */
    double: typeof AutoMovieArchetypePlatformBed.create;

    /** Floor mattress factory with an optional catalogue size. */
    mattress: typeof AutoMovieArchetypeMattress.create;

    /** Hospital bed factory with a patient surface and side bars. */
    hospital: typeof AutoMovieArchetypeHospitalBed.create;

    /** Caster stretcher factory with a patient surface and side seats. */
    gurney: typeof AutoMovieArchetypeGurney.create;

    /** Crib factory with an enclosed mattress and side grasp bars. */
    crib: typeof AutoMovieArchetypeCrib.create;

    /** Bunk bed factory with two mattress levels and a guard bar. */
    bunk: typeof AutoMovieArchetypeBunkBed.create;
  }

  /**
   * Named factory functions by saved kind. Call the selected factory with its
   * own options.
   */
  export const PRODUCERS: Readonly<IProducers> = {
    get single(): typeof AutoMovieArchetypePlatformBed.create {
      return AutoMovieArchetypePlatformBed.create;
    },
    get double(): typeof AutoMovieArchetypePlatformBed.create {
      return AutoMovieArchetypePlatformBed.create;
    },
    get mattress(): typeof AutoMovieArchetypeMattress.create {
      return AutoMovieArchetypeMattress.create;
    },
    get hospital(): typeof AutoMovieArchetypeHospitalBed.create {
      return AutoMovieArchetypeHospitalBed.create;
    },
    get gurney(): typeof AutoMovieArchetypeGurney.create {
      return AutoMovieArchetypeGurney.create;
    },
    get crib(): typeof AutoMovieArchetypeCrib.create {
      return AutoMovieArchetypeCrib.create;
    },
    get bunk(): typeof AutoMovieArchetypeBunkBed.create {
      return AutoMovieArchetypeBunkBed.create;
    },
  };

  /**
   * The kinds of bed, each built by its own producer:
   *
   * - `single`, `double`: a platform bed 0.90 or 1.35 m wide,
   *   `AutoMovieArchetypePlatformBed`.
   * - `mattress`: a mattress laid on the floor, `AutoMovieArchetypeMattress`.
   * - `hospital`: a wheeled hospital bed with siderails,
   *   `AutoMovieArchetypeHospitalBed`.
   * - `gurney`: a stretcher on casters, `AutoMovieArchetypeGurney`.
   * - `crib`: a full-size crib with top rails, `AutoMovieArchetypeCrib`.
   * - `bunk`: a bunk bed with a guardrail, `AutoMovieArchetypeBunkBed`.
   */
  export type Kind =
    | "single"
    | "double"
    | "mattress"
    | "hospital"
    | "gurney"
    | "crib"
    | "bunk";

  /** Saved kind values accepted by `create`. */
  export const KINDS: readonly Kind[] = [
    "single",
    "double",
    "mattress",
    "hospital",
    "gurney",
    "crib",
    "bunk",
  ];

  /**
   * The contacts available across saved bed kinds.
   *
   * `surface` is the mattress top, with the head at local `-Z`. In a bunk it is
   * the lower mattress. `leftSide` and `rightSide` frame its long edges on `+X`
   * and `-X`. A crib has no side seats. Hospital beds and cribs expose
   * `leftRail` and `rightRail` at their side bars. A bunk adds the `upper`
   * mattress surface and the continuous `-X` `guard`.
   */
  export type Affordance =
    | "surface"
    | "leftSide"
    | "rightSide"
    | "leftRail"
    | "rightRail"
    | "upper"
    | "guard";

  /**
   * The saved bed dimensions use metres, except `mass` in kilograms.
   *
   * `width` and `length` describe the mattress. `thickness` is mattress depth
   * in Y. Platform `height` is the mattress top. Crib `height` is the top of
   * the frame and bunk `height` is its overall height. `overallLength` and
   * `overallWidth` describe applicable outer frames. `litter` is the support
   * height below a care bed's mattress. `rail` is measured from the mattress
   * top on a hospital bed and from the mattress support on a crib. `gap`
   * separates bunk mattress supports and `clearance` gives the lower mattress
   * support height.
   */
  export type Dimension =
    | "width"
    | "length"
    | "height"
    | "thickness"
    | "overallLength"
    | "overallWidth"
    | "litter"
    | "rail"
    | "gap"
    | "clearance"
    | "mass";

  /** Metres for bed geometry and kilograms for empty model mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BED_UNITS;

  /** UK single or double catalogue size for a loose mattress. */
  export type Mattress = "single" | "double";

  /**
   * Saved bed kind, optional loose-mattress catalogue size and applicable band
   * dimensions.
   */
  export type IParams = IMattressParams | IFramedBedParams;

  /** A loose mattress, with its catalogue size. */
  export interface IMattressParams extends ISharedParams {
    /** Selects the loose mattress. */
    kind: "mattress";

    /**
     * Loose-mattress catalogue size. Defaults to `single` when no value or seed
     * is supplied.
     */
    size?: Mattress;
  }

  /** Any other bed, which has no loose-mattress catalogue size. */
  export interface IFramedBedParams extends ISharedParams {
    /** Selects the named construction and its applicable dimensions. */
    kind: Exclude<Kind, "mattress">;

    /** Never present: only a loose mattress has a catalogue size. */
    size?: never;
  }

  /**
   * Band dimensions by saved kind. The loose-mattress catalogue owns its width
   * and length.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = BED_BANDS;

  /**
   * The parameters every bed shares: its id and an override for any of its
   * dimensions, in that dimension's unit. An override out of its band is
   * refused, and each dimension left out is drawn from the seed.
   */
  interface ISharedParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `bed` when absent. */
    id?: string;
  }
}
