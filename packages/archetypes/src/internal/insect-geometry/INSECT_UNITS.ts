import type { AutoMovieArchetypeInsect } from "../../animals/AutoMovieArchetypeInsect";
import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";

/** The unit of each insect dimension. */
export const INSECT_UNITS: Readonly<
  Record<AutoMovieArchetypeInsect.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  mass: "kg",
};
