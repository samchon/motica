import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeCord } from "../../props/AutoMovieArchetypeCord";

/** Each line dimension's unit. */
export const CORD_UNITS: Readonly<
  Record<AutoMovieArchetypeCord.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  diameter: "m",
  linearMass: "kg/m",
};
