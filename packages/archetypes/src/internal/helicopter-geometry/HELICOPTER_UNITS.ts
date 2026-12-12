import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeHelicopter } from "../../vehicles/AutoMovieArchetypeHelicopter";

/** The unit of each helicopter dimension. */
export const HELICOPTER_UNITS: Readonly<
  Record<AutoMovieArchetypeHelicopter.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  width: "m",
  height: "m",
  rotor: "m",
  tailRotor: "m",
  mass: "kg",
};
