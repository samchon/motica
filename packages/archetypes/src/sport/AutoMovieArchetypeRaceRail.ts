import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { RACE_RAIL_ESTIMATE_SOURCE } from "../internal/field-and-court/RACE_RAIL_ESTIMATE_SOURCE";
import { createRaceRailArchetype } from "../internal/track-apparatus/createRaceRailArchetype";

/** Constructs the race rail archetype from its recipe. */
export namespace AutoMovieArchetypeRaceRail {
  /**
   * A racecourse's inner rail round an oval (`AutoMovieArchetypeOval`): a top
   * rail on posts, laid along the rail line every post spacing, the infield on
   * the runners' left as they run counter-clockwise.
   *
   * The oval's infield middle is the origin and its home straight runs toward
   * `+Z` on the `-X` side. `start` is the rail at the home straight's start,
   * facing the running direction.
   *
   * @param params Any dimension the author fixes.
   * @param seed The seed that draws every free dimension inside its band; absent,
   *   the middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeRaceRail.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRaceRail.Affordance,
    AutoMovieArchetypeRaceRail.Dimension
  > {
    return createRaceRailArchetype(params, seed);
  }

  /**
   * The affordance id: `start`, the rail at the home straight's start, facing
   * up.
   */
  export type Affordance = "start";

  /**
   * The dimensions, metres unless stated:
   *
   * - `radius`: the rail's radius on each turn.
   * - `height`: the top rail above the ground; `post`: a post's and the rail's
   *   radius; `spacing`: from post to post along the rail.
   * - `mass`: one post and its rail, kilograms.
   */
  export type Dimension = "radius" | "height" | "post" | "spacing" | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = {
    radius: "m",
    height: "m",
    post: "m",
    spacing: "m",
    mass: "kg",
  };

  /**
   * A lap of the rail, metres: one mile, the main track of Churchill Downs
   * (https://en.wikipedia.org/wiki/Churchill_Downs).
   */
  export const LAP: number = 1609.344;

  /** The parameters: any free dimension fixed inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `raceRail` when absent. */
    id?: string;
  }

  /** The band of each free dimension, every one an estimate. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> = {
    radius: AutoMovieArchetypeBand.metres(
      140,
      160,
      RACE_RAIL_ESTIMATE_SOURCE,
      true,
    ),
    height: AutoMovieArchetypeBand.metres(
      1,
      1.1,
      RACE_RAIL_ESTIMATE_SOURCE,
      true,
    ),
    post: AutoMovieArchetypeBand.metres(
      0.04,
      0.05,
      RACE_RAIL_ESTIMATE_SOURCE,
      true,
    ),
    spacing: AutoMovieArchetypeBand.metres(
      8,
      8,
      RACE_RAIL_ESTIMATE_SOURCE,
      true,
    ),
    mass: AutoMovieArchetypeBand.of(
      "kg",
      15,
      25,
      AutoMovieArchetypeBand.TYPICAL_MASS,
      true,
    ),
  };
}
