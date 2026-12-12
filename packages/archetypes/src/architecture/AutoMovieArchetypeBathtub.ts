import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createBathtubArchetype } from "../internal/mounted-fixtures/createBathtubArchetype";

/** Public operations for Auto Movie Archetype Bathtub. */
export namespace AutoMovieArchetypeBathtub {
  /**
   * A wall-backed bathtub with a front rim and a well floor.
   *
   * The well's floor and front rim retain their measured support locations. A
   * separate room control supplies the plumbing action. The fixture is centred
   * on X, with its back at Z = 0 and its front towards +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeBathtub.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBathtub.Affordance,
    AutoMovieArchetypeBathtub.Dimension
  > {
    return createBathtubArchetype(params, seed);
  }

  /**
   * The affordance ids. The bath stands against the wall at `Z = 0`, its length
   * along `X` and its apron, the front wall, on `+Z`:
   *
   * - `rim`: the apron top's outer edge at the `rim` height, a ledge the bath's
   *   `length` long with `+Y` up and `+X` along it, where a hand steadies the
   *   bather.
   * - `edge`: the same outer edge as `rim`, the edge a step over the apron clears
   *   on the way in or out.
   * - `top`: the apron's top face at rim height, an unrotated surface frame at
   *   its middle, the bath's `length` along `X` by the apron's thickness along
   *   `Z`, where a bather sits to swing the legs over.
   * - `bottom`: the well's floor at its centre, `waterDepth` below the rim, an
   *   unrotated surface frame `wellLength` along `X` by `wellWidth` along `Z`,
   *   where the bather stands.
   * - `seat`: the bather's seat on the well's floor, the back against the `-X`
   *   end wall and facing `+X`, its front edge at the well's middle. It is the
   *   well's width wide and half its length deep, and its back rises to the
   *   rim.
   * - `backrest`: the inner face of the `-X` end wall from the floor to the rim,
   *   a surface whose `+Y` points out along `+X`, framed halfway up, the well's
   *   width across, where the bather leans back.
   */
  export type Affordance =
    | "bottom"
    | "rim"
    | "edge"
    | "top"
    | "seat"
    | "backrest";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension =
    | "length"
    | "mass"
    | "rim"
    | "waterDepth"
    | "wellLength"
    | "wellWidth"
    | "width";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
