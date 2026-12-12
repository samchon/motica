import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeSnake } from "../../animals/AutoMovieArchetypeSnake";

/** The unit of each snake dimension. */
export const SNAKE_UNITS: Readonly<
  Record<AutoMovieArchetypeSnake.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  mass: "kg",
};
