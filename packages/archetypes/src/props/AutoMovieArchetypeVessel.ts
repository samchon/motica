import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { VESSEL_BANDS } from "../internal/container-geometry/VESSEL_BANDS";
import { VESSEL_COLORS } from "../internal/container-geometry/VESSEL_COLORS";
import { VESSEL_GRIP } from "../internal/container-geometry/VESSEL_GRIP";
import { VESSEL_HANDLE } from "../internal/container-geometry/VESSEL_HANDLE";
import { VESSEL_MODELS } from "../internal/container-geometry/VESSEL_MODELS";
import { VESSEL_UNITS } from "../internal/container-geometry/VESSEL_UNITS";
import { VESSEL_WALL } from "../internal/container-geometry/VESSEL_WALL";
import { createVesselArchetype } from "../internal/seeded-parameters/createVesselArchetype";
import { AutoMovieArchetypeAshtray } from "./AutoMovieArchetypeAshtray";
import { AutoMovieArchetypeBowl } from "./AutoMovieArchetypeBowl";
import { AutoMovieArchetypeCookingPot } from "./AutoMovieArchetypeCookingPot";
import { AutoMovieArchetypeVase } from "./AutoMovieArchetypeVase";

/** Replays saved bowls, ashtrays, cooking pots and vases. */
export namespace AutoMovieArchetypeVessel {
  /**
   * Build the named vessel selected by a saved recipe.
   *
   * @param params Saved kind, optional scene ID and applicable finite
   *   measurements. The model field selects only a bowl or ashtray.
   * @param seed Numeric seed for omitted band values or catalogue choice. Omit
   *   it for the original first models and band defaults.
   * @returns The admitted model or independent authored input findings.kind-specific grips. The default ID is `vessel`.

   */
  export function create(
    params: AutoMovieArchetypeVessel.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeVessel.Affordance,
    AutoMovieArchetypeVessel.Dimension
  > {
    return createVesselArchetype(params, seed);
  }

  /** The existing named factory signatures for each saved vessel selector. */
  export interface IProducers {
    /** The ceramic bowl catalogue constructor. */
    bowl: typeof AutoMovieArchetypeBowl.create;

    /** The glass ashtray catalogue constructor. */
    ashtray: typeof AutoMovieArchetypeAshtray.create;

    /** The cooking-pot factory used with `kind: "saucepan"`. */
    saucepan: typeof AutoMovieArchetypeCookingPot.create;

    /** The cooking-pot factory used with `kind: "stockpot"`. */
    stockpot: typeof AutoMovieArchetypeCookingPot.create;

    /** The upright glass vase constructor. */
    vase: typeof AutoMovieArchetypeVase.create;
  }

  /** Look up the named authoring factory for each admitted saved selector. */
  export const PRODUCERS: Readonly<IProducers> = {
    get bowl(): typeof AutoMovieArchetypeBowl.create {
      return AutoMovieArchetypeBowl.create;
    },
    get ashtray(): typeof AutoMovieArchetypeAshtray.create {
      return AutoMovieArchetypeAshtray.create;
    },
    get saucepan(): typeof AutoMovieArchetypeCookingPot.create {
      return AutoMovieArchetypeCookingPot.create;
    },
    get stockpot(): typeof AutoMovieArchetypeCookingPot.create {
      return AutoMovieArchetypeCookingPot.create;
    },
    get vase(): typeof AutoMovieArchetypeVase.create {
      return AutoMovieArchetypeVase.create;
    },
  };

  /** The kinds: a `bowl`, an `ashtray`, a `saucepan`, a `stockpot` and a `vase`. */
  export type Kind = "bowl" | "ashtray" | "saucepan" | "stockpot" | "vase";

  /** The five admitted selectors in gallery order. */
  export const KINDS: readonly Kind[] = [
    "bowl",
    "ashtray",
    "saucepan",
    "stockpot",
    "vase",
  ];

  /** Estimated wall and floor thickness, 0.005 metres. */
  export const WALL: number = VESSEL_WALL;

  /** Authored diameter of the cooking-pot handle rods, 0.025 metres. */
  export const GRIP: number = VESSEL_GRIP;

  /** The saucepan handle's 0.18 metre exposed length beyond the body. */
  export const HANDLE: number = VESSEL_HANDLE;

  /** Fixed sRGB body colours indexed by the saved vessel kind. */
  export const COLORS: Readonly<Record<Kind, string>> =
    VESSEL_COLORS;

  /**
   * The `rim` opening and physically supported `inside` floor. Bowls, ashtrays
   * and vases add `body`. A saucepan uses `handle`, and a stockpot uses
   * `leftHandle` at `+X` and `rightHandle` at `-X`.
   */
  export type Affordance =
    | "rim"
    | "inside"
    | "body"
    | "handle"
    | "leftHandle"
    | "rightHandle";

  /** Outside rim span and rim height in metres. Empty model mass uses kilograms. */
  export type Dimension = "diameter" | "height" | "mass";

  /** Common units for the five vessel shapes' band or catalogue values. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = VESSEL_UNITS;

  /**
   * Saved selector, scene ID, applicable finite dimensions and optional bowl or
   * ashtray model.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Selects the body, material, admissible measurements and grip arrangement. */
    kind: K;

    /** The catalogue model of a bowl or an ashtray; other kinds ignore it. */
    model?: IKindModels[K];

    /** Scene object ID, defaulting to `vessel`. */
    id?: string;
  }

  /** Correlated outside size, rim height and mass of one bowl or ashtray. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** The three recorded bowls. */
    bowl: "ikea365" | "sunnyDay18" | "sunnyDayCereal";

    /** The two recorded glass ashtrays. */
    ashtray: "nachtmann" | "harris";

    /** None: a saucepan has no read models. */
    saucepan: never;

    /** None: a stockpot has no read models. */
    stockpot: never;

    /** None: a vase has no read models. */
    vase: never;
  }

  /** The recorded IDs for three bowls and two glass ashtrays. */
  export type Model = IKindModels[Kind];

  /**
   * Complete bowl and ashtray sizes and masses by model, first row used without
   * a seed. The IKEA 365+ mass is a provisional packed weight.
   *
   * @see https://www.ikea.com/gb/en/p/ikea-365-bowl-rounded-sides-white-20278351/
   * @see https://www.thomas-porzellan.de/en-de/bowl-18-cm/10850-408547-13388.html
   * @see https://www.thomas-porzellan.de/en-de/cereal-bowl/10850-408530-15456.html
   * @see https://www.galaxus.de/en/s14/product/nachtmann-cigar-cuba-ashtrays-10169053
   * @see https://www.centrepointstores.com/sa/en/buy-harris-glass-ashtray/p/163634992
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<Record<IKindModels[K], Figures>>;
  }> = VESSEL_MODELS;

  /**
   * Admitted dimensions for cooking pots and vases. Bowls and ashtrays use
   * complete catalogue rows.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = VESSEL_BANDS;
}
