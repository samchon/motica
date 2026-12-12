import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createSignPostArchetype } from "../internal/street-fixtures/createSignPostArchetype";

/** Public operations for Auto Movie Archetype Sign Post. */
export namespace AutoMovieArchetypeSignPost {
  /**
   * An upright square post carrying a STOP sign blank above its grip span.
   *
   * The sign faces +Z, and its measured lower edge bounds the upright post
   * contact. The lowest point of the fixture stands on Y = 0. The blank is the
   * R1-1 regular octagon, its across-flats size the model's. `face` is a
   * surface on the blank's front, read with model `+Y` up, whose width and
   * depth are the across-flats size and whose outline is the octagon, so
   * graphics placed in the square's four corners are clipped at the blank's
   * edge. The legend is not drawn here; a production letters it on `face` with
   * its own font.
   *
   * @param params The scene identifier, model choice and supported dimension
   *   overrides.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSignPost.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSignPost.Affordance,
    AutoMovieArchetypeSignPost.Dimension
  > {
    return createSignPostArchetype(params, seed);
  }

  /**
   * The MUTCD's STOP sign sizes by road class (2009 MUTCD Table 2B-1), each
   * fixing the octagon's across-flats size (`head`):
   *
   * - `STOP 30 in`: the 30 in sign; the default.
   * - `STOP 36 in`: the 36 in sign.
   */
  export type Model = "STOP 30 in" | "STOP 36 in";

  /**
   * The affordance ids:
   *
   * - `post`: the square post from the ground to the sign's lower edge
   *   (`height`), a bar a hand grips in a power grip across the post's side
   *   (`diameter`). Its frame sits on the axis halfway up, with `+X` up the
   *   post and `+Y` along `+Z`; its flat faces make the grasp repeat after half
   *   a turn.
   * - `face`: the sign blank's front at its centre, a surface whose `+Y` points
   *   out along `+Z`, read with local `+X` to the reader's right and local `-Z`
   *   up. It is the blank's across-flats size (`head`) square, and its outline
   *   is the octagon, so graphics stop at the cut corners.
   */
  export type Affordance = "post" | "face";

  /** The dimensions an author may fix, in the same units. */
  export type Fixed = "height" | "diameter" | "mass";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "head" | "height" | "mass";

  /**
   * The numeric overrides and optional scene identifier. The model fixes the
   * size of the sign blank.
   */
  export interface IParams extends Partial<Record<Fixed, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;

    /** The STOP road class, drawn from the seed when omitted. */
    model?: Model;
  }
}
