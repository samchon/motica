import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { createStorageArchetype } from "../internal/seeded-parameters/createStorageArchetype";
import { STORAGE_BANDS } from "../internal/storage-mechanisms/STORAGE_BANDS";
import { STORAGE_UNITS } from "../internal/storage-mechanisms/STORAGE_UNITS";
import { AutoMovieArchetypeBookcase } from "./AutoMovieArchetypeBookcase";
import { AutoMovieArchetypeDrawerUnit } from "./AutoMovieArchetypeDrawerUnit";
import { AutoMovieArchetypeHingedCabinet } from "./AutoMovieArchetypeHingedCabinet";

/** Replays saved storage selectors through the named furniture producers. */
export namespace AutoMovieArchetypeStorage {
  /**
   * Replay a saved wardrobe, chest, filing cabinet, locker or bookcase.
   *
   * The selected producer uses the same draw namespace as the saved recipe. All
   * variants expose `push` and `top` in the model's floor-based frame.
   *
   * @example
   *   const cabinet = AutoMovieArchetypeStorage.create({ kind: "locker" });
   *   const hatShelf = cabinet.affordance("shelf1");
   *
   * @param params Saved kind, optional scene ID and optional applicable
   *   dimensions or catalogue choice. Defaults to ID `storage`.
   * @param seed Numeric seed for free dimensions and catalogue choices. Omit it
   *   for band midpoints and the first available catalogue entry.
   * @returns The admitted model or independent authored input findings.motion contacts.

   */
  export function create(
    params: AutoMovieArchetypeStorage.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStorage.Affordance,
    AutoMovieArchetypeStorage.Dimension
  > {
    return createStorageArchetype(params, seed);
  }

  /** Maps each saved kind to its current authoring factory. */
  export interface IProducers {
    /** The hinged factory accepting the `wardrobe` options. */
    wardrobe: typeof AutoMovieArchetypeHingedCabinet.create;

    /** The drawer factory accepting the `chest` options. */
    chest: typeof AutoMovieArchetypeDrawerUnit.create;

    /** The drawer factory accepting the `filingCabinet` options. */
    filingCabinet: typeof AutoMovieArchetypeDrawerUnit.create;

    /** The hinged factory accepting the `locker` options. */
    locker: typeof AutoMovieArchetypeHingedCabinet.create;

    /** The open bookcase factory with optional body and mass settings. */
    bookcase: typeof AutoMovieArchetypeBookcase.create;
  }

  /**
   * Maps each saved kind to the existing named producer function. Call the
   * selected factory with that producer's params.
   */
  export const PRODUCERS: Readonly<IProducers> = {
    get wardrobe(): typeof AutoMovieArchetypeHingedCabinet.create {
      return AutoMovieArchetypeHingedCabinet.create;
    },
    get chest(): typeof AutoMovieArchetypeDrawerUnit.create {
      return AutoMovieArchetypeDrawerUnit.create;
    },
    get filingCabinet(): typeof AutoMovieArchetypeDrawerUnit.create {
      return AutoMovieArchetypeDrawerUnit.create;
    },
    get locker(): typeof AutoMovieArchetypeHingedCabinet.create {
      return AutoMovieArchetypeHingedCabinet.create;
    },
    get bookcase(): typeof AutoMovieArchetypeBookcase.create {
      return AutoMovieArchetypeBookcase.create;
    },
  };

  /**
   * The kinds of storage, each built by its own producer:
   *
   * - `wardrobe`: a two-door wardrobe, `AutoMovieArchetypeHingedCabinet`.
   * - `chest`: a chest of drawers, `AutoMovieArchetypeDrawerUnit`.
   * - `filingCabinet`: a filing cabinet, `AutoMovieArchetypeDrawerUnit`.
   * - `locker`: a single-tier steel locker, `AutoMovieArchetypeHingedCabinet`.
   * - `bookcase`: an open bookcase, `AutoMovieArchetypeBookcase`.
   */
  export type Kind =
    | "wardrobe"
    | "chest"
    | "filingCabinet"
    | "locker"
    | "bookcase";

  /** Lists the saved kind values accepted by `create`. */
  export const KINDS: readonly Kind[] = [
    "wardrobe",
    "chest",
    "filingCabinet",
    "locker",
    "bookcase",
  ];

  /**
   * Contact names used across all saved storage kinds.
   *
   * All kinds expose the `+X` side `push` surface and the upper `top` surface.
   * Wardrobes expose `leftDoor` on the `+X` hinge edge, `rightDoor` on the `-X`
   * edge and their carried `leftPull` and `rightPull` grips. Chests expose
   * three drawers and three carried pulls. Filing cabinets expose four drawers.
   * Drawer IDs start at `drawer1` from the bottom and travel along model `+Z`.
   * Locker `door` gives a resting hinge at the `-X` edge with no authored
   * travel. Each bookcase has `shelf1` to `shelf5` from the bottom. Locker
   * `shelf1` is its hat shelf. Shelf contacts are `stack-top` surfaces.
   */
  export type Affordance =
    | "push"
    | "top"
    | "leftDoor"
    | "rightDoor"
    | "leftPull"
    | "rightPull"
    | "door"
    | `drawer${number}`
    | `pull${number}`
    | `shelf${number}`;

  /**
   * Dimension names reported by the selected storage kind.
   *
   * `width`, `height` and `depth` span model X, Y and Z in metres. The locker
   * body's `height` excludes `legs`. `pullHeight` is the wardrobe grip height
   * above the floor. `travel` is drawer displacement in metres. `swing` is the
   * wardrobe hinge travel in degrees. `mass` is the empty unit's mass in
   * kilograms.
   */
  export type Dimension =
    | "width"
    | "height"
    | "depth"
    | "pullHeight"
    | "swing"
    | "travel"
    | "legs"
    | "mass";

  /**
   * Gives the unit for each dimension in the bands, catalogue figures and
   * provenance.
   */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = STORAGE_UNITS;

  /**
   * Catalogue choices by saved storage kind.
   *
   * Wardrobes select a Blum CLIP top hinge angle. Chests select an Accuride
   * 3832E drawer slide length. Lockers select a Lyon body width and depth in
   * inches. Filing cabinets and bookcases use their bands.
   */
  export type Model = IKindModels[Kind];

  /**
   * The catalogue names each kind selects from, `never` for a kind that uses
   * only its bands.
   */
  export interface IKindModels {
    /** The wardrobe catalogue models. */
    wardrobe: "CLIP top 95" | "CLIP top 110";

    /** The chest catalogue models, which set its 3832E drawer slide length. */
    chest: "3832-E12" | "3832-E14" | "3832-E16";

    /** None: a filing cabinet uses only its bands. */
    filingCabinet: never;

    /** The Lyon locker body width by depth, in inches. */
    locker: "12x12" | "12x15" | "12x18" | "15x18" | "18x18" | "18x21";

    /** None: a bookcase uses only its bands. */
    bookcase: never;
  }

  /**
   * Saved storage recipe with the kind and optional fixed dimensions.
   *
   * Use a dimension listed in the selected kind's `BANDS` row. Supply the model
   * name for catalogue-owned figures such as drawer travel on a chest or locker
   * width and depth.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's recipe, offering only the catalogue names that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Exclude<Dimension, "swing">, number>
  > {
    /** Chooses the saved construction, catalogue and applicable dimensions. */
    kind: K;

    /**
     * Selects a wardrobe hinge, a chest slide or a locker width by depth. When
     * omitted, the seed selects one of that kind's models. A seedless draw uses
     * `CLIP top 95`, `3832-E12` or `12x12`, respectively.
     */
    model?: IKindModels[K];

    /** Scene object ID for the generated model. Defaults to `storage`. */
    id?: string;
  }

  /**
   * Lists the applicable fixed or drawn dimensions by kind. Catalogue-owned
   * figures come from the selected model.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = STORAGE_BANDS;
}
