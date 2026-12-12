import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CREATE_SCENIC_CONTAINER_BANDS } from "../internal/container-geometry/CREATE_SCENIC_CONTAINER_BANDS";
import { CREATE_SCENIC_CONTAINER_KINDS } from "../internal/container-geometry/CREATE_SCENIC_CONTAINER_KINDS";
import { CREATE_SCENIC_CONTAINER_PRODUCERS } from "../internal/container-geometry/CREATE_SCENIC_CONTAINER_PRODUCERS";
import { CREATE_SCENIC_CONTAINER_UNITS } from "../internal/container-geometry/CREATE_SCENIC_CONTAINER_UNITS";
import { createScenicContainer } from "../internal/container-geometry/createScenicContainer";
import type { AutoMovieArchetypeCargoPod } from "./AutoMovieArchetypeCargoPod";
import type { AutoMovieArchetypeMoldedCrate } from "./AutoMovieArchetypeMoldedCrate";
import type { AutoMovieArchetypePlankCoffer } from "./AutoMovieArchetypePlankCoffer";
import type { AutoMovieArchetypeScenicBasket } from "./AutoMovieArchetypeScenicBasket";

/**
 * Replays the saved scenic container shapes and their supported placement
 * sites.
 */
export namespace AutoMovieArchetypeScenicContainer {
  /**
   * Build the scenic container selected by a saved recipe.
   *
   * @param params Saved kind, optional scene ID and dimensions admitted by that
   *   form's bands. The default ID is `scenicContainer`.
   * @param seed Numeric seed for omitted values. Omission uses the midpoint of
   *   each selected measurement band.
   * @returns The admitted model or independent authored input findings.`inside`. The saved cargo pod exposes its cap `top`. The named CargoPod
   *   factory also supplies a bottom mounting socket.

   */
  export function create(
    params: AutoMovieArchetypeScenicContainer.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeScenicContainer.Affordance,
    AutoMovieArchetypeScenicContainer.Dimension
  > {
    return createScenicContainer(params, seed);
  }

  /** The current named factory signatures associated with saved selectors. */
  export interface IProducers {
    /** The basket producer used with `kind: "coilBasket"`. */
    coilBasket: typeof AutoMovieArchetypeScenicBasket.create;
    /** The basket producer used with `kind: "woodenFishBasket"`. */
    woodenFishBasket: typeof AutoMovieArchetypeScenicBasket.create;
    /** The closed plank coffer producer with an upward lid footprint. */
    plankCoffer: typeof AutoMovieArchetypePlankCoffer.create;
    /** The open ribbed crate producer with a supported inner floor. */
    moldedCrate: typeof AutoMovieArchetypeMoldedCrate.create;
    /** The named cargo pod producer that includes the lower mount. */
    cargoPod: typeof AutoMovieArchetypeCargoPod.create;
  }

  /**
   * The named factory lookup used for authoring and gallery previews, including
   * the mounted cargo pod.
   */
  export const PRODUCERS: Readonly<IProducers> = CREATE_SCENIC_CONTAINER_PRODUCERS;

  /**
   * The kinds, from ancient to fictional future:
   *
   * - `coilBasket`: a coiled basket.
   * - `woodenFishBasket`: a wooden fish basket.
   * - `plankCoffer`: a plank coffer.
   * - `moldedCrate`: a molded crate.
   * - `cargoPod`: a fictional cargo pod.
   */
  export type Kind =
    | "coilBasket"
    | "woodenFishBasket"
    | "plankCoffer"
    | "moldedCrate"
    | "cargoPod";

  /** The five accepted saved selectors in gallery order. */
  export const KINDS: readonly Kind[] = CREATE_SCENIC_CONTAINER_KINDS;

  /**
   * Supported `top` on a lid or cap, or supported `inside` at the floor of an
   * open form.
   */
  export type Affordance = "top" | "inside";

  /**
   * Exterior width along X, depth along Z and height along Y in metres, and
   * estimated mass in kilograms.
   */
  export type Dimension = "width" | "depth" | "height" | "mass";

  /** Physical units shared by every scenic container recipe. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CREATE_SCENIC_CONTAINER_UNITS;

  /**
   * Saved shape, optional scene ID and applicable finite dimensions in the
   * shape's bands.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Selects the body shape, measurements and applicable support site. */
    kind: Kind;
    /** Scene object ID, defaulting to `scenicContainer`. */
    id?: string;
  }

  /** Illustrative sizing and mass ranges indexed by saved shape. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = CREATE_SCENIC_CONTAINER_BANDS;
}
