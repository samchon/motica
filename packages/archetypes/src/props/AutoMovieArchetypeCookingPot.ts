import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCookingPotArchetype } from "../internal/container-geometry/createCookingPotArchetype";
import { COOKING_POT_KINDS } from "../internal/tableware-geometry/COOKING_POT_KINDS";
import { type AutoMovieArchetypeVessel } from "./AutoMovieArchetypeVessel";

/** Constructs an open steel saucepan or stockpot with usable handles. */
export namespace AutoMovieArchetypeCookingPot {
  /**
   * Build a floor-supported steel cooking vessel with an open top.
   *
   * The saucepan's 0.18 metre grip extends along `+X`. Stockpot grips run along
   * Z on opposite X sides and have two attachments to the walls. Both forms
   * expose an upward rim and supported inner floor.
   *
   * @param params Required saucepan or stockpot kind, optional scene ID and
   *   dimensions in its bands. The ID defaults to `vessel`.
   * @param seed Numeric seed for omitted mass. Seedless masses are 1.1
   *   kilograms for the saucepan and 2.4 for the stockpot.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeCookingPot.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCookingPot.Affordance,
    AutoMovieArchetypeCookingPot.Dimension
  > {
    return createCookingPotArchetype(params, seed);
  }

  /**
   * The kinds:
   *
   * - `saucepan`: a saucepan with a single long handle.
   * - `stockpot`: a stockpot with two attached side handles.
   */
  export type Kind = "saucepan" | "stockpot";

  /**
   * Outside vessel span and rim height in metres, and assembled size-specific
   * mass in kilograms.
   */
  export type Dimension = "diameter" | "height" | "mass";

  /**
   * Opening `rim` and floor `inside`, plus one `handle` or opposed `leftHandle`
   * and `rightHandle`.
   */
  export type Affordance =
    | "handle"
    | "inside"
    | "leftHandle"
    | "rightHandle"
    | "rim";

  /**
   * Required cooking-pot kind, optional scene ID and measurements in that
   * form's bands.
   */
  export interface IParams extends Pick<
    AutoMovieArchetypeVessel.IParams,
    "id" | "diameter" | "height" | "mass"
  > {
    /** Selects `saucepan` for a long handle or `stockpot` for side handles. */
    kind: Kind;
  }

  /** The two cooking-pot shapes in saucepan then stockpot order. */
  export const KINDS: readonly IParams["kind"][] = COOKING_POT_KINDS;
}
