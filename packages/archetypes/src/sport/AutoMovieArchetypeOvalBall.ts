import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createOvalBallArchetype } from "../internal/ball-equipment/createOvalBallArchetype";
import type { AutoMovieArchetypeBall } from "./AutoMovieArchetypeBall";

/** Canonical producer and authoring contract for Oval Ball. */
export namespace AutoMovieArchetypeOvalBall {
  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "length" | "mass";

  /**
   * The affordance ids:
   *
   * - `grip`: the ball's centre, one short radius above the ground, where a hand
   *   or two hands close round the ball's short diameter. Its `+Y` points up
   *   and its `+X` along the long axis. The ball is taken in two hands when its
   *   short diameter exceeds `AutoMovieArchetypeBall.TWO_HANDS` (0.2 m),
   *   otherwise in one hand's power grip; any turn about the long axis is the
   *   same grasp.
   * - `top`: the ball's highest point, an unrotated frame with `+Y` up, where
   *   something set on the ball rests.
   */
  export type Affordance = "grip" | "top";

  /** The sport profiles sharing this shape and its contacts. */
  export const KINDS: readonly Kind[] = ["rugby", "americanFootball"];

  /**
   * The sport profile:
   *
   * - `rugby`: a rugby ball; the default.
   * - `americanFootball`: an American football.
   */
  export type Kind = "rugby" | "americanFootball";

  /** The identifier, dimensions and choices of this shape. */
  export interface IParams extends Pick<
    AutoMovieArchetypeBall.IParams,
    "id" | "diameter" | "length" | "mass"
  > {
    /** The sport profile. Omission selects rugby. */
    kind?: Kind;
  }

  /**
   * A rugby or American football with a longitudinal axis and centre grip.
   *
   * The ball rests with its long axis along X, its bottom at ground and its
   * highest point at top.
   *
   * @param params The sport profile, identifier and dimensions fixed within
   *   their bands. Omission selects rugby.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The ball and its local contacts, or independent findings for its
   *   recipe dimensions.
   */
  export function create(
    params: AutoMovieArchetypeOvalBall.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeOvalBall.Affordance,
    AutoMovieArchetypeOvalBall.Dimension
  > {
    return createOvalBallArchetype(params, seed);
  }
}
