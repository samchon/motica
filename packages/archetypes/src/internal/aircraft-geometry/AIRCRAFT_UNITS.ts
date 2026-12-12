import type { AutoMovieArchetypeAircraft } from "../../vehicles/AutoMovieArchetypeAircraft";
import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";

/** The unit of each aircraft dimension. */
export const AIRCRAFT_UNITS: Readonly<
  Record<AutoMovieArchetypeAircraft.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  span: "m",
  height: "m",
  mass: "kg",
};
