import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeCloth } from "../../props/AutoMovieArchetypeCloth";

/** Each cloth dimension's unit. */
export const CLOTH_UNITS: Readonly<
  Record<AutoMovieArchetypeCloth.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  width: "m",
  length: "m",
  thickness: "m",
  arealMass: "kg/m2",
  staffLength: "m",
  staffDiameter: "m",
};
