import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { WATER_POLO_BALL_BANDS } from "../internal/ball-equipment/WATER_POLO_BALL_BANDS";
import { WATER_POLO_BALL_UNITS } from "../internal/ball-equipment/WATER_POLO_BALL_UNITS";
import { createWaterPoloBallArchetype } from "../internal/ball-equipment/createWaterPoloBallArchetype";

/** Constructs the water polo ball archetype from its recipe. */
export namespace AutoMovieArchetypeWaterPoloBall {
  /**
   * A single water polo ball within the senior men's regulation size band. The
   * sphere's origin is its physical centre. That point is available to the
   * single-hand ball-custody and shot-resolution owners. The prop models the
   * ball's shape and mass for staging.
   *
   * @param params Scene identity and optional regulation dimensions.
   * @param seed Draws free dimensions within their bands.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeWaterPoloBall.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWaterPoloBall.Affordance,
    AutoMovieArchetypeWaterPoloBall.Dimension
  > {
    return createWaterPoloBallArchetype(params, seed);
  }

  /* Physical circumference and mass and the spherical grip sites. */
  /**
   * The affordance ids:
   *
   * - `grip`: the ball's centre at the model's origin, an unrotated frame where
   *   one hand palms the ball in a power grip round its whole diameter. A
   *   player holds, throws and catches the ball with one hand here, and any
   *   turn is the same grasp.
   * - `top`: the ball's highest point, one radius above its centre, an unrotated
   *   frame with `+Y` up.
   */
  export type Affordance = "grip" | "top";
  /** Ball circumference and weight. */
  export type Dimension = "circumference" | "mass";
  /** Scene identity and optional fixes within the size and mass bands. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject id. */
    id?: string;
  }
  /** Units of the cited regulation dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = WATER_POLO_BALL_UNITS;
  /** Regulation circumference for the senior men's game and regulation mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    WATER_POLO_BALL_BANDS;
}
