import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeFish } from "../../animals/AutoMovieArchetypeFish";

/** The unit of each fish dimension. */
export const FISH_UNITS: Readonly<
  Record<AutoMovieArchetypeFish.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  mass: "kg",
};
