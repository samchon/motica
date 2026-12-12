import "@automovie/engine";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { WATER_POLO_GOAL_BANDS } from "../internal/field-and-court/WATER_POLO_GOAL_BANDS";
import { WATER_POLO_GOAL_UNITS } from "../internal/field-and-court/WATER_POLO_GOAL_UNITS";
import { createWaterPoloGoalArchetype } from "../internal/field-and-court/createWaterPoloGoalArchetype";

/** Constructs the water polo goal archetype from its recipe. */
export namespace AutoMovieArchetypeWaterPoloGoal {
  /**
   * One floating water polo goal for deep water. The front of the aperture is Z
   * = 0, the waterline is Y = 0 and the playing area lies along +Z. The
   * recorded goal mouth is the inside opening from water to crossbar, without
   * counting the posts or the net. Frame and aperture dimensions follow the
   * federation. Net thickness, floats and the assembly mass are staged.
   *
   * @param params Optional scene identity and fixed aperture overrides.
   * @param seed Provenance seed. The reference dimensions are fixed.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeWaterPoloGoal.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWaterPoloGoal.Affordance,
    AutoMovieArchetypeWaterPoloGoal.Dimension
  > {
    return createWaterPoloGoalArchetype(params, seed);
  }

  /* The aperture and net dimensions for one deep-water reference field. */
  /**
   * The affordance id `mouth`: the scoring opening in the goal's front plane `Z
   * = 0`, an unrotated frame at the waterline midway between the posts. The
   * opening is the inside `width` along `X` and the inside `height` from the
   * water to the crossbar, without the posts.
   */
  export type Affordance = "mouth";
  /** Inside mouth width and height, post section, cleared pocket depth and mass. */
  export type Dimension = "width" | "height" | "bar" | "depth" | "mass";
  /** Optional scene identity and reference dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject id. */
    id?: string;
  }
  /** Units of each assembled reference figure. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = WATER_POLO_GOAL_UNITS;
  /**
   * The fixed opening and bar section, with a model pocket beyond the required
   * clearance.
   */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    WATER_POLO_GOAL_BANDS;
}
