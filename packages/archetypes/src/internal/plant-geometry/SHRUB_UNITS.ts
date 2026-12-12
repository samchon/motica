import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeShrub } from "../../nature/AutoMovieArchetypeShrub";

/** The unit of each shrub dimension. */
export const SHRUB_UNITS: Readonly<
  Record<AutoMovieArchetypeShrub.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  height: "m",
  width: "m",
  mass: "kg",
};
