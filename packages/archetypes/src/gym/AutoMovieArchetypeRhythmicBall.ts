import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { RHYTHMIC_BALL_BANDS } from "../internal/training-apparatus/RHYTHMIC_BALL_BANDS";
import { RHYTHMIC_BALL_UNITS } from "../internal/training-apparatus/RHYTHMIC_BALL_UNITS";
import { createRhythmicBallArchetype } from "../internal/training-apparatus/createRhythmicBallArchetype";

/** Constructs the rhythmic ball archetype from its recipe. */
export namespace AutoMovieArchetypeRhythmicBall {
  /**
   * A rubber competition ball for rhythmic gymnastics. It rests at the origin.
   * `grip` gives throws and catches its centre and diameter. `palm` marks the
   * lower pole where the upward-facing hand can bear the ball in a held pose.
   *
   * @param params Fixed dimensions inside their admitted bands and its model
   *   id.
   * @param seed Draws unspecified dimensions within their bands; absent selects
   *   their midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeRhythmicBall.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRhythmicBall.Affordance,
    AutoMovieArchetypeRhythmicBall.Dimension
  > {
    return createRhythmicBallArchetype(params, seed);
  }

  /* The rhythmic ball dimensions and its handling contacts. */
  /**
   * The affordance ids:
   *
   * - `grip`: the ball's centre, one radius above the floor, an unrotated frame
   *   where a hand closes round the ball's whole diameter; any turn is the same
   *   grasp.
   * - `palm`: the ball's lowest point at the model's origin, where it rests on an
   *   open palm. Its `+Y` points down, out of the ball.
   */
  export type Affordance = "grip" | "palm";

  /** Diameter in metres and mass in kilograms. */
  export type Dimension = "diameter" | "mass";

  /** Fixed dimensions and the scene model id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Model id, defaulting to the producer id. */
    id?: string;
  }

  /** Units shared by all admitted dimensions and bands. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = RHYTHMIC_BALL_UNITS;

  /** Official diameter band and a provisional range just above the minimum mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    RHYTHMIC_BALL_BANDS;
}
