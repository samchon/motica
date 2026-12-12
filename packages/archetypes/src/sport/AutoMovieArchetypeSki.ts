import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SKI_BANDS } from "../internal/sport-implements/SKI_BANDS";
import { SKI_LENGTHS } from "../internal/sport-implements/SKI_LENGTHS";
import { SKI_UNITS } from "../internal/sport-implements/SKI_UNITS";
import { createSkiArchetype } from "../internal/sport-implements/createSkiArchetype";

/** Constructs the ski archetype from its recipe. */
export namespace AutoMovieArchetypeSki {
  /**
   * An alpine ski lying flat on the snow, its tip toward `-Z`.
   *
   * Its length is one of LINE Blend's four, given or drawn from the seed, and
   * its outline is LINE Blend's shape at that length, as a forebody from the
   * tip's width to the waist's and an afterbody from the waist's to the tail's,
   * at the thickness Rossignol's patent claims for an alpine ski's middle.
   * `stance` marks the top under the boot. `base` marks the underside at the
   * stance with the two local edge positions, for a staged snow contact. The
   * binding is represented by its stance anchor.
   *
   * @param params The length LINE lists and any dimension the author fixes.
   * @param seed The seed that draws the length when it is not given and every
   *   dimension left free inside its band; absent, the first length and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSki.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSki.Affordance,
    AutoMovieArchetypeSki.Dimension
  > {
    return createSkiArchetype(params, seed);
  }

  /**
   * The affordance ids, all at the stance, 20 mm behind the ski's centre:
   *
   * - `stance`: the ski's top under the boot, where the binding holds the boot,
   *   an unrotated surface frame with `+Y` up, 98 mm wide, the waist's width.
   * - `base`: the running surface under the stance at snow level, an unrotated
   *   frame with `+Y` up, 109 mm wide (the afterbody's width) along `X` and 40
   *   mm long along `Z`, a staged snow contact.
   * - `leftEdge`, `rightEdge`: the base's two side edges on `+X` and `-X`, each a
   *   ledge 40 mm long with `+Y` up and `+X` along the edge, toward the tip on
   *   the left edge and toward the tail on the right; a turning skier sets the
   *   ski on one of them.
   */
  export type Affordance = "stance" | "base" | "leftEdge" | "rightEdge";

  /**
   * The free dimensions:
   *
   * - `length`: the ski, metres, its picked length's.
   * - `thickness`: its middle, metres.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "thickness" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SKI_UNITS;

  /** LINE Blend's lengths. */
  export type Length = "163cm" | "169cm" | "175cm" | "180cm";

  /** Each length LINE Blend lists, metres, the default first. */
  export const LENGTHS: Readonly<
    Record<Length, Readonly<Partial<Record<Dimension, number>>>>
  > = SKI_LENGTHS;

  /**
   * The parameters: the length, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "length">, number>
  > {
    /** LINE Blend's size, which sets `length`; drawn from the seed when absent. */
    size?: Length;

    /** The model's id, unique in a scene; `ski` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "length">, IAutoMovieArchetypeBand>
  > = SKI_BANDS;
}
