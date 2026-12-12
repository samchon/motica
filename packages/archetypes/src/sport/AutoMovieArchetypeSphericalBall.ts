import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { BALL_BUILD_KINDS } from "../internal/ball-equipment/BALL_BUILD_KINDS";
import { createSphericalBallArchetype } from "../internal/ball-equipment/createSphericalBallArchetype";
import type { AutoMovieArchetypeBall } from "./AutoMovieArchetypeBall";

/** Canonical producer and authoring contract for Spherical Ball. */
export namespace AutoMovieArchetypeSphericalBall {
  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "mass";

  /**
   * The affordance ids:
   *
   * - `grip`: the ball's centre, one radius above the ground, where a hand or two
   *   hands close round the ball's diameter. Its `+Y` points up and its `+X`
   *   along the model's `+X`. A ball wider than
   *   `AutoMovieArchetypeBall.TWO_HANDS` (0.2 m) is taken in two hands, a
   *   smaller one in one hand's power grip; any turn is the same grasp.
   * - `top`: the ball's highest point, an unrotated frame with `+Y` up, where
   *   something set on the ball rests.
   */
  export type Affordance = "grip" | "top";

  /** The sport profiles sharing this shape and its contacts. */
  export const KINDS: readonly Kind[] = BALL_BUILD_KINDS.filter(
    (kind): kind is Kind =>
      kind !== "rugby" && kind !== "americanFootball" && kind !== "puck",
  );

  /**
   * The sport profile, which sets the size, mass and finish: every ball kind of
   * `AutoMovieArchetypeBall.Kind` but the oval `rugby` and `americanFootball`
   * and the `puck`. Omission selects `football`.
   */
  export type Kind = Exclude<
    AutoMovieArchetypeBall.Kind,
    "rugby" | "americanFootball" | "puck"
  >;

  /** The identifier, dimensions and choices of this shape. */
  export interface IParams extends Pick<
    AutoMovieArchetypeBall.IParams,
    "id" | "diameter" | "mass"
  > {
    /** The sport profile. Omission selects football. */
    kind?: Kind;

    /** The authored normal restitution for the staged contact pair, 0 to 1. */
    restitution?: number;

    /** The authored rolling resistance coefficient on the staged ground, 0 to 1. */
    rolling?: number;
  }

  /**
   * A spherical ball with a centre grip and upper surface.
   *
   * The model rests on the floor at the origin with its centre one radius above
   * it. Select a sport for size, mass and finish.
   *
   * @param params The sport profile, identifier and dimensions fixed within
   *   their bands. Omission selects football.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The ball and its local contacts, or independent findings for its
   *   profile, dimensions and authored contact coefficients.
   */
  export function create(
    params: AutoMovieArchetypeSphericalBall.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSphericalBall.Affordance,
    AutoMovieArchetypeSphericalBall.Dimension
  > {
    return createSphericalBallArchetype(params, seed);
  }
}
