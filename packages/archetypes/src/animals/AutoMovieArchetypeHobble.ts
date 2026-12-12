import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createHobble } from "../internal/equine-equipment/createHobble";

/** Public operations for Auto Movie Archetype Hobble. */
export namespace AutoMovieArchetypeHobble {
  /**
   * A fore hobble: a cuff round each foreleg's cannon and a strap between them.
   *
   * Each cuff is a short ring round the cannon along the leg's axis (`+Y`). The
   * inner radius fits the cannon and the leather extends outward; at rest the
   * cuffs' middles stand the strap's length apart along `+X`, the left at `+X`.
   * The strap is a span from the inner side of one cuff to the inner side of
   * the other, its rest length the strap's length less the two cuffs' radii, so
   * the cuffs' middles never stand farther apart than the strap's length while
   * it is not drawn past its rest length, and a pose that draws it shorter
   * reports it slack. The cuffs are posed onto a hobbled equid's forelegs by
   * `AutoMovieArchetypeEquineHobble`. The cuff's width and thickness, the
   * strap's radius and the mass are authored.
   *
   * @param fit The cannon radius, strap length and optional scene id.
   * @returns The fitted hobble or findings about the cannon radius and cuff clearance.
   */
  export function create(fit: AutoMovieArchetypeHobble.IFit): AutoMovieArchetype.IConstruction<never, never>;

  /** Fit a hobble from a separately supplied cannon radius. */
  export function create(
    cannon: number,
    params: AutoMovieArchetypeHobble.IParams,
  ): AutoMovieArchetype.IConstruction<never, never>;

  export function create(
    fit: number | AutoMovieArchetypeHobble.IFit,
    params?: AutoMovieArchetypeHobble.IParams,
  ): AutoMovieArchetype.IConstruction<never, never> {
    return typeof fit === "number"
      ? createHobble(fit, params)
      : createHobble(fit.cannon, fit);
  }

  /** One saved fitting, including the equid's cannon radius in metres. */
  export interface IFit extends IParams {
    /** The cannon radius the cuffs close round, in metres. */
    cannon: number;
  }

  /** The strap's length between the cuffs and the model's scene id. */
  export interface IParams {
    /**
     * The most the cuffs' middles stand apart, metres, more than the two cuffs
     * are wide.
     */
    strap: number;

    /** The model's id, unique in a scene; `hobble` when absent. */
    id?: string;
  }
}
