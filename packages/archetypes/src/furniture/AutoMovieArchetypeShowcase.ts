import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { SHOWCASE_MODELS } from "../internal/storage-mechanisms/SHOWCASE_MODELS";
import { SHOWCASE_UNITS } from "../internal/storage-mechanisms/SHOWCASE_UNITS";
import { createShowcaseArchetype } from "../internal/storage-mechanisms/createShowcaseArchetype";

/** Constructs a display counter with catalogue size and mass. */
export namespace AutoMovieArchetypeShowcase {
  /**
   * Build a closed display-case model from a Full Vision catalogue entry.
   *
   * The case spans X, with the customer on `+Z` and the clerk on `-Z`. Both
   * entries stand 38 inches high and 20 inches deep. The chosen entry supplies
   * the body length and mass together.
   *
   * @param params Optional catalogue model and scene object ID.
   * @param seed Numeric seed for an omitted model. Without either choice the 48
   *   inch `PW/SC482` model is selected.
   * @returns The case with its upper `top` surface and customer-side `edge`,
   *   or a finding for an unavailable catalogue model.
   */
  export function create(
    params: AutoMovieArchetypeShowcase.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeShowcase.Affordance,
    AutoMovieArchetypeShowcase.Dimension
  > {
    return createShowcaseArchetype(params, seed);
  }

  /**
   * Econoco Full Vision display cases by catalogue id:
   *
   * - `PW/SC482`: the 48 in case.
   * - `PW/SC702`: the 70 in case.
   */
  export type Model = "PW/SC482" | "PW/SC702";

  /** Catalogue-owned length along X in metres and empty case mass in kilograms. */
  export type Dimension = "length" | "mass";

  /** Uses metres for catalogue length and kilograms for catalogue mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SHOWCASE_UNITS;

  /**
   * Recorded Econoco Full Vision length and mass pairs in SI units. The 48 inch
   * model weighs 170 pounds and the 70 inch model weighs 190 pounds. The 48
   * inch entry is the seedless default.
   *
   * @see https://www.econoco.com/media/contentmanager/content/brochure/Showcases_and_Counters_-_2025_1.pdf
   */
  export const MODELS: Readonly<
    Record<Model, Readonly<Partial<Record<Dimension, number>>>>
  > = SHOWCASE_MODELS;

  /** The upward `top` surface and its customer-side `edge` along model X. */
  export type Affordance = "top" | "edge";

  /**
   * Clerk-side door dimensions in metres when recorded. The current catalogue
   * stores `null` and generates a closed case.
   */
  export const DOORS: Readonly<IDoors> | null = null;

  /** Optional catalogue model and scene object ID for a display case. */
  export interface IParams {
    /**
     * Selects either recorded size and mass pair. Defaults to the 48 inch model
     * without a seed.
     */
    model?: Model;

    /** Scene object ID, defaulting to `showcase`. */
    id?: string;
  }

  /** A recorded clerk-side door's size, the shape of `DOORS`. */
  export interface IDoors {
    /** Clerk-side door width, metres. */
    width: number;

    /** Clerk-side door height, metres. */
    height: number;
  }
}
