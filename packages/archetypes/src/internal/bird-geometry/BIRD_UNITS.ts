import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeBird } from "../../animals/AutoMovieArchetypeBird";

/** The unit of each bird dimension. */
export const BIRD_UNITS: Readonly<
  Record<AutoMovieArchetypeBird.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  span: "m",
  mass: "kg",
};
