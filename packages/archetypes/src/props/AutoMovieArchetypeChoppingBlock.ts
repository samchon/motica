import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CHOPPING_BLOCK_BANDS } from "../internal/handheld-accessories/CHOPPING_BLOCK_BANDS";
import { CHOPPING_BLOCK_UNITS } from "../internal/handheld-accessories/CHOPPING_BLOCK_UNITS";
import { createChoppingBlockArchetype } from "../internal/handheld-accessories/createChoppingBlockArchetype";

/** Constructs the chopping block archetype from its recipe. */
export namespace AutoMovieArchetypeChoppingBlock {
  /**
   * A chopping block: a sawn round standing on its end, on which logs are
   * split. Its origin is the centre of its foot on the ground, `+Y` up; `top`
   * is the chopping surface facing up.
   *
   * @param params Scene identity and dimensions within their bands.
   * @param seed Draws free dimensions within their bands.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeChoppingBlock.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeChoppingBlock.Affordance,
    AutoMovieArchetypeChoppingBlock.Dimension
  > {
    return createChoppingBlockArchetype(params, seed);
  }

  /* The chopping block's dimensions and surface. */
  /**
   * The affordance id `top`: the round block's chopping face at its `height`,
   * an unrotated surface frame at its centre with `+Y` up, its `radius` twice
   * across, where wood is set to be split.
   */
  export type Affordance = "top";

  /** The round's radius and height, and its mass. */
  export type Dimension = "radius" | "height" | "mass";

  /** Scene identity and fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject id. */
    id?: string;
  }

  /** Units of each dimension. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CHOPPING_BLOCK_UNITS;

  /** Staged bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    CHOPPING_BLOCK_BANDS;
}
