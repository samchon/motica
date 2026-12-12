import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { THROWING_CIRCLE_BANDS } from "../internal/sport-implements/THROWING_CIRCLE_BANDS";
import { THROWING_CIRCLE_LINE } from "../internal/sport-implements/THROWING_CIRCLE_LINE";
import { THROWING_CIRCLE_UNITS } from "../internal/sport-implements/THROWING_CIRCLE_UNITS";
import { createThrowingCircleArchetype } from "../internal/sport-implements/createThrowingCircleArchetype";

/** Constructs the throwing circle archetype from its recipe. */
export namespace AutoMovieArchetypeThrowingCircle {
  /**
   * The throwing event the circle is laid out for: the shot put, the discus,
   * the hammer or the javelin.
   */
  export type Event = "shot" | "discus" | "hammer" | "javelin";

  /**
   * The affordance ids: `circle`, a circle's top; `arc`, the javelin arc's
   * middle.
   */
  export type Affordance = "circle" | "arc";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `diameter`: a circle's inside diameter.
   * - `width`: the javelin runway's width.
   * - `radius`: the javelin arc's radius.
   * - `mass`: kilograms, of the marking (an estimate).
   */
  export type Dimension = "diameter" | "width" | "radius" | "mass";

  /** The parameters: the event and any figure fixed inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The event the place serves. */
    event: Event;

    /** The model's id, unique in a scene; `throwingCircle` when absent. */
    id?: string;
  }

  /**
   * A field event's throwing place: a throwing circle for the shot, the discus
   * or the hammer, or the end of the javelin's runway with its arc.
   *
   * The throw goes along `+Z`. A circle stands on the floor centred on the
   * origin; `circle` is its top, `+Y` up, its width and depth the inside
   * diameter. A javelin runway ends at the origin, where the middle of its arc
   * crosses the runway's axis; `arc` is that point on the floor, `+Y` up, its
   * width the runway's and its depth the arc's radius, whose centre lies that
   * far back along `-Z`.
   *
   * @param params The event and any figure the author fixes.
   * @param seed The seed that draws each figure left free inside its band;
   *   absent, the middle of each band.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeThrowingCircle.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeThrowingCircle.Affordance,
    AutoMovieArchetypeThrowingCircle.Dimension
  > {
    return createThrowingCircleArchetype(params, seed);
  }

  /**
   * The marking's height above the floor, metres: an estimate drawn so the
   * place shows.
   */
  export const LINE: number = THROWING_CIRCLE_LINE;

  /** Every event, for a caller that reads one at run time. */
  export const EVENTS: readonly Event[] = [
    "shot",
    "discus",
    "hammer",
    "javelin",
  ];

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = THROWING_CIRCLE_UNITS;

  /** The bands of each event. */
  export const BANDS: Readonly<
    Record<Event, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = THROWING_CIRCLE_BANDS;
}
