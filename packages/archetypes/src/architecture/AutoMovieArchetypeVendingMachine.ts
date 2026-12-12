import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createVendingMachineArchetype } from "../internal/cabinet-and-appliance/createVendingMachineArchetype";
import { type AutoMovieArchetypeMachine } from "./AutoMovieArchetypeMachine";

/** Public operations for Auto Movie Archetype Vending Machine. */
export namespace AutoMovieArchetypeVendingMachine {
  /**
   * A snack vending machine with the front and right side of its standing
   * cabinet available for actor contacts.
   *
   * The Merchant 4 and Merchant 6 figures choose the cabinet width as a whole
   * model, while mass comes from the measured band. The cabinet rests on the
   * floor at the origin and faces +Z.
   *
   * @param params The scene identifier, measured model and inside-band
   *   dimension overrides.
   * @param seed Resolves unspecified values.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeVendingMachine.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeVendingMachine.Affordance,
    AutoMovieArchetypeVendingMachine.Dimension
  > {
    return createVendingMachineArchetype(params, seed);
  }

  /**
   * The affordance ids, each a surface at the middle of a face with `+Y` out of
   * it, where a person stands at, leans on or pushes the cabinet:
   *
   * - `front`: the front face on `+Z`, the cabinet's width across and its
   *   `height` tall.
   * - `side`: the `+X` side face, on the right of someone facing the front, the
   *   cabinet's `depth` across and its `height` tall.
   */
  export type Affordance = "front" | "side";

  /** The dimensions an author may fix, in the same units. */
  export type Fixed = "height" | "depth" | "mass";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /**
   * The numeric overrides and optional scene identifier. The model selects the
   * manufacturer's fixed width.
   */
  export interface IParams extends Partial<Record<Fixed, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;

    /** The measured model, drawn by seed when omitted. */
    model?: AutoMovieArchetypeMachine.Model;
  }
}
