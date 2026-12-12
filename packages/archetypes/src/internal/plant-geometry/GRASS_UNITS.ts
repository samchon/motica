import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeGrass } from "../../nature/AutoMovieArchetypeGrass";

/** The unit of each grass dimension. */
export const GRASS_UNITS: Readonly<
  Record<AutoMovieArchetypeGrass.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  height: "m",
  width: "m",
  blade: "m",
  bladeWidth: "m",
  mass: "kg",
};
